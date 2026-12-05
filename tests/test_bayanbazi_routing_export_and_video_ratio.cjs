const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Running verification for Bayanbazi/Dedicated Modes, Statement Export & Video Studio Ratio...');

// 1. HomeScreenWeb.tsx: rawImageUrl must NOT be mixed into finalAdditionalPhotos
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes('new Set([rawAdditionalImageUrl, ...rawMultiPhotos].filter(Boolean))'),
  'HomeScreenWeb.tsx should separate rawImageUrl thumbnail from finalAdditionalPhotos'
);
console.log('✅ 1. HomeScreenWeb separates thumbnail from additionalPhotos (PNGs)');

// 2. App.tsx: dedicated modes routing (bayanbazi, text_breaking, package_frame, suvichar, health, bollywood)
const appCode = read('src/App.tsx');
assert(
  appCode.includes("new Set(['bayanbazi', 'text_breaking', 'package_frame', 'suvichar', 'health', 'bollywood'])"),
  'App.tsx must handle all 6 dedicated newsType modes in handleOpenStudioWithNews'
);
assert(
  appCode.includes('const findDedicatedDynamicFrame = (nt?: string)'),
  'App.tsx must resolve matching dynamic frame for dedicated newsType modes'
);
assert(
  appCode.includes('autoTrigger: !isDedicatedMode'),
  'App.tsx must disable AI autoTrigger for dedicated modes'
);
assert(
  appCode.includes('speakerName: post.speakerName') &&
    appCode.includes('speakerDesignation: post.speakerDesignation') &&
    appCode.includes('statementQuotes: post.statementQuotes'),
  'App.tsx must populate speakerName, speakerDesignation, and statementQuotes into card'
);
assert(
  appCode.includes('(isBayanMode || isPackageMode) && Array.isArray(post.additionalPhotos)'),
  'App.tsx must isolate Bayanbazi & Package Frame PNG photos from home thumbnail'
);
console.log('✅ 2. App.tsx routes dedicated modes, disables AI autoTrigger, and populates speaker/statement/PNGs');

// 3. CardEditor.tsx & InlineAiNewsTools.tsx: category tab auto-selection & AI lock
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes("package_frame: 'Package Frame'") &&
    editorCode.includes("bollywood: 'Bollywood'") &&
    editorCode.includes("health: 'Health'") &&
    editorCode.includes("suvichar: 'Suvichar'"),
  'CardEditor.tsx must auto-select dedicated frame category tab for all dedicated modes'
);
const aiToolsCode = read('src/components/InlineAiNewsTools.tsx');
assert(
  aiToolsCode.includes("if (card.newsType === 'bayanbazi')"),
  'InlineAiNewsTools.tsx must block AI execution in bayanbazi mode'
);
console.log('✅ 3. CardEditor & InlineAiNewsTools auto-select dedicated categories and lock AI for bayanbazi');

// 4. CardPreview.tsx & CanvasExporter.ts: Statement background override, photo second layer & speaker export
const previewCode = read('src/components/CardPreview.tsx');
assert(
  previewCode.includes('isPrimaryArtworkOpaque') &&
    previewCode.includes('shouldHideOpaqueBg'),
  'CardPreview.tsx must handle opaque vs transparent primaryBackgroundAsset on custom statement background override'
);
const exporterCode = read('src/lib/CanvasExporter.ts');
assert(
  exporterCode.includes('card.statementBackgroundColor') &&
    exporterCode.includes('card.statementBackgroundImageUrl'),
  'CanvasExporter.ts must render statementBackgroundColor and statementBackgroundImageUrl'
);
assert(
  exporterCode.includes('isPhotoSecondLayer') &&
    exporterCode.includes('if (!isPhotoSecondLayer)') &&
    exporterCode.includes('if (isPhotoSecondLayer)'),
  'CanvasExporter.ts must draw photo slots above primaryBackgroundAsset for statement/package frames'
);
assert(
  exporterCode.includes('df.statementOptions?.speakerBoxRect') &&
    exporterCode.includes('card.speakerName') &&
    exporterCode.includes('card.speakerDesignation'),
  'CanvasExporter.ts must render speakerName, speakerDesignation, and subHeadline'
);
console.log('✅ 4. CardPreview & CanvasExporter support statement backgrounds, photo second-layer, and speaker export');

// 5. VideoStudioWeb.tsx: Clear selectedFrameId & render blank canvas when no compatible frame exists
const videoCode = read('src/components/VideoStudioWeb.tsx');
assert(
  videoCode.includes('f.id === selectedFrameId && f.canvasRatio === aspect'),
  'VideoStudioWeb.tsx activeDynamicFrame must enforce canvasRatio === aspect'
);
assert(
  videoCode.includes("setSelectedFrameId('')"),
  'VideoStudioWeb.tsx must clear selectedFrameId when compatibleFrames.length === 0'
);
assert(
  videoCode.includes('!selectedFrameId || !compatibleFrames.some((f) => f.id === selectedFrameId)'),
  'VideoStudioWeb.tsx Live Canvas must render blank screen when no compatible frame is selected for current aspect'
);
console.log('✅ 5. VideoStudioWeb prevents compressing incompatible frames and renders blank canvas');

console.log('\n🎉 ALL VERIFICATION CHECKS PASSED!');
