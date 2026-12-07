import React from 'react';
import { NewsCardData, CardLayout, AspectRatio, FrameDesign, TextBreakingBadgeStyle } from '../types';
import {
  Sparkles,
  LayoutGrid,
  Image as ImageIcon,
  Type,
  MapPin,
  Share2,
  Download,
  Sliders,
  CheckCircle2,
  RefreshCw,
  Layers,
  Copy,
  CircleDot,
  Upload,
  RotateCcw,
  Check,
  ShieldAlert,
  Move,
  ZoomIn,
  ZoomOut,
  AlignJustify,
  AlignCenter,
  AlignLeft,
  Lock,
  Unlock,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Link as LinkIcon,
  FileText,
  Settings,
  LogOut,
  Eye,
  EyeOff,
  Palette,
  Globe,
  Phone,
  Calendar,
  Plus,
  Minus,
  FolderOpen,
  AlertCircle,
  Info,
  X,
  Heart,
  ArrowLeftRight,
} from 'lucide-react';
import {
  saveCustomFrame,
  getCustomFrames,
  deleteCustomFrame,
  CustomFrameItem,
} from '../lib/customFramesManager';
import {
  CUSTOM_FOOTER_SOCIAL_PLATFORMS,
  getCustomFooterSocialSvgDataUrl,
  resolveCustomFooterIconTone,
} from '../lib/customFooterSvgIcons';
import {
  FRAME_OPTIONS,
  REPORTER_ALLOWED_FRAMES,
  getEffectiveFrameOptions,
  FrameOption,
} from '../lib/HeaderDesigns';
import {
  isTemplateAvailableForUserPlan,
  getTemplateConfig,
  GraphicPlanCategory,
  FRAME_CATEGORIES,
} from '../lib/graphicTemplatesRegistry';
import { getBasicNewsTheme, isBasicNewsTheme } from '../lib/basicNewsThemes';
import {
  isTierSufficient,
  isEffectiveAdmin,
  isEffectiveSuperAdmin,
  getEffectiveUserTier,
  getUserSubscription,
  PLAN_KEY_MAP,
  isChannelProfileLocked,
  getAssignedCustomHeaderFooter,
} from '../lib/userPlanManager';
import {
  fetchDynamicFramesFromApi,
  getLocalDynamicFrames,
  getDynamicFrameById,
  normalizeDynamicFrame,
  getDefaultAssetLibrariesFallback,
  getAssetLibraryItemById,
  resolveLocationBadgeContrastColor,
  fetchAssetLibraries,
} from '../lib/dynamicFramesManager';
const DynamicFrameGeneratorModal = React.lazy(() => import('./DynamicFrameGeneratorModal').then((m) => ({ default: m.DynamicFrameGeneratorModal })));
import { ErrorBoundary } from './ErrorBoundary';
import { DynamicFrameTemplate, AssetLibraryItem } from '../types/dynamicFrame';
import { normalizeToCanonicalCategory } from './AdminTemplatePlanManager';
import {
  registerCustomFont,
  canUserUploadCustomFont,
  isFontAllowedForTier,
  getCustomUploadedFonts,
  getTierForFont,
} from '../lib/fontManager';
import {
  BUILTIN_RIBBONS,
  loadSavedCustomRibbons,
  saveCustomRibbon,
  deleteCustomRibbon,
  RibbonPreset,
} from '../lib/ribbonPresets';
import {
  getActiveFooterPng,
  setActiveFooterPng,
  getFrameDesignLabel,
} from '../lib/footerUtils';
import { PhotoPositionControl } from './PhotoPositionControl';
import {
  getActiveHeaderPng,
  setActiveHeaderPng,
} from '../lib/headerUtils';
import {
  countCharacters,
  validateGeneralHeadline,
} from '../lib/headlineValidator';
import {
  extractLeaderFromHeadline,
  getEffectiveSpeaker,
  stripAllUrlsAndHyperlinks,
  cleanCaptionParagraphs,
  generate5BalancedHeadlineOptions,
  fitHeadlinesTo5TierRanges,
  cleanHeadlineText,
} from '../lib/speakerUtils';
import { toSafeSvgDataUrl } from '../lib/locationUtils';
import { BUILTIN_RIBBONS } from '../lib/ribbonPresets';
import { CardPreview } from './CardPreview';
import { getUserFirstHashtag, buildHashtags } from './CaptionModal';
import { VoiceInputButton } from './VoiceInputButton';
import { getFormattedHindiDate } from '../lib/dateUtils';
import { MorningJacketEditor } from './MorningJacketEditor';
import { EPaperJacketEditor } from './EPaperJacketEditor';
import { InlineAiNewsTools, AutoFillNewsData } from './InlineAiNewsTools';
import { ReporterUser } from './LoginModal';
import { getApiUrl } from '../lib/apiConfig';
import { showAppConfirm, showAppPrompt, showAppWarning } from '../lib/notificationService';
import { scrollToStepById } from './StepNavigator';

function buildUnifiedFrameOptions(dynamicFrames: DynamicFrameTemplate[], isAdmin: boolean = false, isMaster: boolean = false): FrameOption[] {
  const staticFrames = getEffectiveFrameOptions();
  const FORBIDDEN_DYNAMIC_FRAME_IDS = new Set([
    'df_reg_4_5_clean',
    'df_testing_1_double',
    'df_bayaan_4_5_red',
    'df_story_9_16_standard',
    'df_story_9_16_breaking',
  ]);

  // Canonical Regular Clean News Frame is strictly graphic_001; df_reg_4_5_clean and regular clean duplicates are excluded
  const publishedDynamic: FrameOption[] = (dynamicFrames || [])
    .filter(
      (df) => {
        if (!(df.frameMode !== 'video' && df.frameType !== 'video')) return false;
        if (FORBIDDEN_DYNAMIC_FRAME_IDS.has(df.id)) return false;
        if (df.designCategory === 'Story Frames') return false;
        const isTestName = /^test\b/i.test((df.name || '').trim()) || df.name === '11111' || df.name === '2222';
        const isApprovedNonTest = (df as any).approvalStatus === 'APPROVED' && df.designCategory !== 'TEST_FRAMES' && !(df as any).isTestFrame && !isTestName;
        const isTest =
          !isApprovedNonTest && (
            df.designCategory === 'TEST_FRAMES' ||
            Boolean((df as any).isTestFrame) ||
            (df as any).approvalStatus === 'PENDING_TEST' ||
            Boolean((df as any).isSampleTestTemplate) ||
            Boolean((df as any).isSample) ||
            isTestName ||
            df.id === 'df_test_11111' ||
            df.id === 'df_test_2222' ||
            df.id === 'df_sample_11111' ||
            df.id === 'df_sample_2222' ||
            df.designCategory === 'Sample Frames'
          );
        if (df.publicationStatus !== 'published' && !isTest && !isApprovedNonTest) return false;
        if (isTest && !(isMaster || isAdmin)) return false;
        return true;
      }
    )
    .map((df) => {
      const isApprovedNonTest = (df as any).approvalStatus === 'APPROVED' && df.designCategory !== 'TEST_FRAMES' && !(df as any).isTestFrame;
      const isTest =
        !isApprovedNonTest && (
          df.designCategory === 'TEST_FRAMES' ||
          Boolean((df as any).isTestFrame) ||
          (df as any).approvalStatus === 'PENDING_TEST' ||
          Boolean((df as any).isSampleTestTemplate) ||
          Boolean((df as any).isSample) ||
          df.name === '11111' ||
          df.name === '2222'
        );
      const normCat = isTest ? 'TEST_FRAMES' : normalizeToCanonicalCategory(df.designCategory);
      const tier = df.allowedPlans && df.allowedPlans.length > 0 ? df.allowedPlans[0] : 'BASIC';
      return {
        id: df.id as FrameDesign,
        name: df.name,
        description: df.description || `AI जनरेटेड ${df.aspectRatio} फ्रेम`,
        badge: isTest ? 'TEST FRAME' : tier,
        requiredTier: (tier.toLowerCase() === 'vip desk' ? 'ultra' : tier.toLowerCase()) as any,
        planCategory: (isTest ? 'TEST FRAME' : tier) as any,
        categoryLabel: normCat,
        aspectRatio: (df.aspectRatio === '9:16' ? '9:16' : '4:5') as any,
        rawDynamicFrame: df,
        isTestFrame: isTest,
      };
    });

  const seen = new Set<string>(FORBIDDEN_DYNAMIC_FRAME_IDS);
  const combined: FrameOption[] = [];
  let hasRegularClean = false;

  for (const item of [...staticFrames, ...publishedDynamic]) {
    if (seen.has(item.id)) continue;
    const isRegularClean = item.id === 'graphic_001' || item.name?.includes('रेगुलर क्लीन') || item.name?.toLowerCase()?.includes('regular clean');
    if (isRegularClean) {
      if (hasRegularClean) continue;
      hasRegularClean = true;
    }
    seen.add(item.id);
    combined.push(item);
  }
  return combined;
}

export const HEADLINE_FONTS = [
  { id: 'Hind', label: 'हिंद (Hind - न्यूज़पेपर)', minTier: 'BASIC', badge: 'बेसिक' },
  { id: 'Baloo 2', label: 'बालू २ (Baloo 2 - बोल्ड)', minTier: 'ADVANCE', badge: 'एडवांस' },
  { id: 'Khand', label: 'खंड (Khand - कड़क बोल्ड)', minTier: 'ADVANCE', badge: 'एडवांस' },
  { id: 'Sahitya', label: 'साहित्य (Sahitya - क्लासिक)', minTier: 'ADVANCE', badge: 'एडवांस' },
  { id: 'Anek Devanagari', label: 'अनेक देवनागरी (Anek - मॉडर्न)', minTier: 'ADVANCE', badge: 'एडवांस' },
  { id: 'Noto Sans Devanagari', label: 'नोटो सैंस (Noto Sans - साफ़)', minTier: 'PRO', badge: 'प्रो' },
  { id: 'Poppins', label: 'पॉपिन्स (Poppins - स्टाइलिश)', minTier: 'PRO', badge: 'प्रो' },
  { id: 'Rozha One', label: 'रोज़्हा वन (Rozha One - हेडिंग)', minTier: 'PRO', badge: 'प्रो' },
  { id: 'Mukta', label: 'मुक्ता (Mukta - क्रिस्प)', minTier: 'PRO', badge: 'प्रो' },
  { id: 'Rajdhani', label: 'राजधानी (Rajdhani - स्क्वेयर्ड)', minTier: 'PRO', badge: 'प्रो' },
  { id: 'Tiro Devanagari Hindi', label: 'टीरो देवनागरी (Tiro Serif)', minTier: 'VIP DESK', badge: 'VIP' },
  { id: 'Kalam', label: 'कलाम (Kalam - हैंडराइटिंग)', minTier: 'VIP DESK', badge: 'VIP' },
  { id: 'Gotu', label: 'गोटू (Gotu - कर्व्ड)', minTier: 'VIP DESK', badge: 'VIP' },
  { id: 'Yatra One', label: 'यात्रा वन (Yatra One - हेरिटेज)', minTier: 'VIP DESK', badge: 'VIP' },
  { id: 'Martel', label: 'मार्तेल (Martel - संपादकीय)', minTier: 'VIP DESK', badge: 'VIP' },
];

export const HIGHLIGHT_COLOR_PRESETS = [
  { color: '#FFE600', label: 'पीला (Default)', bg: 'bg-[#FFE600]', text: 'text-neutral-900' },
  { color: '#EF4444', label: 'लाल (Red)', bg: 'bg-red-500', text: 'text-white' },
  { color: '#FFFFFF', label: 'सफ़ेद (White)', bg: 'bg-white', text: 'text-neutral-900' },
  { color: '#06B6D4', label: 'आसमानी (Cyan)', bg: 'bg-cyan-500', text: 'text-white' },
  { color: '#84CC16', label: 'हरा (Lime)', bg: 'bg-lime-500', text: 'text-neutral-900' },
  { color: '#F97316', label: 'नारंगी (Orange)', bg: 'bg-orange-500', text: 'text-white' },
  { color: '#A855F7', label: 'बैंगनी (Purple)', bg: 'bg-purple-500', text: 'text-white' },
  { color: '#EC4899', label: 'गुलाबी (Pink)', bg: 'bg-pink-500', text: 'text-white' },
  { color: '#10B981', label: 'पन्ना (Emerald)', bg: 'bg-emerald-500', text: 'text-white' },
];

export const FOOTER_BG_PRIMARY_PRESETS = [
  { color: '#FFFFFF', name: 'White', nameHi: 'सफ़ेद (डिफ़ॉल्ट)', border: 'border-neutral-300' },
  { color: '#EDEDED', name: 'Light Gray', nameHi: 'हल्का ग्रे', border: 'border-neutral-300' },
  { color: '#FFF1D6', name: 'Cream', nameHi: 'क्रीम', border: 'border-amber-200' },
  { color: '#D9F0FF', name: 'Sky Blue', nameHi: 'स्काई ब्लू', border: 'border-sky-300' },
  { color: '#DDF5E3', name: 'Mint Green', nameHi: 'मिंट ग्रीन', border: 'border-emerald-300' },
];

export const LOCATION_BG_PRESETS = FOOTER_BG_PRIMARY_PRESETS;

export const FOOTER_BG_SECONDARY_PRESETS = [
  { color: '#FFF200', name: 'Bright Yellow', nameHi: 'ब्राइट यलो', border: 'border-yellow-400' },
  { color: '#FFE1EC', name: 'Light Pink', nameHi: 'हल्का गुलाबी', border: 'border-pink-300' },
  { color: '#E8E0FF', name: 'Light Lavender', nameHi: 'लैवेंडर', border: 'border-purple-300' },
  { color: '#FFE3C2', name: 'Peach', nameHi: 'पीच', border: 'border-orange-200' },
  { color: '#D8F3F0', name: 'Aqua', nameHi: 'एक्वा', border: 'border-teal-200' },
  { color: '#FFF4B8', name: 'Pale Yellow', nameHi: 'पेल यलो', border: 'border-yellow-200' },
  { color: '#F5E6D3', name: 'Beige', nameHi: 'बेज', border: 'border-amber-200' },
  { color: '#E1E8F5', name: 'Light Steel Blue', nameHi: 'स्टील ब्लू', border: 'border-slate-300' },
  { color: '#E8E8C9', name: 'Light Olive', nameHi: 'ऑलिव', border: 'border-lime-200' },
];

export const FOOTER_BG_PRESETS = [
  ...FOOTER_BG_PRIMARY_PRESETS.map((p) => ({ color: p.color, label: `${p.nameHi} (${p.name})`, border: p.border })),
  ...FOOTER_BG_SECONDARY_PRESETS.map((p) => ({ color: p.color, label: `${p.nameHi} (${p.name})`, border: p.border })),
];

export const ALL_FOOTER_BG_PALETTE = [
  ...FOOTER_BG_PRIMARY_PRESETS,
  ...FOOTER_BG_SECONDARY_PRESETS,
];

export const FOOTER_TEXT_COLOR_PRESETS = [
  { color: '#000000', name: 'Black', nameHi: 'काला (डिफ़ॉल्ट)' },
  { color: '#333333', name: 'Dark Gray', nameHi: 'डार्क ग्रे' },
  { color: '#FFFFFF', name: 'White', nameHi: 'सफ़ेद' },
  { color: '#17365D', name: 'Dark Blue', nameHi: 'डार्क ब्लू' },
  { color: '#176B3A', name: 'Dark Green', nameHi: 'डार्क ग्रीन' },
  { color: '#8B1E1E', name: 'Dark Red', nameHi: 'डार्क रेड' },
  { color: '#5B2C83', name: 'Dark Purple', nameHi: 'डार्क पर्पल' },
];

interface CardEditorProps {
  card: NewsCardData;
  onChange: (updated: Partial<NewsCardData>) => void;
  onOpenAIAnalyze: () => void;
  onOpenCommandModal: (initialTab?: 'link' | 'command') => void;
  onOpenCaptionModal: () => void;
  onResetAI?: () => void;
  onDownload?: () => void;
  downloading?: boolean;
  activeStep?: number;
  onStepChange?: (step: number) => void;
  currentUser?: ReporterUser | null;
  mobileViewMode?: 'steps' | 'all';
  onToggleMobileViewMode?: (mode: 'steps' | 'all') => void;
  onOpenCloudSettings?: () => void;
  onLogout?: () => void;
  autoFillNews?: AutoFillNewsData | null;
  isMobileLayout?: boolean;
}

const handleThumbnailImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
  const target = e.currentTarget;
  const currentSrc = target.src;
  if (currentSrc.includes('/api/proxy-image') && currentSrc.includes('url=')) {
    try {
      const u = new URL(currentSrc, window.location.href);
      const originalUrl = u.searchParams.get('url');
      if (originalUrl && originalUrl !== currentSrc) {
        target.src = originalUrl;
        return;
      }
    } catch {}
  }
  target.onerror = null;
  target.src = '/assets/preview_placeholder.jpg';
};

export const CardEditor: React.FC<CardEditorProps> = ({
  card,
  onChange,
  onOpenAIAnalyze,
  onOpenCommandModal,
  onOpenCaptionModal,
  onResetAI,
  onDownload,
  downloading,
  activeStep: propActiveStep,
  onStepChange,
  currentUser,
  mobileViewMode: propMobileViewMode,
  onToggleMobileViewMode,
  onOpenCloudSettings,
  onLogout,
  autoFillNews,
  isMobileLayout = false,
}) => {
  const effectiveAdmin = isEffectiveAdmin(currentUser);
  const effectiveTier = getEffectiveUserTier(currentUser);
  const isAdmin = effectiveAdmin;
  const isProfileLocked = !effectiveAdmin && isChannelProfileLocked(currentUser);
  const canToggleMasterBranding = isEffectiveSuperAdmin(currentUser) || effectiveTier === 'professional' || effectiveTier === 'ultra';
  const canChangeLogo = isEffectiveSuperAdmin(currentUser) || effectiveTier === 'professional' || effectiveTier === 'ultra' || effectiveTier === 'advanced';
  const canUseCustomHF = canToggleMasterBranding;
  const canUploadCustomFont = canUserUploadCustomFont(effectiveTier, effectiveAdmin);

  const isBasicUser = !effectiveAdmin && (!effectiveTier || effectiveTier === 'basic');

  // All available headline fonts: all 15 built-in fonts + any custom uploaded fonts (all users see all fonts)
  const allHeadlineFontChoices = React.useMemo(() => {
    const customFonts = getCustomUploadedFonts().map((cf) => ({
      id: cf.name,
      label: `${cf.name} (कस्टम फ़ॉन्ट)`,
      minTier: 'VIP DESK' as const,
      badge: 'कस्टम',
      isCustom: true,
    }));
    return [...HEADLINE_FONTS, ...customFonts];
  }, []);

  // Determine current active selected font (for basic user: strictly 'Hind' if current is not allowed)
  const currentActiveFont = React.useMemo(() => {
    if (isBasicUser) {
      if (!card.headlineFontFamily || !isFontAllowedForTier(card.headlineFontFamily, effectiveTier, effectiveAdmin)) {
        return 'Hind';
      }
    }
    return card.headlineFontFamily || (isBasicUser ? 'Hind' : 'Baloo 2');
  }, [card.headlineFontFamily, isBasicUser, effectiveTier, effectiveAdmin]);

  // Backward compatibility alias so any other reference continues working seamlessly
  const packageHeadlineFonts = allHeadlineFontChoices;

  // Auto-enforce 'Hind' for basic users if card has an unavailable font
  React.useEffect(() => {
    if (isBasicUser && card.headlineFontFamily && card.headlineFontFamily !== 'Hind') {
      onChange({ headlineFontFamily: 'Hind' });
    }
  }, [isBasicUser, card.headlineFontFamily]);

  const isMaster = isEffectiveSuperAdmin(currentUser) || currentUser?.role === 'admin' || currentUser?.role === 'master_admin';
  const [editingTestFrame, setEditingTestFrame] = React.useState<any>(null);

  const [dynamicFramesRaw, setDynamicFramesRaw] = React.useState<DynamicFrameTemplate[]>(() => getLocalDynamicFrames());
  const [bgLibraryItems, setBgLibraryItems] = React.useState<AssetLibraryItem[]>(() =>
    getDefaultAssetLibrariesFallback('suvichar_background')
  );
  const [suvicharRibbonItems, setSuvicharRibbonItems] = React.useState<AssetLibraryItem[]>(() =>
    getDefaultAssetLibrariesFallback('suvichar_callout')
  );
  const [personCutoutItems, setPersonCutoutItems] = React.useState<AssetLibraryItem[]>([]);
  const [selectedStudioPersonCat, setSelectedStudioPersonCat] = React.useState<string>('all');
  const [showPackageAssetLibrary, setShowPackageAssetLibrary] = React.useState<boolean>(() => Boolean(card.speakerName));
  const [packageAssetLibType, setPackageAssetLibType] = React.useState<'leader_cutout' | 'celebrity_cutout'>(() =>
    card.newsType === 'bollywood' ? 'celebrity_cutout' : 'leader_cutout'
  );
  React.useEffect(() => {
    fetchAssetLibraries('suvichar_background').then((items) => {
      if (Array.isArray(items) && items.length > 0) {
        const defaults = getDefaultAssetLibrariesFallback('suvichar_background');
        const merged = [...defaults.filter((d) => !items.some((it) => it.id === d.id)), ...items];
        setBgLibraryItems(merged.filter((it) => it.enabled !== false));
      }
    }).catch(() => {});
    fetchAssetLibraries('suvichar_callout').then((items) => {
      if (Array.isArray(items) && items.length > 0) {
        setSuvicharRibbonItems(items.filter((it) => it.enabled !== false));
      }
    }).catch(() => {});
    Promise.all([
      fetchAssetLibraries('leader_cutout').catch(() => []),
      fetchAssetLibraries('celebrity_cutout').catch(() => []),
    ]).then(([leaders, celebs]) => {
      const merged = [
        ...(Array.isArray(leaders) ? leaders : []),
        ...(Array.isArray(celebs) ? celebs : []),
      ].filter((it) => it.enabled !== false);
      setPersonCutoutItems(merged);
    }).catch(() => {});
  }, []);
  const currentDynamicFrame = React.useMemo(() => {
    const raw = card.customDynamicFrame ||
      getDynamicFrameById(card.frameDesign || '') ||
      dynamicFramesRaw.find((d) => d.id === card.frameDesign || d.name === card.frameDesign) ||
      null;
    return raw ? normalizeDynamicFrame(raw) : null;
  }, [card.customDynamicFrame, card.frameDesign, dynamicFramesRaw]);

  const frameHasSubheadline = React.useMemo(() => {
    if (!currentDynamicFrame) return true;
    return Boolean(
      currentDynamicFrame.statementOptions?.subheadlineRect ||
      currentDynamicFrame.layers?.some((l) => l.id === 'layer_subheadline' && l.visible !== false)
    );
  }, [currentDynamicFrame]);

  const getBgAutoContrastPatch = (bg?: { name?: string; url?: string; color?: string; theme?: string; bgTheme?: string }) => {
    if (!bg) {
      return {
        statementBackgroundColor: undefined,
        statementBackgroundImageUrl: undefined,
        headlineTextColor: '#FFFFFF',
        textColor: '#FFFFFF',
        highlightColor: '#FFE600',
      };
    }
    const explicitTheme = bg.bgTheme || bg.theme;
    const isLight =
      explicitTheme === 'light'
        ? true
        : explicitTheme === 'dark'
          ? false
          : /light|white|cream|mint|silver|ivory|beige|pastel|yellow|#fff|#f1f5f9|#fef3c7|#f4ece1|#fff8eb|#f8fafc|#faf5ff|#ecfdf5|सफेद|क्रीम|हल्का/i.test(
              `${bg.name || ''} ${bg.url || ''} ${bg.color || ''}`
            );
    return isLight
      ? { headlineTextColor: '#0F172A', textColor: '#0F172A', highlightColor: '#DC2626' }
      : { headlineTextColor: '#FFFFFF', textColor: '#FFFFFF', highlightColor: '#FFE600' };
  };

  const isFrameLogoSwapEnabled = Boolean(
    currentDynamicFrame?.headerConfig?.allowLogoPositionSwitch ||
    currentDynamicFrame?.videoConfig?.allowLogoPositionSwitch
  );
  const isTierAllowedForLogoSwap = Boolean(
    effectiveAdmin ||
    effectiveTier === 'advanced' ||
    effectiveTier === 'professional' ||
    effectiveTier === 'ultra'
  );
  const canSwapLogoLocationPhoto = isFrameLogoSwapEnabled && isTierAllowedForLogoSwap;
  const logoSwapLockHintPhoto = !isTierAllowedForLogoSwap
    ? '🔒 Advance / Pro / VIP Desk प्लान के लिए उपलब्ध'
    : !isFrameLogoSwapEnabled
      ? '🔒 इस फ्रेम पर मास्टर एडमिन द्वारा लोगो स्विचर सक्षम नहीं है'
      : 'इस फ्रेम में लोगो और लोकेशन बॉक्स की जगह आपस में बदलें।';

  React.useEffect(() => {
    if (!canSwapLogoLocationPhoto && card.swapLogoAndLocation) {
      updateField('swapLogoAndLocation', false);
    }
  }, [canSwapLogoLocationPhoto, card.swapLogoAndLocation, card.frameDesign]);
  const [currentFrameOptions, setCurrentFrameOptions] = React.useState<FrameOption[]>(() => {
    return buildUnifiedFrameOptions(getLocalDynamicFrames(), isEffectiveAdmin(currentUser?.email || currentUser?.username), isMaster);
  });

  React.useEffect(() => {
    let isMounted = true;
    const refreshOptions = async () => {
      let dfs = getLocalDynamicFrames();
      try {
        const fromApi = await fetchDynamicFramesFromApi();
        if (fromApi && fromApi.length > 0) {
          dfs = fromApi;
        }
      } catch {}
      if (isMounted) {
        setDynamicFramesRaw(dfs);
        setCurrentFrameOptions(buildUnifiedFrameOptions(dfs, isEffectiveAdmin(currentUser?.email || currentUser?.username), isMaster));
        if (card.frameDesign && !card.customDynamicFrame) {
          const match = dfs.find((d) => d.id === card.frameDesign || d.name === card.frameDesign) || getDynamicFrameById(card.frameDesign);
          if (match) {
            const extra: any = { customDynamicFrame: normalizeDynamicFrame(match) };
            if (match.headerConfig?.locationTextColor && !card.locationTextColor) extra.locationTextColor = match.headerConfig.locationTextColor;
            if (match.headerConfig?.locationBgColor && !card.locationBgColor) extra.locationBgColor = match.headerConfig.locationBgColor;
            if (match.headerConfig?.showLocation !== undefined && card.showLocation === undefined) extra.showLocation = match.headerConfig.showLocation !== false;
            if (match.fullStoryCalloutConfig?.enabled && !card.showCallout) {
              extra.showCallout = true;
              if (match.fullStoryCalloutConfig.text) extra.calloutTag = match.fullStoryCalloutConfig.text;
            }
            onChange(extra);
          }
        }
      }
    };

    refreshOptions();

    const handlePlansUpdated = () => {
      refreshOptions();
    };
    window.addEventListener('template_plans_updated', handlePlansUpdated);
    window.addEventListener('ai_news_dynamic_frames_updated', handlePlansUpdated);
    window.addEventListener('dynamic_frames_updated', handlePlansUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener('template_plans_updated', handlePlansUpdated);
      window.removeEventListener('ai_news_dynamic_frames_updated', handlePlansUpdated);
      window.removeEventListener('dynamic_frames_updated', handlePlansUpdated);
    };
  }, []);

  const allowedFrameOptions = isAdmin
    ? currentFrameOptions
    : currentFrameOptions.filter((f) => (REPORTER_ALLOWED_FRAMES as readonly string[]).includes(f.id));

  // Saved custom ribbons for Super Breaking layout
  const [savedRibbons, setSavedRibbons] = React.useState<RibbonPreset[]>(() => loadSavedCustomRibbons());
  const [newRibbonName, setNewRibbonName] = React.useState<string>('');

  // Per-template footer selection state
  const [selectedFooterDesignTab, setSelectedFooterDesignTab] = React.useState<FrameDesign>(
    card.frameDesign || 'graphic_001'
  );

  React.useEffect(() => {
    if (card.frameDesign) {
      setSelectedFooterDesignTab(card.frameDesign);
    }
  }, [card.frameDesign]);

  // Master Branding custom frames sub-mode and saved catalog state
  const [customBrandingSubTab, setCustomBrandingSubTab] = React.useState<'hf' | 'full'>('hf');
  const [savedCustomFramesList, setSavedCustomFramesList] = React.useState<CustomFrameItem[]>(() =>
    getCustomFrames(currentUser?.email || currentUser?.username)
  );
  const [libraryFooters, setLibraryFooters] = React.useState<any[]>([]);
  const [libraryCallouts, setLibraryCallouts] = React.useState<any[]>(() => {
    return getDefaultAssetLibrariesFallback('callout_png') || [];
  });
  const [libraryLocationBadges, setLibraryLocationBadges] = React.useState<any[]>(() => {
    return getDefaultAssetLibrariesFallback('location_badge') || [];
  });
  const [footerCategoryFilter, setFooterCategoryFilter] = React.useState<string>('all');
  const [calloutCategoryFilter, setCalloutCategoryFilter] = React.useState<string>('all');
  // Custom Footer Library is OFF by default for ALL tiers and strictly toggleable ONLY by Pro, VIP Desk, or Master Admin
  const [customFooterLibraryEnabled, setCustomFooterLibraryEnabled] = React.useState<boolean>(false);
  const canUseCustomFooterLibrary = Boolean(
    effectiveAdmin ||
      effectiveTier === 'professional' ||
      effectiveTier === 'ultra' ||
      effectiveTier === 'pro' ||
      effectiveTier === 'vip' ||
      effectiveTier === 'vip desk'
  );

  // Enforce Custom Footer OFF for Basic/Advanced plans and prevent unwanted auto-activation unless opted-in
  React.useEffect(() => {
    if (!canUseCustomFooterLibrary) {
      if (customFooterLibraryEnabled) setCustomFooterLibraryEnabled(false);
      if (card.selectedCustomFooterId || card.customFooterConfig) {
        onChange({
          selectedCustomFooterId: undefined,
          customFooterConfig: undefined,
          customFooterPng: undefined,
        });
      }
    }
  }, [canUseCustomFooterLibrary, customFooterLibraryEnabled, card.selectedCustomFooterId, card.customFooterConfig]);

  // Auto-select custom footer if dynamic frame specifies customFooterId
  React.useEffect(() => {
    const activeDf = currentDynamicFrame || getDynamicFrameById(card.frameDesign || '');
    if (!activeDf) return;

    const updates: Partial<NewsCardData> = {};

    // Section 4: Footer Background and Text Color inheritance from Master Admin frame branding
    const dfFooterBg = (activeDf as any).footerBrandingConfig?.footerBgColor || activeDf.footerConfig?.footerBgColor || (activeDf.footerConfig as any)?.primaryFooterBg || (activeDf.footerConfig as any)?.primaryFooterColor;
    const dfFooterText = (activeDf as any).footerBrandingConfig?.footerTextColor || activeDf.footerConfig?.footerTextColor;
    const bannedList: string[] = Array.from(
      new Set(
        [
          activeDf.footerConfig?.bannedFooterColor,
          (activeDf as any)?.bannedFooterColor,
          ...(Array.isArray(activeDf.footerConfig?.bannedFooterColors) ? activeDf.footerConfig.bannedFooterColors : []),
          ...(Array.isArray((activeDf as any)?.bannedFooterColors) ? (activeDf as any).bannedFooterColors : []),
        ]
          .filter(Boolean)
          .map((c: any) => String(c).trim().toUpperCase())
      )
    );
    const isColorInBanned = (c?: string) => Boolean(c && bannedList.includes(c.trim().toUpperCase()));

    if (dfFooterBg) {
      if (isColorInBanned(dfFooterBg)) {
        const firstAllowed = ALL_FOOTER_BG_PALETTE.find((p) => !isColorInBanned(p.color))?.color || '#FACC15';
        updates.footerBgColor = !isColorInBanned(activeDf.footerConfig?.primaryFooterColor) ? (activeDf.footerConfig?.primaryFooterColor || firstAllowed) : firstAllowed;
      } else {
        updates.footerBgColor = dfFooterBg;
      }
    } else if (isColorInBanned(card.footerBgColor || '#FFFFFF')) {
      const firstAllowed = ALL_FOOTER_BG_PALETTE.find((p) => !isColorInBanned(p.color))?.color || '#FACC15';
      updates.footerBgColor = !isColorInBanned(activeDf.footerConfig?.primaryFooterColor) ? (activeDf.footerConfig?.primaryFooterColor || firstAllowed) : firstAllowed;
    }

    if (dfFooterText) {
      updates.footerTextColor = dfFooterText;
    }

    // Priority 6 & 7: Story Callout and Location Badge default state from Master Admin
    const defaultCalloutId = activeDf.calloutAssetId || activeDf.fullStoryCalloutConfig?.calloutAssetId || 'callout_story_live_update';
    if (!card.selectedCalloutId && defaultCalloutId) {
      updates.selectedCalloutId = defaultCalloutId;
    }
    const defaultCalloutAsset = activeDf.fullStoryCalloutConfig?.manualCalloutAsset || (activeDf.fullStoryCalloutConfig as any)?.calloutAssetUrl || activeDf.calloutAssetUrl || getAssetLibraryItemById(defaultCalloutId)?.url;
    if (!card.customCalloutAssetUrl && defaultCalloutAsset) {
      updates.customCalloutAssetUrl = defaultCalloutAsset;
    }
    if (activeDf.fullStoryCalloutConfig?.enabled || activeDf.ribbonConfig?.enabled || activeDf.calloutAssetId || defaultCalloutAsset) {
      updates.showCallout = true;
      if (activeDf.ribbonConfig?.enabled) {
        updates.showBreakingRibbon = true;
      }
      if (activeDf.fullStoryCalloutConfig?.text && (!card.calloutTag || card.calloutTag.includes('नीचे'))) {
        updates.calloutTag = activeDf.fullStoryCalloutConfig.text.replace(/\s*नीचे(?=\s|$)/g, '').trim() || 'पूरी खबर डिस्क्रिप्शन में पढ़ें';
      }
    }

    const rawDefLocId = activeDf.locationBadgeAssetId || activeDf.headerConfig?.locationBadgeAssetId || 'loc_style_vintage_stamp';
    const defaultLocationBadgeId = rawDefLocId === 'loc_style_split_duotone' ? 'loc_style_dual_tone_split' : rawDefLocId;
    if (!card.selectedLocationBadgeId && defaultLocationBadgeId) {
      updates.selectedLocationBadgeId = defaultLocationBadgeId;
    }
    const rawDefaultLocationAsset = activeDf.headerConfig?.manualLocationAsset || (activeDf.headerConfig as any)?.locationBadgeAssetUrl || (activeDf.headerConfig as any)?.locationBadgeUrl;
    const isLegacyDotLocAsset = typeof rawDefaultLocationAsset === 'string' && rawDefaultLocationAsset.startsWith('data:image/svg+xml') && !/<path[^>]*d=['"][^'"]*C/i.test(rawDefaultLocationAsset);
    const defaultLocationAsset = (rawDefaultLocationAsset && !isLegacyDotLocAsset)
      ? rawDefaultLocationAsset
      : getAssetLibraryItemById(defaultLocationBadgeId)?.url;
    if (!card.customLocationBadgeUrl && defaultLocationAsset) {
      updates.customLocationBadgeUrl = defaultLocationAsset;
    }

    if (activeDf.footerConfig?.footerWidthPct && !card.footerWidthPct) {
      updates.footerWidthPct = activeDf.footerConfig.footerWidthPct;
    }

    // Bug J: Built-in custom footer auto-selection ONLY when explicitly permitted & enabled by Pro/VIP/Admin
    if (
      canUseCustomFooterLibrary &&
      customFooterLibraryEnabled &&
      activeDf.customFooterId &&
      !card.selectedCustomFooterId &&
      libraryFooters.length > 0
    ) {
      const matchingFooter = libraryFooters.find((lf) => lf.id === activeDf.customFooterId);
      if (matchingFooter) {
        updates.selectedCustomFooterId = matchingFooter.id;
        updates.customFooterConfig = matchingFooter.footerConfig;
        updates.customFooterPng = matchingFooter.assetUrl || matchingFooter.url || undefined;
        if (matchingFooter.footerConfig?.footerBgColor) updates.footerBgColor = matchingFooter.footerConfig.footerBgColor;
        if (matchingFooter.footerConfig?.footerTextColor) updates.footerTextColor = matchingFooter.footerConfig.footerTextColor;
      }
    }

    if (Object.keys(updates).length > 0) {
      onChange(updates);
    }
  }, [card.frameDesign, libraryFooters]);

  React.useEffect(() => {
    fetch(`/api/asset-libraries?type=custom_footer`, {
      headers: {
        ...(currentUser?.token ? { Authorization: `Bearer ${currentUser.token}` } : {})
      }
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.items)) {
          const valid = d.items.filter((item: any) => item.enabled !== false);
          setLibraryFooters(valid);
        }
      })
      .catch(() => {});

    fetch(`/api/asset-libraries?type=callout_png`, {
      headers: {
        ...(currentUser?.token ? { Authorization: `Bearer ${currentUser.token}` } : {})
      }
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.items)) {
          const fallbackItems = getDefaultAssetLibrariesFallback('callout_png');
          const apiItems = d.items.filter((it: any) => it.enabled !== false);
          const apiIds = new Set(apiItems.map((it: any) => it.id));
          setLibraryCallouts([...apiItems, ...fallbackItems.filter((fb: any) => !apiIds.has(fb.id))]);
        }
      })
      .catch(() => {});

    fetch(`/api/asset-libraries?type=location_badge`, {
      headers: {
        ...(currentUser?.token ? { Authorization: `Bearer ${currentUser.token}` } : {})
      }
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.items)) {
          const fallbackBadges = getDefaultAssetLibrariesFallback('location_badge');
          const apiBadges = d.items.filter((it: any) => it.enabled !== false);
          const apiIds = new Set(apiBadges.map((it: any) => it.id));
          setLibraryLocationBadges([...apiBadges, ...fallbackBadges.filter((fb: any) => !apiIds.has(fb.id))]);
        }
      })
      .catch(() => {});
  }, [currentUser?.token]);

  React.useEffect(() => {
    const handleFramesUpdated = () => {
      setSavedCustomFramesList(getCustomFrames(currentUser?.email || currentUser?.username));
    };
    window.addEventListener('ai_news_custom_frames_updated', handleFramesUpdated);
    return () => window.removeEventListener('ai_news_custom_frames_updated', handleFramesUpdated);
  }, [currentUser]);

  // Mobile active step navigation (1 to 6)
  const [internalActiveStep, setInternalActiveStep] = React.useState<number>(1);
  const activeStep = propActiveStep !== undefined ? propActiveStep : internalActiveStep;
  const setActiveStep = onStepChange || setInternalActiveStep;
  const [internalMobileViewMode, setInternalMobileViewMode] = React.useState<'steps' | 'all'>('steps');
  const mobileViewMode = propMobileViewMode !== undefined ? propMobileViewMode : internalMobileViewMode;
  const setMobileViewMode = onToggleMobileViewMode || setInternalMobileViewMode;
  const [selectedFrameCategory, setSelectedFrameCategory] = React.useState<string>('Custom Frame');
  const [expandedTemplateCat, setExpandedTemplateCat] = React.useState<string>('');

  // Core Rule: When a dedicated news mode item or dedicated dynamic frame is opened, auto-select its dedicated frame category tab (and lock Step 1 for Bayanbazi)
  React.useEffect(() => {
    const modeCategoryMap: Record<string, string> = {
      bayanbazi: 'बयानबाज़ी फ्रेम',
      text_breaking: 'Text Breaking Frame',
      package_frame: 'Package Frame',
      special_frame: 'Special Frame',
      suvichar: 'Suvichar',
      health: 'Health',
      bollywood: 'Bollywood',
    };
    const dfCat = currentDynamicFrame?.newsFrameCategory || (
      currentDynamicFrame?.isStatementFrame ? 'bayanbazi'
        : currentDynamicFrame?.designCategory === 'Special Frames' || currentDynamicFrame?.designCategory === 'Special Frame' ? 'special_frame'
        : currentDynamicFrame?.designCategory === 'Package Frames' || currentDynamicFrame?.designCategory === 'Package Frame' ? 'package_frame'
        : currentDynamicFrame?.designCategory === 'Text Breaking' ? 'text_breaking'
        : undefined
    );
    const targetCategory = (card.newsType && modeCategoryMap[card.newsType]) || (dfCat && modeCategoryMap[dfCat]);
    if (targetCategory) {
      setSelectedFrameCategory(targetCategory);
    }
    if (dfCat === 'text_breaking' && card.newsType !== 'text_breaking') {
      onChange({ newsType: 'text_breaking' });
    }
    if (card.newsType === 'bayanbazi' && activeStep === 1) {
      setActiveStep(2);
    }
  }, [card.newsType, activeStep, currentDynamicFrame?.id, currentDynamicFrame?.newsFrameCategory, currentDynamicFrame?.designCategory, currentDynamicFrame?.isStatementFrame]);
  const [favoriteFrameIds, setFavoriteFrameIds] = React.useState<string[]>(() => {
    try {
      const storageKey = `ai_news_user_favorites_${currentUser?.email || 'guest'}`;
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleFavoriteFrame = (frameId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteFrameIds((prev) => {
      const next = prev.includes(frameId) ? prev.filter((id) => id !== frameId) : [...prev, frameId];
      try {
        const storageKey = `ai_news_user_favorites_${currentUser?.email || 'guest'}`;
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch (err) {
        console.warn('Failed to save favorites:', err);
      }
      return next;
    });
  };
  const [unlockedFrameIds, setUnlockedFrameIds] = React.useState<string[]>([]);
  const [isUnlockingFrame, setIsUnlockingFrame] = React.useState<string | null>(null);
  const [showSearchHelper, setShowSearchHelper] = React.useState<boolean>(false);

  // Fetch active daily frame unlocks for the current user
  const fetchUnlockedFrames = React.useCallback(async () => {
    if (!currentUser?.email) return;
    try {
      const res = await fetch(`/api/wallet/frame-unlocks?email=${encodeURIComponent(currentUser.email)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.unlockedFrameIds)) {
          setUnlockedFrameIds(data.unlockedFrameIds);
          window.dispatchEvent(new CustomEvent('ai_news_frame_unlocks_updated', { detail: data.unlockedFrameIds }));
        }
      }
    } catch (err) {
      console.error('Failed to fetch frame unlocks:', err);
    }
  }, [currentUser?.email]);

  React.useEffect(() => {
    fetchUnlockedFrames();
  }, [fetchUnlockedFrames]);

  const handleCoinUnlock = (frameId: string, coinPrice: number) => {
    if (!currentUser?.email) {
      alert('कृपया पहले लॉगिन करें।');
      return;
    }
    showAppConfirm({
      title: 'फ्रेम अनलॉक करें',
      message: `क्या आप ${coinPrice} सिक्कों का उपयोग करके इस फ्रेम को आज के लिए अनलॉक करना चाहते हैं?`,
      confirmText: 'हाँ, अनलॉक करें',
      cancelText: 'रद्द करें',
      onConfirm: async () => {
        try {
          setIsUnlockingFrame(frameId);
          const res = await fetch(getApiUrl('/api/wallet/unlock-frame'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentUser.email, frameId }),
          });
          const data = await res.json();
          if (!res.ok) {
            alert(data.error || 'सिक्का अनलॉक विफल रहा। कृपया पर्याप्त सिक्के जांचें।');
            return;
          }
          setUnlockedFrameIds((prev) => {
            const next = [...prev, frameId];
            window.dispatchEvent(new CustomEvent('ai_news_frame_unlocks_updated', { detail: next }));
            return next;
          });
          onChange({ frameDesign: frameId as any });
          alert('फ्रेम सफलतापूर्वक आज के लिए अनलॉक हो गई है!');
        } catch (err: any) {
          alert(err.message || 'अनलॉक में समस्या आई।');
        } finally {
          setIsUnlockingFrame(null);
        }
      },
    });
  };

  // 8 Frame Categories for Step 1
  
  const getCategoryLabelHi = (catName: string) => {
    const map: Record<string, string> = {
      'My Frames': 'माई फ्रेम्स',
      'Custom Frame': 'माई फ्रेम्स',
      'Regular Frame': 'रेगुलर फ्रेम',
      'Package Frame': 'पैकेज फ्रेम',
      'Super Breaking': 'सुपर ब्रेकिंग',
      'Super Breaking Frame': 'सुपर ब्रेकिंग',
      'Text Breaking': 'टेक्स्ट ब्रेकिंग',
      'Text Breaking Frame': 'टेक्स्ट ब्रेकिंग',
      'बयानबाजी': 'बयानबाजी',
      'बयानबाज़ी फ्रेम': 'बयानबाज़ी',
      'Suvichar': 'सुविचार',
      'Health': 'हेल्थ',
      'Bollywood': 'एंटरटेनमेंट',
      'Special Frame': 'स्पेशल फ्रेम',
      'Special Frames': 'स्पेशल फ्रेम',
      'Bonus Frame': 'बोनस फ्रेम',
    };
    return map[catName] || catName;
  };

  const frameCategoryItems = React.useMemo(() => {
    const categoriesInOrder = [
      'Custom Frame',
      ...FRAME_CATEGORIES.filter((c) => (c as string) !== 'TEST_FRAMES' && (c as string) !== 'Custom Frame')
    ];
    const list = categoriesInOrder.map((catName) => {
      const normCatName = normalizeToCanonicalCategory(catName);
      if (catName === 'Custom Frame') {
        const savedCount = savedCustomFramesList.length;
        const favCount = favoriteFrameIds.length;
        const customDynamicCount = currentFrameOptions.filter((f) => {
          const cfg = getTemplateConfig(f.id);
          if (!cfg.isActive) return false;
          const isTestOrSample = (f as any).isSampleTestTemplate || (f as any).isSample || f.name === '11111' || f.name === '2222' || f.id === 'df_test_11111' || f.id === 'df_test_2222' || f.id === 'df_sample_11111' || f.id === 'df_sample_2222' || f.categoryLabel === 'TEST_FRAMES' || f.categoryLabel === 'Custom Frames' || f.categoryLabel === 'Custom Frame';
          if (isTestOrSample) return false;
          const c = normalizeToCanonicalCategory(cfg.category || f.categoryLabel || 'Regular Frame');
          return c === 'Custom Frames';
        }).length;
        return { id: catName, label: 'My Frames', badge: `${savedCount + customDynamicCount + favCount + 1}` };
      }
      const count = currentFrameOptions.filter((f) => {
        const cfg = getTemplateConfig(f.id);
        if (!cfg.isActive) return false;
        const isTestOrSample = (f as any).isSampleTestTemplate || (f as any).isSample || f.name === '11111' || f.name === '2222' || f.id === 'df_test_11111' || f.id === 'df_test_2222' || f.id === 'df_sample_11111' || f.id === 'df_sample_2222' || f.categoryLabel === 'TEST_FRAMES';
        if (isTestOrSample) return false;
        const c = normalizeToCanonicalCategory(cfg.category || f.categoryLabel || 'Regular Frame');
        return c === normCatName;
      }).length;
      return { id: catName, label: catName, badge: `${count}` };
    });

    if (isMaster || isAdmin) {
      const testCount = currentFrameOptions.filter((f) => f.categoryLabel === 'TEST_FRAMES' || (f as any).isTestFrame).length;
      list.unshift({ id: 'TEST_FRAMES', label: 'TEST_FRAMES', badge: `${testCount}` });
    }
    return list;
  }, [currentFrameOptions, savedCustomFramesList, favoriteFrameIds, isMaster, isAdmin]);

  // Load Custom Header & Footer for eligible user or admin assignment
  React.useEffect(() => {
    const cleanEmail = currentUser?.email?.toLowerCase().trim();
    const assigned = getAssignedCustomHeaderFooter(cleanEmail);
    let userHF = assigned;
    if (!userHF && cleanEmail && canUseCustomHF) {
      try {
        const saved = localStorage.getItem(`user_custom_hf_${cleanEmail}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.active && (parsed.headerUrl || parsed.footerUrl)) {
            userHF = parsed;
          }
        }
      } catch {}
    }

    if (userHF && userHF.active) {
      const updates: Partial<NewsCardData> = {};
      const allDesigns: FrameDesign[] = [
        'graphic_001', 'graphic_002', 'graphic_003', 'graphic_004',
        'jacket-original', 'jacket-breaking-red', 'jacket-text-breaking',
        'jacket-investigation', 'jacket-quote', 'jacket-morning', 'custom-png',
      ];
      if (userHF.headerUrl && !card.customHeaderPng) {
        updates.customHeaderPng = userHF.headerUrl;
        const h: any = { ...(card.headersByDesign || {}) };
        allDesigns.forEach((d) => {
          if (!h[d]) h[d] = userHF!.headerUrl;
        });
        updates.headersByDesign = h;
      }
      if (userHF.footerUrl && !card.customFooterPng) {
        updates.customFooterPng = userHF.footerUrl;
        const f: any = { ...(card.footersByDesign || {}) };
        allDesigns.forEach((d) => {
          if (!f[d]) f[d] = userHF!.footerUrl;
        });
        updates.footersByDesign = f;
      }
      if (userHF.singleFrameUrl) {
        setSavedCustomFramesList((prev) => {
          if (prev.some((f) => f.assetUrl === userHF!.singleFrameUrl)) return prev;
          return [
            {
              id: `cf_assigned_${cleanEmail || 'user'}`,
              userId: cleanEmail || 'general',
              name: `असाइन किया गया ${userHF!.singleFrameAspectRatio || '4:5'} कस्टम फ्रेम`,
              assetUrl: userHF!.singleFrameUrl!,
              aspectRatio: userHF!.singleFrameAspectRatio || '4:5',
              frameType:
                userHF!.singleFrameAspectRatio === '1:1'
                  ? 'full_1_1'
                  : userHF!.singleFrameAspectRatio === '9:16'
                  ? 'full_9_16'
                  : 'full_4_5',
              createdAt: Date.now(),
            },
            ...prev,
          ];
        });
      }
      if (Object.keys(updates).length > 0) {
        onChange(updates);
      }
    }
  }, [currentUser?.email, canUseCustomHF]);

  const activeFrameDesignId = card.frameDesign || 'graphic_001';
  const isCurrentFrameEligible =
    effectiveAdmin ||
    isTemplateAvailableForUserPlan(activeFrameDesignId, effectiveTier, effectiveAdmin) ||
    unlockedFrameIds.includes(activeFrameDesignId);

  const handleGoToStep = (newStep: number, targetId?: string) => {
    if (newStep > 2 && !isCurrentFrameEligible) {
      if ((window as any).showAppToast) {
        (window as any).showAppToast('🔒 यह फ्रेम केवल प्रीव्यू के लिए है! आगे बढ़ने के लिए अपने पैकेज का फ्रेम चुनें या इसे अनलॉक करें।');
      }
      setActiveStep(2);
      scrollToStepById('step-frame');
      return;
    }
    setActiveStep(newStep);
    const stepMap: Record<number, string> = {
      1: 'step-ai',
      2: 'step-frame',
      3: 'step-headline',
      4: 'step-photo',
      5: 'step-location',
      6: 'step-header-footer',
      7: 'step-download',
    };
    const id = targetId || stepMap[newStep];
    if (id) {
      scrollToStepById(id);
    }
  };

  const [isPreviewModalOpen, setIsPreviewModalOpen] = React.useState<boolean>(false);
  const [captionCopied, setCaptionCopied] = React.useState<boolean>(false);
  const [step7CaptionStyle, setStep7CaptionStyle] = React.useState<'detailed' | 'bullet' | 'short'>('detailed');
  const [step7CaptionText, setStep7CaptionText] = React.useState<string>('');

  const computeCaptionForStyle = React.useCallback(
    (style: 'detailed' | 'bullet' | 'short') => {
      try {
        const cleanHeadline = (card.headline || '').replace(/\[\/?yellow\]/g, '').trim();
        let newsStory = '';
        if (card.summary && card.summary.trim()) {
          let rawSummary = stripAllUrlsAndHyperlinks(card.summary.trim());
          const tagMatch = rawSummary.match(/(#[a-zA-Z0-9_\u0900-\u097F]+\s*)+$/);
          let existingTags = '';
          if (tagMatch) {
            existingTags = tagMatch[0].trim();
            rawSummary = rawSummary.substring(0, tagMatch.index).trim();
          }
          newsStory = rawSummary || cleanHeadline || 'मुख्य समाचार';
          const tagsToUse = buildHashtags(card.location, existingTags, card);
          const combined = tagsToUse ? `${newsStory}\n\n${tagsToUse}` : newsStory;
          const firstUserTag = getUserFirstHashtag(card);
          return cleanCaptionParagraphs(combined, style, firstUserTag.replace(/^#/, ''), card.location, cleanHeadline);
        } else {
          newsStory = cleanHeadline || 'मुख्य समाचार';
          const tagsToUse = buildHashtags(card.location, undefined, card);
          const combined = tagsToUse ? `${newsStory}\n\n${tagsToUse}` : newsStory;
          const firstUserTag = getUserFirstHashtag(card);
          return cleanCaptionParagraphs(combined, style, firstUserTag.replace(/^#/, ''), card.location, cleanHeadline);
        }
      } catch (e) {
        return card.summary || card.headline || '';
      }
    },
    [card.headline, card.summary, card.location, card.channelNameEn, card.brandName]
  );

  React.useEffect(() => {
    setStep7CaptionText(computeCaptionForStyle(step7CaptionStyle));
  }, [computeCaptionForStyle, step7CaptionStyle]);

  // 7-Step Graphic Studio Completion Progress Tracker (Part 1 & Part 8: 100% Gate)
  const editorProgress = React.useMemo(() => {
    // Step 1: Layout / Template selection
    const step1Done = Boolean(card.layout || card.aspectRatio || card.frameDesign || card.title);
    // Step 2: Headline / Content (headline entered)
    const step2Done = Boolean(card.headline && card.headline.trim().length > 0);
    // Step 3: Images uploaded/selected
    const step3Done = Boolean(
      card.images &&
      (card.images.main || card.images.secondary || card.images.top || card.images.bottom || card.images.left || card.images.right)
    );
    // Step 4: Framing / Format selection
    const step4Done = Boolean(card.aspectRatio || card.frameDesign);
    // Step 5: Badges / Callouts / Location (Location default ON)
    const step5Done = Boolean(
      (card.showLocation !== false && (card.location || '').trim().length > 0) ||
      card.newsUpdateBadge ||
      card.calloutTag ||
      card.category
    );
    // Step 6: Branding (Brand name & logo)
    const step6Done = Boolean(
      (card.brandName || '').trim() ||
      (card.channelNameHi || '').trim() ||
      (card.channelNameEn || '').trim() ||
      card.brandLogoType
    );
    // Step 7: Final Review / Caption
    const step7Done = Boolean(
      (card.summary || '').trim().length > 0 ||
      (step7CaptionText || '').trim().length > 0
    );

    const stepsStatus = [step1Done, step2Done, step3Done, step4Done, step5Done, step6Done, step7Done];
    const completedSteps = stepsStatus.filter(Boolean).length;
    const totalSteps = 7;
    const percentage = Math.round((completedSteps / totalSteps) * 100);
    const is100Percent = completedSteps === totalSteps;

    return {
      step1Done,
      step2Done,
      step3Done,
      step4Done,
      step5Done,
      step6Done,
      step7Done,
      completedSteps,
      totalSteps,
      percentage,
      is100Percent,
    };
  }, [
    card.layout,
    card.aspectRatio,
    card.frameDesign,
    card.title,
    card.headline,
    card.images,
    card.showLocation,
    card.location,
    card.newsUpdateBadge,
    card.calloutTag,
    card.category,
    card.brandName,
    card.channelNameHi,
    card.channelNameEn,
    card.brandLogoType,
    card.summary,
    step7CaptionText,
  ]);

  const handleCopyStep7Caption = () => {
    if (!editorProgress.is100Percent) {
      if ((window as any).showAppToast) {
        (window as any).showAppToast(`⚠️ कैप्शन कॉपी करने से पहले सभी 7 चरण 100% पूरे करें (वर्तमान: ${editorProgress.percentage}%)`);
      }
      return;
    }
    try {
      navigator.clipboard.writeText(step7CaptionText);
      setCaptionCopied(true);
      if ((window as any).showAppToast) {
        (window as any).showAppToast('सोशल मीडिया कैप्शन सफलतापूर्वक कॉपी हो गया! ✓');
      }
      setTimeout(() => setCaptionCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy caption:', err);
    }
  };


  React.useEffect(() => {
    const handleOpenGraphicPreview = () => {
      setIsPreviewModalOpen(true);
    };
    window.addEventListener('ai_news_open_graphic_preview', handleOpenGraphicPreview);
    return () => window.removeEventListener('ai_news_open_graphic_preview', handleOpenGraphicPreview);
  }, []);

  const handleDirectCopyCaption = () => {
    if (!editorProgress.is100Percent) {
      if ((window as any).showAppToast) {
        (window as any).showAppToast(`⚠️ कैप्शन कॉपी करने से पहले सभी 7 चरण 100% पूरे करें (वर्तमान: ${editorProgress.percentage}%)`);
      }
      return;
    }
    try {
      const cleanHeadline = (card.headline || '').replace(/\[\/?yellow\]/g, '').trim();
      let newsStory = '';
      if (card.summary && card.summary.trim()) {
        let rawSummary = stripAllUrlsAndHyperlinks(card.summary.trim());
        const tagMatch = rawSummary.match(/(#[a-zA-Z0-9_\u0900-\u097F]+\s*)+$/);
        let existingTags = '';
        if (tagMatch) {
          existingTags = tagMatch[0].trim();
          rawSummary = rawSummary.substring(0, tagMatch.index).trim();
        }
        newsStory = rawSummary || cleanHeadline || 'मुख्य समाचार';
        const tagsToUse = buildHashtags(card.location, existingTags, card);
        const combined = tagsToUse ? `${newsStory}\n\n${tagsToUse}` : newsStory;
        const firstUserTag = getUserFirstHashtag(card);
        const cleaned = cleanCaptionParagraphs(combined, 'detailed', firstUserTag.replace(/^#/, ''), card.location, cleanHeadline);
        navigator.clipboard.writeText(cleaned);
      } else {
        newsStory = cleanHeadline || 'मुख्य समाचार';
        const tagsToUse = buildHashtags(card.location, undefined, card);
        const combined = tagsToUse ? `${newsStory}\n\n${tagsToUse}` : newsStory;
        const firstUserTag = getUserFirstHashtag(card);
        const cleaned = cleanCaptionParagraphs(combined, 'detailed', firstUserTag.replace(/^#/, ''), card.location, cleanHeadline);
        navigator.clipboard.writeText(cleaned);
      }
      setCaptionCopied(true);
      setTimeout(() => setCaptionCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy caption:', err);
    }
  };

  const MOBILE_STEP_ORDER = [1, 2, 6, 4, 3, 5, 7];

  const renderMobileStepNavigation = (stepNumber: number) => {
    if (mobileViewMode !== 'steps') return null;

    // On Mobile & Tablet Layout, use the single fixed bottom step navigation strip instead of duplicate per-step bottom buttons (Part 3.11)
    if (isMobileLayout) {
      return null;
    }

    return (
      <div className="pt-3 border-t border-neutral-800 flex items-center justify-between gap-2 text-xs">
        {/* Left: पिछला चरण */}
        {stepNumber > 1 ? (
          <button
            type="button"
            onClick={() => handleGoToStep(stepNumber - 1)}
            className="flex-1 py-2 px-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold flex items-center justify-center gap-1 border border-neutral-700/80 transition-all cursor-pointer active:scale-95 text-[11px] sm:text-xs"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-neutral-400" />
            <span>पिछला चरण</span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="flex-1 py-2 px-2 rounded-xl bg-neutral-900 text-neutral-600 font-medium flex items-center justify-center gap-1 border border-neutral-800 opacity-40 cursor-not-allowed text-[11px] sm:text-xs"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-neutral-600" />
            <span>पिछला चरण</span>
          </button>
        )}

        {/* Center: ग्राफिक प्रीव्यू देखें */}
        <button
          type="button"
          onClick={() => setIsPreviewModalOpen(true)}
          className="flex-1 py-2 px-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/40 font-bold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 text-[11px] sm:text-xs"
        >
          <Eye className="w-3.5 h-3.5 text-blue-400" />
          <span className="truncate">ग्राफिक प्रीव्यू देखें</span>
        </button>

        {/* Right: अगला चरण */}
        {stepNumber < 7 ? (
          <button
            type="button"
            disabled={stepNumber === 2 && !isCurrentFrameEligible}
            onClick={() => handleGoToStep(stepNumber + 1)}
            className="flex-1 py-2 px-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-neutral-950 font-black flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs"
          >
            <span>{stepNumber === 2 && !isCurrentFrameEligible ? '🔒 पैकेज फ्रेम चुनें' : 'अगला चरण'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-950" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleGoToStep(1)}
            className="flex-1 py-2 px-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer active:scale-95 text-[11px] sm:text-xs"
          >
            <span>स्टेप 1 पर जाएं</span>
            <ChevronRight className="w-3.5 h-3.5 text-white" />
          </button>
        )}
      </div>
    );
  };

  // Strictly enforce single photo layout for jacket-quote template
  React.useEffect(() => {
    if (card.frameDesign === 'jacket-quote' && card.layout !== 'single') {
      onChange({ layout: 'single' });
    }
  }, [card.frameDesign, card.layout, onChange]);

  const STEPS = [
    { step: 1, id: 'step-ai', label: '1. AI टूल्स', shortLabel: 'AI टूल्स', icon: '🤖' },
    { step: 2, id: 'step-frame', label: '2. टेम्पलेट्स', shortLabel: 'टेम्पलेट्स', icon: '🖼️' },
    { step: 3, id: 'step-headline', label: '3. हेडलाइन', shortLabel: 'हेडलाइन', icon: '✍️' },
    { step: 4, id: 'step-photo', label: '4. फोटो एवं लेआउट', shortLabel: 'फोटो-लेआउट', icon: '📷' },
    { step: 5, id: 'step-location', label: '5. स्थान', shortLabel: 'स्थान', icon: '📍' },
    { step: 6, id: 'step-header-footer', label: '6. हेडर एवं फुटर', shortLabel: 'हेडर-फुटर', icon: '📜' },
    { step: 7, id: 'step-download', label: '7. डाउनलोड एवं कैप्शन', shortLabel: 'डाउनलोड-कैप्शन', icon: '⬇️' },
  ];

  const activeHeaderPng = getActiveHeaderPng(card);
  const activeFooterPng = getActiveFooterPng(card);

  // Photo crop/position active tab
  const [activeCropPhotoKey, setActiveCropPhotoKey] = React.useState<'main' | 'second' | 'third' | 'fourth' | 'insetCircle'>('main');

  // Available photos for cropping based on layout
  const availableCropPhotos: { key: 'main' | 'second' | 'third' | 'fourth' | 'insetCircle'; label: string }[] = [
    {
      key: 'main',
      label:
        card.layout === 'split-v'
          ? 'फोटो 1 (ऊपर 35%)'
          : card.layout === 'double'
          ? 'फोटो 1 (ऊपर 50%)'
          : card.layout === 'double-h' || card.layout === 'split-h'
          ? 'फोटो 1 (बाईं 50%)'
          : card.layout === 'grid-3' || card.layout === 'grid-4'
          ? 'फोटो 1 (ऊपर बाईं)'
          : card.layout === 'grid-3-bottom'
          ? 'फोटो 1 (ऊपर चौड़ी)'
          : 'मुख्य फोटो (Photo 1)',
    },
  ];

  if (
    card.layout === 'double' ||
    card.layout === 'split-v' ||
    card.layout === 'double-h' ||
    card.layout === 'split-h' ||
    card.layout === 'grid-3' ||
    card.layout === 'grid-3-bottom' ||
    card.layout === 'grid-4'
  ) {
    availableCropPhotos.push({
      key: 'second',
      label:
        card.layout === 'split-v'
          ? 'फोटो 2 (नीचे 65%)'
          : card.layout === 'double'
          ? 'फोटो 2 (नीचे 50%)'
          : card.layout === 'double-h' || card.layout === 'split-h'
          ? 'फोटो 2 (दाईं 50%)'
          : card.layout === 'grid-3' || card.layout === 'grid-4'
          ? 'फोटो 2 (ऊपर दाईं)'
          : 'फोटो 2 (नीचे बाईं)',
    });
  }

  if (card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') {
    availableCropPhotos.push({
      key: 'third',
      label:
        card.layout === 'grid-3'
          ? 'फोटो 3 (नीचे चौड़ी)'
          : card.layout === 'grid-4'
          ? 'फोटो 3 (नीचे बाईं)'
          : 'फोटो 3 (नीचे दाईं)',
    });
  }

  if (card.layout === 'grid-4') {
    availableCropPhotos.push({
      key: 'fourth',
      label: 'फोटो 4 (नीचे दाईं)',
    });
  }

  if (card.layout === 'inset-circle' || card.showCirclePhoto || Boolean(card.images?.insetCircle) || Boolean(card.circlePhotoUrl)) {
    availableCropPhotos.push({
      key: 'insetCircle',
      label: 'सर्कल फोटो (Circle Photo)',
    });
  }

  // Dynamic frame multi-slot photos support (Bug Group D)
  const currentDfForCrop = currentDynamicFrame || getDynamicFrameById(card.frameDesign || '');
  if (currentDfForCrop && currentDfForCrop.photoSlots && currentDfForCrop.photoSlots.length > 1) {
    currentDfForCrop.photoSlots.forEach((slot, idx) => {
      if (idx === 0) return; // already in main
      const k = idx === 1 ? 'second' : idx === 2 ? 'third' : idx === 3 ? 'fourth' : `slot_${idx}`;
      if (!availableCropPhotos.some((p) => p.key === k)) {
        availableCropPhotos.push({
          key: k as any,
          label: slot.name || `फोटो ${idx + 1}`,
        });
      }
    });
  }

  // Ensure activeCropPhotoKey is always a valid key for the current layout
  React.useEffect(() => {
    if (!availableCropPhotos.some((p) => p.key === activeCropPhotoKey)) {
      setActiveCropPhotoKey('main');
    }
  }, [card.layout, card.frameDesign, activeCropPhotoKey]);

  const currentCrop = card.imagePositions?.[activeCropPhotoKey] || { x: 50, y: 50, zoom: 1 };

  const updateCrop = (
    key: 'main' | 'second' | 'third' | 'fourth' | 'insetCircle' | string,
    updates: Partial<{ x: number; y: number; zoom: number }>
  ) => {
    const existing = card.imagePositions?.[key] || { x: 50, y: 50, zoom: 1 };
    onChange({
      imagePositions: {
        ...card.imagePositions,
        [key]: {
          ...existing,
          ...updates,
        },
      },
    });
  };

  // Handle image file upload helper
  const handleFileUpload = (
    key: 'main' | 'second' | 'third' | 'fourth' | 'insetCircle',
    file: File
  ) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const result = e.target.result as string;
        onChange({
          images: {
            ...card.images,
            [key]: result,
          },
          ...(key === 'main' ? { photoUrl: result } : {}),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Header PNG upload for a specific design
  const handleHeaderUploadForDesign = (file: File, targetDesign: FrameDesign) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const url = e.target.result as string;
        const updatedHeaders = { ...(card.headersByDesign || {}) };
        updatedHeaders[targetDesign] = url;
        onChange({
          customHeaderPng: url,
          headersByDesign: updatedHeaders,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Reset header for a specific design
  const handleResetHeaderForDesign = (targetDesign: FrameDesign) => {
    const updatedHeaders = { ...(card.headersByDesign || {}) };
    delete updatedHeaders[targetDesign];
    const currentActiveDesign = card.frameDesign || 'graphic_001';
    onChange({
      customHeaderPng: updatedHeaders[currentActiveDesign] || undefined,
      headersByDesign: updatedHeaders,
    });
  };

  // Apply a header to all templates
  const handleApplyHeaderToAll = (url: string) => {
    const allDesigns: FrameDesign[] = [
      'graphic_001',
      'graphic_002',
      'graphic_003',
      'graphic_004',
      'custom-png',
    ];
    const updatedHeaders: Record<string, string> = {};
    for (const d of allDesigns) {
      updatedHeaders[d] = url;
    }
    onChange({
      customHeaderPng: url,
      headersByDesign: updatedHeaders,
    });
  };

  // Legacy/Default Header PNG upload
  const handleHeaderUpload = (file: File) => {
    const currentDesign = card.frameDesign || 'graphic_001';
    handleHeaderUploadForDesign(file, currentDesign);
  };

  // Handle Full Frame Overlay PNG upload
  const handleFrameOverlayUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const frameDataUrl = e.target.result as string;
        showAppPrompt({
          title: 'कस्टम 4:5 फ्रेम का नाम',
          message: 'कृपया 4:5 कस्टम फ्रेम का नाम दर्ज करें:',
          defaultValue: 'मेरी कस्टम 4:5 फ्रेम',
          confirmText: 'सहेजें',
          cancelText: 'रद्द करें',
          onConfirm: (enteredName) => {
            const frameName = enteredName?.trim() || 'कस्टम 4:5 फ्रेम';
            saveCustomFrame({
              userId: currentUser?.email || currentUser?.username || 'general',
              name: frameName,
              assetUrl: frameDataUrl,
              frameType: 'full_4_5',
            });

            // Set full frame, disable master branding, and clear header/footer so they don't overlap
            onChange({
              customFrameOverlayPng: frameDataUrl,
              customHeaderPng: undefined,
              customFooterPng: undefined,
              frameDesign: 'custom-png',
              showMasterBranding: false,
            });

            setSavedCustomFramesList(getCustomFrames(currentUser?.email || currentUser?.username));
          },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle saving Header + Footer combo as a custom frame preset
  const handleSaveHeaderFooterCombo = () => {
    if (!activeHeaderPng && !activeFooterPng) {
      alert('कृपया पहले हेडर या फुटर PNG अपलोड करें!');
      return;
    }
    showAppPrompt({
      title: 'हेडर+फुटर कॉम्बो नाम',
      message: 'कृपया हेडर+फुटर फ्रेम का नाम दर्ज करें:',
      defaultValue: 'माय हेडर-फुटर फ्रेम',
      confirmText: 'सहेजें',
      cancelText: 'रद्द करें',
      onConfirm: (enteredName) => {
        const frameName = enteredName?.trim() || 'हेडर-फुटर कॉम्बो';
        saveCustomFrame({
          userId: currentUser?.email || currentUser?.username || 'general',
          name: frameName,
          assetUrl: activeHeaderPng || activeFooterPng || '',
          headerUrl: activeHeaderPng,
          footerUrl: activeFooterPng,
          frameType: 'header_footer',
        });

        // Clear 4:5 frame overlay so header+footer combo displays cleanly
        onChange({
          customFrameOverlayPng: undefined,
          showMasterBranding: false,
        });
        setSavedCustomFramesList(getCustomFrames(currentUser?.email || currentUser?.username));
        alert(`"${frameName}" कस्टम फ्रेम्स में सुरक्षित कर लिया गया है!`);
      },
    });
  };

  // Handle Custom Brand/Channel Logo upload
  const handleLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        onChange({
          customLogoUrl: e.target.result as string,
          brandLogoType: 'custom',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Footer PNG upload for a specific design or selected design
  const handleFooterUpload = (file: File, targetDesign?: FrameDesign) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const url = e.target.result as string;
        const designToUpdate = targetDesign || selectedFooterDesignTab || card.frameDesign || 'graphic_001';
        const updatedFooters = { ...(card.footersByDesign || {}) };
        updatedFooters[designToUpdate] = url;
        onChange({
          customFooterPng: url,
          footersByDesign: updatedFooters,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFooterUploadForDesign = handleFooterUpload;

  // Reset footer for a specific design
  const handleFooterReset = (targetDesign?: FrameDesign) => {
    const designToReset = targetDesign || selectedFooterDesignTab || card.frameDesign || 'graphic_001';
    const updatedFooters = { ...(card.footersByDesign || {}) };
    delete updatedFooters[designToReset];
    const currentActiveDesign = card.frameDesign || 'graphic_001';
    onChange({
      customFooterPng: updatedFooters[currentActiveDesign] || undefined,
      footersByDesign: updatedFooters,
    });
  };

  const handleResetFooterForDesign = handleFooterReset;

  // Apply a footer to all templates
  const handleApplyFooterToAll = (url: string) => {
    const allDesigns: FrameDesign[] = [
      'graphic_001',
      'graphic_002',
      'graphic_003',
      'graphic_004',
      'custom-png',
    ];
    const updatedFooters: Record<string, string> = {};
    for (const d of allDesigns) {
      updatedFooters[d] = url;
    }
    onChange({
      customFooterPng: url,
      footersByDesign: updatedFooters,
    });
  };

  // Handle Custom Background Upload for Text Breaking Jacket
  const handleTextBreakingBgUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        onChange({
          textBreakingCustomBgUrl: e.target.result as string,
          textBreakingBgStyle: 'custom-image',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Dedicated Render function for Text Breaking Settings (Used in Step 1 and Step 3)
  const renderTextBreakingSettings = () => (
    <div className="space-y-4">
      {/* Informational banner */}
      <div className="p-3 bg-red-950/40 rounded-xl border border-red-800/60 text-xs text-neutral-200 flex items-start gap-2.5">
        <span className="text-base text-red-400">⚡</span>
        <div>
          <strong className="block text-red-300 font-bold mb-0.5">
            टेक्स्ट ब्रेकिंग जैकेट (Text Breaking Jacket)
          </strong>
          <p className="text-neutral-300 text-[11px] leading-relaxed">
            यह टेम्पलेट विशेष रूप से बिना फोटो वाली बड़ी और त्वरित ब्रेकिंग खबरों के लिए है। फोटो लेआउट और क्रॉपिंग की आवश्यकता नहीं है।
          </p>
        </div>
      </div>

      {/* 1. 3D & Simple Breaking Badge Styles Selector (9 styles) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-200 block">
            ब्रेकिंग न्यूज़ बैज स्टाइल (9 विकल्प):
          </span>
          <span className="text-[10px] text-yellow-400 font-semibold">
            {card.textBreakingStyle === 'breaking-flat-red'
              ? 'फ्लैट रेड (कम 3D)'
              : card.textBreakingStyle === 'breaking-solid-bar'
              ? 'सॉलिड टीवी बार'
              : card.textBreakingStyle === 'breaking-simple-hi'
              ? 'सादा हिंदी बोल्ड'
              : card.textBreakingStyle === 'breaking-3d-en'
              ? '3D बोल्ड (English)'
              : card.textBreakingStyle === 'breaking-3d-hi'
              ? '3D बोल्ड (Hindi)'
              : card.textBreakingStyle === 'breaking-ribbon'
              ? 'ग्लॉसी रिबन'
              : card.textBreakingStyle === 'breaking-gold'
              ? 'गोल्डन & रेड'
              : card.textBreakingStyle === 'breaking-duotone'
              ? 'डुओटोन'
              : 'एक्सक्लूसिव'}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            {
              id: 'breaking-3d-en',
              title: '3D BOLD RED (English)',
              subtitle: 'BREAKING NEWS (सैंपल 3D)',
            },
            {
              id: 'breaking-3d-hi',
              title: '3D BOLD RED (Hindi)',
              subtitle: 'ब्रेकिंग न्यूज़ (हिंदी 3D)',
            },
            {
              id: 'breaking-flat-red',
              title: 'Flat Bold Red (कम 3D)',
              subtitle: 'BREAKING NEWS (Clean)',
            },
            {
              id: 'breaking-solid-bar',
              title: 'Solid TV Red Bar',
              subtitle: 'लाल टीवी प्लेट बार',
            },
            {
              id: 'breaking-simple-hi',
              title: 'Simple Hindi Bold',
              subtitle: 'ब्रेकिंग न्यूज़ (साफ़ हिंदी)',
            },
            {
              id: 'breaking-ribbon',
              title: 'Glossy 3D Ribbon',
              subtitle: '★ BREAKING NEWS ★',
            },
            {
              id: 'breaking-gold',
              title: '⚡ Gold & Red',
              subtitle: 'BIG BREAKING / बड़ी ख़बर',
            },
            {
              id: 'breaking-duotone',
              title: 'Duotone Red/Black',
              subtitle: 'BREAKING / NEWS',
            },
            {
              id: 'breaking-exclusive',
              title: 'Exclusive Gold Pill',
              subtitle: 'EXCLUSIVE + BOLD RED',
            },
          ].map((st) => {
            const isSelected = (card.textBreakingStyle || 'breaking-3d-en') === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() =>
                  onChange({
                    textBreakingStyle: st.id as TextBreakingBadgeStyle,
                  })
                }
                className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  isSelected
                    ? 'border-red-500 bg-red-500/20 text-white shadow-sm ring-1 ring-red-500/60'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <span className="text-xs font-black text-white">{st.title}</span>
                <span className="text-[10px] text-neutral-400 mt-0.5">{st.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Custom Badge Text & Size Controls */}
      <div className="space-y-2 pt-2 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-neutral-200">
            कस्टम हेडर शब्द एवं साइज़:
          </span>
          <span className="text-[10px] text-neutral-500">खाली रखने पर डिफ़ॉल्ट दिखेगा</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={card.textBreakingCustomTitle || ''}
            onChange={(e) => onChange({ textBreakingCustomTitle: e.target.value })}
            placeholder="उदा. BREAKING NEWS या बड़ी ख़बर या महा ब्रेकिंग"
            className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-red-500"
          />
          {/* Size Selector */}
          <div className="flex items-center gap-1 bg-neutral-950 border border-neutral-800 rounded-lg p-1 self-start sm:self-auto shrink-0">
            <span className="text-[10px] text-neutral-400 px-1 font-semibold">साइज़:</span>
            {[
              { id: 'sm', label: 'छोटा (SM)' },
              { id: 'md', label: 'सामान्य (MD)' },
              { id: 'lg', label: 'बड़ा (LG)' },
            ].map((sz) => {
              const isSelected = (card.textBreakingTitleSize || 'md') === sz.id;
              return (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => onChange({ textBreakingTitleSize: sz.id as 'sm' | 'md' | 'lg' })}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {sz.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Background Texture / Tone & Custom Background Upload */}
      <div className="space-y-2 pt-2 border-t border-neutral-800">
        <span className="text-xs font-bold text-neutral-200 block">
          बैकग्राउंड टेक्सचर एवं कस्टम इमेज:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'light-geo', label: '3D ज्यामितीय मेश', sub: 'ABP Live जैसा' },
            { id: 'pure-white', label: 'शुद्ध सफेद', sub: 'साफ़ सुथरा' },
            { id: 'dark-news', label: 'डार्क स्लेट', sub: 'गहरा रंग' },
            { id: 'custom-image', label: '📷 कस्टम फोटो', sub: 'अपनी इमेज अपलोड करें' },
          ].map((bg) => {
            const isSelected = (card.textBreakingBgStyle || 'light-geo') === bg.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() =>
                  onChange({
                    textBreakingBgStyle: bg.id as 'light-geo' | 'pure-white' | 'dark-news' | 'custom-image',
                  })
                }
                className={`p-2 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  isSelected
                    ? 'border-yellow-400 bg-yellow-500/15 text-white ring-1 ring-yellow-400/40'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <span className="text-xs font-bold">{bg.label}</span>
                <span className="text-[10px] text-neutral-400">{bg.sub}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Background Image Upload Box */}
        {card.textBreakingBgStyle === 'custom-image' && (
          <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800 space-y-2 mt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-yellow-400" />
                <span>बैकग्राउंड इमेज अपलोड करें:</span>
              </span>
              {card.textBreakingCustomBgUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ textBreakingCustomBgUrl: undefined, textBreakingBgStyle: 'light-geo' })}
                  className="text-[11px] text-red-400 hover:text-red-300 font-medium cursor-pointer"
                >
                  हटाएं (Remove)
                </button>
              )}
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-700 hover:border-yellow-400/70 rounded-lg p-3 cursor-pointer transition-all bg-neutral-900/50 group">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleTextBreakingBgUpload(file);
                }}
              />
              {card.textBreakingCustomBgUrl ? (
                <div className="flex items-center gap-3 w-full">
                  <img
                    src={card.textBreakingCustomBgUrl}
                    alt="Custom Bg"
                    className="w-16 h-16 rounded object-cover border border-neutral-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-yellow-400 font-bold">कस्टम इमेज सक्रिय है</p>
                    <p className="text-[10px] text-neutral-400">दूसरी फोटो बदलने के लिए यहाँ क्लिक करें</p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-2">
                  <Upload className="w-6 h-6 text-neutral-400 group-hover:text-yellow-400 mx-auto mb-1 transition-colors" />
                  <span className="text-xs text-neutral-300 font-bold block">
                    बैकग्राउंड इमेज चुनें या यहाँ ड्रैग करें
                  </span>
                  <span className="text-[10px] text-neutral-500">JPG, PNG, WebP समर्थित</span>
                </div>
              )}
            </label>
          </div>
        )}
      </div>
    </div>
  );

  // Build formatted headline with [yellow]...[/yellow] tags while strictly preserving line breaks (\n)
  const buildFormattedHeadline = (rawHeadline: string, highlights: string[]) => {
    if (!rawHeadline) return '';
    const cleanHighlights = highlights
      .map((h) => h.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase())
      .filter(Boolean);

    if (cleanHighlights.length === 0) {
      return rawHeadline.replace(/\[yellow\]/g, '').replace(/\[\/yellow\]/g, '');
    }

    // Split strictly by lines so line breaks \n are never collapsed or destroyed!
    const lines = rawHeadline.split(/\r?\n/);
    return lines
      .map((line) => {
        // Tokenize line by whitespace
        const tokens = line.split(/\s+/).filter(Boolean);
        return tokens
          .map((tok) => {
            const clean = tok.replace(/[.,:;!?।\-"'“”‘’()]/g, '').trim().toLowerCase();
            const isMatch = cleanHighlights.some(
              (h) => h === clean || h.split(/\s+/).some((part) => part === clean)
            );
            if (isMatch) {
              return `[yellow]${tok}[/yellow]`;
            }
            return tok;
          })
          .join(' ');
      })
      .join('\n');
  };

  // Derive which token indices are highlighted from card.formattedHeadline and card.highlightWords
  const getHeadlineTokensWithHighlights = () => {
    const rawHeadline = (card.headline || '').replace(/\[\/?(?:yellow|highlight)\]/gi, '');
    const words = rawHeadline.split(/\s+/).filter(Boolean);
    const highlightedIndices = new Set<number>();

    const formatted = card.formattedHeadline || '';
    if (formatted.includes('[yellow]') || formatted.includes('[highlight]')) {
      const yellowRegex = /\[(?:yellow|highlight)\](.*?)\[\/(?:yellow|highlight)\]/gi;
      let lastIndex = 0;
      let wordCursor = 0;
      let match;
      while ((match = yellowRegex.exec(formatted)) !== null) {
        const pre = formatted.substring(lastIndex, match.index);
        const preWords = pre.split(/\s+/).filter(Boolean);
        wordCursor += preWords.length;
        const matchedWords = match[1].split(/\s+/).filter(Boolean);
        for (let i = 0; i < matchedWords.length; i++) {
          highlightedIndices.add(wordCursor + i);
        }
        wordCursor += matchedWords.length;
        lastIndex = match.index + match[0].length;
      }
    } else if (card.highlightWords && card.highlightWords.length > 0) {
      const cleanHws = card.highlightWords.map((h) =>
        h.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase()
      );
      words.forEach((w, idx) => {
        const clean = w.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase();
        if (cleanHws.includes(clean)) {
          highlightedIndices.add(idx);
        }
      });
    }

    return { words, highlightedIndices };
  };

  const toggleWordHighlightByIndex = (targetIdx: number) => {
    const { words, highlightedIndices } = getHeadlineTokensWithHighlights();
    if (targetIdx < 0 || targetIdx >= words.length) return;

    if (highlightedIndices.has(targetIdx)) {
      highlightedIndices.delete(targetIdx);
    } else {
      highlightedIndices.add(targetIdx);
    }

    // Reconstruct formattedHeadline preserving line breaks
    const rawHeadline = (card.headline || '').replace(/\[\/?(?:yellow|highlight)\]/gi, '');
    const lines = rawHeadline.split(/\r?\n/);
    let currentIdx = 0;
    const formattedLines = lines.map((line) => {
      const lineTokens = line.split(/\s+/).filter(Boolean);
      const wrapped = lineTokens.map((tok) => {
        const isHl = highlightedIndices.has(currentIdx);
        currentIdx++;
        return isHl ? `[yellow]${tok}[/yellow]` : tok;
      });
      return wrapped.join(' ');
    });

    const newFormattedHeadline = formattedLines.join('\n');
    const newHighlightWords = words.filter((_, idx) => highlightedIndices.has(idx));

    onChange({
      highlightWords: newHighlightWords,
      formattedHeadline: newFormattedHeadline,
    });
  };

  // Backward compatibility alias
  const toggleWordHighlight = (word: string, optIdx?: number) => {
    if (typeof optIdx === 'number') {
      toggleWordHighlightByIndex(optIdx);
    } else {
      const { words } = getHeadlineTokensWithHighlights();
      const cleanTarget = word.replace(/[.,:;!?।\-"'“”‘’()]/g, '').trim().toLowerCase();
      const foundIdx = words.findIndex(
        (w) => w.replace(/[.,:;!?।\-"'“”‘’()]/g, '').trim().toLowerCase() === cleanTarget
      );
      if (foundIdx !== -1) {
        toggleWordHighlightByIndex(foundIdx);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. AI टूल्स - STEP 1 */}
      {card.frameDesign === 'jacket-morning' ? (
        /* Morning Jacket Step 2: AI विचार व बैकग्राउंड */
        <div
          id="step-ai"
          style={{ scrollMarginTop: '380px' }}
          className={`bg-gradient-to-r from-neutral-900 to-neutral-950 border border-yellow-500/20 rounded-xl p-3.5 space-y-3 scroll-mt-[380px] ${
            mobileViewMode === 'steps' && activeStep !== 1 ? 'hidden' : 'block'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-black">1</span>
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              स्टेप 1: AI टूल्स (सुविचार व बैकग्राउंड)
            </span>
          </div>
          <MorningJacketEditor card={card} onChange={onChange} />
          {renderMobileStepNavigation(1)}
        </div>
      ) : (
        /* Standard Templates Step 2: AI ऑटोमेशन टूल्स */
        <div
          id="step-ai"
          style={{ scrollMarginTop: '380px' }}
          className={`bg-gradient-to-r from-neutral-900 to-neutral-950 border border-cyan-500/20 rounded-xl p-4 space-y-3.5 scroll-mt-[380px] ${
            mobileViewMode === 'steps' && activeStep !== 1 ? 'hidden' : 'block'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-black">1</span>
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              स्टेप 1: AI टूल्स
            </span>
          </div>
          <InlineAiNewsTools
            card={card}
            onChange={onChange}
            onNextStep={() => handleGoToStep(2)}
            onPrevStep={() => {}}
            mobileViewMode={mobileViewMode}
            onOpenCloudSettings={onOpenCloudSettings}
            autoFillNews={autoFillNews}
            currentUser={currentUser}
          />
          {renderMobileStepNavigation(1)}
        </div>
      )}

      {/* 2. फ्रेम टेम्पलेट्स (हेडर स्टाइल चुनें) - STEP 2 */}
      <div
        id="step-frame"
        style={{ scrollMarginTop: '380px' }}
        className={`bg-neutral-900/90 border border-neutral-800 rounded-xl p-4 space-y-4 scroll-mt-[380px] ${
          mobileViewMode === 'steps' && activeStep !== 2 ? 'hidden' : 'block'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-mono font-black">2</span>
              <Layers className="w-4 h-4 text-purple-400" />
              स्टेप 2: टेम्पलेट्स
            </span>
            <p className="text-[11px] text-neutral-400 mt-0.5">अपनी पसंद का ग्राफिक टेम्पलेट चुनें</p>
          </div>
        </div>

        {/* ==================================================
            CATEGORIZED TEMPLATES BY PLAN (BASIC, ADVANCED, PRO, VIP DESK)
            ================================================== */}
        <div className="bg-neutral-950/90 border border-neutral-800 rounded-2xl p-3.5 space-y-3 shadow-md">
          {/* Header & Current User Tier */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="font-black text-xs sm:text-sm text-white">
                टेम्पलेट कैटलॉग (प्लान अनुसार श्रेणियां):
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-neutral-400">आपका प्लान:</span>
              <span className="px-2 py-0.5 rounded-full font-black uppercase text-[10px] bg-amber-400/20 text-amber-300 border border-amber-400/30">
                {currentUser?.tier ? (currentUser.tier === 'ultra' ? 'VIP DESK' : currentUser.tier.toUpperCase()) : 'BASIC'}
              </span>
              {isAdmin && (
                <span className="px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 border border-red-500/50 text-[9px] font-bold">
                  ADMIN
                </span>
              )}
            </div>
          </div>

          {/* 8 Frame Category Filter Buttons — Sticky/Frozen on scroll */}
          <div className="sticky top-0 z-30 bg-neutral-950/95 backdrop-blur-md -mx-1 px-1 py-1.5 border-b border-neutral-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {frameCategoryItems.map((cat) => {
              const isActive = selectedFrameCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedFrameCategory(cat.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-xs ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-neutral-950 ring-2 ring-yellow-400 shadow-md scale-105'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
                  }`}
                >
                  <span>{getCategoryLabelHi(cat.id)}</span>
                  <span
                    className={`text-[9px] px-1 py-0.2 rounded-full font-bold ${
                      isActive ? 'bg-black/20 text-current' : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {cat.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Header & Footer Active Banner for Eligible User */}
        {canUseCustomHF && (activeHeaderPng || activeFooterPng) && (
          <div className="p-2.5 rounded-xl bg-purple-950/40 border border-purple-500/40 text-xs text-purple-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">🏷️</span>
              <div>
                <span className="font-bold text-white block">कस्टम हेडर और फुटर सक्रिय</span>
                <span className="text-[11px] text-purple-300">आपके पैकेज के सभी उपलब्ध फ्रेम्स में आपका कस्टम हेडर/फुटर स्वतः जुड़ा हुआ है।</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeHeaderPng && (
                <div className="w-10 h-6 rounded bg-neutral-900 border border-purple-400 overflow-hidden flex items-center justify-center" title="हेडर सक्रिय">
                  <img src={activeHeaderPng} alt="Header" className="max-w-full max-h-full object-contain" />
                </div>
              )}
              {activeFooterPng && (
                <div className="w-10 h-6 rounded bg-neutral-900 border border-purple-400 overflow-hidden flex items-center justify-center" title="फुटर सक्रिय">
                  <img src={activeFooterPng} alt="Footer" className="max-w-full max-h-full object-contain" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Frame Designs Grid: Admin sees all, User sees category frames with unlock options */}
        {currentFrameOptions.length === 0 ? (
          <div className="p-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-neutral-900 to-amber-500/10 text-neutral-200 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>मास्टर निर्देश सक्रिय — सभी पुराने टेम्पलेट्स डिलीट किए गए</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              सिस्टम पूरी तरह से रीसेट हो चुका है। जैसे ही आप <strong>Graphic 1, Graphic 2, Graphic 3...</strong> सैंपल इमेजेज प्रदान करेंगे, उनके अनुसार सटीक लेआउट (Headline, Photo, Logo, Location, Footer) अपनी संबंधित कैटेगरी में लोड हो जाएंगे।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {selectedFrameCategory !== 'Custom Frame' && (() => {
              const filteredCategoryFrames = currentFrameOptions.filter((f) => {
                const rawDf = (f as any).rawDynamicFrame || dynamicFramesRaw.find((d) => d.id === f.id);
                if (card.newsType === 'image_breaking') {
                  const isBayanOrTextOnly = Boolean(rawDf?.newsFrameCategory === 'bayanbazi' || rawDf?.isStatementFrame || rawDf?.newsFrameCategory === 'text_breaking' || f.id === 'jacket-text-breaking');
                  if (isBayanOrTextOnly) return false;
                } else if (card.newsType === 'package_frame') {
                  const cat = normalizeToCanonicalCategory(getTemplateConfig(f.id).category || f.categoryLabel || '');
                  if (cat !== 'Package Frames' && rawDf?.newsFrameCategory !== 'package_frame') return false;
                } else if (card.newsType === 'suvichar' || card.newsType === 'health' || card.newsType === 'bollywood') {
                  const cat = normalizeToCanonicalCategory(getTemplateConfig(f.id).category || f.categoryLabel || '').toLowerCase();
                  if (cat !== card.newsType && rawDf?.newsFrameCategory !== card.newsType) return false;
                }
                if (selectedFrameCategory === 'TEST_FRAMES') {
                  return (f.categoryLabel === 'TEST_FRAMES' || (f as any).isTestFrame) && (isMaster || isAdmin);
                }
                const cfg = getTemplateConfig(f.id);
                if (!cfg.isActive) return false;
                const isTestName = /^test\b/i.test((f.name || '').trim()) || f.name === '11111' || f.name === '2222';
                const isTestOrSample = (f as any).isSampleTestTemplate || (f as any).isSample || (isTestName && (f as any).rawDynamicFrame?.approvalStatus !== 'APPROVED') || f.id === 'df_test_11111' || f.id === 'df_test_2222' || f.id === 'df_sample_11111' || f.id === 'df_sample_2222' || f.categoryLabel === 'TEST_FRAMES';
                if (isTestOrSample) return false;
                const cat = normalizeToCanonicalCategory(cfg.category || f.categoryLabel || 'Regular Frame');
                const selectedNorm = normalizeToCanonicalCategory(selectedFrameCategory);
                return cat === selectedNorm;
              });

              const checkEligible = (frameId: string) =>
                effectiveAdmin ||
                isTemplateAvailableForUserPlan(frameId, effectiveTier, effectiveAdmin) ||
                unlockedFrameIds.includes(frameId);

              // Eligible/assigned frames FIRST, non-eligible preview-only frames at BOTTOM
              const eligibleFrames = filteredCategoryFrames.filter((f) => checkEligible(f.id));
              const lockedFrames = filteredCategoryFrames.filter((f) => !checkEligible(f.id));
              const orderedFrames = [...eligibleFrames, ...lockedFrames];
              const isAllShown = expandedTemplateCat === selectedFrameCategory || orderedFrames.length <= 8;
              const visibleFrames = isAllShown ? orderedFrames : orderedFrames.slice(0, 8);

              return (
                <>
                {visibleFrames.map((f, idx) => {
                  const isSelected = (card.frameDesign || 'graphic_001') === f.id;
                  const rawDfForLock = (f as any).rawDynamicFrame || dynamicFramesRaw.find((d) => d.id === f.id);
                  const cfgForLock = getTemplateConfig(f.id);
                  const normCatForLock = normalizeToCanonicalCategory(cfgForLock.category || f.categoryLabel || '');
                  const isNewsTypeLocked =
                    (card.newsType === 'bayanbazi' && !(rawDfForLock?.newsFrameCategory === 'bayanbazi' || rawDfForLock?.isStatementFrame || normCatForLock === 'बयानबाजी')) ||
                    (card.newsType === 'text_breaking' && !(rawDfForLock?.newsFrameCategory === 'text_breaking' || f.id === 'jacket-text-breaking' || normCatForLock === 'Text Breaking')) ||
                    (card.newsType === 'package_frame' && !(rawDfForLock?.newsFrameCategory === 'package_frame' || normCatForLock === 'Package Frames')) ||
                    (card.newsType === 'suvichar' && !(rawDfForLock?.newsFrameCategory === 'suvichar' || normCatForLock === 'Suvichar' || f.id === 'jacket-morning')) ||
                    (card.newsType === 'health' && !(rawDfForLock?.newsFrameCategory === 'health' || normCatForLock === 'Health')) ||
                    (card.newsType === 'bollywood' && !(rawDfForLock?.newsFrameCategory === 'bollywood' || normCatForLock === 'Bollywood'));
                  const isPlanAllowed = isTemplateAvailableForUserPlan(f.id, effectiveTier, effectiveAdmin);
                  const isUnlocked = effectiveAdmin || isPlanAllowed || unlockedFrameIds.includes(f.id);
                  const showLockedDivider = idx === eligibleFrames.length && lockedFrames.length > 0;
                  const cfg = getTemplateConfig(f.id);
                  const planDisplay = cfg.allowedPlans.includes('BASIC')
                    ? { name: 'BASIC', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' }
                    : cfg.allowedPlans.includes('ADVANCED')
                    ? { name: 'ADVANCE', color: 'bg-blue-500/20 text-blue-400 border-blue-500/40' }
                    : cfg.allowedPlans.includes('PRO')
                    ? { name: 'PRO', color: 'bg-purple-500/20 text-purple-400 border-purple-500/40' }
                    : { name: 'VIP', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };

                  return (
                    <React.Fragment key={f.id}>
                    {showLockedDivider && (
                      <div className="col-span-full mt-2 pt-2.5 border-t border-neutral-800 flex items-center justify-between gap-2 text-[11px] text-amber-300/90 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>अन्य पैकेज फ्रेम्स — केवल लाइव प्रीव्यू (आगे बढ़ने हेतु अपग्रेड/अनलॉक आवश्यक)</span>
                        </span>
                      </div>
                    )}
                    <div
                      onClick={() => {
                        if (isNewsTypeLocked) {
                          (window as any).showAppToast?.('🔒 यह खबर केवल अपनी निर्धारित श्रेणी (जैसे पैकेज फ्रेम / बयानबाजी) की फ्रेम पर ही लागू होगी! अन्य फ्रेम्स बंद हैं।');
                          return;
                        }
                        const rawMatchPre = f.rawDynamicFrame || (!isBasicNewsTheme(f.id) ? (dynamicFramesRaw.find((d) => d.id === f.id || d.name === f.name) || getDynamicFrameById(f.id)) : undefined);
                        const isPackageCat = rawMatchPre?.newsFrameCategory === 'package_frame' || rawMatchPre?.designCategory === 'Package Frames' || rawMatchPre?.designCategory === 'Package Frame' || String(f.category || '').includes('Package');
                        if (isPackageCat && !effectiveAdmin && effectiveTier === 'basic') {
                          (window as any).showAppToast?.('🔒 पैकेज न्यूज़ फॉर्मेट बेसिक प्लान में उपलब्ध नहीं है। कृपया एडवांस/प्रो/VIP प्लान चुनें।');
                          return;
                        }
                        const rawMatch = f.rawDynamicFrame || (!isBasicNewsTheme(f.id) ? (dynamicFramesRaw.find((d) => d.id === f.id || d.name === f.name) || getDynamicFrameById(f.id)) : undefined);
                        const match = rawMatch ? normalizeDynamicFrame(rawMatch) : undefined;
                        const isBayanbaziCat = Boolean(
                          match?.isStatementFrame ||
                          match?.newsFrameCategory === 'bayanbazi' ||
                          normCatForLock === 'बयानबाजी'
                        );
                        const updates: any = {
                          frameDesign: f.id,
                          customDynamicFrame: match ? match : null,
                          aspectRatio: (match?.aspectRatio as any) || f.aspectRatio || card.aspectRatio || '4:5',
                          customFrameOverlayPng: undefined,
                          logoX: undefined,
                          logoY: undefined,
                          isTestMode: false,
                          ...(!isBayanbaziCat
                            ? {
                                speakerName: '',
                                speakerDesignation: '',
                                speakerTitle: '',
                                secondSpeakerName: '',
                                secondSpeakerDesignation: '',
                                secondSpeakerQuote: '',
                                secondSpeakerPhoto: '',
                              }
                            : {}),
                          ...(isPackageCat
                            ? {
                                statementBackgroundImageUrl: undefined,
                                statementBackgroundColor: undefined,
                              }
                            : {}),
                        };
                        // Bug D: Synchronize Master Admin's authoritative typography settings
                        if (match?.typographyConfig?.primaryFontFamily) {
                          updates.headlineFontFamily = match.typographyConfig.primaryFontFamily;
                        } else if (match?.textSlots?.[0]?.fontFamily) {
                          updates.headlineFontFamily = match.textSlots[0].fontFamily;
                        }
                        if (match?.typographyConfig?.primaryFontSize) {
                          updates.headlineFontSize = match.typographyConfig.primaryFontSize;
                        } else if (match?.textSlots?.[0]?.fontSize) {
                          updates.headlineFontSize = match.textSlots[0].fontSize;
                        }
                        if (!card.subHeadline && match?.statementOptions?.subheadlineText) {
                          updates.subHeadline = match.statementOptions.subheadlineText;
                        }
                        if (isPackageCat) {
                          updates.headlineTextColor = '#FFFFFF';
                          updates.textColor = '#FFFFFF';
                          updates.highlightColor = '#FFE600';
                        } else if (match?.textSlots?.[0]?.textColor) {
                          updates.headlineTextColor = match.textSlots[0].textColor;
                        }
                        if (!card.location || !String(card.location).trim()) {
                          updates.location = formatCleanLocationText(userProfile?.district || userProfile?.city || userProfile?.location || 'भोपाल') || 'भोपाल';
                        }
                        // Authoritative Color Theme: Apply template's highlight color, or default yellow (#FFE600) for graphic_001
                        const frameHighlight = match?.primaryHighlightColor || (match as any)?.quoteHighlightColor || match?.textSlots?.[0]?.highlightColor || '#FFE600';
                        updates.highlightColor = frameHighlight;

                        // Section 9: Auto-load frame's sample photo if user hasn't uploaded one
                        const frameSamplePhoto = match?.samplePhotoUrl || match?.photoSlots?.[0]?.defaultAssetUrl;
                        if (frameSamplePhoto && (!card.images?.main || card.images.main.includes('placeholder_news_photo') || card.images.main.trim() === '')) {
                          updates.images = {
                            ...card.images,
                            main: frameSamplePhoto,
                          };
                        }
                        // Priorities 6 & 7: Authoritative Master Admin Callout & Location Badge settings
                        if (match) {
                          const calloutId = match?.calloutAssetId || match?.fullStoryCalloutConfig?.calloutAssetId || 'callout_story_details_hindi';
                          updates.selectedCalloutId = calloutId;
                          const calloutAsset = match?.fullStoryCalloutConfig?.manualCalloutAsset || (match?.fullStoryCalloutConfig as any)?.calloutAssetUrl || match?.calloutAssetUrl || getAssetLibraryItemById(calloutId)?.url;
                          if (calloutAsset) updates.customCalloutAssetUrl = calloutAsset;
                          updates.showCallout = true;
                          if (match.fullStoryCalloutConfig?.text) {
                            updates.calloutTag = match.fullStoryCalloutConfig.text;
                          } else if ((match as any).calloutTag) {
                            updates.calloutTag = (match as any).calloutTag;
                          }

                          const rawLocIdSync = match?.locationBadgeAssetId || match?.headerConfig?.locationBadgeAssetId || 'loc_style_dual_tone_split';
                          const locBadgeId = rawLocIdSync === 'loc_style_split_duotone' ? 'loc_style_dual_tone_split' : rawLocIdSync;
                          const locBadgeObj = getAssetLibraryItemById(locBadgeId);
                          updates.selectedLocationBadgeId = locBadgeId;
                          const rawLocAssetSync = match?.headerConfig?.manualLocationAsset || (match?.headerConfig as any)?.locationBadgeAssetUrl || (match?.headerConfig as any)?.locationBadgeUrl;
                          const isLegacyDotSync = typeof rawLocAssetSync === 'string' && rawLocAssetSync.startsWith('data:image/svg+xml') && !/<path[^>]*d=['"][^'"]*C/i.test(rawLocAssetSync);
                          const locAsset = (rawLocAssetSync && !isLegacyDotSync) ? rawLocAssetSync : locBadgeObj?.url;
                          updates.customLocationBadgeUrl = locAsset || undefined;
                          const resolvedLocBg = match?.headerConfig?.locationBgColor || '#DC2626';
                          updates.locationBgColor = resolvedLocBg;
                          updates.locationTextColor = resolveLocationBadgeContrastColor(
                            locBadgeObj,
                            resolvedLocBg,
                            match?.headerConfig?.locationTextColor
                          );
                          if (match?.ribbonConfig?.enabled) {
                            updates.showBreakingRibbon = true;
                          }
                          if (match?.headerConfig?.showLocation !== undefined) {
                            updates.showLocation = match.headerConfig.showLocation !== false;
                          }
                          updates.isTestMode = false;
                        } else {
                          // Basic News Themes (graphic_001..022)
                          const basicTheme = getBasicNewsTheme(f.id);
                          const isLight = Boolean(basicTheme?.isLightPlate || f.id === 'graphic_004' || f.id === 'graphic_010' || f.id === 'graphic_014' || f.id === 'graphic_016' || f.id === 'graphic_020');
                          updates.headlineTextColor = basicTheme?.headlineTextColor || (isLight ? '#0B132B' : '#FFFFFF');
                          updates.highlightColor = isLight ? (basicTheme?.headlineHighlightColor || '#DC2626') : (basicTheme?.headlineHighlightColor || '#FFE600');
                          updates.footerBgColor = basicTheme?.footerBgColor || '#FFFFFF';
                          updates.footerTextColor = basicTheme?.footerTextColor || '#0B132B';
                          updates.selectedCalloutId = 'callout_story_details_hindi';
                          const ribbonItem = getAssetLibraryItemById('callout_story_details_hindi');
                          updates.customCalloutAssetUrl = ribbonItem?.url;
                          updates.calloutTag = 'पूरी खबर डिस्क्रिप्शन में पढ़ें';
                          updates.showCallout = true;
                          updates.selectedLocationBadgeId = undefined; // authentic default pill
                          updates.customLocationBadgeUrl = undefined;
                          updates.locationTextColor = isLight ? '#FFFFFF' : '#0a0a0a';
                          updates.locationBgColor = isLight ? '#DC2626' : '#FFFFFF';
                          updates.showLocation = true;
                          updates.isTestMode = false;
                        }

                        if (match?.footerConfig?.footerWidthPct) {
                          updates.footerWidthPct = match.footerConfig.footerWidthPct;
                        }
                        // Bug C & D: Inherit frame-specific footer defaults and respect banned colors
                        const dfFooterBg = match?.footerConfig?.footerBgColor || (match?.footerConfig as any)?.primaryFooterBg || (match?.footerConfig as any)?.primaryFooterColor;
                        const dfFooterText = match?.footerConfig?.footerTextColor;
                        const bannedColor = match?.footerConfig?.bannedFooterColor || (match as any)?.bannedFooterColor;
                        if (dfFooterBg) {
                          if (bannedColor && dfFooterBg.toUpperCase() === bannedColor.toUpperCase()) {
                            updates.footerBgColor = match?.footerConfig?.primaryFooterColor || '#FACC15';
                          } else {
                            updates.footerBgColor = dfFooterBg;
                          }
                        } else if (bannedColor && (card.footerBgColor || '#FFFFFF').toUpperCase() === bannedColor.toUpperCase()) {
                          updates.footerBgColor = match?.footerConfig?.primaryFooterColor || '#FACC15';
                        }
                        if (dfFooterText) {
                          updates.footerTextColor = dfFooterText;
                        }
                        onChange(updates);
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all relative overflow-hidden select-none ${
                        isNewsTypeLocked
                          ? 'border-neutral-800/50 bg-neutral-950/30 text-neutral-500 opacity-40 cursor-not-allowed'
                          : isSelected
                          ? 'border-yellow-400 bg-yellow-500/15 text-white shadow-lg ring-2 ring-yellow-400/40 cursor-pointer'
                          : isUnlocked
                          ? 'border-neutral-800 bg-neutral-950/70 hover:border-neutral-700 text-neutral-300 hover:bg-neutral-900/60 cursor-pointer'
                          : 'border-neutral-800/80 bg-neutral-950/40 text-neutral-400 hover:border-amber-500/40 cursor-pointer'
                      }`}
                    >
                      {/* Top Badge Row */}
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs font-black tracking-wide truncate ${isUnlocked ? 'text-white' : 'text-neutral-400'}`}>
                          {f.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => toggleFavoriteFrame(f.id, e)}
                            className={`p-1 rounded-full transition-transform hover:scale-110 cursor-pointer ${
                              favoriteFrameIds.includes(f.id) ? 'text-red-500' : 'text-neutral-500 hover:text-red-400'
                            }`}
                            title={favoriteFrameIds.includes(f.id) ? 'पसंदीदा से हटाएं (Remove Favorite)' : 'पसंदीदा में जोड़ें (Add to Favorites)'}
                          >
                            <Heart className={`w-3.5 h-3.5 ${favoriteFrameIds.includes(f.id) ? 'fill-current' : ''}`} />
                          </button>
                          {canUseCustomHF && (activeHeaderPng || activeFooterPng) && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              Custom H/F
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded border shrink-0 flex items-center gap-1 ${planDisplay.color}`}
                          >
                            {isUnlocked ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Lock className="w-2.5 h-2.5 text-amber-400" />}
                            <span>{planDisplay.name}</span>
                          </span>
                        </div>
                      </div>

                      {/* Description */}
                      <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                        {f.description}
                      </p>

                      {/* Footer Action / Status Strip */}
                      <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-[10px]">
                        {((f as any).isTestFrame || f.categoryLabel === 'TEST_FRAMES') && (isMaster || isAdmin) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTestFrame((f as any).rawDynamicFrame || f);
                            }}
                            className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-[9px] cursor-pointer"
                          >
                            एडिट करें
                          </button>
                        )}
                        {isUnlocked ? (
                          <span className={`font-bold flex items-center gap-1 ${isSelected ? 'text-yellow-400' : 'text-emerald-400'}`}>
                            {isSelected ? '✓ एक्टिव टेम्पलेट' : 'क्लिक करके चुनें'}
                          </span>
                        ) : cfg.coinPrice && cfg.coinPrice > 0 ? (
                          <button
                            type="button"
                            disabled={isUnlockingFrame === f.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCoinUnlock(f.id, cfg.coinPrice!);
                            }}
                            className="w-full py-1 px-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black rounded-lg text-[10px] flex items-center justify-center gap-1 shadow-md hover:brightness-110 active:scale-95 cursor-pointer"
                          >
                            <span>🪙</span>
                            <span>{isUnlockingFrame === f.id ? 'अनलॉक हो रहा है...' : `${cfg.coinPrice} सिक्के से अनलॉक करें`}</span>
                          </button>
                        ) : (
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>केवल प्रीव्यू ({planDisplay.name})</span>
                          </span>
                        )}
                        <span className="text-[9px] text-neutral-500 font-mono shrink-0 ml-1">
                          4:5 अनुपात
                        </span>
                      </div>
                    </div>
                    </React.Fragment>
                  );
                })}
                {!isAllShown && orderedFrames.length > 8 && (
                  <div className="col-span-full flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setExpandedTemplateCat(selectedFrameCategory)}
                      className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-amber-500/40 text-amber-300 text-xs font-black cursor-pointer transition"
                    >
                      ✨ सभी {orderedFrames.length} फ्रेम्स दिखाएं ({orderedFrames.length - 8} और)
                    </button>
                  </div>
                )}
                </>
                );
              })()}

            {/* Custom Frame Action Button — visible on Custom Frame category (Redirects eligible Pro/VIP users to Template Manager) */}
            {selectedFrameCategory === 'Custom Frame' && (
                <div
                  onClick={() => {
                    const isEligible = effectiveAdmin || effectiveTier === 'pro' || effectiveTier === 'ultra' || effectiveTier === 'vip' || effectiveTier === 'vip desk';
                    if (isEligible) {
                      if (typeof (window as any).setAppTab === 'function') {
                        (window as any).setAppTab('profile');
                      }
                      window.dispatchEvent(new CustomEvent('ai_news_open_template_manager'));
                    } else {
                      alert('कस्टम फ्रेम अपलोड केवल प्रो और वीआईपी डेस्क प्लान के लिए उपलब्ध है। कृपया अपना प्लान अपग्रेड करें।');
                    }
                  }}
                  className="col-span-full p-2.5 sm:p-3 rounded-xl border border-purple-500/50 bg-gradient-to-r from-purple-950/40 via-neutral-950 to-neutral-950 hover:border-purple-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all cursor-pointer relative overflow-hidden select-none shadow-md group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center shrink-0">
                      <Upload className="w-4 h-4 text-purple-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white truncate">
                          ✨ कस्टम फ्रेम अपलोडर (Custom Frame Uploader)
                        </span>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded border shrink-0 bg-purple-500/20 text-purple-300 border-purple-500/40">
                          PRO / VIP DESK
                        </span>
                      </div>
                      <p className="text-[10.5px] text-neutral-400 truncate hidden sm:block">
                        4:5 ट्रांसपेरेंट PNG, हेडर व फुटर अपलोड करने के लिए टेम्पलेट मैनेजर खोलें
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold shrink-0 transition flex items-center justify-center gap-1.5 shadow-sm group-hover:scale-105"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>फ्रेम अपलोड पोर्टल खोलें →</span>
                  </button>
                </div>
              )}

            {/* List of Saved Custom Frames */}
            {selectedFrameCategory === 'Custom Frame' &&
              (() => {
                const savedFrames = getCustomFrames(currentUser?.email);
                if (savedFrames.length === 0) return null;
                return savedFrames.map((cf) => {
                  const isApplied = card.customFrameOverlayPng === cf.assetUrl && card.frameDesign === 'custom-png';
                  return (
                    <div
                      key={cf.id}
                      onClick={() =>
                        onChange({
                          frameDesign: 'custom-png',
                          customFrameOverlayPng: cf.assetUrl,
                          showMasterBranding: false,
                        })
                      }
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer relative overflow-hidden select-none ${
                        isApplied
                          ? 'border-yellow-400 bg-yellow-500/15 text-white shadow-lg ring-2 ring-yellow-400/40'
                          : 'border-slate-800 bg-neutral-950/70 hover:border-yellow-400/60 text-neutral-300 hover:bg-neutral-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black tracking-wide truncate text-white flex items-center gap-1.5">
                          <span>🖼️</span>
                          <span className="truncate">{cf.name}</span>
                        </span>
                        {isApplied && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950">
                            सक्रिय
                          </span>
                        )}
                      </div>
                      <div className="w-full h-16 bg-neutral-900 rounded border border-neutral-800 flex items-center justify-center overflow-hidden">
                        <img src={cf.assetUrl} alt={cf.name} className="max-h-full object-contain" />
                      </div>
                      <div className="pt-1.5 border-t border-neutral-800/80 flex items-center justify-between text-[10px]">
                        <span className="text-yellow-400 font-bold">{isApplied ? 'फ्रेम लागू है' : 'फ्रेम लागू करें'}</span>
                        <span className="text-[9px] text-neutral-500 font-mono">4:5 PNG</span>
                      </div>
                    </div>
                  );
                });
              })()}

            {/* List of Favorited Templates from any category (Eligible first, Locked last) */}
            {selectedFrameCategory === 'Custom Frame' &&
              [...currentFrameOptions.filter((f) => favoriteFrameIds.includes(f.id))]
                .sort((a, b) => {
                  const aElig = (effectiveAdmin || isTemplateAvailableForUserPlan(a.id, effectiveTier, effectiveAdmin) || unlockedFrameIds.includes(a.id)) ? 0 : 1;
                  const bElig = (effectiveAdmin || isTemplateAvailableForUserPlan(b.id, effectiveTier, effectiveAdmin) || unlockedFrameIds.includes(b.id)) ? 0 : 1;
                  return aElig - bElig;
                })
                .map((f) => {
                  const isSelected = (card.frameDesign || 'graphic_001') === f.id;
                  const isPlanAllowed = isTemplateAvailableForUserPlan(f.id, effectiveTier, effectiveAdmin);
                  const isUnlocked = effectiveAdmin || isPlanAllowed || unlockedFrameIds.includes(f.id);
                  const cfg = getTemplateConfig(f.id);
                  const planDisplay = cfg.allowedPlans.includes('BASIC') 
                    ? { name: 'BASIC', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' }
                    : cfg.allowedPlans.includes('ADVANCED')
                    ? { name: 'ADVANCE', color: 'bg-blue-500/20 text-blue-400 border-blue-500/40' }
                    : cfg.allowedPlans.includes('PRO')
                    ? { name: 'PRO', color: 'bg-purple-500/20 text-purple-400 border-purple-500/40' }
                    : { name: 'VIP', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };

                  return (
                    <div
                      key={`fav_${f.id}`}
                      onClick={() => {
                        const rawMatch = f.rawDynamicFrame || (!isBasicNewsTheme(f.id) ? (dynamicFramesRaw.find((d) => d.id === f.id || d.name === f.name) || getDynamicFrameById(f.id)) : undefined);
                        const match = rawMatch ? normalizeDynamicFrame(rawMatch) : undefined;
                        const isBayanbaziCat = Boolean(
                          match?.isStatementFrame ||
                          match?.newsFrameCategory === 'bayanbazi' ||
                          normCatForLock === 'बयानबाजी'
                        );
                        const updates: any = {
                          frameDesign: f.id,
                          customDynamicFrame: match ? match : null,
                          aspectRatio: (match?.aspectRatio as any) || f.aspectRatio || card.aspectRatio || '4:5',
                          customFrameOverlayPng: undefined,
                          logoX: undefined,
                          logoY: undefined,
                          isTestMode: false,
                          ...(!isBayanbaziCat
                            ? {
                                speakerName: '',
                                speakerDesignation: '',
                                speakerTitle: '',
                                secondSpeakerName: '',
                                secondSpeakerDesignation: '',
                                secondSpeakerQuote: '',
                                secondSpeakerPhoto: '',
                              }
                            : {}),
                          ...(isPackageCat
                            ? {
                                statementBackgroundImageUrl: undefined,
                                statementBackgroundColor: undefined,
                              }
                            : {}),
                        };
                        if (match?.typographyConfig?.primaryFontFamily) {
                          updates.headlineFontFamily = match.typographyConfig.primaryFontFamily;
                        } else if (match?.textSlots?.[0]?.fontFamily) {
                          updates.headlineFontFamily = match.textSlots[0].fontFamily;
                        }
                        if (match?.typographyConfig?.primaryFontSize) {
                          updates.headlineFontSize = match.typographyConfig.primaryFontSize;
                        } else if (match?.textSlots?.[0]?.fontSize) {
                          updates.headlineFontSize = match.textSlots[0].fontSize;
                        }
                        if (!card.subHeadline && match?.statementOptions?.subheadlineText) {
                          updates.subHeadline = match.statementOptions.subheadlineText;
                        }
                        if (isPackageCat) {
                          updates.headlineTextColor = '#FFFFFF';
                          updates.textColor = '#FFFFFF';
                          updates.highlightColor = '#FFE600';
                        } else if (match?.textSlots?.[0]?.textColor) {
                          updates.headlineTextColor = match.textSlots[0].textColor;
                        }
                        if (!card.location || !String(card.location).trim()) {
                          updates.location = formatCleanLocationText(userProfile?.district || userProfile?.city || userProfile?.location || 'भोपाल') || 'भोपाल';
                        }
                        // Authoritative Color Theme: Apply template's highlight color, or default yellow (#FFE600) for graphic_001
                        const frameHighlight = match?.primaryHighlightColor || (match as any)?.quoteHighlightColor || match?.textSlots?.[0]?.highlightColor || '#FFE600';
                        updates.highlightColor = frameHighlight;

                        const frameSamplePhoto = match?.samplePhotoUrl || match?.photoSlots?.[0]?.defaultAssetUrl;
                        if (frameSamplePhoto && (!card.images?.main || card.images.main.includes('placeholder_news_photo') || card.images.main.trim() === '')) {
                          updates.images = {
                            ...card.images,
                            main: frameSamplePhoto,
                          };
                        }
                        // Priorities 6 & 7: Authoritative Master Admin Callout & Location Badge settings
                        if (match) {
                          const calloutId = match?.calloutAssetId || match?.fullStoryCalloutConfig?.calloutAssetId || 'callout_story_details_hindi';
                          updates.selectedCalloutId = calloutId;
                          const calloutAsset = match?.fullStoryCalloutConfig?.manualCalloutAsset || (match?.fullStoryCalloutConfig as any)?.calloutAssetUrl || match?.calloutAssetUrl || getAssetLibraryItemById(calloutId)?.url;
                          if (calloutAsset) updates.customCalloutAssetUrl = calloutAsset;
                          updates.showCallout = true;
                          if (match.fullStoryCalloutConfig?.text) {
                            updates.calloutTag = match.fullStoryCalloutConfig.text;
                          } else if ((match as any).calloutTag) {
                            updates.calloutTag = (match as any).calloutTag;
                          }

                          const rawLocIdSync = match?.locationBadgeAssetId || match?.headerConfig?.locationBadgeAssetId || 'loc_style_dual_tone_split';
                          const locBadgeId = rawLocIdSync === 'loc_style_split_duotone' ? 'loc_style_dual_tone_split' : rawLocIdSync;
                          const locBadgeObj = getAssetLibraryItemById(locBadgeId);
                          updates.selectedLocationBadgeId = locBadgeId;
                          const rawLocAssetSync = match?.headerConfig?.manualLocationAsset || (match?.headerConfig as any)?.locationBadgeAssetUrl || (match?.headerConfig as any)?.locationBadgeUrl;
                          const isLegacyDotSync = typeof rawLocAssetSync === 'string' && rawLocAssetSync.startsWith('data:image/svg+xml') && !/<path[^>]*d=['"][^'"]*C/i.test(rawLocAssetSync);
                          const locAsset = (rawLocAssetSync && !isLegacyDotSync) ? rawLocAssetSync : locBadgeObj?.url;
                          updates.customLocationBadgeUrl = locAsset || undefined;
                          const resolvedLocBg = match?.headerConfig?.locationBgColor || '#DC2626';
                          updates.locationBgColor = resolvedLocBg;
                          updates.locationTextColor = resolveLocationBadgeContrastColor(
                            locBadgeObj,
                            resolvedLocBg,
                            match?.headerConfig?.locationTextColor
                          );
                          if (match?.ribbonConfig?.enabled) {
                            updates.showBreakingRibbon = true;
                          }
                          if (match?.headerConfig?.showLocation !== undefined) {
                            updates.showLocation = match.headerConfig.showLocation !== false;
                          }
                          updates.isTestMode = false;
                        } else {
                          // Basic News Themes (graphic_001..022)
                          const basicTheme = getBasicNewsTheme(f.id);
                          const isLight = Boolean(basicTheme?.isLightPlate || f.id === 'graphic_004' || f.id === 'graphic_010' || f.id === 'graphic_014' || f.id === 'graphic_016' || f.id === 'graphic_020');
                          updates.headlineTextColor = basicTheme?.headlineTextColor || (isLight ? '#0B132B' : '#FFFFFF');
                          updates.highlightColor = isLight ? (basicTheme?.headlineHighlightColor || '#DC2626') : (basicTheme?.headlineHighlightColor || '#FFE600');
                          updates.footerBgColor = basicTheme?.footerBgColor || '#FFFFFF';
                          updates.footerTextColor = basicTheme?.footerTextColor || '#0B132B';
                          updates.selectedCalloutId = 'callout_story_details_hindi';
                          const ribbonItem = getAssetLibraryItemById('callout_story_details_hindi');
                          updates.customCalloutAssetUrl = ribbonItem?.url;
                          updates.calloutTag = 'पूरी खबर डिस्क्रिप्शन में पढ़ें';
                          updates.showCallout = true;
                          updates.selectedLocationBadgeId = undefined; // authentic default pill
                          updates.customLocationBadgeUrl = undefined;
                          updates.locationTextColor = isLight ? '#FFFFFF' : '#0a0a0a';
                          updates.locationBgColor = isLight ? '#DC2626' : '#FFFFFF';
                          updates.showLocation = true;
                          updates.isTestMode = false;
                        }

                        if (match?.footerConfig?.footerWidthPct) {
                          updates.footerWidthPct = match.footerConfig.footerWidthPct;
                        }
                        onChange(updates);
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all relative overflow-hidden select-none ${
                        isNewsTypeLocked
                          ? 'border-neutral-800/50 bg-neutral-950/30 text-neutral-500 opacity-40 cursor-not-allowed'
                          : isSelected
                          ? 'border-yellow-400 bg-yellow-500/15 text-white shadow-lg ring-2 ring-yellow-400/40 cursor-pointer'
                          : isUnlocked
                          ? 'border-neutral-800 bg-neutral-950/70 hover:border-neutral-700 text-neutral-300 hover:bg-neutral-900/60 cursor-pointer'
                          : 'border-neutral-800/80 bg-neutral-950/40 text-neutral-400 hover:border-amber-500/40 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs font-black tracking-wide truncate ${isUnlocked ? 'text-white' : 'text-neutral-400'}`}>
                          {f.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => toggleFavoriteFrame(f.id, e)}
                            className="p-1 rounded-full text-red-500 hover:scale-110 cursor-pointer"
                            title="पसंदीदा से हटाएं (Remove Favorite)"
                          >
                            <Heart className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border shrink-0 flex items-center gap-1 ${planDisplay.color}`}>
                            {isUnlocked ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Lock className="w-2.5 h-2.5 text-amber-400" />}
                            <span>{planDisplay.name}</span>
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                        {f.description}
                      </p>
                      <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-[10px]">
                        <span className="text-[9px] text-amber-400 font-bold flex items-center gap-1">
                          <Heart className="w-2.5 h-2.5 fill-current" />
                          <span>पसंदीदा फ़्रेम (Favorite)</span>
                        </span>
                        {isUnlocked ? (
                          <span className={`font-bold flex items-center gap-1 ${isSelected ? 'text-yellow-400' : 'text-emerald-400'}`}>
                            {isSelected ? '✓ एक्टिव टेम्पलेट' : 'क्लिक करके चुनें'}
                          </span>
                        ) : (
                          <span className="text-amber-400 font-bold">🔒 लॉक है</span>
                        )}
                      </div>
                    </div>
                  );
                })}


          </div>
        )}

        {/* Selected Frame Plan Lock Guidance Banner (Part 11) */}
        {(() => {
          const curId = card.frameDesign || 'graphic_001';
          const curCfg = getTemplateConfig(curId);
          const isPlanAllowed = isTemplateAvailableForUserPlan(curId, effectiveTier, effectiveAdmin);
          const isUnlocked = effectiveAdmin || isPlanAllowed || unlockedFrameIds.includes(curId);
          if (!isUnlocked && curCfg) {
            const planName = curCfg.allowedPlans.includes('BASIC')
              ? 'Basic'
              : curCfg.allowedPlans.includes('ADVANCED')
              ? 'Advance'
              : curCfg.allowedPlans.includes('PRO')
              ? 'Pro'
              : 'VIP Desk';
            return (
              <div className="mt-3 p-3 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-red-500/10 border-2 border-amber-500/50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200 shadow-md animate-in fade-in">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-amber-300">
                      यह फ्रेम ({planName} प्लान) केवल प्रीव्यू के लिए है — आगे बढ़ना ("अगला चरण") लॉक है।
                    </h5>
                    <p className="text-[11px] text-amber-200/90 mt-0.5">
                      अगले चरण पर जाने या ग्राफिक डाउनलोड करने के लिए अपने पैकेज का फ्रेम चुनें, इसे कॉइन्स से अनलॉक करें, या पैकेज अपग्रेड करें।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const basicTheme = getBasicNewsTheme('graphic_001');
                    onChange({
                      frameDesign: 'graphic_001',
                      customDynamicFrame: null as any,
                      customFrameOverlayPng: undefined,
                      logoX: undefined,
                      logoY: undefined,
                      headlineTextColor: basicTheme?.headlineTextColor || '#FFFFFF',
                      highlightColor: basicTheme?.headlineHighlightColor || '#FFE600',
                      footerBgColor: basicTheme?.footerBgColor || '#FFFFFF',
                      footerTextColor: basicTheme?.footerTextColor || '#0B132B',
                      selectedLocationBadgeId: undefined,
                      customLocationBadgeUrl: undefined,
                      isTestMode: false,
                    });
                  }}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white font-black text-[11px] rounded-lg shrink-0 cursor-pointer transition active:scale-95"
                >
                  🔴 डिफ़ॉल्ट रेड थीम चुनें
                </button>
              </div>
            );
          }
          return null;
        })()}

        {/* Step 1 Mobile Nav Button */}
        {renderMobileStepNavigation(2)}
      </div>

      {card.frameDesign !== 'jacket-morning' && (
        <>
          {/* 3. Headline & Keyword Highlights - STEP 3 */}
      <div
        id="step-headline"
        style={{ scrollMarginTop: '120px' }}
        className={`bg-neutral-900/90 border border-neutral-800 rounded-xl p-4 space-y-4 scroll-mt-28 ${
          mobileViewMode === 'steps' && activeStep !== 3 ? 'hidden' : 'block'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-mono font-black">3</span>
            <Type className="w-3.5 h-3.5 text-amber-400" />
            स्टेप 3: हेडलाइन
          </span>
          <div className="flex items-center gap-2">
            {(card.frameDesign as string) !== 'jacket-morning' && (
              <span className="text-[11px] text-neutral-400 font-medium">
                अधिकतम 3 लाइनें
              </span>
            )}
          </div>
        </div>

        {/* Headline Line Formatting Helpers & Counter */}
        {(card.frameDesign as string) === 'jacket-morning' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange({ morningShowQuotes: !card.morningShowQuotes })}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  card.morningShowQuotes
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-white'
                }`}
              >
                <span>“ ”</span>
                <span>{card.morningShowQuotes ? 'उद्धरण चिह्न (Quotes): चालू' : 'उद्धरण चिह्न: बंद'}</span>
              </button>
            </div>
            <span className="text-[11px] text-amber-300 font-semibold">
              * यह शीर्षक सीधे मॉर्निंग कार्ड के सबसे ऊपर दिखेगा
            </span>
          </div>
        ) : (
        <div className="space-y-2">
        {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar') && card.frameDesign !== 'jacket-morning' && (
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2.5">
            <div className="text-xs font-black text-amber-300 flex items-center justify-between">
              <span>🌅 सुविचार स्टूडियो (केवल लोगो + फुटर व बैकग्राउंड)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                टेक्स्ट फिक्स • साइज/फॉन्ट/रंग/बैकग्राउंड बदलें
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-300 block mb-1">सॉफ्ट बैकग्राउंड बदलें (Suvichar Background Library):</span>
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {[
                  { label: 'क्रीम', hex: '#F4ECE1' },
                  { label: 'सॉफ्ट लाइट', hex: '#F1F5F9' },
                  { label: 'प्रातः गोल्ड', hex: '#FEF3C7' },
                  { label: 'पीस ब्लू', hex: '#E0F2FE' },
                ].map((bg) => (
                  <button
                    key={bg.hex}
                    type="button"
                    onClick={() => onChange({ statementBackgroundColor: bg.hex, statementBackgroundImageUrl: undefined })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      !card.statementBackgroundImageUrl && card.statementBackgroundColor === bg.hex
                        ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                        : 'border-slate-700 text-slate-300 bg-slate-900'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: bg.hex }} />
                    {bg.label}
                  </button>
                ))}
              </div>
              {bgLibraryItems.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {bgLibraryItems.map((item) => {
                    const isSel = card.statementBackgroundImageUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            statementBackgroundImageUrl: item.url,
                            statementBackgroundColor: undefined,
                            ...getBgAutoContrastPatch({ name: item.name, url: item.url, theme: item.theme, bgTheme: (item as any).bgTheme }),
                          })
                        }
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          isSel ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700'
                        }`}
                        title={item.name}
                      >
                        <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>कस्टम बैकग्राउंड अपलोड करें</span>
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
                          onChange({ statementBackgroundImageUrl: String(ev.target.result), statementBackgroundColor: undefined });
                        }
                      };
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xs">
                  <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                    ओपेसिटी: {Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}
                    onChange={(e) => onChange({ suvicharBgOpacity: Number(e.target.value) / 100 })}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        {(card.newsType === 'text_breaking' || currentDynamicFrame?.newsFrameCategory === 'text_breaking') && (
          <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 space-y-2.5">
            <div className="text-xs font-black text-red-300 flex items-center justify-between">
              <span>⚡ टेक्स्ट ब्रेकिंग नियंत्रण (Breaking Studio)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-200 border border-red-500/30">
                रिबन व मल्टी-बैकग्राउंड सक्रिय
              </span>
            </div>
            {Array.isArray(card.headlineOptions) && card.headlineOptions.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-300 block">5 ब्रेकिंग हेडलाइन विकल्प (चुनें):</span>
                <div className="flex flex-col gap-1">
                  {card.headlineOptions.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => onChange({ headline: opt, formattedHeadline: opt })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border text-left transition cursor-pointer ${
                        card.headline === opt
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      {oIdx + 1}. {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {Array.isArray(card.subheadlineOptions) && card.subheadlineOptions.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-amber-300 block">सब-हेडलाइन विकल्प (चुनें):</span>
                <div className="flex flex-col gap-1">
                  {card.subheadlineOptions.map((subOpt, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => onChange({ subHeadline: subOpt })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border text-left transition cursor-pointer ${
                        card.subHeadline === subOpt
                          ? 'bg-red-600 text-white border-red-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-red-400/60'
                      }`}
                    >
                      {sIdx + 1}. {subOpt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className="text-[10px] font-bold text-slate-300 block mb-0.5">ब्रेकिंग विवरण / सब-हेडलाइन (वैकल्पिक — हेडलाइन के नीचे):</label>
              <textarea
                value={card.subHeadline || ''}
                onChange={(e) => onChange({ subHeadline: e.target.value })}
                placeholder="विस्तृत ब्रेकिंग विवरण लिखें या खाली छोड़ें..."
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-300 block mb-1">बैकग्राउंड रंग बदलें (Change Background):</span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onChange(getBgAutoContrastPatch())}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                    !card.statementBackgroundImageUrl && !card.statementBackgroundColor
                      ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                      : 'border-slate-700 text-slate-300 bg-slate-900'
                  }`}
                >
                  डिफ़ॉल्ट (फ्रेम मूल)
                </button>
                {[
                  { label: 'लाइट', hex: '#F1F5F9', theme: 'light' },
                  { label: 'क्रीम', hex: '#F4ECE1', theme: 'light' },
                  { label: 'ब्रेकिंग रेड', hex: '#991B1B', theme: 'dark' },
                  { label: 'डार्क', hex: '#0F172A', theme: 'dark' },
                  { label: 'नीला', hex: '#1E3A8A', theme: 'dark' },
                ].map((bg) => (
                  <button
                    key={bg.hex}
                    type="button"
                    onClick={() =>
                      onChange({
                        statementBackgroundColor: bg.hex,
                        statementBackgroundImageUrl: undefined,
                        ...getBgAutoContrastPatch({ color: bg.hex, theme: bg.theme }),
                      })
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      !card.statementBackgroundImageUrl && card.statementBackgroundColor === bg.hex
                        ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                        : 'border-slate-700 text-slate-300 bg-slate-900'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: bg.hex }} />
                    {bg.label}
                  </button>
                ))}
              </div>
              {bgLibraryItems.length > 0 && (
                <div className="mt-2 pt-2 border-t border-red-500/20 flex items-center gap-2 overflow-x-auto pb-1">
                  {bgLibraryItems.slice(0, 12).map((item) => {
                    const isSel = card.statementBackgroundImageUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            statementBackgroundImageUrl: item.url,
                            statementBackgroundColor: undefined,
                            ...getBgAutoContrastPatch({ name: item.name, url: item.url, theme: item.theme, bgTheme: (item as any).bgTheme }),
                          })
                        }
                        className={`w-10 h-10 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          isSel ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700'
                        }`}
                        title={item.name}
                      >
                        <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>कस्टम बैकग्राउंड अपलोड करें</span>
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
                          onChange({ statementBackgroundImageUrl: String(ev.target.result), statementBackgroundColor: undefined });
                        }
                      };
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xs">
                  <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                    ओपेसिटी: {Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}
                    onChange={(e) => onChange({ suvicharBgOpacity: Number(e.target.value) / 100 })}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        {(card.newsType === 'package_frame' || currentDynamicFrame?.newsFrameCategory === 'package_frame') &&
          !(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
          <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2">
            <div className="text-xs font-black text-amber-300 flex items-center justify-between">
              <span>पैकेज फ्रेम नियंत्रण (Package Frame Header)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                केवल पैकेज फ्रेम्स सक्रिय
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <label className="text-[10px] font-bold text-slate-300 block">सब-हेडलाइन (Subheadline — हेडर में हेडलाइन के नीचे):</label>
                {!frameHasSubheadline && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700 font-bold">
                    इस फ्रेम में सब-हेडलाइन नहीं है
                  </span>
                )}
              </div>
              <input
                type="text"
                disabled={!frameHasSubheadline}
                value={frameHasSubheadline ? (card.subHeadline || '') : ''}
                onChange={(e) => onChange({ subHeadline: e.target.value })}
                placeholder={frameHasSubheadline ? 'संदर्भ / सब-हेडलाइन लिखें...' : 'इस फ्रेम में सब-हेडलाइन नहीं है'}
                className={`w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white ${
                  !frameHasSubheadline ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">वक्ता नाम व उपनाम फ़ॉन्ट:</span>
                <select
                  value={card.speakerFontFamily || 'Noto Sans Devanagari'}
                  onChange={(e) => onChange({ speakerFontFamily: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white cursor-pointer"
                >
                  <option value="Noto Sans Devanagari">Noto Sans Devanagari (साफ़)</option>
                  <option value="Baloo 2">Baloo 2 (बोल्ड)</option>
                  <option value="Khand">Khand (हेडलाइन)</option>
                  <option value="Hind">Hind (समाचार)</option>
                  <option value="Poppins">Poppins (मॉडर्न)</option>
                  <option value="Tiro Devanagari Hindi">Tiro Devanagari (क्लासिक)</option>
                  <option value="Kalam">Kalam (हस्तलेख)</option>
                </select>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">टेक्स्ट अलाइनमेंट (हेडलाइन व सब-हेडलाइन):</span>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'left', label: 'लेफ्ट' },
                    { id: 'center', label: 'सेंटर' },
                    { id: 'right', label: 'राइट' },
                  ] as const).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => onChange({ headlineAlignment: al.id, subHeadlineAlignment: al.id })}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                        (card.headlineAlignment || 'center') === al.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="pt-1 border-t border-amber-500/20 space-y-1.5">
              <span className="text-[10px] font-bold text-amber-200 block">🎨 बैकग्राउंड लाइब्रेरी (Package Frame Background):</span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => onChange(getBgAutoContrastPatch())}
                  className={`relative w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                    !card.statementBackgroundImageUrl && !card.statementBackgroundColor
                      ? 'border-amber-400 ring-2 ring-amber-400/50'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                  title="डिफ़ॉल्ट (फ्रेम मूल)"
                >
                  <img
                    src="/assets/default_crimson_pattern_bg.jpg"
                    alt="डिफ़ॉल्ट"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[8px] font-black text-white text-center py-0.5 leading-none">
                    डिफ़ॉल्ट
                  </span>
                </button>
                {bgLibraryItems
                  .filter((bg) => !Array.isArray(bg.targetModes) || bg.targetModes.length === 0 || bg.targetModes.includes('package_frame'))
                  .map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        statementBackgroundImageUrl: bg.url,
                        statementBackgroundColor: undefined,
                        ...getBgAutoContrastPatch({ name: bg.name, url: bg.url, theme: bg.theme, bgTheme: (bg as any).bgTheme }),
                      })
                    }
                    className={`w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                      card.statementBackgroundImageUrl === bg.url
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
          </div>
        )}
        {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
          <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-2.5">
            <div className="text-xs font-black text-rose-300 flex items-center justify-between">
              <span>बयानबाजी नियंत्रण (Statement / Quote Studio)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/30">
                केवल बयानबाजी फ्रेम्स सक्रिय
              </span>
            </div>
            {Array.isArray(card.statementQuotes) && card.statementQuotes.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-300 block">क्विक बयान चुनें (Quick Select Quote):</span>
                <div className="flex flex-wrap gap-1.5">
                  {card.statementQuotes.map((q, qIdx) => (
                    <button
                      key={qIdx}
                      type="button"
                      onClick={() => onChange({ headline: q, formattedHeadline: q })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border text-left transition cursor-pointer ${
                        card.headline === q
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      {q.length > 55 ? `${q.slice(0, 55)}...` : q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-300 block mb-0.5">वक्ता का नाम (Name):</label>
                <input
                  type="text"
                  value={card.speakerName || ''}
                  onChange={(e) => onChange({ speakerName: e.target.value })}
                  placeholder="जैसे: नेहा बोरा"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-300 block mb-0.5">उपनाम / पद (Designation):</label>
                <input
                  type="text"
                  value={card.speakerDesignation || ''}
                  onChange={(e) => onChange({ speakerDesignation: e.target.value })}
                  placeholder="जैसे: राष्ट्रीय अध्यक्ष, AISA"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-300 block mb-0.5">सब-हेडलाइन (Subheadline - वैकल्पिक):</label>
              <input
                type="text"
                value={card.subHeadline || ''}
                onChange={(e) => onChange({ subHeadline: e.target.value })}
                placeholder="संदर्भ / सब-हेडलाइन लिखें..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">वक्ता नाम व उपनाम फ़ॉन्ट:</span>
                <select
                  value={card.speakerFontFamily || 'Noto Sans Devanagari'}
                  onChange={(e) => onChange({ speakerFontFamily: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white cursor-pointer"
                >
                  <option value="Noto Sans Devanagari">Noto Sans Devanagari (साफ़)</option>
                  <option value="Baloo 2">Baloo 2 (बोल्ड)</option>
                  <option value="Khand">Khand (हेडलाइन)</option>
                  <option value="Hind">Hind (समाचार)</option>
                  <option value="Poppins">Poppins (मॉडर्न)</option>
                  <option value="Tiro Devanagari Hindi">Tiro Devanagari (क्लासिक)</option>
                  <option value="Kalam">Kalam (हस्तलेख)</option>
                </select>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">टेक्स्ट अलाइनमेंट (हेडलाइन व सब-हेडलाइन):</span>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'left', label: 'लेफ्ट' },
                    { id: 'center', label: 'सेंटर' },
                    { id: 'right', label: 'राइट' },
                  ] as const).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => onChange({ headlineAlignment: al.id, subHeadlineAlignment: al.id })}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                        (card.headlineAlignment || 'center') === al.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-300 block mb-1">बैकग्राउंड रंग बदलें (Change Background):</span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onChange({ statementBackgroundColor: undefined, statementBackgroundImageUrl: undefined })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                    !card.statementBackgroundImageUrl && !card.statementBackgroundColor
                      ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                      : 'border-slate-700 text-slate-300 bg-slate-900'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full border border-white/30 bg-gradient-to-br from-rose-700 to-slate-900" />
                  डिफ़ॉल्ट (फ्रेम मूल)
                </button>
                {[
                  { label: 'लाइट (Light)', hex: '#F1F5F9' },
                  { label: 'क्रीम (Cream)', hex: '#F4ECE1' },
                  { label: 'लाल (Crimson)', hex: '#991B1B' },
                  { label: 'गहरा लाल (Red)', hex: '#C81E1E' },
                  { label: 'डार्क (Dark)', hex: '#0F172A' },
                  { label: 'नीला (Royal)', hex: '#1E3A8A' },
                ].map((bg) => (
                  <button
                    key={bg.hex}
                    type="button"
                    onClick={() => onChange({ statementBackgroundColor: bg.hex, statementBackgroundImageUrl: undefined })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      !card.statementBackgroundImageUrl && card.statementBackgroundColor === bg.hex
                        ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                        : 'border-slate-700 text-slate-300 bg-slate-900'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: bg.hex }} />
                    {bg.label}
                  </button>
                ))}
              </div>
              {(() => {
                const activeModeKey = card.newsType || (currentDynamicFrame?.isStatementFrame ? 'bayanbazi' : 'bayanbazi');
                const matchingBgImgs = bgLibraryItems.filter(
                  (it) => !Array.isArray(it.targetModes) || it.targetModes.length === 0 || it.targetModes.includes(activeModeKey)
                );
                return (
                  <div className="mt-2 pt-2 border-t border-rose-500/20">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold text-emerald-300">
                        बैकग्राउंड लाइब्रेरी:
                      </span>
                      {(effectiveAdmin || effectiveTier === 'ultra') ? (
                        <label className="px-2 py-0.5 rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold cursor-pointer flex items-center gap-1">
                          <Upload className="w-3 h-3" />
                          <span>+ बैकग्राउंड अपलोड</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                const dataUrl = ev.target?.result as string;
                                if (dataUrl) onChange({ statementBackgroundImageUrl: dataUrl });
                              };
                              reader.readAsDataURL(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-400 text-[9px] font-bold flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          <span>अपलोड केवल VIP Desk हेतु</span>
                        </span>
                      )}
                    </div>
                    {matchingBgImgs.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {matchingBgImgs.map((bgItem) => {
                        const isSel = card.statementBackgroundImageUrl === bgItem.url;
                        return (
                          <button
                            key={bgItem.id}
                            type="button"
                            onClick={() => onChange({ statementBackgroundImageUrl: bgItem.url })}
                            className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                              isSel ? 'border-amber-400 ring-2 ring-amber-400/50 scale-105' : 'border-slate-700 opacity-80 hover:opacity-100'
                            }`}
                            title={bgItem.name}
                          >
                            <img src={bgItem.url} alt={bgItem.name} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const raw = (card.headline || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
                if (!raw) return;
                const words = raw.split(' ').filter(Boolean);
                if (words.length < 3) return;

                let break1 = -1;
                for (let i = 0; i < words.length - 2; i++) {
                  if (words[i].endsWith(':') || words[i].endsWith(';') || words[i] === ':' || words[i] === '-') {
                    break1 = i + 1;
                    break;
                  }
                }
                if (break1 === -1 || break1 > Math.ceil(words.length * 0.55)) {
                  const target1 = Math.round(words.length / 3);
                  break1 = target1;
                  for (let i = Math.max(1, target1 - 2); i <= Math.min(words.length - 2, target1 + 2); i++) {
                    if (words[i].endsWith(',') || words[i].endsWith(';')) {
                      break1 = i + 1;
                      break;
                    }
                  }
                }

                const remainingWords = words.length - break1;
                let break2 = break1 + Math.round(remainingWords / 2);
                for (let i = break1 + 1; i < words.length - 1; i++) {
                  if (words[i].endsWith(',') || words[i].endsWith(';') || words[i].endsWith(':')) {
                    break2 = i + 1;
                    break;
                  }
                }

                const line1 = words.slice(0, break1).join(' ');
                const line2 = words.slice(break1, break2).join(' ');
                const line3 = words.slice(break2).join(' ');
                const formatted = `${line1}\n${line2}\n${line3}`;

                onChange({
                  headline: formatted,
                  formattedHeadline: formatted,
                });
              }}
              className="px-2.5 py-1 bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-black rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
              title="हेडलाइन को संतुलित 3 लाइनों में विभाजित करें"
            >
              <Sparkles className="w-3.5 h-3.5 text-neutral-950" />
              <span>✨ 3 लाइनें</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const raw = (card.headline || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
                if (!raw) return;
                const words = raw.split(' ').filter(Boolean);
                if (words.length < 4) {
                  // If fewer than 4 words, pad or split cleanly
                  const formatted = words.join('\n');
                  onChange({
                    headline: formatted,
                    formattedHeadline: formatted,
                  });
                  return;
                }

                const q1 = Math.max(1, Math.floor(words.length / 4));
                const q2 = Math.max(q1 + 1, Math.floor(words.length / 2));
                const q3 = Math.max(q2 + 1, Math.floor((words.length * 3) / 4));

                const line1 = words.slice(0, q1).join(' ');
                const line2 = words.slice(q1, q2).join(' ');
                const line3 = words.slice(q2, q3).join(' ');
                const line4 = words.slice(q3).join(' ');
                const formatted = `${line1}\n${line2}\n${line3}\n${line4}`;

                onChange({
                  headline: formatted,
                  formattedHeadline: formatted,
                });
              }}
              className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white font-black rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
              title="हेडलाइन को संतुलित 4 लाइनों में विभाजित करें"
            >
              <Sparkles className="w-3.5 h-3.5 text-white" />
              <span>✨ 4 लाइनें</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const raw = (card.headline || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
                if (!raw) return;
                const words = raw.split(' ').filter(Boolean);
                if (words.length < 2) return;

                const half = Math.round(words.length / 2);
                let breakIdx = half;
                for (let i = Math.max(1, half - 2); i <= Math.min(words.length - 2, half + 2); i++) {
                  if (words[i].endsWith(':') || words[i].endsWith(',') || words[i].endsWith(';')) {
                    breakIdx = i + 1;
                    break;
                  }
                }

                const line1 = words.slice(0, breakIdx).join(' ');
                const line2 = words.slice(breakIdx).join(' ');
                const formatted = `${line1}\n${line2}`;

                onChange({
                  headline: formatted,
                  formattedHeadline: formatted,
                });
              }}
              className="px-2.5 py-1 bg-blue-500 hover:bg-blue-400 text-white font-black rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
              title="हेडलाइन को संतुलित 2 लाइनों में विभाजित करें"
            >
              <Sparkles className="w-3.5 h-3.5 text-white" />
              <span>✨ 2 लाइनें</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const raw = (card.headline || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
                if (!raw) return;
                const words = raw.split(' ').filter(Boolean);
                const linesCount = words.length >= 12 ? 4 : words.length >= 7 ? 3 : 2;
                const chunkSize = Math.ceil(words.length / linesCount);
                const balancedLines: string[] = [];
                for (let i = 0; i < words.length; i += chunkSize) {
                  balancedLines.push(words.slice(i, i + chunkSize).join(' '));
                }
                const balancedText = balancedLines.join('\n');
                const autoSize = raw.length > 90 ? 44 : raw.length > 65 ? 50 : raw.length > 40 ? 58 : 66;
                onChange({
                  headline: balancedText,
                  formattedHeadline: balancedText,
                  headlineFontSize: autoSize,
                });
              }}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
              title="हेडलाइन की लाइनें व फ़ॉन्ट साइज ऑटो-बैलेंस करें"
            >
              <span>⚖️ टेक्स्ट बैलेंस</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const single = (card.headline || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
                onChange({
                  headline: single,
                  formattedHeadline: single,
                });
              }}
              className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-medium rounded-lg text-xs transition-all cursor-pointer"
              title="लाइन ब्रेक हटाकर 1 लाइन करें"
            >
              1 लाइन (ऑटो)
            </button>
          </div>

          {/* Line Count Indicator */}
          {(() => {
            const count = (card.headline || '').split(/\r?\n/).filter((l) => l.trim().length > 0).length;
            return (
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                  count === 4
                    ? 'bg-purple-950 text-purple-400 border-purple-700/60'
                    : count === 3
                    ? 'bg-green-950 text-green-400 border-green-700/60'
                    : count === 2
                    ? 'bg-blue-950 text-blue-400 border-blue-700/60'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                }`}
              >
                {count === 4 ? '✨ 4 लाइनें सेट हैं' : count === 3 ? '✅ 3 लाइनें सेट हैं' : count === 2 ? '⚡ 2 लाइनें सेट हैं' : '1 लाइन (ऑटो रैप)'}
              </span>
            );
          })()}
        </div>
        </div>
        )}

        {/* Textarea for headline */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-neutral-400 font-medium">
              हेडलाइन लिखें:
            </label>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                countCharacters((card.headline || '').replace(/\r?\n/g, ' ')) > 140
                  ? 'bg-rose-950/80 text-rose-300 border-rose-700/60 font-bold'
                  : countCharacters((card.headline || '').replace(/\r?\n/g, ' ')) > 100
                  ? 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                  : 'bg-neutral-900 text-yellow-400 border-neutral-800'
              }`}>
                {countCharacters((card.headline || '').replace(/\r?\n/g, ' '))} / 200 अक्षर
              </span>
              <VoiceInputButton
                onTranscript={(transcript) => {
                  const current = card.headline ? `${card.headline} ${transcript}` : transcript;
                  onChange({
                    headline: current,
                    formattedHeadline: current,
                  });
                }}
                title="बोलकर हेडलाइन लिखें (Voice Typing)"
              />
            </div>
          </div>
          <textarea
            rows={3}
            maxLength={200}
            value={card.headline}
            onChange={(e) => {
              const newHeadline = e.target.value;
              onChange({
                headline: newHeadline,
                formattedHeadline: newHeadline, // reset formatted
              });
            }}
            placeholder="यहाँ अपनी मुख्य खबर की हेडलाइन दर्ज करें (उदा. कृपया स्टेप 5 में जाकर अपनी मुख्य खबर का शीर्षक दर्ज करें...)"
            className="w-full bg-neutral-950 border border-neutral-700 rounded-lg p-3 text-base text-white font-['Baloo_2'] focus:border-yellow-400 focus:outline-none leading-relaxed"
          />
          {/* Live Editorial Validation Warning Banner - संपादकीय गुणवत्ता चेतावनी removed from UI view per user requirements */}
          {(() => {
            const currentHeadline = (card.headline || '').replace(/\r?\n/g, ' ').trim();
            if (!currentHeadline) return null;
            const pubList = [
              ...(card.sourcePublisherNames || []),
              card.publisherName || ''
            ].filter(Boolean);
            // संपादकीय गुणवत्ता चेतावनी (Editorial Warning)
            return null;
          })()}
          <p className="text-[10px] text-neutral-400 mt-1">
            💡 <b>सुझाव:</b> हेडलाइन को 3 लाइनों में करने के लिए कीबोर्ड पर <b>Enter</b> दबाकर लाइन तोड़ सकते हैं, या ऊपर <b>'3 लाइनों में बांटें'</b> बटन पर क्लिक करें। माइक बटन से बोलकर भी टाइप कर सकते हैं।
          </p>
        </div>

        {/* Subheadline Input Box right below Headline whenever frame supports Subheadline */}
        {frameHasSubheadline && (
          <div className="p-2.5 bg-neutral-950/90 border border-cyan-500/30 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs text-cyan-300 font-bold">
                सब-हेडलाइन लिखें (Subheadline):
              </label>
              <span className="text-[10px] text-neutral-400 font-mono">
                {(card.subHeadline || card.morningThoughtQuote || '').length} अक्षर
              </span>
            </div>
            <textarea
              rows={2}
              value={card.subHeadline ?? card.morningThoughtQuote ?? ''}
              onChange={(e) => onChange({ subHeadline: e.target.value, morningThoughtQuote: e.target.value })}
              placeholder="यहाँ अपनी सब-हेडलाइन या सुविचार कोट लिखें..."
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg p-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none leading-relaxed"
            />
          </div>
        )}

        {/* Quote Speaker Attribution Input (for Quote Jacket) */}
        {card.frameDesign === 'jacket-quote' && (() => {
          const detected = extractLeaderFromHeadline(card.headline || '');
          const effective = getEffectiveSpeaker(card.speakerName, card.speakerTitle, card.headline);

          return (
            <div className="p-3 bg-neutral-950 border border-yellow-500/40 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-yellow-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                  <span>वक्ता / नेता का नाम व पद (बयान कोटेशन):</span>
                </span>
                {detected.name && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        speakerName: detected.name,
                        speakerTitle: detected.title,
                      })
                    }
                    className="text-[11px] font-bold text-yellow-400 hover:text-yellow-300 bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/30 px-2 py-0.5 rounded transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>ऑटो-डिटेक्ट: {detected.name}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-neutral-400">वक्ता का नाम:</label>
                    <VoiceInputButton
                      onTranscript={(transcript) => onChange({ speakerName: transcript })}
                      title="बोलकर नाम लिखें"
                    />
                  </div>
                  <input
                    type="text"
                    value={card.speakerName || ''}
                    onChange={(e) => onChange({ speakerName: e.target.value })}
                    placeholder={detected.name ? `उदा. ${detected.name}` : 'उदा. दिग्विजय सिंह'}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-yellow-400 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-neutral-400">पद / पदवी / परिचय:</label>
                    <VoiceInputButton
                      onTranscript={(transcript) => onChange({ speakerTitle: transcript })}
                      title="बोलकर पद लिखें"
                    />
                  </div>
                  <input
                    type="text"
                    value={card.speakerTitle || ''}
                    onChange={(e) => onChange({ speakerTitle: e.target.value })}
                    placeholder={detected.title ? `उदा. ${detected.title}` : 'उदा. पूर्व मुख्यमंत्री'}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-yellow-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick leader preset chips */}
              <div className="space-y-1">
                <span className="text-[10px] text-neutral-400 block font-medium">त्वरित चयन (Quick Pick):</span>
                <div className="flex flex-wrap gap-1">
                  {[
                    { name: 'दिग्विजय सिंह', title: 'पूर्व मुख्यमंत्री' },
                    { name: 'डॉ. मोहन यादव', title: 'मुख्यमंत्री, मप्र' },
                    { name: 'शिवराज सिंह चौहान', title: 'केंद्रीय मंत्री' },
                    { name: 'कमलनाथ', title: 'पूर्व मुख्यमंत्री' },
                    { name: 'अनिरुद्धाचार्य महाराज', title: 'कथावाचक' },
                    { name: 'पंडित धीरेंद्र शास्त्री', title: 'पीठाधीश्वर' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onChange({
                          speakerName: preset.name,
                          speakerTitle: preset.title,
                        })
                      }
                      className="text-[10px] bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 hover:border-yellow-400/50 text-neutral-300 hover:text-white px-2 py-0.5 rounded transition-all cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-[11px] bg-neutral-900/90 border border-neutral-800 rounded p-1.5 text-neutral-300 flex items-center justify-between">
                <span>कार्ड पर दिखेगा:</span>
                <span className="font-bold text-white">
                  {effective.name ? `— ${effective.name}${effective.title ? ` | ${effective.title}` : ''}` : 'खाली (प्रदर्शित नहीं होगा)'}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Headline Font Family Selector */}
        <div className="p-2.5 bg-neutral-950 rounded-lg border border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold flex-wrap gap-2">
            <div className="flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-yellow-400" />
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span>हेडलाइन फ़ॉन्ट:</span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-neutral-400 mr-1">अलाइन:</span>
                {([
                  { id: 'left', label: 'लेफ्ट' },
                  { id: 'center', label: 'सेंटर' },
                  { id: 'right', label: 'राइट' },
                ] as const).map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => onChange({ headlineAlignment: al.id, subHeadlineAlignment: al.id })}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                      (card.headlineAlignment || 'center') === al.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-neutral-900 text-neutral-300 border-neutral-700 hover:border-neutral-500'
                    }`}
                  >
                    {al.label}
                  </button>
                ))}
              </div>
            </div>
              <span className="text-yellow-400 font-mono text-[11px] font-bold px-2 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                {currentActiveFont}
              </span>
            </div>

            {/* Custom Font Upload Button right alongside fonts */}
            {canUploadCustomFont ? (
              <label className="text-[10px] bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-300 border border-yellow-400/50 hover:border-yellow-400 px-2.5 py-1 rounded-md font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm">
                <Upload className="w-3.5 h-3.5 text-yellow-400" />
                <span>+ कस्टम फ़ॉन्ट (VIP Desk)</span>
                <input
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2,font/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        const fontName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
                        const newFont = await registerCustomFont(fontName, file);
                        onChange({ headlineFontFamily: newFont.name });
                        alert(`कस्टम फ़ॉन्ट "${fontName}" सफलतापूर्वक अपलोड व लागू किया गया!`);
                      } catch (err: any) {
                        alert(`फ़ॉन्ट अपलोड विफल: ${err.message || err}`);
                      }
                    }
                  }}
                />
              </label>
            ) : (
              <div
                className="text-[10px] bg-neutral-900/80 text-neutral-500 border border-neutral-850 px-2 py-1 rounded-md font-medium flex items-center gap-1 opacity-70 cursor-not-allowed select-none"
                title="कस्टम फ़ॉन्ट अपलोड केवल VIP Desk पैकेज में उपलब्ध है"
              >
                <Lock className="w-3 h-3 text-neutral-500" />
                <span>+ कस्टम फ़ॉन्ट (🔒 केवल VIP Desk)</span>
              </div>
            )}
          </div>

          <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 overflow-x-auto no-scrollbar py-1">
            {allHeadlineFontChoices.map((f) => {
              const isAllowed = isFontAllowedForTier(f.id, effectiveTier, effectiveAdmin);
              const isSel = currentActiveFont === f.id;
              const tierBadge = (f as any).isCustom ? 'VIP Desk' : f.badge;

              return (
                <button
                  key={f.id}
                  type="button"
                  disabled={!isAllowed}
                  onClick={() => {
                    if (isAllowed) {
                      if (typeof document !== 'undefined' && document.fonts) {
                        const sampleDeva = 'अआइईउऊकखगघचजटठडढणतथदधनपफबभमयरलवशषसह';
                        Promise.allSettled([
                          document.fonts.load(`700 48px "${f.id}"`, sampleDeva),
                          document.fonts.load(`900 48px "${f.id}"`, sampleDeva),
                          document.fonts.load(`400 48px "${f.id}"`, sampleDeva),
                        ]).then(() => {
                          window.dispatchEvent(new CustomEvent('headline_font_loaded', { detail: { fontFamily: f.id } }));
                          window.dispatchEvent(new Event('resize'));
                        }).catch(() => {});
                      }
                      onChange({ headlineFontFamily: f.id });
                    }
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-left text-xs transition-all relative truncate flex items-center justify-between ${
                    isSel
                      ? 'border-yellow-400 bg-yellow-400/20 text-yellow-300 font-black ring-1 ring-yellow-400/50'
                      : isAllowed
                      ? 'border-neutral-800 bg-neutral-900/80 hover:border-neutral-700 text-neutral-300 cursor-pointer'
                      : 'border-neutral-900 bg-neutral-950/60 text-neutral-600 opacity-60 cursor-not-allowed select-none pointer-events-none'
                  }`}
                  style={{ fontFamily: `'${f.id}', sans-serif` }}
                  title={isAllowed ? f.label : `${f.label} (${tierBadge} पैकेज आवश्यक)`}
                >
                  <span className="text-[11px] truncate">{f.label}</span>
                  {!isAllowed && (
                    <span className="ml-1 flex items-center text-[9px] font-sans font-bold text-amber-500/80 bg-neutral-900 px-1 py-0.5 rounded border border-neutral-800 shrink-0">
                      <Lock className="w-2.5 h-2.5 mr-0.5 inline" />
                      {tierBadge}
                    </span>
                  )}
                  {isAllowed && isSel && (
                    <Check className="w-3 h-3 text-yellow-400 shrink-0 ml-1" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Headline & Subheadline Controls Split (2 Columns when Subheadline exists, Full-Width 1 Column when hidden) */}
        <div className={`grid grid-cols-1 ${frameHasSubheadline ? 'sm:grid-cols-2' : ''} gap-3 p-2.5 bg-neutral-950 rounded-lg border border-neutral-800`}>
          {/* Column 1: Headline Controls */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-black text-yellow-400 uppercase tracking-wider border-b border-neutral-800 pb-1">
              हेडलाइन सेटिंग्स (Headline)
            </div>
            {/* Headline Font Size */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-yellow-400" />
                  <span>फ़ॉन्ट साइज:</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ headlineFontSize: Math.max(14, (card.headlineFontSize || 48) - 1) })}
                    className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-yellow-400 font-mono text-[11px] font-bold px-1.5 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                    {card.headlineFontSize || 48}px
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ headlineFontSize: Math.min(120, (card.headlineFontSize || 48) + 1) })}
                    className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="14"
                max="120"
                step="1"
                value={card.headlineFontSize || 48}
                onChange={(e) => onChange({ headlineFontSize: Number(e.target.value) })}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </div>

            {/* Headline Box Style */}
            <div>
              <span className="text-[11px] text-neutral-300 font-semibold block mb-1">हेडलाइन बैकग्राउंड बॉक्स:</span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'clean' as const, label: 'क्लीन' },
                  { id: 'light' as const, label: 'लाइट बॉक्स' },
                  { id: 'dark' as const, label: 'डार्क बॉक्स' },
                ].map((opt) => {
                  const activeBox = card.headlineBoxStyle || 'clean';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ headlineBoxStyle: opt.id })}
                      className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                        activeBox === opt.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Headline Line Gap */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>लाइन गैप:</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ headlineLineGap: Math.max(0, (card.headlineLineGap ?? 0) - 1) })}
                    className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-emerald-400 font-mono text-[11px] font-bold px-1.5 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                    +{card.headlineLineGap ?? 0}px
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ headlineLineGap: Math.min(20, (card.headlineLineGap ?? 0) + 1) })}
                    className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                value={card.headlineLineGap ?? 0}
                onChange={(e) => onChange({ headlineLineGap: Number(e.target.value) })}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            {/* Headline Shadow & Outline */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-neutral-800/80">
              <div>
                <span className="text-[10px] text-neutral-400 font-semibold block mb-1">शैडो (Shadow):</span>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { val: true, label: 'ON' },
                    { val: false, label: 'OFF' },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => onChange({ headlineShadowEnabled: opt.val })}
                      className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                        (card.headlineShadowEnabled !== false) === opt.val
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 font-semibold block mb-1">आउटर लाइन (Outline):</span>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { val: true, label: 'ON' },
                    { val: false, label: 'OFF' },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => onChange({ headlineOutlineEnabled: opt.val })}
                      className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                        Boolean(card.headlineOutlineEnabled) === opt.val
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: Subheadline Controls (Hidden completely when frame has no Subheadline) */}
          {frameHasSubheadline && (
            <div className="space-y-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 sm:border-l border-neutral-800 sm:pl-3">
              <div className="text-[11px] font-black text-cyan-400 uppercase tracking-wider border-b border-neutral-800 pb-1">
                सब-हेडलाइन सेटिंग्स (Subheadline)
              </div>
              {/* Subheadline Font Size */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-cyan-400" />
                    <span>फ़ॉन्ट साइज:</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onChange({ subHeadlineFontSize: Math.max(14, (card.subHeadlineFontSize || 26) - 1) })}
                      className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-cyan-400 font-mono text-[11px] font-bold px-1.5 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                      {card.subHeadlineFontSize || 26}px
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange({ subHeadlineFontSize: Math.min(64, (card.subHeadlineFontSize || 26) + 1) })}
                      className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min="14"
                  max="64"
                  step="1"
                  value={card.subHeadlineFontSize || 26}
                  onChange={(e) => onChange({ subHeadlineFontSize: Number(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              {/* Subheadline Box Style */}
              <div>
                <span className="text-[11px] text-neutral-300 font-semibold block mb-1">सब-हेडलाइन बैकग्राउंड बॉक्स:</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'clean' as const, label: 'क्लीन' },
                    { id: 'light' as const, label: 'लाइट बॉक्स' },
                    { id: 'dark' as const, label: 'डार्क बॉक्स' },
                  ].map((opt) => {
                    const activeBox = card.subHeadlineBoxStyle || 'clean';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ subHeadlineBoxStyle: opt.id })}
                        className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          activeBox === opt.id
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subheadline Line Gap */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-300 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span>लाइन गैप:</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onChange({ subHeadlineLineGap: Math.max(0, (card.subHeadlineLineGap ?? 0) - 1) })}
                      className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-cyan-400 font-mono text-[11px] font-bold px-1.5 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                      +{card.subHeadlineLineGap ?? 0}px
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange({ subHeadlineLineGap: Math.min(20, (card.subHeadlineLineGap ?? 0) + 1) })}
                      className="w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="1"
                  value={card.subHeadlineLineGap ?? 0}
                  onChange={(e) => onChange({ subHeadlineLineGap: Number(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              {/* Subheadline Shadow & Outline */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-neutral-800/80">
                <div>
                  <span className="text-[10px] text-neutral-400 font-semibold block mb-1">शैडो (Shadow):</span>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { val: true, label: 'ON' },
                      { val: false, label: 'OFF' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() => onChange({ subHeadlineShadowEnabled: opt.val })}
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                          (card.subHeadlineShadowEnabled !== false) === opt.val
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 font-semibold block mb-1">आउटर लाइन (Outline):</span>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { val: true, label: 'ON' },
                      { val: false, label: 'OFF' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() => onChange({ subHeadlineOutlineEnabled: opt.val })}
                        className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                          Boolean(card.subHeadlineOutlineEnabled) === opt.val
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Subheadline Text Color */}
              <div className="pt-1 border-t border-neutral-800/80">
                <span className="text-[10px] text-neutral-400 font-semibold block mb-1">सब-हेडलाइन कलर:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { hex: '', label: 'Auto' },
                    { hex: '#FFFFFF', label: 'सफेद' },
                    { hex: '#0F172A', label: 'काला' },
                    { hex: '#B91C1C', label: 'लाल' },
                    { hex: '#FDE68A', label: 'गोल्ड' },
                    { hex: '#1E293B', label: 'स्लेट' },
                  ].map((c) => {
                    const isSel = (card.subHeadlineColor || '') === c.hex;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => onChange({ subHeadlineColor: c.hex || undefined })}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                          isSel ? 'border-cyan-400 bg-cyan-500/20 text-white' : 'border-neutral-800 bg-neutral-900 text-neutral-300'
                        }`}
                      >
                        {c.hex && <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: c.hex }} />}
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                  <input
                    type="color"
                    value={card.subHeadlineColor || '#1E293B'}
                    onChange={(e) => onChange({ subHeadlineColor: e.target.value })}
                    className="w-6 h-5 rounded border border-neutral-700 bg-neutral-900 cursor-pointer"
                    title="कस्टम कलर चुनें"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Manual Word Highlighting System */}
        <div className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3 space-y-2.5">
          <div className="text-[11px] font-semibold text-neutral-400 flex items-start justify-between gap-2">
            <div className="flex flex-col leading-snug">
              <span className="flex items-center gap-1.5 text-yellow-300 font-bold">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                <span>हाइलाइट करने के लिए</span>
              </span>
              <span className="text-[10px] text-neutral-300 pl-5">
                शब्द चयनित रंग में दिखेंगे:
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-yellow-400 text-[10px] font-bold">
                {card.highlightWords?.length || 0} शब्द हाइलाइटेड
              </span>
              {(card.highlightWords?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onChange({
                      highlightWords: [],
                      formattedHeadline: card.headline.replace(/\[yellow\]/g, '').replace(/\[\/yellow\]/g, ''),
                    });
                  }}
                  className="text-[10px] text-red-400 hover:text-red-300 font-bold underline cursor-pointer"
                >
                  सब हटाएं (Clear)
                </button>
              )}
            </div>
          </div>

          {/* Headline Text Color Picker */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-neutral-900/90 rounded-lg border border-neutral-800">
            <span className="text-[11px] text-neutral-300 font-semibold flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-cyan-400" />
              <span>टेक्स्ट कलर (Text Color):</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: 'सफेद', color: '#FFFFFF' },
                { label: 'काला', color: '#0F172A' },
                { label: 'नेवी', color: '#1E293B' },
                { label: 'पीला', color: '#FACC15' },
                { label: 'लाल', color: '#DC2626' },
                { label: 'आसमानी', color: '#38BDF8' },
              ].map((tc) => {
                const isSel = (card.headlineTextColor || '#FFFFFF').toUpperCase() === tc.color.toUpperCase();
                return (
                  <button
                    key={tc.color}
                    type="button"
                    onClick={() => onChange({ headlineTextColor: tc.color, textColor: tc.color })}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                      isSel ? 'ring-2 ring-cyan-400 font-black scale-105 shadow-sm border-white' : 'border-neutral-700 opacity-90'
                    }`}
                    style={{ backgroundColor: tc.color, color: tc.color === '#FFFFFF' || tc.color === '#FACC15' || tc.color === '#38BDF8' ? '#0F172A' : '#FFFFFF' }}
                  >
                    <span>{tc.label}</span>
                    {isSel && <span>✓</span>}
                  </button>
                );
              })}
              <input
                type="color"
                value={card.headlineTextColor || '#FFFFFF'}
                onChange={(e) => onChange({ headlineTextColor: e.target.value, textColor: e.target.value })}
                className="w-6 h-6 rounded border border-neutral-700 bg-transparent cursor-pointer"
                title="कस्टम टेक्स्ट कलर चुनें"
              />
            </div>
          </div>

          {/* Highlight Color Picker */}
          {effectiveTier === 'basic' && !effectiveAdmin ? (
            <div className="p-2.5 bg-neutral-900/90 rounded-lg border border-neutral-800 text-[11px] text-amber-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>🔒 हेडलाइन कीवर्ड हाइलाइट केवल एडवांस, प्रो और वीआईपी डेस्क में उपलब्ध है।</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-neutral-900/90 rounded-lg border border-neutral-800">
              <span className="text-[11px] text-neutral-300 font-semibold flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-yellow-400" />
                <span>हाइलाइट रंग:</span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {HIGHLIGHT_COLOR_PRESETS.map((hc) => {
                  const isSel = (card.highlightColor || '#FFE600').toUpperCase() === hc.color.toUpperCase();
                  return (
                    <button
                      key={hc.color}
                      type="button"
                      onClick={() => onChange({ highlightColor: hc.color })}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                        isSel ? 'ring-2 ring-yellow-400 font-black scale-105 shadow-sm' : 'border-neutral-700 opacity-90'
                      } ${hc.bg} ${hc.text}`}
                    >
                      <span>{hc.label}</span>
                      {isSel && <span>✓</span>}
                    </button>
                  );
                })}
                {/* Pro & VIP Desk: Set as Primary Highlight Color button */}
                {(effectiveAdmin || effectiveTier === 'professional' || effectiveTier === 'ultra') && (
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem('primary_highlight_color', card.highlightColor || '#FFE600');
                      alert(`प्राथमिक हाइलाइट रंग (${card.highlightColor || '#FFE600'}) सेव हो गया है।`);
                    }}
                    className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-bold hover:bg-amber-500/30 cursor-pointer"
                    title="इस रंग को अपना डिफ़ॉल्ट हाइलाइट रंग बनाएं"
                  >
                    ★ प्राथमिक बनाएं
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Direct Manual Input to customize or type words */}
          <div>
            <input
              type="text"
              value={(card.highlightWords || []).join(', ')}
              onChange={(e) => {
                const raw = e.target.value;
                const newWords = raw
                  .split(/[,،]+/)
                  .map((w) => w.trim())
                  .filter(Boolean);
                const formatted = buildFormattedHeadline(card.headline, newWords);
                onChange({
                  highlightWords: newWords,
                  formattedHeadline: formatted,
                });
              }}
              placeholder="उदा. सड़क हादसा, 15 की मौत (कॉमा लगाकर शब्द लिखें)"
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-yellow-300 focus:border-yellow-400 focus:outline-none font-bold"
            />
            <p className="text-[10px] text-neutral-400 mt-1">
              * अपनी पसंद का कोई भी शब्द यहां कॉमा (,) लगाकर टाइप करें, या नीचे हेडलाइन के शब्दों पर क्लिक करें:
            </p>
          </div>

          {/* Clickable Word Chips from Headline */}
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-neutral-900 rounded-lg border border-neutral-800">
            {(() => {
              const { words, highlightedIndices } = getHeadlineTokensWithHighlights();
              return words.map((word, wIdx) => {
                const isSelected = highlightedIndices.has(wIdx);
                return (
                  <button
                    key={`${word}-${wIdx}`}
                    type="button"
                    onClick={() => toggleWordHighlightByIndex(wIdx)}
                    className={`px-2 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-yellow-400 text-neutral-950 shadow-sm font-extrabold ring-1 ring-yellow-400'
                        : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                    }`}
                    title={isSelected ? 'क्लिक करके हाइलाइट हटाएं' : 'क्लिक करके पीला रंग दें'}
                  >
                    {word} {isSelected && '✓'}
                  </button>
                );
              });
            })()}
          </div>
        </div>

        {/* Advanced Custom Text Overlays (Hidden if dynamic frame has no custom text slot) */}
        {(!currentDynamicFrame || currentDynamicFrame.textSlots?.some((t) => t.role === 'custom')) && (
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-yellow-400" />
              <span>कस्टम टेक्स्ट व फ़ॉन्ट टूल्स</span>
            </span>
            <button
              type="button"
              onClick={() => {
                const newId = `txt_${Date.now()}`;
                const newOverlay = {
                  id: newId,
                  text: 'विशेष बुलेटिन',
                  fontFamily: 'Baloo 2',
                  color: '#FFFFFF',
                  backgroundColor: '#DC2626',
                  fontSize: 24,
                  isBold: true,
                  boxStyle: 'curve',
                  x: 50,
                  y: 45,
                };
                onChange({
                  customTextOverlays: [...(card.customTextOverlays || []), newOverlay],
                });
              }}
              className="py-1 px-2.5 bg-yellow-400 hover:bg-yellow-300 text-neutral-950 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer transition shadow-sm active:scale-95"
            >
              <span>+ नया टेक्स्ट जोड़ें</span>
            </button>
          </div>

          {(!card.customTextOverlays || card.customTextOverlays.length === 0) ? (
            <p className="text-xs text-neutral-500 py-1 italic">
              कार्ड पर अतिरिक्त टेक्स्ट, कस्टम फ़ॉन्ट, रंगीन पट्टी या स्टिकर जोड़ने के लिए ऊपर "+ नया टेक्स्ट जोड़ें" दबाएं।
            </p>
          ) : (
            <div className="space-y-3">
              {card.customTextOverlays.map((item, index) => (
                <div key={item.id} className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2.5">
                  {/* Top bar with Label and Delete */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                      <span>🏷️ टेक्स्ट #{index + 1}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          customTextOverlays: card.customTextOverlays?.filter((t) => t.id !== item.id),
                        });
                      }}
                      className="text-red-400 hover:text-red-300 p-1 rounded hover:bg-red-500/10 cursor-pointer transition"
                      title="हटाएं (Delete)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Text Input */}
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) => {
                      const updated = card.customTextOverlays?.map((t) =>
                        t.id === item.id ? { ...t, text: e.target.value } : t
                      );
                      onChange({ customTextOverlays: updated });
                    }}
                    placeholder="कस्टम टेक्स्ट यहाँ लिखें..."
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-yellow-400 focus:outline-none"
                    style={{ fontFamily: `'${item.fontFamily || 'Baloo 2'}', sans-serif` }}
                  />

                  {/* Font Family Dropdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-neutral-400 font-semibold block mb-0.5">फ़ॉन्ट (Font):</label>
                      <select
                        value={item.fontFamily || (isBasicUser ? 'Hind' : 'Baloo 2')}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!isFontAllowedForTier(val, effectiveTier, effectiveAdmin)) return;
                          const updated = card.customTextOverlays?.map((t) =>
                            t.id === item.id ? { ...t, fontFamily: val } : t
                          );
                          onChange({ customTextOverlays: updated });
                        }}
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg p-1.5 text-xs text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
                      >
                        {allHeadlineFontChoices.map((f) => {
                          const isAllowed = isFontAllowedForTier(f.id, effectiveTier, effectiveAdmin);
                          const tierBadge = (f as any).isCustom ? 'VIP Desk' : f.badge;
                          return (
                            <option
                              key={f.id}
                              value={f.id}
                              disabled={!isAllowed}
                              className={!isAllowed ? 'text-neutral-500 bg-neutral-900' : 'text-white bg-neutral-950'}
                            >
                              {f.label}{!isAllowed ? ` 🔒 (${tierBadge})` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Font Size & Bold */}
                    <div>
                      <div className="flex justify-between text-[10px] text-neutral-400 font-semibold mb-0.5">
                        <span>साइज: {item.fontSize}px</span>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.isBold !== false}
                            onChange={(e) => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, isBold: e.target.checked } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className="accent-yellow-400 w-3 h-3"
                          />
                          <span>बोल्ड (Bold)</span>
                        </label>
                      </div>
                      <input
                        type="range"
                        min="14"
                        max="56"
                        value={item.fontSize}
                        onChange={(e) => {
                          const updated = card.customTextOverlays?.map((t) =>
                            t.id === item.id ? { ...t, fontSize: Number(e.target.value) } : t
                          );
                          onChange({ customTextOverlays: updated });
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Colors: Text Color & Background Pill Color */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {/* Text Color */}
                    <div>
                      <label className="text-[10px] text-neutral-400 font-semibold block mb-1">टेक्स्ट का रंग:</label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#FFFFFF', '#FFE600', '#EF4444', '#06B6D4', '#84CC16', '#F97316', '#000000'].map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, color: col } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className={`w-5 h-5 rounded-full border border-neutral-600 transition cursor-pointer ${
                              item.color === col ? 'ring-2 ring-yellow-400 scale-110' : ''
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                        <input
                          type="color"
                          value={item.color || '#FFFFFF'}
                          onChange={(e) => {
                            const updated = card.customTextOverlays?.map((t) =>
                              t.id === item.id ? { ...t, color: e.target.value } : t
                            );
                            onChange({ customTextOverlays: updated });
                          }}
                          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                          title="कस्टम रंग"
                        />
                      </div>
                    </div>

                    {/* Background Color */}
                    <div>
                      <label className="text-[10px] text-neutral-400 font-semibold block mb-1">बैकग्राउंड पट्टी:</label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          { col: 'transparent', label: 'सादा' },
                          { col: '#DC2626', label: 'लाल' },
                          { col: '#0F172A', label: 'नेवी' },
                          { col: '#D97706', label: 'गोल्ड' },
                          { col: '#000000', label: 'काला' },
                          { col: '#FFFFFF', label: 'सफ़ेद' },
                        ].map((bg) => (
                          <button
                            key={bg.col}
                            type="button"
                            onClick={() => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, backgroundColor: bg.col } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition cursor-pointer ${
                              (item.backgroundColor || 'transparent') === bg.col
                                ? 'bg-yellow-400 text-neutral-950 border-yellow-400'
                                : 'bg-neutral-950 text-neutral-400 border-neutral-700'
                            }`}
                          >
                            {bg.label}
                          </button>
                        ))}
                        <div className="flex items-center gap-1 ml-1">
                          <input
                            type="color"
                            value={item.backgroundColor && item.backgroundColor !== 'transparent' ? item.backgroundColor : '#DC2626'}
                            onChange={(e) => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, backgroundColor: e.target.value } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                            title="कस्टम बैकग्राउंड रंग चुनें"
                          />
                          <span className="text-[9px] text-neutral-400 font-mono">
                            {item.backgroundColor && item.backgroundColor !== 'transparent' ? item.backgroundColor : 'कस्टम'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Box Style Selector: Square, Round, Curve, News Style */}
                  {item.backgroundColor && item.backgroundColor !== 'transparent' && (
                    <div className="pt-2 border-t border-neutral-800">
                      <label className="text-[10px] text-neutral-400 font-semibold block mb-1">
                        बॉक्स स्टाइल (Box Style):
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { id: 'square', label: 'स्क्वायर', desc: 'सीधा चौकोर', icon: '⏹️' },
                          { id: 'round', label: 'राउंड', desc: 'पिल कैप्सूल', icon: '💊' },
                          { id: 'curve', label: 'कर्व', desc: 'सॉफ्ट गोल', icon: '🔲' },
                          { id: 'news_style', label: 'न्यूज़ स्टाइल', desc: 'स्लंटेड बैज', icon: '⚡' },
                        ].map((bStyle) => (
                          <button
                            key={bStyle.id}
                            type="button"
                            onClick={() => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, boxStyle: bStyle.id as any } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition flex flex-col items-center justify-center cursor-pointer ${
                              (item.boxStyle || 'curve') === bStyle.id
                                ? 'bg-amber-400 text-slate-950 border-amber-400 font-black shadow-sm'
                                : 'bg-neutral-950 text-neutral-300 border-neutral-700 hover:border-neutral-500'
                            }`}
                            title={bStyle.desc}
                          >
                            <span className="text-xs">{bStyle.icon}</span>
                            <span className="text-[9.5px] mt-0.5 truncate">{bStyle.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Position Sliders & Quick Placement */}
                  <div className="space-y-1.5 pt-1 border-t border-neutral-800 text-xs">
                    <div className="flex items-center justify-between text-[10px] text-neutral-400">
                      <span>पोजीशन (X: {item.x}% | Y: {item.y}%):</span>
                      <div className="flex items-center gap-1">
                        {[
                          { label: '↖️ टॉप', x: 25, y: 18 },
                          { label: '↗️ राइट', x: 75, y: 18 },
                          { label: '🎯 मध्य', x: 50, y: 45 },
                          { label: '🏷️ लोअर', x: 50, y: 70 },
                        ].map((pos) => (
                          <button
                            key={pos.label}
                            type="button"
                            onClick={() => {
                              const updated = card.customTextOverlays?.map((t) =>
                                t.id === item.id ? { ...t, x: pos.x, y: pos.y } : t
                              );
                              onChange({ customTextOverlays: updated });
                            }}
                            className="px-1.5 py-0.5 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 rounded border border-neutral-700 text-[9px] cursor-pointer"
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="range"
                        min="5"
                        max="95"
                        value={item.x}
                        onChange={(e) => {
                          const updated = card.customTextOverlays?.map((t) =>
                            t.id === item.id ? { ...t, x: Number(e.target.value) } : t
                          );
                          onChange({ customTextOverlays: updated });
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                        title="दाएं-बाएं (X)"
                      />
                      <input
                        type="range"
                        min="5"
                        max="95"
                        value={item.y}
                        onChange={(e) => {
                          const updated = card.customTextOverlays?.map((t) =>
                            t.id === item.id ? { ...t, y: Number(e.target.value) } : t
                          );
                          onChange({ customTextOverlays: updated });
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                        title="ऊपर-नीचे (Y)"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Step 3 Nav Buttons */}
        {renderMobileStepNavigation(3)}
      </div>

      

          {/* 4. Photo Upload & Layout Configuration - STEP 4 */}
          <div
            id="step-photo"
            style={{ scrollMarginTop: '120px' }}
            className={`bg-neutral-900/90 border border-neutral-800 rounded-xl p-4 space-y-4 scroll-mt-28 ${
              mobileViewMode === 'steps' && activeStep !== 4 ? 'hidden' : 'block'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-mono font-black">4</span>
                <LayoutGrid className="w-3.5 h-3.5 text-rose-400" />
                स्टेप 4: फोटो एवं लेआउट
              </span>
          <span className="text-xs text-yellow-400 font-medium">
            {(card.frameDesign as string) === 'jacket-morning'
              ? '🌅 मॉर्निंग जैकेट (नो फोटो लेआउट)'
              : (card.frameDesign as string) === 'jacket-text-breaking'
              ? '⚡ 100% टेक्स्ट-ड्रिवन (नो फोटो)'
              : card.layout === 'single'
              ? '1 फोटो (सिंगल)'
              : card.layout === 'split-v'
              ? '2 फोटो (35-65 अप & डाउन)'
              : card.layout === 'double'
              ? '2 फोटो (50-50 अप & डाउन)'
              : card.layout === 'double-h' || card.layout === 'split-h'
              ? '2 फोटो (लेफ्ट-राइट)'
              : card.layout === 'grid-3'
              ? '3 फोटो (2 ऊपर, 1 नीचे)'
              : card.layout === 'grid-3-bottom'
              ? '3 फोटो (1 ऊपर, 2 नीचे)'
              : card.layout === 'grid-4'
              ? '4 फोटो (2 ऊपर, 2 नीचे ग्रिड)'
              : card.layout === 'full'
              ? 'फुल स्क्रीन इमेज'
              : 'गोल सर्कल (सर्कल पोर्ट्रेट)'}
          </span>
        </div>

        {card.frameDesign === 'jacket-text-breaking' ? (
          <div className="p-4 bg-neutral-950/60 rounded-xl border border-dashed border-neutral-800 text-center py-6 space-y-1.5">
            <span className="text-2xl block">⚡</span>
            <h4 className="text-xs font-bold text-neutral-200">
              टेक्स्ट ब्रेकिंग जैकेट (100% टेक्स्ट आधारित लेआउट)
            </h4>
            <p className="text-[11px] text-neutral-400 max-w-md mx-auto">
              इस टेम्पलेट में फोटो लेआउट की आवश्यकता नहीं है। 9 बैज स्टाइल्स, कस्टम हेडर शब्द एवं बैकग्राउंड टेक्सचर आप ऊपर <b>स्टेप 1</b> में सेट कर सकते हैं।
            </p>
          </div>
        ) : (
          <div className="space-y-4">
        {/* Layout Selector Buttons */}
        {card.frameDesign === 'jacket-quote' ? (
          <div className="space-y-3">
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-xs text-yellow-300 flex items-start gap-2.5">
              <span className="text-base">📌</span>
              <div>
                <strong className="block text-yellow-300 font-bold mb-0.5">
                  बयान एवं कोटेशन टेम्पलेट: केवल सिंगल फोटो अनुमत
                </strong>
                <p className="text-neutral-300 text-[11px] leading-relaxed">
                  इस टेम्पलेट में केवल 1 मुख्य फोटो (सिंगल इमेज) ही कार्य करेगी। नीचे का 50% भाग बयान और वक्ता की जानकारी के लिए आरक्षित है।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-4 py-2.5 rounded-lg text-xs font-bold border border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm flex items-center gap-2">
                <span>📷 1 इमेज (सिंगल फोटो मोड)</span>
                <span className="text-[10px] bg-yellow-400 text-neutral-950 font-black px-1.5 py-0.5 rounded">
                  सक्रिय (Active)
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Text Breaking Notice (No Photos Allowed) */}
            {card.newsType === 'text_breaking' && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 font-bold">
                ⚡ टेक्स्ट ब्रेकिंग मोड सक्रिय: इस मोड में कोई फोटो नहीं लगती — केवल टेक्स्ट और ब्रेकिंग कार्ड उपयोग होगा।
              </div>
            )}

            {/* Bayanbazi Quick Speaker Photo Switcher (keeps Name, Designation & Frame intact) */}
        {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar') && card.frameDesign !== 'jacket-morning' && (
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2.5">
            <div className="text-xs font-black text-amber-300 flex items-center justify-between">
              <span>🌅 सुविचार स्टूडियो (केवल लोगो + फुटर व बैकग्राउंड)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                टेक्स्ट फिक्स • साइज/फॉन्ट/रंग/बैकग्राउंड बदलें
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-300 block mb-1">सॉफ्ट बैकग्राउंड बदलें (Suvichar Background Library):</span>
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {[
                  { label: 'क्रीम', hex: '#F4ECE1' },
                  { label: 'सॉफ्ट लाइट', hex: '#F1F5F9' },
                  { label: 'प्रातः गोल्ड', hex: '#FEF3C7' },
                  { label: 'पीस ब्लू', hex: '#E0F2FE' },
                ].map((bg) => (
                  <button
                    key={bg.hex}
                    type="button"
                    onClick={() => onChange({ statementBackgroundColor: bg.hex, statementBackgroundImageUrl: undefined })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      !card.statementBackgroundImageUrl && card.statementBackgroundColor === bg.hex
                        ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                        : 'border-slate-700 text-slate-300 bg-slate-900'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: bg.hex }} />
                    {bg.label}
                  </button>
                ))}
              </div>
              {bgLibraryItems.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {bgLibraryItems.map((item) => {
                    const isSel = card.statementBackgroundImageUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            statementBackgroundImageUrl: item.url,
                            statementBackgroundColor: undefined,
                            ...getBgAutoContrastPatch({ name: item.name, url: item.url, theme: item.theme, bgTheme: (item as any).bgTheme }),
                          })
                        }
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          isSel ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700'
                        }`}
                        title={item.name}
                      >
                        <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>कस्टम बैकग्राउंड अपलोड करें</span>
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
                          onChange({ statementBackgroundImageUrl: String(ev.target.result), statementBackgroundColor: undefined });
                        }
                      };
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xs">
                  <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                    ओपेसिटी: {Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}
                    onChange={(e) => onChange({ suvicharBgOpacity: Number(e.target.value) / 100 })}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        {(card.newsType === 'text_breaking' || currentDynamicFrame?.newsFrameCategory === 'text_breaking') && (
          <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 space-y-2.5">
            <div className="text-xs font-black text-red-300 flex items-center justify-between">
              <span>⚡ टेक्स्ट ब्रेकिंग नियंत्रण (Breaking Studio)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-200 border border-red-500/30">
                रिबन व मल्टी-बैकग्राउंड सक्रिय
              </span>
            </div>
            {Array.isArray(card.headlineOptions) && card.headlineOptions.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-300 block">5 ब्रेकिंग हेडलाइन विकल्प (चुनें):</span>
                <div className="flex flex-col gap-1">
                  {card.headlineOptions.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => onChange({ headline: opt, formattedHeadline: opt })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border text-left transition cursor-pointer ${
                        card.headline === opt
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      {oIdx + 1}. {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {Array.isArray(card.subheadlineOptions) && card.subheadlineOptions.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-amber-300 block">सब-हेडलाइन विकल्प (चुनें):</span>
                <div className="flex flex-col gap-1">
                  {card.subheadlineOptions.map((subOpt, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => onChange({ subHeadline: subOpt })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border text-left transition cursor-pointer ${
                        card.subHeadline === subOpt
                          ? 'bg-red-600 text-white border-red-400'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-red-400/60'
                      }`}
                    >
                      {sIdx + 1}. {subOpt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className="text-[10px] font-bold text-slate-300 block mb-0.5">ब्रेकिंग विवरण / सब-हेडलाइन (वैकल्पिक — हेडलाइन के नीचे):</label>
              <textarea
                value={card.subHeadline || ''}
                onChange={(e) => onChange({ subHeadline: e.target.value })}
                placeholder="विस्तृत ब्रेकिंग विवरण लिखें या खाली छोड़ें..."
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-300 block mb-1">बैकग्राउंड रंग बदलें (Change Background):</span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onChange(getBgAutoContrastPatch())}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                    !card.statementBackgroundImageUrl && !card.statementBackgroundColor
                      ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                      : 'border-slate-700 text-slate-300 bg-slate-900'
                  }`}
                >
                  डिफ़ॉल्ट (फ्रेम मूल)
                </button>
                {[
                  { label: 'लाइट', hex: '#F1F5F9', theme: 'light' },
                  { label: 'क्रीम', hex: '#F4ECE1', theme: 'light' },
                  { label: 'ब्रेकिंग रेड', hex: '#991B1B', theme: 'dark' },
                  { label: 'डार्क', hex: '#0F172A', theme: 'dark' },
                  { label: 'नीला', hex: '#1E3A8A', theme: 'dark' },
                ].map((bg) => (
                  <button
                    key={bg.hex}
                    type="button"
                    onClick={() =>
                      onChange({
                        statementBackgroundColor: bg.hex,
                        statementBackgroundImageUrl: undefined,
                        ...getBgAutoContrastPatch({ color: bg.hex, theme: bg.theme }),
                      })
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      !card.statementBackgroundImageUrl && card.statementBackgroundColor === bg.hex
                        ? 'border-amber-400 ring-1 ring-amber-400 text-white bg-slate-800'
                        : 'border-slate-700 text-slate-300 bg-slate-900'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: bg.hex }} />
                    {bg.label}
                  </button>
                ))}
              </div>
              {bgLibraryItems.length > 0 && (
                <div className="mt-2 pt-2 border-t border-red-500/20 flex items-center gap-2 overflow-x-auto pb-1">
                  {bgLibraryItems.slice(0, 12).map((item) => {
                    const isSel = card.statementBackgroundImageUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            statementBackgroundImageUrl: item.url,
                            statementBackgroundColor: undefined,
                            ...getBgAutoContrastPatch({ name: item.name, url: item.url, theme: item.theme, bgTheme: (item as any).bgTheme }),
                          })
                        }
                        className={`w-10 h-10 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          isSel ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700'
                        }`}
                        title={item.name}
                      >
                        <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>कस्टम बैकग्राउंड अपलोड करें</span>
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
                          onChange({ statementBackgroundImageUrl: String(ev.target.result), statementBackgroundColor: undefined });
                        }
                      };
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xs">
                  <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                    ओपेसिटी: {Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={Math.round((card.suvicharBgOpacity ?? 0.35) * 100)}
                    onChange={(e) => onChange({ suvicharBgOpacity: Number(e.target.value) / 100 })}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        {(card.newsType === 'package_frame' || currentDynamicFrame?.newsFrameCategory === 'package_frame') &&
          !(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
          <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2">
            <div className="text-xs font-black text-amber-300 flex items-center justify-between">
              <span>पैकेज फ्रेम नियंत्रण (Package Frame Header)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                केवल पैकेज फ्रेम्स सक्रिय
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <label className="text-[10px] font-bold text-slate-300 block">सब-हेडलाइन (Subheadline — हेडर में हेडलाइन के नीचे):</label>
                {!frameHasSubheadline && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700 font-bold">
                    इस फ्रेम में सब-हेडलाइन नहीं है
                  </span>
                )}
              </div>
              <input
                type="text"
                disabled={!frameHasSubheadline}
                value={frameHasSubheadline ? (card.subHeadline || '') : ''}
                onChange={(e) => onChange({ subHeadline: e.target.value })}
                placeholder={frameHasSubheadline ? 'संदर्भ / सब-हेडलाइन लिखें...' : 'इस फ्रेम में सब-हेडलाइन नहीं है'}
                className={`w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white ${
                  !frameHasSubheadline ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">वक्ता नाम व उपनाम फ़ॉन्ट:</span>
                <select
                  value={card.speakerFontFamily || 'Noto Sans Devanagari'}
                  onChange={(e) => onChange({ speakerFontFamily: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white cursor-pointer"
                >
                  <option value="Noto Sans Devanagari">Noto Sans Devanagari (साफ़)</option>
                  <option value="Baloo 2">Baloo 2 (बोल्ड)</option>
                  <option value="Khand">Khand (हेडलाइन)</option>
                  <option value="Hind">Hind (समाचार)</option>
                  <option value="Poppins">Poppins (मॉडर्न)</option>
                  <option value="Tiro Devanagari Hindi">Tiro Devanagari (क्लासिक)</option>
                  <option value="Kalam">Kalam (हस्तलेख)</option>
                </select>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-300 block mb-1">टेक्स्ट अलाइनमेंट (हेडलाइन व सब-हेडलाइन):</span>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'left', label: 'लेफ्ट' },
                    { id: 'center', label: 'सेंटर' },
                    { id: 'right', label: 'राइट' },
                  ] as const).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => onChange({ headlineAlignment: al.id, subHeadlineAlignment: al.id })}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                        (card.headlineAlignment || 'center') === al.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="pt-1 border-t border-amber-500/20 space-y-1.5">
              <span className="text-[10px] font-bold text-amber-200 block">🎨 बैकग्राउंड लाइब्रेरी (Package Frame Background):</span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => onChange(getBgAutoContrastPatch())}
                  className={`relative w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                    !card.statementBackgroundImageUrl && !card.statementBackgroundColor
                      ? 'border-amber-400 ring-2 ring-amber-400/50'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                  title="डिफ़ॉल्ट (फ्रेम मूल)"
                >
                  <img
                    src="/assets/default_crimson_pattern_bg.jpg"
                    alt="डिफ़ॉल्ट"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[8px] font-black text-white text-center py-0.5 leading-none">
                    डिफ़ॉल्ट
                  </span>
                </button>
                {bgLibraryItems
                  .filter((bg) => !Array.isArray(bg.targetModes) || bg.targetModes.length === 0 || bg.targetModes.includes('package_frame'))
                  .map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        statementBackgroundImageUrl: bg.url,
                        statementBackgroundColor: undefined,
                        ...getBgAutoContrastPatch({ name: bg.name, url: bg.url, theme: bg.theme, bgTheme: (bg as any).bgTheme }),
                      })
                    }
                    className={`w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                      card.statementBackgroundImageUrl === bg.url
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
          </div>
        )}
        {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
              <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-rose-300">
                    बयानबाजी सिंगल फोटो स्विचर (केवल 1 फोटो मोड सक्रिय):
                  </span>
                  <div className="flex items-center gap-1.5">
                    {false && (card.images?.main || card.photoUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          const srcUrl = card.images?.main || card.photoUrl;
                          if (!srcUrl) return;
                          const runRemoval = (loadUrl: string, allowDirectFallback: boolean) => {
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
                                const visited = new Uint8Array(w * h);
                                const queue = new Int32Array(w * h);
                                let head = 0, tail = 0;

                                // Sample perimeter seeds across top, left (upper 65%), and right (upper 65%)
                                const seeds: number[] = [];
                                for (let x = 0; x < w; x++) seeds.push(x);
                                const maxEdgeY = Math.floor(h * 0.65);
                                for (let y = 0; y < maxEdgeY; y++) {
                                  seeds.push(y * w);
                                  seeds.push(y * w + (w - 1));
                                }

                                // Build representative border color samples every ~12px
                                const refs: [number, number, number][] = [];
                                for (let x = 0; x < w; x += Math.max(8, Math.floor(w / 12))) {
                                  refs.push([data[x * 4], data[x * 4 + 1], data[x * 4 + 2]]);
                                }
                                for (let y = 0; y < maxEdgeY; y += Math.max(8, Math.floor(h / 10))) {
                                  const li = y * w;
                                  const ri = y * w + (w - 1);
                                  refs.push([data[li * 4], data[li * 4 + 1], data[li * 4 + 2]]);
                                  refs.push([data[ri * 4], data[ri * 4 + 1], data[ri * 4 + 2]]);
                                }

                                const matches = (idx: number) => {
                                  const r = data[idx * 4], g = data[idx * 4 + 1], b = data[idx * 4 + 2];
                                  return refs.some((c) => (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2 < 2400);
                                };
                                for (const s of seeds) {
                                  if (!visited[s] && matches(s)) { visited[s] = 1; queue[tail++] = s; }
                                }
                                let removedCount = 0;
                                while (head < tail) {
                                  const cur = queue[head++];
                                  const cx = cur % w, cy = (cur - cx) / w;
                                  const cr = data[cur * 4], cg = data[cur * 4 + 1], cb = data[cur * 4 + 2];
                                  data[cur * 4 + 3] = 0;
                                  removedCount++;
                                  const nbs = [cx > 0 ? cur - 1 : -1, cx < w - 1 ? cur + 1 : -1, cy > 0 ? cur - w : -1, cy < h - 1 ? cur + w : -1];
                                  for (let n = 0; n < 4; n++) {
                                    const nb = nbs[n];
                                    if (nb >= 0 && !visited[nb]) {
                                      const d = (data[nb * 4] - cr) ** 2 + (data[nb * 4 + 1] - cg) ** 2 + (data[nb * 4 + 2] - cb) ** 2;
                                      if (d < 620 && matches(nb)) { visited[nb] = 1; queue[tail++] = nb; }
                                    }
                                  }
                                }

                                // Soft 1px edge feathering on boundary pixels adjacent to removed background
                                for (let y = 1; y < h - 1; y++) {
                                  for (let x = 1; x < w - 1; x++) {
                                    const idx = y * w + x;
                                    if (visited[idx]) continue;
                                    const adjTransparent =
                                      visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
                                    if (adjTransparent) {
                                      data[idx * 4 + 3] = Math.min(data[idx * 4 + 3], 150);
                                    }
                                  }
                                }

                                if (removedCount / (w * h) > 0.80) {
                                  alert('इस फोटो का बैकग्राउंड विषय से बहुत मिलता-जुलता है — कृपया स्पष्ट बैकग्राउंड वाली फोटो या PNG चुनें।');
                                  return;
                                }
                                if (removedCount / (w * h) < 0.02) {
                                  alert('इस फोटो में स्पष्ट एकसमान बैकग्राउंड नहीं मिला — कृपया साफ़ बैकग्राउंड वाली फोटो या पहले से कटी PNG चुनें।');
                                  return;
                                }
                                ctx.putImageData(imgData, 0, 0);
                                const pngUrl = canvas.toDataURL('image/png');
                                onChange({ photoUrl: pngUrl, images: { ...card.images, main: pngUrl } });
                              } catch (err: any) {
                                alert(`BG हटाने में त्रुटि: ${err?.message || 'फोटो CORS से सुरक्षित है, कृपया दूसरी फोटो या PNG अपलोड करें।'}`);
                              }
                            };
                            img.onerror = () => {
                              if (allowDirectFallback && loadUrl !== srcUrl) {
                                runRemoval(srcUrl, false);
                              } else {
                                alert('यह फोटो लोड नहीं हो सकी (CORS सुरक्षा)। कृपया अपने डिवाइस से फोटो अपलोड करें।');
                              }
                            };
                            img.src = loadUrl;
                          };

                          const proxiedSrc = srcUrl.startsWith('http') && !srcUrl.includes('/api/proxy-image')
                            ? `/api/proxy-image?url=${encodeURIComponent(srcUrl)}`
                            : srcUrl;
                          runRemoval(proxiedSrc, true);
                        }}
                        className="px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold cursor-pointer"
                      >
                        ✨ BG हटाएं (PNG बनाएं)
                      </button>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/30 font-bold">
                      नाम व उपनाम सुरक्षित
                    </span>
                  </div>
                </div>
                {Array.isArray(card.extractedArticlePhotos) && card.extractedArticlePhotos.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {card.extractedArticlePhotos.map((pUrl, pIdx) => {
                      const isActive = card.images?.main === pUrl || card.photoUrl === pUrl;
                      return (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() =>
                            onChange({
                              layout: 'single',
                              photoLayoutMode: 'single',
                              showCirclePhoto: false,
                              photoUrl: pUrl,
                              images: { ...card.images, main: pUrl },
                            })
                          }
                          className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                            isActive ? 'border-amber-400 ring-2 ring-amber-400/50 scale-105' : 'border-slate-700 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img src={pUrl} alt={`Speaker ${pIdx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Leader / Celebrity PNG Cutout Library Quick-Picker (Default OFF in Package; Pro/VIP/Master Admin Only) */}
            {(card.newsType === 'bayanbazi' || card.newsType === 'bollywood' || card.newsType === 'package_frame' || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || currentDynamicFrame?.newsFrameCategory === 'bollywood' || currentDynamicFrame?.isStatementFrame || Boolean(card.speakerName)) && personCutoutItems.length > 0 && (() => {
              const isPackageCtx = card.newsType === 'package_frame' || currentDynamicFrame?.newsFrameCategory === 'package_frame' || currentDynamicFrame?.designCategory === 'Package Frames' || currentDynamicFrame?.designCategory === 'Package Frame';
              const isBollywoodCtx = card.newsType === 'bollywood' || currentDynamicFrame?.newsFrameCategory === 'bollywood';
              const canUsePackageAssetLibrary = effectiveAdmin || effectiveTier === 'pro' || effectiveTier === 'vip';
              const isLibraryOpen = isPackageCtx
                ? (Boolean(card.speakerName) || (canUsePackageAssetLibrary && showPackageAssetLibrary))
                : true;
              const targetType = isPackageCtx
                ? packageAssetLibType
                : (isBollywoodCtx ? 'celebrity_cutout' : 'leader_cutout');
              const matchingCutouts = personCutoutItems.filter((it) => it.type === targetType);
              const personNames = Array.from(new Set(matchingCutouts.map((it) => (it.category || 'general').trim()).filter((c) => c && c !== 'general')));
              const speakerLower = (card.speakerName || '').trim().toLowerCase();
              const autoSpeakerCat = speakerLower
                ? personNames.find((p) => p.toLowerCase().includes(speakerLower) || speakerLower.includes(p.toLowerCase()))
                : undefined;
              const activePersonFilter = selectedStudioPersonCat !== 'all' && personNames.includes(selectedStudioPersonCat)
                ? selectedStudioPersonCat
                : (autoSpeakerCat || 'all');
              const activeFilterLower = activePersonFilter.trim().toLowerCase();
              const displayedCutouts = matchingCutouts.filter((it) =>
                activePersonFilter === 'all' ||
                (it.category || '').trim().toLowerCase() === activeFilterLower ||
                (it.name || '').trim().toLowerCase().includes(activeFilterLower)
              );
              return (
                <div className="p-3 rounded-xl bg-sky-950/25 border border-sky-500/40 space-y-2 mb-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-sky-300">
                      {isPackageCtx
                        ? '🎙️ लीडर / सेलिब्रिटी लाइब्रेरी (Package Library)'
                        : isBollywoodCtx
                        ? '🌟 सेलिब्रिटी लाइब्रेरी (PNG कटआउट चुनें):'
                        : `🎙️ एसेट / लीडर लाइब्रेरी (${displayedCutouts.length} फोटो):`}
                    </span>
                    {isPackageCtx && (
                      <button
                        type="button"
                        disabled={!canUsePackageAssetLibrary}
                        onClick={() => {
                          if (!canUsePackageAssetLibrary) return;
                          setShowPackageAssetLibrary((prev) => !prev);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 transition ${
                          !canUsePackageAssetLibrary
                            ? 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'
                            : isLibraryOpen
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 cursor-pointer'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400 cursor-pointer'
                        }`}
                      >
                        {!canUsePackageAssetLibrary && <Lock className="w-2.5 h-2.5" />}
                        <span>{!canUsePackageAssetLibrary ? 'OFF (PRO/VIP)' : isLibraryOpen ? 'ON (चालू)' : 'OFF (बंद)'}</span>
                      </button>
                    )}
                  </div>

                  {isLibraryOpen && (
                    <>
                      {isPackageCtx && (
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { id: 'leader_cutout' as const, label: '🎙️ लीडर लाइब्रेरी' },
                            { id: 'celebrity_cutout' as const, label: '🌟 सेलिब्रिटी लाइब्रेरी' },
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setPackageAssetLibType(tab.id);
                                setSelectedStudioPersonCat('all');
                              }}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                packageAssetLibType === tab.id
                                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {matchingCutouts.length > 0 ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-slate-400 font-bold">
                              नाम चुनें ({displayedCutouts.length} फोटो):
                            </span>
                            <select
                              value={activePersonFilter}
                              onChange={(e) => setSelectedStudioPersonCat(e.target.value)}
                              className="px-2.5 py-1 bg-slate-950 border border-sky-500/40 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                            >
                              <option value="all">सभी ({matchingCutouts.length})</option>
                              {personNames.map((p) => (
                                <option key={p} value={p}>{p}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {(displayedCutouts.length > 0 ? displayedCutouts : matchingCutouts)
                              .map((it) => (
                                <button
                                  key={it.id}
                                  type="button"
                                  onClick={() => {
                                    const catKey = (it.category || '').trim();
                                    const siblingWithDesig = catKey && catKey !== 'general'
                                      ? matchingCutouts.find((sib) =>
                                          (sib.category || '').trim().toLowerCase() === catKey.toLowerCase() &&
                                          Boolean((sib as any).designation || (sib as any).description)
                                        )
                                      : undefined;
                                    const leaderDesig =
                                      (it as any).designation ||
                                      (it as any).description ||
                                      (siblingWithDesig as any)?.designation ||
                                      (siblingWithDesig as any)?.description ||
                                      '';
                                    onChange({
                                      photoUrl: it.url,
                                      images: { ...card.images, main: it.url },
                                      imagePositions: { ...(card.imagePositions || {}), main: { x: 50, y: 50, zoom: 1 } },
                                      ...(catKey && catKey !== 'general' ? { speakerName: catKey } : {}),
                                      ...(leaderDesig ? { speakerDesignation: String(leaderDesig).trim() } : {}),
                                    });
                                  }}
                                  className={`w-14 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition flex flex-col items-center bg-slate-900 ${
                                    card.images?.main === it.url ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-sky-500/40 hover:border-amber-400'
                                  }`}
                                  title={`${it.name}${it.category ? ` (${it.category})` : ''}`}
                                >
                                  <img src={it.url} alt={it.name} className="w-full h-11 object-contain" />
                                  <span className="text-[8px] text-slate-300 truncate w-full px-1 text-center">{it.category || it.name}</span>
                                </button>
                              ))}
                          </div>
                        </>
                      ) : (
                        <div className="p-2 text-center text-[10px] text-slate-400 bg-slate-900/60 rounded-lg border border-dashed border-slate-700">
                          इस लाइब्रेरी में अभी कोई PNG कटआउट उपलब्ध नहीं है।
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {/* 1. Primary Layout Selection Tabs: Package Frame 4 modes vs Standard modes (Hidden completely for Text Breaking) */}
            {!(card.newsType === 'text_breaking' || currentDynamicFrame?.newsFrameCategory === 'text_breaking' || currentDynamicFrame?.designCategory === 'Text Breaking') && (
              (card.newsType === 'package_frame' || currentDynamicFrame?.newsFrameCategory === 'package_frame' || currentDynamicFrame?.designCategory === 'Package Frames' || currentDynamicFrame?.designCategory === 'Package Frame') ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => onChange({ layout: 'single', photoLayoutMode: 'single', showCirclePhoto: false })}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                        card.layout === 'single' && !card.showCirclePhoto
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-400/40'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      <span>1 फोटो (फुटर BG)</span>
                      <span className="text-[9px] font-normal opacity-80">नीचे फेड बैकग्राउंड फोटो</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const existingMain = card.images?.main || card.photoUrl;
                        const promoteToFooter = !card.packageBgPhoto && Boolean(existingMain);
                        const isSameAsFooterBg = Boolean(existingMain && (promoteToFooter || existingMain === card.packageBgPhoto));
                        onChange({
                          layout: 'package-png',
                          photoLayoutMode: 'single',
                          showCirclePhoto: false,
                          ...(promoteToFooter ? { packageBgPhoto: existingMain } : {}),
                          ...(isSameAsFooterBg
                            ? {
                                images: { ...card.images, main: undefined },
                                photoUrl: '',
                              }
                            : {}),
                        });
                      }}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                        card.layout === 'package-png' && !card.showCirclePhoto
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-400/40'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      <span>1 फोटो + 1 PNG</span>
                      <span className="text-[9px] font-normal opacity-80">फुटर फोटो + ऊपर PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ layout: 'inset-circle', photoLayoutMode: 'circle', showCirclePhoto: true })}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                        card.layout === 'inset-circle'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-400/40'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      <span>1 फोटो + 1 सर्कल</span>
                      <span className="text-[9px] font-normal opacity-80">फुटर फोटो + सर्कल (PNG बंद)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const existingMain = card.images?.main || card.photoUrl;
                        const promoteToFooter = !card.packageBgPhoto && Boolean(existingMain);
                        const isSameAsFooterBg = Boolean(existingMain && (promoteToFooter || existingMain === card.packageBgPhoto));
                        onChange({
                          layout: 'package-png-circle',
                          photoLayoutMode: 'circle',
                          showCirclePhoto: true,
                          ...(promoteToFooter ? { packageBgPhoto: existingMain } : {}),
                          ...(isSameAsFooterBg
                            ? {
                                images: { ...card.images, main: undefined },
                                photoUrl: '',
                              }
                            : {}),
                        });
                      }}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                        card.layout === 'package-png-circle'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-400/40'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      <span>1 फोटो + PNG + सर्कल</span>
                      <span className="text-[9px] font-normal opacity-80">तीनों सक्रिय</span>
                    </button>
                  </div>

                  {(card.layout === 'package-png' || card.layout === 'package-png-circle') && (
                    <div className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-amber-300 block">फुटर बैकग्राउंड फोटो (Faded BG Photo):</span>
                          <span className="text-[10px] text-slate-400">यह फोटो नीचे फुटर के ऊपर हल्की (35% ऑपसिटी) फेड होकर दिखेगी।</span>
                        </div>
                        <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">
                          <span>{card.packageBgPhoto ? 'फुटर फोटो बदलें' : 'फुटर फोटो चुनें'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const r = new FileReader();
                              r.onload = (ev) => {
                                if (ev.target?.result) onChange({ packageBgPhoto: String(ev.target.result) });
                              };
                              r.readAsDataURL(f);
                            }}
                          />
                        </label>
                      </div>
                      <div className="pt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-cyan-300 block">✨ PNG कटआउट फोटो (सेंटर फ्रेम):</span>
                          <span className="text-[10px] text-slate-400">ट्रांसपेरेंट PNG कटआउट अपलोड करें जो फुटर फोटो के ऊपर मुख्य रूप से दिखेगा।</span>
                        </div>
                        {(() => {
                          const pngCutoutSrc = (card.images?.main && card.images.main !== card.packageBgPhoto)
                            ? card.images.main
                            : (card.photoUrl && card.photoUrl !== card.packageBgPhoto ? card.photoUrl : '');
                          return (
                            <div className="flex items-center gap-2">
                              {pngCutoutSrc && (
                                <div className="flex items-center gap-1.5">
                                  <img
                                    src={pngCutoutSrc}
                                    alt="PNG Cutout"
                                    className="w-10 h-10 object-contain rounded-lg border border-cyan-500/40 bg-slate-900/80"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => onChange({ images: { ...card.images, main: undefined }, photoUrl: '' })}
                                    className="px-2 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 text-[10px] font-bold border border-red-500/30 cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </div>
                              )}
                              <label className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">
                                <span>{pngCutoutSrc ? 'PNG कटआउट बदलें' : '✨ PNG कटआउट अपलोड करें'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const r = new FileReader();
                                    r.onload = (ev) => {
                                      if (ev.target?.result) {
                                        const dataUrl = String(ev.target.result);
                                        onChange({ images: { ...card.images, main: dataUrl }, photoUrl: dataUrl });
                                      }
                                    };
                                    r.readAsDataURL(f);
                                  }}
                                />
                              </label>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => onChange({ layout: 'single', photoLayoutMode: 'single', showCirclePhoto: false })}
                className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                  (card.layout === 'single' || card.layout === 'full' || card.photoLayoutMode === 'single') && !card.showCirclePhoto && card.layout !== 'inset-circle'
                    ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm ring-1 ring-yellow-400/40'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-yellow-400" />
                  <span>1 फोटो (सिंगल फ्रेम)</span>
                </div>
                <span className="text-[10px] font-normal opacity-80">सिंगल फुल स्क्रीन</span>
              </button>

              {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    <span>सर्कल फोटो (बंद)</span>
                  </div>
                  <span className="text-[9px] text-rose-300/80">
                    {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? 'सुविचार में केवल 1 फोटो' : 'बयानबाजी में केवल 1 फोटो'}
                  </span>
                </div>
              ) : (
              <button
                type="button"
                data-testid="layout-btn-inset-circle"
                onClick={() => {
                  const updates: Partial<NewsCardData> = { layout: 'inset-circle', photoLayoutMode: 'circle', showCirclePhoto: true };
                  const availablePhotos = card.extractedArticlePhotos || [];
                  const circlePhoto = (card.images?.insetCircle && card.images.insetCircle !== card.images.main)
                    ? card.images.insetCircle
                    : (card.images?.second && card.images.second !== card.images.main
                      ? card.images.second
                      : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (availablePhotos[0] || card.images?.insetCircle)));
                  if (circlePhoto) {
                    updates.images = { ...card.images, insetCircle: circlePhoto };
                    updates.circlePhotoUrl = circlePhoto;
                  }
                  onChange(updates);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                  (card.layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.showCirclePhoto) && card.layout !== 'single'
                    ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm ring-1 ring-yellow-400/40'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-yellow-400 bg-yellow-400/30" />
                  <span>1 फोटो + 1 सर्कल फोटो</span>
                </div>
                <span className="text-[10px] font-normal opacity-80">मुख्य फोटो + फ्लोटिंग सर्कल</span>
              </button>
              )}

              {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    <span>2 इमेज (बंद)</span>
                  </div>
                  <span className="text-[9px] text-rose-300/80">
                    {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? 'सुविचार में केवल 1 फोटो' : 'बयानबाजी में केवल 1 फोटो'}
                  </span>
                </div>
              ) : effectiveTier === 'basic' && !effectiveAdmin ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-500/80" />
                    <span>2 इमेज (Locked)</span>
                  </div>
                  <span className="text-[9px] text-amber-500/80">एडवांस/प्रो में उपलब्ध</span>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="layout-btn-2photo"
                  onClick={() => {
                    const targetLayout = (card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h')
                      ? card.layout
                      : 'split-v';
                    const updates: Partial<NewsCardData> = { layout: targetLayout, showCirclePhoto: false };
                    const availablePhotos = card.extractedArticlePhotos || [];
                    const secondPhoto = (card.images?.second && card.images.second !== card.images.main)
                      ? card.images.second
                      : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : card.images?.second);
                    if (secondPhoto && secondPhoto !== card.images?.second) {
                      updates.images = { ...card.images, second: secondPhoto };
                    }
                    onChange(updates);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                    (card.layout === 'split-v' || card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h') && !card.showCirclePhoto
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm ring-1 ring-yellow-400/40'
                      : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <LayoutGrid className="w-4 h-4 text-yellow-400" />
                    <span>2 फोटो (दो फोटो जोड़ें)</span>
                  </div>
                  <span className="text-[10px] font-normal opacity-80">2 फोटो अलग स्लॉट</span>
                </button>
              )}

              {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    <span>मल्टी ग्रिड (बंद)</span>
                  </div>
                  <span className="text-[9px] text-rose-300/80">
                    {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? 'सुविचार में केवल 1 फोटो' : 'बयानबाजी में केवल 1 फोटो'}
                  </span>
                </div>
              ) : (effectiveTier === 'basic' || effectiveTier === 'advanced') && !effectiveAdmin ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-500/80" />
                    <span>मल्टी ग्रिड (Locked)</span>
                  </div>
                  <span className="text-[9px] text-amber-500/80">प्रो/वीआईपी में उपलब्ध</span>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="layout-btn-multigrid"
                  onClick={() => {
                    const targetLayout = (card.layout === 'grid-3-bottom' || card.layout === 'grid-4')
                      ? card.layout
                      : 'grid-3';
                    const updates: Partial<NewsCardData> = { layout: targetLayout, showCirclePhoto: false };
                    const availablePhotos = card.extractedArticlePhotos || [];
                    const newImages = { ...card.images };
                    let changed = false;
                    if ((!newImages.second || newImages.second === newImages.main) && availablePhotos[1]) {
                      newImages.second = availablePhotos[1];
                      changed = true;
                    }
                    if ((!newImages.third || newImages.third === newImages.main) && availablePhotos[2]) {
                      newImages.third = availablePhotos[2];
                      changed = true;
                    }
                    if (changed) updates.images = newImages;
                    onChange(updates);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border ${
                    (card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') && !card.showCirclePhoto
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm ring-1 ring-yellow-400/40'
                      : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-yellow-400" />
                    <span>मल्टी ग्रिड (3-4 फोटो)</span>
                  </div>
                  <span className="text-[10px] font-normal opacity-80">3 या 4 तस्वीरें</span>
                </button>
              )}
            </div>
              )
            )}

            {/* Sub-variant selector for Circle Photo Overlay */}
            {(card.layout === 'inset-circle' || card.showCirclePhoto) && (
              <div className="p-3 bg-neutral-950 rounded-xl border border-yellow-500/30 space-y-3">
                <div className="text-[11px] font-bold text-yellow-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span>🔘</span>
                    <span>सर्कल फोटो ओवरले सेटिंग्स (Circle Photo Settings)</span>
                  </span>
                  <span className="text-[10px] text-neutral-400">मुख्य फोटो पर फ्लोटिंग सर्कल</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Circle Size Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-neutral-300 font-bold">
                      <span>सर्कल आकार (Size)</span>
                      <span className="text-yellow-400">{card.circlePhotoScale || 28}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={45}
                      step={1}
                      value={card.circlePhotoScale || 28}
                      onChange={(e) => onChange({ circlePhotoScale: Number(e.target.value) })}
                      className="w-full accent-yellow-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Position X Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-neutral-300 font-bold">
                      <span>क्षैतिज स्थिति (X %)</span>
                      <span className="text-yellow-400">{card.insetPosition?.x ?? 72}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      step={1}
                      value={card.insetPosition?.x ?? 72}
                      onChange={(e) => onChange({ insetPosition: { x: Number(e.target.value), y: card.insetPosition?.y ?? 28 } })}
                      className="w-full accent-yellow-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Position Y Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-neutral-300 font-bold">
                      <span>लंबवत स्थिति (Y %)</span>
                      <span className="text-yellow-400">{card.insetPosition?.y ?? 28}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      step={1}
                      value={card.insetPosition?.y ?? 28}
                      onChange={(e) => onChange({ insetPosition: { x: card.insetPosition?.x ?? 72, y: Number(e.target.value) } })}
                      className="w-full accent-yellow-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Sub-variant selector for 2 Images */}
            {(card.layout === 'split-v' || card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h') && (
              <div className="p-2.5 bg-neutral-950 rounded-xl border border-yellow-500/30 space-y-2">
                <div className="text-[11px] font-bold text-yellow-300 flex items-center justify-between">
                  <span>2 इमेज स्टाइल चुनें:</span>
                  <span className="text-[10px] text-neutral-400">नीचे 2 अलग फोटो स्लॉट सक्रिय हैं</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'split-v' as CardLayout, label: '35-65 अप-डाउन', desc: '35% ऊपर, 65% नीचे' },
                    { id: 'double' as CardLayout, label: '50-50 अप-डाउन', desc: '50% ऊपर, 50% नीचे' },
                    { id: 'double-h' as CardLayout, label: '50-50 L-R', desc: 'लेफ्ट-राइट' },
                  ].map((l) => {
                    const isSelected = card.layout === l.id || (l.id === 'double-h' && card.layout === 'split-h');
                    return (
                      <button
                        key={l.id}
                        data-testid={`layout-subvariant-${l.id}`}
                        type="button"
                        onClick={() => {
                          const updates: Partial<NewsCardData> = { layout: l.id };
                          const availablePhotos = card.extractedArticlePhotos || [];
                          if ((!card.images?.second || card.images.second === card.images.main) && availablePhotos[1]) {
                            updates.images = { ...card.images, second: availablePhotos[1] };
                          }
                          onChange(updates);
                        }}
                        className={`p-2 rounded-lg text-center transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border ${
                          isSelected
                            ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm font-bold'
                            : 'border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-700'
                        }`}
                      >
                        <span className="text-[11px]">{l.label}</span>
                        <span className="text-[9px] opacity-75">{l.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-variant selector for Multi Grid */}
            {(card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') && (
              <div className="p-2.5 bg-neutral-950 rounded-xl border border-yellow-500/30 space-y-2">
                <div className="text-[11px] font-bold text-yellow-300">
                  मल्टी ग्रिड स्टाइल चुनें:
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'grid-3' as CardLayout, label: '3 इमेज (2-1)', desc: '2 ऊपर, 1 नीचे' },
                    { id: 'grid-3-bottom' as CardLayout, label: '3 इमेज (1-2)', desc: '1 ऊपर, 2 नीचे' },
                    { id: 'grid-4' as CardLayout, label: '4 इमेज (2x2)', desc: '4 फोटो ग्रिड' },
                  ].map((l) => {
                    const isSelected = card.layout === l.id;
                    return (
                      <button
                        key={l.id}
                        data-testid={`layout-subvariant-${l.id}`}
                        type="button"
                        onClick={() => {
                          const updates: Partial<NewsCardData> = { layout: l.id };
                          const availablePhotos = card.extractedArticlePhotos || [];
                          const newImages = { ...card.images };
                          let changed = false;
                          if ((!newImages.second || newImages.second === newImages.main) && availablePhotos[1]) {
                            newImages.second = availablePhotos[1];
                            changed = true;
                          }
                          if ((!newImages.third || newImages.third === newImages.main) && availablePhotos[2]) {
                            newImages.third = availablePhotos[2];
                            changed = true;
                          }
                          if (l.id === 'grid-4' && (!newImages.fourth || newImages.fourth === newImages.main) && availablePhotos[3]) {
                            newImages.fourth = availablePhotos[3];
                            changed = true;
                          }
                          if (changed) updates.images = newImages;
                          onChange(updates);
                        }}
                        className={`p-2 rounded-lg text-center transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border ${
                          isSelected
                            ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-sm font-bold'
                            : 'border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-700'
                        }`}
                      >
                        <span className="text-[11px]">{l.label}</span>
                        <span className="text-[9px] opacity-75">{l.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. Photo Slots Workspace (Hidden for Text Breaking / Zero-Photo Frames) */}
            {!(card.newsType === 'text_breaking' || currentDynamicFrame?.newsFrameCategory === 'text_breaking' || currentDynamicFrame?.designCategory === 'Text Breaking' || card.frameDesign === 'jacket-text-breaking' || (currentDynamicFrame && Array.isArray(currentDynamicFrame.photoSlots) && currentDynamicFrame.photoSlots.length === 0)) && (
            <div className="pt-2 border-t border-neutral-800/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-yellow-400" />
                  <span>
                    {card.layout === 'single' || card.layout === 'full'
                      ? 'फोटो वर्कस्पेस (1 फोटो स्लॉट)'
                      : card.layout === 'split-v' || card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h'
                      ? 'फोटो वर्कस्पेस (2 फोटो स्लॉट)'
                      : 'फोटो वर्कस्पेस (मल्टी फोटो स्लॉट)'}
                  </span>
                </span>
                <span className="text-[10px] text-neutral-400">
                  चयनित फोटो यहाँ लाइव प्रीव्यू होगी
                </span>
              </div>

              {/* Step 4 Auto-Fit and Slider Instructions */}
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-200/90 leading-relaxed flex items-start gap-2.5 shadow-sm">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>ऑटो-फिट सिस्टम:</strong> अपलोड की गई फोटो फ्रेम में अपने आप स्वतः फिट (Auto-fit) हो जाती है। यदि आप फोटो की स्थिति या आकार को एडजस्ट करना चाहते हैं, तो नीचे दिए गए <strong>ज़ूम व पोजीशनिंग स्लाइडर्स</strong> का उपयोग करें।
                </span>
              </div>

              {/* EXTRACTED ARTICLE MULTI-PHOTO SELECTOR (Bug F: Deduplicated, Filtered, No Placeholders) */}
              {(() => {
                const rawPhotos = card.extractedArticlePhotos || [];
                const seenKeys = new Set<string>();
                const cleanPhotos: string[] = [];

                for (const raw of rawPhotos) {
                  if (!raw || typeof raw !== 'string') continue;
                  const trimmed = raw.trim();
                  if (!trimmed) continue;

                  const lower = trimmed.toLowerCase();
                  if (
                    lower.includes('placeholder') ||
                    lower.includes('placeholder_news') ||
                    lower.includes('search_16x9') ||
                    lower.includes('default_news') ||
                    lower.includes('avatar') ||
                    lower.includes('favicon') ||
                    lower.includes('icon') ||
                    lower.includes('sample_news') ||
                    lower.startsWith('data:image/svg+xml')
                  ) {
                    continue;
                  }

                  let canonical = trimmed;
                  while (canonical.includes('/api/proxy-image?url=')) {
                    const parts = canonical.split('/api/proxy-image?url=');
                    canonical = decodeURIComponent(parts[parts.length - 1]);
                  }
                  let base = canonical;
                  try {
                    const u = new URL(canonical);
                    base = `${u.origin}${u.pathname}`;
                  } catch {}

                  const key = base.toLowerCase().replace(/\/+$/, '');
                  if (seenKeys.has(key)) {
                    continue;
                  }
                  seenKeys.add(key);
                  cleanPhotos.push(trimmed);
                }

                if (cleanPhotos.length === 0) return null;

                const isCircleMode = (card.layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.showCirclePhoto) && card.layout !== 'single';
                const isTwoPhotoMode = (card.layout === 'split-v' || card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h') && !card.showCirclePhoto;
                const isMultiGrid = (card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') && !card.showCirclePhoto;
                const isSingleMode = !isCircleMode && !isTwoPhotoMode && !isMultiGrid;

                return (
                  <div className="p-3 bg-neutral-950 border border-yellow-500/40 rounded-xl space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-yellow-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                        <span>समाचार लेख की उपलब्ध फोटो गैलरी ({cleanPhotos.length}):</span>
                      </span>
                      <span className="text-[10px] text-neutral-400">
                        {isCircleMode ? 'मुख्य या सर्कल फोटो स्लॉट में सेट करें' : isTwoPhotoMode ? 'स्लॉट 1 या 2 में सेट करें' : isMultiGrid ? 'ग्रिड स्लॉट चुनें' : 'क्लिक करके मुख्य फोटो सेट करें'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
                      {cleanPhotos.map((photoUrl, pIdx) => {
                        const isMainSel = card.images?.main === photoUrl || card.photoUrl === photoUrl;
                        const isCircleSel = card.images?.insetCircle === photoUrl || card.circlePhotoUrl === photoUrl;
                        const isSecondSel = card.images?.second === photoUrl;
                        const isThirdSel = card.images?.third === photoUrl;
                        const isFourthSel = card.images?.fourth === photoUrl;

                        return (
                          <div key={`ext-photo-${pIdx}`} className="flex flex-col items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (isCircleMode && !isMainSel) {
                                  onChange({
                                    photoUrl,
                                    images: { ...card.images, main: photoUrl },
                                  });
                                } else {
                                  onChange({
                                    photoUrl,
                                    images: { ...card.images, main: photoUrl },
                                  });
                                }
                              }}
                              className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                                isMainSel || (isCircleMode && isCircleSel) || isSecondSel || isThirdSel || isFourthSel
                                  ? 'border-yellow-400 ring-2 ring-yellow-400/50 scale-105 shadow-lg'
                                  : 'border-neutral-800 opacity-70 hover:opacity-100'
                              }`}
                              title={`फोटो ${pIdx + 1} चुनें`}
                            >
                              <img src={photoUrl} alt={`Article Photo ${pIdx + 1}`} className="w-full h-full object-cover" onError={handleThumbnailImgError} />
                              <span className="absolute bottom-0 inset-x-0 bg-black/85 text-[8.5px] font-black text-center text-yellow-300 py-0.5 truncate px-0.5">
                                {isMainSel ? '✓ मुख्य' : (isCircleMode && isCircleSel) ? '✓ सर्कल' : isSecondSel ? '✓ S2' : `फोटो ${pIdx + 1}`}
                              </span>
                            </button>

                            {/* Slot Assignment Controls */}
                            {isCircleMode && (
                              <div className="flex items-center gap-1 text-[8px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => onChange({ photoUrl, images: { ...card.images, main: photoUrl } })}
                                  className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                    isMainSel
                                      ? 'bg-yellow-400 text-black border-yellow-300 font-black'
                                      : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'
                                  }`}
                                  title="मुख्य फुल स्क्रीन फोटो स्लॉट में सेट करें"
                                >
                                  मुख्य
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onChange({
                                    circlePhotoUrl: photoUrl,
                                    images: { ...card.images, insetCircle: photoUrl },
                                    showCirclePhoto: true,
                                  })}
                                  className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                    isCircleSel
                                      ? 'bg-pink-500 text-white border-pink-400 font-black'
                                      : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'
                                  }`}
                                  title="सर्कल ओवरले फोटो स्लॉट में सेट करें"
                                >
                                  सर्कल
                                </button>
                              </div>
                            )}

                            {isTwoPhotoMode && (
                              <div className="flex items-center gap-1 text-[8px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => onChange({ photoUrl, images: { ...card.images, main: photoUrl } })}
                                  className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                    isMainSel
                                      ? 'bg-yellow-400 text-black border-yellow-300 font-black'
                                      : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'
                                  }`}
                                  title="स्लॉट 1 (फोटो 1) में सेट करें"
                                >
                                  S1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onChange({ images: { ...card.images, second: photoUrl } })}
                                  className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                    isSecondSel
                                      ? 'bg-blue-400 text-black border-blue-300 font-black'
                                      : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'
                                  }`}
                                  title="स्लॉट 2 (फोटो 2) में सेट करें"
                                >
                                  S2
                                </button>
                              </div>
                            )}

                            {isMultiGrid && (
                              <div className="flex items-center gap-0.5 text-[8px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => onChange({ photoUrl, images: { ...card.images, main: photoUrl } })}
                                  className={`px-1 py-0.2 rounded border ${isMainSel ? 'bg-yellow-400 text-black border-yellow-300 font-black' : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'}`}
                                  title="स्लॉट 1 में सेट करें"
                                >
                                  S1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onChange({ images: { ...card.images, second: photoUrl } })}
                                  className={`px-1 py-0.2 rounded border ${isSecondSel ? 'bg-blue-400 text-black border-blue-300 font-black' : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'}`}
                                  title="स्लॉट 2 में सेट करें"
                                >
                                  S2
                                </button>
                                {(card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') && (
                                  <button
                                    type="button"
                                    onClick={() => onChange({ images: { ...card.images, third: photoUrl } })}
                                    className={`px-1 py-0.2 rounded border ${isThirdSel ? 'bg-purple-400 text-black border-purple-300 font-black' : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'}`}
                                    title="स्लॉट 3 में सेट करें"
                                  >
                                    S3
                                  </button>
                                )}
                                {card.layout === 'grid-4' && (
                                  <button
                                    type="button"
                                    onClick={() => onChange({ images: { ...card.images, fourth: photoUrl } })}
                                    className={`px-1 py-0.2 rounded border ${isFourthSel ? 'bg-emerald-400 text-black border-emerald-300 font-black' : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'}`}
                                    title="स्लॉट 4 में सेट करें"
                                  >
                                    S4
                                  </button>
                                )}
                              </div>
                            )}

                            {isSingleMode && (
                              <button
                                type="button"
                                onClick={() => onChange({ photoUrl, images: { ...card.images, main: photoUrl } })}
                                className={`px-1.5 py-0.5 rounded text-[8px] font-bold border transition cursor-pointer ${
                                  isMainSel
                                    ? 'bg-yellow-400 text-black border-yellow-300 font-black'
                                    : 'bg-neutral-800 text-neutral-300 border-neutral-700 hover:bg-neutral-700'
                                }`}
                              >
                                {isMainSel ? '✓ सक्रिय' : 'चुनें'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* INSET CIRCLE WORKSPACE: Main Photo + Circle Overlay Photo */}
              {(card.layout === 'inset-circle' || card.showCirclePhoto) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Slot 1 (मुख्य फोटो) */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-yellow-400" />
                        <span>मुख्य फोटो (Photo 1)</span>
                      </span>
                      <span className="text-[10px] text-yellow-400 font-bold bg-yellow-500/10 px-1.5 py-0.5 rounded border border-yellow-500/20">
                        फुल बैकग्राउंड
                      </span>
                    </div>

                    {card.images?.main ? (
                      <div className="flex items-center gap-2.5 bg-neutral-900/80 p-2 rounded border border-neutral-800">
                        <img
                          src={card.images.main}
                          alt="Photo 1 preview"
                          className="w-14 h-14 object-cover rounded border border-neutral-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-green-400 font-bold truncate flex items-center gap-1">
                            <Check className="w-3 h-3 text-green-400" /> मुख्य फोटो सक्रिय
                          </p>
                          <p className="text-[11px] text-neutral-300 font-medium truncate">लाइव कार्ड बैकग्राउंड</p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-neutral-900/60 rounded border border-dashed border-neutral-700 text-center text-xs text-neutral-300">
                        मुख्य फोटो अपलोड करें
                      </div>
                    )}

                    <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-yellow-400/80 hover:border-yellow-300 rounded-lg cursor-pointer text-xs font-bold text-yellow-300 hover:text-white bg-yellow-500/15 hover:bg-yellow-500/25 transition-all">
                      <Upload className="w-3.5 h-3.5 text-yellow-400" />
                      <span>{card.images?.main ? 'मुख्य फोटो बदलें' : 'मुख्य फोटो अपलोड'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload('main', f);
                        }}
                      />
                    </label>
                  </div>

                  {/* Slot 2 (सर्कल ओवरले फोटो) */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                        <div className="w-3.5 h-3.5 rounded-full border border-pink-400 bg-pink-400/20" />
                        <span>सर्कल फोटो (Overlay)</span>
                      </span>
                      <span className="text-[10px] text-pink-400 font-bold bg-pink-500/10 px-1.5 py-0.5 rounded border border-pink-500/20">
                        फ्लोटिंग सर्कल
                      </span>
                    </div>

                    {(card.images?.insetCircle || card.circlePhotoUrl || card.images?.second) ? (
                      <div className="flex items-center gap-2.5 bg-neutral-900/80 p-2 rounded border border-neutral-800">
                        <img
                          src={card.images?.insetCircle || card.circlePhotoUrl || card.images?.second}
                          alt="Circle overlay preview"
                          className="w-14 h-14 object-cover rounded-full border-2 border-white shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-green-400 font-bold truncate flex items-center gap-1">
                            <Check className="w-3 h-3 text-green-400" /> सर्कल फोटो सक्रिय
                          </p>
                          <p className="text-[11px] text-neutral-300 font-medium truncate">कार्ड पर गोल फ्रेम में दिखेगी</p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-neutral-900/60 rounded border border-dashed border-neutral-700 text-center text-xs text-neutral-300">
                        सर्कल फोटो अपलोड करें (नेता, वक्ता, अधिकारी, आदि)
                      </div>
                    )}

                    <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-pink-400/80 hover:border-pink-300 rounded-lg cursor-pointer text-xs font-bold text-pink-300 hover:text-white bg-pink-500/15 hover:bg-pink-500/25 transition-all">
                      <Upload className="w-3.5 h-3.5 text-pink-400" />
                      <span>{(card.images?.insetCircle || card.circlePhotoUrl) ? 'सर्कल फोटो बदलें' : 'सर्कल फोटो अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const reader = new FileReader();
                            reader.onload = () => {
                              const b64 = reader.result as string;
                              onChange({
                                images: { ...card.images, insetCircle: b64 },
                                circlePhotoUrl: b64,
                                showCirclePhoto: true,
                              });
                            };
                            reader.readAsDataURL(f);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* SINGLE PHOTO WORKSPACE: Exactly 1 Photo Slot */}
              {(!card.layout || card.layout === 'single' || card.layout === 'full' || (card.frameDesign as string) === 'jacket-quote') && card.layout !== 'inset-circle' && !card.showCirclePhoto && (
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-yellow-400" />
                      <span>मुख्य फोटो (स्लॉट 1)</span>
                    </span>
                    <span className="text-yellow-400 text-[10px] font-bold bg-yellow-500/10 border border-yellow-500/20 px-2 py-0.5 rounded">
                      सिंगल फोटो
                    </span>
                  </div>

                  {card.images?.main ? (
                    <div className="flex items-center gap-3 bg-neutral-900/80 p-2.5 rounded-lg border border-neutral-800">
                      <img
                        src={card.images.main}
                        alt="Photo 1 preview"
                        className="w-16 h-16 object-cover rounded-md border border-neutral-700 shadow-sm shrink-0"
                        onError={handleThumbnailImgError}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-green-400 font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> फोटो 1 सक्रिय है
                        </p>
                        <p className="text-xs text-neutral-300 mt-0.5 font-medium truncate">लाइव कार्ड व डाउनलोड में यह फोटो दिखाई देगी</p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-neutral-900/60 rounded-lg border border-dashed border-neutral-700 text-center text-xs sm:text-sm font-semibold text-neutral-200 tracking-wide font-['Noto_Sans_Devanagari']">
                      कोई फोटो चयनित नहीं है। कृपया नीचे दिए गए बटन से मुख्य फोटो अपलोड करें।
                    </div>
                  )}

                  {!(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
                  <label className="flex items-center justify-center gap-2 p-2.5 border-2 border-dashed border-yellow-400/80 hover:border-yellow-300 rounded-xl cursor-pointer text-xs sm:text-sm font-black text-yellow-300 hover:text-white bg-yellow-500/15 hover:bg-yellow-500/25 transition-all shadow-sm">
                    <Upload className="w-4 h-4 text-yellow-400" />
                    <span>{card.images?.main ? 'नई फोटो अपलोड / बदलें' : 'मुख्य फोटो अपलोड करें'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload('main', f);
                      }}
                    />
                  </label>
                  )}
                </div>
              )}

              {/* TWO IMAGES WORKSPACE: Exactly 2 Photo Slots side-by-side */}
              {(card.layout === 'split-v' || card.layout === 'double' || card.layout === 'double-h' || card.layout === 'split-h') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Slot 1 (पहली फोटो) */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-yellow-400" />
                        <span>पहली फोटो (Slot 1)</span>
                      </span>
                      <span className="text-[10px] text-yellow-400 font-bold bg-yellow-500/10 px-1.5 py-0.5 rounded border border-yellow-500/20">
                        {card.layout === 'split-v' ? '35% ऊपर' : card.layout === 'double' ? '50% ऊपर' : '50% बाईं'}
                      </span>
                    </div>

                    {card.images?.main ? (
                      <div className="flex items-center gap-2.5 bg-neutral-900/80 p-2 rounded border border-neutral-800">
                        <img
                          src={card.images.main}
                          alt="Photo 1 preview"
                          className="w-14 h-14 object-cover rounded border border-neutral-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-green-400 font-bold truncate flex items-center gap-1">
                            <Check className="w-3 h-3 text-green-400" /> फोटो 1 सक्रिय
                          </p>
                          <p className="text-[11px] text-neutral-300 font-medium truncate">लाइव कार्ड पर दिख रही है</p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-neutral-900/60 rounded border border-dashed border-neutral-700 text-center text-xs font-semibold text-neutral-200">
                        फोटो 1 खाली है (अपलोड करें)
                      </div>
                    )}

                    <label className="flex items-center justify-center gap-1.5 p-2 border-2 border-dashed border-yellow-400/80 hover:border-yellow-300 rounded-lg cursor-pointer text-xs font-bold text-yellow-300 bg-yellow-500/15 hover:bg-yellow-500/25 transition-all">
                      <Upload className="w-3.5 h-3.5 text-yellow-400" />
                      <span>{card.images?.main ? 'फोटो 1 बदलें' : 'फोटो 1 अपलोड'}</span>
                      <input
                        data-testid="file-input-main"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload('main', f);
                        }}
                      />
                    </label>
                  </div>

                  {/* Slot 2 (दूसरी फोटो) */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                        <span>दूसरी फोटो (Slot 2)</span>
                      </span>
                      <span className="text-[10px] text-blue-400 font-bold bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                        {card.layout === 'split-v' ? '65% नीचे' : card.layout === 'double' ? '50% नीचे' : '50% दाईं'}
                      </span>
                    </div>

                    {card.images?.second ? (
                      <div className="flex items-center gap-2.5 bg-neutral-900/80 p-2 rounded border border-neutral-800">
                        <img
                          src={card.images.second}
                          alt="Photo 2 preview"
                          className="w-14 h-14 object-cover rounded border border-neutral-700 shrink-0"
                          onError={handleThumbnailImgError}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-green-400 font-bold truncate flex items-center gap-1">
                            <Check className="w-3 h-3 text-green-400" /> फोटो 2 सक्रिय
                          </p>
                          <p className="text-[11px] text-neutral-300 font-medium truncate">लाइव कार्ड पर दिख रही है</p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-neutral-900/60 rounded border border-dashed border-neutral-700 text-center text-xs font-semibold text-neutral-200">
                        दूसरी फोटो खाली है (अपलोड करें)
                      </div>
                    )}

                    <label className="flex items-center justify-center gap-1.5 p-2 border-2 border-dashed border-blue-400/80 hover:border-blue-300 rounded-lg cursor-pointer text-xs font-bold text-blue-300 bg-blue-500/15 hover:bg-blue-500/25 transition-all">
                      <Upload className="w-3.5 h-3.5 text-blue-400" />
                      <span>{card.images?.second ? 'फोटो 2 बदलें' : 'दूसरी फोटो अपलोड करें'}</span>
                      <input
                        data-testid="file-input-second"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload('second', f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* MULTI GRID WORKSPACE (3 or 4 Images) */}
              {(card.layout === 'grid-3' || card.layout === 'grid-3-bottom' || card.layout === 'grid-4') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Photo 1 */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2">
                    <div className="text-[11px] font-bold text-neutral-300 flex items-center justify-between">
                      <span>फोटो 1 (मुख्य)</span>
                      <span className="text-yellow-400 text-[10px] font-bold">स्लॉट 1</span>
                    </div>
                    {card.images?.main && (
                      <div className="flex items-center gap-2 bg-neutral-900 p-2 rounded">
                        <img src={card.images.main} alt="Photo 1" className="w-10 h-10 object-cover rounded" onError={handleThumbnailImgError} />
                        <span className="text-[10px] text-green-400">सक्रिय</span>
                      </div>
                    )}
                    <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-yellow-500/50 rounded-lg cursor-pointer text-xs text-yellow-300 font-bold">
                      <Upload className="w-3 h-3 text-yellow-400" />
                      <span>{card.images?.main ? 'फोटो 1 बदलें' : 'फोटो 1 अपलोड'}</span>
                      <input data-testid="file-input-main" type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload('main', f); }} />
                    </label>
                  </div>

                  {/* Photo 2 */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2">
                    <div className="text-[11px] font-bold text-neutral-300 flex items-center justify-between">
                      <span>फोटो 2</span>
                      <span className="text-blue-400 text-[10px] font-bold">स्लॉट 2</span>
                    </div>
                    {card.images?.second && (
                      <div className="flex items-center gap-2 bg-neutral-900 p-2 rounded">
                        <img src={card.images.second} alt="Photo 2" className="w-10 h-10 object-cover rounded" onError={handleThumbnailImgError} />
                        <span className="text-[10px] text-green-400">सक्रिय</span>
                      </div>
                    )}
                    <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-blue-500/50 rounded-lg cursor-pointer text-xs text-blue-300 font-bold">
                      <Upload className="w-3 h-3 text-blue-400" />
                      <span>{card.images?.second ? 'फोटो 2 बदलें' : 'फोटो 2 अपलोड'}</span>
                      <input data-testid="file-input-second" type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload('second', f); }} />
                    </label>
                  </div>

                  {/* Photo 3 */}
                  <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2">
                    <div className="text-[11px] font-bold text-neutral-300 flex items-center justify-between">
                      <span>फोटो 3</span>
                      <span className="text-purple-400 text-[10px] font-bold">स्लॉट 3</span>
                    </div>
                    {card.images?.third && (
                      <div className="flex items-center gap-2 bg-neutral-900 p-2 rounded">
                        <img src={card.images.third} alt="Photo 3" className="w-10 h-10 object-cover rounded" onError={handleThumbnailImgError} />
                        <span className="text-[10px] text-green-400">सक्रिय</span>
                      </div>
                    )}
                    <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-purple-500/50 rounded-lg cursor-pointer text-xs text-purple-300 font-bold">
                      <Upload className="w-3 h-3 text-purple-400" />
                      <span>{card.images?.third ? 'फोटो 3 बदलें' : 'फोटो 3 अपलोड'}</span>
                      <input data-testid="file-input-third" type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload('third', f); }} />
                    </label>
                  </div>

                  {/* Photo 4 (if grid-4) */}
                  {card.layout === 'grid-4' && (
                    <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-2">
                      <div className="text-[11px] font-bold text-neutral-300 flex items-center justify-between">
                        <span>फोटो 4</span>
                        <span className="text-emerald-400 text-[10px] font-bold">स्लॉट 4</span>
                      </div>
                      {card.images?.fourth && (
                        <div className="flex items-center gap-2 bg-neutral-900 p-2 rounded">
                          <img src={card.images.fourth} alt="Photo 4" className="w-10 h-10 object-cover rounded" onError={handleThumbnailImgError} />
                          <span className="text-[10px] text-green-400">सक्रिय</span>
                        </div>
                      )}
                      <label className="flex items-center justify-center gap-1.5 p-2 border border-dashed border-emerald-500/50 rounded-lg cursor-pointer text-xs text-emerald-300 font-bold">
                        <Upload className="w-3 h-3 text-emerald-400" />
                        <span>{card.images?.fourth ? 'फोटो 4 बदलें' : 'फोटो 4 अपलोड'}</span>
                        <input data-testid="file-input-fourth" type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload('fourth', f); }} />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Compact / Collapsible Google Image Search Assistant (Hidden on Bayanbazi frames) */}
              {!(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && (
              <div className="pt-2 border-t border-neutral-800/80">
                {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    <span>मल्टी ग्रिड (बंद)</span>
                  </div>
                  <span className="text-[9px] text-rose-300/80">
                    {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? 'सुविचार में केवल 1 फोटो' : 'बयानबाजी में केवल 1 फोटो'}
                  </span>
                </div>
              ) : (effectiveTier === 'basic' || effectiveTier === 'advanced') && !effectiveAdmin ? (
                  <div className="w-full p-2.5 bg-neutral-950/60 border border-neutral-800 rounded-xl flex items-center justify-between text-xs text-neutral-400">
                    <span className="flex items-center gap-2 text-neutral-400">
                      <Lock className="w-4 h-4 text-amber-500/80" />
                      <span>इंटरनेट समाचार फोटो खोजें (गूगल इमेज सर्च)</span>
                    </span>
                    <span className="text-[10px] text-amber-400 font-bold">🔒 केवल PRO / VIP DESK</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSearchHelper((prev) => !prev)}
                    className="w-full p-2.5 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs font-bold text-neutral-300 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-blue-300">
                      <Globe className="w-4 h-4 text-blue-400" />
                      <span>इंटरनेट समाचार फोटो खोजें (गूगल इमेज सर्च)</span>
                    </span>
                    <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                      <span>{showSearchHelper ? 'छुपाएं ▲' : 'खोलें ▼'}</span>
                    </span>
                  </button>
                )}

                {showSearchHelper && (
                  <div className="mt-2 p-3 bg-gradient-to-br from-blue-950/60 to-slate-900 border border-blue-500/30 rounded-xl space-y-2 text-xs">
                    <p className="text-[11px] text-neutral-300 leading-relaxed">
                      खबर के विषय से संबंधित वास्तविक समाचार फोटो गूगल से खोजकर डाउनलोड करें और ऊपर दिए गए फोटो स्लॉट में अपलोड करें।
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(() => {
                        const searchQuery = (card.headline || card.title || 'ताज़ा समाचार')
                          .replace(/\[\/?(yellow|red|white|cyan|green|orange|gold)\]/gi, '')
                          .slice(0, 70)
                          .trim();
                        const searchUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(searchQuery + (card.location ? ` ${card.location}` : ''))}`;
                        return (
                          <>
                            <a
                              href={searchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-1.5 px-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition text-center"
                            >
                              <Globe className="w-3.5 h-3.5" />
                              <span>गूगल इमेज पर फोटो खोजें</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(searchQuery);
                                alert('सर्च क्वेरी क्लिपबोर्ड में कॉपी हो गई!');
                              }}
                              className="py-1.5 px-3 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs rounded-lg border border-neutral-700 flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>क्वेरी कॉपी</span>
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
              )}
            </div>
            )}
          </div>
        )}

          {/* 3.1 Photo Crop & Move Controls (Left, Right, Center, Up, Down, Zoom — Hidden for Text Breaking / Zero-Photo Frames) */}
          {!(card.newsType === 'text_breaking' || currentDynamicFrame?.newsFrameCategory === 'text_breaking' || currentDynamicFrame?.designCategory === 'Text Breaking' || card.frameDesign === 'jacket-text-breaking' || (currentDynamicFrame && Array.isArray(currentDynamicFrame.photoSlots) && currentDynamicFrame.photoSlots.length === 0)) && (
          <div className="bg-neutral-950/80 border border-neutral-800 rounded-lg p-3.5 space-y-3 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-yellow-400" />
                फोटो क्रॉप व स्थिति
              </span>
              <button
                type="button"
                onClick={() =>
                  updateCrop(activeCropPhotoKey, { x: 50, y: 50, zoom: 1 })
                }
                className="text-[11px] text-neutral-400 hover:text-yellow-400 flex items-center gap-1 transition-colors cursor-pointer"
                title="डिफ़ॉल्ट सेंटर पर रीसेट करें"
              >
                <RotateCcw className="w-3 h-3" />
                <span>रीसेट (Center)</span>
              </button>
            </div>

            {/* Tabs if layout has multiple photos */}
            {availableCropPhotos.length > 1 && (
              <div className="flex items-center gap-1.5 p-1 bg-neutral-900 rounded-lg border border-neutral-800">
                {availableCropPhotos.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setActiveCropPhotoKey(p.key)}
                    className={`flex-1 py-1 px-2 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      activeCropPhotoKey === p.key
                        ? 'bg-yellow-400 text-neutral-950 shadow-sm'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            {/* 4-Way Directional Cursor Pad & Photo Position Control */}
            <PhotoPositionControl
              label={`${availableCropPhotos.find((p) => p.key === activeCropPhotoKey)?.label || 'फोटो'} स्थिति व कर्सर कंट्रोल`}
              crop={currentCrop}
              onChange={(updates) => updateCrop(activeCropPhotoKey, updates)}
            />
          </div>
          )}

          {/* प्रतीकात्मक फोटो टैग Section (Step 4 के सबसे लास्ट में) */}
          <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs text-amber-400 font-bold flex items-center gap-1.5">
                <span>🏷️</span>
                <span>प्रतीकात्मक फोटो टैग:</span>
              </label>
              <span className="text-[10px] text-neutral-400">
                50/50 लेआउट • प्रतीकात्मक फोटो व एआई निर्मित टैग
              </span>
            </div>

            {effectiveTier === 'basic' && !effectiveAdmin ? (
              <div className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 text-[11px] text-amber-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>🔒 फोटो टैग विकल्प केवल एडवांस, प्रो और वीआईपी डेस्क में उपलब्ध हैं।</span>
              </div>
            ) : (card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || currentDynamicFrame?.watermarkConfig?.enabled === false) ? (
              <div className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 text-[11px] text-neutral-500 flex items-center gap-1.5 cursor-not-allowed select-none">
                <Lock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <span>🔒 बयानबाजी / इस फ्रेम में AI जनरेटेड व प्रतीकात्मक फोटो टैग बंद (Locked) है।</span>
              </div>
            ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange({
                    photoDisclaimerType: 'ai',
                    showAiGenerated: true,
                    photoWatermarkTag: 'AI GENERATED',
                    aiGeneratedText: card.aiGeneratedText || 'AI GENERATED',
                  });
                }}
                className={`py-2.5 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                  card.photoDisclaimerType === 'ai' || card.showAiGenerated
                    ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-1 ring-blue-400/50'
                    : 'bg-neutral-900/90 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <span>✨ एआई निर्मित</span>
                <span className="text-[9px] opacity-75 font-normal">AI जनरेटेड इमेज</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange({
                    photoDisclaimerType: 'representative',
                    showAiGenerated: false,
                    photoWatermarkTag: 'प्रतीकात्मक फोटो',
                    representativePhotoText: card.representativePhotoText || 'प्रतीकात्मक फोटो',
                  });
                }}
                className={`py-2.5 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                  card.photoDisclaimerType === 'representative'
                    ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md ring-1 ring-amber-400/50'
                    : 'bg-neutral-900/90 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <span>📷 प्रतीकात्मक फोटो</span>
                <span className="text-[9px] opacity-75 font-normal">सांकेतिक तस्वीर</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange({
                    photoDisclaimerType: 'none',
                    showAiGenerated: false,
                    photoWatermarkTag: undefined,
                  });
                }}
                className={`py-2.5 px-2 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                  card.photoDisclaimerType === 'none' || !card.photoDisclaimerType
                    ? 'bg-neutral-800 text-neutral-200 border-neutral-600 shadow-sm'
                    : 'bg-neutral-900/90 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <span>🚫 OFF (कोई नहीं)</span>
                <span className="text-[9px] opacity-75 font-normal">टैग बंद</span>
              </button>
            </div>
            )}

            {/* Optional custom text input, box toggle & color selector if representative or ai is active */}
            {(card.photoDisclaimerType === 'representative' || card.photoDisclaimerType === 'ai') && (
              <div className="pt-2 space-y-2 border-t border-neutral-800/80">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-neutral-400 whitespace-nowrap">
                    टैग टेक्स्ट:
                  </label>
                  <input
                    type="text"
                    value={
                      card.photoDisclaimerType === 'representative'
                        ? (card.representativePhotoText || 'प्रतीकात्मक फोटो')
                        : (card.aiGeneratedText || 'AI GENERATED')
                    }
                    onChange={(e) => {
                      if (card.photoDisclaimerType === 'representative') {
                        onChange({ representativePhotoText: e.target.value });
                      } else {
                        onChange({ aiGeneratedText: e.target.value });
                      }
                    }}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-400 font-['Baloo_2']"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-neutral-400 whitespace-nowrap">
                    फ़ॉन्ट स्टाइल:
                  </label>
                  <select
                    value={card.photoTagFont || 'Baloo 2'}
                    onChange={(e) => onChange({ photoTagFont: e.target.value })}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-400 font-sans"
                  >
                    <option value="Baloo 2">Baloo 2 (डिफ़ॉल्ट / आधुनिक)</option>
                    <option value="Noto Sans Devanagari">Noto Sans Devanagari (स्पष्ट)</option>
                    <option value="Mukta">Mukta (बोल्ड / कॉम्पैक्ट)</option>
                    <option value="Rozha One">Rozha One (क्लासिक)</option>
                    <option value="Poppins">Poppins (अंग्रेजी / आधुनिक)</option>
                  </select>
                </div>

                {/* Box enable/disable toggle & color selection */}
                <div className="flex items-center justify-between gap-2 flex-wrap pt-1 bg-neutral-900/60 p-2 rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ photoTagShowBox: !(card.photoTagShowBox !== false) });
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-bold border transition flex items-center gap-1 cursor-pointer ${
                        card.photoTagShowBox !== false
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                          : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                      }`}
                    >
                      <span>{card.photoTagShowBox !== false ? '✓ बॉक्स सहित (With Box)' : '✕ बिना बॉक्स (Text Only)'}</span>
                    </button>
                  </div>

                  {card.photoTagShowBox !== false && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-neutral-400 font-semibold">बॉक्स रंग:</span>
                      {[
                        { color: 'rgba(0,0,0,0.85)', label: 'काला', hex: '#000000' },
                        { color: '#dc2626', label: 'लाल', hex: '#dc2626' },
                        { color: '#2563eb', label: 'नीला', hex: '#2563eb' },
                        { color: '#d97706', label: 'अंबर', hex: '#d97706' },
                        { color: '#16a34a', label: 'हरा', hex: '#16a34a' },
                      ].map((c) => {
                        const isSel = (card.photoTagBoxColor || 'rgba(0,0,0,0.85)') === c.color;
                        return (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => onChange({ photoTagBoxColor: c.color })}
                            className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                              isSel ? 'ring-2 ring-amber-400 scale-110 border-white' : 'border-neutral-600 hover:scale-105'
                            }`}
                            style={{ backgroundColor: c.hex }}
                            title={c.label}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Dedicated Text Watermark: ON/OFF Control (Decoupled from Photo Label) */}
        <div className="p-3 bg-neutral-950/80 border border-neutral-800 rounded-xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-black text-amber-300 flex items-center gap-1.5 text-xs">
              <span>🔤</span>
              <span>टेक्स्ट वॉटरमार्क</span>
            </span>
            {(effectiveTier === 'basic' || effectiveTier === 'advanced') && !effectiveAdmin ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>केवल PRO / VIP DESK</span>
              </span>
            ) : ((card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && currentDynamicFrame?.watermarkConfig?.enabled === false) ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-neutral-900 text-neutral-500 border border-neutral-700 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>फ्रेम में वॉटरमार्क बंद है</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const nextState = !card.showTextWatermark;
                  onChange({
                    showTextWatermark: nextState,
                    textWatermarkContent: card.textWatermarkContent || card.channelNameEn || card.brandName || 'BREAKING NEWS WALA',
                    textWatermarkOpacity: card.textWatermarkOpacity ?? 0.15,
                    textWatermarkColor: card.textWatermarkColor || 'white',
                  });
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all flex items-center gap-1 cursor-pointer ${
                  card.showTextWatermark
                    ? 'bg-amber-400 text-neutral-950 border-amber-300 shadow-sm'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                }`}
              >
                <span>{card.showTextWatermark ? 'चालू (ON)' : 'बंद (OFF)'}</span>
              </button>
            )}
          </div>

          <p className="text-[10px] text-neutral-400">
            इमेज के ऊपर चैनल नाम या टेक्स्ट का सूक्ष्म बैकग्राउंड वॉटरमार्क (डिफ़ॉल्ट: बंद)
          </p>

          {card.showTextWatermark && (
            <div className="space-y-2 pt-1 border-t border-neutral-800">
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-neutral-400 whitespace-nowrap">
                  वॉटरमार्क टेक्स्ट:
                </label>
                <input
                  type="text"
                  value={card.textWatermarkContent ?? (card.channelNameEn || card.brandName || 'BREAKING NEWS WALA')}
                  onChange={(e) => onChange({ textWatermarkContent: e.target.value })}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-400 font-['Baloo_2']"
                  placeholder="चैनल नाम दर्ज करें"
                />
              </div>

              {/* Opacity Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-neutral-400">
                  <span>पारदर्शिता (Opacity):</span>
                  <span className="font-bold text-amber-300">
                    {Math.round((card.textWatermarkOpacity ?? 0.15) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.40"
                  step="0.02"
                  value={card.textWatermarkOpacity ?? 0.15}
                  onChange={(e) => onChange({ textWatermarkOpacity: parseFloat(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              {/* Color Selector */}
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-[11px] text-neutral-400">रंग:</span>
                {(['white', 'black', 'red'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChange({ textWatermarkColor: c })}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all ${
                      (card.textWatermarkColor || 'white') === c
                        ? 'border-amber-400 text-amber-300 bg-neutral-800'
                        : 'border-neutral-700 text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {c === 'white' ? 'सफेद' : c === 'black' ? 'काला' : 'लाल'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Step 4 Nav Buttons */}
        {renderMobileStepNavigation(4)}
      </div>

      {/* ========================================================================= */}
      {/* STEP 5: स्थान व दिनांक (Location & Date) */}
      {/* ========================================================================= */}
      <div
        id="step-location"
        style={{ scrollMarginTop: '120px' }}
        className={`bg-neutral-900/90 border border-neutral-800 rounded-xl p-4 space-y-4 scroll-mt-28 ${
          mobileViewMode === 'steps' && activeStep !== 5 ? 'hidden' : 'block'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-black">5</span>
            <MapPin className="w-4 h-4 text-emerald-400" />
            स्टेप 5: स्थान एवं दिनांक
          </span>
          <span className="text-[11px] text-neutral-400">
            स्थान व जिला • दिनांक स्टैम्प
          </span>
        </div>

        {/* Unified Font Selector for Location & Date */}
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs text-neutral-200 font-bold flex items-center gap-1.5">
              <span>🔤</span>
              <span>स्थान व दिनांक फ़ॉन्ट:</span>
            </label>
            <span className="text-[10px] text-amber-400 font-mono font-bold">
              {card.locationFont || card.fontFamily || 'Baloo 2'}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400">
            चुना गया फॉन्ट स्थान (Location) और दिनांक (Date) दोनों पर एक समान लागू होगा।
          </p>
          <select
            value={card.locationFont || card.fontFamily || 'Baloo 2'}
            onChange={(e) => {
              const selectedF = e.target.value;
              onChange({
                locationFont: selectedF,
                dateFont: selectedF,
              });
            }}
            className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400 cursor-pointer font-bold"
          >
            <option value="Baloo 2">Baloo 2 (आधुनिक बोल्ड - डिफ़ॉल्ट)</option>
            <option value="Noto Sans Devanagari">Noto Sans Devanagari (स्पष्ट पठनीय)</option>
            <option value="Rozha One">Rozha One (पारंपरिक हेडलाइन)</option>
            <option value="Tiro Devanagari Hindi">Tiro Devanagari Hindi (संपादकीय क्लासिक)</option>
            <option value="Mukta">Mukta (कॉम्पैक्ट आधुनिक)</option>
            <option value="Yatra One">Yatra One (स्टाइलिश देवनागरी)</option>
            <option value="Arial Unicode MS">Arial Unicode MS (यूनिवर्सल एरियल)</option>
          </select>
        </div>

        {/* Location with On/Off Toggle */}
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs text-neutral-200 font-bold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-red-500" />
              <span>स्थान / जिला:</span>
            </label>
            <div className="flex items-center gap-2">
              {(card.newsType === 'suvichar' ||
                currentDynamicFrame?.newsFrameCategory === 'suvichar' ||
                currentDynamicFrame?.designCategory === 'Suvichar' ||
                (currentDynamicFrame as any)?.locationConfig?.enabled === false ||
                ((card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && currentDynamicFrame?.headerConfig?.showLocation === false)) ? (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-neutral-500">
                  🔒 इस फ्रेम में लोकेशन बॉक्स बंद है
                </span>
              ) : (
              <>
              <span className="text-[11px] text-neutral-400">शो / हाइड:</span>
              <button
                type="button"
                onClick={() => {
                  const nextLoc = card.showLocation === false ? true : false;
                  onChange({
                    showLocation: nextLoc,
                  });
                }}
                className={`text-[10px] font-black px-2.5 py-0.5 rounded border transition-all cursor-pointer ${
                  card.showLocation !== false
                    ? 'bg-green-500/20 border-green-500/60 text-green-300'
                    : 'bg-neutral-800 border-neutral-700 text-neutral-400'
                }`}
              >
                {card.showLocation !== false ? 'ON (दिखेगा)' : 'OFF (छिपा)'}
              </button>
              </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={card.location || ''}
              onChange={(e) => onChange({ location: e.target.value })}
              placeholder="यहाँ अपना स्थान/जिला दर्ज करें (उदा. भोपाल / मध्य प्रदेश)"
              disabled={
                card.showLocation === false ||
                card.newsType === 'suvichar' ||
                currentDynamicFrame?.newsFrameCategory === 'suvichar' ||
                currentDynamicFrame?.designCategory === 'Suvichar' ||
                (currentDynamicFrame as any)?.locationConfig?.enabled === false ||
                ((card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi') && currentDynamicFrame?.headerConfig?.showLocation === false)
              }
              className={`w-full bg-neutral-900 border rounded-lg px-3 py-2 text-xs focus:outline-none font-['Noto_Sans_Devanagari'] ${
                card.showLocation === false
                  ? 'opacity-40 border-neutral-800 text-neutral-500 cursor-not-allowed'
                  : 'border-neutral-700 text-white focus:border-yellow-400'
              }`}
            />
          </div>

          {/* Word count display and Bug Group C3 limit validation */}
          {(() => {
            const activeDf = currentDynamicFrame || getDynamicFrameById(card.frameDesign || '');
            const maxWords = activeDf?.headerConfig?.maxLocationWords || (activeDf as any)?.maxLocationWords || 3;
            const words = (card.location || '').trim().split(/\s+/).filter(Boolean);
            const wordCount = words.length;
            const isOverLimit = wordCount > maxWords;

            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-neutral-400">
                  <span>शब्द संख्या: <strong className={isOverLimit ? 'text-red-400 font-bold' : 'text-neutral-200'}>{wordCount}</strong> / अधिकतम {maxWords} शब्द</span>
                  {isOverLimit && (
                    <span className="text-red-400 font-bold">⚠️ शब्द सीमा पार!</span>
                  )}
                </div>
                {isOverLimit && (
                  <div className="p-2 rounded-lg bg-red-950/70 border border-red-500/50 text-[11px] text-red-200 leading-relaxed font-medium">
                    इस फ्रेम के स्थान बॉक्स में अधिकतम निर्धारित शब्दों तक ही स्थान का नाम दर्ज करें। कृपया शब्द सीमा के अंदर छोटा स्थान नाम दर्ज करें।
                  </div>
                )}
              </div>
            );
          })()}

          {card.showLocation !== false && !(card.location && card.location.trim()) && (
            <div className="p-2 rounded-lg bg-amber-950/50 border border-amber-500/40 text-[11px] text-amber-300 font-bold flex items-center gap-1.5">
              <span>📍</span>
              <span>लोकेशन बैज चालू (ON) है — कृपया ऊपर बॉक्स में शहर या जिला का नाम दर्ज करें ताकि ग्राफिक पर स्थान दिखे।</span>
            </div>
          )}

          {/* Location Badge Size (छोटा/बड़ा) & Text Size Controls */}
          <div className="pt-2 border-t border-neutral-800 space-y-2.5">
            <div className="p-2.5 bg-neutral-950/80 rounded-xl border border-neutral-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-300 font-bold text-[11px] flex items-center gap-1.5">
                  <span>📐</span>
                  <span>लोकेशन बैज आकार:</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChange({ locationBadgeScale: Math.max(65, (card.locationBadgeScale ?? 86) - 5) })}
                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                    title="बैज छोटा करें"
                  >
                    -
                  </button>
                  <span className="text-amber-300 font-mono text-[11px] font-black px-2 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                    {card.locationBadgeScale ?? 86}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ locationBadgeScale: Math.min(135, (card.locationBadgeScale ?? 86) + 5) })}
                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                    title="बैज बड़ा करें"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ locationBadgeScale: 86, locationFontSize: 19 })}
                    className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 text-[10px] font-bold text-neutral-300 border border-neutral-700 cursor-pointer"
                  >
                    रीसेट
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={65}
                max={135}
                step={1}
                value={card.locationBadgeScale ?? 86}
                onChange={(e) => onChange({ locationBadgeScale: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer"
              />

              <div className="flex items-center justify-between text-xs pt-1 border-t border-neutral-800/80">
                <span className="text-neutral-300 font-bold text-[11px] flex items-center gap-1.5">
                  <span>🔤</span>
                  <span>लोकेशन टेक्स्ट साइज़ (Text Size):</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChange({ locationFontSize: Math.max(13, (card.locationFontSize ?? 19) - 1) })}
                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                    title="टेक्स्ट छोटा करें"
                  >
                    -
                  </button>
                  <span className="text-amber-300 font-mono text-[11px] font-black px-2 py-0.5 bg-neutral-900 rounded border border-neutral-800">
                    {card.locationFontSize ?? 19}px
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ locationFontSize: Math.min(28, (card.locationFontSize ?? 19) + 1) })}
                    className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                    title="टेक्स्ट बड़ा करें"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={13}
                max={28}
                step={1}
                value={card.locationFontSize ?? 19}
                onChange={(e) => onChange({ locationFontSize: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Location Controls:
              1. If default theme ('jacket-default' or 'graphic_001' with no dynamic frame): Show Location Color Presets.
              2. If dynamic or custom frame: Hide color box presets and show the 12 Location Badges in a horizontal scroll (left-to-right)!
          */}
          {(() => {
            const activeDf = currentDynamicFrame || getDynamicFrameById(card.frameDesign || '');
            const isDefaultTheme = !activeDf && !card.customDynamicFrame && (card.frameDesign === 'jacket-default' || card.frameDesign === 'graphic_001');

            if (isDefaultTheme) {
              return (
                <div className="pt-2 border-t border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="text-neutral-300 font-bold text-[11px] flex items-center gap-1.5">
                      <span>🎨</span>
                      <span>लोकेशन बॉक्स बैकग्राउंड रंग:</span>
                    </label>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      {card.locationBgColor || '#FFFFFF'}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {LOCATION_BG_PRESETS.map((p) => {
                      const isSel = (card.locationBgColor || '#FFFFFF').toUpperCase() === p.color.toUpperCase();
                      return (
                        <button
                          key={p.color}
                          type="button"
                          onClick={() => onChange({ locationBgColor: p.color })}
                          className={`py-1.5 px-1 rounded-lg border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                            isSel
                              ? 'border-yellow-400 ring-2 ring-yellow-400/50 shadow-md'
                              : 'border-neutral-700 hover:border-neutral-500'
                          }`}
                          style={{ backgroundColor: p.color }}
                          title={`${p.nameHi} (${p.name}) - ${p.color}`}
                        >
                          <div className="w-full flex items-center justify-center">
                            {isSel ? (
                              <span className="text-[10px] font-black text-neutral-950">✓</span>
                            ) : (
                              <span className="w-2 h-2 rounded-full border border-neutral-400/60" />
                            )}
                          </div>
                          <span className="text-[9px] font-bold text-neutral-800 truncate max-w-full px-0.5">
                            {p.nameHi.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            // For dynamic / custom / non-default frames: show 12 location badges in horizontal scroll
            return (
              <div className="pt-2 border-t border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-neutral-200 font-bold flex items-center gap-1.5">
                    <span>📍</span>
                    <span>स्थान बैज चुनें: ({libraryLocationBadges.length} स्टाइल उपलब्ध)</span>
                  </label>
                  <span className="text-[10px] text-amber-400 font-mono font-bold">
                    {card.selectedLocationBadgeId || 'डिफ़ॉल्ट बैज'}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-400">
                  बाएं से दाएं स्क्रॉल करके अपनी पसंद का स्थान बैज चुनें। टच करने पर लाइव ग्राफ़िक में बैज तुरंत अपडेट होगा:
                </p>

                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-thin pt-1">
                  {libraryLocationBadges
                    .filter((badge: any) => {
                      const banned = currentDynamicFrame?.bannedLocationBadgeIds || currentDynamicFrame?.headerConfig?.bannedLocationBadgeIds || [];
                      return !banned.includes(badge.id);
                    })
                    .map((badge: any) => {
                    const isSelected = card.selectedLocationBadgeId === badge.id ||
                      (!card.selectedLocationBadgeId && card.customLocationBadgeUrl === (badge.url || badge.assetUrl));

                    return (
                      <button
                        key={badge.id}
                        type="button"
                        onClick={() => {
                          onChange({
                            selectedLocationBadgeId: badge.id,
                            customLocationBadgeUrl: badge.url || badge.assetUrl,
                            locationTextColor: resolveLocationBadgeContrastColor(badge, card.locationBgColor, badge.typographyConfig?.textColor),
                            locationBadgeConfig: badge,
                            showLocation: true,
                          });
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer flex flex-col gap-1.5 shrink-0 w-36 sm:w-40 relative ${
                          isSelected
                            ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-400/50 shadow-md'
                            : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-neutral-200">
                          <span className="truncate">{badge.name || badge.id}</span>
                          {isSelected && (
                            <span className="text-[10px] font-black text-amber-400 shrink-0">✓</span>
                          )}
                        </div>
                        <div className="h-8 w-full bg-neutral-950 rounded border border-neutral-800 flex items-center justify-center p-1 overflow-hidden">
                          {badge.url || badge.assetUrl ? (
                            <img src={toSafeSvgDataUrl(badge.url || badge.assetUrl)} alt={badge.name} className="h-full w-full object-contain pointer-events-none" />
                          ) : (
                            <span className="text-[9px] text-neutral-400">स्थान बैज</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <p className="text-[10px] text-neutral-400">
            * लोकेशन OFF करने पर चैनल लोगो या कोई फिक्स्ड एलिमेंट अपनी जगह से नहीं हिलेगा (दाएं कोने पर सुरक्षित रहेगा)।
          </p>
        </div>

        {/* Date Stamp */}
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs text-neutral-200 font-bold flex items-center gap-1.5">
              <span>📅</span>
              <span>दिनांक:</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-neutral-400">शो / हाइड:</span>
              <button
                type="button"
                onClick={() => onChange({ showDate: card.showDate === false ? true : false })}
                className={`text-[10px] font-black px-2.5 py-0.5 rounded border transition-all cursor-pointer ${
                  card.showDate !== false
                    ? 'bg-green-500/20 border-green-500/60 text-green-300'
                    : 'bg-neutral-800 border-neutral-700 text-neutral-400'
                }`}
              >
                {card.showDate !== false ? 'ON (दिखेगी)' : 'OFF (छिपी)'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={card.dateStr || getFormattedHindiDate()}
              onChange={(e) => onChange({ dateStr: e.target.value })}
              disabled={card.showDate === false}
              placeholder="उदा. 29 सितम्बर 2026, मंगलवार"
              className={`w-full bg-neutral-900 border rounded-lg px-3 py-2 text-xs focus:outline-none font-['Baloo_2'] ${
                card.showDate === false
                  ? 'opacity-40 border-neutral-800 text-neutral-500 cursor-not-allowed'
                  : 'border-neutral-700 text-white focus:border-yellow-400'
              }`}
            />
            <button
              type="button"
              onClick={() => onChange({ dateStr: getFormattedHindiDate() })}
              title="आज की तारीख सेट करें"
              className="px-2.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded-lg border border-neutral-700 text-xs font-bold shrink-0 cursor-pointer"
            >
              आज
            </button>
          </div>

          {/* Date Stamp Box Toggle & Box Color */}
          {card.showDate !== false && (
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 bg-neutral-900/60 p-2 rounded-lg border border-neutral-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange({ dateShowBox: !(card.dateShowBox !== false) })}
                  className={`px-2 py-1 rounded text-[11px] font-bold border transition flex items-center gap-1 cursor-pointer ${
                    card.dateShowBox !== false
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                  }`}
                >
                  <span>{card.dateShowBox !== false ? '✓ बॉक्स सहित (With Box)' : '✕ बिना बॉक्स (Text Only)'}</span>
                </button>
              </div>

              {card.dateShowBox !== false && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-neutral-400 font-semibold">बॉक्स रंग:</span>
                  {[
                    { color: 'rgba(0,0,0,0.85)', label: 'काला', hex: '#000000' },
                    { color: '#dc2626', label: 'लाल', hex: '#dc2626' },
                    { color: '#2563eb', label: 'नीला', hex: '#2563eb' },
                    { color: '#d97706', label: 'अंबर', hex: '#d97706' },
                    { color: '#1e293b', label: 'स्लेट', hex: '#1e293b' },
                  ].map((c) => {
                    const isSel = (card.dateBoxColor || 'rgba(0,0,0,0.85)') === c.color;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => onChange({ dateBoxColor: c.color })}
                        className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                          isSel ? 'ring-2 ring-amber-400 scale-110 border-white' : 'border-neutral-600 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.label}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <p className="text-[10px] text-neutral-500">
            * टेम्पलेट के अनुसार कॉम्पैक्ट पोज़ीशन में फिक्स रहेगी।
          </p>
        </div>

        {/* Single Step 5 Mobile Nav Buttons */}
        {renderMobileStepNavigation(5)}
      </div>

      {/* ========================================================================= */}
      {/* STEP 6: हैडर और फुटर (Header & Footer) */}
      {/* ========================================================================= */}
      <div
        id="step-header-footer"
        style={{ scrollMarginTop: '120px' }}
        className={`bg-neutral-900/90 border border-neutral-800 rounded-xl p-4 space-y-4 scroll-mt-28 ${
          mobileViewMode === 'steps' && activeStep !== 6 ? 'hidden' : 'block'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-mono font-black">6</span>
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            स्टेप 6: हेडर एवं फुटर
          </span>
          <span className="text-xs text-neutral-400 font-medium">
            ब्रांडिंग व फुटर सेटिंग्स
          </span>
        </div>

        {/* Admin Test Mode Custom Identity (Admin Only) */}
        {isAdmin && (
          <div className="p-3 bg-neutral-950/90 border-2 border-purple-500/60 rounded-xl space-y-3 text-xs shadow-lg">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-purple-300 font-black">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>🧪 टेस्ट मोड (एडमिन सैंपल पहचान प्रीव्यू)</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextState = !card.isTestMode;
                  onChange({
                    isTestMode: nextState,
                    testChannelName: nextState ? (card.testChannelName || 'सैंपल न्यूज़ नेटवर्क') : card.testChannelName,
                    testSocialHandle: nextState ? (card.testSocialHandle || '@sample_reporter') : card.testSocialHandle,
                  });
                }}
                className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                  card.isTestMode
                    ? 'bg-purple-600 text-white border-purple-400 shadow-md ring-2 ring-purple-400/40'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-white'
                }`}
              >
                <span>{card.isTestMode ? '✓ टेस्ट मोड चालू (ON)' : '✕ बंद (OFF)'}</span>
              </button>
            </div>

            <p className="text-[11px] text-neutral-400 leading-relaxed">
              यह सुविधा एडमिन को किसी नए यूज़र का सैंपल ग्राफ़िक तैयार करने के लिए अलग चैनल नाम, यूज़रनेम, लोगो और फ़ोटो आज़माने की अनुमति देती है। वास्तविक एडमिन प्रोफ़ाइल बिल्कुल सुरक्षित रहती है।
            </p>

            {card.isTestMode && (
              <div className="pt-2 border-t border-purple-900/60 space-y-3 animate-in fade-in duration-200">
                {/* 1. Test Channel Name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-purple-200 block">
                    1. टेस्ट चैनल नाम (Test Channel Name):
                  </label>
                  <input
                    type="text"
                    value={card.testChannelName || ''}
                    onChange={(e) => onChange({ testChannelName: e.target.value })}
                    placeholder="उदा. दैनिक एक्सप्रेस / भारत टीवी"
                    className="w-full p-2 bg-neutral-900 border border-purple-800/80 rounded-lg text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-purple-400"
                  />
                </div>

                {/* 2. Test Social Username */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-purple-200 block">
                    2. टेस्ट सोशल यूज़रनेम (Test Social Username):
                  </label>
                  <input
                    type="text"
                    value={card.testSocialHandle || ''}
                    onChange={(e) => onChange({ testSocialHandle: e.target.value })}
                    placeholder="उदा. @dainik_express या @reporter_rahul"
                    className="w-full p-2 bg-neutral-900 border border-purple-800/80 rounded-lg text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-purple-400"
                  />
                </div>

                {/* 3. Test Logo Upload */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-purple-200">3. टेस्ट लोगो अपलोड (Test Logo):</span>
                    {card.testLogoUrl && (
                      <button
                        type="button"
                        onClick={() => onChange({ testLogoUrl: undefined })}
                        className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                      >
                        हटाएं
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 py-1.5 px-3 bg-purple-950/60 hover:bg-purple-900/80 border border-purple-700/60 rounded-lg text-xs font-bold text-purple-200 flex items-center justify-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5 text-purple-400" />
                      <span>{card.testLogoUrl ? '🔄 टेस्ट लोगो बदलें' : '📁 टेस्ट लोगो चुनें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                onChange({ testLogoUrl: reader.result });
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                  {card.testLogoUrl && (
                    <div className="flex items-center gap-2 p-1.5 bg-neutral-900 rounded-lg border border-purple-800/60">
                      <div className="w-9 h-9 bg-black rounded flex items-center justify-center p-0.5 overflow-hidden">
                        <img src={card.testLogoUrl} alt="Test Logo" className="max-w-full max-h-full object-contain" />
                      </div>
                      <span className="text-[10px] text-purple-300 font-bold">✓ टेस्ट लोगो सक्रिय</span>
                    </div>
                  )}
                </div>

                {/* 4. Sample User Photo (Optional for Test Preview) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-purple-200">4. सैंपल यूज़र फोटो (Sample Photo):</span>
                    {card.testSamplePhotoUrl && (
                      <button
                        type="button"
                        onClick={() => onChange({ testSamplePhotoUrl: undefined })}
                        className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                      >
                        हटाएं
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 py-1.5 px-3 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded-lg text-xs font-bold text-neutral-300 flex items-center justify-center gap-1.5 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5 text-amber-400" />
                      <span>{card.testSamplePhotoUrl ? '🔄 सैंपल फोटो बदलें' : '📁 सैंपल यूज़र फोटो अपलोड'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                onChange({ testSamplePhotoUrl: reader.result, photoUrl: reader.result });
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}


                {/* 1. Master Branding Card with ON/OFF Toggle (Top of Step 6) */}
        <div className="p-3 bg-neutral-950/80 border border-blue-900/40 rounded-xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-blue-300 font-bold">
            <span className="flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-blue-400" />
              <span>मास्टर ब्रांडिंग</span>
            </span>
            {canToggleMasterBranding ? (
              <button
                type="button"
                onClick={() => {
                  if (card.showMasterBranding !== false) {
                    if (!isEffectiveSuperAdmin(currentUser) && effectiveTier !== 'professional' && effectiveTier !== 'ultra') {
                      alert('मास्टर ब्रांडिंग बंद करने के लिए प्रो या वीआईपी डेस्क प्लान आवश्यक है।');
                      return;
                    }
                    const userCustomFrames = getCustomFrames(currentUser?.email || currentUser?.username);
                    if (!isEffectiveSuperAdmin(currentUser) && userCustomFrames.length === 0) {
                      alert('मास्टर ब्रांडिंग बंद करने के लिए आपके पास अप्रूव्ड कस्टम फ्रेम होना आवश्यक है। कृपया पहले अपनी कस्टम फ्रेम अपलोड करें।');
                      return;
                    }
                    onChange({ showMasterBranding: false });
                  } else {
                    onChange({ showMasterBranding: true });
                  }
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all flex items-center gap-1 cursor-pointer ${
                  card.showMasterBranding !== false
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                }`}
              >
                {card.showMasterBranding !== false ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{card.showMasterBranding !== false ? 'चालू (ON)' : 'बंद (OFF)'}</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>केवल PRO / VIP DESK</span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            हेडर लोगो व फुटर ब्रैंडिंग सीधे आपकी प्रोफ़ाइल से ऑटो-लिंक रहते हैं। प्रो/VIP यूज़र मास्टर ब्रांडिंग बंद कर सकते हैं।
          </p>

          {/* When Master Branding is OFF: Header & Footer Combo or 4:5 Full Frame */}
          {card.showMasterBranding === false && (
            <div className="pt-2 border-t border-neutral-800/80 space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>कस्टम ब्रांडिंग मोड चुनें:</span>
                </span>
              </div>

              {/* Sub-mode selector tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-900 rounded-lg border border-neutral-800">
                <button
                  type="button"
                  onClick={() => setCustomBrandingSubTab('hf')}
                  className={`py-1.5 px-2 rounded text-[11px] font-bold transition-all text-center cursor-pointer ${
                    customBrandingSubTab === 'hf'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  1. हेडर + फुटर कॉम्बो
                </button>
                <button
                  type="button"
                  onClick={() => setCustomBrandingSubTab('full')}
                  className={`py-1.5 px-2 rounded text-[11px] font-bold transition-all text-center cursor-pointer ${
                    customBrandingSubTab === 'full'
                      ? 'bg-yellow-500 text-neutral-950 font-black shadow-sm'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  2. 4:5 मास्टर फ्रेम
                </button>
              </div>

              {/* SUB-MODE 1: Header + Footer Combo */}
              {customBrandingSubTab === 'hf' && (
                <div className="space-y-2.5 p-2 bg-neutral-900/90 border border-blue-900/40 rounded-lg">
                  <p className="text-[10px] text-neutral-400">
                    पारदर्शी हेडर और फुटर अपलोड करें। दोनों एक साथ सहेजने पर मास्टर फुल फ्रेम नहीं जाएगी।
                  </p>

                  {/* 1. Header PNG */}
                  <div className="p-2 bg-neutral-950 border border-neutral-800 rounded space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-200">हेडर PNG (Header)</span>
                      {activeHeaderPng && (
                        <button
                          type="button"
                          onClick={() => handleResetHeaderForDesign(card.frameDesign || 'graphic_001')}
                          className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                    {activeHeaderPng ? (
                      <div className="relative h-12 bg-neutral-900 rounded border border-neutral-700 flex items-center justify-center p-1">
                        <img src={activeHeaderPng} alt="Header" className="max-h-full max-w-full object-contain" />
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500">कस्टम पारदर्शी हेडर पट्टी अपलोड करें।</p>
                    )}
                    <label className="block text-center py-1 px-2 bg-neutral-800 hover:bg-neutral-700 text-blue-300 border border-blue-500/30 rounded text-[11px] font-bold cursor-pointer transition-all">
                      <span>{activeHeaderPng ? '🔄 हेडर बदलें' : '📁 हेडर PNG अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleHeaderUpload(file);
                        }}
                      />
                    </label>
                  </div>

                  {/* 2. Footer PNG */}
                  <div className="p-2 bg-neutral-950 border border-neutral-800 rounded space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-200">फुटर PNG (Footer)</span>
                      {activeFooterPng && (
                        <button
                          type="button"
                          onClick={() => handleFooterReset()}
                          className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                    {activeFooterPng ? (
                      <div className="relative h-12 bg-neutral-900 rounded border border-neutral-700 flex items-center justify-center p-1">
                        <img src={activeFooterPng} alt="Footer" className="max-h-full max-w-full object-contain" />
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500">कस्टम पारदर्शी फुटर स्ट्रिप अपलोड करें।</p>
                    )}
                    <label className="block text-center py-1 px-2 bg-neutral-800 hover:bg-neutral-700 text-emerald-300 border border-emerald-500/30 rounded text-[11px] font-bold cursor-pointer transition-all">
                      <span>{activeFooterPng ? '🔄 फुटर बदलें' : '📁 फुटर PNG अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFooterUpload(file);
                        }}
                      />
                    </label>

                    {/* Central Custom Footer Library Selection (Pro / VIP only) */}
                    {canUseCustomHF && libraryFooters.length > 0 && (
                      <div className="pt-2 border-t border-neutral-800 space-y-1.5">
                        <span className="text-[10px] font-bold text-amber-300 block">
                          🏛️ सेंट्रल कस्टम फ़ुटर लाइब्रेरी से चुनें:
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                          {libraryFooters.map((lf) => {
                            const isSelected = card.selectedCustomFooterId === lf.id;
                            return (
                              <button
                                key={lf.id}
                                type="button"
                                onClick={() => {
                                  onChange({
                                    selectedCustomFooterId: lf.id,
                                    customFooterConfig: lf.footerConfig,
                                    footerBgColor: lf.footerConfig?.footerBgColor || card.footerBgColor,
                                    footerTextColor: lf.footerConfig?.footerTextColor || card.footerTextColor,
                                  });
                                }}
                                className={`p-1.5 rounded text-left border transition text-[10px] truncate cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-950/60 border-amber-500 text-amber-200 font-bold'
                                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                                }`}
                              >
                                <div className="truncate font-bold">{lf.name}</div>
                                <div
                                  className="h-2 rounded mt-1 border border-black/20"
                                  style={{ backgroundColor: lf.footerConfig?.footerBgColor || '#FACC15' }}
                                />
                              </button>
                            );
                          })}
                        </div>
                        {card.selectedCustomFooterId && (
                          <button
                            type="button"
                            onClick={() => {
                              onChange({
                                selectedCustomFooterId: undefined,
                                customFooterConfig: undefined,
                              });
                            }}
                            className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                          >
                            चयनित फ़ुटर हटाएं
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Save Header + Footer Combo Button */}
                  <button
                    type="button"
                    onClick={handleSaveHeaderFooterCombo}
                    className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-lg shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
                  >
                    <span>💾</span>
                    <span>हेडर + फुटर कॉम्बो सहेजें (Save Preset)</span>
                  </button>
                </div>
              )}

              {/* SUB-MODE 2: 4:5 Master Frame */}
              {customBrandingSubTab === 'full' && (
                <div className="space-y-2.5 p-2 bg-neutral-900/90 border border-yellow-900/40 rounded-lg">
                  <p className="text-[10px] text-neutral-400">
                    सम्पूर्ण 4:5 पारदर्शी मास्टर फ्रेम अपलोड करें। इसे सहेजते समय नाम पूछा जाएगा और हेडर/फुटर स्वतः हट जाएंगे।
                  </p>

                  <div className="p-2 bg-neutral-950 border border-neutral-800 rounded space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-200">4:5 मास्टर फ्रेम PNG</span>
                      {card.customFrameOverlayPng && (
                        <button
                          type="button"
                          onClick={() => onChange({ customFrameOverlayPng: undefined })}
                          className="text-[10px] text-red-400 hover:text-red-300 underline cursor-pointer"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                    {card.customFrameOverlayPng ? (
                      <div className="relative h-20 bg-neutral-900 rounded border border-neutral-700 flex items-center justify-center p-1">
                        <img src={card.customFrameOverlayPng} alt="Custom 4:5 Frame" className="max-h-full max-w-full object-contain" />
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500">1080x1350 पारदर्शी PNG फ्रेम अपलोड करें।</p>
                    )}
                    <label className="block text-center py-2 px-2 bg-yellow-500 hover:bg-yellow-400 text-neutral-950 rounded text-xs font-black cursor-pointer shadow-md transition-all">
                      <span>{card.customFrameOverlayPng ? '🔄 नई 4:5 मास्टर फ्रेम बदलें' : '📁 4:5 मास्टर फ्रेम PNG अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFrameOverlayUpload(file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Saved Custom Frames Catalog (Visible to Pro, VIP & Admin) */}
              {savedCustomFramesList.length > 0 && (
                <div className="pt-2 border-t border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-neutral-300 font-bold text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                      <span>आपकी सहेजी गई कस्टम फ्रेम्स ({savedCustomFramesList.length}):</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {savedCustomFramesList.map((f) => (
                      <div
                        key={f.id}
                        className="p-2 bg-neutral-900/90 border border-neutral-700/80 rounded-lg flex flex-col justify-between gap-1.5 text-[10px]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-white truncate max-w-[90px]" title={f.name}>
                            {f.name}
                          </span>
                          <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-neutral-800 text-amber-300 border border-neutral-700 shrink-0">
                            {f.frameType === 'header_footer' ? 'हेडर+फुटर' : '4:5 फ्रेम'}
                          </span>
                        </div>
                        <div className="h-10 bg-black/60 rounded flex items-center justify-center p-0.5 overflow-hidden">
                          {f.assetUrl ? (
                            <img src={f.assetUrl} alt={f.name} className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-neutral-500 text-[9px]">PNG फ़ाइल</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (f.frameType === 'header_footer') {
                                onChange({
                                  customHeaderPng: f.headerUrl,
                                  customFooterPng: f.footerUrl,
                                  customFrameOverlayPng: undefined,
                                  showMasterBranding: false,
                                });
                              } else {
                                onChange({
                                  customFrameOverlayPng: f.assetUrl,
                                  customHeaderPng: undefined,
                                  customFooterPng: undefined,
                                  frameDesign: 'custom-png',
                                  showMasterBranding: false,
                                });
                              }
                            }}
                            className="flex-1 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded text-center cursor-pointer transition active:scale-95 text-[10px]"
                          >
                            लागू करें
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              showAppConfirm({
                                title: 'कस्टम फ्रेम हटाएं',
                                message: `क्या आप फ्रेम "${f.name}" को हटाना चाहते हैं?`,
                                confirmText: 'हाँ, हटाएं',
                                cancelText: 'रद्द करें',
                                isDestructive: true,
                                onConfirm: () => {
                                  deleteCustomFrame(f.id);
                                  setSavedCustomFramesList(getCustomFrames(currentUser?.email || currentUser?.username));
                                },
                              });
                            }}
                            className="p-1 bg-red-900/60 hover:bg-red-800 text-red-300 rounded cursor-pointer transition shrink-0"
                            title="हटाएं"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (typeof (window as any).setAppTab === 'function') {
                        (window as any).setAppTab('profile');
                      }
                      window.dispatchEvent(new CustomEvent('ai_news_open_template_manager'));
                    }}
                    className="w-full mt-2 py-1.5 px-3 bg-purple-950/60 hover:bg-purple-900/80 border border-purple-500/40 text-purple-300 hover:text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <span>🎨 टेम्प्लेट व कस्टम फ्रेम्स मैनेजर में जाएं</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Story Callout Selection from Central Asset Library (Step 6) */}
        <div className="p-3 bg-neutral-950/80 border border-amber-500/30 rounded-xl space-y-3 text-xs shadow-md">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-amber-300 font-bold">
              <span>📢 स्टोरी कॉलआउट (Story Callout)</span>
            </span>
            {(() => {
              const isCalloutBlockedByFrame = Boolean(
                card.newsType === 'suvichar' ||
                currentDynamicFrame?.newsFrameCategory === 'suvichar' ||
                currentDynamicFrame?.designCategory === 'Suvichar' ||
                currentDynamicFrame?.fullStoryCalloutConfig?.enabled === false ||
                currentDynamicFrame?.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'disabled' ||
                currentDynamicFrame?.storyCalloutSupported === false
              );
              const isFrameCalloutSupported = Boolean(
                !isCalloutBlockedByFrame &&
                card.frameDesign !== 'graphic_001' &&
                (
                  currentDynamicFrame?.fullStoryCalloutConfig?.enabled ||
                  currentDynamicFrame?.ribbonConfig?.enabled ||
                  (currentDynamicFrame as any)?.storyCalloutSupported ||
                  card.frameDesign === 'jacket-breaking-red'
                )
              );
              const isCalloutExplicitlyOn = Boolean(
                isFrameCalloutSupported && (
                  card.showCallout === true ||
                  (card.showCallout !== false && (currentDynamicFrame?.fullStoryCalloutConfig?.enabled || currentDynamicFrame?.ribbonConfig?.enabled))
                )
              );
              if (isCalloutBlockedByFrame) {
                return (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-neutral-500">
                    🔒 इस फ्रेम में कॉलआउट बंद है
                  </span>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (!isFrameCalloutSupported) {
                      alert('इस फ्रेम में Story Callout सुविधा उपलब्ध नहीं है। यह विकल्प केवल अधिकृत फ्रेम और प्लान के लिए उपलब्ध है।');
                      onChange({ showCallout: false });
                      return;
                    }
                    onChange({ showCallout: !isCalloutExplicitlyOn });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all flex items-center gap-1 cursor-pointer ${
                    isCalloutExplicitlyOn
                      ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-sm'
                      : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-white'
                  }`}
                >
                  <span>{isCalloutExplicitlyOn ? '✓ चालू (ON)' : '✕ बंद (OFF)'}</span>
                </button>
              );
            })()}
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            बाएं से दाएं स्क्रॉल करके स्टोरी / ब्रेकिंग कॉलआउट का डिज़ाइन व साइज सेट करें। कॉलआउट या ब्रेकिंग फ्रेम्स में यह स्वतः सक्रिय रहता है:
          </p>

          {Boolean(
            !(
              card.newsType === 'suvichar' ||
              currentDynamicFrame?.newsFrameCategory === 'suvichar' ||
              currentDynamicFrame?.designCategory === 'Suvichar' ||
              currentDynamicFrame?.fullStoryCalloutConfig?.enabled === false ||
              currentDynamicFrame?.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'disabled'
            ) &&
            card.frameDesign !== 'graphic_001' &&
            currentDynamicFrame?.storyCalloutSupported !== false &&
            (
              card.showCallout === true ||
              (card.showCallout !== false && (currentDynamicFrame?.fullStoryCalloutConfig?.enabled || currentDynamicFrame?.ribbonConfig?.enabled || card.frameDesign === 'jacket-breaking-red'))
            )
          ) && (
            <div className="space-y-3 pt-2 border-t border-neutral-800 animate-in fade-in duration-150">
              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                {[
                  { id: 'all', label: 'सब (All)' },
                  { id: 'breaking', label: 'ब्रेकिंग' },
                  { id: 'badi_khabar', label: 'बड़ी खबर' },
                  { id: 'general', label: 'सामान्य' },
                  { id: 'special', label: 'स्पेशल (VIP)' },
                ].map((cat) => {
                  const isCatActive = calloutCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCalloutCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-all cursor-pointer ${
                        isCatActive
                          ? 'bg-amber-500 text-neutral-950 shadow-sm font-black'
                          : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Callouts Single-Row Left-to-Right Horizontal Strip */}
              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-thin pt-1">
                {/* Library Callouts (Red badges, Blue badges, Breaking News, Badi Khabar, Special VIP) */}
                {libraryCallouts
                  .filter((lc) => {
                    if (calloutCategoryFilter === 'all') return true;
                    const c = String(lc.category || '').toLowerCase().trim();
                    if (calloutCategoryFilter === 'badi_khabar') {
                      return c === 'badi_khabar' || lc.id.includes('badi_khabar');
                    }
                    return c === calloutCategoryFilter;
                  })
                  .map((lc) => {
                    const isSelected = card.customCalloutAssetUrl === (lc.url || lc.assetUrl) ||
                      card.selectedCalloutId === lc.id ||
                      (!card.customCalloutAssetUrl && !card.selectedCalloutId && lc.id === (currentDynamicFrame?.fullStoryCalloutConfig?.calloutAssetId || currentDynamicFrame?.calloutAssetId || 'callout_story_live_update'));
                    const userTierRank = effectiveAdmin ? 99 : (effectiveTier === 'ultra' ? 4 : (effectiveTier === 'professional' ? 3 : (effectiveTier === 'advanced' ? 2 : 1)));
                    const itemAllowedPlans = Array.isArray(lc.allowedPlans) ? lc.allowedPlans.map((p: string) => p.toUpperCase()) : ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'];
                    const userPlanUpper = (effectiveTier || 'BASIC').toUpperCase();
                    const isBreakingCalloutOnBreakingFrame =
                      String(lc.category || '').toLowerCase() === 'breaking' &&
                      Boolean(currentDynamicFrame?.fullStoryCalloutConfig?.enabled || currentDynamicFrame?.ribbonConfig?.enabled || card.showCallout);
                    const canChangeCallout = effectiveAdmin || userTierRank >= 3 || itemAllowedPlans.includes(userPlanUpper) || isBreakingCalloutOnBreakingFrame;

                    return (
                      <button
                        key={lc.id}
                        type="button"
                        onClick={() => {
                          if (!canChangeCallout && !isSelected) {
                            alert('कॉलआउट कस्टमाइज़ेशन केवल PRO और VIP DESK यूज़र्स के लिए उपलब्ध है। बेसिक और एडवांस प्लान में मास्टर फ्रेम का निर्धारित कॉलआउट लॉक रहता है।');
                            return;
                          }
                          onChange({ customCalloutAssetUrl: lc.url || lc.assetUrl, selectedCalloutId: lc.id, showCallout: true });
                        }}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer flex flex-col gap-1.5 shrink-0 w-44 sm:w-48 relative ${
                          isSelected
                            ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-400/50 shadow-md'
                            : canChangeCallout
                              ? 'bg-neutral-900 border-neutral-800 hover:border-neutral-700'
                              : 'bg-neutral-950/60 border-neutral-800 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-neutral-200">
                          <span className="truncate">{lc.name}</span>
                          {!canChangeCallout && !isSelected ? (
                            <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-400 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-600/40 shrink-0">
                              <Lock className="w-2.5 h-2.5" />
                              <span>PRO/VIP</span>
                            </span>
                          ) : isSelected ? (
                            <span className="text-[10px] font-black text-amber-400 shrink-0">✓ चयनित</span>
                          ) : null}
                        </div>
                        <div className="h-6 w-full bg-neutral-950 rounded border border-neutral-800 flex items-center justify-center p-1 overflow-hidden">
                          {lc.url || lc.assetUrl ? (
                            <img src={toSafeSvgDataUrl(lc.url || lc.assetUrl)} alt={lc.name} className="h-full w-full object-contain" />
                          ) : (
                            <span className="text-[9px] text-neutral-400">कॉलआउट</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>

              {/* Callout Size Slider (Default 90% with compact shrink down to 65% and growth up to 140%) */}
              {(() => {
                const currentSub = getUserSubscription(currentUser?.email);
                const isBasicTier = !effectiveAdmin && (!effectiveTier || effectiveTier === 'basic') && !currentSub.isTrialActive;
                const minScale = 0.65;
                const maxScale = isBasicTier ? 1.00 : 1.40;
                const currentScale = Math.max(minScale, Math.min(maxScale, card.calloutScale ?? 0.90));

                return (
                  <div className="p-2.5 bg-neutral-900 rounded-xl border border-neutral-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-300">कॉलआउट साइज (Callout Size):</span>
                      <span className="font-mono text-amber-400 font-bold">
                        {Math.round(currentScale * 100)}% {Math.round(currentScale * 100) === 90 ? '(डिफ़ॉल्ट)' : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={minScale}
                      max={maxScale}
                      step="0.05"
                      value={currentScale}
                      onChange={(e) => onChange({ calloutScale: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-[9px] text-neutral-500 font-medium">
                      <span>65% (छोटा)</span>
                      <span>90% (डिफ़ॉल्ट)</span>
                      <span>{isBasicTier ? '100% (PRO पर 140%)' : '140% (अधिकतम)'}</span>
                    </div>
                  </div>
                );
              })()}

              <div className="text-[10px] text-neutral-400 flex items-center gap-1.5 pt-0.5">
                <span>📍</span>
                <span>पोज़ीशन: एडमिन द्वारा निर्धारित सेफ ज़ोन में सुरक्षित (Locked)। ओरिजिनल PNG का अनुपात 100% सुरक्षित रहेगा।</span>
              </div>
            </div>
          )}
        </div>

        {/* 2.5 Breaking News Ribbon Control (Visible to all; active strictly on Ribbon-configured / Breaking frames) */}
        <div className="p-3 bg-neutral-950/80 border border-red-500/30 rounded-xl space-y-3 text-xs shadow-md">
          {(() => {
            const isSuvicharRibbonCtx = Boolean(
              card.newsType === 'suvichar' ||
              currentDynamicFrame?.newsFrameCategory === 'suvichar' ||
              currentDynamicFrame?.designCategory === 'Suvichar' ||
              currentDynamicFrame?.ribbonConfig?.ribbonLibraryType === 'suvichar'
            );
            const isFrameRibbonSupported = Boolean(
              card.frameDesign !== 'graphic_001' &&
              (
                currentDynamicFrame?.ribbonConfig?.enabled ||
                currentDynamicFrame?.newsFrameCategory === 'text_breaking' ||
                card.newsType === 'text_breaking' ||
                isSuvicharRibbonCtx ||
                card.frameDesign === 'jacket-breaking-red' ||
                card.frameDesign === 'jacket-text-breaking'
              )
            );
            const isRibbonOn = Boolean(isFrameRibbonSupported && card.showBreakingRibbon !== false);
            const ribbonList = isSuvicharRibbonCtx && suvicharRibbonItems.length > 0 ? suvicharRibbonItems : BUILTIN_RIBBONS;
            const currentRibbonUrl =
              card.customBreakingRibbonPng ||
              currentDynamicFrame?.ribbonConfig?.customRibbonUrl ||
              ribbonList[0]?.url ||
              '/assets/breaking_news_ribbon.svg';

            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className={`flex items-center gap-1.5 font-bold ${isSuvicharRibbonCtx ? 'text-amber-300' : 'text-red-300'}`}>
                    <span>{isSuvicharRibbonCtx ? '🌅 सुविचार रिबन (Suvichar Ribbon)' : '🎀 ब्रेकिंग न्यूज़ रिबन (Breaking Ribbon)'}</span>
                  </span>
                  <button
                    type="button"
                    disabled={!isFrameRibbonSupported}
                    onClick={() => {
                      if (!isFrameRibbonSupported) return;
                      onChange({ showBreakingRibbon: !isRibbonOn });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all flex items-center gap-1 ${
                      !isFrameRibbonSupported
                        ? 'bg-neutral-900 text-neutral-500 border-neutral-800 cursor-not-allowed opacity-70'
                        : isRibbonOn
                          ? (isSuvicharRibbonCtx ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm cursor-pointer' : 'bg-red-600 text-white border-red-400 shadow-sm cursor-pointer')
                          : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-white cursor-pointer'
                    }`}
                  >
                    <span>
                      {!isFrameRibbonSupported
                        ? '🔒 रिबन सेट नहीं'
                        : isRibbonOn
                          ? '✓ चालू (ON)'
                          : '✕ बंद (OFF)'}
                    </span>
                  </button>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  {isFrameRibbonSupported
                    ? (isSuvicharRibbonCtx
                        ? 'सुविचार रिबन सक्रिय है — बाएं से दाएं स्क्रॉल करके सुविचार रिबन चुनें या चालू/बंद करें:'
                        : 'इस फ्रेम में रिबन सक्रिय है — बाएं से दाएं स्क्रॉल करके ब्रेकिंग / बड़ी खबर रिबन चुनें या चालू/बंद करें:')
                    : 'यह विकल्प सभी फ्रेम्स में दिखाई देता है, लेकिन केवल उन्हीं ब्रेकिंग/टेस्ट/सुविचार फ्रेम्स पर इनेबल होता है जिनमें रिबन सेट किया गया हो।'}
                </p>

                {isFrameRibbonSupported && isRibbonOn && (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 border-t border-neutral-800 scrollbar-thin">
                    {ribbonList.map((rb) => {
                      const isSel = currentRibbonUrl === rb.url;
                      return (
                        <button
                          key={rb.id}
                          type="button"
                          onClick={() => onChange({ customBreakingRibbonPng: rb.url, showBreakingRibbon: true })}
                          className={`p-2 rounded-xl text-left border transition-all cursor-pointer flex flex-col gap-1.5 shrink-0 w-40 sm:w-44 ${
                            isSel
                              ? (isSuvicharRibbonCtx ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-400/50 shadow-md' : 'bg-red-950/60 border-red-400 ring-2 ring-red-400/50 shadow-md')
                              : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold text-neutral-200">
                            <span className="truncate">{rb.name}</span>
                            {isSel && <span className={`${isSuvicharRibbonCtx ? 'text-amber-300' : 'text-red-300'} font-black shrink-0`}>✓</span>}
                          </div>
                          <div className="h-6 w-full bg-neutral-950 rounded border border-neutral-800 flex items-center justify-center p-1 overflow-hidden">
                            <img src={rb.url} alt={rb.name} className="h-full w-full object-contain" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* 3. Channel Logo Settings & Position Controls (Third in Step 6) */}
        <div className="p-3 bg-neutral-950/80 border border-neutral-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
              🏷️ चैनल / ब्रांड लोगो (शीर्ष दाईं ओर फिक्स):
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono shrink-0">
              Locked
            </span>
          </div>

          <div className={`flex items-center justify-between p-2.5 rounded-xl gap-3 border ${
            canSwapLogoLocationPhoto
              ? 'bg-cyan-950/30 border-cyan-500/40'
              : 'bg-neutral-900/70 border-neutral-800 opacity-65'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${canSwapLogoLocationPhoto ? 'text-cyan-300' : 'text-neutral-400'}`}>
                🔄 लोगो ⇄ लोकेशन स्विचर (Left ↔ Right)
              </span>
              <span className="text-[10px] text-neutral-400 block">
                {logoSwapLockHintPhoto}
              </span>
            </div>
            <button
              type="button"
              disabled={!canSwapLogoLocationPhoto}
              onClick={() => canSwapLogoLocationPhoto && updateField('swapLogoAndLocation', !card.swapLogoAndLocation)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 shrink-0 transition ${
                !canSwapLogoLocationPhoto
                  ? 'bg-neutral-900 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                  : card.swapLogoAndLocation
                    ? 'bg-cyan-400 text-slate-950 shadow cursor-pointer'
                    : 'bg-neutral-900 text-cyan-300 border border-cyan-500/50 hover:bg-neutral-800 cursor-pointer'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{!canSwapLogoLocationPhoto ? '🔒 लॉक्ड' : card.swapLogoAndLocation ? 'स्विच ON' : 'स्विच करें'}</span>
            </button>
          </div>

          {/* Approved Channel Logo Status Plate (Locked & Assigned) */}
          <div className="flex items-center gap-3 p-2.5 bg-neutral-900 rounded-xl border border-neutral-800">
            <div className="w-12 h-12 bg-neutral-950 rounded-lg border border-neutral-700 flex items-center justify-center overflow-hidden p-1 shadow-inner shrink-0">
              {card.customLogoUrl || (card as any).channelLogoUrl || (card as any).logoUrl ? (
                <img
                  src={card.customLogoUrl || (card as any).channelLogoUrl || (card as any).logoUrl}
                  alt="Channel Logo Preview"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-neutral-400 font-bold">लोगो</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs text-amber-300 font-bold flex items-center gap-1">
                ✓ चैनल लोगो (स्थिति फिक्स व लॉक)
              </span>
              <span className="text-[10.5px] text-neutral-400 block truncate mt-0.5">
                आधिकारिक चैनल प्रोफाइल से निर्धारित • स्केल: {Math.round((card.logoScale ?? 1.25) * 100)}%
              </span>
            </div>
            {effectiveAdmin && (
              <label className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[10px] font-bold border border-neutral-700 cursor-pointer shrink-0" title="एडमिन: लोगो बदलें">
                <Upload className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleLogoUpload(file);
                  }}
                />
              </label>
            )}
          </div>

              {/* Logo Resize Controls */}
              <div className="bg-neutral-900/90 border border-neutral-800 rounded-lg p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-neutral-300">लोगो का आकार:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChange({ logoScale: Math.max(0.5, (card.logoScale ?? 1.25) - 0.1) })}
                      className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 cursor-pointer"
                      title="छोटा करें"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ logoScale: Math.min(1.8, (card.logoScale ?? 1.25) + 0.1) })}
                      className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 cursor-pointer"
                      title="बड़ा करें"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ logoScale: 1.25, logoX: 5.5, logoY: undefined })}
                      className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-[10px] border border-neutral-700 cursor-pointer"
                      title="डिफ़ॉल्ट सेफ-ज़ोन (5.5%) पर रीसेट करें"
                    >
                      डिफ़ॉल्ट (125%)
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min="0.5"
                  max="1.8"
                  step="0.05"
                  value={card.logoScale ?? 1.25}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onChange({ logoScale: val, logoSizePercent: Math.round(val * 100) });
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-neutral-500 font-semibold">
                  <span>50% (छोटा)</span>
                  <span>125% (डिफ़ॉल्ट)</span>
                  <span>180% (बड़ा)</span>
                </div>
              </div>
            </div>

        {/* 4. Central Custom Footer Library Selection (Default OFF for all; Toggleable ONLY for Pro, VIP Desk, & Master Admin) */}
        {(() => {
          const isProOrVip = canUseCustomFooterLibrary;
          const activeDf = getDynamicFrameById(card.frameDesign || '');
          const bannedFooterColor = activeDf?.footerConfig?.bannedFooterColor || (activeDf as any)?.bannedFooterColor;

          // Frame-specific footer permissions: check if active frame allows custom footers
          const isCustomFooterAllowedForFrame = activeDf ? (activeDf.customFooterEnabled !== false && !activeDf.footerBrandingOnly) : true;
          if (!isCustomFooterAllowedForFrame && !effectiveAdmin) {
            return null;
          }

          const isLibraryOn = isProOrVip && customFooterLibraryEnabled;

          return (
            <div className="p-3 bg-neutral-950/80 border border-amber-500/40 rounded-xl space-y-3 text-xs shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <span className="text-base">🏛️</span>
                  <span>कस्टम फ़ुटर लाइब्रेरी (Custom Footers)</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {card.selectedCustomFooterId && isLibraryOn && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          selectedCustomFooterId: undefined,
                          customFooterConfig: undefined,
                          customFooterPng: undefined,
                        });
                      }}
                      className="text-[10px] text-red-400 hover:text-red-300 underline font-semibold cursor-pointer"
                    >
                      ✕ फ़ुटर हटाएं
                    </button>
                  )}
                  <button
                    type="button"
                    aria-pressed={isLibraryOn}
                    disabled={!isProOrVip}
                    onClick={() => {
                      if (!isProOrVip) return;
                      const nextOn = !customFooterLibraryEnabled;
                      setCustomFooterLibraryEnabled(nextOn);
                      if (!nextOn) {
                        onChange({
                          selectedCustomFooterId: undefined,
                          customFooterConfig: undefined,
                          customFooterPng: undefined,
                        });
                      }
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black border flex items-center gap-1 transition ${
                      !isProOrVip
                        ? 'bg-neutral-900 border-neutral-800 text-neutral-500 cursor-not-allowed opacity-75'
                        : isLibraryOn
                        ? 'bg-emerald-500 border-emerald-400 text-neutral-950 cursor-pointer shadow'
                        : 'bg-neutral-900 border-neutral-700 text-neutral-300 hover:border-amber-400 cursor-pointer'
                    }`}
                    title={
                      !isProOrVip
                        ? 'केवल Pro, VIP Desk या Master Admin के लिए उपलब्ध'
                        : isLibraryOn
                        ? 'कस्टम फ़ुटर बंद करें'
                        : 'कस्टम फ़ुटर चालू करें'
                    }
                  >
                    {!isProOrVip && <Lock className="w-2.5 h-2.5" />}
                    <span>{!isProOrVip ? 'OFF (PRO/VIP)' : isLibraryOn ? 'ON (चालू)' : 'OFF (बंद)'}</span>
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                {!isProOrVip
                  ? 'यह सुविधा डिफ़ॉल्ट रूप से बंद है और केवल प्रो (Pro), वीआईपी डेस्क (VIP Desk) व मास्टर एडमिन के लिए उपलब्ध है। बेसिक व एडवांस यूज़र नीचे दिए गए सामान्य फ़ुटर ब्रांडिंग विकल्प का उपयोग कर सकते हैं।'
                  : isLibraryOn
                  ? 'सेंट्रल एसेट लाइब्रेरी से आधुनिक फ़ुटर डिज़ाइन चुनें।'
                  : 'कस्टम फ़ुटर चुनने के लिए ऊपर दिए गए ON बटन को चालू करें।'}
              </p>

              {isLibraryOn && (
                <>
              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                {[
                  { id: 'all', label: 'सब (All)' },
                  { id: 'regular', label: 'रेगुलर फ़ुटर' },
                  { id: 'branding', label: 'ब्रांडिंग फ़ुटर' },
                  { id: 'social', label: 'सोशल मीडिया फ़ुटर' },
                  { id: 'news', label: 'न्यूज़ फ़ुटर' },
                  { id: 'special', label: 'स्पेशल फ़ुटर' },
                ].map((cat) => {
                  const isCatActive = footerCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFooterCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-all cursor-pointer ${
                        isCatActive
                          ? 'bg-amber-500 text-neutral-950 shadow-sm font-black'
                          : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Footer Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {libraryFooters
                  .filter((lf) => {
                    // Bug I: Exclude footers using Master Admin banned color for this template
                    if (bannedFooterColor && lf.footerConfig?.footerBgColor && lf.footerConfig.footerBgColor.toUpperCase() === bannedFooterColor.toUpperCase()) {
                      return false;
                    }
                    if (footerCategoryFilter === 'all') return true;
                    const c = String(lf.category || '').toLowerCase().trim();
                    if (footerCategoryFilter === 'regular') return c === 'regular' || c.includes('रेगुलर');
                    if (footerCategoryFilter === 'branding') return c === 'branding' || c.includes('ब्रांडिंग');
                    if (footerCategoryFilter === 'social') return c === 'social' || c.includes('सोशल');
                    if (footerCategoryFilter === 'news') return c === 'news' || c.includes('न्यूज़') || c.includes('न्यूज');
                    if (footerCategoryFilter === 'special') return c === 'special' || c.includes('स्पेशल');
                    return true;
                  })
              .map((lf) => {
                const isSelected = card.selectedCustomFooterId === lf.id;
                // Custom footers strictly usable by PRO and VIP DESK plans (or Admin). Basic and Advanced can view only.
                const isAllowed = isProOrVip;

                return (
                  <button
                    key={lf.id}
                    type="button"
                    onClick={() => {
                      if (!isAllowed) {
                        alert('कस्टम फ़ुटर केवल प्रो और वीआईपी डेस्क उपयोगकर्ताओं के लिए उपलब्ध है। बेसिक और एडवांस उपयोगकर्ता नीचे दिए गए फ़ुटर ब्रांडिंग विकल्प का उपयोग कर सकते हैं।');
                        return;
                      }
                      onChange({
                        selectedCustomFooterId: lf.id,
                        customFooterConfig: lf.footerConfig,
                        customFooterPng: (lf.assetUrl && String(lf.assetUrl).startsWith('http')) || (lf.url && String(lf.url).startsWith('http')) ? (lf.assetUrl || lf.url) : undefined,
                        footerBgColor: lf.footerConfig?.footerBgColor || card.footerBgColor,
                        footerTextColor: lf.footerConfig?.footerTextColor || card.footerTextColor,
                      });
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all relative ${
                      isSelected
                        ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-400/50 shadow-md cursor-pointer'
                        : isAllowed
                          ? 'bg-neutral-900 border-neutral-800 hover:border-neutral-700 cursor-pointer'
                          : 'bg-neutral-950/70 border-neutral-800/80 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="font-bold text-[11px] text-neutral-200 truncate">{lf.name}</span>
                      {!isAllowed ? (
                        <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-400 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-600/40 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          <span>PRO / VIP</span>
                        </span>
                      ) : isSelected ? (
                        <span className="text-[10px] font-black text-amber-400 shrink-0">✓ चयनित</span>
                      ) : null}
                    </div>

                    {/* Custom Footer Strip + 7 Vector SVG Icons Preview */}
                    <div
                      className="min-h-[26px] rounded border border-black/30 flex items-center justify-between gap-2 px-2 py-1 text-[9px] font-bold overflow-hidden"
                      style={{
                        backgroundColor: lf.footerConfig?.footerBgColor || '#FFFFFF',
                        color: lf.footerConfig?.footerTextColor || '#000000',
                      }}
                    >
                      <div className="flex items-center gap-1 shrink-0">
                        {(() => {
                          const fcBg = lf.footerConfig?.footerBgColor || '#FFFFFF';
                          const tone = resolveCustomFooterIconTone(fcBg, lf.footerConfig?.footerIconStyle);
                          return CUSTOM_FOOTER_SOCIAL_PLATFORMS.map((plat) => (
                            <img
                              key={plat}
                              src={getCustomFooterSocialSvgDataUrl(plat, tone, fcBg)}
                              alt={plat}
                              className="w-3 h-3 object-contain shrink-0"
                            />
                          ));
                        })()}
                      </div>
                      <span className="truncate">फ़ुटर पूर्वावलोकन • {lf.category || 'general'}</span>
                    </div>
                  </button>
                );
              })}
          </div>
                </>
              )}
        </div>
      );
    })()}

        {/* 3. Footer Settings & WhatsApp Toggle (Third in Step 6, No Website Box) */}
            <div className="p-3 bg-neutral-950/80 border border-neutral-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                  <span>फुटर ब्रैंडिंग एवं बैकग्राउंड सेटिंग्स:</span>
                </span>
                <span className="text-[10px] text-neutral-400">
                  कॉम्पैक्ट डिज़ाइन
                </span>
              </div>

              {/* Part H: 14-Color Dedicated Footer Background Palette */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-300 font-bold flex items-center gap-1">
                    <span>🎨</span>
                    <span>फुटर बैकग्राउंड रंग:</span>
                  </span>
                  <span className="font-mono text-[10px] text-amber-300 font-bold px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800">
                    {card.footerBgColor || '#FFFFFF'}
                  </span>
                </div>

                {(card.selectedCustomFooterId || card.customFooterPng) && (
                  <div className="p-2.5 bg-amber-950/40 border border-amber-500/50 rounded-xl text-[11px] text-amber-300 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>कस्टम फ़ुटर सक्रिय है। सामान्य बैकग्राउंड बदलने के लिए पहले फ़ुटर हटाएं।</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChange({ selectedCustomFooterId: undefined, customFooterConfig: undefined, customFooterPng: undefined })}
                      className="px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-[10px] shrink-0 cursor-pointer"
                    >
                      फ़ुटर हटाएं
                    </button>
                  </div>
                )}

                {(() => {
                  const activeDf = currentDynamicFrame || getDynamicFrameById(card.frameDesign || '');
                  const frameDefaultFooterBg = activeDf && ((activeDf as any).footerBrandingConfig?.footerBgColor || activeDf.footerConfig?.footerBgColor);
                  if (frameDefaultFooterBg) {
                    return (
                      <div className="p-3 bg-neutral-900/90 border border-neutral-800 rounded-xl text-[11px] text-amber-300 flex items-center gap-2">
                        <span>ℹ️</span>
                        <span>इस फ्रेम का फ़ुटर रंग फ्रेम डिज़ाइन के अनुसार निर्धारित है ({frameDefaultFooterBg})।</span>
                      </div>
                    );
                  }

                  if (effectiveTier === 'basic' && !effectiveAdmin) {
                    return (
                      <div className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 text-[11px] text-neutral-300 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>🔒 बेसिक पैकेज में फुटर बैकग्राउंड सफ़ेद निर्धारित है। अन्य रंगों के लिए एडवांस/प्रो/वीआईपी डेस्क चुनें।</span>
                      </div>
                    );
                  }

                  return (
                    <>
                      {/* Unified Single Palette for Footer Background */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[10.5px] text-neutral-400 font-semibold flex items-center gap-1.5">
                            <span>🎨</span>
                            <span>फुटर बैकग्राउंड रंग पैलेट:</span>
                          </span>
                          {card.footerBgColor && (
                            <span className="font-mono text-[10px] text-amber-300 font-bold px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800">
                              {card.footerBgColor}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin px-0.5">
                          {ALL_FOOTER_BG_PALETTE.map((p, idx) => {
                            const isSel = (card.footerBgColor || '#FFFFFF').toUpperCase() === p.color.toUpperCase();
                            const bannedArr = [
                              activeDf?.footerConfig?.bannedFooterColor,
                              (activeDf as any)?.bannedFooterColor,
                              ...(Array.isArray(activeDf?.footerConfig?.bannedFooterColors) ? activeDf.footerConfig.bannedFooterColors : []),
                              ...(Array.isArray((activeDf as any)?.bannedFooterColors) ? (activeDf as any).bannedFooterColors : []),
                            ]
                              .filter(Boolean)
                              .map((c: any) => String(c).trim().toUpperCase());
                            const isColorBanned = Boolean(
                              activeDf && (
                                bannedArr.includes(p.color.toUpperCase()) ||
                                (activeDf.footerConfig?.reserveWhiteBand && p.color.toUpperCase() === '#FFFFFF')
                              )
                            );
                            // Advance tier has 5 primary presets (indices 0..4); Pro/VIP/Admin has all 14
                            const isLockedForTier = !effectiveAdmin && effectiveTier === 'advanced' && idx >= 5;

                            return (
                              <button
                                key={p.color}
                                type="button"
                                disabled={isColorBanned}
                                onClick={() => {
                                  if (isColorBanned) return;
                                  if (isLockedForTier) {
                                    showAppWarning(
                                      'अतिरिक्त 9 फ़ुटर बैकग्राउंड रंग प्रो (PRO) एवं वीआईपी डेस्क (VIP DESK) प्लान में उपलब्ध हैं।',
                                      `${p.nameHi} फ़ुटर रंग लॉक है`
                                    );
                                    return;
                                  }
                                  onChange({ footerBgColor: p.color, selectedCustomFooterId: undefined, customFooterConfig: undefined, customFooterPng: undefined });
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 shrink-0 transition-all ${
                                  isColorBanned
                                    ? 'opacity-40 cursor-not-allowed bg-neutral-900 border-neutral-800'
                                    : isLockedForTier
                                      ? 'opacity-60 cursor-pointer border-neutral-800 hover:border-neutral-600 bg-neutral-900'
                                      : isSel
                                        ? 'ring-2 ring-yellow-400 scale-[1.03] shadow-md border-yellow-400 cursor-pointer'
                                        : 'hover:border-neutral-500 cursor-pointer'
                                } ${p.border || ''}`}
                                style={{
                                  backgroundColor: isLockedForTier ? '#1e293b' : p.color,
                                  color: isLockedForTier ? '#cbd5e1' : '#0F172A',
                                }}
                                title={
                                  isColorBanned
                                    ? '🚫 इस फ्रेम में यह रंग आरक्षित है'
                                    : isLockedForTier
                                      ? `🔒 ${p.nameHi} - केवल प्रो/वीआईपी डेस्क प्लान में उपलब्ध`
                                      : `${p.nameHi} (${p.name}) - ${p.color}`
                                }
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-neutral-400/60 shrink-0 shadow-inner"
                                  style={{ backgroundColor: p.color }}
                                />
                                <span className="text-[10.5px] whitespace-nowrap">{p.nameHi}</span>
                                {isColorBanned ? (
                                  <span className="font-mono text-[8px] text-red-600 font-black shrink-0">🚫 आरक्षित</span>
                                ) : isLockedForTier ? (
                                  <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                ) : (
                                  <span className="font-mono text-[9px] text-neutral-600 shrink-0">{p.color}</span>
                                )}
                                {isSel && !isColorBanned && !isLockedForTier && (
                                  <span className="text-yellow-600 font-black text-xs">✓</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Custom Color Option for Footer Background — strictly for VIP Desk and Admin */}
                      {(effectiveAdmin || effectiveTier === 'ultra') && (
                        <div className="flex items-center justify-between p-2 bg-neutral-900 rounded-lg border border-neutral-800">
                          <span className="text-[11px] text-neutral-300 font-semibold flex items-center gap-1.5">
                            <span>🖌️</span>
                            <span>कस्टम बैकग्राउंड रंग (VIP Desk):</span>
                          </span>
                          <div className="flex items-center gap-2">
                            {(() => {
                              const bannedFooterColor = activeDf?.footerConfig?.bannedFooterColor || (activeDf as any)?.bannedFooterColor;
                              return (
                                <>
                                  <input
                                    type="color"
                                    value={card.footerBgColor || '#FFFFFF'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (bannedFooterColor && val.toUpperCase() === bannedFooterColor.toUpperCase()) {
                                        alert(`यह रंग (${val}) मास्टर एडमिन द्वारा इस फ्रेम में प्रतिबंधित है।`);
                                        return;
                                      }
                                      onChange({ footerBgColor: val, selectedCustomFooterId: undefined, customFooterConfig: undefined, customFooterPng: undefined });
                                    }}
                                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                                    title="कस्टम बैकग्राउंड रंग चुनें"
                                  />
                                  <input
                                    type="text"
                                    value={card.footerBgColor || '#FFFFFF'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (bannedFooterColor && val.toUpperCase() === bannedFooterColor.toUpperCase()) {
                                        alert(`यह रंग (${val}) मास्टर एडमिन द्वारा इस फ्रेम में प्रतिबंधित है।`);
                                        return;
                                      }
                                      onChange({ footerBgColor: val, selectedCustomFooterId: undefined, customFooterConfig: undefined, customFooterPng: undefined });
                                    }}
                                    className="w-20 bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-white uppercase text-center"
                                  />
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Part I: Independent Footer Text Color Picker (Default #000000 Black) */}
              <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-300 font-bold flex items-center gap-1">
                    <span>✏️</span>
                    <span>फुटर टेक्स्ट रंग:</span>
                  </span>
                  <span className="font-mono text-[10px] text-amber-300 font-bold px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800">
                    {card.footerTextColor || '#000000'}
                  </span>
                </div>

                {effectiveTier === 'basic' && !effectiveAdmin ? (
                  <div className="p-2.5 bg-neutral-900 rounded-lg border border-neutral-800 text-[11px] text-neutral-300 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>🔒 बेसिक पैकेज में फुटर टेक्स्ट काला निर्धारित है।</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(effectiveTier === 'advanced' && !effectiveAdmin
                      ? FOOTER_TEXT_COLOR_PRESETS.filter(p => p.color !== '#FFFFFF')
                      : FOOTER_TEXT_COLOR_PRESETS
                    ).map((p) => {
                      const isSel = (card.footerTextColor || '#000000').toUpperCase() === p.color.toUpperCase();
                      return (
                        <button
                          key={p.color}
                          type="button"
                          onClick={() => onChange({ footerTextColor: p.color })}
                          className={`px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                            isSel ? 'ring-2 ring-yellow-400 scale-105 shadow-md border-yellow-400' : 'hover:border-neutral-500'
                          }`}
                          style={{
                            backgroundColor: p.color,
                            color: p.color === '#FFFFFF' ? '#0F172A' : '#FFFFFF',
                            borderColor: p.color === '#FFFFFF' ? '#D1D5DB' : '#4B5563',
                          }}
                          title={`${p.nameHi} - ${p.color}`}
                        >
                          <span className="text-[10px] whitespace-nowrap">{p.nameHi}</span>
                          {isSel && <span className="text-[10px]">✓</span>}
                        </button>
                      );
                    })}
                    {/* Custom Text Color Picker: strictly for VIP DESK and Admin */}
                    {(effectiveAdmin || effectiveTier === 'ultra') && (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <input
                          type="color"
                          value={card.footerTextColor || '#000000'}
                          onChange={(e) => onChange({ footerTextColor: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                          title="कस्टम टेक्स्ट रंग चुनें"
                        />
                        <input
                          type="text"
                          value={card.footerTextColor || '#000000'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^#[0-9A-Fa-f]{0,6}$/.test(val)) {
                              onChange({ footerTextColor: val });
                            }
                          }}
                          className="w-18 px-1.5 py-0.5 bg-neutral-950 border border-neutral-700 rounded text-amber-300 font-mono text-[11px] focus:border-yellow-400 focus:outline-hidden"
                          placeholder="#000000"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Live Contrast Warning if readability is reduced */}
                {(() => {
                  const getLum = (hex: string) => {
                    const c = (hex || '#FFFFFF').replace('#', '').trim();
                    let r = 255, g = 255, b = 255;
                    if (c.length === 3) {
                      r = parseInt(c[0] + c[0], 16);
                      g = parseInt(c[1] + c[1], 16);
                      b = parseInt(c[2] + c[2], 16);
                    } else if (c.length === 6) {
                      r = parseInt(c.substring(0, 2), 16);
                      g = parseInt(c.substring(2, 4), 16);
                      b = parseInt(c.substring(4, 6), 16);
                    }
                    return 0.2126 * (r / 255) + 0.7152 * (g / 255) + 0.0722 * (b / 255);
                  };
                  const bgLum = getLum(card.footerBgColor || '#FFFFFF');
                  const txLum = getLum(card.footerTextColor || '#000000');
                  const contrast = Math.abs(bgLum - txLum);
                  if (contrast < 0.25) {
                    return (
                      <div className="p-2 bg-amber-500/15 border border-amber-400/50 rounded-lg text-amber-200 text-[10.5px] flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                        <span>⚠️ ध्यान दें: बैकग्राउंड और टेक्स्ट रंग के बीच कम कंट्रास्ट के कारण फुटर टेक्स्ट पढ़ने में असुविधा हो सकती है।</span>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* WhatsApp Single Toggle */}
              <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                <div className="flex items-center justify-between p-2.5 bg-neutral-900 rounded-xl border border-neutral-800">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Footer में WhatsApp नंबर दिखाएँ</span>
                    </span>
                    <span className="text-[10.5px] text-neutral-400 block">
                      नंबर सीधे आपकी प्रोफ़ाइल के वाट्सएप सेक्शन से प्राप्त होता है।
                    </span>
                  </div>
                  {(card.newsType === 'bayanbazi' || currentDynamicFrame?.isStatementFrame || currentDynamicFrame?.newsFrameCategory === 'bayanbazi' || card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? (
                <div className="py-2.5 px-3 rounded-xl text-xs font-bold border border-neutral-800 bg-neutral-950/60 text-neutral-500 flex flex-col items-center justify-center gap-1 cursor-not-allowed select-none">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    <span>मल्टी ग्रिड (बंद)</span>
                  </div>
                  <span className="text-[9px] text-rose-300/80">
                    {(card.newsType === 'suvichar' || currentDynamicFrame?.newsFrameCategory === 'suvichar' || currentDynamicFrame?.designCategory === 'Suvichar') ? 'सुविचार में केवल 1 फोटो' : 'बयानबाजी में केवल 1 फोटो'}
                  </span>
                </div>
              ) : (effectiveTier === 'basic' || effectiveTier === 'advanced') && !effectiveAdmin ? (
                    <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 rounded-lg flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>केवल PRO / VIP</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChange({ showMobileNumber: card.showMobileNumber === false ? true : false })}
                      className={`px-3 py-1 text-xs font-black rounded-lg cursor-pointer transition-all shadow-sm active:scale-95 flex items-center gap-1.5 shrink-0 ${
                        card.showMobileNumber !== false
                          ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-300'
                          : 'bg-rose-950/80 text-rose-300 border border-rose-600/60 hover:bg-rose-900'
                      }`}
                    >
                      <span>{card.showMobileNumber !== false ? '✓ ON (दिखेगा)' : '✕ OFF (छिपा)'}</span>
                    </button>
                  )}
                </div>

                {/* VIP Desk WhatsApp Override Input Field */}
                {(effectiveAdmin || effectiveTier === 'ultra') && (
                  <div className="p-2.5 bg-neutral-900 rounded-xl border border-amber-500/40 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-amber-400" />
                        <span>WhatsApp नंबर बदलें (केवल इस ग्राफिक के लिए):</span>
                      </span>
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        VIP DESK
                      </span>
                    </div>
                    <input
                      type="text"
                      value={(card as any).contactNumber || card.whatsappNumber || ''}
                      onChange={(e) => onChange({ whatsappNumber: e.target.value, contactNumber: e.target.value } as any)}
                      placeholder="उदा. +91 9876543210 (खाली छोड़ने पर प्रोफ़ाइल नंबर दिखेगा)"
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
                    />
                    <span className="text-[10px] text-neutral-400 block">
                      * केवल इस ग्राफिक के लिए संपर्क नंबर बदलें। प्रोफ़ाइल नंबर अपरिवर्तित रहेगा।
                    </span>
                  </div>
                )}

                {/* Website Single Toggle (ON/OFF) */}
                <div className="flex items-center justify-between p-2.5 bg-neutral-900 rounded-xl border border-neutral-800">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-sky-400" />
                      <span>Footer में वेबसाइट (Website) दिखाएँ</span>
                    </span>
                    <span className="text-[10.5px] text-neutral-400 block">
                      वेबसाइट लिंक सीधे आपकी प्रोफ़ाइल से प्राप्त होती है।
                    </span>
                  </div>
                  {effectiveTier === 'basic' && !effectiveAdmin ? (
                    <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 rounded-lg flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>केवल ADVANCE/PRO/VIP</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChange({ showWebsite: card.showWebsite === false ? true : false })}
                      className={`px-3 py-1 text-xs font-black rounded-lg cursor-pointer transition-all shadow-sm active:scale-95 flex items-center gap-1.5 shrink-0 ${
                        card.showWebsite !== false
                          ? 'bg-sky-500 text-slate-950 ring-1 ring-sky-300'
                          : 'bg-rose-950/80 text-rose-300 border border-rose-600/60 hover:bg-rose-900'
                      }`}
                    >
                      <span>{card.showWebsite !== false ? '✓ ON (दिखेगा)' : '✕ OFF (छिपा)'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Step 6 Navigation Buttons */}
            {renderMobileStepNavigation(6)}
          </div>

          

      {/* ========================================================================= */}
      {/* STEP 7: डाउनलोड व कैप्शन (HD कार्ड एक्सपोर्ट व सोशल शेयर) */}
      {/* ========================================================================= */}
      {(mobileViewMode === 'all' || activeStep === 7) && (
        <div
          id="step-download"
          style={{ scrollMarginTop: '120px' }}
          className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-5 shadow-xl space-y-4 scroll-mt-28"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2.5 border-b border-neutral-800">
            <div>
              <h2 className="text-sm sm:text-base font-black text-teal-400 flex items-center gap-1.5 font-['Mukta']">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/40 text-[10px] font-mono font-black">7</span>
                <Download className="w-4 h-4 text-teal-400" />
                <span>स्टेप 7: डाउनलोड एवं कैप्शन</span>
              </h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                तैयार ग्राफिक डाउनलोड करें और सोशल मीडिया के लिए कैप्शन कॉपी करें
              </p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 font-bold border border-red-500/30 shrink-0">
              1080×1350 HD
            </span>
          </div>

          {/* 100% Completion Gate Notice */}
          {!editorProgress.is100Percent && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/50 text-amber-200 text-xs space-y-1">
              <div className="font-black text-amber-400 flex items-center justify-between">
                <span>🔒 डाउनलोड एवं कैप्शन लॉक ({editorProgress.percentage}% पूर्ण)</span>
                <span>{editorProgress.completedSteps}/{editorProgress.totalSteps} चरण</span>
              </div>
              <p className="text-[11px] text-amber-200/90">
                JPG डाउनलोड और कैप्शन कॉपी अनलॉक करने के लिए सभी 7 संपादन चरणों को 100% पूरा करें।
              </p>
            </div>
          )}

          {/* 1. Primary Action Button: सोशल मीडिया रेडी कार्ड डाउनलोड करें */}
          <button
            type="button"
            onClick={() => {
              if (!editorProgress.is100Percent) {
                if ((window as any).showAppToast) {
                  (window as any).showAppToast(`⚠️ डाउनलोड अनलॉक करने के लिए सभी 7 चरण 100% पूरे करें (वर्तमान: ${editorProgress.percentage}%)`);
                }
                return;
              }
              onDownload?.();
            }}
            disabled={downloading || !editorProgress.is100Percent}
            className={`w-full py-3.5 px-4 rounded-xl font-black text-xs sm:text-sm shadow-xl border flex items-center justify-center gap-2 transition-all ${
              !editorProgress.is100Percent
                ? 'bg-neutral-800 border-neutral-700 text-neutral-400 opacity-60 cursor-not-allowed'
                : 'bg-gradient-to-r from-red-650 via-red-600 to-red-700 hover:from-red-600 hover:to-red-700 text-white border-red-400/80 cursor-pointer active:scale-98'
            } disabled:opacity-50`}
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>
              {downloading
                ? 'कार्ड तैयार हो रहा है...'
                : !editorProgress.is100Percent
                ? `🔒 पहले 100% चरण पूरे करें (${editorProgress.percentage}%)`
                : 'सोशल मीडिया रेडी कार्ड डाउनलोड करें'}
            </span>
          </button>

          {/* 2. Caption Style Selector: 3 Options in 1 Row */}
          <div className="space-y-1.5 pt-1">
            <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>कैप्शन स्टाइल चुनें:</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep7CaptionStyle('detailed');
                  setStep7CaptionText(computeCaptionForStyle('detailed'));
                }}
                className={`py-2 px-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                  step7CaptionStyle === 'detailed'
                    ? 'border-yellow-400 bg-yellow-400 text-slate-950 font-black shadow-md ring-1 ring-yellow-400/60'
                    : 'border-neutral-800 bg-neutral-950/80 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <span>विस्तृत</span>
                {step7CaptionStyle === 'detailed' && <Check className="w-3 h-3 text-red-600 font-black" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep7CaptionStyle('bullet');
                  setStep7CaptionText(computeCaptionForStyle('bullet'));
                }}
                className={`py-2 px-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                  step7CaptionStyle === 'bullet'
                    ? 'border-yellow-400 bg-yellow-400 text-slate-950 font-black shadow-md ring-1 ring-yellow-400/60'
                    : 'border-neutral-800 bg-neutral-950/80 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <span>बुलेट पॉइंट्स</span>
                {step7CaptionStyle === 'bullet' && <Check className="w-3 h-3 text-red-600 font-black" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep7CaptionStyle('short');
                  setStep7CaptionText(computeCaptionForStyle('short'));
                }}
                className={`py-2 px-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                  step7CaptionStyle === 'short'
                    ? 'border-yellow-400 bg-yellow-400 text-slate-950 font-black shadow-md ring-1 ring-yellow-400/60'
                    : 'border-neutral-800 bg-neutral-950/80 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <span>संक्षिप्त</span>
                {step7CaptionStyle === 'short' && <Check className="w-3 h-3 text-red-600 font-black" />}
              </button>
            </div>
          </div>

          {/* 3. Ready Caption Box */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>तैयार कैप्शन:</span>
              </span>
              <span className="text-[10px] text-neutral-400 font-mono">
                {step7CaptionText.length}/2000
              </span>
            </div>
            <textarea
              rows={5}
              value={step7CaptionText}
              onChange={(e) => setStep7CaptionText(e.target.value)}
              placeholder="यहाँ आपका तैयार सोशल मीडिया कैप्शन प्रदर्शित होगा..."
              className="w-full bg-neutral-950 border border-neutral-750 focus:border-amber-400 rounded-xl p-3 text-xs sm:text-sm text-neutral-200 focus:outline-none font-['Noto_Sans_Devanagari'] leading-relaxed resize-none"
            />
          </div>

          {/* 4. Single Full-Width Copy Button */}
          <button
            type="button"
            onClick={handleCopyStep7Caption}
            disabled={!editorProgress.is100Percent}
            className={`w-full py-3.5 px-4 rounded-xl font-black text-xs sm:text-sm shadow-xl flex items-center justify-center gap-2 transition-all ${
              !editorProgress.is100Percent
                ? 'bg-neutral-800 border border-neutral-700 text-neutral-400 opacity-60 cursor-not-allowed'
                : 'bg-gradient-to-r from-rose-600 via-purple-600 to-indigo-600 hover:brightness-110 text-white cursor-pointer active:scale-98'
            }`}
          >
            {captionCopied ? (
              <>
                <Check className="w-4 h-4 text-yellow-300" />
                <span>सोशल मीडिया कैप्शन कॉपी हो गया! ✓</span>
              </>
            ) : !editorProgress.is100Percent ? (
              <>
                <Copy className="w-4 h-4 text-neutral-400" />
                <span>🔒 कैप्शन कॉपी करने हेतु 100% चरण पूरे करें ({editorProgress.percentage}%)</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-white" />
                <span>सोशल मीडिया कैप्शन कॉपी करें</span>
              </>
            )}
          </button>

          {/* Step 7 Nav Buttons */}
          {renderMobileStepNavigation(7)}
        </div>
      )}
        </>
      )}

      {/* Global Full-Screen Preview Modal */}
      {isPreviewModalOpen && (
        <div
          id="fullscreen-preview-modal"
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex flex-col justify-between p-3 sm:p-5 overflow-hidden select-none"
        >
          {/* Top Bar with Top-Centre Large AI NEWS MAKER Brand Logo & Close (×) Button */}
          <div className="relative z-[120] flex items-center justify-between pb-2.5 border-b border-neutral-800/90">
            <div className="flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-neutral-300 font-bold text-xs sm:text-sm hidden sm:inline">फुल-स्क्रीन प्रीव्यू</span>
            </div>

            {/* Top-Centre Large Brand Logo */}
            <div className="flex items-center gap-2.5 bg-neutral-900/95 border border-amber-500/40 px-3.5 py-1.5 rounded-full shadow-lg">
              <img
                src="/assets/ai_news_maker_logo.png"
                alt="AI NEWS MAKER"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover ring-2 ring-amber-400"
              />
              <div className="flex flex-col leading-none">
                <span className="text-amber-400 font-black text-xs sm:text-sm tracking-wider uppercase">
                  AI NEWS MAKER
                </span>
                <span className="text-[9px] text-neutral-300 font-semibold">
                  लाइव ग्राफ़िक प्रीव्यू
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsPreviewModalOpen(false)}
              aria-label="प्रीव्यू बंद करें"
              className="w-9 h-9 rounded-full bg-red-600/90 hover:bg-red-500 text-white font-black flex items-center justify-center shadow-lg border border-red-400/50 cursor-pointer active:scale-95 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Proportional Graphic Card Preview */}
          <div className="relative z-[110] flex-1 flex items-center justify-center py-2 overflow-hidden">
            <div className="relative w-full max-w-[350px] sm:max-w-[400px] md:max-w-[440px] rounded-xl overflow-hidden shadow-2xl border border-neutral-700 bg-black flex items-center justify-center">
              <CardPreview card={card} showPreviewWatermark={true} />
            </div>
          </div>

          {/* Bottom Return Action */}
          <div className="relative z-[120] flex items-center justify-between gap-3 pt-2 border-t border-neutral-800/90">
            <button
              type="button"
              onClick={() => setIsPreviewModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-neutral-800 via-neutral-700 to-neutral-800 hover:from-neutral-700 hover:to-neutral-700 border border-neutral-600 text-white font-black text-xs sm:text-sm cursor-pointer active:scale-98 transition"
            >
              ✕ प्रीव्यू बंद करें और संपादन पर लौटें
            </button>
          </div>
        </div>
      )}

      {editingTestFrame && (
        <ErrorBoundary fallbackTitle="फ़ोटो फ़्रेम जनरेटर में समस्या आई">
          <React.Suspense fallback={null}>
            <DynamicFrameGeneratorModal
              isOpen={true}
              initialFrame={editingTestFrame}
              onClose={() => setEditingTestFrame(null)}
              onSaveSuccess={() => {
                setEditingTestFrame(null);
                window.dispatchEvent(new Event('template_plans_updated'));
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
};
