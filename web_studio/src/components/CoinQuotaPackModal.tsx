import React, { useEffect, useState } from 'react';
import { X, Coins, Image as ImageIcon, Film, Sparkles, Crown, Calendar, CheckCircle2, Loader2 } from 'lucide-react';
import { getApiUrl } from '../lib/apiConfig';

export interface CoinQuotaPackModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string;
  userId?: string;
  trialEndsAt?: string | number;
  defaultFocus?: 'graphic' | 'video' | 'combo';
  limitMessage?: string;
  onPackPurchased?: (result: {
    coinBalance: number;
    totalExtraGraphicsRemaining: number;
    totalExtraVideosRemaining: number;
  }) => void;
  onOpenUpgradeOrCoins?: () => void;
}

interface QuotaPackDef {
  id: string;
  title: string;
  subtitle: string;
  category: 'combo' | 'graphic' | 'video';
  coins: number;
  originalCoins: number;
  graphics: number;
  videos: number;
  badge?: string;
}

const QUOTA_PACKS: QuotaPackDef[] = [
  {
    id: 'combo_25_7',
    title: 'मेगा कॉम्बो पैक',
    subtitle: '25 अतिरिक्त ग्राफ़िक + 7 अतिरिक्त वीडियो',
    category: 'combo',
    coins: 299,
    originalCoins: 999,
    graphics: 25,
    videos: 7,
    badge: 'बेस्ट वैल्यू 🔥',
  },
  {
    id: 'combo_10_3',
    title: 'स्टार्टर कॉम्बो पैक',
    subtitle: '10 अतिरिक्त ग्राफ़िक + 3 अतिरिक्त वीडियो',
    category: 'combo',
    coins: 149,
    originalCoins: 499,
    graphics: 10,
    videos: 3,
    badge: 'लोकप्रिय',
  },
  {
    id: 'graphic_10',
    title: '10 ग्राफ़िक पैक',
    subtitle: '10 अतिरिक्त HD न्यूज़ ग्राफ़िक',
    category: 'graphic',
    coins: 99,
    originalCoins: 299,
    graphics: 10,
    videos: 0,
  },
  {
    id: 'graphic_25',
    title: '25 ग्राफ़िक पैक',
    subtitle: '25 अतिरिक्त HD न्यूज़ ग्राफ़िक',
    category: 'graphic',
    coins: 199,
    originalCoins: 499,
    graphics: 25,
    videos: 0,
  },
  {
    id: 'video_3',
    title: '3 वीडियो पैक',
    subtitle: '3 अतिरिक्त वीडियो रील्स एक्सपोर्ट',
    category: 'video',
    coins: 99,
    originalCoins: 299,
    graphics: 0,
    videos: 3,
  },
  {
    id: 'video_7',
    title: '7 वीडियो पैक',
    subtitle: '7 अतिरिक्त वीडियो रील्स एक्सपोर्ट',
    category: 'video',
    coins: 199,
    originalCoins: 499,
    graphics: 0,
    videos: 7,
  },
];

export const CoinQuotaPackModal: React.FC<CoinQuotaPackModalProps> = ({
  isOpen,
  onClose,
  userEmail,
  userId,
  trialEndsAt,
  defaultFocus = 'combo',
  limitMessage,
  onPackPurchased,
  onOpenUpgradeOrCoins,
}) => {
  const [coinBalance, setCoinBalance] = useState<number | null>(null);
  const [billingExpiresAt, setBillingExpiresAt] = useState<number | null>(null);
  const [extraGraphics, setExtraGraphics] = useState<number>(0);
  const [extraVideos, setExtraVideos] = useState<number>(0);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || (!userEmail && !userId)) return;
    setStatusMsg(null);
    fetch(
      getApiUrl(
        `/api/user/quota-packs-status?email=${encodeURIComponent(userEmail || '')}&userId=${encodeURIComponent(userId || '')}`
      )
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setCoinBalance(Number(d.coinBalance ?? 0));
          setBillingExpiresAt(d.billingExpiresAt ? Number(d.billingExpiresAt) : null);
          setExtraGraphics(Number(d.extraGraphicsRemaining ?? 0));
          setExtraVideos(Number(d.extraVideosRemaining ?? 0));
        }
      })
      .catch(() => {});
  }, [isOpen, userEmail, userId]);

  if (!isOpen) return null;

  const formattedExpiry = billingExpiresAt
    ? new Date(billingExpiresAt).toLocaleDateString('hi-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'वर्तमान बिलिंग साइकिल समाप्ति तक';

  const handleBuyPack = async (pack: QuotaPackDef) => {
    if (!userEmail && !userId) return;
    setBuyingPackId(pack.id);
    setStatusMsg(null);
    try {
      const resp = await fetch(getApiUrl('/api/user/buy-quota-pack-coins'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          userId,
          packId: pack.id,
          trialEndsAt,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setStatusMsg({
          type: 'err',
          text: data?.error || 'पैक अनलॉक करने में त्रुटि हुई।',
        });
        return;
      }
      setCoinBalance(Number(data.coinBalance ?? 0));
      setExtraGraphics(Number(data.totalExtraGraphicsRemaining ?? 0));
      setExtraVideos(Number(data.totalExtraVideosRemaining ?? 0));
      window.dispatchEvent(
        new CustomEvent('ai_news_wallet_updated', { detail: { coinBalance: data.coinBalance } })
      );
      setStatusMsg({
        type: 'ok',
        text: data.message || `✓ ${pack.title} अनलॉक हो गया है!`,
      });
      if (onPackPurchased) {
        setTimeout(() => {
          onPackPurchased({
            coinBalance: Number(data.coinBalance ?? 0),
            totalExtraGraphicsRemaining: Number(data.totalExtraGraphicsRemaining ?? 0),
            totalExtraVideosRemaining: Number(data.totalExtraVideosRemaining ?? 0),
          });
        }, 450);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।' });
    } finally {
      setBuyingPackId(null);
    }
  };

  const comboPacks = QUOTA_PACKS.filter((p) => p.category === 'combo');
  const independentPacks = QUOTA_PACKS.filter((p) => p.category !== 'combo').sort((a, b) => {
    if (defaultFocus === 'video') return a.category === 'video' ? -1 : 1;
    if (defaultFocus === 'graphic') return a.category === 'graphic' ? -1 : 1;
    return 0;
  });

  return (
    <div className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-slate-950 border border-amber-500/50 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-black text-amber-300 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
              <span>अतिरिक्त ग्राफ़िक व वीडियो अनलॉक (कॉइन पैक)</span>
            </h3>
            <p className="text-xs text-amber-200/90 mt-1 font-semibold">
              {limitMessage && !limitMessage.includes('20 अतिरिक्त ग्राफिक')
                ? limitMessage
                : 'अपनी न्यूज़ डेस्क को बिना रुकावट चलाएं — नीचे दिए गए किफ़ायती कॉइन पैक्स से तुरंत अतिरिक्त ग्राफ़िक व वीडियो एक्सपोर्ट अनलॉक करें!'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Wallet & Billing Expiry Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
            <span className="text-amber-200 font-bold flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>उपलब्ध कॉइंस:</span>
            </span>
            <span className="font-mono font-black text-amber-300 text-sm">
              {coinBalance === null ? '...' : coinBalance}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-300 font-bold">शेष अतिरिक्त:</span>
            <span className="font-mono font-bold text-emerald-300">
              {extraGraphics} ग्राफ़िक • {extraVideos} वीडियो
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-1">
            <span className="text-slate-400 font-semibold flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              <span>वैधता:</span>
            </span>
            <span className="font-bold text-sky-300 truncate">{formattedExpiry}</span>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/50 text-rose-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Combo Packs Section */}
        <div className="space-y-2">
          <div className="text-xs font-black text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
            <span>🔥 कॉम्बो पैक (ग्राफ़िक + वीडियो एक साथ अनलॉक)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {comboPacks.map((pack) => (
              <div
                key={pack.id}
                className="p-3.5 rounded-xl bg-gradient-to-br from-amber-950/40 via-slate-900 to-indigo-950/40 border border-amber-500/50 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white">{pack.title}</span>
                    {pack.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                        {pack.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-emerald-300">{pack.subtitle}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs font-mono text-slate-400 line-through">
                      {pack.originalCoins} कॉइंस
                    </span>
                    <span className="text-base font-black font-mono text-amber-300">
                      {pack.coins} कॉइंस
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black">
                      {Math.round(((pack.originalCoins - pack.coins) / pack.originalCoins) * 100)}% बचत
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(buyingPackId)}
                  onClick={() => handleBuyPack(pack)}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {buyingPackId === pack.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Coins className="w-4 h-4" />
                  )}
                  <span className="line-through opacity-70">{pack.originalCoins}</span>
                  <span>{pack.coins} कॉइंस से अनलॉक करें</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Independent Graphic & Video Packs */}
        <div className="space-y-2">
          <div className="text-xs font-black text-slate-300 uppercase tracking-wide">
            अलग-अलग ग्राफ़िक व वीडियो पैक
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Left Column: Graphic Packs (Top: Smaller 10, Bottom: Larger 25) */}
            <div className="space-y-2.5">
              {independentPacks
                .filter((p) => p.category === 'graphic')
                .sort((a, b) => (a.graphics || 0) - (b.graphics || 0))
                .map((pack) => (
                  <div
                    key={pack.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-sky-500/30 hover:border-sky-400/60 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="truncate">{pack.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{pack.subtitle}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[11px] font-mono text-slate-500 line-through">
                          {pack.originalCoins}
                        </span>
                        <span className="text-xs font-black font-mono text-amber-300">
                          {pack.coins} कॉइंस
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[9.5px] font-black">
                          {Math.round(((pack.originalCoins - pack.coins) / pack.originalCoins) * 100)}% OFF
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(buyingPackId)}
                      onClick={() => handleBuyPack(pack)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/40 font-black text-xs shrink-0 cursor-pointer transition disabled:opacity-50 flex items-center gap-1"
                    >
                      {buyingPackId === pack.id ? '...' : (
                        <>
                          <span className="line-through opacity-60 text-[10px]">{pack.originalCoins}</span>
                          <span>{pack.coins} कॉइंस</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
            </div>

            {/* Right Column: Video Packs (Top: Smaller 3, Bottom: Larger 7) */}
            <div className="space-y-2.5">
              {independentPacks
                .filter((p) => p.category === 'video')
                .sort((a, b) => (a.videos || 0) - (b.videos || 0))
                .map((pack) => (
                  <div
                    key={pack.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-rose-500/30 hover:border-rose-400/60 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">{pack.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{pack.subtitle}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[11px] font-mono text-slate-500 line-through">
                          {pack.originalCoins}
                        </span>
                        <span className="text-xs font-black font-mono text-amber-300">
                          {pack.coins} कॉइंस
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[9.5px] font-black">
                          {Math.round(((pack.originalCoins - pack.coins) / pack.originalCoins) * 100)}% OFF
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(buyingPackId)}
                      onClick={() => handleBuyPack(pack)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/40 font-black text-xs shrink-0 cursor-pointer transition disabled:opacity-50 flex items-center gap-1"
                    >
                      {buyingPackId === pack.id ? '...' : (
                        <>
                          <span className="line-through opacity-60 text-[10px]">{pack.originalCoins}</span>
                          <span>{pack.coins} कॉइंस</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Footer Billing Expiry Notice + Upgrade/Recharge */}
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-[10.5px] text-slate-400 leading-snug">
            * खरीदे गए अतिरिक्त ग्राफ़िक और वीडियो आपकी वर्तमान बिलिंग साइकिल ({formattedExpiry}) तक ही वैध रहेंगे। साइकिल समाप्त होने पर शेष कोटा समाप्त हो जाएगा।
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onOpenUpgradeOrCoins) {
                onOpenUpgradeOrCoins();
              } else if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>कॉइंस खरीदें / पैकेज अपग्रेड</span>
          </button>
        </div>
      </div>
    </div>
  );
};
