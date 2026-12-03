/**
 * Verification Suite:
 * 1. Admin & Master Admin Chunked Binary Video Upload & Publish Fix
 * 2. Live DB / Backend / Web / Android 99999 -> 99 VIP DESK Daily Limit Fix
 * 3. Single Consent-Gated Google Login (No Auto One-Tap Double Popup or Consent Bypass)
 * 4. Root <-> web_studio Parity Verification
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
    external: ['firebase/*'],
    nodePaths: [path.join(ROOT, 'web_studio', 'node_modules')],
  });
  const mod = { exports: {} };
  const safeRequire = (id) => {
    if (String(id).startsWith('firebase/')) {
      return {
        initializeApp: () => ({}),
        getApps: () => [{}],
        getApp: () => ({}),
        getAuth: () => ({}),
        initializeAppCheck: () => ({}),
        ReCaptchaEnterpriseProvider: function () {},
        getFirestore: () => ({}),
        doc: () => ({}),
        getDocFromServer: async () => ({ exists: () => false }),
        GoogleAuthProvider: function () {},
        signInWithPopup: async () => ({}),
      };
    }
    return require(id);
  };
  const fn = new Function('exports', 'require', 'module', bundled.outputFiles[0].text);
  fn(mod.exports, safeRequire, mod);
  return mod.exports;
}

console.log('🧪 Running Video Upload, Quota 99, & Single Consent-Gated Google Auth verification...');

// 1. Firestore service runtime sanitization & video oversize guard
const fsService = require(path.join(ROOT, 'firestore_database_service.cjs'));
assert.strictEqual(typeof fsService.sanitizePlanCatalogEntry, 'function', 'sanitizePlanCatalogEntry must be exported');

const legacyVip = {
  id: 'ultra',
  planKey: 'VIP DESK',
  maxGraphicsPerDay: 99999,
  unlimited: true,
  badge: 'असीमित पावर',
  tagline: 'मल्टी-रिपोर्टर नेटवर्क, 4K एक्सपोर्ट व असीमित डाउनलोड्स',
  features: ['👑 असीमित (Unlimited) दैनिक ग्राफिक डाउनलोड्स'],
};
const { sanitized: cleanedVip, changed: vipChanged } = fsService.sanitizePlanCatalogEntry(legacyVip);
assert.strictEqual(vipChanged, true, 'Legacy VIP DESK 99999 plan must be flagged changed');
assert.strictEqual(cleanedVip.maxGraphicsPerDay, 99, 'VIP DESK maxGraphicsPerDay must sanitize 99999 -> 99');
assert.strictEqual(cleanedVip.unlimited, false, 'VIP DESK plan unlimited flag must be false');
assert(!JSON.stringify(cleanedVip).includes('99999'), 'Cleaned VIP DESK plan must not contain 99999');

const basicPlan = { id: 'basic', planKey: 'BASIC', maxGraphicsPerDay: 10, unlimited: false };
const { sanitized: cleanedBasic, changed: basicChanged } = fsService.sanitizePlanCatalogEntry(basicPlan);
assert.strictEqual(cleanedBasic.maxGraphicsPerDay, 10);
assert.strictEqual(basicChanged, false);

// 2. cloud_storage_service.cjs timeout check (>= 180s for large video uploads)
const csSrc = fs.readFileSync(path.join(ROOT, 'cloud_storage_service.cjs'), 'utf8');
assert(csSrc.includes('timeout: 180000'), 'cloud_storage_service.cjs must use 180000ms GCS upload timeout');

// 3. userPlanManager.ts runtime quota cache sanitization check
const planMod = loadTsModule('src/lib/userPlanManager.ts');
assert.strictEqual(typeof planMod.sanitizeDailyDownloadStatus, 'function', 'sanitizeDailyDownloadStatus must be exported');

const staleCachedVip = {
  success: true,
  plan: 'ultra',
  maxAllowed: 99999,
  dailyQuota: 99999,
  downloadsToday: 0,
  remainingToday: 99999,
  remainingDownloads: 99999,
  isExhausted: false,
  unlimited: true,
  dateStr: '2026-12-03',
};
const sanitizedUserQuota = planMod.sanitizeDailyDownloadStatus(staleCachedVip, 'support.scripter@gmail.com');
assert.strictEqual(sanitizedUserQuota.unlimited, false, 'Non-admin unlimited flag must be sanitized to false');
assert(sanitizedUserQuota.dailyQuota <= 99 && sanitizedUserQuota.dailyQuota >= 10, `Non-admin dailyQuota must be <= 99, got ${sanitizedUserQuota.dailyQuota}`);
assert(sanitizedUserQuota.remainingToday <= 99, `Non-admin remainingToday must be <= 99, got ${sanitizedUserQuota.remainingToday}`);

const adminQuota = planMod.sanitizeDailyDownloadStatus({ ...staleCachedVip, role: 'admin' }, 'breakingnewswala.com@gmail.com');
assert.strictEqual(adminQuota.unlimited, true, 'Master Admin keeps unlimited status');

console.log('  ✅ Runtime Firestore & userPlanManager quota checks passed');

// 4. Backend & VideosScreenWeb chunked video upload + non-admin quota clamp checks
const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
assert(
  serverSrc.includes('/api/admin/videos/upload-chunk-init') &&
    serverSrc.includes('/api/admin/videos/upload-chunk-complete') &&
    serverSrc.includes('normalizePlanCatalogEntry') &&
    serverSrc.includes('isPaidActivationSource') &&
    serverSrc.includes('rawVidUrl.startsWith("data:video/")'),
  'server.ts must implement chunked binary video upload, data:video/ guard, isPaidActivationSource trial check, and normalizePlanCatalogEntry'
);

const videosSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideosScreenWeb.tsx'), 'utf8');
assert(
  videosSrc.includes('getAdminAuthHeadersAsync') &&
    videosSrc.includes('/api/admin/videos/upload-chunk-init') &&
    videosSrc.includes('/api/admin/videos/upload-chunk-complete') &&
    !videosSrc.includes('setAdminVideoUrl(base64Data)'),
  'VideosScreenWeb.tsx must use authenticated chunked upload and never fall back to inline base64Data videoUrl'
);

const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const onAdminAddIdx = appSrc.indexOf('onAdminAddVideo={(newVid)');
const onAdminUpdateIdx = appSrc.indexOf('onAdminUpdateVideo={(updatedVid)');
assert(
  onAdminAddIdx > 0 &&
    onAdminUpdateIdx > onAdminAddIdx &&
    !appSrc.slice(onAdminAddIdx, onAdminUpdateIdx).includes('/api/admin/videos/upload'),
  'App.tsx onAdminAddVideo must not fire duplicate /api/admin/videos/upload requests'
);

// 5. Frontend non-admin 99999 elimination checks
const homeSrc = fs.readFileSync(path.join(ROOT, 'src/components/HomeScreenWeb.tsx'), 'utf8');
const profSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProfileScreenWeb.tsx'), 'utf8');
const coinSrc = fs.readFileSync(path.join(ROOT, 'src/components/CoinRechargeModal.tsx'), 'utf8');
assert(
  homeSrc.includes('sanitizeDailyDownloadStatus') &&
    homeSrc.includes("sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive") &&
    !/planKey === 'VIP DESK'[\s\S]{0,45}\?\s*75\b/.test(homeSrc),
  'HomeScreenWeb must use sanitizeDailyDownloadStatus and 99 for VIP DESK'
);
assert(!profSrc.includes('maxGraphicsPerDay: 99999'), 'ProfileScreenWeb must not assign 99999 maxGraphicsPerDay');
assert(!coinSrc.includes('maxGraphicsPerDay: 99999'), 'CoinRechargeModal must not assign 99999 maxGraphicsPerDay');

// 6. Google Login Single Flow & Strict Consent Checkbox Checks (Web & Android)
const authWelcomeSrc = fs.readFileSync(path.join(ROOT, 'src/components/AuthWelcomeScreen.tsx'), 'utf8');
assert(
  !authWelcomeSrc.includes('.google.accounts.id.prompt(') &&
    !authWelcomeSrc.includes('gAccounts.id.prompt') &&
    authWelcomeSrc.includes('gAccounts.id.disableAutoSelect') &&
    authWelcomeSrc.includes('channelRulesAgreedRef') &&
    authWelcomeSrc.includes('googleSignInLockRef'),
  'AuthWelcomeScreen must remove all automatic Google One-Tap prompts and guard sign-in strictly behind channelRulesAgreedRef + single lock'
);

const loginModalSrc = fs.readFileSync(path.join(ROOT, 'src/components/LoginModal.tsx'), 'utf8');
assert(
  !loginModalSrc.includes('use_fedcm_for_prompt') &&
    !loginModalSrc.includes('accounts.id.initialize'),
  'LoginModal must not register conflicting Google One-Tap FedCM prompt'
);

const bridgeKtSrc = fs.readFileSync(path.join(ROOT, 'app/src/main/java/com/example/ui/screens/NewsStudioBridge.kt'), 'utf8');
const primaryAuthKtSrc = fs.readFileSync(path.join(ROOT, 'app/src/main/java/com/example/ui/screens/PrimaryAuthWelcomeScreen.kt'), 'utf8');
assert(bridgeKtSrc.includes('isGoogleSignInActive'), 'NewsStudioBridge.kt must debounce concurrent Google signInWithGoogle requests');
assert(primaryAuthKtSrc.includes('channelRulesAgreed') && primaryAuthKtSrc.includes('हाँ, मैं इस बात से सहमत हूँ'), 'PrimaryAuthWelcomeScreen.kt must gate native Google sign-in behind mandatory channel rules checkbox');

// 7. Root <-> web_studio parity verification
const parityFiles = [
  'server.ts',
  'cloud_storage_service.cjs',
  'firestore_database_service.cjs',
  'src/lib/userPlanManager.ts',
  'src/components/VideosScreenWeb.tsx',
  'src/components/HomeScreenWeb.tsx',
  'src/components/ProfileScreenWeb.tsx',
  'src/components/CoinRechargeModal.tsx',
  'src/components/AuthWelcomeScreen.tsx',
  'src/components/LoginModal.tsx',
  'src/App.tsx',
];
for (const rel of parityFiles) {
  const rootFile = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const webFile = fs.readFileSync(path.join(ROOT, 'web_studio', rel), 'utf8');
  assert.strictEqual(rootFile, webFile, `web_studio/${rel} must match root ${rel} byte-for-byte`);
}

console.log('  ✅ Chunked video upload, DB/UI quota 99, Google single login & 11-file parity checks passed!');
console.log('🎉 ALL VIDEO UPLOAD, QUOTA 99 & SINGLE GOOGLE AUTH CHECKS PASSED!');
