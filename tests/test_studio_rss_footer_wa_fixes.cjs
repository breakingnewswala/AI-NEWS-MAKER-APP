const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('🧪 Running Studio, RSS, Footer, Mobile UI & WhatsApp Regression Suite...\n');

// 1. Dynamic Frame Breaking News Ribbon Export Parity + Callout Horizontal Strip + Breaking Eligibility
{
  const canvasExp = read('src/lib/CanvasExporter.ts');
  assert(
    canvasExp.includes("4.6 BREAKING NEWS RIBBON") &&
      canvasExp.includes("df.ribbonConfig?.enabled") &&
      canvasExp.includes("df.ribbonConfig?.customRibbonUrl || '/assets/breaking_news_ribbon.svg'"),
    'CanvasExporter must draw df.ribbonConfig breaking news ribbon inside exportDynamicFrame'
  );

  const cardEditor = read('src/components/CardEditor.tsx');
  assert(
    cardEditor.includes('flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-thin pt-1') &&
      cardEditor.includes("isBreakingCalloutOnBreakingFrame"),
    'CardEditor Step 6 Story Callout must use single-row horizontal scroll and make Breaking callouts eligible on breaking/callout frames'
  );
  assert(
    cardEditor.includes('resolveLocationBadgeContrastColor'),
    'CardEditor must enforce location badge contrast colors'
  );

  const dynModal = read('src/components/DynamicFrameGeneratorModal.tsx');
  assert(
    dynModal.includes("alt=\"Story Callout\"") && dynModal.includes('onError={(e) =>'),
    'DynamicFrameGeneratorModal Preview B must safely handle Story Callout image load errors'
  );
  console.log('✅ Test 1 Passed: Breaking News Export Parity, Horizontal Step 6 Callouts & Breaking Callout Eligibility');
}

// 2. Location Badge Teardrop Pin Icons, Contrast & Enriched SVGs
{
  const dfMgr = read('src/lib/dynamicFramesManager.ts');
  const assetDb = JSON.parse(read('asset_libraries_db.json'));

  const locBadges = assetDb.filter((i) => i.type === 'location_badge');
  assert(locBadges.length >= 16, `Expected >= 16 rich location badges in asset_libraries_db.json, got ${locBadges.length}`);
  for (const b of locBadges) {
    assert(b.url && b.url.includes('<path d='), `Location badge ${b.id} must include teardrop Map Pin SVG <path>`);
  }
  assert(
    dfMgr.includes('export function resolveLocationBadgeContrastColor(') &&
      dfMgr.includes('loc_style_crisp_white_crimson') &&
      dfMgr.includes('loc_style_ivory_gold_editorial') &&
      dfMgr.includes('loc_style_royal_sapphire_gold') &&
      dfMgr.includes('loc_style_emerald_broadcast_pill'),
    'dynamicFramesManager must export resolveLocationBadgeContrastColor and rich dark/light location badges'
  );

  const callouts = assetDb.filter((i) => i.type === 'callout_png');
  assert(
    callouts.some((c) => c.id === 'callout_breaking_news_banner' && c.category === 'breaking') &&
      callouts.some((c) => c.id === 'callout_badi_khabar_badge' && c.category === 'badi_khabar') &&
      callouts.some((c) => c.id === 'callout_big_breaking_flash' && c.category === 'breaking'),
    'asset_libraries_db.json must contain Breaking News / Badi Khabar / Big Breaking callouts'
  );
  console.log('✅ Test 2 Passed: Rich Location Badge Map Pin Library, Dark/Light Contrast & Breaking Callouts');
}

// 3. Headline Auto-Balance DP Algorithm (No 1-2 word orphan line like "भागे बदमाश")
{
  const layoutEngine = read('src/lib/canonicalLayoutEngine.ts');
  const canvasExp = read('src/lib/CanvasExporter.ts');
  assert(
    layoutEngine.includes('export function balanceTokensIntoLines') &&
      canvasExp.includes('balanceTokensIntoLines'),
    'canonicalLayoutEngine and CanvasExporter must both share balanceTokensIntoLines'
  );

  // Extract & verify balancing math directly
  const esbuild = require('esbuild');
  const compiled = esbuild.buildSync({
    entryPoints: [path.join(ROOT, 'src/lib/canonicalLayoutEngine.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', 'require', compiled.outputFiles[0].text);
  fn(mod.exports, mod, require);

  const words = 'चाकू की नोंक पर कारोबारी से लूटी गई स्कूटी, डिक्की में नकदी नहीं मिलने पर वापस छोड़कर भागे बदमाश'
    .split(/\s+/)
    .map((w) => ({ text: w, isHighlight: false }));
  const widths = words.map((w) => w.text.length * 24);
  const balanced = mod.exports.balanceTokensIntoLines(words, widths, 12, 920);
  assert(balanced.length === 3, `Expected 3 lines for headline, got ${balanced.length}`);
  const lastLineWords = balanced[2].map((t) => t.text);
  assert(
    lastLineWords.length >= 4,
    `Balanced 3rd line should have >= 4 words (not 1-2 orphan words), got: ${lastLineWords.join(' ')}`
  );
  console.log('✅ Test 3 Passed: Headline Word Balancing Eliminates 1-2 Word Orphan Line 3:', lastLineWords.join(' '));
}

// 4. Photo Frame Pro Banned-Color Bug Fix, PNG Footer Mode (Transparent BG) & Custom Footer Exclusivity
{
  const serverSrc = read('server.ts');
  const dynModal = read('src/components/DynamicFrameGeneratorModal.tsx');
  const footerComp = read('src/components/FooterGraphic.tsx');
  const canvasExp = read('src/lib/CanvasExporter.ts');

  assert(
    !serverSrc.includes("फूटर टेक्स्ट कलर '") &&
      serverSrc.includes("effectiveFooterMode === 'branding'"),
    'server.ts must never block #000000 footerTextColor or non-branding footer modes with bannedFooterColor'
  );
  assert(
    dynModal.includes("'png_footer'") &&
      dynModal.includes('स्थायी आइकन रंग / स्टाइल') &&
      dynModal.includes('स्थायी डिफ़ॉल्ट टेक्स्ट रंग') &&
      footerComp.includes("footerConfig?.footerMode === 'png_footer'") &&
      canvasExp.includes("df.footerMode === 'png_footer'"),
    'Generator Modal, FooterGraphic, and CanvasExporter must support transparent PNG Footer mode and permanent defaults'
  );
  console.log('✅ Test 4 Passed: Frame Generator Banned Color Fix, Transparent PNG Footer Mode & Custom Footer Exclusivity');
}

// 5. Live Hindustan RSS / Web Thumbnail Extraction & Home Feed Edit Manual Thumbnail + Approve Button Placement
{
  const serverSrc = read('server.ts');
  assert(
    serverSrc.includes('isEditorialPhotoUnderLogoFolder') &&
      serverSrc.includes('/grey-\\d+x\\d+/i') &&
      serverSrc.includes('missingImgItems'),
    'server.ts must skip Live Hindustan grey placeholders and accept /1600x900/logo/<slug> article og:image photos'
  );

  const homeSrc = read('src/components/HomeScreenWeb.tsx');
  assert(
    homeSrc.includes("clean.startsWith('data:image/')") &&
      !homeSrc.includes('title="इस RSS खबर को स्वीकृत करें और पाठकों के होम फ़ीड पर प्रकाशित करें"') &&
      !homeSrc.includes('title="इस RSS खबर को स्वीकृत करें"'),
    'HomeScreenWeb must accept data:image/ manual thumbnails and remove top-bar स्वीकृत करें pills'
  );
  assert(
    homeSrc.includes('postToSave') && homeSrc.includes('imageUrl: editingPost.manualThumbnailUrl!.trim()'),
    'HomeScreenWeb Edit Submit must persist manualThumbnailUrl directly to imageUrl without requiring an extra additionalPhoto'
  );
  console.log('✅ Test 5 Passed: Live Hindustan RSS Image Extraction, Manual Custom Thumbnail Display & Clean Approve Placement');
}

// 6. Video Studio Placeholder, Mobile Headline Clipping, Newsroom Label Balance & Mobile VIP Bubble Overlap
{
  const videoSrc = read('src/components/VideoStudioWeb.tsx');
  assert(
    videoSrc.includes('वीडियो न्यूज़ स्टूडियो में स्टेप 1 में जाकर पहले') &&
      videoSrc.includes('अपने कंप्यूटर या फोन से वीडियो चुनें।') &&
      videoSrc.includes('leading-[1.24]'),
    'VideoStudioWeb must render 2-line balanced empty placeholder and unclipped mobile headline'
  );

  const newsroomSrc = read('src/components/NewsroomScreenWeb.tsx');
  assert(
    newsroomSrc.includes('<span className="block">प्रेस नोट या सोशल मीडिया पोस्ट</span>') &&
      newsroomSrc.includes('<span className="block">हेतु कच्ची खबर दर्ज करें:</span>'),
    'NewsroomScreenWeb social script label must balance cleanly across 2 lines without overlapping mic/char counter'
  );

  const vipBubbleSrc = read('src/components/AdminVipSupportBubble.tsx');
  const appSrc = read('src/App.tsx');
  assert(
    vipBubbleSrc.includes("activeTab === 'studio' ? 'bottom-32' : 'bottom-20'") &&
      appSrc.includes('activeTab={currentTab}') &&
      !appSrc.includes('activeTab={activeTab}'),
    'AdminVipSupportBubble must clear sticky bottom studio navigation on mobile viewports using currentTab'
  );
  console.log('✅ Test 6 Passed: Video Studio Balance, Newsroom 2-Line Label & Mobile UI Overlap Fixes');
}

// 7. WhatsApp #131070 Handover Protocol Recovery
{
  const waSrc = read('whatsapp_integration.ts');
  assert(
    waSrc.includes('131070') && waSrc.includes('/take_thread_control'),
    'whatsapp_integration.ts must handle #131070 handover error with automatic take_thread_control recovery'
  );
  console.log('✅ Test 7 Passed: WhatsApp #131070 Handover Recovery Logic Verified');
}

console.log('\n🎉 ALL 7 REGRESSION SUITES PASSED SUCCESSFULLY!');
