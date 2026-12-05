const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Package Frame Two-Element Composition, Subheadline & Strict Locking...');

// 1. types.ts: packageBgPhoto field
const typesCode = read('src/types.ts');
assert(typesCode.includes('packageBgPhoto?: string;'), 'types.ts must define packageBgPhoto on NewsCardData');
console.log('✅ 1. types.ts defines packageBgPhoto');

// 2. HomeScreenWeb.tsx: Subheadline input in Raw News modal for package_frame
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes("rawNewsType === 'package_frame'") &&
    homeCode.includes('सब-हेडलाइन (Subheadline — हेडर में हेडलाइन के नीचे):'),
  'HomeScreenWeb.tsx must render Subheadline input when package_frame is selected'
);
console.log('✅ 2. HomeScreenWeb.tsx exposes Subheadline input for package_frame');

// 3. App.tsx: Fixed packageBgPhoto vs selectable PNGs in extractedArticlePhotos
const appCode = read('src/App.tsx');
assert(
  appCode.includes("const isPackageMode = post.newsType === 'package_frame';") &&
    appCode.includes('const packageBgPhoto = isPackageMode && post.imageUrl'),
  'App.tsx must isolate packageBgPhoto (fixed primary photo) from additionalPhotos (PNGs)'
);
console.log('✅ 3. App.tsx isolates packageBgPhoto from selectable PNGs');

// 4. CardEditor.tsx: Strict isNewsTypeLocked & Subheadline editor
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes("card.newsType === 'package_frame' && !(rawDfForLock?.newsFrameCategory === 'package_frame' || normCatForLock === 'Package Frames')") &&
    editorCode.includes("card.newsType === 'health'") &&
    editorCode.includes("card.newsType === 'bollywood'") &&
    editorCode.includes("card.newsType === 'suvichar'"),
  'CardEditor.tsx must strictly lock non-matching frames for package_frame, suvichar, health, and bollywood'
);
assert(
  editorCode.includes('पैकेज फ्रेम नियंत्रण (Package Frame Header)'),
  'CardEditor.tsx Step 3 must expose Package Frame Subheadline input'
);
console.log('✅ 4. CardEditor.tsx enforces strict frame locking & Package Frame Subheadline control');

// 5. CardPreview.tsx & CanvasExporter.ts: Two-element rendering (35% opacity upward-blended BG + centered PNG + centered Subheadline)
const previewCode = read('src/components/CardPreview.tsx');
assert(
  previewCode.includes('card.packageBgPhoto') &&
    previewCode.includes('opacity: hasPackagePngOverlay ? 0.35 : 1') &&
    previewCode.includes('(isPackageFrameHeader || isTextBreakingSub) && card.subHeadline'),
  'CardPreview.tsx must render upward-blended packageBgPhoto at 0.35 opacity when PNG cutout is present and centered Subheadline'
);
const exporterCode = read('src/lib/CanvasExporter.ts');
assert(
  exporterCode.includes('if (isPackageFrame && card.packageBgPhoto)') &&
    exporterCode.includes('ctx.globalAlpha = hasPackagePngOverlay ? 0.35 : 1.0;') &&
    exporterCode.includes('// 6.6 PACKAGE FRAME & TEXT BREAKING CENTERED SUBHEADLINE'),
  'CanvasExporter.ts must export upward-blended packageBgPhoto at 35% opacity, centered PNG cutout, and centered Subheadline'
);
console.log('✅ 5. CardPreview.tsx & CanvasExporter.ts implement two-element Package Frame rendering & export');

console.log('\n🎉 ALL PACKAGE FRAME VERIFICATION CHECKS PASSED!');
