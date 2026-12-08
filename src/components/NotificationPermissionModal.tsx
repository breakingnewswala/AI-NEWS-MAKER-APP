import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Volume2, ShieldCheck, Zap, X, CheckCircle2, RotateCw } from 'lucide-react';
import {
  requestNotificationPermission,
  getNotificationPermissionStatus,
  unlockAudioPlayback,
  registerWebPushSubscription,
} from '../lib/notificationManager';

interface NotificationPermissionModalProps {
  onPermissionGranted?: () => void;
}

export const NotificationPermissionModal: React.FC<NotificationPermissionModalProps> = ({
  onPermissionGranted,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isActivating, setIsActivating] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [isDenied, setIsDenied] = useState<boolean>(false);

  // Sync state accurately with true browser status
  const evaluatePermission = useCallback(() => {
    if (typeof window === 'undefined') return;

    const realBrowserStatus = getNotificationPermissionStatus();

    // A. GRANTED: Never show blocked popup, auto-persist & trigger push registration
    if (realBrowserStatus === 'granted') {
      try {
        localStorage.setItem('ai_news_sound_permission_enabled_v1', 'true');
        localStorage.setItem('ai_news_sound_notice_dismissed_v1', 'true');
        localStorage.removeItem('browser_notifications_blocked_flag');
      } catch {}
      setIsDenied(false);
      setIsOpen(false);
      // Ensure web push registration runs safely in the background
      registerWebPushSubscription().catch(() => {});
      return;
    }

    // Check if dismissed in this session or dismissed within 24 hours
    const isDismissedThisSession = sessionStorage.getItem('ai_news_notif_modal_dismissed') === 'true';
    const dismissedUntil = Number(localStorage.getItem('ai_news_notif_dismissed_until') || 0);
    const isTemporarilyDismissed = Date.now() < dismissedUntil;

    if (isDismissedThisSession || isTemporarilyDismissed) {
      setIsOpen(false);
      return;
    }

    if (realBrowserStatus === 'denied') {
      setIsDenied(true);
    } else {
      setIsDenied(false);
    }

    // Do not auto-pop notification permission modal immediately on login/mount.
    // Wait for explicit user action via 'ai_news_open_notification_permission_modal'.
    setIsOpen(false);
  }, []);

  useEffect(() => {
    evaluatePermission();

    const handlePermissionChange = () => {
      evaluatePermission();
    };
    const handleExplicitOpen = () => {
      const freshStatus = getNotificationPermissionStatus();
      if (freshStatus !== 'granted') {
        setIsDenied(freshStatus === 'denied');
        setIsOpen(true);
      }
    };

    window.addEventListener('ai_news_notification_permission_changed', handlePermissionChange);
    window.addEventListener('ai_news_open_notification_permission_modal', handleExplicitOpen);
    window.addEventListener('focus', handlePermissionChange);

    return () => {
      window.removeEventListener('ai_news_notification_permission_changed', handlePermissionChange);
      window.removeEventListener('ai_news_open_notification_permission_modal', handleExplicitOpen);
      window.removeEventListener('focus', handlePermissionChange);
    };
  }, [evaluatePermission]);

  const handleEnableAlerts = async () => {
    setIsActivating(true);
    try {
      // 1. Request Browser System Notification Permission
      const perm = await requestNotificationPermission();

      // Check the fresh actual state
      const freshStatus = getNotificationPermissionStatus();

      if (perm === 'granted' || freshStatus === 'granted') {
        setIsDenied(false);
        unlockAudioPlayback(true);

        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate([100, 50, 100]);
          } catch {}
        }

        try {
          localStorage.setItem('ai_news_sound_permission_enabled_v1', 'true');
          localStorage.setItem('ai_news_sound_notice_dismissed_v1', 'true');
          localStorage.removeItem('browser_notifications_blocked_flag');
        } catch {}

        setIsSuccess(true);

        if (onPermissionGranted) {
          onPermissionGranted();
        }

        window.dispatchEvent(new Event('ai_news_notification_permission_changed'));
        window.dispatchEvent(new Event('ai_news_sound_settings_updated'));

        registerWebPushSubscription().catch(() => {});

        setTimeout(() => {
          setIsOpen(false);
        }, 1200);
        return;
      }

      if (perm === 'denied' || freshStatus === 'denied') {
        setIsDenied(true);
        unlockAudioPlayback(true);
        setIsActivating(false);
        return;
      }

      // If dismissed or default, unlock audio and safely dismiss
      unlockAudioPlayback(true);
      handleDismiss();
    } catch (err) {
      console.warn('Error enabling notifications/sound:', err);
      unlockAudioPlayback(true);
      setIsOpen(false);
    } finally {
      setIsActivating(false);
    }
  };

  const handleDismiss = () => {
    try {
      sessionStorage.setItem('ai_news_notif_modal_dismissed', 'true');
      // Gentle 24h snooze so user is not annoyed on every visit
      localStorage.setItem('ai_news_notif_dismissed_until', String(Date.now() + 24 * 60 * 60 * 1000));
    } catch {}
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-gradient-to-b from-slate-900 to-slate-950 border border-amber-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl relative space-y-4 ring-1 ring-amber-400/20">
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition cursor-pointer"
          title="बंद करें"
        >
          <X className="w-5 h-5" />
        </button>

        {isDenied ? (
          <div className="py-4 space-y-3 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center text-amber-400 text-xl">
              🔔
            </div>
            <h3 className="text-base sm:text-lg font-black text-white text-center">ब्राउज़र में नोटिफिकेशन ब्लॉक है</h3>
            <div className="bg-slate-950/90 border border-slate-800 p-3.5 rounded-2xl text-xs text-slate-300 space-y-2">
              <p className="font-bold text-amber-300">ध्वनि व लाइव अलर्ट्स चालू करने के आसान चरण:</p>
              <ol className="list-decimal pl-4 space-y-1 text-slate-300">
                <li>ऊपर एड्रेस बार में <b>ताला (🔒) या ट्यून आइकन</b> दबाएँ।</li>
                <li><b>'Notifications' / 'अनुमतियाँ'</b> पर टैप करके <b>'Allow'</b> करें।</li>
                <li>नीचे दिए गए बटन पर टैप करके पुनः जाँचें या रीलोड करें।</li>
              </ol>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  unlockAudioPlayback(true);
                  const status = getNotificationPermissionStatus();
                  if (status === 'granted') {
                    evaluatePermission();
                  } else if (typeof window !== 'undefined') {
                    window.location.reload();
                  }
                }}
                className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5 text-slate-950" />
                <span>🔄 सेटिंग्स बदलने के बाद जाँचें / रीलोड करें</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-1.5 text-center text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                बाद में करेंगे
              </button>
            </div>
          </div>
        ) : isSuccess ? (
          <div className="py-6 text-center space-y-3 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-black text-white">अलर्ट्स व ध्वनि सक्रिय!</h3>
            <p className="text-xs text-emerald-300 font-bold">
              जैसे ही एडमिन कोई खबर स्वीकृत या प्रकाशित करेगा, आपको तुरंत बीप और नोटिफिकेशन मिलेगा।
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3.5">
              <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-red-600 flex items-center justify-center text-slate-950 font-black shadow-lg shrink-0">
                <Bell className="w-6 h-6 text-slate-950 animate-bounce" />
                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                  लाइव न्यूज़ और साउंड अलर्ट्स
                </h3>
                <span className="text-[11px] text-amber-300 font-bold">
                  नई स्वीकृत खबर आते ही तुरंत ध्वनि बीप
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              एडमिन द्वारा नई खबर या ब्रेकिंग न्यूज़ को अप्रूव और पब्लिश करते ही आपके फ़ोन में तुरंत ऑडियो अलर्ट और नोटिफिकेशन बजेगा:
            </p>

            <div className="space-y-2 bg-slate-950/80 p-3 rounded-2xl border border-slate-800 text-xs">
              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="text-amber-400 font-black">🔔</span>
                <span><strong>सामान्य खबर बीप:</strong> नई खबर होम फ़ीड में जुड़ते ही</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="text-red-400 font-black">🚨</span>
                <span><strong>ब्रेकिंग न्यूज़ अलर्ट:</strong> हाई-पिच सायरन चाइम व वाइब्रेशन</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="text-blue-400 font-black">📱</span>
                <span><strong>मोबाइल नोटिफिकेशन:</strong> अन्य ऐप या स्क्रीन पर भी अलर्ट</span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleEnableAlerts}
                disabled={isActivating}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 text-slate-950 font-black text-sm rounded-2xl shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer disabled:opacity-50"
              >
                <Volume2 className="w-4 h-4 text-slate-950" />
                <span>{isActivating ? 'सक्रिय हो रहा है...' : '🔔 हाँ, साउंड व अलर्ट्स चालू करें'}</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-2 text-center text-xs text-slate-400 hover:text-slate-200 cursor-pointer font-bold"
              >
                बाद में याद दिलाएं (Later)
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
