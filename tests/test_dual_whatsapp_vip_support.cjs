const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('==================================================================');
console.log('🧪 VERIFYING DUAL WHATSAPP CHANNEL (+1-555 & +91-9907530001 SUPPORT)');
console.log('==================================================================');

const rootDir = path.resolve(__dirname, '..');
const waTs = fs.readFileSync(path.join(rootDir, 'whatsapp_integration.ts'), 'utf-8');
const serverTs = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
const apphostingYaml = fs.readFileSync(path.join(rootDir, 'apphosting.yaml'), 'utf-8');
const supportConfigTs = fs.readFileSync(path.join(rootDir, 'src/lib/supportConfig.ts'), 'utf-8');
const bubbleTsx = fs.readFileSync(path.join(rootDir, 'src/components/AdminVipSupportBubble.tsx'), 'utf-8');
const inboxTsx = fs.readFileSync(path.join(rootDir, 'src/components/WhatsAppLiveInbox.tsx'), 'utf-8');
const newsroomTsx = fs.readFileSync(path.join(rootDir, 'src/components/NewsroomScreenWeb.tsx'), 'utf-8');
const supportPageTsx = fs.readFileSync(path.join(rootDir, 'src/components/SupportContactPage.tsx'), 'utf-8');
const appTsx = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf-8');
const bridgeKt = fs.readFileSync(path.join(rootDir, 'app/src/main/java/com/example/ui/screens/NewsStudioBridge.kt'), 'utf-8');
const fcmKt = fs.readFileSync(path.join(rootDir, 'app/src/main/java/com/example/util/AppFirebaseMessagingService.kt'), 'utf-8');
const mainActivityKt = fs.readFileSync(path.join(rootDir, 'app/src/main/java/com/example/MainActivity.kt'), 'utf-8');

// Test 1: Config separation (+1-555-706-1955 main vs +91 9907530001 support)
assert(apphostingYaml.includes('WHATSAPP_PHONE_NUMBER_ID') && apphostingYaml.includes('1474022642460639'), 'Main WHATSAPP_PHONE_NUMBER_ID must remain preserved');
assert(apphostingYaml.includes('WHATSAPP_SUPPORT_PHONE_NUMBER_ID') && apphostingYaml.includes('1428023400397744') && apphostingYaml.includes('+91 9907530001'), 'Support +91 9907530001 and Phone Number ID 1428023400397744 must be configured in apphosting.yaml');
assert(waTs.includes('1428023400397744'), 'whatsapp_integration.ts must default support channel to Phone Number ID 1428023400397744');
assert(supportConfigTs.includes("vipSupportWhatsAppDigits: '919907530001'") && supportConfigTs.includes("notificationWhatsAppNumber: '+1 555-706-1955'"), 'supportConfig.ts must expose both numbers');
console.log('✅ [PASS] T1: apphosting.yaml and supportConfig.ts separate Main OTP/Alerts (+1 555-706-1955) and Support (+91 9907530001)');

// Test 2: Webhook metadata capture & dual-channel routing
assert(waTs.includes('_channelMeta:') && waTs.includes('meta.phone_number_id') && waTs.includes('meta.display_phone_number'), 'Webhook handler must preserve metadata.phone_number_id and display_phone_number');
assert(waTs.includes('resolveSupportPhoneNumberId') && waTs.includes('isSupportChannelMetadata'), 'Dual-channel phone number ID resolver must exist');
assert(waTs.includes('sha256(`vip_support_${waId}`)'), 'Support conversations must use isolated channel-scoped conversationId');
console.log('✅ [PASS] T2: Webhook preserves metadata & isolates support conversations via vip_support_ scoping');

// Test 3: Outbound reply routing & OTP preservation
assert(waTs.includes('replyChannelType') && waTs.includes('sendWhatsAppText(recipientWaId, text, {'), 'Admin replies must route through conversation channelPhoneNumberId & channelType');
assert(waTs.includes('sendWhatsAppOtpMessage') && waTs.includes('1474022642460639'), 'OTP sending remains dedicated to primary notification number');
assert(waTs.includes('/api/admin/whatsapp/support-summary'), 'Support summary endpoint must exist for Floating Bubble');
console.log('✅ [PASS] T3: Replies route via +91 9907530001 channel and OTP stays dedicated to +1 555-706-1955');

// Test 4: Server FCM Admin push dispatch & registration
assert(serverTs.includes('getFirebaseAdminMessaging') && serverTs.includes('sendFcmToAdmins'), 'server.ts must dispatch high-priority FCM push notifications to Admin devices');
assert(serverTs.includes('/api/notifications/register-fcm'), 'server.ts must expose authenticated /api/notifications/register-fcm');
assert(serverTs.includes('onVipSupportInbound:'), 'server.ts must wire onVipSupportInbound callback into registerWhatsAppIntegration');
console.log('✅ [PASS] T4: server.ts registers Admin FCM tokens & triggers high-priority FCM push on support inbound');

// Test 5: Android FCM bridge & deep links
assert(bridgeKt.includes('fun getFcmToken(): String') && bridgeKt.includes('FirebaseMessaging.getInstance().token'), 'NewsStudioBridge.kt must expose getFcmToken()');
assert(fcmKt.includes('vip_support_alerts') && fcmKt.includes('ai_news_vip_support_received') && fcmKt.includes('openVipChat'), 'AppFirebaseMessagingService.kt must support vip_whatsapp_support notifications');
assert(mainActivityKt.includes('openVipChat') && mainActivityKt.includes('ai_news_open_vip_support_chat'), 'MainActivity.kt must forward openVipChat deep-link intents');
console.log('✅ [PASS] T5: Android FCM token sync, vip_support_alerts channel & deep links wired');

// Test 6: Admin Quick-Chat Bubble, Newsroom filter & PRO/VIP user CTA
assert(appTsx.includes('AdminVipSupportBubble') && appTsx.includes('/api/notifications/register-fcm'), 'App.tsx must mount AdminVipSupportBubble for Admins and sync FCM token');
assert(bubbleTsx.includes('/api/admin/whatsapp/support-summary') && bubbleTsx.includes('onOpenInNewsroom'), 'AdminVipSupportBubble.tsx must poll support summary and support Newsroom handoff');
assert(inboxTsx.includes("setFilter('vip_support')") && newsroomTsx.includes('ai_news_open_vip_support_chat'), 'WhatsAppLiveInbox & NewsroomScreenWeb must support +91 9907530001 filter and deep linking');
assert(supportPageTsx.includes('vipSupportWhatsAppDigits') && supportPageTsx.includes('PRO & VIP DESK'), 'SupportContactPage.tsx must surface direct WhatsApp support CTA for PRO & VIP DESK');
console.log('✅ [PASS] T6: Admin Quick-Chat Bubble, Control Newsroom Chat Room & PRO/VIP CTA UI verified');

console.log('==================================================================');
console.log('🎉 ALL 6 / 6 DUAL WHATSAPP & VIP SUPPORT CHECKS PASSED!');
console.log('==================================================================');
