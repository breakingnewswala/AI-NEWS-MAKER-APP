import React, { useState, useEffect } from 'react';
import { HelpCircle, ArrowLeft, Mail, Globe, ExternalLink, Send, CheckCircle2, MessageSquare, ShieldCheck, FileText, Trash2, CreditCard, RefreshCw, AlertCircle, Crown, Phone } from 'lucide-react';
import { ReporterUser } from './LoginModal';
import { getApiUrl } from '../lib/apiConfig';
import { APP_SUPPORT_CONFIG } from '../lib/supportConfig';
import { getUserSubscription, isUserAdmin } from '../lib/userPlanManager';

interface SupportContactPageProps {
  currentUser?: ReporterUser | null;
  onNavigateHome?: () => void;
  onBack?: () => void;
  onNavigateToTab?: (tab: string) => void;
}

export const SupportContactPage: React.FC<SupportContactPageProps> = ({
  currentUser,
  onNavigateHome,
  onBack,
  onNavigateToTab,
}) => {
  const handleBack = onBack || onNavigateHome || (() => {
    if (typeof window !== 'undefined' && (window as any).setAppTab) {
      (window as any).setAppTab('home');
    }
  });

  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userMobile, setUserMobile] = useState('');
  const [reportType, setReportType] = useState('general');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<{
    success: boolean;
    ticketId?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (currentUser) {
      const userMobileNum = (currentUser as any)?.mobile || currentUser?.mobileNumber;
      if (currentUser.username) setUserName(currentUser.username);
      if (currentUser.email) setUserEmail(currentUser.email);
      if (userMobileNum) setUserMobile(userMobileNum);
    }
  }, [currentUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      alert('कृपया अपनी समस्या या संदेश दर्ज करें।');
      return;
    }
    if (!userEmail.trim() && !userMobile.trim()) {
      alert('कृपया संपर्क के लिए ईमेल या मोबाइल नंबर अवश्य दर्ज करें।');
      return;
    }

    setIsSubmitting(true);
    setSubmissionStatus(null);

    try {
      const response = await fetch(getApiUrl('/api/support/requests'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: (currentUser as any)?.userId || currentUser?.email || '',
          userName: userName.trim() || 'Reporter',
          userEmail: userEmail.trim(),
          userMobile: userMobile.trim(),
          reportType,
          message: message.trim(),
        }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setSubmissionStatus({
          success: true,
          ticketId: data.request?.id || `REQ-${Date.now().toString().slice(-6)}`,
          message: 'आपका सहायता अनुरोध सफलतापूर्वक दर्ज कर लिया गया है। हमारी तकनीकी टीम 24 घंटे के भीतर आपसे संपर्क करेगी।',
        });
        setMessage('');
      } else {
        setSubmissionStatus({
          success: false,
          message: data.error || 'अनुरोध दर्ज करने में समस्या आई। कृपया ईमेल द्वारा संपर्क करें।',
        });
      }
    } catch (err: any) {
      setSubmissionStatus({
        success: false,
        message: err?.message || 'सर्वर से संपर्क नहीं हो सका। कृपया सीधे ईमेल पर लिखें।',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 sm:py-10 px-3 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-800 text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>होम</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="hidden sm:inline">24x7 सहायता डेस्क • </span>
            <span className="font-bold text-purple-300">आधिकारिक सहायता केंद्र</span>
          </div>
        </div>

        {/* Hero Banner */}
        <div className="rounded-2xl bg-gradient-to-br from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-500/30 p-5 sm:p-7 shadow-xl">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-900/40 shrink-0">
              <HelpCircle className="w-7 h-7" />
            </div>
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 inline-block mb-1">
                सहायता व संपर्क डेस्क
              </span>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight">
                सहायता व संपर्क
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                एआई न्यूज़ मेकर (ब्रेकिंग न्यूज़ वाला) - तकनीकी सहायता, बिलिंग, खाता प्रबंधन एवं संपादकीय पूछताछ
              </p>
            </div>
          </div>
        </div>

        {/* Verified Contact Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs sm:text-sm">
              <Mail className="w-4 h-4" />
              <span>आधिकारिक ईमेल व हेल्पलाइन</span>
            </div>
            <a
              href={`mailto:${APP_SUPPORT_CONFIG.supportEmail}`}
              className="text-white hover:text-amber-300 font-mono text-xs sm:text-sm font-bold block truncate"
            >
              {APP_SUPPORT_CONFIG.supportEmail}
            </a>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-mono text-xs sm:text-sm font-black pt-1">
              <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>सपोर्ट संपर्क: {APP_SUPPORT_CONFIG.supportPhoneFormatted}</span>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              लॉगिन समस्या, बिलिंग, सदस्यता एक्टिवेशन एवं तकनीकी रिपोर्टिंग हेतु संपर्क करें
            </p>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-md space-y-2">
            <div className="flex items-center gap-2 text-blue-400 font-bold text-xs sm:text-sm">
              <Globe className="w-4 h-4" />
              <span>लाइव वेब पोर्टल</span>
            </div>
            <a
              href="https://www.ainewsmaker.online/"
              target="_blank"
              rel="noreferrer"
              className="text-white hover:text-blue-300 font-mono text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <span>ainewsmaker.online</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <p className="text-[11px] text-slate-400 pt-1">
              क्लाउड आधारित न्यूज़ मेकर स्टूडियो, ग्राफिक कार्ड्स व वीडियो बुलेटिन जेनरेशन
            </p>
          </div>
        </div>

        {/* Dedicated PRO & VIP DESK Direct WhatsApp Support (+1 555-706-1955) */}
        {(() => {
          const sub = getUserSubscription();
          const tier = String(sub?.tier || (currentUser as any)?.tier || '').toLowerCase();
          const planName = String(sub?.planName || '').toUpperCase();
          const isPriorityTier =
            isUserAdmin(currentUser) ||
            tier === 'pro' ||
            tier === 'professional' ||
            tier === 'vip' ||
            tier === 'ultra' ||
            planName.includes('PRO') ||
            planName.includes('VIP');
          const prefilledText = encodeURIComponent(
            `नमस्ते AI News Maker Priority Support,\nनाम: ${userName || 'रिपोर्टर'}\nईमेल: ${userEmail || 'N/A'}\nप्लान: ${planName || tier.toUpperCase() || 'VIP/PRO'}\nमुझे तुरंत सहायता चाहिए:`
          );
          const waHref = `https://wa.me/${APP_SUPPORT_CONFIG.vipSupportWhatsAppDigits}?text=${prefilledText}`;

          if (isPriorityTier) {
            return (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-amber-950/50 border border-emerald-500/50 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black">
                    <Crown className="w-3.5 h-3.5" />
                    <span>PRO & VIP DESK प्रायोरिटी सहायता</span>
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2 flex-wrap">
                    <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>डायरेक्ट WhatsApp क्विक सपोर्ट</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-mono text-xs sm:text-sm font-black tracking-wide">
                      {APP_SUPPORT_CONFIG.vipSupportWhatsAppNumber}
                    </span>
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-300">
                    आपका संदेश सीधे Master Admin के न्यूज़ रूम और प्रायोरिटी सपोर्ट चैट रूम पर पहुँचेगा।
                  </p>
                </div>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 shrink-0 transition"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp पर अभी चैट करें</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            );
          }

          return (
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-black text-amber-300 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  <span>PRO व VIP DESK डायरेक्ट WhatsApp सपोर्ट ({APP_SUPPORT_CONFIG.vipSupportWhatsAppNumber})</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  डायरेक्ट लाइव WhatsApp चैट सपोर्ट केवल PRO और VIP DESK मेंबर्स के लिए है। OTP व सिस्टम नोटिफिकेशन {APP_SUPPORT_CONFIG.notificationWhatsAppNumber} से आते हैं।
                </p>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('profile')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold shrink-0 cursor-pointer"
                >
                  PRO / VIP अपग्रेड देखें
                </button>
              )}
            </div>
          );
        })()}

        {/* Issue Categorization Guide */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-7 shadow-xl space-y-5 text-xs sm:text-sm">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-purple-400" />
            <span>समस्या रिपोर्ट करने की श्रेणियां</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300">
            <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-1">
              <span className="font-bold text-amber-300 block">🔑 1. लॉगिन व खाता पहुंच:</span>
              <p className="text-xs text-slate-400">
                यदि आपको Google साइन-इन, OTP या पासवर्ड रीसेट में समस्या आ रही है, तो अपने पंजीकृत ईमेल से अनुरोध भेजें।
              </p>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-1">
              <span className="font-bold text-rose-300 block">🗑️ 2. खाता और डेटा हटाना:</span>
              <p className="text-xs text-slate-400">
                खाता हटाने के लिए सीधे हमारे <button type="button" onClick={() => onNavigateToTab?.('delete-account')} className="text-rose-400 underline font-bold">खाता हटाने के पेज</button> का उपयोग करें या ईमेल में "खाता हटाएं" लिखें।
              </p>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-1">
              <span className="font-bold text-emerald-300 block">💳 3. बिलिंग व प्रोमो कोड:</span>
              <p className="text-xs text-slate-400">
                प्लान एक्टिवेशन में देरी या प्रोमो कोड रिडेम्पशन संबंधी समस्याओं के लिए ट्रांजेक्शन संदर्भ साझा करें।
              </p>
            </div>

            <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-1">
              <span className="font-bold text-blue-300 block">🛠️ 4. तकनीकी व एक्सपोर्ट:</span>
              <p className="text-xs text-slate-400">
                HD ग्राफिक एक्सपोर्ट, वीडियो टाइमलाइन या फॉन्ट रेंडरिंग संबंधी दिक्कतों के लिए स्क्रीनशॉट संलग्न करें।
              </p>
            </div>
          </div>

          {/* Interactive Support Form */}
          <div className="border-t border-slate-800 pt-5 space-y-4">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-purple-400" />
              <span>सीधा सहायता अनुरोध भेजें</span>
            </h3>

            {submissionStatus && (
              <div
                className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start gap-3 ${
                  submissionStatus.success
                    ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-950/40 border-rose-500/50 text-rose-200'
                }`}
              >
                {submissionStatus.success ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-bold">{submissionStatus.message}</p>
                  {submissionStatus.ticketId && (
                    <p className="font-mono text-xs text-emerald-300 mt-1">
                      टिकट संदर्भ संख्या: <strong>{submissionStatus.ticketId}</strong>
                    </p>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 bg-slate-950/60 p-4 sm:p-5 rounded-xl border border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    आपका नाम या चैनल का नाम *
                  </label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="उदा. रिपोर्टर राहुल / न्यूज़ 24"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    समस्या की श्रेणी
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs sm:text-sm text-white focus:outline-hidden focus:border-purple-500"
                  >
                    <option value="general">सामान्य सहायता</option>
                    <option value="login_issue">लॉगिन या खाता पहुंच</option>
                    <option value="billing_plans">बिलिंग व प्लान रिचार्ज</option>
                    <option value="account_deletion">खाता हटाने का अनुरोध</option>
                    <option value="technical_bug">तकनीकी त्रुटि / रेंडरिंग</option>
                    <option value="privacy_inquiry">गोपनीयता व डेटा सुरक्षा</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    ईमेल पता *
                  </label>
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    placeholder="उदा. reporter@example.com"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    मोबाइल नंबर (वैकल्पिक)
                  </label>
                  <input
                    type="tel"
                    value={userMobile}
                    onChange={(e) => setUserMobile(e.target.value)}
                    placeholder="उदा. 98XXXXXXXX"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  विस्तृत संदेश या समस्या का विवरण *
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="कृपया अपनी समस्या, एरर मैसेज या पूछताछ का विवरण यहाँ लिखें..."
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-purple-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-6 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs sm:text-sm shadow-lg shadow-purple-900/50 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>अनुरोध भेजा जा रहा है...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>सहायता अनुरोध भेजें (Send Request)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Footer Quick Links */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => onNavigateToTab?.('terms')}
            className="hover:text-amber-300 underline cursor-pointer"
          >
            Terms & Conditions
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onNavigateToTab?.('privacy')}
            className="hover:text-amber-300 underline cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onNavigateToTab?.('delete-account')}
            className="hover:text-amber-300 underline cursor-pointer"
          >
            Account Deletion
          </button>
        </div>
      </div>
    </div>
  );
};
