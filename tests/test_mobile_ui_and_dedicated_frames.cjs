const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Mobile UI Audit, GIF/DevMode, Dedicated Frames & Graphic Frame Generator...');

// 1. Mobile UI: Analytics Board & Category Management
const adminMgr = read('src/components/AdminPlansAndPackagesManager.tsx');
assert(
  adminMgr.includes('grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'),
  'Analytics Board should use balanced 3-column mobile grid for News, Video, and Refresh'
);
assert(
  adminMgr.includes('flex-1 min-w-0 bg-slate-900 border border-slate-700'),
  'Category Management input must have min-w-0 to prevent mobile right-edge overflow'
);

// 2. Mobile UI: Scroll-to-Top vs VIP Support non-overlap & Ticker & Pending Contrast
const home = read('src/components/HomeScreenWeb.tsx');
const videos = read('src/components/VideosScreenWeb.tsx');
assert(
  home.includes('fixed bottom-20 left-3 sm:left-auto sm:bottom-16 sm:right-5'),
  'HomeScreenWeb scroll-to-top button must not overlap VIP Support on mobile or desktop'
);
assert(
  videos.includes('fixed bottom-20 left-3 sm:left-auto sm:bottom-16 sm:right-5'),
  'VideosScreenWeb scroll-to-top button must not overlap VIP Support on mobile or desktop'
);
assert(
  !home.includes('LIVE BULLETIN'),
  'HomeScreenWeb ticker should remove redundant LIVE BULLETIN badge'
);
assert(
  home.includes("adminPendingOnly ? 'text-slate-950' : 'text-amber-500'"),
  'HomeScreenWeb pending RSS button icon must have high contrast when active'
);

// 3. GIF Upload & Development Mode
const profile = read('src/components/ProfileScreenWeb.tsx');
const server = read('server.ts');
assert(
  profile.includes("['pro', 'professional', 'vip', 'vip desk', 'ultra'].some"),
  'ProfileScreenWeb GIF upload must support all Pro/VIP tier/planName variants'
);
assert(
  profile.includes("await ensureAuthToken().catch(() => {});") &&
    profile.includes("'x-admin-email': cleanEmail"),
  'ProfileScreenWeb Development Mode toggle must ensure auth token and send x-admin-email'
);
assert(
  profile.includes('डेवलपमेंट मोड अपडेट नहीं हो सका'),
  'ProfileScreenWeb Development Mode toggle must surface server errors instead of failing silently'
);
assert(
  server.includes('firestoreWriteDoc("system_config", "development_mode", state)'),
  'server.ts must persist Development Mode state to Firestore as well as local file'
);

// 4. Raw News & Home Cards: Bayanbazi visibility, Suvichar, Health, Text Breaking, Package Frame
assert(
  home.includes('if (!isManualRawNewsPost(p) && !isPostMatchingAssignedCategory(p))'),
  'HomeScreenWeb filteredPosts must bypass regional RSS category filter for manual raw news (e.g. bayanbazi)'
);
assert(
  home.includes('getAdminAuthHeadersAsync().catch(() => ({}))') &&
    home.includes('सुविचार साफ़ करें / रिफ्रेश करें'),
  'HomeScreenWeb Suvichar generator must send auth headers and provide Suvichar refresh/clear button'
);
assert(
  home.includes("post.newsType === 'health'") &&
    home.includes("post.newsType === 'text_breaking'") &&
    home.includes("post.subheadline || (post as any).subHeadline"),
  'HomeScreenWeb must render 4:5 cards for health and text_breaking and display subheadline on package_frame'
);
assert(
  home.includes("!['suvichar', 'health', 'text_breaking', 'package_frame'].includes(post.newsType || '')"),
  'HomeScreenWeb must hide Website & Social Story buttons on dedicated 4:5 cards'
);
assert(
  home.includes('5 ब्रेकिंग हेडलाइन्स (पहली हेडलाइन होम कार्ड पर दिखेगी):') &&
    home.includes('सब-हेडलाइन्स (2-3 वैकल्पिक सब-हेडलाइन):'),
  'HomeScreenWeb Text Breaking modal must provide 5 headline inputs and 2-3 subheadline inputs'
);
assert(
  server.includes('const tipsSvg = tips') &&
    server.includes('subheadlines: Array.isArray(payload.subheadlines)'),
  'server.ts must generate rich 4:5 health SVG fallback and persist text_breaking subheadlines'
);

// 5. App.tsx Studio routing
const app = read('src/App.tsx');
assert(
  app.includes("!['suvichar', 'health', 'text_breaking'].includes(post.newsType || '')") &&
    app.includes("id: 'slot_subheadline_1'"),
  'App.tsx must suppress missing-photo warning for suvichar/health/text_breaking and include subheadline slot in package_frame'
);

// 6. Graphic Frame Generator tab in Template Manager
const tm = read('src/components/UserTemplateManager.tsx');
const dfgm = read('src/components/DynamicFrameGeneratorModal.tsx');
assert(
  tm.includes('F. ग्राफिक फ्रेम जनरेटर') &&
    tm.includes('initialNewsFrameCategory={selectedGeneratorCategory}'),
  'UserTemplateManager must include Section F Graphic Frame Generator tab with 5 dedicated frame launchers'
);
assert(
  dfgm.includes('initialNewsFrameCategory?: NewsFrameCategory') &&
    dfgm.includes("{ id: 'suvichar'") &&
    dfgm.includes("{ id: 'health'") &&
    dfgm.includes("{ id: 'bollywood'"),
  'DynamicFrameGeneratorModal must support initialNewsFrameCategory for suvichar, health, text_breaking, bollywood, package_frame'
);

// 7. Follow-up Fixes: DevMode Firestore read, Username no-spaces, Raw News persistence & Suvichar prompt/upload
assert(
  profile.includes('Authorization: `Bearer ${token}`') &&
    server.includes('loadDevelopmentModeStateAsync'),
  'Development Mode must attach explicit Bearer token and load from Firestore fallback'
);
assert(
  !profile.includes("username: currentUser?.username || (isAinewsAdmin ? 'AI News Maker'") &&
    profile.includes("isAinewsAdmin ? 'ainewsmaker'") &&
    server.includes('match.username.replace(/\\s+/g, "")'),
  'Social username must never default to or persist with spaces'
);
assert(
  server.includes('app.post("/api/admin/raw-news", requireAdminMiddleware') &&
    server.includes('homePost: createdHomePost') &&
    home.includes('const recentManual = (prev || []).filter'),
  'Raw News POST must use requireAdminMiddleware, persist base64 images to URL, and preserve recent manual posts'
);
assert(
  home.includes('handleGenerateSuvicharPrompt') &&
    !home.includes('सिंगल 4:5 सुविचार ग्राफिक अपलोड करें'),
  'Suvichar must provide ChatGPT prompt copy and use Suvichar Background Library instead of single graphic upload'
);

// 8. Latest Batch: DevMode 404 route order, App.tsx post crash, Frame visibility, Banned footer colors, Video BGM/fit, Asset Libraries
const cardEditor = read('src/components/CardEditor.tsx');
const videoStudio = read('src/components/VideoStudioWeb.tsx');
const audioEng = read('src/lib/newsAudioEngine.ts');
const assetMgr = read('src/components/AdminAssetLibrariesManager.tsx');

assert(
  server.indexOf('app.post("/api/admin/development-mode"') < server.indexOf('app.all("/api/*"'),
  'server.ts must register /api/admin/development-mode BEFORE the /api/* 404 catch-all'
);
assert(
  /const handleUpdateCard = \(updates: Partial<NewsCardData>\) => \{\s+isGraphicDownloadedRef\.current = false;/.test(app),
  'App.tsx handleUpdateCard must not reference undefined post variable'
);
assert(
  dfgm.includes('visible: old.visible !== undefined ? old.visible : nl.visible') &&
    dfgm.includes('testFrameTargetCategory'),
  'DynamicFrameGeneratorModal must preserve layer visibility across canvas edits and support test frame targetCategory'
);
assert(
  cardEditor.includes('bannedArr.includes(p.color.toUpperCase())'),
  'CardEditor must enforce bannedFooterColors array while allowing remaining colors'
);
assert(
  home.includes('border-2 border-amber-400 ring-1 ring-amber-400/60') &&
    home.includes('title="सुविचार एडिट करें / कस्टम इमेज अपलोड करें"'),
  'HomeScreenWeb Suvichar card must have yellow border and Edit button next to Bonus'
);
assert(
  audioEng.includes('public startExportBgm(') &&
    videoStudio.includes('newsAudio.startExportBgm(') &&
    videoStudio.includes('doesHeadlineOverflow') &&
    videoStudio.includes('/api/music-library?tier='),
  'VideoStudioWeb must export synthesized/library BGM, prevent headline overflow, and load Admin Music Library'
);
assert(
  assetMgr.includes('1. लोकेशन लाइब्रेरी') &&
    assetMgr.includes('4. फुटर लाइब्रेरी') &&
    assetMgr.includes('applyBackgroundCrop') &&
    tm.includes('{(isMasterAdmin || isAdmin) && ('),
  'AdminAssetLibrariesManager must show 4 renamed tabs, Auto-Cropper, and be visible to Admins'
);

console.log('✅ All Mobile UI Audit, GIF/DevMode, Dedicated Frames & Graphic Frame Generator checks PASSED!');
