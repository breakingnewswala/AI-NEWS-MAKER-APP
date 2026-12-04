const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function bundleModule(entryRel) {
  const out = esbuild.buildSync({
    entryPoints: [path.join(ROOT, entryRel)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    logLevel: 'silent',
    external: ['lucide-react'],
  });
  const code = out.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', code);
  fn(mod.exports, require, mod);
  return mod.exports;
}

console.log('🧪 Verifying Location Extraction, Callouts, Breaking Ribbon, Teardrop Pins & Video Headline Balance...');

// 1. Auto Location Extraction (Tirupati / Andhra Pradesh vs Bhopal profile fallback & "MP" word)
{
  const locUtils = bundleModule('src/lib/locationUtils.ts');
  const speakerUtils = bundleModule('src/lib/speakerUtils.ts');

  const tirupatiTitle = 'क्रॉस वोटिंग करने वाले सांसदों के समर्थन में आए पीएम मोदी, बोले अपने मन की बात सुनने का हक है';
  const tirupatiSummary = 'आंध्र प्रदेश के तिरुपति में आयोजित कार्यक्रम के दौरान प्रधानमंत्री ने MP cross-voting पर बयान दिया।';

  const detected1 = speakerUtils.detectDistrictAndState(tirupatiTitle, tirupatiSummary, '', 'https://example.com/news/tirupati-pm-modi');
  assert.strictEqual(detected1, 'तिरुपति, आंध्र प्रदेश', `Expected तिरुपति, आंध्र प्रदेश, got ${detected1}`);

  // Profile default is Bhopal, M.P., and even if post.location had stale Bhopal, text with तिरुपति must win
  const resolved1 = locUtils.resolveNewsArticleLocation({
    postLocation: 'भोपाल, म.प्र.',
    detectedTextLocation: detected1,
    title: tirupatiTitle,
    summary: tirupatiSummary,
    fallbackProfileLocation: 'भोपाल, म.प्र.',
  });
  assert.strictEqual(resolved1, 'तिरुपति, आ.प्र.', `Expected तिरुपति, आ.प्र., got ${resolved1}`);

  // When only state आंध्र प्रदेश is present alongside "MP" ("Member of Parliament"), must NOT resolve to Bhopal
  const stateOnlySummary = 'आंध्र प्रदेश दौरे पर पीएम मोदी ने क्रॉस वोटिंग पर बड़ा बयान दिया (MP statement)।';
  const detected2 = speakerUtils.detectDistrictAndState(tirupatiTitle, stateOnlySummary, '', '');
  assert.strictEqual(detected2, 'आंध्र प्रदेश', `Expected आंध्र प्रदेश, got ${detected2}`);
  const resolved2 = locUtils.resolveNewsArticleLocation({
    postLocation: 'देश',
    detectedTextLocation: detected2,
    title: tirupatiTitle,
    summary: stateOnlySummary,
    fallbackProfileLocation: 'भोपाल, म.प्र.',
  });
  assert.strictEqual(resolved2, 'आंध्र प्रदेश', `Expected आंध्र प्रदेश instead of Bhopal, got ${resolved2}`);

  // Genuine MP article continues resolving cleanly
  const mpDetected = speakerUtils.detectDistrictAndState('भोपाल में भारी बारिश से जनजीवन प्रभावित', 'प्रशासन ने अलर्ट जारी किया', '', '');
  assert.strictEqual(locUtils.resolveCityWithState(mpDetected), 'भोपाल, म.प्र.');
  console.log('✅ Test 1 Passed: Pan-India / Tirupati & Andhra Pradesh detection overrides Bhopal profile default & avoids MP->Bhopal false match');
}

// 2. Story Callouts: Zero "नीचे", zero Play triangles, categories (breaking/badi_khabar/general/special), <100% scale
{
  const dfMgr = bundleModule('src/lib/dynamicFramesManager.ts');
  const assetDb = JSON.parse(read('asset_libraries_db.json'));

  const callouts = assetDb.filter((i) => i.type === 'callout_png');
  assert(callouts.length >= 12, `Expected >= 12 callouts in asset_libraries_db.json, got ${callouts.length}`);

  const categories = new Set(callouts.map((c) => c.category));
  for (const reqCat of ['breaking', 'badi_khabar', 'general', 'special']) {
    assert(categories.has(reqCat), `Callout category "${reqCat}" missing in asset_libraries_db.json`);
  }

  for (const c of callouts) {
    assert(!String(c.name || '').includes('नीचे'), `Callout name still contains नीचे: ${c.id}`);
    assert(!String(c.url || '').includes('नीचे'), `Callout SVG still contains नीचे: ${c.id}`);
    assert(!/<polygon\b/i.test(String(c.url || '')), `Callout SVG still contains Play <polygon>: ${c.id}`);
  }

  // Verify no stray नीचे callout strings across runtime files
  for (const file of [
    'src/components/CardEditor.tsx',
    'src/components/CardPreview.tsx',
    'src/lib/CanvasExporter.ts',
    'src/components/DynamicFrameGeneratorModal.tsx',
    'src/components/AdminTemplatePlanManager.tsx',
    'src/App.tsx',
  ]) {
    const content = read(file);
    assert(
      !content.includes('नीचे डिस्क्रिप्शन') && !content.includes('नीचे पढ़ें') && !content.includes('नीचे उपलब्ध'),
      `${file} still contains "नीचे" callout copy`
    );
  }

  // Verify <100% slider & default 90% in CardEditor / CardPreview / CanvasExporter
  const editorSrc = read('src/components/CardEditor.tsx');
  assert(editorSrc.includes('const minScale = 0.65;'), 'CardEditor must allow callout scale down to 65%');
  assert(editorSrc.includes('calloutScale ?? 0.90'), 'CardEditor must default callout scale to 90% (<100%)');
  assert(editorSrc.includes("id: 'badi_khabar', label: 'बड़ी खबर'"), 'CardEditor must render बड़ी खबर filter pill');

  const previewSrc = read('src/components/CardPreview.tsx');
  const exporterSrc = read('src/lib/CanvasExporter.ts');
  assert(previewSrc.includes('calloutScale ?? 0.90'), 'CardPreview must match 0.90 default calloutScale');
  assert(exporterSrc.includes('calloutScale ?? 0.90'), 'CanvasExporter must match 0.90 default calloutScale');

  // Verify runtime reconciler heals stale Firestore callout with Play icon / नीचे
  const healed = dfMgr.reconcileAssetLibrariesClient([
    {
      id: 'callout_bully_forward_story',
      type: 'callout_png',
      name: 'Old',
      url: "data:image/svg+xml;utf8,<svg><polygon points='38,24 54,36 38,48'/><text>नीचे</text></svg>",
      updatedAt: 1000,
    },
  ]);
  const cured = healed.find((i) => i.id === 'callout_bully_forward_story');
  assert(cured && !cured.url.includes('नीचे') && !/<polygon\b/i.test(cured.url), 'reconcileAssetLibrariesClient failed to heal stale callout');
  console.log('✅ Test 2 Passed: Callouts cleaned (0 नीचे, 0 Play icons), 4 categories ready, <100% size enabled');
}

// 3. Breaking Ribbon Section in Step 6 & Auto-Enable on Breaking Test Frame
{
  const editorSrc = read('src/components/CardEditor.tsx');
  assert(
    editorSrc.includes('ब्रेकिंग न्यूज़ रिबन (Breaking Ribbon)') &&
      editorSrc.includes('BUILTIN_RIBBONS.map') &&
      editorSrc.includes('showBreakingRibbon'),
    'Step 6 must include Breaking Ribbon control below Story Callout'
  );

  const modalSrc = read('src/components/DynamicFrameGeneratorModal.tsx');
  assert(
    modalSrc.includes('r?.url || ribbonConfig.customRibbonUrl') &&
      modalSrc.includes("nextCat === 'Super Breaking' || nextCat === 'Text Breaking'"),
    'DynamicFrameGeneratorModal must fix r?.url and auto-enable ribbon+callout for Breaking frames'
  );

  const mgrSrc = read('src/components/AdminTemplatePlanManager.tsx');
  assert(
    mgrSrc.includes("category === 'Super Breaking' || category === 'Text Breaking'"),
    'AdminTemplatePlanManager approval must auto-enable ribbon+callout when Test Frame is set to Breaking'
  );
  console.log('✅ Test 3 Passed: Step 6 Breaking Ribbon controls & Breaking frame auto-enable verified');
}

// 4. All Old & New Location Badges Have Teardrop Map Pins + Firestore Self-Heal
{
  const dfMgr = bundleModule('src/lib/dynamicFramesManager.ts');
  const serverSrc = read('server.ts');
  const assetDb = JSON.parse(read('asset_libraries_db.json'));

  const locBadges = assetDb.filter((i) => i.type === 'location_badge');
  assert(locBadges.length >= 16, `Expected >= 16 location badges, got ${locBadges.length}`);
  for (const b of locBadges) {
    assert(/<path[^>]*C/i.test(b.url), `Badge ${b.id} missing Teardrop pin <path>`);
  }

  // Legacy alias loc_style_split_duotone resolves cleanly to teardrop pin
  const aliased = dfMgr.getAssetLibraryItemById('loc_style_split_duotone');
  assert(aliased && /<path[^>]*C/i.test(aliased.url), 'loc_style_split_duotone must resolve to teardrop pin SVG');

  // Legacy frame with dot-only circle SVG gets upgraded automatically by normalizeDynamicFrame
  const normDf = dfMgr.normalizeDynamicFrame({
    id: 'df_old_dot',
    name: 'Old Dot Frame',
    aspectRatio: '4:5',
    headerConfig: {
      locationBadgeAssetId: 'loc_style_split_duotone',
      manualLocationAsset: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72'><circle cx='32' cy='36' r='10' fill='orange'/></svg>",
    },
  });
  assert(
    normDf.headerConfig.locationBadgeAssetId === 'loc_style_dual_tone_split' &&
      /<path[^>]*C/i.test(normDf.headerConfig.manualLocationAsset || ''),
    'normalizeDynamicFrame must upgrade legacy circle-dot location badge SVG to Teardrop pin'
  );

  assert(
    serverSrc.includes('function reconcileBuiltInAssetLibraries') &&
      serverSrc.includes('function sanitizeFrameLegacyAssets'),
    'server.ts must reconcile Firestore asset_libraries & sanitize dynamic_frames on load'
  );
  console.log('✅ Test 4 Passed: All 16 location badges & legacy frames enforce Teardrop Map Pin icons');
}

// 5. Video News Studio & Template Generator Headline Balance & Zero Clipping
{
  const videoModel = bundleModule('src/lib/videoFrameLayoutModel.ts');

  const placeholder = 'यहाँ आपकी वीडियो की मुख्य हेडलाइन दिखाई देगी';
  for (const maxChars of [18, 20, 21, 22]) {
    const lines3 = videoModel.wrapBalancedHeadlineLines(placeholder, maxChars, 3);
    assert(lines3.length === 3, `Expected 3 lines for maxChars=${maxChars}, got ${lines3.length}: ${JSON.stringify(lines3)}`);
    const lastLine = lines3[lines3.length - 1];
    assert(
      lastLine.split(/\s+/).length >= 2 || lastLine.length >= 9,
      `Orphan last line detected at maxChars=${maxChars}: ${JSON.stringify(lines3)}`
    );
  }
  const linesFitsIn2 = videoModel.wrapBalancedHeadlineLines(placeholder, 24, 3);
  assert(linesFitsIn2.length === 2 && linesFitsIn2[0].length >= 14 && linesFitsIn2[1].length >= 14, `Expected balanced 2-line fit for maxChars=24, got ${JSON.stringify(linesFitsIn2)}`);

  const lines2 = videoModel.wrapBalancedHeadlineLines(placeholder, 23, 2);
  assert.strictEqual(lines2.length, 2, `Expected 2 balanced lines, got ${JSON.stringify(lines2)}`);
  assert(lines2[0].length >= 14 && lines2[1].length >= 14, `2-line split imbalanced: ${JSON.stringify(lines2)}`);

  const vStudioSrc = read('src/components/VideoStudioWeb.tsx');
  assert(
    vStudioSrc.includes('heightCappedFontPx') && vStudioSrc.includes('leading-[1.24]'),
    'VideoStudioWeb must apply height-capped font sizing & 1.24 line-height across desktop/mobile frames'
  );

  const modalSrc = read('src/components/DynamicFrameGeneratorModal.tsx');
  assert(
    modalSrc.includes('maxLineCapFont') && modalSrc.includes('previewBoxH'),
    'DynamicFrameGeneratorModal must cap template headline font height inside box to prevent cropping'
  );
  console.log('✅ Test 5 Passed: Video Studio & Template Generator headlines balance cleanly without orphans or cropping');
}

console.log('🎉 ALL 5 DELIVERABLE REGRESSION SUITES PASSED SUCCESSFULLY!');
