/**
 * Verification Suite: Video Frame PNG Cutout Layering, Headline Font Color Selector,
 * Logo Size Slider (60%-140% DOM & Canvas), Watermark ~20% Below Video Center + X/Y Drag,
 * and Slimmer / Compact Movable Footer Strip.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const bundled = esbuild.buildSync({
    entryPoints: [fullPath],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    target: 'es2020',
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', bundled.outputFiles[0].text);
  fn(mod.exports, require, mod);
  return mod.exports;
}

console.log('🧪 Running Video Frame Cutout, Font Color, Logo Scale, Watermark & Slim Footer verification...');

// 1. Runtime verification on src/lib/videoFrameLayoutModel.ts
const layoutMod = loadTsModule('src/lib/videoFrameLayoutModel.ts');

// 1a. Slimmer default Movable Footer strip (height 5.4%, legacy 8% edge slimmed to 5.6%)
const normalizedDefault = layoutMod.normalizeVideoConfig(undefined, '9:16');
assert.strictEqual(normalizedDefault.footerRect.height, 5.4, 'Default normalized footerRect.height should be 5.4');
assert.strictEqual(normalizedDefault.footerRect.y, 94.6, 'Default normalized footerRect.y should be 94.6');

const normalizedLegacyEdge8 = layoutMod.normalizeVideoConfig({
  footerRect: { x: 0, y: 0, width: 100, height: 8 },
}, '9:16');
assert.strictEqual(
  normalizedLegacyEdge8.footerRect.height,
  5.6,
  'Legacy exact 8% edge footer strip should auto-slim to 5.6%'
);

const authLayers = layoutMod.getAuthoritativeVideoLayers(normalizedDefault, {});
const footerLayer = authLayers.find((l) => l.id === 'layer_footer' || l.type === 'footer');
assert(footerLayer && footerLayer.rect && footerLayer.rect.height <= 5.6, 'Authoritative footer layer height should be slim (<= 5.6%)');

// 1b. Default Watermark ~20% below vertical center of video window + X/Y offset support
const wmDefaultNoOffsets = layoutMod.resolveEffectiveWatermarkRect(normalizedDefault, 0, 0);
const wmWindow = normalizedDefault.videoRect;
const expectedCenterY = wmWindow.y + wmWindow.height * 0.70;
const actualCenterY = wmDefaultNoOffsets.y + wmDefaultNoOffsets.height / 2;
assert(
  Math.abs(actualCenterY - expectedCenterY) < 0.25,
  `Default watermark vertical center (${actualCenterY.toFixed(2)}%) should sit ~20% below video center (~${expectedCenterY.toFixed(2)}%)`
);
assert(
  Math.abs((wmDefaultNoOffsets.x + wmDefaultNoOffsets.width / 2) - (wmWindow.x + wmWindow.width / 2)) < 0.25,
  'Default watermark should be horizontally centered over the video window'
);

const wmShifted = layoutMod.resolveEffectiveWatermarkRect(normalizedDefault, -108, 72);
assert(
  Math.abs(wmShifted.x - (wmDefaultNoOffsets.x + 10)) < 0.25,
  'watermarkOffsetX=72 should shift x right by +10%'
);
assert(
  Math.abs(wmShifted.y - (wmDefaultNoOffsets.y - 10)) < 0.25,
  'watermarkOffsetY=-108 should shift y up by -10%'
);

// Legacy stub (x:80, y:35, width:15, height:3) or (x:32, y:46) should also map cleanly below center
const legacyStubConf = layoutMod.normalizeVideoConfig({
  videoRect: { x: 0, y: 26, width: 100, height: 66 },
  watermarkRect: { x: 80, y: 35, width: 15, height: 3 },
}, '9:16');
const wmFromLegacyStub = layoutMod.resolveEffectiveWatermarkRect(legacyStubConf, 0, 0);
assert(
  wmFromLegacyStub.y > legacyStubConf.videoRect.y + legacyStubConf.videoRect.height * 0.55,
  'Legacy top-corner watermark stub must resolve below video vertical center'
);

// 1c. hasTransparentVideoWindow & drawOverlayWithVideoCutout behavior
assert.strictEqual(typeof layoutMod.hasTransparentVideoWindow, 'function', 'hasTransparentVideoWindow must be exported');
let clipCalled = 0;
let drawImageCalled = 0;
const mockCtx = {
  save: () => {},
  restore: () => {},
  beginPath: () => {},
  rect: () => {},
  clip: () => { clipCalled += 1; },
  drawImage: () => { drawImageCalled += 1; },
};

const fakeOpaqueImg = { complete: true, naturalWidth: 1080, naturalHeight: 1920 };
layoutMod.drawOverlayWithVideoCutout(mockCtx, fakeOpaqueImg, 1080, 1920, { x: 0, y: 32, width: 100, height: 60 });
assert.strictEqual(drawImageCalled, 1, 'drawOverlayWithVideoCutout must always draw overlay image');
assert.strictEqual(clipCalled, 1, 'Without DOM document / opaque JPG, rectangular clip fallback applies cleanly');

// Simulate PNG alpha-transparent window via minimal DOM canvas mock
const prevDoc = global.document;
try {
  global.document = {
    createElement: (tag) => {
      if (tag !== 'canvas') return {};
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          clearRect: () => {},
          drawImage: () => {},
          getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), // all alpha = 0 (transparent cutout)
        }),
      };
    },
  };
  const fakePngImg = { complete: true, naturalWidth: 1080, naturalHeight: 1920 };
  clipCalled = 0;
  drawImageCalled = 0;
  assert.strictEqual(
    layoutMod.hasTransparentVideoWindow(fakePngImg, { x: 0, y: 32, width: 100, height: 60 }),
    true,
    'PNG with transparent alpha hole inside videoRect must return true'
  );
  layoutMod.drawOverlayWithVideoCutout(mockCtx, fakePngImg, 1080, 1920, { x: 0, y: 32, width: 100, height: 60 });
  assert.strictEqual(drawImageCalled, 1, 'Transparent PNG overlay must still be drawn');
  assert.strictEqual(clipCalled, 0, 'Transparent PNG cutout must skip rectangular clip so curved PNG corners stay intact');
} finally {
  if (prevDoc === undefined) delete global.document;
  else global.document = prevDoc;
}

console.log('  ✅ Runtime layout model checks passed (PNG cutout, watermark X/Y below center, slim footer)');

// 2. Source contract checks in VideoStudioWeb.tsx
const studioSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideoStudioWeb.tsx'), 'utf8');

// 2a. PNG Transparent Window detection in Live DOM Preview
assert(
  studioSrc.includes('hasTransparentVideoWindow') &&
    studioSrc.includes('primaryFrameHasAlphaWindow') &&
    studioSrc.includes('clipPath: primaryFrameHasAlphaWindow ? undefined : domCutoutClip') &&
    studioSrc.includes('bg-transparent flex items-center justify-center'),
  'VideoStudioWeb must detect transparent PNG windows and skip rectangular clipPath so curved PNG frame corners stay intact above video'
);

// 2b. Headline Font Color state, UI selector, DOM & Canvas export wiring
assert(
  studioSrc.includes('headlineTextColor') &&
    studioSrc.includes('headlineTextColorOverride') &&
    studioSrc.includes('हेडलाइन फ़ॉन्ट कलर (Headline Font Color)') &&
    studioSrc.includes('baseCol = headlineTextColor || vConf.headlineTextColor'),
  'VideoStudioWeb must expose Headline Font Color selector in Step 3 and wire headlineTextColorOverride to Preview & Export'
);

// 2c. Logo Size Slider 60%-140% & DOM/Canvas parity (no hardcoded vConf.logoScalePct shadow bug)
assert(
  studioSrc.includes('max="140"') &&
    !studioSrc.includes('scale(${(vConf.logoScalePct ?? logoScale) / 100})') &&
    studioSrc.includes('Math.max(0.6, Math.min(1.4, (logoScale ?? vConf.logoScalePct ?? 100) / 100))') &&
    studioSrc.includes('Math.max(0.6, Math.min(1.4, (opts.logoScale ?? vConf.logoScalePct ?? 100) / 100))'),
  'VideoStudioWeb must honor logoScale slider cleanly in both Dynamic DOM Preview & Canvas Export with safe 60%-140% cap'
);

// 2d. Watermark Horizontal X + Vertical Y + Direct Pointer Drag + Safe Zone non-overlap
assert(
  studioSrc.includes('watermarkOffsetX') &&
    studioSrc.includes('क्षैतिज स्थिति (Horizontal X)') &&
    studioSrc.includes('onPointerDown={(e) =>') &&
    studioSrc.includes('resolveEffectiveWatermarkRect(dynVConf, watermarkOffsetY, watermarkOffsetX)') &&
    studioSrc.includes('-bottom-2.5 right-2'),
  'VideoStudioWeb must support Watermark X/Y sliders, direct Live Preview pointer drag, and non-overlapping SAFE ZONE pill'
);

// 2e. Compact / Slim Footer Toggle
assert(
  studioSrc.includes('footerCompactWidth') &&
    studioSrc.includes('Compact Sleek Strip'),
  'VideoStudioWeb must support footerCompactWidth toggle and Canvas/DOM compact width rendering'
);

// 3. DynamicFrameGeneratorModal parity checks
const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/DynamicFrameGeneratorModal.tsx'), 'utf8');
assert(
  modalSrc.includes('height: 5.4') &&
    modalSrc.includes('y: 94.6') &&
    modalSrc.includes('हेडर बार (5.4%)') &&
    modalSrc.includes('{ x: 32, y: 66, width: 36, height: 10 }'),
  'DynamicFrameGeneratorModal must default movable footer to slim 5.4% height and watermark below center (y: 66)'
);

// 4. Root <-> web_studio parity checks
for (const rel of [
  'src/lib/videoFrameLayoutModel.ts',
  'src/components/DynamicFrameGeneratorModal.tsx',
  'src/components/VideoStudioWeb.tsx',
]) {
  const rootContent = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const webContent = fs.readFileSync(path.join(ROOT, 'web_studio', rel), 'utf8');
  assert.strictEqual(rootContent, webContent, `web_studio/${rel} must be 100% synced with root ${rel}`);
}

console.log('  ✅ Source & web_studio sync parity checks passed');
console.log('🎉 ALL Video Frame Cutout, Font Color, Logo Size, Watermark & Slim Footer checks PASSED!');
