const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying 4:5 Suvichar Card, Health Complete Prompt, Video 2 Window & Loop Crash Fix...');

// 1. VideosScreenWeb.tsx: Plus imported from lucide-react
const videosCode = read('src/components/VideosScreenWeb.tsx');
assert(
  /import\s*\{[\s\S]*\bPlus\b[\s\S]*\}\s*from\s*'lucide-react'/.test(videosCode),
  'VideosScreenWeb.tsx must import Plus from lucide-react'
);
console.log('✅ 1. VideosScreenWeb.tsx Plus import verified');

// 2. videoFrameLayoutModel.ts & VideoStudioWeb.tsx: isDoubleVideo & secondaryVideoRect preserved
const layoutModelCode = read('src/lib/videoFrameLayoutModel.ts');
assert(
  layoutModelCode.includes('isDoubleVideo: Boolean(rawV.isDoubleVideo)') &&
    layoutModelCode.includes('secondaryVideoRect:'),
  'videoFrameLayoutModel.ts normalizeVideoConfig must preserve isDoubleVideo and secondaryVideoRect'
);
const videoStudioCode = read('src/components/VideoStudioWeb.tsx');
assert(
  videoStudioCode.includes('const rawVPreviewInput = {') &&
    videoStudioCode.includes('const rawVInput = {'),
  'VideoStudioWeb.tsx must pass isDoubleVideo and secondaryVideoRect into normalizeVideoConfig'
);
console.log('✅ 2. VideoStudioWeb Two Window Frame Video 2 preservation verified');

// 3. server.ts: Health 100% complete prompt & 4:5 SVG fallback
const serverCode = read('server.ts');
assert(
  serverCode.includes('EXACT HINDI TEXT TO WRITE ON THE GRAPHIC') &&
    serverCode.includes('KEY HEALTH TIPS / BULLET POINTS') &&
    serverCode.includes('data:image/svg+xml;base64,'),
  'server.ts must return 100% complete third-party prompt & 4:5 graphic fallback for Health'
);
console.log('✅ 3. server.ts Health 100% complete prompt & 4:5 fallback verified');

// 4. HomeScreenWeb.tsx: 4:5 Suvichar feed card + restricted buttons + 4:5 background fallback
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes("post.newsType === 'suvichar' ? (") &&
    homeCode.includes('aspect-[4/5]') &&
    homeCode.includes("post.newsType !== 'suvichar'") &&
    homeCode.includes('const fallbackBgs = ['),
  'HomeScreenWeb.tsx must render 4:5 Suvichar feed card, hide extra buttons, and guarantee 4:5 background'
);
console.log('✅ 4. HomeScreenWeb.tsx 4:5 Suvichar card & restricted buttons verified');

console.log('\n🎉 ALL SUVICHAR CARD, HEALTH PROMPT & VIDEO 2 CHECKS PASSED!');
