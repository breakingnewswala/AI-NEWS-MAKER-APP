const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. HomeScreenWeb.tsx: 4:5 Package Frame card + Core Primary/PNG rule
const home = read('src/components/HomeScreenWeb.tsx');
assert(home.includes("post.newsType === 'package_frame'"), 'HomeScreenWeb must handle package_frame card');
assert(home.includes('aspect-[4/5]') && home.includes('पैकेज फ्रेम 4:5'), 'HomeScreenWeb package_frame card must be 4:5');
assert(home.includes('opacity: hasPkgPng ? 0.35 : 1'), 'HomeScreenWeb must dim primary photo to 35% when PNG is present and keep 100% otherwise');
assert(home.includes('upwardBlendMask'), 'HomeScreenWeb must blend primary photo upward into background');
assert(home.includes('object-contain object-bottom'), 'HomeScreenWeb must center PNG cutout towards footer with contain');

// 2. App.tsx: Default 4:5 Package Frame fallback
const app = read('src/App.tsx');
assert(app.includes("id: 'df_package_default_4_5'"), 'App.tsx must provide default 4:5 Package Frame fallback');
assert(app.includes("id: 'slot_package_png'") && app.includes("cropMode: 'contain'"), 'App.tsx default Package Frame must include relocatable PNG cutout slot');

// 3. CardPreview.tsx & CanvasExporter.ts: No cover-cropping on PNG cutout + clean upward blend
const preview = read('src/components/CardPreview.tsx');
assert(preview.includes('!(hasPackagePngOverlay && sIdx === 0)'), 'CardPreview must disable topEdgeBlend cover crop when PNG cutout is active');
assert(preview.includes("top: hasPackagePngOverlay ? '22%' : '32%'"), 'CardPreview must position packageBgPhoto towards footer');

const exporter = read('src/lib/CanvasExporter.ts');
assert(exporter.includes('!(hasPackagePngOverlay && sIdx === 0)'), 'CanvasExporter must disable topEdgeBlend cover crop when PNG cutout is active');
assert(exporter.includes('hasPackagePngOverlay ? 0.22 : 0.32'), 'CanvasExporter must match CardPreview packageBgPhoto vertical blend geometry');

// 4. DynamicFrameGeneratorModal.tsx: Package Frame category + BG & Relocatable PNG slot
const gen = read('src/components/DynamicFrameGeneratorModal.tsx');
assert(gen.includes("id: 'package_frame'"), 'DynamicFrameGeneratorModal must include package_frame category');
assert(gen.includes('samplePackageBgUrl'), 'DynamicFrameGeneratorModal must support samplePackageBgUrl for Package Frame');
assert(gen.includes("id: 'slot_package_png'"), 'DynamicFrameGeneratorModal must create relocatable PNG cutout slot for Package Frame');
assert(gen.includes("newsFrameCategory === 'package_frame' || designCategory === 'Package Frames'"), 'DynamicFrameGeneratorModal must enable subheadline layer and preview for Package Frame');

console.log('ALL PACKAGE FRAME 4:5 & AI GENERATOR CHECKS PASSED!');
