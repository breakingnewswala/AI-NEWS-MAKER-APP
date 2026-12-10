import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { NewsCardData, AIAnalysisResult, ChannelProfile, FrameDesign } from './types';
import { INITIAL_PRESETS, PLACEHOLDER_NEWS_IMG } from './data/presets';
const CardPreview = lazyWithRetry(() => import('./components/CardPreview').then((m) => ({ default: m.CardPreview })), 'CardPreview');
const CardEditor = lazyWithRetry(() => import('./components/CardEditor').then((m) => ({ default: m.CardEditor })), 'CardEditor');
const AIGenerateImageModal = lazyWithRetry(() => import('./components/AIGenerateImageModal').then((m) => ({ default: m.AIGenerateImageModal })), 'AIGenerateImageModal');
const NewsCommandModal = lazyWithRetry(() => import('./components/NewsCommandModal').then((m) => ({ default: m.NewsCommandModal })), 'NewsCommandModal');
import { buildHashtags } from './components/CaptionModal';
const CaptionModal = lazyWithRetry(() => import('./components/CaptionModal').then((m) => ({ default: m.CaptionModal })), 'CaptionModal');
import type { ReporterUser } from './components/LoginModal';
const LoginModal = lazyWithRetry(() => import('./components/LoginModal').then((m) => ({ default: m.LoginModal })), 'LoginModal');
import { ErrorBoundary } from './components/ErrorBoundary';
const AppGuideModal = lazyWithRetry(() => import('./components/AppGuideModal').then((m) => ({ default: m.AppGuideModal })), 'AppGuideModal');
const DraftsModal = lazyWithRetry(() => import('./components/DraftsModal').then((m) => ({ default: m.DraftsModal })), 'DraftsModal');
import {
  saveOrUpdateDraft,
  getActiveDraftId,
  setActiveDraftId,
  SavedDraftRecord,
} from './lib/draftManager';
import { APP_CURRENT_VERSION, type AppVersionInfo } from './components/AppUpdateModal';
const AppUpdateModal = lazyWithRetry(() => import('./components/AppUpdateModal').then((m) => ({ default: m.AppUpdateModal })), 'AppUpdateModal');
const CloudSettingsModal = lazyWithRetry(() => import('./components/CloudSettingsModal').then((m) => ({ default: m.CloudSettingsModal })), 'CloudSettingsModal');
const GoogleSheetsUserSyncModal = lazyWithRetry(() => import('./components/GoogleSheetsUserSyncModal').then((m) => ({ default: m.GoogleSheetsUserSyncModal })), 'GoogleSheetsUserSyncModal');
const ChannelOnboardingModal = lazyWithRetry(() => import('./components/ChannelOnboardingModal').then((m) => ({ default: m.ChannelOnboardingModal })), 'ChannelOnboardingModal');
const InstallPwaModal = lazyWithRetry(() => import('./components/InstallPwaModal').then((m) => ({ default: m.InstallPwaModal })), 'InstallPwaModal');
const NotificationPermissionModal = lazyWithRetry(() => import('./components/NotificationPermissionModal').then((m) => ({ default: m.NotificationPermissionModal })), 'NotificationPermissionModal');
const AuthWelcomeScreen = lazyWithRetry(() => import('./components/AuthWelcomeScreen').then((m) => ({ default: m.AuthWelcomeScreen })), 'AuthWelcomeScreen');
import { BrandedNewsLoadingModal, BrandedLoaderMode } from './components/BrandedNewsLoadingModal';
const NewsDetailModal = lazyWithRetry(() => import('./components/NewsDetailModal').then((m) => ({ default: m.NewsDetailModal })), 'NewsDetailModal');
import { AppNotificationModal } from './components/AppNotificationModal';
import { showAppSuccess, showAppConfirm } from './lib/notificationService';
import { getApiUrl, getApiBaseUrl, ensureAuthToken, setAuthToken, getAuthHeaders, getAdminAuthHeadersAsync, getAuthToken, isTokenExpired, clearAuthTokens, reauthenticateAdmin } from './lib/apiConfig';
import { UpdateNotificationBanner } from './components/UpdateNotificationBanner';
import { CookieConsentBanner } from './components/CookieConsentBanner';
const NotFoundPage = lazyWithRetry(() => import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })), 'NotFoundPage');
import { StepNavigator, scrollToStepById, DEFAULT_STEPS } from './components/StepNavigator';
// CanvasExporter is dynamically imported on download/share to keep initial Home load fast
import { validateCardBeforeDownload } from './lib/canonicalLayoutEngine';
import { validateGeneralHeadline } from './lib/headlineValidator';
import {
  extractLeaderFromHeadline,
  generate5BalancedHeadlineOptions,
  fitHeadlinesTo5TierRanges,
  cleanHeadlineText,
  formatCaptionVariants,
  stripAllUrlsAndHyperlinks,
  formatHeadlineWithKeywords,
  detectDistrictAndState,
} from './lib/speakerUtils';
import { calculateEditorProgress } from './lib/aiCoreRules';
import { generateGraphicDownloadFileName, getFormattedHindiDate } from './lib/dateUtils';
import { getProfileHeaderFooter, getPermanentUserLogo } from './lib/profileConfig';
import { formatCleanLocationText, extractLocationFromNewsText, resolveCityWithState, resolveNewsArticleLocation } from './lib/locationUtils';
import { getDynamicFrameById, getLocalDynamicFrames, type DynamicFrameTemplate as DynamicFrameConfig } from './lib/dynamicFramesManager';
import { syncAndMigrateLocalApprovals } from './lib/rssSourceManager';
import { trackSpaPageView, trackEvent } from './lib/analyticsTracker';
import { FolderClockIcon } from './icons/FolderClockIcon';
import {
  FolderOpen,
  Download,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  RotateCcw,
  Share2,
  FileImage,
  Layers,
  Info,
  Lock,
  Loader2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  LogOut,
  Sliders,
  Smartphone,
  ShieldCheck,
  HelpCircle,
  Youtube,
  Cloud,
  Globe,
  Tv,
  Film,
  X,
  Palette,
  Newspaper,
  Eye,
  EyeOff,
  Bookmark,
  Volume2,
  VolumeX,
} from 'lucide-react';
const CoinQuotaPackModal = lazyWithRetry(() => import('./components/CoinQuotaPackModal').then((m) => ({ default: m.CoinQuotaPackModal })), 'CoinQuotaPackModal');
const VideoStudioWeb = lazyWithRetry(() => import('./components/VideoStudioWeb').then((m) => ({ default: m.VideoStudioWeb })), 'VideoStudioWeb');
const RemotionTestStudio = lazyWithRetry(() => import('./components/RemotionTestStudio').then((m) => ({ default: m.RemotionTestStudio })), 'RemotionTestStudio');
import { FRAME_OPTIONS } from './lib/HeaderDesigns';
import type { AutoFillNewsData } from './components/InlineAiNewsTools';
import { AppTopBarWeb } from './components/AppTopBarWeb';
import { AppBottomBarWeb } from './components/AppBottomBarWeb';
const HomeScreenWeb = lazyWithRetry(() => import('./components/HomeScreenWeb').then((m) => ({ default: m.HomeScreenWeb })), 'HomeScreenWeb');
const VideosScreenWeb = lazyWithRetry(() => import('./components/VideosScreenWeb').then((m) => ({ default: m.VideosScreenWeb })), 'VideosScreenWeb');
const ProfileScreenWeb = lazyWithRetry(() => import('./components/ProfileScreenWeb').then((m) => ({ default: m.ProfileScreenWeb })), 'ProfileScreenWeb');
const NewsroomScreenWeb = lazyWithRetry(() => import('./components/NewsroomScreenWeb').then((m) => ({ default: m.NewsroomScreenWeb })), 'NewsroomScreenWeb');
const EPaperStudioModule = lazyWithRetry(() => import('./components/EPaperStudioModule').then((m) => ({ default: m.EPaperStudioModule })), 'EPaperStudioModule');
const DynamicFrameGeneratorModal = lazyWithRetry(() => import('./components/DynamicFrameGeneratorModal').then((m) => ({ default: m.DynamicFrameGeneratorModal })), 'DynamicFrameGeneratorModal');
import { addProjectToHistory } from './lib/projectHistoryManager';
const TermsPage = lazyWithRetry(() => import('./components/TermsPage').then((m) => ({ default: m.TermsPage })), 'TermsPage');
const PrivacyPolicyPage = lazyWithRetry(() => import('./components/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })), 'PrivacyPolicyPage');
const AccountDeletionPage = lazyWithRetry(() => import('./components/AccountDeletionPage').then((m) => ({ default: m.AccountDeletionPage })), 'AccountDeletionPage');
const SupportContactPage = lazyWithRetry(() => import('./components/SupportContactPage').then((m) => ({ default: m.SupportContactPage })), 'SupportContactPage');
const RefundCancellationPolicyPage = lazyWithRetry(() => import('./components/RefundCancellationPolicyPage').then((m) => ({ default: m.RefundCancellationPolicyPage })), 'RefundCancellationPolicyPage');
const AppFooterWeb = lazyWithRetry(() => import('./components/AppFooterWeb').then((m) => ({ default: m.AppFooterWeb })), 'AppFooterWeb');
const GraphicStudioGuideModal = lazyWithRetry(() => import('./components/GraphicStudioGuideModal').then((m) => ({ default: m.GraphicStudioGuideModal })), 'GraphicStudioGuideModal');
const PackagePurchaseModal = lazyWithRetry(() => import('./components/PackagePurchaseModal').then((m) => ({ default: m.PackagePurchaseModal })), 'PackagePurchaseModal');
const AdminVipSupportBubble = lazyWithRetry(() => import('./components/AdminVipSupportBubble').then((m) => ({ default: m.AdminVipSupportBubble })), 'AdminVipSupportBubble');
import {
  triggerBreakingNewsAlert,
  addNotification,
  playNormalNotificationSound,
  playBreakingNewsAlertSound,
  playVideoFeedNotificationSound,
  unlockAudioPlayback,
  isSoundNoticeDismissed,
  dismissSoundNotice,
} from './lib/notificationManager';
import {
  isUserAdmin,
  isUserMasterAdmin,
  setAdminSystemMode,
  getAdminSystemMode,
  getAdminTestPlanTier,
  getUserSubscription,
  fetchAuthoritativeSubscription,
  setUserPlanTier,
  isUserActionAllowed,
  fetchUserDailyDownloadStatus,
  getEffectiveUserTier,
} from './lib/userPlanManager';
import { isTemplateAvailableForUserPlan } from './lib/graphicTemplatesRegistry';
import { VIDEO_FRAME_DEFINITIONS } from './lib/videoTemplatesRegistry';
import { markNewsGraphicCreated } from './lib/newsGraphicTracker';
import {
  NewsFeedPost,
  VideoFeedItem,
  INITIAL_NEWS_POSTS,
  INITIAL_VIDEOS,
  INITIAL_CATEGORIES,
} from './data/newsFeedData';

export const CANONICAL_DEFAULT_HEADLINE = 'कृपया स्टेप 3 (हेडलाइन) में जाकर अपनी मुख्य खबर का शीर्षक दर्ज करें...';

type AppTab =
  | 'home'
  | 'videos'
  | 'studio'
  | 'newsroom'
  | 'epaper'
  | 'profile'
  | 'admin'
  | 'generator'
  | 'drafts'
  | 'export'
  | 'terms'
  | 'privacy'
  | 'refunds'
  | 'delete-account'
  | 'support'
  | 'not-found';

const STORAGE_KEY = 'breaking_news_card_state_v3';

export const STUDIO_STEP_THEMES: Record<number, {
  name: string;
  activeBtn: string;
  badge: string;
  borderActive: string;
  ringActive: string;
  accentText: string;
  indicator: string;
}> = {
  1: { // Purple
    name: 'purple',
    activeBtn: 'bg-purple-600 text-white font-black shadow-lg shadow-purple-900/40 border-purple-400 ring-2 ring-purple-400',
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    borderActive: 'border-purple-500',
    ringActive: 'ring-purple-400',
    accentText: 'text-purple-400',
    indicator: 'bg-purple-500',
  },
  2: { // Cyan/Blue
    name: 'cyan',
    activeBtn: 'bg-cyan-600 text-white font-black shadow-lg shadow-cyan-900/40 border-cyan-400 ring-2 ring-cyan-400',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    borderActive: 'border-cyan-500',
    ringActive: 'ring-cyan-400',
    accentText: 'text-cyan-400',
    indicator: 'bg-cyan-500',
  },
  3: { // Orange/Amber
    name: 'amber',
    activeBtn: 'bg-amber-500 text-slate-950 font-black shadow-lg shadow-amber-900/40 border-amber-300 ring-2 ring-amber-300',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    borderActive: 'border-amber-500',
    ringActive: 'ring-amber-300',
    accentText: 'text-amber-400',
    indicator: 'bg-amber-500',
  },
  4: { // Pink/Rose
    name: 'rose',
    activeBtn: 'bg-rose-600 text-white font-black shadow-lg shadow-rose-900/40 border-rose-400 ring-2 ring-rose-400',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    borderActive: 'border-rose-500',
    ringActive: 'ring-rose-400',
    accentText: 'text-rose-400',
    indicator: 'bg-rose-500',
  },
  5: { // Green/Emerald
    name: 'emerald',
    activeBtn: 'bg-emerald-600 text-white font-black shadow-lg shadow-emerald-900/40 border-emerald-400 ring-2 ring-emerald-400',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    borderActive: 'border-emerald-500',
    ringActive: 'ring-emerald-400',
    accentText: 'text-emerald-400',
    indicator: 'bg-emerald-500',
  },
  6: { // Indigo/Violet
    name: 'indigo',
    activeBtn: 'bg-indigo-600 text-white font-black shadow-lg shadow-indigo-900/40 border-indigo-400 ring-2 ring-indigo-400',
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    borderActive: 'border-indigo-500',
    ringActive: 'ring-indigo-400',
    accentText: 'text-indigo-400',
    indicator: 'bg-indigo-500',
  },
  7: { // Teal
    name: 'teal',
    activeBtn: 'bg-teal-600 text-white font-black shadow-lg shadow-teal-900/40 border-teal-400 ring-2 ring-teal-400',
    badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    borderActive: 'border-teal-500',
    ringActive: 'ring-teal-400',
    accentText: 'text-teal-400',
    indicator: 'bg-teal-500',
  },
};

export const STUDIO_STEPS = [
  { step: 1, id: 'step-ai', label: 'AI टूल्स', name: 'AI टूल्स', icon: '🤖', title: 'AI टूल्स' },
  { step: 2, id: 'step-frame', label: 'टेम्पलेट्स', name: 'टेम्पलेट्स', icon: '🖼️', title: 'टेम्पलेट्स' },
  { step: 3, id: 'step-headline', label: 'हेडलाइन', name: 'हेडलाइन', icon: '✍️', title: 'हेडलाइन' },
  { step: 4, id: 'step-photo', label: 'फोटो & वॉटरमार्क', name: 'फोटो & वॉटरमार्क', icon: '📷', title: 'फोटो & वॉटरमार्क' },
  { step: 5, id: 'step-location', label: 'स्थान & दिनांक', name: 'स्थान & दिनांक', icon: '📍', title: 'स्थान & दिनांक' },
  { step: 6, id: 'step-header-footer', label: 'हेडर & फुटर', name: 'हेडर & फुटर', icon: '📜', title: 'हेडर & फुटर' },
  { step: 7, id: 'step-download', label: 'डाउनलोड & कैप्शन', name: 'डाउनलोड & कैप्शन', icon: '⬇️', title: 'डाउनलोड & कैप्शन' },
];

export const MOBILE_STUDIO_STEPS = [
  { mobileStep: 1, internalStep: 1, id: 'step-ai', label: 'AI टूल्स', key: 'step1' },
  { mobileStep: 2, internalStep: 2, id: 'step-frame', label: 'टेम्पलेट्स', key: 'step2' },
  { mobileStep: 3, internalStep: 3, id: 'step-headline', label: 'हेडलाइन', key: 'step3' },
  { mobileStep: 4, internalStep: 4, id: 'step-photo', label: 'फोटो & वॉटरमार्क', key: 'step4' },
  { mobileStep: 5, internalStep: 5, id: 'step-location', label: 'स्थान & दिनांक', key: 'step5' },
  { mobileStep: 6, internalStep: 6, id: 'step-header-footer', label: 'हेडर & फुटर', key: 'step6' },
  { mobileStep: 7, internalStep: 7, id: 'step-download', label: 'डाउनलोड & कैप्शन', key: 'step7' },
] as const;

export const DEFAULT_CHANNEL_PROFILE: ChannelProfile = {
  fullName: 'मुख्य संपादक (Master Admin)',
  channelNameHi: 'ब्रेकिंग न्यूज़ वाला',
  channelNameEn: 'BREAKING NEWS WALA',
  channelLogoUrl: '/assets/breaking_news_wala_logo.png',
  channelLogoPngUrl: '/assets/breaking_news_wala_logo.png',
  channelLogoType: 'png',
  username: 'breakingnewswala',
  mobileNumber: '9669802408',
  whatsappNumber: '9669802408',
  websiteUrl: 'breakingnewswala.com',
  showMobileNumber: true,
  showWebsite: true,
  district: 'सेंट्रल डेस्क / भोपाल',
  socialIcons: {
    youtube: true,
    facebook: true,
    instagram: true,
    twitter: false,
    linkedin: false,
  },
};

export const DEFAULT_REPORTER_USER: ReporterUser = {
  userId: 'usr_627265616b69',
  uid: 'usr_627265616b69',
  id: 'usr_627265616b69',
  username: 'breakingnewswala',
  name: 'मुख्य संपादक',
  role: 'superadmin',
  district: 'सेंट्रल डेस्क / भोपाल',
  email: 'breakingnewswala.com@gmail.com',
  channelName: 'ब्रेकिंग न्यूज़ वाला',
  channelLogoUrl: '/assets/breaking_news_wala_logo.png',
  channelWebsite: 'breakingnewswala.com',
  mobileNumber: '9669802408',
  tier: 'ultra',
  planTier: 'ultra',
};

function getSavedChannelProfile(): ChannelProfile | null {
  try {
    if (typeof window !== 'undefined') {
      if ((window as any).AndroidBridge?.getChannelProfile) {
        const nativeJson = (window as any).AndroidBridge.getChannelProfile();
        if (nativeJson && nativeJson !== '{}') {
          const parsed = JSON.parse(nativeJson);
          if (parsed && (parsed.channelLogoUrl || parsed.channelNameHi)) {
            const ph = (parsed.whatsappNumber || parsed.mobileNumber || '').trim();
            return {
              channelNameHi: parsed.channelNameHi || '',
              channelNameEn: parsed.channelNameEn || '',
              channelLogoUrl: parsed.channelLogoUrl || '',
              channelLogoType: parsed.channelLogoType || 'png',
              username: parsed.username || '',
              mobileNumber: ph,
              whatsappNumber: ph,
              websiteUrl: (parsed.websiteUrl || '').trim(),
              showMobileNumber: parsed.showMobileNumber !== false,
              showWebsite: parsed.showWebsite !== false,
              socialIcons: {
                youtube: parsed.socialYoutube !== false,
                facebook: true,
                instagram: true,
                twitter: parsed.socialTwitter === true,
                linkedin: parsed.socialLinkedin === true,
              },
            };
          }
        }
      }

      function sanitizeProfile(prof: any, email: string): ChannelProfile {
        const isMaster = email === 'breakingnewswala.com@gmail.com' || email === 'admin.ainewsmaker@gmail.com';
        let logo = prof.channelLogoUrl || '';
        let pngLogo = prof.channelLogoPngUrl || '';
        if (!isMaster) {
          if (typeof logo === 'string' && (logo.includes('ai_news_maker_logo') || logo.includes('assets/ai_news_maker_logo') || logo.includes('breaking_news_wala_logo') || logo.includes('assets/breaking_news_wala_logo'))) logo = '';
          if (typeof pngLogo === 'string' && (pngLogo.includes('ai_news_maker_logo') || pngLogo.includes('assets/ai_news_maker_logo') || pngLogo.includes('breaking_news_wala_logo') || pngLogo.includes('assets/breaking_news_wala_logo'))) pngLogo = '';
        }
        let channelNameHi = prof.channelNameHi || '';
        if (email === 'khabridasnews@gmail.com' && (!channelNameHi || channelNameHi.toLowerCase().includes('khabri') || channelNameHi === 'Khabri Das News')) {
          channelNameHi = 'खबरीदास न्यूज़';
        }
        return {
          ...prof,
          channelNameHi,
          channelLogoUrl: logo,
          channelLogoPngUrl: pngLogo,
        };
      }

      // 1. Signed-in User Profile by UID / Email (Permanent and Per-User Data Isolation)
      const userStr =
        localStorage.getItem('reporter_auth_session') ||
        localStorage.getItem('reporter_current_user') ||
        localStorage.getItem('user_profile_data') ||
        localStorage.getItem('ai_news_user');
      let userEmail = '';
      if (userStr) {
        try {
          const u = JSON.parse(userStr);
          userEmail = (u?.email || '').toLowerCase().trim();
        } catch {}
      }
      if (userEmail) {
        const specific = localStorage.getItem(`user_profile_${userEmail}`);
        if (specific) {
          const parsed = JSON.parse(specific);
          if (parsed) {
            const ph = (parsed.whatsappNumber || parsed.mobileNumber || '').trim();
            const prof = {
              ...parsed,
              whatsappNumber: ph,
              mobileNumber: ph || parsed.mobileNumber,
              showMobileNumber: parsed.showMobileNumber !== false,
              showWebsite: parsed.showWebsite !== false,
              socialIcons: {
                youtube: parsed.socialIcons?.youtube ?? true,
                facebook: parsed.socialIcons?.facebook ?? true,
                instagram: parsed.socialIcons?.instagram ?? true,
                twitter: Boolean(parsed.socialIcons?.twitter ?? parsed.socialIcons?.x),
                linkedin: Boolean(parsed.socialIcons?.linkedin),
              },
            };
            return sanitizeProfile(prof, userEmail);
          }
        }
      }

      // 2. Global Channel Profile (Strictly prevent cross-account contamination)
      const saved = localStorage.getItem('user_channel_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed) {
          if (!userEmail || !parsed.email || parsed.email.toLowerCase().trim() === userEmail) {
            const ph = (parsed.whatsappNumber || parsed.mobileNumber || '').trim();
            const prof = {
              ...parsed,
              whatsappNumber: ph,
              mobileNumber: ph || parsed.mobileNumber,
              showMobileNumber: parsed.showMobileNumber !== false,
              showWebsite: parsed.showWebsite !== false,
              socialIcons: {
                youtube: parsed.socialIcons?.youtube ?? true,
                facebook: parsed.socialIcons?.facebook ?? true,
                instagram: parsed.socialIcons?.instagram ?? true,
                twitter: Boolean(parsed.socialIcons?.twitter ?? parsed.socialIcons?.x),
                linkedin: Boolean(parsed.socialIcons?.linkedin),
              },
            };
            return sanitizeProfile(prof, userEmail);
          }
        }
      }

      // 3. Current User JSON object fallback
      if (userStr) {
        const u = JSON.parse(userStr);
        if (u) {
          const ph = (u.whatsappNumber || u.mobileNumber || u.mobile || '').trim();
          const prof = {
            channelNameHi: u.channelNameHi || u.channelName || '',
            channelNameEn: u.channelNameEn || '',
            channelLogoUrl: u.channelLogoUrl || u.logoUrl || '',
            channelLogoType: u.channelLogoType || 'png',
            username: u.username || '',
            mobileNumber: ph,
            whatsappNumber: ph,
            websiteUrl: (u.websiteUrl || '').trim(),
            showMobileNumber: u.showMobileNumber !== false,
            showWebsite: u.showWebsite !== false,
            socialIcons: { youtube: true, facebook: true, instagram: true, twitter: false, linkedin: false },
          };
          return sanitizeProfile(prof, userEmail);
        }
      }

      if (userEmail && userEmail !== 'breakingnewswala.com@gmail.com' && userEmail !== 'admin.ainewsmaker@gmail.com') {
        const isKhabri = userEmail === 'khabridasnews@gmail.com';
        return {
          channelNameHi: isKhabri ? 'खबरीदास न्यूज़' : '',
          channelNameEn: isKhabri ? 'Khabridas News' : '',
          channelLogoUrl: isKhabri ? '/uploads/logos/req_1794754892218_bhzv2b.png' : '',
          channelLogoPngUrl: isKhabri ? '/uploads/logos/req_1794754892218_bhzv2b.png' : '',
          channelLogoType: 'png',
          username: userEmail.split('@')[0],
          mobileNumber: '',
          whatsappNumber: '',
          websiteUrl: isKhabri ? 'https://khabridasnews.com' : '',
          showMobileNumber: true,
          showWebsite: true,
          district: isKhabri ? 'ग्वालियर' : '',
          state: isKhabri ? 'मध्य प्रदेश' : '',
          socialIcons: { youtube: true, facebook: true, instagram: true, twitter: false, linkedin: false },
        };
      }
    }
    return DEFAULT_CHANNEL_PROFILE;
  } catch {
    return DEFAULT_CHANNEL_PROFILE;
  }
}

export type FeedStatus = 'loading' | 'verified' | 'empty' | 'error';

let globalLastAdminAuthToastTime = 0;

export function isFreshBreakingNews(p: any): boolean {
  if (!p) return false;
  const now = Date.now();
  const maxAgeMs = 3 * 60 * 60 * 1000; // Strictly 3 hours maximum age

  // 1. Numeric timestamp / createdAt check
  const rawTs = p.timestamp ?? p.createdAt ?? (p.fullPost && (p.fullPost.timestamp ?? p.fullPost.createdAt));
  if (rawTs !== undefined && rawTs !== null) {
    const tsNum = typeof rawTs === 'number' ? rawTs : new Date(rawTs).getTime();
    if (!isNaN(tsNum) && tsNum > 1000000000) {
      return (now - tsNum) <= maxAgeMs;
    }
  }

  // 2. Published time string heuristic check
  const timeStr = String(p.publishedTime || p.time || '').toLowerCase();
  if (
    timeStr.includes('दिन') ||
    timeStr.includes('day') ||
    timeStr.includes('सप्ताह') ||
    timeStr.includes('week') ||
    timeStr.includes('महीना') ||
    timeStr.includes('month') ||
    timeStr.includes('साल') ||
    timeStr.includes('year') ||
    timeStr.includes('कल') ||
    timeStr.includes('yesterday')
  ) {
    return false;
  }

  const hoursMatch = timeStr.match(/(\d+)\s*(घंटे|घंटा|hour|hr|h)/);
  if (hoursMatch) {
    const hrs = parseInt(hoursMatch[1], 10);
    if (!isNaN(hrs) && hrs > 3) {
      return false;
    }
  }

  return true;
}

export default function App() {
  // Only true in native Android APK WebView (via AndroidBridge, file:///android_asset or appassets domain)
  const isAndroidEnvironment = typeof window !== 'undefined' && (
    Boolean((window as any).AndroidBridge) ||
    window.location.protocol === 'file:' ||
    window.location.href.includes('android_asset') ||
    window.location.hostname === 'appassets.androidplatform.net'
  );

  // Active App Tab: Clean URL routing without hashtags across Web and Android APK
  const [currentTab, setCurrentTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const fullUrl = (window.location.href || '').toLowerCase();
      const path = (window.location.pathname || '').toLowerCase();
      const hash = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/')[0].toLowerCase();

      // Check if user is admin
      let isAdmin = false;
      try {
        const rawUser = localStorage.getItem('reporter_auth_session');
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          const cleanEmail = (parsed?.email || '').toLowerCase().trim();
          isAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com' || cleanEmail === 'breakingnewswala.com@gmail.com' || parsed?.role === 'admin' || parsed?.role === 'superadmin';
        }
      } catch {}

      // 1. Legal, compliance & support pages
      if (path.includes('terms') || hash.includes('terms') || fullUrl.includes('tab=terms')) return 'terms';
      if (path.includes('privacy') || hash.includes('privacy') || fullUrl.includes('tab=privacy')) return 'privacy';
      if (
        path.includes('refund') ||
        path.includes('cancellation') ||
        hash.includes('refund') ||
        hash.includes('cancellation') ||
        fullUrl.includes('tab=refund')
      ) {
        return 'refunds';
      }
      if (
        path.includes('delete-account') ||
        path.includes('account-deletion') ||
        hash.includes('delete-account') ||
        hash.includes('account-deletion') ||
        fullUrl.includes('tab=delete-account')
      ) {
        return 'delete-account';
      }
      if (path.includes('support') || path.includes('contact') || hash.includes('support') || hash.includes('contact') || fullUrl.includes('tab=support')) {
        return 'support';
      }

      // 2. Admin & Control Room routes
      if (path === '/admin' || hash === 'admin' || fullUrl.includes('tab=admin') || path === '/admin/' || path.startsWith('/admin')) {
        return 'admin';
      }


      // 3. Standard application tabs
      if (hash === 'profile' || path === '/profile' || path === '/profile/' || path.startsWith('/profile') || fullUrl.includes('tab=profile')) {
        return isAdmin ? 'admin' : 'profile';
      }
      if (hash === 'videos' || path === '/videos' || path === '/videos/' || path.startsWith('/videos') || fullUrl.includes('tab=videos')) {
        return 'videos';
      }
      if (
        hash === 'studio' ||
        hash === 'generator' ||
        path === '/studio' ||
        path === '/studio/' ||
        path.startsWith('/studio') ||
        path === '/generator' ||
        path === '/generator/' ||
        path.startsWith('/generator') ||
        fullUrl.includes('tab=studio')
      ) {
        if (!isAdmin) {
          try {
            const sess = localStorage.getItem('reporter_auth_session') || localStorage.getItem('reporter_current_user');
            if (sess) {
              const u = JSON.parse(sess);
              const prof = getSavedChannelProfile();
              const hasName = Boolean(prof?.channelNameHi?.trim() || u?.channelNameHi?.trim());
              const hasUser = Boolean(prof?.username?.trim() || u?.username?.trim());
              const hasSt = Boolean((prof as any)?.state?.trim() || u?.state?.trim());
              const hasDist = Boolean(prof?.district?.trim() || u?.district?.trim());
              const logo = prof?.channelLogoPngUrl || prof?.channelLogoUrl || u?.channelLogoUrl || '';
              const hasLogo = Boolean(logo && !logo.includes('ai_news_maker_logo'));
              if (!hasName || !hasUser || !hasSt || !hasDist || !hasLogo) {
                return 'profile';
              }
            }
          } catch {}
        }
        return 'studio';
      }
      if (hash === 'epaper' || path.startsWith('/epaper')) {
        return 'studio';
      }
      if (hash === 'newsroom' || hash === 'drafts' || path === '/newsroom' || path === '/newsroom/' || path.startsWith('/newsroom') || fullUrl.includes('tab=newsroom')) {
        return 'newsroom';
      }

      const isKnownRootOrQuery =
        path === '/' ||
        path === '' ||
        path === '/index.html' ||
        path === '/home' ||
        path.startsWith('/news/') ||
        path.startsWith('/article/') ||
        path.startsWith('/epaper') ||
        path.startsWith('/drafts') ||
        path.startsWith('/export') ||
        path.startsWith('/testing') ||
        fullUrl.includes('article=') ||
        fullUrl.includes('news=') ||
        fullUrl.includes('newsid=') ||
        fullUrl.includes('tab=') ||
        fullUrl.includes('view=');
      if (!isKnownRootOrQuery) {
        return 'not-found';
      }

      // 4. Primary domain directly lands on Home without any hashtag or fragment
      return 'home';
    }
    return 'home';
  });

  const [isTestingUrlActive, setIsTestingUrlActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const path = (window.location.pathname || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    const search = (window.location.search || '').toLowerCase();
    return path.includes('testing') || hash.includes('testing') || search.includes('testing') || search.includes('mode=test');
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [breakingNewsAlerts, setBreakingNewsAlerts] = useState<Array<{
    id: string;
    title: string;
    summary?: string;
    sourceChannel?: string;
    category?: string;
    imageUrl?: string;
    publishedTime?: string;
    fullPost?: NewsFeedPost;
  }>>([]);
  const [activeBreakingIndex, setActiveBreakingIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const currentTabRef = useRef<AppTab>(currentTab);
  const isAdminUserRef = useRef<boolean>(false);
  const isTaskOverlayOpenRef = useRef<boolean>(false);
  const loginGraceUntilRef = useRef<number>(Date.now() + 12000);

  const canShowBreakingPopupOnHome = (): boolean => {
    if (currentTabRef.current !== 'home' && currentTabRef.current !== 'videos') return false;
    if (isAdminUserRef.current) return false;
    if (isTaskOverlayOpenRef.current) return false;
    if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
      return false;
    }
    return true;
  };

  const breakingNewsAlert = breakingNewsAlerts.length > 0
    ? (breakingNewsAlerts[activeBreakingIndex] || breakingNewsAlerts[0])
    : null;

  const setBreakingNewsAlert = (alert: any) => {
    if (!alert) {
      setBreakingNewsAlerts([]);
      setActiveBreakingIndex(0);
    } else if (!canShowBreakingPopupOnHome()) {
      return;
    } else if (Array.isArray(alert)) {
      setBreakingNewsAlerts(alert.filter((it: any) => isFreshBreakingNews(it)));
      setActiveBreakingIndex(0);
    } else {
      if (isFreshBreakingNews(alert)) {
        setBreakingNewsAlerts([alert]);
        setActiveBreakingIndex(0);
      }
    }
  };

  useEffect(() => {
    const handleBreakingAlertEvent = (e: any) => {
      if (currentTabRef.current === 'studio' || currentTabRef.current === 'generator') {
        return;
      }
      if (e?.detail) {
        setBreakingNewsAlert(e.detail);
      }
    };
    window.addEventListener('ai_news_breaking_alert_triggered', handleBreakingAlertEvent);
    return () => window.removeEventListener('ai_news_breaking_alert_triggered', handleBreakingAlertEvent);
  }, []);
  const isStudio = currentTab === 'studio' || currentTab === 'generator';

  const isGraphicDownloadedRef = useRef<boolean>(true);
  const studioModeRef = useRef<'graphic' | 'video' | 'epaper'>('graphic');
  const hasUnsavedGraphicRef = useRef<boolean>(false);
  const [isUnsavedDraftExitModalOpen, setIsUnsavedDraftExitModalOpen] = useState(false);

  // Global Master Admin Development Mode State (Web, Mobile & Android Viewers)
  const [devModeOverlay, setDevModeOverlay] = useState<{
    enabled: boolean;
    durationMinutes: number;
    endsAt: number;
    headline: string;
    tagline: string;
  }>({ enabled: false, durationMinutes: 30, endsAt: 0, headline: '', tagline: '' });
  const [devModeNowTick, setDevModeNowTick] = useState(Date.now());
  const [devNotifyPhone, setDevNotifyPhone] = useState('');
  const [devNotifySubmitted, setDevNotifySubmitted] = useState(false);
  const [devNotifyMessage, setDevNotifyMessage] = useState('');

  useEffect(() => {
    let active = true;
    const syncDevMode = () => {
      fetch(getApiUrl('/api/development-mode'), { cache: 'no-cache' })
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.success && d.developmentMode) {
            setDevModeOverlay({
              enabled: Boolean(d.developmentMode.enabled),
              durationMinutes: d.developmentMode.durationMinutes || 30,
              endsAt: d.developmentMode.endsAt || 0,
              headline: d.developmentMode.headline || 'ऐप और वेबसाइट अभी डेवलपमेंट मोड पर है',
              tagline: d.developmentMode.tagline || '',
            });
          }
        })
        .catch(() => {});
    };
    syncDevMode();
    const poll = setInterval(syncDevMode, 30000);
    const onCustom = (e: any) => {
      if (e?.detail) {
        setDevModeOverlay({
          enabled: Boolean(e.detail.enabled),
          durationMinutes: e.detail.durationMinutes || 30,
          endsAt: e.detail.endsAt || 0,
          headline: e.detail.headline || 'ऐप और वेबसाइट अभी डेवलपमेंट मोड पर है',
          tagline: e.detail.tagline || '',
        });
      }
    };
    window.addEventListener('ai_news_dev_mode_updated', onCustom);
    return () => {
      active = false;
      clearInterval(poll);
      window.removeEventListener('ai_news_dev_mode_updated', onCustom);
    };
  }, []);

  useEffect(() => {
    if (!devModeOverlay.enabled) return;
    const t = setInterval(() => setDevModeNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [devModeOverlay.enabled]);
  const [pendingNavigationTab, setPendingNavigationTab] = useState<AppTab | null>(null);

  // Navigate to tab cleanly using HTML5 history without visible hashtags or ?fresh= accumulation
  const navigateToTab = useCallback((tab: AppTab) => {
    // Prompt confirmation if exiting graphic studio with undownloaded work
    if (currentTab === 'studio' && studioModeRef.current === 'graphic' && tab !== 'studio' && hasUnsavedGraphicRef.current && !isGraphicDownloadedRef.current) {
      setPendingNavigationTab(tab);
      setIsUnsavedDraftExitModalOpen(true);
      return;
    }

    // 0. Profile Completion Gate: Photo & Video Studio require complete channel profile for non-admin reporters
    if (tab === 'studio' || tab === 'generator') {
      try {
        const sess = localStorage.getItem('reporter_auth_session') || localStorage.getItem('reporter_current_user');
        if (sess) {
          const u = JSON.parse(sess);
          const email = (u?.email || '').toLowerCase().trim();
          const isMaster = email === 'breakingnewswala.com@gmail.com' || email === 'admin.ainewsmaker@gmail.com' || u?.role === 'superadmin';
          if (!isMaster) {
            const prof = getSavedChannelProfile();
            const hasChannelName = Boolean(prof?.channelNameHi?.trim() || u?.channelNameHi?.trim());
            const hasUsername = Boolean(prof?.username?.trim() || u?.username?.trim());
            const hasState = Boolean((prof as any)?.state?.trim() || (prof as any)?.reporterState?.trim() || u?.state?.trim());
            const hasDistrict = Boolean(prof?.district?.trim() || (prof as any)?.reporterDistrict?.trim() || u?.district?.trim() || u?.city?.trim());
            const rawLogo = prof?.channelLogoPngUrl || prof?.channelLogoUrl || u?.channelLogoUrl || '';
            const hasValidLogo = Boolean(
              rawLogo &&
              !rawLogo.includes('ai_news_maker_logo') &&
              !rawLogo.includes('assets/ai_news_maker_logo') &&
              !rawLogo.includes('breaking_news_wala') &&
              !rawLogo.includes('assets/breaking_news_wala')
            );

            if (!hasChannelName || !hasUsername || !hasState || !hasDistrict || !hasValidLogo) {
              setToastMessage('⚠️ कृपया फोटो/वीडियो स्टूडियो का उपयोग करने से पहले अपनी प्रोफ़ाइल (चैनल नाम, राज्य, ज़िला, यूज़रनेम एवं लोगो) पूरी करें!');
              setCurrentTab('profile');
              return;
            }
          }
        }
      } catch {}
    }

    const isCurrentlyBlocked = typeof window !== 'undefined' && (() => {
      try {
        const sess = localStorage.getItem('reporter_auth_session');
        if (sess) {
          const u = JSON.parse(sess);
          const email = (u?.email || '').toLowerCase().trim();
          if (email === 'breakingnewswala.com@gmail.com' || email === 'admin.ainewsmaker@gmail.com') return false;
          return localStorage.getItem(`user_blocked_${email}`) === 'true';
        }
      } catch {}
      return false;
    })();
    if (isCurrentlyBlocked && tab !== 'support' && tab !== 'home' && tab !== 'profile') {
      return;
    }
    const target = tab === ('epaper' as any) ? 'studio' : tab === ('plans' as any) ? 'profile' : tab;
    if (tab === ('epaper' as any)) {
      try {
        const raw = localStorage.getItem('epaper_pending_post');
        if (raw) {
          localStorage.removeItem('epaper_pending_post');
          setPendingEpaperPost(JSON.parse(raw));
        }
      } catch {}
      updateStudioMode('epaper');
    }
    setCurrentTab(target);
    if (tab === ('plans' as any) && typeof document !== 'undefined') {
      setTimeout(() => {
        const plansEl = document.getElementById('plans_section') || document.getElementById('plans');
        if (plansEl) {
          plansEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 150);
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('last_active_tab', target);
      } catch {}
      const cleanPath = target === 'home' ? '/' : `/${target}`;
      const currentPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
      const expectedPath = cleanPath.replace(/\/+$/, '') || '/';
      if (window.history && window.history.pushState) {
        if (currentPath !== expectedPath) {
          window.history.pushState({ tab: target }, '', cleanPath);
        } else if (window.location.pathname !== cleanPath) {
          window.history.replaceState({ tab: target }, '', cleanPath);
        }
      }
      // Strip any lingering hashtag or ?fresh= from the browser address bar
      if (window.location.hash || (window.location.search && window.location.search.includes('fresh='))) {
        const cleanSearch = (window.location.search || '').replace(/[?&]fresh=\d+/, '').replace(/^&/, '?');
        const finalUrl = cleanPath + (cleanSearch === '?' ? '' : cleanSearch);
        window.history.replaceState({ tab: target }, '', finalUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Listen to popstate (browser back/forward) & clean initial URL
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Sanitize any legacy #home or # on initial visit so primary domain stays completely clean
    if (window.location.hash === '#home' || window.location.hash === '#' || window.location.hash === '#/') {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname || '/');
      }
    }
    // Clean up any lingering ?fresh= query param on initial visit
    if (window.location.search && window.location.search.includes('fresh=')) {
      const cleanSearch = window.location.search.replace(/[?&]fresh=\d+/, '').replace(/^&/, '?');
      const cleanPath = (window.location.pathname || '/') + (cleanSearch === '?' ? '' : cleanSearch);
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', cleanPath);
      }
    }

    const handlePopState = () => {
      const path = (window.location.pathname || '').toLowerCase();
      const hash = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/')[0].toLowerCase();
      const search = (window.location.search || '').toLowerCase();
      setIsTestingUrlActive(path.includes('testing') || hash.includes('testing') || search.includes('testing') || search.includes('mode=test'));
      if (path.includes('terms') || hash.includes('terms')) { setCurrentTab('terms'); return; }
      if (path.includes('privacy') || hash.includes('privacy')) { setCurrentTab('privacy'); return; }
      if (path.includes('refund') || path.includes('cancellation') || hash.includes('refund') || hash.includes('cancellation')) { setCurrentTab('refunds'); return; }
      if (path.includes('delete-account') || path.includes('account-deletion') || hash.includes('delete-account')) { setCurrentTab('delete-account'); return; }
      if (path.includes('support') || path.includes('contact') || hash.includes('support')) { setCurrentTab('support'); return; }
      if (path.includes('admin') || hash === 'admin') { setCurrentTab('admin'); return; }
      if (path.includes('profile') || hash === 'profile' || path.includes('plans')) { setCurrentTab('profile'); return; }
      if (path.includes('video') || hash === 'videos') { setCurrentTab('videos'); return; }
      if (path.includes('studio') || hash === 'studio') { setCurrentTab('studio'); return; }
      if (path.includes('newsroom') || hash === 'newsroom') { setCurrentTab('newsroom'); return; }
      const isKnownPopPath =
        path === '/' ||
        path === '' ||
        path === '/index.html' ||
        path === '/home' ||
        path.startsWith('/news/') ||
        path.startsWith('/article/') ||
        path.startsWith('/epaper') ||
        path.startsWith('/drafts') ||
        path.startsWith('/export') ||
        path.startsWith('/testing') ||
        search.includes('article=') ||
        search.includes('news=') ||
        search.includes('newsid=') ||
        search.includes('tab=') ||
        search.includes('view=');
      if (!isKnownPopPath) {
        setCurrentTab('not-found');
        return;
      }
      setCurrentTab('home');
    };

    window.addEventListener('popstate', handlePopState);
    (window as any).setAppTab = (tab: AppTab) => {
      navigateToTab(tab);
    };

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [navigateToTab]);

  const initialPageViewTrackedRef = useRef(false);
  const lastTrackedPathRef = useRef<string>(typeof window !== 'undefined' ? (window.location.pathname || '/') : '/');

  const getChannelBrandingName = (): string => {
    try {
      const prof = getSavedChannelProfile();
      const name = prof?.channelNameHi?.trim() || prof?.channelNameEn?.trim();
      if (name) return name;
    } catch {}
    return 'AI News Maker';
  };

  const getTabMeta = (tab: AppTab): { title: string; description: string; canonical: string } => {
    const base = 'https://www.ainewsmaker.online';
    const channelName = getChannelBrandingName();

    if (tab === 'home') {
      return {
        title: 'AI News Maker - स्मार्ट डिजिटल न्यूज़ स्टूडियो',
        description: 'भारत का नंबर 1 स्मार्ट एआई न्यूज़ स्टूडियो। ब्रेकिंग न्यूज़ ग्राफ़िक्स, वीडियो रील्स और ई-पेपर बनाएं सेकंडों में।',
        canonical: `${base}/`,
      };
    }

    let pageName = 'स्टूडियो';
    let description = '';
    let canonical = `${base}/${tab}`;

    switch (tab) {
      case 'studio':
      case 'generator':
        pageName = 'स्टूडियो';
        description = 'एआई फोटो फ्रेम जनरेटर — 4:5 व 9:16 पोर्ट्रेट फ्रेम, कस्टमाइज़ेबल हेडलाइन, लोगो और स्मार्ट लोकेशन बैज।';
        canonical = `${base}/studio`;
        break;
      case 'videos':
        pageName = 'वीडियो और रील्स';
        description = 'एआई वीडियो न्यूज़ स्टूडियो — प्रोफेशनल वीडियो हेडलाइंस, लोअर-थर्ड्स, ब्रेकिंग न्यूज़ वीडियो रील्स और ऑडियो मिक्सर।';
        canonical = `${base}/videos`;
        break;
      case 'newsroom':
        pageName = 'न्यूज़ रूम';
        description = 'लाइव डिजिटल न्यूज़ रूम — प्रमाणित संपादकीय समाचार, ताज़ा सुर्खियाँ और मल्टी-सोर्स आरएसएस फ़ीड।';
        canonical = `${base}/newsroom`;
        break;
      case 'epaper':
        pageName = 'ई-पेपर';
        description = 'डिजिटल ई-पेपर न्यूज़ डेस्क — समाचार पत्र शैली में तैयार करें डिजिटल ई-पेपर पेज।';
        canonical = `${base}/epaper`;
        break;
      case 'admin':
        pageName = 'एडमिन पैनल';
        description = 'मास्टर एडमिन कंट्रोल पैनल — टेम्प्लेट, फ्रेम मॉडरेशन और चैनल प्रबंधन।';
        canonical = `${base}/admin`;
        break;
      case 'profile':
        pageName = 'प्रोफ़ाइल';
        description = 'एआई न्यूज़ मेकर सब्सक्रिप्शन प्लांस, कॉइन्स वॉलेट और रिपोर्टर प्रोफ़ाइल सेटिंग्स।';
        canonical = `${base}/profile`;
        break;
      case 'terms':
        pageName = 'नियम एवं शर्तें';
        description = 'एआई न्यूज़ मेकर नियम और शर्तें — आधिकारिक सेवा दिशा-निर्देश और उपयोग नीति।';
        canonical = `${base}/terms`;
        break;
      case 'privacy':
        pageName = 'गोपनीयता नीति';
        description = 'एआई न्यूज़ मेकर गोपनीयता नीति — यूज़र डेटा सुरक्षा व गोपनीयता संरक्षण मानक।';
        canonical = `${base}/privacy`;
        break;
      case 'refunds':
        pageName = 'Refund Policy';
        description = 'रिफंड व रद्दीकरण नीति — डिजिटल कॉइन्स व पैकेज खरीद रद्दीकरण दिशा-निर्देश।';
        canonical = `${base}/refunds`;
        break;
      case 'support':
        pageName = 'Support';
        description = 'ग्राहक सहायता व संपर्क — एआई न्यूज़ मेकर हेल्पडेस्क, व्हाट्सएप सपोर्ट +91 9669802408।';
        canonical = `${base}/support`;
        break;
      case 'delete-account':
        pageName = 'Account Deletion';
        description = 'खाता हटाने का अनुरोध — एआई न्यूज़ मेकर डेटा सुरक्षा व अकाउंट डिलीशन प्रक्रिया।';
        canonical = `${base}/delete-account`;
        break;
      default:
        return {
          title: 'AI News Maker - स्मार्ट डिजिटल न्यूज़ स्टूडियो',
          description: 'भारत का नंबर 1 स्मार्ट एआई न्यूज़ स्टूडियो। ब्रेकिंग न्यूज़ ग्राफ़िक्स, वीडियो रील्स और ई-पेपर बनाएं सेकंडों में।',
          canonical: `${base}/`,
        };
    }

    return {
      title: `${pageName} - AI News Maker`,
      description,
      canonical,
    };
  };

  const applyPageMeta = (tab: AppTab) => {
    if (typeof document === 'undefined') return;
    const meta = getTabMeta(tab);
    document.title = meta.title;

    // Update meta description
    let descTag = document.querySelector('meta[name="description"]');
    if (!descTag) {
      descTag = document.createElement('meta');
      descTag.setAttribute('name', 'description');
      document.head.appendChild(descTag);
    }
    descTag.setAttribute('content', meta.description);

    // Update canonical link
    let canLink = document.querySelector('link[rel="canonical"]');
    if (!canLink) {
      canLink = document.createElement('link');
      canLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canLink);
    }
    canLink.setAttribute('href', meta.canonical);

    // Update OpenGraph tags
    const updateOg = (prop: string, val: string) => {
      let og = document.querySelector(`meta[property="${prop}"]`);
      if (!og) {
        og = document.createElement('meta');
        og.setAttribute('property', prop);
        document.head.appendChild(og);
      }
      og.setAttribute('content', val);
    };
    updateOg('og:title', meta.title);
    updateOg('og:description', meta.description);
    updateOg('og:url', meta.canonical);
    updateOg('og:image:width', '1200');
    updateOg('og:image:height', '630');
    updateOg('og:image:alt', meta.title);

    // Update Twitter card tags
    const updateTw = (name: string, val: string) => {
      let tw = document.querySelector(`meta[name="${name}"]`);
      if (!tw) {
        tw = document.createElement('meta');
        tw.setAttribute('name', name);
        document.head.appendChild(tw);
      }
      tw.setAttribute('content', val);
    };
    updateTw('twitter:title', meta.title);
    updateTw('twitter:description', meta.description);
    updateTw('twitter:image:alt', meta.title);

    // Update BreadcrumbList structured data for non-home routes
    let breadcrumbScript = document.getElementById('route-breadcrumb-schema');
    if (tab !== 'home') {
      if (!breadcrumbScript) {
        breadcrumbScript = document.createElement('script');
        breadcrumbScript.id = 'route-breadcrumb-schema';
        breadcrumbScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(breadcrumbScript);
      }
      breadcrumbScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'होम (Home)',
            item: 'https://www.ainewsmaker.online/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: meta.title.split('-')[0].split('/')[0].split('—')[0].trim(),
            item: meta.canonical,
          },
        ],
      });
    } else if (breadcrumbScript) {
      breadcrumbScript.remove();
    }
  };

  // Dynamic document title, meta tags & SPA Google Analytics 4 / GTM tracking without duplicates
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    (window as any).__AI_NEWS_ACTIVE_TAB = currentTab;
    (window as any).__ai_news_active_tab = currentTab;
    applyPageMeta(currentTab);

    const currentPath = window.location.pathname || '/';
    const currentMeta = getTabMeta(currentTab);

    // Skip the initial mount to prevent duplicate page views, as gtag('config') and GTM container handle initial load
    if (!initialPageViewTrackedRef.current) {
      initialPageViewTrackedRef.current = true;
      lastTrackedPathRef.current = currentPath;
      return;
    }

    // Only fire page_view event on actual internal SPA route changes (strictly zero PII)
    if (currentPath !== lastTrackedPathRef.current) {
      lastTrackedPathRef.current = currentPath;
      trackSpaPageView(currentMeta.title, currentPath);
    }

    // Lightweight non-PII live presence heartbeat for Master Admin Real-Time Analytics
    try {
      let sid = sessionStorage.getItem('ai_news_rt_sid');
      if (!sid) {
        sid = `s_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
        sessionStorage.setItem('ai_news_rt_sid', sid);
      }
      fetch(getApiUrl('/api/analytics/heartbeat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid, page: currentPath || '/', referrer: document.referrer || '' }),
      }).catch(() => {});
    } catch {}
  }, [currentTab]);

  // News feed posts state: starts empty; authoritative state is populated only by server verification
  // P0 Invariant: Never render stale localStorage cache or dummy seeds before server confirmation
  const [posts, setPosts] = useState<NewsFeedPost[]>([]);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('loading');

  const [isSyncingNews, setIsSyncingNews] = useState(false);

  // Sync news posts with server authoritative database (/api/news-posts)
  const fetchLiveNews = async () => {
    setIsSyncingNews(true);
    let loaded = false;

    // Migrate any legacy local approvals safely to the server
    syncAndMigrateLocalApprovals().catch(() => {});

    const getDeletedIds = async (): Promise<Set<string>> => {
      const ids = new Set<string>();
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('app_deleted_news_ids_v1') : null;
        if (raw) {
          const list = JSON.parse(raw);
          if (Array.isArray(list)) list.forEach((id: string) => ids.add(id));
        }
      } catch {}
      try {
        const baseUrl = getApiBaseUrl();
        const res = await fetch(`${baseUrl}/api/deleted-news-ids?_t=${Date.now()}`, { cache: 'no-cache' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.deletedIds)) {
            data.deletedIds.forEach((id: string) => ids.add(id));
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem('app_deleted_news_ids_v1', JSON.stringify(Array.from(ids)));
            }
          }
        }
      } catch {}
      return ids;
    };
    const deletedIds = await getDeletedIds();

    // 1. Fetch backend API (/api/news-posts) to sync live RSS, Web Links & Raw News posts
    try {
      const baseUrl = getApiBaseUrl();
      let isAdmin = false;
      let token = '';
      try {
        const rawUser = typeof localStorage !== 'undefined' ? localStorage.getItem('reporter_auth_session') : null;
        if (rawUser) {
          const u = JSON.parse(rawUser);
          const cleanEmail = (u?.email || '').toLowerCase().trim();
          isAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com' || cleanEmail === 'breakingnewswala.com@gmail.com' || cleanEmail === 'breakingnewsvala.com@gmail.com' || u.role === 'admin' || u.role === 'superadmin';
        }
        token = await ensureAuthToken().catch(() => '');
      } catch {}
      const roleParam = isAdmin ? '&role=admin&includePending=true' : '';
      const reqHeaders: Record<string, string> = {
        ...getAuthHeaders(),
      };
      if (token) {
        reqHeaders['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${baseUrl}/api/news-posts?_t=${Date.now()}${roleParam}`, {
        headers: reqHeaders,
        cache: 'no-cache',
      });
      if (res.ok) {
        const data = await res.json();
        const apiPosts = Array.isArray(data) ? data : (data?.posts || []);
        if (Array.isArray(apiPosts)) {
          const cleanApi = apiPosts.filter((p: NewsFeedPost) => p && p.id !== 'news_1793391037097' && !deletedIds.has(p.id) && !String(p.id).startsWith('live-post-'));
          if (cleanApi.length > 0) {
            cleanApi.sort((a: NewsFeedPost, b: NewsFeedPost) => {
              const timeA = typeof a.timestamp === 'number' ? a.timestamp : new Date(a.timestamp || 0).getTime();
              const timeB = typeof b.timestamp === 'number' ? b.timestamp : new Date(b.timestamp || 0).getTime();
              if ((timeB || 0) !== (timeA || 0)) {
                return (timeB || 0) - (timeA || 0);
              }
              return String(b.id).localeCompare(String(a.id));
            });
            if (isInitialNewsLoadRef.current) {
              seenNewsIdsRef.current = new Set(cleanApi.map((p: any) => String(p.id)));
              isInitialNewsLoadRef.current = false;
            } else {
              const newItems = cleanApi.filter((p: any) => !seenNewsIdsRef.current.has(String(p.id)));
              if (newItems.length > 0) {
                const suppressPopupOutsideHomeOrVideos =
                  (currentTabRef.current !== 'home' && currentTabRef.current !== 'videos') ||
                  isTaskOverlayOpenRef.current ||
                  (typeof document !== 'undefined' && Boolean(document.querySelector('[role="dialog"]')));
                newItems.forEach((p: any) => {
                  seenNewsIdsRef.current.add(String(p.id));
                  if (!suppressPopupOutsideHomeOrVideos) {
                    addNotification({
                      id: `approved_news_${p.id}`,
                      title: p.breaking ? '🚨 ब्रेकिंग न्यूज़' : '📰 ताज़ा खबर',
                      message: p.title || p.summary || 'नया समाचार अपडेट',
                      imageUrl: p.manualThumbnailUrl || p.imageUrl || p.image || p.thumbnailUrl || '',
                      newsId: String(p.id),
                      postId: String(p.id),
                      time: 'अभी-अभी',
                      type: 'news',
                      linkTab: 'home',
                    });
                  }
                });
                const freshBreakingItems = newItems.filter((p: any) => {
                  const isBreaking = Boolean(p.breaking || p.isBreaking || p.type === 'breaking' || p.category === 'ब्रेकिंग न्यूज़');
                  return isBreaking && isFreshBreakingNews(p);
                });
                if (canShowBreakingPopupOnHome()) {
                  if (freshBreakingItems.length > 0) {
                    playBreakingNewsAlertSound();
                    const alerts = freshBreakingItems.map((breakingItem: any) => ({
                      id: String(breakingItem.id),
                      title: breakingItem.title,
                      summary: breakingItem.summary || breakingItem.description || breakingItem.content || '',
                      sourceChannel: breakingItem.sourceChannel || breakingItem.channelName || breakingItem.source || 'लाइव डेस्क',
                      category: breakingItem.category || 'ब्रेकिंग न्यूज़',
                      imageUrl: breakingItem.imageUrl || breakingItem.image || breakingItem.thumbnailUrl || '',
                      publishedTime: breakingItem.publishedTime || breakingItem.time || 'अभी-अभी',
                      fullPost: breakingItem,
                    }));
                    setBreakingNewsAlerts(alerts);
                    setActiveBreakingIndex(0);
                    setToastMessage(alerts.length > 1 ? `🚨 ${alerts.length} नई ब्रेकिंग न्यूज़ प्रकाशित हुईं!` : '🚨 नई ब्रेकिंग न्यूज़ प्रकाशित हुई!');
                  } else {
                    playNormalNotificationSound();
                    setToastMessage('📰 नई खबर स्वीकृत और होम फ़ीड में जोड़ी गई!');
                  }
                  if (typeof navigator !== 'undefined' && navigator.vibrate) {
                    try { navigator.vibrate([120, 60, 120]); } catch {}
                  }
                } else {
                  // On Studio, Profile, Newsroom, or inside dialogs: play sound only, no visual popup
                  if (freshBreakingItems.length > 0) {
                    playBreakingNewsAlertSound();
                  } else {
                    playNormalNotificationSound();
                  }
                }
              }
            }
            setPosts(cleanApi);
            setFeedStatus('verified');
            try {
              localStorage.setItem('app_news_posts_v2', JSON.stringify(cleanApi));
            } catch {}
            loaded = true;
          } else {
            // Authoritative Zero-News: When API successfully returns 0 posts, empty the feed and do not resurrect old cached news
            setPosts([]);
            setFeedStatus('empty');
            try {
              localStorage.removeItem('app_news_posts_v2');
            } catch {}
            seenNewsIdsRef.current = new Set();
            isInitialNewsLoadRef.current = false;
            loaded = true;
          }
        }
      } else {
        // P0 Invariant: Do NOT treat API failure as zero-news success; preserve already loaded posts if present
        if (!loaded) {
          setPosts((prev) => (prev && prev.length > 0 ? prev : []));
          setFeedStatus((prev) => (prev === 'verified' ? 'verified' : 'error'));
        }
      }
    } catch (err) {
      console.warn('Authoritative backend news fetch failed:', err);
      // P0 Invariant: Network failure preserves already loaded posts if present without wipe
      if (!loaded) {
        setPosts((prev) => (prev && prev.length > 0 ? prev : []));
        setFeedStatus((prev) => (prev === 'verified' ? 'verified' : 'error'));
      }
    }

    // Direct client fallback from Firebase Cloud Storage and static files removed:
    // Backend API (/api/news-posts) is the single authoritative source. Deleted news never resurrects.
    setIsSyncingNews(false);
  };

  const isFetchingNewsRef = useRef(false);
  const seenNewsIdsRef = useRef<Set<string>>(new Set());
  const isInitialNewsLoadRef = useRef(true);

  useEffect(() => {
    fetchLiveNews();
    // Controlled background auto-refresh every 3 minutes (180,000ms) when tab is active and visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isFetchingNewsRef.current) return;
      isFetchingNewsRef.current = true;
      fetchLiveNews().finally(() => {
        isFetchingNewsRef.current = false;
      });
    }, 180000);
    const handleNewsApproved = () => {
      fetchLiveNews();
    };
    window.addEventListener('ai_news_approved', handleNewsApproved);
    window.addEventListener('ai_news_feed_refresh_needed', handleNewsApproved);
    return () => {
      clearInterval(interval);
      window.removeEventListener('ai_news_approved', handleNewsApproved);
      window.removeEventListener('ai_news_feed_refresh_needed', handleNewsApproved);
    };
  }, []);

  const syncPostsToServer = (updatedPosts: NewsFeedPost[]) => {
    // Authoritative backend API sync (Firebase dual-write removed to prevent divergence)
    try {
      const baseUrl = getApiBaseUrl();
      fetch(`${baseUrl}/api/news-posts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(updatedPosts),
      }).catch((err) => console.warn('Sync to backend API failed:', err));
    } catch {}
  };

  const [videos, setVideos] = useState<VideoFeedItem[]>(() => {
    try {
      const isDummyVideo = (v: any) => {
        if (!v || !v.id) return true;
        const id = String(v.id);
        if (['vid-1', 'vid-2', 'vid-3', 'vid-4', 'vid-5'].includes(id)) return true;
        if (id.startsWith('demo-') || id.startsWith('sample-') || id.startsWith('dummy-')) return true;
        if (v.videoUrl && typeof v.videoUrl === 'string' && (v.videoUrl.includes('mov_bbb.mp4') || v.videoUrl.includes('sample-videos') || v.videoUrl.includes('commondatastorage.googleapis.com/gtv-videos-bucket'))) return true;
        if (v.title && (v.title.includes('विशेष ग्राउंड रिपोर्ट') || v.title.includes('सामान्य User को यह Button') || v.title.includes('दिवाली से पहले HERO'))) return true;
        return false;
      };

      const saved = localStorage.getItem('app_admin_videos');
      const deletedRaw = localStorage.getItem('app_deleted_video_ids');
      const deletedSet = new Set(deletedRaw ? JSON.parse(deletedRaw) : []);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed.filter((v: any) => !deletedSet.has(v.id) && !isDummyVideo(v));
          return clean;
        }
      }
    } catch {}
    return INITIAL_VIDEOS;
  });

  // Real-time video sync with server + 4-day auto-purge filter
  const fetchLiveVideos = async () => {
    try {
      const isDummyVideo = (v: any) => {
        if (!v || !v.id) return true;
        const id = String(v.id);
        if (['vid-1', 'vid-2', 'vid-3', 'vid-4', 'vid-5'].includes(id)) return true;
        if (id.startsWith('demo-') || id.startsWith('sample-') || id.startsWith('dummy-')) return true;
        if (v.videoUrl && typeof v.videoUrl === 'string' && (v.videoUrl.includes('mov_bbb.mp4') || v.videoUrl.includes('sample-videos') || v.videoUrl.includes('commondatastorage.googleapis.com/gtv-videos-bucket'))) return true;
        if (v.title && (v.title.includes('विशेष ग्राउंड रिपोर्ट') || v.title.includes('सामान्य User को यह Button') || v.title.includes('दिवाली से पहले HERO'))) return true;
        return false;
      };

      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/api/videos?_t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.videos)) {
          const deletedRaw = localStorage.getItem('app_deleted_video_ids');
          const deletedSet = new Set(deletedRaw ? JSON.parse(deletedRaw) : []);
          const cleanList = data.videos.filter((v: any) => !deletedSet.has(v.id) && !isDummyVideo(v));
          if (isInitialVideosLoadRef.current) {
            seenVideoIdsRef.current = new Set(cleanList.map((v: any) => String(v.id)));
            isInitialVideosLoadRef.current = false;
          } else {
            const newVids = cleanList.filter((v: any) => !seenVideoIdsRef.current.has(String(v.id)));
            if (newVids.length > 0) {
              newVids.forEach((v: any) => {
                seenVideoIdsRef.current.add(String(v.id));
                addNotification({
                  id: `video_${v.id}`,
                  title: `🎬 नया वीडियो: ${v.title}`,
                  message: v.caption || v.title,
                  time: 'अभी-अभी',
                  type: 'video',
                  linkTab: 'videos',
                });
              });
              playVideoFeedNotificationSound();
              if (typeof navigator !== 'undefined' && navigator.vibrate) {
                try { navigator.vibrate(80); } catch {}
              }
              setToastMessage('🎬 नया वीडियो फ़ीड में जारी हुआ!');
            }
          }
          setVideos(cleanList);
          try {
            localStorage.setItem('app_admin_videos', JSON.stringify(cleanList));
          } catch {}
        }
      }
    } catch (err) {
      console.warn('Real-time videos sync failed:', err);
    }
  };

  const isFetchingVideosRef = useRef(false);
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  const isInitialVideosLoadRef = useRef(true);

  useEffect(() => {
    fetchLiveVideos();
    // Controlled background auto-refresh every 3 minutes (180,000ms) when tab is active and visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (currentTab !== 'videos') return;
      if (isFetchingVideosRef.current) return;
      isFetchingVideosRef.current = true;
      fetchLiveVideos().finally(() => {
        isFetchingVideosRef.current = false;
      });
    }, 180000);
    const handleVideoEvent = () => {
      fetchLiveVideos();
    };
    window.addEventListener('ai_video_uploaded', handleVideoEvent);
    window.addEventListener('ai_video_feed_refresh_needed', handleVideoEvent);
    return () => {
      clearInterval(interval);
      window.removeEventListener('ai_video_uploaded', handleVideoEvent);
      window.removeEventListener('ai_video_feed_refresh_needed', handleVideoEvent);
    };
  }, []);
  const [categories, setCategories] = useState(INITIAL_CATEGORIES);

  // Mobile AudioContext unlock listener on first user interaction
  useEffect(() => {
    const handleUserInteraction = () => {
      unlockAudioPlayback();
    };
    window.addEventListener('click', handleUserInteraction, { passive: true, once: true });
    window.addEventListener('touchstart', handleUserInteraction, { passive: true, once: true });
    window.addEventListener('pointerdown', handleUserInteraction, { passive: true, once: true });
    return () => {
      window.removeEventListener('click', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
      window.removeEventListener('pointerdown', handleUserInteraction);
    };
  }, []);

  const [showSoundNoticeBanner, setShowSoundNoticeBanner] = useState<boolean>(() => !isSoundNoticeDismissed());

  const handleEnableSound = () => {
    unlockAudioPlayback();
    playNormalNotificationSound();
    dismissSoundNotice();
    setShowSoundNoticeBanner(false);
  };

  const handleDismissSoundNotice = () => {
    dismissSoundNotice();
    setShowSoundNoticeBanner(false);
  };

  // Authentication checking state - guarantees clean branded loading screen while verifying session
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const explicitLogout = localStorage.getItem('user_explicitly_logged_out');
      if (explicitLogout === 'true') return false;
      const saved = localStorage.getItem('reporter_auth_session');
      if (saved) return false;
      return true;
    } catch {
      return false;
    }
  });

  // Authentication session - loads from localStorage, Android native bridge, or defaults to Master Admin (breakingnewswala.com@gmail.com)
  const [currentUser, setCurrentUser] = useState<ReporterUser | null>(() => {
    try {
      const explicitLogout = localStorage.getItem('user_explicitly_logged_out');
      const saved = localStorage.getItem('reporter_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.email || parsed.username || parsed.userId)) {
          const cleanEmail = (parsed.email || '').toLowerCase().trim();
          const isAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com' || cleanEmail === 'breakingnewswala.com@gmail.com' || cleanEmail === 'breakingnewsvala.com@gmail.com' || parsed.role === 'admin' || parsed.role === 'superadmin';
          if (isAdmin) {
            parsed.role = 'superadmin';
            try {
              localStorage.removeItem('user_explicitly_logged_out');
              localStorage.removeItem('show_auth_welcome_screen');
              localStorage.setItem(`onboarding_completed_${cleanEmail}`, 'true');
              localStorage.setItem('is_onboarding_completed', 'true');
            } catch {}
            return parsed;
          }
          if (explicitLogout !== 'true') {
            return parsed;
          }
        }
      }
      if (explicitLogout === 'true') {
        return null;
      }
      if ((window as any).AndroidBridge?.getUserSession) {
        const raw = (window as any).AndroidBridge.getUserSession();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.email || parsed.username)) return parsed;
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    loginGraceUntilRef.current = Date.now() + 12000;
  }, [currentUser?.email]);

  const hydrateCloudUserProfile = async (cleanEmail: string) => {
    if (!cleanEmail) return;
    import('./lib/draftsManager').then(({ syncDraftsFromCloud }) => syncDraftsFromCloud(cleanEmail)).catch(() => {});
    import('./lib/userFavoritesManager').then(({ fetchUserFavorites }) => fetchUserFavorites(cleanEmail)).catch(() => {});
    try {
      const fcmToken = (window as any).AndroidBridge?.getFcmToken?.();
      if (fcmToken && typeof fcmToken === 'string' && fcmToken.length >= 16) {
        fetch(getApiUrl('/api/notifications/register-fcm'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
          body: JSON.stringify({ token: fcmToken, email: cleanEmail, platform: 'android' }),
        }).catch(() => {});
      }
    } catch {}
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(getApiUrl(`/api/user-profile?email=${encodeURIComponent(cleanEmail)}`), { headers });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && data?.profile) {
          const cloudP = data.profile;
          localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(cloudP));
          localStorage.setItem('user_channel_profile', JSON.stringify(cloudP));
          setCurrentUser((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              district: cloudP.district || cloudP.location || prev.district,
              state: cloudP.state || prev.state,
              channelName: cloudP.channelNameHi || prev.channelName,
              channelLogoUrl: cloudP.channelLogoUrl || prev.channelLogoUrl,
              channelWebsite: cloudP.websiteUrl || prev.channelWebsite,
              mobileNumber: cloudP.mobileNumber || prev.mobileNumber,
            };
          });
          window.dispatchEvent(new CustomEvent('channel_profile_updated', { detail: cloudP }));
        }
      }
    } catch {}
  };

  // Enterprise Firebase Auth listener for background session re-validation
  useEffect(() => {
    let isMounted = true;
    const initialExplicitLogout = localStorage.getItem('user_explicitly_logged_out');
    const initialRedirectPending = (() => {
      try {
        return Boolean(
          sessionStorage.getItem('google_login_redirect_pending') ||
          localStorage.getItem('google_login_redirect_pending')
        );
      } catch {
        return false;
      }
    })();
    if (initialExplicitLogout === 'true' && !initialRedirectPending) {
      setIsAuthChecking(false);
    }

    import('./lib/firebaseConfig').then(({ auth }) => {
      import('firebase/auth').then(({ onAuthStateChanged }) => {
        const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
          if (!isMounted) return;
          if (fbUser) {
            const explicitOut = localStorage.getItem('user_explicitly_logged_out');
            const redirectPendingNow = (() => {
              try {
                return Boolean(
                  sessionStorage.getItem('google_login_redirect_pending') ||
                  localStorage.getItem('google_login_redirect_pending')
                );
              } catch {
                return false;
              }
            })();
            if (explicitOut === 'true' && !redirectPendingNow) {
              setIsAuthChecking(false);
              return;
            }
            try {
              const idToken = await fbUser.getIdToken();
              const res = await fetch(getApiUrl('/api/auth/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken, email: fbUser.email, uid: fbUser.uid }),
              });
              if (res.ok) {
                const data = await res.json();
                if (data.user && isMounted) {
                  const verifiedUser = data.user;
                  setCurrentUser(verifiedUser);
                  localStorage.setItem('reporter_auth_session', JSON.stringify(verifiedUser));
                  localStorage.removeItem('user_explicitly_logged_out');
                  if (data.token) {
                    localStorage.setItem('reporter_auth_token', data.token);
                    localStorage.setItem('auth_token', data.token);
                    setAuthToken(data.token);
                  }
                  const localCompleted =
                    localStorage.getItem('is_onboarding_completed') === 'true' ||
                    (verifiedUser.email && localStorage.getItem(`onboarding_completed_${verifiedUser.email.toLowerCase().trim()}`) === 'true');
                  let localProfileComplete = false;
                  try {
                    const pKey = verifiedUser.email ? `user_profile_${verifiedUser.email.toLowerCase().trim()}` : '';
                    const pRaw = (pKey && localStorage.getItem(pKey)) || localStorage.getItem('user_channel_profile');
                    if (pRaw) {
                      const pParsed = JSON.parse(pRaw);
                      localProfileComplete = Boolean(pParsed?.isProfileComplete);
                    }
                  } catch {}

                  if (data.isProfileComplete || (localCompleted && localProfileComplete)) {
                    setIsOnboardingCompleted(true);
                    setShowAuthWelcomeScreen(false);
                    localStorage.removeItem('show_auth_welcome_screen');
                    localStorage.removeItem('auth_current_step');
                    try {
                      sessionStorage.removeItem('google_login_redirect_pending');
                      localStorage.removeItem('google_login_redirect_pending');
                    } catch {}
                    localStorage.setItem('is_onboarding_completed', 'true');
                    if (verifiedUser.email) {
                      localStorage.setItem(`onboarding_completed_${verifiedUser.email.toLowerCase().trim()}`, 'true');
                      hydrateCloudUserProfile(verifiedUser.email.toLowerCase().trim());
                    }
                    navigateToTab('home');
                  } else {
                    setIsOnboardingCompleted(false);
                    localStorage.removeItem('is_onboarding_completed');
                    localStorage.setItem('auth_current_step', '2');
                  }
                }
              }
            } catch (e) {
              console.warn('[Firebase Auth state check error]', e);
            }
          }
          if (isMounted) setIsAuthChecking(false);
        });

        return () => {
          unsubscribe();
        };
      });
    }).catch(() => {
      if (isMounted) setIsAuthChecking(false);
    });

    const fallbackTimeout = setTimeout(() => {
      if (isMounted) setIsAuthChecking(false);
    }, 2000);

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimeout);
    };
  }, []);

  useEffect(() => {
    fetchLiveNews();
    ensureAuthToken().catch(() => {});
    ensureAuthToken().then((t) => {
      if (t && currentUser && isUserAdmin(currentUser)) {
        try {
          window.dispatchEvent(new CustomEvent('ai_news_admin_auth_success', { detail: { token: t, user: currentUser } }));
        } catch {}
      }
    }).catch(() => {});
    const cleanEmail = (currentUser?.email || '').toLowerCase().trim();
    if (cleanEmail) {
      hydrateCloudUserProfile(cleanEmail);
    }
    // Routine mount/refresh must NEVER automatically open the Login Modal (Strict Rule A, B)
  }, [currentUser?.role, currentUser?.email]);

  // Register Android FCM token for Master Admin & handle notification deep links (?openVipChat=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFcm = (tok: string) => {
      if (!tok || typeof tok !== 'string' || tok.length < 16 || !currentUser?.email) return;
      fetch(getApiUrl('/api/notifications/register-fcm'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ token: tok, email: currentUser.email, platform: 'android' }),
      }).catch(() => {});
    };
    (window as any).onAndroidFcmToken = syncFcm;
    try {
      const cachedFcm = (window as any).AndroidBridge?.getFcmToken?.();
      if (cachedFcm) syncFcm(cachedFcm);
    } catch {}

    try {
      const params = new URLSearchParams(window.location.search || '');
      const openVipChat = params.get('openVipChat');
      if (openVipChat && isUserAdmin(currentUser)) {
        try {
          sessionStorage.setItem('pending_vip_support_conv', openVipChat);
        } catch {}
        params.delete('openVipChat');
        const nextQs = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash || ''}`);
        setCurrentTab('newsroom');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('ai_news_open_vip_support_chat', { detail: { conversationId: openVipChat } }));
        }, 250);
      }
    } catch {}

    try {
      const params = new URLSearchParams(window.location.search || '');
      const planParam = params.get('plan');
      if (planParam && ['basic', 'advanced', 'advance', 'professional', 'pro', 'ultra', 'vip', 'vip_desk', 'trial'].includes(planParam.toLowerCase())) {
        setCurrentTab('profile');
        if (planParam.toLowerCase() !== 'trial') {
          setTimeout(() => {
            setShowPackagePurchaseModal(true);
          }, 200);
        }
        params.delete('plan');
        const nextQs = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash || ''}`);
      }
    } catch {}
  }, [currentUser?.email, currentUser?.role]);

  // Verify returning Cashfree redirect checkouts (?cf_order_id=...) cleanly across Web and Android WebView
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search || '');
    const cfOrderId = params.get('cf_order_id') || params.get('order_id');
    if (!cfOrderId) return;

    const cleanOrderId = cfOrderId.trim();
    if (!cleanOrderId) return;

    const cleanParamsUrl = () => {
      try {
        params.delete('cf_order_id');
        params.delete('order_id');
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}`;
        window.history.replaceState(null, '', nextUrl);
      } catch {}
    };

    const targetEmail = (
      currentUser?.email ||
      localStorage.getItem('reporter_email') ||
      localStorage.getItem('user_email') ||
      ''
    ).toLowerCase().trim();

    fetch(getApiUrl('/api/cashfree/verify-order'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: cleanOrderId, userEmail: targetEmail }),
    })
      .then((res) => res.json())
      .then((verifyData) => {
        cleanParamsUrl();
        if (verifyData?.success && verifyData?.status === 'PAID') {
          const pidLower = String(verifyData.planId || '').toLowerCase();
          const isCoinOrder = Boolean(verifyData.isCoinPack || verifyData.coinsAdded || ['starter', 'supersaver', 'megapro'].includes(pidLower) || pidLower.includes('coin'));
          const isGraphicOrder = Boolean(verifyData.isGraphicPack || verifyData.planId === 'GRAPHIC_PACK_20_7D');
          if (!isCoinOrder && !isGraphicOrder) {
            if (verifyData.tier) {
              setUserPlanTier(verifyData.tier as any);
            } else if (verifyData.planId) {
              setUserPlanTier(verifyData.planId as any);
            }
          }
          if (targetEmail) {
            fetchAuthoritativeSubscription(targetEmail).catch(() => {});
          }
          window.dispatchEvent(new CustomEvent('ai_news_plans_updated'));
          window.dispatchEvent(new CustomEvent('template_plans_updated'));
          window.dispatchEvent(new CustomEvent('ai_news_wallet_updated'));
          window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
          showAppSuccess(verifyData.message || 'भुगतान सफलतापूर्वक सत्यापित और सक्रिय हो गया है!', 'भुगतान सफल');
        }
      })
      .catch(() => {
        cleanParamsUrl();
      });
  }, [currentUser?.email]);

  // Onboarding completion status (Login -> Details setup -> App) - Strict Profile + Logo + WhatsApp OTP Gate (Part 10)
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean>(() => {
    try {
      const rawUser = localStorage.getItem('reporter_auth_session');
      if (rawUser) {
        const parsedUser = JSON.parse(rawUser);
        const cleanEmail = (parsedUser?.email || '').toLowerCase().trim();
        const isAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com' || cleanEmail === 'breakingnewswala.com@gmail.com' || cleanEmail === 'breakingnewsvala.com@gmail.com' || parsedUser?.role === 'admin' || parsedUser?.role === 'superadmin';
        if (isAdmin) {
          try {
            localStorage.removeItem('user_explicitly_logged_out');
            localStorage.setItem(`onboarding_completed_${cleanEmail}`, 'true');
            localStorage.setItem('is_onboarding_completed', 'true');
          } catch {}
          return true;
        }
      }
      const explicitLogout = localStorage.getItem('user_explicitly_logged_out');
      if (explicitLogout === 'true') return false;
      if (!rawUser) return false;
      const parsedUser = JSON.parse(rawUser);
      const cleanEmail = (parsedUser?.email || '').toLowerCase().trim();
      if (!cleanEmail) return false;

      // Check user-specific onboarding completion flag
      const userOnboarding = localStorage.getItem(`onboarding_completed_${cleanEmail}`);
      const generalOnboarding = localStorage.getItem('is_onboarding_completed');
      if (userOnboarding === 'true' || generalOnboarding === 'true') return true;

      // Check actual profile data completeness & WhatsApp verification
      const userProfileStr = localStorage.getItem(`user_profile_${cleanEmail}`) || localStorage.getItem('user_channel_profile');
      if (!userProfileStr) return false;
      const profile = JSON.parse(userProfileStr);
      const isReporterAcc = profile.accountType === 'reporter';
      const hasValidChannelName = isReporterAcc
        ? Boolean(profile.fullName || parsedUser.name || profile.channelNameHi)
        : Boolean(
            profile.channelNameHi &&
            profile.channelNameHi.trim() &&
            profile.channelNameHi.trim() !== 'सेटअप अधूरा (Incomplete)'
          );
      const rawPhone = (profile.whatsappNumber || profile.mobileNumber || profile.mobile || getUserSubscription().primaryMobile || '').replace(/\D/g, '').slice(-10);
      const isPhoneVerified = Boolean(
        rawPhone.length === 10 &&
        (profile.whatsappVerified === true || getUserSubscription().isMobileLocked === true)
      );
      if (!hasValidChannelName || !profile.username || !isPhoneVerified) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  });
  const [isMobileFocusedEditing, setIsMobileFocusedEditing] = useState<boolean>(false);
  const [isVideoStudioFocusedDownload, setIsVideoStudioFocusedDownload] = useState<boolean>(false);
  const [isEpaperMobileFocused, setIsEpaperMobileFocused] = useState<boolean>(false);

  // Welcome flow - default false to preserve public website access without modal interruptions (Rule A, E)
  const [showAuthWelcomeScreen, setShowAuthWelcomeScreen] = useState<boolean>(() => {
    try {
      const explicitFlag = localStorage.getItem('show_auth_welcome_screen');
      return explicitFlag === 'true';
    } catch {
      return false;
    }
  });

  // Public read-only deep-link news modal (for WhatsApp "खबर पढ़ें" & shared links without login wall)
  const [publicDeepLinkPost, setPublicDeepLinkPost] = useState<NewsPost | null>(null);
  const [publicDeepLinkDismissed, setPublicDeepLinkDismissed] = useState<boolean>(false);

  const extractNewsIdFromLocation = (): string => {
    if (typeof window === 'undefined') return '';
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery =
        params.get('newsId') || params.get('articleId') || params.get('article') || params.get('news') || '';
      if (fromQuery.trim()) return fromQuery.trim();
      const pathname = window.location.pathname || '';
      const pathMatch = pathname.match(/^\/(?:news|article)\/([^/?#]+)\/?$/i);
      if (pathMatch?.[1]) return decodeURIComponent(pathMatch[1]).trim();
    } catch {}
    return '';
  };

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const newsIdParam = extractNewsIdFromLocation();
      const frameCategoryParam = params.get('frameCategory');
      if (frameCategoryParam) {
        sessionStorage.setItem('pending_frame_category', frameCategoryParam);
      }
      if (!newsIdParam) return;
      const matched = posts.find((p) => String(p.id) === String(newsIdParam));
      if (matched) {
        setPublicDeepLinkPost(matched);
        return;
      }
      let cancelled = false;
      fetch(`/api/news-posts/${encodeURIComponent(newsIdParam)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.post) {
            setPublicDeepLinkPost(data.post);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    } catch {
      return undefined;
    }
  }, [posts]);

  useEffect(() => {
    const handleOpenWelcome = () => {
      setShowAuthWelcomeScreen(true);
      navigateToTab('home');
    };
    const handleOpenInstall = () => setIsInstallModalOpen(true);
    window.addEventListener('open_auth_welcome_screen', handleOpenWelcome);
    window.addEventListener('open_install_pwa_modal', handleOpenInstall);
    return () => {
      window.removeEventListener('open_auth_welcome_screen', handleOpenWelcome);
      window.removeEventListener('open_install_pwa_modal', handleOpenInstall);
    };
  }, [navigateToTab]);

  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState<boolean>(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);

  // Login modal remains closed by default
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [loginModalMode, setLoginModalMode] = useState<'user' | 'admin' | 'signup'>('user');
  const [downloadFormat, setDownloadFormat] = useState<'png' | 'jpeg'>('jpeg');
  const [downloadProgressText, setDownloadProgressText] = useState<string>('');
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [activeNewsDetailPost, setActiveNewsDetailPost] = useState<any>(null);

  // Trigger PWA "Add to Home Screen / Web App" popup when user is on Home screen
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isAndroidEnvironment) return;

    // Check if already in standalone app
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) return;

    const handleOpenModal = () => setIsInstallModalOpen(true);
    window.addEventListener('open_pwa_install_modal', handleOpenModal);

    // Only prompt when user is on Home screen
    let timer: any = null;
    if (currentTab === 'home') {
      const dismissedUntil = localStorage.getItem('pwa_install_dismissed_until');
      const alreadyInstalled = localStorage.getItem('pwa_app_installed') === 'true';
      if (!alreadyInstalled && (!dismissedUntil || Number(dismissedUntil) <= Date.now())) {
        timer = setTimeout(() => {
          setIsInstallModalOpen(true);
        }, 1800);
      }
    }

    return () => {
      window.removeEventListener('open_pwa_install_modal', handleOpenModal);
      if (timer) clearTimeout(timer);
    };
  }, [currentTab, isAndroidEnvironment]);


  // Mobile detection & Screen Hide/Show state for Graphic Studio
  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [isMobilePreviewHidden, setIsMobilePreviewHidden] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobileScreen(window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Studio mode: Graphic Design vs Video Design vs E-Paper Studio
  const [studioMode, setStudioMode] = useState<'graphic' | 'video' | 'epaper'>(() => {
    try {
      const h = (window.location.hash || '').replace('#', '').toLowerCase();
      const p = (window.location.pathname || '').toLowerCase();
      if (h === 'epaper' || p.startsWith('/epaper')) return 'epaper';
    } catch {}
    return 'graphic';
  });
  const [photoStudioSubMode, setPhotoStudioSubMode] = useState<'studio' | 'generator'>('studio');
  const [videoStudioSubMode, setVideoStudioSubMode] = useState<'studio' | 'generator'>('studio');
  const [videoEditingModeHeader, setVideoEditingModeHeader] = useState<'quick' | 'studio'>('quick');
  const [pendingEpaperPost, setPendingEpaperPost] = useState<any | null>(() => {
    try {
      const raw = localStorage.getItem('epaper_pending_post');
      if (raw) {
        localStorage.removeItem('epaper_pending_post');
        return JSON.parse(raw);
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    const onOpenEpaperPost = (ev: any) => {
      if (ev?.detail) {
        setPendingEpaperPost(ev.detail);
        try { localStorage.removeItem('epaper_pending_post'); } catch {}
        setCurrentTab('studio');
        updateStudioMode('epaper');
      }
    };
    window.addEventListener('epaper-open-post', onOpenEpaperPost);
    return () => window.removeEventListener('epaper-open-post', onOpenEpaperPost);
  }, []);
  const [studioInitialItem, setStudioInitialItem] = useState<VideoFeedItem | null>(null);
  const [studioInitialVideo, setStudioInitialVideo] = useState<string | null>(null);
  const [studioInitialHeadline, setStudioInitialHeadline] = useState<string | null>(null);
  const [studioInitialVideoFrameId, setStudioInitialVideoFrameId] = useState<string | null>(null);

  // Mobile editor active step state
  const [activeStep, setActiveStep] = useState<number>(1);
  const [activeMobileStep, setActiveMobileStep] = useState<number>(1);
  const [mobileCaptionCopied, setMobileCaptionCopied] = useState<boolean>(false);
  const [mobileViewMode, setMobileViewMode] = useState<'steps' | 'all'>('steps');

  // Mobile Editor Scroll Reset: on step switch, reset editor workspace scroll offset to 0 so new step opens fresh directly below sticky header
  const resetMobileEditorScroll = useCallback(() => {
    try {
      const stickyHeader = document.getElementById('mobile-studio-sticky-header');
      const editorTarget = document.getElementById('mobile-active-step-commands');
      if (editorTarget) {
        if (stickyHeader) {
          const headerRect = stickyHeader.getBoundingClientRect();
          const editorRect = editorTarget.getBoundingClientRect();
          const scrollNeeded = editorRect.top - headerRect.bottom;
          window.scrollBy({ top: scrollNeeded, behavior: 'instant' });
        } else {
          editorTarget.scrollIntoView({ behavior: 'instant', block: 'start' });
        }
      }
    } catch {}
  }, []);

  // Synchronize mobile active step with internal activeStep
  useEffect(() => {
    const match = MOBILE_STUDIO_STEPS.find((s) => s.internalStep === activeStep);
    if (match) {
      setActiveMobileStep(match.mobileStep);
    }
  }, [activeStep]);

  // Direct completed caption copy for mobile quick action toolbar
  const handleCopyCompletedCaption = async () => {
    try {
      const cleanHeadline = (card.headline || '').replace(/\[\/?yellow\]/g, '').trim();
      let newsStory = '';
      if (card.summary && card.summary.trim()) {
        let rawSummary = stripAllUrlsAndHyperlinks(card.summary.trim());
        const tagMatch = rawSummary.match(/(#[a-zA-Z0-9_\u0900-\u097F]+\s*)+$/);
        if (tagMatch) {
          rawSummary = rawSummary.substring(0, tagMatch.index).trim();
        }
        newsStory = rawSummary;
      } else {
        newsStory = cleanHeadline;
      }
      const tagsToUse = buildHashtags(card.location, '', card);
      const fullCaption = `${cleanHeadline}\n\n${newsStory}\n\n${tagsToUse}`.trim();

      await navigator.clipboard.writeText(fullCaption);
      setMobileCaptionCopied(true);
      showToast('सोशल मीडिया कैप्शन क्लिपबोर्ड में कॉपी हो गया! ✓');
      setTimeout(() => setMobileCaptionCopied(false), 2500);
    } catch (err) {
      console.error('Caption copy failed:', err);
      showToast('कैप्शन कॉपी करने में त्रुटि');
    }
  };

  // Header visibility on scroll for maximum editing space on mobile
  const [isHeaderVisible, setIsHeaderVisible] = useState<boolean>(true);
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(true);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    let lastHeaderVisible = true;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY;
          const delta = currentY - lastY;

          if (delta > 8 && currentY > 30) {
            // Scrolling down -> hide navbar & report to Android only on state transition
            if (lastHeaderVisible) {
              lastHeaderVisible = false;
              setIsHeaderVisible(false);
              if ((window as any).AndroidBridge?.reportScroll) {
                (window as any).AndroidBridge.reportScroll(currentY, true);
              }
            }
          } else if (delta < -8 || currentY <= 15) {
            // Scrolling up or at the top -> show navbar only on state transition
            if (!lastHeaderVisible) {
              lastHeaderVisible = true;
              setIsHeaderVisible(true);
              if ((window as any).AndroidBridge?.reportScroll) {
                (window as any).AndroidBridge.reportScroll(currentY, false);
              }
            }
          }

          lastY = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Initialize with persisted state or default preset with fixed 33px font & locked theme
  const [card, setCard] = useState<NewsCardData>(() => {
    const savedProfile = getSavedChannelProfile();
    let initial: NewsCardData = {
      ...INITIAL_PRESETS[0],
      headlineFontSize: 48,
      showDate: true,
      dateStr: getFormattedHindiDate(),
    };

    let hasExplicitNewsContext = false;
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        hasExplicitNewsContext = Boolean(extractNewsIdFromLocation() || urlParams.get('draftId') || sessionStorage.getItem('active_news_edit_id'));
      }
    } catch {}

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && hasExplicitNewsContext) {
        const parsed = JSON.parse(saved);
        initial = {
          ...initial,
          ...parsed,
          headlineFontSize: parsed.headlineFontSize || 48,
          showDate: parsed.showDate !== undefined ? parsed.showDate : false,
          dateStr: parsed.dateStr || getFormattedHindiDate(),
          isTestMode: false,
        };
      } else {
        // Default clean neutral slate for fresh studio session (Phase 2 & 3 specification)
        initial = {
          ...initial,
          headline: CANONICAL_DEFAULT_HEADLINE,
          formattedHeadline: 'कृपया स्टेप 3 [yellow]हेडलाइन[/yellow] में जाकर अपनी [yellow]मुख्य खबर[/yellow] का [yellow]शीर्षक[/yellow] दर्ज करें...',
          highlightWords: ['हेडलाइन', 'मुख्य खबर', 'शीर्षक'],
          images: { main: '', second: '', third: '', fourth: '' },
          photoUrl: '',
          showDate: false,
          showWatermark: false,
          watermarkType: 'OFF',
          photoDisclaimerType: 'none',
          isSymbolicPhoto: false,
          showAiPhotoBadge: false,
          showSymbolicPhotoBadge: false,
          showLocationBadge: false,
          showCallout: false,
          calloutTag: '',
          customFooterPng: undefined,
          customDynamicFrame: undefined,
          frameDesign: 'graphic_001',
          templateId: 'graphic_001',
          isTestMode: false,
        };
      }
    } catch (e) {
      console.warn('Could not read saved state from localStorage', e);
    }

    if (savedProfile) {
      const ALLOWED_FOOTER_SOCIALS = ['youtube', 'facebook', 'instagram', 'twitter', 'linkedin'];
      const activeSocialKeys = Object.entries(savedProfile?.socialIcons || {})
        .filter(([key, active]) => active && ALLOWED_FOOTER_SOCIALS.includes(key))
        .map(([key]) => key);

      const primaryPngLogo = savedProfile.channelLogoPngUrl || (savedProfile.channelLogoUrl?.endsWith('.gif') ? '' : savedProfile.channelLogoUrl) || initial.customLogoUrl;

      initial = {
        ...initial,
        brandName: savedProfile.channelNameHi || initial.brandName,
        brandTagline: savedProfile.channelNameEn || initial.brandTagline,
        channelNameHi: savedProfile.channelNameHi,
        channelNameEn: savedProfile.channelNameEn,
        customLogoUrl: primaryPngLogo,
        customHeaderPng: (savedProfile as any).customHeaderPng || initial.customHeaderPng,
        customFooterPng: (savedProfile as any).customFooterPng || initial.customFooterPng,
        channelLogoType: 'png',
        socialHandle: savedProfile.username
          ? (savedProfile.username.startsWith('@') ? savedProfile.username : `@${savedProfile.username}`)
          : '',
        whatsappNumber: (savedProfile.whatsappDisplayNumber || savedProfile.whatsappNumber || savedProfile.mobileNumber || '').trim(),
        websiteUrl: (savedProfile.websiteUrl || '').trim(),
        showWebsite: savedProfile.showWebsite !== false,
        showMobileNumber: savedProfile.showMobileNumber !== false,
        activeSocialIcons: activeSocialKeys,
        highlightColor: savedProfile.highlightColor || initial.highlightColor || '#FFE600',
        showMasterBranding: savedProfile.showMasterBranding !== false,
        footerBgColor: savedProfile.footerBgColor || initial.footerBgColor || '#FFFFFF',
        footerTextColor: savedProfile.footerTextColor || initial.footerTextColor,
        footerIconStyle: savedProfile.footerIconStyle || initial.footerIconStyle || 'color',
        headlineFontFamily: savedProfile.headlineFontFamily || initial.headlineFontFamily || 'Baloo 2',
      };
    }

    return initial;
  });

  const cardRef = useRef<NewsCardData>(card);
  useEffect(() => {
    cardRef.current = card;
  }, [card]);

  // Listen to profile updates from Profile / Control Panel tab in real-time
  useEffect(() => {
    const handleProfileUpdated = (e: any) => {
      try {
        const detail = e?.detail || getSavedChannelProfile() || {};
        const ALLOWED_FOOTER_SOCIALS = ['youtube', 'facebook', 'instagram', 'twitter', 'linkedin'];
        const activeSocialKeys = detail?.socialIcons
          ? Object.entries(detail.socialIcons)
              .filter(([key, active]) => active && ALLOWED_FOOTER_SOCIALS.includes(key))
              .map(([key]) => key)
          : undefined;

        const primaryPngLogo = detail?.channelLogoPngUrl || (detail?.channelLogoUrl?.endsWith?.('.gif') ? '' : detail?.channelLogoUrl);

        setCard((prev) => ({
          ...prev,
          brandName: detail?.channelNameHi || prev.brandName,
          brandTagline: detail?.channelNameEn || prev.brandTagline,
          channelNameHi: detail?.channelNameHi || prev.channelNameHi,
          channelNameEn: detail?.channelNameEn || prev.channelNameEn,
          customLogoUrl: primaryPngLogo || prev.customLogoUrl,
          location: detail?.district || detail?.defaultLocation || detail?.location || prev.location,
          customHeaderPng: detail?.customHeaderPng !== undefined ? detail.customHeaderPng : prev.customHeaderPng,
          customFooterPng: detail?.customFooterPng !== undefined ? detail.customFooterPng : prev.customFooterPng,
          channelLogoType: 'png',
          socialHandle: detail?.username ? (detail.username.startsWith('@') ? detail.username : `@${detail.username}`) : prev.socialHandle,
          websiteUrl: detail?.websiteUrl !== undefined ? (detail.websiteUrl || '').trim() : (prev.websiteUrl || '').trim(),
          showWebsite: detail?.showWebsite !== undefined ? detail.showWebsite : prev.showWebsite,
          whatsappNumber: detail?.whatsappNumber !== undefined ? (detail.whatsappNumber || detail.mobileNumber || '').trim() : (prev.whatsappNumber || '').trim(),
          showMobileNumber: detail?.showMobileNumber !== undefined ? detail.showMobileNumber : prev.showMobileNumber,
          activeSocialIcons: activeSocialKeys !== undefined ? activeSocialKeys : prev.activeSocialIcons,
        }));
      } catch (err) {
        console.warn('Error in handleProfileUpdated:', err);
      }
    };
    window.addEventListener('channel_profile_updated', handleProfileUpdated);
    return () => window.removeEventListener('channel_profile_updated', handleProfileUpdated);
  }, []);

  // User profile photo/logo and channel name synchronization with Graphic Photo Studio (Part 4)
  useEffect(() => {
    if (!currentUser?.email) return;
    const activeEmail = currentUser.email.toLowerCase().trim();
    const isAinewsAdmin = activeEmail === 'admin.ainewsmaker@gmail.com';
    const isBnwAdmin = activeEmail === 'breakingnewswala.com@gmail.com';
    const defaultLogo = isAinewsAdmin ? '/assets/ai_news_maker_logo.png' : (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : '');

    let savedProfile: any = null;
    try {
      const perUserRaw = localStorage.getItem(`user_profile_${activeEmail}`);
      if (perUserRaw) savedProfile = JSON.parse(perUserRaw);
    } catch {}
    if (!savedProfile) {
      try {
        const raw = localStorage.getItem('user_channel_profile');
        if (raw) savedProfile = JSON.parse(raw);
      } catch {}
    }
    const primaryLogo = savedProfile?.channelLogoPngUrl || (savedProfile?.channelLogoUrl?.endsWith('.gif') ? '' : savedProfile?.channelLogoUrl) || defaultLogo;
    if (primaryLogo) {
      setCard((prev) => ({
        ...prev,
        customLogoUrl: primaryLogo,
        brandName: savedProfile?.channelNameHi || (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : prev.brandName)),
        channelNameHi: savedProfile?.channelNameHi || (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : prev.channelNameHi)),
      }));
    }
  }, [currentUser?.email]);

  // Handle saving channel profile
  const handleSaveProfile = (profile: ChannelProfile, redirectAfterSave: boolean = false) => {
    if (!profile) return;
    localStorage.setItem('user_channel_profile', JSON.stringify(profile));
    localStorage.setItem('app_channel_name', profile.channelNameHi || '');
    localStorage.setItem('app_channel_name_en', profile.channelNameEn || '');
    localStorage.setItem('is_onboarding_completed', 'true');
    setIsOnboardingCompleted(true);

    const activeEmail = (currentUser?.email || profile.email || '').toLowerCase().trim();
    if (activeEmail) {
      localStorage.setItem(`user_profile_${activeEmail}`, JSON.stringify(profile));
      localStorage.setItem(`onboarding_completed_${activeEmail}`, 'true');
    }

    // Persist to Cloud backend /api/user-profile
    try {
      const profileHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      };
      const tok = getAuthToken();
      if (tok && !profileHeaders['Authorization']) {
        profileHeaders['Authorization'] = `Bearer ${tok}`;
      }
      fetch(getApiUrl('/api/user-profile'), {
        method: 'POST',
        headers: profileHeaders,
        body: JSON.stringify({
          ...profile,
          email: activeEmail,
          userId: currentUser?.username || profile.username || activeEmail,
          uid: currentUser?.username || profile.username || activeEmail,
          whatsappVerified: Boolean((profile as any).whatsappVerified || profile.isProfileComplete),
          onboardingCompleted: true,
        }),
      }).catch(() => {});
    } catch {}

    const ALLOWED_FOOTER_SOCIALS = ['youtube', 'facebook', 'instagram', 'twitter', 'linkedin'];
    const activeSocialKeys = Object.entries(profile?.socialIcons || {})
      .filter(([key, active]) => active && ALLOWED_FOOTER_SOCIALS.includes(key))
      .map(([key]) => key);

    const primaryPngLogo = profile.channelLogoPngUrl || (profile.channelLogoUrl?.endsWith('.gif') ? '' : profile.channelLogoUrl);

    setCard((prev) => ({
      ...prev,
      brandName: profile.channelNameHi || prev.brandName,
      brandTagline: profile.channelNameEn || prev.brandTagline,
      channelNameHi: profile.channelNameHi,
      channelNameEn: profile.channelNameEn,
      customLogoUrl: primaryPngLogo || prev.customLogoUrl,
      location: profile?.district || profile?.defaultLocation || profile?.location || prev.location,
      customHeaderPng: (profile as any).customHeaderPng !== undefined ? (profile as any).customHeaderPng : prev.customHeaderPng,
      customFooterPng: (profile as any).customFooterPng !== undefined ? (profile as any).customFooterPng : prev.customFooterPng,
      channelLogoType: 'png',
      socialHandle: profile.username
        ? profile.username.startsWith('@')
          ? profile.username
          : `@${profile.username}`
        : prev.socialHandle,
      whatsappNumber: (profile.whatsappDisplayNumber || profile.whatsappNumber || profile.mobileNumber || '').trim(),
      websiteUrl: (profile.websiteUrl || '').trim(),
      showWebsite: profile.showWebsite !== false,
      showMobileNumber: profile.showMobileNumber !== false,
      activeSocialIcons: activeSocialKeys,
      highlightColor: profile.highlightColor || prev.highlightColor || '#FFE600',
      showMasterBranding: profile.showMasterBranding !== false,
      footerBgColor: profile.footerBgColor || prev.footerBgColor || '#FFFFFF',
      footerTextColor: profile.footerTextColor || prev.footerTextColor,
      footerIconStyle: profile.footerIconStyle || prev.footerIconStyle || 'color',
      headlineFontFamily: profile.headlineFontFamily || prev.headlineFontFamily || 'Baloo 2',
    }));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('channel_profile_updated', {
          detail: profile,
        })
      );
    }

    if (redirectAfterSave) {
      setIsOnboardingOpen(false);
      navigateToTab('studio');
      showToast('✅ चैनल प्रोफ़ाइल सुरक्षित! ग्राफिक स्टूडियो में स्वागत है');
    }
  };

  const handleLogout = () => {
    localStorage.setItem('user_explicitly_logged_out', 'true');
    localStorage.removeItem('reporter_auth_session');
    localStorage.removeItem('reporter_current_user');
    localStorage.removeItem('user_channel_profile');
    localStorage.removeItem('is_onboarding_completed');
    localStorage.removeItem('ai_news_user');
    localStorage.removeItem('user_profile_data');
    clearAuthTokens();
    if (typeof window !== 'undefined' && (window as any).AndroidBridge?.signOutFirebase) {
      try {
        (window as any).AndroidBridge.signOutFirebase();
      } catch {}
    }
    import('./lib/firebaseConfig').then(({ auth }) => {
      import('firebase/auth').then(({ signOut }) => {
        signOut(auth).catch(() => {});
      });
    }).catch(() => {});
    setCurrentUser(null);
    setIsOnboardingCompleted(false);
    setIsUserMenuOpen(false);
    showToast('लॉगआउट सफल!');
    setShowAuthWelcomeScreen(true);
    setIsLoginModalOpen(false);
    navigateToTab('home');
  };

  // Save to localStorage whenever card changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(card));
    } catch (e) {
      // localStorage may fail if large data-urls exceed quota
    }
  }, [card]);

  // Synchronize card with saved channel profile whenever opening generator/studio tab
  useEffect(() => {
    if (currentTab === 'studio' || currentTab === 'generator') {
      const savedProfile = getSavedChannelProfile();
      if (savedProfile) {
        const activeSocialKeys = Object.entries(savedProfile?.socialIcons || {})
          .filter(([_, active]) => active)
          .map(([key]) => key);
        setCard((prev) => ({
          ...prev,
          brandName: savedProfile.channelNameHi || prev.brandName,
          brandTagline: savedProfile.channelNameEn || prev.brandTagline,
          channelNameHi: savedProfile.channelNameHi,
          channelNameEn: savedProfile.channelNameEn,
          customLogoUrl: savedProfile.channelLogoUrl || prev.customLogoUrl,
          channelLogoType: savedProfile.channelLogoType || prev.channelLogoType,
          socialHandle: savedProfile.username
            ? (savedProfile.username.startsWith('@') ? savedProfile.username : `@${savedProfile.username}`)
            : '',
          whatsappNumber: (savedProfile.whatsappDisplayNumber || savedProfile.whatsappNumber || savedProfile.mobileNumber || '').trim(),
          websiteUrl: (savedProfile.websiteUrl !== undefined ? savedProfile.websiteUrl : prev.websiteUrl || '').trim(),
          showWebsite: savedProfile.showWebsite !== false,
          showMobileNumber: savedProfile.showMobileNumber !== false,
          activeSocialIcons: activeSocialKeys.length > 0 ? activeSocialKeys : prev.activeSocialIcons,
        }));
      }
    }
  }, [currentTab]);

  // Automatically apply profile-configured Header/Footer settings & authoritative dynamic frame defaults
  useEffect(() => {
    const profileConfig = getProfileHeaderFooter(card.frameDesign || 'graphic_001');
    const df = getDynamicFrameById(card.frameDesign || '');

    setCard((prev) => {
      let updated = { ...prev };
      if (profileConfig && profileConfig.isConfigured) {
        updated = {
          ...updated,
          brandName: profileConfig.brandName !== undefined && profileConfig.brandName !== '' ? profileConfig.brandName : prev.brandName,
          brandTagline: profileConfig.brandTagline !== undefined && profileConfig.brandTagline !== '' ? profileConfig.brandTagline : prev.brandTagline,
          customLogoUrl: profileConfig.customLogoUrl !== undefined && profileConfig.customLogoUrl !== '' ? profileConfig.customLogoUrl : prev.customLogoUrl,
          customHeaderPng: profileConfig.customHeaderPng !== undefined && profileConfig.customHeaderPng !== '' ? profileConfig.customHeaderPng : prev.customHeaderPng,
          whatsappNumber: profileConfig.whatsappNumber !== undefined && profileConfig.whatsappNumber !== '' ? profileConfig.whatsappNumber : prev.whatsappNumber,
          socialHandle: profileConfig.socialHandle !== undefined && profileConfig.socialHandle !== '' ? profileConfig.socialHandle : prev.socialHandle,
          newsUpdateBadge: profileConfig.newsUpdateBadge !== undefined && profileConfig.newsUpdateBadge !== '' ? profileConfig.newsUpdateBadge : prev.newsUpdateBadge,
          customFooterPng: profileConfig.customFooterPng !== undefined && profileConfig.customFooterPng !== '' ? profileConfig.customFooterPng : prev.customFooterPng,
        };
      }
      if (df) {
        const dfFooterBg = df.footerConfig?.footerBgColor || (df.footerConfig as any)?.primaryFooterBg || (df.footerConfig as any)?.primaryFooterColor;
        const dfFooterText = df.footerConfig?.footerTextColor;
        const bannedColor = df.footerConfig?.bannedFooterColor || (df as any)?.bannedFooterColor;
        if (dfFooterBg) {
          if (bannedColor && dfFooterBg.toUpperCase() === bannedColor.toUpperCase()) {
            updated.footerBgColor = df.footerConfig?.primaryFooterColor || '#FACC15';
          } else {
            updated.footerBgColor = dfFooterBg;
          }
        } else if (bannedColor && (updated.footerBgColor || '#FFFFFF').toUpperCase() === bannedColor.toUpperCase()) {
          updated.footerBgColor = df.footerConfig?.primaryFooterColor || '#FACC15';
        }
        if (dfFooterText) {
          updated.footerTextColor = dfFooterText;
        }
        if (df.fullStoryCalloutConfig?.enabled) {
          updated.showCallout = true;
          if (df.fullStoryCalloutConfig.manualCalloutAsset || (df.fullStoryCalloutConfig as any).calloutAssetUrl) {
            updated.customCalloutAssetUrl = df.fullStoryCalloutConfig.manualCalloutAsset || (df.fullStoryCalloutConfig as any).calloutAssetUrl;
          }
          if (df.fullStoryCalloutConfig.text) {
            updated.calloutTag = df.fullStoryCalloutConfig.text;
          }
        }
      }
      return updated;
    });
  }, [card.frameDesign]);

  const [isAIAnalyzeOpen, setIsAIAnalyzeOpen] = useState(false);
  const [isCommandModalOpen, setIsCommandModalOpen] = useState(false);
  const [commandModalInitialTab, setCommandModalInitialTab] = useState<'link' | 'command' | 'manual'>('link');
  const [isCaptionModalOpen, setIsCaptionModalOpen] = useState(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isGraphicStudioGuideOpen, setIsGraphicStudioGuideOpen] = useState(false);
  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | undefined>(() => getActiveDraftId() || undefined);
  const [showWelcomeBackModal, setShowWelcomeBackModal] = useState(false);
  const [showCelebrationModal, setShowCelebrationModal] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [frameLoadStatus, setFrameLoadStatus] = useState<'ready' | 'loading' | 'error'>('ready');
  const [copied, setCopied] = useState(false);

  // Authoritative Subscription & Trial Lock Management
  const [userSubscription, setUserSubscription] = useState(() => getUserSubscription(currentUser?.email));

  useEffect(() => {
    fetchAuthoritativeSubscription(currentUser?.email).then((sub) => {
      setUserSubscription(sub);
    });

    const handleSubUpdate = () => {
      setUserSubscription(getUserSubscription(currentUser?.email));
    };
    const handleBlocked = () => {
      setUserSubscription((prev) => ({ ...prev, isBlocked: true }));
      showToast('⚠️ आपका खाता ब्लॉक कर दिया गया है');
    };
    const handleExpired = () => {
      setUserSubscription((prev) => ({ ...prev, isTrialExpired: true, daysRemaining: 0 }));
      showToast('🔒 3-दिवसीय VIP DESK फ्री ट्रायल समाप्त हो गया है');
    };

    const handleOpenAdminLogin = () => {
      setLoginModalMode('admin');
      setIsLoginModalOpen(true);
    };

    const handleAdminAuthRequired = () => {
      // Priority 5: Strictly ignore if user is unauthenticated or not an admin
      if (currentUser && !isUserAdmin(currentUser)) return;
      if (!currentUser) return;
      // Suppress transient auth toast during initial post-login hydration window
      if (Date.now() < loginGraceUntilRef.current) return;
      // Suppress for Master Admin (auto-healing JWT handles Master Admin silently)
      const em = String(currentUser.email || '').toLowerCase().trim();
      if (em === 'breakingnewswala.com@gmail.com' || em === 'breakingnewsvala.com@gmail.com' || em === 'admin.ainewsmaker@gmail.com') {
        return;
      }
      // Requirement 6: Check active tab. If user is on 'home', 'studio', 'videos', or 'newsroom', suppress the toast!
      const activeTab = currentTab;
      if (activeTab !== 'admin' || ['home', 'studio', 'videos', 'newsroom'].includes(activeTab)) return;
      const now = Date.now();
      if (now - globalLastAdminAuthToastTime > 10000) {
        globalLastAdminAuthToastTime = now;
        showToast('⚠️ व्यवस्थापक प्रमाणीकरण आवश्यक है।');
      }
    };

    const handleSessionExpired = () => {
      // Resilient: Silent routine token renewal. Never show persistent yellow banner.
      console.log('[AUTH] Routine session check/renewal handled silently.');
    };

    const handleHideBrandedLoader = () => {
      setBrandedLoader((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
    };

    window.addEventListener('ai_news_user_plan_updated', handleSubUpdate);
    window.addEventListener('user_account_blocked', handleBlocked);
    window.addEventListener('user_trial_expired', handleExpired);
    window.addEventListener('ai_news_session_expired', handleSessionExpired);
    window.addEventListener('ai_news_admin_auth_required', handleAdminAuthRequired);
    window.addEventListener('ai_news_hide_branded_loader', handleHideBrandedLoader);
    window.addEventListener('open_login_modal', handleOpenAdminLogin);
    window.addEventListener('open_admin_login', handleOpenAdminLogin);

    return () => {
      window.removeEventListener('ai_news_user_plan_updated', handleSubUpdate);
      window.removeEventListener('user_account_blocked', handleBlocked);
      window.removeEventListener('user_trial_expired', handleExpired);
      window.removeEventListener('ai_news_session_expired', handleSessionExpired);
      window.removeEventListener('ai_news_admin_auth_required', handleAdminAuthRequired);
      window.removeEventListener('ai_news_hide_branded_loader', handleHideBrandedLoader);
      window.removeEventListener('open_login_modal', handleOpenAdminLogin);
      window.removeEventListener('open_admin_login', handleOpenAdminLogin);
    };
  }, [currentUser?.email, currentTab]);

  // Keep native Android AuthManager synchronized whenever authoritative Web session or plan updates
  useEffect(() => {
    if (typeof window === 'undefined' || !currentUser?.email) return;
    const syncFn = (window as any).AndroidBridge?.syncUserSession;
    if (typeof syncFn !== 'function') return;
    try {
      syncFn(JSON.stringify({
        userId: currentUser.userId || currentUser.email,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role,
        district: currentUser.district,
        mobileNumber: currentUser.mobileNumber || userSubscription?.primaryMobile || '',
        whatsappNumber: userSubscription?.primaryMobile || currentUser.mobileNumber || '',
        tier: userSubscription?.planTier || 'trial',
        planTier: userSubscription?.planTier || 'trial',
        channelName: currentUser.channelName || '',
        channelNameHi: currentUser.channelName || '',
        channelLogoUrl: currentUser.channelLogoUrl || '',
        websiteUrl: currentUser.channelWebsite || '',
      }));
    } catch {}
  }, [currentUser, userSubscription]);

  // Deep linking listeners for notifications & external triggers
  useEffect(() => {
    const handleDeepLinkPost = async (e: any) => {
      const postId = e.detail?.postId || e.detail?.newsId;
      if (!postId) return;
      let targetPost = posts.find((p) => String(p.id) === String(postId));
      if (!targetPost) {
        try {
          const resp = await fetch(`/api/news-posts/${encodeURIComponent(String(postId))}`);
          if (resp.ok) {
            const data = await resp.json();
            if (data?.post) {
              targetPost = data.post;
            }
          }
        } catch (fetchErr) {
          console.warn('Failed to fetch deep link post:', fetchErr);
        }
      }
      if (targetPost) {
        // Open read-only News Detail Modal (never auto-generate graphics or consume quota)
        setActiveNewsDetailPost(targetPost);
      } else {
        navigateToTab('home');
        showToast('📢 सूचना से संबंधित खबर लोड की जा रही है...');
      }
    };

    const handleDeepLinkVideo = (e: any) => {
      const videoId = e.detail?.videoId;
      const targetVideo = videos.find((v) => String(v.id) === String(videoId));
      if (targetVideo) {
        setStudioInitialItem(targetVideo);
        if (targetVideo.videoUrl) setStudioInitialVideo(targetVideo.videoUrl);
        if (targetVideo.title) setStudioInitialHeadline(targetVideo.title);
        updateStudioMode('video');
        navigateToTab('studio');
      } else {
        navigateToTab('videos');
        showToast('🎬 वीडियो सेक्शन खोला गया');
      }
    };

    const handleInAppNotification = (e: any) => {
      // Suppress immediate news notification popups right after login/app open
      if (Date.now() < loginGraceUntilRef.current) return;
      const title = e.detail?.title || 'नई सूचना';
      const body = e.detail?.body || e.detail?.message || '';
      showToast(`🔔 ${title}${body ? ': ' + body.slice(0, 45) : ''}`);
    };

    window.addEventListener('ai_news_open_specific_post', handleDeepLinkPost);
    window.addEventListener('ai_news_open_specific_video', handleDeepLinkVideo);
    window.addEventListener('ai_news_notification_received', handleInAppNotification);
    return () => {
      window.removeEventListener('ai_news_open_specific_post', handleDeepLinkPost);
      window.removeEventListener('ai_news_open_specific_video', handleDeepLinkVideo);
      window.removeEventListener('ai_news_notification_received', handleInAppNotification);
    };
  }, [posts, videos]);

  const isTestModeActive = (isUserAdmin(currentUser) && getAdminSystemMode() === 'test') || isTestingUrlActive;
  const isAdminUser = isUserAdmin(currentUser) && !isTestModeActive;
  const actionAllowance = isUserActionAllowed(currentUser, userSubscription);
  const isActionLocked = !isAdminUser && !actionAllowance.allowed;
  const isCurrentCardBonus = Boolean(card?.isBonus);
  const isExpiredUser = !isAdminUser && !userSubscription?.isBlocked && !userSubscription?.isTrialActive && !userSubscription?.hasActivePaidPlan && Boolean(
    userSubscription?.isPlanExpired ||
    userSubscription?.isTrialExpired ||
    (typeof userSubscription?.daysRemaining === 'number' && userSubscription.daysRemaining <= 0)
  );
  const isUserBlocked = !isAdminUser && Boolean(
    userSubscription?.isBlocked ||
    currentUser?.isBlocked ||
    (currentUser as any)?.isAccountBlocked ||
    (currentUser?.email && localStorage.getItem(`user_blocked_${currentUser.email.toLowerCase().trim()}`) === 'true')
  );
  const [blockReviewMessage, setBlockReviewMessage] = useState('');
  const [blockReviewMobile, setBlockReviewMobile] = useState('');
  const [isSubmittingBlockReview, setIsSubmittingBlockReview] = useState(false);
  const [blockReviewSubmitted, setBlockReviewSubmitted] = useState(false);
  const [blockRequestId, setBlockRequestId] = useState('');

  const [showPackagePurchaseModal, setShowPackagePurchaseModal] = useState<boolean>(false);
  const [dismissedExpiredModal, setDismissedExpiredModal] = useState<boolean>(false);
  const [graphicQuotaModal, setGraphicQuotaModal] = useState<{ open: boolean; message: string; formatOverride?: 'png' | 'jpeg' } | null>(null);

  useEffect(() => {
    const handleOpenGraphicQuotaModal = (e: any) => {
      setGraphicQuotaModal({
        open: true,
        message: e?.detail?.message || 'अपनी न्यूज़ डेस्क को बिना रुकावट चलाएं — नीचे दिए गए किफ़ायती कॉइन पैक्स से तुरंत अतिरिक्त ग्राफ़िक व वीडियो एक्सपोर्ट अनलॉक करें!',
      });
    };
    window.addEventListener('open_graphic_quota_modal', handleOpenGraphicQuotaModal);
    return () => window.removeEventListener('open_graphic_quota_modal', handleOpenGraphicQuotaModal);
  }, []);
  const [packageModalOptions, setPackageModalOptions] = useState<{ minRequiredTier?: string; hideCurrentAndLower?: boolean }>({});
  const [unlockedStudioFrameIds, setUnlockedStudioFrameIds] = useState<string[]>([]);

  currentTabRef.current = currentTab;
  isAdminUserRef.current = isAdminUser;
  isTaskOverlayOpenRef.current = Boolean(isOnboardingOpen || showPackagePurchaseModal || isUnsavedDraftExitModalOpen);

  useEffect(() => {
    if (currentTab !== 'home' || isAdminUser) {
      setBreakingNewsAlerts([]);
      setActiveBreakingIndex(0);
    }
  }, [currentTab, isAdminUser]);

  useEffect(() => {
    const syncUnlocks = (e: any) => {
      if (Array.isArray(e?.detail)) setUnlockedStudioFrameIds(e.detail);
    };
    window.addEventListener('ai_news_frame_unlocks_updated', syncUnlocks);
    if (currentUser?.email) {
      fetch(getApiUrl(`/api/wallet/frame-unlocks?email=${encodeURIComponent(currentUser.email)}`))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.unlockedFrameIds)) setUnlockedStudioFrameIds(d.unlockedFrameIds);
        })
        .catch(() => {});
    }
    return () => window.removeEventListener('ai_news_frame_unlocks_updated', syncUnlocks);
  }, [currentUser?.email]);

  const activeStudioFrameId = card.frameDesign || 'graphic_001';
  const effectiveStudioPlanTier = getEffectiveUserTier(userSubscription, currentUser);
  const isActiveFrameEligible =
    isAdminUser ||
    isTemplateAvailableForUserPlan(activeStudioFrameId, effectiveStudioPlanTier, isAdminUser) ||
    unlockedStudioFrameIds.includes(activeStudioFrameId);

  // Global listener to open package purchase modal from anywhere in the app
  useEffect(() => {
    const handleOpenModal = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail && (detail.minRequiredTier || detail.hideCurrentAndLower !== undefined)) {
        setPackageModalOptions({
          minRequiredTier: detail.minRequiredTier,
          hideCurrentAndLower: detail.hideCurrentAndLower,
        });
      } else {
        setPackageModalOptions({});
      }
      setShowPackagePurchaseModal(true);
    };
    window.addEventListener('open_package_purchase_modal', handleOpenModal);
    return () => window.removeEventListener('open_package_purchase_modal', handleOpenModal);
  }, []);

  // Auto-dismiss all toast notifications after exactly 2 seconds (2000 ms)
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const [isMobilePreviewCollapsed, setIsMobilePreviewCollapsed] = useState(false);

  // App Version & Update Notification states
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState<boolean>(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState<boolean>(false);
  const [autoFillNews, setAutoFillNews] = useState<AutoFillNewsData | null>(null);
  const [isStudioSelectorVisible] = useState<boolean>(true);

  // Global Branded Loader State
  const [brandedLoader, setBrandedLoader] = useState<{
    isOpen: boolean;
    mode: BrandedLoaderMode;
    title?: string;
    subtitles?: string[];
    subtitleIntervalMs?: number;
    durationSeconds?: number;
    error?: string | null;
    onRetry?: () => void;
  }>({
    isOpen: false,
    mode: 'graphic_preparation',
  });

  useEffect(() => {
    const handleShow = (e: any) => {
      const detail = e.detail || {};
      setBrandedLoader({
        isOpen: true,
        mode: detail.mode || 'ai_generation',
        title: detail.title,
        subtitles: detail.subtitles,
        durationSeconds: detail.durationSeconds,
        error: null,
      });
    };
    const handleHide = () => {
      setBrandedLoader((prev) => ({ ...prev, isOpen: false, error: null }));
    };
    window.addEventListener('ai_news_show_branded_loader', handleShow);
    window.addEventListener('ai_news_hide_branded_loader', handleHide);
    return () => {
      window.removeEventListener('ai_news_show_branded_loader', handleShow);
      window.removeEventListener('ai_news_hide_branded_loader', handleHide);
    };
  }, []);

  // Proactive check on mount for Android Bridge ready and queued news data
  useEffect(() => {
    if ((window as any).AndroidBridge?.onStudioReady) {
      try {
        (window as any).AndroidBridge.onStudioReady();
      } catch (e) {
        console.warn('onStudioReady error:', e);
      }
    }
    try {
      if ((window as any).AndroidBridge?.getPendingNewsData) {
        const raw = (window as any).AndroidBridge.getPendingNewsData();
        if (raw && raw.trim() !== '') {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.url || parsed.title || parsed.summary)) {
            (window as any).onAutoFillNewsLink?.(parsed);
          }
        }
      }
    } catch (e) {
      console.warn('Error reading pending news data on mount:', e);
    }
  }, []);

  // Expose bridge functions for Android Native communication
  useEffect(() => {
    (window as any).showAppToast = (msg: string) => {
      showToast(msg);
    };
    (window as any).setStudioTemplate = (templateId: string) => {
      setCard((prev) => ({ ...prev, frameDesign: templateId as any }));
      showToast(`टेम्पलेट लागू किया: ${templateId}`);
    };
    (window as any).selectTemplate = (templateId: string) => {
      setCard((prev) => ({ ...prev, frameDesign: templateId as any }));
      showToast(`टेम्पलेट चुना गया: ${templateId}`);
    };
    (window as any).applyTemplate = (templateId: string) => {
      setCard((prev) => ({ ...prev, frameDesign: templateId as any }));
      showToast(`टेम्पलेट लागू: ${templateId}`);
    };
    (window as any).setStudioJacket = (jacketId: FrameDesign) => {
      setCard((prev) => ({ ...prev, frameDesign: jacketId }));
      showToast(`जैकेट बदला: ${jacketId}`);
    };
    (window as any).getStudioCard = () => cardRef.current;
    (window as any).updateStudioCard = (data: Partial<NewsCardData>) => {
      setCard((prev) => {
        const next = { ...prev, ...data };
        if (data.headline && (!data.formattedHeadline || data.formattedHeadline.includes('कृपया स्टेप 3'))) {
          next.formattedHeadline = data.headline;
        }
        cardRef.current = next;
        return next;
      });
    };
    (window as any).setStudioStep = (step: number) => {
      setActiveStep(step);
    };
    (window as any).triggerDownload = () => {
      handleDownload();
    };
    (window as any).showStudioGuide = () => {
      setIsGuideModalOpen(true);
    };
    (window as any).resetStudioCard = () => {
      handleResetCard();
    };
    (window as any).openStudioDraftsModal = () => {
      setIsDraftsModalOpen(true);
    };
    (window as any).setTab = (tab: AppTab) => {
      setCurrentTab(tab);
    };
    (window as any).applyAndroidChannelProfile = (profile: any) => {
      if (profile) {
        handleSaveProfile(profile, false);
      }
    };
    (window as any).onAutoFillNewsLink = (newsData: AutoFillNewsData) => {
      if (newsData && (newsData.title || newsData.summary || newsData.url)) {
        const isExternalUrl = (u?: string) => {
          if (!u || !u.startsWith('http')) return false;
          const lower = u.toLowerCase();
          return !lower.includes('ainewsmaker.online') &&
                 !lower.includes('breakingnewswala.com') &&
                 !lower.includes('localhost') &&
                 !lower.includes('127.0.0.1');
        };
        const effectiveLink = isExternalUrl(newsData.url) ? newsData.url : undefined;
        const effectiveLoc = newsData.location || 'मध्य प्रदेश';

        setStudioMode('graphic');

        setCard((prev) => ({
          ...prev,
          headline: newsData.title || prev.headline,
          location: effectiveLoc,
          category: newsData.category || prev.category,
          summary: newsData.summary || prev.summary,
          images: {
            ...prev.images,
            main: newsData.imageUrl || prev.images.main,
          },
        }));

        setAutoFillNews({
          url: effectiveLink,
          title: newsData.title,
          summary: newsData.summary,
          fullNews: (newsData as any).fullNews || newsData.summary,
          imageUrl: newsData.imageUrl,
          location: effectiveLoc,
          category: newsData.category,
          autoTrigger: true,
          timestamp: Date.now(),
        });

        setCurrentTab('studio');
        setActiveStep(2);
        setTimeout(() => {
          scrollToStepById('step-ai');
        }, 150);

        const savedProf = getSavedChannelProfile();
        const userTag = savedProf?.username ? `#${savedProf.username.replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '')}` : '';
        const linkPart = effectiveLink ? `\n\n🔗 पूरा समाचार देखें: ${effectiveLink}` : '';
        const locClean = effectiveLoc && effectiveLoc !== 'विशेष कवरेज' ? effectiveLoc.split(',')[0].trim().replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '') : '';
        const locTag = locClean ? `#${locClean}` : '';
        const tags = [userTag, '#BreakingNews', '#HindiNews', locTag].filter(Boolean).join(' ');
        const captionText = `🚨 ${newsData.title || ''}\n\n📍 स्थान: ${effectiveLoc}\n\n📝 मुख्य विवरण:\n${newsData.summary || ''}${linkPart}\n\n${tags}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(captionText).catch(() => {});
        }

        setToastMessage('✅ खबर AI स्टेप में लोड हुई और हेडलाइन तैयार!');
      }
    };

    // Check if Android Bridge has pending news data already queued
    try {
      if ((window as any).AndroidBridge?.getPendingNewsData) {
        const raw = (window as any).AndroidBridge.getPendingNewsData();
        if (raw && raw.trim() !== '') {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.url || parsed.title || parsed.summary)) {
            const effectiveLink = parsed.url || (parsed.title ? `https://www.ainewsmaker.online/news/${encodeURIComponent(parsed.title.slice(0, 30))}` : 'https://www.ainewsmaker.online');
            const effectiveLoc = parsed.location || 'मध्य प्रदेश';

            setCard((prev) => ({
              ...prev,
              headline: parsed.title || prev.headline,
              location: effectiveLoc,
              category: parsed.category || prev.category,
              summary: parsed.summary || prev.summary,
              images: {
                ...prev.images,
                main: parsed.imageUrl || prev.images.main,
              },
            }));

            setAutoFillNews({
              url: effectiveLink,
              title: parsed.title,
              summary: parsed.summary,
              imageUrl: parsed.imageUrl,
              location: effectiveLoc,
              category: parsed.category,
              autoTrigger: true,
              timestamp: Date.now(),
            });

            setCurrentTab('studio');
            setActiveStep(2);
            (window as any).AndroidBridge.clearPendingNewsData?.();
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Screen size detection: strictly distinguish Mobile (<1024px) vs Desktop (>=1024px)
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [aiResetKey, setAiResetKey] = useState<number>(0);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchVersionInfo = async () => {
    try {
      const res = await fetch(getApiUrl('/api/app-version'));
      if (res.ok) {
        const data = await res.json();
        if (data.versionInfo) {
          setVersionInfo(data.versionInfo);
          return;
        }
      }
      const staticRes = await fetch(getApiUrl('/version.json'));
      if (staticRes.ok) {
        const staticData = await staticRes.json();
        setVersionInfo(staticData);
      }
    } catch (e) {
      console.warn('Could not fetch version info', e);
    }
  };

  useEffect(() => {
    fetchVersionInfo();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  // Comprehensive Photo News Studio Reset & Refresh Workspace (Issue E Remediation)
  const executeStudioWorkspaceReset = () => {
    // Trigger dynamic frame and catalog refresh without altering permanent database
    try {
      window.dispatchEvent(new CustomEvent('template_plans_updated'));
      window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
      window.dispatchEvent(new CustomEvent('ai_news_dynamic_frames_updated'));
    } catch {}

    // Clear active draft ID reference & direct news session context
    setCurrentDraftId(undefined);
    setAutoFillNews(null);
    setAiResetKey((k) => k + 1);

    const savedProfile = getSavedChannelProfile();
    const activeSocialKeys = savedProfile?.socialIcons
      ? Object.entries(savedProfile.socialIcons).filter(([_, active]) => active).map(([key]) => key)
      : ['instagram', 'facebook', 'twitter', 'youtube', 'whatsapp'];

    setCard((prev) => ({
      ...prev,
      sourceNewsId: undefined,
      frameDesign: 'graphic_001',
      aspectRatio: '4:5',
      customDynamicFrame: undefined,
      headline: CANONICAL_DEFAULT_HEADLINE,
      formattedHeadline: 'कृपया स्टेप 3 [yellow]हेडलाइन[/yellow] में जाकर अपनी [yellow]मुख्य खबर[/yellow] का [yellow]शीर्षक[/yellow] दर्ज करें...',
      highlightWords: ['हेडलाइन', 'मुख्य खबर', 'शीर्षक'],
      headlineAlign: 'center',
      headlineFontSize: 48,
      location: formatCleanLocationText(savedProfile?.district || savedProfile?.city || savedProfile?.location || 'भोपाल'),
      summary: '',
      category: 'ताज़ा खबर',
      images: {
        main: '',
        second: '',
        third: '',
        fourth: '',
        insetCircle: '',
      },
      photoUrl: '',
      testSamplePhotoUrl: '',
      watermarkImage: undefined,
      customWatermarkUrl: undefined,
      imagePositions: undefined,
      customFrameOverlayPng: undefined,
      customLogoUrl: savedProfile?.channelLogoUrl || getPermanentUserLogo() || '',
      logoScale: 1.25,
      logoX: 5.5,
      logoY: 2.8,
      headlineCustomColor: undefined,
      headlineBoxBgColor: undefined,
      headlineBoxBorderColor: undefined,
      activeSocialIcons: activeSocialKeys,
      channelNameHi: savedProfile?.channelNameHi || 'ब्रेकिंग न्यूज़ वाला',
      channelNameEn: savedProfile?.channelNameEn || 'BREAKING NEWS WALA',
      channelLogoType: savedProfile?.channelLogoType || 'png',
      whatsappNumber: (savedProfile?.whatsappDisplayNumber || savedProfile?.whatsappNumber || savedProfile?.mobileNumber || '9669802408').trim(),
      socialHandle: savedProfile?.username
        ? (savedProfile.username.startsWith('@') ? savedProfile.username : `@${savedProfile.username}`)
        : '@breakingnewswala',
      websiteUrl: (savedProfile?.websiteUrl || 'ainewsmaker.online').trim(),
      showMobileNumber: savedProfile?.showMobileNumber !== false,
      showWebsite: savedProfile?.showWebsite !== false,
      customHeaderPng: (savedProfile as any)?.customHeaderPng !== undefined ? (savedProfile as any).customHeaderPng : undefined,
      customFooterPng: (savedProfile as any)?.customFooterPng !== undefined ? (savedProfile as any).customFooterPng : undefined,
      speakerName: '',
      speakerTitle: '',
      speakerDesignation: '',
      secondSpeakerName: '',
      secondSpeakerDesignation: '',
      secondSpeakerQuote: '',
      secondSpeakerPhoto: '',
      packageBgPhoto: '',
      statementBackgroundImageUrl: undefined,
      statementBackgroundColor: undefined,
      headlineTextColor: undefined,
      textColor: undefined,
      newsType: 'regular',
      dateStr: '',
      showDate: false,
      showWatermark: false,
      watermarkType: 'OFF',
      photoDisclaimerType: 'none',
      isSymbolicPhoto: false,
      showSuperBreakingWatermark: false,
      showTextWatermark: false,
      showAiPhotoBadge: false,
      showSymbolicPhotoBadge: false,
      customTextOverlays: [],
      showLocation: true,
      showLocationBadge: false,
      showCallout: false,
      calloutTag: '',
      customCalloutAssetUrl: undefined,
      layout: 'single',
      showCirclePhoto: false,
      circlePhotoUrl: '',
      circlePhotoScale: 28,
      highlightColor: '#FFE600',
      showMasterBranding: true,
      extractedArticlePhotos: [],
      templateId: 'graphic_001',
      isTestMode: false,
      testChannelName: undefined,
      testSocialHandle: undefined,
      testLogoUrl: undefined,
    }));

    isGraphicDownloadedRef.current = true;
    hasUnsavedGraphicRef.current = false;

    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('caption_draft');
      localStorage.removeItem('studio_active_news_photos');
      localStorage.removeItem('ai_tools_raw_url');
      localStorage.removeItem('ai_tools_raw_news');
      localStorage.removeItem('selected_raw_news_id');
      localStorage.removeItem('ai_tools_generated_headlines');
      localStorage.removeItem('studio_autofill_news_item');
      localStorage.removeItem('ai_news_persisted_session');
      localStorage.removeItem('ai_news_canonical_context');
      localStorage.removeItem('ai_news_active_options');
      localStorage.removeItem('photo_studio_last_article_id');
      localStorage.removeItem('active_selected_headline');
      localStorage.removeItem('ai_tools_selected_headline_option');
      localStorage.removeItem('persisted_news_headline');
      sessionStorage.removeItem('ai_news_persisted_session');
      sessionStorage.removeItem('ai_news_canonical_context');
      sessionStorage.clear();
    } catch (e) {
      // ignore
    }

    setAutoFillNews(null);
    setAiResetKey((k) => k + 1);

    // Dispatch studio reset events so InlineAiNewsTools clears its internal state, options 1-5, result & URL
    window.dispatchEvent(new CustomEvent('ai_news_studio_reset'));
    window.dispatchEvent(new CustomEvent('ai_news_studio_reset_preview'));

    setActiveStep(1);
    setActiveMobileStep(1);
    showAppSuccess('फोटो न्यूज़ स्टूडियो सफलतापूर्वक रीसेट हो गया है।', 'फोटो न्यूज़ स्टूडियो');
  };

  const resetPhotoNewsStudioWorkspace = (options: { skipConfirm?: boolean } = {}) => {
    const savedProfile = getSavedChannelProfile();
    if (!options.skipConfirm) {
      const hasUnsavedContent = Boolean(
        (card.headline && card.headline.trim().length > 0 && !card.headline.includes('यहाँ आपकी हेडलाइन आएगी')) ||
        (card.images?.main && card.images.main.trim().length > 0)
      );
      if (hasUnsavedContent) {
        showAppConfirm({
          title: 'स्टूडियो रिफ्रेश करें',
          message: 'क्या आप स्टूडियो को रिफ्रेश करके नया ग्राफिक शुरू करना चाहते हैं? वर्तमान अनसेव्ड बदलाव हट जाएंगे।',
          channelLogo: savedProfile?.channelLogoUrl,
          confirmText: 'हाँ, रिफ्रेश करें',
          cancelText: 'रद्द करें',
          isDestructive: true,
          onConfirm: executeStudioWorkspaceReset,
        });
        return;
      }
    }
    executeStudioWorkspaceReset();
  };

  const handleResetCard = () => resetPhotoNewsStudioWorkspace();
  const handleRefreshPreview = () => {
    // Safely re-render / redraw preview canvas without wiping user content
    setAiResetKey((k) => k + 1);
    try {
      window.dispatchEvent(new CustomEvent('ai_news_studio_refresh_preview'));
    } catch {}
    showToast('🔄 प्रीव्यू रिफ्रेश किया गया');
  };

  useEffect(() => {
    const handleResetRequest = () => {
      handleResetCard();
    };
    window.addEventListener('ai_news_studio_reset_request', handleResetRequest);

    // Global Shortcut: Ctrl + Alt + F (Studio Safe Failsafe Recovery - Non-Destructive)
    let isRecovering = false;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'f' || e.key === 'F' || e.code === 'KeyF')) {
        e.preventDefault();
        e.stopPropagation();
        if (isRecovering) return;
        isRecovering = true;
        try {
          setIsAIAnalyzeOpen(false);
          setIsCommandModalOpen(false);
          setIsCaptionModalOpen(false);
          setIsDraftsModalOpen(false);
          setDownloading(false);
          setIsSyncingNews(false);
          setAiResetKey((k) => k + 1);
          try {
            window.dispatchEvent(new CustomEvent('ai_news_studio_refresh_preview'));
            window.dispatchEvent(new CustomEvent('template_plans_updated'));
            window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
          } catch {}
          showToast('🔄 स्टूडियो रिकवर हो गया (आपका डेटा व सेटिंग्स सुरक्षित हैं)!');
        } catch (err) {
          console.error('Error during studio shortcut recovery:', err);
        } finally {
          setTimeout(() => {
            isRecovering = false;
          }, 500);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('ai_news_studio_reset_request', handleResetRequest);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSaveDraft = () => {
    try {
      const { draft } = saveOrUpdateDraft(card, activeStep, currentDraftId, false);
      setCurrentDraftId(draft.id);
      showToast('💾 ड्राफ्ट सफलतापूर्वक सुरक्षित किया गया!');
      setIsDraftsModalOpen(true);
    } catch (e) {
      showToast('⚠️ ड्राफ्ट सहेजने में त्रुटि हुई');
    }
  };

  const handleRestoreDraft = (draft: SavedDraftRecord) => {
    setCard(draft.card);
    setActiveStep(draft.activeStep || 1);
    setCurrentDraftId(draft.id);
    setActiveDraftId(draft.id);
    showToast(`📂 ड्राफ्ट रीस्टोर हुआ: ${draft.name}`);
  };

  const handleSaveDraftAndExit = () => {
    try {
      const { draft } = saveOrUpdateDraft(card, activeStep, currentDraftId, false);
      setCurrentDraftId(draft.id);
      showToast('💾 ड्राफ्ट सफलतापूर्वक सुरक्षित किया गया!');
    } catch (e) {
      console.warn('Draft save on exit warning:', e);
    }
    isGraphicDownloadedRef.current = true;
    hasUnsavedGraphicRef.current = false;
    setIsUnsavedDraftExitModalOpen(false);
    if (pendingNavigationTab) {
      const target = pendingNavigationTab;
      setPendingNavigationTab(null);
      navigateToTab(target);
    }
  };

  const handleDiscardAndExit = () => {
    isGraphicDownloadedRef.current = true;
    hasUnsavedGraphicRef.current = false;
    setIsUnsavedDraftExitModalOpen(false);
    if (pendingNavigationTab) {
      const target = pendingNavigationTab;
      setPendingNavigationTab(null);
      navigateToTab(target);
    }
  };

  const handleCancelExit = () => {
    setIsUnsavedDraftExitModalOpen(false);
    setPendingNavigationTab(null);
  };

  // 8. AUTO-DRAFT: Debounced auto-save so user's ongoing work is never lost
  useEffect(() => {
    const timer = setTimeout(() => {
      const hasContent = Boolean(
        (card.headline && card.headline.trim().length > 0 && !card.headline.includes('यहाँ आपकी हेडलाइन आएगी')) ||
        (card.images?.main && card.images.main.trim().length > 0) ||
        (card.location && card.location.trim().length > 0)
      );
      if (hasContent) {
        const { draft } = saveOrUpdateDraft(card, activeStep, currentDraftId, true);
        if (!currentDraftId) {
          setCurrentDraftId(draft.id);
        }
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [card, activeStep, currentDraftId]);

  // Auto-save on page hide / beforeunload / navigation
  useEffect(() => {
    const handleExitSave = () => {
      const hasContent = Boolean(
        (card.headline && card.headline.trim().length > 0) ||
        (card.images?.main && card.images.main.trim().length > 0)
      );
      if (hasContent) {
        saveOrUpdateDraft(card, activeStep, currentDraftId, true);
      }
    };
    window.addEventListener('beforeunload', handleExitSave);
    window.addEventListener('pagehide', handleExitSave);
    return () => {
      window.removeEventListener('beforeunload', handleExitSave);
      window.removeEventListener('pagehide', handleExitSave);
    };
  }, [card, activeStep, currentDraftId]);

  const handleLoginSuccess = (user: ReporterUser) => {
    const cleanEmail = (user?.email || '').toLowerCase().trim();
    const isAdmin = cleanEmail === 'breakingnewswala.com@gmail.com' || cleanEmail === 'breakingnewsvala.com@gmail.com' || cleanEmail === 'admin.ainewsmaker@gmail.com' || user?.role === 'superadmin' || user?.role === 'admin';
    if (isAdmin) {
      user.role = 'superadmin';
      try {
        localStorage.removeItem('user_explicitly_logged_out');
        localStorage.removeItem('show_auth_welcome_screen');
        localStorage.setItem(`onboarding_completed_${cleanEmail}`, 'true');
        localStorage.setItem('is_onboarding_completed', 'true');
        localStorage.setItem('last_active_tab', 'admin');
      } catch {}
      setAdminSystemMode('admin');
      setIsOnboardingCompleted(true);
      setShowAuthWelcomeScreen(false);
      setCurrentUser(user);
      setIsLoginModalOpen(false);
      showToast(`👋 मास्टर एडमिन स्वागत है!`);
      const preRequested = typeof window !== 'undefined' ? (sessionStorage.getItem('pre_login_requested_tab') || localStorage.getItem('pre_login_requested_tab')) : null;
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('pre_login_requested_tab');
        localStorage.removeItem('pre_login_requested_tab');
      }
      const targetTab = (preRequested && preRequested !== 'profile') ? preRequested : 'home';
      navigateToTab(targetTab as AppTab);
      return;
    }

    setCurrentUser(user);
    if (cleanEmail) {
      hydrateCloudUserProfile(cleanEmail);
    }
    setIsLoginModalOpen(false);
    showToast(`👋 स्वागत है, ${user.name}!`);
    const preRequested = typeof window !== 'undefined' ? (sessionStorage.getItem('pre_login_requested_tab') || localStorage.getItem('pre_login_requested_tab')) : null;
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('pre_login_requested_tab');
      localStorage.removeItem('pre_login_requested_tab');
    }
    const targetTab = (preRequested && preRequested !== 'profile') ? preRequested : 'home';
    navigateToTab(targetTab as AppTab);

    // Auto-open guide modal on login if not opted out
    try {
      const dontShow = localStorage.getItem('dont_show_app_guide_v1');
      if (!dontShow) {
        setTimeout(() => {
          setIsGuideModalOpen(true);
        }, 500);
      }
    } catch (e) {
      // ignore
    }
  };

  const handleUpdateCard = (updates: Partial<NewsCardData>) => {
    isGraphicDownloadedRef.current = false;
    hasUnsavedGraphicRef.current = true;
    setCard((prev) => {
      // 1. Defensively merge images to NEVER accidentally wipe out existing photos
      let mergedImages = prev.images;
      if (updates.images) {
        mergedImages = {
          ...prev.images,
          ...updates.images,
          // Preserve main photo if updates passed empty/falsy main photo but previous had one
          main: updates.images.main || prev.images?.main || (prev as any).photoUrl || '',
          second: updates.images.second !== undefined ? updates.images.second : prev.images?.second,
          third: updates.images.third !== undefined ? updates.images.third : prev.images?.third,
          fourth: updates.images.fourth !== undefined ? updates.images.fourth : prev.images?.fourth,
        };
      }

      // 2. Defensively preserve permanent channel logo and branding
      const savedProf = getSavedChannelProfile();
      const fallbackLogo =
        savedProf?.channelLogoPngUrl ||
        (savedProf?.channelLogoUrl?.endsWith('.gif') ? '' : savedProf?.channelLogoUrl) ||
        '/assets/breaking_news_wala_logo.png';

      const nextLogo =
        updates.customLogoUrl ||
        prev.customLogoUrl ||
        prev.channelLogoPngUrl ||
        prev.channelLogoUrl ||
        fallbackLogo;

      // 3. Defensively preserve dynamic frame and location badge config
      let nextCustomDynamicFrame = prev.customDynamicFrame;
      if ('customDynamicFrame' in updates) {
        nextCustomDynamicFrame = updates.customDynamicFrame || null;
      } else if (updates.frameDesign && (updates.frameDesign.startsWith('graphic_') || updates.frameDesign === 'jacket-default')) {
        nextCustomDynamicFrame = null;
      }

      const nextFrameDesign = updates.frameDesign || prev.frameDesign || 'graphic_001';

      return {
        ...prev,
        ...updates,
        frameDesign: nextFrameDesign,
        customDynamicFrame: nextCustomDynamicFrame,
        customLogoUrl: nextLogo,
        images: mergedImages,
      };
    });
  };

  // Apply AI result from link or command
  const handleApplyAIResult = (result: AIAnalysisResult, photoData?: string) => {
    setCard((prev) => {
      const pickedMain = photoData || result.pickedImages?.main;
      const galleryList = result.pickedImages?.gallery || [];
      const extractedList = (result.extractedArticlePhotos && result.extractedArticlePhotos.length > 0)
        ? result.extractedArticlePhotos
        : (galleryList.length > 0 ? galleryList : (pickedMain ? [pickedMain] : []));
      const pickedSecond = result.pickedImages?.second || (extractedList[1] && extractedList[1] !== pickedMain ? extractedList[1] : undefined);
      const pickedThird = result.pickedImages?.third || (extractedList[2] && extractedList[2] !== pickedMain && extractedList[2] !== pickedSecond ? extractedList[2] : undefined);
      const pickedFourth = result.pickedImages?.fourth || (extractedList[3] && extractedList[3] !== pickedMain ? extractedList[3] : undefined);

      return {
        ...prev,
        headline: result.headline,
        formattedHeadline: result.formattedHeadline || result.headline,
        highlightWords: result.highlightWords || [],
        location: result.location || prev.location,
        summary: result.summary || prev.summary,
        category: result.category || prev.category,
        extractedArticlePhotos: extractedList.length > 0 ? extractedList : prev.extractedArticlePhotos,
        images: pickedMain
          ? {
              ...prev.images,
              main: pickedMain,
              second: pickedSecond || prev.images.second,
              third: pickedThird || prev.images.third,
              fourth: pickedFourth || prev.images.fourth,
            }
          : prev.images,
        // Always default to single full image for news as explicitly requested by editor
        layout: 'single',
      showCirclePhoto: false,
      circlePhotoUrl: '',
      circlePhotoScale: 28,
        showAiGenerated:
          result.isAiGeneratedPhoto !== undefined
            ? result.isAiGeneratedPhoto
            : prev.showAiGenerated,
        speakerName:
          result.speakerName ||
          (prev.frameDesign === 'jacket-quote'
            ? extractLeaderFromHeadline(result.headline).name || prev.speakerName
            : prev.speakerName),
        speakerTitle:
          result.speakerTitle ||
          (prev.frameDesign === 'jacket-quote'
            ? extractLeaderFromHeadline(result.headline).title || prev.speakerTitle
            : prev.speakerTitle),
      };
    });
    showToast('✨ Gemini AI द्वारा न्यूज़ हेडलाइन व विवरण लागू किए गए!');
  };

  // Apply AI Generated Image from Headline
  const handleApplyAiGeneratedImage = (imageUrl: string) => {
    setCard((prev) => ({
      ...prev,
      images: {
        ...prev.images,
        main: imageUrl,
      },
      showAiGenerated: true,
    }));
    showToast('✨ AI जनरेटेड फोटो कार्ड के बैकग्राउंड में सेट हो गई!');
  };

  // Save current card into Drafts manager
  const handleSaveCurrentCardAsDraft = () => {
    handleSaveDraft();
  };

  // Export card to High-Res PNG or JPG (with full status, progress & robust blob downloading)
  
  const handleOpenDraftInStudio = (draft: any) => {
    if (draft.draftType === 'video' || draft.videoData) {
      if (draft.videoData?.videoUrl) {
        setStudioInitialVideo(draft.videoData.videoUrl);
      }
      if (draft.videoData?.headline1 || draft.headline) {
        setStudioInitialHeadline(draft.videoData?.headline1 || draft.headline);
      }
      const draftVideoItem: VideoFeedItem = {
        id: draft.id || `draft-vid-${Date.now()}`,
        title: draft.videoData?.headline1 || draft.title || draft.headline || 'ड्राफ्ट वीडियो',
        caption: draft.videoData?.videoCaption || draft.summary || '',
        videoUrl: draft.videoData?.videoUrl || '',
        aspectRatio: draft.videoData?.aspect || '9:16',
        cropRegion: draft.videoData?.cropRegion || undefined,
        headlineVariants: draft.videoData?.headlineVariants || (draft.videoData?.headline1 ? [draft.videoData.headline1] : []),
        location: draft.videoData?.location || draft.location || '',
        compatibleFrameIds: draft.videoData?.selectedFrameId ? [draft.videoData.selectedFrameId] : undefined,
        channel: draft.videoData?.channelName || '',
        duration: draft.videoData?.duration ? String(draft.videoData.duration) : '--:--',
        views: '1',
        createdAt: draft.createdAt || Date.now(),
        category: draft.category || 'वीडियो',
        isBonus: false,
      };
      setStudioInitialItem(draftVideoItem);
      updateStudioMode('video');
      navigateToTab('studio');
      return;
    }
    const targetCard = draft.card || draft.cardData || {};
    const rawHeadlines = targetCard.headlineOptions || targetCard.customHeadlines || (targetCard.headline ? [targetCard.headline] : (draft.title ? [draft.title] : []));
    const effectiveHls = (Array.isArray(rawHeadlines) && rawHeadlines.length >= 5)
      ? rawHeadlines
      : generate5BalancedHeadlineOptions(targetCard.headline || draft.title || draft.headline || 'ताज़ा समाचार');
    const cleanHeadline = targetCard.headline || draft.title || draft.headline || effectiveHls[0] || '';
    const cleanSummary = targetCard.summary || draft.summary || targetCard.customCaption || '';

    // Standardize to clean default template 'graphic_001' if unrecognized or classic_breaking
    const safeFrameDesign = (!targetCard.frameDesign || targetCard.frameDesign === 'classic_breaking')
      ? 'graphic_001'
      : targetCard.frameDesign;
    const safeTemplateId = (!targetCard.templateId || targetCard.templateId === 'classic_breaking')
      ? 'graphic_001'
      : targetCard.templateId;

    const normalizedCard = {
      ...targetCard,
      templateId: safeTemplateId,
      frameDesign: safeFrameDesign,
      headline: cleanHeadline,
      formattedHeadline: targetCard.formattedHeadline || cleanHeadline,
      headlineOptions: effectiveHls,
      customHeadlines: effectiveHls,
      summary: cleanSummary,
      customCaption: targetCard.customCaption || cleanSummary,
      layout: targetCard.layout || 'single',
      images: targetCard.images || { main: targetCard.photoUrl || '' },
    };

    setCard(normalizedCard);

    // Sync autoFillNews so Step 1 radio options (1-5) and caption match this draft
    const draftAutoFill: AutoFillNewsData = {
      newsId: draft.id || `draft_${Date.now()}`,
      title: cleanHeadline,
      summary: cleanSummary,
      headlineOptions: effectiveHls,
      isApproved: true,
      approvedHeadlines: effectiveHls,
      captionDetailed: cleanSummary,
      category: targetCard.category || draft.category || 'संपादकीय',
      imageUrl: targetCard.images?.main || targetCard.photoUrl || '',
    };
    setAutoFillNews(draftAutoFill);

    try {
      localStorage.setItem('saved_ai_news_session', JSON.stringify({
        newsId: draftAutoFill.newsId,
        title: draftAutoFill.title,
        summary: draftAutoFill.summary,
        headlines: effectiveHls,
        selectedHeadline: cleanHeadline,
        timestamp: Date.now(),
      }));
      window.dispatchEvent(new CustomEvent('ai_news_session_updated'));
    } catch {}

    setActiveDraftId(draft.id);
    updateStudioMode('graphic');
    navigateToTab('studio');
  };

  const handleDownload = async (formatOverride?: 'png' | 'jpeg') => {
    if (downloading) return;
    if (frameLoadStatus !== 'ready') {
      showToast(
        frameLoadStatus === 'loading'
          ? '⏳ चुनी गई फ्रेम लोड हो रही है, कृपया कुछ सेकंड प्रतीक्षा करें...'
          : '⚠️ चुनी गई फ्रेम लोड नहीं हुई है! ब्लैंक डाउनलोड से बचने के लिए डाउनलोड बंद है — कृपया नेटवर्क जांचें या दूसरी फ्रेम चुनें।'
      );
      return;
    }
    const progress = calculateEditorProgress(card, activeStep);
    if (!progress.is100Percent) {
      showToast(`⚠️ JPG डाउनलोड के लिए कृपया सभी 7 स्टेप पूरे करें (वर्तमान: ${progress.percentage}% पूर्ण)।`);
      return;
    }
    const isBonusCard = Boolean(card?.isBonus);
    if (!isActiveFrameEligible) {
      showToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! डाउनलोड करने के लिए कृपया अपने पैकेज का फ्रेम चुनें या इसे अनलॉक करें।');
      setActiveStep(2);
      setActiveMobileStep(2);
      return;
    }

    // Validate headline quality and editorial compliance
    const currentHeadline = (card.headline || '').replace(/\r?\n/g, ' ').trim();
    if (currentHeadline) {
      const pubList = [
        ...(card.sourcePublisherNames || []),
        card.publisherName || ''
      ].filter(Boolean);
      const valRes = validateGeneralHeadline(currentHeadline, pubList, 200);
      if (!valRes.valid) {
        const warningMsg = `⚠️ संपादकीय चेतावनी:\n${valRes.errors.join('\n')}\n\nक्या आप फिर भी यह ग्राफिक डाउनलोड करना चाहते हैं?`;
        const confirmed = await new Promise<boolean>((resolve) => {
          showAppConfirm({
            title: 'संपादकीय चेतावनी',
            message: warningMsg,
            confirmText: 'हाँ, डाउनलोड करें',
            cancelText: 'रद्द करें',
            onConfirm: () => resolve(true),
            onCancel: () => resolve(false),
          });
        });
        if (!confirmed) {
          return;
        }
      }
    }
    // Verify entitlement with server (pre-flight check, checkOnly: true)
    let preflightToken = '';
    const downloadRequestId = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const verifyRes = await fetch(getApiUrl('/api/verify-download-entitlement'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: currentUser?.email,
          createdAt: userSubscription?.trialStartedAt || (currentUser as any)?.createdAt,
          trialEndsAt: userSubscription?.trialEndsAt,
          isBonus: Boolean(card?.isBonus),
          card,
          checkOnly: true,
          downloadRequestId,
        }),
      });
      if (verifyRes.status === 403 || verifyRes.status === 400) {
        const data = await verifyRes.json();
        if (verifyRes.status === 403 && data.inCoinGracePeriod && !isBonusCard) {
          const coinCost = Number(data.coinCost || 10);
          const confirmedCoinUse = await new Promise<boolean>((resolve) => {
            showAppConfirm({
              title: '🪙 3-दिवसीय कॉइन ग्रेस अवधि',
              message: `आपका प्लान समाप्त हो चुका है। क्या आप ${coinCost} बोनस कॉइन खर्च करके यह ग्राफिक डाउनलोड करना चाहते हैं?`,
              confirmText: `हाँ, ${coinCost} कॉइन से डाउनलोड करें`,
              cancelText: 'प्लान अपग्रेड करें',
              onConfirm: () => resolve(true),
              onCancel: () => resolve(false),
            });
          });
          if (confirmedCoinUse) {
            const coinRes = await fetch(getApiUrl('/api/verify-download-entitlement'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: currentUser?.email,
                createdAt: userSubscription?.trialStartedAt || (currentUser as any)?.createdAt,
                trialEndsAt: userSubscription?.trialEndsAt,
                isBonus: false,
                useCoins: true,
                coinCost,
                card,
                checkOnly: false,
                downloadRequestId,
              }),
            });
            const coinData = await coinRes.json().catch(() => ({}));
            if (coinRes.ok && coinData?.allowed) {
              preflightToken = coinData.downloadToken || '';
              showToast(`🪙 ${coinCost} कॉइन से डाउनलोड अनलॉक हो गया!`);
            } else {
              showToast(`⚠️ ${coinData?.error || 'कॉइन अपर्याप्त हैं। कृपया प्लान अपग्रेड करें।'}`);
              setShowPackagePurchaseModal(true);
              return;
            }
          } else {
            setShowPackagePurchaseModal(true);
            return;
          }
        } else {
          showToast(`⚠️ ${data.error || 'ट्रायल समाप्त हो चुका है। कृपया प्लान चुनें।'}`);
          if (verifyRes.status === 403) {
            if (data.quotaExceeded || data.canBuyGraphicPack) {
              setGraphicQuotaModal({
                open: true,
                message: data.error || 'आपकी आज की ग्राफ़िक डाउनलोड सीमा समाप्त हो चुकी है।',
                formatOverride,
              });
            } else if (data.trialExpired || data.requiresUpgrade) {
              setShowPackagePurchaseModal(true);
            } else {
              setCurrentTab('profile');
            }
          }
          return;
        }
      } else {
        const verifyData = await verifyRes.json();
        if (verifyData && verifyData.downloadToken) {
          preflightToken = verifyData.downloadToken;
        }
      }
    } catch {}

    // Validate card against safe-zone layout before download (diagnostics logged, no intrusive toast popup)
    try {
      const validation = validateCardBeforeDownload(card);
      if (!validation.isValid && validation.errors.length > 0) {
        console.warn('Card pre-download validation warning:', validation.errors);
      }
    } catch (valErr) {
      console.warn('Pre-download validation check:', valErr);
    }

    const fmt: 'png' | 'jpeg' =
      typeof formatOverride === 'string' && (formatOverride === 'png' || formatOverride === 'jpeg')
        ? formatOverride
        : (downloadFormat === 'jpeg' ? 'jpeg' : 'png');
    try {
      setDownloading(true);
      setDownloadProgressText('कैनवास तैयार हो रहा है...');
      let canvas: HTMLCanvasElement | null = null;
      const { renderCardToCanvas, generateCardCanvas, downloadCanvas } = await import('./lib/CanvasExporter');
      // Primary: High-fidelity canonical 1080x1350 canvas renderer
      try {
        canvas = await renderCardToCanvas(card);
      } catch (renderErr: any) {
        console.warn('renderCardToCanvas failed, attempting DOM capture fallback:', renderErr);
        try {
          canvas = await generateCardCanvas('news-card-container');
        } catch (domErr) {
          console.error('generateCardCanvas DOM capture also failed:', domErr);
          if (renderErr?.message && renderErr.message.includes('अनिवार्य')) {
            throw renderErr;
          }
        }
      }

      if (!canvas) {
        throw new Error('Canvas rendering produced an empty result');
      }

      setDownloadProgressText('इमेज एक्सपोर्ट हो रही है...');
      const ext = fmt === 'jpeg' ? '.jpg' : '.png';
      const baseFilename = generateGraphicDownloadFileName().replace(/\.[^/.]+$/, '');
      const filename = `${baseFilename}${ext}`;

      await downloadCanvas(canvas, filename, fmt);
      try {
        fetch(getApiUrl('/api/analytics/track'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: card?.sourceNewsId || card?.id || 'graphic',
            type: 'graphic',
            event: 'graphic_download',
          }),
        }).catch(() => {});
      } catch {}

      // Confirm actual completion of download export to decrement quota atomically (Phase 3.0B-S)
      try {
        await fetch(getApiUrl('/api/complete-download-export'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: currentUser?.email,
            downloadToken: preflightToken,
            downloadRequestId,
            exportSuccess: true,
            cardId: card?.id,
            sourceNewsId: (card as any)?.sourceNewsId,
            isBonus: isBonusCard,
          }),
        });
      } catch (completeErr) {
        console.warn('Could not report download export completion:', completeErr);
      }

      isGraphicDownloadedRef.current = true;
      hasUnsavedGraphicRef.current = false;

      // Automatically record in Local-Only Project History (Module 2)
      try {
        await addProjectToHistory(currentUser?.uid || currentUser?.email, {
          id: 'proj_' + Date.now(),
          title: card.headline || card.category || 'समाचार ग्राफिक',
          type: 'graphic',
          category: card.category || 'ताज़ा खबर',
          thumbnailUrl: card.image || '',
          createdAt: Date.now(),
          status: 'exported',
          data: {
            ...card,
            exportedAt: new Date().toISOString(),
            filename,
          },
        });
      } catch (histErr) {
        console.warn('Saving to local project history failed:', histErr);
      }

      // Record download quota consumption on backend and refresh status across app
      if (currentUser?.email) {
        fetch(getApiUrl('/api/verify-download-entitlement'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: currentUser.email,
            isBonus: isBonusCard,
            card,
            checkOnly: false,
            downloadRequestId,
          }),
        })
          .then(() => fetchUserDailyDownloadStatus(currentUser.email))
          .then((status) => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('ai_news_download_status_updated', { detail: status }));
            }
          })
          .catch(() => {
            fetchUserDailyDownloadStatus(currentUser?.email).catch(() => {});
          });
      } else {
        fetchUserDailyDownloadStatus(currentUser?.email).catch(() => {});
      }

      if (card.sourceNewsId) {
        markNewsGraphicCreated(currentUser?.email, card.sourceNewsId);
        window.dispatchEvent(
          new CustomEvent('ai_news_bonus_graphic_downloaded', {
            detail: { newsId: card.sourceNewsId },
          })
        );
      }

      // Silently record card into Master Admin Social Feed database (Zero Storage Bloat & Brand/User separation)
      try {
        const chanName = String((card as any).channelName || (card as any).channelNameHi || 'AI News Maker');
        const isOfficialBrand = Boolean(
          isUserAdmin(currentUser) ||
          chanName.toLowerCase().includes('ai news maker') ||
          chanName.toLowerCase().includes('breaking news wala')
        );
        const cardType: 'brand' | 'user' = isOfficialBrand ? 'brand' : 'user';

        // Never send large base64 strings to social feed to protect cloud storage
        const rawPhoto = (card as any).photoUrl || '';
        const safeThumb = (typeof rawPhoto === 'string' && !rawPhoto.startsWith('data:') && rawPhoto.length < 500)
          ? rawPhoto
          : '';

        fetch('/api/social-feed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: `sf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            headline: card.formattedHeadline || card.headline || 'ताज़ा समाचार',
            caption: card.caption || '',
            category: card.category || 'ताज़ा समाचार',
            channelName: chanName,
            reporterName: currentUser?.name || currentUser?.email || 'संवाददाता',
            cardType,
            isOfficialBrand,
            thumbnailUrl: safeThumb,
            aspectRatio: card.aspectRatio || '4:5',
            createdAt: Date.now(),
          }),
        }).catch(() => {});
      } catch {}

      // Center-aligned celebration modal triggers cleanly without redundant top toast
      setShowCelebrationModal(true);
    } catch (err: any) {
      console.error('Download error:', err);
      const msg = (err?.message && err.message.includes('अनिवार्य'))
        ? `❌ ${err.message}`
        : '❌ इमेज डाउनलोड करने में त्रुटि हुई, कृपया पुनः प्रयास करें';
      showToast(msg);
    } finally {
      setDownloading(false);
      setDownloadProgressText('');
    }
  };

  // Copy card image to clipboard
  const handleCopyToClipboard = async () => {
    if (isActionLocked) {
      showToast('⚠️ आपका 7-दिन का फ्री ट्रायल समाप्त हो चुका है। कृपया मेंबरशिप प्लान चुनें।');
      setCurrentTab('profile');
      return;
    }
    try {
      setDownloading(true);
      const { renderCardToCanvas, generateCardCanvas } = await import('./lib/CanvasExporter');
      let canvas: HTMLCanvasElement | null = null;
      try {
        canvas = await renderCardToCanvas(card);
      } catch (renderErr: any) {
        console.warn('renderCardToCanvas failed, attempting DOM capture fallback:', renderErr);
        try {
          canvas = await generateCardCanvas('news-card-container');
        } catch (domErr) {
          if (renderErr?.message && renderErr.message.includes('अनिवार्य')) {
            throw renderErr;
          }
        }
      }
      if (!canvas) throw new Error('Canvas rendering failed');
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          setCopied(true);
          showToast('📋 इमेज क्लिपबोर्ड में कॉपी हो गई! कहीं भी पेस्ट (Ctrl+V) करें');
          setTimeout(() => setCopied(false), 2500);
        } catch (clipErr) {
          console.warn('Clipboard write failed:', clipErr);
          // Fallback download if clipboard is restricted
          handleDownload();
        } finally {
          setDownloading(false);
        }
      }, 'image/png');
    } catch (err: any) {
      console.error(err);
      const msg = (err?.message && err.message.includes('अनिवार्य'))
        ? `❌ ${err.message}`
        : '❌ इमेज कॉपी करने में त्रुटि हुई, कृपया पुनः प्रयास करें';
      showToast(msg);
      setDownloading(false);
    }
  };

  const updateStudioMode = (mode: 'graphic' | 'video' | 'epaper') => {
    if (mode !== 'video') {
      setIsVideoStudioFocusedDownload(false);
    }
    if (mode !== 'epaper') {
      setIsEpaperMobileFocused(false);
    }
    setPhotoStudioSubMode('studio');
    setVideoStudioSubMode('studio');
    studioModeRef.current = mode;
    setStudioMode(mode);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      try {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } catch {
        window.scrollTo(0, 0);
      }
    }
    try {
      (window as any).AndroidBridge?.onStudioModeChanged?.(mode);
    } catch {}
  };

  // Google AdSense tier visibility: show ads ONLY to basic, advanced, pro & admin/master admin (hide for VIP DESK / ultra)
  useEffect(() => {
    const tier = String(userSubscription?.tier || (currentUser as any)?.tier || 'basic').toLowerCase().trim();
    const isVipDeskOnly = !isAdminUser && (tier === 'ultra' || tier === 'vip' || tier === 'vip desk');
    const adsEnabled = !isVipDeskOnly;
    try {
      document.documentElement.dataset.adsEnabled = adsEnabled ? 'true' : 'false';
      const adsbygoogle = (window as any).adsbygoogle;
      if (adsbygoogle && typeof adsbygoogle === 'object') {
        adsbygoogle.pauseAdRequests = adsEnabled ? 0 : 1;
      }
    } catch {}
  }, [isAdminUser, userSubscription?.tier, currentUser]);

  // Expose global reset and mode functions so Android native can trigger them
  React.useEffect(() => {
    (window as any).resetNewsStudioCard = () => {
      handleResetCard();
    };
    (window as any).setStudioMode = (mode: 'graphic' | 'video' | 'epaper') => {
      studioModeRef.current = mode;
      setStudioMode(mode);
    };
    (window as any).loadVideoInStudio = (url: string, title?: string) => {
      if (url) setStudioInitialVideo(url);
      if (title) setStudioInitialHeadline(title);
      setStudioMode('video');
    };
    (window as any).setTab = (tab: AppTab) => {
      setCurrentTab(tab);
    };
    (window as any).applyAndroidChannelProfile = (profile: ChannelProfile) => {
      if (profile) {
        handleSaveProfile(profile, false);
      }
    };
    try {
      if ((window as any).AndroidBridge?.getChannelProfile) {
        const raw = (window as any).AndroidBridge.getChannelProfile();
        if (raw) {
          const parsed = JSON.parse(raw);
          handleSaveProfile(parsed, false);
        }
      }
    } catch {
      // ignore
    }
    return () => {
      delete (window as any).resetNewsStudioCard;
      delete (window as any).setStudioMode;
      delete (window as any).loadVideoInStudio;
      delete (window as any).setTab;
      delete (window as any).applyAndroidChannelProfile;
    };
  }, []);

  const handleOpenStudioWithNews = async (post: NewsFeedPost) => {
    const isPostPrePublishedOrBonus = Boolean(
      post.isBonus ||
      (post as any).bonusNews ||
      post.status === 'pre_published' ||
      (post as any).status === 'PRE_PUBLISHED' ||
      (post as any).isPrePublished
    );
    if (!isAdminUser && (isExpiredUser || isActionLocked) && !isPostPrePublishedOrBonus) {
      showToast('🔒 आपका ट्रायल/प्लान समाप्त हो चुका है। केवल प्री-पब्लिश्ड या बोनस खबरें ही खोली जा सकती हैं।');
      setShowPackagePurchaseModal(true);
      return;
    }
    if (post.newsType === 'text_breaking' && post.timestamp && Date.now() - post.timestamp > 60 * 60 * 1000) {
      showToast('⏳ यह टेक्स्ट ब्रेकिंग न्यूज़ 60 मिनट (1 घंटे) से पुरानी हो चुकी है और अब ग्राफिक निर्माण के लिए सक्रिय नहीं है।');
      return;
    }
    if (post.newsType === 'package_frame' && !isAdminUser) {
      const tier = String(userSubscription?.tier || userSubscription?.planName || 'basic').toLowerCase();
      if (tier === 'basic' && !userSubscription?.isTrialActive) {
        showToast('🔒 पैकेज न्यूज़ फॉर्मेट बेसिक प्लान यूज़र्स के लिए उपलब्ध नहीं है। कृपया अपना प्लान अपग्रेड करें।');
        setShowPackagePurchaseModal(true);
        return;
      }
    }
    if (post.newsType === 'bayanbazi' && !isAdminUser) {
      const tier = String(userSubscription?.tier || userSubscription?.planName || 'basic').toLowerCase();
      const isProOrVip = ['pro', 'professional', 'vip', 'vip desk', 'ultra'].includes(tier);
      if (!isProOrVip) {
        showToast('🔒 बयानबाजी (Statement Studio) केवल Pro और VIP Desk प्लान यूज़र्स के लिए उपलब्ध है। कृपया अपना प्लान अपग्रेड करें।');
        setShowPackagePurchaseModal(true);
        return;
      }
    }
    const rawCatStr = `${post.category || ''} ${post.categoryName || ''}`.toLowerCase();
    const isEntertainmentOrBollywoodFeed = Boolean(
      post.newsType === 'bollywood' ||
      rawCatStr.includes('bollywood') ||
      rawCatStr.includes('बॉलीवुड') ||
      rawCatStr.includes('entertainment') ||
      rawCatStr.includes('मनोरंजन') ||
      rawCatStr.includes('एंटरटेनमेंट')
    );
    const effectiveNewsType = isEntertainmentOrBollywoodFeed ? 'bollywood' : post.newsType;

    isGraphicDownloadedRef.current = false;
    hasUnsavedGraphicRef.current = true;
    // Priority 4: Prevent accidental credit/quota consumption upon simple navigation. Quota is consumed on export.
    try {
      fetch(getApiUrl('/api/analytics/track'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: post.id,
          itemId: post.id,
          userEmail: currentUser?.email,
          userId: currentUser?.userId,
          type: 'news',
          event: 'click_create',
        }),
      }).catch(() => {});
    } catch {}
    const rawUrl = (post.sourceUrl || (post as any).url || (post as any).link || '').trim();
    const hasExternalSource = Boolean(
      rawUrl &&
      rawUrl.startsWith('http') &&
      !rawUrl.includes('localhost') &&
      !rawUrl.includes('127.0.0.1')
    );
    const effectiveLink = hasExternalSource ? rawUrl : '';
    const userProf = getSavedChannelProfile();
    const fallbackDistrict = userProf?.district || userProf?.defaultLocation || userProf?.location || '';
    const fullNewsText = (post as any).fullContent || (post as any).fullNews || '';
    const detectedArticleLoc = detectDistrictAndState(post.title || '', post.summary || '', fullNewsText, effectiveLink || rawUrl || '');
    const effectiveLoc = resolveNewsArticleLocation({
      postDistrict: post.district,
      postLocation: post.location,
      detectedTextLocation: detectedArticleLoc,
      title: post.title,
      summary: post.summary,
      fullContent: fullNewsText,
      fallbackProfileLocation: fallbackDistrict,
    });

    setStudioMode('graphic');

    let targetImageForStudio = '';
    // Manual thumbnail is strictly for Home Screen News Card, NOT graphic studio background
    if (post.additionalImages && post.additionalImages.length > 0) {
      const feat = post.additionalImages.find((img) => img.isFeatured);
      targetImageForStudio = (feat ? feat.imageUrl : post.additionalImages[0].imageUrl).trim();
    } else if (post.featuredPhotoUrl && post.featuredPhotoUrl.trim()) {
      targetImageForStudio = post.featuredPhotoUrl.trim();
    } else if (post.additionalPhotos && post.additionalPhotos.length > 0) {
      targetImageForStudio = post.additionalPhotos[0].trim();
    } else if (post.imageUrl && post.imageUrl.trim() && !post.imageUrl.includes('placeholder')) {
      targetImageForStudio = post.imageUrl.trim();
    } else if ((post as any).thumbnailUrl && (post as any).thumbnailUrl.trim() && !(post as any).thumbnailUrl.includes('placeholder')) {
      targetImageForStudio = (post as any).thumbnailUrl.trim();
    } else if (post.imageUrl && post.imageUrl.trim()) {
      targetImageForStudio = post.imageUrl.trim();
    }

    if (
      targetImageForStudio.includes('internet_photo_search_fallback') ||
      targetImageForStudio.includes('sample_news_bus') ||
      targetImageForStudio.includes('placeholder')
    ) {
      targetImageForStudio = '';
    }

    const safeProxy = (u: string) => {
      if (!u || !u.trim()) return '';
      const trimmed = u.trim();
      if (trimmed.startsWith('/api/proxy-image')) {
        return getApiUrl(trimmed);
      }
      if (
        (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
        typeof window !== 'undefined' &&
        !trimmed.startsWith(window.location.origin) &&
        !trimmed.includes('/api/proxy-image')
      ) {
        return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`);
      }
      return trimmed;
    };

    const safeTargetImage = safeProxy(targetImageForStudio);
    const candidatePrimaryPhoto = safeTargetImage || targetImageForStudio || '';

    // Always trigger fresh generation workflow with 5 new headline options and proper credit accounting

    // Check if this specific card has the default photo toggled or missing image
    const getDefaultThumbnailIds = (): Set<string> => {
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('app_default_thumbnail_news_ids_v1') : null;
        if (raw) return new Set(JSON.parse(raw));
      } catch {}
      return new Set();
    };

    if (!targetImageForStudio && !['suvichar', 'health', 'text_breaking'].includes(post.newsType || '')) {
      try {
        addNotification({
          title: 'फोटो अपलोड आवश्यक (Step 4)',
          message: 'इस खबर में मूल फोटो उपलब्ध नहीं है। कृपया अपनी गैलरी से या इंटरनेट से संबंधित फोटो अपलोड करें।',
          type: 'warning',
          timestamp: Date.now(),
          unread: true,
        });
      } catch {}
    }

    // Collect all available photos for this article: primary + up to 3 additional photos
    const articlePhotos: string[] = [];

    const isValidArticlePhoto = (url: string) => {
      if (!url || typeof url !== 'string') return false;
      const lower = url.toLowerCase();
      if (
        lower.includes('placeholder') ||
        lower.includes('internet_photo_search_fallback') ||
        lower.includes('sample_news_bus') ||
        lower.includes('logo') ||
        lower.includes('icon') ||
        lower.includes('avatar') ||
        lower.includes('favicon')
      ) {
        return false;
      }
      return true;
    };

    const isBayanMode = post.newsType === 'bayanbazi';
    const isPackageMode = post.newsType === 'package_frame';
    const isSpecialPhotoMode = Boolean(
      post.newsType &&
      ['bayanbazi', 'suvichar', 'health', 'bollywood', 'package_frame'].includes(post.newsType)
    );

    const packageBgPhoto = isPackageMode && post.imageUrl && isValidArticlePhoto(post.imageUrl)
      ? (safeProxy(post.imageUrl) || post.imageUrl.trim())
      : undefined;

    if ((isBayanMode || isPackageMode) && Array.isArray(post.additionalPhotos) && post.additionalPhotos.length > 0) {
      // Bayanbazi & Package Frame: use ONLY the Admin-uploaded PNGs in Studio gallery, NEVER the home thumbnail
      const nonThumbPhotos = post.additionalPhotos.filter((p) => isValidArticlePhoto(p) && p !== post.imageUrl);
      const sourceList = isPackageMode
        ? nonThumbPhotos
        : (nonThumbPhotos.length > 0 ? nonThumbPhotos : post.additionalPhotos.filter(isValidArticlePhoto));
      sourceList.forEach((p) => {
        const safeP = safeProxy(p);
        if (safeP && !articlePhotos.includes(safeP)) articlePhotos.push(safeP);
      });
      if (articlePhotos.length > 0) {
        targetImageForStudio = sourceList[0].trim();
      }
    } else if (!isPackageMode) {
      if (isSpecialPhotoMode && Array.isArray(post.additionalPhotos) && post.additionalPhotos.length > 0) {
        const nonThumbPhotos = post.additionalPhotos.filter((p) => isValidArticlePhoto(p) && p !== post.imageUrl);
        if (nonThumbPhotos.length > 0) {
          nonThumbPhotos.forEach((p) => {
            const safeP = safeProxy(p);
            if (safeP && !articlePhotos.includes(safeP)) articlePhotos.push(safeP);
          });
          targetImageForStudio = nonThumbPhotos[0].trim();
        }
      }

      if (articlePhotos.length === 0) {
        if (safeTargetImage) articlePhotos.push(safeTargetImage);
        else if (targetImageForStudio) articlePhotos.push(targetImageForStudio);
      }

      if (post.additionalImages && Array.isArray(post.additionalImages) && post.additionalImages.length > 0) {
        post.additionalImages.forEach((img) => {
          if (isValidArticlePhoto(img.imageUrl)) {
            const safeP = safeProxy(img.imageUrl);
            if (safeP && !articlePhotos.includes(safeP)) {
              if (img.isFeatured) {
                articlePhotos.unshift(safeP);
              } else {
                articlePhotos.push(safeP);
              }
            }
          }
        });
      }
      if (post.additionalPhotos && Array.isArray(post.additionalPhotos)) {
        post.additionalPhotos.forEach((p) => {
          if (isValidArticlePhoto(p)) {
            const safeP = safeProxy(p);
            if (safeP && !articlePhotos.includes(safeP)) articlePhotos.push(safeP);
          }
        });
      }
      if ((post as any).extractedArticlePhotos && Array.isArray((post as any).extractedArticlePhotos)) {
        (post as any).extractedArticlePhotos.forEach((p: string) => {
          if (isValidArticlePhoto(p)) {
            const safeP = safeProxy(p);
            if (safeP && !articlePhotos.includes(safeP)) articlePhotos.push(safeP);
          }
        });
      }
    }

    try {
      localStorage.setItem('studio_active_news_photos', JSON.stringify(articlePhotos));
    } catch {}

    const primaryPhoto = articlePhotos[0] || ((isBayanMode || isPackageMode) ? '' : safeTargetImage) || '';
    const secondPhoto = articlePhotos[1] || '';
    const thirdPhoto = articlePhotos[2] || '';
    const fourthPhoto = articlePhotos[3] || '';

    const prePublishedHeadlines = Array.isArray((post as any).approvedHeadlines) && (post as any).approvedHeadlines.length >= 5
      ? (post as any).approvedHeadlines
      : [];
    const isApprovedNews = Boolean(
      (post as any).isPrePublished === true &&
      prePublishedHeadlines.length >= 5 &&
      prePublishedHeadlines.every((h: string) =>
        typeof h === 'string' &&
        h.trim().length > 0 &&
        h.trim().length <= 200 &&
        !/शासन स्तर|प्रशासनिक व विभागीय|मामले में नया घटनाक्रम|संबंधित पक्षों को निर्देश|पूरे मामले को लेकर कार्रवाई|इस घटना के बाद प्रशासन अलर्ट|विशेष डेस्क|विशेष डैश/.test(h)
      )
    );

    const cacheGeneratedCard = (cardData: any) => {
      try {
        if (typeof localStorage === 'undefined' || !post?.id) return;
        const cachedStoreRaw = localStorage.getItem('news_studio_cached_graphics_v1');
        const store = cachedStoreRaw ? JSON.parse(cachedStoreRaw) : {};
        store[post.id] = cardData;
        localStorage.setItem('news_studio_cached_graphics_v1', JSON.stringify(store));
      } catch {}
    };

    const editorialLoadingSubtitles = [
      'संपादकीय डेस्क आपकी चुनी हुई खबर के लिए पाँच प्रभावी हेडलाइन विकल्प तैयार कर रहा है।',
      'आर्टिफिशियल इंटेलिजेंस द्वारा खबर के मुख्य बिंदुओं, स्थान और संदर्भ का सटीक विश्लेषण जारी है...',
      'उच्च गुणवत्ता वाले फॉन्ट्स और लेआउट के अनुरूप दृश्य संरचना को संतुलित किया जा रहा है...',
      'आपकी खबर को सोशल मीडिया के लिए आकर्षक और वायरल प्रारूप में ढाला जा रहा है...',
    ];

    const tagRaw = String((post as any).photoWatermarkTag || (post as any).watermarkGlobalMode || '').toUpperCase();
    let targetDisclaimerType: 'none' | 'ai' | 'representative' = 'none';
    let targetShowAi = false;
    let targetPhotoWatermarkTag: string | undefined = undefined;

    if (tagRaw.includes('AI') || (post as any).isAiGenerated === true) {
      targetDisclaimerType = 'ai';
      targetShowAi = true;
      targetPhotoWatermarkTag = 'AI GENERATED IMAGE';
    } else if (tagRaw.includes('SYMBOLIC') || tagRaw.includes('प्रतीकात्मक') || tagRaw.includes('REPRESENTATIVE')) {
      targetDisclaimerType = 'representative';
      targetShowAi = false;
      targetPhotoWatermarkTag = 'प्रतीकात्मक फोटो';
    }

    const activeTierLower = String(
      userSubscription?.tier || userSubscription?.planKey || (currentUser as any)?.tier || 'basic'
    ).toLowerCase().trim();
    const activeRoleLower = String((currentUser as any)?.role || '').toLowerCase().trim();
    const isProOrVipHeadlineTier =
      activeRoleLower === 'admin' ||
      activeRoleLower === 'superadmin' ||
      activeTierLower.includes('pro') ||
      activeTierLower.includes('ultra') ||
      activeTierLower.includes('vip') ||
      activeTierLower.includes('enterprise') ||
      Boolean(userSubscription?.isTrialActive);

    // Core Rule: Basic & Advance users get pre-published 5 headlines; Pro & VIP Desk always trigger a fresh AI API call
    if (isApprovedNews && !isProOrVipHeadlineTier) {
      // Pre-published editorial presentation with Part 5.2 waiting popup message
      setBrandedLoader({
        isOpen: true,
        mode: 'graphic_preparation',
        title: 'संपादकीय डेस्क आपकी चुनी हुई खबर के लिए पाँच प्रभावी हेडलाइन विकल्प तैयार कर रहा है।',
        subtitles: editorialLoadingSubtitles,
        subtitleIntervalMs: 2500,
        durationSeconds: 4,
        error: null,
      });

      // Prepare UI state
      navigateToTab('studio');
      setActiveStep(1);

      const startTime = Date.now();
      let approvedData: any = null;

      const retrieveApprovedData = async () => {
        try {
          const res = await fetch(getApiUrl(`/api/editorial/approved/${encodeURIComponent(post.id)}`));
          if (res.ok) {
            const json = await res.json();
            if (json.success && json.isApproved && json.data) {
              approvedData = json.data;
            }
          }
        } catch (e: any) {
          console.warn('Could not fetch approved editorial from server:', e);
        }

        if (!approvedData) {
          const headlineOpts = prePublishedHeadlines.length >= 5 ? prePublishedHeadlines : [post.title];
          approvedData = {
            newsId: post.id,
            title: post.title,
            headlines: headlineOpts,
            headlineOptions: headlineOpts,
            captionDetailed: post.summary || post.title,
            location: effectiveLoc,
            category: post.categoryName,
          };
        }

        const rawHeadlines = Array.isArray(approvedData.headlines) && approvedData.headlines.length > 0
          ? approvedData.headlines.map((h: string) => cleanHeadlineText(h)).filter(Boolean)
          : [cleanHeadlineText(post.title)];

        const baseTitle = cleanHeadlineText(rawHeadlines[0] || post.title || 'ताज़ा समाचार');
        const factSentences = (post.summary || (post as any).fullContent || baseTitle)
          .split(/[।\n]+|\.\s+/)
          .map((s: string) => cleanHeadlineText(s).replace(/[।\.\,\!\?\:\-]+$/g, '').trim())
          .filter((s: string) => s.length > 15 && /[\u0900-\u097F]/.test(s));

        const approvedHeadlines = fitHeadlinesTo5TierRanges(rawHeadlines, factSentences, baseTitle, effectiveLoc);
        const initialHeadline = approvedHeadlines[0] || post.title;

        const savedProf = getSavedChannelProfile();
        const userTag = savedProf?.username ? `#${savedProf.username.replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '')}` : '';

        let finalDetailed = approvedData.captionDetailed || post.summary || post.title;
        let finalBullets = approvedData.captionBullets || '';
        let finalShort = approvedData.captionShort || '';

        if (!finalDetailed || !finalBullets || !finalShort) {
          const variants = formatCaptionVariants(
            initialHeadline,
            effectiveLoc || 'मध्य प्रदेश',
            finalDetailed || post.title,
            savedProf?.username
          );
          if (!finalDetailed) finalDetailed = variants.captionDetailed;
          if (!finalBullets) finalBullets = variants.captionBullets;
          if (!finalShort) finalShort = variants.captionShort;
        }

        let formattedCaption = finalDetailed;
        if (userTag && formattedCaption.includes('#')) {
          if (!formattedCaption.toLowerCase().includes(userTag.toLowerCase())) {
            formattedCaption = formattedCaption.replace(/(#[^\s#]+)/, `${userTag} $1`);
          }
        }

        const matchedBayanFrame = effectiveNewsType === 'bayanbazi'
          ? getLocalDynamicFrames().find((f) =>
              (f.newsFrameCategory === 'bayanbazi' || f.isStatementFrame || f.designCategory === 'बयानबाजी') &&
              (f.publicationStatus === 'published' || f.approvalStatus === 'APPROVED')
            )
          : effectiveNewsType === 'bollywood'
          ? getLocalDynamicFrames().find((f) =>
              (f.newsFrameCategory === 'bollywood' || f.designCategory === 'Bollywood' || f.designCategory === 'बॉलीवुड') &&
              (f.publicationStatus === 'published' || f.approvalStatus === 'APPROVED')
            )
          : undefined;

        const bayanHeadline = post.newsType === 'bayanbazi'
          ? ((post.statementQuotes && post.statementQuotes[0]) || post.title || initialHeadline)
          : initialHeadline;
        const isSuvicharPost = effectiveNewsType === 'suvichar' || post.newsType === 'suvichar';

        setCard((prev) => {
          const nextCard: NewsCardData = {
            ...prev,
            sourceNewsId: post.id,
            sourceUrl: effectiveLink || post.sourceUrl || (post as any).url || (post as any).originalUrl || '',
            isBonus: Boolean(post.isBonus === true),
            originalHeadline: post.title,
            frameDesign: matchedBayanFrame ? matchedBayanFrame.id : 'graphic_001',
            templateId: matchedBayanFrame ? matchedBayanFrame.id : 'graphic_001',
            customDynamicFrame: matchedBayanFrame || undefined,
            customFrameOverlayPng: undefined,
            logoX: undefined,
            logoY: undefined,
            selectedLocationBadgeId: undefined,
            customLocationBadgeUrl: undefined,
            isTestMode: false,
            layout: (post as any).layoutMode || prev.layout || 'single',
            showCirclePhoto: (post as any).layoutMode === 'inset-circle' || prev.showCirclePhoto || false,
            watermarkGlobalMode: (post as any).watermarkGlobalMode || prev.watermarkGlobalMode || 'OFF',
            photoWatermarkTag: targetPhotoWatermarkTag || (post as any).photoWatermarkTag || prev.photoWatermarkTag,
            photoDisclaimerType: targetDisclaimerType,
            showAiGenerated: targetShowAi,
            photoTagShowBox: true,
            photoTagBoxColor: '#000000',
            showCallout: prev.showCallout !== undefined ? prev.showCallout : Boolean((prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.enabled),
            selectedCalloutId: prev.selectedCalloutId || (prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.calloutAssetId,
            customCalloutAssetUrl: isSuvicharPost ? undefined : (prev.customCalloutAssetUrl || (prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.manualCalloutAsset),
            showDate: false,
            showWatermark: Boolean((post as any).showTextWatermark === true || (post as any).showWatermark === true),
            showLocation: true,
            headline: bayanHeadline,
            formattedHeadline: formatHeadlineWithKeywords(bayanHeadline).formattedHeadline,
            highlightWords: formatHeadlineWithKeywords(bayanHeadline).highlightWords,
            headlineOptions: approvedHeadlines,
            regenerationUsed: approvedHeadlines.length >= 10,
            regeneratedHeadlines: undefined,
            location: effectiveLoc || prev.location || '',
            category: post.categoryName,
            summary: formattedCaption,
            newsType: effectiveNewsType,
            frameTags: Array.isArray((post as any).frameTags) ? (post as any).frameTags : undefined,
            isUntaggedHomeNews: (!Array.isArray((post as any).frameTags) || (post as any).frameTags.length === 0) && !['text_breaking', 'bayanbazi', 'suvichar'].includes(String(effectiveNewsType || '')),
            subHeadline: (post as any).subHeadline || post.subheadline || prev.subHeadline,
            speakerName: post.speakerName || prev.speakerName,
            speakerDesignation: post.speakerDesignation || prev.speakerDesignation,
            statementQuotes: post.statementQuotes || prev.statementQuotes,
            packageBgPhoto,
            images: {
              ...prev.images,
              main: primaryPhoto,
              second: secondPhoto,
              third: thirdPhoto,
              fourth: fourthPhoto,
            },
            extractedArticlePhotos: articlePhotos,
          };
          cacheGeneratedCard(nextCard);
          return nextCard;
        });

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(formattedCaption).catch(() => {});
        }

        const elapsed = Date.now() - startTime;
        const remainingMs = Math.max(0, 1200 - elapsed);

        setTimeout(() => {
          setAutoFillNews({
            newsId: post.id,
            url: effectiveLink,
            title: post.title,
            summary: post.summary,
            fullNews: (post as any).fullContent || (post as any).fullNews || post.summary || post.title,
            imageUrl: targetImageForStudio,
            location: effectiveLoc,
            category: post.categoryName,
            autoTrigger: false,
            timestamp: Date.now(),
            additionalPhotos: articlePhotos,
            isApproved: true,
            approvedHeadlines,
            headlineOptions: approvedHeadlines,
            captionDetailed: formattedCaption,
            captionBullets: finalBullets,
            captionShort: finalShort,
            tags: approvedData.tags || ['#BreakingNews', '#HindiNews', '#AINewsMaker'],
          });

          setBrandedLoader((prev) => ({ ...prev, isOpen: false }));
          setToastMessage('✅ संपादकीय हेडलाइन व लेआउट लोड हो गए हैं!');
          if (effectiveNewsType === 'bayanbazi' || effectiveNewsType === 'bollywood') {
            setActiveStep(2);
            setActiveMobileStep(2);
            setMobileViewMode('steps');
            setTimeout(() => {
              scrollToStepById('step-frame');
            }, 150);
          } else {
            setTimeout(() => {
              scrollToStepById('step-ai');
            }, 150);
          }
        }, remainingMs);
      };

      retrieveApprovedData().catch(() => {
        setBrandedLoader((prev) => ({
          ...prev,
          error: 'संपादकीय रिकॉर्ड लोड करने में समस्या आई।',
          onRetry: () => handleOpenStudioWithNews(post),
        }));
      });

    } else {
      const dedicatedTypes = new Set(['bayanbazi', 'text_breaking', 'package_frame', 'suvichar', 'health', 'bollywood']);
      const isDedicatedMode = Boolean(effectiveNewsType && dedicatedTypes.has(effectiveNewsType));

      const findDedicatedDynamicFrame = (nt?: string) => {
        if (!nt || nt === 'image_breaking') return undefined;
        const frames = getLocalDynamicFrames().filter(
          (f) => f.publicationStatus === 'published' || f.approvalStatus === 'APPROVED'
        );
        if (nt === 'bayanbazi') {
          const matchedPublished = frames.find(
            (f) =>
              f.newsFrameCategory === 'bayanbazi' ||
              f.isStatementFrame ||
              f.designCategory === 'बयानबाजी' ||
              f.designCategory === 'बयानबाज़ी फ्रेम' ||
              (f as any).targetCategory === 'बयानबाज़ी फ्रेम'
          );
          if (matchedPublished) return matchedPublished;
          if (isAdminUser) {
            return getLocalDynamicFrames().find(
              (f) =>
                f.newsFrameCategory === 'bayanbazi' ||
                f.isStatementFrame ||
                f.designCategory === 'बयानबाजी' ||
                f.designCategory === 'बयानबाज़ी फ्रेम' ||
                (f as any).targetCategory === 'बयानबाज़ी फ्रेम'
            );
          }
          return undefined;
        }
        if (nt === 'text_breaking') {
          const matchedPublished = frames.find(
            (f) => f.newsFrameCategory === 'text_breaking' || f.designCategory === 'Text Breaking' || (f as any).targetCategory === 'Text Breaking'
          );
          if (matchedPublished) return matchedPublished;
          if (isAdminUser) {
            return getLocalDynamicFrames().find(
              (f) => f.newsFrameCategory === 'text_breaking' || f.designCategory === 'Text Breaking' || (f as any).targetCategory === 'Text Breaking'
            );
          }
          return undefined;
        }
        if (nt === 'package_frame') {
          return frames.find((f) => f.newsFrameCategory === 'package_frame' || f.designCategory === 'Package Frame' || f.designCategory === 'Package Frames');
        }
        if (nt === 'suvichar') {
          return frames.find((f) => f.newsFrameCategory === 'suvichar' || f.designCategory === 'Suvichar' || f.designCategory === 'सुविचार');
        }
        if (nt === 'health') {
          return frames.find((f) => f.newsFrameCategory === 'health' || f.designCategory === 'Health' || f.designCategory === 'हेल्थ');
        }
        if (nt === 'bollywood') {
          return frames.find((f) => f.newsFrameCategory === 'bollywood' || f.designCategory === 'Bollywood' || f.designCategory === 'बॉलीवुड');
        }
        return undefined;
      };

      const matchedDedicatedFrame = findDedicatedDynamicFrame(effectiveNewsType);
      const defaultPackageFrameFallback: DynamicFrameConfig | undefined =
        !matchedDedicatedFrame && effectiveNewsType === 'package_frame'
          ? ({
              id: 'df_package_default_4_5',
              name: 'पैकेज फ्रेम 4:5 (डिफ़ॉल्ट)',
              frameMode: 'photo',
              frameType: 'graphic',
              aspectRatio: '4:5',
              designCategory: 'Package Frames',
              newsFrameCategory: 'package_frame',
              primaryBackgroundHex: '#FCE7F3',
              primaryHeaderColor: '#0F172A',
              primaryFooterColor: '#0F172A',
              publicationStatus: 'published',
              approvalStatus: 'APPROVED',
              headerConfig: {
                showLogo: true,
                logoPosition: 'center',
                logoRect: { x: 39, y: 3, width: 22, height: 8 },
                showDateBadge: false,
                showCategoryPill: false,
              },
              headlineSlots: [
                {
                  id: 'slot_headline_1',
                  name: 'मुख्य हेडलाइन',
                  role: 'headline',
                  rect: { x: 6, y: 12, width: 88, height: 14 },
                  fontFamily: 'Baloo 2',
                  fontSize: 52,
                  fontWeight: '900',
                  textColor: '#0F172A',
                  alignment: 'center',
                  maxLines: 3,
                },
                {
                  id: 'slot_subheadline_1',
                  name: 'सब-हेडलाइन / नेता का नाम',
                  role: 'subheadline',
                  rect: { x: 8, y: 27, width: 84, height: 10 },
                  fontFamily: 'Noto Sans Devanagari',
                  fontSize: 30,
                  fontWeight: '700',
                  textColor: '#334155',
                  alignment: 'center',
                  maxLines: 2,
                },
              ],
              photoSlots: [
                {
                  id: 'slot_package_png',
                  name: 'पैकेज PNG फोटो (Center Cutout)',
                  slotType: 'cutout',
                  cropMode: 'contain',
                  bgRemoval: true,
                  rect: { x: 15, y: 43, width: 70, height: 49 },
                },
              ],
              footerConfig: {
                showFooterBar: true,
                footerBgColor: '#0F172A',
                footerTextColor: '#FFFFFF',
                footerHeightRatio: 0.08,
                showSocialLinks: true,
                showReporterInfo: true,
              },
            } as unknown as DynamicFrameConfig)
          : undefined;
      const effectiveMatchedDedicatedFrame = matchedDedicatedFrame || defaultPackageFrameFallback;

      // Home Screen News Card -> Graphic Workflow: Live AI generation path ONLY for Regular News (not dedicated modes)
      if (!isDedicatedMode) {
        setBrandedLoader({
          isOpen: true,
          mode: 'graphic_preparation',
          title: 'संपादकीय डेस्क आपकी चुनी हुई खबर के लिए पाँच प्रभावी हेडलाइन विकल्प तैयार कर रहा है।',
          subtitles: editorialLoadingSubtitles,
          subtitleIntervalMs: 2500,
          durationSeconds: 2.5,
          error: null,
        });

        // Priority 4: 8-second watchdog timer to ensure loader never gets stuck in an infinite state
        setTimeout(() => {
          setBrandedLoader((prev) => (prev.isOpen && prev.mode === 'graphic_preparation' ? { ...prev, isOpen: false } : prev));
        }, 8000);
      }

      const baseTitle = cleanHeadlineText(post.title || 'ताज़ा समाचार');
      const effectiveHeadline = post.newsType === 'bayanbazi'
        ? ((post.statementQuotes && post.statementQuotes.find((q) => q && q.trim())) || baseTitle)
        : baseTitle;
      const defaultFrameId = effectiveMatchedDedicatedFrame
        ? effectiveMatchedDedicatedFrame.id
        : post.newsType === 'text_breaking'
        ? 'jacket-text-breaking'
        : post.newsType === 'suvichar'
        ? 'jacket-morning'
        : 'graphic_001';

      const isSuvicharPost = post.newsType === 'suvichar';
      const isHealthPost = post.newsType === 'health';
      const isCleanHeaderFooterOnly = isSuvicharPost || isHealthPost;

      setCard((prev) => {
        const nextCard: NewsCardData = {
          ...prev,
          sourceNewsId: post.id,
          sourceUrl: effectiveLink || post.sourceUrl || (post as any).url || (post as any).originalUrl || '',
          isBonus: Boolean(post.isBonus === true),
          originalHeadline: post.title,
          frameDesign: defaultFrameId,
          templateId: defaultFrameId,
          customDynamicFrame: effectiveMatchedDedicatedFrame || undefined,
          customFrameOverlayPng: undefined,
          logoX: undefined,
          logoY: undefined,
          selectedLocationBadgeId: undefined,
          customLocationBadgeUrl: undefined,
          isTestMode: false,
          layout: (post as any).layoutMode || prev.layout || 'single',
          showCirclePhoto: (post as any).layoutMode === 'inset-circle' || prev.showCirclePhoto || false,
          watermarkGlobalMode: isCleanHeaderFooterOnly ? 'OFF' : ((post as any).watermarkGlobalMode || prev.watermarkGlobalMode || 'OFF'),
          photoWatermarkTag: isCleanHeaderFooterOnly ? undefined : (targetPhotoWatermarkTag || (post as any).photoWatermarkTag || prev.photoWatermarkTag),
          photoDisclaimerType: isCleanHeaderFooterOnly ? 'none' : targetDisclaimerType,
          showAiGenerated: isCleanHeaderFooterOnly ? false : targetShowAi,
          photoTagShowBox: true,
          photoTagBoxColor: '#000000',
          showCallout: isSuvicharPost ? false : (prev.showCallout !== undefined ? prev.showCallout : Boolean((prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.enabled)),
          selectedCalloutId: isSuvicharPost ? undefined : (prev.selectedCalloutId || (prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.calloutAssetId),
          customCalloutAssetUrl: isSuvicharPost ? undefined : (prev.customCalloutAssetUrl || (prev.customDynamicFrame as any)?.fullStoryCalloutConfig?.manualCalloutAsset),
          suvicharBgOpacity: isSuvicharPost ? 0.35 : prev.suvicharBgOpacity,
          headlineShadowEnabled: isSuvicharPost ? true : prev.headlineShadowEnabled,
          headlineOutlineEnabled: isSuvicharPost ? false : prev.headlineOutlineEnabled,
          headlineFontSize: isSuvicharPost
            ? (effectiveMatchedDedicatedFrame?.typographyConfig?.primaryFontSize || effectiveMatchedDedicatedFrame?.textSlots?.[0]?.fontSize || 44)
            : prev.headlineFontSize,
          subHeadlineFontSize: isSuvicharPost
            ? (effectiveMatchedDedicatedFrame?.statementOptions?.subheadlineFontSize || 26)
            : prev.subHeadlineFontSize,
          showDate: false,
          showWatermark: isCleanHeaderFooterOnly ? false : Boolean((post as any).showTextWatermark === true || (post as any).showWatermark === true),
          showTextWatermark: isCleanHeaderFooterOnly ? false : prev.showTextWatermark,
          showLocation: isCleanHeaderFooterOnly ? false : true,
          showMasterBranding: isCleanHeaderFooterOnly ? true : prev.showMasterBranding,
          footerBgColor: isHealthPost ? '#065F46' : isSuvicharPost ? '#FFFFFF' : prev.footerBgColor,
          footerTextColor: isHealthPost ? '#FFFFFF' : isSuvicharPost ? '#0F172A' : prev.footerTextColor,
          footerIconStyle: isHealthPost ? 'white' : isSuvicharPost ? 'color' : prev.footerIconStyle,
          headline: effectiveHeadline,
          formattedHeadline: isSuvicharPost && (post as any).formattedHeadline
            ? (post as any).formattedHeadline
            : formatHeadlineWithKeywords(effectiveHeadline).formattedHeadline,
          highlightWords: formatHeadlineWithKeywords(effectiveHeadline).highlightWords,
          headlineOptions:
            post.newsType === 'bayanbazi' && Array.isArray(post.statementQuotes)
              ? post.statementQuotes
              : post.newsType === 'text_breaking' && Array.isArray((post as any).approvedHeadlines) && (post as any).approvedHeadlines.length > 0
              ? (post as any).approvedHeadlines
              : post.newsType === 'text_breaking' && Array.isArray((post as any).breakingHeadlines) && (post as any).breakingHeadlines.length > 0
              ? (post as any).breakingHeadlines
              : [],
          subheadlineOptions:
            post.newsType === 'text_breaking' && Array.isArray((post as any).subheadlines) && (post as any).subheadlines.length > 0
              ? (post as any).subheadlines
              : undefined,
          textBreakingBgUrl: post.newsType === 'text_breaking' ? ((post as any).textBreakingBgUrl || undefined) : undefined,
          textBreakingBgHex: post.newsType === 'text_breaking' ? ((post as any).textBreakingBgHex || undefined) : undefined,
          textBreakingRibbonId: post.newsType === 'text_breaking' ? ((post as any).textBreakingRibbonId || undefined) : undefined,
          textBreakingRibbonUrl: post.newsType === 'text_breaking' ? ((post as any).textBreakingRibbonUrl || undefined) : undefined,
          textBreakingRibbonLabel: post.newsType === 'text_breaking' ? ((post as any).textBreakingRibbonLabel || undefined) : undefined,
          selectedRibbonId: post.newsType === 'text_breaking' && (post as any).textBreakingRibbonId ? (post as any).textBreakingRibbonId : prev.selectedRibbonId,
          customRibbonUrl: post.newsType === 'text_breaking' && (post as any).textBreakingRibbonUrl ? (post as any).textBreakingRibbonUrl : prev.customRibbonUrl,
          showBreakingRibbon: post.newsType === 'text_breaking' ? true : prev.showBreakingRibbon,
          regenerationUsed: false,
          regeneratedHeadlines: undefined,
          location: isCleanHeaderFooterOnly ? '' : (effectiveLoc || prev.location || ''),
          category: post.categoryName,
          summary: post.summary || '',
          newsType: post.newsType,
          frameTags: Array.isArray((post as any).frameTags) ? (post as any).frameTags : undefined,
          isUntaggedHomeNews: (!Array.isArray((post as any).frameTags) || (post as any).frameTags.length === 0) && !['text_breaking', 'bayanbazi', 'suvichar'].includes(String(post.newsType || '')),
          subHeadline: (post as any).subHeadline || post.subheadline || (isSuvicharPost ? ((post as any).thoughtQuote || '') : '') || ((post.newsType === 'package_frame' && post.speakerName) ? `${post.speakerName}${post.speakerDesignation ? ` · ${post.speakerDesignation}` : ''}` : ''),
          speakerName: post.speakerName || '',
          speakerDesignation: post.speakerDesignation || '',
          statementQuotes: post.statementQuotes || undefined,
          doubleLeaderMode: Boolean((post as any).doubleLeaderMode),
          secondSpeakerName: (post as any).secondSpeakerName || '',
          secondSpeakerDesignation: (post as any).secondSpeakerDesignation || '',
          secondSpeakerQuote: (post as any).secondSpeakerQuote || '',
          secondSpeakerPhoto: (post as any).secondSpeakerPhoto || '',
          statementBackgroundColor: post.newsType === 'text_breaking' && !(post as any).textBreakingBgUrl ? ((post as any).textBreakingBgHex || undefined) : undefined,
          statementBackgroundImageUrl: isSuvicharPost && post.imageUrl
            ? (safeProxy(post.imageUrl) || post.imageUrl)
            : (post.newsType === 'text_breaking' && (post as any).textBreakingBgUrl ? (safeProxy((post as any).textBreakingBgUrl) || (post as any).textBreakingBgUrl) : undefined),
          morningCustomBgUrl: isSuvicharPost && post.imageUrl ? (safeProxy(post.imageUrl) || post.imageUrl) : undefined,
          morningBadgeText: isSuvicharPost ? ((post as any).badgeText || '🌅 आज का विचार') : prev.morningBadgeText,
          morningThoughtQuote: isSuvicharPost ? ((post as any).thoughtQuote || '') : prev.morningThoughtQuote,
          morningTakeaway: isSuvicharPost ? ((post as any).thoughtQuote || '') : prev.morningTakeaway,
          packageBgPhoto,
          images: {
            ...prev.images,
            main: primaryPhoto,
            second: secondPhoto,
            third: thirdPhoto,
            fourth: fourthPhoto,
          },
          extractedArticlePhotos: articlePhotos,
        };
        cacheGeneratedCard(nextCard);
        return nextCard;
      });

      setAutoFillNews({
        newsId: post.id,
        url: effectiveLink,
        title: post.title,
        summary: post.summary,
        fullNews: (post as any).fullContent || (post as any).fullNews || post.summary || post.title,
        imageUrl: targetImageForStudio,
        location: effectiveLoc,
        category: post.categoryName,
        autoTrigger: !isDedicatedMode,
        timestamp: Date.now(),
        additionalPhotos: articlePhotos,
      });

      navigateToTab('studio');
      if (isDedicatedMode) {
        setActiveStep(2);
        setActiveMobileStep(2);
        setMobileViewMode('steps');
        setTimeout(() => {
          scrollToStepById('step-frame');
        }, 150);
      } else {
        setActiveStep(1);
        setTimeout(() => {
          scrollToStepById('step-ai');
        }, 150);
      }
    }
  };

  // Deep-link news resolution from WhatsApp CTA or shared URL (?newsId=..., ?articleId=..., /news/:id, /article/:id)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const targetNewsId = extractNewsIdFromLocation() || sessionStorage.getItem('pending_news_deep_link');
      if (!targetNewsId) return;

      sessionStorage.setItem('pending_news_deep_link', targetNewsId);

      if (posts && posts.length > 0) {
        const found = posts.find((p) => String(p.id) === String(targetNewsId));
        if (found) {
          // Always open read-only news popup first; never auto-generate graphics until user clicks "इस खबर से ग्राफिक बनाएं"
          setActiveNewsDetailPost(found);
          sessionStorage.removeItem('pending_news_deep_link');
          return;
        }
      }
      let cancelled = false;
      fetch(`/api/news-posts/${encodeURIComponent(targetNewsId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.post) {
            setActiveNewsDetailPost(data.post);
            sessionStorage.removeItem('pending_news_deep_link');
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    } catch {}
  }, [posts]);

  const handleOpenStudioWithVideo = async (vid: VideoFeedItem): Promise<boolean> => {
    const isVidBonus = Boolean((vid as any).isBonus);
    if (!isAdminUser && (isExpiredUser || isActionLocked) && !isVidBonus) {
      // Allow expired users to open Video Studio & edit/generate preview; final Download/Export enforces lock or 3-day coin grace.
      return true;
    }
    if (vid.isDoubleVideo && !isAdminUser) {
      const tier = String(userSubscription?.tier || userSubscription?.planName || 'basic').toLowerCase();
      const isProOrVip = ['pro', 'professional', 'vip', 'vip desk', 'ultra'].includes(tier);
      if (!isProOrVip) {
        showToast('🔒 डबल वीडियो फीचर केवल Pro और VIP Desk प्लान यूज़र्स के लिए है। कृपया अपना प्लान अपग्रेड करें।');
        setShowPackagePurchaseModal(true);
        return false;
      }
    }
    if (currentUser?.email) {
      try {
        const requestId = `req_vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const res = await fetch(getApiBaseUrl() + '/api/user/consume-video-creation-quota', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: currentUser.email,
            userId: currentUser.userId,
            createdAt: userSubscription?.trialStartedAt || (currentUser as any)?.createdAt,
            trialEndsAt: userSubscription?.trialEndsAt,
            requestId,
            videoId: vid.id,
          }),
        });
        const data = await res.json();
        if (res.status === 403 || data.exhausted || data.trialExpired) {
          if (data.trialExpired || data.requiresUpgrade) {
            showToast(data.error || 'आपका ट्रायल समाप्त हो चुका है। कृपया पैकेज सब्सक्राइब करें।');
            setShowPackagePurchaseModal(true);
          } else {
            alert(data.error || 'आज की वीडियो निर्माण दैनिक सीमा समाप्त हो चुकी है। कृपया कल पुनः प्रयास करें या प्लान अपग्रेड करें।');
          }
          return false;
        }
        if (data && data.success) {
          window.dispatchEvent(new CustomEvent('ai_news_video_quota_updated', { detail: data }));
        }
      } catch (e) {
        console.warn('Video quota consumption check error:', e);
      }
    }
    setStudioMode('video');
    setStudioInitialItem(vid);
    setStudioInitialVideo(vid.videoUrl || null);
    setStudioInitialHeadline(vid.title);
    setBrandedLoader({
      isOpen: true,
      mode: 'video_render',
      title: 'आपकी चुनी हुई वीडियो को AI द्वारा तैयार किया जा रहा है।',
      durationSeconds: 10,
      error: null,
    });
    navigateToTab('studio');
    setActiveStep(1);
    setToastMessage('वीडियो न्यूज़ स्टूडियो में लोड हो गया है!');
    return true;
  };

  const handleOpenStudioWithEPaper = (edition?: any) => {
    setCard((prev) => ({
      ...prev,
      frameDesign: 'jacket-epaper',
    }));
    navigateToTab('studio');
    setActiveStep(1);
    setToastMessage('ई-पेपर 2-कॉलम जैकेट एक्टिवेटेड!');
  };

  const handleAddNewPost = (newPostData: Omit<NewsFeedPost, 'id' | 'timestamp'>) => {
    const newPost: NewsFeedPost = {
      ...newPostData,
      id: `post-${Date.now()}`,
      timestamp: Date.now(),
    };
    const updated = [newPost, ...posts];
    setPosts(updated);
    try {
      localStorage.setItem('app_news_posts_v2', JSON.stringify(updated));
    } catch {
      // ignore
    }
    syncPostsToServer(updated);
    addNotification({
      id: `published_${newPost.id}`,
      title: `📰 नई खबर प्रकाशित: ${newPost.title}`,
      message: (newPost.summary || newPost.content || '').slice(0, 100) || 'मुख्य होम फ़ीड में नई खबर प्रकाशित हो गई है।',
      time: 'अभी',
      type: 'news',
      linkTab: 'home',
      unread: true,
    });
    setToastMessage('खबर सफलतापूर्वक पब्लिश हुई!');
  };

  const handleToggleHighlightNews = (postId: string) => {
    let triggeredStory: NewsFeedPost | undefined;
    const updated = posts.map((p) => {
      if (p.id === postId) {
        const nextBreaking = !p.breaking;
        if (nextBreaking) {
          triggeredStory = { ...p, breaking: true };
        }
        return { ...p, breaking: nextBreaking };
      }
      return p;
    });
    setPosts(updated);
    try {
      localStorage.setItem('app_news_posts_v2', JSON.stringify(updated));
    } catch {
      // ignore
    }
    syncPostsToServer(updated);
    if (triggeredStory) {
      triggerBreakingNewsAlert({
        id: triggeredStory.id,
        title: triggeredStory.title,
        summary: (triggeredStory.summary || triggeredStory.content || triggeredStory.fullContent || '').slice(0, 100),
      });
      setToastMessage('🚨 ब्रेकिंग न्यूज़ अलर्ट जारी किया गया!');
    } else {
      setToastMessage('खबर का स्टेटस अपडेट हुआ!');
    }
  };

  const handleEditNews = (editedPost: NewsFeedPost) => {
    const exists = posts.some((p) => p.id === editedPost.id);
    const updated = exists
      ? posts.map((p) => (p.id === editedPost.id ? editedPost : p))
      : [editedPost, ...posts];
    setPosts(updated);
    try {
      localStorage.setItem('app_news_posts_v2', JSON.stringify(updated));
    } catch {
      // ignore
    }
    syncPostsToServer(updated);
    setToastMessage('खबर सफलतापूर्वक अपडेट हुई!');
  };

  const handleDeleteNews = async (postId: string) => {
    const updated = posts.filter((p) => p.id !== postId);
    setPosts(updated);
    try {
      localStorage.setItem('app_news_posts_v2', JSON.stringify(updated));
      const raw = localStorage.getItem('app_deleted_news_ids_v1');
      const set = new Set(raw ? JSON.parse(raw) : []);
      set.add(postId);
      localStorage.setItem('app_deleted_news_ids_v1', JSON.stringify(Array.from(set)));
    } catch {
      // ignore
    }
    try {
      await fetch(getApiUrl(`/api/news-posts/${encodeURIComponent(postId)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
    } catch (err) {
      console.warn('Backend news delete warning:', err);
    }
    syncPostsToServer(updated);
    setToastMessage('खबर सफलतापूर्वक हटाई गई!');
  };

  const handleAddCategory = (name: string) => {
    const newCat = { id: `cat-${Date.now()}`, name };
    setCategories((prev) => [...prev, newCat]);
    setToastMessage('नई कैटेगरी जोड़ी गई!');
  };

  const handleDeleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  // Remotion POC Standalone Test Harness Route (Isolated from normal user flow)
  const isRemotionPoc = typeof window !== 'undefined' && (
    window.location.search.includes('poc=remotion') ||
    window.location.hash.includes('remotion-poc')
  );

  if (isRemotionPoc) {
    return (
      <React.Suspense fallback={<div className="min-h-screen bg-[#070D1E] flex items-center justify-center text-slate-400 font-bold">लोड हो रहा है...</div>}>
        <RemotionTestStudio />
      </React.Suspense>
    );
  }

  // Public legal and compliance pages are accessible without login
  const isPublicLegalPage =
    currentTab === 'terms' ||
    currentTab === 'privacy' ||
    currentTab === 'refunds' ||
    currentTab === 'delete-account' ||
    currentTab === 'support';

  // 1. Clean Branded Loading Screen while checking auth status (Mandatory: eliminate flash of Home Screen)
  if (isAuthChecking && !isPublicLegalPage) {
    return (
      <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-300">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center shadow-2xl shadow-amber-500/20 animate-pulse">
              <Sparkles className="w-8 h-8 text-slate-950" />
            </div>
            <div className="absolute -inset-1 rounded-2xl bg-amber-400/20 blur-md -z-10 animate-ping" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-black text-white tracking-wide">AI NEWS MAKER</h2>
            <p className="text-xs text-amber-400/80 mt-1 font-medium">प्रमाणीकरण जांच की जा रही है...</p>
          </div>
          <div className="w-32 h-1 bg-slate-800 rounded-full overflow-hidden mt-2">
            <div className="w-full h-full bg-gradient-to-r from-amber-500 to-yellow-300 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // 2. Mandatory Authentication & Route Protection:
  // Unauthenticated users or users with incomplete onboarding MUST be gated by AuthWelcomeScreen
  const isUserAuthenticated = Boolean(currentUser && (currentUser.email || currentUser.userId || currentUser.username));
  const isSuperOrAdmin = isUserAuthenticated && isUserAdmin(currentUser);
  const isAllowedInApp = isUserAuthenticated && (isSuperOrAdmin || isOnboardingCompleted);

  if (!isPublicLegalPage && (!isAllowedInApp || showAuthWelcomeScreen)) {
    if (publicDeepLinkPost) {
      const externalBrowserUrl = typeof window !== 'undefined' ? window.location.href : 'https://www.ainewsmaker.online/';
      if (!publicDeepLinkDismissed) {
        return (
          <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col font-sans w-full max-w-full overflow-x-clip">
            <div className="sticky top-0 z-50 flex items-center justify-between gap-2 px-3 py-2 bg-slate-950/95 border-b border-slate-800">
              <span className="text-xs font-black text-amber-400 truncate">AI NEWS MAKER • समाचार रीडर</span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={externalBrowserUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700"
                >
                  Chrome में खोलें
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setPublicDeepLinkDismissed(true);
                    setShowAuthWelcomeScreen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black"
                >
                  लॉगिन / साइन अप
                </button>
              </div>
            </div>
            <Suspense fallback={<div className="p-8 text-center text-slate-400 text-sm">खबर लोड हो रही है...</div>}>
              <NewsDetailModal
                post={publicDeepLinkPost}
                currentUser={currentUser}
                onClose={() => setPublicDeepLinkDismissed(true)}
                onOpenStudio={() => {
                  window.open(`https://www.ainewsmaker.online/studio?newsId=${encodeURIComponent(String(publicDeepLinkPost.id))}`, '_blank', 'noopener,noreferrer');
                }}
              />
            </Suspense>
          </div>
        );
      }
      if (!showAuthWelcomeScreen) {
        return (
          <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col items-center justify-center p-5 text-center space-y-4">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
              <h2 className="text-base font-black text-amber-400">AI NEWS MAKER</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{publicDeepLinkPost.title}</p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setPublicDeepLinkDismissed(false)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 cursor-pointer"
                >
                  📰 खबर फिर से पढ़ें
                </button>
                <a
                  href={`https://www.ainewsmaker.online/studio?newsId=${encodeURIComponent(String(publicDeepLinkPost.id))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-xs font-black"
                >
                  ✨ Chrome में खोलें व ग्राफिक बनाएं
                </a>
                <button
                  type="button"
                  onClick={() => setShowAuthWelcomeScreen(true)}
                  className="w-full py-2 rounded-xl text-slate-400 hover:text-white text-[11px] font-semibold cursor-pointer"
                >
                  लॉगिन / नया अकाउंट बनाएं →
                </button>
              </div>
            </div>
          </div>
        );
      }
    }

    return (
      <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col font-sans transition-colors w-full max-w-full overflow-x-clip">
        {/* Toast Notification - Standard Dark Glassmorphic Center Design */}
        {toastMessage && (
          <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-xl text-white font-bold text-xs sm:text-sm px-6 py-4 rounded-2xl shadow-2xl border border-emerald-500/80 ring-2 ring-emerald-500/20 flex items-center gap-3 animate-in zoom-in-95 max-w-md text-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}
        <Suspense fallback={<div className="min-h-screen bg-[#070D1E] flex items-center justify-center text-slate-400 font-bold">लॉगिन स्क्रीन लोड हो रही है...</div>}>
        <AuthWelcomeScreen
          initialStep={currentUser && !isOnboardingCompleted ? 2 : 1}
          currentUser={currentUser}
          onPendingUserAuth={(pendingUser) => {
            localStorage.removeItem('user_explicitly_logged_out');
            localStorage.setItem('auth_current_step', '2');
            setCurrentUser(pendingUser);
            setIsOnboardingCompleted(false);
          }}
          onLoginSuccess={(user) => {
            localStorage.removeItem('user_explicitly_logged_out');
            localStorage.removeItem('show_auth_welcome_screen');
            localStorage.removeItem('auth_current_step');
            try {
              sessionStorage.removeItem('google_login_redirect_pending');
              localStorage.removeItem('google_login_redirect_pending');
            } catch {}
            const isAdmin = isUserAdmin(user);
            setCurrentUser(user);
            setShowAuthWelcomeScreen(false);
            if (isAdmin) {
              setAdminSystemMode('admin');
              try {
                localStorage.setItem('is_onboarding_completed', 'true');
              } catch {}
              setIsOnboardingCompleted(true);
              showToast('👑 एडमिन कंट्रोल पैनल में आपका स्वागत है!');
              const preRequested = typeof window !== 'undefined' ? (sessionStorage.getItem('pre_login_requested_tab') || localStorage.getItem('pre_login_requested_tab')) : null;
              if (typeof window !== 'undefined') {
                sessionStorage.removeItem('pre_login_requested_tab');
                localStorage.removeItem('pre_login_requested_tab');
              }
              const targetTab = (preRequested && preRequested !== 'profile') ? preRequested : 'home';
              navigateToTab(targetTab as AppTab);
              return;
            }
            let isVerifiedAndComplete = false;
            try {
              const cleanEmail = user.email?.toLowerCase().trim() || '';
              const userSpecificStr = cleanEmail ? localStorage.getItem(`user_profile_${cleanEmail}`) : null;
              const profileStr = userSpecificStr || localStorage.getItem('user_channel_profile');
              if (profileStr) {
                const parsed = JSON.parse(profileStr);
                const isAdminAcc = Boolean(user.email && (user.email.toLowerCase() === 'admin.ainewsmaker@gmail.com' || user.email.toLowerCase() === 'breakingnewswala.com@gmail.com'));
                const isReporterAcc = parsed?.accountType === 'reporter';
                const hasValidName = isReporterAcc
                  ? Boolean(parsed?.fullName || user.name || parsed?.channelNameHi)
                  : Boolean(
                      parsed?.channelNameHi &&
                      parsed.channelNameHi.trim() &&
                      parsed.channelNameHi.trim() !== 'सेटअप अधूरा (Incomplete)' &&
                      (isAdminAcc || (parsed.channelNameHi.trim() !== 'एआई न्यूज़ मेकर' && parsed.channelNameHi.trim().toLowerCase() !== 'ai news maker'))
                    );
                const logoCandidate = (parsed?.channelLogoUrl || parsed?.channelLogoPngUrl || parsed?.channelLogoGifUrl || '').trim();
                const hasValidLogo = isReporterAcc ? true : Boolean(
                  logoCandidate &&
                  (isAdminAcc || logoCandidate !== '/assets/ai_news_maker_logo.png') &&
                  !logoCandidate.includes('googleusercontent.com')
                );
                const rawPhone = (parsed?.whatsappNumber || parsed?.mobileNumber || parsed?.mobile || getUserSubscription().primaryMobile || '').replace(/\D/g, '').slice(-10);
                const isPhoneVerified = Boolean(
                  rawPhone.length === 10 &&
                  (
                    parsed?.whatsappVerified === true ||
                    Boolean(parsed?.whatsappVerifiedAt) ||
                    parsed?.isProfileComplete === true ||
                    getUserSubscription().isMobileLocked === true
                  )
                );
                if (hasValidName && hasValidLogo && parsed?.username && isPhoneVerified) {
                  localStorage.setItem('user_channel_profile', JSON.stringify({ ...parsed, whatsappVerified: true, isProfileComplete: true }));
                  isVerifiedAndComplete = true;
                }
              }
            } catch {
              // proceed
            }
            if (!isVerifiedAndComplete) {
              setIsOnboardingCompleted(false);
              localStorage.removeItem('is_onboarding_completed');
              setShowAuthWelcomeScreen(true);
              showToast('⚠️ आगे बढ़ने के लिए कृपया प्रोफ़ाइल विवरण और WhatsApp OTP सत्यापन पूरा करें।');
              return;
            }
            setIsOnboardingCompleted(true);
            localStorage.setItem('is_onboarding_completed', 'true');
            const cleanUserEmail = (user?.email || '').toLowerCase().trim();
            if (cleanUserEmail) {
              localStorage.setItem(`onboarding_completed_${cleanUserEmail}`, 'true');
            }
            navigateToTab('home');
            const seenGuide = cleanUserEmail && localStorage.getItem(`user_has_seen_guide_${cleanUserEmail}`);
            if (!seenGuide && cleanUserEmail) {
              localStorage.setItem(`user_has_seen_guide_${cleanUserEmail}`, 'true');
              setIsGraphicStudioGuideOpen(true);
            } else {
              setShowWelcomeBackModal(true);
            }
          }}
          onCompleteDetails={(profile, updatedUser) => {
            handleSaveProfile(profile);
            const userToSet = updatedUser || currentUser;
            localStorage.removeItem('user_explicitly_logged_out');
            localStorage.removeItem('show_auth_welcome_screen');
            localStorage.removeItem('auth_current_step');
            try {
              sessionStorage.removeItem('google_login_redirect_pending');
              localStorage.removeItem('google_login_redirect_pending');
            } catch {}
            if (updatedUser) {
              setCurrentUser(userToSet);
            }
            setShowAuthWelcomeScreen(false);
            const isAdmin = isUserAdmin(userToSet);
            if (isAdmin) {
              setAdminSystemMode('admin');
              localStorage.setItem('is_onboarding_completed', 'true');
              setIsOnboardingCompleted(true);
              showToast('👑 मुख्य एडमिन कंट्रोल पैनल में आपका स्वागत है!');
              const preRequested = typeof window !== 'undefined' ? (sessionStorage.getItem('pre_login_requested_tab') || localStorage.getItem('pre_login_requested_tab')) : null;
              if (typeof window !== 'undefined') {
                sessionStorage.removeItem('pre_login_requested_tab');
                localStorage.removeItem('pre_login_requested_tab');
              }
              const targetTab = (preRequested && preRequested !== 'profile') ? preRequested : 'home';
              navigateToTab(targetTab as AppTab);
            } else {
              localStorage.setItem('is_onboarding_completed', 'true');
              setIsOnboardingCompleted(true);
              const cleanUserEmail = (userToSet?.email || '').toLowerCase().trim();
              if (cleanUserEmail) {
                localStorage.setItem(`onboarding_completed_${cleanUserEmail}`, 'true');
              }
              if (profile.district) {
                setCard((prev) => ({
                  ...prev,
                  location: profile.district,
                }));
              }
              navigateToTab('home');
              const seenGuide = cleanUserEmail && localStorage.getItem(`user_has_seen_guide_${cleanUserEmail}`);
              if (!seenGuide && cleanUserEmail) {
                localStorage.setItem(`user_has_seen_guide_${cleanUserEmail}`, 'true');
                setIsGraphicStudioGuideOpen(true);
              } else {
                setShowWelcomeBackModal(true);
              }
            }
          }}
          onClose={() => {
            if (isAllowedInApp) {
              setShowAuthWelcomeScreen(false);
            }
          }}
          onBackToHome={() => {
            try {
              localStorage.setItem('user_explicitly_logged_out', 'true');
              localStorage.removeItem('ai_news_user');
              localStorage.removeItem('show_auth_welcome_screen');
              localStorage.setItem('auth_current_step', '1');
              sessionStorage.removeItem('google_login_redirect_pending');
              localStorage.removeItem('google_login_redirect_pending');
              clearAuthTokens();
            } catch {}
            setCurrentUser(null);
            setIsOnboardingCompleted(false);
            setShowAuthWelcomeScreen(true);
            navigateToTab('home');
          }}
          onSwitchAccount={() => {
            try {
              localStorage.setItem('user_explicitly_logged_out', 'true');
              localStorage.removeItem('ai_news_user');
              localStorage.setItem('auth_current_step', '1');
              sessionStorage.removeItem('google_login_redirect_pending');
              localStorage.removeItem('google_login_redirect_pending');
              clearAuthTokens();
            } catch {}
            setCurrentUser(null);
            setIsOnboardingCompleted(false);
            setShowAuthWelcomeScreen(true);
          }}
        />
        </Suspense>
      </div>
    );
  }

  // Permanent Full-Screen Lock for Blocked Accounts (Part 3)
  if (isUserBlocked) {
    return (
      <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col items-center justify-center p-4 font-sans select-none">
        <div className="bg-slate-900 border-2 border-rose-600 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 text-center animate-in zoom-in-95">
          <div className="w-20 h-20 rounded-2xl bg-rose-950/80 border-2 border-rose-500 text-rose-400 mx-auto flex items-center justify-center text-4xl shadow-xl">
            🚫
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-white">
              आपकी प्रोफ़ाइल अस्थायी रूप से ब्लॉक की गई है
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
              आपका अकाउंट Admin द्वारा प्रतिबंधित किया गया है। अधिक जानकारी या पुनः सक्रिय करने के लिए Admin को Request भेजें।
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs text-left">
            <div className="flex justify-between items-center text-slate-400">
              <span>ईमेल आईडी:</span>
              <span className="font-mono text-white font-bold">{currentUser?.email || 'अनाम यूज़र'}</span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>स्थिति:</span>
              <span className="text-rose-400 font-black">अस्थाई रूप से निलंबित (Blocked)</span>
            </div>
          </div>

          {blockReviewSubmitted ? (
            <div className="p-4 bg-emerald-950/80 border border-emerald-500 rounded-2xl text-emerald-200 text-xs sm:text-sm font-bold text-center space-y-2">
              <div className="text-2xl">✅</div>
              <div>आपकी समीक्षा रिक्वेस्ट Admin को सफलतापूर्वक भेज दी गई है!</div>
              <div className="text-xs text-emerald-300 font-mono">अनुरोध आईडी: {blockRequestId || `REQ-${Date.now()}`}</div>
              <div className="text-xs text-amber-300 bg-amber-950/50 p-2 rounded-xl border border-amber-500/30">
                वर्तमान स्थिति: <strong>लंबित (Pending Review)</strong>
              </div>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!blockReviewMessage.trim()) {
                  alert('कृपया समीक्षा अनुरोध का विवरण दर्ज करें!');
                  return;
                }
                setIsSubmittingBlockReview(true);
                const generatedReqId = `REQ-${Date.now()}`;
                try {
                  await fetch(getApiUrl('/api/support/requests'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      userId: currentUser?.userId || '',
                      userName: currentUser?.name || 'संपादक',
                      userEmail: currentUser?.email || '',
                      userMobile: blockReviewMobile || '',
                      message: `[ब्लॉक समीक्षा अनुरोध ${generatedReqId}]: ${blockReviewMessage}`,
                      reportType: 'review_blocked',
                      requestId: generatedReqId,
                    }),
                  });
                  setBlockRequestId(generatedReqId);
                  setBlockReviewSubmitted(true);
                } catch (err) {
                  alert('अनुरोध भेजने में समस्या आई। कृपया पुनः प्रयास करें।');
                } finally {
                  setIsSubmittingBlockReview(false);
                }
              }}
              className="space-y-3 text-left"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  ब्लॉक समीक्षा अनुरोध विवरण / स्पष्टीकरण *
                </label>
                <textarea
                  rows={3}
                  value={blockReviewMessage}
                  onChange={(e) => setBlockReviewMessage(e.target.value)}
                  placeholder="कृपया अपने चैनल का विवरण या अनुरोध लिखें..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-rose-400 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  संपर्क मोबाइल / व्हाट्सएप नंबर
                </label>
                <input
                  type="tel"
                  value={blockReviewMobile}
                  onChange={(e) => setBlockReviewMobile(e.target.value)}
                  placeholder="10 अंकों का मोबाइल नंबर"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:border-rose-400 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingBlockReview}
                className="w-full py-3 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-xl transition shadow-xl cursor-pointer"
              >
                {isSubmittingBlockReview ? 'अनुरोध भेजा जा रहा है...' : 'Admin को Request भेजें'}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-slate-800 flex justify-center">
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem('reporter_auth_session');
                  sessionStorage.clear();
                } catch {}
                window.location.reload();
              }}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              लॉगआउट करें
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070D1E] text-slate-100 flex flex-col font-sans transition-colors w-full max-w-full overflow-x-clip">
      {/* Impressive Premium Breaking News Pop-up Modal (Strictly non-admin idle Home Feed only — disabled across Studio/Profile/Tasks & Mobile/Web overlays) */}
      {breakingNewsAlert && currentTab === 'home' && !isAdminUser && !isOnboardingOpen && !showPackagePurchaseModal && !isUnsavedDraftExitModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null || breakingNewsAlerts.length <= 1) return;
              const touchEndX = e.changedTouches[0].clientX;
              const diff = touchStartX - touchEndX;
              if (Math.abs(diff) > 40) {
                if (diff > 0) {
                  setActiveBreakingIndex((prev) => (prev + 1) % breakingNewsAlerts.length);
                } else {
                  setActiveBreakingIndex((prev) => (prev - 1 + breakingNewsAlerts.length) % breakingNewsAlerts.length);
                }
              }
              setTouchStartX(null);
            }}
            className="relative w-full max-w-md bg-gradient-to-b from-[#180a14] via-[#0d1527] to-[#070d1e] rounded-3xl p-5 sm:p-6 shadow-[0_0_60px_rgba(244,63,94,0.35)] border-2 border-rose-500/70 ring-4 ring-rose-500/20 text-white flex flex-col gap-3.5 animate-in zoom-in-95 duration-200 select-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="breaking-news-modal-title"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setBreakingNewsAlert(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors border border-slate-700/60 z-10"
              title="बंद करें"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Glowing Header Badge with Pulse Indicator and Multi-Item Counter */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-600/30 border border-rose-500/60 text-rose-300 text-xs font-black tracking-wide shadow-lg">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
                <span>🚨 नई ब्रेकिंग न्यूज़ प्रकाशित हुई!</span>
              </div>

              {breakingNewsAlerts.length > 1 && (
                <div className="flex items-center gap-1.5 mr-8">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-950/80 text-rose-300 border border-rose-500/40">
                    {activeBreakingIndex + 1} / {breakingNewsAlerts.length}
                  </span>
                </div>
              )}
            </div>

            {/* Multi-Item Navigation Arrows & Dots if multiple fresh breaking items exist */}
            {breakingNewsAlerts.length > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-400 px-2 py-1 bg-slate-900/70 rounded-xl border border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setActiveBreakingIndex((prev) => (prev - 1 + breakingNewsAlerts.length) % breakingNewsAlerts.length)}
                  className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center gap-1 transition text-xs font-bold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>पिछली</span>
                </button>
                <div className="flex items-center gap-1.5">
                  {breakingNewsAlerts.map((_, idx) => (
                    <span
                      key={idx}
                      onClick={() => setActiveBreakingIndex(idx)}
                      className={`h-1.5 rounded-full cursor-pointer transition-all ${
                        idx === activeBreakingIndex ? 'w-5 bg-rose-500' : 'w-2 bg-slate-700 hover:bg-slate-500'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveBreakingIndex((prev) => (prev + 1) % breakingNewsAlerts.length)}
                  className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center gap-1 transition text-xs font-bold"
                >
                  <span>अगली</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Optional Image Banner */}
            {breakingNewsAlert.imageUrl && (
              <div className="relative w-full h-40 rounded-2xl overflow-hidden border border-rose-500/30 bg-slate-950/60">
                <img
                  src={breakingNewsAlert.imageUrl}
                  alt={breakingNewsAlert.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />
                {breakingNewsAlert.category && (
                  <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-md bg-rose-600/90 text-white text-[10px] font-bold shadow">
                    {breakingNewsAlert.category}
                  </span>
                )}
              </div>
            )}

            {/* Source Channel and Time Metadata */}
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80 pb-2">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold truncate">
                <span>📺 स्रोत:</span>
                <span className="truncate">{breakingNewsAlert.sourceChannel || 'लाइव डेस्क'}</span>
              </span>
              <span className="flex items-center gap-1 text-slate-400 shrink-0 font-medium">
                <span>⏱️</span>
                <span>{breakingNewsAlert.publishedTime || 'अभी-अभी'}</span>
              </span>
            </div>

            {/* Headline Title */}
            <h3
              id="breaking-news-modal-title"
              className="text-base sm:text-lg font-black text-white leading-snug tracking-tight line-clamp-3 text-left font-['Baloo_2',sans-serif]"
            >
              {breakingNewsAlert.title}
            </h3>

            {/* Summary Snippet */}
            {breakingNewsAlert.summary && (
              <div className="bg-slate-950/50 p-2.5 rounded-xl border border-slate-800/60 text-xs text-slate-300 leading-relaxed line-clamp-3 text-left">
                {breakingNewsAlert.summary}
              </div>
            )}

            {/* Action Buttons: Simple OK dismiss button & View in Home Feed */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setBreakingNewsAlert(null);
                }}
                className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black py-3 px-4 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 text-sm transition-all transform active:scale-98 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>ठीक है (OK)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBreakingNewsAlert(null);
                  navigateToTab('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/70 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-xs transition-colors cursor-pointer"
              >
                <span>📰 होम फ़ीड में देखें</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification - Standard Dark Glassmorphic Center Design */}
      {toastMessage && (
        <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-xl text-white font-bold text-xs sm:text-sm px-6 py-4 rounded-2xl shadow-2xl border border-emerald-500/80 ring-2 ring-emerald-500/20 flex items-center gap-3 animate-in zoom-in-95 max-w-md text-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Persistent Admin Test Mode Banner / Testing URL Banner */}
      {isTestModeActive && (
        <div className="w-full bg-gradient-to-r from-purple-950 via-slate-900 to-amber-950 text-white border-b-2 border-amber-500/70 px-3 sm:px-6 py-2 shadow-2xl sticky top-0 z-[60] flex items-center justify-between gap-2.5 animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
            <span className="text-xs sm:text-sm font-black text-amber-200 truncate">
              {isTestingUrlActive
                ? '🧪 टेस्टिंग मोड सक्रिय (URL: /testing): नए अपडेट्स व फीचर्स का लाइव प्रीव्यू'
                : `🧪 टेस्ट मोड सक्रिय: [${(getAdminTestPlanTier() || 'BASIC').toUpperCase()}] का वास्तविक अनुभव`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isTestingUrlActive ? (
              <button
                type="button"
                onClick={() => {
                  setIsTestingUrlActive(false);
                  setAdminSystemMode('admin');
                  if (typeof window !== 'undefined' && window.history && window.history.pushState) {
                    window.history.pushState(null, '', '/');
                  }
                  setCurrentTab('home');
                }}
                className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer active:scale-95"
              >
                <span>🌐</span>
                <span>प्राइमरी वेबसाइट पर जाएं</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAdminSystemMode('admin');
                  window.dispatchEvent(new Event('ai_news_admin_view_mode_changed'));
                  window.location.reload();
                }}
                className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer active:scale-95"
              >
                <span>⚡</span>
                <span>एडमिन मोड में लौटें</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Bar Navigation - Always visible in Home, Video, Newsroom, Control Room. In Studio: visible ONLY on Desktop (hidden md:block), preserving mobile & APK layout unchanged */}
      <div className={`sticky top-0 z-50 bg-[#0B132B]/95 backdrop-blur-md shadow-md transition-colors ${(currentTab === 'studio' || currentTab === 'generator') ? 'hidden md:block' : ''}`}>
        <AppTopBarWeb
          currentTab={currentTab}
          currentUser={currentUser}
          onOpenGoogleSheets={() => setIsSheetsModalOpen(true)}
          onOpenAppUpdate={() => setIsUpdateModalOpen(true)}
          onRefresh={async () => {
            await fetchLiveNews();
            window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
            showAppSuccess('होम फ़ीड और लाइव खबरें रीफ़्रेश हो गईं!', 'लाइव अपडेट');
          }}
          onNavigateToTab={navigateToTab}
        />
      </div>

      {/* Blocked Account Warning Banner & Lock Screen Modal (Module I) */}
      {isUserBlocked && (
        <>
          <div className="w-full bg-rose-950/95 text-white border-b-2 border-rose-500 py-3 px-4 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm font-bold z-40 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5 max-w-4xl mx-auto sm:mx-0">
              <span className="text-xl">🚫</span>
              <div>
                <span className="font-black text-rose-300">खाता ब्लॉक है: </span>
                <span>आपका खाता व्यवस्थापक (Admin) द्वारा ब्लॉक कर दिया गया है। आपकी सभी सेवाएं व टूल्स अस्थाई रूप से रोक दिए गए हैं।</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigateToTab('support');
              }}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-lg text-xs shrink-0 cursor-pointer shadow-md transition"
            >
              सहायता / सपोर्ट डेस्क
            </button>
          </div>

          {/* Blocked User Lock Screen Modal (Module I) */}
          <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-slate-900 border-2 border-rose-600 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 animate-in zoom-in-95">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-rose-950/80 border-2 border-rose-500 text-rose-400 mx-auto flex items-center justify-center text-3xl shadow-lg">
                  🚫
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  खाता लॉक / ब्लॉक किया गया है
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 font-medium">
                  आपकी प्रोफ़ाइल एडमिन द्वारा लॉक की गई है। कारण जानने या समीक्षा का अनुरोध करने के लिए नीचे दिए गए विकल्प का उपयोग करें।
                </p>
              </div>

              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-400">
                  <span>ईमेल आईडी:</span>
                  <span className="font-mono text-white font-bold">{currentUser?.email || 'अनाम यूज़र'}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>स्थिति:</span>
                  <span className="text-rose-400 font-black">अस्थाई रूप से निलंबित</span>
                </div>
              </div>

              {blockReviewSubmitted ? (
                <div className="p-4 bg-emerald-950/80 border border-emerald-500 rounded-2xl text-emerald-200 text-xs sm:text-sm font-bold text-center space-y-2">
                  <div className="text-2xl">✅</div>
                  <div>आपका समीक्षा अनुरोध एडमिन को भेज दिया गया है।</div>
                  <div className="text-xs text-emerald-400 font-normal">एडमिन द्वारा समीक्षा के उपरांत आपका खाता सक्रिय किया जाएगा।</div>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!blockReviewMessage.trim()) {
                      alert('कृपया समीक्षा अनुरोध का विवरण दर्ज करें!');
                      return;
                    }
                    setIsSubmittingBlockReview(true);
                    try {
                      await fetch(getApiUrl('/api/support/requests'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          userId: currentUser?.userId || '',
                          userName: currentUser?.name || 'संपादक',
                          userEmail: currentUser?.email || '',
                          userMobile: blockReviewMobile || '',
                          message: `[ब्लॉक समीक्षा अनुरोध]: ${blockReviewMessage}`,
                          reportType: 'review_blocked',
                        }),
                      });
                      setBlockReviewSubmitted(true);
                    } catch (err) {
                      alert('अनुरोध भेजने में समस्या आई। कृपया पुनः प्रयास करें।');
                    } finally {
                      setIsSubmittingBlockReview(false);
                    }
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ब्लॉक समीक्षा अनुरोध विवरण / स्पष्टीकरण *
                    </label>
                    <textarea
                      rows={3}
                      value={blockReviewMessage}
                      onChange={(e) => setBlockReviewMessage(e.target.value)}
                      placeholder="कृपया अपने चैनल का विवरण या अनुरोध लिखें..."
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-rose-400 focus:outline-hidden"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      संपर्क मोबाइल / व्हाट्सएप नंबर
                    </label>
                    <input
                      type="tel"
                      value={blockReviewMobile}
                      onChange={(e) => setBlockReviewMobile(e.target.value)}
                      placeholder="10 अंकों का मोबाइल नंबर"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:border-rose-400 focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingBlockReview}
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-lg cursor-pointer"
                  >
                    {isSubmittingBlockReview ? 'अनुरोध भेजा जा रहा है...' : 'ब्लॉक समीक्षा अनुरोध सबमिट करें'}
                  </button>
                </form>
              )}

              <div className="pt-2 border-t border-slate-800 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem('reporter_auth_session');
                      sessionStorage.clear();
                    } catch {}
                    window.location.reload();
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  लॉगआउट करें
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Plan / Trial Expired Warning Banner (Part 2: Suppressed for Active Plans, Direct Membership Activation) */}
      {isExpiredUser && !userSubscription?.isBlocked && (
        <div className="w-full px-3 sm:px-4 py-2 flex justify-center z-40">
          <div className="w-full max-w-5xl bg-slate-900/95 text-white border border-red-500/50 rounded-xl py-2 px-3 sm:px-4 shadow-xl flex items-center justify-between gap-2 text-xs font-bold animate-in fade-in">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base shrink-0">🔒</span>
              <div className="truncate">
                <span className="font-black text-amber-300">
                  {userSubscription?.tier === 'basic' ? 'ट्रायल समाप्त: ' : 'प्लान समाप्त (Expired): '}
                </span>
                <span className="text-slate-300 text-[11px] sm:text-xs">
                  डाउनलोड व वीडियो टूल्स लॉक हैं। जारी रखने के लिए प्लान सक्रिय करें।
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPackagePurchaseModal(true);
              }}
              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-lg text-xs shrink-0 cursor-pointer shadow-md transition animate-pulse flex items-center gap-1"
            >
              <span>⚡</span>
              <span>प्लान सक्रिय करें</span>
            </button>
          </div>
        </div>
      )}

      {/* Expired Plan Users Modal Pop-up (Strictly Mandatory Until Package Subscribed — No Dismiss / No Bonus Bypass) */}
      {isExpiredUser && !showPackagePurchaseModal && !dismissedExpiredModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overscroll-contain animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border-2 border-red-500/60 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 relative">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-xl shrink-0">
                🔒
              </div>
              <div>
                <h3 className="text-base font-black text-white">
                  {userSubscription?.tier === 'basic' ? '🔒 आपका ट्रायल समाप्त हो चुका है' : 'सदस्यता समाप्त'}
                </h3>
                <span className="text-xs text-amber-400 font-bold">
                  सेवाएं जारी रखने के लिए पैकेज सब्सक्राइब करना अनिवार्य है
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              आपका ट्रायल समाप्त हो चुका है। अब आपको सब्सक्राइब करना पड़ेगा (पैकेज लेना पड़ेगा) — AI News Maker के सभी स्मार्ट फीचर्स, ग्राफिक निर्माण, एचडी वीडियो स्टूडियो और एक्सपोर्ट टूल्स का उपयोग जारी रखने के लिए कृपया अपनी पसंद का कोई पैकेज चुनें।
            </p>

            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowPackagePurchaseModal(true);
                }}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
              >
                <span>⚡</span>
                <span>पैकेज चुनें व सब्सक्राइब करें</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDismissedExpiredModal(true);
                }}
                className="w-full py-2.5 px-3 bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-600/80 rounded-xl text-xs font-bold transition cursor-pointer text-center"
              >
                रद्द करें (फ़ीड देखें)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Home Feed Tab */}
      {currentTab === 'home' && (
        <div className="w-full">
          {showSoundNoticeBanner && (
            <div className="max-w-4xl mx-auto my-3 px-3">
              <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-red-500/10 to-amber-500/15 border border-amber-400/40 text-slate-900 dark:text-slate-100 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-amber-400/20 text-amber-500 shrink-0 mt-0.5">
                    <Volume2 className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                      नई खबर आने पर आपको मोबाइल पर साउंड नोटिफिकेशन सुनाई देगा। ब्रेकिंग न्यूज़ और सामान्य खबरों के लिए अलग-अलग साउंड हो सकती हैं। साउंड सुनने के लिए आवश्यक अनुमति दें।
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      हर 15 सेकंड में लाइव फ़ीड स्वतः अपडेट होता है।
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    onClick={handleEnableSound}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>साउंड चालू करें / अनुमति दें</span>
                  </button>
                  <button
                    onClick={handleDismissSoundNotice}
                    className="px-2 py-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold transition cursor-pointer"
                    title="बंद करें"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          )}
          <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold flex items-center justify-center min-h-[360px]"><Loader2 className="w-7 h-7 animate-spin text-amber-500 mr-3" /> होम फ़ीड लोड हो रहा है...</div>}>
            <HomeScreenWeb
              posts={posts}
              feedStatus={feedStatus}
              onRetryNews={fetchLiveNews}
              currentUser={currentUser}
              onOpenStudioWithNews={handleOpenStudioWithNews}
              onOpenAddPostModal={() => {
                setCommandModalInitialTab('manual');
                setIsCommandModalOpen(true);
              }}
              onToggleHighlightNews={handleToggleHighlightNews}
              onEditNews={handleEditNews}
              onDeleteNews={handleDeleteNews}
              onRefreshLiveNews={async () => {
                await fetchLiveNews();
              }}
              isSyncingNews={isSyncingNews}
              onOpenAdminLogin={() => {
                setLoginModalMode('admin');
                setIsLoginModalOpen(true);
              }}
              onNavigateToTab={navigateToTab}
            />
          </Suspense>
        </div>
      )}

      {/* 2. News Generator / Studio Tab */}
      {(currentTab === 'generator' || currentTab === 'studio') && (
        <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-amber-500 mr-3" /> स्टूडियो लोड हो रहा है...</div>}>
          <main className="flex-1 max-w-[1600px] w-full mx-auto p-1.5 sm:p-4 pb-24 text-slate-900 dark:text-slate-100 transition-colors">
          {/* Studio Type Selector: 40% Photo + 40% Video + 20% Compact E-Paper */}
          <div className={`hidden lg:block w-full transition-all duration-300 ease-in-out overflow-hidden ${
            isStudioSelectorVisible && (!studioInitialItem ? 'max-h-20 opacity-100 mb-3' : 'max-h-20 opacity-100 mb-3')
          }`}>
            <div className="flex items-center gap-1 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl p-1 shadow-sm dark:shadow-lg max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => updateStudioMode('graphic')}
                className={`flex-[2] py-2 px-3 rounded-lg font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'graphic'
                    ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-neutral-950 shadow-md font-black'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>फोटो न्यूज़ स्टूडियो</span>
              </button>
              <button
                type="button"
                onClick={() => updateStudioMode('video')}
                className={`flex-[2] py-2 px-3 rounded-lg font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'video'
                    ? 'bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md font-black'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                }`}
              >
                <Film className="w-4 h-4 shrink-0" />
                <span>वीडियो न्यूज़ स्टूडियो</span>
              </button>
              <button
                type="button"
                onClick={() => updateStudioMode('epaper')}
                className={`flex-1 py-2 px-2.5 rounded-lg font-black text-xs flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'epaper'
                    ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md font-black'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 shrink-0" />
                <span>ई-पेपर स्टूडियो</span>
              </button>
            </div>
          </div>

          {/* Universal Mobile Studio Mode Switcher (Always visible so Photo / Video / E-Paper tabs never lock) */}
          <div className={`lg:hidden w-full bg-slate-950 px-2 pt-2 pb-1 transition-all ${
            studioMode === 'video' && isVideoStudioFocusedDownload ? 'hidden' : 'block'
          }`}>
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 w-full overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setIsMobileFocusedEditing(false);
                  updateStudioMode('graphic');
                }}
                className={`flex-1 min-w-0 py-1.5 px-2 rounded-lg font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'graphic'
                    ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 shadow-md font-black'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">फोटो स्टूडियो</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileFocusedEditing(false);
                  updateStudioMode('video');
                }}
                className={`flex-1 min-w-0 py-1.5 px-2 rounded-lg font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'video'
                    ? 'bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md font-black'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">वीडियो स्टूडियो</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileFocusedEditing(false);
                  updateStudioMode('epaper');
                }}
                className={`flex-[1.15] min-w-0 py-1.5 px-2 rounded-lg font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  studioMode === 'epaper'
                    ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md font-black'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">ई-पेपर स्टूडियो</span>
              </button>
            </div>
          </div>

          {studioMode === 'epaper' ? (
            <ErrorBoundary fallbackTitle="ई-पेपर स्टूडियो लोड करने में समस्या आई">
              <div className="w-full max-w-[1560px] mx-auto rounded-2xl overflow-visible border border-slate-800/80 bg-slate-950/90 shadow-2xl">
                <Suspense
                  fallback={
                    <div className="w-full h-80 flex flex-col items-center justify-center gap-3 bg-slate-950/80 rounded-2xl text-amber-400">
                      <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-bold">📰 ई-पेपर स्टूडियो लोड हो रहा है...</span>
                    </div>
                  }
                >
                  <EPaperStudioModule
                    currentUser={currentUser}
                    isAdmin={isUserAdmin(currentUser)}
                    isMasterAdmin={isUserMasterAdmin(currentUser)}
                    initialPost={pendingEpaperPost}
                  />
                </Suspense>
              </div>
            </ErrorBoundary>
          ) : studioMode === 'video' ? (
            <ErrorBoundary fallbackTitle="वीडियो स्टूडियो लोड करने में समस्या आई">
              <div className="w-full space-y-3">
                <div className="hidden lg:flex max-w-[1560px] mx-auto flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-2.5 shadow-lg">
                  <div className="flex items-center gap-2 text-xs font-black text-white">
                    <Film className="w-4 h-4 text-red-400" />
                    <span>वीडियो न्यूज़ स्टूडियो</span>
                    {isUserMasterAdmin(currentUser) && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                        मास्टर एडमिन
                      </span>
                    )}
                    {videoStudioSubMode === 'studio' && (
                      <div className="flex items-center gap-1.5 ml-3 pl-3 border-l border-slate-700">
                        <button
                          type="button"
                          onClick={() => {
                            setVideoEditingModeHeader('quick');
                            window.dispatchEvent(new CustomEvent('ai_news_video_mode_switch', { detail: { mode: 'quick' } }));
                          }}
                          className={`px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer transition flex items-center gap-1 ${
                            videoEditingModeHeader === 'quick'
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 shadow'
                              : 'bg-slate-950 text-slate-300 border border-slate-700 hover:text-white'
                          }`}
                        >
                          <span>⚡ त्वरित वीडियो मोड</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVideoEditingModeHeader('studio');
                            window.dispatchEvent(new CustomEvent('ai_news_video_mode_switch', { detail: { mode: 'studio' } }));
                          }}
                          className={`px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer transition flex items-center gap-1 ${
                            videoEditingModeHeader === 'studio'
                              ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white shadow'
                              : 'bg-slate-950 text-slate-300 border border-slate-700 hover:text-white'
                          }`}
                        >
                          <span>🎬 स्टूडियो मोड</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {isUserMasterAdmin(currentUser) && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setVideoStudioSubMode('studio')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                          videoStudioSubMode === 'studio'
                            ? 'bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-slate-950 text-slate-300 border border-slate-700 hover:text-white'
                        }`}
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>वीडियो न्यूज़ स्टूडियो</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoStudioSubMode('generator')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                          videoStudioSubMode === 'generator'
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'bg-slate-950 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-500/20'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>वीडियो फ्रेम जनरेटर</span>
                      </button>
                    </div>
                  )}
                </div>
                {isUserMasterAdmin(currentUser) && videoStudioSubMode === 'generator' ? (
                  <div className="max-w-[1560px] mx-auto">
                    <Suspense fallback={<div className="w-full h-80 flex items-center justify-center text-amber-400 text-xs font-bold">वीडियो फ्रेम जनरेटर लोड हो रहा है...</div>}>
                      <DynamicFrameGeneratorModal
                        isOpen={true}
                        inline={true}
                        lockMode={true}
                        initialMode="video"
                        currentUser={currentUser}
                        onClose={() => setVideoStudioSubMode('studio')}
                        onFramePublished={() => {
                          window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
                          window.dispatchEvent(new CustomEvent('template_plans_updated'));
                          setVideoStudioSubMode('studio');
                        }}
                      />
                    </Suspense>
                  </div>
                ) : (
                <Suspense
                  fallback={
                    <div className="w-full h-96 flex flex-col items-center justify-center gap-3 bg-slate-950/80 rounded-2xl border border-slate-800 text-amber-400">
                      <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-bold">वीडियो स्टूडियो लोड हो रहा है...</span>
                    </div>
                  }
                >
                  <VideoStudioWeb
                    currentUser={currentUser}
                    initialVideo={studioInitialItem}
                    initialVideoUrl={studioInitialVideo || undefined}
                    initialHeadline={studioInitialHeadline || undefined}
                    initialFrameId={studioInitialVideoFrameId || undefined}
                    onBackToGraphic={() => updateStudioMode('graphic')}
                    onNavigateHome={() => setCurrentTab('home')}
                    onMobileFocusDownloadChange={setIsVideoStudioFocusedDownload}
                  />
                </Suspense>
                )}
              </div>
            </ErrorBoundary>
          ) : (
            <ErrorBoundary fallbackTitle="ग्राफिक स्टूडियो लोड करने में समस्या आई">
              <>
              {isUserMasterAdmin(currentUser) && (
                <div className="hidden lg:flex max-w-[1560px] mx-auto mb-3 flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-2.5 shadow-lg">
                  <div className="flex items-center gap-2 text-xs font-black text-white">
                    <Palette className="w-4 h-4 text-amber-400" />
                    <span>फोटो न्यूज़ स्टूडियो</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                      Master Admin
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhotoStudioSubMode('studio')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                        photoStudioSubMode === 'studio'
                          ? 'bg-amber-400 text-slate-950 shadow-md'
                          : 'bg-slate-950 text-slate-300 border border-slate-700 hover:text-white'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>फोटो न्यूज़ स्टूडियो</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoStudioSubMode('generator')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                        photoStudioSubMode === 'generator'
                          ? 'bg-amber-500 text-slate-950 shadow-md'
                          : 'bg-slate-950 text-amber-300 border border-amber-500/40 hover:bg-amber-500/20'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>फोटो फ्रेम जनरेटर</span>
                    </button>
                  </div>
                </div>
              )}
              {isUserMasterAdmin(currentUser) && photoStudioSubMode === 'generator' ? (
                <div className="max-w-[1560px] mx-auto">
                  <Suspense fallback={<div className="w-full h-80 flex items-center justify-center text-amber-400 text-xs font-bold">फोटो फ्रेम जनरेटर लोड हो रहा है...</div>}>
                    <DynamicFrameGeneratorModal
                      isOpen={true}
                      inline={true}
                      lockMode={true}
                      initialMode="photo"
                      currentUser={currentUser}
                      onClose={() => setPhotoStudioSubMode('studio')}
                      onFramePublished={() => {
                        window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
                        window.dispatchEvent(new CustomEvent('template_plans_updated'));
                        setPhotoStudioSubMode('studio');
                      }}
                    />
                  </Suspense>
                </div>
              ) : (
              <>
              {/* ============================================================== */}
              {/* 1. MOBILE & TABLET RESPONSIVE WORKSPACE (xl:hidden) */}
              {/* ============================================================== */}
              <div className="xl:hidden w-full flex flex-col min-h-screen">
                {/* 🔒 STICKY / FROZEN STUDIO HEADER (Row 1: Split Preview + Steps | Row 2: 4 Quick Actions) */}
                <div
                  id="mobile-studio-sticky-header"
                  className="sticky top-0 md:top-14 z-30 w-full bg-slate-950/98 backdrop-blur-md border-b border-slate-800 shadow-xl px-2 sm:px-4 pt-1.5 pb-1.5 transition-all"
                >
                  {/* Row 1: Split Live Preview & Vertical Step Menu (Mobile: 67/33 | Tablet: 70:30) */}
                  <div className="flex flex-row items-stretch gap-1.5 sm:gap-2.5 md:gap-4 w-full max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto">
                    {/* Left Column: 67%–69% (Mobile) / 70% (Tablet) Actual Proportional Miniature Live Preview */}
                    <div className="w-[67%] sm:w-[69%] md:w-[70%] min-w-0 flex flex-col justify-start">
                      <div className="flex items-center justify-between px-1 mb-1 min-h-[24px]">
                        <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] md:text-xs font-black text-amber-400 uppercase tracking-wider truncate">
                          <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse motion-reduce:animate-none shrink-0" />
                          <span>लाइव प्रीव्यू</span>
                          <span className="text-slate-400 font-normal">({card.aspectRatio || '4:5'})</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isMobileFocusedEditing && (
                            <button
                              type="button"
                              onClick={() => setIsMobileFocusedEditing(false)}
                              title="स्टूडियो मोड स्विचर दिखाएं"
                              className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 border border-amber-500/40 text-[9px] font-bold cursor-pointer"
                            >
                              ⇄ स्टूडियो
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowSafeZone(!showSafeZone)}
                            title="सेफ-ज़ोन ऑन/ऑफ"
                            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold transition-all cursor-pointer ${
                              showSafeZone
                                ? 'bg-sky-500/30 border border-sky-400 text-sky-200'
                                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                            }`}
                          >
                            <Layers className="w-2.5 h-2.5 text-sky-400" />
                            <span>{showSafeZone ? 'Safe: On' : 'Safe'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsGraphicStudioGuideOpen(true)}
                            title="ग्राफ़िक स्टूडियो यूज़र गाइड"
                            className="w-5 h-5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-black text-[10px] flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-xs"
                          >
                            ?
                          </button>
                        </div>
                      </div>

                      <div className="w-full flex-1 flex items-center justify-center p-1 sm:p-1.5 bg-slate-950/90 rounded-xl sm:rounded-2xl border border-slate-800 shadow-2xl">
                        <div className={`w-full max-w-[235px] xs:max-w-[255px] sm:max-w-[295px] md:max-w-[360px] lg:max-w-[400px] ${
                          card.aspectRatio === '9:16' ? 'aspect-[9/16]' : card.aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/5]'
                        } rounded-lg sm:rounded-xl overflow-hidden shadow-2xl ring-1 ring-slate-800 flex items-center justify-center bg-black relative mx-auto`}>
                          <CardPreview
                            card={card}
                            className="w-full h-full"
                            showSafeZone={showSafeZone}
                            onChange={handleUpdateCard}
                            onFrameLoadStatusChange={setFrameLoadStatus}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Right Column: 33%–31% (Mobile) / 30% (Tablet) Connected Full-Height Step Menu */}
                    <div className="w-[33%] sm:w-[31%] md:w-[30%] min-w-0 flex flex-col justify-start">
                      <div className="flex items-center justify-between px-0.5 mb-1 min-h-[24px]">
                        <span className="text-[9.5px] sm:text-xs font-black text-amber-400 tracking-tight truncate">
                          एडिटर स्टेप्स
                        </span>
                        <span className={`text-[8.5px] sm:text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                          calculateEditorProgress(card, activeStep).is100Percent
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {calculateEditorProgress(card, activeStep).percentage}%
                        </span>
                      </div>

                      <div className="flex-1 flex flex-col bg-slate-950/90 rounded-xl sm:rounded-2xl border border-slate-800 p-1 gap-[2px] shadow-2xl">
                        {MOBILE_STUDIO_STEPS.map((s) => {
                          const isCurrentActive = activeMobileStep === s.mobileStep;
                          const stepProgressKey = s.key as keyof ReturnType<typeof calculateEditorProgress>;
                          const isDone = Boolean(calculateEditorProgress(card, activeStep)[stepProgressKey]);
                          const theme = STUDIO_STEP_THEMES[s.mobileStep] || STUDIO_STEP_THEMES[1];

                          return (
                            <button
                              key={s.mobileStep}
                              type="button"
                              onClick={() => {
                                if (s.internalStep > 2 && !isActiveFrameEligible) {
                                  showToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! आगे बढ़ने के लिए अपने पैकेज का फ्रेम चुनें या अनलॉक करें।');
                                  setActiveMobileStep(2);
                                  setActiveStep(2);
                                  return;
                                }
                                setIsMobileFocusedEditing(true);
                                setActiveMobileStep(s.mobileStep);
                                setActiveStep(s.internalStep);
                                resetMobileEditorScroll();
                              }}
                              className={`w-full flex-1 min-h-0 px-1.5 sm:px-2 rounded-lg text-[9.5px] sm:text-xs font-bold transition-all flex items-center justify-between cursor-pointer select-none border ${
                                isCurrentActive
                                  ? theme.activeBtn
                                  : 'bg-slate-900/95 text-slate-200 hover:bg-slate-800 border-slate-800/70 hover:text-white'
                              }`}
                            >
                              <span className="truncate pr-0.5 text-left flex items-center gap-1">
                                <span className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded text-[8px] sm:text-[9.5px] font-mono font-black border ${
                                  isCurrentActive ? 'bg-black/30 text-white border-white/30' : theme.badge
                                }`}>
                                  {s.mobileStep}
                                </span>
                                <span className="truncate">{s.label}</span>
                              </span>
                              <span className="shrink-0 ml-0.5">
                                {isDone ? (
                                  <span className={`inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full ${
                                    isCurrentActive ? 'bg-slate-950 text-emerald-400' : 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40'
                                  }`}>
                                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
                                  </span>
                                ) : isCurrentActive ? (
                                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4">
                                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Four-Button Quick Action Toolbar (JPG डाउनलोड | कैप्शन | ड्राफ्ट | रिफ्रेश) */}
                  <div className="w-full max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto pt-1.5 pb-0.5 border-t border-slate-800/80 mt-1.5">
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      {/* 1. JPG डाउनलोड (Download JPG) - Gated until 100% completion (Part 6) */}
                      {(() => {
                        const editorProgress = calculateEditorProgress(card, activeStep);
                        const isDynamicFrameReady = frameLoadStatus === 'ready';
                        const isEnabled = editorProgress.is100Percent && isDynamicFrameReady;
                        return (
                          <button
                            type="button"
                            disabled={!isEnabled || downloading || (isActionLocked && !isCurrentCardBonus)}
                            onClick={() => {
                              if (!isDynamicFrameReady) {
                                showToast(
                                  frameLoadStatus === 'loading'
                                    ? '⏳ फ्रेम अभी लोड हो रही है, कृपया प्रतीक्षा करें...'
                                    : '⚠️ फ्रेम लोड नहीं हुई है! कृपया दूसरी फ्रेम चुनें या इंटरनेट जांचें।'
                                );
                                return;
                              }
                              if (!editorProgress.is100Percent) {
                                showToast(`⚠️ डाउनलोड के लिए कृपया सभी 7 स्टेप 100% पूरे करें (${editorProgress.percentage}% पूर्ण)`);
                                return;
                              }
                              if (isActionLocked && !isCurrentCardBonus) {
                                showToast('⚠️ 7-दिन का फ्री ट्रायल समाप्त हो चुका है। कृपया प्लान अपग्रेड करें।');
                                setCurrentTab('profile');
                                return;
                              }
                              handleDownload('jpeg');
                            }}
                            title={
                              !isDynamicFrameReady
                                ? (frameLoadStatus === 'loading' ? 'फ्रेम लोड हो रही है — डाउनलोड प्रतीक्षा में है' : 'फ्रेम लोड नहीं हुई — डाउनलोड अक्षम है')
                                : !editorProgress.is100Percent
                                ? `डाउनलोड लॉक है — कृपया सभी 7 स्टेप्स 100% पूरे करें (${editorProgress.missingSteps.join(', ')})`
                                : isActionLocked && !isCurrentCardBonus
                                ? 'ट्रायल समाप्त — डाउनलोड लॉक'
                                : 'फाइनल JPG ग्राफिक डाउनलोड करें'
                            }
                            className={`flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-2.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 transition-all ${
                              downloading
                                ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50 cursor-wait'
                                : isEnabled && (!isActionLocked || isCurrentCardBonus)
                                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20 ring-1 ring-amber-300 active:scale-95 cursor-pointer'
                                : 'bg-slate-900/60 text-slate-500 border border-slate-800/60 cursor-not-allowed opacity-60'
                            }`}
                          >
                            {downloading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                            ) : !isEnabled ? (
                              <Lock className="w-3 h-3 text-slate-500" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-slate-950" />
                            )}
                            <span className="truncate">
                              {downloading
                                ? (downloadProgressText || 'डाउनलोड...')
                                : frameLoadStatus === 'loading'
                                ? 'लोड हो रही...'
                                : frameLoadStatus === 'error'
                                ? 'फ़्रेम त्रुटि'
                                : 'खबर डाउनलोड करें'}
                            </span>
                          </button>
                        );
                      })()}

                      {/* 2. कैप्शन (Copy completed caption) - Strictly gated until 100% completion (Part 6) */}
                      {(() => {
                        const editorProgress = calculateEditorProgress(card, activeStep);
                        const isCaptionUnlocked = editorProgress.is100Percent;
                        return (
                          <button
                            type="button"
                            disabled={!isCaptionUnlocked}
                            onClick={() => {
                              if (!isCaptionUnlocked) {
                                showToast(`⚠️ कैप्शन कॉपी करने के लिए कृपया सभी 7 स्टेप 100% पूरे करें (${editorProgress.percentage}% पूर्ण)`);
                                return;
                              }
                              handleCopyCompletedCaption();
                            }}
                            title={
                              isCaptionUnlocked
                                ? 'सोशल मीडिया कैप्शन कॉपी करें'
                                : `कैप्शन लॉक है — कृपया सभी 7 स्टेप्स 100% पूरे करें (${editorProgress.missingSteps.join(', ')})`
                            }
                            className={`shrink-0 py-1.5 sm:py-2 px-2 rounded-lg sm:rounded-xl text-[10px] font-bold flex items-center justify-center gap-1 transition-all ${
                              mobileCaptionCopied
                                ? 'bg-emerald-500 text-slate-950 font-black ring-1 ring-emerald-300'
                                : isCaptionUnlocked
                                ? 'bg-slate-900 hover:bg-slate-850 text-sky-300 hover:text-white border border-sky-500/40 hover:border-sky-400 active:scale-95 cursor-pointer'
                                : 'bg-slate-900/60 text-slate-500 border border-slate-800/60 cursor-not-allowed opacity-60'
                            }`}
                          >
                            {!isCaptionUnlocked ? (
                              <Lock className="w-3 h-3 text-slate-500" />
                            ) : mobileCaptionCopied ? (
                              <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-sky-400" />
                            )}
                            <span className="truncate">
                              {mobileCaptionCopied ? 'कॉपी हुआ!' : 'कैप्शन'}
                            </span>
                          </button>
                        );
                      })()}

                      {/* 3. ड्राफ्ट (Open Drafts Modal) */}
                      <button
                        type="button"
                        onClick={() => setIsDraftsModalOpen(true)}
                        title="ड्राफ्ट सेव / रिस्टोर करें"
                        className="shrink-0 py-1.5 sm:py-2 px-2 rounded-lg sm:rounded-xl text-[10px] font-bold bg-slate-900 hover:bg-slate-850 text-amber-300 hover:text-white border border-slate-700/80 flex items-center justify-center gap-1 active:scale-95 cursor-pointer transition-all"
                      >
                        <FolderClockIcon className="w-3.5 h-3.5 text-amber-400" />
                        <span className="truncate">ड्राफ्ट</span>
                      </button>

                      {/* 4. रीसेट */}
                      <button
                        type="button"
                        onClick={handleResetCard}
                        title="फोटो न्यूज़ स्टूडियो रीसेट करें"
                        className="shrink-0 py-1.5 sm:py-2 px-2 rounded-lg sm:rounded-xl text-[10px] font-bold bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white border border-slate-700/80 flex items-center justify-center gap-1 active:scale-95 cursor-pointer transition-all"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                        <span className="truncate">रीसेट</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Row 3: Full Active Step Editor Panel (Directly below frozen workspace, never hidden behind preview) */}
                <div
                  id="mobile-active-step-commands"
                  className="w-full flex-1 bg-slate-900/95 p-3 sm:p-4 md:p-6 pb-48 max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto"
                >
                  <CardEditor
                    card={card}
                    onChange={handleUpdateCard}
                    onOpenAIAnalyze={() => setIsAIAnalyzeOpen(true)}
                    onOpenCommandModal={(tab = 'link') => {
                      setCommandModalInitialTab(tab);
                      setIsCommandModalOpen(true);
                    }}
                    onOpenCaptionModal={() => setIsCaptionModalOpen(true)}
                    onResetAI={handleResetCard}
                    onDownload={() => handleDownload('jpeg')}
                    downloading={downloading}
                    activeStep={activeStep}
                    onStepChange={(newStep) => {
                      if (newStep > 2 && !isActiveFrameEligible) {
                        showToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! आगे बढ़ने के लिए अपने पैकेज का फ्रेम चुनें या अनलॉक करें।');
                        setActiveMobileStep(2);
                        setActiveStep(2);
                        return;
                      }
                      setIsMobileFocusedEditing(true);
                      const found = MOBILE_STUDIO_STEPS.find((s) => s.internalStep === newStep);
                      if (found) {
                        setActiveMobileStep(found.mobileStep);
                      }
                      setActiveStep(newStep);
                      resetMobileEditorScroll();
                    }}
                    currentUser={currentUser}
                    mobileViewMode="steps"
                    onToggleMobileViewMode={setMobileViewMode}
                    onOpenCloudSettings={() => setIsCloudModalOpen(true)}
                    onLogout={handleLogout}
                    autoFillNews={autoFillNews}
                    isMobileLayout={true}
                  />
                </div>

                {/* Single Fixed Bottom Step Navigation Strip (Directly above AppBottomBarWeb, Part 3.11-3.12 & Part 4) */}
                <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 right-0 z-40 bg-slate-950/98 backdrop-blur-md border-t border-slate-800 shadow-2xl px-3 py-2.5 sm:py-3">
                  <div className="flex items-center justify-between gap-2 max-w-md sm:max-w-xl md:max-w-3xl mx-auto">
                    {/* 1. पिछला चरण (Neutral dark/grey button) */}
                    <button
                      type="button"
                      disabled={activeMobileStep <= 1}
                      onClick={() => {
                        if (activeMobileStep > 1) {
                          setIsMobileFocusedEditing(true);
                          const prev = activeMobileStep - 1;
                          setActiveMobileStep(prev);
                          const stepObj = MOBILE_STUDIO_STEPS.find((s) => s.mobileStep === prev);
                          if (stepObj) setActiveStep(stepObj.internalStep);
                          resetMobileEditorScroll();
                        }
                      }}
                      className="flex-1 py-2.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 active:scale-95 shadow-sm"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-400" />
                      <span>पिछला चरण</span>
                    </button>

                    {/* 2. प्रीव्यू देखें (Secondary outlined accent button -> Opens Full-Screen Watermarked Preview Modal) */}
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent('ai_news_open_graphic_preview'));
                      }}
                      className="flex-[1.15] py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/60 active:scale-95 shadow-sm"
                    >
                      <Eye className="w-4 h-4 text-sky-400" />
                      <span>प्रीव्यू देखें</span>
                    </button>

                    {/* 3. अगला चरण (Primary yellow/amber gradient button; blocked if active frame is preview-only) */}
                    <button
                      type="button"
                      disabled={activeMobileStep >= MOBILE_STUDIO_STEPS.length || (activeMobileStep >= 2 && !isActiveFrameEligible)}
                      onClick={() => {
                        if (activeMobileStep >= 2 && !isActiveFrameEligible) {
                          showToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! आगे बढ़ने के लिए अपने पैकेज का फ्रेम चुनें या अनलॉक करें।');
                          return;
                        }
                        if (activeMobileStep < MOBILE_STUDIO_STEPS.length) {
                          setIsMobileFocusedEditing(true);
                          const next = activeMobileStep + 1;
                          setActiveMobileStep(next);
                          const stepObj = MOBILE_STUDIO_STEPS.find((s) => s.mobileStep === next);
                          if (stepObj) setActiveStep(stepObj.internalStep);
                          resetMobileEditorScroll();
                        }
                      }}
                      className="flex-1 py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 active:scale-95 shadow-md"
                    >
                      <span>{activeMobileStep === 2 && !isActiveFrameEligible ? '🔒 पैकेज फ्रेम चुनें' : 'अगला चरण'}</span>
                      <ChevronRight className="w-4 h-4 text-slate-950" />
                    </button>
                  </div>
                </div>
              </div>

              {/* ==================================================
                  2. DESKTOP / PC FULL-SCREEN WEB LAYOUT (>= 1280px)
                  ================================================== */}
              <div className="hidden xl:flex w-full flex-row items-start gap-4 xl:gap-6">
                {/* ==================================================
                    LEFT COLUMN: LOCKED / FREEZE (Larger Live Preview + 3 Action Buttons below)
                    ================================================== */}
                <div className="w-full lg:w-[420px] xl:w-[460px] 2xl:w-[490px] shrink-0 xl:sticky xl:top-[72px] z-20 flex flex-col gap-3 self-start">
                  {/* 1. LARGE LIVE 4:5 GRAPHIC PREVIEW CARD */}
                  <div className="w-full bg-neutral-950 p-3 sm:p-4 rounded-2xl border border-neutral-800 shadow-2xl flex flex-col">
                    {/* Top Status Bar on Preview */}
                    <div className="flex items-center justify-between px-1 mb-2 shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-amber-400 font-black">
                        <span className="text-amber-400">✳️</span>
                        <span>लाइव कार्ड प्रीव्यू (1080X1350)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-neutral-400 font-bold">
                          4:5 Portrait HD
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowSafeZone(!showSafeZone)}
                          title="सेफ-ज़ोन गाइड"
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                            showSafeZone
                              ? 'bg-sky-500/30 border border-sky-400 text-sky-200'
                              : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800'
                          }`}
                        >
                          <Layers className="w-3 h-3 text-sky-400" />
                          <span>{showSafeZone ? 'सेफ-ज़ोन: ऑन' : 'सेफ-ज़ोन'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Neatly Scaled 4:5 Preview Box */}
                    <div className="w-full flex items-center justify-center py-1">
                      <div className="w-full max-w-[420px] aspect-[4/5] rounded-xl overflow-hidden shadow-2xl ring-1 ring-neutral-800 flex items-center justify-center bg-black">
                        <CardPreview
                          card={card}
                          className="w-full h-full object-contain"
                          showSafeZone={showSafeZone}
                          onChange={handleUpdateCard}
                          onFrameLoadStatusChange={setFrameLoadStatus}
                        />
                      </div>
                    </div>

                    {/* Action Bar below Preview: 3 Responsive Buttons Row (1. JPG डाउनलोड, 2. कैप्शन, 3. ड्राफ्ट, 4. रिफ्रेश) */}
                    {(() => {
                      const editorProgress = calculateEditorProgress(card, activeStep);
                      const isDynamicFrameReady = frameLoadStatus === 'ready';
                      const isExportReady = editorProgress.is100Percent && isDynamicFrameReady;

                      return (
                        <>
                          <div className="flex items-center gap-1.5 sm:gap-2 w-full mt-1.5 pt-1.5 border-t border-neutral-800/80 shrink-0">
                            {/* 1. JPG डाउनलोड - Locked until 100% completion AND frame asset loaded */}
                            <button
                              type="button"
                              onClick={() => {
                                if (!isDynamicFrameReady) {
                                  showToast(
                                    frameLoadStatus === 'loading'
                                      ? '⏳ फ्रेम अभी लोड हो रही है, कृपया प्रतीक्षा करें...'
                                      : '⚠️ फ्रेम लोड नहीं हुई है! कृपया दूसरी फ्रेम चुनें या इंटरनेट जांचें।'
                                  );
                                  return;
                                }
                                if (!editorProgress.is100Percent) {
                                  showToast(`⚠️ JPG डाउनलोड के लिए कृपया सभी 7 स्टेप पूरे करें (वर्तमान: ${editorProgress.percentage}% पूर्ण)।`);
                                  return;
                                }
                                handleDownload('jpeg');
                              }}
                              disabled={downloading || !isExportReady || (isActionLocked && !isCurrentCardBonus)}
                              className={`flex-1 min-w-[155px] py-2 sm:py-2.5 px-2.5 sm:px-3 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all active:scale-95 whitespace-nowrap ${
                                !isExportReady
                                  ? 'bg-neutral-850 text-neutral-500 border border-neutral-800 opacity-65 cursor-not-allowed'
                                  : isActionLocked && !isCurrentCardBonus
                                  ? 'bg-neutral-800 text-neutral-500 border border-neutral-700/60 opacity-60 cursor-not-allowed'
                                  : 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 cursor-pointer disabled:opacity-50'
                              }`}
                              title={
                                !isDynamicFrameReady
                                  ? (frameLoadStatus === 'loading' ? 'फ्रेम लोड हो रही है — डाउनलोड प्रतीक्षा में है' : 'फ्रेम लोड नहीं हुई — डाउनलोड अक्षम है')
                                  : !editorProgress.is100Percent
                                  ? `डाउनलोड लॉक: कृपया सभी 7 स्टेप पूरे करें (${editorProgress.percentage}% पूर्ण)`
                                  : isActionLocked && !isCurrentCardBonus
                                  ? 'ट्रायल समाप्त — डाउनलोड लॉक'
                                  : 'कार्ड को HD JPG इमेज में डाउनलोड करें'
                              }
                            >
                              {!isExportReady ? (
                                <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400/80" />
                              ) : isActionLocked && !isCurrentCardBonus ? (
                                <Lock className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                              ) : (
                                <Download className="w-3.5 h-3.5 shrink-0 text-slate-950" />
                              )}
                              <span className="whitespace-nowrap font-bold text-xs">
                                {downloading
                                  ? (downloadProgressText || 'डाउनलोड...')
                                  : frameLoadStatus === 'loading'
                                  ? 'फ्रेम लोड हो रही...'
                                  : frameLoadStatus === 'error'
                                  ? '⚠️ फ्रेम लोड नहीं हुई'
                                  : 'खबर डाउनलोड करें'}
                              </span>
                            </button>

                            {/* 2. कैप्शन - Locked until 100% completion */}
                            <button
                              type="button"
                              onClick={() => {
                                if (!isExportReady) {
                                  showToast(`⚠️ कैप्शन के लिए कृपया सभी 7 स्टेप पूरे करें (वर्तमान: ${editorProgress.percentage}% पूर्ण)।`);
                                  return;
                                }
                                if (isActionLocked && !isCurrentCardBonus) {
                                  showToast('⚠️ 7-दिन का फ्री ट्रायल समाप्त हो चुका है। कैप्शन हेतु प्लान अपग्रेड करें।');
                                  setCurrentTab('profile');
                                } else {
                                  setIsCaptionModalOpen(true);
                                }
                              }}
                              disabled={!isExportReady || (isActionLocked && !isCurrentCardBonus)}
                              className={`shrink-0 py-1.5 sm:py-2 px-2 sm:px-2.5 font-semibold text-[11px] rounded-xl border shadow flex items-center justify-center gap-1 transition-all active:scale-95 whitespace-nowrap ${
                                !isExportReady
                                  ? 'bg-neutral-900 text-neutral-500 border-neutral-800 opacity-60 cursor-not-allowed'
                                  : isActionLocked && !isCurrentCardBonus
                                  ? 'bg-neutral-900 text-neutral-500 border-neutral-800 opacity-60 cursor-not-allowed'
                                  : 'bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700 cursor-pointer'
                              }`}
                              title={!isExportReady ? 'कैप्शन लॉक: सभी 7 स्टेप पूरे करें' : 'कैप्शन और शेयर'}
                            >
                              {!isExportReady ? <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400/80" /> : <Share2 className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
                              <span className="whitespace-nowrap">कैप्शन</span>
                            </button>

                            {/* 3. ड्राफ्ट */}
                            <button
                              type="button"
                              onClick={handleSaveCurrentCardAsDraft}
                              className="shrink-0 py-1.5 sm:py-2 px-2 sm:px-2.5 bg-slate-800 hover:bg-slate-750 text-amber-300 font-semibold text-[11px] rounded-xl border border-amber-500/30 shadow flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                              title="प्रोजेक्ट को ड्राफ्ट्स में सुरक्षित करें"
                            >
                              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                              <span className="whitespace-nowrap">ड्राफ्ट</span>
                            </button>

                            {/* 4. रीसेट */}
                            <button
                              type="button"
                              onClick={handleResetCard}
                              className="shrink-0 py-1.5 sm:py-2 px-2 sm:px-2.5 bg-neutral-800 hover:bg-neutral-700 text-sky-300 font-semibold text-[11px] rounded-xl border border-neutral-700 shadow flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                              title="फोटो न्यूज़ स्टूडियो रीसेट करें"
                            >
                              <RotateCcw className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                              <span className="whitespace-nowrap">रीसेट</span>
                            </button>
                          </div>

                          {/* Progress Warning Banner if Steps < 100% (Part 11 Lock Requirement) */}
                          {!isExportReady && (
                            <div className="w-full mt-2 p-2 bg-amber-950/70 border border-amber-600/50 rounded-xl flex items-center justify-between text-[11px] text-amber-300 shadow-sm animate-in fade-in">
                              <div className="flex items-center gap-1.5 font-bold">
                                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span>JPG डाउनलोड और कैप्शन के लिए कृपया सभी 7 स्टेप पूरे करें।</span>
                              </div>
                              <span className="font-mono font-black text-amber-400 bg-amber-900/80 px-2 py-0.5 rounded-md border border-amber-500/40 shrink-0">
                                {editorProgress.percentage}% पूर्ण
                              </span>
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {/* Informative Note Card below Buttons */}
                    <div className="mt-3 p-3 bg-neutral-900/70 border border-neutral-800/80 rounded-xl flex items-start gap-2">
                      <span className="text-amber-400 text-sm mt-0.5">ℹ️</span>
                      <p className="text-[11px] text-neutral-400 leading-relaxed">
                        यह कार्ड विशुद्ध आपकी "{card.channelNameHi || 'एआई न्यूज़ मेकर'}" थीम के अनुसार डिज़ाइन किया गया है। बैकग्राउंड फोटो, पोस्टर ओवरले, हेडलाइन का स्मार्ट रिज़म मोड, और फुटर बार पूरी तरह कस्टमाइज़ेबल हैं।
                      </p>
                    </div>
                  </div>
                </div>

                {/* ==================================================
                    RIGHT COLUMN: TOP STEP TABS BAR + COMMANDS AREA FOR ACTIVE STEP
                    ================================================== */}
                <div className="flex-1 w-full min-w-0 flex flex-col space-y-3">
                  {/* 🎛️ Top Steps Selector: All 8 Steps Horizontal Scroll Bar (Sticky on Scroll) */}
                  <div className="sticky top-[68px] z-20 w-full bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3 text-white">
                    {/* Top Bar Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm sm:text-base font-black text-amber-400 flex items-center gap-1.5">
                          <span>🎛️</span>
                          <span>एडिटर स्टेप्स (स्टेप {activeStep} / {STUDIO_STEPS.length})</span>
                        </span>
                        {(() => {
                          const progress = calculateEditorProgress(card, activeStep);
                          return (
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-black shadow-sm flex items-center gap-1 ${
                              progress.is100Percent
                                ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-300'
                                : 'bg-amber-400 text-slate-950 ring-1 ring-amber-300'
                            }`}>
                              <span>📊</span>
                              <span>{progress.percentage}% पूर्ण</span>
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black shadow-sm flex items-center gap-1">
                          <span>⚡</span> लाइव मोड
                        </span>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center gap-1">
                          <span>📱</span> 4:5 पोर्ट्रेट
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar (0 to 100%) */}
                    {(() => {
                      const progress = calculateEditorProgress(card, activeStep);
                      return (
                        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              progress.is100Percent
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-amber-500 to-yellow-400'
                            }`}
                            style={{ width: `${progress.percentage}%` }}
                          />
                        </div>
                      );
                    })()}

                    {/* Single-Row Connected 1-7 Stepper on Desktop (Even 7-column grid matching Video Studio) */}
                    <div className="flex items-center lg:grid lg:grid-cols-7 gap-1 overflow-x-auto lg:overflow-visible pb-1 scrollbar-none w-full">
                      {STUDIO_STEPS.map((s) => {
                        const isActive = activeStep === s.step;
                        const isStep1Locked = s.step === 1 && card.newsType === 'bayanbazi';
                        const theme = STUDIO_STEP_THEMES[s.step] || STUDIO_STEP_THEMES[1];
                        const stepProgressKey = `step${s.step}` as keyof ReturnType<typeof calculateEditorProgress>;
                        const isDone = Boolean(calculateEditorProgress(card, activeStep)[stepProgressKey]);

                        return (
                          <button
                            key={s.step}
                            data-testid={`studio-step-${s.step}`}
                            type="button"
                            disabled={isStep1Locked}
                            onClick={() => {
                              if (isStep1Locked) return;
                              if (s.step > 2 && !isActiveFrameEligible) {
                                showToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! आगे बढ़ने के लिए अपने पैकेज का फ्रेम चुनें या अनलॉक करें।');
                                setActiveStep(2);
                                setActiveMobileStep(2);
                                setMobileViewMode('steps');
                                scrollToStepById('step-frame');
                                return;
                              }
                              setActiveStep(s.step);
                              setActiveMobileStep(s.step);
                              setMobileViewMode('steps');
                              scrollToStepById(s.id);
                            }}
                            className={`lg:w-full px-2 lg:px-1.5 py-1.5 rounded-xl text-[10.5px] font-black transition-all whitespace-nowrap flex items-center justify-center gap-1 shrink-0 border ${
                              isStep1Locked
                                ? 'bg-slate-950/40 text-slate-600 border-slate-800/50 opacity-45 cursor-not-allowed'
                                : isActive
                                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-white/30 shadow-md ring-1 ring-white/30 cursor-pointer'
                                : isDone
                                ? 'bg-slate-800/80 text-emerald-300 border-emerald-500/30 hover:bg-slate-800 cursor-pointer'
                                : 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border-slate-800 hover:text-white cursor-pointer'
                            }`}
                          >
                            <span className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-black shrink-0 ${
                              isActive
                                ? 'bg-white text-red-600'
                                : isDone
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-amber-400 text-neutral-950'
                            }`}>
                              {s.step}
                            </span>
                            <span className="shrink-0">{s.icon}</span>
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Commands Area (Scrollable internally right beneath selector) */}
                  <div className="w-full bg-slate-900/90 p-3.5 sm:p-5 rounded-2xl border border-slate-800 shadow-2xl max-h-[calc(100vh-180px)] overflow-y-auto">
                    <CardEditor
                      card={card}
                      onChange={handleUpdateCard}
                      onOpenAIAnalyze={() => setIsAIAnalyzeOpen(true)}
                      onOpenCommandModal={(tab = 'link') => {
                        setCommandModalInitialTab(tab);
                        setIsCommandModalOpen(true);
                      }}
                      onOpenCaptionModal={() => setIsCaptionModalOpen(true)}
                      onResetAI={handleResetCard}
                      onDownload={() => handleDownload()}
                      downloading={downloading}
                      activeStep={activeStep}
                      onStepChange={setActiveStep}
                      currentUser={currentUser}
                      mobileViewMode="steps"
                      onToggleMobileViewMode={setMobileViewMode}
                      onOpenCloudSettings={() => setIsCloudModalOpen(true)}
                      onLogout={handleLogout}
                      autoFillNews={autoFillNews}
                    />
                  </div>
                </div>
              </div>
              </>
              )}
              </>
            </ErrorBoundary>
          )}
        </main>
        </Suspense>
      )}

      {/* 2. Videos Tab (Rich Video News Feed) */}
      {currentTab === 'videos' && (
        <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-amber-500 mr-3" /> वीडियो फ़ीड लोड हो रही है...</div>}>
          <VideosScreenWeb
          videos={videos}
          currentUser={currentUser}
          onOpenStudioWithVideo={(video) => {
            handleOpenStudioWithVideo(video);
          }}
          onAdminAddVideo={(newVid) => {
            setVideos((prev) => [newVid, ...prev.filter((v) => v.id !== newVid.id)]);
            try {
              const saved = JSON.parse(localStorage.getItem('app_admin_videos') || '[]');
              const compactVid = {
                ...newVid,
                videoUrl: (newVid.videoUrl || '').startsWith('data:video/') ? '' : newVid.videoUrl,
              };
              if (compactVid.videoUrl) {
                localStorage.setItem('app_admin_videos', JSON.stringify([compactVid, ...saved.filter((v: any) => v.id !== newVid.id)].slice(0, 30)));
              }
            } catch {}
          }}
          onAdminUpdateVideo={async (updatedVid) => {
            setVideos((prev) => prev.map((v) => (v.id === updatedVid.id ? updatedVid : v)));
            try {
              const adminHeaders = await getAdminAuthHeadersAsync();
              const res = await fetch(`${getApiBaseUrl()}/api/admin/videos/${encodeURIComponent(updatedVid.id)}`, {
                method: 'PUT',
                headers: {
                  ...adminHeaders,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(updatedVid),
              });
              if (res.ok && typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ai_video_feed_refresh_needed'));
              }
            } catch {}
          }}
          onAdminDeleteVideo={async (videoId) => {
            // Permanently delete video - persists both locally and on Firestore backend
            setVideos((prev) => prev.filter((v) => v.id !== videoId));
            try {
              const deletedRaw = localStorage.getItem('app_deleted_video_ids');
              const deletedList = deletedRaw ? JSON.parse(deletedRaw) : [];
              if (!deletedList.includes(videoId)) {
                deletedList.push(videoId);
                localStorage.setItem('app_deleted_video_ids', JSON.stringify(deletedList));
              }
              const currentSaved = JSON.parse(localStorage.getItem('app_admin_videos') || '[]');
              localStorage.setItem('app_admin_videos', JSON.stringify(currentSaved.filter((v: any) => v.id !== videoId)));

              const adminHeaders = await getAdminAuthHeadersAsync();
              const res = await fetch(`${getApiBaseUrl()}/api/admin/videos/${encodeURIComponent(videoId)}`, {
                method: 'DELETE',
                headers: adminHeaders,
              });
              if (!res.ok) {
                console.warn('Server video delete returned non-OK:', res.status);
              }
            } catch (delErr) {
              console.warn('Video delete sync warning:', delErr);
            }
          }}
          onNavigateToTab={navigateToTab}
        />
        </Suspense>
      )}

      {/* 4. Newsroom Tab (Drafts & Saved Projects Workspace) */}
      {(currentTab === 'newsroom' || currentTab === 'drafts') && (
        <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-amber-500 mr-3" /> न्यूज़रूम लोड हो रहा है...</div>}>
          <NewsroomScreenWeb
          currentUser={currentUser}
          onOpenStudioWithDraft={handleOpenDraftInStudio}
          onNavigateToStudio={() => {
            navigateToTab('studio');
          }}
          onNavigateToVideos={() => {
            navigateToTab('videos');
          }}
          onNavigateToControlPanel={() => {
            navigateToTab(isUserAdmin(currentUser) ? 'admin' : 'profile');
          }}
        />
        </Suspense>
      )}

      {/* 5. Profile & Control Panel Tab (10 Options + Channel Branding + Plans + APK Download) */}
      {(currentTab === 'admin' || currentTab === 'profile' || currentTab === 'export') && (
        <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-amber-500 mr-3" /> प्रोफाइल लोड हो रही है...</div>}>
          <ErrorBoundary fallbackTitle="कंट्रोल रूम लोड करने में समस्या आई">
          <ProfileScreenWeb
            currentUser={currentUser}
            onLogout={handleLogout}
            onAddNewPost={handleAddNewPost}
            onOpenStudio={(templateId?: string) => {
              if (templateId) {
                const df = getDynamicFrameById(templateId);
                const isVideoBuiltIn = VIDEO_FRAME_DEFINITIONS.some((vf) => vf.id === templateId);
                const isVideoFrame = Boolean(df && (df.frameMode === 'video' || df.frameType === 'video')) || isVideoBuiltIn;
                if (isVideoFrame) {
                  setStudioInitialVideoFrameId(templateId);
                  updateStudioMode('video');
                  navigateToTab('studio');
                  return;
                }
                setStudioInitialVideoFrameId(null);
                updateStudioMode('graphic');
                if (df) {
                  setCard((prev) => ({
                    ...prev,
                    frameDesign: df.id,
                    templateId: df.id,
                    aspectRatio: df.aspectRatio || '4:5',
                    customDynamicFrame: df,
                    isTestMode: false,
                    // Authoritative Transfer of Location Badge Settings
                    selectedLocationBadgeId: df.headerConfig?.locationBadgeAssetId || df.locationBadgeAssetId || prev.selectedLocationBadgeId,
                    customLocationBadgeUrl: df.headerConfig?.manualLocationAsset || prev.customLocationBadgeUrl,
                    locationTextColor: df.headerConfig?.locationTextColor || '#FFFFFF',
                    locationBgColor: df.headerConfig?.locationBgColor || prev.locationBgColor,
                    showLocation: df.headerConfig?.showLocation !== false,
                    // Authoritative Transfer of Full Story Callout Settings
                    showCallout: df.fullStoryCalloutConfig?.enabled ?? Boolean(df.calloutAssetUrl || prev.showCallout),
                    calloutTag: (df.fullStoryCalloutConfig?.text || prev.calloutTag || 'पूरी खबर डिस्क्रिप्शन में पढ़ें').replace(/\s*नीचे(?=\s|$)/g, '').trim() || 'पूरी खबर डिस्क्रिप्शन में पढ़ें',
                    selectedCalloutId: df.fullStoryCalloutConfig?.calloutAssetId || df.calloutAssetId || prev.selectedCalloutId,
                    customCalloutAssetUrl: df.fullStoryCalloutConfig?.manualCalloutAsset || df.calloutAssetUrl || prev.customCalloutAssetUrl,
                    highlightColor: df.primaryHighlightColor || prev.highlightColor,
                    headlineFontFamily: df.typographyConfig?.primaryFontFamily || df.textSlots?.[0]?.fontFamily || prev.headlineFontFamily,
                  }));
                } else {
                  setCard((prev) => ({
                    ...prev,
                    frameDesign: templateId,
                    templateId: templateId,
                    isTestMode: false,
                  }));
                }
              }
              navigateToTab('studio');
            }}
            onNavigateToGenerator={() => {
              navigateToTab('studio');
            }}
            categories={categories}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        </ErrorBoundary>
        </Suspense>
      )}

      {/* 6. Terms & Conditions */}
      <Suspense fallback={<div className="p-12 text-center text-slate-400 font-bold">लोड हो रहा है...</div>}>
        {currentTab === 'terms' && (
          <TermsPage
            onBack={() => navigateToTab('home')}
            onNavigateToSupport={() => navigateToTab('support')}
          />
        )}

        {/* 7. Privacy Policy */}
        {currentTab === 'privacy' && (
          <PrivacyPolicyPage
            onBack={() => navigateToTab('home')}
            onNavigateToDeleteAccount={() => navigateToTab('delete-account')}
            onNavigateToSupport={() => navigateToTab('support')}
          />
        )}

        {/* 8. Refunds & Cancellations Policy */}
        {currentTab === 'refunds' && (
          <RefundCancellationPolicyPage
            onBack={() => navigateToTab('home')}
            onNavigateToTab={navigateToTab}
            onNavigateToSupport={() => navigateToTab('support')}
          />
        )}

        {/* 9. Account Deletion */}
        {currentTab === 'delete-account' && (
          <AccountDeletionPage
            onBack={() => navigateToTab('home')}
            currentUser={currentUser}
            onLogout={handleLogout}
          />
        )}

        {/* 9. Support & Contact Us */}
        {currentTab === 'support' && (
          <SupportContactPage
            onBack={() => navigateToTab('home')}
            currentUser={currentUser}
          />
        )}
        {currentTab === 'not-found' && (
          <NotFoundPage
            onNavigateToTab={(tab) => navigateToTab(tab)}
          />
        )}
      </Suspense>

      {/* Website Footer — Shared on Home, Video & Reels, and Drafts (Excluded from full 12-features showcase on Newsroom) */}
      {(currentTab === 'home' || currentTab === 'videos' || currentTab === 'drafts') && (
        <Suspense fallback={null}>
          <AppFooterWeb
            onNavigateToTab={navigateToTab}
            onOpenPlans={() => navigateToTab('profile')}
            hideFeaturesShowcase={currentTab === 'drafts'}
          />
        </Suspense>
      )}

      {/* Newsroom Compact Footer: Keeps AI News Maker Brand, Support Inbox & 2-Row Copyright only (Hides 12-Features Showcase) */}
      {currentTab === 'newsroom' && (
        <Suspense fallback={null}>
          <AppFooterWeb
            onNavigateToTab={navigateToTab}
            onOpenPlans={() => navigateToTab('profile')}
            hideFeaturesShowcase={true}
          />
        </Suspense>
      )}

      {/* Persistent Bottom Bar - 1:1 identical across web browser and Android APK */}
      <AppBottomBarWeb
        currentTab={currentTab}
        currentUser={currentUser}
        isGraphicStudioActive={currentTab === 'studio' && studioMode === 'graphic'}
        onSelectTab={(tab) => {
          navigateToTab(tab);
        }}
      />

      {/* Modals & Dialogs (Code Split & Lazy Loaded) */}
      <Suspense fallback={null}>
        {/* Channel Profile Setup & Branding Modal - Mandatory for new signups */}
        <ChannelOnboardingModal
        isOpen={isOnboardingOpen}
        initialProfile={getSavedChannelProfile() || undefined}
        userName={currentUser?.name}
        onSaveProfile={(p) => {
          handleSaveProfile(p);
          localStorage.setItem('is_onboarding_completed', 'true');
          setIsOnboardingCompleted(true);
          setIsOnboardingOpen(false);
          showToast('🎉 चैनल व प्रोफाइल सेटअप सफलतापूर्वक पूर्ण हुआ!');
          setTimeout(() => {
            setIsGraphicStudioGuideOpen(true);
          }, 600);
          if (!isAndroidEnvironment) {
            setTimeout(() => {
              setIsInstallModalOpen(true);
            }, 2500);
          }
        }}
        onClose={() => {
          if (localStorage.getItem('is_onboarding_completed') === 'true') {
            setIsOnboardingOpen(false);
          }
        }}
        isClosable={localStorage.getItem('is_onboarding_completed') === 'true'}
      />

      {/* Cloud, OpenAI & Custom Domain Setup Modal */}
      <CloudSettingsModal
        isOpen={isCloudModalOpen}
        onClose={() => setIsCloudModalOpen(false)}
      />

      {/* Manual Reporter Login & Sign Up Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        initialMode={loginModalMode}
        onLoginSuccess={handleLoginSuccess}
        onClose={() => setIsLoginModalOpen(false)}
        onOpenProfileSetup={(user) => {
          setIsOnboardingOpen(true);
        }}
      />

      {/* AI Generate Image from Headline Modal */}
      <AIGenerateImageModal
        isOpen={isAIAnalyzeOpen}
        onClose={() => setIsAIAnalyzeOpen(false)}
        currentHeadline={card.headline}
        aspectRatio={card.aspectRatio}
        onApplyImage={handleApplyAiGeneratedImage}
      />

      {/* News Command & Link Modal */}
      <NewsCommandModal
        key={aiResetKey}
        isOpen={isCommandModalOpen}
        initialTab={commandModalInitialTab}
        templateId={card.frameDesign || 'graphic_001'}
        onClose={() => {
          setIsCommandModalOpen(false);
          setAutoFillNews(null);
        }}
        onApplyResult={handleApplyAIResult}
        autoFillNews={autoFillNews}
      />

      {/* Caption Copy Modal */}
      <CaptionModal
        isOpen={isCaptionModalOpen}
        onClose={() => setIsCaptionModalOpen(false)}
        card={card}
      />

      {/* Step-by-Step Reporter Guide Modal */}
      <AppGuideModal
        isOpen={isGuideModalOpen}
        onClose={() => setIsGuideModalOpen(false)}
        onSelectStep={(step) => {
          setActiveStep(step);
          const stepObj = DEFAULT_STEPS.find((s) => s.step === step);
          if (stepObj) {
            scrollToStepById(stepObj.id);
          }
        }}
      />

      {/* Dedicated Graphic Photo Studio Workflow Guide Modal */}
      <GraphicStudioGuideModal
        isOpen={isGraphicStudioGuideOpen}
        onClose={() => setIsGraphicStudioGuideOpen(false)}
      />

      {/* 9. DRAFT RESTORE & MANAGER MODAL */}
      <DraftsModal
        isOpen={isDraftsModalOpen}
        onClose={() => setIsDraftsModalOpen(false)}
        onRestoreDraft={handleRestoreDraft}
        currentDraftId={currentDraftId}
      />

      {/* 9.1 UNSAVED GRAPHIC EXIT CONFIRMATION MODAL */}
      {isUnsavedDraftExitModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/60 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-400 mx-auto flex items-center justify-center text-2xl shadow-md">
              💾
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-black text-white">
                असुरक्षित ग्राफ़िक (Unsaved Graphic)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
                यह ग्राफ़िक अभी डाउनलोड नहीं हुआ है, क्या आप इसे ड्राफ्ट में सेव करना चाहते हैं?
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSaveDraftAndExit}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>💾 ड्राफ्ट में सेव करें</span>
              </button>
              <button
                type="button"
                onClick={handleDiscardAndExit}
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-red-950/80 hover:text-red-300 border border-slate-700 hover:border-red-600 text-slate-300 font-bold text-xs sm:text-sm rounded-xl transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>बिना सेव किए जाएं</span>
              </button>
              <button
                type="button"
                onClick={handleCancelExit}
                className="w-full py-2 px-4 text-slate-400 hover:text-white font-bold text-xs transition cursor-pointer"
              >
                रद्द करें (यहीं रहें)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. GOOGLE SHEETS USER DATABASE AUTO-SYNC MODAL */}
      <GoogleSheetsUserSyncModal
        isOpen={isSheetsModalOpen}
        onClose={() => setIsSheetsModalOpen(false)}
      />

      {/* 11. PWA ADD TO HOME SCREEN / WEB APP PROMPT MODAL */}
      <InstallPwaModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      {/* 12. SHARED BRANDED NEWS LOADING MODAL */}
      <BrandedNewsLoadingModal
        isOpen={brandedLoader.isOpen}
        mode={brandedLoader.mode}
        title={brandedLoader.title}
        subtitles={brandedLoader.subtitles}
        subtitleIntervalMs={brandedLoader.subtitleIntervalMs || 2500}
        durationSeconds={brandedLoader.durationSeconds}
        error={brandedLoader.error}
        onRetry={brandedLoader.onRetry}
        onComplete={() => setBrandedLoader((prev) => ({ ...prev, isOpen: false, error: null }))}
        onCancel={() => setBrandedLoader((prev) => ({ ...prev, isOpen: false, error: null }))}
      />

      {/* 13. Mobile Audio & Live News Notification Permission Modal */}
      <NotificationPermissionModal />

      {/* 14. News Detail Read-Only Popup Modal from Notification Deep Link */}
      <NewsDetailModal
        post={activeNewsDetailPost}
        currentUser={currentUser}
        onClose={() => setActiveNewsDetailPost(null)}
        onOpenStudio={(selectedPost) => {
          setActiveNewsDetailPost(null);
          handleOpenStudioWithNews(selectedPost);
        }}
      />

      {/* 15. Viewport-Centered Dark-Themed Application Notification Modal */}
      <AppNotificationModal />

      {/* 16. Existing User Welcome Back Centered Modal */}
      {showWelcomeBackModal && (() => {
        const savedProf = getSavedChannelProfile();
        const displayName = currentUser?.name || savedProf?.channelNameHi || 'साथी';
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
            <div className="relative bg-gradient-to-b from-slate-900 to-slate-950 border border-amber-500/40 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 text-center shadow-2xl shadow-amber-950/30">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center text-3xl shadow-inner">
                🌟
              </div>

              <div className="space-y-3 text-center">
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  वेलकम बैक, <span className="text-amber-400">{displayName}</span>!
                </h2>
                {savedProf?.channelNameHi && (
                  <div className="inline-block px-3 py-1 bg-amber-950/60 border border-amber-500/40 rounded-full text-xs font-bold text-amber-300">
                    📺 {savedProf.channelNameHi}
                  </div>
                )}
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium text-center">
                  यहाँ आप लेटेस्ट ख़बरों व वीडियोज़ को अपने सोशल मीडिया प्लेटफ़ॉर्म या अपने चैनल पर आसानी से शेयर कर सकते हैं।
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-center space-y-2.5">
                <div className="text-center space-y-1">
                  <h3 className="text-base sm:text-lg font-black bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-200 bg-clip-text text-transparent">
                    एआई न्यूज मेकर
                  </h3>
                  <p className="text-xs sm:text-sm text-amber-200 font-bold">
                    खबर देखने से बनाने तक सिर्फ दो मिनट
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 text-xs text-blue-200 font-semibold text-center pt-1 border-t border-slate-700/40">
                  <span className="text-sm">🎯</span>
                  <span>एआई के साथ हर ख़बर को दीजिए नया अंदाज़, आपकी ख़बर, आपकी पहचान</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowWelcomeBackModal(false)}
                className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>शुरुआत करें</span>
                <span>→</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* 17. Celebration Confetti & Marketing Modal on Download */}
      {showCelebrationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-emerald-500/40 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 text-center shadow-2xl shadow-emerald-950/40 overflow-hidden">
            {/* Animated Celebration Glow */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
              <div className="absolute -top-4 left-1/4 w-12 h-12 bg-emerald-500 rounded-full blur-xl animate-pulse"></div>
              <div className="absolute top-1/2 -right-4 w-16 h-16 bg-blue-500 rounded-full blur-xl animate-pulse delay-300"></div>
              <div className="absolute -bottom-4 left-1/3 w-14 h-14 bg-amber-500 rounded-full blur-xl animate-pulse delay-700"></div>
            </div>

            <div className="relative w-20 h-20 rounded-3xl bg-emerald-500/10 border-2 border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center text-4xl shadow-xl shadow-emerald-500/20 animate-bounce">
              🎉
            </div>

            <div className="relative space-y-2 text-center">
              <h2 className="text-xl sm:text-2xl font-black text-white">
                बधाई हो! आपकी न्यूज़ ग्राफ़िक सफलतापूर्वक तैयार है!
              </h2>
              <p className="text-xs sm:text-sm text-emerald-400 font-bold">
                ✨ 1080x1350 HD न्यूज़ कार्ड आपके डिवाइस में सेव हो गया है।
              </p>
            </div>

            <div className="relative p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-center space-y-3">
              <div className="text-xs text-slate-300 leading-relaxed text-center">
                📱 <strong className="text-white">सोशल मीडिया पर तुरंत शेयर करें:</strong>
                <p className="text-[11px] text-slate-400 mt-0.5">अपने दर्शकों तक सबसे पहले निष्पक्ष व प्रामाणिक समाचार पहुँचाएँ।</p>
              </div>
              <div className="pt-2.5 border-t border-slate-700/60 space-y-1">
                <div className="text-xs sm:text-sm font-black text-amber-300 tracking-wide">
                  🚀 एआई न्यूज़ मेकर (AI News Maker)
                </div>
                <div className="text-[11px] sm:text-xs text-slate-200 font-semibold leading-relaxed">
                  खबर देखने से खबर बनाने तक सिर्फ दो मिनट — आपकी खबर, आपकी पहचान!
                </div>
              </div>
            </div>

            <div className="relative flex flex-col sm:flex-row gap-3 justify-center items-center">
              {card.caption && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(card.caption);
                    showToast('✅ कैप्शन कॉपी हो गया!');
                  }}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4 text-emerald-400" />
                  <span>कैप्शन कॉपी करें</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCelebrationModal(false)}
                className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>शानदार, ठीक है (OK)</span>
                <span>✓</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct In-Place Package Purchase Modal (Part of Day 5+ and Ribbon CTAs) */}
      <PackagePurchaseModal
        isOpen={showPackagePurchaseModal}
        onClose={() => {
          setShowPackagePurchaseModal(false);
          setPackageModalOptions({});
        }}
        subscription={userSubscription}
        currentUser={currentUser}
        minRequiredTier={packageModalOptions.minRequiredTier}
        hideCurrentAndLower={packageModalOptions.hideCurrentAndLower}
        onPlanActivated={() => {
          try {
            const updated = getUserSubscription();
            setUserSubscription(updated);
          } catch {}
        }}
      />

      {/* Graphic / Combo Coin Quota Pack Modal when daily graphic limit is exhausted */}
      {graphicQuotaModal?.open && (
        <Suspense fallback={null}>
          <CoinQuotaPackModal
            isOpen={Boolean(graphicQuotaModal?.open)}
            onClose={() => setGraphicQuotaModal(null)}
            userEmail={currentUser?.email}
            userId={currentUser?.userId}
            trialEndsAt={userSubscription?.trialEndsAt}
            defaultFocus="graphic"
            limitMessage={graphicQuotaModal?.message}
            onPackPurchased={() => {
              const fmtOv = graphicQuotaModal?.formatOverride;
              setGraphicQuotaModal(null);
              handleDownload(fmtOv);
            }}
            onOpenUpgradeOrCoins={() => {
              setGraphicQuotaModal(null);
              setShowPackagePurchaseModal(true);
            }}
          />
        </Suspense>
      )}

      {/* Home-Screen Only Admin WhatsApp AI Support Bubble */}
      {isAdminUser && currentTab === 'home' && (
        <AdminVipSupportBubble
          currentUser={currentUser}
          activeTab={currentTab}
          onOpenInNewsroom={(conversationId) => {
            navigateToTab('newsroom');
            setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent('ai_news_open_vip_support_chat', {
                  detail: { conversationId: conversationId || '' },
                })
              );
            }, 180);
          }}
        />
      )}
      </Suspense>

      <CookieConsentBanner />

      {/* Global Development Mode Overlay for Viewers/Users (Admin & Master Admin bypass) */}
      {devModeOverlay.enabled && devModeOverlay.endsAt > devModeNowTick && !isAdminUser && (() => {
        const secs = Math.max(0, Math.floor((devModeOverlay.endsAt - devModeNowTick) / 1000));
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        return (
          <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-md bg-slate-900/95 border-2 border-amber-500/50 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5">
              <div className="flex flex-col items-center gap-2">
                <img
                  src="/assets/ai_news_maker_logo.png"
                  alt="AI News Maker"
                  className="h-16 w-auto object-contain drop-shadow-lg"
                />
                <span className="text-xs font-black tracking-widest uppercase text-amber-400">
                  AI NEWS MAKER · स्मार्ट डिजिटल न्यूज़ स्टूडियो
                </span>
              </div>

              <div className="space-y-2">
                <span className="inline-block px-3 py-1 rounded-full bg-rose-600/20 border border-rose-500/50 text-rose-300 text-[11px] font-black">
                  🚧 डेवलपमेंट मोड सक्रिय
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white leading-snug">
                  {devModeOverlay.headline || 'ऐप और वेबसाइट अभी डेवलपमेंट मोड पर है'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {devModeOverlay.durationMinutes} मिनट के बाद यह लाइव हो जाएगी। {devModeOverlay.tagline}
                </p>
              </div>

              <div className="py-4 px-5 rounded-2xl bg-slate-950/90 border border-amber-500/40 shadow-inner">
                <div className="text-[11px] font-bold text-slate-400 mb-1">लाइव होने में शेष समय (Reverse Countdown)</div>
                <div className="text-4xl sm:text-5xl font-black font-mono text-amber-400 tracking-wider">
                  {mm}:{ss}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                {devNotifySubmitted ? (
                  <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs font-bold">
                    ✅ {devNotifyMessage || 'लाइव होते ही आपको ऐप व WhatsApp नोटिफिकेशन मिल जाएगा!'}
                  </div>
                ) : (
                  <>
                    <input
                      type="tel"
                      value={devNotifyPhone}
                      onChange={(e) => setDevNotifyPhone(e.target.value)}
                      placeholder="WhatsApp नंबर दर्ज करें (वैकल्पिक — 10 अंक)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs text-center focus:border-amber-400 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await fetch(getApiUrl('/api/development-mode/notify'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              email: currentUser?.email || '',
                              phone: devNotifyPhone || currentUser?.whatsappNumber || currentUser?.mobileNumber || '',
                              name: currentUser?.name || '',
                            }),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (res.ok && data.success) {
                            setDevNotifySubmitted(true);
                            setDevNotifyMessage(data.message);
                          } else {
                            setDevNotifyMessage(data.error || 'कृपया वैध WhatsApp नंबर दर्ज करें।');
                          }
                        } catch {}
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg cursor-pointer transition active:scale-95"
                    >
                      🔔 लाइव होने पर मुझे सूचित करें (App + WhatsApp)
                    </button>
                    {devNotifyMessage && !devNotifySubmitted && (
                      <p className="text-[11px] text-rose-400 font-bold">{devNotifyMessage}</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
