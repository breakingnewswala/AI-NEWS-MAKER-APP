import React, { useState, useEffect, useRef } from 'react';
import {
  Crown,
  MessageSquare,
  X,
  Send,
  RefreshCw,
  ExternalLink,
  Phone,
  Clock,
  CheckCheck,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { getApiUrl, getAuthHeaders } from '../lib/apiConfig';

interface AdminVipSupportBubbleProps {
  currentUser?: any;
  activeTab?: string;
  onOpenInNewsroom?: (conversationId?: string) => void;
}

export const AdminVipSupportBubble: React.FC<AdminVipSupportBubbleProps> = ({
  currentUser,
  activeTab,
  onOpenInNewsroom,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [conversations, setConversations] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [priorityUnreadCount, setPriorityUnreadCount] = useState(0);
  const [supportNumber, setSupportNumber] = useState('+1 555-706-1955');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedConv = conversations.find((c) => c.conversationId === selectedConvId) || null;

  const fetchSupportSummary = async (silent = true) => {
    if (!silent) setIsLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/admin/whatsapp/support-summary'), {
        headers: { ...getAuthHeaders() },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.conversations)) {
        setConversations(data.conversations);
        setUnreadCount(Number(data.unreadCount || 0));
        setPriorityUnreadCount(Number(data.priorityUnreadCount || 0));
        if (data.supportNumber) setSupportNumber(data.supportNumber);
      }
    } catch {
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  const fetchThreadMessages = async (convId: string) => {
    try {
      const res = await fetch(getApiUrl(`/api/admin/whatsapp/conversations/${encodeURIComponent(convId)}/messages`), {
        headers: { ...getAuthHeaders() },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.messages)) {
        setMessages(data.messages);
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      }
    } catch {}
  };

  const selectConversation = (conv: any) => {
    const id = conv.conversationId;
    setSelectedConvId(id);
    fetchThreadMessages(id);
    if (conv.unreadCount > 0) {
      fetch(getApiUrl(`/api/admin/whatsapp/conversations/${encodeURIComponent(id)}/mark-read`), {
        method: 'POST',
        headers: { ...getAuthHeaders() },
      })
        .then(() => {
          setConversations((prev) =>
            prev.map((c) => (c.conversationId === id ? { ...c, unreadCount: 0 } : c))
          );
          setUnreadCount((u) => Math.max(0, u - Number(conv.unreadCount || 0)));
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    fetchSupportSummary(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetchSupportSummary(true);
      if (isOpen && selectedConvId) {
        fetchThreadMessages(selectedConvId);
      }
    }, isOpen ? 10000 : 25000);
    return () => clearInterval(interval);
  }, [isOpen, selectedConvId]);

  useEffect(() => {
    const onVipPush = (e: any) => {
      fetchSupportSummary(false);
      const targetId = e?.detail?.conversationId;
      if (isOpen && targetId && targetId === selectedConvId) {
        fetchThreadMessages(targetId);
      }
    };
    const onOpenVipEvent = (e: any) => {
      const targetId = e?.detail?.conversationId;
      setIsOpen(true);
      fetchSupportSummary(false);
      if (targetId) {
        setSelectedConvId(targetId);
        fetchThreadMessages(targetId);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('ai_news_vip_support_received', onVipPush);
    window.addEventListener('ai_news_open_vip_support_bubble', onOpenVipEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('ai_news_vip_support_received', onVipPush);
      window.removeEventListener('ai_news_open_vip_support_bubble', onOpenVipEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, selectedConvId]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !replyText.trim() || isSending) return;
    const textToSend = replyText.trim();
    setIsSending(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        getApiUrl(`/api/admin/whatsapp/conversations/${encodeURIComponent(selectedConvId)}/reply`),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify({
            text: textToSend,
            idempotencyKey: `vip-bubble-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          }),
        }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        setReplyText('');
        setMessages((prev) => [
          ...prev,
          {
            messageId: data.messageId || `local-${Date.now()}`,
            direction: 'outbound',
            senderType: 'human_operator',
            senderName: currentUser?.displayName || currentUser?.username || 'Master Admin',
            text: textToSend,
            timestamp: data.timestamp || Date.now(),
          },
        ]);
        setStatusMsg({ type: 'ok', text: `${supportNumber} से उत्तर भेजा गया` });
        setTimeout(() => setStatusMsg(null), 3000);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        fetchSupportSummary(true);
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'संदेश भेजने में त्रुटि' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'नेटवर्क त्रुटि' });
    } finally {
      setIsSending(false);
    }
  };

  const renderTierBadge = (conv: any) => {
    const plan = String(conv?.priorityTier || conv?.customer?.planName || '').toUpperCase();
    const tier = String(conv?.customer?.tier || '').toLowerCase();
    if (tier === 'ultra' || tier === 'vip' || plan.includes('VIP')) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black inline-flex items-center gap-0.5">
          👑 VIP DESK
        </span>
      );
    }
    if (tier === 'professional' || tier === 'pro' || plan.includes('PRO')) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-black inline-flex items-center gap-0.5">
          ⭐ PRO
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[9px] font-bold">
        {plan || 'USER'}
      </span>
    );
  };

  return (
    <>
      {/* Floating Normal WhatsApp Support Quick-Chat Bubble */}
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (!isOpen) fetchSupportSummary(false);
        }}
        aria-label="WhatsApp सपोर्ट चैट खोलें"
        className={`fixed ${activeTab === 'studio' ? 'bottom-32' : 'bottom-20'} sm:bottom-5 right-3 sm:right-5 z-[90] flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-full shadow-2xl border transition-all active:scale-95 cursor-pointer ${
          unreadCount > 0
            ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 text-white border-emerald-300/70 ring-4 ring-emerald-500/25'
            : 'bg-slate-900/95 hover:bg-slate-800 text-emerald-300 border-emerald-500/50 backdrop-blur-md'
        }`}
      >
        <div className="relative flex items-center justify-center">
          <MessageSquare className={`w-4 h-4 ${unreadCount > 0 ? 'text-white animate-bounce' : 'text-emerald-400'}`} />
        </div>
        <span className="text-xs font-black tracking-tight">सपोर्ट</span>
        {unreadCount > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center shadow animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Expandable Quick-Chat Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="WhatsApp VIP & PRO Quick Support Chat"
          className={`fixed ${activeTab === 'studio' ? 'bottom-44' : 'bottom-32'} sm:bottom-20 right-3 sm:right-5 z-[95] w-[calc(100vw-1.5rem)] sm:w-[410px] max-h-[68vh] sm:max-h-[72vh] flex flex-col bg-slate-950 border border-emerald-500/50 rounded-2xl shadow-2xl overflow-hidden overscroll-contain`}
        >
          {/* Drawer Header */}
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-slate-900 via-emerald-950/60 to-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {selectedConvId ? (
                <button
                  type="button"
                  onClick={() => setSelectedConvId(null)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  aria-label="चैट सूची पर वापस जाएं"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-emerald-400" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-black text-white flex items-center gap-1.5 truncate">
                  <span>{selectedConv ? selectedConv.customerName : 'WhatsApp AI सपोर्ट चैट'}</span>
                  {priorityUnreadCount > 0 && !selectedConv && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black">
                      {priorityUnreadCount} VIP
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-emerald-400 flex items-center gap-1 truncate">
                  <Phone className="w-2.5 h-2.5" />
                  <span>{supportNumber}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenInNewsroom && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenInNewsroom(selectedConvId || undefined);
                  }}
                  className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Control Newsroom में खोलें"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>न्यूज़ रूम</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchSupportSummary(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="सपोर्ट चैट रीफ्रेश करें"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-300 cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          {!selectedConvId ? (
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              {conversations.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <Sparkles className="w-7 h-7 text-emerald-400/60 mx-auto" />
                  <p className="text-xs font-bold text-slate-300">
                    WhatsApp AI सपोर्ट ({supportNumber}) पर अभी कोई नई चैट नहीं है
                  </p>
                  <p className="text-[11px] text-slate-500">
                    जैसे ही कोई यूज़र हमारे रेगुलर WhatsApp नंबर पर संदेश भेजेगा, AI ऑटो-चैट और पूरा वार्तालाप यहाँ दिखेगा।
                  </p>
                </div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.conversationId}
                    type="button"
                    onClick={() => selectConversation(conv)}
                    className={`w-full text-left p-3 hover:bg-slate-900/90 transition flex items-start justify-between gap-2.5 cursor-pointer ${
                      conv.unreadCount > 0 ? 'bg-emerald-950/25 border-l-4 border-emerald-400' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white truncate">
                          {conv.customerName || conv.customerPhone}
                        </span>
                        {renderTierBadge(conv)}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {conv.lastMessageDirection === 'outbound' ? 'आप: ' : ''}
                        {conv.lastMessagePreview || 'नया संदेश'}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {conv.unreadCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                          {conv.unreadCount}
                        </span>
                      )}
                      <span className="text-[9px] text-slate-500 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        {conv.lastMessageAt
                          ? new Date(conv.lastMessageAt).toLocaleTimeString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Sub-header with user tier & number */}
              <div className="px-3 py-1.5 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between text-[10px]">
                <span className="text-slate-400 truncate">{selectedConv?.customerPhone}</span>
                {renderTierBadge(selectedConv)}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[320px]">
                {messages.map((m, idx) => {
                  const isOut = m.direction === 'outbound';
                  return (
                    <div key={m.messageId || idx} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          isOut
                            ? 'bg-emerald-700/85 text-white rounded-br-none'
                            : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-none'
                        }`}
                      >
                        <div className="whitespace-pre-wrap break-words">{m.text || '[मीडिया संदेश]'}</div>
                        <div className="mt-1 flex items-center justify-end gap-1 text-[9px] opacity-70">
                          <span>
                            {m.timestamp
                              ? new Date(m.timestamp).toLocaleTimeString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                          {isOut && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {statusMsg && (
                <div
                  className={`px-3 py-1 text-[10px] font-bold ${
                    statusMsg.type === 'ok' ? 'bg-emerald-950/70 text-emerald-300' : 'bg-red-950/70 text-red-300'
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

              {/* Inline Reply Box */}
              <form onSubmit={handleSendReply} className="p-2.5 border-t border-slate-800 bg-slate-900 flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`${supportNumber} से तुरंत उत्तर लिखें...`}
                  className="flex-1 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={isSending || !replyText.trim()}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </>
  );
};
