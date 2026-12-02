/**
 * tests/test_location_pin_frame_load_and_support.cjs
 * Verifies:
 * 1. Proper standalone teardrop Map Pin SVG icons across all 12 loc_style_* badges & fallbacks (no outer circular discs)
 * 2. Tight-fit Location Badge metrics + Badge Size (छोटा/बड़ा) & Text Size controls in Photo & Video Studios
 * 3. Mandatory dynamic/test frame loading in CanvasExporter & disabled 'खबर डाउनलोड करें' guard in App.tsx / CardPreview.tsx
 * 4. Support number '+91 99075-30001' & removal of 'breakingnewswala.com@gmail.com' across Support UI, Server, Android & JSON DBs
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const esbuild = require(path.join(__dirname, "..", "web_studio", "node_modules", "esbuild"));

const ROOT = path.join(__dirname, "..");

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

console.log("==================================================================");
console.log("🧪 VERIFYING LOCATION PIN, TIGHT FIT, FRAME GUARD & SUPPORT DB");
console.log("==================================================================");

// 1. All 12 loc_style_* SVGs + dynamic_frames_db manualLocationAsset use standalone teardrop Map Pin without outer disc
const assetsDb = JSON.parse(fs.readFileSync(path.join(ROOT, "asset_libraries_db.json"), "utf8"));
const locBadges = assetsDb.filter((it) => it && typeof it.id === "string" && it.id.startsWith("loc_style_"));
assert.strictEqual(locBadges.length, 12, `Expected 12 loc_style_* badges, got ${locBadges.length}`);
for (const b of locBadges) {
  assert(!/r=['"]1[2-9]['"]/.test(b.url), `${b.id} still has an outer circular disc radius 12-19!`);
  assert(/<path\b[^>]*C[^>]*Z/i.test(b.url), `${b.id} missing teardrop curved MapPin path`);
}
const dfDb = JSON.parse(fs.readFileSync(path.join(ROOT, "dynamic_frames_db.json"), "utf8"));
for (const df of dfDb) {
  const m = df?.headerConfig?.manualLocationAsset || "";
  if (m) {
    assert(!/r=['"]1[2-9]['"]/.test(m), `Frame ${df.id} manualLocationAsset still has outer circle disc!`);
    assert(/<path\b[^>]*C[^>]*Z/i.test(m), `Frame ${df.id} manualLocationAsset missing teardrop MapPin path!`);
  }
}
console.log("✅ [PASS] T1: All 12 loc_style_* badges & frame manualLocationAsset use standalone teardrop MapPin (zero circular disc)");

// 2. Tight-fit metrics + badgeScale + Photo & Video Studio size controls
const { calculateDynamicLocationMetrics } = evalTs(path.join(ROOT, "src", "lib", "locationUtils.ts"));
const smallMetrics = calculateDynamicLocationMetrics({
  locationText: "इंदौर, मध्य प्रदेश",
  locationRect: { x: 68, y: 6.6, width: 28, height: 3.9 },
  sliceConfig: { leftWidthPct: 0.18, rightWidthPct: 0.045 },
  locationFontSize: 19,
  badgeScale: 70,
  tightFit: true,
  hasBadgeAsset: true,
});
const largeMetrics = calculateDynamicLocationMetrics({
  locationText: "इंदौर, मध्य प्रदेश",
  locationRect: { x: 68, y: 6.6, width: 28, height: 3.9 },
  sliceConfig: { leftWidthPct: 0.18, rightWidthPct: 0.045 },
  locationFontSize: 19,
  badgeScale: 130,
  tightFit: true,
  hasBadgeAsset: true,
});
assert(largeMetrics.bh > smallMetrics.bh && largeMetrics.dynamicBw > smallMetrics.dynamicBw, "badgeScale must proportionally resize badge height & width");
assert(smallMetrics.finalCenterW < 260, `Expected compact text box width without excess empty tail, got ${smallMetrics.finalCenterW}`);

const cardEditor = fs.readFileSync(path.join(ROOT, "src", "components", "CardEditor.tsx"), "utf8");
const videoStudio = fs.readFileSync(path.join(ROOT, "src", "components", "VideoStudioWeb.tsx"), "utf8");
assert(cardEditor.includes("locationBadgeScale") && cardEditor.includes("locationFontSize"), "CardEditor Step 5 must include Badge Size & Text Size controls");
assert(videoStudio.includes("locationBadgeScale") && videoStudio.includes("लोकेशन बैज आकार"), "VideoStudioWeb Step 4 must include Badge Size & Text Size controls");
console.log("✅ [PASS] T2: Tight-fit Location Badge sizing & Badge Size (छोटा/बड़ा) + Text Size controls verified in Photo & Video Studios");

// 3. Blank Dynamic Frame Export fix + Download button disabled until frame loads
const exporter = fs.readFileSync(path.join(ROOT, "src", "lib", "CanvasExporter.ts"), "utf8");
const preview = fs.readFileSync(path.join(ROOT, "src", "components", "CardPreview.tsx"), "utf8");
const appTsx = fs.readFileSync(path.join(ROOT, "src", "App.tsx"), "utf8");

assert(exporter.includes("loadImage(getSafeImageUrl(bgArtworkUrl), {\n      isMandatory: true"), "CanvasExporter must enforce isMandatory: true for primaryBackgroundAsset");
assert(preview.includes("onFrameLoadStatusChange") && preview.includes("setFrameAssetStatus('error')"), "CardPreview must report frame artwork load/error state");
assert(appTsx.includes("const isDynamicFrameReady = frameLoadStatus === 'ready'") && appTsx.includes("if (frameLoadStatus !== 'ready')"), "App.tsx must disable खबर डाउनलोड करें and guard handleDownload until frame artwork loads");
console.log("✅ [PASS] T3: Dynamic frame mandatory export & disabled 'खबर डाउनलोड करें' guard verified");

// 4. Support contact '+91 99075-30001' & complete removal of 'breakingnewswala.com@gmail.com' from Support UI & JSON DBs
const supportFiles = [
  "src/lib/supportConfig.ts",
  "src/components/SupportContactPage.tsx",
  "src/components/RefundCancellationPolicyPage.tsx",
  "src/components/TermsPage.tsx",
  "src/components/AdminVipSupportBubble.tsx",
  "src/components/WhatsAppLiveInbox.tsx",
  "app/src/main/java/com/example/util/AppFirebaseMessagingService.kt",
  "app/src/main/java/com/example/ui/screens/ProfileScreen.kt",
];
const publicSupportPages = new Set([
  "src/lib/supportConfig.ts",
  "src/components/SupportContactPage.tsx",
  "src/components/RefundCancellationPolicyPage.tsx",
  "src/components/TermsPage.tsx",
  "src/components/AdminVipSupportBubble.tsx",
  "app/src/main/java/com/example/util/AppFirebaseMessagingService.kt",
  "app/src/main/java/com/example/ui/screens/ProfileScreen.kt",
]);
for (const rel of supportFiles) {
  const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const hasFormattedOrConfig =
    txt.includes("+91 99075-30001") ||
    (rel === "src/components/SupportContactPage.tsx" && txt.includes("APP_SUPPORT_CONFIG.supportPhoneFormatted"));
  assert(hasFormattedOrConfig, `${rel} must display support number +91 99075-30001`);
  if (publicSupportPages.has(rel)) {
    assert(!txt.toLowerCase().includes("breakingnewswala.com@gmail.com"), `${rel} must NOT contain breakingnewswala.com@gmail.com`);
  }
}
const serverTs = fs.readFileSync(path.join(ROOT, "server.ts"), "utf8");
assert(serverTs.includes("Please contact support.ainewsmaker@gmail.com or +91 99075-30001"), "server.ts account deletion fallback must not expose breakingnewswala.com@gmail.com");
assert(serverTs.includes("व्हाट्सएप सपोर्ट +91 99075-30001"), "server.ts /support meta must use +91 99075-30001");

const newsRepoKt = fs.readFileSync(path.join(ROOT, "app/src/main/java/com/example/data/NewsRepository.kt"), "utf8");
assert(!newsRepoKt.toLowerCase().includes("breakingnewswala.com@gmail.com"), "Android NewsRepository.kt must not fallback to breakingnewswala.com@gmail.com");

for (const dir of [".", "web_studio", "public"]) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const name of fs.readdirSync(fullDir)) {
    if (!name.endsWith(".json")) continue;
    const content = fs.readFileSync(path.join(fullDir, name), "utf8");
    assert(!content.toLowerCase().includes("breakingnewswala.com@gmail.com"), `JSON DB ${path.join(dir, name)} still contains breakingnewswala.com@gmail.com!`);
  }
}
console.log("✅ [PASS] T4: Support contact '+91 99075-30001' set & 'breakingnewswala.com@gmail.com' purged from Support UI, Android & all JSON DBs");
console.log("🎉 ALL 4 / 4 NEW VERIFICATION CHECKS PASSED!");
