import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Send,
  Phone,
  Users,
  ShieldCheck,
  CheckSquare,
  Square,
  Search,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  MessageSquare,
  Radio,
} from 'lucide-react';
import { getApiUrl, getAuthHeaders } from '../lib/apiConfig';
import { getPlanUsers, PlanUserRecord } from '../lib/userPlanManager';

export interface WhatsAppNotificationArticle {
  id?: string;
  title: string;
  summary?: string;
  content?: string;
  category?: string;
  url?: string;
  imageUrl?: string;
}

interface WhatsAppNotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  attachedArticle?: WhatsAppNotificationArticle | null;
  currentUserEmail?: string;
}

export const WhatsAppNotificationCenterModal: React.FC<WhatsAppNotificationCenterModalProps> = ({
  isOpen,
  onClose,
  attachedArticle,
  currentUserEmail = '',
}) => {
  const [targetAudience, setTargetAudience] = useState<'all' | 'basic' | 'advance' | 'pro' | 'vip' | 'selected' | 'custom'>('all');
  const [category, setCategory] = useState<string>('Breaking News');
  const [headline, setHeadline] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [articleUrl, setArticleUrl] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [newsId, setNewsId] = useState<string>('');
  const [customMessage, setCustomMessage] = useState<string>('');
  const [testPhone, setTestPhone] = useState<string>('');
  const [customNumbersText, setCustomNumbersText] = useState<string>('');
  
  // User Selection
  const [allUsers, setAllUsers] = useState<PlanUserRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());

  // Campaign State
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState<boolean>(false);
  const [campaignResult, setCampaignResult] = useState<{
    success: boolean;
    totalRecipients: number;
    successfulDeliveries: number;
    failedDeliveries: number;
    message?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isCheckingChannel, setIsCheckingChannel] = useState<boolean>(false);
  const [channelStatus, setChannelStatus] = useState<any>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('news_alert');
  const [paymentFilterTab, setPaymentFilterTab] = useState<'due' | 'paid'>('due');
  const [modalNewsList, setModalNewsList] = useState<any[]>([]);
  const [modalSelectedNewsIds, setModalSelectedNewsIds] = useState<string[]>([]);
  const [isLoadingModalNews, setIsLoadingModalNews] = useState<boolean>(false);

  const loadModalNewsList = async () => {
    setIsLoadingModalNews(true);
    try {
      const resp = await fetch(getApiUrl('/api/news-posts?limit=30'));
      if (resp.ok) {
        const data = await resp.json();
        const list = Array.isArray(data?.posts) ? data.posts : Array.isArray(data) ? data : [];
        setModalNewsList(list.filter((p: any) => p?.id && p?.title));
      }
    } catch {} finally {
      setIsLoadingModalNews(false);
    }
  };

  const handleCheckChannelStatus = async () => {
    setIsCheckingChannel(true);
    try {
      const token = getAuthToken();
      const res = await fetch(getApiUrl('/api/admin/whatsapp/channel-status'), {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      setChannelStatus(data);
    } catch (e: any) {
      setChannelStatus({
        success: false,
        actionNeeded: [e?.message || 'चैनल स्टेटस जांचने में नेटवर्क त्रुटि हुई।'],
      });
    } finally {
      setIsCheckingChannel(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      handleCheckChannelStatus();
      loadModalNewsList();
    }
  }, [isOpen]);

  // Pre-fill from attached article
  useEffect(() => {
    if (attachedArticle) {
      setHeadline(attachedArticle.title || '');
      setSummary(attachedArticle.summary || attachedArticle.content?.slice(0, 180) || '');
      setCategory((attachedArticle as any).breaking ? 'Breaking News' : attachedArticle.category || 'Breaking News');
      const resolvedImg = attachedArticle.imageUrl || (attachedArticle as any).thumbnailUrl || (attachedArticle as any).mediaUrl || '';
      setImageUrl(resolvedImg);
      setNewsId(attachedArticle.id || '');
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://ainewsmaker.online';
      setArticleUrl(attachedArticle.id ? `${baseUrl}/studio?newsId=${encodeURIComponent(attachedArticle.id)}` : `${baseUrl}/studio`);
    } else {
      setImageUrl('');
      setNewsId('');
    }
  }, [attachedArticle]);

  // Load registered users
  useEffect(() => {
    if (!isOpen) return;
    try {
      const users = getPlanUsers();
      setAllUsers(users);
    } catch {}

    fetch(getApiUrl('/api/users'), {
      headers: { ...getAuthHeaders() },
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllUsers(data);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Filtered users for selection list
  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return allUsers.filter((u) => {
      const name = (u.fullName || u.name || '').toLowerCase();
      const em = (u.email || '').toLowerCase();
      const ph = (u.whatsappNumber || u.mobileNumber || u.mobile || '').toLowerCase();
      const matchesSearch = !q || name.includes(q) || em.includes(q) || ph.includes(q);

      if (targetAudience === 'all' || targetAudience === 'selected') return matchesSearch;
      const tier = (u.tier || 'basic').toLowerCase();
      if (targetAudience === 'vip') return matchesSearch && (tier === 'ultra' || tier === 'vip');
      return matchesSearch && tier === targetAudience;
    });
  }, [allUsers, searchQuery, targetAudience]);

  // Recipient count calculation
  const calculatedRecipientCount = useMemo(() => {
    if (targetAudience === 'custom') {
      return customNumbersText
        .split(/[,\n\s]+/)
        .map((s) => s.replace(/\D/g, '').slice(-10))
        .filter((s) => s.length === 10).length;
    }
    if (targetAudience === 'selected') {
      return selectedEmails.size;
    }
    return filteredUsers.filter((u) => {
      const ph = (u.whatsappNumber || u.mobileNumber || u.mobile || '').replace(/\D/g, '').slice(-10);
      return ph.length === 10;
    }).length;
  }, [targetAudience, customNumbersText, selectedEmails, filteredUsers]);

  const handleSelectAll = () => {
    const next = new Set<string>();
    filteredUsers.forEach((u) => {
      if (u.email) next.add(u.email.toLowerCase().trim());
    });
    setSelectedEmails(next);
  };

  const handleDeselectAll = () => {
    setSelectedEmails(new Set());
  };

  const toggleUserEmail = (email: string) => {
    const clean = email.toLowerCase().trim();
    const next = new Set(selectedEmails);
    if (next.has(clean)) next.delete(clean);
    else next.add(clean);
    setSelectedEmails(next);
  };

  // Live Message Preview
  const previewText = useMemo(() => {
    let p = '';
    const isBreaking = attachedArticle?.breaking || category === 'Breaking News';
    if (isBreaking) {
      p += `🔴 *ब्रेकिंग न्यूज़ — तुरंत ग्राफिक बनाएं*\n\n`;
    }
    if (headline.trim()) p += `🚨 *${headline.trim()}*\n\n`;
    if (summary.trim()) p += `${summary.trim()}\n\n`;
    if (customMessage.trim()) p += `${customMessage.trim()}\n\n`;
    if (articleUrl.trim()) p += `✨ *इस खबर से ग्राफिक बनाएं:*\n${articleUrl.trim()}\n\n`;
    p += `_AI News Maker (ब्रेकिंग न्यूज़ वाला) - आधिकारिक समाचार सेवा_\n_नोटिफिकेशन रोकने के लिए STOP लिखें_`;
    return p;
  }, [headline, summary, customMessage, articleUrl, attachedArticle, category]);

  // Send Test Message
  const handleSendTestMessage = async () => {
    const cleanTest = testPhone.replace(/\D/g, '').slice(-10);
    if (cleanTest.length !== 10) {
      alert('कृपया वैध 10-अंकों का टेस्ट WhatsApp नंबर दर्ज करें।');
      return;
    }
    setIsSendingTest(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiUrl('/api/admin/whatsapp/campaign'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          'x-admin-email': currentUserEmail,
          'x-user-role': 'superadmin',
        },
        body: JSON.stringify({
          testPhone: cleanTest,
          headline,
          summary,
          customMessage,
          articleUrl,
          category,
          imageUrl,
          thumbnailUrl: imageUrl,
          newsId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(`✅ टेस्ट मैसेज +91 ${cleanTest} पर सफलतापूर्वक भेज दिया गया है!`);
      } else {
        alert(data.error || 'टेस्ट मैसेज भेजने में समस्या आई');
      }
    } catch (err: any) {
      alert('टेस्ट मैसेज भेजने में विफलता: ' + err.message);
    } finally {
      setIsSendingTest(false);
    }
  };

  // Launch Campaign
  const handleLaunchCampaign = async () => {
    setConfirmSendOpen(false);
    setIsSending(true);
    setErrorMsg('');
    setCampaignResult(null);

    const customList = targetAudience === 'custom'
      ? customNumbersText.split(/[,\n\s]+/).map((s) => s.replace(/\D/g, '').slice(-10)).filter((s) => s.length === 10)
      : [];

    try {
      const res = await fetch(getApiUrl('/api/admin/whatsapp/campaign'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          'x-admin-email': currentUserEmail,
          'x-user-role': 'superadmin',
        },
        body: JSON.stringify({
          templateName: selectedTemplate,
          targetAudience,
          targetUserEmails: Array.from(selectedEmails),
          customNumbers: customList,
          category,
          headline,
          summary,
          customMessage,
          articleUrl,
          imageUrl,
          thumbnailUrl: imageUrl,
          newsId,
          selectedNewsPosts: modalNewsList
            .filter((p: any) => modalSelectedNewsIds.includes(String(p.id)))
            .map((p: any) => ({
              id: String(p.id),
              title: p.title,
              summary: p.summary || p.description || '',
              imageUrl: p.manualThumbnailUrl || p.imageUrl || p.image || p.thumbnailUrl || '',
            })),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setCampaignResult({
          success: true,
          totalRecipients: data.totalRecipients || 0,
          successfulDeliveries: data.successfulDeliveries || 0,
          failedDeliveries: data.failedDeliveries || 0,
          message: 'व्हाट्सएप नोटिफिकेशन कैंपेन सफलतापूर्वक पूरा हुआ!',
        });
      } else {
        setErrorMsg(data.error || 'कैंपेन भेजने में विफलता आई');
      }
    } catch (err: any) {
      setErrorMsg('नेटवर्क त्रुटि: ' + err.message);
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black shrink-0">
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-white truncate">
                  WhatsApp सूचना केंद्र
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center gap-1 shrink-0">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>एडमिन पैनल</span>
                </span>
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-400 truncate">
                आधिकारिक WhatsApp (+91 99075 30001) से सत्यापित पाठकों व पत्रकारों को समाचार अलर्ट भेजें
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          {/* Production Number & Live Meta Templates Selector */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-bold text-emerald-300">प्रोडक्शन नंबर: +91 99075 30001</span>
              </div>
              <button
                type="button"
                onClick={handleCheckChannelStatus}
                disabled={isCheckingChannel}
                title="Meta टेम्पलेट सूची रिफ्रेश करें"
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer disabled:opacity-50"
              >
                {isCheckingChannel ? 'रिफ्रेश हो रहा है...' : '↻ टेम्पलेट्स रिफ्रेश करें'}
              </button>
            </div>

            {/* Live Selectable Meta Templates List */}
            <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
              <div className="text-[10px] font-bold text-slate-400">Meta स्वीकृत टेम्पलेट्स चुनें:</div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(() => {
                  const fallbackTpls: Record<string, string> = {
                    otp: 'PENDING',
                    news_alert: 'PENDING',
                    news_carousel: 'APPROVED',
                    carousel_3: 'PENDING',
                    carousel_5: 'PENDING',
                    carousel_10: 'PENDING',
                    breaking_alert_5: 'PENDING',
                    breaking_alert_10: 'PENDING',
                  };
                  const liveTpls = channelStatus?.templatesStatus && Object.keys(channelStatus.templatesStatus).length > 0
                    ? { ...channelStatus.templatesStatus }
                    : fallbackTpls;
                  const tplEntries = Object.entries(liveTpls);
                  return tplEntries.map(([tplName, tplStatus]) => {
                    const isSel = selectedTemplate === tplName;
                    const friendlyName =
                      tplName === 'carousel_3' ? '3 Carousel (carousel_3)' :
                      tplName === 'carousel_5' ? '5 Carousel (carousel_5)' :
                      tplName === 'carousel_10' ? '10 Carousel (carousel_10)' :
                      tplName === 'breaking_alert_5' ? 'Breaking Alert 5' :
                      tplName === 'breaking_alert_10' ? 'Breaking Alert 10' :
                      tplName;
                    return (
                      <button
                        key={tplName}
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(tplName);
                          if (tplName === 'payment_reminder') {
                            setTargetAudience('selected');
                          }
                        }}
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                          isSel
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 ring-1 ring-amber-400/40'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span>{friendlyName}</span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                          String(tplStatus).toUpperCase() === 'APPROVED' || String(tplStatus).toUpperCase().startsWith('ACTIVE')
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {String(tplStatus).toUpperCase().startsWith('ACTIVE') ? 'ACTIVE' : String(tplStatus)}
                        </span>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Quick News Picker (2 / 3 / 5 / 10 News Selection for Carousel & Breaking Alert) */}
            <div className="p-2.5 bg-slate-900/80 border border-sky-500/30 rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black text-sky-300">
                  📰 भेजने के लिए खबरें चुनें ({modalSelectedNewsIds.length} चयनित):
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {[2, 3, 5, 10].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setModalSelectedNewsIds(modalNewsList.slice(0, cnt).map((p: any) => String(p.id)))}
                      className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-[10px] font-black cursor-pointer"
                    >
                      शीर्ष {cnt}
                    </button>
                  ))}
                  {modalSelectedNewsIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setModalSelectedNewsIds([])}
                      className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold cursor-pointer"
                    >
                      साफ़
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                {isLoadingModalNews ? (
                  <div className="text-[10px] text-slate-400 text-center py-2">खबरें लोड हो रही हैं...</div>
                ) : modalNewsList.length === 0 ? (
                  <div className="text-[10px] text-slate-500 text-center py-2">कोई खबर उपलब्ध नहीं</div>
                ) : (
                  modalNewsList.slice(0, 20).map((p: any) => {
                    const pid = String(p.id);
                    const checked = modalSelectedNewsIds.includes(pid);
                    return (
                      <label
                        key={pid}
                        className={`flex items-center gap-2 p-1.5 rounded-lg border cursor-pointer text-[11px] ${
                          checked
                            ? 'bg-sky-500/15 border-sky-500/50 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setModalSelectedNewsIds((prev) =>
                              e.target.checked ? [...prev, pid] : prev.filter((id) => id !== pid)
                            )
                          }
                        />
                        <span className="truncate flex-1">{p.title}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Tiered Delivery Note for news_alert */}
            {selectedTemplate === 'news_alert' && (
              <div className="text-[10px] text-slate-400 bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800">
                ℹ️ <b className="text-slate-200">Basic/Advanced:</b> केवल पढ़ने का लिंक (Redirect) • <b className="text-amber-300">Pro/VIP/Master Admin:</b> WhatsApp पर सीधे ग्राफिक जेनरेशन सक्षम।
              </div>
            )}

            {/* Payment Reminder Client Filter Tabs */}
            {selectedTemplate === 'payment_reminder' && (
              <div className="p-2.5 bg-slate-900/90 border border-amber-500/30 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-black text-amber-300">💳 पेमेंट रिमाइंडर क्लाइंट सूची:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentFilterTab('due')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        paymentFilterTab === 'due'
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      ⏰ बकाया / आगामी पेमेंट
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentFilterTab('paid')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        paymentFilterTab === 'paid'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      ✅ सफल पेमेंट
                    </button>
                  </div>
                </div>
                <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/60 text-[11px]">
                  {(() => {
                    const nowTs = Date.now();
                    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
                    const list = allUsers.filter((u: any) => {
                      const exp = Number(u.planExpiry || u.subscriptionExpiry || 0);
                      const isPaidActive = Boolean(u.tier && u.tier !== 'free' && (!exp || exp > nowTs + sevenDaysMs));
                      return paymentFilterTab === 'paid' ? isPaidActive : !isPaidActive;
                    });
                    if (list.length === 0) {
                      return <div className="py-2 text-center text-slate-500">इस श्रेणी में कोई क्लाइंट नहीं मिला</div>;
                    }
                    return list.slice(0, 25).map((u: any) => {
                      const checked = selectedEmails.has(u.email);
                      return (
                        <label key={u.email} className="flex items-center justify-between gap-2 py-1.5 px-1 hover:bg-slate-800/50 cursor-pointer">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = new Set(selectedEmails);
                                if (checked) next.delete(u.email);
                                else next.add(u.email);
                                setSelectedEmails(next);
                              }}
                              className="accent-amber-400"
                            />
                            <span className="text-white font-semibold truncate">{u.name || u.email}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                            {u.whatsappNumber || u.mobileNumber || u.tier || 'free'}
                          </span>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* Result Alert */}
          {campaignResult && (
            <div className="p-4 bg-emerald-950/80 border border-emerald-500 rounded-xl space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 text-emerald-400 font-black text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>कैंपेन सफलतापूर्वक निष्पादित हुआ!</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block text-[10px]">कुल प्राप्तकर्ता</span>
                  <span className="font-bold text-white text-base">{campaignResult.totalRecipients}</span>
                </div>
                <div className="p-2 bg-emerald-900/40 border border-emerald-700/50 rounded-lg">
                  <span className="text-emerald-300 block text-[10px]">सफल डिलीवरी</span>
                  <span className="font-bold text-emerald-400 text-base">{campaignResult.successfulDeliveries}</span>
                </div>
                <div className="p-2 bg-rose-900/40 border border-rose-700/50 rounded-lg">
                  <span className="text-rose-300 block text-[10px]">विफल</span>
                  <span className="font-bold text-rose-400 text-base">{campaignResult.failedDeliveries}</span>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-950/80 border border-rose-500/60 rounded-xl text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* SECTION 1: TARGET AUDIENCE & RECIPIENTS */}
          <div className="p-3 sm:p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2.5 sm:space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-black text-amber-400 flex items-center gap-1.5 tracking-wide">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>1. लक्षित दर्शक</span>
              </label>
              <span className="text-[11px] font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-800 shrink-0">
                चयनित प्राप्तकर्ता: <b>{calculatedRecipientCount}</b>
              </span>
            </div>

            {/* Audience Selector: Horizontal Scroll on Mobile, 4-Col Grid on Web/Tablet */}
            <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 sm:pb-0 sm:grid sm:grid-cols-4 sm:overflow-visible">
              {[
                { id: 'all', label: 'सभी पात्र उपयोगकर्ता' },
                { id: 'basic', label: 'बेसिक प्लान' },
                { id: 'advance', label: 'एडवांस्ड प्लान' },
                { id: 'pro', label: 'प्रो प्लान' },
                { id: 'vip', label: 'VIP डेस्क' },
                { id: 'selected', label: 'व्यक्तिगत चयन' },
                { id: 'custom', label: 'कस्टम नंबर लिस्ट' },
              ].map((aud) => (
                <button
                  key={aud.id}
                  type="button"
                  onClick={() => setTargetAudience(aud.id as any)}
                  className={`shrink-0 sm:shrink px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                    targetAudience === aud.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Radio className={`w-3.5 h-3.5 shrink-0 ${targetAudience === aud.id ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span className="whitespace-nowrap sm:truncate">{aud.label}</span>
                </button>
              ))}
            </div>

            {/* Custom Numbers Textarea */}
            {targetAudience === 'custom' && (
              <div className="pt-2 space-y-1 animate-in fade-in">
                <label className="text-[11px] font-bold text-slate-300">
                  WhatsApp मोबाइल नंबर दर्ज करें (अल्पविराम या नई पंक्ति से अलग करें):
                </label>
                <textarea
                  rows={3}
                  value={customNumbersText}
                  onChange={(e) => setCustomNumbersText(e.target.value)}
                  placeholder="9876543210, 9123456789, 9988776655..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-emerald-400 focus:outline-hidden"
                />
              </div>
            )}

            {/* Manual User Selection Table */}
            {targetAudience === 'selected' && (
              <div className="pt-2 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="नाम, ईमेल या नंबर से खोजें..."
                      className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:border-emerald-400 focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    सभी चुनें
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    हटाएं
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-xl bg-slate-900/60 divide-y divide-slate-800/60 text-xs">
                  {filteredUsers.length === 0 ? (
                    <div className="p-3 text-center text-slate-500">कोई उपयोगकर्ता नहीं मिला</div>
                  ) : (
                    filteredUsers.map((u) => {
                      const em = (u.email || '').toLowerCase().trim();
                      const isSelected = selectedEmails.has(em);
                      const ph = u.whatsappNumber || u.mobileNumber || u.mobile || '—';
                      return (
                        <div
                          key={em || u.userId}
                          onClick={() => toggleUserEmail(em)}
                          className={`p-2.5 flex items-center justify-between hover:bg-slate-800/80 cursor-pointer transition ${
                            isSelected ? 'bg-emerald-950/40 text-emerald-200' : 'text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-600 shrink-0" />
                            )}
                            <div>
                              <div className="font-bold text-white">{u.fullName || u.name || 'यूज़र'}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{em}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-emerald-400 text-xs font-bold">{ph}</span>
                            <span className="block text-[9px] uppercase text-amber-400 font-bold">{u.planName || u.tier || 'BASIC'}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: CATEGORY & MESSAGE COMPOSITION */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="text-xs font-black text-amber-400 flex items-center gap-1.5 tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                <span>2. संदेश विवरण</span>
              </label>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">समाचार श्रेणी:</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden cursor-pointer"
                >
                  <option value="Breaking News">🚨 ब्रेकिंग न्यूज़</option>
                  <option value="National">🇮🇳 राष्ट्रीय समाचार</option>
                  <option value="State">🏛️ राज्य / प्रादेशिक</option>
                  <option value="Politics">🗳️ राजनीति</option>
                  <option value="Sports">🏏 खेल</option>
                  <option value="Business">📈 व्यापार / वित्त</option>
                  <option value="Technology">💻 तकनीक / AI</option>
                  <option value="Product Updates">⚡ AI News Maker अपडेट</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">समाचार हेडलाइन:</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="मुख्य खबर की हेडलाइन दर्ज करें..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-bold focus:border-amber-400 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">संक्षिप्त विवरण:</label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="खबर का मुख्य विवरण (2-3 पंक्तियों में)..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">अतिरिक्त संदेश:</label>
                <textarea
                  rows={2}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="उदा. AI News Maker पर अभी पढ़ें और अपनी रील तैयार करें..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden"
                />
              </div>

              {/* Thumbnail Warning & Preview Card */}
              {imageUrl ? (
                <div className="p-2.5 bg-slate-900 border border-slate-700 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      मूल थंबनेल (Image Header) संलग्न है
                    </span>
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-[10px] text-red-400 hover:text-red-300 underline font-semibold cursor-pointer"
                    >
                      छवि हटाएं
                    </button>
                  </div>
                  <div className="relative rounded-lg overflow-hidden border border-slate-700 aspect-video max-h-32 bg-slate-950">
                    <img src={imageUrl} alt="Thumbnail Preview" className="w-full h-full object-cover" />
                  </div>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="छवि URL..."
                    className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-[10px] text-slate-300 font-mono"
                  />
                </div>
              ) : (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">⚠️ थंबनेल अनुपलब्ध:</span> इस समाचार में कोई थंबनेल/छवि नहीं है। केवल टेक्स्ट संदेश भेजा जाएगा। आप नीचे सीधे इमेज URL जोड़ सकते हैं:
                    </div>
                  </div>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="थंबनेल इमेज URL पेस्ट करें (उदा. https://...)"
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-amber-500/40 rounded-lg text-white text-xs font-mono focus:border-amber-400 focus:outline-hidden"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">खबर लिंक:</label>
                <input
                  type="text"
                  value={articleUrl}
                  onChange={(e) => setArticleUrl(e.target.value)}
                  placeholder="https://ainewsmaker.online/news/..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:border-amber-400 focus:outline-hidden"
                />
              </div>
            </div>

            {/* LIVE WHATSAPP MESSAGE PREVIEW */}
            <div className="space-y-3">
              <label className="text-xs font-black text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                <Phone className="w-3.5 h-3.5" />
                <span>लाइव WhatsApp पूर्वावलोकन (Preview)</span>
              </label>

              <div className="bg-[#0b141a] p-4 rounded-2xl border border-slate-700 shadow-inner flex flex-col justify-between min-h-[300px]">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-800 text-xs text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>WhatsApp Sender: <b>+91 99075 30001</b></span>
                  </div>

                  {/* Message Bubble with Ordered Components */}
                  <div className="bg-[#005c4b] text-white p-3.5 rounded-xl rounded-tl-none text-xs leading-relaxed shadow space-y-2 whitespace-pre-wrap font-sans">
                    {/* Component 1: Image Header */}
                    {imageUrl && (
                      <div className="rounded-lg overflow-hidden border border-emerald-600/50 aspect-video max-h-40 bg-black/40">
                        <img src={imageUrl} alt="WhatsApp Image Header" className="w-full h-full object-cover" />
                      </div>
                    )}

                    {/* Component 2: Headline */}
                    {headline.trim() && (
                      <div className="font-extrabold text-white text-sm">
                        {category === 'Breaking News' ? '🔴 ब्रेकिंग: ' : '🚨 '}
                        {headline.trim()}
                      </div>
                    )}

                    {/* Component 3: Summary (skip if identical to headline) */}
                    {summary.trim() && summary.trim() !== headline.trim() && (
                      <div className="text-slate-100 text-xs">
                        {summary.trim()}
                      </div>
                    )}

                    {/* Component 4: Custom Message */}
                    {customMessage.trim() && (
                      <div className="text-amber-200 text-xs italic">
                        {customMessage.trim()}
                      </div>
                    )}

                    {/* Component 5: Fixed Footer */}
                    <div className="text-[10px] text-emerald-200/80 pt-1 border-t border-emerald-600/40">
                      _AI News Maker (ब्रेकिंग न्यूज़ वाला) - आधिकारिक समाचार सेवा_<br />
                      _नोटिफिकेशन रोकने के लिए STOP लिखें_
                    </div>

                    {/* Component 6: Interactive CTA URL Button or Fallback Text Link */}
                    <div className="pt-2 border-t border-emerald-600/40">
                      <div className="w-full py-2 px-3 bg-[#00a884]/20 text-[#25d366] text-center font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 border border-[#00a884]/40 shadow-sm cursor-pointer hover:bg-[#00a884]/30 transition">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>इस खबर से ग्राफिक बनाएं</span>
                      </div>
                      <div className="text-[9px] text-emerald-200/70 text-center mt-1">
                        • Meta स्वीकृत टेम्पलेट पर: इंटरैक्टिव URL बटन<br />
                        • फॉलबैक मोड पर: मीडिया इमेज + कैप्शन में सीधा वेब लिंक
                      </div>
                    </div>

                    <div className="text-[10px] text-emerald-200/60 text-right">
                      {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} ✓✓
                    </div>
                  </div>
                </div>

                {/* Test Send Box */}
                <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 block">
                    🧪 टेस्ट मैसेज भेजकर सत्यापित करें:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="tel"
                      maxLength={10}
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-अंकों का टेस्ट WhatsApp नंबर"
                      className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white font-mono focus:border-emerald-400 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={handleSendTestMessage}
                      disabled={isSendingTest || testPhone.replace(/\D/g, '').length !== 10}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                        isSendingTest || testPhone.replace(/\D/g, '').length !== 10
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer active:scale-95'
                      }`}
                    >
                      {isSendingTest ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                      <span>टेस्ट भेजें</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 border-t border-slate-800 bg-slate-950 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-400 whitespace-nowrap">
            लक्षित प्राप्तकर्ता: <b className="text-emerald-400 font-bold">{calculatedRecipientCount}</b>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
            >
              रद्द करें
            </button>

            <button
              type="button"
              onClick={() => {
                if (calculatedRecipientCount === 0) {
                  alert('कम से कम एक वैध प्राप्तकर्ता आवश्यक है।');
                  return;
                }
                if (!headline.trim()) {
                  alert('कृपया खबर की हेडलाइन दर्ज करें।');
                  return;
                }
                setConfirmSendOpen(true);
              }}
              disabled={isSending || calculatedRecipientCount === 0 || !headline.trim()}
              className={`px-4 py-2 rounded-xl text-xs font-black shadow-lg flex items-center gap-1.5 transition whitespace-nowrap ${
                isSending || calculatedRecipientCount === 0 || !headline.trim()
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 cursor-pointer active:scale-95 shadow-emerald-500/20'
              }`}
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>भेजा जा रहा है...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>कैंपेन भेजें</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Final Confirmation Modal */}
        {confirmSendOpen && (
          <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
                <AlertCircle className="w-5 h-5 text-amber-400" />
                <span>कैंपेन भेजने की पुष्टि करें</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                क्या आप वाकई <b>{calculatedRecipientCount}</b> उपयोगकर्ताओं को आधिकारिक WhatsApp (+91 99075 30001) से यह समाचार नोटिफिकेशन भेजना चाहते हैं?
              </p>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-slate-400 space-y-1">
                <div><b>श्रेणी:</b> {category}</div>
                <div><b>हेडलाइन:</b> {headline}</div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmSendOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  onClick={handleLaunchCampaign}
                  className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black rounded-xl shadow cursor-pointer active:scale-95"
                >
                  हाँ, तुरंत भेजें ➔
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
