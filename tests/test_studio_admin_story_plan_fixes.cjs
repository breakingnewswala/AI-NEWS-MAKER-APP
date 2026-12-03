/**
 * Comprehensive Verification Suite:
 * 1. Photo Studio Headline Font Rendering & Fallback Fix (Poppins / Devanagari preload + no Baloo 2 fallback)
 * 2. Admin Video & Reels Single-Line Toolbar (एडिट, कॉइन, बोनस Green/Red toggle, हाईलाइट, Trash2 icon)
 * 3. Newsroom Pre-Publish Modal (Removed Open-in-Studio button + inline 2nd/circle photo upload)
 * 4. Social Media Story Generator (Distinct Headline & Sub-Headline, Profile Logo PNG, Vector Location Pin, Contrast Callout, Complete Profile SVG Footer)
 * 5. Membership Plans (VIP DESK = 99 daily cards, PRO -> VIP DESK rank 4 upgrade fix, synced daily video limit)
 * 6. Signup Support Contact (+91 99075-30001 & support.ainewsmaker@gmail.com)
 * 7. Coin Wallet Single-Line Special Coin Rates (without 50%/30% discount tags)
 * 8. Admin Video Template Control (Test Frames 2-top/4-bottom; Published Frames top Preview + balanced bottom actions)
 * 9. Video Studio Frame Categories Order (TEST_FRAMES first, Regular -> Clean -> Three Line -> Two Line -> Breaking -> Viral)
 * 10. Root <-> web_studio Source Parity
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (typeof global.localStorage === 'undefined') {
    const store = new Map();
    global.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
  }
  const res = esbuild.buildSync({
    entryPoints: [fullPath],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    target: 'es2020',
    external: ['firebase', 'firebase/*'],
  });
  const mod = { exports: {} };
  const stubRequire = (id) => {
    if (String(id).startsWith('firebase')) {
      return new Proxy({}, { get: () => () => ({}) });
    }
    return require(id);
  };
  const fn = new Function('exports', 'require', 'module', res.outputFiles[0].text);
  fn(mod.exports, stubRequire, mod);
  return mod.exports;
}

console.log('🧪 Running 9-Fix Comprehensive Verification Suite...');

// 1. Photo News Studio Headline Font Rendering & Devanagari Preload
{
  const indexHtml = readText('index.html');
  assert.ok(
    !indexHtml.includes('as="style" onload="this.onload=null;this.rel=\'stylesheet\'"'),
    'index.html must load Google Fonts stylesheet synchronously without deferred onload'
  );
  assert.ok(
    indexHtml.includes('fonts.googleapis.com/css2?') && indexHtml.includes('Poppins') && indexHtml.includes('Baloo+2'),
    'index.html must include synchronous Google Fonts stylesheet for Poppins & Baloo 2'
  );

  const cardPreview = readText('src/components/CardPreview.tsx');
  assert.ok(cardPreview.includes('headline_font_loaded'), 'CardPreview must listen for headline_font_loaded');
  assert.ok(cardPreview.includes('fontReadyTick'), 'CardPreview must recompute layout on fontReadyTick');
  assert.ok(
    !cardPreview.includes('card.headlineFontFamily ? `"${card.headlineFontFamily}", "Baloo 2"'),
    'CardPreview must NOT hardcode Baloo 2 immediately after selected card.headlineFontFamily'
  );
  assert.ok(
    cardPreview.includes('"Noto Sans Devanagari", sans-serif'),
    'CardPreview must fall back to Noto Sans Devanagari instead of Baloo 2'
  );

  const cardEditor = readText('src/components/CardEditor.tsx');
  assert.ok(
    cardEditor.includes('document.fonts.load') && cardEditor.includes('headline_font_loaded'),
    'CardEditor must trigger document.fonts.load with Devanagari sample and dispatch headline_font_loaded'
  );

  const canvasExporter = readText('src/lib/CanvasExporter.ts');
  assert.ok(
    canvasExporter.includes('अआइईउऊकखगघचजटठडढणतथदधनपफबभमयरलवशषसह') &&
      canvasExporter.includes("'Poppins'") &&
      canvasExporter.includes('devaSample'),
    'CanvasExporter must preload Devanagari glyph faces for Poppins and other headline fonts'
  );
  console.log('  ✅ 1. Photo Studio Headline Font Fix verified');
}

// 2. Admin Video & Reels Single-Line Toolbar
{
  const videosSrc = readText('src/components/VideosScreenWeb.tsx');
  assert.ok(
    videosSrc.includes('flex-nowrap') &&
      videosSrc.includes('एडिट') &&
      videosSrc.includes('कॉइन') &&
      videosSrc.includes('बोनस') &&
      videosSrc.includes('bg-emerald-600') &&
      videosSrc.includes('bg-red-600'),
    'VideosScreenWeb admin toolbar must keep एडिट, कॉइन, Green/Red बोनस, हाईलाइट & Trash2 on a single flex-nowrap line'
  );
  assert.ok(videosSrc.includes('>हाईलाइट</span>'), 'Highlight button label must be concise (हाईलाइट)');
  assert.ok(!videosSrc.includes('<span>हाईलाइट करें</span>'), 'Highlight button must drop करें');
  assert.ok(!videosSrc.includes('<span>हटाएं</span>'), 'Delete button must use Trash2 icon only without हटाएं label');
  console.log('  ✅ 2. Admin Video & Reels Single-Line Toolbar verified');
}

// 3. Newsroom Pre-Publish Modal
{
  const homeSrc = readText('src/components/HomeScreenWeb.tsx');
  assert.ok(
    !homeSrc.includes('इस खबर से स्टूडियो खोलें'),
    'Newsroom approval modal must remove इस खबर से स्टूडियो खोलें button'
  );
  assert.ok(
    !homeSrc.includes('handleOpenStudioFromApproval'),
    'Unused handleOpenStudioFromApproval handler must be removed cleanly'
  );
  assert.ok(
    homeSrc.includes('approvalSecondPhotoUrl') &&
      (homeSrc.includes("approvalLayoutMode === 'double'") || homeSrc.includes("approvalLayoutMode === 'inset-circle'")),
    'Newsroom approval modal must support inline 2nd/circle photo upload for double & inset-circle layouts'
  );
  console.log('  ✅ 3. Newsroom Pre-Publish Modal verified');
}

// 4. Social Media Story Generator
{
  const storyModal = readText('src/components/SocialMediaStoryModal.tsx');
  assert.ok(
    storyModal.includes('extractDistinctStoryHeadlineAndSubheadline'),
    'SocialMediaStoryModal must separate concise headline from distinct summary subheadline'
  );
  assert.ok(
    storyModal.includes('customSubheadline,') && storyModal.includes('customLocation,'),
    'SocialMediaStoryModal Canvas useEffect deps must include customSubheadline so edits trigger redraw'
  );
  assert.ok(
    storyModal.includes('channelLogoPngUrl') &&
      storyModal.includes('formatCleanLocationText') &&
      storyModal.includes('getCustomFooterSocialSvgDataUrl') &&
      storyModal.includes('resolveCustomFooterIconTone'),
    'SocialMediaStoryModal Canvas must draw profile logo, vector location pin, and complete SVG profile footer'
  );
  assert.ok(
    storyModal.includes('पूरी खबर सोशल मीडिया पर पढ़ें'),
    'SocialMediaStoryModal must render legible full story callout CTA'
  );

  const storyTemplates = readText('src/components/AdminStoryTemplateControl.tsx');
  const calloutMatches = storyTemplates.match(/पूरी खबर सोशल मीडिया पर पढ़ें/g) || [];
  assert.ok(
    calloutMatches.length >= 4,
    `All 4 starter story templates must define पूरी खबर सोशल मीडिया पर पढ़ें CTA (found ${calloutMatches.length})`
  );
  console.log('  ✅ 4. Social Media Story Generator verified');
}

// 5. Membership Plans (VIP DESK = 99 & PRO -> VIP DESK Upgrade Fix)
{
  const pkgSrc = readText('src/components/PackagePurchaseModal.tsx');
  assert.ok(
    pkgSrc.includes('ultra: 4') &&
      pkgSrc.includes("'vip desk': 4") &&
      pkgSrc.includes('rawDailyCards >= 999 ? 99 : rawDailyCards') &&
      pkgSrc.includes('currentRank < 4'),
    'PackagePurchaseModal must assign rank 4 to VIP DESK (ultra) so PRO (rank 3) upgrades show VIP DESK cleanly and dailyCards cap at 99'
  );

  const planMgr = loadTsModule('src/lib/userPlanManager.ts');
  const plans = planMgr.getPlansCatalog ? planMgr.getPlansCatalog() : [];
  assert.ok(!JSON.stringify(plans).includes('99999'), 'userPlanManager catalog must not contain 99999');

  const jsonCatalog = readText('plans_catalog_database.json');
  assert.ok(!jsonCatalog.includes('99999'), 'plans_catalog_database.json must replace 99999 with 99');
  assert.ok(jsonCatalog.includes('"maxGraphicsPerDay": 99'), 'plans_catalog_database.json VIP DESK must use maxGraphicsPerDay: 99');

  const serverTs = readText('server.ts');
  assert.ok(!serverTs.includes('maxGraphicsPerDay: 99999'), 'server.ts DEFAULT_PLANS_CATALOG must not have 99999');

  const profileSrc = readText('src/components/ProfileScreenWeb.tsx');
  assert.ok(
    profileSrc.includes('getDailyVideoLimitForPlan') && profileSrc.includes('दैनिक वीडियो सीमा'),
    'ProfileScreenWeb must render synced दैनिक वीडियो सीमा alongside 99 daily cards for VIP DESK'
  );
  console.log('  ✅ 5. Membership Plans (99 VIP DESK + PRO->VIP upgrade + video quota sync) verified');
}

// 6. Signup Support Contact
{
  const authSrc = readText('src/components/AuthWelcomeScreen.tsx');
  assert.ok(!authSrc.includes('9425008598'), 'AuthWelcomeScreen must not reference old +91 9425008598 number');
  const newPhoneMatches = authSrc.match(/99075-30001/g) || [];
  const emailMatches = authSrc.match(/support\.ainewsmaker@gmail\.com/g) || [];
  assert.ok(newPhoneMatches.length >= 2, 'AuthWelcomeScreen desktop & mobile support cards must display +91 99075-30001');
  assert.ok(emailMatches.length >= 2, 'AuthWelcomeScreen desktop & mobile support cards must display support.ainewsmaker@gmail.com');
  console.log('  ✅ 6. Signup Support Contact verified');
}

// 7. Coin Wallet Single-Line Special Coin Rates
{
  const coinSrc = readText('src/components/CoinRechargeModal.tsx');
  assert.ok(!coinSrc.includes('50% छूट') && !coinSrc.includes('30% छूट'), 'CoinRechargeModal must remove 50% and 30% discount tags');
  assert.ok(
    coinSrc.includes('99 कॉइन') && coinSrc.includes('139 कॉइन') && coinSrc.includes('flex-nowrap'),
    'CoinRechargeModal special coin rates must render cleanly on a single line'
  );
  console.log('  ✅ 7. Coin Wallet Single-Line Special Rates verified');
}

// 8. Admin Video Template Control
{
  const adminVideoSrc = readText('src/components/AdminVideoTemplateControl.tsx');
  assert.ok(
    adminVideoSrc.includes('grid grid-cols-2 gap-1.5') &&
      adminVideoSrc.includes('स्वीकृत करें') &&
      adminVideoSrc.includes('अस्वीकार करें') &&
      adminVideoSrc.includes('!frame.isTestFrame') &&
      adminVideoSrc.includes('वीडियो फ्रेम प्रीव्यू देखें'),
    'AdminVideoTemplateControl must format Test frames (2-top / 4-bottom) and Published frames (top Preview + 4 balanced bottom controls)'
  );
  console.log('  ✅ 8. Admin Video Template Control verified');
}

// 9. Video Studio Frame Categories Order (Runtime & Source)
{
  const dynFrameMod = loadTsModule('src/types/dynamicFrame.ts');
  const expectedOrder = [
    'TEST_FRAMES',
    'Regular Frame',
    'Clean Frame',
    'Three Line Frame',
    'Two Line Frame',
    'Breaking Frame',
    'Viral Frame',
  ];
  assert.deepStrictEqual(
    [...dynFrameMod.VIDEO_FRAME_CATEGORIES],
    expectedOrder,
    'VIDEO_FRAME_CATEGORIES runtime order must put TEST_FRAMES first followed by Regular -> Clean -> Three Line -> Two Line -> Breaking -> Viral'
  );
  const videoStudioSrc = readText('src/components/VideoStudioWeb.tsx');
  const orderSectionStart = videoStudioSrc.indexOf('const standardOrder = [');
  const orderSection = videoStudioSrc.slice(orderSectionStart, orderSectionStart + 380);
  const idxReg = orderSection.indexOf("'Regular Frame'");
  const idxClean = orderSection.indexOf("'Clean Frame'");
  const idxThree = orderSection.indexOf("'Three Line Frame'");
  const idxTwo = orderSection.indexOf("'Two Line Frame'");
  const idxBreaking = orderSection.indexOf("'Breaking Frame'");
  const idxViral = orderSection.indexOf("'Viral Frame'");
  assert.ok(
    idxReg !== -1 && idxReg < idxClean && idxClean < idxThree && idxThree < idxTwo && idxTwo < idxBreaking && idxBreaking < idxViral,
    'VideoStudioWeb standardOrder must match canonical category order after TEST_FRAMES'
  );
  console.log('  ✅ 9. Video Studio Frame Categories Order verified');
}

// 10. Root <-> web_studio Source Parity
{
  const mirroredFiles = [
    'index.html',
    'plans_catalog_database.json',
    'server.ts',
    'src/types/dynamicFrame.ts',
    'src/lib/userPlanManager.ts',
    'src/lib/CanvasExporter.ts',
    'src/components/CardEditor.tsx',
    'src/components/CardPreview.tsx',
    'src/components/VideosScreenWeb.tsx',
    'src/components/HomeScreenWeb.tsx',
    'src/components/AdminStoryTemplateControl.tsx',
    'src/components/SocialMediaStoryModal.tsx',
    'src/components/PackagePurchaseModal.tsx',
    'src/components/ProfileScreenWeb.tsx',
    'src/components/AuthWelcomeScreen.tsx',
    'src/components/CoinRechargeModal.tsx',
    'src/components/AdminVideoTemplateControl.tsx',
    'src/components/VideoStudioWeb.tsx',
  ];
  for (const rel of mirroredFiles) {
    const rootBuf = fs.readFileSync(path.join(ROOT, rel));
    const wsBuf = fs.readFileSync(path.join(ROOT, 'web_studio', rel));
    assert.ok(Buffer.compare(rootBuf, wsBuf) === 0, `web_studio parity mismatch for ${rel}`);
  }
  console.log(`  ✅ 10. Root <-> web_studio byte-for-byte parity verified (${mirroredFiles.length} files)`);
}

console.log('\n🎉 ALL 9 FIX VERIFICATIONS PASSED!\n');
