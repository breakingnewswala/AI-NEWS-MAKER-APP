/**
 * tests/test_photo_studio_fixes_verification.cjs
 * Empirical verification suite for Photo News Studio fixes:
 * 1. All 12 loc_style_* location badges use genuine Map Pin SVGs, no 8-digit RGBA hex, and non-overflowing width metrics
 * 2. Channel Logo horizontal corner alignment parity + 3-slice & font auto-shrink parity in CardPreview & CanvasExporter
 * 3. AI Core Rule: no wrong/fallback headline on Gemini key pool failure + Option 1 (विकल्प 1) avoids short body fragments
 * 4. New news always opens on default Red Theme (graphic_001), test frames hidden from non-admins, eligible frames primary & non-eligible preview-only
 * 5. Root vs web_studio/ SHA256 mirror parity for every edited file
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const esbuild = require("esbuild");

console.log("==================================================================");
console.log("🧪 VERIFYING PHOTO NEWS STUDIO FIXES & INVARIANTS");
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

function decodeDataSvg(url) {
  assert(typeof url === "string" && url.startsWith("data:image/svg+xml"), "Expected SVG data URL");
  const commaIdx = url.indexOf(",");
  assert(commaIdx > 0, "Malformed SVG data URL");
  const meta = url.slice(0, commaIdx);
  const body = url.slice(commaIdx + 1);
  if (meta.includes(";base64")) {
    return Buffer.from(body, "base64").toString("utf8");
  }
  return body.replace(/%23/gi, "#").replace(/%3C/gi, "<").replace(/%3E/gi, ">");
}

const dbRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "asset_libraries_db.json"), "utf8"));
const dbItems = Array.isArray(dbRaw) ? dbRaw : (Array.isArray(dbRaw.assets) ? dbRaw.assets : dbRaw.items || []);
const locStyleIds = dbItems.filter((it) => it && typeof it.id === "string" && it.id.startsWith("loc_style_")).map((it) => it.id);

// TC1: asset_libraries_db.json loc_style_* SVG map pin geometry & opaque colors
runTest("All 12 loc_style_* badges in asset_libraries_db.json use Map Pin SVGs without 8-digit hex", () => {
  assert.strictEqual(locStyleIds.length, 12, `Expected 12 loc_style_* items, found ${locStyleIds.length}`);
  for (const id of locStyleIds) {
    const item = dbItems.find((it) => it.id === id);
    assert(item, `Missing ${id} in asset_libraries_db.json`);
    const svg = decodeDataSvg(item.url);
    assert(
      /<path\b/i.test(svg) && /C/i.test(svg) && /Z/i.test(svg),
      `${id} SVG should contain a curved vector <path ...C...Z> Map Pin icon`
    );
    assert(
      !/#[0-9a-fA-F]{8}\b/.test(svg),
      `${id} SVG must not contain 8-digit RGBA hex colors (incompatible with some Canvas/WebView renderers)`
    );
    assert(item.sliceConfig && item.sliceConfig.leftWidthPct <= 0.25 && item.sliceConfig.rightWidthPct <= 0.12, `${id} sliceConfig out of bounds`);
  }
});

// TC2: dynamicFramesManager.ts & DynamicFrameGeneratorModal.tsx contain updated Map Pin SVGs without 8-digit hex
runTest("dynamicFramesManager.ts & DynamicFrameGeneratorModal.tsx sync all 12 Map Pin SVGs", () => {
  for (const rel of ["src/lib/dynamicFramesManager.ts", "src/components/DynamicFrameGeneratorModal.tsx"]) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const id of locStyleIds) {
      assert(code.includes(id), `${rel} missing ${id}`);
    }
    const locSectionStart = code.indexOf("loc_style_classic_ribbon_pin");
    const locSectionEnd = code.indexOf("callout_", locSectionStart);
    const slice = code.slice(locSectionStart, locSectionEnd > locSectionStart ? locSectionEnd : locSectionStart + 35000);
    assert(!/#[0-9a-fA-F]{8}\b/.test(slice), `${rel} loc_style block still has 8-digit RGBA hex`);
  }
});

// TC3: calculateDynamicLocationMetrics runtime calculation for Indore & Beohari
runTest("calculateDynamicLocationMetrics prevents clipping for 'इंदौर, म.प्र.' & 'ब्यौहारी, म.प्र.'", () => {
  const { calculateDynamicLocationMetrics, formatCleanLocationText } = evalTs(path.join(ROOT, "src/lib/locationUtils.ts"));
  assert.strictEqual(formatCleanLocationText("इंदौर, मध्य प्रदेश"), "इंदौर, म.प्र.");
  assert.strictEqual(formatCleanLocationText("ब्यौहारी, मध्य प्रदेश"), "ब्यौहारी, म.प्र.");

  for (const city of ["इंदौर, म.प्र.", "ब्यौहारी, म.प्र.", "संजय गांधी राष्ट्रीय उद्यान, भोपाल"]) {
    const m = calculateDynamicLocationMetrics({
      locationText: city,
      locationRect: { x: 5, y: 4, width: 28, height: 4.2 },
      sliceConfig: { leftWidthPct: 0.21, rightWidthPct: 0.09 },
      locationFontSize: 22,
      hasBadgeAsset: true,
      canvasWidth: 1080,
      canvasHeight: 1350,
    });
    const approxTextW = Math.round(city.length * m.fontSize * 0.92);
    assert(m.finalCenterW >= approxTextW + 76 || m.dynamicBw >= Math.round(1080 * 0.72) - 1, `Insufficient box width for "${city}": ${JSON.stringify(m)}`);
    assert(m.leftDestW > 0 && m.rightDestW > 0 && m.bh >= 52 && m.bh <= 68, `Unexpected badge height/slices for "${city}": ${JSON.stringify(m)}`);
  }
});

// TC4: CanvasExporter.ts & CardPreview.tsx logo alignment & 3-slice + vector pin parity
runTest("CanvasExporter.ts & CardPreview.tsx enforce logo corner alignment & 3-slice auto-shrink parity", () => {
  const exporter = fs.readFileSync(path.join(ROOT, "src/lib/CanvasExporter.ts"), "utf8");
  const preview = fs.readFileSync(path.join(ROOT, "src/components/CardPreview.tsx"), "utf8");

  assert(
    exporter.includes("lRect.x > 50") && exporter.includes("lx + Math.max(0, lw - drawW)") && exporter.includes("lRect.x > 25"),
    "CanvasExporter missing corner horizontal logo alignment"
  );
  assert(
    preview.includes("lRectX > 50 ? 'justify-end' : lRectX > 25 ? 'justify-center' : 'justify-start'"),
    "CardPreview missing matching horizontal flex alignment"
  );
  assert(
    exporter.includes("while (ctx.measureText(cleanLocText).width > finalCenterW - 24 && fontSize > 14)"),
    "CanvasExporter missing location font auto-shrink loop"
  );
  assert(
    exporter.includes("Crisp White Vector Map Pin Icon (100% reliable vector, zero network asset dependency)"),
    "CanvasExporter missing vector map pin invariant comment"
  );
  assert(!exporter.includes("'📍'"), "CanvasExporter must use vector map pin instead of 📍 emoji in dynamic badge fallback");
  assert(preview.includes("leftSlicePct = sliceConfig?.leftWidthPct ?? 0.21"), "CardPreview DynamicLocationBadgePreview missing default 0.21 left slice");
});

// TC5: AI Core Rule (error on pool exhaustion, zero local headline fallback) & Option 1 headline accuracy
runTest("AI Core Rule blocks fake fallback headlines & Option 1 avoids short body fragments", () => {
  const serverCode = fs.readFileSync(path.join(ROOT, "server.ts"), "utf8");
  assert(!serverCode.includes('actualProvider = "local-fallback"'), "server.ts /api/process-news-command must not generate local-fallback headlines");
  assert(serverCode.includes('errorCode: "ALL_API_KEYS_UNAVAILABLE"') && serverCode.includes("res.status(503).json"), "server.ts must return 503 error when Gemini key pool fails");

  const regenIdx = serverCode.indexOf('app.post("/api/regenerate-headlines"');
  assert(regenIdx > 0, "Missing /api/regenerate-headlines route");
  const regenEnd = serverCode.indexOf("return res.status(503).json", regenIdx);
  const regenSlice = serverCode.slice(regenIdx, regenEnd > regenIdx ? regenEnd + 300 : regenIdx + 35000);
  assert(regenSlice.includes("catch (geminiErr") && regenSlice.includes("mapAiPoolErrorToUserResponse(geminiErr)"), "/api/regenerate-headlines must surface mapped Gemini error instead of silent fallback");

  const { fitHeadlinesTo5TierRanges } = evalTs(path.join(ROOT, "src/lib/speakerUtils.ts"));
  const badShortFragment = "इस परियोजना पर कुल 175 करोड़ रुपये की लागत आई"; // 44 chars (< 55)
  const trueHeadline = "इंदौर में 175 करोड़ रुपये की लागत से निर्मित मध्य प्रदेश का पहला लेवल-2 फ्लाईओवर मेट्रो लाइन के ऊपर से गुजरेगा";
  const opt3 = "इंदौर में निर्मित यह विशेष फ्लाईओवर राज्य का पहला लेवल-2 ढांचा है, जिसे मेट्रो ट्रैक के ऊपर से वाहनों के लिए तैयार किया गया";
  const opt4 = "इस महत्वाकांक्षी परियोजना का मुख्य उद्देश्य शहर में यातायात के दबाव को कम करना और नागरिकों को निर्बाध आधुनिक परिवहन सुविधा देना है";
  const opt5 = "इंदौर में बुनियादी ढांचे के विकास को एक नया आयाम देते हुए 175 करोड़ की लागत से मध्य प्रदेश का पहला लेवल-2 फ्लाईओवर तैयार किया गया है";

  const tiered = fitHeadlinesTo5TierRanges([badShortFragment, trueHeadline, opt3, opt4, opt5]);
  assert.strictEqual(tiered.length, 5, "Should return 5 headline options");
  assert.notStrictEqual(tiered[0], badShortFragment, "विकल्प 1 must NOT select a short < 55 char body fragment over the true headline");
  assert(tiered[0].length >= 55, `Expected विकल्प 1 to be >= 55 chars, got ${tiered[0].length}: "${tiered[0]}"`);
});

// TC6: Default Red Frame ('graphic_001'), Test frame exclusion, and category/plan preview-only lock
runTest("App.tsx & CardEditor.tsx reset new news to graphic_001, prioritize eligible frames & gate locked previews", () => {
  const appCode = fs.readFileSync(path.join(ROOT, "src/App.tsx"), "utf8");
  const editorCode = fs.readFileSync(path.join(ROOT, "src/components/CardEditor.tsx"), "utf8");

  assert(!appCode.includes("previousFrameId") && appCode.includes("frameDesign: 'graphic_001'") && appCode.includes("templateId: 'graphic_001'"), "App.tsx must initialize new studio news to graphic_001");
  assert(appCode.includes("isActiveFrameEligible") && appCode.includes("handleDownload"), "App.tsx must enforce isActiveFrameEligible on download and step navigation");
  assert(editorCode.includes("/^test\\b/i.test("), "CardEditor.tsx must exclude test frames for non-admin users");
  assert(editorCode.includes("isCurrentFrameEligible") && editorCode.includes("newStep > 2") && editorCode.includes("अन्य पैकेज फ्रेम्स — केवल लाइव प्रीव्यू"), "CardEditor.tsx must prioritize eligible frames and block Steps > 2 when previewing locked frames");
  assert(editorCode.includes("डिफ़ॉल्ट रेड थीम चुनें"), "CardEditor.tsx must provide quick return to default red theme in lock banner");
});

// TC7: SHA256 mirror parity between root files and web_studio/ copies
runTest("Root and web_studio/ modified files have identical SHA256 hashes", () => {
  const mirrored = [
    "asset_libraries_db.json",
    "server.ts",
    "src/App.tsx",
    "src/components/CardEditor.tsx",
    "src/components/CardPreview.tsx",
    "src/components/DynamicFrameGeneratorModal.tsx",
    "src/lib/CanvasExporter.ts",
    "src/lib/dynamicFramesManager.ts",
    "src/lib/locationUtils.ts",
    "src/lib/speakerUtils.ts",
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
console.log("🎉 ALL PHOTO NEWS STUDIO DELIVERABLES & PARITY VERIFIED!");
console.log("==================================================================");
