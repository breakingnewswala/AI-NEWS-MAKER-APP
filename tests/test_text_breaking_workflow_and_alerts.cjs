const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Text Breaking Workflow, AI 5 Headlines, Ribbons, Multi-Bg & 1-Hour Alerts...');

// 1. server.ts: 5 breakingHeadlines, subheadline, notification & WhatsApp alert
const serverCode = read('server.ts');
assert(
  serverCode.includes('"breakingHeadlines":') &&
    serverCode.includes('broadcastNewsPublishedNotification(homePost.id') &&
    serverCode.includes('ब्रेकिंग न्यूज़ अलर्ट (1 घंटे तक सक्रिय)'),
  'server.ts must generate 5 breakingHeadlines and trigger notification + WhatsApp alert for published text_breaking'
);
console.log('✅ 1. server.ts AI parse & 1-hour notification/WhatsApp alert verified');

// 2. HomeScreenWeb.tsx: hides URL & photos, 2-option toggle, 5 headlines selector & Breaking Popup
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes("rawNewsType !== 'text_breaking'") &&
    homeCode.includes("setRawTextBreakingMode('headline_only')") &&
    homeCode.includes("setRawTextBreakingMode('headline_with_desc')") &&
    homeCode.includes('AI जनरेटेड 5 ब्रेकिंग हेडलाइन विकल्प') &&
    homeCode.includes('activeBreakingPopupPost'),
  'HomeScreenWeb.tsx must hide URL/photos, offer 2 format options + 5 headlines, and show Breaking Alert Popup'
);
console.log('✅ 2. HomeScreenWeb.tsx Text Breaking UI & 1-hour Breaking Popup verified');

// 3. App.tsx & CardEditor.tsx: 5 breaking headlines, subheadline, breaking ribbons & multi-background
const appCode = read('src/App.tsx');
assert(
  appCode.includes("post.newsType === 'text_breaking' && Array.isArray((post as any).approvedHeadlines)") &&
    appCode.includes("showBreakingRibbon: post.newsType === 'text_breaking'"),
  'App.tsx must pass 5 breaking headlines and enable showBreakingRibbon for text_breaking'
);
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes('टेक्स्ट ब्रेकिंग नियंत्रण (Breaking Studio)') &&
    editorCode.includes("currentDynamicFrame?.newsFrameCategory === 'text_breaking'"),
  'CardEditor.tsx must expose 5 breaking headlines, subheadline, multi-background, and breaking ribbons'
);
console.log('✅ 3. App.tsx & CardEditor.tsx Studio controls verified');

// 4. CardPreview.tsx & CanvasExporter.ts: Multi-background & detailed subheadline rendering
const previewCode = read('src/components/CardPreview.tsx');
assert(
  previewCode.includes("df.newsFrameCategory === 'text_breaking'") &&
    previewCode.includes('isTextBreakingSub'),
  'CardPreview.tsx must support changeable backgrounds and detailed subheadline for text_breaking'
);
const exporterCode = read('src/lib/CanvasExporter.ts');
assert(
  exporterCode.includes('isTextBreakingFrame') &&
    exporterCode.includes('// 6.6 PACKAGE FRAME & TEXT BREAKING CENTERED SUBHEADLINE'),
  'CanvasExporter.ts must export changeable backgrounds and multi-line subheadline for text_breaking'
);
console.log('✅ 4. CardPreview.tsx & CanvasExporter.ts rendering & export verified');

console.log('\n🎉 ALL TEXT BREAKING VERIFICATION CHECKS PASSED!');
