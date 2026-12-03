import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, CreditCard, Sparkles, CheckCircle2, AlertCircle, X, Loader2, ArrowRight, Tag, Check } from 'lucide-react';
import { PlanFeatureDetail, UserPlanTier, setUserPlanTier, getUserSubscription } from '../lib/userPlanManager';
import { getApiUrl } from '../lib/apiConfig';

interface CashfreePaymentModalProps {
  isOpen: boolean;
  plan: PlanFeatureDetail | null;
  onClose: () => void;
  onSuccess: (planId: string) => void;
  currentUser?: any;
}

export const CashfreePaymentModal: React.FC<CashfreePaymentModalProps> = ({
  isOpen,
  plan,
  onClose,
  onSuccess,
  currentUser,
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);

  // Customer contact details - Strictly load Reporter Real Full Name (NOT channel name) & registered mobile
  const [customerName, setCustomerName] = useState<string>(() => {
    try {
      const savedProfile = typeof window !== 'undefined' ? localStorage.getItem('user_channel_profile') : null;
      if (savedProfile) {
        const p = JSON.parse(savedProfile);
        if (p.fullName && p.fullName.trim() && p.fullName !== p.channelNameHi && p.fullName !== p.channelNameEn) {
          return p.fullName.trim();
        }
        if (p.reporterName && p.reporterName.trim()) {
          return p.reporterName.trim();
        }
      }
      const sessStr = typeof window !== 'undefined' ? localStorage.getItem('reporter_auth_session') : null;
      if (sessStr) {
        const s = JSON.parse(sessStr);
        if (s.fullName && s.fullName.trim() && s.fullName !== s.channelNameHi) {
          return s.fullName.trim();
        }
        if (s.reporterName && s.reporterName.trim()) {
          return s.reporterName.trim();
        }
      }
    } catch {}
    if (currentUser?.fullName && currentUser.fullName.trim()) return currentUser.fullName.trim();
    if (currentUser?.reporterName && currentUser.reporterName.trim()) return currentUser.reporterName.trim();
    return currentUser?.name || currentUser?.displayName || 'मान्य पत्रकार / संवाददाता';
  });

  const [customerEmail, setCustomerEmail] = useState<string>(() => {
    return (currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('reporter_email') || localStorage.getItem('user_email') : '') || 'reporter@ainewsmaker.online').toLowerCase().trim();
  });

  const [customerPhone, setCustomerPhone] = useState<string>(() => {
    try {
      const savedProfile = typeof window !== 'undefined' ? localStorage.getItem('user_channel_profile') : null;
      if (savedProfile) {
        const p = JSON.parse(savedProfile);
        const num = (p.whatsappNumber || p.mobileNumber || p.phone || '').toString().replace(/[^0-9]/g, '').slice(-10);
        if (num.length === 10 && num !== '9876543210') return num;
      }
      const sessStr = typeof window !== 'undefined' ? localStorage.getItem('reporter_auth_session') : null;
      if (sessStr) {
        const s = JSON.parse(sessStr);
        const num = (s.whatsappNumber || s.mobileNumber || s.phone || '').toString().replace(/[^0-9]/g, '').slice(-10);
        if (num.length === 10 && num !== '9876543210') return num;
      }
    } catch {}
    const raw = currentUser?.whatsappNumber || currentUser?.mobileNumber || currentUser?.mobile || currentUser?.phone || currentUser?.phoneNumber || '';
    const clean = String(raw).replace(/[^0-9]/g, '').slice(-10);
    return (clean.length === 10 && clean !== '9876543210') ? clean : '';
  });

  // Package Coupon states
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    name: string;
    discountAmount: number;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState<boolean>(false);
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<{ hasCredentials?: boolean; environment?: string } | null>(null);

  const loadCashfreeSdk = (): Promise<any> => {
    if (typeof window === 'undefined') return Promise.resolve(null);
    if ((window as any).Cashfree) return Promise.resolve((window as any).Cashfree);

    return new Promise((resolve) => {
      const existing = document.querySelector('script[src*="cashfree.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve((window as any).Cashfree));
        existing.addEventListener('error', () => resolve(null));
        if ((window as any).Cashfree) return resolve((window as any).Cashfree);
      }
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.async = true;
      script.onload = () => resolve((window as any).Cashfree);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
  };

  useEffect(() => {
    fetch(getApiUrl('/api/cashfree/config'))
      .then((r) => r.json())
      .then((d) => setGatewayConfig(d))
      .catch(() => {});
    loadCashfreeSdk().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, loading, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const email = (currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('reporter_email') || localStorage.getItem('user_email') : '') || '').toLowerCase().trim();
    if (!email) return;

    fetch(getApiUrl(`/api/user/profile?email=${encodeURIComponent(email)}`))
      .then((r) => r.json())
      .then((data) => {
        if (data?.profile) {
          const p = data.profile;
          if (p.fullName && p.fullName.trim() && p.fullName !== p.channelNameHi) {
            setCustomerName(p.fullName.trim());
          }
          const mob = (p.whatsappNumber || p.mobileNumber || '').toString().replace(/[^0-9]/g, '').slice(-10);
          if (mob.length === 10 && mob !== '9876543210') {
            setCustomerPhone(mob);
          }
        }
      })
      .catch(() => {});
  }, [isOpen, currentUser?.email]);

  if (!isOpen || !plan) return null;

  const payableAmount = appliedCoupon
    ? Math.max(1, plan.priceNum - appliedCoupon.discountAmount)
    : plan.priceNum;
  const payableDisplay = `₹${payableAmount.toLocaleString('en-IN')}`;

  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim() || couponLoading) return;
    setCouponLoading(true);
    setCouponMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/package-coupons/validate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponCodeInput.trim(),
          planKey: plan.planKey,
          planId: plan.id,
          userEmail: customerEmail.trim().toLowerCase(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid && data.coupon) {
        setAppliedCoupon({
          code: data.coupon.code,
          name: data.coupon.name,
          discountAmount: data.discountAmount,
        });
        setCouponMsg({ type: 'success', text: data.message || `कूपन लागू हुआ! ₹${data.discountAmount} की छूट` });
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ type: 'error', text: data.error || 'अमान्य कूपन कोड।' });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg({ type: 'error', text: 'कूपन सत्यापन में समस्या आई।' });
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCodeInput('');
    setCouponMsg(null);
  };

  const handleInitiateCashfreePayment = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);

    const cleanEmail = customerEmail.trim().toLowerCase();
    const cleanPhone = customerPhone.replace(/[^0-9]/g, '').slice(-10);

    if (!cleanPhone || cleanPhone.length < 10) {
      setError('कृपया 10 अंकों का मान्य मोबाइल नंबर दर्ज करें।');
      setLoading(false);
      return;
    }

    try {
      // 1. Create Cashfree Order on backend with coupon code
      const res = await fetch(getApiUrl('/api/cashfree/create-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          planKey: plan.planKey,
          amount: payableAmount,
          couponCode: appliedCoupon?.code || undefined,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone,
          customerName: customerName.trim(),
        }),
      });

      const orderData = await res.json();
      if (!res.ok || !orderData.success) {
        throw new Error(orderData.error || 'ऑर्डर जनरेट करने में त्रुटि आई।');
      }

      const { orderId, paymentSessionId, isLiveGateway, environment } = orderData;

      // 2. If Cashfree JS SDK is available and live credentials active
      let cashfreeSdk = (window as any).Cashfree;
      if (!cashfreeSdk) {
        cashfreeSdk = await loadCashfreeSdk();
      }

      if (cashfreeSdk && isLiveGateway && paymentSessionId && !paymentSessionId.startsWith('session_mock_')) {
        try {
          const cashfree = cashfreeSdk({
            mode: environment === 'PRODUCTION' ? 'production' : 'sandbox',
          });

          cashfree.checkout({
            paymentSessionId,
            redirectTarget: '_modal',
          }).then(async (result: any) => {
            if (result.error) {
              setError(result.error.message || 'भुगतान रद्द कर दिया गया।');
              setLoading(false);
              return;
            }
            await verifyOrderCompletion(orderId, cleanEmail);
          });
          return;
        } catch (sdkErr: any) {
          console.warn('Cashfree SDK modal checkout failed, attempting self redirect:', sdkErr.message);
          try {
            const cashfree = cashfreeSdk({
              mode: environment === 'PRODUCTION' ? 'production' : 'sandbox',
            });
            cashfree.checkout({
              paymentSessionId,
              redirectTarget: '_self',
            });
            return;
          } catch (redirectErr: any) {
            console.error('Cashfree redirect error:', redirectErr);
          }
        }
      }

      // 3. Check live gateway credentials before verification
      if (!isLiveGateway) {
        setError('लाइव पेमेंट गेटवे क्रेडेंशियल्स (Cashfree App ID व Secret Key) सर्वर पर अभी सक्रिय नहीं हैं। कृपया सहायता टीम से संपर्क करें।');
        setLoading(false);
        return;
      }
      await verifyOrderCompletion(orderId, cleanEmail);

    } catch (err: any) {
      console.error('Payment initiation error:', err);
      setError(err.message || 'भुगतान प्रक्रिया प्रारंभ नहीं हो सकी।');
      setLoading(false);
    }
  };

  const verifyOrderCompletion = async (orderId: string, email: string) => {
    try {
      const verifyRes = await fetch(getApiUrl('/api/cashfree/verify-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          userEmail: email,
        }),
      });

      const verifyData = await verifyRes.json();
      if (verifyData.success && verifyData.status === 'PAID') {
        // Activate plan locally
        setUserPlanTier(plan.id as UserPlanTier);
        getUserSubscription();
        setSuccess(true);
        setLoading(false);

        // Notify parent and listeners
        setTimeout(() => {
          onSuccess(plan.id);
          window.dispatchEvent(new CustomEvent('ai_news_plans_updated'));
          window.dispatchEvent(new CustomEvent('template_plans_updated'));
        }, 1200);
      } else {
        setError(verifyData.message || 'भुगतान सत्यापन लंबित है।');
        setLoading(false);
      }
    } catch (vErr: any) {
      setError('भुगतान सत्यापन विफल रहा। कृपया सहायता टीम से संपर्क करें।');
      setLoading(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[999999] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto overscroll-contain animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-500/60 rounded-3xl p-4 sm:p-7 text-left shadow-2xl shadow-amber-500/20 space-y-4 sm:space-y-5 animate-in zoom-in-95 duration-200">
        
        {/* Top close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full bg-slate-800/60 hover:bg-slate-800 transition-colors cursor-pointer"
          title="बंद करें"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header: Cashfree & AI News Maker Branding */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/40 p-2 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wider uppercase text-amber-400">
                सुरक्षित चेकआउट
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/40">
                Cashfree PG
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white mt-0.5">
              {plan.nameHi} प्लान एक्टिवेशन
            </h2>
          </div>
        </div>

        {/* Gateway Notice if credentials are not configured */}
        {gatewayConfig && !gatewayConfig.hasCredentials && (
          <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">गेटवे स्थिति: लाइव क्रेडेंशियल्स कॉन्फ़िगरेशन प्रतीक्षारत (Pending Setup)</p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Cashfree App ID व Secret Key का सेटअप सर्वर एनवायरनमेंट में बाकी है।
              </p>
            </div>
          </div>
        )}

        {/* Plan Summary Card */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-slate-300">योजना शुल्क:</span>
            <div className="text-right">
              <span className="text-xs line-through text-slate-500 mr-2 font-mono">
                {plan.regularPriceDisplay}
              </span>
              <span className={`font-black font-mono ${appliedCoupon ? 'text-slate-400 line-through text-lg mr-2' : 'text-2xl text-amber-400'}`}>
                {plan.priceDisplay}
              </span>
              {appliedCoupon && (
                <span className="text-2xl font-black text-emerald-400 font-mono">
                  {payableDisplay}
                </span>
              )}
              <span className="text-xs text-slate-400 font-normal ml-1">/ 30 दिन</span>
            </div>
          </div>

          {appliedCoupon && (
            <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-xs flex items-center justify-between text-emerald-300">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>कूपन <strong>{appliedCoupon.code}</strong> लागू: ₹{appliedCoupon.discountAmount} की छूट</span>
              </div>
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="text-[11px] font-bold text-rose-400 hover:text-rose-300 underline cursor-pointer"
              >
                हटाएं
              </button>
            </div>
          )}

          <div className="text-xs text-slate-300 space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{plan.tagline}</span>
            </div>
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{plan.id === 'basic' ? 'मास्टर ब्रांडिंग अनिवार्य' : 'फुल एचडी व प्रीमियम फ़ीचर्स सक्रिय'}</span>
            </div>
          </div>
        </div>

        {/* Package Coupon Input Form */}
        <div className="space-y-1.5 text-xs">
          <label className="text-slate-400 font-bold flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-amber-400" />
            <span>पैकेज कूपन कोड (यदि कोई हो):</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={couponCodeInput}
              onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
              placeholder="यहाँ कूपन कोड दर्ज करें"
              disabled={loading || !!appliedCoupon}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono uppercase font-bold focus:border-amber-500 focus:outline-none disabled:opacity-50 text-xs"
            />
            {appliedCoupon ? (
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-rose-300 border border-slate-700 text-xs font-bold transition cursor-pointer"
              >
                हटाएं
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={couponLoading || !couponCodeInput.trim()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {couponLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>लागू करें</span>
              </button>
            )}
          </div>
          {couponMsg && (
            <p className={`text-[11px] font-bold ${couponMsg.type === 'success' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {couponMsg.text}
            </p>
          )}
        </div>

        {/* Customer Details Form */}
        <div className="space-y-3 text-xs">
          <span className="text-slate-400 font-bold block">बिलिंग विवरण (Billing Details):</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">पूरा नाम</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-medium focus:border-amber-500 focus:outline-none"
                placeholder="संपादक / संवाददाता नाम"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">मोबाइल नंबर (UPI / SMS)</label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                maxLength={10}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-medium focus:border-amber-500 focus:outline-none font-mono"
                placeholder="9876543210"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ईमेल पता (रसीद हेतु)</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-medium focus:border-amber-500 focus:outline-none font-mono"
              placeholder="reporter@example.com"
            />
          </div>
        </div>

        {/* Error notification */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Success notification */}
        {success && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2 font-bold animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>🎉 भुगतान सफल! {plan.nameHi} प्लान सक्रिय कर दिया गया है।</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={loading || success}
            onClick={handleInitiateCashfreePayment}
            className="w-full py-3 px-4 rounded-xl font-black text-sm text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 active:scale-98 transition-all shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                <span>कैशफ्री गेटवे से कनेक्ट हो रहा है...</span>
              </>
            ) : (
              <>
                <span>Cashfree सुरक्षित भुगतान करें ({payableDisplay})</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>256-bit SSL एन्क्रिप्टेड भुगतान</span>
            </span>
            <span>UPI • कार्ड्स • नेट बैंकिंग</span>
          </div>
        </div>

        {/* Policy links required by Cashfree */}
        <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-500 text-center space-x-3">
          <span>भुगतान के साथ आप हमारी</span>
          <a
            href="/terms"
            onClick={(e) => {
              if (typeof (window as any).setAppTab === 'function') {
                e.preventDefault();
                onClose();
                (window as any).setAppTab('terms');
              }
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-amber-400 underline"
          >
            नियम व शर्तें
          </a>
          <span>•</span>
          <a
            href="/privacy"
            onClick={(e) => {
              if (typeof (window as any).setAppTab === 'function') {
                e.preventDefault();
                onClose();
                (window as any).setAppTab('privacy');
              }
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-amber-400 underline"
          >
            गोपनीयता नीति
          </a>
          <span>•</span>
          <a
            href="/refunds"
            onClick={(e) => {
              if (typeof (window as any).setAppTab === 'function') {
                e.preventDefault();
                onClose();
                (window as any).setAppTab('refunds');
              }
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-amber-400 underline"
          >
            रिफंड नीति
          </a>
          <span>से सहमत हैं।</span>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
