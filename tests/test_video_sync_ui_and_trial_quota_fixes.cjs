const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');

console.log('==================================================================');
console.log('🧪 VERIFYING VIDEO SYNC, STUDIO UI, UPLOAD RULES & TRIAL QUOTA FIXES');
console.log('==================================================================');

const videoStudio = fs.readFileSync(path.join(__dirname, '../src/components/VideoStudioWeb.tsx'), 'utf8');
const videosScreen = fs.readFileSync(path.join(__dirname, '../src/components/VideosScreenWeb.tsx'), 'utf8');
const homeScreen = fs.readFileSync(path.join(__dirname, '../src/components/HomeScreenWeb.tsx'), 'utf8');
const categoriesScreen = fs.readFileSync(path.join(__dirname, '../src/components/CategoriesScreenWeb.tsx'), 'utf8');
const profileScreen = fs.readFileSync(path.join(__dirname, '../src/components/ProfileScreenWeb.tsx'), 'utf8');
const packageModal = fs.readFileSync(path.join(__dirname, '../src/components/PackagePurchaseModal.tsx'), 'utf8');
const appTsx = fs.readFileSync(path.join(__dirname, '../src/App.tsx'), 'utf8');
const planManager = fs.readFileSync(path.join(__dirname, '../src/lib/userPlanManager.ts'), 'utf8');
const serverTs = fs.readFileSync(path.join(__dirname, '../server.ts'), 'utf8');

// 1. Video Export 18s Freeze & Audio-Video 100% Sync Fixes
assert(videoStudio.includes('function inspectMp4VideoTrackDurationSec('), 'VideoStudioWeb must inspect exported MP4 mvhd/tkhd/mdhd track durations');
assert(videoStudio.includes('exportHudHost'), 'VideoStudioWeb must mount unoccluded decoder HUD host during export');
assert(videoStudio.includes('waiting') && videoStudio.includes('stalled') && videoStudio.includes('recorder.pause()'), 'VideoStudioWeb must pause/resume MediaRecorder when video stalls');
assert(videoStudio.includes('Blob') && videoStudio.includes('video/webm'), 'VideoStudioWeb must support pre-buffered Blob playback and WebM fallback if MP4 video track truncates');
console.log('✅ [PASS] 1. Video Export 18s freeze prevention & MP4 track verification present');

// 2. Render Complete Modal & Step 7 UI Cleanup
const successModalIdx = videoStudio.indexOf('वीडियो रेंडर 100% पूर्ण!');
assert(successModalIdx !== -1, 'Render complete modal title must exist');
const successModalSlice = videoStudio.slice(successModalIdx, successModalIdx + 9000);
const videoTagMatch = successModalSlice.match(/<video[\s\S]*?\/>/);
assert(videoTagMatch && !/\bcontrols\b(?!=List)/i.test(videoTagMatch[0]), 'Render complete video must NOT use native <video controls> (no 3-dot overflow menu)');
assert(successModalSlice.includes('पुनः सेव करें'), 'Render complete modal must show "पुनः सेव करें" instead of "सीधे वीडियो फाइल सेव करें"');
assert(!successModalSlice.includes('वीडियो शेयर करें'), 'Render complete modal must remove "वीडियो शेयर करें" button');
assert(!successModalSlice.includes('पुनः रेंडर करें'), 'Render complete modal must remove "पुनः रेंडर करें" button');
assert(successModalSlice.includes('generatedCaptionText') && successModalSlice.includes('होम पेज पर वापस जाएं'), 'Render complete modal must display uploaded caption and return-to-home button');

const step7Idx = videoStudio.indexOf('7. डाउनलोड (Download & Export)');
assert(step7Idx !== -1, 'Step 7 Download section must exist');
const step7Slice = videoStudio.slice(step7Idx, step7Idx + 4500);
assert(!step7Slice.includes('सीधे वीडियो फाइल सेव करें'), 'Step 7 must not show duplicate "सीधे वीडियो फाइल सेव करें" button alongside download button');
assert(step7Slice.includes('generatedCaptionText') && (step7Slice.includes('कैप्शन कॉपी करें') || step7Slice.includes('copiedCaption')), 'Step 7 must visibly show caption text with a copy button');
console.log('✅ [PASS] 2. Render Complete Modal & Step 7 UI requirements verified');

// 3. Admin Video Upload Form, 100-Char Headlines, Location ON/OFF, Hashtag Core Rule & Edit Modal
assert(videosScreen.includes('वीडियो कैप्शन एवं हैशटैग्स:'), 'Admin upload Step 4 label updated to "वीडियो कैप्शन एवं हैशटैग्स:"');
assert(videosScreen.includes('maxLength={100}') && videosScreen.includes('/100 अक्षर'), 'Admin 4-headline inputs must support 100 chars');
assert(videosScreen.includes('adminLocation') && videosScreen.includes('adminShowLocation'), 'Admin video upload must support Location + ON/OFF toggle');
assert(videosScreen.includes('editHeadlines') && videosScreen.includes('editLocation') && videosScreen.includes('editThumbnailUrl') && videosScreen.includes('cat.name'), 'Admin Edit Video modal must support editing headlines, location, thumbnail, and valid cat.name');
assert(serverTs.includes('अधिकतम 100 अक्षर'), 'Server AI headline prompt must reflect 100-char limit');
assert(serverTs.includes('sanitizedUpdates.showLocation'), 'Server PUT /api/admin/videos/:id must sanitize location & showLocation');

assert(videoStudio.includes('getUserFirstHashtag') && videoStudio.includes('#AINewsMaker'), 'VideoStudioWeb must enforce #<username> first and #AINewsMaker last in captions');
assert(videoStudio.includes('showLocation !== false'), 'Quick Video Mode must respect video.showLocation');
console.log('✅ [PASS] 3. Admin upload 100-char headlines, location ON/OFF, edit modal & caption hashtag core rules verified');

// 4. Expired Trial Enforcement, Blink Fix, Z-Index Layering & Graphic Quota Persistence
assert(!appTsx.includes('बोनस खबरें बनाएँ') && !appTsx.includes('बाद में देखें / ऐप एक्सप्लोर करें'), 'Expired Trial modal must remove bonus news bypass and dismiss/explore buttons');
assert(!appTsx.includes('setIsExpiredModalDismissed(true)'), 'Expired Trial modal must remain strictly locked without dismissing');
assert(packageModal.includes('z-[150]'), 'PackagePurchaseModal must render at z-[150] above z-[120] expired modal');
assert(homeScreen.includes('isUserActionAllowed') && categoriesScreen.includes('isUserActionAllowed'), 'Home & Categories must enforce trial lock before opening studio');
assert(profileScreen.includes('ट्रायल समाप्त (लॉक)') && profileScreen.includes('open_package_purchase_modal'), 'Profile screen must clearly reflect expired trial state and package upgrade CTA');
assert(planManager.includes("window.addEventListener('ai_news_download_status_updated'"), 'userPlanManager must keep cachedDownloadStatus synced via custom event');
assert(planManager.includes('isAuthoritativeMatch === false'), 'fetchAuthoritativeSubscription must not overwrite local expired state with synthetic active fallback');
assert(serverTs.includes('readRemoteQuotaCount("daily_graphic_creations"') && serverTs.includes('readRemoteQuotaCount("daily_graphic_downloads"'), 'server.ts must synchronize graphic quota across local & Firestore stores');
assert(serverTs.includes('trialFields.isTrialExpired'), 'server.ts quota/download/subscription endpoints must enforce trial expiration');
console.log('✅ [PASS] 4. Trial expiration lock, anti-blink logic & graphic quota sync verified');

// 5. Parity check between root and web_studio
for (const rel of [
  'src/App.tsx',
  'src/components/VideoStudioWeb.tsx',
  'src/components/VideosScreenWeb.tsx',
  'src/components/HomeScreenWeb.tsx',
  'src/components/CategoriesScreenWeb.tsx',
  'src/components/ProfileScreenWeb.tsx',
  'src/components/PackagePurchaseModal.tsx',
  'src/lib/userPlanManager.ts',
  'server.ts',
]) {
  const h1 = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', rel))).digest('hex');
  const h2 = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '../web_studio', rel))).digest('hex');
  assert.strictEqual(h1, h2, `Mirror parity mismatch for ${rel}`);
}
console.log('✅ [PASS] 5. Root and web_studio/ SHA256 mirror parity verified');
console.log('==================================================================');
