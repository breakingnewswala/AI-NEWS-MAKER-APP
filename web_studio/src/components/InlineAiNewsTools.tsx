import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Link as LinkIcon,
  FileText,
  Clipboard,
  Trash2,
  Loader2,
  Check,
  AlertCircle,
  RefreshCw,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Image as ImageIcon,
  Bot,
  Server,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { AIAnalysisResult, NewsCardData } from '../types';
import { VoiceInputButton } from './VoiceInputButton';
import { formatHeadlineWithKeywords } from './NewsCommandModal';
import { getApiUrl, getAuthHeaders } from '../lib/apiConfig';
import { processNewsLocally } from '../lib/clientAiProcessor';
import { getTemplateHeadlineConfig } from '../lib/graphicTemplatesRegistry';
import {
  countCharacters,
  validateHeadline,
  validateGeneralHeadline,
  HEADLINE_TARGETS,
  BLOCKED_MEDIA_BRANDS,
} from '../lib/headlineValidator';
import { cleanHeadlineText, cleanLocationField, cleanCategoryField, detectDistrictAndState, generate5JournalisticHeadlines, generate5BalancedHeadlineOptions, generate4BalancedHeadlineOptions, calculateHeadlineSimilarity, cleanCaptionParagraphs, validateHeadlineOption, enrichHeadlineWithContext, fitHeadlinesTo5TierRanges, formatCaptionVariants, countHeadlineVisibleCharacters, preserveHeadlineStateOnRegeneration } from '../lib/speakerUtils';
import { resolveNewsArticleLocation } from '../lib/locationUtils';
import { getRegenCoinCostForPlan, FIVE_HEADLINE_TIERS } from '../lib/aiCoreRules';
import { isUserAdmin, isUserSuperAdmin, isUserActionAllowed } from '../lib/userPlanManager';
import { ReporterUser } from './LoginModal';
import { scrapeNewsUrlClient } from '../lib/clientScraper';

export interface AutoFillNewsData {
  newsId?: string;
  url?: string;
  title?: string;
  summary?: string;
  fullNews?: string;
  imageUrl?: string;
  category?: string;
  location?: string;
  autoTrigger?: boolean;
  timestamp?: number;
  additionalPhotos?: string[];
  isApproved?: boolean;
  approvedHeadlines?: string[];
  headlineOptions?: string[];
  captionDetailed?: string;
  captionBullets?: string;
  captionShort?: string;
  tags?: string[];
}

interface InlineAiNewsToolsProps {
  card: NewsCardData;
  onChange: (updates: Partial<NewsCardData>) => void;
  onNextStep: () => void;
  onPrevStep: () => void;
  mobileViewMode?: 'steps' | 'all';
  onOpenCloudSettings?: () => void;
  autoFillNews?: AutoFillNewsData | null;
  currentUser?: ReporterUser | null;
}

export function getActiveCaptionUsername(card?: NewsCardData, currentUser?: ReporterUser | null): string {
  if (card?.socialHandle && card.socialHandle.trim()) {
    const u = card.socialHandle.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
    if (u) return u;
  }
  if (currentUser?.username && currentUser.username.trim()) {
    const u = currentUser.username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
    if (u) return u;
  }
  if (typeof window !== 'undefined') {
    try {
      const channelProfile = localStorage.getItem('user_channel_profile');
      if (channelProfile) {
        const parsed = JSON.parse(channelProfile);
        const u = (parsed.channelUsername || parsed.username || parsed.channelName || '').toString().trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
        if (u) return u;
      }
    } catch {}
    try {
      const savedUser = localStorage.getItem('reporter_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        const u = (parsed.username || parsed.name || '').toString().trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
        if (u) return u;
      }
    } catch {}
    try {
      const appUser = localStorage.getItem('app_user_username');
      if (appUser && appUser.trim()) {
        const u = appUser.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
        if (u) return u;
      }
    } catch {}
  }
  return '';
}

export const PERSISTED_AI_SESSION_KEY = 'ai_tools_persisted_session_v2';

export interface PersistedAiSession {
  result: AIAnalysisResult | null;
  headlineOptions: string[];
  selectedHeadlineIndex: number;
  linkUrl: string;
  inputText: string;
  customPrompt: string;
  activeTab: 'link' | 'command';
  canonicalContext: any;
  activeGeneratedProvider?: 'gemini' | 'openai' | null;
  generatedAiImageUrl?: string | null;
  timestamp?: number;
}

export function getSavedAiSession(): PersistedAiSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PERSISTED_AI_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.result || (Array.isArray(parsed.headlineOptions) && parsed.headlineOptions.length > 0))) {
        return parsed;
      }
    }
  } catch {}
  return null;
}

export function saveAiSession(data: Partial<PersistedAiSession>): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getSavedAiSession() || {
      result: null,
      headlineOptions: [],
      selectedHeadlineIndex: 0,
      linkUrl: '',
      inputText: '',
      customPrompt: '',
      activeTab: 'link',
      canonicalContext: null,
    };
    const updated = { ...existing, ...data, timestamp: Date.now() };
    localStorage.setItem(PERSISTED_AI_SESSION_KEY, JSON.stringify(updated));
  } catch {}
}

export function cleanAiToolsMemory(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove = [
      'ai_news_canonical_context',
      'ai_tools_raw_url',
      'ai_tools_raw_news',
      'selected_raw_news_id',
      'ai_tools_generated_headlines',
      'studio_autofill_news_item',
      'studio_active_news_photos',
      'app_default_thumbnail_news_ids_v1',
      'ai_tools_memory',
      'ai_tools_cache_v1',
      'ai_tools_history',
      PERSISTED_AI_SESSION_KEY,
    ];
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    try {
      sessionStorage.removeItem('ai_news_auto_triggered_keys');
    } catch {}
    globalIsExecuting = false;
    globalActiveTriggerKey = '';
  } catch {}
}

let globalIsExecuting = false;
let globalActiveTriggerKey = '';

export const InlineAiNewsTools: React.FC<InlineAiNewsToolsProps> = ({
  card,
  onChange,
  onNextStep,
  onPrevStep,
  mobileViewMode = 'steps',
  onOpenCloudSettings,
  autoFillNews,
  currentUser,
}) => {
  const isAdminOrSuperAdmin = isUserAdmin(currentUser) || isUserSuperAdmin(currentUser);
  const rawPlanField = isAdminOrSuperAdmin
    ? 'admin'
    : (currentUser?.tier || currentUser?.package || (currentUser as any)?.planName || currentUser?.role || 'basic');
  const userPlan = String(rawPlanField).toLowerCase().trim();
  const isVipDeskUser = Boolean(
    isAdminOrSuperAdmin ||
    ['ultra', 'vip_dash', 'vip-dash', 'vip', 'vip_desk', 'vip desk'].includes(userPlan) ||
    ((currentUser as any)?.planName && String((currentUser as any).planName).toUpperCase().includes('VIP'))
  );
  const canUseOpenAi = ['pro', 'professional', 'vip_dash', 'vip-dash', 'ultra', 'vip desk', 'admin', 'superadmin'].includes(userPlan) || isAdminOrSuperAdmin;
  const canUseUrlGeneration = Boolean(
    isAdminOrSuperAdmin ||
    [
      'advance', 'advanced', 'एडवांस',
      'pro', 'professional', 'प्रो',
      'vip', 'vip_desk', 'vip-desk', 'vip desk', 'ultra', 'vip_dash', 'vip-dash', 'वीआईपी',
      'admin', 'superadmin', 'super_admin'
    ].includes(userPlan) ||
    ((currentUser as any)?.planName && /advance|pro|vip|admin/i.test(String((currentUser as any).planName)))
  );

  // Restore previous session from localStorage so headlines are preserved across view/tab changes
  const [activeTab, setActiveTab] = useState<'link' | 'command'>(() => {
    const s = getSavedAiSession();
    if (s?.activeTab) return s.activeTab;
    return autoFillNews?.url ? 'link' : 'link';
  });
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai'>('gemini');
  const [activeGeneratedProvider, setActiveGeneratedProvider] = useState<'gemini' | 'openai' | null>(() => {
    return getSavedAiSession()?.activeGeneratedProvider || null;
  });
  // URL field MUST default to empty string unless explicitly opened from a Home Screen News Card (autoFillNews?.url)
  const [linkUrl, setLinkUrl] = useState<string>(() => {
    return autoFillNews?.url ? autoFillNews.url.trim() : '';
  });
  const [inputText, setInputText] = useState<string>(() => {
    const s = getSavedAiSession();
    return s?.inputText || '';
  });
  const [customPrompt, setCustomPrompt] = useState<string>(() => {
    const s = getSavedAiSession();
    return s?.customPrompt || '';
  });
  const [showPromptBox, setShowPromptBox] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Result state - automatically restored from persistent session across tab switches!
  const [result, setResult] = useState<AIAnalysisResult | null>(() => {
    const s = getSavedAiSession();
    if (s?.result) return s.result;
    if (card.headline && card.headline.trim()) {
      return {
        headline: cleanHeadlineText(card.headline),
        headlineOptions: [cleanHeadlineText(card.headline)],
        formattedHeadline: cleanHeadlineText(card.headline),
        highlightWords: card.highlightWords || [],
        location: card.location || '',
        category: card.category || '',
        summary: card.summary || '',
      };
    }
    return null;
  });

  const [headlineOptions, setHeadlineOptions] = useState<string[]>(() => {
    const s = getSavedAiSession();
    const rawSourceOpts = (s?.headlineOptions && s.headlineOptions.length > 0)
      ? s.headlineOptions
      : (card.headlineOptions && card.headlineOptions.length > 0 ? card.headlineOptions : null);
    const sourceOpts = rawSourceOpts
      ? rawSourceOpts.filter((h: string) => h && !h.includes('कृपया स्टेप 3') && !h.includes('अपनी मुख्य खबर का शीर्षक'))
      : null;

    if (sourceOpts && sourceOpts.length >= 5) {
      return sourceOpts.slice(0, 5);
    }

    const base = cleanHeadlineText(sourceOpts?.[0] || card.headline || '');
    if (base && !base.includes('कृपया स्टेप 3') && !base.includes('अपनी मुख्य खबर का शीर्षक')) {
      const factSentences = (card.summary || base)
        .split(/[।\n]+|\.\s+/)
        .map((x: string) => cleanHeadlineText(x).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
        .filter((x: string) => x.length > 15 && /[\u0900-\u097F]/.test(x));
      return fitHeadlinesTo5TierRanges(sourceOpts || [base], factSentences, base, card.location || '').slice(0, 5);
    }
    return [];
  });

  const [selectedHeadlineIndex, setSelectedHeadlineIndex] = useState<number>(() => {
    const s = getSavedAiSession();
    return typeof s?.selectedHeadlineIndex === 'number' ? s.selectedHeadlineIndex : 0;
  });

  const [useWebsitePhoto, setUseWebsitePhoto] = useState<boolean>(true);
  const [canonicalContext, setCanonicalContext] = useState<any>(() => {
    return getSavedAiSession()?.canonicalContext || null;
  });
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [regenSuccessMsg, setRegenSuccessMsg] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(0);

  useEffect(() => {
    const email = currentUser?.email || '';
    const uid = currentUser?.userId || currentUser?.uid || '';
    if (email || uid) {
      fetch(getApiUrl(`/api/user/wallet?email=${encodeURIComponent(email)}&userId=${encodeURIComponent(uid)}`))
        .then((res) => res.json())
        .then((d) => {
          if (d?.success && d?.wallet) setWalletBalance(d.wallet.coinBalance ?? 0);
        })
        .catch(() => {});
    }
    const onWalletUpdated = (e: any) => {
      if (e?.detail?.coinBalance !== undefined) setWalletBalance(e.detail.coinBalance);
    };
    window.addEventListener('ai_news_wallet_updated', onWalletUpdated);
    window.addEventListener('wallet_balance_updated', onWalletUpdated);
    return () => {
      window.removeEventListener('ai_news_wallet_updated', onWalletUpdated);
      window.removeEventListener('wallet_balance_updated', onWalletUpdated);
    };
  }, [currentUser]);

  // AI Photo state inside result
  const [generatingAiPhoto, setGeneratingAiPhoto] = useState<boolean>(false);
  const [generatedAiImageUrl, setGeneratedAiImageUrl] = useState<string | null>(() => {
    return getSavedAiSession()?.generatedAiImageUrl || null;
  });
  const [aiPhotoPrompt, setAiPhotoPrompt] = useState<string>('');
  const [captionCopied, setCaptionCopied] = useState<boolean>(false);

  // 3 Caption Styles: detailed (3 paragraphs), bullets (bullet points), short (2 paragraphs)
  const [captionStyle, setCaptionStyle] = useState<'detailed' | 'bullets' | 'short'>('detailed');
  const [isPrePublishing, setIsPrePublishing] = useState<boolean>(false);
  const [prePublishMsg, setPrePublishMsg] = useState<string | null>(null);

  const handlePrePublishEditorial = async () => {
    if (!result) return;
    setIsPrePublishing(true);
    setPrePublishMsg(null);
    try {
      const targetNewsId = autoFillNews?.newsId || card.sourceNewsId || `editorial-${Date.now()}`;
      const headlinesToSave = headlineOptions.length > 0 ? headlineOptions.slice(0, 10) : [result.headline || card.headline];
      const res = await fetch(getApiUrl(`/api/editorial/approved/${encodeURIComponent(targetNewsId)}`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': currentUser?.email || 'admin@ainewsmaker.online',
        },
        body: JSON.stringify({
          newsId: targetNewsId,
          sourceUrl: canonicalContext?.sourceUrl || linkUrl || autoFillNews?.url || card.sourceUrl || '',
          fullContent: canonicalContext?.articleText || autoFillNews?.fullNews || inputText || result.captionDetailed || card.summary || result.summary || '',
          title: card.originalHeadline || result.headline || headlineOptions[0],
          headlines: headlinesToSave,
          captionDetailed: result.captionDetailed || card.summary || result.summary,
          captionBullets: result.captionBullets || '',
          captionShort: result.captionShort || '',
          tags: result.tags || ['#BreakingNews', '#HindiNews', '#AINewsMaker'],
          location: card.location || result.location || '',
          category: card.category || result.category || '',
          imageUrl: card.images?.main || autoFillNews?.imageUrl || '',
          additionalPhotos: card.extractedArticlePhotos || [],
          isPrePublished: true,
        }),
      });
      if (res.ok) {
        setPrePublishMsg(`✅ यह खबर ${headlinesToSave.length} स्वीकृत हेडलाइन व फोटो सहित सफलतापूर्वक प्री-पब्लिश हो गई है! अब सामान्य यूज़र्स इसे तुरंत लोड कर सकेंगे।`);
        window.dispatchEvent(new CustomEvent('ai_news_approved'));
        window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
      } else {
        setPrePublishMsg('⚠️ प्री-पब्लिश नहीं हो सका। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setPrePublishMsg('⚠️ सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setIsPrePublishing(false);
    }
  };

  const isAutomatedEntry = Boolean(
    card.sourceNewsId ||
    (autoFillNews && (autoFillNews.newsId || autoFillNews.autoTrigger))
  );
  const [isManualInputMode, setIsManualInputMode] = useState<boolean>(false);
  const isExecutingRef = React.useRef<boolean>(false);
  const activeRequestIdRef = React.useRef<number>(0);
  const activeNewsIdRef = React.useRef<string>('');
  const lastTriggerPayloadRef = React.useRef<string>('');
  const currentAbortControllerRef = React.useRef<AbortController | null>(null);
  const isResetRef = React.useRef<boolean>(false);

  // Progressive Loading Stages for News Processing
  const [loadingStageIndex, setLoadingStageIndex] = useState<number>(0);
  const loadingStages = [
    'संपादकीय डेस्क आपकी चुनी हुई खबर के लिए पाँच प्रभावी हेडलाइन विकल्प तैयार कर रहा है...',
    'आर्टिफिशियल इंटेलिजेंस द्वारा खबर के मुख्य बिंदुओं, स्थान और संदर्भ का सटीक विश्लेषण जारी है...',
    'उच्च गुणवत्ता वाले फॉन्ट्स और लेआउट के अनुरूप दृश्य संरचना को संतुलित किया जा रहा है...',
    'आपकी खबर को सोशल मीडिया के लिए आकर्षक और वायरल प्रारूप में ढाला जा रहा है...',
  ];

  useEffect(() => {
    if (!loading) {
      setLoadingStageIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStageIndex((prev) => (prev + 1) % 4);
    }, 850);
    return () => clearInterval(interval);
  }, [loading]);

  // Synchronize state changes to localStorage so navigation across tabs preserves generated headlines
  useEffect(() => {
    if (result || headlineOptions.length > 0 || linkUrl || inputText) {
      saveAiSession({
        result,
        headlineOptions,
        selectedHeadlineIndex,
        linkUrl,
        inputText,
        customPrompt,
        activeTab,
        canonicalContext,
        activeGeneratedProvider,
        generatedAiImageUrl,
      });
    }
  }, [
    result,
    headlineOptions,
    selectedHeadlineIndex,
    linkUrl,
    inputText,
    customPrompt,
    activeTab,
    canonicalContext,
    activeGeneratedProvider,
    generatedAiImageUrl,
  ]);

  // Listen for studio reset / refresh event from App.tsx - ONLY clears when user explicitly clicks Refresh / Reset button!
  useEffect(() => {
    const handleStudioReset = () => {
      cleanAiToolsMemory();
      if (currentAbortControllerRef.current) {
        currentAbortControllerRef.current.abort();
        currentAbortControllerRef.current = null;
      }
      isExecutingRef.current = false;
      isResetRef.current = true;
      activeNewsIdRef.current = '';
      setLoading(false);
      setLinkUrl('');
      setInputText('');
      setCustomPrompt('');
      setResult(null);
      setHeadlineOptions([]);
      setSelectedHeadlineIndex(0);
      setCanonicalContext(null);
      setGeneratedAiImageUrl(null);
      setError(null);
      setAiPhotoPrompt('');
      lastTriggerPayloadRef.current = '';
      globalIsExecuting = false;
      globalActiveTriggerKey = '';
    };
    window.addEventListener('ai_news_studio_reset', handleStudioReset);
    return () => window.removeEventListener('ai_news_studio_reset', handleStudioReset);
  }, []);

  // Synchronize state across desktop and mobile component instances
  useEffect(() => {
    const handleStateSynced = (e: any) => {
      const d = e?.detail;
      if (!d) return;
      setLoading(false);
      isExecutingRef.current = false;
      globalIsExecuting = false;
      if (d.result) setResult(d.result);
      if (d.headlineOptions) setHeadlineOptions(d.headlineOptions);
      if (typeof d.selectedHeadlineIndex === 'number') setSelectedHeadlineIndex(d.selectedHeadlineIndex);
      if (d.linkUrl !== undefined) setLinkUrl(d.linkUrl);
      if (d.inputText !== undefined) setInputText(d.inputText);
      if (d.canonicalContext) setCanonicalContext(d.canonicalContext);
      if (d.activeGeneratedProvider) setActiveGeneratedProvider(d.activeGeneratedProvider);
      if (d.error) setError(d.error);
      else setError(null);
    };
    window.addEventListener('ai_tools_state_synced', handleStateSynced);
    return () => window.removeEventListener('ai_tools_state_synced', handleStateSynced);
  }, []);

  // Auto-detect available AI providers on mount (seamless failover to OpenAI if available)
  useEffect(() => {
    fetch(getApiUrl('/api/ai-providers-status'))
      .then((res) => (res.ok ? res.json() : null))
      .then((status) => {
        if (status?.openaiAvailable && !status?.geminiAvailable && canUseOpenAi) {
          setAiProvider('openai');
        }
      })
      .catch(() => {});
  }, []);

  const normalizeInputUrl = (u: string): string => {
    const trimmed = (u || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^www\./i.test(trimmed) || /^[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}/.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  };

  const buildFiveStoryOptions = (
    existing: string[],
    baseH: string = '',
    summaryText: string = '',
    locationText: string = '',
    sourceTitle: string = ''
  ): string[] => {
    const cleanList = (existing || []).map((h) => cleanHeadlineText(h)).filter(Boolean);
    const prime = cleanHeadlineText(cleanList[0] || baseH || sourceTitle || 'ताज़ा समाचार');
    const factSentences = (summaryText || prime)
      .split(/[।\n]+|\.\s+/)
      .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
      .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));
    return fitHeadlinesTo5TierRanges(cleanList.length > 0 ? cleanList : [prime], factSentences, prime, locationText).slice(0, 5);
  };


  // Structured caption formatter (Strictly zero URLs across all modes)
  const formatCaptionByStyle = (
    style: 'detailed' | 'bullets' | 'short',
    headline: string,
    location: string,
    baseSummary: string,
    currentRes?: AIAnalysisResult | null,
    _sourceUrl?: string
  ): string => {
    const loc = location || 'मध्य प्रदेश';
    const cleanUser = getActiveCaptionUsername(card, currentUser);
    const mode = style === 'short' ? 'short' : style === 'bullets' ? 'bullet' : 'detailed';

    let rawSource = '';
    if (currentRes) {
      if (style === 'detailed' && currentRes.captionDetailed) rawSource = currentRes.captionDetailed;
      else if (style === 'bullets' && currentRes.captionBullets) rawSource = currentRes.captionBullets;
      else if (style === 'short' && currentRes.captionShort) rawSource = currentRes.captionShort;
      else if (currentRes.summary) rawSource = currentRes.summary;
    }
    if (!rawSource) {
      rawSource = baseSummary || headline;
    }

    return cleanCaptionParagraphs(rawSource, mode, cleanUser, loc, headline);
  };

  const handleSwitchCaptionStyle = (newStyle: 'detailed' | 'bullets' | 'short') => {
    setCaptionStyle(newStyle);
    const h = result?.headline || card.headline;
    const loc = result?.location || card.location || 'मध्य प्रदेश';
    const newSummary = formatCaptionByStyle(newStyle, h, loc, result?.summary || card.summary || '', result, linkUrl);
    if (result) {
      setResult({
        ...result,
        summary: newSummary,
      });
    }
    onChange({ summary: newSummary });
  };

  const handleCopyCaption = () => {
    const h = result?.headline || card.headline;
    const loc = result?.location || card.location || 'मध्य प्रदेश';
    const fullCaption = formatCaptionByStyle(
      captionStyle,
      h,
      loc,
      result?.summary || card.summary || '',
      result,
      linkUrl || card.websiteUrl
    );
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullCaption).catch(() => {});
    }
    setCaptionCopied(true);
    setTimeout(() => setCaptionCopied(false), 2500);

    if (typeof window !== 'undefined') {
      if ((window as any).AndroidBridge?.showToast) {
        try {
          (window as any).AndroidBridge.showToast('कैप्शन कॉपी हो गया');
        } catch {}
      }
      if ((window as any).showAppToast) {
        (window as any).showAppToast('कैप्शन कॉपी हो गया');
      }
    }
  };

  const lastProcessedTimeRef = React.useRef<number>(0);
  const lastTriggeredNewsKeyRef = React.useRef<string>('');

  // Automation: When autoFillNews is supplied, paste into Step 2A and auto-trigger ONLY ONCE
  // Does NOT re-trigger when returning to Studio from other tabs (Videos, Newsroom, Control Room)
  React.useEffect(() => {
    if (!autoFillNews) return;
    const triggerKey = `${autoFillNews.newsId || ''}_${autoFillNews.timestamp || ''}_${autoFillNews.url || ''}_${autoFillNews.title || ''}`;
    
    let processedKeys: string[] = [];
    try {
      processedKeys = JSON.parse(sessionStorage.getItem('ai_news_auto_triggered_keys') || '[]');
    } catch {}

    const isAlreadyTriggered = processedKeys.includes(triggerKey);

    if (lastTriggeredNewsKeyRef.current === triggerKey) return;
    lastTriggeredNewsKeyRef.current = triggerKey;
    if (autoFillNews.timestamp) {
      lastProcessedTimeRef.current = autoFillNews.timestamp;
    }

    const currentNewsId = autoFillNews.newsId || autoFillNews.url || autoFillNews.title || '';
    if (activeNewsIdRef.current && currentNewsId && activeNewsIdRef.current !== currentNewsId) {
      if (currentAbortControllerRef.current) {
        try {
          currentAbortControllerRef.current.abort();
        } catch {}
        currentAbortControllerRef.current = null;
      }
      activeRequestIdRef.current++;
      setError(null);
      setCaptionCopied(false);
      lastTriggerPayloadRef.current = '';
      setResult(null);
      setHeadlineOptions([]);
      setSelectedHeadlineIndex(0);
      setGeneratedAiImageUrl(null);
    }
    activeNewsIdRef.current = currentNewsId;

    const rawUrl = autoFillNews.url ? autoFillNews.url.trim() : '';
    const hasValidUrl = Boolean(
      rawUrl &&
      /^https?:\/\//i.test(rawUrl) &&
      !rawUrl.includes('localhost') &&
      !rawUrl.includes('127.0.0.1')
    );
    const effectiveTargetUrl = hasValidUrl ? normalizeInputUrl(rawUrl) : (rawUrl.startsWith('http') ? rawUrl : '');
    const rawContent = autoFillNews.fullNews || autoFillNews.summary || autoFillNews.title || '';
    
    if (effectiveTargetUrl) {
      setActiveTab('link');
      setLinkUrl(effectiveTargetUrl);
    } else {
      setActiveTab('command');
      setLinkUrl('');
    }
    setIsManualInputMode(false);
    
    setInputText(rawContent);
    setError(null);

    // In Bayanbazi (Statement) mode, AI Tools are locked and must NEVER overwrite the speaker quote or photos
    if (card.newsType === 'bayanbazi') {
      if (autoFillNews) autoFillNews.autoTrigger = false;
      return;
    }

    // Apply news photo and additional photos if provided
    if (autoFillNews.imageUrl || (autoFillNews.additionalPhotos && autoFillNews.additionalPhotos.length > 0)) {
      const photos = autoFillNews.additionalPhotos || [];
      const primaryPhoto = autoFillNews.imageUrl || photos[0] || card.images.main;
      const secondPhoto = photos[1] || photos[0] || card.images.second || primaryPhoto;
      const thirdPhoto = photos[2] || photos[0] || card.images.third || primaryPhoto;
      const fourthPhoto = photos[3] || photos[1] || photos[0] || card.images.fourth || primaryPhoto;

      onChange({
        images: {
          ...card.images,
          main: primaryPhoto,
          second: secondPhoto,
          third: thirdPhoto,
          fourth: fourthPhoto,
        },
        extractedArticlePhotos: photos.length > 0 ? photos : (primaryPhoto ? [primaryPhoto] : card.extractedArticlePhotos),
      });
    }

    // Approved Editorial Content: apply 5 approved headlines and captions directly without AI API calls
    if (autoFillNews.isApproved && Array.isArray(autoFillNews.approvedHeadlines) && autoFillNews.approvedHeadlines.length > 0) {
      const channelUsername = getActiveCaptionUsername(card, currentUser);
      const userHashtag = channelUsername ? `#${channelUsername}` : '';
      const baseTitle = cleanHeadlineText(autoFillNews.approvedHeadlines[0] || autoFillNews.title || 'ताज़ा समाचार');
      const factSentences = (autoFillNews.summary || rawContent || baseTitle)
        .split(/[।\n]+|\.\s+/)
        .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
        .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));

      const rawApproved = autoFillNews.approvedHeadlines.map((h: string) => cleanHeadlineText(h)).filter(Boolean);
      const firstBatch = fitHeadlinesTo5TierRanges(
        rawApproved.slice(0, 5),
        factSentences,
        baseTitle,
        autoFillNews.location || card.location || ''
      ).slice(0, 5);
      const secondBatch = rawApproved.length > 5
        ? fitHeadlinesTo5TierRanges(
            rawApproved.slice(5, 10),
            factSentences,
            baseTitle,
            autoFillNews.location || card.location || ''
          ).slice(0, 5)
        : [];
      const approvedOpts = [...firstBatch, ...secondBatch].slice(0, 10);
      const topHeadline = approvedOpts[0] || baseTitle;

      let detailedCaption = autoFillNews.captionDetailed || autoFillNews.summary || rawContent || topHeadline;
      let bulletsCaption = autoFillNews.captionBullets || '';
      let shortCaption = autoFillNews.captionShort || '';

      if (!detailedCaption || !bulletsCaption || !shortCaption) {
        const variants = formatCaptionVariants(
          topHeadline,
          autoFillNews.location || card.location || 'मध्य प्रदेश',
          detailedCaption || autoFillNews.title,
          channelUsername
        );
        if (!detailedCaption) detailedCaption = variants.captionDetailed;
        if (!bulletsCaption) bulletsCaption = variants.captionBullets;
        if (!shortCaption) shortCaption = variants.captionShort;
      }

      let formattedCaption = detailedCaption;
      if (userHashtag && formattedCaption.includes('#')) {
        if (!formattedCaption.toLowerCase().includes(userHashtag.toLowerCase())) {
          formattedCaption = formattedCaption.replace(/(#[^\s#]+)/, `${userHashtag} $1`);
        }
      }

      const prePubCanonicalCtx = {
        sourceUrl: autoFillNews.url || card.sourceUrl || '',
        title: autoFillNews.title || topHeadline,
        articleText: autoFillNews.fullNews || autoFillNews.summary || detailedCaption || topHeadline,
        mainEvent: topHeadline,
        location: cleanLocationField(autoFillNews.location || card.location || ''),
        category: cleanCategoryField(autoFillNews.category || card.category || ''),
        extractedAt: new Date().toISOString(),
      };
      setCanonicalContext(prePubCanonicalCtx);

      const isAlreadyAtMax10 = approvedOpts.length >= 10;
      setHeadlineOptions(approvedOpts);
      setSelectedHeadlineIndex(0);
      setLoading(false);
      autoFillNews.autoTrigger = false;

      const autoHl = formatHeadlineWithKeywords(topHeadline);
      const editorialResult: AIAnalysisResult = {
        headline: topHeadline,
        headlineOptions: approvedOpts,
        formattedHeadline: autoHl.formattedHeadline,
        highlightWords: autoHl.highlightWords,
        location: cleanLocationField(autoFillNews.location || card.location || ''),
        category: cleanCategoryField(autoFillNews.category || card.category || ''),
        summary: formattedCaption,
        captionDetailed: detailedCaption,
        captionBullets: bulletsCaption,
        captionShort: shortCaption,
        tags: autoFillNews.tags || ['#BreakingNews', '#HindiNews', '#AINewsMaker'],
        canonicalContext: prePubCanonicalCtx,
        regenerationUsed: isAlreadyAtMax10,
      };
      setResult(editorialResult);

      onChange({
        headline: topHeadline,
        formattedHeadline: autoHl.formattedHeadline,
        highlightWords: autoHl.highlightWords,
        headlineOptions: approvedOpts,
        regenerationUsed: isAlreadyAtMax10,
        location: editorialResult.location,
        category: editorialResult.category,
        summary: formattedCaption,
      });

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(formattedCaption).then(() => setCaptionCopied(true)).catch(() => {});
      }
      return;
    }

    // Only auto-trigger once per triggerKey. If already triggered or if headlines already exist for this session, DO NOT re-trigger!
    if (autoFillNews.autoTrigger && !isAlreadyTriggered) {
      if (globalActiveTriggerKey === triggerKey && globalIsExecuting) {
        return;
      }
      globalActiveTriggerKey = triggerKey;
      globalIsExecuting = true;
      try {
        processedKeys.push(triggerKey);
        sessionStorage.setItem('ai_news_auto_triggered_keys', JSON.stringify(processedKeys.slice(-20)));
      } catch {}
      autoFillNews.autoTrigger = false;
      setLoading(true);
      setResult(null);
      setHeadlineOptions([]);
      setSelectedHeadlineIndex(0);
      triggerProcessDirectly(effectiveTargetUrl, rawContent, autoFillNews);
    }
  }, [autoFillNews]);

  // Paste from clipboard to link (supports both Web and Android Native Bridge)
  const handlePasteClipboardToLink = async () => {
    try {
      let text = '';
      if ((window as any).AndroidBridge?.getClipboardText) {
        text = (window as any).AndroidBridge.getClipboardText();
      }
      if (!text && navigator.clipboard && navigator.clipboard.readText) {
        text = await navigator.clipboard.readText();
      }
      if (text && text.trim()) {
        setLinkUrl(normalizeInputUrl(text.trim()));
        setError(null);
      } else {
        setError('क्लिपबोर्ड खाली है या अनुमति नहीं है। कृपया लिंक सीधे बॉक्स में पेस्ट करें।');
      }
    } catch {
      setError('कृपया लिंक सीधे इनपुट बॉक्स में पेस्ट करें।');
    }
  };

  // Paste from clipboard to raw text
  const handlePasteClipboardToInput = async () => {
    try {
      let text = '';
      if ((window as any).AndroidBridge?.getClipboardText) {
        text = (window as any).AndroidBridge.getClipboardText();
      }
      if (!text && navigator.clipboard && navigator.clipboard.readText) {
        text = await navigator.clipboard.readText();
      }
      if (text && text.trim()) {
        setInputText((prev) => (prev ? `${prev}\n${text.trim()}` : text.trim()));
        setError(null);
      } else {
        setError('क्लिपबोर्ड खाली है या अनुमति नहीं है। कृपया टेक्स्ट सीधे बॉक्स में टाइप/पेस्ट करें।');
      }
    } catch {
      setError('कृपया टेक्स्ट सीधे इनपुट बॉक्स में टाइप या पेस्ट करें।');
    }
  };

  const ensureAiAccessAllowed = (): boolean => {
    const check = isUserActionAllowed(currentUser);
    if (!check.allowed) {
      const msg = check.reason || 'आपका ट्रायल या प्लान समाप्त हो चुका है। कृपया पैकेज सक्रिय करें।';
      setError(`🔒 ${msg}`);
      (window as any).showAppToast?.(`🔒 ${msg}`);
      return false;
    }
    return true;
  };

  // Automated execution for Step 2A (when user clicks 'खबर से ग्राफिक बनाएं' in feed)
  const triggerProcessDirectly = async (url: string, rawText: string, extraData?: AutoFillNewsData) => {
    if (!ensureAiAccessAllowed()) {
      setLoading(false);
      return;
    }
    if (card.newsType === 'bayanbazi') {
      setLoading(false);
      setError('बयानबाजी (Statement) मोड में AI टूल्स बंद हैं। कृपया सीधे फ्रेम्स व बयानबाजी नियंत्रण का उपयोग करें।');
      return;
    }
    let effectiveLink = normalizeInputUrl(url);
    let effectiveText = rawText.trim();

    if (effectiveLink && !effectiveLink.startsWith('http://') && !effectiveLink.startsWith('https://')) {
      effectiveText = effectiveLink;
      effectiveLink = '';
    }

    const payloadKey = `${effectiveLink}|${effectiveText}|${extraData?.timestamp || ''}`;
    if ((lastTriggerPayloadRef.current === payloadKey && isExecutingRef.current) || (globalActiveTriggerKey === payloadKey && globalIsExecuting && lastTriggerPayloadRef.current === payloadKey)) {
      return;
    }
    const requestId = ++activeRequestIdRef.current;
    if (currentAbortControllerRef.current) {
      try {
        currentAbortControllerRef.current.abort();
      } catch {}
      currentAbortControllerRef.current = null;
    }
    isExecutingRef.current = true;
    globalIsExecuting = true;
    globalActiveTriggerKey = payloadKey;
    lastTriggerPayloadRef.current = payloadKey;
    if (extraData?.timestamp) {
      lastProcessedTimeRef.current = extraData.timestamp;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setHeadlineOptions([]);
    setSelectedHeadlineIndex(0);
    setGeneratedAiImageUrl(null);

    const isFromHomeCard = Boolean(extraData?.newsId);
    window.dispatchEvent(
      new CustomEvent('ai_news_show_branded_loader', {
        detail: isFromHomeCard
          ? {
              mode: 'graphic_preparation',
              title: 'संपादकीय डेस्क आपकी चुनी हुई खबर के लिए पाँच प्रभावी हेडलाइन विकल्प तैयार कर रहा है।',
              subtitles: [
                'खबर के तथ्यों, संदर्भ और प्रमुख बिंदुओं का विश्लेषण करके ग्राफिक के लिए सामग्री व्यवस्थित की जा रही है।',
                'समाचार के लिए 5 प्रभावी और संतुलित हेडलाइन विकल्प तैयार किए जा रहे हैं...',
                'उच्च गुणवत्ता वाले फ़ॉन्ट्स, कीवर्ड हाइलाइट और लेआउट मैपिंग को अंतिम रूप दिया जा रहा है...',
                'आपका सोशल मीडिया न्यूज़ ग्राफिक कार्ड स्टूडियो के लिए तैयार किया जा रहा है...',
              ],
              subtitleIntervalMs: 3000,
            }
          : {
              mode: 'ai_generation',
              title: 'खबर जनरेट हो रही है, कृपया प्रतीक्षा करें...',
            },
      })
    );

    const tplConfig = getTemplateHeadlineConfig(card.frameDesign);
    const targetMaxLines = tplConfig.headline_max_lines;

    try {
      const controller = new AbortController();
      currentAbortControllerRef.current = controller;
      isResetRef.current = false;
      const timeoutId = setTimeout(() => controller.abort(new Error("Request timed out: 60s exceeded")), 60000);
      const response = await fetch(getApiUrl('/api/process-news-command'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          newsId: extraData?.newsId || undefined,
          title: extraData?.title || undefined,
          summary: extraData?.summary || undefined,
          fullNews: extraData?.fullNews || effectiveText || undefined,
          fromHomeCard: isFromHomeCard,
          input: effectiveText || extraData?.fullNews || extraData?.summary || extraData?.title || undefined,
          linkUrl: effectiveLink || undefined,
          imageUrl: extraData?.imageUrl || card.images.main || undefined,
          customPrompt: customPrompt.trim() || undefined,
          aiProvider,
          userTier: userPlan,
          email: currentUser?.email,
          userId: currentUser?.userId || currentUser?.uid,
          channelUsername: getActiveCaptionUsername(card, currentUser),
          template_id: tplConfig.template_id,
          headline_line_count: targetMaxLines,
          headline_max_lines: targetMaxLines,
          headline_area: tplConfig.headline_area,
          publisherName: extraData?.publisherName || (card as any).publisherName || autoFillNews?.publisherName || undefined,
          sourcePublisherNames: extraData?.sourcePublisherNames || (card as any).sourcePublisherNames || autoFillNews?.sourcePublisherNames || undefined,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (
        isResetRef.current ||
        activeRequestIdRef.current !== requestId
      ) {
        return;
      }

      let data: any = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await response.json().catch(() => null);
      } else {
        const rawText = await response.text().catch(() => '');
        try { data = JSON.parse(rawText); } catch { data = null; }
      }
      if (response.status === 401) {
        if (currentUser?.role === 'admin' || currentUser?.role === 'superadmin' || String(currentUser?.email || '').toLowerCase().includes('breakingnews')) {
          try {
            window.dispatchEvent(new CustomEvent('open_admin_login'));
          } catch {}
        }
        throw new Error(data?.error || 'सत्र समाप्त या प्रमाणीकरण आवश्यक है (401)। कृपया पुनः लॉगिन / 2FA सत्यापित करें।');
      }
      if (!response.ok || !data || !data.success) {
        throw new Error(data?.error || 'सर्वर से विश्लेषण में त्रुटि');
      }

      const res: AIAnalysisResult = data.data;
      if (res.headline) res.headline = cleanHeadlineText(res.headline);
      if (res.formattedHeadline) res.formattedHeadline = cleanHeadlineText(res.formattedHeadline);
      if (res.location) res.location = cleanLocationField(res.location);
      if (res.category) res.category = cleanCategoryField(res.category);
      setResult(res);
      setActiveGeneratedProvider((data.data?.actualProvider as ('gemini' | 'openai')) || aiProvider);
      const syncedCanonicalCtx = res.canonicalContext || {
        sourceUrl: linkUrl || extraData?.url || '',
        title: extraData?.title || res.headline || '',
        articleText: extraData?.fullNews || extraData?.summary || inputText || res.summary || '',
        mainEvent: res.headline || '',
        location: res.location || extraData?.location || '',
        category: res.category || extraData?.category || '',
        extractedAt: new Date().toISOString(),
      };
      setCanonicalContext(syncedCanonicalCtx);
      try {
        localStorage.setItem('ai_news_canonical_context', JSON.stringify(syncedCanonicalCtx));
      } catch {}

      let opts: string[] = [];
      const isPlaceholderLine = (txt: string) =>
        !txt || txt.includes('कृपया स्टेप 3') || txt.includes('अपनी मुख्य खबर का शीर्षक');
      if (Array.isArray(res.headlineOptions) && res.headlineOptions.length > 0) {
        res.headlineOptions.forEach((h: string) => {
          const cleanH = cleanHeadlineText(h);
          if (!isPlaceholderLine(cleanH) && !opts.includes(cleanH)) opts.push(cleanH);
        });
      }
      if (res.headline) {
        const cleanMain = cleanHeadlineText(res.headline);
        if (!isPlaceholderLine(cleanMain) && !opts.includes(cleanMain)) {
          if (!opts.some((o) => calculateHeadlineSimilarity(o, cleanMain) >= 0.65)) {
            opts.unshift(cleanMain);
          }
        }
      }

      if (opts.length === 0 && res.headline && !isPlaceholderLine(res.headline)) {
        opts.push(cleanHeadlineText(res.headline));
      }
      if (opts.length === 0) {
        throw new Error('AI से वैध हेडलाइन जनरेट नहीं हो सकी। कृपया पुनः प्रयास करें।');
      }

      const baseTitle = cleanHeadlineText(opts[0] || res.headline || extraData?.title || 'ताज़ा समाचार');
      const sourceText = extraData?.fullNews || extraData?.summary || res.summary || '';
      const sourceLoc = cleanLocationField(res.location || extraData?.location || '');
      const factSentences = (sourceText || baseTitle)
        .split(/[।\n]+|\.\s+/)
        .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
        .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));

      const effectivePubNames = res.sourcePublisherNames || extraData?.sourcePublisherNames || (card as any).sourcePublisherNames || autoFillNews?.sourcePublisherNames || [];
      const finalOpts = fitHeadlinesTo5TierRanges(opts, factSentences, baseTitle, sourceLoc, effectivePubNames);
      setHeadlineOptions(finalOpts);
      setSelectedHeadlineIndex(0);
      setUseWebsitePhoto(!!res.pickedImages?.main || !!extraData?.imageUrl);

      // Selected headline for graphic: Option 1 directly from AI
      const finalHeadline = cleanHeadlineText(finalOpts[0] || res.headline || '');
      const detectedNewsLoc = detectDistrictAndState(
        extraData?.title || baseTitle,
        extraData?.summary || res.summary || '',
        sourceText,
        url || extraData?.url || ''
      );
      const resolvedAiLoc = resolveNewsArticleLocation({
        postLocation: res.location || extraData?.location,
        detectedTextLocation: detectedNewsLoc,
        title: extraData?.title || baseTitle,
        summary: extraData?.summary || res.summary,
        fullContent: sourceText,
      });
      const finalLoc = cleanLocationField(resolvedAiLoc || res.location || extraData?.location || '');
      const safeProxy = (u?: string) => {
        if (!u || !u.trim()) return '';
        const trimmed = u.trim();
        if (trimmed.includes('/api/proxy-image')) {
          if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
          return getApiUrl(trimmed);
        }
        if (
          (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
          typeof window !== 'undefined' &&
          !trimmed.startsWith(window.location.origin)
        ) {
          return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`);
        }
        return trimmed;
      };

      const finalImage = safeProxy(
        (res.pickedImages?.main && !res.pickedImages.main.includes('placeholder'))
          ? res.pickedImages.main
          : (extraData?.imageUrl || card.images.main)
      );
      const extraPhotos = (res.extractedArticlePhotos && res.extractedArticlePhotos.length > 0)
        ? res.extractedArticlePhotos
        : (extraData?.additionalPhotos || []);
      const finalSecond = safeProxy(
        res.pickedImages?.second ||
        (extraPhotos[1] && extraPhotos[1] !== finalImage ? extraPhotos[1] : '') ||
        (card.images.second && card.images.second !== finalImage ? card.images.second : '')
      );
      const finalThird = safeProxy(
        res.pickedImages?.third ||
        (extraPhotos[2] && extraPhotos[2] !== finalImage && extraPhotos[2] !== finalSecond ? extraPhotos[2] : '') ||
        (card.images.third && card.images.third !== finalImage ? card.images.third : '')
      );
      const finalFourth = safeProxy(
        res.pickedImages?.fourth ||
        (extraPhotos[3] && extraPhotos[3] !== finalImage ? extraPhotos[3] : '') ||
        (card.images.fourth && card.images.fourth !== finalImage ? card.images.fourth : '')
      );

      const effectiveCaption = formatCaptionByStyle(
        captionStyle,
        finalHeadline,
        finalLoc,
        res.captionDetailed || res.summary || extraData?.summary || '',
        res,
        effectiveLink || url
      );

      const autoHl = (res.highlightWords && res.highlightWords.length > 0)
        ? { formattedHeadline: res.formattedHeadline || finalHeadline, highlightWords: res.highlightWords }
        : formatHeadlineWithKeywords(finalHeadline);

      onChange({
        headline: finalHeadline,
        formattedHeadline: autoHl.formattedHeadline,
        headlineOptions: finalOpts,
        sourcePublisherNames: effectivePubNames,
        publisherName: res.publisherName || extraData?.publisherName || (card as any).publisherName,
        headlineValidation: res.headlineValidation,
        regenerationUsed: false,
        regeneratedHeadlines: undefined,
        highlightWords: autoHl.highlightWords,
        location: finalLoc,
        summary: effectiveCaption,
        images: {
          ...card.images,
          main: finalImage,
          second: finalSecond,
          third: finalThird,
          fourth: finalFourth,
        },
        extractedArticlePhotos: extraPhotos.length > 0 ? extraPhotos : card.extractedArticlePhotos,
      });

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(effectiveCaption).catch(() => {});
      }
      setLoading(false);
      isExecutingRef.current = false;
      globalIsExecuting = false;

      // Broadcast state to keep mobile and desktop editor instances in 100% lockstep
      window.dispatchEvent(
        new CustomEvent('ai_tools_state_synced', {
          detail: {
            result: res,
            headlineOptions: finalOpts,
            selectedHeadlineIndex: 0,
            linkUrl: effectiveLink || url,
            inputText: effectiveText,
            canonicalContext: syncedCanonicalCtx,
            activeGeneratedProvider: (data.data?.actualProvider as ('gemini' | 'openai')) || aiProvider,
            error: null,
          },
        })
      );
    } catch (err: any) {
      if (
        isResetRef.current ||
        activeRequestIdRef.current !== requestId ||
        (extraData?.newsId && activeNewsIdRef.current && extraData.newsId !== activeNewsIdRef.current)
      ) {
        setLoading(false);
        isExecutingRef.current = false;
        globalIsExecuting = false;
        return;
      }

      // Per Core Rule: Do NOT generate dummy/corrupted fallback headlines on AI error
      const rawMsg = err?.message || '';
      const isTimeoutOrAbort = /AbortError|Failed to fetch|NetworkError|signal is aborted|timed out|timeout/i.test(rawMsg);
      const errorMsg = isTimeoutOrAbort
        ? 'समाचार प्राप्त करने या AI सेवा से संपर्क करने में समय अधिक लगा (Timeout)। कृपया पुनः प्रयास करें।'
        : (rawMsg.includes('तकनीकी समस्या') ? rawMsg : (rawMsg || 'तकनीकी समस्या के कारण हेडलाइन जनरेट नहीं हो सकी। कृपया कुछ समय बाद पुनः प्रयास करें।'));
      setError(errorMsg);
      setLoading(false);
      isExecutingRef.current = false;
      globalIsExecuting = false;
      window.dispatchEvent(new CustomEvent('ai_tools_state_synced', { detail: { error: errorMsg } }));
    } finally {
      setLoading(false);
      isExecutingRef.current = false;
      globalIsExecuting = false;
      window.dispatchEvent(new CustomEvent('ai_news_hide_branded_loader'));
    }
  };

  // Main AI Process with optional provider override
  const handleProcess = async (providerOverride?: 'gemini' | 'openai') => {
    if (isExecutingRef.current) return;
    if (!ensureAiAccessAllowed()) return;
    const effectiveProvider = providerOverride || aiProvider;
    if (effectiveProvider === 'openai' && !canUseOpenAi) {
      setError('यह सुविधा केवल पात्र Pro या VIP-Dash उपयोगकर्ताओं के लिए उपलब्ध है।');
      return;
    }

    const isLinkMode = activeTab === 'link';
    let effectiveLink = isLinkMode ? normalizeInputUrl(linkUrl) : '';
    let effectiveText = !isLinkMode ? inputText.trim() : '';
    const rawPrompt = customPrompt.trim();

    if (isLinkMode && !canUseUrlGeneration) {
      setError('यह सुविधा केवल Advanced, Pro और VIP प्लान के लिए उपलब्ध है। URL से AI हेडलाइन बनाने के लिए अपना प्लान अपग्रेड करें।');
      return;
    }

    if (isLinkMode && effectiveLink) {
      if (!effectiveLink.startsWith('http://') && !effectiveLink.startsWith('https://')) {
        effectiveText = effectiveLink;
        effectiveLink = '';
      }
    }

    if (effectiveLink && !canUseUrlGeneration) {
      setError('यह सुविधा केवल Advanced, Pro और VIP प्लान के लिए उपलब्ध है। URL से AI हेडलाइन बनाने के लिए अपना प्लान अपग्रेड करें।');
      return;
    }

    if (!effectiveLink && !effectiveText && rawPrompt) {
      effectiveText = rawPrompt;
    }

    if (!effectiveLink && !effectiveText) {
      setError(isLinkMode ? 'कृपया समाचार का सही URL दर्ज करें।' : 'कृपया किसी समाचार का कच्चा विवरण या निर्देश/प्रॉम्प्ट दर्ज करें');
      return;
    }

    const requestId = ++activeRequestIdRef.current;
    if (currentAbortControllerRef.current) {
      try {
        currentAbortControllerRef.current.abort();
      } catch {}
      currentAbortControllerRef.current = null;
    }

    isExecutingRef.current = true;
    setLoading(true);
    setError(null);
    setResult(null);
    setHeadlineOptions([]);
    setGeneratedAiImageUrl(null);

    window.dispatchEvent(
      new CustomEvent('ai_news_show_branded_loader', {
        detail: {
          mode: 'ai_generation',
          title: 'खबर जनरेट हो रही है, कृपया प्रतीक्षा करें...',
        },
      })
    );

    const tplConfig = getTemplateHeadlineConfig(card.frameDesign);
    const targetMaxLines = tplConfig.headline_max_lines;

    try {
      const controller = new AbortController();
      currentAbortControllerRef.current = controller;
      isResetRef.current = false;
      const timeoutId = setTimeout(() => controller.abort(new Error("Request timed out: 60s exceeded")), 60000);
      const response = await fetch(getApiUrl('/api/process-news-command'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          input: effectiveText || undefined,
          linkUrl: effectiveLink || undefined,
          customPrompt: customPrompt.trim() || undefined,
          aiProvider: effectiveProvider,
          userTier: userPlan,
          email: currentUser?.email,
          userId: currentUser?.userId || currentUser?.uid,
          channelUsername: card.socialHandle || currentUser?.username || undefined,
          template_id: tplConfig.template_id,
          headline_line_count: targetMaxLines,
          headline_max_lines: targetMaxLines,
          headline_area: tplConfig.headline_area,
          publisherName: (card as any).publisherName || undefined,
          sourcePublisherNames: (card as any).sourcePublisherNames || undefined,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (isResetRef.current || activeRequestIdRef.current !== requestId) {
        return;
      }

      let data: any = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await response.json().catch(() => null);
      } else {
        const rawText = await response.text().catch(() => '');
        try { data = JSON.parse(rawText); } catch { data = null; }
      }
      if (response.status === 401) {
        if (currentUser?.role === 'admin' || currentUser?.role === 'superadmin' || String(currentUser?.email || '').toLowerCase().includes('breakingnews')) {
          try {
            window.dispatchEvent(new CustomEvent('open_admin_login'));
          } catch {}
        }
        throw new Error(data?.error || 'सत्र समाप्त या प्रमाणीकरण आवश्यक है (401)। कृपया पुनः लॉगिन / 2FA सत्यापित करें।');
      }
      if (!response.ok || !data || !data.success) {
        throw new Error(data?.error || 'सर्वर से विश्लेषण में त्रुटि');
      }

      const res: AIAnalysisResult = data.data;
      if (res.headline) res.headline = cleanHeadlineText(res.headline);
      if (res.formattedHeadline) res.formattedHeadline = cleanHeadlineText(res.formattedHeadline);
      if (res.location) res.location = cleanLocationField(res.location);
      if (res.category) res.category = cleanCategoryField(res.category);
      setResult(res);
      setActiveGeneratedProvider((data.data?.actualProvider as ('gemini' | 'openai')) || effectiveProvider);
      const syncedCanonicalCtx = res.canonicalContext || {
        sourceUrl: effectiveLink || linkUrl || '',
        title: res.headline || '',
        articleText: inputText || res.summary || '',
        mainEvent: res.headline || '',
        location: res.location || '',
        category: res.category || '',
        extractedAt: new Date().toISOString(),
      };
      setCanonicalContext(syncedCanonicalCtx);
      try {
        localStorage.setItem('ai_news_canonical_context', JSON.stringify(syncedCanonicalCtx));
      } catch {}

      let rawOpts: string[] = [];
      if (Array.isArray(res.headlineOptions) && res.headlineOptions.length > 0) {
        res.headlineOptions.forEach((h: string) => {
          const cleanH = cleanHeadlineText(h);
          if (cleanH && !rawOpts.includes(cleanH)) rawOpts.push(cleanH);
        });
      }
      if (res.headline) {
        const cleanMain = cleanHeadlineText(res.headline);
        if (cleanMain && !rawOpts.includes(cleanMain)) {
          if (!rawOpts.some((o) => calculateHeadlineSimilarity(o, cleanMain) >= 0.65)) {
            rawOpts.unshift(cleanMain);
          }
        }
      }
      if (rawOpts.length === 0 && res.headline) {
        rawOpts.push(cleanHeadlineText(res.headline));
      }

      const baseTitle = cleanHeadlineText(rawOpts[0] || res.headline || 'ताज़ा समाचार');
      const sourceText = res.summary || inputText || '';
      const sourceLoc = cleanLocationField(res.location || '');
      const factSentences = (sourceText || baseTitle)
        .split(/[।\n]+|\.\s+/)
        .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
        .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));

      const effectivePubNames = res.sourcePublisherNames || (card as any).sourcePublisherNames || [];
      const finalOpts = fitHeadlinesTo5TierRanges(rawOpts, factSentences, baseTitle, sourceLoc, effectivePubNames);
      setHeadlineOptions(finalOpts);
      setSelectedHeadlineIndex(0);
      setUseWebsitePhoto(!!res.pickedImages?.main);

      const finalHeadline = cleanHeadlineText(finalOpts[0] || res.headline || '');
      const finalLoc = cleanLocationField(res.location || '');
      const finalImage = res.pickedImages?.main || card.images.main;

      const effectiveCaption = formatCaptionByStyle(
        captionStyle,
        finalHeadline,
        finalLoc,
        res.summary || '',
        res,
        effectiveLink
      );

      const { formattedHeadline: topFormatted, highlightWords: topHighlights } = formatHeadlineWithKeywords(
        finalHeadline,
        res.highlightWords
      );

      onChange({
        headline: finalHeadline,
        formattedHeadline: topFormatted || res.formattedHeadline || finalHeadline,
        headlineOptions: finalOpts,
        sourcePublisherNames: effectivePubNames,
        publisherName: res.publisherName || (card as any).publisherName,
        headlineValidation: res.headlineValidation,
        regenerationUsed: false,
        regeneratedHeadlines: undefined,
        highlightWords: topHighlights.length > 0 ? topHighlights : (res.highlightWords || []),
        location: finalLoc,
        summary: effectiveCaption,
        images: {
          ...card.images,
          main: finalImage,
          second: res.pickedImages?.second || card.images.second,
          third: res.pickedImages?.third || card.images.third,
          fourth: res.pickedImages?.fourth || card.images.fourth,
        },
        extractedArticlePhotos: card.extractedArticlePhotos,
      });

      window.dispatchEvent(
        new CustomEvent('ai_tools_state_synced', {
          detail: {
            result: res,
            headlineOptions: finalOpts,
            selectedHeadlineIndex: 0,
            linkUrl: effectiveLink || linkUrl,
            inputText: effectiveText,
            canonicalContext: syncedCanonicalCtx,
            activeGeneratedProvider: (data.data?.actualProvider as ('gemini' | 'openai')) || effectiveProvider,
            error: null,
          },
        })
      );

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(effectiveCaption).catch(() => {});
      }
    } catch (err: any) {
      if (isResetRef.current || activeRequestIdRef.current !== requestId) {
        return;
      }
      const rawMsg = err?.message || '';
      const isTimeoutOrAbort = /AbortError|Failed to fetch|NetworkError|signal is aborted|timed out|timeout/i.test(rawMsg);
      const errorMsg = isTimeoutOrAbort
        ? 'समाचार प्राप्त करने या AI सेवा से संपर्क करने में समय अधिक लगा (Timeout)। कृपया पुनः प्रयास करें।'
        : (rawMsg || 'समाचार प्राप्त करने या AI सेवा से संपर्क करने में समस्या आई है। कृपया पुनः प्रयास करें।');
      setError(errorMsg);
    } finally {
      setLoading(false);
      isExecutingRef.current = false;
      window.dispatchEvent(new CustomEvent('ai_news_hide_branded_loader'));
    }
  };

  // Explicitly generate with selected AI provider (Gemini or ChatGPT)
  const handleGenerateWithProvider = async (provider: 'gemini' | 'openai') => {
    if (provider === 'openai' && !canUseOpenAi) {
      setError('यह सुविधा केवल पात्र Pro या VIP-Dash उपयोगकर्ताओं के लिए उपलब्ध है।');
      return;
    }
    setAiProvider(provider);
    await handleProcess(provider);
  };

  // Switch headline option and auto update card
  const handleSelectHeadline = (opt: string, index: number) => {
    setSelectedHeadlineIndex(index);
    const cleanOpt = cleanHeadlineText(opt);
    const { formattedHeadline: formatted, highlightWords: newHighlights } = formatHeadlineWithKeywords(
      cleanOpt,
      result?.highlightWords
    );
    const updatedCaption = formatCaptionByStyle(
      captionStyle,
      cleanOpt,
      result?.location || card.location || '',
      result?.summary || card.summary || '',
      result || undefined,
      linkUrl
    );
    if (result) {
      setResult({
        ...result,
        headline: cleanOpt,
        formattedHeadline: formatted,
        highlightWords: newHighlights,
        summary: updatedCaption,
      });
    }
    onChange({
      headline: cleanOpt,
      formattedHeadline: formatted,
      highlightWords: newHighlights,
      summary: updatedCaption,
      images: card.images,
      customLogoUrl: card.customLogoUrl,
      customDynamicFrame: card.customDynamicFrame,
      frameDesign: card.frameDesign,
    });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(updatedCaption).catch(() => {});
    }
  };

  // Core Rule: Basic/Advance max 10 headlines (5+5); Pro/VIP Desk max 12 headlines (5 initial + 5 new + 2 bonus new)
  const _tierStr = String(userPlan || currentUser?.tier || 'basic').toLowerCase().trim();
  const _isProOrVipTier =
    isAdminOrSuperAdmin ||
    _tierStr.includes('pro') ||
    _tierStr.includes('ultra') ||
    _tierStr.includes('vip') ||
    _tierStr.includes('enterprise');
  const MAX_HEADLINES_PER_ARTICLE = _isProOrVipTier ? 12 : 10;
  const handleRegenerateHeadlines = async () => {
    if (isRegenerating || loading) return;
    if (!ensureAiAccessAllowed()) return;

    const userRole = isAdminOrSuperAdmin ? 'admin' : (currentUser?.role || '').toLowerCase();
    const rawTier = isAdminOrSuperAdmin ? 'admin' : (userPlan || currentUser?.tier || 'basic').toLowerCase().trim();
    const regenCost = getRegenCoinCostForPlan(rawTier, userRole);

    const existingHeadlines = headlineOptions.filter((h) => h && h.trim().length > 0);
    if (existingHeadlines.length >= MAX_HEADLINES_PER_ARTICLE) {
      setError(`इस खबर के लिए अधिकतम ${MAX_HEADLINES_PER_ARTICLE} हेडलाइन विकल्प पहले ही उपलब्ध हैं।`);
      return;
    }

    if (regenCost > 0 && walletBalance < regenCost) {
      setError(`अपर्याप्त कॉइन बैलेंस! 5 नई हेडलाइन बनाने के लिए ${regenCost} कॉइन्स आवश्यक हैं, जबकि आपके पास केवल ${walletBalance} कॉइन्स उपलब्ध हैं।`);
      return;
    }

    if (aiProvider === 'openai' && !canUseOpenAi) {
      setError('यह सुविधा केवल पात्र Pro या VIP-Dash उपयोगकर्ताओं के लिए उपलब्ध है।');
      return;
    }

    setIsRegenerating(true);
    setError(null);
    setRegenSuccessMsg(null);

    const activeCtx = {
      ...(canonicalContext || result?.canonicalContext || {}),
      sourceUrl: canonicalContext?.sourceUrl || result?.canonicalContext?.sourceUrl || linkUrl || autoFillNews?.url || card.sourceUrl || '',
      title: canonicalContext?.title || result?.canonicalContext?.title || autoFillNews?.title || card.originalHeadline || result?.headline || card.headline || '',
      articleText:
        canonicalContext?.articleText ||
        result?.canonicalContext?.articleText ||
        autoFillNews?.fullNews ||
        autoFillNews?.summary ||
        inputText ||
        result?.captionDetailed ||
        result?.summary ||
        card.summary ||
        '',
      location: canonicalContext?.location || result?.canonicalContext?.location || result?.location || card.location || autoFillNews?.location || '',
      category: canonicalContext?.category || result?.canonicalContext?.category || result?.category || card.category || autoFillNews?.category || '',
    };

    const activeDraftId = card.draftId || card.id || card.sourceNewsId || autoFillNews?.newsId || (result as any)?.draftId || `draft-${Date.now()}`;
    const missingCount = Math.min(_isProOrVipTier ? 7 : 5, MAX_HEADLINES_PER_ARTICLE - existingHeadlines.length);

    try {
      const payload = {
        draftId: activeDraftId,
        newsId: card.sourceNewsId || autoFillNews?.newsId || undefined,
        generationRequestId: `req-regen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        canonicalContext: activeCtx,
        sourceUrl: activeCtx.sourceUrl || undefined,
        sourceHeadline: activeCtx.title || result?.headline || card.headline || '',
        summary: activeCtx.articleText || inputText || result?.summary || card.summary || '',
        location: activeCtx.location || result?.location || card.location || '',
        previousHeadlines: existingHeadlines.slice(0, MAX_HEADLINES_PER_ARTICLE),
        requestedCount: missingCount,
        template_id: card.templateId || 'graphic_001',
        channelUsername: card.socialHandle || currentUser?.username || '',
        userTier: rawTier,
        role: userRole,
        email: currentUser?.email || 'admin.ainewsmaker@gmail.com',
        userId: currentUser?.userId || currentUser?.uid || 'reporter-admin-01',
        aiProvider,
        customPrompt,
        sourcePublisherNames: [
          ...(Array.isArray(card.sourcePublisherNames) ? card.sourcePublisherNames : []),
          ...(Array.isArray(result?.sourcePublisherNames) ? result.sourcePublisherNames : []),
          ...(Array.isArray(activeCtx.sourcePublisherNames) ? activeCtx.sourcePublisherNames : []),
        ].filter(Boolean),
        publisherName: card.publisherName || result?.publisherName || activeCtx.publisherName || undefined,
      };

      let data: any = null;
      try {
        const res = await fetch(getApiUrl('/api/regenerate-headlines'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
          body: JSON.stringify(payload),
        });

        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          data = await res.json().catch(() => null);
        } else {
          const rawText = await res.text().catch(() => '');
          try {
            data = JSON.parse(rawText);
          } catch {
            data = null;
          }
        }

        if (res.status === 409 || data?.alreadyUsed) {
          setError(data?.error || 'इस खबर के लिए अधिकतम 10 हेडलाइन विकल्प पहले ही बन चुके हैं।');
          setIsRegenerating(false);
          return;
        }

        if (res.status === 400 && data?.insufficientCoins) {
          setError(data.error || 'अपर्याप्त कॉइन बैलेंस!');
          setIsRegenerating(false);
          return;
        }

        if (!res.ok || !data || !data.success) {
          setError(data?.error || 'AI सेवा से हेडलाइन्स तैयार करने में समस्या आई। कृपया पुनः प्रयास करें।');
          setIsRegenerating(false);
          return;
        }
      } catch (fetchErr) {
        console.warn('Network or endpoint fetch error in regenerate-headlines:', fetchErr);
        setError('समाचार प्राप्त करने या AI सेवा से संपर्क करने में समस्या आई है। कृपया पुनः प्रयास करें।');
        setIsRegenerating(false);
        return;
      }

      let rawNew: string[] = [];
      if (data && data.success && Array.isArray(data.headlineOptions) && data.headlineOptions.length > 0) {
        rawNew = data.headlineOptions.map((h: string) => cleanHeadlineText(h)).filter(Boolean);
      } else if (data && data.success && Array.isArray(data.headlines) && data.headlines.length > 0) {
        rawNew = data.headlines.map((h: string) => cleanHeadlineText(h)).filter(Boolean);
      } else if (data && data.success && Array.isArray(data.options) && data.options.length > 0) {
        rawNew = data.options.map((h: string) => cleanHeadlineText(h)).filter(Boolean);
      }

      const sourceTitle = cleanHeadlineText(activeCtx.title || result?.headline || card.headline || 'ताज़ा समाचार');
      const sourceText = activeCtx.articleText || inputText || result?.summary || card.summary || '';
      const sourceLoc = cleanLocationField(activeCtx.location || result?.location || card.location || '');
      const articleSentences = (sourceText || sourceTitle)
        .split(/[।\n]+|\.\s+/)
        .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
        .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));

      // Deduplicate against existing headlines (strict 0.88 threshold so distinct angles of the same story are preserved)
      const uniqueRawNew = rawNew.filter(
        (candidate) =>
          !existingHeadlines.some(
            (existing) => existing === candidate || calculateHeadlineSimilarity(existing, candidate) >= 0.88
          )
      );

      const effectiveSourcePublisherNames = Array.from(
        new Set(
          [
            ...(Array.isArray(data?.sourcePublisherNames) ? data.sourcePublisherNames : []),
            ...(Array.isArray(result?.sourcePublisherNames) ? result.sourcePublisherNames : []),
            ...(Array.isArray(card.sourcePublisherNames) ? card.sourcePublisherNames : []),
            data?.publisherName || result?.publisherName || card.publisherName || '',
          ]
            .flat()
            .map((v: any) => String(v || '').trim())
            .filter(Boolean)
        )
      );

      // Build exactly `missingCount` fresh unique options; fill any shortfall strictly avoiding `existingHeadlines`
      const fittedNew: string[] = [];
      for (const cand of uniqueRawNew) {
        if (fittedNew.length >= missingCount) break;
        if (
          !fittedNew.some((f) => f === cand || calculateHeadlineSimilarity(f, cand) >= 0.88) &&
          !existingHeadlines.some((ex) => ex === cand || calculateHeadlineSimilarity(ex, cand) >= 0.88)
        ) {
          fittedNew.push(cand);
        }
      }
      if (fittedNew.length < missingCount) {
        const localBatch = fitHeadlinesTo5TierRanges(
          rawNew,
          articleSentences,
          sourceTitle,
          sourceLoc,
          effectiveSourcePublisherNames
        );
        for (const alt of localBatch) {
          if (fittedNew.length >= missingCount) break;
          if (
            alt &&
            !fittedNew.some((f) => f === alt || calculateHeadlineSimilarity(f, alt) >= 0.88) &&
            !existingHeadlines.some((ex) => ex === alt || calculateHeadlineSimilarity(ex, alt) >= 0.88)
          ) {
            fittedNew.push(alt);
          }
        }
      }

      if (fittedNew.length > 0) {
        const preservedState = preserveHeadlineStateOnRegeneration({
          existingHeadlines,
          newHeadlines: fittedNew,
          selectedHeadline: card.headline || (result && result.headline),
          selectedFormattedHeadline: card.formattedHeadline || (result && result.formattedHeadline),
          selectedIndex: selectedHeadlineIndex,
        });

        setHeadlineOptions(preservedState.combinedHeadlines);
        setSelectedHeadlineIndex(preservedState.preservedIndex);

        const updatedResult: AIAnalysisResult | null = result
          ? {
              ...result,
              headline: preservedState.preservedHeadline,
              formattedHeadline: preservedState.preservedFormattedHeadline,
              headlineOptions: preservedState.combinedHeadlines,
              regenerationUsed: preservedState.isMaxReached,
              regeneratedHeadlines: fittedNew,
              sourcePublisherNames: effectiveSourcePublisherNames,
              headlineValidation: data?.headlineValidation || result?.headlineValidation,
              canonicalContext: (data && data.canonicalContext) || activeCtx,
            }
          : null;
        setResult(updatedResult);
        if (data && data.actualProvider) {
          setActiveGeneratedProvider(data.actualProvider);
        }
        onChange({
          headline: preservedState.preservedHeadline,
          formattedHeadline: preservedState.preservedFormattedHeadline,
          headlineOptions: preservedState.combinedHeadlines,
          sourcePublisherNames: effectiveSourcePublisherNames,
          publisherName: data?.publisherName || result?.publisherName || card.publisherName,
          headlineValidation: data?.headlineValidation || result?.headlineValidation,
          regenerationUsed: preservedState.isMaxReached,
          regeneratedHeadlines: fittedNew,
        });

        window.dispatchEvent(
          new CustomEvent('ai_tools_state_synced', {
            detail: {
              result: updatedResult,
              headlineOptions: preservedState.combinedHeadlines,
              selectedHeadlineIndex: preservedState.preservedIndex,
              canonicalContext: (data && data.canonicalContext) || activeCtx,
              activeGeneratedProvider: (data && data.actualProvider) || activeGeneratedProvider || aiProvider,
              error: null,
            },
          })
        );

        if (data && data.remainingCoins !== undefined) {
          setWalletBalance(data.remainingCoins);
          window.dispatchEvent(new CustomEvent('ai_news_wallet_updated', { detail: { coinBalance: data.remainingCoins } }));
          window.dispatchEvent(new CustomEvent('wallet_balance_updated', { detail: { coinBalance: data.remainingCoins } }));
        }

        const totalAvailableCount = preservedState.combinedHeadlines.length;
        setRegenSuccessMsg(`✓ ${fittedNew.length} नए संतुलित हेडलाइन विकल्प सफलतापूर्वक जोड़े गए! कुल ${totalAvailableCount} विकल्प उपलब्ध हैं।`);
        setTimeout(() => setRegenSuccessMsg(null), 4000);
      } else {
        setError('हेडलाइन्स के नए विकल्प तैयार नहीं हो सके। कृपया पुनः प्रयास करें।');
      }
    } catch (err: any) {
      setError(err?.message || 'समाचार प्राप्त करने या AI सेवा से संपर्क करने में समस्या आई है। कृपया पुनः प्रयास करें।');
    } finally {
      setIsRegenerating(false);
    }
  };

  // Generate AI Photo based on headline
  const handleGenerateAiPhoto = async () => {
    if (!result?.headline) return;
    if (!ensureAiAccessAllowed()) return;
    setGeneratingAiPhoto(true);
    try {
      const res = await fetch(getApiUrl('/api/generate-ai-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          headline: result.headline,
          customPrompt: aiPhotoPrompt.trim() || undefined,
          aspectRatio: card.aspectRatio || '4:5',
          aiProvider,
        }),
      });
      let data: any = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await res.json().catch(() => null);
      } else {
        const rawText = await res.text().catch(() => '');
        try { data = JSON.parse(rawText); } catch { data = null; }
      }
      if (data && data.success && data.imageUrl) {
        setGeneratedAiImageUrl(data.imageUrl);
      }
    } catch {
      // ignore
    } finally {
      setGeneratingAiPhoto(false);
    }
  };

  // Apply to Card and go to Step 3
  const handleApplyToCard = () => {
    if (!result) return;

    let finalMainImage = card.images.main;
    if (generatedAiImageUrl) {
      finalMainImage = generatedAiImageUrl;
    } else if (useWebsitePhoto && result.pickedImages?.main) {
      finalMainImage = result.pickedImages.main;
    }

    const updates: Partial<NewsCardData> = {
      headline: result.headline,
      formattedHeadline: result.formattedHeadline || result.headline,
      highlightWords: result.highlightWords || [],
      location: result.location || card.location,
      summary: result.summary || card.summary,
      images: {
        ...card.images,
        main: finalMainImage,
        second: result.pickedImages?.second || card.images.second,
      },
      showAiGenerated: !!generatedAiImageUrl || !!result.isAiGeneratedPhoto,
    };

    onChange(updates);
    onNextStep();
  };

  return (
    <div className="space-y-3 relative">

      {/* AI Card Official Information Banner */}
      <div className="bg-blue-950/40 border border-blue-800/60 rounded-xl p-3 flex items-start gap-2.5 text-blue-200">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <span className="font-black text-amber-400">AI कार्ड: </span>
          <span>AI कार्ड आपके न्यूज चैनल के लिए सौ प्रतिशत सटीक अनुपात में ग्राफिक तैयार करके देता है। (ग्राफिक साइज: <strong>4:5</strong>)</span>
        </div>
      </div>

      {/* AI Model (Gemini vs ChatGPT) & Cloud Setting Header */}
      <div className="flex items-center justify-between bg-neutral-950 p-2 sm:p-2.5 rounded-xl border border-neutral-800 gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-neutral-400">AI मॉडल:</span>
          <div className="inline-flex items-center bg-neutral-900 p-0.5 rounded-lg border border-neutral-700/80">
            <button
              type="button"
              onClick={() => {
                setAiProvider('gemini');
                setError(null);
              }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                aiProvider === 'gemini'
                  ? 'bg-yellow-400 text-neutral-950 shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>Gemini AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canUseOpenAi) {
                  setError('यह सुविधा केवल पात्र Pro या VIP-Dash उपयोगकर्ताओं के लिए उपलब्ध है।');
                  return;
                }
                setAiProvider('openai');
                setError(null);
              }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                aiProvider === 'openai'
                  ? 'bg-emerald-500 text-neutral-950 shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
              title={canUseOpenAi ? 'चैट जीपीटी (OpenAI)' : 'यह सुविधा केवल पात्र Pro या VIP-Dash उपयोगकर्ताओं के लिए उपलब्ध है।'}
            >
              <Bot className="w-3 h-3" />
              <span>चैट जीपीटी (OpenAI)</span>
              {!canUseOpenAi && <span className="text-[9px] bg-neutral-800 text-amber-300 px-1 py-0.5 rounded font-mono ml-0.5">🔒 Pro/VIP</span>}
            </button>
          </div>

          {/* Dedicated ChatGPT generation action button when ChatGPT is active and authorized */}
          {aiProvider === 'openai' && canUseOpenAi && (
            <button
              type="button"
              onClick={() => handleGenerateWithProvider('openai')}
              disabled={loading}
              className="px-3 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-lg shadow flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer animate-in fade-in"
              title="ChatGPT से ग्राफिक, हेडलाइन और कैप्शन तैयार करें"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>ChatGPT विश्लेषण कर रहा है...</span>
                </>
              ) : (
                <>
                  <Bot className="w-3.5 h-3.5 text-emerald-200" />
                  <span>ChatGPT से ग्राफिक, हेडलाइन और कैप्शन तैयार करें</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeGeneratedProvider && (
            <div className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-neutral-300">
              {activeGeneratedProvider === 'openai' ? (
                <span className="text-emerald-400 flex items-center gap-1 font-bold"><Bot className="w-2.5 h-2.5" /> सक्रिय AI: ChatGPT</span>
              ) : (
                <span className="text-yellow-400 flex items-center gap-1 font-bold"><Zap className="w-2.5 h-2.5" /> सक्रिय AI: Gemini AI</span>
              )}
            </div>
          )}

          {isAdminOrSuperAdmin && onOpenCloudSettings && (
            <button
              type="button"
              onClick={onOpenCloudSettings}
              className="flex items-center gap-1 text-[11px] font-bold text-blue-400 hover:text-blue-300 bg-blue-950/40 hover:bg-blue-900/50 border border-blue-800/80 px-2 py-1 rounded-lg transition-all cursor-pointer"
              title="क्लाउड, ChatGPT API व कस्टम डोमेन सेटिंग्स"
            >
              <Server className="w-3 h-3" />
              <span className="hidden sm:inline">क्लाउड/API</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. Automated Home-to-AI Workflow Loading Screen: Hides Box 1, Box 2, pasted URL, generation buttons, and stale headlines */}
      {isAutomatedEntry && (loading || (Boolean(autoFillNews?.autoTrigger) && !result)) && (
        <div className="bg-gradient-to-b from-slate-900 to-neutral-950 border border-amber-500/40 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-2xl animate-in fade-in my-2">
          <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-amber-500/20 animate-ping" />
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center shadow-inner">
              <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
            </div>
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-sm sm:text-base font-bold text-amber-200 leading-relaxed font-['Noto_Sans_Devanagari']">
              कृपया प्रतीक्षा करें, समाचार सामग्री का विश्लेषण कर पाँच संतुलित और प्रकाशित करने योग्य हेडलाइन तैयार की जा रही हैं।
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-slate-400 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>AI न्यूज़ मेकर संपादकीय विश्लेषण • 5 संतुलित हेडलाइन विकल्प</span>
          </div>
        </div>
      )}

      {/* 2. Automated Workflow Error Screen (if fetch fails before result) */}
      {isAutomatedEntry && !loading && error && !result && !isManualInputMode && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (autoFillNews) {
                  triggerProcessDirectly(autoFillNews.url || linkUrl, autoFillNews.fullNews || autoFillNews.summary || inputText, autoFillNews);
                } else {
                  handleProcess();
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>पुनः प्रयास करें</span>
            </button>
            <button
              type="button"
              onClick={() => setIsManualInputMode(true)}
              className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs cursor-pointer"
            >
              मैन्युअल इनपुट खोलें
            </button>
          </div>
        </div>
      )}

      {/* 3. Automated Entry Top Bar (when result is present) */}
      {isAutomatedEntry && !loading && result && (
        <div className="flex items-center justify-between text-xs px-3 py-2 bg-neutral-900/80 rounded-xl border border-neutral-800">
          <div className="flex items-center gap-1.5 text-amber-300 font-medium text-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>होम फ़ीड से लोड की गई खबर</span>
          </div>
          <span className="text-[10px] text-amber-400 font-bold bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
            ऑटोमैटिक मोड
          </span>
        </div>
      )}

      {/* 4. Normal / Manual Input Workflow (Visible ONLY when NOT automated) */}
      {!isAutomatedEntry && !loading && (
        <div className="space-y-3">

          {/* Tab Selector: Two Clear Action Boxes (Module 3) */}
          <div className="grid grid-cols-2 gap-2 bg-neutral-950 p-1.5 rounded-xl border border-neutral-800">
            <button
              type="button"
              disabled={loading || isRegenerating}
              onClick={() => {
                setActiveTab('link');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-black transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                activeTab === 'link'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>लिंक से खबर बनाएं</span>
            </button>

            <button
              type="button"
              disabled={loading || isRegenerating}
              onClick={() => {
                setActiveTab('command');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-black transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                activeTab === 'command'
                  ? 'bg-yellow-400 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>कच्ची खबर / वॉइस कमांड से खबर बनाएं</span>
            </button>
          </div>

          {/* Input Section */}
          <div className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3.5 sm:p-4 space-y-3">
            {activeTab === 'link' ? (
              /* बॉक्स 1: Link Input with Automatic Photo Extraction & Plan-Based Access Control */
              <div className="space-y-2">
                {!canUseUrlGeneration && (
                  <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-500/60 text-amber-200 text-xs font-bold flex items-start gap-2.5 shadow-inner">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>यह सुविधा केवल Advanced, Pro और VIP प्लान के लिए उपलब्ध है। URL से AI हेडलाइन बनाने के लिए अपना प्लान अपग्रेड करें।</span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                    <LinkIcon className="w-3.5 h-3.5 text-blue-400" />
                    <span>वेबसाइट का न्यूज़ लिंक (URL) डालें:</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loading || isRegenerating || !canUseUrlGeneration}
                      onClick={handlePasteClipboardToLink}
                      className="text-[11px] font-bold text-blue-300 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="क्लिपबोर्ड से लिंक पेस्ट करें"
                    >
                      <Clipboard className="w-3 h-3" />
                      <span>पेस्ट करें</span>
                    </button>
                    {linkUrl && (
                      <button
                        type="button"
                        disabled={loading || isRegenerating || !canUseUrlGeneration}
                        onClick={() => setLinkUrl('')}
                        className="text-neutral-500 hover:text-red-400 p-0.5 rounded disabled:opacity-50"
                        title="साफ़ करें"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="url"
                  disabled={loading || isRegenerating || !canUseUrlGeneration}
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setError(null);
                  }}
                  placeholder="समाचार का URL यहाँ दर्ज करें"
                  className="w-full bg-neutral-900 border border-neutral-700 focus:border-blue-400 rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <p className="text-[11px] text-neutral-400 leading-snug">
                  💡 लिंक से सीधे ताजा समाचार, मुख्य शीर्षक और प्रेस फोटो पढ़कर आपके कार्ड के लिए 5 विकल्प देता है।
                </p>
              </div>
            ) : (
              /* बॉक्स 2: Raw Script & Voice Command Input */
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-yellow-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-yellow-400" />
                    <span>कच्चा समाचार / व्हाट्सएप प्रेस नोट / वॉइस कमांड से खबर बनाएं:</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <VoiceInputButton
                      onTranscript={(transcript) => {
                        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
                        setError(null);
                      }}
                      title="बोलकर समाचार विवरण दर्ज करें"
                    />
                    <button
                      type="button"
                      disabled={loading || isRegenerating}
                      onClick={handlePasteClipboardToInput}
                      className="text-[11px] font-bold text-yellow-300 bg-yellow-400/20 hover:bg-yellow-400/30 border border-yellow-400/40 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="क्लिपबोर्ड से टेक्स्ट पेस्ट करें"
                    >
                      <Clipboard className="w-3 h-3" />
                      <span>पेस्ट करें</span>
                    </button>
                    {inputText && (
                      <button
                        type="button"
                        disabled={loading || isRegenerating}
                        onClick={() => setInputText('')}
                        className="text-neutral-500 hover:text-red-400 p-0.5 rounded disabled:opacity-50"
                        title="साफ़ करें"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={4}
                  disabled={loading || isRegenerating}
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    setError(null);
                  }}
                  placeholder="व्हाट्सएप मैसेज, प्रेस नोट, या अपनी कच्ची खबर यहाँ पेस्ट करें... उदा: शहडोल में छात्राओं ने कॉलेज सुविधाओं को लेकर पैदल मार्च निकाला।"
                  className="w-full bg-neutral-900 border border-neutral-700 focus:border-yellow-400 rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none font-['Noto_Sans_Devanagari'] leading-relaxed transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <p className="text-[11px] text-neutral-400 leading-snug">
                  💡 व्हाट्सएप मैसेज या प्रेस नोट डालने पर AI स्वतः 2-3 लाइन की आकर्षक हेडलाइन तैयार करेगा।
                </p>
              </div>
            )}

            {/* Optional Custom Instructions / Prompt Box Toggle */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPromptBox(!showPromptBox)}
                className="text-[11px] font-bold text-neutral-400 hover:text-yellow-400 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{showPromptBox ? '▼' : '▶'} AI को विशेष निर्देश दें (वैकल्पिक)</span>
              </button>

              {showPromptBox && (
                <div className="mt-2 p-2.5 bg-neutral-900 rounded-lg border border-neutral-800 space-y-1 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-neutral-400">AI को विशेष निर्देश दें:</span>
                    <VoiceInputButton
                      onTranscript={(transcript) => {
                        setCustomPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
                      }}
                      title="बोलकर निर्देश दर्ज करें"
                    />
                  </div>
                  <input
                    type="text"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="उदा. मुख्य नेता पर फोकस करें, हेडलाइन शॉर्ट रखें..."
                    className="w-full bg-neutral-950 border border-neutral-700/80 rounded px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-yellow-400 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Action Button: Generate */}
            <button
              type="button"
              onClick={() => handleProcess()}
              disabled={loading || (activeTab === 'link' && !canUseUrlGeneration)}
              className={`w-full py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
                activeTab === 'link' ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white'
                  : 'bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-neutral-950'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI खबर का विश्लेषण कर रहा है...</span>
                </>
              ) : activeTab === 'link' ? (
                <>
                  <LinkIcon className="w-4 h-4" />
                  <span>🔗 {aiProvider === 'openai' ? 'ChatGPT से लिंक द्वारा AI हेडलाइन बनाएं' : 'लिंक से AI हेडलाइन बनाएं'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>✨ {aiProvider === 'openai' ? 'ChatGPT से रॉ न्यूज़ द्वारा AI हेडलाइन बनाएं' : 'रॉ न्यूज़ से AI हेडलाइन बनाएं'}</span>
                </>
              )}
            </button>

            {/* Error message in manual mode */}
            {error && (
              <div className="p-3 rounded-lg bg-red-900/40 border border-red-800 text-red-200 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleProcess()}
                  className="px-2 py-0.5 rounded bg-red-800 text-white font-bold text-[10px] shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>पुनः प्रयास</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Workflow Loading Indicator */}
      {!isAutomatedEntry && loading && (
        <div className="bg-neutral-950 border border-blue-500/50 rounded-xl p-5 text-center space-y-3 animate-in fade-in">
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
          <h4 className="text-sm font-black text-white">
            {aiProvider === 'openai' ? 'ChatGPT द्वारा 5 संतुलित AI हेडलाइन तैयार हो रही हैं...' : 'खबर से 5 संतुलित AI हेडलाइन तैयार हो रही हैं...'}
          </h4>
          <p className="text-xs text-slate-400">कृपया प्रतीक्षा करें, समाचार सामग्री का विश्लेषण कर 5 संतुलित और प्रकाशित करने योग्य हेडलाइन तैयार की जा रही हैं।</p>
        </div>
      )}

      {/* Result Section (Inline) */}
      {result && (
        <div className="bg-neutral-950 border-2 border-yellow-400/60 rounded-xl p-3.5 sm:p-4 space-y-3 animate-in fade-in shadow-xl">
          {/* Success banner confirming headline and photo ready + caption copied */}
          <div className="p-2.5 bg-emerald-950/80 border border-emerald-500/50 rounded-lg text-emerald-300 text-xs flex items-center justify-between gap-2 shadow">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="leading-tight">
                <strong>हेडलाइन, स्थान व फोटो कार्ड में सेट हो गए हैं!</strong> सोशल मीडिया कैप्शन क्लिपबोर्ड में कॉपी हो चुका है।
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded text-[10px] shrink-0 flex items-center gap-1 cursor-pointer transition-colors shadow"
              title="सोशल मीडिया कैप्शन कॉपी करें"
            >
              <Clipboard className="w-3 h-3" />
              <span>{captionCopied ? 'कॉपी हुआ!' : 'कैप्शन कॉपी'}</span>
            </button>
          </div>

          {(() => {
            const userRole = isAdminOrSuperAdmin ? 'admin' : (currentUser?.role || '').toLowerCase();
            const rawTier = isAdminOrSuperAdmin ? 'admin' : (userPlan || currentUser?.tier || 'basic').toLowerCase().trim();
            const regenCost = getRegenCoinCostForPlan(rawTier, userRole);
            const isMaxHeadlinesReached = headlineOptions.filter((h) => h && h.trim().length > 0).length >= MAX_HEADLINES_PER_ARTICLE;

            return (
              <div className="flex items-center justify-between pb-2 border-b border-neutral-800 gap-2 flex-wrap">
                <span className="text-xs font-black text-yellow-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-green-400" />
                  <span>{`${Math.min(headlineOptions.length, 10)} / 10 विकल्प उपलब्ध`}</span>
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleRegenerateHeadlines}
                    disabled={isRegenerating || loading || isMaxHeadlinesReached}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer ${
                      isMaxHeadlinesReached
                        ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                        : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black'
                    }`}
                    title={isMaxHeadlinesReached ? 'अधिकतम 10 हेडलाइन्स तैयार हैं' : 'पाँच नई हेडलाइन बनाएं'}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                    <span>
                      {isRegenerating
                        ? 'नई हेडलाइन्स बन रही हैं...'
                        : 'पाँच नई हेडलाइन बनाएं'}
                    </span>
                  </button>
                  {Boolean((result?.location || card.location)?.trim()) && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-800 font-bold">
                      📍 {(result?.location || card.location)?.trim()}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {error && (
            <div className="p-2.5 rounded-xl bg-red-950/80 border border-red-800 text-red-200 text-xs flex items-center justify-between gap-2 animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            </div>
          )}

          {regenSuccessMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{regenSuccessMsg}</span>
            </div>
          )}

          {/* Part 2 & Part 3: Clean Headline Options UI (Only विकल्प 1..5 / 6..10, 5-tier 80-200 chars) */}
          {headlineOptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-neutral-300 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-yellow-400"></span>
                  <span>
                    {headlineOptions.length > 5
                      ? `तैयार संतुलित AI हेडलाइन्स (कुल ${headlineOptions.length} विकल्प - कोई एक चुनें):`
                      : 'तैयार 5 संतुलित AI हेडलाइन विकल्प (रेडियो बटन से चुनें):'}
                  </span>
                </span>
              </div>
              <div className="space-y-1.5" role="radiogroup" aria-label="हेडलाइन विकल्प">
                {headlineOptions.slice(0, 10).map((opt, idx) => {
                  const isSelected = selectedHeadlineIndex === idx;
                  const displayText = isSelected && result?.headline ? result.headline : opt;
                  const cleanDisplay = displayText.replace(/\[\/?(?:yellow|highlight)\]/g, '').trim();
                  const wordCount = cleanDisplay.split(/\s+/).filter(Boolean).length;
                  const charCount = countCharacters(cleanDisplay);
                  const tierRule = FIVE_HEADLINE_TIERS[idx % 5];
                  const isCompliant = charCount >= tierRule.min && charCount <= tierRule.max;
                  const isRegeneratedOption = idx >= 5;

                  return (
                    <div
                      key={idx}
                      onClick={() => handleSelectHeadline(opt, idx)}
                      className={`p-2.5 rounded-xl border text-xs sm:text-sm font-bold font-['Noto_Sans_Devanagari'] cursor-pointer transition-all flex flex-col gap-1.5 ${
                        isSelected
                          ? 'bg-yellow-400/15 border-yellow-400 text-yellow-300 shadow-md ring-1 ring-yellow-400/40'
                          : isRegeneratedOption
                          ? 'bg-neutral-900/90 border-amber-900/40 text-neutral-300 hover:border-amber-700/60 hover:text-white'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="headline_selection_radio"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleSelectHeadline(opt, idx);
                            }}
                            className="w-4 h-4 accent-yellow-400 cursor-pointer shrink-0"
                          />
                          <span className="text-[11px] font-black text-yellow-400 tracking-wide">
                            {`विकल्प ${idx + 1}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-neutral-400 font-mono bg-neutral-950/80 px-2 py-0.5 rounded border border-neutral-800 flex items-center gap-1">
                            <span className="text-amber-300 font-bold">{wordCount} शब्द</span>
                            <span className="text-neutral-600">•</span>
                            <span className={isCompliant ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                              {charCount} अक्षर (लक्ष्य: {tierRule.min}–{tierRule.max})
                            </span>
                          </span>
                          {isSelected && (
                            <div className="flex items-center gap-1 text-[10px] text-yellow-400 font-bold shrink-0">
                              <Check className="w-3.5 h-3.5 text-yellow-400" />
                              <span className="hidden sm:inline">सक्रिय</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="leading-snug text-neutral-200 pl-2 sm:pl-6 break-words">
                        {displayText}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Headline Direct Edit Box with Live Dynamic Word and Character Counter (Max 200 chars) */}
          <div className="space-y-1 bg-neutral-900/90 p-2.5 rounded-lg border border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-neutral-400 font-bold">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>हेडलाइन संपादित करें (Edit text):</span>
                <span className="text-[10px] text-yellow-400 font-mono bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800 flex items-center gap-1">
                  <span className="text-amber-300 font-bold">
                    {(result.headline || '')
                      .replace(/\[\/?(?:yellow|highlight)\]/g, '')
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length} शब्द
                  </span>
                  <span className="text-neutral-600">|</span>
                  <span>{countCharacters((result.headline || '').replace(/\[\/?(?:yellow|highlight)\]/g, ''))} / 200 अक्षर</span>
                </span>
              </div>
              <VoiceInputButton
                onTranscript={(transcript) => {
                  setResult((prev) => {
                    const newText = (prev?.headline ? `${prev.headline} ${transcript}` : transcript).slice(0, 320);
                    onChange({ headline: newText, formattedHeadline: newText });
                    return prev
                      ? {
                          ...prev,
                          headline: newText,
                          formattedHeadline: newText,
                        }
                      : null;
                  });
                }}
                title="बोलकर हेडलाइन संपादित करें"
              />
            </div>
            <textarea
              rows={2}
              maxLength={320}
              value={result.headline}
              onChange={(e) => {
                const rawVal = e.target.value.slice(0, 320);
                const val = rawVal.replace(/मध्यप्रदेश/g, 'मध्य प्रदेश').replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश');
                setResult((prev) => (prev ? { ...prev, headline: val, formattedHeadline: val } : null));
                onChange({ headline: val, formattedHeadline: val });
              }}
              onBlur={(e) => {
                const val = e.target.value.replace(/मध्यप्रदेश/g, 'मध्य प्रदेश').replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश').replace(/[।\.\!\?]+$/g, '').trim();
                setResult((prev) => (prev ? { ...prev, headline: val, formattedHeadline: val } : null));
                onChange({ headline: val, formattedHeadline: val });
              }}
              className="w-full bg-neutral-950 border border-neutral-700 rounded p-2 text-white font-extrabold text-xs sm:text-sm font-['Noto_Sans_Devanagari'] focus:border-yellow-400 focus:outline-none leading-relaxed"
            />
            {/* Live Editorial Validation Warning Banner */}
            {(() => {
              const currentHeadline = (result.headline || '').replace(/\[\/?(?:yellow|highlight)\]/g, '').trim();
              if (!currentHeadline) return null;
              const pubList = [
                ...(result.sourcePublisherNames || []),
                ...(card.sourcePublisherNames || []),
                result.publisherName || card.publisherName || ''
              ].filter(Boolean);
              const valRes = validateGeneralHeadline(currentHeadline, pubList, 200);
              if (valRes.valid) return null;
              return (
                <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-start gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <span className="font-bold text-amber-200">संपादकीय गुणवत्ता चेतावनी (Editorial Warning):</span>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-neutral-300">
                      {valRes.errors.map((err, errIdx) => (
                        <li key={errIdx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })()}
          </div>



          {/* AI Generated Social Media Caption with 3 Style Switchers (Hidden in automated entry - available in Step 7) */}
          {!isAutomatedEntry && (
          <div className="p-3 bg-neutral-900/90 rounded-xl border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-xs font-bold text-neutral-200">
                  सोशल मीडिया कैप्शन:
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCaption}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm ${
                  captionCopied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-blue-600 hover:bg-blue-500 text-white active:scale-95'
                }`}
                title="सोशल मीडिया कैप्शन कॉपी करें"
              >
                {captionCopied ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
                <span>{captionCopied ? 'कैप्शन कॉपी हो गया!' : 'कैप्शन कॉपी'}</span>
              </button>
            </div>

            {/* 3 Caption Style Buttons */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-950 rounded-lg border border-neutral-800">
              <button
                type="button"
                onClick={() => handleSwitchCaptionStyle('detailed')}
                className={`py-1.5 px-1 rounded-md text-[11px] font-bold transition-all cursor-pointer text-center ${
                  captionStyle === 'detailed'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                विस्तृत
              </button>
              <button
                type="button"
                onClick={() => handleSwitchCaptionStyle('bullets')}
                className={`py-1.5 px-1 rounded-md text-[11px] font-bold transition-all cursor-pointer text-center ${
                  captionStyle === 'bullets'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                बुलेट पॉइंट्स
              </button>
              <button
                type="button"
                onClick={() => handleSwitchCaptionStyle('short')}
                className={`py-1.5 px-1 rounded-md text-[11px] font-bold transition-all cursor-pointer text-center ${
                  captionStyle === 'short'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                संक्षिप्त
              </button>
            </div>

            <textarea
              rows={5}
              value={result.summary || card.summary || ''}
              onChange={(e) => {
                const val = e.target.value;
                setResult((prev) => (prev ? { ...prev, summary: val } : null));
                onChange({ summary: val });
              }}
              placeholder="कैप्शन विवरण यहाँ आएगा..."
              className="w-full bg-neutral-950 border border-neutral-700/80 rounded-lg p-2.5 text-xs text-neutral-200 focus:border-blue-400 focus:outline-none font-['Noto_Sans_Devanagari'] leading-relaxed"
            />

            <div className="flex items-center justify-between text-[11px] text-neutral-400">
              {getActiveCaptionUsername(card, currentUser) ? (
                <span className="leading-tight font-medium text-emerald-400/90">
                  इस कैप्शन में आपका यूजरनेम शामिल है।
                </span>
              ) : null}
              {captionCopied && (
                <span className="text-emerald-400 font-bold animate-in fade-in">
                  ✓ कैप्शन कॉपी हो गया
                </span>
              )}
            </div>
          </div>
          )}

          {/* Website Photo Picked (if URL mode) */}
          {result.pickedImages?.main && (
            <div className="p-2.5 bg-neutral-900 rounded-lg border border-neutral-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                  <span>वेबसाइट से प्राप्त फोटो:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !useWebsitePhoto;
                    setUseWebsitePhoto(nextVal);
                    if (nextVal) {
                      const photoToRestore = result?.pickedImages?.main || (card as any).extractedArticlePhotos?.[0] || '';
                      if (photoToRestore) {
                        onChange({
                          images: {
                            ...card.images,
                            main: photoToRestore,
                          },
                        });
                      }
                    } else {
                      onChange({
                        images: {
                          ...card.images,
                          main: '',
                        },
                      });
                    }
                  }}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded border cursor-pointer ${
                    useWebsitePhoto
                      ? 'bg-green-600/30 text-green-300 border-green-500'
                      : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                  }`}
                >
                  {useWebsitePhoto ? 'फोटो शामिल करें (ON)' : 'हटाएं (OFF)'}
                </button>
              </div>
              {useWebsitePhoto && (
                <div className="flex items-center gap-2.5">
                  <img
                    src={result.pickedImages.main}
                    alt="Article"
                    className="w-16 h-12 object-cover rounded border border-neutral-700 shadow"
                  />
                  <span className="text-[11px] text-neutral-400 leading-tight">
                    यह फोटो आपके कार्ड के बैकग्राउंड में स्वतः सेट हो जाएगी।
                  </span>
                </div>
              )}
            </div>
          )}

          {/* AI Photo Generation Section with ON/OFF Control (Hidden in automated entry) */}
          {!isAutomatedEntry && (
          <div className="p-3 bg-neutral-900/90 rounded-lg border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>AI फोटो जनरेटर (AI Generated Photo):</span>
              </span>
              {generatedAiImageUrl && (
                <button
                  type="button"
                  onClick={() => setGeneratedAiImageUrl(null)}
                  className="px-2 py-0.5 text-[11px] font-bold rounded border border-neutral-700 bg-neutral-800 text-neutral-300 hover:text-red-400 cursor-pointer"
                >
                  हटाएं (OFF)
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>कैसी AI फोटो बनाना चाहते हैं? (ऐच्छिक प्रॉम्प्ट):</span>
                <VoiceInputButton
                  onTranscript={(transcript) => {
                    setAiPhotoPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
                  }}
                  title="बोलकर फोटो प्रॉम्प्ट बताएं"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={aiPhotoPrompt}
                  onChange={(e) => setAiPhotoPrompt(e.target.value)}
                  placeholder="उदा. संसद भवन के बाहर प्रेस कॉन्फ्रेंस, जलभराव..."
                  className="flex-1 bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-yellow-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiPhoto}
                  disabled={generatingAiPhoto || !result.headline}
                  className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-neutral-950 font-bold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {generatingAiPhoto ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>बन रही है...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{generatedAiImageUrl ? 'दूसरी फोटो बनाएं' : '✨ AI फोटो बनाएं'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {generatedAiImageUrl && (
              <div className="flex items-center gap-3 p-2 bg-neutral-950 rounded border border-amber-500/40">
                <img
                  src={generatedAiImageUrl}
                  alt="AI Generated"
                  className="w-16 h-16 object-cover rounded border border-neutral-700"
                />
                <div className="flex-1 text-[11px] text-neutral-300">
                  <span className="text-amber-400 font-bold">✅ AI फोटो तैयार है!</span>
                  <p className="text-neutral-400 text-[10px] mt-0.5">
                    यह फोटो कार्ड में मुख्य तस्वीर के रूप में उपयोग की जाएगी।
                  </p>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Admin Pre-Publish Editorial Action per Section 1.1 */}
          {isAdminOrSuperAdmin && (
            <div className="p-3.5 bg-gradient-to-r from-emerald-950/70 via-slate-900 to-amber-950/60 border-2 border-emerald-500/60 rounded-xl space-y-2.5 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-300 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>संपादकीय प्री-पब्लिश डेस्क (Admin Pre-Publish Desk)</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40">
                  एडमिन अधिकार
                </span>
              </div>

              <p className="text-[11px] text-neutral-300 leading-relaxed">
                इस खबर की 5 हेडलाइन्स, कैप्शन और फोटो को स्वीकृत करके "प्री-पब्लिश" करें ताकि सामान्य यूज़र्स बिना अतिरिक्त AI कॉल के इसे तुरंत उपयोग कर सकें।
              </p>

              {prePublishMsg && (
                <div className="p-2 rounded-lg bg-emerald-950 border border-emerald-500 text-emerald-200 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{prePublishMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handlePrePublishEditorial}
                disabled={isPrePublishing}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-98 transition cursor-pointer disabled:opacity-50"
              >
                {isPrePublishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>प्री-पब्लिश हो रहा है...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                    <span>🚀 प्री-पब्लिश करें (Pre-Publish to All Users)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Primary Action Button: Apply and Go to Step 3 (Hidden in automated entry - auto-applied) */}
          {!isAutomatedEntry && (
          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={handleApplyToCard}
              className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-neutral-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-[0.99] transition-all whitespace-nowrap"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>कार्ड में लागू करें और आगे बढ़ें ➔</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentAbortControllerRef.current) {
                  currentAbortControllerRef.current.abort();
                  currentAbortControllerRef.current = null;
                }
                isExecutingRef.current = false;
                isResetRef.current = true;
                setLoading(false);
                setLinkUrl('');
                setInputText('');
                setCustomPrompt('');
                setResult(null);
                setHeadlineOptions([]);
                setSelectedHeadlineIndex(0);
                setGeneratedAiImageUrl(null);
                setError(null);
                setAiPhotoPrompt('');
                lastTriggerPayloadRef.current = '';
                try {
                  localStorage.removeItem('ai_tools_raw_url');
                  localStorage.removeItem('ai_tools_raw_news');
                  localStorage.removeItem('selected_raw_news_id');
                  localStorage.removeItem('ai_tools_generated_headlines');
                  localStorage.removeItem('studio_autofill_news_item');
                  localStorage.removeItem('studio_active_news_photos');
                } catch {}
                window.dispatchEvent(new CustomEvent('ai_news_studio_reset_request'));
              }}
              className="w-full py-2 text-neutral-400 hover:text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>नया लिंक या खबर डालने के लिए रीसेट करें</span>
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
};
