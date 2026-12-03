/**
 * Comprehensive Verification Suite:
 * 1. 3-Day Free Trial Duration (Web, Server, Android) replacing 7-Day Trial
 * 2. VIP DESK (ultra, ₹6,499/mo Value, 99 Graphics/day, 30 Videos/day) Trial Entitlements
 * 3. Cashfree Payment Cross-Check Fixes (Trial User Upgrade Permission + Coin Pack Redirect Guard + ?plan= Deep Link)
 * 4. Unified 7-Step Home (?) Guide & Studio Guide (Photo Studio 7 Steps + Video Studio 7 Steps)
 * 5. Root <-> web_studio Source Parity
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (typeof global.localStorage === 'undefined') {
    const store = new Map();
    global.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
  }
  const res = esbuild.buildSync({
    entryPoints: [fullPath],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    target: 'es2020',
    external: ['firebase', 'firebase/*'],
  });
  const mod = { exports: {} };
  const stubRequire = (id) => {
    if (String(id).startsWith('firebase')) {
      return new Proxy({}, { get: () => () => ({}) });
    }
    return require(id);
  };
  const fn = new Function('exports', 'require', 'module', res.outputFiles[0].text);
  fn(mod.exports, stubRequire, mod);
  return mod.exports;
}

console.log('🧪 Running 3-Day VIP DESK Trial, Cashfree & 7-Step Guide Verification Suite...');

// 1. Runtime Trial Constants & Quotas
{
  const planMgr = loadTsModule('src/lib/userPlanManager.ts');
  assert.strictEqual(planMgr.TRIAL_DURATION_DAYS, 3, 'TRIAL_DURATION_DAYS must be 3');
  assert.strictEqual(planMgr.TRIAL_DURATION_MS, 3 * 24 * 60 * 60 * 1000, 'TRIAL_DURATION_MS must equal 3 days in ms');

  const ssrSub = planMgr.getUserSubscription('new_trial_reporter@example.com');
  assert.strictEqual(ssrSub.tier, 'ultra', 'Active trial tier must be ultra (VIP DESK)');
  assert.strictEqual(ssrSub.daysRemaining, 3, 'New trial must grant 3 days remaining');
  assert.strictEqual(ssrSub.isTrialActive, true, 'New trial must be active');

  const coreRules = loadTsModule('src/lib/aiCoreRules.ts');
  assert.strictEqual(coreRules.getDailyGraphicDownloadLimitForPlan('trial'), 99, 'Trial must grant 99 graphics/day (VIP DESK)');
  assert.strictEqual(coreRules.getDailyGraphicDownloadLimitForPlan('ultra'), 99, 'VIP DESK must grant 99 graphics/day');
  assert.strictEqual(coreRules.getDailyVideoLimitForPlan('trial').limit, 30, 'Trial must grant 30 videos/day (VIP DESK)');
  console.log('  ✅ 1. Runtime 3-day VIP DESK trial constants & 99/30 quotas verified');
}

// 2. Server-side 3-Day Trial, VIP DESK elevation & 3-Day Notification checks
{
  const serverSrc = readText('server.ts');
  assert.ok(serverSrc.includes('const TRIAL_DURATION_DAYS = 3;'), 'server.ts must define TRIAL_DURATION_DAYS = 3');
  assert.ok(serverSrc.includes('const TRIAL_DURATION_MS = EXACT_THREE_DAYS_MS;'), 'server.ts must define TRIAL_DURATION_MS = EXACT_THREE_DAYS_MS');
  assert.ok(!serverSrc.includes('u.tier === \'basic\') continue;\n    const trialEnds = u.trialEndsAt || ((u.trialStartedAt || u.createdAt) + SEVEN_DAYS_MS)'), 'Notification check must not fall back to SEVEN_DAYS_MS');

  const ultraElevations = serverSrc.match(/if \((trialFields|completeTrialFields) && (trialFields|completeTrialFields)\.isTrialActive && tier === "basic"\) \{\s*tier = "ultra";/g) || [];
  assert.ok(ultraElevations.length >= 7, `server.ts must elevate active trial users to ultra across all quota/export gates (found ${ultraElevations.length})`);
  assert.ok(!serverSrc.includes('tier = "professional";'), 'server.ts must no longer elevate active trial users only to PRO');
  assert.ok(serverSrc.includes('VIP DESK फ्री ट्रायल समाप्त'), 'server.ts expiry errors must reflect 3-day VIP DESK trial');
  console.log('  ✅ 2. Server-side 3-day VIP DESK elevation & expiry enforcement verified');
}

// 3. Web & Android Trial UI Copy & ₹6,499 Highlight
{
  const uiFiles = [
    'src/components/AuthWelcomeScreen.tsx',
    'src/components/ProfileScreenWeb.tsx',
    'src/components/PackagePurchaseModal.tsx',
    'src/components/CaptionModal.tsx',
    'src/components/ExportScreenWeb.tsx',
    'src/components/HelpAndPoliciesView.tsx',
    'src/components/TermsPage.tsx',
    'src/App.tsx',
  ];
  for (const rel of uiFiles) {
    const txt = readText(rel);
    assert.ok(!/7-?[dD]ay Free Trial/i.test(txt), `${rel} must not contain stale 7-Day Free Trial copy`);
    assert.ok(!txt.includes('7-दिवसीय फ्री ट्रायल'), `${rel} must not contain stale 7-दिवसीय फ्री ट्रायल copy`);
  }

  const authSrc = readText('src/components/AuthWelcomeScreen.tsx');
  assert.ok(
    authSrc.includes('3-Day Free Trial') && authSrc.includes('VIP DESK सब्सक्रिप्शन (₹6,499/माह मूल्य)'),
    'AuthWelcomeScreen must highlight 3-Day Free Trial + VIP DESK (₹6,499 value)'
  );

  const profileWeb = readText('src/components/ProfileScreenWeb.tsx');
  assert.ok(
    profileWeb.includes('3-Day Free Trial — VIP DESK') && profileWeb.includes('₹6,499/माह मूल्य'),
    'ProfileScreenWeb must highlight 3-Day Free Trial VIP DESK (₹6,499 value)'
  );

  const pkgModal = readText('src/components/PackagePurchaseModal.tsx');
  assert.ok(
    pkgModal.includes('3-Day Free Trial — VIP DESK') && pkgModal.includes('₹6,499/माह मूल्य'),
    'PackagePurchaseModal must highlight 3-Day Free Trial VIP DESK (₹6,499 value)'
  );

  const androidProfile = readText('app/src/main/java/com/example/ui/screens/ProfileScreen.kt');
  assert.ok(!androidProfile.includes('7-Day Free Trial'), 'Android ProfileScreen.kt must remove 7-Day Free Trial');
  assert.ok(!androidProfile.includes('75 दैनिक ग्राफिक'), 'Android ProfileScreen.kt must update VIP DESK graphic count from 75 to 99');
  assert.ok(
    androidProfile.includes('3-Day Free Trial (VIP DESK)') &&
      androidProfile.includes('₹6,499/माह मूल्य का VIP DESK सब्सक्रिप्शन 3 दिन मुफ़्त') &&
      androidProfile.includes('99 दैनिक ग्राफिक व 30 वीडियो प्रतिदिन'),
    'Android ProfileScreen.kt must highlight 3-Day Free Trial VIP DESK ₹6,499 & 99 graphics/day'
  );
  console.log('  ✅ 3. Web & Android 3-day VIP DESK (₹6,499) highlight verified');
}

// 4. Cashfree Payment Cross-Check Remediation
{
  const serverSrc = readText('server.ts');
  assert.ok(
    serverSrc.includes('const hasPaidPlan = Boolean(existingUser.hasActivePaidPlan);') &&
      serverSrc.includes('const currentRank = hasPaidPlan ? (tierRank[currentTier] || 1) : 0;'),
    'server.ts Cashfree create-order must allow non-paid trial users with VIP privileges to purchase any plan without downgrade error'
  );
  assert.ok(serverSrc.includes('isCoinPack: true,'), 'server.ts Cashfree verify-order must flag coin pack responses');

  const appSrc = readText('src/App.tsx');
  assert.ok(
    appSrc.includes('const isCoinOrder = Boolean(verifyData.isCoinPack || verifyData.coinsAdded') &&
      appSrc.includes("const planParam = params.get('plan');"),
    'App.tsx must protect Coin Pack redirects from overwriting userPlanTier and handle ?plan= deep link from Android'
  );

  const cfModal = readText('src/components/CashfreePaymentModal.tsx');
  assert.ok(cfModal.includes('max-h-[92dvh] overflow-y-auto'), 'CashfreePaymentModal must support mobile viewport scrolling cleanly');
  console.log('  ✅ 4. Cashfree payment cross-check fixes verified');
}

// 5. Unified 7-Step Home (?) & Studio Guides
{
  const appGuide = readText('src/components/AppGuideModal.tsx');
  assert.ok(appGuide.includes('सरल 7 स्टेप्स में फोटो व वीडियो न्यूज़ बनाना सीखें'), 'AppGuideModal header must advertise 7 steps');
  assert.ok(appGuide.includes('7 सरल स्टेप्स'), 'AppGuideModal pill must show 7 steps');
  assert.ok(!appGuide.includes('5 सरल स्टेप्स'), 'AppGuideModal must not show 5 steps');

  const graphicStepMatches = appGuide.match(/step:\s*[1-7],/g) || [];
  assert.strictEqual(graphicStepMatches.length, 14, `AppGuideModal must have exactly 7 graphicSteps + 7 videoSteps = 14 steps (found ${graphicStepMatches.length})`);

  const studioGuide = readText('src/components/GraphicStudioGuideModal.tsx');
  assert.ok(
    studioGuide.includes('स्टेप 1 — वीडियो व फ्रेम्स') &&
      studioGuide.includes('स्टेप 2 — संगीत व ऑडियो') &&
      studioGuide.includes('स्टेप 5 — लोगो व ब्रांडिंग') &&
      studioGuide.includes('स्टेप 6 — वॉटरमार्क') &&
      studioGuide.includes('स्टेप 7 — डाउनलोड व कैप्शन') &&
      studioGuide.includes('max-h-[92dvh]'),
    'GraphicStudioGuideModal must match actual 7 Video Studio steps & responsive mobile viewport'
  );
  console.log('  ✅ 5. Unified 7-step Home (?) & Studio Guides + responsive UI verified');
}

// 6. Root <-> web_studio Byte-for-Byte Source Parity
{
  const mirroredFiles = [
    'server.ts',
    'src/App.tsx',
    'src/lib/userPlanManager.ts',
    'src/lib/aiCoreRules.ts',
    'src/components/AuthWelcomeScreen.tsx',
    'src/components/ProfileScreenWeb.tsx',
    'src/components/PackagePurchaseModal.tsx',
    'src/components/AdminPlansAndPackagesManager.tsx',
    'src/components/CaptionModal.tsx',
    'src/components/ExportScreenWeb.tsx',
    'src/components/VideosScreenWeb.tsx',
    'src/components/HelpAndPoliciesView.tsx',
    'src/components/TermsPage.tsx',
    'src/components/AppGuideModal.tsx',
    'src/components/GraphicStudioGuideModal.tsx',
    'src/components/CashfreePaymentModal.tsx',
  ];
  for (const rel of mirroredFiles) {
    const rootBuf = fs.readFileSync(path.join(ROOT, rel));
    const wsBuf = fs.readFileSync(path.join(ROOT, 'web_studio', rel));
    assert.ok(Buffer.compare(rootBuf, wsBuf) === 0, `web_studio parity mismatch for ${rel}`);
  }
  console.log(`  ✅ 6. Root <-> web_studio byte-for-byte parity verified (${mirroredFiles.length} files)`);
}

console.log('\n🎉 ALL 3-DAY VIP DESK TRIAL, CASHFREE & 7-STEP GUIDE CHECKS PASSED!\n');
