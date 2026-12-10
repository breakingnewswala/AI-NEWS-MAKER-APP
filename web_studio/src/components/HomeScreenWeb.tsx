import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { cleanNewsDescription } from '../lib/newsDescriptionCleaner';
import { SearchableDistrictSelect } from './SearchableDistrictSelect';
import {
  Sparkles,
  Flame,
  Share2,
  Volume2,
  Clock,
  Radio,
  PlusCircle,
  Eye,
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  FolderTree,
  Search,
  FileText,
  TrendingUp,
  Megaphone,
  VolumeX,
  Palette,
  Layers,
  Mic,
  Video,
  PenTool,
  Newspaper,
  Star,
  Edit,
  Trash2,
  CheckSquare,
  Square,
  X,
  Save,
  RefreshCw,
  Lock,
  Sliders,
  Upload,
  Image as ImageIcon,
  ArrowUp,
  ArrowDown,
  Smartphone,
  Download,
  Flag,
  ExternalLink,
  BarChart3,
  Coins,
  Gift,
  Film,
  Unlock,
  CheckCircle2,
  Loader2,
  Zap,
  MessageSquare,
  MessageCircle,
  Bell,
  AlertCircle,
  Heart,
  MapPin,
} from 'lucide-react';
import { fetchUserFavorites, toggleUserFavorite, getUserFavoritesLocal } from '../lib/userFavoritesManager';
import { scheduleNewsReminder, cancelNewsReminder, getUserRemindersLocal, UserReminderItem } from '../lib/reminderManager';
import { NewsFeedPost, filterActiveNews, isRealHindiNews, isPostMatchingAssignedCategory, isManualRawNewsPost, THREE_DAYS_MS } from '../data/newsFeedData';
import type { CardLayout } from '../types';
import { BUILTIN_RIBBONS } from '../lib/ribbonPresets';
import { fetchAssetLibraries, AssetLibraryItem } from '../lib/dynamicFramesManager';
import { compressImageFile } from '../lib/autoImageCompressor';
import { getAllIndianStates, getDistrictsForState, inferStateFromDistrict } from '../data/indianStatesDistricts';
const WhatsAppNotificationCenterModal = React.lazy(() => import('./WhatsAppNotificationCenterModal').then((m) => ({ default: m.WhatsAppNotificationCenterModal })));
const WebNotificationModal = React.lazy(() => import('./WebNotificationModal').then((m) => ({ default: m.WebNotificationModal })));
const SocialMediaStoryModal = React.lazy(() => import('./SocialMediaStoryModal').then((m) => ({ default: m.SocialMediaStoryModal })));
const CashfreePaymentModal = React.lazy(() => import('./CashfreePaymentModal').then((m) => ({ default: m.CashfreePaymentModal })));
const NewsDetailModal = React.lazy(() => import('./NewsDetailModal').then((m) => ({ default: m.NewsDetailModal })));
import { addNotification } from '../lib/notificationManager';
import {
  isEffectiveAdmin,
  isUserMasterAdmin,
  isEffectiveSuperAdmin,
  getUserSubscription,
  fetchUserDailyDownloadStatus,
  getCachedUserDailyDownloadStatus,
  sanitizeDailyDownloadStatus,
  isUserActionAllowed,
  UserDailyDownloadStatus,
} from '../lib/userPlanManager';
import { isNewsGraphicCreated } from '../lib/newsGraphicTracker';
import { FeaturePromotionCard, PromoLayoutRatio } from './FeaturePromotionCard';
import { ReporterUser } from './LoginModal';
import { getApiUrl, getAuthHeaders, ensureAuthToken, getAuthToken, getAdminAuthHeaders, getAdminAuthHeadersAsync } from '../lib/apiConfig';
import { showAppNotification, showAppSuccess, showAppError, showAppWarning, showAppConfirm } from '../lib/notificationService';
import {
  getActiveRssNewsPosts,
  getAllSyncedRssNewsPosts,
  getApprovedRssIds,
  getSavedNewsChannels,
  approveRssPost,
  isRssPostApproved,
  syncAndMigrateLocalApprovals,
  syncAllSourcesLive,
} from '../lib/rssSourceManager';
import { fetchRemoteRestrictedChannels, RestrictedChannel } from '../lib/restrictedChannelsManager';
import { getActiveCategories, getSubCategoriesForCategory, CategoryItem } from '../lib/categoryManager';
import { resolveDistrictsForState } from '../lib/indiaStatesDistricts';

const GRAPHIC_PACK_20_7D_PLAN: any = {
  id: 'GRAPHIC_PACK_20_7D',
  planKey: 'GRAPHIC_PACK_20_7D',
  nameHi: '₹99 में 20 अतिरिक्त ग्राफिक',
  price: '₹99',
  priceNum: 99,
  period: '7 दिन वैधता',
  description: '20 अतिरिक्त ग्राफिक डाउनलोड (7 दिन तक वैध)',
  features: [
    '20 अतिरिक्त ग्राफिक डाउनलोड',
    '7 दिनों की वैधता',
    'दैनिक कोटा समाप्त होने के बाद उपयोग',
    'वर्तमान सब्सक्रिप्शन अप्रभावित',
  ],
};

// Social Media Brand Icons for Story Feature (Part H)
export const FacebookIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="104" fill="#1877F2"/>
    <path d="M372 256h-66v196h-82V256h-42v-70h42v-46c0-56 34.5-86 84-86 23.8 0 44.5 1.8 50.5 2.6v58.5h-34.6c-27.2 0-32.5 12.9-32.5 31.9V186h65.8l-9.2 70z" fill="#FFFFFF"/>
  </svg>
);

export const InstagramIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 512 512">
    <defs>
      <radialGradient id="ig-rad-home" cx="15%" cy="100%" r="105%">
        <stop offset="0%" stopColor="#FFDC80"/>
        <stop offset="10%" stopColor="#FCAF45"/>
        <stop offset="45%" stopColor="#F77737"/>
        <stop offset="60%" stopColor="#F56040"/>
        <stop offset="75%" stopColor="#FD1D1D"/>
        <stop offset="90%" stopColor="#E1306C"/>
      </radialGradient>
      <radialGradient id="ig-rad2-home" cx="0%" cy="100%" r="140%">
        <stop offset="35%" stopColor="#C13584" stopOpacity="0"/>
        <stop offset="70%" stopColor="#833AB4" stopOpacity="0.8"/>
        <stop offset="100%" stopColor="#405DE6" stopOpacity="1"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" rx="115" fill="url(#ig-rad-home)"/>
    <rect width="512" height="512" rx="115" fill="url(#ig-rad2-home)"/>
    <rect x="96" y="96" width="320" height="320" rx="80" fill="none" stroke="#FFFFFF" strokeWidth="32"/>
    <circle cx="256" cy="256" r="76" fill="none" stroke="#FFFFFF" strokeWidth="32"/>
    <circle cx="348" cy="164" r="20" fill="#FFFFFF"/>
  </svg>
);

export const WhatsAppIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 512 512">
    <circle cx="256" cy="256" r="256" fill="#25D366"/>
    <path d="M256.1 92C165.5 92 92 165.5 92 256.1c0 31.6 8.9 61.1 24.5 86.3L92 420l80.2-24.1c24.2 14.2 52.4 22.4 83.9 22.4 90.6 0 164.1-73.5 164.1-164.1S346.7 92 256.1 92zm95.4 233.1c-4 11.2-23.2 21.6-32.3 22.9-8.4 1.2-19.1 1.7-61.9-15.6-51.5-20.9-84.6-73.4-87.2-76.9-2.5-3.5-20.8-27.7-20.8-52.8 0-25.1 13.1-37.4 17.7-42.5 4.6-5.1 10-6.4 13.4-6.4s6.7.3 9.6.5c3.1.2 7.3-.8 11.4 9.1 4.2 10.2 14.4 35.1 15.6 37.6 1.3 2.5 2.1 5.5.5 8.7-1.7 3.3-2.5 5.3-5 8.3-2.5 2.9-5.3 6.6-7.6 8.8-2.5 2.5-5.1 5.3-2.2 10.3 2.9 5 13 21.4 27.9 34.6 19.2 17.1 35.4 22.4 40.4 24.9 5.1 2.5 8 2.1 11-1.3 2.9-3.4 12.6-14.7 16-19.8 3.4-5.1 6.7-4.2 11.3-2.5 4.6 1.7 29.1 13.7 34.1 16.2 5 2.5 8.4 3.8 9.6 5.9 1.3 2 1.3 11.8-2.7 23z" fill="#FFFFFF"/>
  </svg>
);

// Central HTML entity decoder for RSS and feed content (resolves &#039;, &quot;, &amp;, hex, numeric & strips \uFFFD replacement diamonds)
export function decodeHtmlEntities(str?: string): string {
  if (!str) return '';
  let res = str;
  // Handle double-encoded entities (e.g. &amp;#039;)
  res = res.replace(/&amp;(#?[a-zA-Z0-9]+;)/g, '&$1');
  res = res
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&hellip;/g, '…')
    .replace(/&#x([0-9a-fA-F]{1,6});/gi, (_match, hexStr) => {
      try {
        const code = parseInt(hexStr, 16);
        return String.fromCodePoint(code);
      } catch {
        return '';
      }
    })
    .replace(/&#([0-9]{1,7});/gi, (_match, numStr) => {
      try {
        const num = parseInt(numStr, 10);
        return String.fromCodePoint(num);
      } catch {
        return '';
      }
    })
    .replace(/\uFFFD+/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return res;
}

// Category visual differentiation helper: professional, subtle color coding per category
export function getCategoryVisualTheme(category?: string, categoryName?: string) {
  const cat = (category || categoryName || '').toLowerCase();

  if (cat.includes('देश') || cat.includes('nation') || cat.includes('india')) {
    return {
      cardBorder: 'border-blue-500/35 hover:border-blue-400/80',
      badgeBg: 'bg-blue-950/85 text-blue-300 border border-blue-500/40',
      accentDot: 'bg-blue-400',
    };
  }
  if (cat.includes('राज्य') || cat.includes('state') || cat.includes('regional')) {
    return {
      cardBorder: 'border-emerald-500/35 hover:border-emerald-400/80',
      badgeBg: 'bg-emerald-950/85 text-emerald-300 border border-emerald-500/40',
      accentDot: 'bg-emerald-400',
    };
  }
  if (cat.includes('अपराध') || cat.includes('crime') || cat.includes('police')) {
    return {
      cardBorder: 'border-rose-500/35 hover:border-rose-400/80',
      badgeBg: 'bg-rose-950/85 text-rose-300 border border-rose-500/40',
      accentDot: 'bg-rose-400',
    };
  }
  if (cat.includes('राजनीति') || cat.includes('politic') || cat.includes('election')) {
    return {
      cardBorder: 'border-purple-500/35 hover:border-purple-400/80',
      badgeBg: 'bg-purple-950/85 text-purple-300 border border-purple-500/40',
      accentDot: 'bg-purple-400',
    };
  }
  if (cat.includes('व्यापार') || cat.includes('business') || cat.includes('market') || cat.includes('economy')) {
    return {
      cardBorder: 'border-amber-500/35 hover:border-amber-400/80',
      badgeBg: 'bg-amber-950/85 text-amber-300 border border-amber-500/40',
      accentDot: 'bg-amber-400',
    };
  }
  if (cat.includes('खेल') || cat.includes('sport') || cat.includes('cricket')) {
    return {
      cardBorder: 'border-orange-500/35 hover:border-orange-400/80',
      badgeBg: 'bg-orange-950/85 text-orange-300 border border-orange-500/40',
      accentDot: 'bg-orange-400',
    };
  }
  if (cat.includes('मनोरंजन') || cat.includes('entertain') || cat.includes('cinema') || cat.includes('bollywood')) {
    return {
      cardBorder: 'border-fuchsia-500/35 hover:border-fuchsia-400/80',
      badgeBg: 'bg-fuchsia-950/85 text-fuchsia-300 border border-fuchsia-500/40',
      accentDot: 'bg-fuchsia-400',
    };
  }
  // Default (tech, weather, international, etc.)
  return {
    cardBorder: 'border-teal-500/35 hover:border-teal-400/80',
    badgeBg: 'bg-teal-950/85 text-teal-300 border border-teal-500/40',
    accentDot: 'bg-teal-400',
  };
}

// Strip technical source tags (RSS, Web, RSS Feed, Web Source) universally from Home Feed & decode HTML entities
export function cleanViewerHeadline(rawTitle: string): string {
  if (!rawTitle) return '';
  const decoded = decodeHtmlEntities(rawTitle);
  return decoded
    .replace(/^(RSS\s*\|\s*|Web\s*\|\s*|RSS\s*:\s*|Web\s*:\s*|\[RSS\]\s*|\[Web\]\s*|RSS Feed\s*\|\s*|Web Source\s*\|\s*)/i, '')
    .replace(/\uFFFD+/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}

export function cleanViewerChannel(rawChannel: string): string {
  if (!rawChannel) return 'न्यूज़ डेस्क';
  return rawChannel
    .replace(/^(RSS\s*\|\s*|Web\s*\|\s*|RSS\s*:\s*|Web\s*:\s*|\[RSS\]\s*|\[Web\]\s*|RSS Feed\s*\|\s*|Web Source\s*\|\s*)/i, '')
    .replace(/\b(RSS Feed|Web Source|RSS|Web)\b/gi, '')
    .trim() || 'न्यूज़ डेस्क';
}

export function formatDynamicTime(timestamp?: number, fallback?: string): string {
  if (!timestamp || timestamp <= 0) return fallback || 'अभी';
  const diff = Date.now() - timestamp;
  if (diff < 0 || diff < 60000) return 'अभी';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} मिनट पहले`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} घंटे पहले`;
  const days = Math.floor(hours / 24);
  return `${days} दिन पहले`;
}

export function cleanUserFacingFullContent(text?: string): string {
  if (!text) return '';
  return text
    .replace(/(?:^|\n)\s*(?:स्रोतः?|स्रोत|Source\s*:?|Courtesy\s*:?|साभार\s*:?)[^\n]*/gi, '')
    .replace(/https?:\/\/[^\s]+/gi, '')
    .trim();
}

export type FeedStatus = 'loading' | 'verified' | 'empty' | 'error';

interface HomeScreenWebProps {
  posts: NewsFeedPost[];
  feedStatus?: FeedStatus;
  onRetryNews?: () => void;
  currentUser?: ReporterUser | null;
  onOpenStudioWithNews: (post: NewsFeedPost) => void;
  onOpenAddPostModal: () => void;
  onToggleHighlightNews?: (postId: string) => void;
  onEditNews?: (post: NewsFeedPost) => void;
  onDeleteNews?: (postId: string) => void;
  onRefreshLiveNews?: () => void;
  isSyncingNews?: boolean;
  onOpenAdminLogin?: () => void;
  onNavigateToTab?: (tab: any, meta?: any) => void;
}

export const HomeScreenWeb: React.FC<HomeScreenWebProps> = ({
  posts,
  feedStatus = 'verified',
  onRetryNews,
  currentUser,
  onOpenStudioWithNews,
  onOpenAddPostModal,
  onToggleHighlightNews,
  onEditNews,
  onDeleteNews,
  onRefreshLiveNews,
  isSyncingNews = false,
  onOpenAdminLogin,
  onNavigateToTab,
}) => {
  // User location for local news personalization (Part 18)
  const userDistrict = useMemo(() => {
    const raw = (currentUser?.district || '').trim();
    if (raw && raw !== 'सेंट्रल डेस्क / भोपाल' && raw !== 'डिजिटल डेस्क' && raw !== 'हेडक्वार्टर सेंट्रल डेस्क') {
      return raw;
    }
    try {
      const saved = localStorage.getItem('user_channel_profile') || localStorage.getItem('user_profile_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        const d = (parsed.district || parsed.location || '').trim();
        if (d && d !== 'सेंट्रल डेस्क / भोपाल' && d !== 'डिजिटल डेस्क' && d !== 'हेडक्वार्टर सेंट्रल डेस्क') return d;
      }
    } catch {}
    return '';
  }, [currentUser]);

  const userState = useMemo(() => {
    if (currentUser?.state) return currentUser.state.trim();
    try {
      const saved = localStorage.getItem('user_channel_profile') || localStorage.getItem('user_profile_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.state) return parsed.state.trim();
      }
    } catch {}
    if (userDistrict) {
      return inferStateFromDistrict(userDistrict) || '';
    }
    return '';
  }, [currentUser, userDistrict]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('');
  const [visibleFeedLimit, setVisibleFeedLimit] = useState<number>(30);

  const resolveStateDistricts = (catIdOrName?: string): string[] => {
    const raw = String(catIdOrName || '').trim();
    if (!raw || raw === 'all' || raw === 'favorites' || raw === 'local_alerts') return [];
    const sortMpDistricts = (list: string[]): string[] => {
      if (!raw.includes('मध्य प्रदेश') && !raw.includes('मध्यप्रदेश')) return list;
      const priority = ['भोपाल', 'ग्वालियर', 'इंदौर', 'जबलपुर'];
      const pSet = new Set(priority);
      const top = priority.filter((p) => list.includes(p));
      const rest = list.filter((d) => !pSet.has(d)).sort((a, b) => a.localeCompare(b, 'hi'));
      return [...top, ...rest];
    };
    const dynamicSubs = getSubCategoriesForCategory(raw);
    if (dynamicSubs.length > 0) return sortMpDistricts(dynamicSubs);
    const indiaDists = resolveDistrictsForState(raw);
    if (indiaDists.length > 0) return sortMpDistricts(indiaDists);
    const clean = raw.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim();
    const states = getAllIndianStates();
    const matched = states.find((st) => st === clean || clean.includes(st) || st.includes(clean))
      || (clean.includes('मध्य प्रदेश') || clean.includes('छत्तीसगढ़') ? 'मध्य प्रदेश' : '');
    return matched ? sortMpDistricts(getDistrictsForState(matched)) : [];
  };
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speakingPostId, setSpeakingPostId] = useState<string | null>(null);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [isNewsAnalyticsOpen, setIsNewsAnalyticsOpen] = useState<boolean>(false);
  const [newsAnalyticsData, setNewsAnalyticsData] = useState<any>(null);
  const [videoQuotaStatus, setVideoQuotaStatus] = useState<{
    unlimited?: boolean;
    limit?: number;
    usedToday?: number;
    remainingToday?: number;
    displayLimit?: string;
  } | null>(null);
  const [dailyQuotaStatus, setDailyQuotaStatus] = useState<UserDailyDownloadStatus | null>(() => {
    const cached = getCachedUserDailyDownloadStatus();
    if (cached) return cached;
    const sub = getUserSubscription();
    const limit = (sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive)
      ? 99
      : (sub.planKey === 'PRO' || sub.tier === 'professional')
        ? 50
        : sub.planKey === 'ADVANCE'
          ? 25
          : 10;
    return {
      success: true,
      plan: sub.tier,
      maxAllowed: limit,
      dailyQuota: limit,
      downloadsToday: 0,
      remainingToday: limit,
      remainingDownloads: limit,
      isExhausted: false,
      unlimited: false,
      dateStr: new Date().toISOString().slice(0, 10),
    };
  });

  const effectiveRemainingQuota: number | 'असीमित' = dailyQuotaStatus?.unlimited
    ? 'असीमित'
    : (dailyQuotaStatus?.remainingToday !== undefined
        ? dailyQuotaStatus.remainingToday
        : ((getUserSubscription().planKey === 'VIP DESK' || getUserSubscription().tier === 'ultra' || getUserSubscription().isTrialActive)
            ? 99
            : (getUserSubscription().planKey === 'PRO' || getUserSubscription().tier === 'professional')
              ? 50
              : getUserSubscription().planKey === 'ADVANCE'
                ? 25
                : 10));

  const [selectedStoryPost, setSelectedStoryPost] = useState<NewsFeedPost | null>(null);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState<boolean>(false);

  // User Favorites & Reminders (Components 6 & 7)
  const [userFavorites, setUserFavorites] = useState<Set<string>>(() => new Set(getUserFavoritesLocal(currentUser?.email)));
  const [activeReminders, setActiveReminders] = useState<UserReminderItem[]>(() => getUserRemindersLocal(currentUser?.email));
  const [activeReminderPortal, setActiveReminderPortal] = useState<{ post: NewsFeedPost; x: number; y: number } | null>(null);

  // Module 10: 3-Day Feed Retention Master Admin State
  const [retentionConfig, setRetentionConfig] = useState<{ enabled: boolean; durationHours: number }>({ enabled: true, durationHours: 72 });
  useEffect(() => {
    fetch(getApiUrl('/api/home-feed-retention'))
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.enabled === 'boolean') {
          setRetentionConfig({ enabled: data.enabled, durationHours: data.durationHours || 72 });
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleRetention = async () => {
    const next = !retentionConfig.enabled;
    try {
      const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
      const token = getAuthToken();
      const res = await fetch(getApiUrl('/api/admin/home-feed-retention'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.ok) {
        setRetentionConfig((prev) => ({ ...prev, enabled: next }));
        showAppSuccess(`3 दिन ऑटो डिलीट: ${next ? 'सक्रिय' : 'निष्क्रिय'}`);
      }
    } catch (e) {
      console.warn('Failed to toggle retention:', e);
    }
  };

  // Priority 3: PWA Install Prompt state (One-time, dismissible, hidden if installed or native APK)
  const [isPwaDismissed, setIsPwaDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('ai_news_pwa_install_dismissed') === 'true';
    } catch {
      return false;
    }
  });

  const isAppInstalled = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
      const isAndroidApk = Boolean((window as any).AndroidBridge || window.location.hostname === 'appassets.androidplatform.net');
      const isPersistedInstalled = localStorage.getItem('ai_news_pwa_installed') === 'true';
      return isStandalone || isAndroidApk || isPersistedInstalled;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    const handleAppInstalled = () => {
      try {
        localStorage.setItem('ai_news_pwa_installed', 'true');
        setIsPwaDismissed(true);
      } catch {}
    };
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => window.removeEventListener('appinstalled', handleAppInstalled);
  }, []);

  // Overdue / Due Reminders Queue & Centered Modal Dialog
  const [dueReminderQueue, setDueReminderQueue] = useState<UserReminderItem[]>([]);
  const [currentDueReminder, setCurrentDueReminder] = useState<UserReminderItem | null>(null);

  // News Detail Popup Modal (Phase 15) - Declared at top of state hooks to prevent TDZ
  const [detailModalPost, setDetailModalPost] = useState<NewsFeedPost | null>(null);

  // Cashfree Modal Plan for Graphic Pack (Component 8)
  const [cashfreeModalPlan, setCashfreeModalPlan] = useState<any>(null);

  // Local Alerts Preferences (Requirement 9)
  const [localAlertPrefs, setLocalAlertPrefs] = useState<{ categories?: string[]; topics?: string[]; district?: string; state?: string } | null>(null);
  const [isLocalAlertModalOpen, setIsLocalAlertModalOpen] = useState<boolean>(false);
  const [localAlertTopicInput, setLocalAlertTopicInput] = useState<string>('');

  // Sync favorites & reminders & local alerts preferences on user change or mount
  useEffect(() => {
    fetchUserFavorites(currentUser?.email).then((favs) => {
      setUserFavorites(new Set(favs));
    });
    setActiveReminders(getUserRemindersLocal(currentUser?.email));

    if (currentUser?.email) {
      fetch(`/api/user-local-alerts-preferences?email=${encodeURIComponent(currentUser.email)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d && d.success && d.preferences) {
            setLocalAlertPrefs(d.preferences);
          }
        })
        .catch(() => {});
    }
  }, [currentUser?.email]);

  // Periodic checker for Due Reminders
  useEffect(() => {
    const checkDueReminders = () => {
      const reminders = getUserRemindersLocal(currentUser?.email);
      const now = Date.now();
      const due = reminders.filter((r) => r.status === 'pending' && r.dueAt <= now);
      if (due.length > 0) {
        setDueReminderQueue((prev) => {
          const existingIds = new Set([
            ...prev.map((i) => i.id),
            ...(currentDueReminder ? [currentDueReminder.id] : []),
          ]);
          const newItems = due.filter((d) => !existingIds.has(d.id));
          return newItems.length > 0 ? [...prev, ...newItems] : prev;
        });
      }
    };

    checkDueReminders();
    const interval = setInterval(checkDueReminders, 5000);
    return () => clearInterval(interval);
  }, [currentUser?.email, currentDueReminder]);

  // Sequential queue processor for Due Reminders
  useEffect(() => {
    if (!currentDueReminder && dueReminderQueue.length > 0) {
      setCurrentDueReminder(dueReminderQueue[0]);
      setDueReminderQueue((prev) => prev.slice(1));
    }
  }, [currentDueReminder, dueReminderQueue]);

  // Click outside / scroll listener to close reminder portal
  useEffect(() => {
    if (!activeReminderPortal) return;
    const handleClose = () => setActiveReminderPortal(null);
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [activeReminderPortal]);

  const handleSaveLocalAlertPrefs = async (newPrefs: any) => {
    setLocalAlertPrefs(newPrefs);
    if (currentUser?.email) {
      try {
        await fetch(getApiUrl('/api/user-local-alerts-preferences'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: currentUser.email, ...newPrefs }),
        });
        showAppSuccess('📍 लोकल अलर्ट प्राथमिकताएं सुरक्षित हो गईं');
      } catch {}
    }
  };

  const handleToggleFavorite = async (postId: string) => {
    const res = await toggleUserFavorite(postId, currentUser?.email);
    setUserFavorites(new Set(res.favorites));
  };

  const handleSetReminder = async (post: NewsFeedPost, minutes: number) => {
    await scheduleNewsReminder(post.id, post.title, minutes, currentUser?.email);
    setActiveReminders(getUserRemindersLocal(currentUser?.email));
    setActiveReminderPortal(null);
  };

  const handleCancelReminder = async (postId: string) => {
    await cancelNewsReminder(postId, currentUser?.email);
    setActiveReminders(getUserRemindersLocal(currentUser?.email));
    setActiveReminderPortal(null);
  };

  const renderCardActions = (post: NewsFeedPost) => {
    const isFav = userFavorites.has(post.id);
    const hasReminder = activeReminders.some((r) => r.newsId === post.id);

    return (
      <div className="relative flex items-center gap-1.5 z-20" onClick={(e) => e.stopPropagation()}>
        {/* Favorite Heart Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleFavorite(post.id);
          }}
          className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
            isFav
              ? 'bg-red-600 text-white shadow-red-600/40'
              : 'bg-black/85 hover:bg-black text-white hover:text-red-400 border border-white/40'
          }`}
          title={isFav ? 'पसंदीदा से हटाएं' : 'पसंदीदा में जोड़ें (खबर पसंद करें)'}
        >
          <Heart className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${isFav ? 'fill-white text-white' : 'text-white'}`} />
        </button>

        {/* Reminder Clock Button (Triggers Non-Clipped Portal) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (activeReminderPortal?.post.id === post.id) {
              setActiveReminderPortal(null);
              return;
            }
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const menuWidth = 180;
            let left = rect.right - menuWidth;
            if (left < 10) left = 10;
            if (left + menuWidth > window.innerWidth - 10) {
              left = window.innerWidth - menuWidth - 10;
            }
            let top = rect.bottom + 6;
            if (top + 220 > window.innerHeight) {
              top = Math.max(10, rect.top - 220);
            }
            setActiveReminderPortal({ post, x: left, y: top });
          }}
          className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
            hasReminder
              ? 'bg-amber-500 text-slate-950 font-black shadow-amber-500/40'
              : 'bg-black/85 hover:bg-black text-white hover:text-amber-400 border border-white/40'
          }`}
          title={hasReminder ? 'रिमाइंडर सक्रिय है' : 'रिमाइंडर सेट करें'}
        >
          <Clock className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${hasReminder ? 'text-slate-950 font-bold' : 'text-white'}`} />
        </button>
      </div>
    );
  };

  // Wallet Coin Balance for Authenticated Users (Real-time sync)
  const [walletCoins, setWalletCoins] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('ai_news_user_wallet_coins');
      return saved ? parseInt(saved, 10) : null;
    } catch {
      return null;
    }
  });

  // Persistent impressions tracking to avoid re-firing impressions on every feed update
  const seenImpressionsRef = useRef<Set<string>>(new Set());

  // Viewport Dwell Observer for Qualifying Impressions (1.5s dwell threshold)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    const seenImpressions = seenImpressionsRef.current;
    const dwellTimers = new Map<string, any>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const newsId = entry.target.getAttribute('data-news-id');
          if (!newsId) return;

          if (entry.isIntersecting) {
            if (!seenImpressions.has(newsId) && !dwellTimers.has(newsId)) {
              const timer = setTimeout(() => {
                seenImpressions.add(newsId);
                dwellTimers.delete(newsId);
                try {
                  fetch(getApiUrl('/api/analytics/track'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      id: newsId,
                      type: 'news',
                      event: 'impression',
                    }),
                  }).catch(() => {});
                } catch {}
              }, 1500);
              dwellTimers.set(newsId, timer);
            }
          } else {
            if (dwellTimers.has(newsId)) {
              clearTimeout(dwellTimers.get(newsId));
              dwellTimers.delete(newsId);
            }
          }
        });
      },
      { threshold: 0.5 }
    );

    const cards = document.querySelectorAll('[data-news-id]');
    cards.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      dwellTimers.forEach((t) => clearTimeout(t));
      dwellTimers.clear();
    };
  }, [posts, selectedCategory, categorySearchQuery]);

  useEffect(() => {
    const email = (currentUser?.email || '').toLowerCase().trim();
    const userId = (currentUser?.userId || (currentUser as any)?.uid || email).trim();
    if (!email && !userId) return;

    const fetchBalance = () => {
      fetch(getApiUrl(`/api/user/wallet?email=${encodeURIComponent(email)}&userId=${encodeURIComponent(userId)}`))
        .then((res) => res.json())
        .then((data) => {
          if (data?.success && data?.wallet) {
            const bal = typeof data.wallet.coinBalance === 'number'
              ? data.wallet.coinBalance
              : (typeof data.wallet.balance === 'number' ? data.wallet.balance : 0);
            setWalletCoins(bal);
            try {
              localStorage.setItem('ai_news_user_wallet_coins', String(bal));
            } catch {}
          }
        })
        .catch(() => {});
    };

    fetchBalance();
    const handleWalletUpdated = (e: any) => {
      const b = typeof e?.detail?.coinBalance === 'number'
        ? e.detail.coinBalance
        : (typeof e?.detail?.balance === 'number' ? e.detail.balance : null);
      if (b !== null) {
        setWalletCoins(b);
      } else {
        fetchBalance();
      }
    };
    window.addEventListener('ai_news_wallet_updated', handleWalletUpdated);
    window.addEventListener('wallet_balance_updated', handleWalletUpdated);
    window.addEventListener('storage', fetchBalance);
    return () => {
      window.removeEventListener('ai_news_wallet_updated', handleWalletUpdated);
      window.removeEventListener('wallet_balance_updated', handleWalletUpdated);
      window.removeEventListener('storage', fetchBalance);
    };
  }, [currentUser?.email]);

  // Part 6: Controlled auto-refresh every 3 minutes when page is active, tab is visible, and online
  useEffect(() => {
    if (!onRefreshLiveNews) return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isSyncingNews) {
        onRefreshLiveNews();
      }
    }, 180000);
    return () => clearInterval(interval);
  }, [onRefreshLiveNews, isSyncingNews]);

  useEffect(() => {
    const handleRefetch = () => {
      fetchUserDailyDownloadStatus(currentUser?.email).then(setDailyQuotaStatus).catch(() => {});
    };
    handleRefetch();
    const handleQuotaUpdate = (e: any) => {
      if (e?.detail) setDailyQuotaStatus(e.detail);
    };
    const handleDownloadEvent = () => {
      handleRefetch();
    };
    window.addEventListener('ai_news_download_status_updated', handleQuotaUpdate);
    window.addEventListener('ai_news_bonus_graphic_downloaded', handleDownloadEvent);
    window.addEventListener('focus', handleRefetch);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') handleRefetch();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('ai_news_download_status_updated', handleQuotaUpdate);
      window.removeEventListener('ai_news_bonus_graphic_downloaded', handleDownloadEvent);
      window.removeEventListener('focus', handleRefetch);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser?.email]);

  // User Report Modal State (Part M)
  const [reportingPost, setReportingPost] = useState<NewsFeedPost | null>(null);
  const [reportReason, setReportReason] = useState<string>('खबर गलत है');
  const [reportDetails, setReportDetails] = useState<string>('');
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false);
  const [reportFeedback, setReportFeedback] = useState<string>('');

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPost || isSubmittingReport) return;
    if (reportReason === 'अन्य समस्या' && !reportDetails.trim()) {
      setReportFeedback('⚠️ कृपया "अन्य समस्या" के लिए विवरण दर्ज करें।');
      return;
    }
    setIsSubmittingReport(true);
    try {
      const payload = {
        reportType: 'news',
        targetId: reportingPost.id,
        targetTitle: reportingPost.title,
        reportReason,
        message: reportReason === 'अन्य समस्या' ? reportDetails.trim() : (reportDetails.trim() ? `${reportReason}: ${reportDetails.trim()}` : reportReason),
        userId: currentUser?.email || 'guest',
        userName: currentUser?.name || 'न्यूज़ पाठक',
        userEmail: currentUser?.email || '',
      };
      const res = await fetch(getApiUrl('/api/support/requests'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setReportFeedback('✅ आपकी रिपोर्ट दर्ज हो गई है। धन्यवाद!');
        setTimeout(() => {
          setReportingPost(null);
          setReportFeedback('');
          setReportDetails('');
        }, 1800);
      } else {
        setReportFeedback('❌ रिपोर्ट सबमिट करने में विफल। पुनः प्रयास करें।');
      }
    } catch {
      setReportFeedback('❌ नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Admin moderation states (Active only when authenticated Admin is in Continue as Admin mode)
  const canModerate = isEffectiveAdmin(currentUser);
  const [isAutoSyncingRss, setIsAutoSyncingRss] = useState(false);
  const lastClientRssSyncRef = useRef<number>(0);

  const triggerAdminRssSync = async (isManual: boolean = false) => {
    if (!canModerate || isAutoSyncingRss) return;
    setIsAutoSyncingRss(true);
    try {
      const res = await syncAllSourcesLive();
      lastClientRssSyncRef.current = Date.now();
      if (onRetryNews) onRetryNews();
      if (isManual) {
        if (res.success) {
          showAppSuccess(
            res.totalNewItems && res.totalNewItems > 0
              ? `✅ RSS सिंक पूर्ण! ${res.totalNewItems} नई खबरें होम फ़ीड में प्राप्त हुईं।`
              : '✅ सभी RSS स्रोत सिंक हो चुके हैं (फ़ीड अप-टू-डेट है)।'
          );
        } else {
          showAppError(res.error || 'RSS सिंक में समस्या आई।');
        }
      }
    } catch {
      if (isManual) showAppError('RSS सिंक करने में नेटवर्क त्रुटि हुई।');
    } finally {
      setIsAutoSyncingRss(false);
    }
  };

  useEffect(() => {
    if (!canModerate) return;
    const TEN_MIN_MS = 10 * 60 * 1000;
    const checkAndSyncIfDue = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (Date.now() - lastClientRssSyncRef.current >= TEN_MIN_MS) {
        triggerAdminRssSync(false);
      }
    };
    const interval = setInterval(checkAndSyncIfDue, TEN_MIN_MS);
    return () => clearInterval(interval);
  }, [canModerate]);

  const [selectedNewsIds, setSelectedNewsIds] = useState<string[]>([]);
  const [editingPost, setEditingPost] = useState<NewsFeedPost | null>(null);
  const [isGeneratingEditorial, setIsGeneratingEditorial] = useState<boolean>(false);
  const [editorialError, setEditorialError] = useState<string | null>(null);
  const [editorialSuccess, setEditorialSuccess] = useState<string | null>(null);

  // Dedicated Open News Editor function per Part 1.3: Loads all approved and saved content without loss
  const openNewsEditModal = async (post: NewsFeedPost) => {
    const rawHeadlines = (post.approvedHeadlines && post.approvedHeadlines.length > 0)
      ? post.approvedHeadlines
      : (post.headlineOptions && post.headlineOptions.length > 0)
      ? post.headlineOptions
      : [post.title];
    const initialPhotos = post.approvedPhotos && post.approvedPhotos.length > 0
      ? post.approvedPhotos
      : (Array.isArray(post.additionalPhotos) && post.additionalPhotos.length > 0
        ? post.additionalPhotos
        : (post.imageUrl ? [post.imageUrl] : []));

    const initialEditPost: NewsFeedPost = {
      ...post,
      title: decodeHtmlEntities(post.title),
      summary: decodeHtmlEntities(post.summary || ''),
      approvedHeadlines: rawHeadlines.map(h => decodeHtmlEntities(h)),
      approvedHeadline: decodeHtmlEntities(post.approvedHeadline || rawHeadlines[0] || post.title),
      approvedCaptionDetailed: decodeHtmlEntities(post.approvedCaptionDetailed || (post as any).captionDetailed || post.summary || ''),
      approvedCaptionBullets: decodeHtmlEntities(post.approvedCaptionBullets || (post as any).captionBullets || ''),
      approvedCaptionShort: decodeHtmlEntities(post.approvedCaptionShort || (post as any).captionShort || ''),
      approvedPhotos: initialPhotos,
      approvedPhotoLayout: post.approvedPhotoLayout || (initialPhotos.length >= 2 ? 'two_vertical' : 'single'),
      editorialApproved: post.editorialApproved !== undefined ? post.editorialApproved : Boolean((post as any).isApproved),
      isPrePublished: Boolean((post as any).isPrePublished),
      sourceUrl: post.sourceUrl || '',
    };

    setEditingPost(initialEditPost);
    setEditorialError(null);
    setEditorialSuccess(null);

    // Fetch persistent approved editorial database record from server to ensure 100% data completeness
    try {
      const res = await fetch(getApiUrl(`/api/editorial/approved/${encodeURIComponent(post.id)}`));
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.isApproved && json.data) {
          const ed = json.data;
          setEditingPost((prev) => {
            if (!prev || prev.id !== post.id) return prev;
            const edHeadlines = (Array.isArray(ed.headlines) && ed.headlines.length > 0)
              ? ed.headlines
              : (Array.isArray(ed.headlineOptions) && ed.headlineOptions.length > 0 ? ed.headlineOptions : prev.approvedHeadlines);
            return {
              ...prev,
              approvedHeadlines: edHeadlines.map((h: string) => decodeHtmlEntities(h)),
              approvedHeadline: decodeHtmlEntities(ed.approvedHeadline || edHeadlines[0] || prev.approvedHeadline),
              approvedCaptionDetailed: decodeHtmlEntities(ed.captionDetailed || prev.approvedCaptionDetailed),
              approvedCaptionBullets: decodeHtmlEntities(ed.captionBullets || prev.approvedCaptionBullets),
              approvedCaptionShort: decodeHtmlEntities(ed.captionShort || prev.approvedCaptionShort),
              approvedPhotos: (Array.isArray(ed.additionalPhotos) && ed.additionalPhotos.length > 0) ? ed.additionalPhotos : prev.approvedPhotos,
              sourceUrl: ed.sourceUrl || prev.sourceUrl,
              editorialApproved: true,
              isPrePublished: ed.isPrePublished !== undefined ? ed.isPrePublished : prev.isPrePublished,
            };
          });
        }
      }
    } catch (e) {
      console.warn('Could not fetch approved editorial record:', e);
    }
  };

  const handleGenerateEditorialData = async () => {
    if (!editingPost) return;
    setIsGeneratingEditorial(true);
    setEditorialError(null);
    setEditorialSuccess(null);
    try {
      const isPkgFrameMode = editingPost.newsType === 'package_frame';
      const pkgAnglePrompt = isPkgFrameMode
        ? 'पैकेज न्यूज़ के लिए इस खबर/लिंक से ठीक 3 अलग-अलग तीखी हिंदी हेडलाइन विकल्प बनाएं: (1) पहली हेडलाइन अधूरी/सस्पेंस भरी जानकारी वाली हो, (2) दूसरी हेडलाइन तंज व व्यंग्य से भरी हो, (3) तीसरी हेडलाइन सवाल उठाते हुए तीखी जानकारी वाली हो। साथ ही 2 छोटी, स्पष्ट सब-हेडलाइन भी दें।'
        : undefined;
      const res = await fetch(getApiUrl('/api/process-news-command'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          input: editingPost.sourceUrl || editingPost.summary || editingPost.title,
          linkUrl: editingPost.sourceUrl || undefined,
          customPrompt: pkgAnglePrompt,
          aiProvider: 'gemini',
          userTier: 'ultra',
          email: currentUser?.email,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.success) {
        throw new Error(data?.error || 'AI से हेडलाइन व कैप्शन तैयार करने में त्रुटि');
      }
      const aiData = data.data || {};
      const rawHeadlines: string[] = Array.isArray(aiData.headlineOptions) && aiData.headlineOptions.length >= (isPkgFrameMode ? 3 : 5)
        ? aiData.headlineOptions.slice(0, isPkgFrameMode ? 3 : 5)
        : (aiData.headline ? [aiData.headline] : [editingPost.title]);
      const targetHeadlineCount = isPkgFrameMode ? 3 : 5;
      while (rawHeadlines.length < targetHeadlineCount) {
        rawHeadlines.push(`अपडेट ${rawHeadlines.length + 1}: ${aiData.headline || editingPost.title}`);
      }
      const generatedHeadlines = rawHeadlines.map((h) => decodeHtmlEntities(h));
      const primaryH = decodeHtmlEntities(aiData.headline || generatedHeadlines[0] || editingPost.title);
      const detailedCap = decodeHtmlEntities(aiData.captionDetailed || aiData.summary || editingPost.summary || '');
      const bulletsCap = decodeHtmlEntities(aiData.captionBullets || '');
      const shortCap = decodeHtmlEntities(aiData.captionShort || '');
      const photos: string[] = [];
      if (aiData.pickedImages?.main) photos.push(aiData.pickedImages.main);
      if (aiData.pickedImages?.second) photos.push(aiData.pickedImages.second);
      if (aiData.pickedImages?.third) photos.push(aiData.pickedImages.third);
      if (photos.length === 0 && editingPost.imageUrl) photos.push(editingPost.imageUrl);
      if (Array.isArray(editingPost.additionalPhotos)) {
        editingPost.additionalPhotos.forEach((p) => {
          if (!photos.includes(p) && photos.length < 3) photos.push(p);
        });
      }
      const isTbWithDesc = editingPost.newsType === 'package_frame' || (editingPost.newsType === 'text_breaking' && (editingPost as any).textBreakingMode === 'headline_with_desc');
      let tbSubheadlines: string[] = [];
      if (isTbWithDesc) {
        try {
          const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
          const tbResp = await fetch(getApiUrl('/api/admin/raw-news-ai-parse'), {
            method: 'POST',
            headers: { ...authHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rawText: (editingPost.summary || editingPost.title || '').trim(),
              newsType: 'text_breaking',
            }),
          });
          if (tbResp.ok) {
            const tbData = await tbResp.json();
            if (Array.isArray(tbData?.subheadlines)) {
              tbSubheadlines = tbData.subheadlines.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 3);
            }
          }
        } catch {}
        if (tbSubheadlines.length < 2) {
          const fallbackPool = [
            aiData.subheadline,
            ...(detailedCap ? detailedCap.split(/[।.\n]/).map((s: string) => s.trim()).filter((s: string) => s.length > 15) : []),
            ...(bulletsCap ? bulletsCap.split(/\n/).map((s: string) => s.replace(/^[•\-\*]\s*/, '').trim()).filter((s: string) => s.length > 15) : []),
          ].filter(Boolean);
          tbSubheadlines = Array.from(new Set([...tbSubheadlines, ...fallbackPool])).slice(0, isPkgFrameMode ? 2 : 3);
        } else if (isPkgFrameMode) {
          tbSubheadlines = tbSubheadlines.slice(0, 2);
        }
      }
      setEditingPost({
        ...editingPost,
        title: primaryH,
        summary: decodeHtmlEntities(aiData.summary || detailedCap).slice(0, 320),
        approvedHeadlines: generatedHeadlines,
        approvedHeadline: primaryH,
        approvedCaptionDetailed: detailedCap,
        approvedCaptionBullets: bulletsCap,
        approvedCaptionShort: shortCap,
        ...(isTbWithDesc && tbSubheadlines.length > 0 ? {
          subheadline: tbSubheadlines[0],
          subHeadline: tbSubheadlines[0],
          subheadlines: tbSubheadlines,
        } : {}),
        ...(editingPost.newsType === 'text_breaking' ? {} : {
          approvedPhotos: photos,
          approvedPhotoLayout: photos.length >= 2 ? 'two_vertical' : 'single',
        }),
      } as any);
      setEditorialSuccess(
        isPkgFrameMode
          ? 'AI से 3 एंगल हेडलाइन (अधूरी/तंज/सवाल) व 2 सब-हेडलाइन तैयार हो गए!'
          : isTbWithDesc
          ? 'AI से 5 हेडलाइन व 3 सब-हेडलाइन तैयार हो गए! ऊपर अपडेट हो चुके हैं।'
          : editingPost.newsType === 'text_breaking'
          ? 'AI से 5 टेक्स्ट ब्रेकिंग हेडलाइन तैयार हो गए!'
          : 'AI हेडलाइन (5 विकल्प), 3 कैप्शन और फ़ोटो तैयार हो गए! ऊपर शीर्षक/विवरण अपडेट हो चुके हैं।'
      );
    } catch (err: any) {
      setEditorialError(err?.message || 'हेडलाइन व कैप्शन जनरेट करने में त्रुटि');
    } finally {
      setIsGeneratingEditorial(false);
    }
  };

  const handleApproveEditorialData = () => {
    if (!editingPost) return;
    const finalHeadlines = (editingPost.approvedHeadlines && editingPost.approvedHeadlines.length > 0)
      ? editingPost.approvedHeadlines
      : [editingPost.approvedHeadline || editingPost.title];
    while (finalHeadlines.length < 5) {
      finalHeadlines.push(`अपडेट ${finalHeadlines.length + 1}: ${editingPost.approvedHeadline || editingPost.title}`);
    }
    const approvedPost: NewsFeedPost = {
      ...editingPost,
      editorialApproved: true,
      approvedHeadline: editingPost.approvedHeadline || finalHeadlines[0] || editingPost.title,
      approvedHeadlines: finalHeadlines,
      approvedCaptionDetailed: editingPost.approvedCaptionDetailed || editingPost.summary || '',
      approvedCaptionBullets: editingPost.approvedCaptionBullets || '',
      approvedCaptionShort: editingPost.approvedCaptionShort || '',
      approvedPhotos: editingPost.approvedPhotos || (editingPost.imageUrl ? [editingPost.imageUrl] : []),
      approvedPhotoLayout: editingPost.approvedPhotoLayout || 'single',
      approvedBy: currentUser?.name || currentUser?.email || 'Master Admin',
      approvedAt: new Date().toISOString(),
    };
    setEditingPost(approvedPost);
    if (onEditNews) {
      onEditNews(approvedPost);
    }
    setEditorialSuccess('✅ संपादकीय हेडलाइन व कैप्शन स्वीकृत हो गए और सुरक्षित कर दिए गए!');
  };

  // Bonus News Intro Popup state (Part P - persisted dismissal)
  const [bonusIntroPost, setBonusIntroPost] = useState<NewsFeedPost | null>(null);

  // Dynamic Unified Categories (Single Source of Truth from CategoryManager + Saved Home Order)
  const applySavedCategoryOrder = (cats: CategoryItem[]): CategoryItem[] => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('ai_news_home_category_order_v1') : null;
      if (!raw) return cats;
      const order: string[] = JSON.parse(raw);
      if (!Array.isArray(order) || order.length === 0) return cats;
      const rank = new Map<string, number>();
      order.forEach((k, idx) => rank.set(String(k), idx));
      return [...cats].sort((a, b) => {
        const ra = rank.get(String(a.id || a.name)) ?? rank.get(String(a.name)) ?? 9999;
        const rb = rank.get(String(b.id || b.name)) ?? rank.get(String(b.name)) ?? 9999;
        return ra - rb;
      });
    } catch {
      return cats;
    }
  };

  const [feedCategories, setFeedCategories] = useState<CategoryItem[]>(() => applySavedCategoryOrder(getActiveCategories()));

  const moveHomeCategoryOrder = (catKey: string, direction: 'up' | 'down') => {
    setFeedCategories((prev) => {
      const idx = prev.findIndex((c) => (c.id || c.name) === catKey);
      if (idx < 0) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      try {
        localStorage.setItem('ai_news_home_category_order_v1', JSON.stringify(next.map((c) => c.id || c.name)));
      } catch {}
      return next;
    });
  };

  // Admin Channel & Filter States (Visible to Admin/SuperAdmin)
  const [adminFilterChannel, setAdminFilterChannel] = useState<string>('');
  const [adminPendingOnly, setAdminPendingOnly] = useState<boolean>(false);
  const [adminPublishedOnly, setAdminPublishedOnly] = useState<boolean>(false);
  const [adminBonusOnly, setAdminBonusOnly] = useState<boolean>(false);
  const [confirmRemoveHighlightPost, setConfirmRemoveHighlightPost] = useState<NewsFeedPost | null>(null);
  const [removedHighlightIds, setRemovedHighlightIds] = useState<Set<string>>(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('app_removed_highlight_news_ids_v1') : null;
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set();
  });

  // Bonus Claim Modal State (1 to 3 screenshots)
  const [bonusClaimPost, setBonusClaimPost] = useState<NewsFeedPost | null>(null);
  const [bonusClaimScreenshots, setBonusClaimScreenshots] = useState<string[]>([]);
  const [bonusClaimSubmitting, setBonusClaimSubmitting] = useState<boolean>(false);
  const [bonusClaimError, setBonusClaimError] = useState<string>('');
  const [bonusClaimSuccess, setBonusClaimSuccess] = useState<string>('');

  // Persisted claimed bonus news IDs (button turns RED and says "बोनस क्लेम किया जा चुका")
  const [claimedBonusNewsIds, setClaimedBonusNewsIds] = useState<Set<string>>(() => {
    try {
      const email = currentUser?.email || 'guest';
      const saved = localStorage.getItem(`app_claimed_bonus_news_ids_${email}`);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });

  // Unlocked monetized news posts via coins
  const [unlockedNewsIds, setUnlockedNewsIds] = useState<Set<string>>(() => {
    try {
      const email = currentUser?.email || 'guest';
      const saved = localStorage.getItem(`app_unlocked_news_ids_${email}`);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });

  const [isUnlockingPostId, setIsUnlockingPostId] = useState<string | null>(null);

  // Admin Coin Value Configuration state
  const [coinConfigPost, setCoinConfigPost] = useState<NewsFeedPost | null>(null);
  const [locationTargetPost, setLocationTargetPost] = useState<NewsFeedPost | null>(null);
  const [locationTargetState, setLocationTargetState] = useState<string>('');
  const [locationTargetDistrict, setLocationTargetDistrict] = useState<string>('');
  const [locationTargetSaving, setLocationTargetSaving] = useState<boolean>(false);

  // Special Notification Board Admin IDs (Phase 14)
  const [adminNotificationBoardIds, setAdminNotificationBoardIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch(getApiUrl('/api/notification-board-ids'), {
      headers: getAuthHeaders(),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.selectedIds)) {
          setAdminNotificationBoardIds(new Set(data.selectedIds));
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleNotificationBoard = async (postId: string) => {
    try {
      const res = await fetch(getApiUrl(`/api/admin/toggle-notification-board/${encodeURIComponent(postId)}`), {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data && Array.isArray(data.selectedIds)) {
        setAdminNotificationBoardIds(new Set(data.selectedIds));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Admin News Card Notification Modals (Phase 1)
  const [isWhatsAppCampaignOpen, setIsWhatsAppCampaignOpen] = useState(false);
  const [campaignArticle, setCampaignArticle] = useState<NewsFeedPost | null>(null);
  const [isWebNotificationOpen, setIsWebNotificationOpen] = useState(false);
  const [webNotificationPost, setWebNotificationPost] = useState<NewsFeedPost | null>(null);

  const handleOpenWhatsAppAlert = (post: NewsFeedPost) => {
    setCampaignArticle({
      ...post,
      url: post.sourceUrl || (post.id ? `https://ainewsmaker.online/news/${post.id}` : 'https://ainewsmaker.online'),
    });
    setIsWhatsAppCampaignOpen(true);
  };

  const handleOpenWebAlert = (post: NewsFeedPost) => {
    setWebNotificationPost(post);
    setIsWebNotificationOpen(true);
  };

  // Pre-Approval / Pre-Publish Modal State (Requirement 2)
  const [pendingApprovalPost, setPendingApprovalPost] = useState<NewsFeedPost | null>(null);
  const [approvalPhotoTag, setApprovalPhotoTag] = useState<'NONE' | 'AI_GENERATED' | 'SYMBOLIC'>('NONE');
  const [approvalLayoutMode, setApprovalLayoutMode] = useState<CardLayout>('single');
  const [approvalSecondPhotoUrl, setApprovalSecondPhotoUrl] = useState<string>('');
  const [approvalCategory, setApprovalCategory] = useState<string>('');
  const [approvalSubCategory, setApprovalSubCategory] = useState<string>('');
  const [approvalFrameTags, setApprovalFrameTags] = useState<string[]>(['regular']);

  const handleOpenApprovalModal = (post: NewsFeedPost) => {
    setPendingApprovalPost(post);
    setApprovalPhotoTag('NONE');
    setApprovalLayoutMode((post as any).layoutMode || 'single');
    setApprovalCategory(post.category || post.categoryName || '');
    setApprovalSubCategory((post as any).subCategory || post.district || post.location || '');
    const existingTags: string[] = Array.isArray((post as any).frameTags) && (post as any).frameTags.length > 0
      ? (post as any).frameTags
      : post.newsType === 'text_breaking'
      ? ['text_breaking']
      : post.newsType === 'bayanbazi'
      ? ['bayanbazi']
      : post.newsType === 'suvichar'
      ? ['suvichar']
      : ['regular'];
    setApprovalFrameTags(existingTags);
    const existingSecond =
      (post as any).secondImageUrl ||
      post.approvedPhotos?.[1] ||
      post.additionalPhotos?.[1] ||
      post.additionalImages?.[1]?.imageUrl ||
      '';
    setApprovalSecondPhotoUrl(existingSecond);
  };

  const handleConfirmApproval = async () => {
    if (!pendingApprovalPost) return;
    const post = pendingApprovalPost;
    const resolvedCatObj = feedCategories.find((c) => c.id === approvalCategory || c.name === approvalCategory);
    const resolvedCatId = resolvedCatObj?.id || approvalCategory || post.category;
    const resolvedCatName = resolvedCatObj
      ? resolvedCatObj.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim()
      : (post.categoryName || approvalCategory);
    const trimmedSubCat = approvalSubCategory.trim();
    const mainPhoto =
      getPostThumbnail(post) ||
      post.imageUrl ||
      post.additionalPhotos?.[0] ||
      post.approvedPhotos?.[0] ||
      '';
    const trimmedSecond = approvalSecondPhotoUrl.trim();
    const needsSecondPhoto = approvalLayoutMode === 'double' || approvalLayoutMode === 'inset-circle';
    const mergedPhotos = needsSecondPhoto && trimmedSecond
      ? [mainPhoto, trimmedSecond].filter(Boolean)
      : (post.additionalPhotos && post.additionalPhotos.length > 0 ? post.additionalPhotos : (mainPhoto ? [mainPhoto] : []));
    const updatedPost: NewsFeedPost = {
      ...post,
      category: resolvedCatId,
      categoryName: resolvedCatName,
      ...(trimmedSubCat ? { subCategory: trimmedSubCat, district: trimmedSubCat, location: post.location || trimmedSubCat } : {}),
      photoWatermarkTag: approvalPhotoTag === 'AI_GENERATED' ? 'AI GENERATED IMAGE' : approvalPhotoTag === 'SYMBOLIC' ? 'प्रतीकात्मक फोटो' : undefined,
      watermarkGlobalMode: approvalPhotoTag === 'AI_GENERATED' ? 'AI_GENERATED' : approvalPhotoTag === 'SYMBOLIC' ? 'SYMBOLIC_PHOTO' : 'OFF',
      layoutMode: approvalLayoutMode,
      frameTags: approvalFrameTags,
      newsType: approvalFrameTags.includes('text_breaking')
        ? 'text_breaking'
        : approvalFrameTags.includes('bayanbazi')
        ? 'bayanbazi'
        : approvalFrameTags.includes('suvichar')
        ? 'suvichar'
        : (post.newsType || 'regular'),
      ...(needsSecondPhoto && trimmedSecond ? {
        secondImageUrl: trimmedSecond,
        additionalPhotos: mergedPhotos,
        approvedPhotos: mergedPhotos,
        approvedPhotoLayout: approvalLayoutMode === 'double' ? 'two_vertical' : approvalLayoutMode,
      } : {}),
      status: 'published',
      approvalStatus: 'APPROVED',
      publicationStatus: 'PUBLISHED',
      isApproved: true,
      isPublished: true,
      isPrePublished: false,
      editorialApproved: true,
      approvedAt: Date.now(),
      publishedAt: Date.now(),
    } as any;
    const ok = await approveRssPost(post.id, updatedPost);
    setPendingApprovalPost(null);
    if (ok) {
      setApprovedRssIds((prev) => {
        const next = new Set(prev);
        next.add(post.id);
        return next;
      });
      setLocalPosts((prev) => {
        const filtered = (prev || []).filter((p) => p.id !== post.id);
        return [updatedPost, ...filtered];
      });
      setActiveRssPosts((prev) => {
        return (prev || []).map((p) => (p.id === post.id ? updatedPost : p));
      });
      try {
        const raw = localStorage.getItem('app_news_posts_v2');
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          const nextList = [updatedPost, ...parsed.filter((p: any) => p.id !== post.id)];
          localStorage.setItem('app_news_posts_v2', JSON.stringify(nextList));
        }
      } catch {}
      showAppSuccess('यह RSS खबर सफलतापूर्वक स्वीकृत व प्रकाशित कर दी गई है!', 'खबर स्वीकृत');
    } else {
      showAppError('खबर स्वीकृत करने में सर्वर त्रुटि हुई। खबर अभी भी पेंडिंग है।', 'स्वीकृति विफल');
    }
  };
  const [coinConfigCost, setCoinConfigCost] = useState<number>(50);
  const [coinConfigPlans, setCoinConfigPlans] = useState<string[]>(['Basic']);
  const [coinConfigSaving, setCoinConfigSaving] = useState<boolean>(false);

  // Daily graphic download status & exhaustion modal state
  const [downloadStatus, setDownloadStatus] = useState<{
    isExhausted: boolean;
    remainingDownloads: number;
    dailyQuota: number;
    todayCount: number;
    planTier: string;
    graphicPacks?: any[];
    extraGraphicCredits?: number;
  } | null>(null);
  const [showLimitExhaustedModal, setShowLimitExhaustedModal] = useState<boolean>(false);
  const [isRequestingLimitIncrease, setIsRequestingLimitIncrease] = useState<boolean>(false);
  const [limitIncreaseRequested, setLimitIncreaseRequested] = useState<boolean>(false);

  const fetchDownloadStatus = async () => {
    if (!currentUser?.email) return;
    try {
      const sub = getUserSubscription(currentUser.email);
      const qs = new URLSearchParams({
        email: currentUser.email,
        ...(sub.trialStartedAt || (currentUser as any)?.createdAt ? { createdAt: String(sub.trialStartedAt || (currentUser as any)?.createdAt) } : {}),
        ...(sub.trialEndsAt ? { trialEndsAt: String(sub.trialEndsAt) } : {}),
      });
      const [res, vRes] = await Promise.all([
        fetch(getApiUrl(`/api/user-download-status?${qs.toString()}`)),
        fetch(getApiUrl(`/api/user/video-creation-quota?${qs.toString()}`)).then((r) => r.ok ? r.json() : null).catch(() => null),
      ]);
      if (res.ok) {
        const rawData = await res.json();
        const data = sanitizeDailyDownloadStatus(rawData, currentUser.email) || rawData;
        setDownloadStatus(data);
        if (data && typeof data.remainingToday === 'number') {
          setDailyQuotaStatus(data);
        }
      }
      if (vRes && vRes.success) {
        setVideoQuotaStatus(vRes);
      }
    } catch {}
  };

  const isUserPlanExpiredOnFeed = React.useMemo(() => {
    if (canModerate || !currentUser?.email) return false;
    try {
      const sub = getUserSubscription(currentUser.email);
      return !isUserActionAllowed(currentUser, sub).allowed;
    } catch {
      return false;
    }
  }, [canModerate, currentUser]);

  const handleOpenStudioSafe = async (post: NewsFeedPost) => {
    try {
      fetch(getApiUrl('/api/analytics/track'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: post.id,
          itemId: post.id,
          title: post.title,
          type: 'news',
          event: 'click_create',
          userEmail: currentUser?.email,
          userId: currentUser?.userId,
        }),
      }).catch(() => {});
    } catch {}

    if (!currentUser?.email) {
      onOpenStudioWithNews(post);
      return;
    }

    if (isEffectiveAdmin(currentUser)) {
      onOpenStudioWithNews(post);
      return;
    }

    try {
      // Strict trial/block guard before studio access or quota consumption
      const sub = getUserSubscription(currentUser?.email);
      const allowance = isUserActionAllowed(currentUser, sub);
      const isPostPrePublishedOrBonus = Boolean(
        post.isBonus ||
        (post as any).bonusNews ||
        post.status === 'pre_published' ||
        (post as any).status === 'PRE_PUBLISHED' ||
        (post as any).isPrePublished
      );
      if (!allowance.allowed) {
        if (isPostPrePublishedOrBonus) {
          onOpenStudioWithNews(post);
          return;
        }
        showAppWarning(allowance.reason || 'आपका ट्रायल समाप्त हो चुका है। कृपया पैकेज सब्सक्राइब करें।', 'ट्रायल समाप्त');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
        }
        return;
      }

      // Check if daily quota is already exhausted before opening studio
      const defaultMax = (sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive)
        ? 99
        : (sub.planKey === 'PRO' || sub.tier === 'professional')
          ? 50
          : sub.planKey === 'ADVANCE'
            ? 25
            : 10;
      const currentRemaining = dailyQuotaStatus?.remainingToday !== undefined ? dailyQuotaStatus.remainingToday : defaultMax;
      if (!dailyQuotaStatus?.unlimited && currentRemaining <= 0) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('open_graphic_quota_modal', {
            detail: { message: 'अपनी न्यूज़ डेस्क को बिना रुकावट चलाएं — नीचे दिए गए किफ़ायती कॉइन पैक्स से तुरंत अतिरिक्त ग्राफ़िक व वीडियो एक्सपोर्ट अनलॉक करें!' }
          }));
        } else {
          showAppWarning('आज की ग्राफिक निर्माण दैनिक सीमा समाप्त हो चुकी है। कृपया कल पुनः प्रयास करें या कॉइन पैक अनलॉक करें।', 'दैनिक सीमा');
        }
        return;
      }
    } catch (guardErr) {
      console.warn('Studio guard check notice, proceeding:', guardErr);
    }

    // Optimistically decrement count immediately on click (e.g. 50 -> 49 or 10 -> 9)
    try {
      const sub = getUserSubscription(currentUser?.email);
      const defaultMax = (sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive)
        ? 99
        : (sub.planKey === 'PRO' || sub.tier === 'professional')
          ? 50
          : sub.planKey === 'ADVANCE'
            ? 25
            : 10;
      const currentRemaining = dailyQuotaStatus?.remainingToday !== undefined ? dailyQuotaStatus.remainingToday : defaultMax;
      if (!dailyQuotaStatus?.unlimited) {
        const newRemaining = Math.max(0, currentRemaining - 1);
        const newUsed = (dailyQuotaStatus?.usedToday ?? (defaultMax - currentRemaining)) + 1;
        const optimisticStatus = {
          ...(dailyQuotaStatus || {}),
          maxAllowed: dailyQuotaStatus?.maxAllowed || defaultMax,
          dailyQuota: dailyQuotaStatus?.dailyQuota || defaultMax,
          remainingToday: newRemaining,
          remainingDownloads: newRemaining,
          usedToday: newUsed,
          downloadsToday: newUsed,
          isExhausted: newRemaining <= 0,
        };
        setDailyQuotaStatus(optimisticStatus as any);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ai_news_download_status_updated', { detail: optimisticStatus }));
          try {
            localStorage.setItem(`daily_quota_${currentUser.email.toLowerCase().trim()}`, JSON.stringify(optimisticStatus));
          } catch {}
        }
      }
    } catch {}

    try {
      const sub = getUserSubscription(currentUser?.email);
      const requestId = `req_create_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const res = await fetch(getApiUrl('/api/user/consume-graphic-creation-quota'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: currentUser.email,
          userId: currentUser.userId,
          createdAt: sub.trialStartedAt || currentUser?.createdAt,
          trialEndsAt: sub.trialEndsAt,
          requestId,
          postId: post.id,
        }),
      });

      const data = await res.json();
      if (res.status === 403 || data.exhausted || data.trialExpired) {
        fetchDownloadStatus();
        if (data.trialExpired || data.requiresUpgrade) {
          showAppWarning(data.error || 'आपका प्लान/ट्रायल समाप्त हो चुका है। कृपया पैकेज सब्सक्राइब करें।', 'ट्रायल समाप्त');
          window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
        } else {
          window.dispatchEvent(new CustomEvent('open_graphic_quota_modal', {
            detail: { message: data.error || 'अपनी न्यूज़ डेस्क को बिना रुकावट चलाएं — नीचे दिए गए किफ़ायती कॉइन पैक्स से तुरंत अतिरिक्त ग्राफ़िक व वीडियो एक्सपोर्ट अनलॉक करें!' }
          }));
        }
        return;
      }

      if (data && typeof data.remainingToday === 'number') {
        const updatedStatus = {
          remainingToday: data.remainingToday,
          remainingDownloads: data.remainingToday,
          usedToday: data.usedToday,
          downloadsToday: data.usedToday,
          limit: data.limit,
          dailyQuota: data.limit,
          maxAllowed: data.limit,
          isExhausted: data.remainingToday <= 0,
          unlimited: Boolean(data.unlimited),
        };
        setDailyQuotaStatus((prev: any) => ({
          ...(prev || {}),
          ...updatedStatus,
        }));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ai_news_download_status_updated', { detail: updatedStatus }));
          try {
            localStorage.setItem(`daily_quota_${currentUser.email.toLowerCase().trim()}`, JSON.stringify(updatedStatus));
          } catch {}
        }
      }
    } catch (e) {
      console.warn('Quota consumption network error, proceeding safely:', e);
    }

    onOpenStudioWithNews(post);
  };

  useEffect(() => {
    if (!currentUser?.email) return;
    fetchDownloadStatus();
    const fetchWalletAndUnlocks = async () => {
      try {
        const wRes = await fetch(getApiUrl(`/api/user/wallet?email=${encodeURIComponent(currentUser.email || '')}`));
        if (wRes.ok) {
          const wData = await wRes.json();
          if (wData.claims && Array.isArray(wData.claims)) {
            const activeClaims = wData.claims
              .filter((c: any) => c.status === 'pending' || c.status === 'approved')
              .map((c: any) => c.newsItemId || c.postId)
              .filter(Boolean);
            setClaimedBonusNewsIds((prev) => {
              const updated = new Set([...Array.from(prev), ...activeClaims]);
              try {
                localStorage.setItem(`app_claimed_bonus_news_ids_${currentUser.email}`, JSON.stringify(Array.from(updated)));
              } catch {}
              return updated;
            });
          }
        }
      } catch {}

      try {
        const uRes = await fetch(getApiUrl(`/api/wallet/unlocked-items?email=${encodeURIComponent(currentUser.email || '')}`));
        if (uRes.ok) {
          const uData = await uRes.json();
          const rawItems = uData.unlockedItems || uData.unlockedList || (Array.isArray(uData.items) ? uData.items.map((it: any) => typeof it === 'string' ? it : it.itemId) : []);
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const newsUnlocked = rawItems.filter((id: string) => typeof id === 'string' && !id.startsWith('vid'));
            setUnlockedNewsIds((prev) => {
              const updated = new Set([...Array.from(prev), ...newsUnlocked]);
              try {
                localStorage.setItem(`app_unlocked_news_ids_${currentUser.email}`, JSON.stringify(Array.from(updated)));
              } catch {}
              return updated;
            });
          }
        }
      } catch {}
    };
    fetchWalletAndUnlocks();

    const handleWalletUpdated = () => fetchWalletAndUnlocks();
    window.addEventListener('wallet_balance_updated', handleWalletUpdated);
    window.addEventListener('ai_news_wallet_updated', handleWalletUpdated);
    window.addEventListener('focus', handleWalletUpdated);

    return () => {
      window.removeEventListener('wallet_balance_updated', handleWalletUpdated);
      window.removeEventListener('ai_news_wallet_updated', handleWalletUpdated);
      window.removeEventListener('focus', handleWalletUpdated);
    };
  }, [currentUser?.email]);

  const markBonusNewsClaimed = (newsId: string) => {
    setClaimedBonusNewsIds((prev) => {
      const updated = new Set(prev);
      updated.add(newsId);
      try {
        const email = currentUser?.email || 'guest';
        localStorage.setItem(`app_claimed_bonus_news_ids_${email}`, JSON.stringify(Array.from(updated)));
      } catch {}
      return updated;
    });
  };

  const isPostRestricted = (post: NewsFeedPost) => {
    if (canModerate) return false;
    if (!post.coinCost || post.coinCost <= 0) return false;
    if (!Array.isArray(post.restrictedPlans) || post.restrictedPlans.length === 0) return false;
    const sub = getUserSubscription(currentUser?.email);
    const userPlan = (sub?.tier || 'basic').toLowerCase();
    const userPlanName = (sub?.planName || 'BASIC').toLowerCase();
    const isRestricted = post.restrictedPlans.some((p: string) => {
      const cleanP = p.toLowerCase();
      return cleanP === userPlan || cleanP === userPlanName ||
        (cleanP === 'basic' && userPlan === 'basic') ||
        (cleanP === 'advance' && (userPlan === 'advanced' || userPlan === 'advance')) ||
        (cleanP === 'pro' && (userPlan === 'professional' || userPlan === 'pro')) ||
        (cleanP === 'vip desk' && (userPlan === 'ultra' || userPlan === 'vip' || userPlan === 'vip desk'));
    });
    if (!isRestricted) return false;
    return !unlockedNewsIds.has(post.id);
  };

  const handleUnlockNewsPost = async (post: NewsFeedPost) => {
    if (!currentUser?.email) {
      showAppWarning('कृपया पहले लॉगिन करें।', 'लॉगिन आवश्यक');
      return;
    }
    const cost = post.coinCost || 0;
    if (cost <= 0) {
      handleOpenStudioSafe(post);
      return;
    }
    showAppConfirm({
      title: 'खबर अनलॉक करें',
      message: `क्या आप ${cost} कॉइन खर्च करके इस खबर से ग्राफिक बनाना चाहते हैं?`,
      confirmText: 'हाँ, अनलॉक करें',
      cancelText: 'रद्द करें',
      onConfirm: async () => {
        setIsUnlockingPostId(post.id);
        try {
          const res = await fetch(getApiUrl('/api/wallet/unlock-item'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: currentUser.email,
              itemId: post.id,
              itemType: 'news',
              coinCost: cost,
              title: post.title,
            }),
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setUnlockedNewsIds((prev) => {
              const updated = new Set(prev);
              updated.add(post.id);
              try {
                localStorage.setItem(`app_unlocked_news_ids_${currentUser.email}`, JSON.stringify(Array.from(updated)));
              } catch {}
              return updated;
            });
            window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
            showAppSuccess(`बधाई! ${cost} कॉइन में यह खबर अनलॉक हो गई।`, 'अनलॉक सफल');
            handleOpenStudioSafe(post);
          } else {
            showAppError(data.error || 'अनलॉक विफल रहा। कृपया पर्याप्त कॉइन बैलेंस सुनिश्चित करें।', 'विफलता');
          }
        } catch {
          showAppError('नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।', 'त्रुटि');
        } finally {
          setIsUnlockingPostId(null);
        }
      },
    });
  };

  const handleSaveCoinConfig = async () => {
    if (!coinConfigPost) return;
    const cost = Math.max(0, Math.floor(Number(coinConfigCost) || 0));
    setCoinConfigSaving(true);
    try {
      const res = await fetch(getApiUrl(`/api/admin/news-posts/${encodeURIComponent(coinConfigPost.id)}/coin-value`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coinCost: cost,
          restrictedPlans: coinConfigPlans,
        }),
      });
      if (res.ok) {
        if (onEditNews) {
          onEditNews({
            ...coinConfigPost,
            coinCost: cost,
            restrictedPlans: coinConfigPlans,
          });
        }
        setCoinConfigPost(null);
      } else {
        showAppError('कॉइन वैल्यू सेव करने में विफल।', 'विफलता');
      }
    } catch {
      showAppError('नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।', 'त्रुटि');
    } finally {
      setCoinConfigSaving(false);
    }
  };

  const [approvedRssIds, setApprovedRssIds] = useState<Set<string>>(() => {
    const initialSet = getApprovedRssIds();
    if (Array.isArray(posts)) {
      posts.forEach((p) => {
        if (p && p.id && (p.isApproved || (p as any).isPublished || p.status === 'published' || p.status === 'APPROVED' || (p as any).approvalStatus === 'APPROVED')) {
          initialSet.add(p.id);
        }
      });
    }
    return initialSet;
  });
  const [savedChannels, setSavedChannels] = useState<string[]>(() => getSavedNewsChannels());

  const [localPosts, setLocalPosts] = useState<NewsFeedPost[]>(() => posts);
  useEffect(() => {
    setLocalPosts((prev) => {
      const now = Date.now();
      const serverIds = new Set((posts || []).map((p) => p?.id).filter(Boolean));
      const recentManual = (prev || []).filter((p) => {
        if (!p?.id) return false;
        const isManual = String(p.id).startsWith('raw-') || String(p.id).startsWith('post-raw-') || (p as any).isManualRawNews === true;
        if (!isManual || serverIds.has(p.id)) return false;
        const ts = Number(p.timestamp || 0);
        return ts > 0 && now - ts < 5 * 60 * 1000;
      });
      return recentManual.length > 0 ? [...recentManual, ...(posts || [])] : posts;
    });
  }, [posts]);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem('bonus_news_intro_dismissed');
      if (!dismissed) {
        const bonusItem = localPosts.find((p) => p.isBonus);
        if (bonusItem) {
          setBonusIntroPost(bonusItem);
        }
      }
    } catch {
      // ignore localStorage errors
    }
  }, [localPosts]);

  // Admin Raw News modal state
  const [isRawNewsModalOpen, setIsRawNewsModalOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [rawHeadline, setRawHeadline] = useState('');
  const [rawDescription, setRawDescription] = useState('');
  const [rawLocation, setRawLocation] = useState('सेंट्रल डेस्क');
  const [rawSourceUrl, setRawSourceUrl] = useState('');
  const [rawImageUrl, setRawImageUrl] = useState('');
  const [rawAdditionalImageUrl, setRawAdditionalImageUrl] = useState('');
  const [rawMultiPhotos, setRawMultiPhotos] = useState<string[]>([]);
  const [rawNewsType, setRawNewsType] = useState<'text_breaking' | 'image_breaking' | 'bayanbazi' | 'package_frame' | 'suvichar' | 'health' | 'bollywood'>('image_breaking');
  const [rawSubheadline, setRawSubheadline] = useState('');
  const [rawSpeakerName, setRawSpeakerName] = useState('');
  const [rawSpeakerDesignation, setRawSpeakerDesignation] = useState('');
  const [rawStatements, setRawStatements] = useState<string[]>(['', '', '']);
  const [rawDoubleLeaderMode, setRawDoubleLeaderMode] = useState(false);
  const [rawSecondSpeakerName, setRawSecondSpeakerName] = useState('');
  const [rawSecondSpeakerDesignation, setRawSecondSpeakerDesignation] = useState('');
  const [rawSecondSpeakerQuote, setRawSecondSpeakerQuote] = useState('');
  const [rawSecondSpeakerPhoto, setRawSecondSpeakerPhoto] = useState('');
  const [rawBreaking, setRawBreaking] = useState(false);
  const [rawExclusive, setRawExclusive] = useState(false);
  const [rawPhotoTag, setRawPhotoTag] = useState<'none' | 'ai' | 'representative'>('none');
  const [rawApprovedHeadlines, setRawApprovedHeadlines] = useState<string[]>(['', '', '', '', '']);
  const [rawSelectedHeadlineIdx, setRawSelectedHeadlineIdx] = useState(0);
  const [rawSocialCaptions, setRawSocialCaptions] = useState<{ detailed: string; bullets: string; short: string }>({
    detailed: '',
    bullets: '',
    short: '',
  });
  const [rawStatus, setRawStatus] = useState<'Draft' | 'Pending' | 'Published'>('Published');
  const [rawSaving, setRawSaving] = useState(false);
  const [rawPreviewMode, setRawPreviewMode] = useState(false);
  const [rawBreakingHeadlines, setRawBreakingHeadlines] = useState<string[]>(['', '', '', '', '']);
  const [rawBreakingSubheadlines, setRawBreakingSubheadlines] = useState<string[]>(['', '', '']);
  const [rawTextBreakingMode, setRawTextBreakingMode] = useState<'headline_only' | 'headline_with_desc'>('headline_only');
  const [rawTextBreakingBgUrl, setRawTextBreakingBgUrl] = useState<string>('');
  const [rawTextBreakingBgHex, setRawTextBreakingBgHex] = useState<string>('#F8FAFC');
  const [rawTextBreakingRibbonId, setRawTextBreakingRibbonId] = useState<string>(BUILTIN_RIBBONS[0]?.id || 'speed-blue-red');
  const [tbLibraryBackgrounds, setTbLibraryBackgrounds] = useState<AssetLibraryItem[]>([]);
  const [personCutoutLibrary, setPersonCutoutLibrary] = useState<AssetLibraryItem[]>([]);
  const [selectedRawPersonCat, setSelectedRawPersonCat] = useState<string>('all');

  React.useEffect(() => {
    if ((isRawNewsModalOpen && rawNewsType === 'text_breaking') || (editingPost?.newsType === 'text_breaking')) {
      fetchAssetLibraries('suvichar_bg')
        .then((items) => {
          if (Array.isArray(items) && items.length > 0) setTbLibraryBackgrounds(items);
        })
        .catch(() => {});
    }
    if (isRawNewsModalOpen && (rawNewsType === 'bayanbazi' || rawNewsType === 'bollywood')) {
      const targetLibType = rawNewsType === 'bollywood' ? 'celebrity_cutout' : 'leader_cutout';
      fetchAssetLibraries(targetLibType)
        .then((items) => {
          if (Array.isArray(items)) setPersonCutoutLibrary(items.filter((it) => it.enabled !== false));
        })
        .catch(() => {});
    }
  }, [isRawNewsModalOpen, rawNewsType, editingPost?.newsType]);
  const [rawSuvicharCategories, setRawSuvicharCategories] = useState<string[]>([]);
  const [rawSuvicharCustomTopic, setRawSuvicharCustomTopic] = useState('');
  const [rawSuvicharBadge, setRawSuvicharBadge] = useState('🌅 आज का विचार');
  const [rawSuvicharThoughtQuote, setRawSuvicharThoughtQuote] = useState('');
  const [rawSuvicharFormattedHeadline, setRawSuvicharFormattedHeadline] = useState('');
  const [rawSuvicharChatGptPrompt, setRawSuvicharChatGptPrompt] = useState('');
  const [rawSuvicharIsUploadedGraphic, setRawSuvicharIsUploadedGraphic] = useState(false);
  const [isGeneratingRawSuvichar, setIsGeneratingRawSuvichar] = useState(false);
  const [rawHealthCategories, setRawHealthCategories] = useState<string[]>([]);
  const [rawHealthCustomTopic, setRawHealthCustomTopic] = useState('');
  const [rawHealthChatGptPrompt, setRawHealthChatGptPrompt] = useState('');
  const [isGeneratingRawHealth, setIsGeneratingRawHealth] = useState(false);
  const [activeBreakingPopupPost, setActiveBreakingPopupPost] = useState<NewsFeedPost | null>(null);

  React.useEffect(() => {
    const pool = [...localPosts, ...posts];
    const now = Date.now();
    const activeBreaking = pool.find((p) => {
      if (p.newsType !== 'text_breaking' || !p.timestamp) return false;
      if (now - p.timestamp > 60 * 60 * 1000) return false;
      try {
        return sessionStorage.getItem(`dismissed_tb_popup_${p.id}`) !== '1';
      } catch {
        return true;
      }
    });
    if (activeBreaking) {
      setActiveBreakingPopupPost(activeBreaking);
    }
  }, [localPosts, posts]);

  const [isParsingRawAi, setIsParsingRawAi] = useState(false);

  const handleParseRawText = async () => {
    if (!rawText.trim() || isParsingRawAi) return;
    setIsParsingRawAi(true);
    try {
      const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
      const resp = await fetch(getApiUrl('/api/admin/raw-news-ai-parse'), {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: rawText.trim(), newsType: rawNewsType }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (rawNewsType === 'text_breaking' && Array.isArray(data?.breakingHeadlines) && data.breakingHeadlines.length > 0) {
          const padded = [0, 1, 2, 3, 4].map((i) => String(data.breakingHeadlines[i] || '').trim());
          setRawBreakingHeadlines(padded);
          setRawHeadline(padded[0] || data?.headline || '');
        } else if (data?.headline) {
          setRawHeadline(data.headline);
        }
        if (rawNewsType === 'image_breaking') {
          const hlList = Array.isArray(data?.approvedHeadlines) && data.approvedHeadlines.length > 0
            ? data.approvedHeadlines
            : (Array.isArray(data?.breakingHeadlines) && data.breakingHeadlines.length > 0
                ? data.breakingHeadlines
                : [data?.headline || '']);
          const paddedHl = [0, 1, 2, 3, 4].map((i) => String(hlList[i] || '').trim());
          setRawApprovedHeadlines(paddedHl);
          setRawSelectedHeadlineIdx(0);
          if (paddedHl[0]) setRawHeadline(paddedHl[0]);
          const descStr = String(data?.description || rawText).trim();
          setRawSocialCaptions({
            detailed: String(data?.socialCaptions?.detailed || descStr),
            bullets: String(data?.socialCaptions?.bullets || `• ${paddedHl[0] || descStr.slice(0, 90)}\n#BreakingNews #HindiNews #AINewsMaker`),
            short: String(data?.socialCaptions?.short || `${paddedHl[0] || descStr.slice(0, 90)} #BreakingNews`),
          });
        }
        if (rawNewsType === 'text_breaking' && (Array.isArray(data?.subheadlines) || data?.subheadline)) {
          const subs = Array.isArray(data?.subheadlines)
            ? data.subheadlines.map((s: any) => String(s || '').trim()).filter(Boolean)
            : [];
          const paddedSubs = [
            subs[0] || String(data?.subheadline || '').trim(),
            subs[1] || '',
            subs[2] || '',
          ];
          setRawSubheadline(paddedSubs[0] || '');
          setRawBreakingSubheadlines(paddedSubs);
        }
        if (data?.description) setRawDescription(data.description);
        if (data?.location) setRawLocation(data.location);
        if (rawNewsType === 'suvichar') {
          if (data?.badgeText) setRawSuvicharBadge(data.badgeText);
          if (data?.thoughtQuote) setRawSuvicharThoughtQuote(data.thoughtQuote);
          if (data?.formattedHeadline) setRawSuvicharFormattedHeadline(data.formattedHeadline);
        }
        if (rawNewsType === 'bayanbazi') {
          if (data?.speakerName && !rawSpeakerName) setRawSpeakerName(data.speakerName);
          if (data?.speakerDesignation && !rawSpeakerDesignation) setRawSpeakerDesignation(data.speakerDesignation);
          if (Array.isArray(data?.statementQuotes) && data.statementQuotes.length > 0) {
            setRawStatements([
              data.statementQuotes[0] || '',
              data.statementQuotes[1] || '',
              data.statementQuotes[2] || '',
            ]);
          }
        }
        return;
      }
    } catch {}
    finally {
      setIsParsingRawAi(false);
    }
    // Fallback local parse with hashtags if AI fails
      const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0) {
      const h0 = lines[0].slice(0, 120);
      setRawHeadline(h0);
      const bodyText = lines.slice(1).join('\n') || lines[0];
      const hasTags = /#\S+/.test(bodyText);
      const descWithTags = hasTags ? bodyText : `${bodyText}\n\n#BreakingNews #HindiNews #AINewsMaker`;
      setRawDescription(descWithTags);
      if (rawNewsType === 'image_breaking') {
        setRawApprovedHeadlines([h0, '', '', '', '']);
        setRawSocialCaptions({
          detailed: bodyText,
          bullets: `• ${h0}\n#BreakingNews #HindiNews #AINewsMaker`,
          short: `${h0} #BreakingNews #AINewsMaker`,
        });
      }
    }
  };

  const handleGenerateRawHealth = async (withImage: boolean) => {
    if (isGeneratingRawHealth) return;
    setIsGeneratingRawHealth(true);
    try {
      const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
      const resp = await fetch(getApiUrl('/api/admin/generate-health-graphic'), {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          healthCategories: rawHealthCategories,
          customTopic: rawHealthCustomTopic.trim() || rawText.trim(),
          generateImage: withImage,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (withImage && data?.imageUrl) setRawImageUrl(data.imageUrl);
        if (data?.headline) setRawHeadline(data.headline);
        if (data?.description) setRawDescription(data.description);
        if (data?.chatGptPrompt) setRawHealthChatGptPrompt(data.chatGptPrompt);
        if (withImage && data?.imageUrl) {
          showAppSuccess('4:5 हेल्थ ग्राफिक और टेक्स्ट कंटेंट तैयार हो गया!', 'हेल्थ ग्राफिक');
        }
      }
    } catch {}
    finally {
      setIsGeneratingRawHealth(false);
    }
  };

  const handleGenerateRawSuvichar = async () => {
    if (isGeneratingRawSuvichar) return;
    setIsGeneratingRawSuvichar(true);
    try {
      const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
      const resp = await fetch(getApiUrl('/api/generate-morning-jacket'), {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categories: rawSuvicharCategories,
          customTopic: rawSuvicharCustomTopic.trim() || rawText.trim(),
          dailySeed: `${new Date().toISOString().slice(0, 10)}-${Date.now()}`,
          previousHeadline: rawHeadline,
          action: 'generate',
          generateImage: true,
          variation: Date.now() % 5,
        }),
      });
      if (resp.ok) {
        const resJson = await resp.json();
        const d = resJson?.data || resJson;
        if (d?.headline) setRawHeadline(d.headline);
        if (d?.formattedHeadline) setRawSuvicharFormattedHeadline(d.formattedHeadline);
        if (d?.badgeText) setRawSuvicharBadge(d.badgeText);
        if (d?.thoughtQuote) setRawSuvicharThoughtQuote(d.thoughtQuote);
        if (d?.summary) setRawDescription(d.summary);
        if (resJson?.imageUrl) {
          setRawImageUrl(resJson.imageUrl);
          setRawSuvicharIsUploadedGraphic(false);
        } else {
          const fallbackBgs = [
            'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1080&auto=format&fit=crop',
            'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?q=80&w=1080&auto=format&fit=crop',
            'https://images.unsplash.com/photo-1439853949127-fa647821eba0?q=80&w=1080&auto=format&fit=crop',
          ];
          setRawImageUrl(fallbackBgs[Date.now() % fallbackBgs.length]);
          setRawSuvicharIsUploadedGraphic(false);
        }
      }
    } catch {}
    finally {
      setIsGeneratingRawSuvichar(false);
    }
  };

  const handleGenerateSuvicharPrompt = () => {
    const topicText = rawSuvicharCustomTopic.trim() || rawSuvicharCategories.join(' + ') || 'सकारात्मक सोच और जीवन दर्शन';
    const mainQuote = (rawHeadline || rawSuvicharFormattedHeadline || rawText || 'भीतर की जाग्रत चेतना से ही जीवन के अंधकार को मिटाकर स्वर्णिम प्रकाश का उदय संभव है।').trim();
    const subQuote = rawSuvicharThoughtQuote.trim();
    const badge = rawSuvicharBadge.trim() || '🌅 आज का विचार';
    const promptText = `Create a complete, high-resolution 4:5 vertical (1080x1350) Hindi Suvichar (Motivational Quote) Poster ready to publish.

📌 THEME / CATEGORY: ${topicText}
🏷️ TOP BADGE TEXT: ${badge}

📝 EXACT HINDI TEXT TO WRITE ON THE GRAPHIC (Devanagari Bold & Clean Typography):
- MAIN SUVICHAR QUOTE (Center, Bold & Clear):
  "${mainQuote}"
${subQuote ? `- THOUGHT QUOTE / SUB-TEXT (Below main quote):\n  "${subQuote}"` : ''}

🎨 DESIGN & LAYOUT INSTRUCTIONS:
1. Aspect Ratio: Strictly 4:5 Portrait (1080x1350).
2. HEADER SAFE ZONE: Leave top 14% completely clean & uncluttered (space for channel logo).
3. FOOTER SAFE ZONE: Leave bottom 10% completely clean solid/soft space (space for channel footer bar).
4. VISUAL AESTHETIC: Warm spiritual/sunrise editorial palette with high contrast Devanagari typography, subtle golden glow, strictly NO watermark, NO random logos, NO gibberish text.`;
    setRawSuvicharChatGptPrompt(promptText);
  };

  const handleRawImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
    if (compressed) {
      setRawImageUrl(compressed);
      if (rawNewsType === 'suvichar') {
        setRawSuvicharIsUploadedGraphic(true);
      }
    }
  };

  const handleRawAdditionalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach(async (file, idx) => {
      const result = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
      if (!result) return;
      if (idx === 0 && !rawAdditionalImageUrl) {
        setRawAdditionalImageUrl(result);
      }
      setRawMultiPhotos((prev) => [...prev, result]);
    });
  };

  const handleRemoveRawPhotoBg = (photoIdx: number) => {
    const srcUrl = rawMultiPhotos[photoIdx];
    if (!srcUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
        const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        // 4-Corner + Edge BFS Flood-Fill Background Removal (preserves inner face/shirt)
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;

        // Seed from top, left, right border pixels (keep bottom edge intact for portrait torso)
        const seeds: number[] = [];
        for (let x = 0; x < w; x++) {
          seeds.push(x); // top row
        }
        for (let y = 0; y < h; y++) {
          seeds.push(y * w); // left col
          seeds.push(y * w + (w - 1)); // right col
        }
        const cornerIndices = [0, w - 1, Math.floor(h * 0.25) * w, Math.floor(h * 0.25) * w + w - 1];
        const refColors = cornerIndices.map((idx) => [data[idx * 4], data[idx * 4 + 1], data[idx * 4 + 2]]);
        const matchesBg = (idx: number) => {
          const r = data[idx * 4], g = data[idx * 4 + 1], b = data[idx * 4 + 2];
          for (let c = 0; c < refColors.length; c++) {
            const dr = r - refColors[c][0];
            const dg = g - refColors[c][1];
            const db = b - refColors[c][2];
            if (dr * dr + dg * dg + db * db < 3600) return true; // ~60 RGB distance
          }
          return false;
        };

        for (const s of seeds) {
          if (!visited[s] && matchesBg(s)) {
            visited[s] = 1;
            queue[tail++] = s;
          }
        }

        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % w;
          const cy = (cur - cx) / w;
          const cr = data[cur * 4], cg = data[cur * 4 + 1], cb = data[cur * 4 + 2];
          data[cur * 4 + 3] = 0; // transparent

          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx < w - 1 ? cur + 1 : -1,
            cy > 0 ? cur - w : -1,
            cy < h - 1 ? cur + w : -1,
          ];
          for (let n = 0; n < 4; n++) {
            const nb = neighbors[n];
            if (nb >= 0 && !visited[nb]) {
              const nr = data[nb * 4], ng = data[nb * 4 + 1], nbCol = data[nb * 4 + 2];
              const diffLocal = (nr - cr) ** 2 + (ng - cg) ** 2 + (nbCol - cb) ** 2;
              if (diffLocal < 900 || matchesBg(nb)) {
                visited[nb] = 1;
                queue[tail++] = nb;
              }
            }
          }
        }

        // Soften 1px boundary around removed background
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (data[idx * 4 + 3] > 0) {
              const adjBg = (visited[idx - 1] ? 1 : 0) + (visited[idx + 1] ? 1 : 0) + (visited[idx - w] ? 1 : 0) + (visited[idx + w] ? 1 : 0);
              if (adjBg > 0) {
                data[idx * 4 + 3] = Math.round(data[idx * 4 + 3] * (1 - adjBg * 0.18));
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        setRawMultiPhotos((prev) => prev.map((u, i) => (i === photoIdx ? pngUrl : u)));
        showAppSuccess('फोटो का बैकग्राउंड हटाकर पारदर्शी PNG तैयार कर दिया गया है!', 'BG हटाया गया');
      } catch {
        showAppWarning('इस फोटो का बैकग्राउंड ब्राउज़र द्वारा हटाया नहीं जा सका। कृपया PNG अपलोड करें।', 'त्रुटि');
      }
    };
    img.src = srcUrl;
  };

  const handleSaveRawNews = async () => {
    const firstTbHeadline = rawNewsType === 'text_breaking'
      ? (rawHeadline.trim() || rawBreakingHeadlines.find((h) => h.trim()) || '')
      : '';
    if (!rawHeadline.trim() && !rawText.trim() && !firstTbHeadline) {
      showAppWarning('कृपया कम से कम हेडलाइन या रॉ टेक्स्ट दर्ज करें।', 'अनिवार्य विवरण');
      return;
    }
    setRawSaving(true);
    try {
      const finalTitle = rawHeadline.trim() || firstTbHeadline || rawText.slice(0, 120);
      const finalSummary = rawDescription.trim() || rawText;

      const isTextBreaking = rawNewsType === 'text_breaking';
      const isSuvichar = rawNewsType === 'suvichar';
      const isHealth = rawNewsType === 'health';
      const finalAdditionalPhotos = (isTextBreaking || isSuvichar || isHealth)
        ? []
        : Array.from(new Set([rawAdditionalImageUrl, ...rawMultiPhotos].filter(Boolean)));
      const validStatements = rawStatements.map((s) => s.trim()).filter(Boolean);
      const tbHeadlines = isTextBreaking
        ? Array.from(new Set([finalTitle, ...rawBreakingHeadlines].map((h) => h.trim()).filter(Boolean))).slice(0, 5)
        : undefined;
      const tbSubheadlines = (isTextBreaking && rawTextBreakingMode === 'headline_with_desc')
        ? Array.from(new Set([rawSubheadline, ...rawBreakingSubheadlines].map((s) => s.trim()).filter(Boolean))).slice(0, 3)
        : undefined;
      const resolvedSubheadline = (isTextBreaking && rawTextBreakingMode === 'headline_only')
        ? undefined
        : ((tbSubheadlines && tbSubheadlines[0]) || rawSubheadline.trim() || undefined);
      const isPublishedStatus = rawStatus === 'Published';
      const newRawPost: NewsFeedPost = {
        id: `raw-${Date.now()}`,
        title: finalTitle,
        summary: finalSummary,
        sourceChannel: currentUser?.channelName || 'एडमिन डेस्क',
        sourceUrl: (isTextBreaking || isSuvichar || isHealth) ? '' : (rawSourceUrl || ''),
        category: rawNewsType === 'bayanbazi' ? 'politics' : (isSuvichar || isHealth) ? 'lifestyle' : 'breaking',
        categoryName:
          rawNewsType === 'bayanbazi'
            ? 'बयानबाजी'
            : rawNewsType === 'text_breaking'
            ? 'टेक्स्ट ब्रेकिंग'
            : rawNewsType === 'package_frame'
            ? 'पैकेज फ्रेम'
            : rawNewsType === 'suvichar'
            ? 'सुविचार'
            : rawNewsType === 'health'
            ? 'हेल्थ'
            : rawNewsType === 'bollywood'
            ? 'बॉलीवुड + एंटरटेनमेंट'
            : 'रॉ न्यूज़',
        publishedTime: 'अभी-अभी',
        imageUrl: (isTextBreaking || isSuvichar || isHealth) ? ((isSuvichar || isHealth) ? rawImageUrl : '') : (rawImageUrl || finalAdditionalPhotos[0] || ''),
        additionalPhotos: finalAdditionalPhotos,
        breaking: rawNewsType !== 'bayanbazi' && !isSuvichar && !isHealth,
        isExclusive: false,
        isManualRawNews: true,
        status: isPublishedStatus ? 'APPROVED' : rawStatus,
        isPublished: isPublishedStatus,
        approvedAt: isPublishedStatus ? Date.now() : undefined,
        timestamp: Date.now(),
        location: (isSuvichar || isHealth) ? '' : (rawLocation || 'सेंट्रल डेस्क'),
        fullContent: finalSummary,
        newsType: rawNewsType,
        ...(isTextBreaking ? {
          textBreakingMode: rawTextBreakingMode,
          approvedHeadlines: tbHeadlines,
          subheadlines: tbSubheadlines,
          textBreakingBgUrl: rawTextBreakingBgUrl || undefined,
          textBreakingBgHex: rawTextBreakingBgHex || '#F8FAFC',
          textBreakingRibbonId: rawTextBreakingRibbonId || BUILTIN_RIBBONS[0]?.id || 'speed-blue-red',
          textBreakingRibbonUrl: BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.url || BUILTIN_RIBBONS[0]?.url,
          textBreakingRibbonLabel: BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.name || 'BREAKING NEWS',
        } as any : {}),
        ...(isSuvichar ? {
          badgeText: rawSuvicharBadge.trim() || '🌅 आज का विचार',
          thoughtQuote: rawSuvicharThoughtQuote.trim() || undefined,
          formattedHeadline: rawSuvicharFormattedHeadline.trim() || finalTitle,
          suvicharCategories: rawSuvicharCategories,
          isUploadedGraphic: rawSuvicharIsUploadedGraphic,
          textBreakingRibbonId: rawTextBreakingRibbonId || BUILTIN_RIBBONS[0]?.id || 'speed-blue-red',
          textBreakingRibbonUrl: BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.url || BUILTIN_RIBBONS[0]?.url,
          textBreakingRibbonLabel: BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.name || 'BREAKING NEWS',
        } as any : {}),
        ...(isHealth ? { healthCategories: rawHealthCategories } as any : {}),
        subheadline: resolvedSubheadline,
        speakerName: rawSpeakerName.trim() || undefined,
        speakerDesignation: rawSpeakerDesignation.trim() || undefined,
        statementQuotes: validStatements.length > 0 ? validStatements : undefined,
      } as any;

      // 1. Prepend to local state & localStorage for zero-latency home feed publishing
      setLocalPosts((prev) => {
        const updated = [newRawPost, ...prev];
        try {
          localStorage.setItem('app_news_posts_v2', JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // 2. Also send to backend with Admin Auth headers & await persistence before refreshing feed
      const adminHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
      const saveResp = await fetch(getApiUrl('/api/admin/raw-news'), {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          headline: finalTitle,
          description: finalSummary,
          location: rawLocation,
          sourceUrl: (isTextBreaking || isSuvichar || isHealth) ? '' : rawSourceUrl,
          imageUrl: (isTextBreaking || isSuvichar || isHealth) ? ((isSuvichar || isHealth) ? rawImageUrl : '') : (rawImageUrl || finalAdditionalPhotos[0] || ''),
          additionalImageUrl: (isTextBreaking || isSuvichar || isHealth) ? '' : rawAdditionalImageUrl,
          additionalPhotos: finalAdditionalPhotos,
          newsType: rawNewsType,
          textBreakingMode: isTextBreaking ? rawTextBreakingMode : undefined,
          breaking: rawNewsType === 'image_breaking' ? rawBreaking : (rawNewsType !== 'bayanbazi' && !isSuvichar && !isHealth),
          isExclusive: rawNewsType === 'image_breaking' ? rawExclusive : false,
          photoWatermarkTag: rawNewsType === 'image_breaking'
            ? (rawPhotoTag === 'ai' ? 'AI GENERATED' : rawPhotoTag === 'representative' ? 'प्रतीकात्मक फोटो' : undefined)
            : undefined,
          photoDisclaimerType: rawNewsType === 'image_breaking' ? rawPhotoTag : undefined,
          approvedHeadlines: rawNewsType === 'image_breaking'
            ? rawApprovedHeadlines.map((h) => h.trim()).filter(Boolean)
            : tbHeadlines,
          approvedHeadline: rawNewsType === 'image_breaking'
            ? (rawApprovedHeadlines[rawSelectedHeadlineIdx]?.trim() || finalTitle)
            : undefined,
          socialCaptions: rawNewsType === 'image_breaking' ? rawSocialCaptions : undefined,
          approvedCaption: rawNewsType === 'image_breaking' ? (rawSocialCaptions.detailed || finalSummary) : undefined,
          doubleLeaderMode: rawNewsType === 'bayanbazi' ? rawDoubleLeaderMode : false,
          secondSpeakerName: rawNewsType === 'bayanbazi' && rawDoubleLeaderMode ? rawSecondSpeakerName.trim() : undefined,
          secondSpeakerDesignation: rawNewsType === 'bayanbazi' && rawDoubleLeaderMode ? rawSecondSpeakerDesignation.trim() : undefined,
          secondSpeakerQuote: rawNewsType === 'bayanbazi' && rawDoubleLeaderMode ? rawSecondSpeakerQuote.trim() : undefined,
          secondSpeakerPhoto: rawNewsType === 'bayanbazi' && rawDoubleLeaderMode ? rawSecondSpeakerPhoto : undefined,
          subheadlines: tbSubheadlines,
          textBreakingBgUrl: isTextBreaking ? (rawTextBreakingBgUrl || undefined) : undefined,
          textBreakingBgHex: isTextBreaking ? (rawTextBreakingBgHex || '#F8FAFC') : undefined,
          textBreakingRibbonId: (isTextBreaking || isSuvichar) ? (rawTextBreakingRibbonId || BUILTIN_RIBBONS[0]?.id || 'speed-blue-red') : undefined,
          textBreakingRibbonUrl: (isTextBreaking || isSuvichar) ? (BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.url || BUILTIN_RIBBONS[0]?.url) : undefined,
          textBreakingRibbonLabel: (isTextBreaking || isSuvichar) ? (BUILTIN_RIBBONS.find((r) => r.id === rawTextBreakingRibbonId)?.name || 'BREAKING NEWS') : undefined,
          badgeText: isSuvichar ? (rawSuvicharBadge.trim() || '🌅 आज का विचार') : undefined,
          thoughtQuote: isSuvichar ? (rawSuvicharThoughtQuote.trim() || undefined) : undefined,
          formattedHeadline: isSuvichar ? (rawSuvicharFormattedHeadline.trim() || finalTitle) : undefined,
          suvicharCategories: isSuvichar ? rawSuvicharCategories : undefined,
          healthCategories: isHealth ? rawHealthCategories : undefined,
          subheadline: resolvedSubheadline,
          speakerName: rawSpeakerName.trim() || undefined,
          speakerDesignation: rawSpeakerDesignation.trim() || undefined,
          statementQuotes: validStatements,
          status: rawStatus,
          author: currentUser?.name || currentUser?.username || 'एडमिन',
        }),
      });
      if (!saveResp.ok) {
        const errData = await saveResp.json().catch(() => ({}));
        console.error('[RawNews] Save failed:', errData?.error || saveResp.status);
        showAppError(errData?.error || `खबर सर्वर पर सेव नहीं हो सकी (HTTP ${saveResp.status})।`, 'रॉ न्यूज़ त्रुटि');
        return;
      }
      const saveData = await saveResp.json().catch(() => ({}));
      if (saveData?.homePost) {
        setLocalPosts((prev) => {
          const filtered = prev.filter((p) => p.id !== newRawPost.id && p.id !== saveData.homePost.id);
          const merged = [saveData.homePost, ...filtered];
          try {
            localStorage.setItem('app_news_posts_v2', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }

      if (isTextBreaking && rawStatus === 'Published') {
        try {
          addNotification({
            title: '⚡ ब्रेकिंग न्यूज़ अलर्ट (1 घंटे तक सक्रिय)',
            message: `${finalTitle}${rawLocation ? ` · ${rawLocation}` : ''}`,
            type: 'warning',
            timestamp: Date.now(),
            unread: true,
          });
        } catch {}
      }

      setIsRawNewsModalOpen(false);
      setRawText('');
      setRawHeadline('');
      setRawDescription('');
      setRawImageUrl('');
      setRawAdditionalImageUrl('');
      setRawMultiPhotos([]);
      setRawNewsType('image_breaking');
      setRawSubheadline('');
      setRawSuvicharCategories([]);
      setRawSuvicharCustomTopic('');
      setRawSuvicharBadge('🌅 आज का विचार');
      setRawSuvicharThoughtQuote('');
      setRawSuvicharFormattedHeadline('');
      setRawSuvicharChatGptPrompt('');
      setRawSuvicharIsUploadedGraphic(false);
      setRawHealthCategories([]);
      setRawHealthCustomTopic('');
      setRawHealthChatGptPrompt('');
      setRawBreakingHeadlines(['', '', '', '', '']);
      setRawBreakingSubheadlines(['', '', '']);
      setRawTextBreakingMode('headline_only');
      setRawSpeakerName('');
      setRawSpeakerDesignation('');
      setRawStatements(['', '', '']);

      if (onRefreshLiveNews) onRefreshLiveNews();
      window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));

      showAppSuccess(
        rawStatus === 'Published'
          ? 'रॉ न्यूज़ सफलतापूर्वक होम फ़ीड पर प्रकाशित की गई!'
          : 'रॉ न्यूज़ सुरक्षित कर ली गई!',
        'रॉ न्यूज़'
      );
    } catch (err) {
      console.error('Error saving raw news:', err);
      showAppError('रॉ न्यूज़ सहेजने में त्रुटि हुई।', 'त्रुटि');
    } finally {
      setRawSaving(false);
    }
  };

  // Back to Top button state & listener
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  useEffect(() => {
    const handleScroll = () => {
      if (typeof window !== 'undefined') {
        setShowBackToTop(window.scrollY > 300);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = 3 - bonusClaimScreenshots.length;
    if (remainingSlots <= 0) {
      setBonusClaimError('अधिकतम 3 स्क्रीनशॉट ही अपलोड किए जा सकते हैं।');
      return;
    }
    const toProcess = (Array.from(files) as File[]).slice(0, remainingSlots);
    toProcess.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const result = evt.target?.result as string;
        if (result) {
          setBonusClaimScreenshots((prev) => {
            if (prev.length >= 3) return prev;
            return [...prev, result];
          });
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemoveScreenshot = (index: number) => {
    setBonusClaimScreenshots((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmitBonusClaim = async () => {
    if (!bonusClaimPost) return;
    if (bonusClaimScreenshots.length === 0) {
      setBonusClaimError('कम से कम 1 और अधिकतम 3 स्क्रीनशॉट अपलोड करना अनिवार्य है (0 स्क्रीनशॉट की अनुमति नहीं है)।');
      return;
    }
    if (!currentUser?.email) {
      setBonusClaimError('कृपया क्लेम करने से पहले लॉगिन करें।');
      return;
    }
    setBonusClaimSubmitting(true);
    setBonusClaimError('');
    setBonusClaimSuccess('');
    try {
      const payload = {
        userId: currentUser.email,
        userEmail: currentUser.email,
        userName: currentUser.name || currentUser.username || 'यूज़र',
        newsItemId: bonusClaimPost.id,
        newsTitle: bonusClaimPost.title,
        rewardCoins: bonusClaimPost.rewardCoins || 100,
        screenshotUrls: bonusClaimScreenshots,
        screenshotUrl: bonusClaimScreenshots[0],
        graphicDownloadedAt: Date.now(),
      };
      const res = await fetch(getApiUrl('/api/rewards/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && !data.error) {
        setBonusClaimSuccess('✅ आपका बोनस क्लेम सफलतापूर्वक सबमिट हो गया! एडमिन अनुमोदन के पश्चात कॉइन्स जुड़ेंगे।');
        markBonusNewsClaimed(bonusClaimPost.id);
        setTimeout(() => {
          setBonusClaimPost(null);
          setBonusClaimScreenshots([]);
          setBonusClaimSuccess('');
        }, 2000);
      } else {
        setBonusClaimError(data.error || 'क्लेम सबमिट करने में विफल। पुनः प्रयास करें।');
      }
    } catch {
      setBonusClaimError('नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।');
    } finally {
      setBonusClaimSubmitting(false);
    }
  };

  const handleConfirmRemoveHighlight = () => {
    if (!confirmRemoveHighlightPost) return;
    const postId = confirmRemoveHighlightPost.id;
    setRemovedHighlightIds((prev) => {
      const updated = new Set(prev);
      updated.add(postId);
      try {
        localStorage.setItem('app_removed_highlight_news_ids_v1', JSON.stringify(Array.from(updated)));
      } catch {}
      return updated;
    });
    if (onToggleHighlightNews) {
      onToggleHighlightNews(postId);
    }
    setConfirmRemoveHighlightPost(null);
  };

  const [defaultThumbnailIds, setDefaultThumbnailIds] = useState<Set<string>>(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('app_default_thumbnail_news_ids_v1') : null;
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set();
  });

  const toggleDefaultThumbnail = (postId: string) => {
    setDefaultThumbnailIds((prev) => {
      const updated = new Set(prev);
      if (updated.has(postId)) {
        updated.delete(postId);
      } else {
        updated.add(postId);
      }
      try {
        localStorage.setItem('app_default_thumbnail_news_ids_v1', JSON.stringify(Array.from(updated)));
      } catch {}
      return updated;
    });
  };

  // Active Admin RSS & Web Link Sources News Integration
  const [activeRssPosts, setActiveRssPosts] = useState<NewsFeedPost[]>(() => getAllSyncedRssNewsPosts());

  useEffect(() => {
    // Purge any stale English dummy posts or test wire pollution from client storage
    try {
      const syncedRaw = localStorage.getItem('ai_news_admin_synced_rss_posts_v1');
      if (syncedRaw) {
        const parsed = JSON.parse(syncedRaw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(isRealHindiNews);
          if (cleaned.length !== parsed.length) {
            localStorage.setItem('ai_news_admin_synced_rss_posts_v1', JSON.stringify(cleaned));
            setActiveRssPosts(cleaned);
          }
        }
      }
      const localRaw = localStorage.getItem('app_news_posts_v2');
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(isRealHindiNews);
          if (cleaned.length !== parsed.length) {
            localStorage.setItem('app_news_posts_v2', JSON.stringify(cleaned));
            setLocalPosts(cleaned);
          }
        }
      }
    } catch {}

    // Synchronize server-authoritative approved IDs on mount
    syncAndMigrateLocalApprovals().then((serverSet) => {
      if (serverSet instanceof Set && serverSet.size > 0) {
        setApprovedRssIds((prev) => {
          const merged = new Set(prev);
          serverSet.forEach((id) => merged.add(id));
          return merged;
        });
      }
    }).catch(() => {});
  }, []);

  // Keep active RSS posts synchronized from cached data
  useEffect(() => {
    setActiveRssPosts(getAllSyncedRssNewsPosts());
  }, []);

  useEffect(() => {
    // Keep approved IDs strictly in sync with authoritative server posts
    if (Array.isArray(posts) && posts.length > 0) {
      const serverIds = new Set<string>();
      posts.forEach((p) => {
        if (p && p.id && (p.status === 'APPROVED' || p.status === 'published' || (p as any).approvalStatus === 'APPROVED' || (p as any).publicationStatus === 'PUBLISHED' || p.isApproved === true)) {
          serverIds.add(p.id);
        }
      });
      if (serverIds.size > 0) {
        setApprovedRssIds((prev) => {
          const next = new Set(prev);
          serverIds.forEach((id) => next.add(id));
          return next;
        });
      }
    }
  }, [posts]);

  useEffect(() => {
    const handleRssUpdate = () => {
      setActiveRssPosts(getAllSyncedRssNewsPosts());
      syncAndMigrateLocalApprovals().then((serverSet) => {
        if (serverSet instanceof Set && serverSet.size > 0) {
          setApprovedRssIds((prev) => {
            const merged = new Set(prev);
            serverSet.forEach((id) => merged.add(id));
            return merged;
          });
        }
      }).catch(() => {});
    };
    const handleFeedRefresh = () => {
      setActiveRssPosts(getAllSyncedRssNewsPosts());
      syncAndMigrateLocalApprovals().then((serverSet) => {
        if (serverSet instanceof Set && serverSet.size > 0) {
          setApprovedRssIds((prev) => {
            const merged = new Set(prev);
            serverSet.forEach((id) => merged.add(id));
            return merged;
          });
        }
      }).catch(() => {});
    };
    const handleCategoriesUpdate = () => {
      setFeedCategories(applySavedCategoryOrder(getActiveCategories()));
    };
    const loadChannels = () => {
      fetchRemoteRestrictedChannels().then((remote) => {
        if (Array.isArray(remote) && remote.length > 0) {
          const names = remote.map((r) => r.channelName || (r as any).name).filter(Boolean);
          const presets = getSavedNewsChannels();
          const merged = Array.from(new Set([...names, ...presets]));
          setSavedChannels(merged);
        } else {
          setSavedChannels(getSavedNewsChannels());
        }
      }).catch(() => {
        setSavedChannels(getSavedNewsChannels());
      });
    };
    loadChannels();
    const handleChannelsUpdate = () => {
      loadChannels();
    };
    const handleApprovedUpdate = () => {
      syncAndMigrateLocalApprovals().then((serverSet) => {
        setApprovedRssIds(serverSet instanceof Set ? serverSet : new Set<string>());
      }).catch(() => {
        setApprovedRssIds(new Set<string>());
      });
    };

    window.addEventListener('ai_news_admin_rss_sources_updated', handleRssUpdate);
    window.addEventListener('ai_news_feed_refresh_needed', handleFeedRefresh);
    window.addEventListener('ai_news_unified_categories_updated', handleCategoriesUpdate);
    window.addEventListener('ai_news_categories_updated', handleCategoriesUpdate);
    window.addEventListener('ai_news_channels_updated', handleChannelsUpdate);
    window.addEventListener('ai_news_saved_channels_updated', handleChannelsUpdate);
    window.addEventListener('ai_news_restricted_channels_updated', handleChannelsUpdate);
    window.addEventListener('ai_news_approved_rss_updated', handleApprovedUpdate);

    return () => {
      window.removeEventListener('ai_news_admin_rss_sources_updated', handleRssUpdate);
      window.removeEventListener('ai_news_feed_refresh_needed', handleFeedRefresh);
      window.removeEventListener('ai_news_unified_categories_updated', handleCategoriesUpdate);
      window.removeEventListener('ai_news_categories_updated', handleCategoriesUpdate);
      window.removeEventListener('ai_news_channels_updated', handleChannelsUpdate);
      window.removeEventListener('ai_news_saved_channels_updated', handleChannelsUpdate);
      window.removeEventListener('ai_news_restricted_channels_updated', handleChannelsUpdate);
      window.removeEventListener('ai_news_approved_rss_updated', handleApprovedUpdate);
    };
  }, []);

  // Merge active RSS/Web posts with database news posts seamlessly
  const getDeletedIds = (): Set<string> => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('app_deleted_news_ids_v1') : null;
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set();
  };

  // Merge active RSS/Web posts with database news posts seamlessly & filter out items older than 7 days
  const combinedPosts = useMemo(() => {
    const deletedIds = getDeletedIds();
    const safeLocalPosts = Array.isArray(localPosts) ? localPosts.filter(Boolean) : [];
    const existingIds = new Set(safeLocalPosts.map((p) => p.id));

    // P0 SECURITY INVARIANT:
    // For regular users (!canModerate), the server response (safeLocalPosts) from /api/news-posts
    // is the SOLE AUTHORITATIVE feed. Untrusted posts from localStorage can NEVER be injected into the public feed!
    if (!canModerate) {
      return safeLocalPosts.filter((p) => {
        if (!p || !p.id || deletedIds.has(p.id)) return false;
        const status = String(p.status || '').toLowerCase();
        const isExplicitlyPublished =
          status === 'published' ||
          status === 'approved' ||
          status === 'pre_published' ||
          Boolean((p as any).isPublished) ||
          Boolean((p as any).isPrePublished) ||
          Boolean((p as any).isApproved);
        if (isExplicitlyPublished) return true;
        return isRssPostApproved(p, approvedRssIds);
      });
    }

    // For admins (canModerate):
    // Active RSS posts from moderation sync can appear in the admin pending queue
    const safeRssPosts = Array.isArray(activeRssPosts) ? activeRssPosts.filter(Boolean) : [];
    const normalizeUrl = (u?: string) => (u || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/+$/, '').split('?')[0];
    const existingUrls = new Set(safeLocalPosts.map((p) => normalizeUrl(p.sourceUrl)).filter((u) => u.length > 8));
    const activeRssFiltered = filterActiveNews(safeRssPosts);
    const localPostsFiltered = filterActiveNews(safeLocalPosts);
    const newFromRss = activeRssFiltered.filter((p) => {
      if (!p || !p.id) return false;
      if (existingIds.has(p.id) || deletedIds.has(p.id)) return false;
      const norm = normalizeUrl(p.sourceUrl);
      if (norm.length > 8 && existingUrls.has(norm)) return false;
      return true;
    });
    const validPosts = localPostsFiltered.filter((p) => p && p.id && !deletedIds.has(p.id));

    const rawList = [...newFromRss, ...validPosts];

    // Deduplicate by clean title and URL so duplicate cards never appear on feed
    const seenTitles = new Set<string>();
    const seenPostUrls = new Set<string>();
    const deduplicatedList: NewsFeedPost[] = [];

    for (const p of rawList) {
      if (!p || !p.id) continue;
      const cleanTitle = (p.title || p.headline || '').trim().toLowerCase().replace(/[^\w\u0900-\u097F]/g, '');
      const cleanUrl = normalizeUrl(p.sourceUrl);
      if (cleanTitle && seenTitles.has(cleanTitle)) continue;
      if (cleanUrl.length > 8 && seenPostUrls.has(cleanUrl)) continue;

      if (cleanTitle) seenTitles.add(cleanTitle);
      if (cleanUrl.length > 8) seenPostUrls.add(cleanUrl);
      deduplicatedList.push(p);
    }

    // Part M: Both Home Feed and Video Feed must show the newest approved/published content first
    deduplicatedList.sort((a, b) => {
      const timeA = Math.max(
        typeof (a as any)?.approvedAt === 'number' ? (a as any).approvedAt : 0,
        typeof a?.timestamp === 'number' ? a.timestamp : new Date(a?.timestamp || 0).getTime()
      );
      const timeB = Math.max(
        typeof (b as any)?.approvedAt === 'number' ? (b as any).approvedAt : 0,
        typeof b?.timestamp === 'number' ? b.timestamp : new Date(b?.timestamp || 0).getTime()
      );
      if ((timeB || 0) !== (timeA || 0)) {
        return (timeB || 0) - (timeA || 0);
      }
      return String(b?.id || '').localeCompare(String(a?.id || ''));
    });

    return deduplicatedList;
  }, [posts, localPosts, activeRssPosts, canModerate, approvedRssIds]);

  // Bonus News Graphic Download Listener: triggers bonus claim popup
  useEffect(() => {
    const handleBonusGraphicDownloaded = (e: any) => {
      const newsId = e.detail?.newsId;
      if (!newsId) return;
      const target = combinedPosts.find((p) => p.id === newsId);
      if (target && target.isBonus) {
        setBonusClaimPost(target);
        setBonusClaimScreenshots([]);
        setBonusClaimError('');
        setBonusClaimSuccess('');
      }
    };
    window.addEventListener('ai_news_bonus_graphic_downloaded', handleBonusGraphicDownloaded);
    return () => window.removeEventListener('ai_news_bonus_graphic_downloaded', handleBonusGraphicDownloaded);
  }, [combinedPosts]);

  const toggleSelectNews = (id: string) => {
    setSelectedNewsIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkHighlight = () => {
    if (!onToggleHighlightNews) return;
    selectedNewsIds.forEach((id) => onToggleHighlightNews(id));
    setSelectedNewsIds([]);
  };

  const handleBulkDelete = () => {
    if (!onDeleteNews) return;
    showAppConfirm({
      title: 'खबरें हटाएं',
      message: `क्या आप चुनी गई ${selectedNewsIds.length} खबरों को हटाना चाहते हैं?`,
      confirmText: 'हाँ, हटाएं',
      cancelText: 'रद्द करें',
      isDestructive: true,
      onConfirm: () => {
        selectedNewsIds.forEach((id) => onDeleteNews(id));
        setSelectedNewsIds([]);
      },
    });
  };

  const isValidNewsThumbnail = (url: string | null | undefined): boolean => {
    if (!url || typeof url !== 'string') return false;
    const clean = url.trim().toLowerCase();
    if (
      !clean.startsWith('http://') &&
      !clean.startsWith('https://') &&
      !clean.startsWith('/assets/') &&
      !clean.startsWith('/uploads/') &&
      !clean.startsWith('data:image/')
    ) {
      return false;
    }
    if (
      clean.includes('photo-1585829365295-ab7cd400c167') ||
      clean.includes('placeholder_news_search_16x9') ||
      clean.includes('typewriter') ||
      clean.includes('olympia') ||
      clean.includes('sample_news_bus') ||
      clean.includes('/default-img/') ||
      /\/grey-\d+x\d+/i.test(clean)
    ) {
      return false;
    }
    return true;
  };

  const isFallbackThumbnail = (url: string | null | undefined): boolean => {
    if (!url || typeof url !== 'string') return true;
    const clean = url.trim().toLowerCase();
    return clean.includes('internet_photo_search_fallback') || clean.includes('sample_news_bus') || clean.includes('placeholder');
  };

  // Thumbnail resolver supporting Source, Default, and Manual (fallback to supplied Internet Photo Search asset)
  const getPostThumbnail = (post: NewsFeedPost) => {
    if (isValidNewsThumbnail(post.manualThumbnailUrl) && (post.imageSource === 'manual' || !isValidNewsThumbnail(post.imageUrl))) {
      return post.manualThumbnailUrl!;
    }
    if (post.imageSource === 'manual' && isValidNewsThumbnail(post.imageUrl)) {
      return post.imageUrl!;
    }
    if (isValidNewsThumbnail(post.imageUrl)) {
      return post.imageUrl!;
    }
    if (isValidNewsThumbnail(post.thumbnail)) {
      return post.thumbnail!;
    }
    if (isValidNewsThumbnail(post.image)) {
      return post.image!;
    }
    if (Array.isArray(post.additionalPhotos) && isValidNewsThumbnail(post.additionalPhotos[0])) {
      return post.additionalPhotos[0];
    }
    return '/assets/internet_photo_search_fallback.jpg';
  };

  // Derive visiblePosts for non-admin readers (unapproved RSS items excluded; web links bypass directly)
  const visiblePosts = useMemo(() => {
    if (canModerate) return combinedPosts;
    return combinedPosts.filter((p) => isRssPostApproved(p, approvedRssIds));
  }, [combinedPosts, canModerate, approvedRssIds]);

  const pendingRssCount = useMemo(() => {
    return combinedPosts.filter((p) => p.id && (p.id.startsWith('rss-') || p.id.startsWith('web-')) && !isRssPostApproved(p, approvedRssIds)).length;
  }, [combinedPosts, approvedRssIds]);

  const publishedCount = useMemo(() => {
    return combinedPosts.filter((p) => isRssPostApproved(p, approvedRssIds)).length;
  }, [combinedPosts, approvedRssIds]);

  const bonusCount = useMemo(() => {
    return combinedPosts.filter((p) => p.isBonus && (canModerate || isRssPostApproved(p, approvedRssIds))).length;
  }, [combinedPosts, canModerate, approvedRssIds]);

  // Priority 1: Authoritative favorites resolution: Only count & show eligible valid stories for current user
  const validFavoritePosts = useMemo(() => {
    if (!userFavorites || userFavorites.size === 0) return [];
    return combinedPosts.filter(
      (p) => userFavorites.has(p.id) && (canModerate || isRssPostApproved(p, approvedRssIds))
    );
  }, [combinedPosts, userFavorites, canModerate, approvedRssIds]);

  const favoriteCount = validFavoritePosts.length;

  // Priority 1: Reconcile orphaned/stale favorite IDs that no longer exist in published news
  useEffect(() => {
    if (!combinedPosts || combinedPosts.length === 0 || !userFavorites || userFavorites.size === 0) return;
    const existingIds = new Set(combinedPosts.map((p) => p.id));
    const validIds = Array.from(userFavorites).filter((id) => existingIds.has(id));
    if (validIds.length !== userFavorites.size) {
      setUserFavorites(new Set(validIds));
      try {
        const cleanEmail = (currentUser?.email || '').toLowerCase().trim();
        const key = cleanEmail ? `ai_news_user_favorites_${cleanEmail}` : 'ai_news_user_favorites_anonymous';
        localStorage.setItem(key, JSON.stringify(validIds));
      } catch {}
    }
  }, [combinedPosts, userFavorites, currentUser?.email]);

  // Filter posts from combined feed (Admin Date, Channel, Pending News, Published News, Bonus News & Dynamic Category Filters)
  const filteredPosts = useMemo(() => {
    const now = Date.now();
    const retentionLimitMs = (retentionConfig?.durationHours || 72) * 3600 * 1000 || THREE_DAYS_MS;

    const baseFiltered = combinedPosts.filter((p) => {
      if (String(p?.title || '').includes('धैर्य का सागर जब मौन होता है')) {
        return false;
      }
      // 0a. Strict Category / Regional Scope Check (manual raw news items bypass RSS regional scope filter)
      if (!isManualRawNewsPost(p) && !isPostMatchingAssignedCategory(p)) {
        return false;
      }

      // 0b. 3-Day (72-Hour) Auto-Delete Retention Rule when enabled
      if (retentionConfig?.enabled) {
        const pTime =
          (typeof p?.timestamp === 'number' && !isNaN(p.timestamp) && p.timestamp > 0 ? p.timestamp : 0) ||
          ((p as any)?.publishedAt ? new Date((p as any).publishedAt).getTime() : 0) ||
          ((p as any)?.createdAt ? new Date((p as any).createdAt).getTime() : 0) ||
          0;
        if (pTime > 0 && now - pTime > retentionLimitMs) {
          return false;
        }
      }

      // 1. Normal users cannot see unapproved RSS/Web feed items
      const isFeed = Boolean(p.id && (p.id.startsWith('rss-') || p.id.startsWith('web-')));
      if (!canModerate && isFeed && !isRssPostApproved(p, approvedRssIds)) {
        return false;
      }

      // 2. Admin Pending News Filter: show ONLY unapproved RSS/Web items
      if (canModerate && adminPendingOnly) {
        if (!p.id || (!p.id.startsWith('rss-') && !p.id.startsWith('web-')) || isRssPostApproved(p, approvedRssIds)) {
          return false;
        }
      }

      // 2b. Admin Published News Filter: show ONLY published/approved items
      if (canModerate && adminPublishedOnly) {
        if (!isRssPostApproved(p, approvedRssIds)) {
          return false;
        }
      }

      // 2c. Admin Bonus News Filter: show ONLY bonus news
      if (canModerate && adminBonusOnly) {
        if (!p.isBonus) {
          return false;
        }
      }

      // 3. Admin Channel Filter (Matches sourceChannel)
      if (canModerate && adminFilterChannel) {
        const cleanChan = cleanViewerChannel(p.sourceChannel).toLowerCase();
        const filterChan = adminFilterChannel.toLowerCase();
        if (!cleanChan.includes(filterChan) && !filterChan.includes(cleanChan)) {
          return false;
        }
      }

      // 4. Category Filter
      if (selectedCategory === 'favorites') {
        return userFavorites.has(p.id);
      }
      if (selectedCategory === 'local_alerts') {
        return true;
      }
      if (selectedCategory === 'all') return true;
      if (selectedCategory === 'breaking') return p.breaking;
      const catObj = feedCategories.find((c) => c.id === selectedCategory);
      const catName = catObj ? catObj.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim().toLowerCase() : selectedCategory.toLowerCase();
      const postCat = (p.category || '').toLowerCase();
      const postCatName = (p.categoryName || '').toLowerCase();
      const matchesCat = postCat === selectedCategory.toLowerCase() || postCatName.includes(catName) || catName.includes(postCatName);
      if (!matchesCat) return false;
      if (selectedSubCategory.trim()) {
        const subLow = selectedSubCategory.trim().toLowerCase();
        const hay = `${(p as any).subCategory || ''} ${p.district || ''} ${p.location || ''} ${p.title || ''}`.toLowerCase();
        return hay.includes(subLow);
      }
      return true;
    });

    const getPostTime = (p: any): number => {
      const approvedMs = typeof p?.approvedAt === 'number' && !isNaN(p.approvedAt) && p.approvedAt > 0 ? p.approvedAt : 0;
      const pubMs = p?.publishedAt ? new Date(p.publishedAt).getTime() : 0;
      const tsMs = typeof p?.timestamp === 'number' && !isNaN(p.timestamp) && p.timestamp > 0 ? p.timestamp : 0;
      const createdMs = p?.createdAt ? new Date(p.createdAt).getTime() : 0;
      const best = Math.max(approvedMs, isNaN(pubMs) ? 0 : pubMs, tsMs, isNaN(createdMs) ? 0 : createdMs);
      return best > 0 ? best : 0;
    };

    // Requirement: Master Admin & Admin Feed Sorting
    // All news and especially Pending news MUST be sorted with the latest item first (descending timestamp)
    if (canModerate) {
      return [...baseFiltered].sort((a, b) => {
        const timeA = getPostTime(a);
        const timeB = getPostTime(b);
        if (timeB !== timeA) {
          return timeB - timeA;
        }
        return String(b?.id || '').localeCompare(String(a?.id || ''));
      });
    }

    // Part 18: Local News Personalization & User Preferences Priority Ranking
    const hasPrefs = Boolean(
      selectedCategory === 'local_alerts' ||
      userDistrict ||
      userState ||
      localAlertPrefs?.district ||
      localAlertPrefs?.state ||
      (localAlertPrefs?.categories && localAlertPrefs.categories.length > 0) ||
      (localAlertPrefs?.topics && localAlertPrefs.topics.length > 0)
    );
    if (hasPrefs) {
      const cleanDist = (localAlertPrefs?.district || userDistrict || '').toLowerCase();
      const cleanSt = (localAlertPrefs?.state || userState || '').toLowerCase();
      const prefCats = (localAlertPrefs?.categories || []).map((c: string) => c.toLowerCase());
      const prefTopics = (localAlertPrefs?.topics || []).map((t: string) => t.toLowerCase());

      return baseFiltered.sort((a, b) => {
        const getPriorityScore = (post: any): number => {
          const explicitDist = (post.subCategory || post.targetDistrict || post.district || '').toLowerCase();
          const explicitSt = (post.targetState || '').toLowerCase();
          const loc = (post.location || post.district || '').toLowerCase();
          const title = (post.title || '').toLowerCase();
          const desc = (post.summary || post.description || '').toLowerCase();
          const cat = (post.category || post.categoryName || '').toLowerCase();

          // Priority 1: User's District / Sub-Category
          if (cleanDist && explicitDist && (explicitDist === cleanDist || explicitDist.includes(cleanDist) || cleanDist.includes(explicitDist))) {
            return 350;
          }
          if (cleanDist && (loc.includes(cleanDist) || title.includes(cleanDist) || desc.includes(cleanDist))) {
            return 300;
          }
          // Priority 2: User's State
          if (cleanSt && ((explicitSt && explicitSt.includes(cleanSt)) || cat.includes(cleanSt) || loc.includes(cleanSt) || title.includes(cleanSt) || desc.includes(cleanSt))) {
            return 200;
          }
          // Priority 3: Selected Category / Topic match
          if (prefCats.length > 0 && prefCats.some((c: string) => cat.includes(c) || c.includes(cat))) {
            return 100;
          }
          if (prefTopics.length > 0 && prefTopics.some((t: string) => title.includes(t) || desc.includes(t))) {
            return 100;
          }
          return 0;
        };

        const scoreA = getPriorityScore(a);
        const scoreB = getPriorityScore(b);

        if (scoreA !== scoreB) {
          return scoreB - scoreA;
        }

        return getPostTime(b) - getPostTime(a);
      });
    }

    return [...baseFiltered].sort((a, b) => getPostTime(b) - getPostTime(a));
  }, [combinedPosts, canModerate, adminPendingOnly, adminPublishedOnly, adminBonusOnly, adminFilterChannel, selectedCategory, selectedSubCategory, feedCategories, approvedRssIds, userDistrict, userState, localAlertPrefs, userFavorites, retentionConfig]);

  const breakingPosts = visiblePosts.filter((p) => p.breaking).length > 0
    ? visiblePosts.filter((p) => p.breaking)
    : visiblePosts.slice(0, 6);

  // Identify highlights (Mode A: Pinned, Mode B: Highlighted Board, with active Web Feed presence)
  const highlightPosts = useMemo(() => {
    const deletedIds = getDeletedIds();
    const serverVerifiedIds = new Set((Array.isArray(localPosts) ? localPosts : []).map((p) => p.id));
    const isStrictlyApproved = (p: any): boolean => {
      if (!p || !p.id) return false;
      if (deletedIds.has(p.id)) return false;

      // P0 SECURITY INVARIANT:
      // Must be present in server-verified posts! LocalStorage tampering cannot inject unverified posts.
      if (!serverVerifiedIds.has(p.id)) return false;

      // Must pass server-authoritative approval check
      if (!isRssPostApproved(p, approvedRssIds)) return false;

      const status = (p.status || '').toUpperCase();
      const approvalStatus = (p.approvalStatus || '').toUpperCase();
      const publicationStatus = (p.publicationStatus || '').toUpperCase();

      // P0 Invariant: Missing approval status is always hidden
      if (!status && !approvalStatus) return false;
      if (status === 'REJECTED' || approvalStatus === 'REJECTED' || status === 'DRAFT' || publicationStatus === 'DRAFT' || p.isApproved === false) return false;
      if (status === 'PENDING_APPROVAL' || status === 'PENDING' || approvalStatus === 'PENDING_APPROVAL' || approvalStatus === 'PENDING') return false;

      // P0 Invariant: Must be server-verified APPROVED + PUBLISHED; local storage IDs alone cannot promote unapproved posts
      const isApproved = status === 'APPROVED' || approvalStatus === 'APPROVED' || p.isApproved === true;
      const isPublished = publicationStatus === 'PUBLISHED' || status === 'PUBLISHED' || p.isPublished === true || status === 'APPROVED';
      return Boolean(isApproved && isPublished);
    };

    const unremovedFiltered = filteredPosts.filter(
      (p) => !removedHighlightIds.has(p.id) && !String(p.title || '').includes('धैर्य का सागर जब मौन होता है')
    );
    const pinnedPosts = unremovedFiltered.filter((p) => (p.isPinned || (p as any).pinned) && isStrictlyApproved(p));
    const boardPosts = unremovedFiltered.filter((p) => (adminNotificationBoardIds.has(p.id) || p.isHighlighted) && isStrictlyApproved(p));

    // Combine Mode A (Pinned) and Mode B (Manually Highlighted by Admin/Master Admin — NO auto-highlight)
    const combinedHighlight = Array.from(new Set([...pinnedPosts, ...boardPosts]));
    return combinedHighlight.slice(0, 9);
  }, [filteredPosts, removedHighlightIds, adminNotificationBoardIds, localPosts, approvedRssIds]);

  // 1. Ticker State: Single News visible, auto-changes every 4 seconds
  const [currentTickerIndex, setCurrentTickerIndex] = useState<number>(0);
  const [isTickerHovered, setIsTickerHovered] = useState<boolean>(false);

  useEffect(() => {
    if (breakingPosts.length <= 1 || isTickerHovered) return;
    const interval = setInterval(() => {
      setCurrentTickerIndex((prev) => (prev + 1) % breakingPosts.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [breakingPosts.length, isTickerHovered]);

  // Track mobile vs desktop screen for Highlights Board (1 card on mobile, 3 cards on desktop/web)
  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobileScreen(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const highlightItemsPerPage = isMobileScreen ? 1 : 3;
  const totalHighlightPages = Math.max(1, Math.ceil(highlightPosts.length / highlightItemsPerPage));
  const [highlightPageIndex, setHighlightPageIndex] = useState<number>(0);
  const [isHighlightHovered, setIsHighlightHovered] = useState<boolean>(false);

  // Auto-slide Highlights pages every 5 seconds
  useEffect(() => {
    if (totalHighlightPages <= 1 || isHighlightHovered) return;
    const interval = setInterval(() => {
      setHighlightPageIndex((prev) => (prev + 1) % totalHighlightPages);
    }, 5000);
    return () => clearInterval(interval);
  }, [totalHighlightPages, isHighlightHovered]);

  const safeHighlightPageIndex = highlightPageIndex % totalHighlightPages;
  const visibleHighlightPosts = highlightPosts.slice(
    safeHighlightPageIndex * highlightItemsPerPage,
    safeHighlightPageIndex * highlightItemsPerPage + highlightItemsPerPage
  );

  // Text-to-speech for Hindi full article
  const handleSpeak = (text: string, postId: string) => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking && speakingPostId === postId) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setSpeakingPostId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'hi-IN';
    utterance.rate = 1.0;
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingPostId(null);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakingPostId(null);
    };
    setIsSpeaking(true);
    setSpeakingPostId(postId);
    window.speechSynthesis.speak(utterance);
  };

  const handleShare = (post: NewsFeedPost) => {
    if (navigator.share) {
      navigator.share({
        title: post.title,
        text: post.summary,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${post.title}\n\n${post.summary}\n\n- AI News Maker`);
      setCopiedId(post.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const currentTickerPost = breakingPosts[currentTickerIndex] || breakingPosts[0];

  return (
    <div className="min-h-screen bg-[#070D1E] text-slate-100 pb-24 transition-colors">
      {/* Admin Filter Bar */}
      {canModerate && (
        <>
          {/* Mobile-Only Admin Layout (Part 6 & 12): Sticky Frozen Single Clean Row with 4 Buttons */}
          <div className="sm:hidden sticky top-14 z-30 px-3 pt-2.5 pb-2 bg-slate-900/95 border-b border-amber-500/30 backdrop-blur-md shadow-md">
            <div className="grid grid-cols-4 gap-1.5 w-full">
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-1 py-1.5 flex items-center justify-center shadow-xs">
                <select
                  value={adminFilterChannel}
                  onChange={(e) => setAdminFilterChannel(e.target.value)}
                  className="bg-transparent text-amber-300 text-[10px] font-bold outline-none cursor-pointer w-full text-center truncate"
                >
                  <option value="" className="bg-slate-900 text-white">सभी चैनल</option>
                  {savedChannels.map((c: any, idx) => {
                    const chanName = typeof c === 'string' ? c : (c.channelName || c.name || '');
                    if (!chanName) return null;
                    return (
                      <option key={`${c.id || chanName}-${idx}`} value={chanName} className="bg-slate-900 text-white">
                        {chanName}
                      </option>
                    );
                  })}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAdminPublishedOnly(!adminPublishedOnly);
                  if (!adminPublishedOnly) setAdminPendingOnly(false);
                }}
                className={`py-1.5 px-1 rounded-xl text-center flex items-center justify-center gap-1 active:scale-95 transition shadow-xs cursor-pointer border text-[10px] truncate ${
                  adminPublishedOnly
                    ? 'bg-emerald-600 text-white border-emerald-500 font-black'
                    : 'bg-slate-50 dark:bg-slate-950 text-emerald-700 dark:text-emerald-300 border-slate-200 dark:border-slate-800 font-bold'
                }`}
              >
                <span>✅ प्रकाशित ({publishedCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setAdminBonusOnly(!adminBonusOnly)}
                className={`py-1.5 px-1 rounded-xl text-center flex items-center justify-center gap-1 active:scale-95 transition shadow-xs cursor-pointer border text-[10px] truncate ${
                  adminBonusOnly
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                    : 'bg-slate-50 dark:bg-slate-950 text-amber-700 dark:text-amber-300 border-slate-200 dark:border-slate-800 font-bold'
                }`}
              >
                <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                <span className="truncate">बोनस ({bonusCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAdminPendingOnly(!adminPendingOnly);
                  if (!adminPendingOnly) setAdminPublishedOnly(false);
                }}
                className={`py-1.5 px-1 rounded-xl text-center flex items-center justify-center gap-1 active:scale-95 transition shadow-xs cursor-pointer border text-[10px] truncate ${
                  adminPendingOnly
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                    : 'bg-slate-950 text-amber-300 border-slate-800 font-bold'
                }`}
                title="लंबित RSS खबरें देखें"
              >
                <span className="truncate">⏳ लंबित ({pendingRssCount})</span>
              </button>
            </div>
          </div>

          {/* Desktop Admin Bar (Sticky on scroll for Admin & Master Admin) */}
          <div className="hidden sm:block sticky top-14 z-30 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-amber-500/30 text-slate-800 dark:text-white px-3 sm:px-6 lg:px-8 py-2.5 shadow-sm dark:shadow-xl backdrop-blur-md">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-bold text-amber-300">
                एडमिन फ़िल्टर (होम फ़ीड)
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">

              {/* 2. Channel Filter */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">चैनल:</span>
                <select
                  value={adminFilterChannel}
                  onChange={(e) => setAdminFilterChannel(e.target.value)}
                  className="bg-transparent text-amber-700 dark:text-amber-300 text-xs font-bold outline-none cursor-pointer max-w-[130px]"
                >
                  <option value="" className="bg-slate-900 text-white">सभी चैनल</option>
                  {savedChannels.map((c: any, idx) => {
                    const chanName = typeof c === 'string' ? c : (c.channelName || c.name || '');
                    if (!chanName) return null;
                    return (
                      <option key={`${c.id || chanName}-${idx}`} value={chanName} className="bg-slate-900 text-white">
                        {chanName}
                      </option>
                    );
                  })}
                </select>
                {adminFilterChannel && (
                  <button
                    type="button"
                    onClick={() => setAdminFilterChannel('')}
                    className="text-[10px] text-red-400 hover:text-red-300 font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* 3. Published News Toggle */}
              <button
                type="button"
                onClick={() => {
                  setAdminPublishedOnly(!adminPublishedOnly);
                  if (!adminPublishedOnly) setAdminPendingOnly(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  adminPublishedOnly
                    ? 'bg-emerald-600 text-white font-black shadow-md'
                    : 'bg-slate-100 dark:bg-slate-950 text-emerald-700 dark:text-emerald-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span>✅ प्रकाशित खबरें ({publishedCount})</span>
              </button>

              {/* 4. Bonus News Toggle */}
              <button
                type="button"
                onClick={() => setAdminBonusOnly(!adminBonusOnly)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  adminBonusOnly
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : 'bg-slate-100 dark:bg-slate-950 text-amber-700 dark:text-amber-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>बोनस खबरें ({bonusCount})</span>
              </button>

              {/* 5. RSS Pending Approval Toggle (Strictly sorted by Latest Pending First) */}
              <button
                type="button"
                onClick={() => {
                  setAdminPendingOnly(!adminPendingOnly);
                  if (!adminPendingOnly) setAdminPublishedOnly(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  adminPendingOnly
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : 'bg-slate-950 text-amber-300 border border-slate-800 hover:border-slate-700'
                }`}
                title="केवल पेंडिंग RSS खबरें देखें (नवीनतम पेंडिंग खबर सबसे पहले दिखेगी)"
              >
                <span>⏳ पेंडिंग RSS ({pendingRssCount})</span>
                {adminPendingOnly && <span className="text-[10px] bg-slate-900/80 text-amber-300 px-1.5 py-0.2 rounded font-black">नवीनतम</span>}
              </button>

              {/* 6. RSS 10-Minute Auto-Sync Interactive Button */}
              <button
                type="button"
                onClick={() => triggerAdminRssSync(true)}
                disabled={isAutoSyncingRss}
                className="px-2.5 py-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 text-slate-300 text-[11px] font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                title="RSS फ़ीड हर 10 मिनट में स्वचालित सिंक होती है — अभी सिंक करने के लिए क्लिक करें"
              >
                <RefreshCw className={`w-3 h-3 text-amber-400 ${isAutoSyncingRss ? 'animate-spin' : ''}`} />
                <span>{isAutoSyncingRss ? 'सिंक हो रहा है...' : '10 मि. ऑटो-सिंक'}</span>
              </button>

              {/* Category Selector inside Sticky Admin Bar */}
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="px-2.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer transition max-w-[180px]"
                title="खबरों की श्रेणी चुनें या क्रम बदलें"
              >
                <span className="truncate">
                  श्रेणी चुनें: {selectedCategory === 'all' ? 'सभी खबरें' : selectedCategory === 'favorites' ? 'पसंदीदा' : selectedCategory === 'local_alerts' ? 'लोकल अलर्ट' : (selectedCatObj?.name || selectedCategory)}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              </button>

              {/* Raw News Button */}
              <button
                type="button"
                onClick={() => setIsRawNewsModalOpen(true)}
                className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white rounded-lg text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
                title="रॉ न्यूज़ जोड़ें"
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span>+ रॉ न्यूज़</span>
              </button>
            </div>
          </div>
        </div>
        </>
      )}
      {/* Centered Container: All boxes share the exact same width and alignment */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-28 md:pb-32 space-y-6">

        {/* Daily Download Quota Summary (Graphic + Video Limits for Regular Users; Hidden for Master Admin) */}
        {!isUserMasterAdmin(currentUser) && (
        <div className="grid grid-cols-2 gap-2.5 w-full">
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
                <Palette className="w-3.5 h-3.5 text-red-400" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-slate-400 block truncate">दैनिक ग्राफ़िक सीमा</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {canModerate || dailyQuotaStatus?.unlimited
                    ? 'असीमित'
                    : `शेष: ${effectiveRemainingQuota} / ${dailyQuotaStatus?.maxAllowed || dailyQuotaStatus?.dailyQuota || 10}`}
                </span>
              </div>
            </div>
            {!canModerate && !dailyQuotaStatus?.unlimited && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">
                बनाए: {dailyQuotaStatus?.usedToday ?? dailyQuotaStatus?.downloadsToday ?? 0}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/30 flex items-center justify-center shrink-0">
                <Video className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-slate-400 block truncate">दैनिक वीडियो सीमा</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {canModerate || videoQuotaStatus?.unlimited
                    ? 'असीमित'
                    : `शेष: ${videoQuotaStatus?.remainingToday ?? 0} / ${videoQuotaStatus?.limit ?? 0}`}
                </span>
              </div>
            </div>
            {!canModerate && !videoQuotaStatus?.unlimited && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 shrink-0">
                बनाए: {videoQuotaStatus?.usedToday ?? 0}
              </span>
            )}
          </div>
        </div>
        )}

        {/* 3-Card Summary Row (Phase 4: Admin shows Raw News, Pending News & Refresh; Users show Coins, Remaining Graphics & Refresh) */}
        <div className="grid grid-cols-3 gap-2 md:hidden w-full">
          {canModerate ? (
            /* ADMIN SHORTCUT CARDS (Part 4.2) */
            <>
              {/* Card 1: Raw News */}
              <button
                type="button"
                onClick={() => setIsRawNewsModalOpen(true)}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 text-white shadow-xs hover:from-red-500 hover:to-amber-500 active:scale-95 transition-all duration-150 cursor-pointer text-center"
                title="रॉ न्यूज़ जोड़ें"
              >
                <div className="flex items-center gap-1 font-black text-xs">
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>+ रॉ न्यूज़</span>
                </div>
                <span className="text-[10px] font-bold text-white/90 mt-0.5">कच्ची खबर जोड़ें</span>
              </button>

              {/* Card 2: Analytics */}
              <button
                type="button"
                onClick={() => {
                  fetch(getApiUrl('/api/analytics/feed-summary?type=news'))
                    .then(r => r.json())
                    .then(d => { if (d.success) setNewsAnalyticsData(d); })
                    .catch(() => {});
                  setIsNewsAnalyticsOpen(true);
                }}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl border shadow-xs active:scale-95 transition-all duration-150 cursor-pointer text-center bg-gradient-to-br from-blue-600/20 to-indigo-600/20 text-blue-300 border-blue-500/40"
                title="न्यूज़ एनालिटिक्स देखें"
              >
                <div className="flex items-center gap-1 font-black text-xs">
                  <BarChart3 className="w-4 h-4 shrink-0 text-blue-400" />
                  <span>एनालिटिक्स</span>
                </div>
                <span className="text-[10px] font-bold text-slate-300 mt-0.5">व्यूज़ व डाउनलोड्स</span>
              </button>

              {/* Card 3: Refresh Button */}
              <button
                type="button"
                disabled={isSyncingNews}
                onClick={() => {
                  if (onRefreshLiveNews && !isSyncingNews) {
                    onRefreshLiveNews();
                  }
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 active:scale-95 transition-all duration-150 text-center cursor-pointer ${isSyncingNews ? 'opacity-70 cursor-not-allowed' : ''}`}
                title="लाइव फ़ीड रीफ्रेश करें"
              >
                <div className="flex items-center gap-1 text-blue-500 dark:text-blue-400 font-black text-sm">
                  <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncingNews ? 'animate-spin text-amber-500' : ''}`} />
                  <span>{isSyncingNews ? 'रिफ्रेश...' : 'रिफ्रेश'}</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">लाइव फ़ीड</span>
              </button>
            </>
          ) : (
            /* USER METRICS CARDS (Coins, Remaining Graphics, Refresh) */
            <>
              {/* Card 1: Coins */}
              <button
                type="button"
                onClick={() => {
                  if (onNavigateToTab) onNavigateToTab('profile');
                  window.dispatchEvent(new CustomEvent('open_rewards_wallet'));
                }}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-xs hover:border-amber-500/60 active:scale-95 transition-all duration-150 cursor-pointer text-center"
                title="रिवॉर्ड्स वॉलेट व कॉइन बैलेंस"
              >
                <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-black text-sm">
                  <Coins className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>{typeof walletCoins === 'number' ? walletCoins : 0}</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">कॉइन बैलेंस</span>
              </button>

              {/* Card 2: Remaining Graphics */}
              <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-red-400/50 active:scale-95 transition-all duration-150 select-none text-center">
                <div className="flex items-center gap-1 text-red-500 dark:text-red-400 font-black text-sm">
                  <Palette className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{effectiveRemainingQuota}</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">शेष ग्राफ़िक्स</span>
              </div>

              {/* Card 3: Refresh Button */}
              <button
                type="button"
                disabled={isSyncingNews}
                onClick={() => {
                  if (onRefreshLiveNews && !isSyncingNews) {
                    onRefreshLiveNews();
                  }
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 active:scale-95 transition-all duration-150 text-center cursor-pointer ${isSyncingNews ? 'opacity-70 cursor-not-allowed' : ''}`}
                title="लाइव फ़ीड रीफ्रेश करें"
              >
                <div className="flex items-center gap-1 text-blue-500 dark:text-blue-400 font-black text-sm">
                  <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncingNews ? 'animate-spin text-amber-500' : ''}`} />
                  <span>{isSyncingNews ? 'रिफ्रेश...' : 'रिफ्रेश'}</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">लाइव फ़ीड</span>
              </button>
            </>
          )}
        </div>

        {/* User Mobile Category Strip (below the 3 cards) */}
        {!canModerate && (
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              सभी खबरें
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('favorites')}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 transition cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                selectedCategory === 'favorites'
                  ? 'bg-red-600 text-white font-black shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-red-500 dark:text-red-400 border border-red-500/30'
              }`}
            >
              <span>❤️</span>
              <span>पसंदीदा</span>
              {favoriteCount > 0 && (
                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                  selectedCategory === 'favorites' ? 'bg-white text-red-600' : 'bg-red-500/20 text-red-400'
                }`}>
                  {favoriteCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('local_alerts')}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 transition cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                selectedCategory === 'local_alerts'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-amber-500 dark:text-amber-400 border border-amber-500/30'
              }`}
            >
              <span>📍</span>
              <span>लोकल अलर्ट</span>
            </button>
            {feedCategories.slice(0, 10).map((cat) => (
              <button
                key={cat.id || cat.name}
                type="button"
                onClick={() => setSelectedCategory(cat.id || cat.name)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap ${
                  selectedCategory === (cat.id || cat.name)
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Approved Center-Aligned Headline & Tagline (Part 2) */}
        <div className="text-center py-2 sm:py-3 select-none space-y-1">
          <h2 className="text-lg sm:text-2xl font-black bg-gradient-to-r from-red-600 via-amber-500 to-yellow-500 bg-clip-text text-transparent leading-tight">
            खबर देखने से खबर बनाने तक, सिर्फ दो मिनट।
          </h2>
          <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 space-y-0.5 pt-0.5">
            <p className="leading-snug">आपकी खबर, आपकी पहचान।</p>
            <p className="text-amber-500 dark:text-amber-400 leading-snug">AI के साथ हर खबर को दीजिए नया अंदाज़।</p>
          </div>
        </div>

        {/* Mobile App Download Box (Priority 3: One-time, dismissible, hidden if installed or native APK) */}
        {!isAppInstalled && !isPwaDismissed && (
          <div className="w-full bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/10 border border-amber-500/30 hover:border-amber-400/60 rounded-2xl px-3.5 py-3 shadow-md flex items-center justify-between gap-3 text-left transition-all my-1.5">
            {/* Left Side: Strictly Text Only */}
            <div className="min-w-0 flex-1">
              <h4 className="text-xs sm:text-sm font-black text-amber-400 tracking-wide uppercase truncate">
                AI NEWS MAKER
              </h4>
              <p className="text-[11px] sm:text-xs font-medium text-slate-300 mt-0.5 line-clamp-1">
                अपना न्यूज़ स्टूडियो मोबाइल पर इंस्टॉल करें
              </p>
            </div>

            {/* Right Side: Install Button and Close Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    const pwaPrompt = (window as any).deferredPwaPrompt;
                    if (pwaPrompt && typeof pwaPrompt.prompt === 'function') {
                      pwaPrompt.prompt();
                      pwaPrompt.userChoice?.then(() => {
                        (window as any).deferredPwaPrompt = null;
                      });
                      return;
                    }
                    window.dispatchEvent(new CustomEvent('open_install_pwa_modal'));
                  }
                }}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-95 text-slate-950 font-black text-xs sm:text-sm shadow-md transition-all cursor-pointer flex items-center justify-center whitespace-nowrap min-h-[38px]"
              >
                इंस्टॉल करें
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('ai_news_pwa_install_dismissed', 'true');
                    setIsPwaDismissed(true);
                  } catch {}
                }}
                className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700/60 flex items-center justify-center text-sm font-bold transition-all cursor-pointer"
                title="बंद करें"
                aria-label="बंद करें"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Continuous Breaking News Horizontal Ticker (Speed-adjusted by ~30% for readability) */}
      <section aria-label="लाइव ब्रेकिंग न्यूज़ टिकर" className="w-full mb-3 select-none">
        <div className="rounded-2xl bg-gradient-to-r from-red-950/40 via-slate-900/90 to-red-950/40 border border-red-500/30 p-3 sm:p-4 shadow-xl backdrop-blur-md overflow-hidden relative group">
          {/* Ticker Top Bar */}
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-red-500/20">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
              <span className="text-xs sm:text-sm font-black text-red-500 tracking-wider uppercase flex items-center gap-1.5 truncate">
                <Radio className="w-4 h-4 text-red-500 animate-pulse shrink-0" />
                <span className="truncate">लाइव ब्रेकिंग न्यूज़ टिकर</span>
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-medium shrink-0">
              <span className="hidden md:inline">रोकने के लिए कर्सर रखें • क्लिक करके खबर बनाएं</span>
              <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                <Zap className="w-3 h-3 text-amber-400" />
                ऑटो स्क्रॉल
              </span>
            </div>
          </div>

          {/* Marquee Track (Continuous Horizontal Scrolling) */}
          <div className="relative w-full overflow-hidden py-1">
            <div className="animate-marquee-continuous flex items-center gap-4">
              {(() => {
                const activeTickerPosts = (posts || []).filter((p) => p && p.title && !String(p.id).startsWith('live-post-') && !String(p.id).startsWith('editorial-seed-')).slice(0, 12);
                const displayItems = activeTickerPosts.length > 0 ? activeTickerPosts : [
                  {
                    id: 'fallback-ticker-1',
                    title: 'AI News Maker: डिजिटल न्यूज़ चैनलों का AI स्टूडियो — 2 मिनट में तैयार करें लाइव वीडियो व ग्राफिक्स',
                    categoryName: 'डिजिटल स्टूडियो',
                    publishedTime: 'अभी-अभी',
                    breaking: true,
                  },
                  {
                    id: 'fallback-ticker-2',
                    title: 'ऑटोमैटिक ब्रेकिंग प्लेट्स और 24+ डिजिटल एंकर वॉइसओवर की सुविधा उपलब्ध',
                    categoryName: 'ऑटोमेशन',
                    publishedTime: 'लाइव',
                    breaking: true,
                  },
                  {
                    id: 'fallback-ticker-3',
                    title: 'एडमिन ऑटो-कमांड द्वारा सत्यापित ताज़ा खबरें एवं वेब लिंक लाइव सिंक',
                    categoryName: 'मुख्य समाचार',
                    publishedTime: 'ताज़ा अपडेट',
                    breaking: false,
                  },
                ];

                // Ensure base set has enough items for widescreen displays
                const baseSet = displayItems.length < 6 ? [...displayItems, ...displayItems] : displayItems;
                // Exactly 2 identical copies for a 100% seamless -50% translateX loop
                const loopedItems = [...baseSet, ...baseSet];

                return loopedItems.map((item: any, idx: number) => {
                  const headline = cleanViewerHeadline(item.title || item.headline || '');
                  const isBreak = Boolean(item.breaking || item.isBreaking);
                  return (
                    <div
                      key={`ticker-item-${item.id || idx}-${idx}`}
                      onClick={() => {
                        if (item.id && !String(item.id).startsWith('fallback-ticker-')) {
                          setDetailModalPost(item);
                        } else if (onNavigateToTab) {
                          onNavigateToTab('newsroom');
                        }
                      }}
                      className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-950/70 hover:bg-slate-800/90 border border-slate-700/60 hover:border-amber-400/60 text-slate-200 transition-all cursor-pointer shrink-0 shadow-md hover:scale-[1.02] group/item"
                    >
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                        isBreak
                          ? 'bg-red-600 text-white animate-pulse shadow-sm shadow-red-600/50'
                          : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                      }`}>
                        {isBreak ? '🔴 ब्रेकिंग' : (item.categoryName || 'अपडेट')}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-100 group-hover/item:text-amber-300 transition-colors line-clamp-1 max-w-xs sm:max-w-md md:max-w-lg">
                        {headline}
                      </span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0 bg-slate-900/80 px-1.5 py-0.5 rounded border border-slate-800">
                        <Clock className="w-2.5 h-2.5 text-slate-400" />
                        {item.publishedTime || 'अभी'}
                      </span>
                      <span className="text-amber-400 font-black text-xs shrink-0 group-hover/item:translate-x-0.5 transition-transform">
                        →
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      </section>

        {/* Admin Bulk Moderation Action Bar (Visible only when Admin selects items) */}
        {canModerate && selectedNewsIds.length > 0 && (
          <div className="w-full bg-gradient-to-r from-purple-950 via-slate-900 to-purple-950 border-2 border-purple-500 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xl animate-in slide-in-from-top-2">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-purple-400 animate-ping" />
              <span className="text-xs sm:text-sm font-black text-purple-200">
                ☑ {selectedNewsIds.length} खबर चुनी गई
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBulkHighlight}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-xl shadow flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <Star className="w-3.5 h-3.5 fill-slate-950" />
                <span>हाइलाइट टॉगल करें</span>
              </button>

              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl shadow flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>डिलीट करें</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedNewsIds([])}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 cursor-pointer"
              >
                रद्द करें
              </button>
            </div>
          </div>
        )}

        {/* 3. Highlights Notification Board (विशेष नोटिफिकेशन बोर्ड - 3 items on desktop, 1 on mobile, auto-scrolling) */}
        {highlightPosts.length > 0 && visibleHighlightPosts.length > 0 && (
          <div
            onMouseEnter={() => setIsHighlightHovered(true)}
            onMouseLeave={() => setIsHighlightHovered(false)}
            className="w-full bg-white dark:bg-slate-900 border-2 border-amber-400/80 dark:border-amber-500/80 rounded-2xl p-4 sm:p-5 shadow-xl relative overflow-hidden transition-all"
          >
            {/* Header: Title + Tag (Single line, full size) + Navigation (Removed 1 2 3 counter) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-5 h-5 text-amber-400 animate-pulse shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold text-amber-400 tracking-wide truncate">
                  विशेष नोटिफिकेशन बोर्ड (प्रमुख खबरें)
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Full-size single line badge - never breaks to 2 lines */}
                <span
                  className={`px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider text-white whitespace-nowrap shrink-0 shadow ${
                    visibleHighlightPosts[0]?.isExclusive
                      ? 'bg-amber-600'
                      : visibleHighlightPosts[0]?.breaking
                      ? 'bg-red-600'
                      : 'bg-indigo-600'
                  }`}
                >
                  {visibleHighlightPosts[0]?.isExclusive
                    ? 'एक्सक्लूसिव'
                    : visibleHighlightPosts[0]?.breaking
                    ? 'सुपर ब्रेकिंग'
                    : 'खास खबरें'}
                </span>

                {/* Arrow pagination (replaces the removed 1 2 3 / counter numbers) */}
                {totalHighlightPages > 1 && (
                  <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightPageIndex(
                          (prev) => (prev - 1 + totalHighlightPages) % totalHighlightPages
                        )
                      }
                      className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                      title="पिछली खबरें"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightPageIndex((prev) => (prev + 1) % totalHighlightPages)
                      }
                      className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                      title="अगली खबरें"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Grid of Highlight Cards: 3 on desktop, 2 on tablet, 1 on mobile (Proper 16:9 Thumbnail preview) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleHighlightPosts.map((post, idx) => {
                const effectiveCoinCost = Number(post.coinCost ?? post.coinValue ?? (post as any).coinPrice ?? 0);
                const isPaid = effectiveCoinCost > 0;
                const isBonus = Boolean(post.isBonus === true || (post as any).bonusNews === true);
                const isUnlocked = unlockedNewsIds.has(post.id);
                const isRestricted = isPostRestricted(post);
                const isBonusClaimed = claimedBonusNewsIds.has(post.id);

                const cardBorderClass = (isPaid && isBonus)
                  ? 'border-2 border-amber-500/90 ring-2 ring-emerald-500/60 shadow-lg shadow-amber-500/10'
                  : isPaid
                  ? 'border-2 border-amber-500/90 ring-1 ring-amber-400/50 shadow-lg shadow-amber-500/10'
                  : isBonus
                  ? 'border-2 border-emerald-500/90 ring-1 ring-emerald-400/50 shadow-lg shadow-emerald-500/10'
                  : 'border border-slate-200/90 dark:border-slate-800/90 hover:border-amber-400/80 dark:hover:border-slate-600/80 shadow-sm hover:shadow-xl';

                return (
                <div
                  key={post.id}
                  data-news-id={post.id}
                  className={`bg-slate-50 dark:bg-slate-950/80 rounded-xl p-3 sm:p-3.5 flex flex-col justify-between transition-all duration-300 group border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500/60 shadow-sm hover:shadow-md ${cardBorderClass}`}
                >
                  <div>
                    {/* Media Image Banner: 4:5 Text Breaking Box when newsType==='text_breaking', otherwise 16:9 Thumbnail */}
                    {post.newsType === 'text_breaking' ? (
                      (() => {
                        const tbBgUrl = (post as any).textBreakingBgUrl || ((post as any).textBreakingBgHex ? '' : '/assets/default_crimson_pattern_bg.jpg');
                        const tbBgHex = (post as any).textBreakingBgHex || '#7F1D1D';
                        const isDarkTbBg = Boolean(tbBgUrl) || !['#FFFFFF', '#F1F5F9', '#F4ECE1', '#FEF3C7', '#FFF8EB'].includes(tbBgHex.toUpperCase());
                        const tbRibbonUrl =
                          (post as any).textBreakingRibbonUrl ||
                          BUILTIN_RIBBONS.find((r) => r.id === (post as any).textBreakingRibbonId)?.url ||
                          '/assets/breaking_news_ribbon.svg';
                        const tbHeadline = cleanViewerHeadline(post.title);
                        const tbSub = (post.subheadline || (post as any).subHeadline || post.summary || '').trim();
                        const tbCalloutChoices = ['⚡ ताज़ा ख़बर', '🔥 बड़ी ख़बर', '🚨 बिग ब्रेकिंग', '📢 ब्रेकिंग न्यूज़'];
                        const tbCalloutLabel = (post as any).breakingCalloutLabel || tbCalloutChoices[idx % tbCalloutChoices.length];
                        const tbHeadlineSizeClass =
                          tbHeadline.length > 75
                            ? 'text-sm sm:text-base'
                            : tbHeadline.length > 50
                            ? 'text-base sm:text-lg'
                            : 'text-lg sm:text-xl';
                        return (
                          <div
                            onClick={() => setDetailModalPost(post)}
                            className="relative w-full aspect-[4/5] rounded-lg overflow-hidden mb-2.5 cursor-pointer flex flex-col justify-between border border-red-600/60"
                            style={{
                              backgroundColor: tbBgHex,
                              backgroundImage: tbBgUrl ? `url(${tbBgUrl})` : undefined,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              fontFamily: "'Baloo 2', 'Noto Sans Devanagari', sans-serif",
                            }}
                          >
                            {tbBgUrl && <div className="absolute inset-0 bg-black/25 pointer-events-none" />}
                            <div className="relative z-10 flex items-center justify-between px-2.5 pt-2 shrink-0">
                              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black shadow">{tbCalloutLabel}</span>
                              {canModerate && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmRemoveHighlightPost(post);
                                  }}
                                  className="p-1 rounded-full bg-black/60 hover:bg-red-600 text-white border border-white/20 transition cursor-pointer"
                                  title="प्रमुख खबरों से हटाएं"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-2 px-3 text-center gap-2 min-h-0">
                              <img
                                src={tbRibbonUrl}
                                alt={tbCalloutLabel}
                                className="h-8 w-auto object-contain drop-shadow-md shrink-0"
                              />
                              <h4 className={`${tbHeadlineSizeClass} font-black leading-snug line-clamp-3 [text-wrap:balance] ${isDarkTbBg ? 'text-white drop-shadow' : 'text-slate-950'}`}>
                                {tbHeadline}
                              </h4>
                              {tbSub && (
                                <p className={`text-[11px] font-bold line-clamp-3 leading-snug [text-wrap:balance] ${isDarkTbBg ? 'text-amber-200' : 'text-slate-800'}`}>
                                  {tbSub}
                                </p>
                              )}
                            </div>
                            <div className="relative z-10 bg-slate-950/90 text-white px-2.5 py-1 flex items-center justify-between text-[9px] font-bold border-t border-red-600 shrink-0">
                              <span className="truncate">{currentUser?.channelName || 'BREAKING NEWS'}</span>
                              <span className="text-amber-300">{formatDynamicTime(post.timestamp, post.publishedTime)}</span>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                    <div
                      onClick={() => setDetailModalPost(post)}
                      className="relative w-full aspect-video rounded-lg overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900 mb-2.5 cursor-pointer group/img shadow-inner border border-slate-800/80"
                      title="क्लिक करके पूरा विवरण देखें"
                    >
                      <img
                        src={getPostThumbnail(post)}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500"
                        loading={idx === 0 ? undefined : 'lazy'}
                        fetchPriority={idx === 0 ? 'high' : undefined}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const currentSrc = (e.target as HTMLImageElement).src || '';
                          const original = getPostThumbnail(post);
                          if (original && original.startsWith('http') && !currentSrc.includes('/api/proxy-image')) {
                            (e.target as HTMLImageElement).src = `/api/proxy-image?url=${encodeURIComponent(original)}`;
                          } else {
                            (e.target as HTMLImageElement).src = '/assets/internet_photo_search_fallback.jpg';
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                      {isFallbackThumbnail(getPostThumbnail(post)) && (
                        <div className="absolute bottom-2 left-2 z-10 pointer-events-none">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/90 text-amber-300 border border-amber-500/80 shadow flex items-center gap-1 backdrop-blur-sm">
                            🔍 फोटो इंटरनेट से सर्च करें
                          </span>
                        </div>
                      )}

                      {/* Top Tag on Image */}
                      <div className="absolute top-2 right-2 flex flex-col items-end gap-1.5 z-10">
                        <div className="flex items-center gap-1">
                          {renderCardActions(post)}
                        </div>
                        {isPaid && (
                          isUnlocked ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-950/90 text-emerald-300 border border-emerald-500/70 shadow flex items-center gap-1 backdrop-blur-sm">
                              <Unlock className="w-2.5 h-2.5 text-emerald-400" />
                              <span>🔓 अनलॉक की गई</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-950/90 text-amber-300 border border-amber-500/80 shadow flex items-center gap-1 backdrop-blur-sm">
                              <Coins className="w-2.5 h-2.5 text-amber-400" />
                              <span>🪙 पेड खबर • {effectiveCoinCost} कॉइन</span>
                            </span>
                          )
                        )}
                        {isBonus && (
                          isBonusClaimed ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-950/90 text-emerald-300 border border-emerald-500/70 shadow flex items-center gap-1 backdrop-blur-sm">
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                              <span>✓ बोनस क्लेम किया गया</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-900/90 text-emerald-200 border border-emerald-400/80 shadow flex items-center gap-1 backdrop-blur-sm animate-pulse">
                              <Gift className="w-2.5 h-2.5 text-emerald-400" />
                              <span>🎁 बोनस खबर</span>
                            </span>
                          )
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white shadow whitespace-nowrap ${
                            post.isExclusive
                              ? 'bg-amber-600'
                              : post.breaking
                              ? 'bg-red-600'
                              : 'bg-indigo-600'
                          }`}
                        >
                          {post.isExclusive ? 'एक्सक्लूसिव' : post.breaking ? 'सुपर ब्रेकिंग' : 'खास खबर'}
                        </span>
                      </div>

                      {/* Admin Remove from Highlights Button */}
                      {canModerate && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmRemoveHighlightPost(post);
                          }}
                          className="absolute top-2 left-2 p-1 bg-black/80 hover:bg-red-600 text-slate-300 hover:text-white rounded-md transition-colors border border-slate-700 shadow z-10 cursor-pointer"
                          title="प्रमुख खबरों से हटाएं"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Bottom Info on Image */}
                      {/* Bottom Info on Image: Location & Time */}
                      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-xs text-white">
                        <div className="flex items-center gap-1.5 truncate max-w-[70%]">
                          <span className="px-2 py-0.5 bg-black/80 backdrop-blur-sm rounded-md font-bold text-amber-300 border border-amber-500/30 truncate text-[11px]">
                            {post.location ? `📍 ${post.location}` : post.categoryName}
                          </span>
                          {canModerate && (post.status === 'pre_published' || (post as any).status === 'PRE_PUBLISHED' || Boolean((post as any).isPrePublished)) && (
                            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/60 text-[10px] font-black rounded-md flex items-center gap-1 shadow-md backdrop-blur-sm shrink-0">
                              <CheckCircle2 className="w-2.5 h-2.5 text-amber-400" />
                              <span>प्री-पब्लिश्ड</span>
                            </span>
                          )}
                        </div>
                          {canModerate && (
                            <span className="px-2 py-0.5 bg-black/90 backdrop-blur-sm rounded-md text-[10px] text-slate-100 font-bold border border-slate-700/60 shadow-md">
                              {formatDynamicTime(post.timestamp, post.publishedTime)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Meta info (Channel badge only; Approve CTA belongs cleanly in lower action row) */}
                    {canModerate && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1.5 flex-wrap">
                        <span className="text-slate-400 font-medium truncate max-w-[85%]">
                          [चैनल: {cleanViewerChannel(post.sourceChannel)}]
                        </span>
                      </div>
                    )}

                    {/* Headline */}
                    <div className="flex items-start justify-between gap-1 mb-1.5">
                      <h3
                        onClick={() => {
                          setDetailModalPost(post);
                        }}
                        className="text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer transition-colors leading-snug line-clamp-3 sm:line-clamp-4"
                        title="क्लिक करके पूरा विवरण देखें"
                      >
                        {cleanViewerHeadline(post.title)}
                      </h3>
                      {isPaid && (
                        isUnlocked ? (
                          <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded text-[10px] font-black flex items-center gap-1 shrink-0 ml-1.5">
                            <Unlock className="w-2.5 h-2.5 text-emerald-400" />
                            <span>अनलॉक</span>
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[10px] font-black flex items-center gap-1 shrink-0 ml-1.5">
                            <Coins className="w-2.5 h-2.5 text-amber-400" />
                            <span>{effectiveCoinCost} कॉइन</span>
                          </span>
                        )
                      )}
                    </div>

                    {/* Summary - In-place expansion per Part F */}
                    <p
                      className={`text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2.5 transition-all ${
                        expandedCardId === `highlight-${post.id}`
                          ? 'whitespace-pre-line text-slate-200'
                          : 'line-clamp-2'
                      }`}
                    >
                      {decodeHtmlEntities(post.summary)}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col gap-1.5 pt-2.5 border-t border-slate-800/80 mt-auto">
                    {post.isBonus && (
                      <div className="text-[10px] text-amber-300 font-bold bg-amber-950/70 border border-amber-500/40 rounded py-1 px-2 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                          <span>रिवॉर्ड पात्रता: <strong>{post.rewardCoins || 100} Coins</strong></span>
                        </span>
                        <span className="text-[9px] text-amber-200">ग्राफिक बनाकर क्लेम करें</span>
                      </div>
                    )}
                    {post.isBonus && isNewsGraphicCreated(currentUser?.email, post.id) && (
                      claimedBonusNewsIds.has(post.id) ? (
                        <button
                          disabled
                          type="button"
                          className="w-full py-1.5 px-3 bg-red-600 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-not-allowed opacity-90"
                        >
                          <Check className="w-3.5 h-3.5 text-white" />
                          <span>बोनस क्लेम किया जा चुका</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBonusClaimPost(post);
                            setBonusClaimScreenshots([]);
                            setBonusClaimError('');
                            setBonusClaimSuccess('');
                          }}
                          className="w-full py-1.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5 text-amber-300" />
                          <span>अपना बोनस क्लेम करें ({post.rewardCoins || 100} Coins)</span>
                        </button>
                      )
                    )}
                    {isNewsGraphicCreated(currentUser?.email, post.id) && !post.isBonus && (
                      <span className="text-[10px] text-emerald-400 font-bold text-center bg-emerald-950/60 border border-emerald-500/30 rounded py-0.5 px-1">
                        ✓ इस खबर का ग्राफिक बनाया जा चुका है
                      </span>
                    )}
                    {canModerate && (post.id.startsWith('rss-') || post.id.startsWith('web-')) && !isRssPostApproved(post, approvedRssIds) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenApprovalModal(post);
                        }}
                        className="w-full py-1.5 px-3 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer"
                        title="इस RSS खबर को स्वीकृत कर होम फ़ीड पर प्रकाशित करें"
                      >
                        <Check className="w-3.5 h-3.5 text-white" />
                        <span>स्वीकृत करें व प्रकाशित करें</span>
                      </button>
                    )}
                    <div className="flex items-center gap-2 relative z-20">
                      {/* खबर से ग्राफिक बनाएं / कॉइन अनलॉक */}
                      {isUserPlanExpiredOnFeed && !isBonus && !(post.status === 'pre_published' || (post as any).status === 'PRE_PUBLISHED' || Boolean((post as any).isPrePublished)) ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                          }}
                          className="flex-1 py-1.5 px-2.5 bg-slate-800/90 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>प्लान अपग्रेड करें</span>
                        </button>
                      ) : isPostRestricted(post) ? (
                        <button
                          type="button"
                          disabled={isUnlockingPostId === post.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUnlockNewsPost(post);
                          }}
                          className="flex-1 py-1.5 px-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer whitespace-nowrap"
                        >
                          <Coins className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                          <span>{isUnlockingPostId === post.id ? 'अनलॉक हो रहा है...' : `${post.coinCost} कॉइन में इस खबर से ग्राफिक बनाएँ`}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenStudioSafe(post);
                          }}
                          className={`flex-1 ${
                            post.newsType === 'bayanbazi' ? 'py-2.5 px-4 text-sm' : 'py-1.5 px-3 text-xs'
                          } ${
                            post.newsType === 'text_breaking'
                              ? 'bg-gradient-to-r from-red-700 to-rose-700 hover:from-red-600 hover:to-rose-600 border-2 border-red-400 ring-2 ring-red-500/40'
                              : isNewsGraphicCreated(currentUser?.email, post.id)
                              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'
                              : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500'
                          } text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer whitespace-nowrap`}
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                          <span>
                            {post.newsType === 'text_breaking'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '⚡ इस खबर को फिर से ब्रेक करें'
                                  : canModerate
                                    ? '⚡ इस खबर को तुरंत ब्रेक करें'
                                    : `⚡ इस खबर को तुरंत ब्रेक करें · शेष ${effectiveRemainingQuota}`)
                              : post.newsType === 'suvichar'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '✨ सुविचार फिर से बनाएँ'
                                  : '✨ इस सुविचार को बनाएं')
                              : post.newsType === 'health'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '🩺 हेल्थ ग्राफिक फिर से बनाएँ'
                                  : '🩺 इस हेल्थ ग्राफिक को बनाएं')
                              : canModerate
                              ? (isNewsGraphicCreated(currentUser?.email, post.id) ? "ग्राफिक्स फिर से बनाएँ" : "खबर से ग्राफिक बनाएं")
                              : (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? `ग्राफिक्स फिर से बनाएँ · शेष ${effectiveRemainingQuota}`
                                  : `खबर से ग्राफिक बनाएं · शेष ${effectiveRemainingQuota}`)}
                          </span>
                        </button>
                      )}



                      {/* Admin / Master Admin Only: वेबसाइट पर जाएँ button (Hidden for Suvichar, Health, Text Breaking, Package Frame & Bayanbazi) */}
                      {canModerate && !['suvichar', 'health', 'text_breaking', 'package_frame', 'bayanbazi'].includes(post.newsType || '') && (
                        (post.sourceUrl || post.url) ? (
                          <a
                            href={post.sourceUrl || post.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-1.5 px-2.5 bg-slate-800/90 hover:bg-blue-900/60 text-blue-300 hover:text-blue-200 rounded-xl border border-blue-500/40 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
                            title="मूल स्रोत वेबसाइट पर खबर देखें"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span>वेबसाइट पर जाएँ</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="py-1.5 px-2.5 bg-slate-800/50 text-slate-500 rounded-xl border border-slate-700/40 font-bold text-xs flex items-center justify-center gap-1.5 opacity-50 cursor-not-allowed shrink-0"
                            title="इस खबर का कोई वेबसाइट लिंक उपलब्ध नहीं है"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>वेबसाइट पर जाएँ</span>
                          </button>
                        )
                      )}

                      {/* Ordinary User: प्रमुख रिपोर्ट करें बटन */}
                      {!canModerate && (
                        <button
                          type="button"
                          onClick={() => setReportingPost(post)}
                          className="py-1.5 px-2.5 bg-slate-800/80 hover:bg-rose-950/70 hover:text-rose-300 text-slate-300 rounded-xl border border-slate-700/60 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
                          title="इस खबर की रिपोर्ट करें"
                        >
                          <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span>रिपोर्ट करें</span>
                        </button>
                      )}
                    </div>

                    {/* 4. Social Media Story Section (Hidden for Suvichar, Health, Text Breaking, Package Frame & Bayanbazi) */}
                    {!['suvichar', 'health', 'text_breaking', 'package_frame', 'bayanbazi'].includes(post.newsType || '') && (
                    (() => {
                      const isEpaperPost = Boolean(
                        (post as any).epaperEnabled ||
                        (Array.isArray((post as any).frameTags) && (post as any).frameTags.includes('epaper'))
                      );
                      if (isEpaperPost) {
                        return (
                          <div className="w-full mt-1.5 pt-1.5 border-t border-slate-800/70 flex items-center gap-1.5">
                            {canModerate ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStoryPost(post);
                                  setIsStoryModalOpen(true);
                                }}
                                className="w-[60%] py-1.5 px-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-[10px] rounded-xl border border-purple-500/40 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95 min-w-0"
                                title="सोशल मीडिया स्टोरी बनाएं (Facebook, Instagram, WhatsApp)"
                              >
                                <span className="flex items-center gap-0.5 shrink-0 opacity-95">
                                  <FacebookIcon />
                                  <InstagramIcon />
                                  <WhatsAppIcon />
                                </span>
                                <span className="truncate">सोशल मीडिया स्टोरी</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={true}
                                className="w-[60%] py-1.5 px-2 bg-slate-800/80 text-slate-400 font-bold text-[10px] rounded-xl border border-slate-700/60 flex items-center justify-center gap-1 cursor-not-allowed opacity-75 min-w-0"
                                title="सोशल मीडिया स्टोरी बनाएँ — जल्द आ रहा है"
                              >
                                <span className="flex items-center gap-0.5 shrink-0 opacity-80">
                                  <FacebookIcon />
                                  <InstagramIcon />
                                  <WhatsAppIcon />
                                </span>
                                <span className="truncate">सोशल मीडिया स्टोरी</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  localStorage.setItem('epaper_pending_post', JSON.stringify(post));
                                } catch {}
                                window.dispatchEvent(new CustomEvent('epaper-open-post', { detail: post }));
                                onNavigateToTab?.('epaper');
                              }}
                              className="w-[40%] py-1.5 px-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-[10px] rounded-xl border border-amber-400/60 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95 min-w-0"
                              title="इस खबर से WhatsApp ई-पेपर बनाएं"
                            >
                              <Newspaper className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">ई-पेपर बनाएं</span>
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div className="w-full mt-1.5 pt-1.5 border-t border-slate-800/70 flex items-center justify-between gap-1.5 bg-slate-900/60 p-1.5 rounded-xl border border-slate-800">
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="p-1 rounded-md bg-blue-500/10 border border-blue-500/20" title="Facebook Story">
                              <FacebookIcon />
                            </span>
                            <span className="p-1 rounded-md bg-pink-500/10 border border-pink-500/20" title="Instagram Story">
                              <InstagramIcon />
                            </span>
                            <span className="p-1 rounded-md bg-emerald-500/10 border border-emerald-500/20" title="WhatsApp Status">
                              <WhatsAppIcon />
                            </span>
                          </div>
                          {(post.newsType === 'bayanbazi' || post.newsType === 'text_breaking' || post.newsType === 'package_frame') ? (
                            <span className="flex-1 py-1 px-1.5 bg-slate-900/60 text-slate-500 font-bold text-[10px] rounded-lg border border-slate-800 flex items-center justify-center">
                              सोशल स्टोरी बंद
                            </span>
                          ) : canModerate ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStoryPost(post);
                                setIsStoryModalOpen(true);
                              }}
                              className="flex-1 py-1 px-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-[10.5px] rounded-lg border border-purple-500/40 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95"
                              title="9:16 सोशल मीडिया स्टोरी बनाएं (Admin Active)"
                            >
                              <Film className="w-3 h-3 text-purple-200 shrink-0" />
                              <span className="truncate">सोशल मीडिया स्टोरी बनाएँ</span>
                              <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-300 font-black border border-emerald-500/40">सक्रिय</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={true}
                              className="flex-1 py-1 px-1.5 bg-slate-800/80 text-slate-400 font-bold text-[10.5px] rounded-lg border border-slate-700/60 flex items-center justify-center gap-1 cursor-not-allowed opacity-75 shadow-sm"
                              title="सोशल मीडिया स्टोरी बनाएँ — जल्द आ रहा है"
                            >
                              <Film className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">सोशल मीडिया स्टोरी बनाएँ</span>
                              <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black border border-amber-500/40">जल्द आ रहा है</span>
                            </button>
                          )}
                        </div>
                      );
                    })()
                    )}
                  </div>
                </div>
              );
            })}
            </div>

            {/* Bottom: Page Indicator Dots */}
            {totalHighlightPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-3.5 mt-3 border-t border-slate-800/60">
                {Array.from({ length: totalHighlightPages }).map((_, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => setHighlightPageIndex(pIdx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      pIdx === safeHighlightPageIndex
                        ? 'w-6 bg-amber-400 shadow-md shadow-amber-400/30'
                        : 'w-2 bg-slate-700 hover:bg-slate-500'
                    }`}
                    title={`पेज ${pIdx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}



                {/* 4. Category Selector Bar (Replaced horizontal scroll with clean Popup Selector) */}
        {(() => {
          const selectedCatObj = selectedCategory === 'all' ? null : feedCategories.find((c) => c.id === selectedCategory || c.name === selectedCategory);
          const selectedCatName = selectedCategory === 'favorites'
            ? '❤️ पसंदीदा खबरें (केवल आपकी सहेजी गई खबरें)'
            : selectedCategory === 'local_alerts'
            ? '📍 लोकल अलर्ट (जिला व राज्य प्राथमिकता)'
            : selectedCatObj ? selectedCatObj.name : 'सभी खबरें (समस्त श्रेणियाँ)';
          return (
            <div className="space-y-3">
              {!isUserMasterAdmin(currentUser) && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 min-w-0 w-full sm:w-auto">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                      <FolderTree className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tracking-wider">
                        सक्रिय श्रेणी
                      </div>
                      <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                        {selectedCategory === 'all' ? 'सभी खबरें (समस्त श्रेणियाँ)' : selectedCatName}
                      </div>
                    </div>
                  </div>

                  {/* Mobile inline quick reset / My Preferences */}
                  <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(selectedCategory === 'local_alerts' ? 'all' : 'local_alerts')}
                      className={`px-2 py-1 font-bold text-[11px] rounded-lg border flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        selectedCategory === 'local_alerts'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>मेरी प्राथमिकताएं</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLocalAlertModalOpen(true)}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] rounded-lg border border-slate-700 cursor-pointer transition active:scale-95 whitespace-nowrap"
                      title="प्राथमिकताएं सेट करें"
                    >
                      ⚙️
                    </button>
                    {selectedCategory !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className="px-2 py-1 text-[11px] font-bold text-slate-400 hover:text-white transition cursor-pointer whitespace-nowrap"
                      >
                        रीसेट
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-nowrap items-center gap-2 w-full sm:w-auto sm:shrink-0 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(selectedCategory === 'local_alerts' ? 'all' : 'local_alerts')}
                    className={`hidden sm:inline-flex px-3 py-2 font-bold text-xs rounded-xl border items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                      selectedCategory === 'local_alerts'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-md'
                        : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/30'
                    }`}
                    title="अपनी चुनी हुई राज्य/जिला व श्रेणी की प्राथमिकता खबरें सबसे ऊपर देखें"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>मेरी प्राथमिकताएं</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLocalAlertModalOpen(true)}
                    className="hidden sm:inline-flex px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                    title="पसंदीदा राज्य, जिला और श्रेणियां चुनें"
                  >
                    <span>⚙️ सेट करें</span>
                  </button>
                  {selectedCategory !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition cursor-pointer whitespace-nowrap"
                    >
                      रीसेट (सभी)
                    </button>
                  )}
                  {/* Dedicated Favorite News Filter Button (Compact on Mobile) */}
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(selectedCategory === 'favorites' ? 'all' : 'favorites')}
                    className={`flex-initial justify-center px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs font-bold rounded-xl border flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                      selectedCategory === 'favorites'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-500/40'
                        : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border-rose-500/30 hover:border-rose-500/50'
                    }`}
                    title="सहेजी गई पसंदीदा खबरें देखें"
                  >
                    <Heart className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${selectedCategory === 'favorites' ? 'fill-white text-white' : 'text-rose-400'}`} />
                    <span>पसंदीदा</span>
                    <span className="hidden sm:inline">खबरें</span>
                    {favoriteCount > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none ${
                        selectedCategory === 'favorites' ? 'bg-white text-rose-600' : 'bg-rose-500/20 text-rose-300'
                      }`}>
                        {favoriteCount}
                      </span>
                    )}
                  </button>

                  {/* Module 10: Master Admin 3-Day Feed Retention Status & Toggle (Desktop only — hidden on mobile for clean balanced 1-line UI) */}
                  {(isUserMasterAdmin(currentUser) || isEffectiveSuperAdmin(currentUser)) && (
                    <button
                      type="button"
                      onClick={handleToggleRetention}
                      className={`hidden md:inline-flex px-3 py-2 text-xs font-bold rounded-xl border items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap ${
                        retentionConfig.enabled
                          ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300 shadow-xs'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                      title="मास्टर एडमिन 3 दिन ऑटो डिलीट नियम: पसंदीदा खबरें | 3 दिन ऑटो डिलीट"
                    >
                      <span>⏱️ 3 दिन ऑटो डिलीट: {retentionConfig.enabled ? 'सक्रिय' : 'निष्क्रिय'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(true)}
                    className="flex-1 sm:flex-initial justify-between sm:justify-center px-3 py-1.5 sm:px-3.5 sm:py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-[11px] sm:text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap min-w-0"
                    title="खबरों की श्रेणी चुनें या क्रम बदलें"
                  >
                    <span className="truncate">
                      श्रेणी चुनें: {selectedCategory === 'all' ? 'सभी खबरें' : selectedCategory === 'favorites' ? 'पसंदीदा' : selectedCategory === 'local_alerts' ? 'लोकल अलर्ट' : (selectedCatObj?.name || selectedCategory)}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
              )}

              {/* State Sub-Category / District Filter Bar (when viewing a State category) */}
              {(() => {
                const subDistricts = resolveStateDistricts(selectedCatObj?.name || selectedCategory);
                if (subDistricts.length === 0) return null;
                return (
                  <div className="flex items-center gap-2 bg-slate-900/90 border border-amber-500/30 rounded-xl px-3 py-2">
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-[11px] font-bold text-amber-300 shrink-0">ज़िला चुनें:</span>
                    <select
                      value={selectedSubCategory}
                      onChange={(e) => setSelectedSubCategory(e.target.value)}
                      className="flex-1 sm:flex-initial sm:min-w-[190px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-hidden cursor-pointer"
                    >
                      <option value="">सभी जिले ({subDistricts.length})</option>
                      {subDistricts.map((dist) => (
                        <option key={dist} value={dist}>{dist}</option>
                      ))}
                    </select>
                    {selectedSubCategory && (
                      <button
                        type="button"
                        onClick={() => setSelectedSubCategory('')}
                        className="text-[11px] font-bold text-rose-300 hover:text-rose-200 px-2 py-1 rounded-lg bg-rose-950/50 border border-rose-500/30 cursor-pointer shrink-0"
                      >
                        ✕ हटाएं
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Local Alerts Configuration Reminder Banner */}
              {selectedCategory === 'local_alerts' && !userDistrict && !userState && (
                <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-500/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-amber-300">
                        लोकल अलर्ट के लिए जिला व राज्य सेट करें
                      </h4>
                      <p className="text-xs text-slate-300">
                        अपनी प्रोफ़ाइल में जाकर जिला और राज्य चुनें ताकि आपको अपने क्षेत्र की खबरें सबसे पहले दिखाई दें।
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateToTab?.('profile')}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-xs font-black rounded-xl shadow cursor-pointer shrink-0 hover:from-amber-400 hover:to-yellow-400 transition"
                  >
                    प्रोफ़ाइल में सेट करें ➔
                  </button>
                </div>
              )}

              {/* Empty Favorites Banner */}
              {selectedCategory === 'favorites' && visiblePosts.length === 0 && (
                <div className="p-8 text-center bg-slate-900/60 border border-slate-800 rounded-2xl space-y-3">
                  <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto text-xl">
                    ❤️
                  </div>
                  <h4 className="text-base font-bold text-white">आपकी कोई पसंदीदा खबर नहीं है</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    किसी भी खबर के ऊपर दिल (❤️) आइकन दबाकर उसे पसंदीदा में जोड़ें। वे सभी खबरें यहाँ सुरक्षित रहेंगी।
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl border border-slate-700 cursor-pointer"
                  >
                    सभी खबरें देखें
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* 5. Main News Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-200 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-500" />
              प्रमुख खबरें एवं अपडेट्स ({filteredPosts.length})
            </h3>
          </div>

          {feedStatus === 'loading' ? (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-inner my-4">
              <Loader2 className="w-10 h-10 text-amber-400 animate-spin mb-4" />
              <h4 className="text-base sm:text-lg font-bold text-slate-200 mb-2">
                ताज़ा समाचार लोड हो रहे हैं...
              </h4>
              <p className="text-sm text-slate-400 max-w-md">
                सर्वर से प्राधिकृत समाचार प्राप्त किए जा रहे हैं।
              </p>
            </div>
          ) : (feedStatus === 'error' && filteredPosts.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-rose-950/20 border border-rose-800/40 rounded-2xl shadow-inner my-4">
              <div className="w-16 h-16 rounded-full bg-rose-900/30 border border-rose-700/50 flex items-center justify-center mb-4 text-rose-400">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-200 mb-2">
                समाचार लोड करने में असमर्थ
              </h4>
              <p className="text-sm text-slate-400 max-w-md mb-5 leading-relaxed">
                सर्वर से संपर्क नहीं हो सका। कृपया अपना नेटवर्क कनेक्शन जांचें या पुनः प्रयास करें।
              </p>
              {onRetryNews && (
                <button
                  type="button"
                  onClick={onRetryNews}
                  className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-sm rounded-xl flex items-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>पुनः प्रयास करें (Retry)</span>
                </button>
              )}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-inner my-4">
              <div className="w-16 h-16 rounded-full bg-slate-800/80 flex items-center justify-center mb-4 text-slate-400">
                <TrendingUp className="w-8 h-8 opacity-40" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-200 mb-2">
                अभी कोई खबर उपलब्ध नहीं है।
              </h4>
              <p className="text-sm text-slate-400 max-w-lg leading-relaxed">
                एडमिन द्वारा नई खबरें जोड़ने के बाद यहाँ दिखाई देंगी।
              </p>
            </div>
          ) : (() => {
            const renderHomeNewsCard = (post: typeof filteredPosts[number], postIndex: number, showPromo: boolean = true) => {
              const promoConfig = (() => {
                if (!showPromo) return null;
                if (postIndex === 5) return { layoutRatio: '16:9' as PromoLayoutRatio, startFeatureIndex: 0 };
                if (postIndex === 12) return { layoutRatio: 'carousel' as PromoLayoutRatio, startFeatureIndex: 5 };
                if (postIndex === 19) return { layoutRatio: '4:5' as PromoLayoutRatio, startFeatureIndex: 4 };
                if (postIndex === 26) return { layoutRatio: '1:1' as PromoLayoutRatio, startFeatureIndex: 8 };
                if (postIndex === 33) return { layoutRatio: 'carousel' as PromoLayoutRatio, startFeatureIndex: 11 };
                if ((postIndex + 1) % 7 === 0 && postIndex > 33) {
                  const ratios: PromoLayoutRatio[] = ['16:9', 'carousel', '4:5', '1:1'];
                  const slot = Math.floor(postIndex / 7);
                  return {
                    layoutRatio: ratios[slot % ratios.length],
                    startFeatureIndex: (slot * 3) % 12,
                  };
                }
                return null;
              })();

              const isSelected = selectedNewsIds.includes(post.id);
              const isHighlighted = post.isExclusive;
              const catTheme = getCategoryVisualTheme(post.category, post.categoryName);
              const isDefaultThumbActive = defaultThumbnailIds.has(post.id);
              const displayThumbnail = getPostThumbnail(post);
              const effectiveCoinCost = Number(post.coinCost ?? post.coinValue ?? (post as any).coinPrice ?? 0);
              const isPaid = effectiveCoinCost > 0;
              const isBonus = Boolean(post.isBonus === true || (post as any).bonusNews === true);
              const isUnlocked = unlockedNewsIds.has(post.id);
              const isRestricted = isPostRestricted(post);
              const isBonusClaimed = claimedBonusNewsIds.has(post.id);

              const cardBorderClass = post.newsType === 'bayanbazi'
                ? 'border-2 border-emerald-500 ring-1 ring-emerald-400/50 shadow-lg shadow-emerald-500/15'
                : post.newsType === 'suvichar'
                ? 'border-2 border-amber-400 ring-1 ring-amber-400/60 shadow-lg shadow-amber-500/15'
                : (isPaid && isBonus)
                ? 'border-2 border-amber-500/90 ring-2 ring-emerald-500/60 shadow-lg shadow-amber-500/10'
                : isPaid
                ? 'border-2 border-amber-500/90 ring-1 ring-amber-400/50 shadow-lg shadow-amber-500/10'
                : isBonus
                ? 'border-2 border-emerald-500/90 ring-1 ring-emerald-400/50 shadow-lg shadow-emerald-500/10'
                : isHighlighted
                ? 'border-2 border-indigo-400/80 ring-1 ring-indigo-400/30 shadow-lg shadow-indigo-500/10'
                : 'border border-slate-700/90 hover:border-slate-500/80 shadow-md';

              const isCardExhausted = Boolean(downloadStatus?.isExhausted && !isBonus && !canModerate);

              return (
                <React.Fragment key={post.id}>
                  <div
                    data-news-id={post.id}
                    className={`bg-white dark:bg-slate-900 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 flex flex-col justify-between group relative ${cardBorderClass} ${
                      isCardExhausted ? 'opacity-40 hover:opacity-70' : ''
                    }`}
                  >
                  {isCardExhausted && (
                    <div
                      onClick={() => setShowLimitExhaustedModal(true)}
                      className="bg-amber-950/90 border-b border-amber-600/50 px-3 py-1.5 text-[11px] text-amber-300 font-bold flex items-center justify-between cursor-pointer hover:bg-amber-900/90 select-none z-10"
                    >
                      <span className="flex items-center gap-1">
                        <span>⚠️</span>
                        <span>दैनिक लिमिट समाप्त</span>
                      </span>
                      <span className="text-[10px] underline">लिमिट बढ़ाएं</span>
                    </div>
                  )}
                  {/* Admin Moderation Bar (Visible strictly to authenticated Admin in Admin Mode) */}
                  {canModerate && (
                    <div className="bg-slate-50 dark:bg-slate-950/95 border-b border-slate-200 dark:border-slate-800/80 px-3 py-1.5 flex items-center justify-between gap-2 z-10">
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white select-none">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectNews(post.id)}
                          className="w-3.5 h-3.5 accent-amber-400 rounded cursor-pointer"
                        />
                        <span>चुनें</span>
                      </label>
                    </div>
                  )}

                  <div>
                    {post.newsType === 'suvichar' ? (
                      (() => {
                        const suvicharHeadline = cleanViewerHeadline(post.title);
                        const suvicharSub = ((post as any).thoughtQuote || post.subheadline || (post as any).subHeadline || post.summary || '').trim();
                        const suvicharCallout = (post as any).suvicharCalloutText || (post as any).badgeText || '🙏 सुविचार';
                        return (
                          <div
                            onClick={() => setDetailModalPost(post)}
                            className="relative w-full aspect-[4/5] rounded-t-xl overflow-hidden bg-gradient-to-br from-amber-900 via-slate-900 to-amber-950 cursor-pointer flex flex-col items-center justify-center p-4 text-center"
                            title="क्लिक करके पूरा सुविचार देखें"
                          >
                            {post.imageUrl && !isFallbackThumbnail(post.imageUrl) && (
                              <img
                                src={post.imageUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const imgEl = e.currentTarget;
                                  const raw = post.imageUrl || '';
                                  if (raw.startsWith('http') && !imgEl.src.includes('/api/proxy-image') && imgEl.dataset.proxied !== '1') {
                                    imgEl.dataset.proxied = '1';
                                    imgEl.src = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(raw)}`);
                                    return;
                                  }
                                  imgEl.style.display = 'none';
                                }}
                              />
                            )}
                            {!((post as any).isUploadedGraphic && post.imageUrl && !isFallbackThumbnail(post.imageUrl)) && (
                              <>
                                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/60" />
                                <div className="relative z-10 w-[92%] rounded-2xl bg-black/55 backdrop-blur-md border border-amber-400/40 px-4 py-5 shadow-2xl space-y-3">
                                  <span className="inline-block px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black shadow">
                                    {suvicharCallout}
                                  </span>
                                  <h4 className="text-lg sm:text-xl font-black text-white leading-snug [text-wrap:balance] drop-shadow">
                                    {suvicharHeadline}
                                  </h4>
                                  {suvicharSub && (
                                    <p className="text-xs sm:text-sm font-semibold text-amber-200/95 leading-snug line-clamp-3 pt-2 border-t border-amber-400/25 [text-wrap:balance]">
                                      {suvicharSub}
                                    </p>
                                  )}
                                </div>
                              </>
                            )}
                            <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                              {renderCardActions(post)}
                            </div>
                          </div>
                        );
                      })()
                    ) : post.newsType === 'health' ? (
                      <div
                        onClick={() => setDetailModalPost(post)}
                        className="relative w-full aspect-[4/5] rounded-t-xl overflow-hidden bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 cursor-pointer flex items-center justify-center p-4 text-center"
                        title="क्लिक करके पूरा हेल्थ ग्राफिक देखें"
                      >
                        {post.imageUrl && !isFallbackThumbnail(post.imageUrl) && (
                          <img
                            src={post.imageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const imgEl = e.currentTarget;
                              const raw = post.imageUrl || '';
                              if (raw.startsWith('http') && !imgEl.src.includes('/api/proxy-image') && imgEl.dataset.proxied !== '1') {
                                imgEl.dataset.proxied = '1';
                                imgEl.src = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(raw)}`);
                                return;
                              }
                              imgEl.style.display = 'none';
                            }}
                          />
                        )}
                        {(!post.imageUrl || isFallbackThumbnail(post.imageUrl)) && (
                          <>
                            <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/60 via-slate-900/70 to-emerald-950/80" />
                            <div className="relative z-10 max-w-[92%] rounded-2xl bg-black/55 backdrop-blur-md border border-emerald-400/40 px-4 py-5 shadow-2xl space-y-2">
                              <span className="inline-block px-3 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black shadow">
                                🩺 हेल्थ टिप्स
                              </span>
                              <p className="text-sm sm:text-base font-black text-white leading-relaxed drop-shadow">
                                {cleanViewerHeadline(post.title)}
                              </p>
                            </div>
                          </>
                        )}
                        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                          {renderCardActions(post)}
                        </div>
                      </div>
                    ) : post.newsType === 'text_breaking' ? (
                      (() => {
                        const tbBgUrl = (post as any).textBreakingBgUrl || ((post as any).textBreakingBgHex ? '' : '/assets/default_crimson_pattern_bg.jpg');
                        const tbBgHex = (post as any).textBreakingBgHex || '#7F1D1D';
                        const isDarkTbBg = Boolean(tbBgUrl) || !['#FFFFFF', '#F1F5F9', '#F4ECE1', '#FEF3C7', '#FFF8EB'].includes(tbBgHex.toUpperCase());
                        const tbRibbonUrl =
                          (post as any).textBreakingRibbonUrl ||
                          BUILTIN_RIBBONS.find((r) => r.id === (post as any).textBreakingRibbonId)?.url ||
                          '/assets/breaking_news_ribbon.svg';
                        const tbHeadline = cleanViewerHeadline(post.title);
                        const tbWords = tbHeadline.split(/\s+/).filter(Boolean);
                        const hlStart = tbWords.length >= 4 ? Math.floor(tbWords.length * 0.25) : 0;
                        const hlEnd = tbWords.length >= 4 ? Math.ceil(tbWords.length * 0.72) : tbWords.length;
                        const tbSubText = (post.subheadline || (post as any).subHeadline || post.summary || '').trim();
                        const tbCalloutChoices = ['⚡ ताज़ा ख़बर', '🔥 बड़ी ख़बर', '🚨 बिग ब्रेकिंग', '📢 ब्रेकिंग न्यूज़'];
                        const tbHash = String(post.id || tbHeadline).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
                        const tbCalloutLabel = (post as any).breakingCalloutLabel || tbCalloutChoices[tbHash % tbCalloutChoices.length];
                        const tbHeadlineSizeClass =
                          tbHeadline.length > 80
                            ? 'text-base sm:text-lg'
                            : tbHeadline.length > 52
                            ? 'text-lg sm:text-xl'
                            : 'text-xl sm:text-2xl';
                        return (
                          <div
                            onClick={() => setDetailModalPost(post)}
                            className="relative w-full aspect-[4/5] rounded-t-xl overflow-hidden cursor-pointer flex flex-col justify-between border-b-2 border-red-600/60"
                            style={{
                              backgroundColor: tbBgHex,
                              backgroundImage: tbBgUrl
                                ? `url(${tbBgUrl})`
                                : isDarkTbBg
                                ? 'radial-gradient(circle at 50% 25%, rgba(220,38,38,0.28), transparent 65%)'
                                : 'radial-gradient(circle at 50% 25%, rgba(220,38,38,0.08), transparent 65%)',
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              fontFamily: "'Baloo 2', 'Noto Sans Devanagari', sans-serif",
                            }}
                            title="क्लिक करके पूरा ब्रेकिंग समाचार देखें"
                          >
                            {tbBgUrl && <div className="absolute inset-0 bg-black/25 pointer-events-none" />}
                            {/* Top Badge + Quick Actions */}
                            <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-2.5 shrink-0">
                              <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black tracking-wider uppercase shadow-md ring-1 ring-white/30">
                                {tbCalloutLabel}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {renderCardActions(post)}
                              </div>
                            </div>

                            {/* Vertically & Horizontally Centered Safe-Zone Layout */}
                            <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-2 text-center gap-2.5 min-h-0">
                              <img
                                src={tbRibbonUrl}
                                alt={tbCalloutLabel}
                                className="h-9 sm:h-11 w-auto max-w-[210px] object-contain drop-shadow-md shrink-0"
                              />
                              <h4
                                className={`${tbHeadlineSizeClass} font-black leading-snug tracking-tight line-clamp-3 [text-wrap:balance] ${
                                  isDarkTbBg ? 'text-white drop-shadow' : 'text-slate-950'
                                }`}
                              >
                                {tbWords.map((w, wIdx) => (
                                  <span
                                    key={wIdx}
                                    className={
                                      wIdx >= hlStart && wIdx < hlEnd
                                        ? isDarkTbBg
                                          ? 'text-amber-300'
                                          : 'text-red-600'
                                        : ''
                                    }
                                  >
                                    {w}{wIdx < tbWords.length - 1 ? ' ' : ''}
                                  </span>
                                ))}
                              </h4>
                              {tbSubText && (
                                <p
                                  className={`text-[11px] sm:text-xs font-bold leading-snug line-clamp-3 px-2.5 py-1.5 rounded-lg [text-wrap:balance] ${
                                    isDarkTbBg
                                      ? 'text-amber-100 bg-black/45 border border-red-500/30'
                                      : 'text-slate-800 bg-white/85 border border-red-200'
                                  }`}
                                >
                                  {tbSubText}
                                </p>
                              )}
                            </div>

                            {/* Bottom Footer Bar */}
                            <div className="relative z-10 bg-slate-950/90 text-white px-3 py-1.5 flex items-center justify-between text-[10px] font-bold border-t-2 border-red-600 shrink-0">
                              <span className="truncate">{currentUser?.channelName || (post.location ? `📍 ${post.location}` : 'BREAKING NEWS')}</span>
                              <span className="text-amber-300 shrink-0">{formatDynamicTime(post.timestamp, post.publishedTime)}</span>
                            </div>
                          </div>
                        );
                      })()
                    ) : post.newsType === 'package_frame' ? (
                      (() => {
                        const pkgPrimary = post.imageUrl && !isFallbackThumbnail(post.imageUrl) ? post.imageUrl : '';
                        const pkgPng = Array.isArray(post.additionalPhotos)
                          ? post.additionalPhotos.find((p) => p && p !== post.imageUrl && !isFallbackThumbnail(p))
                          : undefined;
                        const hasPkgPng = Boolean(pkgPng);
                        const upwardBlendMask = 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, rgba(0,0,0,1) 46%, rgba(0,0,0,1) 100%)';
                        const pkgHeadlineClean = cleanViewerHeadline(post.title);
                        const pkgSubClean = (post.subheadline || (post as any).subHeadline || '').trim();
                        const pkgHlSizeClass =
                          pkgHeadlineClean.length > 75
                            ? 'text-sm sm:text-base'
                            : pkgHeadlineClean.length > 48
                            ? 'text-base sm:text-lg'
                            : 'text-lg sm:text-xl';
                        return (
                          <div
                            onClick={() => setDetailModalPost(post)}
                            className="relative w-full aspect-[4/5] rounded-t-xl overflow-hidden bg-gradient-to-b from-rose-100 via-pink-50 to-slate-100 cursor-pointer flex flex-col justify-start"
                            title="क्लिक करके पूरा विवरण देखें"
                          >
                            {/* Centered Safe-Zone Header (No Logo): Balanced Headline + Subheadline */}
                            <div className="relative z-20 px-4 pt-5 pb-2 text-center space-y-2">
                              <h4 className={`${pkgHlSizeClass} font-black text-slate-900 leading-snug line-clamp-3 [text-wrap:balance]`}>
                                {pkgHeadlineClean}
                              </h4>
                              {pkgSubClean && (
                                <p className="text-[11px] sm:text-xs font-bold text-slate-700 leading-snug line-clamp-2 [text-wrap:balance]">
                                  {pkgSubClean}
                                </p>
                              )}
                              {post.speakerName && (
                                <span className="inline-block px-2 py-0.5 rounded-full bg-slate-900/90 text-amber-300 text-[10px] font-black shadow-sm">
                                  {post.speakerName}{post.speakerDesignation ? ` · ${post.speakerDesignation}` : ''}
                                </span>
                              )}
                            </div>

                            {/* Primary Photo (100% if alone; 35% opacity BG if PNG cutout is also uploaded) with upward blend */}
                            {pkgPrimary && (
                              <div
                                className="absolute inset-x-0 pointer-events-none overflow-hidden"
                                style={{
                                  top: hasPkgPng ? '26%' : '34%',
                                  bottom: '7%',
                                  zIndex: 10,
                                  opacity: hasPkgPng ? 0.35 : 1,
                                  WebkitMaskImage: upwardBlendMask,
                                  maskImage: upwardBlendMask,
                                }}
                              >
                                <img
                                  src={pkgPrimary}
                                  alt={post.title}
                                  className="w-full h-full object-cover object-center"
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            )}

                            {/* Centered PNG Cutout towards Footer (when both Primary + PNG are uploaded) */}
                            {pkgPng && (
                              <div
                                className="absolute inset-x-0 pointer-events-none flex items-end justify-center overflow-hidden"
                                style={{
                                  top: '38%',
                                  bottom: '7%',
                                  zIndex: 15,
                                }}
                              >
                                <img
                                  src={pkgPng}
                                  alt="Package Cutout"
                                  className="max-h-full max-w-[88%] object-contain object-bottom drop-shadow-xl"
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            )}

                            {/* Customizable Footer Strip */}
                            <div className="relative z-20 mt-auto h-[7%] min-h-[24px] bg-slate-950/90 text-white px-3 flex items-center justify-between text-[9px] font-bold tracking-wide">
                              <span className="truncate">{post.source || 'BREAKING NEWS'}</span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[8px]">पैकेज फ्रेम 4:5</span>
                            </div>

                            <div className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5">
                              {renderCardActions(post)}
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                    <div
                      onClick={() => setDetailModalPost(post)}
                      className="relative w-full aspect-video rounded-t-xl overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900 cursor-pointer"
                      title="क्लिक करके पूरा विवरण देखें"
                    >
                      <img
                        src={displayThumbnail}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const currentSrc = (e.target as HTMLImageElement).src || '';
                          if (displayThumbnail && displayThumbnail.startsWith('http') && !currentSrc.includes('/api/proxy-image')) {
                            (e.target as HTMLImageElement).src = `/api/proxy-image?url=${encodeURIComponent(displayThumbnail)}`;
                          } else {
                            (e.target as HTMLImageElement).src = '/assets/internet_photo_search_fallback.jpg';
                          }
                        }}
                      />
                      {isFallbackThumbnail(displayThumbnail) && (
                        <div className="absolute bottom-2 left-2 z-10 pointer-events-none">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/90 text-amber-300 border border-amber-500/80 shadow flex items-center gap-1 backdrop-blur-sm">
                            🔍 फोटो इंटरनेट से सर्च करें
                          </span>
                        </div>
                      )}
                      <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                        {isPaid && (
                          isUnlocked ? (
                            <span className="px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-500/70 text-[10px] font-black rounded-md flex items-center gap-1 shadow-md backdrop-blur-sm">
                              <Unlock className="w-2.5 h-2.5 text-emerald-400" />
                              <span>🔓 अनलॉक की गई</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-amber-950/90 text-amber-300 border border-amber-500/80 text-[10px] font-black rounded-md flex items-center gap-1 shadow-md backdrop-blur-sm">
                              <Coins className="w-2.5 h-2.5 text-amber-400" />
                              <span>🪙 पेड खबर • {effectiveCoinCost} कॉइन</span>
                            </span>
                          )
                        )}
                        {isBonus && (
                          isBonusClaimed ? (
                            <span className="px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-500/70 text-[10px] font-black rounded-md flex items-center gap-1 shadow-md backdrop-blur-sm">
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                              <span>✓ बोनस क्लेम किया गया</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-900/90 text-emerald-200 border border-emerald-400/80 text-[10px] font-black rounded-md uppercase tracking-wider flex items-center gap-1 shadow-md backdrop-blur-sm animate-pulse">
                              <Gift className="w-2.5 h-2.5 text-emerald-400" />
                              <span>🎁 बोनस खबर ({post.rewardCoins || 100} Coins)</span>
                            </span>
                          )
                        )}
                        {isHighlighted && (
                          <span className="px-2 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-black rounded-md uppercase tracking-wider flex items-center gap-1 shadow-md">
                            <Star className="w-2.5 h-2.5 fill-slate-950" />
                            हाइलाइटेड
                          </span>
                        )}
                        {post.breaking && (
                          <span className="px-2.5 py-0.5 bg-red-600/90 backdrop-blur-sm text-white text-[11px] font-black rounded-md uppercase tracking-wider">
                            ब्रेकिंग
                          </span>
                        )}
                        {post.newsType === 'text_breaking' && (() => {
                          const ageMs = post.timestamp ? Date.now() - post.timestamp : 0;
                          const isExpired60m = ageMs > 60 * 60 * 1000;
                          const minsLeft = Math.max(0, Math.ceil((60 * 60 * 1000 - ageMs) / 60000));
                          return (
                            <span className={`px-2 py-0.5 text-[10px] font-black rounded-md border ${isExpired60m ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'}`}>
                              {isExpired60m ? '⏱️ टेक्स्ट ब्रेकिंग (समय समाप्त)' : `⚡ टेक्स्ट ब्रेकिंग (${minsLeft}m शेष)`}
                            </span>
                          );
                        })()}
                        {post.newsType === 'bayanbazi' && (
                          <span className="px-2 py-0.5 bg-rose-600/90 text-white text-[10px] font-black rounded-md border border-rose-400/50">
                            🎙️ बयानबाजी
                          </span>
                        )}
                        {/* Category Badge + District/Sub-Category Dual Badge */}
                        {!(post.newsType === 'bayanbazi' && post.categoryName === 'बयानबाजी') && (
                          <span className={`px-2.5 py-0.5 backdrop-blur-sm ${catTheme.badgeBg} text-[11px] font-bold rounded-md flex items-center gap-1`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${catTheme.accentDot}`} />
                            {post.categoryName}
                          </span>
                        )}
                        {(() => {
                          const subLabel = String((post as any).subCategory || post.district || (post as any).targetDistrict || '').trim();
                          if (!subLabel || subLabel === post.categoryName) return null;
                          return (
                            <span className="px-2 py-0.5 bg-slate-950/85 text-amber-300 border border-amber-500/40 backdrop-blur-sm text-[11px] font-bold rounded-md flex items-center gap-1 shadow-sm">
                              <span>🏙️ {subLabel}</span>
                            </span>
                          );
                        })()}

                        {/* Pre-Published Approved Editorial Badge - Admin Only */}
                        {canModerate && (post.status === 'pre_published' || (post as any).status === 'PRE_PUBLISHED' || Boolean((post as any).isPrePublished)) && (
                          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/60 text-[10px] font-black rounded-md flex items-center gap-1 shadow-md backdrop-blur-sm">
                            <CheckCircle2 className="w-2.5 h-2.5 text-amber-400" />
                            <span>PRE-PUBLISHED</span>
                          </span>
                        )}

                        {/* Pending RSS/Web Badge */}
                        {canModerate && (post.id.startsWith('rss-') || post.id.startsWith('web-')) && !isRssPostApproved(post, approvedRssIds) && (
                          <span className="px-2 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-black rounded-md uppercase tracking-wider flex items-center gap-1 shadow-md">
                            ⏳ लंबित फ़ीड/RSS
                          </span>
                        )}
                      </div>

                      {/* Top Right: Heart & Reminder Actions */}
                      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                        {renderCardActions(post)}
                      </div>

                      {canModerate && (
                        <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/90 backdrop-blur-sm rounded text-[10px] text-slate-100 font-bold border border-slate-700/60 shadow-md">
                          {formatDynamicTime(post.timestamp, post.publishedTime)}
                        </div>
                      )}
                    </div>
                    )}

                    {!['suvichar', 'health', 'text_breaking', 'package_frame'].includes(post.newsType || '') && (
                    <div className="p-4 space-y-2">
                      {canModerate && (
                        <div className="text-xs text-amber-400/90 font-medium">
                          चैनल: {cleanViewerChannel(post.sourceChannel)}
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-1">
                        <h4
                          onClick={() => {
                            setDetailModalPost(post);
                          }}
                          className={`text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors cursor-pointer ${post.newsType === 'suvichar' ? '' : 'line-clamp-3 sm:line-clamp-4'} leading-snug`}
                          title="क्लिक करके पूरा विवरण देखें"
                        >
                          {cleanViewerHeadline(post.title)}
                        </h4>
                        {post.newsType === 'suvichar' && (post as any).thoughtQuote && (
                          <p className="text-xs text-amber-300/90 font-semibold mt-1 leading-relaxed">
                            {(post as any).thoughtQuote}
                          </p>
                        )}
                        {isPaid && (
                          isUnlocked ? (
                            <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded text-[10px] font-black flex items-center gap-1 shrink-0 ml-1.5">
                              <Unlock className="w-2.5 h-2.5 text-emerald-400" />
                              <span>अनलॉक</span>
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[10px] font-black flex items-center gap-1 shrink-0 ml-1.5">
                              <Coins className="w-2.5 h-2.5 text-amber-400" />
                              <span>{effectiveCoinCost} कॉइन</span>
                            </span>
                          )
                        )}
                      </div>

                      {/* Distinct Bayanbazi Statement Highlight Callout */}
                      {post.newsType === 'bayanbazi' && (
                        <div className="my-2 p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/50 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-black text-emerald-300 uppercase tracking-wide">
                              🎙️ प्रमुख बयान (Statement)
                            </span>
                            {post.speakerName && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 truncate max-w-[140px]">
                                {post.speakerName}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-extrabold text-amber-200 leading-snug italic">
                            “{(post.statementQuotes && post.statementQuotes.find((q) => q && q.trim())) || cleanViewerHeadline(post.title)}”
                          </p>
                        </div>
                      )}

                      {/* Summary - In-place expansion per Part F */}
                      <p
                        className={`text-xs text-slate-600 dark:text-slate-400 leading-relaxed transition-all ${
                          expandedCardId === post.id
                            ? 'whitespace-pre-line text-slate-200'
                            : 'line-clamp-3'
                        }`}
                      >
                        {cleanNewsDescription(post.summary)}
                      </p>
                    </div>
                    )}
                  </div>

                  {/* Dedicated Action Button for Pending RSS/Web in Admin View (Bottom Action Position) */}
                  {canModerate && (post.id.startsWith('rss-') || post.id.startsWith('web-')) && !isRssPostApproved(post, approvedRssIds) && (
                    <div className="px-4 pb-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenApprovalModal(post);
                        }}
                        className="flex-1 py-2.5 px-3 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition active:scale-98 cursor-pointer"
                        title="इस RSS खबर को स्वीकृत कर होम फ़ीड पर प्रकाशित करें"
                      >
                        <Check className="w-4 h-4 text-white" />
                        <span>स्वीकृत करें व प्रकाशित करें</span>
                      </button>
                    </div>
                  )}

                  <div className="p-4 pt-0 border-t border-slate-800/60 mt-3 flex flex-col gap-2">
                    {post.isBonus && (
                      <div className="text-[10px] text-amber-300 font-bold bg-amber-950/70 border border-amber-500/40 rounded py-1 px-2 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                          <span>रिवॉर्ड पात्रता: <strong>{post.rewardCoins || 100} Coins</strong></span>
                        </span>
                        <span className="text-[9px] text-amber-200">ग्राफिक बनाकर क्लेम करें</span>
                      </div>
                    )}
                    {post.isBonus && isNewsGraphicCreated(currentUser?.email, post.id) && (
                      claimedBonusNewsIds.has(post.id) ? (
                        <button
                          disabled
                          type="button"
                          className="w-full py-2 px-3 bg-red-600 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-not-allowed opacity-90"
                        >
                          <Check className="w-4 h-4 text-white" />
                          <span>बोनस क्लेम किया जा चुका</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBonusClaimPost(post);
                            setBonusClaimScreenshots([]);
                            setBonusClaimError('');
                            setBonusClaimSuccess('');
                          }}
                          className="w-full py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                        >
                          <Coins className="w-4 h-4 text-amber-300" />
                          <span>अपना बोनस क्लेम करें ({post.rewardCoins || 100} Coins)</span>
                        </button>
                      )
                    )}
                    {isNewsGraphicCreated(currentUser?.email, post.id) && !post.isBonus && (
                      <span className="text-[10px] text-emerald-400 font-bold text-center bg-emerald-950/60 border border-emerald-500/30 rounded py-0.5 px-1">
                        ✓ इस खबर का ग्राफिक बनाया जा चुका है
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2 relative z-20">
                      {isUserPlanExpiredOnFeed && !isBonus && !(post.status === 'pre_published' || (post as any).status === 'PRE_PUBLISHED' || Boolean((post as any).isPrePublished)) ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                          }}
                          className="flex-1 py-2 px-3 bg-slate-800/90 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>प्लान अपग्रेड करें</span>
                        </button>
                      ) : isPostRestricted(post) ? (
                        <button
                          type="button"
                          disabled={isUnlockingPostId === post.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUnlockNewsPost(post);
                          }}
                          className="flex-1 py-2 px-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                          <span>{isUnlockingPostId === post.id ? 'अनलॉक हो रहा है...' : `${post.coinCost} कॉइन में इस खबर से ग्राफिक बनाएँ`}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenStudioSafe(post);
                          }}
                          className={`flex-1 ${
                            post.newsType === 'bayanbazi' ? 'py-2.5 px-4 text-sm' : 'py-2 px-3 text-xs'
                          } ${
                            post.newsType === 'text_breaking'
                              ? 'bg-gradient-to-r from-red-700 to-rose-700 hover:from-red-600 hover:to-rose-600 text-white border-2 border-red-400 ring-2 ring-red-500/40 shadow-red-600/30'
                              : isNewsGraphicCreated(currentUser?.email, post.id)
                              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white'
                              : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white'
                          } font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap`}
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                          <span>
                            {post.newsType === 'text_breaking'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '⚡ इस खबर को फिर से ब्रेक करें'
                                  : canModerate
                                    ? '⚡ इस खबर को तुरंत ब्रेक करें'
                                    : `⚡ इस खबर को तुरंत ब्रेक करें · शेष ${effectiveRemainingQuota}`)
                              : post.newsType === 'suvichar'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '✨ सुविचार फिर से बनाएँ'
                                  : '✨ इस सुविचार को बनाएं')
                              : post.newsType === 'health'
                              ? (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? '🩺 हेल्थ ग्राफिक फिर से बनाएँ'
                                  : '🩺 इस हेल्थ ग्राफिक को बनाएं')
                              : canModerate
                              ? (isNewsGraphicCreated(currentUser?.email, post.id) ? "ग्राफिक्स फिर से बनाएँ" : "खबर से ग्राफिक बनाएं")
                              : (isNewsGraphicCreated(currentUser?.email, post.id)
                                  ? `ग्राफिक्स फिर से बनाएँ · शेष ${effectiveRemainingQuota}`
                                  : `खबर से ग्राफिक बनाएं · शेष ${effectiveRemainingQuota}`)}
                          </span>
                        </button>
                      )}



                      {/* Admin / Master Admin Only: वेबसाइट पर जाएँ button (Hidden for Suvichar, Health, Text Breaking, Package Frame & Bayanbazi) */}
                      {canModerate && !['suvichar', 'health', 'text_breaking', 'package_frame', 'bayanbazi'].includes(post.newsType || '') && (
                        (post.sourceUrl || post.url) ? (
                          <a
                            href={post.sourceUrl || post.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-3 bg-slate-800/90 hover:bg-blue-900/60 text-blue-300 hover:text-blue-200 rounded-xl border border-blue-500/40 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
                            title="मूल स्रोत वेबसाइट पर खबर देखें"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span>वेबसाइट पर जाएँ</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="py-2 px-3 bg-slate-800/50 text-slate-500 rounded-xl border border-slate-700/40 font-bold text-xs flex items-center justify-center gap-1.5 opacity-50 cursor-not-allowed shrink-0"
                            title="इस खबर का कोई वेबसाइट लिंक उपलब्ध नहीं है"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>वेबसाइट पर जाएँ</span>
                          </button>
                        )
                      )}

                      {/* Ordinary User: Prominent, clearly visible 'रिपोर्ट करें' button with icon and readable label */}
                      {!canModerate && (
                        <button
                          type="button"
                          onClick={() => setReportingPost(post)}
                          className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800/90 dark:hover:bg-rose-950/80 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700/80 transition-colors font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                          title="इस खबर की रिपोर्ट करें"
                        >
                          <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span>रिपोर्ट करें</span>
                        </button>
                      )}
                    </div>

                    {/* Social Media Story Section (Hidden for Suvichar, Health, Text Breaking, Package Frame & Bayanbazi) */}
                    {!['suvichar', 'health', 'text_breaking', 'package_frame', 'bayanbazi'].includes(post.newsType || '') && (
                    (() => {
                      const isEpaperPost = Boolean(
                        (post as any).epaperEnabled ||
                        (Array.isArray((post as any).frameTags) && (post as any).frameTags.includes('epaper'))
                      );
                      if (isEpaperPost) {
                        return (
                          <div className="w-full mt-1 pt-1.5 border-t border-slate-100 dark:border-slate-800/70 flex items-center gap-1.5">
                            {canModerate ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStoryPost(post);
                                  setIsStoryModalOpen(true);
                                }}
                                className="w-[60%] py-1.5 px-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-[10px] rounded-xl border border-purple-500/40 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95 min-w-0"
                                title="सोशल मीडिया स्टोरी बनाएं (Facebook, Instagram, WhatsApp)"
                              >
                                <span className="flex items-center gap-0.5 shrink-0 opacity-95">
                                  <FacebookIcon />
                                  <InstagramIcon />
                                  <WhatsAppIcon />
                                </span>
                                <span className="truncate">सोशल मीडिया स्टोरी</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={true}
                                className="w-[60%] py-1.5 px-2 bg-slate-800/80 text-slate-400 font-bold text-[10px] rounded-xl border border-slate-700/60 flex items-center justify-center gap-1 cursor-not-allowed opacity-75 min-w-0"
                                title="सोशल मीडिया स्टोरी बनाएँ — जल्द आ रहा है"
                              >
                                <span className="flex items-center gap-0.5 shrink-0 opacity-80">
                                  <FacebookIcon />
                                  <InstagramIcon />
                                  <WhatsAppIcon />
                                </span>
                                <span className="truncate">सोशल मीडिया स्टोरी</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  localStorage.setItem('epaper_pending_post', JSON.stringify(post));
                                } catch {}
                                window.dispatchEvent(new CustomEvent('epaper-open-post', { detail: post }));
                                onNavigateToTab?.('epaper');
                              }}
                              className="w-[40%] py-1.5 px-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-[10px] rounded-xl border border-amber-400/60 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95 min-w-0"
                              title="इस खबर से WhatsApp ई-पेपर बनाएं"
                            >
                              <Newspaper className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">ई-पेपर बनाएं</span>
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div className="w-full mt-1 pt-1.5 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between gap-1.5 bg-slate-50 dark:bg-slate-950/60 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="p-1 rounded-md bg-blue-500/10 border border-blue-500/20" title="Facebook Story">
                              <FacebookIcon />
                            </span>
                            <span className="p-1 rounded-md bg-pink-500/10 border border-pink-500/20" title="Instagram Story">
                              <InstagramIcon />
                            </span>
                            <span className="p-1 rounded-md bg-emerald-500/10 border border-emerald-500/20" title="WhatsApp Status">
                              <WhatsAppIcon />
                            </span>
                          </div>
                          {(post.newsType === 'bayanbazi' || post.newsType === 'text_breaking' || post.newsType === 'package_frame') ? (
                            <span className="flex-1 py-1 px-2 bg-slate-900/60 text-slate-500 font-bold text-[10px] rounded-lg border border-slate-800 flex items-center justify-center">
                              सोशल स्टोरी बंद
                            </span>
                          ) : canModerate ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStoryPost(post);
                                setIsStoryModalOpen(true);
                              }}
                              className="flex-1 py-1 px-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-[10.5px] rounded-lg border border-purple-500/40 flex items-center justify-center gap-1 cursor-pointer shadow-md transition-transform active:scale-95"
                              title="9:16 सोशल मीडिया स्टोरी बनाएं (Admin Active)"
                            >
                              <Film className="w-3 h-3 text-purple-200 shrink-0" />
                              <span>सोशल मीडिया स्टोरी बनाएँ</span>
                              <span className="text-[8.5px] px-1 py-0.5 rounded bg-emerald-500/30 text-emerald-300 font-black border border-emerald-500/40">सक्रिय</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={true}
                              className="flex-1 py-1 px-2 bg-slate-800/80 text-slate-400 font-bold text-[10.5px] rounded-lg border border-slate-700/60 flex items-center justify-center gap-1 cursor-not-allowed opacity-75 shadow-sm"
                              title="सोशल मीडिया स्टोरी बनाएँ — जल्द आ रहा है"
                            >
                              <Film className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>सोशल मीडिया स्टोरी बनाएँ</span>
                              <span className="text-[8.5px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black border border-amber-500/40">जल्द आ रहा है</span>
                            </button>
                          )}
                        </div>
                      );
                    })()
                    )}

                    {/* Administrator-only controls */}
                    {canModerate && (
                      <div className="w-full mt-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                        {/* First Row: Source, Highlight, Bonus + Edit (Suvichar shows Bonus & Edit side-by-side) */}
                        <div className={`grid ${post.newsType === 'suvichar' ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
                          {/* 1. Thumbnail Source Toggle */}
                          {post.newsType !== 'suvichar' && (
                          <button
                            type="button"
                            onClick={() => {
                              const cur = post.imageSource || (defaultThumbnailIds.has(post.id) ? 'default' : 'source');
                              let next: 'source' | 'default' | 'manual' = 'source';
                              if (cur === 'source') {
                                next = 'default';
                                toggleDefaultThumbnail(post.id);
                              } else if (cur === 'default') {
                                if (post.manualThumbnailUrl) {
                                  next = 'manual';
                                } else {
                                  openNewsEditModal(post);
                                  return;
                                }
                              } else {
                                next = 'source';
                              }
                              if (onEditNews) {
                                onEditNews({ ...post, imageSource: next });
                              }
                            }}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                              post.imageSource === 'manual'
                                ? 'bg-purple-500/30 text-purple-300 border border-purple-500/60'
                                : (post.imageSource === 'default' || defaultThumbnailIds.has(post.id))
                                ? 'bg-amber-500/30 text-amber-300 border border-amber-500/60'
                                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                            title="थंबनेल स्रोत बदलें (सोर्स / डिफ़ॉल्ट / मैन्युअल)"
                          >
                            <span className="truncate">
                              {post.imageSource === 'manual'
                                ? '📷 मैन्युअल'
                                : (post.imageSource === 'default' || defaultThumbnailIds.has(post.id))
                                ? '📷 डिफ़ॉल्ट'
                                : '📷 सोर्स'}
                            </span>
                          </button>
                          )}

                          {/* 2. Highlight Button */}
                          {post.newsType !== 'suvichar' && (
                          <button
                            type="button"
                            onClick={() => onToggleHighlightNews && onToggleHighlightNews(post.id)}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                              isHighlighted
                                ? 'bg-amber-400 text-slate-950 shadow-sm'
                                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-amber-700 dark:text-amber-300 border border-slate-200 dark:border-slate-700'
                            }`}
                            title="खबर को हाइलाइट करें"
                          >
                            <Star className={`w-3 h-3 shrink-0 ${isHighlighted ? 'fill-slate-950' : 'text-amber-400'}`} />
                            <span className="truncate">{isHighlighted ? 'हाइलाइटेड' : 'हाइलाइट'}</span>
                          </button>
                          )}

                          {/* 3. Bonus Toggle Button */}
                          <button
                            type="button"
                            onClick={() => {
                              if (onEditNews) {
                                onEditNews({
                                  ...post,
                                  isBonus: !post.isBonus,
                                  rewardCoins: post.rewardCoins || 100,
                                });
                              }
                            }}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                              post.isBonus
                                ? 'bg-yellow-400 text-slate-950 shadow-sm'
                                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-yellow-700 dark:text-yellow-300 border border-slate-200 dark:border-slate-700'
                            }`}
                            title="बोनस खबर टॉगल करें"
                          >
                            <Coins className={`w-3 h-3 shrink-0 ${post.isBonus ? 'fill-slate-950' : 'text-yellow-400'}`} />
                            <span className="truncate">{post.isBonus ? 'बोनस सक्रिय' : 'बोनस'}</span>
                          </button>
                          {post.newsType === 'suvichar' && (
                          <button
                            type="button"
                            onClick={() => openNewsEditModal(post)}
                            className="py-1.5 px-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/60 dark:hover:bg-blue-800 border border-blue-200 dark:border-blue-600 text-blue-700 dark:text-blue-200 text-[10px] font-bold rounded-lg flex items-center justify-center gap-1 transition cursor-pointer truncate"
                            title="सुविचार एडिट करें / कस्टम इमेज अपलोड करें"
                          >
                            <Edit className="w-3 h-3 shrink-0" />
                            <span className="truncate">एडिट</span>
                          </button>
                          )}
                        </div>

                        {/* Second Row: Coin settings, District/State Target, Edit (for non-Suvichar), Delete */}
                        <div className={`grid ${post.newsType === 'suvichar' ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5`}>
                          {/* 4. Coin Value Config Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setCoinConfigPost(post);
                              setCoinConfigCost(post.coinCost || 50);
                              setCoinConfigPlans(post.restrictedPlans || ['Basic']);
                            }}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                              post.coinCost && post.coinCost > 0
                                ? 'bg-amber-400 text-slate-950 shadow-sm'
                                : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700'
                            }`}
                            title="कॉइन वैल्यू और रिस्ट्रिक्टेड प्लान्स कॉन्फ़िगर करें"
                          >
                            <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                            <span className="truncate">{post.coinCost && post.coinCost > 0 ? `${post.coinCost} कॉइन` : 'कॉइन सेट'}</span>
                          </button>

                          {/* 4b. State / District Assignment Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setLocationTargetPost(post);
                              const rawState = String((post as any).targetState || post.categoryName || post.category || '')
                                .replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '')
                                .trim()
                                .replace(/मध्यप्रदेश/g, 'मध्य प्रदेश')
                                .replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश')
                                .replace(/झारखण्ड/g, 'झारखंड');
                              const prefillState = resolveStateDistricts(rawState).length > 0 ? rawState : '';
                              const prefillDistrict = String((post as any).targetDistrict || (post as any).subCategory || (post as any).district || '').trim();
                              setLocationTargetState(prefillState);
                              setLocationTargetDistrict(prefillDistrict);
                            }}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                              (post as any).targetDistrict || (post as any).subCategory || (post as any).district || (post as any).targetState
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                                : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700'
                            }`}
                            title="राज्य व ज़िला असाइन करें (वैकल्पिक)"
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{(post as any).targetDistrict || (post as any).subCategory || (post as any).district || (post as any).targetState || 'ज़िला'}</span>
                          </button>

                          {/* 5. Edit Button (Hidden for Suvichar) */}
                          {post.newsType !== 'suvichar' && (
                          <button
                            type="button"
                            onClick={() => openNewsEditModal(post)}
                            className="py-1.5 px-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/60 dark:hover:bg-blue-800 border border-blue-200 dark:border-blue-600 text-blue-700 dark:text-blue-200 text-[10px] font-bold rounded-lg flex items-center justify-center gap-1 transition cursor-pointer truncate"
                            title="खबर एडिट करें"
                          >
                            <Edit className="w-3 h-3 shrink-0" />
                            <span className="truncate">एडिट</span>
                          </button>
                          )}

                          {/* 6. Delete Button */}
                          <button
                            type="button"
                            onClick={() => {
                              showAppConfirm({
                                title: 'खबर हटाएं',
                                message: 'क्या आप इस खबर को हटाना चाहते हैं?',
                                confirmText: 'हाँ, हटाएं',
                                cancelText: 'रद्द करें',
                                isDestructive: true,
                                onConfirm: () => {
                                  onDeleteNews && onDeleteNews(post.id);
                                },
                              });
                            }}
                            className="py-1.5 px-1.5 bg-red-950/60 hover:bg-red-900 border border-red-700 text-red-300 text-[10px] font-bold rounded-lg flex items-center justify-center gap-1 transition cursor-pointer truncate"
                            title="खबर हटाएं"
                          >
                            <Trash2 className="w-3 h-3 shrink-0 text-red-400" />
                            <span className="truncate">हटाएं</span>
                          </button>
                        </div>

                        {/* Third Row: 2 Notification controls in a single row, 50% width each per Phase 1 */}
                        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                          {/* Button 1: WhatsApp Notification (50%) */}
                          <button
                            type="button"
                            onClick={() => handleOpenWhatsAppAlert(post)}
                            className="py-1.5 px-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 hover:text-emerald-200 text-[10px] font-black rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm truncate"
                            title="इस खबर का WhatsApp नोटिफिकेशन भेजें"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">WhatsApp नोटिफिकेशन</span>
                          </button>

                          {/* Button 2: Web Notification (50%) */}
                          <button
                            type="button"
                            onClick={() => handleOpenWebAlert(post)}
                            className="py-1.5 px-2 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/50 text-indigo-300 hover:text-indigo-200 text-[10px] font-black rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm truncate"
                            title="इस खबर का वेब नोटिफिकेशन भेजें"
                          >
                            <Bell className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span className="truncate">वेब नोटिफिकेशन</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {showPromo && promoConfig && (
                  <FeaturePromotionCard
                    layoutRatio={promoConfig.layoutRatio}
                    startFeatureIndex={promoConfig.startFeatureIndex}
                    onNavigateToTab={(tab, meta) => {
                      if (onNavigateToTab) onNavigateToTab(tab, meta);
                    }}
                  />
                )}
              </React.Fragment>
            );
          };

          const showCategorySections = !canModerate && selectedCategory === 'all' && !adminPendingOnly && !adminPublishedOnly && !adminBonusOnly && !adminFilterChannel;
          if (!showCategorySections) {
            return (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredPosts.slice(0, visibleFeedLimit).map((post, postIndex) => renderHomeNewsCard(post, postIndex, true))}
                </div>
                {filteredPosts.length > visibleFeedLimit && (
                  <div className="pt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleFeedLimit((prev) => prev + 30)}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg flex items-center gap-2 cursor-pointer transition active:scale-95"
                    >
                      <span>📰 और खबरें लोड करें ({filteredPosts.length - visibleFeedLimit} शेष)</span>
                    </button>
                  </div>
                )}
              </>
            );
          }

          const topCommonPosts = filteredPosts.slice(0, 6);
          const topIds = new Set(topCommonPosts.map((p) => p.id));
          const categorySections = feedCategories
            .filter((cat) => cat.id !== 'all' && cat.id !== 'favorites' && cat.id !== 'local_alerts')
            .map((cat) => {
              const catNameLow = (cat.name || '').toLowerCase().trim();
              const catIdLow = (cat.id || '').toLowerCase().trim();
              const matches = filteredPosts.filter((p) => {
                const pCat = String(p.category || '').toLowerCase().trim();
                if (!pCat) return false;
                return pCat === catNameLow || pCat === catIdLow || pCat.includes(catNameLow) || catNameLow.includes(pCat);
              });
              const nonDup = matches.filter((p) => !topIds.has(p.id));
              const picked = (nonDup.length >= 2 ? nonDup : matches).slice(0, 4);
              return { cat, posts: picked, totalCount: matches.length };
            })
            .filter((sec) => sec.posts.length > 0);

          return (
            <div className="space-y-8">
              {/* Top 6 Common Latest News */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {topCommonPosts.map((post, postIndex) => renderHomeNewsCard(post, postIndex, true))}
              </div>

              {/* Category-Wise Single-Strip Sections */}
              {categorySections.map(({ cat, posts: secPosts, totalCount }) => (
                <div key={cat.id || cat.name} className="space-y-3.5 pt-2">
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/95 border border-amber-500/35 shadow-md">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{cat.icon || '📁'}</span>
                      <h4 className="text-sm sm:text-base font-black text-white truncate">{cat.name}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                        {totalCount} खबरें
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id || cat.name);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] flex items-center gap-1 shrink-0 cursor-pointer transition active:scale-95"
                    >
                      <span>सभी देखें</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {secPosts.map((post, idx) => renderHomeNewsCard(post, idx, false))}
                  </div>
                </div>
              ))}
            </div>
          );
          })()}
        </div>

        {/* Footer Note */}
        <div className="pt-8 pb-4 flex items-center justify-center text-[11px] text-slate-500 border-t border-slate-800/60">
          <span>AI News Maker • डिजिटल न्यूज़ स्टूडियो</span>
        </div>
      </div>

      {/* Admin Edit News Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 pb-24 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-2xl w-full max-h-[82vh] sm:max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in-95 my-auto overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 p-4 shrink-0 bg-slate-50/50 dark:bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-blue-500 dark:text-blue-400" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">खबर संपादित करें</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingPost) {
                  const hasManualThumb = editingPost.imageSource === 'manual' && Boolean(editingPost.manualThumbnailUrl && editingPost.manualThumbnailUrl.trim());
                  const basePost: NewsFeedPost = hasManualThumb
                    ? {
                        ...editingPost,
                        imageSource: 'manual',
                        imageUrl: editingPost.manualThumbnailUrl!.trim(),
                        thumbnail: editingPost.manualThumbnailUrl!.trim(),
                        image: editingPost.manualThumbnailUrl!.trim(),
                      }
                    : editingPost;
                  const postToSave: NewsFeedPost = basePost.newsType === 'text_breaking'
                    ? {
                        ...basePost,
                        imageUrl: '',
                        thumbnail: '',
                        image: '',
                        additionalPhotos: [],
                        approvedPhotos: [],
                      }
                    : basePost;
                  try {
                    await fetch(getApiUrl(`/api/admin/approve-news/${encodeURIComponent(postToSave.id)}`), {
                      method: 'POST',
                      headers: getAuthHeaders(),
                      body: JSON.stringify(postToSave),
                    }).catch(() => {});
                    await fetch(getApiUrl(`/api/news-posts/${encodeURIComponent(postToSave.id)}`), {
                      method: 'PUT',
                      headers: getAuthHeaders(),
                      body: JSON.stringify(postToSave),
                    }).catch(() => {});
                  } catch {}
                  if (onEditNews) {
                    onEditNews(postToSave);
                  }
                }
                setEditingPost(null);
              }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Top-Level Target Frame Category Switcher with Smart Conversion */}
                <div className="p-3 bg-slate-950/90 border border-indigo-500/40 rounded-xl space-y-2">
                  <label className="block text-xs font-black text-indigo-300">
                    🎯 विशेष फ्रेम श्रेणी:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'image_breaking', tagId: 'regular', label: 'रेगुलर फ्रेम' },
                      { id: 'package_frame', tagId: 'package_frame', label: 'पैकेज फ्रेम' },
                      { id: 'special_frame', tagId: 'special_frame', label: 'स्पेशल फ्रेम' },
                      { id: 'super_breaking', tagId: 'super_breaking', label: 'सुपर ब्रेकिंग' },
                      { id: 'text_breaking', tagId: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग' },
                      { id: 'bayanbazi', tagId: 'bayanbazi', label: 'बयानबाज़ी' },
                      { id: 'suvichar', tagId: 'suvichar', label: 'सुविचार' },
                      { id: 'health', tagId: 'health', label: 'हेल्थ' },
                      { id: 'bollywood', tagId: 'bollywood', label: 'एंटरटेनमेंट' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const nextType = m.id as NewsFeedPost['newsType'];
                          setEditingPost((prev) => {
                            if (!prev) return prev;
                            const existingTags = Array.isArray((prev as any).frameTags) ? (prev as any).frameTags : [];
                            const syncedTags = Array.from(new Set([...existingTags.filter(Boolean), m.tagId]));
                            if (nextType === 'package_frame') {
                              const autoSub = prev.subheadline || (prev as any).subHeadline || (prev.summary ? prev.summary.split(/[।.\n]/)[0].slice(0, 120) : '');
                              return {
                                ...prev,
                                newsType: 'package_frame',
                                ...({ frameTags: syncedTags } as any),
                                subheadline: autoSub,
                                ...({ subHeadline: autoSub } as any),
                                packageBgPhoto: (prev as any).packageBgPhoto || prev.imageUrl || prev.additionalPhotos?.[0] || '',
                              };
                            }
                            if (nextType === 'text_breaking') {
                              const autoSub = prev.subheadline || (prev as any).subHeadline || (prev.summary ? prev.summary.split(/[।.\n]/)[0].slice(0, 140) : '');
                              return {
                                ...prev,
                                newsType: 'text_breaking',
                                ...({ frameTags: syncedTags } as any),
                                textBreakingMode: autoSub ? 'headline_with_desc' : ((prev as any).textBreakingMode || 'headline_only'),
                                subheadline: autoSub,
                                ...({ subHeadline: autoSub } as any),
                                ...({ subheadlines: autoSub ? [autoSub] : [] } as any),
                              };
                            }
                            if (nextType === 'bayanbazi') {
                              const existingQuotes = Array.isArray(prev.statementQuotes) && prev.statementQuotes.length > 0
                                ? prev.statementQuotes
                                : [prev.title];
                              return {
                                ...prev,
                                newsType: 'bayanbazi',
                                ...({ frameTags: syncedTags } as any),
                                statementQuotes: existingQuotes,
                              };
                            }
                            return { ...prev, newsType: nextType, ...({ frameTags: syncedTags } as any) };
                          });
                        }}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                          (editingPost.newsType || 'image_breaking') === m.id
                            ? 'bg-indigo-600 text-white border-indigo-400 font-black shadow'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    खबर का मुख्य शीर्षक *
                </label>
                <input
                  type="text"
                  required
                  value={editingPost.title}
                  onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm font-bold focus:border-amber-400 focus:outline-hidden"
                />
              </div>

              {editingPost.newsType === 'package_frame' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-black text-amber-300">
                        📦 पैकेज न्यूज़ कन्वर्ज़न (5 हेडलाइन + 3 सब-हेडलाइन + विवरण + फुटर फोटो/PNG)
                      </label>
                      <span className="text-[10px] text-slate-400">
                        AI से 5 हेडलाइन, 3 सब-हेडलाइन व विवरण तैयार करें और फुटर फोटो व वैकल्पिक PNG चुनें।
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isGeneratingEditorial}
                      onClick={handleGenerateEditorialData}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs rounded-lg shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isGeneratingEditorial ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                      <span>{isGeneratingEditorial ? 'AI तैयार कर रहा है...' : '⚡ AI से पैकेज न्यूज़ तैयार करें'}</span>
                    </button>
                  </div>

                  {/* 3 Subheadline Options */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-amber-200">
                      सब-हेडलाइन विकल्प (3 वैकल्पिक सब-हेडलाइन — चुनें या लिखें):
                    </label>
                    {[0, 1, 2].map((sIdx) => {
                      const existingSubs: string[] = Array.isArray((editingPost as any).subheadlines)
                        ? [...(editingPost as any).subheadlines]
                        : [(editingPost as any).subHeadline || editingPost.subheadline || ''];
                      while (existingSubs.length < 3) existingSubs.push('');
                      const val = existingSubs[sIdx] || '';
                      const isActiveSub = ((editingPost as any).subHeadline || editingPost.subheadline || '') === val && val.trim().length > 0;
                      return (
                        <div key={sIdx} className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!val.trim()) return;
                              setEditingPost({
                                ...editingPost,
                                subheadline: val,
                                ...({ subHeadline: val } as any),
                              });
                            }}
                            className={`px-2 py-1.5 rounded-lg text-[10px] font-black border shrink-0 cursor-pointer ${
                              isActiveSub
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400'
                            }`}
                          >
                            #{sIdx + 1} चुनें
                          </button>
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => {
                              const nextSubs = [...existingSubs];
                              nextSubs[sIdx] = e.target.value;
                              setEditingPost({
                                ...editingPost,
                                ...(sIdx === 0 || isActiveSub ? { subheadline: e.target.value, subHeadline: e.target.value } : {}),
                                subheadlines: nextSubs.map((s) => s.trim()).filter(Boolean),
                              } as any);
                            }}
                            placeholder={`सब-हेडलाइन #${sIdx + 1}...`}
                            className="flex-1 px-3 py-1.5 bg-slate-950 border border-amber-500/35 rounded-lg text-xs text-white"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Background Photo + Optional Multi-PNG Uploader */}
                  <div className="pt-2 border-t border-amber-500/20 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                      <div className="flex items-center gap-2.5">
                        {((editingPost as any).packageBgPhoto || editingPost.imageUrl) && (
                          <img
                            src={(editingPost as any).packageBgPhoto || editingPost.imageUrl}
                            alt="Footer BG"
                            className="w-12 h-10 rounded object-cover border border-amber-500/40"
                          />
                        )}
                        <div>
                          <span className="text-[11px] font-bold text-amber-300 block">फुटर बैकग्राउंड फोटो (Package Footer BG):</span>
                          <span className="text-[10px] text-slate-400">पैकेज न्यूज़ के नीचे फुटर बैकग्राउंड में जाएगी।</span>
                        </div>
                      </div>
                      <label className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer">
                        <span>{(editingPost as any).packageBgPhoto ? 'फुटर फोटो बदलें' : 'फुटर फोटो चुनें'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = (ev) => {
                              if (ev.target?.result) {
                                setEditingPost({ ...editingPost, packageBgPhoto: String(ev.target.result) } as any);
                              }
                            };
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-cyan-500/30 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-cyan-300 block">
                            ✨ क्या इस फोटो के साथ PNG कटआउट अपलोड करना चाहते हैं? (मल्टीपल PNG समर्थित)
                          </span>
                          <span className="text-[10px] text-slate-400">
                            एक या अधिक PNG कटआउट अपलोड करें — मुख्य PNG सेंटर फ्रेम में और अतिरिक्त PNG विकल्प में रहेंगी।
                          </span>
                        </div>
                        <label className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[11px] cursor-pointer">
                          <span>+ PNG अपलोड करें</span>
                          <input
                            type="file"
                            accept="image/png,image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);
                              if (files.length === 0) return;
                              Promise.all(
                                files.map(
                                  (f) =>
                                    new Promise<string>((resolve) => {
                                      const r = new FileReader();
                                      r.onload = (ev) => resolve(String(ev.target?.result || ''));
                                      r.readAsDataURL(f);
                                    })
                                )
                              ).then((urls) => {
                                const valid = urls.filter(Boolean);
                                if (valid.length === 0) return;
                                setEditingPost((prev) => {
                                  if (!prev) return prev;
                                  const existingPngs: string[] = Array.isArray((prev as any).packagePngCutouts)
                                    ? (prev as any).packagePngCutouts
                                    : [];
                                  const mergedPngs = Array.from(new Set([...existingPngs, ...valid]));
                                  const mergedAdditional = Array.from(new Set([...(prev.additionalPhotos || []), ...valid]));
                                  return {
                                    ...prev,
                                    packageBgPhoto: (prev as any).packageBgPhoto || prev.imageUrl || '',
                                    imageUrl: mergedPngs[0],
                                    packagePngCutouts: mergedPngs,
                                    additionalPhotos: mergedAdditional,
                                  } as any;
                                });
                              });
                            }}
                          />
                        </label>
                      </div>
                      {Array.isArray((editingPost as any).packagePngCutouts) && (editingPost as any).packagePngCutouts.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {((editingPost as any).packagePngCutouts as string[]).map((pngUrl, pIdx) => (
                            <div key={pIdx} className="relative w-12 h-12 rounded-lg bg-slate-900 border border-cyan-500/40 shrink-0 overflow-hidden">
                              <img src={pngUrl} alt={`PNG ${pIdx + 1}`} className="w-full h-full object-contain" />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextPngs = ((editingPost as any).packagePngCutouts as string[]).filter((_, idx) => idx !== pIdx);
                                  setEditingPost({ ...editingPost, packagePngCutouts: nextPngs } as any);
                                }}
                                className="absolute top-0 right-0 w-4 h-4 bg-red-600 text-white text-[9px] font-black flex items-center justify-center rounded-bl cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {editingPost.newsType === 'text_breaking' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-red-950/25 border border-red-500/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-red-300">⚡ टेक्स्ट ब्रेकिंग संपादन (बिना फोटो मोड)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-red-600/30 text-red-200 border border-red-500/40 font-bold">
                      केवल टेक्स्ट + बैकग्राउंड + रिबन
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPost({ ...editingPost, textBreakingMode: 'headline_only', subheadline: undefined, ...({ subHeadline: undefined } as any) } as any)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-bold cursor-pointer transition ${
                        ((editingPost as any).textBreakingMode || 'headline_only') === 'headline_only'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}
                    >
                      सिंगल हेडलाइन (Headline Only)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPost({ ...editingPost, textBreakingMode: 'headline_with_desc' } as any)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-bold cursor-pointer transition ${
                        (editingPost as any).textBreakingMode === 'headline_with_desc'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}
                    >
                      हेडलाइन + विवरण (Subheadline)
                    </button>
                  </div>
                  {(editingPost as any).textBreakingMode === 'headline_with_desc' && (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-amber-300">
                        सब-हेडलाइन विकल्प (3 वैकल्पिक सब-हेडलाइन):
                      </label>
                      {[0, 1, 2].map((sIdx) => {
                        const existingSubs: string[] = Array.isArray((editingPost as any).subheadlines)
                          ? [...(editingPost as any).subheadlines]
                          : [editingPost.subheadline || (editingPost as any).subHeadline || ''];
                        while (existingSubs.length < 3) existingSubs.push('');
                        return (
                          <input
                            key={sIdx}
                            type="text"
                            value={existingSubs[sIdx] || ''}
                            onChange={(e) => {
                              const nextSubs = [...existingSubs];
                              nextSubs[sIdx] = e.target.value;
                              setEditingPost({
                                ...editingPost,
                                ...(sIdx === 0 ? { subheadline: e.target.value, subHeadline: e.target.value } : {}),
                                subheadlines: nextSubs.map((s) => s.trim()).filter(Boolean),
                              } as any);
                            }}
                            placeholder={`सब-हेडलाइन #${sIdx + 1}...`}
                            className="w-full px-3 py-1.5 bg-slate-950 border border-amber-500/30 rounded-lg text-xs text-white"
                          />
                        );
                      })}
                    </div>
                  )}
                  <div className="space-y-1.5 pt-1 border-t border-red-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">🎨 डिफ़ॉल्ट बैकग्राउंड:</span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {[
                        { label: 'ABP सिल्वर लाइट', hex: '#F1F5F9' },
                        { label: 'क्रीम न्यूज़', hex: '#FEF3C7' },
                        { label: 'डार्क ब्रेकिंग', hex: '#0F172A' },
                        { label: 'डीप रेड', hex: '#7F1D1D' },
                      ].map((preset) => (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => setEditingPost({ ...editingPost, textBreakingBgUrl: undefined, textBreakingBgHex: preset.hex } as any)}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                            !(editingPost as any).textBreakingBgUrl && ((editingPost as any).textBreakingBgHex || '#F1F5F9') === preset.hex
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          <span className="w-3 h-3 rounded border border-white/30" style={{ backgroundColor: preset.hex }} />
                          <span>{preset.label}</span>
                        </button>
                      ))}
                      {tbLibraryBackgrounds.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setEditingPost({ ...editingPost, textBreakingBgUrl: bg.url } as any)}
                          className={`w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                            (editingPost as any).textBreakingBgUrl === bg.url ? 'border-amber-400' : 'border-slate-700'
                          }`}
                        >
                          <img src={bg.url} alt={bg.name} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-1 border-t border-red-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">🎀 प्राइमरी रिबन:</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BUILTIN_RIBBONS.slice(0, 6).map((rib) => (
                        <button
                          key={rib.id}
                          type="button"
                          onClick={() => setEditingPost({ ...editingPost, textBreakingRibbonId: rib.id, textBreakingRibbonUrl: rib.url, textBreakingRibbonLabel: rib.name } as any)}
                          className={`p-1 rounded-lg border flex flex-col items-center gap-0.5 cursor-pointer ${
                            ((editingPost as any).textBreakingRibbonId || BUILTIN_RIBBONS[0]?.id) === rib.id
                              ? 'border-red-500 bg-red-950/50'
                              : 'border-slate-700 bg-slate-900'
                          }`}
                        >
                          <img src={rib.url} alt={rib.name} className="h-4 w-full object-contain" />
                          <span className="text-[9px] text-slate-200 truncate w-full text-center">{rib.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {editingPost.newsType === 'bayanbazi' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/45">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-emerald-300">🎙️ बयानबाजी संपादन (Statement Mode)</span>
                    <button
                      type="button"
                      disabled={isGeneratingEditorial}
                      onClick={async () => {
                        setIsGeneratingEditorial(true);
                        try {
                          const authHeaders = await getAdminAuthHeadersAsync().catch(() => ({}));
                          const resp = await fetch(getApiUrl('/api/admin/raw-news-ai-parse'), {
                            method: 'POST',
                            headers: { ...authHeaders, 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              rawText: (editingPost.summary || editingPost.title || '').trim(),
                              newsType: 'bayanbazi',
                            }),
                          });
                          if (resp.ok) {
                            const data = await resp.json();
                            setEditingPost((prev) => prev ? {
                              ...prev,
                              title: data?.headline || prev.title,
                              summary: data?.description || prev.summary,
                              location: data?.location || prev.location,
                              speakerName: data?.speakerName || prev.speakerName,
                              speakerDesignation: data?.speakerDesignation || prev.speakerDesignation,
                              statementQuotes: Array.isArray(data?.statementQuotes) && data.statementQuotes.length > 0
                                ? data.statementQuotes.slice(0, 3)
                                : prev.statementQuotes,
                            } : prev);
                          }
                        } catch {} finally {
                          setIsGeneratingEditorial(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Zap className="w-3 h-3" />
                      <span>{isGeneratingEditorial ? 'AI तैयार कर रहा है...' : '✨ AI से बयान भरें'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">वक्ता का नाम (Speaker Name):</label>
                      <input
                        type="text"
                        value={editingPost.speakerName || ''}
                        onChange={(e) => setEditingPost({ ...editingPost, speakerName: e.target.value })}
                        placeholder="उदा. शिवराज सिंह चौहान"
                        className="w-full px-3 py-1.5 bg-slate-950 border border-emerald-500/30 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">पद / पहचान (Designation):</label>
                      <input
                        type="text"
                        value={editingPost.speakerDesignation || ''}
                        onChange={(e) => setEditingPost({ ...editingPost, speakerDesignation: e.target.value })}
                        placeholder="उदा. केंद्रीय कृषि मंत्री"
                        className="w-full px-3 py-1.5 bg-slate-950 border border-emerald-500/30 rounded-lg text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-amber-300">बयान विकल्प (1-3 मुख्य बयान — यूजर चुन सकेगा):</label>
                    {[0, 1, 2].map((qIdx) => {
                      const quotes = Array.isArray(editingPost.statementQuotes) ? [...editingPost.statementQuotes] : [''];
                      while (quotes.length < 3) quotes.push('');
                      return (
                        <input
                          key={qIdx}
                          type="text"
                          value={quotes[qIdx] || ''}
                          onChange={(e) => {
                            const nextQ = [...quotes];
                            nextQ[qIdx] = e.target.value;
                            setEditingPost({
                              ...editingPost,
                              statementQuotes: nextQ.map((q) => q.trim()).filter(Boolean),
                            });
                          }}
                          placeholder={`बयान #${qIdx + 1}...`}
                          className="w-full px-3 py-1.5 bg-slate-950 border border-emerald-500/30 rounded-lg text-xs text-white"
                        />
                      );
                    })}
                  </div>

                  {/* Double Leader Bayanbazi Toggle & 2nd Leader Inputs */}
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-amber-500/30 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-amber-300">
                      <input
                        type="checkbox"
                        checked={Boolean((editingPost as any).doubleLeaderMode)}
                        onChange={(e) => setEditingPost({ ...editingPost, doubleLeaderMode: e.target.checked } as any)}
                        className="w-4 h-4 accent-amber-400 rounded"
                      />
                      <span>👥 डबल लीडर बयानबाजी (एक विषय पर दो नेताओं के बयान)</span>
                    </label>
                    {Boolean((editingPost as any).doubleLeaderMode) && (
                      <div className="space-y-2 pt-1 border-t border-amber-500/20">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={(editingPost as any).secondSpeakerName || ''}
                            onChange={(e) => setEditingPost({ ...editingPost, secondSpeakerName: e.target.value } as any)}
                            placeholder="दूसरे नेता का नाम (Leader 2 Name)..."
                            className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                          />
                          <input
                            type="text"
                            value={(editingPost as any).secondSpeakerDesignation || ''}
                            onChange={(e) => setEditingPost({ ...editingPost, secondSpeakerDesignation: e.target.value } as any)}
                            placeholder="दूसरे नेता का पद / पहचान..."
                            className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                          />
                        </div>
                        <input
                          type="text"
                          value={(editingPost as any).secondSpeakerQuote || ''}
                          onChange={(e) => setEditingPost({ ...editingPost, secondSpeakerQuote: e.target.value } as any)}
                          placeholder="दूसरे नेता का बयान (Leader 2 Statement)..."
                          className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                        />
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{(editingPost as any).secondSpeakerPhoto ? 'नेता-2 फोटो बदलें' : 'नेता-2 फोटो / PNG अपलोड'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
                                  if (url) {
                                    setEditingPost({ ...editingPost, secondSpeakerPhoto: url } as any);
                                  }
                                }
                              }}
                            />
                          </label>
                          {(editingPost as any).secondSpeakerPhoto && (
                            <img src={(editingPost as any).secondSpeakerPhoto} alt="Leader 2" className="w-10 h-10 rounded-lg object-cover border border-amber-500/50" />
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-emerald-500/20">
                    <div>
                      <span className="block text-[11px] font-bold text-amber-300 mb-1.5">प्राइमरी फोटो / JPG (सीधे बॉक्स में दिखेगी):</span>
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-xs font-bold text-emerald-300 cursor-pointer flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{editingPost.imageUrl ? 'फोटो बदलें' : 'फोटो अपलोड'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const url = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
                                if (url) {
                                  setEditingPost({
                                    ...editingPost,
                                    imageSource: 'manual',
                                    manualThumbnailUrl: url,
                                    imageUrl: url,
                                    thumbnail: url,
                                  });
                                }
                              }
                            }}
                          />
                        </label>
                        {editingPost.imageUrl && !isFallbackThumbnail(editingPost.imageUrl) && (
                          <img src={editingPost.imageUrl} alt="Primary" className="w-12 h-12 rounded-lg object-cover border border-emerald-500/50" />
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-cyan-300 mb-1.5">PNG / कटआउट फोटो (बयानबाजी फ्रेम हेतु):</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-xs font-bold text-cyan-300 cursor-pointer flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" />
                          <span>+ PNG जोड़ें</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const url = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
                                if (url) {
                                  const cur = editingPost.additionalPhotos || [];
                                  const updated = [...cur, url].slice(0, 3);
                                  setEditingPost({
                                    ...editingPost,
                                    additionalPhotos: updated,
                                    approvedPhotos: updated,
                                  });
                                }
                              }
                            }}
                          />
                        </label>
                        {(editingPost.additionalPhotos || []).map((pUrl, pIdx) => (
                          <div key={pIdx} className="relative w-11 h-11 rounded-lg overflow-hidden border border-cyan-500/40 bg-slate-900">
                            <img src={pUrl} alt={`PNG ${pIdx + 1}`} className="w-full h-full object-contain" />
                            <button
                              type="button"
                              onClick={() => {
                                const updated = (editingPost.additionalPhotos || []).filter((_, i) => i !== pIdx);
                                setEditingPost({ ...editingPost, additionalPhotos: updated, approvedPhotos: updated });
                              }}
                              className="absolute top-0 right-0 w-4 h-4 bg-red-600 text-white text-[9px] flex items-center justify-center cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* News Article URL with website navigation button per Part E (Hidden for Text Breaking & Bayanbazi) */}
              {!['text_breaking', 'bayanbazi'].includes(editingPost.newsType || '') && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-300">
                    न्यूज़ आर्टिकल लिंक
                  </label>
                  {editingPost.sourceUrl && (
                    <a
                      href={editingPost.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 transition cursor-pointer"
                      title="वेबसाइट पर मूल खबर खोलें"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>वेबसाइट पर जाएँ</span>
                    </a>
                  )}
                </div>
                <input
                  type="url"
                  placeholder="https://example.com/news-article.html"
                  value={editingPost.sourceUrl || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, sourceUrl: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  RSS से आए URL में यदि अतिरिक्त ट्रैकिंग पैरामीटर हों तो उन्हें यहां सही किया जा सकता है।
                </p>
              </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  संक्षिप्त विवरण / रॉ न्यूज़ स्क्रिप्ट
                </label>
                <textarea
                  rows={3}
                  value={editingPost.summary}
                  onChange={(e) => setEditingPost({ ...editingPost, summary: e.target.value })}
                  placeholder="खबर का विवरण या रॉ स्क्रिप्ट दर्ज करें..."
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden resize-none"
                />
              </div>

              {/* Part 1.1: AI Headline & Caption Generation Button */}
              <div className="pt-0.5 pb-1">
                <button
                  type="button"
                  disabled={isGeneratingEditorial}
                  onClick={handleGenerateEditorialData}
                  className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="पेस्ट किए गए URL या रॉ स्क्रिप्ट से AI हेडलाइन, कैप्शन और संक्षिप्त विवरण तैयार करें"
                >
                  {isGeneratingEditorial ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>AI से हेडलाइन व कैप्शन तैयार हो रहे हैं...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-white" />
                      <span>AI Headline व Caption तैयार करें</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    स्रोत / चैनल
                  </label>
                  <input
                    type="text"
                    value={editingPost.sourceChannel}
                    onChange={(e) => setEditingPost({ ...editingPost, sourceChannel: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    कैटेगरी
                  </label>
                  <select
                    value={editingPost.category}
                    onChange={(e) => {
                      const catObj = feedCategories.find((c) => c.id === e.target.value);
                      setEditingPost({
                        ...editingPost,
                        category: e.target.value,
                        categoryName: catObj ? catObj.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim() : editingPost.categoryName,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden cursor-pointer"
                  >
                    {feedCategories.map((c, idx) => (
                      <option key={`${c.id}-${idx}`} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-300 mb-1">
                    सब-कैटेगरी / ज़िला (वैकल्पिक)
                  </label>
                  {(() => {
                    const editCatObj = feedCategories.find((c) => c.id === editingPost.category);
                    const editDists = resolveStateDistricts(editCatObj?.name || editingPost.categoryName || editingPost.category);
                    return editDists.length > 0 ? (
                      <SearchableDistrictSelect
                        value={(editingPost as any).subCategory || editingPost.district || ''}
                        onChange={(val) => setEditingPost({ ...editingPost, district: val, ...({ subCategory: val } as any) })}
                        districts={editDists}
                        placeholder="-- ज़िला चुनें (वैकल्पिक) --"
                      />
                    ) : (
                      <input
                        type="text"
                        value={(editingPost as any).subCategory || editingPost.district || ''}
                        onChange={(e) => setEditingPost({ ...editingPost, district: e.target.value, ...({ subCategory: e.target.value } as any) })}
                        placeholder="सब-कैटेगरी / स्थान..."
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-hidden"
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Frame Category Tagging (Single-Row Scrollable / Compact) */}
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-amber-300">🎨 फ्रेम श्रेणी टैग:</label>
                  <span className="text-[10px] text-slate-400">स्टूडियो में योग्य फ्रेम फिल्टर</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'regular', label: 'रेगुलर न्यूज़' },
                    { id: 'package_frame', label: 'पैकेज फ्रेम' },
                    { id: 'special_frame', label: 'स्पेशल फ्रेम' },
                    { id: 'super_breaking', label: 'सुपर ब्रेकिंग' },
                    { id: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग' },
                    { id: 'bayanbazi', label: 'बयानबाज़ी' },
                    { id: 'suvichar', label: 'सुविचार' },
                    { id: 'health', label: 'हेल्थ' },
                    { id: 'bollywood', label: 'एंटरटेनमेंट' },
                    { id: 'epaper', label: '📰 ई-पेपर एडिशन' },
                  ].map((ft) => {
                    const currentTags: string[] = Array.isArray((editingPost as any).frameTags) && (editingPost as any).frameTags.length > 0
                      ? (editingPost as any).frameTags
                      : editingPost.newsType === 'text_breaking'
                      ? ['text_breaking']
                      : editingPost.newsType === 'bayanbazi'
                      ? ['bayanbazi']
                      : editingPost.newsType === 'suvichar'
                      ? ['suvichar']
                      : ['regular'];
                    const isSelected = currentTags.includes(ft.id);
                    return (
                      <button
                        key={ft.id}
                        type="button"
                        onClick={() => {
                          let nextTags = isSelected
                            ? currentTags.filter((t) => t !== ft.id)
                            : [...currentTags, ft.id];
                          if (nextTags.length === 0) nextTags = ['regular'];
                          const nextNewsType = nextTags.includes('text_breaking')
                            ? 'text_breaking'
                            : nextTags.includes('bayanbazi')
                            ? 'bayanbazi'
                            : nextTags.includes('suvichar')
                            ? 'suvichar'
                            : 'regular';
                          setEditingPost({
                            ...editingPost,
                            newsType: nextNewsType as any,
                            ...({ frameTags: nextTags } as any),
                          });
                        }}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/25 text-amber-200 border-amber-400 ring-1 ring-amber-400/50'
                            : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                        }`}
                      >
                        {isSelected ? '✓ ' : ''}{ft.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1. Image Source & Manual Thumbnail Management (Parts 11, 12, 13 - Hidden for Text Breaking & Bayanbazi) */}
              {!['text_breaking', 'bayanbazi'].includes(editingPost.newsType || '') && (
              <>
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300">📷 थंबनेल इमेज स्रोत</span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    {editingPost.imageSource === 'manual'
                      ? 'मैन्युअल अपलोड'
                      : editingPost.imageSource === 'default'
                      ? 'डिफ़ॉल्ट ग्राफिक'
                      : 'मूल सोर्स इमेज'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPost({ ...editingPost, imageSource: 'source' })}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      (!editingPost.imageSource || editingPost.imageSource === 'source')
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    सोर्स
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPost({ ...editingPost, imageSource: 'default' })}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      editingPost.imageSource === 'default'
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    डिफ़ॉल्ट (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPost({ ...editingPost, imageSource: 'manual' })}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      editingPost.imageSource === 'manual'
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    मैन्युअल (Manual)
                  </button>
                </div>

                {/* If Manual is chosen, upload custom thumbnail */}
                {editingPost.imageSource === 'manual' && (
                  <div className="space-y-2 pt-1 border-t border-slate-800/80">
                    <label className="flex items-center justify-center gap-2 p-2.5 border-2 border-dashed border-amber-500/50 hover:border-amber-400 rounded-xl cursor-pointer text-xs text-amber-300 font-bold bg-amber-500/10 hover:bg-amber-500/20 transition">
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{editingPost.manualThumbnailUrl ? 'थंबनेल बदलें' : 'मैन्युअल थंबनेल अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const url = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
                            if (url) {
                              setEditingPost({
                                ...editingPost,
                                imageSource: 'manual',
                                manualThumbnailUrl: url,
                                imageUrl: url,
                                thumbnail: url,
                              });
                            }
                          }
                        }}
                      />
                    </label>
                    {editingPost.manualThumbnailUrl && (
                      <div className="relative w-28 h-18 rounded-lg overflow-hidden border border-amber-400/60 shadow">
                        <img src={editingPost.manualThumbnailUrl} alt="Manual thumbnail preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Additional Photos Section (Hidden for Package Frame) */}
              {editingPost.newsType !== 'package_frame' && (
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-300">📸 अतिरिक्त फ़ोटो (अतिरिक्त 3 फ़ोटो तक)</span>
                  <span className="text-[10px] text-cyan-400 font-bold">
                    {(editingPost.additionalPhotos || []).length} / 3 अपलोड
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(editingPost.additionalPhotos || []).map((imgUrl, idx) => {
                    const isFeatured = editingPost.featuredPhotoUrl === imgUrl || (!editingPost.featuredPhotoUrl && idx === 0);
                    return (
                      <div key={idx} className={`relative h-20 rounded-xl overflow-hidden border bg-slate-900 group ${isFeatured ? 'border-amber-400 ring-2 ring-amber-400/40' : 'border-slate-700'}`}>
                        <img src={imgUrl} alt={`Additional ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPost({
                              ...editingPost,
                              featuredPhotoUrl: imgUrl,
                              additionalImages: (editingPost.additionalPhotos || []).map((u, i) => ({
                                imageId: `img_${i}`,
                                imageUrl: u,
                                isFeatured: u === imgUrl,
                              })),
                            });
                          }}
                          className={`absolute top-1 left-1 px-1.5 py-0.5 rounded flex items-center gap-0.5 text-[9px] font-black transition cursor-pointer shadow ${
                            isFeatured
                              ? 'bg-amber-400 text-slate-950 font-black'
                              : 'bg-black/70 text-slate-300 hover:text-amber-300 hover:bg-black/90'
                          }`}
                          title="इस फोटो को मुख्य ग्राफिक फोटो (Featured) चुनें"
                        >
                          <Star className={`w-2.5 h-2.5 ${isFeatured ? 'fill-current' : ''}`} />
                          <span>{isFeatured ? '★ Featured' : 'Star'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (editingPost.additionalPhotos || []).filter((_, i) => i !== idx);
                            setEditingPost({
                              ...editingPost,
                              additionalPhotos: updated,
                              approvedPhotos: updated,
                              featuredPhotoUrl: editingPost.featuredPhotoUrl === imgUrl ? (updated[0] || '') : editingPost.featuredPhotoUrl,
                              additionalImages: updated.map((u, i) => ({
                                imageId: `img_${i}`,
                                imageUrl: u,
                                isFeatured: i === 0,
                              })),
                            });
                          }}
                          className="absolute top-1 right-1 p-1 bg-red-600/90 hover:bg-red-600 text-white rounded-md opacity-90 hover:opacity-100 transition cursor-pointer shadow"
                          title="फोटो हटाएं"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/70 rounded text-[9px] text-white font-bold">
                          फोटो {idx + 1}
                        </span>
                      </div>
                    );
                  })}

                  {/* Upload button if less than 3 photos */}
                  {(editingPost.additionalPhotos || []).length < 3 && (
                    <label className="h-20 border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer bg-cyan-500/5 hover:bg-cyan-500/15 transition text-cyan-300">
                      <Upload className="w-4 h-4 text-cyan-400" />
                      <span className="text-[10px] font-bold">+ फोटो जोड़ें</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              if (ev.target?.result) {
                                const currentList = editingPost.additionalPhotos || [];
                                if (currentList.length < 3) {
                                  const updated = [...currentList, String(ev.target.result)];
                                  setEditingPost({
                                    ...editingPost,
                                    additionalPhotos: updated,
                                    approvedPhotos: updated,
                                  });
                                }
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
              )}

              {/* Photo Tag / Disclaimer Selector in Edit News Modal (Hidden for Package Frame) */}
              {editingPost.newsType !== 'package_frame' && (
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300">🏷️ प्रतीकात्मक फोटो टैग (Photo Tag)</span>
                  <span className="text-[10px] font-bold text-amber-400">
                    {editingPost.photoWatermarkTag || (editingPost.isAiGenerated ? 'AI GENERATED' : 'कोई नहीं (OFF)')}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  इस खबर के पब्लिश व ग्राफिक निर्माण के समय उपयोग होने वाला फोटो टैग चुनें:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPost({
                        ...editingPost,
                        photoWatermarkTag: undefined,
                        photoDisclaimerType: 'none',
                        watermarkGlobalMode: 'OFF',
                        isAiGenerated: false,
                      });
                    }}
                    className={`py-2 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      !editingPost.photoWatermarkTag || editingPost.photoWatermarkTag === 'NONE' || editingPost.photoDisclaimerType === 'none'
                        ? 'bg-neutral-800 text-white border-neutral-600 shadow-sm'
                        : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span>🚫 कोई नहीं (OFF)</span>
                    <span className="text-[9px] opacity-75 font-normal">टैग बंद</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPost({
                        ...editingPost,
                        photoWatermarkTag: 'AI GENERATED',
                        photoDisclaimerType: 'ai',
                        watermarkGlobalMode: 'AI_GENERATED',
                        isAiGenerated: true,
                      });
                    }}
                    className={`py-2 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      editingPost.photoWatermarkTag === 'AI GENERATED' || editingPost.isAiGenerated || editingPost.photoDisclaimerType === 'ai'
                        ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-1 ring-blue-400/50'
                        : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span>✨ AI GENERATED</span>
                    <span className="text-[9px] opacity-75 font-normal">AI जनरेटेड इमेज</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPost({
                        ...editingPost,
                        photoWatermarkTag: 'प्रतीकात्मक फोटो',
                        photoDisclaimerType: 'representative',
                        watermarkGlobalMode: 'SYMBOLIC_PHOTO',
                        isAiGenerated: false,
                      });
                    }}
                    className={`py-2 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      editingPost.photoWatermarkTag === 'प्रतीकात्मक फोटो' || editingPost.photoDisclaimerType === 'representative'
                        ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md ring-1 ring-amber-400/50'
                        : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span>📷 प्रतीकात्मक फोटो</span>
                    <span className="text-[9px] opacity-75 font-normal">सांकेतिक तस्वीर</span>
                  </button>
                </div>
              </div>
              )}
              </>
              )}

              {/* Single-line Breaking News, Highlighted/Exclusive & Bonus News Controls */}
              <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-200 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={editingPost.breaking}
                      onChange={(e) => setEditingPost({ ...editingPost, breaking: e.target.checked })}
                      className="w-4 h-4 accent-red-600 rounded"
                    />
                    <span>🔴 ब्रेकिंग न्यूज़</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-amber-300 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={!!editingPost.isExclusive}
                      onChange={(e) => setEditingPost({ ...editingPost, isExclusive: e.target.checked })}
                      className="w-4 h-4 accent-amber-400 rounded"
                    />
                    <span>⭐ हाइलाइटेड / एक्सक्लूसिव</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-amber-300 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={!!editingPost.isBonus}
                      onChange={(e) => setEditingPost({ ...editingPost, isBonus: e.target.checked, rewardCoins: editingPost.rewardCoins || 100 })}
                      className="w-4 h-4 accent-amber-400 rounded"
                    />
                    <span>🪙 बोनस खबर बनाएं</span>
                    {editingPost.isBonus && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-500 text-slate-950 rounded">सक्रिय</span>
                    )}
                  </label>
                </div>

                {editingPost.isBonus && (
                  <div className="flex items-center gap-3 pt-1">
                    <label className="text-xs text-slate-300 font-bold shrink-0">
                      रिवॉर्ड कॉइन्स (Default: 100):
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="10"
                      value={editingPost.rewardCoins || 100}
                      onChange={(e) => setEditingPost({ ...editingPost, rewardCoins: Math.max(1, parseInt(e.target.value) || 100) })}
                      className="w-28 px-2.5 py-1.5 bg-slate-950 border border-amber-500/50 rounded-lg text-amber-300 font-black text-xs focus:border-amber-400 focus:outline-hidden"
                    />
                    <span className="text-[10px] text-slate-400">Coins प्रति स्वीकृत क्लेम</span>
                  </div>
                )}
              </div>

              {/* Editorial Pre-Approval & AI Generation Section (Hidden for Package Frame fixed content) */}
              {editingPost.newsType !== 'package_frame' && (
              <div className="p-4 bg-slate-950/80 border border-amber-500/40 rounded-xl space-y-3.5 shadow-inner">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-amber-300">
                      संपादकीय प्री-अप्रूवल
                    </span>
                  </div>
                  {editingPost.editorialApproved ? (
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-extrabold flex items-center gap-1 shadow-sm">
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>स्वीकृत ({editingPost.approvedBy || 'Admin'})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingPost({ ...editingPost, editorialApproved: false })}
                        className="text-[10px] text-red-400 hover:text-red-300 underline font-bold cursor-pointer"
                        title="संपादकीय स्वीकृति हटाएं"
                      >
                        स्वीकृति हटाएं
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-medium">
                      अस्वीकृत / नया (AI से तैयार करें)
                    </span>
                  )}
                </div>

                {editorialError && (
                  <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-700 text-red-200 text-xs">
                    {editorialError}
                  </div>
                )}

                {editorialSuccess && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs">
                    {editorialSuccess}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isGeneratingEditorial}
                    onClick={handleGenerateEditorialData}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {isGeneratingEditorial ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-950" />
                        <span>AI से विश्लेषण हो रहा है...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                        <span>एआई संपादकीय प्री-अप्रूवल (5 हेडलाइन व 3 कैप्शन)</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 5 Headline Options Inputs - Always visible and editable per Part 1.3 */}
                {(() => {
                  const existingList = Array.isArray(editingPost.approvedHeadlines) && editingPost.approvedHeadlines.length > 0
                    ? [...editingPost.approvedHeadlines]
                    : [editingPost.title];
                  while (existingList.length < 5) {
                    existingList.push('');
                  }
                  return (
                    <div className="space-y-2 pt-2">
                      <label className="block text-xs font-black text-yellow-300">
                        5 संतुलित हेडलाइन विकल्प (प्राथमिक हेडलाइन चुनने के लिए रेडियो बटन दबाएं):
                      </label>
                      <div className="space-y-1.5">
                        {existingList.slice(0, 5).map((h, hIdx) => {
                          const isSelected = (editingPost.approvedHeadline || existingList[0] || editingPost.title) === h;
                          return (
                            <div key={hIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name="admin_approved_headline_radio"
                                checked={isSelected}
                                onChange={() => setEditingPost({ ...editingPost, approvedHeadline: h })}
                                className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
                                title="इस हेडलाइन को प्राथमिक चुनें"
                              />
                              <span className="text-[11px] font-bold text-amber-400 shrink-0 w-14">
                                विकल्प {hIdx + 1}:
                              </span>
                              <input
                                type="text"
                                value={h}
                                placeholder={`हेडलाइन विकल्प ${hIdx + 1}...`}
                                onChange={(e) => {
                                  const updated = [...existingList];
                                  updated[hIdx] = e.target.value;
                                  setEditingPost({
                                    ...editingPost,
                                    approvedHeadlines: updated,
                                    approvedHeadline: isSelected ? e.target.value : editingPost.approvedHeadline,
                                  });
                                }}
                                className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-bold focus:border-amber-400 focus:outline-hidden"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* 3 Caption Textareas (Detailed, Bullets, Short) - Always visible per Part 1.3 */}
                <div className="space-y-2.5 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      1. विस्तृत सोशल मीडिया कैप्शन:
                    </label>
                    <textarea
                      rows={3}
                      value={editingPost.approvedCaptionDetailed || ''}
                      placeholder="विस्तृत समाचार कैप्शन..."
                      onChange={(e) => setEditingPost({ ...editingPost, approvedCaptionDetailed: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      2. मुख्य बुलेट पॉइंट्स कैप्शन:
                    </label>
                    <textarea
                      rows={2}
                      value={editingPost.approvedCaptionBullets || ''}
                      placeholder="• बिंदु 1&#10;• बिंदु 2"
                      onChange={(e) => setEditingPost({ ...editingPost, approvedCaptionBullets: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      3. संक्षिप्त कैप्शन:
                    </label>
                    <textarea
                      rows={2}
                      value={editingPost.approvedCaptionShort || ''}
                      placeholder="संक्षिप्त मुख्य बिंदु कैप्शन..."
                      onChange={(e) => setEditingPost({ ...editingPost, approvedCaptionShort: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Photos & Layout Selection (Synchronized with Additional Photos - Hidden for Text Breaking & Bayanbazi) */}
                {!['text_breaking', 'bayanbazi'].includes(editingPost.newsType || '') && (
                <div className="space-y-2.5 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-300">
                      स्वीकृत फोटो ({(editingPost.approvedPhotos || editingPost.additionalPhotos || []).length} / 3):
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400">लेआउट:</label>
                      <select
                        value={editingPost.approvedPhotoLayout || 'single'}
                        onChange={(e) => setEditingPost({ ...editingPost, approvedPhotoLayout: e.target.value as any })}
                        className="px-2 py-0.5 bg-slate-900 border border-slate-700 rounded text-amber-300 text-[11px] font-bold focus:outline-hidden"
                      >
                        <option value="single">1 फोटो</option>
                        <option value="two_vertical">2 फोटो (लंबवत)</option>
                        <option value="three_grid">3 फोटो (ग्रिड)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {(editingPost.approvedPhotos || editingPost.additionalPhotos || []).map((pUrl, pIdx) => (
                      <div key={pIdx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-700 shrink-0 group">
                        <img src={pUrl} alt={`Photo ${pIdx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (editingPost.approvedPhotos || editingPost.additionalPhotos || []).filter((_, i) => i !== pIdx);
                            setEditingPost({
                              ...editingPost,
                              additionalPhotos: updated,
                              approvedPhotos: updated,
                              featuredPhotoUrl: editingPost.featuredPhotoUrl === pUrl ? (updated[0] || '') : editingPost.featuredPhotoUrl,
                              additionalImages: updated.map((u, i) => ({
                                imageId: `img_${i}`,
                                imageUrl: u,
                                isFeatured: i === 0,
                              })),
                            });
                          }}
                          className="absolute top-0.5 right-0.5 p-0.5 bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer transition shadow"
                          title="फोटो हटाएं"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-0 right-0 px-1 bg-black/70 text-[9px] text-amber-400 font-bold">
                          #{pIdx + 1}
                        </span>
                      </div>
                    ))}

                    {(editingPost.approvedPhotos || editingPost.additionalPhotos || []).length < 3 && (
                      <label className="w-16 h-16 border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer bg-cyan-500/5 hover:bg-cyan-500/15 transition text-cyan-300 shrink-0">
                        <Upload className="w-3.5 h-3.5 text-cyan-400" />
                        <span className="text-[9px] font-bold">+ जोड़ें</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                if (ev.target?.result) {
                                  const currentList = editingPost.approvedPhotos || editingPost.additionalPhotos || [];
                                  if (currentList.length < 3) {
                                    const updated = [...currentList, String(ev.target.result)];
                                    setEditingPost({
                                      ...editingPost,
                                      additionalPhotos: updated,
                                      approvedPhotos: updated,
                                    });
                                  }
                                }
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
                )}
              </div>
              )}

              </div>

              {/* Sticky Fixed Action Footer */}
              <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/90 shrink-0 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                >
                  रद्द करें
                </button>

                {/* Explicit Admin Pre-Publish Action per Section 1.1 */}
                <button
                  type="button"
                  onClick={async () => {
                    if (!editingPost) return;
                    const resolvedManualImg =
                      editingPost.imageSource === 'manual' && editingPost.manualThumbnailUrl?.trim()
                        ? editingPost.manualThumbnailUrl.trim()
                        : (editingPost.imageUrl || editingPost.image);
                    try {
                      const headlineList = (editingPost.approvedHeadlines && editingPost.approvedHeadlines.length > 0)
                        ? editingPost.approvedHeadlines
                        : ((editingPost as any).headlineOptions || [editingPost.title]);
                      const chosenH = editingPost.approvedHeadline || headlineList[0] || editingPost.title;

                      let token = await ensureAuthToken().catch(() => '');
                      if (!token) token = getAuthToken();
                      const headers: Record<string, string> = {
                        'Content-Type': 'application/json',
                        'x-admin-email': currentUser?.email || 'admin@ainewsmaker.online',
                        ...getAdminAuthHeaders(),
                      };
                      if (token) headers['Authorization'] = `Bearer ${token}`;

                      const res = await fetch(getApiUrl(`/api/editorial/approved/${encodeURIComponent(editingPost.id)}`), {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                          title: editingPost.title,
                          headlines: headlineList.slice(0, 5),
                          headlineOptions: headlineList.slice(0, 5),
                          approvedHeadline: chosenH,
                          captionDetailed: editingPost.approvedCaptionDetailed || editingPost.summary || '',
                          captionBullets: editingPost.approvedCaptionBullets || '',
                          captionShort: editingPost.approvedCaptionShort || '',
                          sourceUrl: editingPost.sourceUrl || '',
                          sourceChannel: editingPost.sourceChannel || '',
                          location: editingPost.location || '',
                          category: editingPost.categoryName || editingPost.category || '',
                          imageUrl: resolvedManualImg,
                          additionalPhotos: editingPost.additionalPhotos || [],
                          manualThumbnailUrl: editingPost.manualThumbnailUrl || '',
                          additionalImages: editingPost.additionalImages || [],
                          featuredPhotoUrl: editingPost.featuredPhotoUrl || '',
                          isPrePublished: true,
                          status: 'pre_published',
                          isApproved: true,
                          isPublished: true,
                        }),
                      });
                      if (res.ok) {
                        showAppSuccess('यह खबर सफलतापूर्वक "प्री-पब्लिश" कर दी गई है!\nअब सभी यूज़र्स बिना अतिरिक्त AI कॉल के स्वीकृत हेडलाइन से तुरंत ग्राफिक बना सकेंगे।', 'प्री-पब्लिश सफल');
                        if (onRefreshLiveNews) onRefreshLiveNews();
                        setEditingPost(null);
                      } else {
                        showAppError('प्री-पब्लिश करने में विफल रहा। कृपया पुनः प्रयास करें।', 'विफलता');
                      }
                    } catch (err) {
                      console.error('Pre-publish error:', err);
                      showAppError('सर्वर से संपर्क नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें।', 'त्रुटि');
                    }
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer"
                  title="इस खबर को 5 स्वीकृत हेडलाइन व फोटो के साथ प्री-पब्लिश करें"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>प्री-पब्लिश करें</span>
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>बदलाव सुरक्षित करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Raw News Modal */}
      {isRawNewsModalOpen && (
        <div className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 pb-20 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-full sm:max-w-2xl p-3.5 sm:p-6 shadow-2xl space-y-3 sm:space-y-4 my-1 sm:my-8 max-h-[84vh] sm:max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-400" />
                <h3 className="text-base sm:text-lg font-black text-white">
                  रॉ न्यूज़ जोड़ें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsRawNewsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
              {/* 3-Mode News Type Selector: Text Breaking | Image Breaking | Bayanbazi */}
              <div className="p-3 bg-slate-950 border border-amber-500/30 rounded-xl space-y-2">
                <label className="block text-xs font-black text-amber-400">
                  खबर का प्रकार चुनें:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {[
                    { id: 'image_breaking', label: 'रेगुलर न्यूज़' },
                    { id: 'package_frame', label: 'पैकेज फ्रेम' },
                    { id: 'special_frame', label: 'स्पेशल फ्रेम' },
                    { id: 'super_breaking', label: 'सुपर ब्रेकिंग' },
                    { id: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग' },
                    { id: 'bayanbazi', label: 'बयानबाज़ी' },
                    { id: 'suvichar', label: 'सुविचार' },
                    { id: 'health', label: 'हेल्थ' },
                    { id: 'bollywood', label: 'एंटरटेनमेंट' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRawNewsType(opt.id as any)}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold transition cursor-pointer ${
                        rawNewsType === opt.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bayanbazi Specific Fields */}
              {rawNewsType === 'bayanbazi' && (
                <div className="p-3 bg-rose-950/30 border border-rose-500/40 rounded-xl space-y-2.5">
                  <div className="text-xs font-black text-rose-300">
                    बयानबाजी विवरण (वक्ता का नाम, उपनाम, सब-हेडलाइन व 2-4 बयान):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">वक्ता का नाम (Speaker Name):</label>
                      <input
                        type="text"
                        value={rawSpeakerName}
                        onChange={(e) => setRawSpeakerName(e.target.value)}
                        placeholder="जैसे: नेहा बोरा / पीयूष गोयल"
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">उपनाम / पद (Designation):</label>
                      <input
                        type="text"
                        value={rawSpeakerDesignation}
                        onChange={(e) => setRawSpeakerDesignation(e.target.value)}
                        placeholder="जैसे: राष्ट्रीय अध्यक्ष, AISA / केंद्रीय मंत्री"
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">सब-हेडलाइन (Subheadline - वैकल्पिक):</label>
                    <input
                      type="text"
                      value={rawSubheadline}
                      onChange={(e) => setRawSubheadline(e.target.value)}
                      placeholder="संदर्भ या सब-हेडलाइन लिखें..."
                      className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-300">
                      बयान विकल्प (2-4 बयान — यूज़र तुरंत चुन सकेगा):
                    </label>
                    {rawStatements.map((st, sIdx) => (
                      <input
                        key={sIdx}
                        type="text"
                        value={st}
                        onChange={(e) => {
                          const next = [...rawStatements];
                          next[sIdx] = e.target.value;
                          setRawStatements(next);
                        }}
                        placeholder={`बयान #${sIdx + 1}...`}
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    ))}
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-amber-500/30 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-amber-300">
                      <input
                        type="checkbox"
                        checked={rawDoubleLeaderMode}
                        onChange={(e) => setRawDoubleLeaderMode(e.target.checked)}
                        className="w-4 h-4 accent-amber-400 rounded"
                      />
                      <span>👥 डबल लीडर बयानबाजी (एक विषय पर दो नेताओं के बयान)</span>
                    </label>
                    {rawDoubleLeaderMode && (
                      <div className="space-y-2 pt-1 border-t border-amber-500/20">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={rawSecondSpeakerName}
                            onChange={(e) => setRawSecondSpeakerName(e.target.value)}
                            placeholder="दूसरे नेता का नाम..."
                            className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                          />
                          <input
                            type="text"
                            value={rawSecondSpeakerDesignation}
                            onChange={(e) => setRawSecondSpeakerDesignation(e.target.value)}
                            placeholder="दूसरे नेता का पद..."
                            className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                          />
                        </div>
                        <input
                          type="text"
                          value={rawSecondSpeakerQuote}
                          onChange={(e) => setRawSecondSpeakerQuote(e.target.value)}
                          placeholder="दूसरे नेता का बयान..."
                          className="w-full px-3 py-1.5 bg-slate-900 border border-amber-500/30 rounded-lg text-xs text-white"
                        />
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{rawSecondSpeakerPhoto ? 'नेता-2 फोटो बदलें' : 'नेता-2 फोटो / PNG अपलोड'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
                                  if (url) setRawSecondSpeakerPhoto(url);
                                }
                              }}
                            />
                          </label>
                          {rawSecondSpeakerPhoto && (
                            <img src={rawSecondSpeakerPhoto} alt="Leader 2" className="w-10 h-10 rounded-lg object-cover border border-amber-500/50" />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(rawNewsType === 'bayanbazi' || rawNewsType === 'bollywood') && personCutoutLibrary.length > 0 && (
                <div className="p-3 bg-sky-950/25 border border-sky-500/40 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-sky-300">
                      {rawNewsType === 'bollywood' ? '🌟 सेलिब्रिटी लाइब्रेरी से PNG चुनें:' : '🎙️ लीडर लाइब्रेरी से PNG चुनें:'}
                    </span>
                    <select
                      value={selectedRawPersonCat}
                      onChange={(e) => setSelectedRawPersonCat(e.target.value)}
                      className="px-2.5 py-1 bg-slate-950 border border-sky-500/40 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                    >
                      <option value="all">सभी ({personCutoutLibrary.length})</option>
                      {Array.from(new Set(personCutoutLibrary.map((it) => it.category || 'general').filter((c) => c !== 'general'))).map((person) => (
                        <option key={person} value={person}>{person}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {personCutoutLibrary
                      .filter((it) => selectedRawPersonCat === 'all' || it.category === selectedRawPersonCat)
                      .map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => {
                            if (!rawMultiPhotos.includes(it.url)) {
                              setRawMultiPhotos((prev) => [...prev, it.url]);
                            }
                            if (!rawAdditionalImageUrl) setRawAdditionalImageUrl(it.url);
                            if (rawNewsType === 'bayanbazi' && !rawSpeakerName && it.category && it.category !== 'general') {
                              setRawSpeakerName(it.category);
                            }
                          }}
                          className="w-14 h-16 rounded-lg overflow-hidden border border-sky-500/40 bg-slate-900 shrink-0 cursor-pointer hover:border-amber-400 transition flex flex-col items-center"
                          title={`${it.name}${it.category ? ` (${it.category})` : ''}`}
                        >
                          <img src={it.url} alt={it.name} className="w-full h-11 object-contain" />
                          <span className="text-[8px] text-slate-300 truncate w-full px-1 text-center">{it.category || it.name}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Raw Text Input with Auto-Parse */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300">
                    रॉ न्यूज़ टेक्स्ट (कच्चा समाचार):
                  </label>
                  <button
                    type="button"
                    disabled={isParsingRawAi}
                    onClick={handleParseRawText}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="AI से हेडलाइन, विवरण व #Hashtags ऑटो-भरें"
                  >
                    <Sparkles className={`w-3 h-3 ${isParsingRawAi ? 'animate-spin' : ''}`} />
                    <span>{isParsingRawAi ? 'AI तैयार कर रहा है...' : '✨ AI ऑटो-भरें (#Hashtags)'}</span>
                  </button>
                </div>
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="यहाँ कच्चा समाचार टेक्स्ट पेस्ट करें (जैसे व्हाट्सएप संदेश, प्रेस नोट, ग्राउंड रिपोर्ट)..."
                  rows={4}
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Health Multi-Category Selector, Gemini 4:5 & ChatGPT Prompt + Single Upload */}
              {rawNewsType === 'health' && (
                <div className="p-3 bg-emerald-950/30 border border-emerald-500/40 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-emerald-300">🩺 हेल्थ कैटेगरी व 4:5 ग्राफिक क्रिएटर:</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/30 font-bold">
                      फिक्स्ड हेडर-फुटर स्पेस • सिंगल 4:5 फोटो
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'हेल्थ टिप्स',
                      'कान की समस्या',
                      'दांत की समस्या',
                      'मुंह की समस्या',
                      'अच्छा खाना व पोषण',
                      'बेहतर स्वास्थ्य व फिटनेस',
                      'छोटे बच्चों के लिए',
                      'बड़े बच्चों के लिए',
                      'सर्दी सावधानियां',
                      'गर्मी सावधानियां',
                      'बरसात सावधानियां',
                      'मौसमी खान-पान',
                      'अंकुरित अनाज',
                      'ऑर्गेनिक आहार',
                      'लेटेस्ट ट्रेंडिंग हेल्थ',
                    ].map((hCat) => {
                      const active = rawHealthCategories.includes(hCat);
                      return (
                        <button
                          key={hCat}
                          type="button"
                          onClick={() =>
                            setRawHealthCategories((prev) =>
                              prev.includes(hCat) ? prev.filter((c) => c !== hCat) : [...prev, hCat]
                            )
                          }
                          className={`px-2 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-500/40'
                          }`}
                        >
                          {active ? '✓ ' : ''}{hCat}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={rawHealthCustomTopic}
                    onChange={(e) => setRawHealthCustomTopic(e.target.value)}
                    placeholder="कस्टम हेल्थ विषय लिखें (या खाली छोड़कर ट्रेंडिंग पर बनाएं)..."
                    className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={isGeneratingRawHealth}
                      onClick={() => handleGenerateRawHealth(true)}
                      className="flex-1 py-2 px-3 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${isGeneratingRawHealth ? 'animate-spin' : ''}`} />
                      <span>{isGeneratingRawHealth ? 'Gemini बना रहा है...' : '✨ 1-क्लिक AI 4:5 ग्राफिक (Gemini)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isGeneratingRawHealth}
                      onClick={() => handleGenerateRawHealth(false)}
                      className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs cursor-pointer disabled:opacity-50"
                    >
                      📋 प्रॉम्प्ट प्राप्त करें (ChatGPT)
                    </button>
                  </div>
                  {rawHealthChatGptPrompt && (
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-amber-500/30 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                        <span>ChatGPT इमेज प्रॉम्प्ट (कॉपी करके ChatGPT में उपयोग करें):</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(rawHealthChatGptPrompt).catch(() => {});
                            showAppSuccess('प्रॉम्प्ट क्लिपबोर्ड में कॉपी हो गया!', 'कॉपी');
                          }}
                          className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] cursor-pointer"
                        >
                          कॉपी करें
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-line">{rawHealthChatGptPrompt}</p>
                    </div>
                  )}
                  <div className="pt-1 border-t border-emerald-500/20 flex items-center gap-3 flex-wrap">
                    <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>{rawImageUrl ? '4:5 हेल्थ ग्राफिक बदलें' : 'सिंगल 4:5 हेल्थ ग्राफिक अपलोड करें'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleRawImageUpload} />
                    </label>
                    {rawImageUrl && (
                      <div className="flex items-center gap-2">
                        <img src={rawImageUrl} alt="Health 4:5" className="w-12 h-14 object-cover rounded-lg border border-emerald-500/40" />
                        <button type="button" onClick={() => setRawImageUrl('')} className="text-xs text-red-400 font-bold cursor-pointer">✕</button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Suvichar Multi-Category Taste Fusion & 1-Click Generator */}
              {rawNewsType === 'suvichar' && (
                <div className="p-3 bg-amber-950/30 border border-amber-500/40 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-amber-300">🌅 AI सुविचार टेस्ट फ्यूजन (12 श्रेणियाँ — 1 या अधिक चुनें):</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={isGeneratingRawSuvichar}
                        onClick={handleGenerateRawSuvichar}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${isGeneratingRawSuvichar ? 'animate-spin' : ''}`} />
                        <span>{isGeneratingRawSuvichar ? 'AI सुविचार बना रहा है...' : '✨ 1-क्लिक AI सुविचार बनाएं'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRawTitle('');
                          setRawDescription('');
                          setRawSuvicharThoughtQuote('');
                          setRawSuvicharCustomTopic('');
                          setRawSuvicharChatGptPrompt('');
                          setRawImageUrl('');
                          setRawSuvicharIsUploadedGraphic(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        title="सुविचार साफ़ करें / रिफ्रेश करें"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                        <span>रिफ्रेश</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleGenerateSuvicharPrompt}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs cursor-pointer"
                      >
                        📋 प्रॉम्प्ट प्राप्त करें (ChatGPT)
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'सकारात्मक ऊर्जा',
                      'कर्म व सफलता',
                      'मानसिक शांति व धैर्य',
                      'स्वास्थ्य व दिनचर्या',
                      'जीवन दर्शन व गीता सार',
                      'समय व अनुशासन',
                      'रिश्ते व संस्कार',
                      'आत्मविश्वास व साहस',
                      'नई शुरुआत व आशा',
                      'नीति व व्यावहारिक ज्ञान',
                      'विनम्रता व कृतज्ञता',
                      'संघर्ष से विजय',
                      'फैमिली व गुड मॉर्निंग',
                      'बिज़नेस व दोस्त',
                    ].map((cat) => {
                      const active = rawSuvicharCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setRawSuvicharCategories((prev) =>
                              prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                            )
                          }
                          className={`px-2 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/40'
                          }`}
                        >
                          {active ? '✓ ' : ''}{cat}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={rawSuvicharCustomTopic}
                      onChange={(e) => setRawSuvicharCustomTopic(e.target.value)}
                      placeholder="कस्टम शब्द / विषय (उदा. एकाग्रता, सुबह के 3 नियम)..."
                      className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                    />
                    <input
                      type="text"
                      value={rawSuvicharBadge}
                      onChange={(e) => setRawSuvicharBadge(e.target.value)}
                      placeholder="बैज शीर्षक (उदा. 🌅 आज का विचार)"
                      className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={rawSuvicharThoughtQuote}
                    onChange={(e) => setRawSuvicharThoughtQuote(e.target.value)}
                    placeholder="सारगर्भित जीवन-सूत्र / सब-कोट (Thought Quote)..."
                    className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                  />
                  {rawSuvicharChatGptPrompt && (
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-amber-500/30 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                        <span>ChatGPT सुविचार इमेज प्रॉम्प्ट (कॉपी करके ChatGPT में उपयोग करें):</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(rawSuvicharChatGptPrompt).catch(() => {});
                            showAppSuccess('सुविचार प्रॉम्प्ट क्लिपबोर्ड में कॉपी हो गया!', 'कॉपी');
                          }}
                          className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] cursor-pointer"
                        >
                          कॉपी करें
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-line">{rawSuvicharChatGptPrompt}</p>
                    </div>
                  )}
                  <div className="p-2.5 rounded-lg bg-slate-950/80 border border-amber-500/30 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-xs font-bold text-amber-300 block">
                          🖼️ सुविचार ग्राफिक / थंबनेल अपलोड (4:5 या Square 1:1):
                        </span>
                        <span className="text-[10px] text-slate-400">
                          प्रॉम्प्ट कॉपी करके बनाया गया सुविचार ग्राफिक या बैकग्राउंड यहाँ अपलोड करें।
                        </span>
                      </div>
                      <label className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{rawImageUrl ? 'ग्राफिक बदलें' : 'ग्राफिक अपलोड करें'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleRawImageUpload}
                        />
                      </label>
                    </div>
                    {rawImageUrl && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={rawImageUrl}
                          alt="Suvichar Graphic Preview"
                          className="w-16 h-20 object-cover rounded-lg border border-amber-500/40 bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setRawImageUrl('');
                            setRawSuvicharIsUploadedGraphic(false);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 text-xs font-bold border border-red-500/30 cursor-pointer"
                        >
                          ✕ हटाएं
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Primary Ribbon Picker for Suvichar */}
                  <div className="space-y-1.5 pt-2 border-t border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">
                      🎀 प्राइमरी रिबन चुनें (Primary Ribbon):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {BUILTIN_RIBBONS.slice(0, 6).map((rib) => (
                        <button
                          key={`suvichar-rib-${rib.id}`}
                          type="button"
                          onClick={() => setRawTextBreakingRibbonId(rib.id)}
                          className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition ${
                            rawTextBreakingRibbonId === rib.id
                              ? 'border-red-500 bg-red-950/50 ring-1 ring-red-400'
                              : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                          }`}
                        >
                          <img src={rib.url} alt={rib.name} className="h-5 w-full object-contain" />
                          <span className="text-[9px] font-bold text-slate-200 truncate w-full text-center">{rib.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Text Breaking Options (Format + 5 AI Headlines) */}
              {rawNewsType === 'text_breaking' && (
                <div className="p-3 bg-amber-950/30 border border-amber-500/40 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-amber-300">⚡ टेक्स्ट ब्रेकिंग प्रारूप (केवल 1 घंटे सक्रिय):</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-red-600/30 text-red-200 border border-red-500/40 font-bold">
                      फोटो/URL रहित + अलर्ट सक्रिय
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRawTextBreakingMode('headline_only')}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                        rawTextBreakingMode === 'headline_only'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      सिंगल हेडलाइन (Headline Only)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRawTextBreakingMode('headline_with_desc')}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                        rawTextBreakingMode === 'headline_with_desc'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      हेडलाइन + विवरण (Subheadline)
                    </button>
                  </div>
                  <div className="space-y-1.5 pt-1 border-t border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">
                      5 ब्रेकिंग हेडलाइन्स (पहली हेडलाइन होम कार्ड पर दिखेगी):
                    </span>
                    <div className="space-y-1.5">
                      {[0, 1, 2, 3, 4].map((bIdx) => (
                        <div key={bIdx} className="flex items-center gap-1.5">
                          <span className="text-[11px] font-black text-amber-400 w-5 text-center shrink-0">{bIdx + 1}.</span>
                          <input
                            type="text"
                            value={bIdx === 0 ? (rawHeadline || rawBreakingHeadlines[0] || '') : (rawBreakingHeadlines[bIdx] || '')}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (bIdx === 0) setRawHeadline(val);
                              setRawBreakingHeadlines((prev) => {
                                const next = [0, 1, 2, 3, 4].map((i) => prev[i] || '');
                                next[bIdx] = val;
                                return next;
                              });
                            }}
                            placeholder={`ब्रेकिंग हेडलाइन #${bIdx + 1}${bIdx === 0 ? ' (मुख्य / होम कार्ड)' : ' (वैकल्पिक)'}...`}
                            className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  {rawTextBreakingMode === 'headline_with_desc' && (
                    <div className="space-y-1.5 pt-1 border-t border-amber-500/20">
                      <span className="text-[11px] font-bold text-amber-200 block">
                        सब-हेडलाइन्स (2-3 वैकल्पिक सब-हेडलाइन):
                      </span>
                      <div className="space-y-1.5">
                        {[0, 1, 2].map((sIdx) => (
                          <input
                            key={sIdx}
                            type="text"
                            value={sIdx === 0 ? (rawSubheadline || rawBreakingSubheadlines[0] || '') : (rawBreakingSubheadlines[sIdx] || '')}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (sIdx === 0) setRawSubheadline(val);
                              setRawBreakingSubheadlines((prev) => {
                                const next = [0, 1, 2].map((i) => prev[i] || '');
                                next[sIdx] = val;
                                return next;
                              });
                            }}
                            placeholder={`सब-हेडलाइन #${sIdx + 1}...`}
                            className="w-full px-2.5 py-1.5 bg-slate-950 border border-amber-500/30 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Default Background Picker (Background Library + Breaking Presets) */}
                  <div className="space-y-1.5 pt-2 border-t border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">
                      🎨 डिफ़ॉल्ट बैकग्राउंड चुनें (Background Library):
                    </span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {[
                        { label: 'ABP सिल्वर लाइट', hex: '#F1F5F9' },
                        { label: 'क्रीम न्यूज़', hex: '#FEF3C7' },
                        { label: 'डार्क ब्रेकिंग', hex: '#0F172A' },
                        { label: 'डीप रेड', hex: '#7F1D1D' },
                      ].map((preset) => (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => {
                            setRawTextBreakingBgUrl('');
                            setRawTextBreakingBgHex(preset.hex);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold shrink-0 flex items-center gap-1.5 cursor-pointer transition ${
                            !rawTextBreakingBgUrl && rawTextBreakingBgHex === preset.hex
                              ? 'border-amber-400 bg-amber-500/20 text-white ring-1 ring-amber-400'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded border border-white/30" style={{ backgroundColor: preset.hex }} />
                          <span>{preset.label}</span>
                        </button>
                      ))}
                      {tbLibraryBackgrounds.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setRawTextBreakingBgUrl(bg.url)}
                          className={`relative w-12 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                            rawTextBreakingBgUrl === bg.url
                              ? 'border-amber-400 ring-2 ring-amber-400/50'
                              : 'border-slate-700 hover:border-slate-500'
                          }`}
                          title={bg.name}
                        >
                          <img src={bg.url} alt={bg.name} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Primary Ribbon Picker */}
                  <div className="space-y-1.5 pt-2 border-t border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-200 block">
                      🎀 प्राइमरी रिबन चुनें (Primary Ribbon):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {BUILTIN_RIBBONS.slice(0, 6).map((rib) => (
                        <button
                          key={rib.id}
                          type="button"
                          onClick={() => setRawTextBreakingRibbonId(rib.id)}
                          className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition ${
                            rawTextBreakingRibbonId === rib.id
                              ? 'border-red-500 bg-red-950/50 ring-1 ring-red-400'
                              : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                          }`}
                        >
                          <img src={rib.url} alt={rib.name} className="h-5 w-full object-contain" />
                          <span className="text-[9px] font-bold text-slate-200 truncate w-full text-center">{rib.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Headline */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  हेडलाइन (Headline):
                </label>
                <input
                  type="text"
                  value={rawHeadline}
                  onChange={(e) => setRawHeadline(e.target.value)}
                  placeholder="समाचार की मुख्य हेडलाइन..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Package Frame or Text Breaking With-Desc Subheadline */}
              {(rawNewsType === 'package_frame' || (rawNewsType === 'text_breaking' && rawTextBreakingMode === 'headline_with_desc')) && (
                <div>
                  <label className="block text-xs font-bold text-amber-300 mb-1">
                    {rawNewsType === 'text_breaking'
                      ? 'ब्रेकिंग विवरण / सब-हेडलाइन (कार्ड में हेडलाइन के नीचे):'
                      : 'सब-हेडलाइन (Subheadline — हेडर में हेडलाइन के नीचे):'}
                  </label>
                  <textarea
                    value={rawSubheadline}
                    onChange={(e) => setRawSubheadline(e.target.value)}
                    placeholder={rawNewsType === 'text_breaking' ? 'ब्रेकिंग न्यूज़ का संक्षिप्त विवरण लिखें...' : 'संदर्भ / सब-हेडलाइन लिखें...'}
                    rows={rawNewsType === 'text_breaking' ? 2 : 1}
                    className="w-full px-3 py-2 bg-slate-950 border border-amber-500/40 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  विवरण / मुख्य समाचार (Description):
                </label>
                <textarea
                  value={rawDescription}
                  onChange={(e) => setRawDescription(e.target.value)}
                  placeholder="समाचार का पूर्ण विवरण..."
                  rows={3}
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Location & Source URL (URL/Location hidden for Text Breaking / Suvichar / Health) */}
              {rawNewsType !== 'suvichar' && rawNewsType !== 'health' && (
              <div className={`grid grid-cols-1 ${rawNewsType === 'text_breaking' ? '' : 'sm:grid-cols-2'} gap-3`}>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    स्थान / ब्यूरो (Location):
                  </label>
                  <input
                    type="text"
                    value={rawLocation}
                    onChange={(e) => setRawLocation(e.target.value)}
                    placeholder="उदा. नई दिल्ली, मुंबई, जयपुर..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                {rawNewsType !== 'text_breaking' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    स्रोत लिंक (Source URL - वैकल्पिक):
                  </label>
                  <input
                    type="url"
                    value={rawSourceUrl}
                    onChange={(e) => setRawSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                )}
              </div>
              )}

              {/* Photo Uploads: Primary Photo & Additional Photo (Hidden for Text Breaking, Suvichar & Health) */}
              {rawNewsType !== 'text_breaking' && rawNewsType !== 'suvichar' && rawNewsType !== 'health' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Primary Photo */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    प्राइमरी फोटो (Primary Photo / Thumbnail):
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-4 h-4 text-sky-400" />
                      <span>{rawImageUrl ? 'फोटो बदलें' : 'मुख्य फोटो चुनें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleRawImageUpload}
                      />
                    </label>
                    {rawImageUrl && (
                      <div className="flex items-center gap-2">
                        <img
                          src={rawImageUrl}
                          alt="Preview"
                          className="w-10 h-10 object-cover rounded-lg border border-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => setRawImageUrl('')}
                          className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Additional Photos (Supports multiple for Bayanbazi speaker/PNG selection) */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    अतिरिक्त फोटोज़ / PNG (Multiple Photos):
                  </label>
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>{rawMultiPhotos.length > 0 ? `${rawMultiPhotos.length} फोटोज़ जुड़ीं (+ और जोड़ें)` : 'फोटोज़ / PNG चुनें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleRawAdditionalImageUpload}
                      />
                    </label>
                    {rawMultiPhotos.map((pUrl, pIdx) => (
                      <div key={pIdx} className="relative flex flex-col items-center gap-1">
                        <img
                          src={pUrl}
                          alt={`Extra ${pIdx + 1}`}
                          className="w-12 h-12 object-cover rounded-lg border border-slate-700 bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveRawPhotoBg(pIdx)}
                          className="px-1.5 py-0.5 rounded bg-purple-600/80 hover:bg-purple-500 text-white text-[9px] font-bold cursor-pointer"
                          title="फोटो का बैकग्राउंड हटाएं (PNG)"
                        >
                          ✨ BG हटाएं
                        </button>
                        <button
                          type="button"
                          onClick={() => setRawMultiPhotos((prev) => prev.filter((_, idx) => idx !== pIdx))}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] flex items-center justify-center cursor-pointer font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              )}

              {/* Full Rich Regular News Boxes (Matching Edit News Modal) */}
              {rawNewsType === 'image_breaking' && (
                <div className="space-y-3 p-3.5 bg-slate-950/90 border border-amber-500/30 rounded-xl">
                  <div className="flex items-center gap-4 flex-wrap">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
                      <input
                        type="checkbox"
                        checked={rawBreaking}
                        onChange={(e) => setRawBreaking(e.target.checked)}
                        className="w-4 h-4 accent-red-600 rounded"
                      />
                      <span>ब्रेकिंग न्यूज़</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-300">
                      <input
                        type="checkbox"
                        checked={rawExclusive}
                        onChange={(e) => setRawExclusive(e.target.checked)}
                        className="w-4 h-4 accent-amber-400 rounded"
                      />
                      <span>हाइलाइटेड / एक्सक्लूसिव</span>
                    </label>
                  </div>

                  {/* Photo Tag */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-amber-300 block">🏷️ प्रतीकात्मक फोटो टैग (Photo Tag):</span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'none' as const, label: '🚫 कोई नहीं (OFF)' },
                        { id: 'ai' as const, label: '✨ AI जनरेटेड' },
                        { id: 'representative' as const, label: '📷 प्रतीकात्मक फोटो' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setRawPhotoTag(t.id)}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            rawPhotoTag === t.id
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5 Headline Options */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-800">
                    <span className="text-xs font-black text-yellow-300 block">
                      5 संतुलित हेडलाइन विकल्प (प्राथमिक चुनें):
                    </span>
                    {[0, 1, 2, 3, 4].map((hIdx) => (
                      <div key={hIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="rawHeadlineOpt"
                          checked={rawSelectedHeadlineIdx === hIdx}
                          onChange={() => {
                            setRawSelectedHeadlineIdx(hIdx);
                            if (rawApprovedHeadlines[hIdx]?.trim()) {
                              setRawHeadline(rawApprovedHeadlines[hIdx].trim());
                            }
                          }}
                          className="accent-amber-400 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={rawApprovedHeadlines[hIdx] || ''}
                          onChange={(e) => {
                            const next = [...rawApprovedHeadlines];
                            next[hIdx] = e.target.value;
                            setRawApprovedHeadlines(next);
                            if (rawSelectedHeadlineIdx === hIdx) setRawHeadline(e.target.value);
                          }}
                          placeholder={`हेडलाइन विकल्प ${hIdx + 1}...`}
                          className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>

                  {/* 3 Captions */}
                  <div className="space-y-2 pt-1 border-t border-slate-800">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">1. विस्तृत सोशल मीडिया कैप्शन:</label>
                      <textarea
                        rows={2}
                        value={rawSocialCaptions.detailed}
                        onChange={(e) => setRawSocialCaptions((p) => ({ ...p, detailed: e.target.value }))}
                        placeholder="विस्तृत कैप्शन..."
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">2. मुख्य बुलेट पॉइंट्स कैप्शन:</label>
                      <textarea
                        rows={2}
                        value={rawSocialCaptions.bullets}
                        onChange={(e) => setRawSocialCaptions((p) => ({ ...p, bullets: e.target.value }))}
                        placeholder="बुलेट पॉइंट्स कैप्शन..."
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">3. संक्षिप्त कैप्शन:</label>
                      <textarea
                        rows={2}
                        value={rawSocialCaptions.short}
                        onChange={(e) => setRawSocialCaptions((p) => ({ ...p, short: e.target.value }))}
                        placeholder="संक्षिप्त कैप्शन..."
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Status Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  स्थिति (Publishing Status):
                </label>
                <div className="flex items-center gap-3">
                  {(['Draft', 'Pending', 'Published'] as const).map((st) => (
                    <label key={st} className="flex items-center gap-1.5 cursor-pointer text-xs font-bold">
                      <input
                        type="radio"
                        name="rawStatus"
                        value={st}
                        checked={rawStatus === st}
                        onChange={() => setRawStatus(st)}
                        className="accent-amber-400"
                      />
                      <span className={st === 'Published' ? 'text-emerald-400' : st === 'Pending' ? 'text-amber-400' : 'text-slate-400'}>
                        {st === 'Published' ? 'सीधे प्रकाशित करें (Published)' : st === 'Pending' ? 'लंबित समीक्षा (Pending)' : 'ड्राफ्ट (Draft)'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Preview Toggle */}
              {rawPreviewMode && (
                <div className="p-3 bg-slate-950 border border-amber-500/30 rounded-xl space-y-2 mt-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">लाइव प्रीव्यू</span>
                  {rawImageUrl && (
                    <img src={rawImageUrl} alt="Preview" className="w-full h-40 object-cover rounded-lg" />
                  )}
                  <h4 className="text-sm font-bold text-white">{rawHeadline || 'हेडलाइन यहाँ दिखेगी'}</h4>
                  <p className="text-xs text-slate-300 line-clamp-3">{rawDescription || rawText || 'विवरण यहाँ दिखेगा'}</p>
                  <div className="text-[10px] text-slate-500 flex gap-2">
                    <span>📍 {rawLocation}</span>
                    <span>•</span>
                    <span>स्थिति: {rawStatus}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setRawPreviewMode(!rawPreviewMode)}
                className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] sm:text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{rawPreviewMode ? 'प्रीव्यू बंद करें' : 'प्रीव्यू देखें'}</span>
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsRawNewsModalOpen(false)}
                  className="px-3 sm:px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] sm:text-xs font-bold rounded-xl cursor-pointer shrink-0"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  onClick={handleSaveRawNews}
                  disabled={rawSaving}
                  className="px-3.5 sm:px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] sm:text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="whitespace-nowrap">{rawSaving ? 'सहेज रहे हैं...' : rawStatus === 'Published' ? 'होम फ़ीड पर प्रकाशित करें' : 'रॉ न्यूज़ सुरक्षित करें'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Report News Modal (Part M) */}
      {reportingPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-black text-white">खबर की रिपोर्ट करें</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReportingPost(null);
                  setReportFeedback('');
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-300 bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <span className="font-bold text-amber-300">शीर्षक: </span>
              {reportingPost.title}
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  रिपोर्ट का कारण चुनें:
                </label>
                <div className="space-y-1.5 text-xs">
                  {[
                    'खबर गलत है',
                    'खबर में फोटो गलत है',
                    'अन्य समस्या',
                  ].map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 cursor-pointer text-slate-200 border border-slate-700/60"
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        value={option}
                        checked={reportReason === option}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="accent-rose-500"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>

              {reportReason === 'अन्य समस्या' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    समस्या का विवरण दर्ज करें <span className="text-rose-400">*</span>:
                  </label>
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="कृपया समस्या का विवरण दें (अनिवार्य)..."
                    rows={3}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              )}

              {reportFeedback && (
                <div className={`p-2.5 rounded-xl text-xs font-bold text-center ${
                  reportFeedback.startsWith('✅') ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/50' : 'bg-rose-950/80 text-rose-300 border border-rose-500/50'
                }`}>
                  {reportFeedback}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setReportingPost(null);
                    setReportFeedback('');
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="px-5 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{isSubmittingReport ? 'सबमिट हो रहा है...' : 'रिपोर्ट भेजें'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bonus News Info Popup Modal (Part P) */}
      {bonusIntroPost && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl shadow-amber-500/20 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                  <Coins className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-base font-black text-amber-300">बोनस खबर रिवॉर्ड ऑफर!</h3>
                  <p className="text-[11px] text-slate-400">ग्राफिक बनाएं, शेयर करें और कॉइन्स कमाएं</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('bonus_news_intro_dismissed', 'true');
                  } catch {}
                  setBonusIntroPost(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
                  चयनित बोनस खबर:
                </span>
                <p className="text-xs font-bold text-white line-clamp-2">
                  {bonusIntroPost.title}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-slate-400">इनाम राशि:</span>
                  <span className="text-sm font-black text-yellow-400 flex items-center gap-1">
                    <Coins className="w-4 h-4" />
                    {bonusIntroPost.rewardCoins || 100} Coins
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                <p className="font-bold text-amber-300">रिवॉर्ड प्राप्त करने के 3 आसान चरण:</p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li><strong>ग्राफिक बनाएं:</strong> इस खबर से सुंदर न्यूज़ ग्राफिक तैयार करें और JPG डाउनलोड करें।</li>
                  <li><strong>सोशल मीडिया पर शेयर करें:</strong> अपने Facebook, Instagram या WhatsApp पर पोस्ट करें।</li>
                  <li><strong>स्क्रीनशॉट सबमिट करें:</strong> रिवॉर्ड्स सेक्शन में जाकर पोस्ट का स्क्रीनशॉट अपलोड करें। एडमिन अप्रूवल के बाद {bonusIntroPost.rewardCoins || 100} Coins आपके वॉलेट में जुड़ जाएंगे!</li>
                </ol>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('bonus_news_intro_dismissed', 'true');
                  } catch {}
                  setBonusIntroPost(null);
                  handleOpenStudioSafe(bonusIntroPost);
                }}
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>अभी ग्राफिक बनाएं</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('bonus_news_intro_dismissed', 'true');
                  } catch {}
                  setBonusIntroPost(null);
                }}
                className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                समझ गया
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Remove from Highlights */}
      {confirmRemoveHighlightPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-rose-400">
                <Trash2 className="w-5 h-5" />
                <h3 className="text-sm font-bold text-white">प्रमुख खबरों (Highlights) से हटाएं</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRemoveHighlightPost(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              क्या आप वाकई इस खबर को विशेष नोटिफिकेशन बोर्ड (प्रमुख खबरें) से हटाना चाहते हैं?
            </p>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs font-semibold text-amber-300">
              {confirmRemoveHighlightPost.title}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveHighlightPost(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveHighlight}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer"
              >
                हाँ, हटाएं
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bonus Reward Claim Modal (1 to 3 screenshots) */}
      {bonusClaimPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-slate-900 border-2 border-emerald-500/80 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-black text-white">
                  बोनस रिवॉर्ड क्लेम करें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBonusClaimPost(null);
                  setBonusClaimScreenshots([]);
                  setBonusClaimError('');
                  setBonusClaimSuccess('');
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Bonus Post Summary */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1.5">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                चयनित बोनस खबर:
              </span>
              <p className="text-xs font-bold text-white line-clamp-2">
                {bonusClaimPost.title}
              </p>
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-400">रिवॉर्ड राशि:</span>
                <span className="font-black text-yellow-400 flex items-center gap-1">
                  <Coins className="w-4 h-4" />
                  {bonusClaimPost.rewardCoins || 100} Coins
                </span>
              </div>
            </div>

            {/* Instructions */}
            <div className="p-3 bg-emerald-950/30 border border-emerald-500/30 rounded-xl text-xs text-emerald-200 space-y-1">
              <p className="font-bold flex items-center gap-1">
                <span>📸 स्क्रीनशॉट अपलोड करें (1 से 3 फ़ाइलें अनिवार्य)</span>
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                कम से कम 1 और अधिकतम 3 स्क्रीनशॉट अपलोड करना अनिवार्य है (0 स्क्रीनशॉट की अनुमति नहीं है)। सोशल मीडिया (Facebook, Instagram, WhatsApp, आदि) पर अपनी पोस्ट का स्क्रीनशॉट जोड़ें।
              </p>
            </div>

            {/* Screenshot Grid & Upload Button */}
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                {bonusClaimScreenshots.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border-2 border-emerald-500/50 bg-slate-950 group"
                  >
                    <img
                      src={url}
                      alt={`स्क्रीनशॉट ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/80 rounded text-[9px] font-bold text-emerald-300">
                      #{idx + 1}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveScreenshot(idx)}
                      className="absolute top-1 right-1 p-1 bg-rose-600/90 hover:bg-rose-600 text-white rounded-md transition shadow cursor-pointer"
                      title="स्क्रीनशॉट हटाएं"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {bonusClaimScreenshots.length < 3 && (
                  <label className="relative aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-emerald-500/70 bg-slate-950/60 flex flex-col items-center justify-center p-2 text-center cursor-pointer transition group">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleScreenshotUpload}
                      className="hidden"
                    />
                    <Upload className="w-5 h-5 text-slate-400 group-hover:text-emerald-400 transition mb-1" />
                    <span className="text-[10px] font-bold text-slate-300 group-hover:text-white">
                      + फोटो जोड़ें
                    </span>
                    <span className="text-[9px] text-slate-500">
                      ({bonusClaimScreenshots.length}/3)
                    </span>
                  </label>
                )}
              </div>

              {bonusClaimScreenshots.length > 0 && (
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>चयनित स्क्रीनशॉट: <strong className="text-white">{bonusClaimScreenshots.length} / 3</strong></span>
                  <button
                    type="button"
                    onClick={() => setBonusClaimScreenshots([])}
                    className="text-rose-400 hover:text-rose-300 text-[10px] font-bold underline cursor-pointer"
                  >
                    सभी हटाएं
                  </button>
                </div>
              )}
            </div>

            {/* Error & Success Messages */}
            {bonusClaimError && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-500/50 rounded-xl text-rose-300 text-xs font-bold">
                ⚠️ {bonusClaimError}
              </div>
            )}
            {bonusClaimSuccess && (
              <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-300 text-xs font-bold">
                {bonusClaimSuccess}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setBonusClaimPost(null);
                  setBonusClaimScreenshots([]);
                  setBonusClaimError('');
                  setBonusClaimSuccess('');
                }}
                disabled={bonusClaimSubmitting}
                className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleSubmitBonusClaim}
                disabled={bonusClaimSubmitting || bonusClaimScreenshots.length === 0}
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {bonusClaimSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>सबमिट हो रहा है...</span>
                  </>
                ) : (
                  <>
                    <Coins className="w-4 h-4 text-amber-300" />
                    <span>रिवॉर्ड क्लेम सबमिट करें ({bonusClaimScreenshots.length} स्क्रीनशॉट)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Coin Value & Restricted Plans Modal */}
      {coinConfigPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-black text-white">
                  खबर के लिए कॉइन वैल्यू सेट करें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCoinConfigPost(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">चयनित खबर:</span>
              <p className="text-xs font-bold text-white line-clamp-2">{coinConfigPost.title}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  आवश्यक कॉइन्स (Coin Value):
                </label>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={coinConfigCost}
                  onChange={(e) => setCoinConfigCost(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-amber-400 font-bold"
                  placeholder="जैसे: 50 या 100"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  0 दर्ज करने पर यह खबर सभी के लिए निःशुल्क रहेगी।
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">
                  किन प्लान्स के यूज़र्स से कॉइन लिए जाएँ (Restricted Plans):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Basic', 'Advance', 'Pro', 'VIP Desk'] as const).map((plan) => {
                    const isChecked = coinConfigPlans.includes(plan);
                    return (
                      <label
                        key={plan}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          isChecked
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCoinConfigPlans((prev) => [...prev, plan]);
                            } else {
                              setCoinConfigPlans((prev) => prev.filter((p) => p !== plan));
                            }
                          }}
                          className="accent-amber-500 w-3.5 h-3.5 rounded"
                        />
                        <span>{plan}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  चयनित प्लान के यूज़र्स को ग्राफिक बनाने से पहले कॉइन देने होंगे।
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCoinConfigPost(null)}
                className="py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={coinConfigSaving}
                onClick={handleSaveCoinConfig}
                className="py-2 px-5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-slate-950" />
                <span>{coinConfigSaving ? 'सेव हो रहा है...' : 'सेव करें'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* State & Optional District Assignment Modal for Home Screen News Cards */}
      {locationTargetPost && (
        <div className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-[92vw] sm:max-w-md bg-slate-950 border border-emerald-500/50 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-black text-emerald-300 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>राज्य व ज़िला असाइन करें</span>
              </h3>
              <button
                type="button"
                onClick={() => setLocationTargetPost(null)}
                className="p-1 rounded-lg bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              यदि आप ज़िला चुनते हैं, तो उस ज़िले के यूज़र को यह खबर फ़ीड में <strong className="text-amber-300">सबसे ऊपर</strong> दिखेगी और उन्हें <strong className="text-emerald-300">विशेष नोटिफिकेशन</strong> भी जाएगा।
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">राज्य चुनें</label>
                <select
                  value={locationTargetState}
                  onChange={(e) => {
                    setLocationTargetState(e.target.value);
                    setLocationTargetDistrict('');
                  }}
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                >
                  <option value="">सभी राज्य</option>
                  {Array.from(
                    new Set([
                      ...getAllIndianStates(),
                      ...feedCategories
                        .filter((c) => resolveStateDistricts(c.name).length > 0)
                        .map((c) =>
                          c.name
                            .replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '')
                            .trim()
                            .replace(/मध्यप्रदेश/g, 'मध्य प्रदेश')
                            .replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश')
                            .replace(/झारखण्ड/g, 'झारखंड')
                        ),
                    ])
                  )
                    .filter((st) => st && st !== 'मप्र-छत्तीसगढ़')
                    .map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">ज़िला चुनें (वैकल्पिक)</label>
                <select
                  value={locationTargetDistrict}
                  onChange={(e) => setLocationTargetDistrict(e.target.value)}
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                >
                  <option value="">सभी ज़िले</option>
                  {(locationTargetState ? resolveStateDistricts(locationTargetState) : []).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setLocationTargetPost(null)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={locationTargetSaving}
                onClick={async () => {
                  if (!locationTargetPost) return;
                  setLocationTargetSaving(true);
                  try {
                    const adminHeaders = await getAdminAuthHeadersAsync();
                    const res = await fetch(getApiUrl(`/api/admin/news-posts/${encodeURIComponent(locationTargetPost.id)}/location-target`), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', ...adminHeaders },
                      body: JSON.stringify({ targetState: locationTargetState, targetDistrict: locationTargetDistrict }),
                    });
                    if (res.ok) {
                      setLocationTargetPost(null);
                      window.dispatchEvent(new CustomEvent('ai_news_refresh_feed'));
                    }
                  } finally {
                    setLocationTargetSaving(false);
                  }
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {locationTargetSaving ? 'सेव हो रहा है...' : 'सेव करें'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Download Limit Exhaustion Hindi Modal */}
      {showLimitExhaustedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-neutral-900 border border-amber-500/50 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-center relative">
            <button
              type="button"
              onClick={() => setShowLimitExhaustedModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto text-2xl border border-amber-500/40">
              ⏳
            </div>
            
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white">
                आज की ग्राफिक डाउनलोड लिमिट समाप्त हो गई है
              </h3>
              <p className="text-xs text-neutral-300 leading-relaxed">
                आपने आज के अपने <strong>{downloadStatus?.planTier || 'पैकेज'}</strong> की सभी दैनिक डाउनलोड सीमा ({downloadStatus?.todayCount || 0}/{downloadStatus?.dailyQuota || 0}) पूरी कर ली है।
              </p>
              {typeof downloadStatus?.extraGraphicCredits === 'number' && (
                <div className="p-2 bg-slate-950/80 rounded-xl border border-amber-500/30 text-xs text-amber-300 font-bold flex items-center justify-between">
                  <span>अतिरिक्त ग्राफिक बैलेंस:</span>
                  <span>{downloadStatus.extraGraphicCredits} ग्राफिक शेष</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowLimitExhaustedModal(false);
                  setCashfreeModalPlan(GRAPHIC_PACK_20_7D_PLAN);
                }}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black rounded-xl text-sm transition-all shadow-lg hover:shadow-amber-500/25 cursor-pointer flex items-center justify-center gap-2 animate-pulse"
              >
                <span>⚡</span>
                <span>₹99 में 20 अतिरिक्त ग्राफिक अनलॉक करें (7 दिन वैध)</span>
              </button>

              <div className="flex flex-col sm:flex-row items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowLimitExhaustedModal(false);
                    setAdminBonusOnly(true);
                    const bonusSection = document.getElementById('bonus-news-section');
                    if (bonusSection) {
                      bonusSection.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all shadow cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>🎁</span>
                  <span>बोनस खबरें बनाएँ</span>
                </button>

                <button
                  type="button"
                  disabled={isRequestingLimitIncrease || limitIncreaseRequested}
                  onClick={async () => {
                    if (!currentUser?.email) return;
                    try {
                      setIsRequestingLimitIncrease(true);
                      const res = await fetch(getApiUrl('/api/request-limit-increase'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: currentUser.email, requestedLimit: 10 }),
                      });
                      const data = await res.json();
                      if (res.ok) {
                        setLimitIncreaseRequested(true);
                        showAppSuccess('लिमिट बढ़ाने का अनुरोध सफलतापूर्वक एडमिन को भेज दिया गया है!', 'अनुरोध भेजा गया');
                      } else {
                        showAppError(data.error || 'अनुरोध भेजने में समस्या आई।', 'विफलता');
                      }
                    } catch (err: any) {
                      showAppError(err.message || 'नेटवर्क समस्या।', 'त्रुटि');
                    } finally {
                      setIsRequestingLimitIncrease(false);
                    }
                  }}
                  className="w-full py-2.5 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-300 font-bold rounded-xl text-xs transition-all shadow border border-slate-700 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>🚀</span>
                  <span>{limitIncreaseRequested ? '✓ अनुरोध भेजा गया' : isRequestingLimitIncrease ? 'भेज रहे हैं...' : 'लिमिट बढ़ाने का अनुरोध'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowLimitExhaustedModal(false)}
              className="text-xs text-neutral-400 hover:text-white underline cursor-pointer pt-1"
            >
              बंद करें
            </button>
          </div>
        </div>
      )}

      {/* In-Screen News Analytics Modal (Part 12) */}
      {/* Category Selector Modal Popup (Vertical Scroll, Search, Clean Full List) */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border-2 border-amber-500/60 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2 text-white font-black text-base">
                <FolderTree className="w-5 h-5 text-amber-400" />
                <span>समाचार श्रेणी चुनें</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Search Filter */}
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="श्रेणी खोजें..."
                value={categorySearchQuery}
                onChange={(e) => setCategorySearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Vertical Scrollable Category List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setIsCategoryModalOpen(false);
                }}
                className={`w-full p-2.5 rounded-xl text-left text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : 'bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">🌐</span>
                  <span>सभी खबरें (समस्त श्रेणियाँ)</span>
                </div>
                {selectedCategory === 'all' && <Check className="w-4 h-4 text-slate-950" />}
              </button>

              {feedCategories
                .filter((cat) => !categorySearchQuery.trim() || cat.name.toLowerCase().includes(categorySearchQuery.toLowerCase()))
                .map((cat, catIdx, arr) => {
                  const catKey = cat.id || cat.name;
                  const isActive = selectedCategory === cat.id || selectedCategory === cat.name;
                  return (
                    <div
                      key={catKey}
                      className={`w-full p-2 rounded-xl text-left text-xs font-bold transition flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                          : 'bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-slate-800/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory(catKey);
                          setIsCategoryModalOpen(false);
                        }}
                        className="flex-1 flex items-center gap-2 truncate text-left cursor-pointer py-0.5"
                      >
                        <span className="text-base">{cat.icon || '📁'}</span>
                        <span className="truncate">{cat.name}</span>
                        {isActive && <Check className="w-4 h-4 text-slate-950 shrink-0 ml-1" />}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={catIdx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveHomeCategoryOrder(catKey, 'up');
                          }}
                          className={`p-1 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isActive
                              ? 'bg-slate-950/15 border-slate-950/30 text-slate-950 hover:bg-slate-950/25'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50'
                          }`}
                          title="ऊपर ले जाएं"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={catIdx === arr.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveHomeCategoryOrder(catKey, 'down');
                          }}
                          className={`p-1 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isActive
                              ? 'bg-slate-950/15 border-slate-950/30 text-slate-950 hover:bg-slate-950/25'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50'
                          }`}
                          title="नीचे ले जाएं"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="pt-2 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {isNewsAnalyticsOpen && (
        <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-slate-900 border-2 border-blue-500/70 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2 text-blue-400 font-black text-base">
                <BarChart3 className="w-5 h-5" />
                <span>लाइव न्यूज़ एनालिटिक्स (IST)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsNewsAnalyticsOpen(false)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                ✕ बंद करें
              </button>
            </div>
            <div className="space-y-3 text-xs flex-1 overflow-y-auto no-scrollbar pr-1">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center shrink-0">
                <span className="text-slate-400 font-bold">दिनांक (IST):</span>
                <span className="font-mono font-bold text-white">
                  {new Date().toLocaleDateString('hi-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold block mb-1">कुल प्राप्त खबरें</span>
                  <span className="text-lg font-black text-white font-mono">{newsAnalyticsData?.totalPosts ?? (posts?.length || 0)}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-emerald-400 font-bold block mb-1">कुल प्रकाशित</span>
                  <span className="text-lg font-black text-emerald-400 font-mono">{newsAnalyticsData?.publishedPosts ?? publishedCount}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-amber-400 font-bold block mb-1">कुल लंबित</span>
                  <span className="text-lg font-black text-amber-400 font-mono">{newsAnalyticsData?.pendingPosts ?? pendingRssCount}</span>
                </div>
              </div>

              {/* Real-time Views & Impressions */}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 bg-slate-950 rounded-xl border border-cyan-900/40">
                  <span className="text-[10px] text-cyan-400 font-bold block mb-1">खबर व्यूज़ (Article Views)</span>
                  <span className="text-lg font-black text-cyan-300 font-mono">{newsAnalyticsData?.newsViews ?? 0}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-indigo-900/40">
                  <span className="text-[10px] text-indigo-400 font-bold block mb-1">इम्प्रेशन्स (Dwell &gt; 1.5s)</span>
                  <span className="text-lg font-black text-indigo-300 font-mono">{newsAnalyticsData?.newsImpressions ?? 0}</span>
                </div>
              </div>

              {/* Downloads & Unique Users Summary */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-slate-950 rounded-xl border border-blue-900/40">
                  <span className="text-[10px] text-blue-400 font-bold block mb-1">ग्राफिक डाउनलोड्स</span>
                  <span className="text-lg font-black text-blue-300 font-mono">{newsAnalyticsData?.graphicDownloads ?? 0}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-purple-900/40">
                  <span className="text-[10px] text-purple-400 font-bold block mb-1">वीडियो डाउनलोड्स</span>
                  <span className="text-lg font-black text-purple-300 font-mono">{newsAnalyticsData?.videoDownloads ?? 0}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-emerald-900/40">
                  <span className="text-[10px] text-emerald-400 font-bold block mb-1">Unique डाउनलोडर्स</span>
                  <span className="text-lg font-black text-emerald-300 font-mono">{newsAnalyticsData?.uniqueUsers ?? 0}</span>
                </div>
              </div>

              {/* Story & Video Studio Stats */}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2 bg-slate-950 rounded-xl border border-pink-900/40">
                  <span className="text-[10px] text-pink-400 font-bold block mb-0.5">स्टोरी डाउनलोड्स</span>
                  <span className="text-sm font-black text-pink-300 font-mono">{newsAnalyticsData?.storyDownloads ?? 0}</span>
                </div>
                <div className="p-2 bg-slate-950 rounded-xl border border-amber-900/40">
                  <span className="text-[10px] text-amber-400 font-bold block mb-0.5">वीडियो प्ले</span>
                  <span className="text-sm font-black text-amber-300 font-mono">{newsAnalyticsData?.videoPlays ?? 0}</span>
                </div>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">बोनस खबरें (फ्री):</span>
                  <span className="font-mono font-bold text-amber-300">{bonusCount}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">सक्रिय RSS स्रोत:</span>
                  <span className="font-mono font-bold text-white">{newsAnalyticsData?.activeRssSources ?? 0} स्रोत</span>
                </div>
              </div>

              {/* Recent Download Logs */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-300 block">हाल के सफल डाउनलोड रिकॉर्ड्स:</span>
                {(!newsAnalyticsData?.recentDownloads || newsAnalyticsData.recentDownloads.length === 0) ? (
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80 text-center text-slate-500 text-[11px]">
                    अभी कोई डाउनलोड रिकॉर्ड दर्ज नहीं हुआ है।
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar">
                    {newsAnalyticsData.recentDownloads.map((d: any, idx: number) => (
                      <div key={idx} className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] space-y-1">
                        <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
                          <span className="text-amber-400 font-bold">{d.userName || 'यूज़र'} ({d.userEmail || ''})</span>
                          <span>{new Date(d.timestamp).toLocaleTimeString('hi-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="text-white font-bold truncate">{d.headline}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsNewsAnalyticsOpen(false)}
              className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl cursor-pointer shrink-0"
            >
              ठीक है
            </button>
          </div>
        </div>
      )}

      

        {/* Floating Back to Top Button */}
      {/* News Approval & Pre-Publish Configuration Modal */}
      {pendingApprovalPost && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-emerald-500/40 rounded-2xl w-full max-w-[92vw] sm:max-w-md max-h-[82vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black shrink-0">
                  <Check className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">
                    स्वीकृति एवं प्रकाशन पूर्व सेटिंग्स
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingApprovalPost(null)}
                className="w-7 h-7 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3 flex-1 overflow-y-auto">
              {/* News Preview Snippet */}
              <div className="p-2.5 bg-slate-950/90 border border-slate-800 rounded-xl flex items-center gap-2.5">
                <img
                  src={getPostThumbnail(pendingApprovalPost)}
                  alt=""
                  className="w-12 h-12 object-cover rounded-lg border border-slate-700 shrink-0"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const currentSrc = (e.target as HTMLImageElement).src || '';
                    const original = getPostThumbnail(pendingApprovalPost);
                    if (original && original.startsWith('http') && !currentSrc.includes('/api/proxy-image')) {
                      (e.target as HTMLImageElement).src = `/api/proxy-image?url=${encodeURIComponent(original)}`;
                    } else {
                      (e.target as HTMLImageElement).src = '/assets/internet_photo_search_fallback.jpg';
                    }
                  }}
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-amber-400 font-bold block truncate">
                    स्रोत: {cleanViewerChannel(pendingApprovalPost.sourceChannel)}
                  </span>
                  <h4 className="text-xs font-bold text-white line-clamp-2 leading-snug">
                    {cleanViewerHeadline(pendingApprovalPost.title)}
                  </h4>
                </div>
              </div>

              {/* 0. Category & Sub-Category on Single Row */}
              <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl">
                <div>
                  <label className="text-[10px] font-black text-amber-400 block mb-1 truncate">
                    📂 कैटेगरी:
                  </label>
                  <select
                    value={approvalCategory}
                    onChange={(e) => {
                      setApprovalCategory(e.target.value);
                      setApprovalSubCategory('');
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white focus:border-amber-400 focus:outline-hidden cursor-pointer"
                  >
                    {feedCategories.filter((c) => c.id !== 'all' && c.id !== 'favorites').map((c, idx) => (
                      <option key={`${c.id}-${idx}`} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-emerald-300 block mb-1 truncate">
                    📍 सब-कैटेगरी / ज़िला:
                  </label>
                  {(() => {
                    const appCatObj = feedCategories.find((c) => c.id === approvalCategory || c.name === approvalCategory);
                    const appDists = resolveStateDistricts(appCatObj?.name || approvalCategory);
                    return appDists.length > 0 ? (
                      <SearchableDistrictSelect
                        value={approvalSubCategory}
                        onChange={(val) => setApprovalSubCategory(val)}
                        districts={appDists}
                        placeholder="सभी जिले"
                      />
                    ) : (
                      <input
                        type="text"
                        value={approvalSubCategory}
                        onChange={(e) => setApprovalSubCategory(e.target.value)}
                        placeholder="वैकल्पिक..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-hidden"
                      />
                    );
                  })()}
                </div>
              </div>

              {/* 1. Photo Tag Selection (Single Line, Compact) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-amber-400 flex items-center gap-1">
                  <span>🏷️ फोटो टैग चयन:</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'NONE' as const, label: 'कोई नहीं' },
                    { id: 'AI_GENERATED' as const, label: 'AI जनरेटेड' },
                    { id: 'SYMBOLIC' as const, label: 'प्रतीकात्मक' },
                  ].map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setApprovalPhotoTag(tag.id)}
                      className={`py-2 px-1.5 rounded-xl border text-center transition cursor-pointer ${
                        approvalPhotoTag === tag.id
                          ? 'border-amber-400 bg-amber-500/20 text-white shadow-sm ring-1 ring-amber-400/50'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-[11px] font-bold block truncate">{tag.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Layout Mode Selection (Single Line, Compact) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-amber-400 flex items-center gap-1">
                  <span>📐 लेआउट प्रारूप:</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'single' as CardLayout, label: 'सिंगल फोटो' },
                    { id: 'double' as CardLayout, label: 'दो फोटो' },
                    { id: 'inset-circle' as CardLayout, label: '1 फोटो + 1 सर्कल' },
                  ].map((lay) => (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => setApprovalLayoutMode(lay.id)}
                      className={`py-2 px-1.5 rounded-xl border text-center transition cursor-pointer ${
                        approvalLayoutMode === lay.id
                          ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm ring-1 ring-emerald-400/50'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-[11px] font-bold block truncate">{lay.label}</span>
                    </button>
                  ))}
                </div>

                {/* Frame Category Tagging (Single-Row Scrollable / Compact) */}
                <div className="pt-2 space-y-1.5">
                  <label className="text-[11px] font-black text-amber-400 flex items-center gap-1">
                    <span>🎨 फ्रेम श्रेणी टैग (Frame Category):</span>
                  </label>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {[
                      { id: 'regular', label: 'रेगुलर न्यूज़' },
                      { id: 'package_frame', label: 'पैकेज फ्रेम' },
                      { id: 'special_frame', label: 'स्पेशल फ्रेम' },
                      { id: 'text_breaking', label: 'ब्रेकिंग / टेक्स्ट ब्रेकिंग' },
                      { id: 'bayanbazi', label: 'बयानबाजी' },
                      { id: 'suvichar', label: 'सुविचार' },
                      { id: 'epaper', label: '📰 ई-पेपर एडिशन' },
                    ].map((ft) => {
                      const isSelected = approvalFrameTags.includes(ft.id);
                      return (
                        <button
                          key={ft.id}
                          type="button"
                          onClick={() => {
                            setApprovalFrameTags((prev) => {
                              const next = isSelected ? prev.filter((t) => t !== ft.id) : [...prev, ft.id];
                              return next.length > 0 ? next : ['regular'];
                            });
                          }}
                          className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                            isSelected
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                              : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          {isSelected ? '✓ ' : ''}{ft.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline 2nd Photo / Circle Photo Uploader whenever Dual / Inset Layout selected */}
                {(approvalLayoutMode === 'double' || approvalLayoutMode === 'inset-circle') && (
                  <div className="mt-2.5 p-3 bg-slate-950/90 border border-emerald-500/40 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          {approvalLayoutMode === 'inset-circle'
                            ? 'सर्कल फोटो अपलोड करें (1 फोटो + 1 सर्कल):'
                            : 'दूसरी फोटो अपलोड करें (दो फोटो लेआउट):'}
                        </span>
                      </span>
                      {approvalSecondPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setApprovalSecondPhotoUrl('')}
                          className="text-[10px] font-bold text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>

                    {approvalSecondPhotoUrl ? (
                      <div className="flex items-center gap-3 p-2 bg-slate-900 rounded-lg border border-slate-800">
                        <img
                          src={approvalSecondPhotoUrl}
                          alt="Second photo preview"
                          className={`w-14 h-14 object-cover border border-emerald-500/50 shrink-0 ${
                            approvalLayoutMode === 'inset-circle' ? 'rounded-full' : 'rounded-lg'
                          }`}
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <span className="text-[11px] font-bold text-emerald-400 block">
                            ✓ {approvalLayoutMode === 'inset-circle' ? 'सर्कल फोटो तैयार है' : 'दूसरी फोटो तैयार है'}
                          </span>
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold rounded-md border border-slate-700 cursor-pointer">
                            <span>फोटो बदलें</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    setApprovalSecondPhotoUrl(reader.result);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 rounded-xl bg-slate-900/70 hover:bg-slate-900 transition cursor-pointer text-center gap-1">
                        <ImageIcon className="w-5 h-5 text-emerald-400" />
                        <span className="text-xs font-bold text-white">
                          {approvalLayoutMode === 'inset-circle'
                            ? 'यहाँ क्लिक करके सर्कल के लिए फोटो चुनें / अपलोड करें'
                            : 'यहाँ क्लिक करके दूसरी फोटो चुनें / अपलोड करें'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          अपलोड करते ही यह फोटो इसी खबर के साथ स्वीकृत व प्रकाशित हो जाएगी
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setApprovalSecondPhotoUrl(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPendingApprovalPost(null)}
                className="w-full sm:w-auto px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmApproval}
                className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs rounded-xl transition cursor-pointer shadow-md flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>स्वीकृत करें व प्रकाशित करें</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Dialogs (Lazy Loaded) */}
      <React.Suspense fallback={null}>
        {/* WhatsApp Notification Center Modal for Admins */}
        {isWhatsAppCampaignOpen && (
          <WhatsAppNotificationCenterModal
            isOpen={isWhatsAppCampaignOpen}
            onClose={() => {
              setIsWhatsAppCampaignOpen(false);
              setCampaignArticle(null);
            }}
            attachedArticle={campaignArticle}
            currentUserEmail={currentUser?.email || ''}
          />
        )}

        {/* Web Notification Modal for Admins (Phase 1) */}
        {isWebNotificationOpen && (
          <WebNotificationModal
            isOpen={isWebNotificationOpen}
            onClose={() => {
              setIsWebNotificationOpen(false);
              setWebNotificationPost(null);
            }}
            post={webNotificationPost}
            currentUserEmail={currentUser?.email || ''}
          />
        )}

        {/* Social Media Story Modal (9:16 Ultra HD) */}
        {isStoryModalOpen && (
          <SocialMediaStoryModal
            isOpen={isStoryModalOpen}
            onClose={() => {
              setIsStoryModalOpen(false);
              setSelectedStoryPost(null);
            }}
            newsPost={selectedStoryPost}
            currentUser={currentUser}
            onOpenStudioWithStory={(storyConfig) => {
              if (selectedStoryPost) {
                handleOpenStudioSafe(selectedStoryPost);
              }
            }}
            onNavigateToPlans={() => {
              if (onNavigateToTab) {
                onNavigateToTab('profile');
                setTimeout(() => {
                  document.getElementById('plans_section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 150);
              }
            }}
          />
        )}

        {/* Consolidated News Detail Modal (Requirement 5) */}
        {detailModalPost && (
          <NewsDetailModal
            post={detailModalPost}
            currentUser={currentUser}
            canModerate={canModerate}
            isFavorite={userFavorites.has(detailModalPost.id)}
            onToggleFavorite={handleToggleFavorite}
            onSetReminder={handleSetReminder}
            onClose={() => setDetailModalPost(null)}
            onOpenStudio={(post) => {
              setDetailModalPost(null);
              handleOpenStudioSafe(post);
            }}
            onOpenStory={(post) => {
              setDetailModalPost(null);
              setSelectedStoryPost(post);
              setIsStoryModalOpen(true);
            }}
          />
        )}
      </React.Suspense>

      {/* Portal-based Non-Clipped News Card Reminder Dropdown (Priority 2) */}
      {activeReminderPortal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed w-44 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-[99999] space-y-1 animate-in fade-in zoom-in-95 font-sans"
          style={{ top: activeReminderPortal.y, left: activeReminderPortal.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-[10px] font-bold text-amber-400 px-2 py-1 border-b border-slate-800 flex items-center justify-between">
            <span>रिमाइंडर समय चुनें</span>
            <Clock className="w-3 h-3 text-amber-400" />
          </div>
          {[5, 10, 20, 30].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                handleSetReminder(activeReminderPortal.post, m);
              }}
              className="w-full text-left px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800 hover:text-white rounded-lg flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>{m} मिनट बाद</span>
              <span className="text-[10px] text-amber-400">⏰</span>
            </button>
          ))}
          {activeReminders.some((r) => r.newsId === activeReminderPortal.post.id) && (
            <button
              type="button"
              onClick={() => {
                handleCancelReminder(activeReminderPortal.post.id);
              }}
              className="w-full text-left px-2 py-1 text-xs text-red-400 hover:bg-red-950/40 rounded-lg border-t border-slate-800 mt-1 cursor-pointer flex items-center gap-1"
            >
              <span>रिमाइंडर हटाएं</span>
            </button>
          )}
        </div>,
        document.body
      )}

      {/* Due News Reminder Centered Modal Dialog (Priority 2) */}
      {currentDueReminder && (() => {
        const matchingPost = combinedPosts.find((p) => p.id === currentDueReminder.newsId);
        const headline = currentDueReminder.newsTitle || matchingPost?.title || 'ताज़ा खबर';
        const thumbnail = matchingPost?.imageUrl || matchingPost?.manualThumbnailUrl || matchingPost?.thumbnail || matchingPost?.image || '/assets/placeholder_news_search_16x9.jpg';

        const dismissDueReminder = () => {
          cancelNewsReminder(currentDueReminder.newsId, currentUser?.email);
          setActiveReminders(getUserRemindersLocal(currentUser?.email));
          setCurrentDueReminder(null);
        };

        const viewDueNews = () => {
          const postToOpen = matchingPost || ({
            id: currentDueReminder.newsId,
            title: currentDueReminder.newsTitle,
            category: 'ताज़ा समाचार',
            publishedTime: 'हाल ही में',
            thumbnail,
          } as NewsFeedPost);
          dismissDueReminder();
          setDetailModalPost(postToOpen);
        };

        return (
          <div
            className="fixed inset-0 z-[100000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
            onClick={dismissDueReminder}
          >
            <div
              className="bg-slate-900 border border-amber-500/50 rounded-2xl max-w-md w-full p-5 shadow-2xl text-left space-y-4 animate-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                  <Clock className="w-4 h-4" />
                  <span>⏰ न्यूज़ ग्राफिक रिमाइंडर</span>
                </div>
                <button
                  type="button"
                  onClick={dismissDueReminder}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  title="खारिज करें"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-3 items-center">
                <img
                  src={thumbnail}
                  alt=""
                  className="w-20 h-16 object-cover rounded-xl border border-slate-700 bg-slate-950 shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/assets/placeholder_news_search_16x9.jpg';
                  }}
                />
                <div className="min-w-0">
                  <p className="text-xs text-amber-300 font-semibold mb-1">
                    आपने इस खबर के लिए रिमाइंडर सेट किया था:
                  </p>
                  <h4 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                    {headline}
                  </h4>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={dismissDueReminder}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition border border-slate-700"
                >
                  खारिज करें
                </button>
                <button
                  type="button"
                  onClick={viewDueNews}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>खबर देखें</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Local Alerts Preferences Modal (Compact Scrollable Card with Sticky Header & Footer) */}
      {isLocalAlertModalOpen && (() => {
        const seenStateKeys = new Set<string>();
        const uniqueStateCats = feedCategories.filter((c) => {
          if (resolveStateDistricts(c.name).length === 0) return false;
          const clean = c.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim()
            .replace(/मध्यप्रदेश/g, 'मध्य प्रदेश')
            .replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश')
            .replace(/झारखण्ड/g, 'झारखंड');
          if (!clean || clean === 'मप्र-छत्तीसगढ़' || seenStateKeys.has(clean)) return false;
          seenStateKeys.add(clean);
          return true;
        });

        const seenCatKeys = new Set<string>();
        const uniquePrefCats = feedCategories.filter((c) => {
          if (c.id === 'all' || c.id === 'favorites' || c.id === 'local_alerts') return false;
          const clean = c.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim()
            .replace(/मध्यप्रदेश/g, 'मध्य प्रदेश')
            .replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश')
            .replace(/झारखण्ड/g, 'झारखंड');
          if (!clean || clean === 'मप्र-छत्तीसगढ़' || seenCatKeys.has(clean)) return false;
          seenCatKeys.add(clean);
          return true;
        });

        const activePrefState = localAlertPrefs?.state || userState || '';
        const activePrefDistricts = resolveStateDistricts(activePrefState);

        return (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-amber-500/40 rounded-2xl max-w-[92vw] sm:max-w-md w-full max-h-[76vh] flex flex-col overflow-hidden shadow-2xl text-left">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 shrink-0 bg-slate-900">
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>मेरी प्राथमिकताएं</span>
              </div>
              <button
                type="button"
                onClick={() => setIsLocalAlertModalOpen(false)}
                className="px-2 py-1 bg-slate-800 hover:bg-red-900/60 text-slate-200 hover:text-white rounded-lg cursor-pointer text-xs font-bold flex items-center gap-1"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
                <span>बंद करें</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs text-slate-300">
              <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2.5">
                <div className="text-[11px] font-bold text-amber-300">अपना पसंदीदा राज्य व जिला चुनें:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">राज्य चुनें</label>
                    <select
                      value={activePrefState}
                      onChange={(e) => {
                        const newState = e.target.value;
                        handleSaveLocalAlertPrefs({
                          ...localAlertPrefs,
                          state: newState,
                          district: '',
                        });
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-hidden"
                    >
                      <option value="">सभी राज्य</option>
                      {uniqueStateCats.map((c) => {
                        const cleanStName = c.name.replace(/^[^a-zA-Z0-9\u0900-\u097F]+/, '').trim()
                          .replace(/मध्यप्रदेश/g, 'मध्य प्रदेश')
                          .replace(/उत्तरप्रदेश/g, 'उत्तर प्रदेश')
                          .replace(/झारखण्ड/g, 'झारखंड');
                        return (
                          <option key={c.id} value={cleanStName}>
                            {cleanStName}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      मुख्य ज़िला चुनें {activePrefDistricts.length > 0 ? `(${activePrefDistricts.length})` : ''}
                    </label>
                    <SearchableDistrictSelect
                      value={localAlertPrefs?.district || userDistrict || ''}
                      onChange={(val) => {
                        handleSaveLocalAlertPrefs({
                          ...localAlertPrefs,
                          state: activePrefState,
                          district: val,
                        });
                      }}
                      districts={activePrefDistricts}
                      placeholder={activePrefState ? `सभी जिले (${activePrefState})` : 'सभी जिले'}
                    />
                  </div>
                </div>
              </div>

              {/* Favorite Districts (Up to 4 with Heart Icon) */}
              {(() => {
                const favStateForDists = activePrefState || 'मध्य प्रदेश';
                const favDistrictOptions = resolveStateDistricts(favStateForDists);
                const selectedFavDists: string[] = Array.isArray((localAlertPrefs as any)?.favoriteDistricts)
                  ? (localAlertPrefs as any).favoriteDistricts
                  : [];
                if (favDistrictOptions.length === 0) return null;
                return (
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-rose-500/20 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-slate-200 flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />
                        <span>पसंदीदा जिले चुनें ({favStateForDists})</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        {selectedFavDists.length}/4
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                      {favDistrictOptions.map((dist) => {
                        const isFavDist = selectedFavDists.includes(dist);
                        return (
                          <button
                            key={dist}
                            type="button"
                            onClick={() => {
                              let nextFavs: string[];
                              if (isFavDist) {
                                nextFavs = selectedFavDists.filter((d) => d !== dist);
                              } else {
                                if (selectedFavDists.length >= 4) {
                                  alert('आप अधिकतम 4 पसंदीदा जिले चुन सकते हैं।');
                                  return;
                                }
                                nextFavs = [...selectedFavDists, dist];
                              }
                              handleSaveLocalAlertPrefs({
                                ...localAlertPrefs,
                                ...({ favoriteDistricts: nextFavs } as any),
                              });
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-left transition cursor-pointer flex items-center justify-between gap-1 ${
                              isFavDist
                                ? 'bg-rose-500/20 border-rose-400 text-rose-200 font-bold'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span className="truncate">{dist}</span>
                            <Heart className={`w-3 h-3 shrink-0 ${isFavDist ? 'fill-rose-500 text-rose-400' : 'text-slate-600'}`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div>
                <div className="font-bold text-slate-200 mb-1.5">पसंदीदा श्रेणियां चुनें:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {uniquePrefCats.map((cat) => {
                    const isSelected = (localAlertPrefs?.categories || []).includes(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          const current = new Set(localAlertPrefs?.categories || []);
                          if (isSelected) current.delete(cat.name);
                          else current.add(cat.name);
                          handleSaveLocalAlertPrefs({
                            ...localAlertPrefs,
                            categories: Array.from(current),
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-left truncate transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isSelected ? '✓ ' : ''}{cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-200 mb-1.5">टॉपिक / कीवर्ड जोड़ें (उदा. चुनाव, बारिश, सड़क):</div>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={localAlertTopicInput}
                    onChange={(e) => setLocalAlertTopicInput(e.target.value)}
                    placeholder="नया कीवर्ड टाइप करें..."
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && localAlertTopicInput.trim()) {
                        e.preventDefault();
                        const current = Array.from(new Set([...(localAlertPrefs?.topics || []), localAlertTopicInput.trim()]));
                        handleSaveLocalAlertPrefs({ ...localAlertPrefs, topics: current });
                        setLocalAlertTopicInput('');
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (localAlertTopicInput.trim()) {
                        const current = Array.from(new Set([...(localAlertPrefs?.topics || []), localAlertTopicInput.trim()]));
                        handleSaveLocalAlertPrefs({ ...localAlertPrefs, topics: current });
                        setLocalAlertTopicInput('');
                      }
                    }}
                    className="px-3 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-400 cursor-pointer"
                  >
                    जोड़ें
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(localAlertPrefs?.topics || []).map((topic: string) => (
                    <span
                      key={topic}
                      className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-amber-300 text-[11px] flex items-center gap-1"
                    >
                      <span>#{topic}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (localAlertPrefs?.topics || []).filter((t: string) => t !== topic);
                          handleSaveLocalAlertPrefs({ ...localAlertPrefs, topics: updated });
                        }}
                        className="hover:text-rose-400 ml-0.5 cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-800 flex justify-end shrink-0 bg-slate-900">
              <button
                type="button"
                onClick={() => setIsLocalAlertModalOpen(false)}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs rounded-xl shadow hover:from-amber-400 hover:to-yellow-400 cursor-pointer"
              >
                ✓ सहेजें व बंद करें
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Cashfree Payment Modal for Graphic Pack (Component 8) */}
      {cashfreeModalPlan && (
        <React.Suspense fallback={null}>
          <CashfreePaymentModal
            isOpen={Boolean(cashfreeModalPlan)}
            plan={cashfreeModalPlan}
            onClose={() => setCashfreeModalPlan(null)}
            onSuccess={() => {
              setCashfreeModalPlan(null);
              fetchDownloadStatus();
              showAppSuccess('₹99 ग्राफिक पैक सक्रिय हो गया है! आपको 20 अतिरिक्त ग्राफिक डाउनलोड (7 दिन वैध) मिल गए हैं।', 'पैक सक्रिय');
            }}
            currentUser={currentUser}
          />
        </React.Suspense>
      )}

      {activeBreakingPopupPost && (
        <div className="fixed inset-0 z-[105] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-red-950 via-slate-950 to-slate-950 border-2 border-red-500/70 shadow-2xl p-5 space-y-3 animate-in zoom-in-95">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-black uppercase tracking-wider animate-pulse">
                ⚡ टेक्स्ट ब्रेकिंग अलर्ट
              </span>
              <button
                type="button"
                onClick={() => {
                  try { sessionStorage.setItem(`dismissed_tb_popup_${activeBreakingPopupPost.id}`, '1'); } catch {}
                  setActiveBreakingPopupPost(null);
                }}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                बंद करें ✕
              </button>
            </div>
            <h3 className="text-base font-black text-white leading-snug">
              {activeBreakingPopupPost.title}
            </h3>
            {activeBreakingPopupPost.subheadline && (
              <p className="text-xs text-amber-200/90 leading-relaxed">
                {activeBreakingPopupPost.subheadline}
              </p>
            )}
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>📍 {activeBreakingPopupPost.location || 'सेंट्रल डेस्क'}</span>
              <span className="text-amber-400 font-bold">⏱️ 1 घंटे तक सक्रिय</span>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const targetPost = activeBreakingPopupPost;
                  try { sessionStorage.setItem(`dismissed_tb_popup_${targetPost.id}`, '1'); } catch {}
                  setActiveBreakingPopupPost(null);
                  handleOpenStudioSafe(targetPost);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-xs shadow-lg cursor-pointer"
              >
                ✨ खबर से ग्राफिक बनाएं
              </button>
            </div>
          </div>
        </div>
      )}

      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-20 left-3 sm:left-auto sm:bottom-16 sm:right-5 z-40 px-3 sm:px-3.5 py-2 bg-slate-900/95 hover:bg-slate-800 text-amber-400 border border-amber-400/40 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-1.5 text-xs font-black transition-all transform hover:scale-105 cursor-pointer animate-in fade-in slide-in-from-bottom-4"
          title="शीर्ष पर वापस जाएं"
        >
          <ArrowUp className="w-4 h-4 text-amber-400" />
          <span>ऊपर जाएँ</span>
        </button>
      )}
    </div>
  );
};
