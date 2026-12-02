/**
 * tests/test_video_frame_generator_fixes.cjs
 * Comprehensive verification suite for Video Frame Generator fixes & Logo <-> Location Swap:
 * 1. Hindi title cleanup: '(Video Frame)' removed from DynamicFrameGeneratorModal & UserTemplateManager
 * 2. Step 3 Video Mode cleanups: Date Stamp, AI Watermark, Video Watermarks, Breaking News Ribbon & PNG/GIF toggle removed; Logo <-> Location Swap toggle present
 * 3. Step 4 Video Mode cleanups: layer_date, layer_watermark, layer_ribbon excluded; Logo W/H inputs unlocked; AI analysis applies footerRect cleanly
 * 4. Step 7 Preview B fixes: explicit inline zIndex above primaryBackgroundAsset, accurate ratio heights, 3-slice Location Badge & Logo sizing, sample breaking headline
 * 5. Backend /api/dynamic-frames/ai-analyze supports isVideoMode with tight logo/location clamping & footer protection
 * 6. resolveVideoLogoAndLocationRects swaps Logo <-> Location coordinates cleanly in VideoStudioWeb (DOM + Canvas Export + toggle UI)
 * 7. Root vs web_studio/ SHA256 mirror parity for every edited file
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const esbuild = require("esbuild");

console.log("==================================================================");
console.log("🧪 VERIFYING VIDEO FRAME GENERATOR FIXES & LOGO SWAP PARITY");
console.log("==================================================================");

let passedCount = 0;
let totalCount = 0;

function runTest(name, fn) {
  totalCount++;
  try {
    fn();
    console.log(`✅ [PASS] TC${totalCount}: ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`❌ [FAIL] TC${totalCount}: ${name}`);
    console.error(`   Error: ${err.message}`);
    process.exitCode = 1;
  }
}

function evalTs(filePath) {
  const result = esbuild.buildSync({
    entryPoints: [filePath],
    bundle: true,
    write: false,
    format: "cjs",
    platform: "node",
    external: ["fs", "path", "crypto"],
  });
  const jsCode = result.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function("module", "exports", "require", jsCode);
  fn(mod, mod.exports, require);
  return mod.exports;
}

const ROOT = path.join(__dirname, "..");

// TC1: Hindi title cleanup (no '(Video Frame)' in modal header or UserTemplateManager button)
runTest("Video Frame Generator title is pure Hindi without '(Video Frame)'", () => {
  const modalCode = fs.readFileSync(path.join(ROOT, "src/components/DynamicFrameGeneratorModal.tsx"), "utf8");
  const mgrCode = fs.readFileSync(path.join(ROOT, "src/components/UserTemplateManager.tsx"), "utf8");

  assert(modalCode.includes("'B. AI वीडियो फ्रेम जनरेटर'"), "DynamicFrameGeneratorModal missing Hindi title 'B. AI वीडियो फ्रेम जनरेटर'");
  assert(!modalCode.includes("B. AI वीडियो फ्रेम जनरेटर (Video Frame)"), "DynamicFrameGeneratorModal still contains English '(Video Frame)'");
  assert(mgrCode.includes("<span>B. वीडियो फ्रेम जनरेटर</span>"), "UserTemplateManager missing Hindi label");
  assert(!mgrCode.includes("B. वीडियो फ्रेम जनरेटर (Video Frame)"), "UserTemplateManager still contains English '(Video Frame)'");
});

// TC2: Step 3 cleanups (Date, Watermarks, Breaking News Ribbon, PNG/GIF toggle excluded in video mode) + Logo Swap setting
runTest("Step 3 excludes Date, Watermark, Breaking Ribbon & PNG/GIF selector in Video mode and adds Logo Swap toggle", () => {
  const modalCode = fs.readFileSync(path.join(ROOT, "src/components/DynamicFrameGeneratorModal.tsx"), "utf8");

  assert(!modalCode.includes("PNG लोगो (पारदर्शी)"), "Manual PNG logo format toggle must be removed from Step 3");
  assert(!modalCode.includes("GIF लोगो (एनिमेटेड)"), "Manual GIF logo format toggle must be removed from Step 3");
  assert(!modalCode.includes("वीडियो वाटरमार्क सेटिंग्स (Centered Video Watermarks)"), "Frame-level Centered Video Watermarks block must be removed from Step 3");
  assert(modalCode.includes("allowLogoPositionSwitch"), "DynamicFrameGeneratorModal must manage allowLogoPositionSwitch");
  assert(modalCode.includes("लोगो लेफ्ट-राइट स्विच अनुमति"), "Step 3 must show Logo Left-Right Swap toggle for Video mode");

  const stage3Start = modalCode.indexOf("{currentStage === 'ribbon_header_footer' && (");
  assert(stage3Start > 0, "Missing Stage 3 block");
  const dateStampBlockIdx = modalCode.indexOf("डेट स्टैम्प (Date Stamp)", stage3Start);
  assert(dateStampBlockIdx > 0, "Missing Date Stamp section reference in Step 3");
  const guardBeforeDate = modalCode.slice(Math.max(0, dateStampBlockIdx - 600), dateStampBlockIdx);
  assert(guardBeforeDate.includes("generatorMode !== 'video'"), "Date Stamp & AI Watermark grid must be hidden in Video mode");

  const ribbonIdx = modalCode.indexOf("ब्रेकिंग न्यूज़ रिबन (Breaking News Ribbon)", stage3Start);
  assert(ribbonIdx > 0, "Missing Breaking News Ribbon section reference in Step 3");
  const guardBeforeRibbon = modalCode.slice(Math.max(0, ribbonIdx - 600), ribbonIdx);
  assert(guardBeforeRibbon.includes("generatorMode !== 'video'"), "Breaking News Ribbon must be hidden in Video mode");
});

// TC3: Step 4 layer cleanups & unlocked Logo W/H + AI analysis integration
runTest("Step 4 excludes date/watermark/ribbon in Video mode, unlocks Logo W/H inputs & syncs AI footerRect", () => {
  const modalCode = fs.readFileSync(path.join(ROOT, "src/components/DynamicFrameGeneratorModal.tsx"), "utf8");

  assert(!modalCode.includes("W (%) [फिक्स: 22%]"), "Logo width must NOT be locked at 22%");
  assert(!modalCode.includes("H (%) [फिक्स: 9%]"), "Logo height must NOT be locked at 9%");

  const syncStart = modalCode.indexOf("const syncElementsToLayers");
  const syncEnd = modalCode.indexOf("setLayers(newLayers);", syncStart);
  const syncSlice = modalCode.slice(syncStart, syncEnd);
  const dateLayerIdx = syncSlice.indexOf("id: 'layer_date'");
  assert(dateLayerIdx > 0, "Missing layer_date inside syncElementsToLayers");
  assert(syncSlice.slice(Math.max(0, dateLayerIdx - 350), dateLayerIdx).includes("generatorMode !== 'video'"), "layer_date & layer_watermark must be omitted in Video mode");

  const aiApplyStart = modalCode.indexOf("const applyAiAnalysisLayout");
  const aiApplyEnd = modalCode.indexOf("const handleRunAiAnalysis", aiApplyStart);
  const aiApplySlice = modalCode.slice(aiApplyStart, aiApplyEnd);
  assert(aiApplySlice.includes("setFooterRect({") && aiApplySlice.includes("setVideoFooterPosition("), "applyAiAnalysisLayout must sync footerRect & footerPosition in Video mode");
});

// TC4: Step 7 Preview B renders headlines, logo & 3-slice location cleanly above primaryBackgroundAsset
runTest("Step 7 Preview B renders headlines, logo & 3-slice location above primaryBackgroundAsset with accurate ratio scaling", () => {
  const modalCode = fs.readFileSync(path.join(ROOT, "src/components/DynamicFrameGeneratorModal.tsx"), "utf8");

  assert(modalCode.includes("zIndex: 12") && modalCode.includes("zIndex: 25") && modalCode.includes("zIndex: 30") && modalCode.includes("zIndex: 31") && modalCode.includes("zIndex: 50"), "Step 7 Preview B must use explicit zIndex hierarchy above primaryBackgroundAsset");
  assert(modalCode.includes("resolveVideoLogoAndLocationRects") && modalCode.includes("calculateDynamicLocationMetrics"), "Step 7 Preview B must compute 3-slice location metrics & optional logo-location swap");
  assert(modalCode.includes("const canvasH = selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080;"), "Step 7 Preview B must compute accurate canvas height per ratio");
  assert(modalCode.includes("useState<string>(\n    'मध्य प्रदेश में भारी बारिश का अलर्ट जारी, सभी स्कूलों में छुट्टी घोषित'"), "Default Step 7 sample headline should be a clean breaking news sample rather than placeholder instructions");
});

// TC5: Backend /api/dynamic-frames/ai-analyze Video Mode prompt, clamping & cleanup
runTest("server.ts /api/dynamic-frames/ai-analyze supports isVideoMode with tight clamping & no date/watermark output", () => {
  const serverCode = fs.readFileSync(path.join(ROOT, "server.ts"), "utf8");
  const routeIdx = serverCode.indexOf('app.post("/api/dynamic-frames/ai-analyze"');
  assert(routeIdx > 0, "Missing /api/dynamic-frames/ai-analyze route");
  const routeSlice = serverCode.slice(routeIdx, routeIdx + 16000);

  assert(routeSlice.includes("VIDEO NEWS JACKET") && routeSlice.includes("const analysisPrompt = isVideoMode"), "AI analyze endpoint must implement dedicated Video Jacket logic when isVideoMode=true");
  assert(routeSlice.includes("minW: 6, maxW: 19, minH: 3, maxH: 7.5"), "AI analyze endpoint must clamp oversized logo boxes");
  assert(routeSlice.includes("delete parsed.dateRect;") && routeSlice.includes("delete mergedResult.watermarkRect;"), "AI analyze endpoint must omit dateRect/watermarkRect in Video mode");
});

// TC6: resolveVideoLogoAndLocationRects runtime behavior & VideoStudioWeb UI + Export wiring
runTest("resolveVideoLogoAndLocationRects & VideoStudioWeb wire Logo <-> Location Swap and 3-slice badges", () => {
  const { resolveVideoLogoAndLocationRects, normalizeVideoConfig } = evalTs(path.join(ROOT, "src/lib/videoFrameLayoutModel.ts"));

  const origLogo = { x: 65, y: 8, width: 16, height: 6 };
  const origLoc = { x: 5, y: 38, width: 26, height: 4 };

  const unswapped = resolveVideoLogoAndLocationRects(origLogo, origLoc, false);
  assert.deepStrictEqual(unswapped.logoRect, origLogo);
  assert.deepStrictEqual(unswapped.locationRect, origLoc);

  const swapped = resolveVideoLogoAndLocationRects(origLogo, origLoc, true);
  assert.strictEqual(swapped.logoRect.x, 5, "Swapped logo should move horizontally to left Location slot");
  assert(swapped.locationRect.x > 50, `Swapped location should move right to Logo corner: got x=${swapped.locationRect.x}`);
  assert(swapped.locationRect.x + swapped.locationRect.width <= 100 && swapped.logoRect.x + swapped.logoRect.width <= 100, "Swapped boxes must remain within 0..100% bounds");

  const normCfg = normalizeVideoConfig({ allowLogoPositionSwitch: true }, "9:16");
  assert.strictEqual(normCfg.allowLogoPositionSwitch, true, "normalizeVideoConfig must preserve allowLogoPositionSwitch");

  const studioCode = fs.readFileSync(path.join(ROOT, "src/components/VideoStudioWeb.tsx"), "utf8");
  assert(studioCode.includes("isLogoLocationSwapped") && studioCode.includes("canSwapLogoLocation") && studioCode.includes("swapLogoAndLocation: isLogoLocationSwapped"), "VideoStudioWeb must wire user Logo <-> Location swap toggle across preview & export");
  assert(studioCode.includes("calculateDynamicLocationMetrics") && studioCode.includes("toSafeSvgDataUrl"), "VideoStudioWeb dynamic frames must render 3-slice Location Badges cleanly without overflow");
});

// TC7: SHA256 mirror parity between root files and web_studio/ copies
runTest("Root and web_studio/ modified files have identical SHA256 hashes", () => {
  const mirrored = [
    "server.ts",
    "src/types/dynamicFrame.ts",
    "src/lib/videoFrameLayoutModel.ts",
    "src/components/DynamicFrameGeneratorModal.tsx",
    "src/components/UserTemplateManager.tsx",
    "src/components/VideoStudioWeb.tsx",
  ];
  for (const rel of mirrored) {
    const hRoot = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
    const hWeb = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "web_studio", rel))).digest("hex");
    assert.strictEqual(hRoot, hWeb, `SHA256 mismatch for ${rel} vs web_studio/${rel}`);
  }
});

console.log("==================================================================");
console.log(`📊 SUMMARY: ${passedCount}/${totalCount} tests passed.`);
if (passedCount !== totalCount) {
  process.exit(1);
}
console.log("🎉 ALL VIDEO FRAME GENERATOR FIXES & LOGO SWAP INVARIANTS VERIFIED!");
console.log("==================================================================");
