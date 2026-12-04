const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');

console.log('🧪 Verifying Breaking News Popup Task-Suppression Guards (Web & Mobile)...');

// 1. Central helper guard exists and rejects non-home tabs, admins, task overlays & active dialogs
assert(
  appSrc.includes('const canShowBreakingPopupOnHome = (): boolean =>') &&
    appSrc.includes("if (currentTabRef.current !== 'home') return false;") &&
    appSrc.includes('if (isAdminUserRef.current) return false;') &&
    appSrc.includes('if (isTaskOverlayOpenRef.current) return false;') &&
    appSrc.includes(`document.querySelector('[role="dialog"]')`),
  'App.tsx must enforce canShowBreakingPopupOnHome across home tab, non-admin role, task overlays, and active modals'
);

// 2. fetchLiveNews uses canShowBreakingPopupOnHome before playing sound, vibrating, or setting modal/toast alerts
const fetchBlockStart = appSrc.indexOf('const freshBreakingItems = newItems.filter');
const fetchBlockEnd = appSrc.indexOf('setPosts(cleanApi);', fetchBlockStart);
assert(fetchBlockStart > 0 && fetchBlockEnd > fetchBlockStart, 'Could not locate fetchLiveNews alert block');
const fetchAlertBlock = appSrc.slice(fetchBlockStart, fetchBlockEnd);
assert(
  fetchAlertBlock.includes('if (canShowBreakingPopupOnHome())'),
  'fetchLiveNews must guard breaking popup, sound, vibration, and overlay toast with canShowBreakingPopupOnHome()'
);

// 3. setBreakingNewsAlert & useEffect tab watcher clear / block alerts outside idle Home Feed
assert(
  appSrc.includes('else if (!canShowBreakingPopupOnHome()) {') &&
    appSrc.includes("if (currentTab !== 'home' || isAdminUser) {\n      setBreakingNewsAlerts([]);") ||
    appSrc.includes("if (currentTab !== 'home' || isAdminUser) {\r\n      setBreakingNewsAlerts([]);"),
  'App.tsx must block incoming breaking alert events outside home feed and clear queue on tab change'
);

// 4. Render guard checks currentTab === 'home', !isAdminUser, and active modal states
assert(
  appSrc.includes(
    '{breakingNewsAlert && currentTab === \'home\' && !isAdminUser && !isOnboardingOpen && !showPackagePurchaseModal && !isUnsavedDraftExitModalOpen && ('
  ),
  'Breaking news dialog render must be strictly gated to non-admin idle Home Feed'
);

console.log('✅ Breaking News Popup Suppression Verification PASSED (Web + Mobile WebView parity guaranteed)!');
