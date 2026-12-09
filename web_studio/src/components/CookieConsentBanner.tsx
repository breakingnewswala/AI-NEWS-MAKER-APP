import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, X, Check } from 'lucide-react';

export interface CookieConsentState {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: number;
}

const CONSENT_STORAGE_KEY = 'ai_news_cookie_consent_v1';

function applyGoogleConsent(consent: CookieConsentState) {
  if (typeof window === 'undefined') return;
  try {
    const gtagFn = (window as any).gtag;
    const payload = {
      ad_storage: consent.marketing ? 'granted' : 'denied',
      ad_user_data: consent.marketing ? 'granted' : 'denied',
      ad_personalization: consent.marketing ? 'granted' : 'denied',
      analytics_storage: consent.analytics ? 'granted' : 'denied',
      functionality_storage: 'granted',
      security_storage: 'granted',
    };
    if (typeof gtagFn === 'function') {
      gtagFn('consent', 'update', payload);
    } else if (Array.isArray((window as any).dataLayer)) {
      (window as any).dataLayer.push(['consent', 'update', payload]);
    }
    if (Array.isArray((window as any).dataLayer)) {
      (window as any).dataLayer.push({
        event: 'cookie_consent_updated',
        analytics_consent: consent.analytics ? 'granted' : 'denied',
        marketing_consent: consent.marketing ? 'granted' : 'denied',
      });
    }
  } catch {}
}

export const CookieConsentBanner: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [marketingEnabled, setMarketingEnabled] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!raw) {
        setIsVisible(true);
      } else {
        const parsed = JSON.parse(raw) as CookieConsentState;
        setAnalyticsEnabled(Boolean(parsed.analytics));
        setMarketingEnabled(Boolean(parsed.marketing));
        applyGoogleConsent({
          essential: true,
          analytics: Boolean(parsed.analytics),
          marketing: Boolean(parsed.marketing),
          updatedAt: parsed.updatedAt || Date.now(),
        });
      }
    } catch {
      setIsVisible(true);
    }

    const handleOpenPreferences = () => {
      try {
        const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CookieConsentState;
          setAnalyticsEnabled(Boolean(parsed.analytics));
          setMarketingEnabled(Boolean(parsed.marketing));
        }
      } catch {}
      setShowCustomize(true);
      setIsVisible(true);
    };

    window.addEventListener('open_cookie_preferences', handleOpenPreferences);
    return () => window.removeEventListener('open_cookie_preferences', handleOpenPreferences);
  }, []);

  const savePreferences = (analytics: boolean, marketing: boolean) => {
    const state: CookieConsentState = {
      essential: true,
      analytics,
      marketing,
      updatedAt: Date.now(),
    };
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
    } catch {}
    setAnalyticsEnabled(analytics);
    setMarketingEnabled(marketing);
    applyGoogleConsent(state);
    setIsVisible(false);
    setShowCustomize(false);
  };

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="कुकी सहमति एवं गोपनीयता प्राथमिकताएं (Cookie Consent)"
      className="fixed bottom-16 lg:bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-lg z-[95] bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-2xl shadow-2xl p-4 text-slate-100"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
          <Cookie className="w-4 h-4 shrink-0" />
          <span>कुकी व गोपनीयता प्राथमिकताएं (Cookie Consent)</span>
        </div>
        <button
          type="button"
          aria-label="प्राथमिकताएं कस्टमाइज़ करें"
          onClick={() => setShowCustomize((prev) => !prev)}
          className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
        >
          {showCustomize ? <X className="w-4 h-4" /> : <SlidersHorizontal className="w-4 h-4" />}
        </button>
      </div>

      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
        हम आवश्यक ऐप सुरक्षा व लॉगिन के लिए Essential कुकीज़ का उपयोग करते हैं। Analytics और Marketing कुकीज़ केवल आपकी सहमति के बाद ही सक्रिय होंगी।
      </p>

      {showCustomize && (
        <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 text-xs">
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/70 border border-slate-800">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>आवश्यक कुकीज़ (Essential)</span>
              </div>
              <div className="text-[11px] text-slate-400">लॉगिन सत्र, सुरक्षा और मुख्य स्टूडियो कार्यप्रणाली (हमेशा सक्रिय)</div>
            </div>
            <span className="text-[10px] font-black text-emerald-400 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-700/50">
              अनिवार्य
            </span>
          </div>

          <label className="flex items-center justify-between p-2 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
            <div>
              <div className="font-bold text-white">एनालिटिक्स कुकीज़ (Analytics - GA4 / GTM)</div>
              <div className="text-[11px] text-slate-400">वेबसाइट ट्रैफ़िक और प्रदर्शन सुधार के लिए</div>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
            <div>
              <div className="font-bold text-white">मार्केटिंग कुकीज़ (Marketing)</div>
              <div className="text-[11px] text-slate-400">विज्ञापन मापन और व्यक्तिगत प्रचार सामग्री के लिए</div>
            </div>
            <input
              type="checkbox"
              checked={marketingEnabled}
              onChange={(e) => setMarketingEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </label>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => savePreferences(false, false)}
          className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold cursor-pointer transition"
        >
          अनावश्यक अस्वीकार करें
        </button>
        <button
          type="button"
          onClick={() => setShowCustomize((prev) => !prev)}
          className="py-2 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold cursor-pointer transition"
        >
          {showCustomize ? 'विकल्प छुपाएं' : 'कस्टमाइज़ करें'}
        </button>
        {showCustomize ? (
          <button
            type="button"
            onClick={() => savePreferences(analyticsEnabled, marketingEnabled)}
            className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer transition flex items-center justify-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>पसंद सहेजें</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => savePreferences(true, true)}
            className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer transition"
          >
            सभी स्वीकार करें
          </button>
        )}
      </div>
    </div>
  );
};
