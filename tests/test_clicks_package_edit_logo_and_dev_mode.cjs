const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. HomeScreenWeb.tsx: CTA click hardening + Package Frame fixed-content Edit Modal
const home = read('src/components/HomeScreenWeb.tsx');
assert(home.includes('e.stopPropagation();') && home.includes('handleOpenStudioSafe(post);'), 'HomeScreenWeb must stopPropagation on Studio CTA clicks');
assert(home.includes("editingPost.newsType === 'package_frame'") && home.includes("editingPost.newsType !== 'package_frame'"), 'HomeScreenWeb must show dedicated Package Frame edit fields and hide AI pre-approval');
assert(home.includes('पैकेज फ्रेम (फिक्स्ड कंटेंट)'), 'HomeScreenWeb must show fixed-content notice for Package Frame edit');

// 2. Logo Change Requests auth & Support default logo
const upm = read('src/lib/userPlanManager.ts');
assert(upm.includes('headers: !userEmail ? getAdminAuthHeaders() : getAuthHeaders()'), 'fetchLogoChangeRequests must send admin auth headers');
assert(upm.includes('/approve'), 'approveLogoChangeRequest exists');
assert(upm.includes('headers: getAdminAuthHeaders()'), 'approve/reject logo requests must send admin auth headers');

const prof = read('src/components/ProfileScreenWeb.tsx');
assert(prof.includes("cleanEmail === 'support.ainewsmaker@gmail.com'"), 'ProfileScreenWeb must assign default brand logo to support.ainewsmaker@gmail.com');
assert(prof.includes('डेवलपमेंट मोड (मास्टर एडमिन)'), 'ProfileScreenWeb must render Master Admin Development Mode card');
assert(prof.includes('[15, 30, 60, 90]'), 'ProfileScreenWeb must support 15, 30, 60, 90 minute Development Mode timers');

const adminMgr = read('src/components/AdminPlansAndPackagesManager.tsx');
assert(adminMgr.includes('/api/admin/reset-user-logo'), 'AdminPlansAndPackagesManager must support resetting support/user logos to default');

// 3. Server & App.tsx: Reset User Logo + Development Mode APIs & Viewer Overlay
const srv = read('server.ts');
assert(srv.includes('app.post("/api/admin/reset-user-logo"'), 'server.ts must expose /api/admin/reset-user-logo');
assert(srv.includes('app.get("/api/development-mode"') && srv.includes('app.post("/api/admin/development-mode"') && srv.includes('app.post("/api/development-mode/notify"'), 'server.ts must expose Development Mode endpoints');
assert(srv.includes('dispatchDevelopmentModeLiveNotifications'), 'server.ts must dispatch App + WhatsApp notifications when Development Mode ends');

const app = read('src/App.tsx');
assert(app.includes('(post as any).subHeadline || post.subheadline'), 'App.tsx must resolve subHeadline case-insensitively');
assert(app.includes('devModeOverlay.enabled && devModeOverlay.endsAt > devModeNowTick && !isAdminUser'), 'App.tsx must show Development Mode overlay to viewers while Admin & Master Admin bypass');
assert(app.includes('/api/development-mode/notify'), 'App.tsx Development Mode overlay must wire App + WhatsApp Notify CTA');

console.log('ALL CLICKS, PACKAGE EDIT, LOGO REQUESTS & DEVELOPMENT MODE CHECKS PASSED!');
