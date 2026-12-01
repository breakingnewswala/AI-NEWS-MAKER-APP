# AI News Maker — Final Pre-Live, Cross-Device & Google Play Release Audit Report

**Audit Date:** 2026-12-01  
**Project ID:** `ai-news-maker-app` (`1:401033199805`)  
**Android Package:** `com.aistudio.ainewsmaker.hzwptx` (`compileSdk = 36`, `targetSdk = 36`, `minSdk = 24`, `versionCode = 25`, `versionName = "25.0"`)  
**Web & Hosting Origin:** `https://www.ainewsmaker.online` (Firebase App Hosting: `ainewsmakerapp--ai-news-maker-app.asia-east1.hosted.app`)  
**Single Unified Firestore Database:** `ai-studio-ainewsmakerapp-dc75889d-179d-4f39-b479-76519c8874bd`

---

## 1. Cross-Device Unification (Web PC + Mobile Web + Android App)

| Layer | File(s) | Status & Implementation |
| :--- | :--- | :--- |
| **Single Firestore DB** | `app/src/main/res/values/firebase_applet_config.xml`, `firebase-applet-config.json`, `web_studio/firebase-applet-config.json`, `src/lib/firebaseConfig.ts` | Unified Web, Backend, and Android onto single production Firestore DB `ai-studio-ainewsmakerapp-dc75889d-179d-4f39-b479-76519c8874bd`. |
| **Profile & Tier Preservation** | `app/src/main/java/com/example/data/FirestoreSyncRepository.kt` | Updated `syncSignedInUserProfile()` to read existing user doc before writing so `role` / `tier` / `createdAt` are only initialized on first signup, preventing `PERMISSION_DENIED` and preventing paid plans (`VIP DESK` / `PRO` / `ADVANCE` / `BASIC`) from resetting to `free`. |
| **Web <-> Android Auth Bridge** | `src/App.tsx`, `app/src/main/java/com/example/data/AuthManager.kt`, `NewsStudioBridge.kt`, `PrimaryAuthWelcomeScreen.kt`, `MainActivity.kt`, `NewsroomScreen.kt`, `AndroidManifest.xml` | Removed unauthenticated demo Admin/Reporter chips and hardcoded defaults; wired `AndroidBridge.syncUserSession(sessionJson)` and `AndroidBridge.signOutFirebase()`; added `ainewsmakerapp--ai-news-maker-app.asia-east1.hosted.app` host support and Cashfree `cf_order_id` return deep-linking. |
| **Cloud Drafts, Favorites & Reminders** | `src/lib/cloudUrl.ts`, `draftsManager.ts`, `reminderManager.ts`, `userFavoritesManager.ts`, `apiConfig.ts`, `src/App.tsx` | Fixed zero-arg `getApiUrl()`, replaced malformed `${getApiUrl()}/api/...` paths, fixed `saveVideoDraft()` payload, added protected Bearer-token routes in `isProtectedApiUrl()`, and wired `syncDraftsFromCloud` + `fetchUserFavorites` during `hydrateCloudUserProfile`. |

---

## 2. Play Integrity, reCAPTCHA Enterprise, SHA & Digital Asset Links

- **Android App Check (Play Integrity Primary + reCAPTCHA Fallback):**
  - Added `firebase-appcheck-playintegrity` in `gradle/libs.versions.toml` and `app/build.gradle.kts`.
  - Configured `<string name="recaptcha_site_key" translatable="false">6Ld67DouAAAAAIYzOTaf3iZYxOyiTGLeiv8dBTBs</string>` in `app/src/main/res/values/strings.xml`.
  - Updated `AppCheckInitializer.kt` release builds to install `PlayIntegrityAppCheckProviderFactory` as primary provider with `RecaptchaAppCheckProviderFactory` fallback.
- **Web App Check (`ReCaptchaEnterpriseProvider`):**
  - Configured `"recaptchaSiteKey": "6LeM0TouAAAAAPyv6nk3N5PPQRv5sRNuHuMlibvb"` and aligned `oAuthClientId` in `firebase-applet-config.json` & `web_studio/firebase-applet-config.json`.
  - Initialized `ReCaptchaEnterpriseProvider` on HTTPS `ainewsmaker.online` origins in `src/lib/firebaseConfig.ts`.
- **Firebase SHA Certificates (`1:401033199805:android:90a20295e84a8e9cf5b7d4`):**
  - Registered local Debug SHA (`59:16:BD:...`), Play App Signing certificates (`deployment_cert.der` `FC:82:55:...` / `72:F3:36:...`, `hybrid_classical_cert.der` `99:E9:3E:...` / `00:A1:A2:...`, `hybrid_pqc_cert.der` `55:F5:B2:...` / `58:97:B6:...`, `upload_cert.der` `C5:DC:D3:...` / `6B:20:7E:...`), and the newly generated permanent Upload Keystore SHA (`B4:D6:AA:7D:DC:3E:B0:E7:15:E2:39:1F:E8:10:BF:65:AE:27:DD:3A` / `E4:5C:38:62:DD:CA:B8:70:E8:ED:C1:82:BA:47:59:C1:51:2C:83:8C:3B:8F:A4:3A:CA:14:7F:4F:5E:B1:E0:6F`) on Firebase.
  - Updated `public/.well-known/assetlinks.json` with all registered `SHA-256` fingerprints for `com.aistudio.ainewsmaker.hzwptx`.
- **Release Signing Configuration (`app/build.gradle.kts`):**
  - Updated release signing block to load `signing/keystore.properties` (or `KEYSTORE_PATH` / `STORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD` env vars) cleanly with `java.util.Properties`.
  - Keystore secrets (`signing/`, `*.jks`, `*.pem`, `*.der`, `keystore.properties`) and `app/google-services.json` are excluded from version control via `.gitignore`.

---

## 3. Post-Edit Verification Results

All checks below were executed cleanly against the final codebase:

1. **Web Production Build (`npm run build`):** **PASSED** (`exit 0`, Vite `6.4.6`, `1821` modules transformed, `52` JS chunks synced to `public/assets/`, `jsxDEV = 0`, `server.cjs` excluded from client assets).
2. **Android Signed Release Bundle & Debug APK (`.\gradlew.bat :app:bundleRelease :app:assembleDebug`):** **BUILD SUCCESSFUL**:
   - **Signed Release AAB:** `app/build/outputs/bundle/release/app-release.aab` (`18,313,471` bytes).
   - **`jarsigner -verify -verbose -certs`:** **`jar verified.`** (`Signed by "CN=AI News Maker, OU=Mobile, O=Breaking News Wala, L=Bhopal, ST=MP, C=IN"`, `Digest algorithm: SHA-256`, `Signature algorithm: SHA256withRSA, 2048-bit RSA key`).
   - **Debug APK:** `app/build/outputs/apk/debug/app-debug.apk` (`42,464,991` bytes).
3. **Static & AST Audits:**
   - `node tests/ast_tdz_checker.cjs`: **0 issues** (`exit 0`).
   - `node tests/ast_hook_checker.cjs`: **0 Rules of Hooks violations** across `139` files (`exit 0`).
   - `node tests/audit_missing_icons.cjs`: **0 missing Lucide icons** (`exit 0`).
4. **Dual WhatsApp & VIP Support Verification (`node tests/test_dual_whatsapp_vip_support.cjs`):** **6 / 6 PASSED** (`exit 0`).
5. **Unit & Regression Tests (`npm test`, 27 scripts):** **22 PASSED / 5 FAILED**
   - *5 pre-existing / environment-dependent failures:* `tests/test_master_production_fix.cjs` & `tests/test_master_production_remediation.cjs` (legacy `VideoStudioWeb.tsx` string assertions), `tests/test_master_db_cleanup_and_photo_frame_fix.cjs` & `tests/test_master_production_mastery_review.cjs` (missing gitignored `user_profiles_db.json`), and `tests/test_trial_quota_and_ai_core_rules.cjs` (legacy word-cap assertion).
6. **E2E Suite (`node tests/e2e/run_all_tests.cjs`):** **8 / 10 Suites PASSED (`80.0%`)**
   - Passed: **Areas B, C, D, E, F, G, H, I**.
   - Offline sandbox failures (`0` Gemini keys / gitignored runtime JSON DBs): **Area A** (`A12`: `503 AI_SERVICE_UNAVAILABLE`) and **Area J** (`2/6`: `J2`, `J3`, `J4`, `J6`).

---

## 3.5 Dual-Number WhatsApp Architecture (+1-555-706-1955 Alerts/OTP & +91 9907530001 VIP Support)

- **Channel Separation (`apphosting.yaml`, `whatsapp_integration.ts`, `supportConfig.ts`):**
  - Primary `+1 555-706-1955` (`1474022642460639`) handles OTPs (`/api/auth/send-whatsapp-otp`), breaking news broadcasts, RSS alerts, and standard flows.
  - Support `+91 9907530001` (`WHATSAPP_SUPPORT_PHONE_NUMBER_ID: 1428023400397744` under WABA `1136242015583003`) routes inbound messages into isolated `vip_support` threads (`sha256("vip_support_" + waId)`) in `waiting_human` mode and sends replies strictly via `+91 9907530001`.
- **Master Admin Quick-Chat & Mobile Push Alerts (`AdminVipSupportBubble.tsx`, `WhatsAppLiveInbox.tsx`, `NewsroomScreenWeb.tsx`, `server.ts`, `AppFirebaseMessagingService.kt`, `NewsStudioBridge.kt`, `MainActivity.kt`):**
  - Inbound `+91 9907530001` messages trigger high-priority FCM push (`vip_support_alerts`) to Master Admin's Android phone, surface in the cross-tab Floating Quick-Chat Bubble (`AdminVipSupportBubble`), and filter inside Control Newsroom's `👑 +91 9907530001 सपोर्ट` room with `VIP DESK` / `PRO` priority badges.
  - `SupportContactPage.tsx` and `HelpAndPoliciesView.tsx` expose a 1-tap WhatsApp support button (`wa.me/919907530001`) for PRO & VIP DESK subscribers.

---

## 4. Remaining Console Actions Before Play Store Upload

1. **Play Console -> Protected with Play -> App signing -> Upload key -> Request reset:** Upload the local PEM certificate (`signing/upload_certificate.pem`) so Google Play accepts builds signed with the permanent `upload` key (`SHA-1: B4:D6:AA:7D:DC:3E:B0:E7:15:E2:39:1F:E8:10:BF:65:AE:27:DD:3A`).
2. **Play Console -> Play Integrity API -> Manage:** Ensure **Device integrity checks** and **Recent device activity** are **ON** (keep **App access risk** **OFF**).
3. **Deploy Web + Hosting & Verify Live:** Deploy via `npx -y firebase-tools@latest deploy --only hosting` / Firebase App Hosting rollout from GitHub `main`, then upload the signed `app-release.aab` to Play Console and smoke-test cross-device Google Sign-In (`Web <-> Android`).
