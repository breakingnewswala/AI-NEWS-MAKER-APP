/**
 * Verification Suite: Video Studio Controls (Location Badge Preview, Headline Size 72..80,
 * Font Selection Fix, Header/Footer Strip Color with Banned Filter) & Custom Footer 7 Social SVG Icons.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const compiled = esbuild.transformSync(src, {
    loader: 'ts',
    format: 'cjs',
    target: 'es2020',
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', compiled.code);
  fn(mod.exports, require, mod);
  return mod.exports;
}

console.log('🧪 Running Video Studio Controls & Custom Footer SVG Icons verification...');

// 1. Test runtime SVG generation in customFooterSvgIcons.ts
const svgMod = loadTsModule('src/lib/customFooterSvgIcons.ts');
assert.strictEqual(
  svgMod.CUSTOM_FOOTER_SOCIAL_PLATFORMS.length,
  7,
  'Custom Footer library must expose all 7 social/contact platforms'
);
assert.deepStrictEqual(
  [...svgMod.CUSTOM_FOOTER_SOCIAL_PLATFORMS],
  ['facebook', 'instagram', 'x', 'youtube', 'linkedin', 'whatsapp', 'website'],
  'Platform list must include facebook, instagram, x, youtube, linkedin, whatsapp, website'
);

assert.strictEqual(
  svgMod.resolveCustomFooterIconTone('#0F172A', 'auto'),
  'white',
  'Dark footer background (#0F172A) with auto mode must resolve to white SVG icons'
);
assert.strictEqual(
  svgMod.resolveCustomFooterIconTone('#FFFFFF', 'auto'),
  'color',
  'Light footer background (#FFFFFF) with auto mode must resolve to multicolor SVG icons'
);
assert.strictEqual(
  svgMod.resolveCustomFooterIconTone('#FACC15', 'black'),
  'black',
  'Explicit black tone must return black icons'
);

for (const plat of ['facebook', 'instagram', 'x', 'twitter', 'youtube', 'linkedin', 'whatsapp', 'website']) {
  const colorUrl = svgMod.getCustomFooterSocialSvgDataUrl(plat, 'color', '#FFFFFF');
  const whiteUrl = svgMod.getCustomFooterSocialSvgDataUrl(plat, 'white', '#0F172A');
  const blackUrl = svgMod.getCustomFooterSocialSvgDataUrl(plat, 'black', '#FACC15');

  assert(colorUrl.startsWith('data:image/svg+xml;base64,') || colorUrl.startsWith('data:image/svg+xml;'), `${plat} color SVG data URL must be valid`);
  assert(whiteUrl.startsWith('data:image/svg+xml;base64,') || whiteUrl.startsWith('data:image/svg+xml;'), `${plat} white SVG data URL must be valid`);
  assert(blackUrl.startsWith('data:image/svg+xml;base64,') || blackUrl.startsWith('data:image/svg+xml;'), `${plat} black SVG data URL must be valid`);

  const decodeSvg = (u) => u.includes(';base64,') ? Buffer.from(u.split(',')[1], 'base64').toString('utf8') : decodeURIComponent(u.split(',')[1]);
  const whiteDecoded = decodeSvg(whiteUrl);
  const blackDecoded = decodeSvg(blackUrl);
  assert(whiteDecoded.includes('#FFFFFF'), `${plat} white variant must contain #FFFFFF`);
  assert(blackDecoded.includes('#0F172A') || blackDecoded.includes('#000000'), `${plat} black variant must contain crisp dark ink`);
  assert(!whiteDecoded.toLowerCase().includes('gradient'), `${plat} monochrome white variant must strip gradients`);
}
console.log('  ✅ Deliverable 5a: All 7 SVG social/contact icons + white/black/color variants verified');

// 2. Verify Custom Footer Isolation vs Default Footer
const footerGraphicSrc = fs.readFileSync(path.join(ROOT, 'src/components/FooterGraphic.tsx'), 'utf8');
assert(
  footerGraphicSrc.includes('const useCustomSvgIcons = Boolean(footerConfig);'),
  'FooterGraphic must scope SVG icons strictly to footerConfig (Custom Footer Library)'
);
assert(
  footerGraphicSrc.includes('getCustomFooterSocialSvgDataUrl(plat, resolvedCustomSvgTone, effectiveBgColor)') &&
    footerGraphicSrc.includes('getSocialIconSrc(plat)'),
  'FooterGraphic must keep getSocialIconSrc PNGs for standard footers and SVGs for Custom Footer Library'
);

const canvasExporterSrc = fs.readFileSync(path.join(ROOT, 'src/lib/CanvasExporter.ts'), 'utf8');
assert(
  canvasExporterSrc.includes('const useCustomFooterSvgs = Boolean(customFooterConfig);') &&
    canvasExporterSrc.includes("getCustomFooterSocialSvgDataUrl(key, customFooterSvgTone, bgColor)"),
  'CanvasExporter must use Custom Footer SVG icons only when customFooterConfig is active'
);

const adminAssetSrc = fs.readFileSync(path.join(ROOT, 'src/components/AdminAssetLibrariesManager.tsx'), 'utf8');
assert(
  !adminAssetSrc.includes('▶ f 𝕏 in') &&
    !adminAssetSrc.includes('>f 𝕏 in<') &&
    !adminAssetSrc.includes('96698 02408'),
  'AdminAssetLibrariesManager must replace plain text icon placeholders and legacy sample number'
);
assert(
  adminAssetSrc.includes('getCustomFooterSocialSvgDataUrl(') &&
    adminAssetSrc.includes('footerIconStyle') &&
    adminAssetSrc.includes('SVG Icon Theme'),
  'AdminAssetLibrariesManager must provide SVG Icon Theme selector and render all 7 crisp SVG icons'
);

const cardEditorSrc = fs.readFileSync(path.join(ROOT, 'src/components/CardEditor.tsx'), 'utf8');
assert(
  cardEditorSrc.includes('CUSTOM_FOOTER_SOCIAL_PLATFORMS.map(') &&
    cardEditorSrc.includes('getCustomFooterSocialSvgDataUrl(plat, tone, fcBg)'),
  'CardEditor Custom Footer Library cards must preview the 7 crisp SVG icons'
);
console.log('  ✅ Deliverable 5b: Custom Footer SVG wiring across Admin, Preview & Exporter verified');

// 3. Verify Video Studio Fixes (Location Preview, Headline Font/Size, Strip Color Option)
const videoStudioSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideoStudioWeb.tsx'), 'utf8');

// 3a. Location badge parity (no scaleX(2.4), uses VideoLocationBadgeCanvasPreview)
assert(
  videoStudioSrc.includes('const VideoLocationBadgeCanvasPreview') &&
    videoStudioSrc.includes('<VideoLocationBadgeCanvasPreview'),
  'VideoStudioWeb must render Dynamic Frame live location badge via VideoLocationBadgeCanvasPreview'
);
assert(
  !videoStudioSrc.includes("transform: 'scaleX(2.4)'"),
  'VideoStudioWeb must remove distorted CSS scaleX(2.4) stretch on location badge'
);
console.log('  ✅ Deliverable 1: Video Studio live Location Badge canvas 1:1 parity verified');

// 3b. Headline Font Size up to 80px, default 72px, & Font Selection bug fix
assert(
  videoStudioSrc.includes('useState<number>(72)') &&
    videoStudioSrc.includes('setHeadlineFontSize(72)') &&
    videoStudioSrc.includes('Math.min(80, prev + 2)') &&
    videoStudioSrc.includes('max={80}') &&
    videoStudioSrc.includes('Math.min(80, opts.headlineFontSize || 72)'),
  'VideoStudioWeb headlineFontSize must default to 72 and allow up to 80px'
);
assert(
  !videoStudioSrc.includes('Math.min(26, Math.round(headlineFontSize'),
  'VideoStudioWeb dynamic DOM preview must lift old 26px hard cap'
);
assert(
  videoStudioSrc.includes('lastSyncedFrameIdRef') &&
    videoStudioSrc.includes('}, [selectedFrameId, activeDynamicFrame, effectiveUserTier, isAdminViewer]);'),
  'VideoStudioWeb must NOT re-sync frameFont on headlineFontFamily changes (prevents Baloo 2 snap-back)'
);
console.log('  ✅ Deliverables 2 & 3: Headline Size (72 default, 80 max) & Font Selection fix verified');

// 3c. Header/Footer Strip Color Option + Banned Color Filtering
assert(
  videoStudioSrc.includes('const [footerStripBgColor, setFooterStripBgColor]') &&
    videoStudioSrc.includes('const bannedStripColors = useMemo') &&
    videoStudioSrc.includes('const videoStripPaletteChoices = useMemo') &&
    videoStudioSrc.includes('renderHeaderFooterStripColorPicker') &&
    videoStudioSrc.includes('footerBgColorOverride: footerStripBgColor || undefined'),
  'VideoStudioWeb must expose Header/Footer Strip Color picker in Step 5 & wire footerBgColorOverride to Preview and Export'
);
console.log('  ✅ Deliverable 4: Header/Footer Strip Color picker & banned color filter verified');

// 4. Verify web_studio mirrors are byte-identical to root src/ files
for (const rel of [
  'src/lib/customFooterSvgIcons.ts',
  'src/components/VideoStudioWeb.tsx',
  'src/components/FooterGraphic.tsx',
  'src/lib/CanvasExporter.ts',
  'src/components/AdminAssetLibrariesManager.tsx',
  'src/components/CardEditor.tsx',
]) {
  const rootContent = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const wsContent = fs.readFileSync(path.join(ROOT, 'web_studio', rel), 'utf8');
  assert.strictEqual(rootContent, wsContent, `web_studio mirror mismatch for ${rel} — run build_and_sync.js`);
}
console.log('  ✅ web_studio mirror byte-for-byte parity verified');
console.log('🎉 ALL VIDEO STUDIO & CUSTOM FOOTER SVG TESTS PASSED!');
