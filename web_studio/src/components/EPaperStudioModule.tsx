import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Newspaper,
  Download,
  Sparkles,
  Upload,
  Trash2,
  Plus,
  LayoutTemplate,
  ShieldCheck,
  Search,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  Wand2,
  Type,
  Megaphone,
  ChevronLeft,
  ChevronRight,
  Users,
  Move,
  CheckCircle2,
} from 'lucide-react';
import { NewsCardData, AspectRatio } from '../types';
import { EPaperJacketEditor } from './EPaperJacketEditor';
import { EPaperLiveCanvas } from './EPaperLiveCanvas';
import { renderCardToCanvas, downloadCanvas } from '../lib/CanvasExporter';
import { getAuthHeaders, getApiUrl } from '../lib/apiConfig';
import { setActiveHeaderPng } from '../lib/headerUtils';
import { setActiveFooterPng } from '../lib/footerUtils';
import { ReporterUser } from './LoginModal';
import { EPAPER_FRAME_CATEGORIES } from './EPaperFrameDesignerPanel';

const DynamicFrameGeneratorModal = React.lazy(() =>
  import('./DynamicFrameGeneratorModal').then((m) => ({ default: m.DynamicFrameGeneratorModal }))
);

export type EpaperMarkKey =
  | 'logo'
  | 'date'
  | 'suvichar'
  | 'rni'
  | 'website'
  | 'social'
  | 'photo1'
  | 'photo2'
  | 'photo3';

export interface EpaperElementMark {
  enabled: boolean;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface EPaperTemplateItem {
  id: string;
  name: string;
  description?: string;
  category?: string;
  approvalStatus?: string;
  isFixed?: boolean;
  aspectRatio: '4:5' | '16:9' | '9:16' | '1:1';
  epaperTheme: 'subtle-cream' | 'pure-white';
  epaperFontFamily: 'kohinoor-tiro' | 'kohinoor-noto' | 'tiro-khand' | 'serif-traditional' | 'sans-modern' | 'mukta-print' | 'kokila-khand' | 'serif-martel' | 'baloo';
  epaperStoryLayout: '2_equal_cols' | 'story_with_highlights' | '2_cols_with_quote' | '2_cols_with_highlights';
  epaperPhotoLayout:
    | '1_top'
    | '1_thumb_left'
    | '1_below_highlights'
    | '2_side'
    | '3_split'
    | '1_top_2_bottom'
    | '2_column_bottom'
    | '0_none';
  epaperDropCap?: boolean;
  customHeaderUrl?: string;
  customFooterUrl?: string;
  headerHeightPct?: number;
  footerHeightPct?: number;
  safeMarginPx?: number;
  rniNumber?: string;
  suvicharText?: string;
  defaultHeaderStyle?: string;
  defaultFooterStyle?: string;
  elementMarks?: Record<string, EpaperElementMark>;
  perRatioConfigs?: Record<string, any>;
  assignedToEmail?: string;
  assignedPlanTier?: string;
  assignedPlanTiers?: string[];
}

interface EPaperStudioModuleProps {
  currentUser?: ReporterUser | null;
  isAdmin?: boolean;
  isMasterAdmin?: boolean;
  initialPost?: any | null;
}

const DEFAULT_ELEMENT_MARKS: Record<EpaperMarkKey, EpaperElementMark> = {
  logo: { enabled: true, label: 'लोगो (Logo)', x: 4, y: 2, width: 18, height: 8, color: '#f59e0b' },
  date: { enabled: true, label: 'दिनांक (Date)', x: 72, y: 3, width: 24, height: 5, color: '#38bdf8' },
  rni: { enabled: true, label: 'RNI नंबर', x: 24, y: 2, width: 26, height: 4, color: '#f43f5e' },
  suvichar: { enabled: true, label: 'सुविचार (Suvichar)', x: 10, y: 12, width: 80, height: 5, color: '#a855f7' },
  photo1: { enabled: true, label: 'फोटो बॉक्स 1', x: 8, y: 26, width: 42, height: 24, color: '#06b6d4' },
  photo2: { enabled: false, label: 'फोटो बॉक्स 2', x: 52, y: 26, width: 40, height: 24, color: '#8b5cf6' },
  photo3: { enabled: false, label: 'फोटो बॉक्स 3', x: 8, y: 52, width: 40, height: 20, color: '#f97316' },
  website: { enabled: true, label: 'वेबसाइट', x: 6, y: 95, width: 38, height: 4, color: '#10b981' },
  social: { enabled: true, label: 'सोशल मीडिया (@)', x: 56, y: 95, width: 38, height: 4, color: '#ec4899' },
};

const EPAPER_HF_SIZE_GUIDE: Record<
  '4:5' | '16:9' | '9:16' | '1:1',
  {
    canvasLabel: string;
    headerRec: string;
    footerRec: string;
    expectedWidth: number;
    minHeaderRatio: number;
    maxHeaderRatio: number;
    minFooterRatio: number;
    maxFooterRatio: number;
  }
> = {
  '4:5': {
    canvasLabel: '4:5 पोर्ट्रेट (1080×1350 px)',
    headerRec: '1080 × 160–200 px (चौड़ाई:ऊँचाई ≈ 5.4:1 – 6.8:1)',
    footerRec: '1080 × 90–130 px (चौड़ाई:ऊँचाई ≈ 8.3:1 – 12:1)',
    expectedWidth: 1080,
    minHeaderRatio: 3.5,
    maxHeaderRatio: 9.5,
    minFooterRatio: 5.5,
    maxFooterRatio: 16,
  },
  '16:9': {
    canvasLabel: '16:9 वाइडस्क्रीन (1920×1080 px)',
    headerRec: '1920 × 130–180 px (चौड़ाई:ऊँचाई ≈ 10.6:1 – 14.7:1)',
    footerRec: '1920 × 80–120 px (चौड़ाई:ऊँचाई ≈ 16:1 – 24:1)',
    expectedWidth: 1920,
    minHeaderRatio: 7.0,
    maxHeaderRatio: 20.0,
    minFooterRatio: 10.0,
    maxFooterRatio: 28.0,
  },
  '9:16': {
    canvasLabel: '9:16 स्टोरी (1080×1920 px)',
    headerRec: '1080 × 170–240 px (चौड़ाई:ऊँचाई ≈ 4.5:1 – 6.4:1)',
    footerRec: '1080 × 100–150 px (चौड़ाई:ऊँचाई ≈ 7.2:1 – 10.8:1)',
    expectedWidth: 1080,
    minHeaderRatio: 3.0,
    maxHeaderRatio: 9.0,
    minFooterRatio: 5.0,
    maxFooterRatio: 15.0,
  },
  '1:1': {
    canvasLabel: '1:1 स्क्वायर (1080×1080 px)',
    headerRec: '1080 × 130–180 px (चौड़ाई:ऊँचाई ≈ 6.0:1 – 8.3:1)',
    footerRec: '1080 × 85–125 px (चौड़ाई:ऊँचाई ≈ 8.6:1 – 12.7:1)',
    expectedWidth: 1080,
    minHeaderRatio: 4.0,
    maxHeaderRatio: 11.0,
    minFooterRatio: 6.0,
    maxFooterRatio: 16.0,
  },
};

const NEWSPAPER_HEADER_PRESETS = [
  { id: 'classic_masthead', label: '1. दैनिक समाचार क्लासिक मास्टहेड' },
  { id: 'bureau_edition', label: '2. राष्ट्रीय ब्यूरो व RNI मास्टहेड' },
  { id: 'breaking_bulletin', label: '3. ब्रेकिंग न्यूज़ विशेष एडिशन' },
];

const NEWSPAPER_FOOTER_PRESETS = [
  { id: 'newspaper_rni_social', label: '1. क्लासिक RNI + सोशल मीडिया पट्टी' },
  { id: 'daily_page_footer', label: '2. दैनिक पृष्ठ संख्या + संपर्क फुटर' },
  { id: 'whatsapp_reader_bar', label: '3. WhatsApp एडिशन रीडर बार' },
];

const STUDIO_STEPS: Array<{
  id: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  shortLabel: string;
  label: string;
  icon: string;
  editorSection?: 'ai-pressnote' | 'content' | 'theme' | 'photos' | 'ads' | 'caption';
}> = [
  { id: 1, shortLabel: 'फ्रेम/हेडर', label: '1. साइज, टेम्पलेट, दिनांक व हेडर/फुटर', icon: '🎨' },
  { id: 2, shortLabel: 'प्रेस नोट', label: '2. होम फ़ीड / AI प्रेस नोट', icon: '🤖', editorSection: 'ai-pressnote' },
  { id: 3, shortLabel: 'हेडलाइन', label: '3. हेडलाइन, बायलाइन व खबर', icon: '✍️', editorSection: 'content' },
  { id: 4, shortLabel: 'थीम/कॉलम', label: '4. अखबार थीम, फ़ॉन्ट व कॉलम', icon: '📰', editorSection: 'theme' },
  { id: 5, shortLabel: 'फोटो', label: '5. मल्टी-फोटो ग्रिड व क्रॉप', icon: '📷', editorSection: 'photos' },
  { id: 6, shortLabel: 'विज्ञापन', label: '6. विज्ञापन बॉक्स (1 व 2)', icon: '📢', editorSection: 'ads' },
  { id: 7, shortLabel: 'कैप्शन', label: '7. डाउनलोड व कैप्शन', icon: '⬇️', editorSection: 'caption' },
];

export const EPaperStudioModule: React.FC<EPaperStudioModuleProps> = ({
  currentUser,
  isAdmin = false,
  isMasterAdmin = false,
  initialPost = null,
}) => {
  const onboardingStorageKey = `epaper_profile_setup_${
    (currentUser?.email || currentUser?.id || 'guest').toLowerCase()
  }`;
  const [epaperOnboarded, setEpaperOnboarded] = useState<boolean>(() => {
    if (isAdmin) return true;
    try {
      const raw = localStorage.getItem(onboardingStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Boolean(parsed?.completed);
      }
    } catch {}
    return false;
  });
  const [onboardCity, setOnboardCity] = useState<string>(
    () => (currentUser as any)?.district || (currentUser as any)?.city || (currentUser as any)?.location || 'भोपाल'
  );
  const [onboardHasRni, setOnboardHasRni] = useState<boolean>(false);
  const [onboardRniNumber, setOnboardRniNumber] = useState<string>('');
  const [onboardWebsite, setOnboardWebsite] = useState<string>(
    () => (currentUser as any)?.website || (currentUser as any)?.channelWebsite || (currentUser as any)?.websiteUrl || ''
  );
  const [onboardSocial, setOnboardSocial] = useState<string>(
    () => (currentUser as any)?.socialHandle || (currentUser as any)?.instagramId || (currentUser as any)?.socialMediaHandle || ''
  );
  const [onboardSafetyConsent, setOnboardSafetyConsent] = useState<boolean>(false);
  const [onboardApprovalStatus, setOnboardApprovalStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>('none');
  const [rniApprovalStatus, setRniApprovalStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>('none');
  const [submittingOnboarding, setSubmittingOnboarding] = useState<boolean>(false);
  const [onboardTemplateId, setOnboardTemplateId] = useState<string>('');
  const [subMode, setSubMode] = useState<'studio' | 'generator'>('studio');
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [showAdminSafeZone, setShowAdminSafeZone] = useState<boolean>(false);
  const [genStep, setGenStep] = useState<1 | 2 | 3 | 4>(1);
  const [genShowRni, setGenShowRni] = useState<boolean>(true);
  const [applyHfToAllRatios, setApplyHfToAllRatios] = useState<boolean>(false);
  const [designSourceMode, setDesignSourceMode] = useState<'template' | 'custom_hf'>('template');
  const [selectedEpaperCategory, setSelectedEpaperCategory] = useState<string>('classic_epaper');
  const [hfValidationMsg, setHfValidationMsg] = useState<string | null>(null);

  const [templates, setTemplates] = useState<EPaperTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [homeFeedPosts, setHomeFeedPosts] = useState<any[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedSearch, setFeedSearch] = useState('');
  const [showFeedPicker, setShowFeedPicker] = useState(false);

  // Plan-wise user accounts (Admin Generator)
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userPlanFilter, setUserPlanFilter] = useState<'all' | 'basic' | 'advance' | 'professional' | 'ultra'>('all');
  const [userSearch, setUserSearch] = useState('');

  const [isExporting, setIsExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const buildSampleTestCard = (): NewsCardData =>
    ({
      id: `epaper-${Date.now()}`,
      headline: 'शहर में प्रशासन की बड़ी कार्रवाई, अतिक्रमण हटाने चला विशेष अभियान',
      epaperHeadline: 'शहर में प्रशासन की बड़ी कार्रवाई, अतिक्रमण हटाने चला विशेष अभियान',
      epaperSubHeadline: 'सुबह से पुलिस और नगर निगम अमले ने मुख्य मार्गों पर चलाया संयुक्त अभियान',
      epaperKicker: 'विशेष रिपोर्ट',
      epaperCity: 'भोपाल',
      epaperByline: `${currentUser?.fullName || currentUser?.name || 'विशेष संवाददाता'}, भोपाल`,
      epaperArticleBody:
        'भोपाल। शहर के प्रमुख चौराहों और मुख्य बाजार क्षेत्र में यातायात व्यवस्था को सुगम बनाने के लिए प्रशासन ने मंगलवार सुबह विशेष अभियान शुरू किया। नगर निगम और यातायात पुलिस की संयुक्त टीम ने मुख्य मार्ग के दोनों ओर किए गए अस्थायी अतिक्रमण को हटाया। अधिकारियों ने स्पष्ट किया कि पैदल यात्रियों और वाहन चालकों की सुविधा के लिए यह कार्रवाई आगे भी जारी रहेगी। स्थानीय व्यापारियों से भी निर्धारित सीमा के भीतर ही सामग्री रखने की अपील की गई है ताकि यातायात बाधित न हो।',
      epaperHighlightsTitle: 'कार्रवाई के मुख्य बिंदु',
      epaperHighlights: [
        'नगर निगम और पुलिस की संयुक्त टीम ने मुख्य मार्ग पर की कार्रवाई',
        'यातायात सुगम बनाने के लिए अस्थायी अतिक्रमण हटाए गए',
        'व्यापारियों को निर्धारित सीमा में व्यवसाय करने की समझाइश',
      ],
      epaperQuoteText: 'शहर की यातायात व्यवस्था सुधारने के लिए यह अभियान नियमित रूप से जारी रहेगा।',
      epaperQuoteSpeaker: 'प्रशासनिक अधिकारी',
      epaperShowQuote: false,
      epaperPromoTagline: `📢 अब आप भी भेजें अपनी खबर: ${currentUser?.mobileNumber || '9669802408'}`,
      epaperTheme: 'subtle-cream',
      epaperFontFamily: 'tiro-khand',
      epaperStoryLayout: '2_equal_cols',
      epaperPhotoLayout: '1_top',
      epaperPhotoHeightMode: 'normal',
      epaperFontSize: 18,
      headlineFontSize: 28,
      epaperDropCap: true,
      epaperBalanceColumns: true,
      epaperRniNumber: 'RNI: MPHIN/2026/001',
      epaperSuvichar: 'सत्य, तथ्य और निष्पक्ष पत्रकारिता ही लोकतंत्र की शक्ति है।',
      frameDesign: 'jacket-epaper',
      aspectRatio: '4:5',
      epaperTemplateId: 'epaper-fixed-classic-2col',
      location: 'भोपाल, मध्य प्रदेश',
      brandName: currentUser?.channelName || 'BREAKING NEWS WALA',
      channelName: currentUser?.channelName || 'BREAKING NEWS WALA',
      customLogoUrl: currentUser?.channelLogoUrl || '/assets/breaking_news_wala_logo.svg',
      websiteUrl: currentUser?.website || 'breakingnewswala.com',
      whatsappNumber: currentUser?.mobileNumber || '9669802408',
      socialHandle: currentUser?.socialHandle || '@breakingnewswala',
      showMasterBranding: true,
      headerPosition: 'top',
      showHeader: true,
      showFooter: true,
      showDate: true,
      showLocation: true,
      showWebsite: true,
      showMobileNumber: true,
      images: { main: '/assets/sample_news_bus.svg' },
      imagePositions: { main: { x: 50, y: 50, zoom: 1 } },
      epaperPhotoCaption: 'मुख्य मार्ग पर अतिक्रमण हटाती प्रशासन और पुलिस की संयुक्त टीम।',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    } as unknown as NewsCardData);

  const [card, setCard] = useState<NewsCardData>(() => buildSampleTestCard());
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() => new Set([1]));

  useEffect(() => {
    setVisitedSteps((prev) => {
      if (prev.has(activeStep)) return prev;
      const next = new Set(prev);
      next.add(activeStep);
      return next;
    });
  }, [activeStep]);

  // Template Generator form state (Admin & Master Admin)
  const [genName, setGenName] = useState('कस्टम ई-पेपर एडिशन');
  const [genDesc, setGenDesc] = useState('कस्टम हेडर व फुटर PNG के साथ 100% सेफ ज़ोन न्यूज़पेपर लेआउट');
  const [genRatio, setGenRatio] = useState<'4:5' | '16:9' | '9:16' | '1:1'>('4:5');
  const [genTheme, setGenTheme] = useState<'subtle-cream' | 'pure-white'>('subtle-cream');
  const [genFont, setGenFont] = useState<'serif-traditional' | 'serif-martel' | 'sans-modern' | 'baloo'>('serif-traditional');
  const [genStoryLayout, setGenStoryLayout] = useState<'2_equal_cols' | 'story_with_highlights' | '2_cols_with_quote' | '2_cols_with_highlights'>('2_equal_cols');
  const [genPhotoLayout, setGenPhotoLayout] = useState<EPaperTemplateItem['epaperPhotoLayout']>('1_top');
  const [genHeaderPng, setGenHeaderPng] = useState('');
  const [genFooterPng, setGenFooterPng] = useState('');
  const [genHeaderPct, setGenHeaderPct] = useState(11);
  const [genFooterPct, setGenFooterPct] = useState(6);
  const [genSafeMarginPx, setGenSafeMarginPx] = useState(50);
  const [genAssignedEmail, setGenAssignedEmail] = useState('');
  const [genAssignedPlanTier, setGenAssignedPlanTier] = useState('');
  const [genRniNumber, setGenRniNumber] = useState('RNI: MPHIN/2026/001');
  const [genSuvicharText, setGenSuvicharText] = useState('सत्य, तथ्य और निष्पक्ष पत्रकारिता ही लोकतंत्र की शक्ति है।');
  const [genHeaderStyle, setGenHeaderStyle] = useState('classic_masthead');
  const [genFooterStyle, setGenFooterStyle] = useState('newspaper_rni_social');
  const [elementMarks, setElementMarks] = useState<Record<EpaperMarkKey, EpaperElementMark>>(() => ({
    ...DEFAULT_ELEMENT_MARKS,
  }));
  const [selectedMarkKey, setSelectedMarkKey] = useState<EpaperMarkKey>('logo');
  const genCanvasRef = useRef<HTMLDivElement | null>(null);
  const [isSavingTpl, setIsSavingTpl] = useState(false);

  // Google Gemini Raw Script inside Generator
  const [genRawScript, setGenRawScript] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  const loadTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const emailQ = !isAdmin && currentUser?.email ? `?email=${encodeURIComponent(currentUser.email)}` : '';
      const resp = await fetch(getApiUrl(`/api/epaper-templates${emailQ}`));
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
    } catch {}
    setLoadingTemplates(false);
  };

  const loadHomeFeed = async () => {
    setLoadingFeed(true);
    try {
      const resp = await fetch(getApiUrl('/api/news-posts?limit=100'));
      const data = await resp.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
      // E-Paper Studio: Prioritize Pre-Published news tagged with 'epaper' (ई-पेपर एडिशन)
      const eligible = list.filter((p: any) => {
        const isPrePub =
          Boolean(p?.isPrePublished) ||
          String(p?.status || '').toLowerCase() === 'pre_published' ||
          String(p?.editorialStatus || '').toLowerCase() === 'pre_published';
        const tags = Array.isArray(p?.frameTags)
          ? p.frameTags.map((t: any) => String(t).toLowerCase().trim())
          : [];
        const hasEpaperTag =
          tags.includes('epaper') ||
          tags.includes('e-paper') ||
          tags.includes('epaper_edition') ||
          String(p?.newsType || '').toLowerCase() === 'epaper';
        return isPrePub && hasEpaperTag;
      });
      setHomeFeedPosts(eligible);
    } catch {}
    setLoadingFeed(false);
  };

  const loadUsers = async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const resp = await fetch(getApiUrl('/api/users'), { headers: getAuthHeaders() });
      const data = await resp.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.users) ? data.users : [];
      setAllUsers(list);
    } catch {}
    setLoadingUsers(false);
  };

  useEffect(() => {
    loadTemplates();
    loadHomeFeed();
    if (isAdmin) loadUsers();
    const onTplUpdated = () => loadTemplates();
    window.addEventListener('epaper_templates_updated', onTplUpdated);
    return () => window.removeEventListener('epaper_templates_updated', onTplUpdated);
  }, [isAdmin]);

  const normalizePlanTier = (u: any): 'basic' | 'advance' | 'professional' | 'ultra' => {
    const raw = String(u?.tier || u?.planName || u?.subscriptionTier || 'basic').toLowerCase();
    if (raw.includes('vip') || raw.includes('ultra')) return 'ultra';
    if (raw.includes('pro')) return 'professional';
    if (raw.includes('adv')) return 'advance';
    return 'basic';
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      const tier = normalizePlanTier(u);
      if (userPlanFilter !== 'all' && tier !== userPlanFilter) return false;
      if (!q) return true;
      return (
        String(u?.email || '').toLowerCase().includes(q) ||
        String(u?.fullName || u?.name || '').toLowerCase().includes(q) ||
        String(u?.channelName || u?.channelNameHi || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, userPlanFilter, userSearch]);

  const userPlanTier = useMemo(() => normalizePlanTier(currentUser), [currentUser]);

  const userVisibleTemplates = useMemo(() => {
    const emailLower = (currentUser?.email || '').toLowerCase();
    return templates.filter((tpl) => {
      if (!tpl.isFixed && tpl.approvalStatus === 'TESTING') return false;
      if (isAdmin) return true;
      if (tpl.isFixed) return true;
      if (tpl.assignedToEmail && tpl.assignedToEmail.toLowerCase() === emailLower) return true;
      if (Array.isArray(tpl.assignedPlanTiers) && tpl.assignedPlanTiers.length > 0) {
        return tpl.assignedPlanTiers.map((p) => p.toLowerCase()).includes(userPlanTier);
      }
      if (tpl.assignedPlanTier) {
        return tpl.assignedPlanTier.toLowerCase() === userPlanTier;
      }
      return !tpl.assignedToEmail;
    });
  }, [templates, isAdmin, currentUser, userPlanTier]);

  const inferEpaperCategory = (tpl: EPaperTemplateItem): string => {
    if (tpl.category) return tpl.category;
    const idLower = String(tpl.id || '').toLowerCase();
    if (idLower.includes('inset')) return 'inset_highlights';
    if (idLower.includes('story') || tpl.aspectRatio === '9:16') return 'story_edition';
    if (idLower.includes('digest') || tpl.aspectRatio === '1:1') return 'digest_square';
    if (idLower.includes('wide') || tpl.aspectRatio === '16:9') return 'breaking_bulletin';
    return 'classic_epaper';
  };

  const sizeMatchedTemplates = useMemo(() => {
    const curRatio = card.aspectRatio || '4:5';
    return userVisibleTemplates.filter((tpl) => tpl.aspectRatio === curRatio);
  }, [userVisibleTemplates, card.aspectRatio]);

  const categoryFilteredTemplates = useMemo(() => {
    if (selectedEpaperCategory === 'all') return sizeMatchedTemplates;
    return sizeMatchedTemplates.filter((tpl) => inferEpaperCategory(tpl) === selectedEpaperCategory);
  }, [sizeMatchedTemplates, selectedEpaperCategory]);

  useEffect(() => {
    if (isAdmin) return;
    try {
      const raw = localStorage.getItem(onboardingStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.completed) {
          setEpaperOnboarded(true);
          if (parsed.city) setOnboardCity(parsed.city);
          setOnboardHasRni(Boolean(parsed.hasRni));
          if (parsed.rniNumber) setOnboardRniNumber(parsed.rniNumber);
          if (parsed.website) setOnboardWebsite(parsed.website);
          if (parsed.socialHandle) setOnboardSocial(parsed.socialHandle);
          if (parsed.selectedTemplateId) setOnboardTemplateId(parsed.selectedTemplateId);
          setCard((prev) => ({
            ...prev,
            epaperCity: parsed.city || prev.epaperCity,
            epaperShowRni: Boolean(parsed.hasRni),
            epaperRniNumber: parsed.hasRni ? (parsed.rniNumber || prev.epaperRniNumber) : '',
            epaperWebsite: parsed.website || prev.epaperWebsite,
            epaperSocialHandle: parsed.socialHandle || prev.epaperSocialHandle,
          }));
        }
      }
    } catch {}
  }, [onboardingStorageKey, isAdmin]);

  useEffect(() => {
    if (!initialPost) return;
    applyHomeFeedPost(initialPost);
    setSubMode('studio');
    setActiveStep(3);
  }, [initialPost]);

  useEffect(() => {
    if (isAdmin || !currentUser?.email) return;
    fetch(getApiUrl(`/api/epaper/onboarding-status?email=${encodeURIComponent(currentUser.email)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.success) return;
        if (data.signupApproved) {
          setOnboardApprovalStatus('approved');
        } else if (data.pendingRequest?.requestType === 'signup') {
          setOnboardApprovalStatus('pending');
        } else if (data.latest?.requestType === 'signup' && data.latest?.status === 'rejected') {
          setOnboardApprovalStatus('rejected');
        }
        if (data.rniApproved) {
          setRniApprovalStatus('approved');
          setOnboardHasRni(true);
          const approvedRni = (data.requests || []).find((x: any) => x.hasRni && x.status === 'approved')?.rniNumber || '';
          if (approvedRni) {
            setOnboardRniNumber(approvedRni);
            updateCard({ epaperShowRni: true, epaperRniNumber: approvedRni } as any);
          }
        } else if (data.pendingRequest?.requestType === 'rni_enable') {
          setRniApprovalStatus('pending');
        }
      })
      .catch(() => {});
  }, [currentUser?.email, isAdmin]);

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardSafetyConsent) {
      setStatusMsg('⚠️ कृपया पहले सुरक्षा व संपादकीय जिम्मेदारी सहमति चेकबॉक्स पर टिक करें।');
      return;
    }
    const existingSavedRaw = (() => {
      try {
        return JSON.parse(localStorage.getItem(onboardingStorageKey) || 'null');
      } catch {
        return null;
      }
    })();
    const isSwitchingRniFromNoToYes = Boolean(existingSavedRaw?.completed && !existingSavedRaw?.hasRni && onboardHasRni && rniApprovalStatus !== 'approved');

    const payload = {
      completed: true,
      city: onboardCity.trim() || 'भोपाल',
      hasRni: isSwitchingRniFromNoToYes ? false : onboardHasRni,
      rniNumber: (isSwitchingRniFromNoToYes ? false : onboardHasRni) ? onboardRniNumber.trim() : '',
      website: onboardWebsite.trim(),
      socialHandle: onboardSocial.trim(),
      selectedTemplateId: onboardTemplateId,
      safetyConsentAccepted: true,
      updatedAt: Date.now(),
    };
    setSubmittingOnboarding(true);
    try {
      const resolvedLogo =
        currentUser?.channelLogo ||
        (currentUser as any)?.channelLogoUrl ||
        (currentUser as any)?.channelLogoPngUrl ||
        '';
      const resolvedChannelName =
        (currentUser as any)?.channelNameHi ||
        (currentUser as any)?.channelName ||
        currentUser?.fullName ||
        'समाचार चैनल';
      if (currentUser?.email) {
        await fetch(getApiUrl('/api/epaper/onboarding'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: currentUser.email,
            userId: (currentUser as any)?.userId || currentUser?.id,
            channelName: resolvedChannelName,
            channelLogo: resolvedLogo,
            city: payload.city,
            website: payload.website,
            socialHandle: payload.socialHandle,
            hasRni: onboardHasRni,
            rniNumber: onboardHasRni ? onboardRniNumber.trim() : '',
            selectedTemplateId: onboardTemplateId,
            safetyConsentAccepted: true,
            requestType: isSwitchingRniFromNoToYes ? 'rni_enable' : 'signup',
          }),
        }).catch(() => {});
      }
    } finally {
      setSubmittingOnboarding(false);
    }
    try {
      localStorage.setItem(onboardingStorageKey, JSON.stringify(payload));
    } catch {}
    const chosenTpl = userVisibleTemplates.find((t) => t.id === onboardTemplateId) || userVisibleTemplates[0];
    if (chosenTpl) {
      applyTemplateToCard(chosenTpl);
    }
    updateCard({
      epaperCity: payload.city,
      epaperShowRni: payload.hasRni,
      epaperRniNumber: payload.hasRni ? payload.rniNumber : '',
      epaperWebsite: payload.website,
      epaperSocialHandle: payload.socialHandle,
    } as any);
    if (isSwitchingRniFromNoToYes) {
      setRniApprovalStatus('pending');
      setStatusMsg('⏳ आपका RNI सक्रिय करने का अनुरोध मास्टर एडमिन अप्रूवल के लिए भेज दिया गया है।');
    } else {
      setOnboardApprovalStatus('pending');
      setStatusMsg('✅ ई-पेपर साइन-अप व चैनल सेटअप पूरा हो गया और मास्टर एडमिन अप्रूवल के लिए भेज दिया गया है!');
    }
    setEpaperOnboarded(true);
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const updateCard = (updates: Partial<NewsCardData>) => {
    setCard((prev) => ({ ...prev, ...updates, updatedAt: Date.now() }));
  };

  const handleSelectRatio = (nextRatio: AspectRatio) => {
    setHfValidationMsg(null);
    setCard((prev) => {
      const headersByRatio = { ...((prev as any).epaperHeadersByRatio || {}) };
      const footersByRatio = { ...((prev as any).epaperFootersByRatio || {}) };
      const ratioHdr = headersByRatio[nextRatio] || undefined;
      const ratioFtr = footersByRatio[nextRatio] || undefined;
      const hdrPatch = setActiveHeaderPng(prev, ratioHdr, 'jacket-epaper');
      const ftrPatch = setActiveFooterPng({ ...prev, ...hdrPatch }, ratioFtr);
      return {
        ...prev,
        ...hdrPatch,
        ...ftrPatch,
        ...({ epaperHeadersByRatio: headersByRatio, epaperFootersByRatio: footersByRatio } as any),
        aspectRatio: nextRatio,
        updatedAt: Date.now(),
      };
    });
    if (designSourceMode === 'template') {
      const firstForSize = userVisibleTemplates.find((t) => t.aspectRatio === nextRatio);
      if (firstForSize && card.epaperTemplateId !== firstForSize.id) {
        applyTemplateToCard(firstForSize);
      }
    }
  };

  const applyTemplateToCard = (tpl: EPaperTemplateItem) => {
    setHfValidationMsg(null);
    setCard((prev) => {
      const targetRatio = (tpl.aspectRatio || prev.aspectRatio || '4:5') as AspectRatio;
      const headersByRatio = { ...((prev as any).epaperHeadersByRatio || {}) };
      const footersByRatio = { ...((prev as any).epaperFootersByRatio || {}) };
      if (tpl.customHeaderUrl) headersByRatio[targetRatio] = tpl.customHeaderUrl;
      else delete headersByRatio[targetRatio];
      if (tpl.customFooterUrl) footersByRatio[targetRatio] = tpl.customFooterUrl;
      else delete footersByRatio[targetRatio];
      const hdrPatch = setActiveHeaderPng(prev, tpl.customHeaderUrl || undefined, 'jacket-epaper');
      const ftrPatch = setActiveFooterPng({ ...prev, ...hdrPatch }, tpl.customFooterUrl || undefined);
      return {
        ...prev,
        ...hdrPatch,
        ...ftrPatch,
        ...({ epaperHeadersByRatio: headersByRatio, epaperFootersByRatio: footersByRatio } as any),
        epaperTemplateId: tpl.id,
        aspectRatio: tpl.aspectRatio as AspectRatio,
        epaperTheme: tpl.epaperTheme,
        epaperFontFamily: tpl.epaperFontFamily,
        epaperHeadlineFont: (tpl as any).textElementConfig?.headlineFont || (tpl as any).epaperHeadlineFont,
        epaperSubHeadlineFont: (tpl as any).textElementConfig?.subheadlineFont || (tpl as any).epaperSubHeadlineFont,
        epaperBodyFont: (tpl as any).textElementConfig?.bodyFont || (tpl as any).epaperBodyFont,
        epaperStoryLayout: tpl.epaperStoryLayout,
        epaperPhotoLayout: tpl.epaperPhotoLayout,
        epaperDropCap: tpl.epaperDropCap !== false,
        epaperRniNumber: tpl.rniNumber || prev.epaperRniNumber,
        epaperSuvichar: tpl.suvicharText ?? prev.epaperSuvichar,
        epaperHeaderStyle: tpl.defaultHeaderStyle || prev.epaperHeaderStyle,
        epaperFooterStyle: tpl.defaultFooterStyle || prev.epaperFooterStyle,
        epaperElementMarks: (tpl.elementMarks as any) || prev.epaperElementMarks,
        updatedAt: Date.now(),
      };
    });
  };

  const stripHashtagsForEpaper = (text: string): string => {
    if (!text) return '';
    return text
      .replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  const applyHomeFeedPost = (post: any) => {
    const title = String(post?.title || post?.headline || '').trim();
    const rawDesc = String(post?.description || post?.summary || post?.content || '').trim();
    const cleanDesc = stripHashtagsForEpaper(rawDesc);
    const imgUrl = String(post?.imageUrl || post?.image || '').trim();
    const loc = String(post?.location || post?.city || post?.district || 'भोपाल').trim();
    const captionWithTags = String(
      post?.approvedCaptionShort || post?.captionShort || post?.approvedCaptionDetailed || post?.captionDetailed || rawDesc || title
    ).trim();
    updateCard({
      headline: title || card.headline,
      epaperHeadline: title || card.epaperHeadline,
      epaperSubHeadline: post?.subtitle || post?.category || '',
      epaperCity: loc.split(',')[0].trim() || 'भोपाल',
      location: loc,
      epaperArticleBody: cleanDesc || card.epaperArticleBody,
      caption: captionWithTags || card.caption,
      images: {
        ...card.images,
        main: imgUrl || card.images?.main || '/assets/sample_news_bus.svg',
      },
    });
    setShowFeedPicker(false);
    setStatusMsg('✅ खबर ई-पेपर में लोड हो गई (स्क्रिप्ट से #हैशटैग हटा दिए गए)');
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const isEpaper100PercentComplete = Boolean(
    visitedSteps.size >= 7 &&
      (card.epaperHeadline || card.headline || '').trim() &&
      (card.epaperArticleBody || '').trim() &&
      (card.epaperTemplateId || card.epaperCustomHeaderPng || card.epaperCustomFooterPng || card.frameDesign)
  );
  const isEpaperReadyForDownload = Boolean(isMasterAdmin || isEpaper100PercentComplete);

  const handleDownloadEpaper = async () => {
    if (!isEpaperReadyForDownload) {
      setStatusMsg(
        `⚠️ डाउनलोड से पहले कृपया सभी 7 स्टेप्स (1 से 7 तक — अभी ${visitedSteps.size}/7 पूर्ण) 100% पूरा करें!`
      );
      return;
    }
    setIsExporting(true);
    setStatusMsg(null);
    try {
      const canvas = await renderCardToCanvas(card);
      const ratioTag = String(card.aspectRatio || '4:5').replace(':', 'x');
      downloadCanvas(canvas, `epaper_${ratioTag}_${Date.now()}.jpg`);
      setStatusMsg('✅ HD ई-पेपर JPG सफलतापूर्वक डाउनलोड हो गया!');
    } catch (err: any) {
      setStatusMsg(`❌ एक्सपोर्ट त्रुटि: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePngUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'header' | 'footer',
    applyToStudioToo?: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const curRatio = ((card.aspectRatio as '4:5' | '16:9' | '9:16' | '1:1') || '4:5');
      const guide = EPAPER_HF_SIZE_GUIDE[curRatio] || EPAPER_HF_SIZE_GUIDE['4:5'];

      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 0;
        const h = img.naturalHeight || 1;
        const aspect = w / h;
        const minR = target === 'header' ? guide.minHeaderRatio : guide.minFooterRatio;
        const maxR = target === 'header' ? guide.maxHeaderRatio : guide.maxFooterRatio;
        const recText = target === 'header' ? guide.headerRec : guide.footerRec;
        if (aspect < minR || aspect > maxR || w < Math.round(guide.expectedWidth * 0.55)) {
          const warn = `⚠️ अपलोड की गई ${target === 'header' ? 'हेडर' : 'फुटर'} इमेज (${w}×${h} px) चुने गए ${guide.canvasLabel} के लिए सही नहीं है। कृपया ${recText} की इमेज अपलोड करें।`;
          setHfValidationMsg(warn);
          setStatusMsg(warn);
        } else {
          setHfValidationMsg(null);
        }
      };
      img.src = dataUrl;

      if (target === 'header') {
        setGenHeaderPng(dataUrl);
        if (applyToStudioToo) {
          setCard((prev) => {
            const curRatio = prev.aspectRatio || '4:5';
            const prevByRatio = { ...((prev as any).epaperHeadersByRatio || {}) };
            if (applyHfToAllRatios) {
              (['4:5', '16:9', '9:16', '1:1'] as const).forEach((r) => {
                prevByRatio[r] = dataUrl;
              });
            } else {
              prevByRatio[curRatio] = dataUrl;
            }
            return {
              ...prev,
              ...setActiveHeaderPng(prev, dataUrl, 'jacket-epaper'),
              ...({ epaperHeadersByRatio: prevByRatio } as any),
              updatedAt: Date.now(),
            };
          });
          setStatusMsg(
            applyHfToAllRatios
              ? '✅ कस्टम हेडर PNG सभी साइज़ (4:5, 16:9, 9:16, 1:1) पर लागू हो गया'
              : `✅ कस्टम हेडर PNG केवल ${card.aspectRatio || '4:5'} साइज़ पर लागू हो गया`
          );
        }
      } else {
        setGenFooterPng(dataUrl);
        if (applyToStudioToo) {
          setCard((prev) => {
            const curRatio = prev.aspectRatio || '4:5';
            const prevByRatio = { ...((prev as any).epaperFootersByRatio || {}) };
            if (applyHfToAllRatios) {
              (['4:5', '16:9', '9:16', '1:1'] as const).forEach((r) => {
                prevByRatio[r] = dataUrl;
              });
            } else {
              prevByRatio[curRatio] = dataUrl;
            }
            return {
              ...prev,
              ...setActiveFooterPng(prev, dataUrl),
              ...({ epaperFootersByRatio: prevByRatio } as any),
              updatedAt: Date.now(),
            };
          });
          setStatusMsg(
            applyHfToAllRatios
              ? '✅ कस्टम फुटर PNG सभी साइज़ (4:5, 16:9, 9:16, 1:1) पर लागू हो गया'
              : `✅ कस्टम फुटर PNG केवल ${card.aspectRatio || '4:5'} साइज़ पर लागू हो गया`
          );
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetHeaderOrFooter = (target: 'header' | 'footer') => {
    setCard((prev) => {
      const curRatio = prev.aspectRatio || '4:5';
      if (target === 'header') {
        const nextByRatio = { ...((prev as any).epaperHeadersByRatio || {}) };
        delete nextByRatio[curRatio];
        return {
          ...prev,
          ...setActiveHeaderPng(prev, undefined, 'jacket-epaper'),
          ...({ epaperHeadersByRatio: nextByRatio } as any),
          updatedAt: Date.now(),
        };
      }
      const nextByRatio = { ...((prev as any).epaperFootersByRatio || {}) };
      delete nextByRatio[curRatio];
      return {
        ...prev,
        ...setActiveFooterPng(prev, undefined),
        ...({ epaperFootersByRatio: nextByRatio } as any),
        updatedAt: Date.now(),
      };
    });
    setStatusMsg(target === 'header' ? 'डिफ़ॉल्ट हेडर बहाल' : 'डिफ़ॉल्ट फुटर बहाल');
  };

  const handleGeminiRawScriptGenerate = async () => {
    if (!genRawScript.trim()) {
      setStatusMsg('⚠️ कृपया Google Gemini के लिए रॉ स्क्रिप्ट दर्ज करें');
      return;
    }
    setIsGeneratingAi(true);
    setStatusMsg(null);
    try {
      const resp = await fetch(getApiUrl('/api/process-epaper-pressnote'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          pressNoteText: genRawScript.trim(),
          city: card.epaperCity || 'भोपाल',
          reporterName: card.epaperByline || 'विशेष संवाददाता',
          aiProvider: 'gemini',
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.data) {
        throw new Error(json?.error || 'Gemini AI प्रोसेसिंग विफल');
      }
      const d = json.data;
      updateCard({
        epaperRawPressNote: genRawScript.trim(),
        epaperCity: d.epaperCity || card.epaperCity,
        epaperKicker: d.epaperKicker || card.epaperKicker,
        headline: d.epaperHeadline || card.headline,
        epaperHeadline: d.epaperHeadline || card.epaperHeadline,
        epaperSubHeadline: d.epaperSubHeadline || card.epaperSubHeadline,
        epaperByline: d.epaperByline || card.epaperByline,
        epaperArticleBody: d.epaperArticleBody || card.epaperArticleBody,
        epaperHighlightsTitle: d.epaperHighlightsTitle || card.epaperHighlightsTitle,
        epaperHighlights: Array.isArray(d.epaperHighlights) ? d.epaperHighlights : card.epaperHighlights,
        epaperQuoteText: d.epaperQuoteText || card.epaperQuoteText,
        epaperQuoteSpeaker: d.epaperQuoteSpeaker || card.epaperQuoteSpeaker,
        summary: d.summary || card.summary,
      });
      setStatusMsg('✅ Google Gemini ने रॉ स्क्रिप्ट से ई-पेपर खबर तैयार कर दी है!');
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'Gemini त्रुटि'}`);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!genName.trim()) {
      setStatusMsg('⚠️ कृपया टेम्पलेट का नाम दर्ज करें');
      return;
    }
    setIsSavingTpl(true);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          name: genName.trim(),
          description: genDesc.trim(),
          isFixed: false,
          aspectRatio: genRatio,
          epaperTheme: genTheme,
          epaperFontFamily: genFont,
          epaperStoryLayout: genStoryLayout,
          epaperPhotoLayout: genPhotoLayout,
          epaperDropCap: true,
          customHeaderUrl: genHeaderPng,
          customFooterUrl: genFooterPng,
          headerHeightPct: genHeaderPct,
          footerHeightPct: genFooterPct,
          safeMarginPx: genSafeMarginPx,
          rniNumber: genShowRni ? genRniNumber.trim() : '',
          suvicharText: genSuvicharText.trim(),
          defaultHeaderStyle: genHeaderStyle,
          defaultFooterStyle: genFooterStyle,
          elementMarks,
          assignedToEmail: genAssignedEmail.trim().toLowerCase(),
          assignedPlanTier: genAssignedPlanTier,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'सेव करने में त्रुटि');
      }
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      setStatusMsg(
        genAssignedEmail
          ? `✅ टेम्पलेट सेव व ${genAssignedEmail} की प्रोफ़ाइल में अटैच हो गया!`
          : '✅ नया ई-पेपर टेम्पलेट सफलतापूर्वक सेव व प्रकाशित हो गया!'
      );
      setSubMode('studio');
      if (data.template) applyTemplateToCard(data.template);
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'टेम्पलेट सेव विफल'}`);
    } finally {
      setIsSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      const resp = await fetch(getApiUrl(`/api/epaper-templates/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
        setStatusMsg('🗑️ कस्टम ई-पेपर टेम्पलेट हटाया गया');
      }
    } catch {}
  };

  const filteredPosts = useMemo(() => {
    const q = feedSearch.trim().toLowerCase();
    if (!q) return homeFeedPosts.slice(0, 15);
    return homeFeedPosts
      .filter((p) => String(p?.title || '').toLowerCase().includes(q) || String(p?.location || '').toLowerCase().includes(q))
      .slice(0, 15);
  }, [homeFeedPosts, feedSearch]);

  const ratioDimensionsLabel =
    card.aspectRatio === '16:9'
      ? '1920×1080 px (16:9)'
      : card.aspectRatio === '9:16'
      ? '1080×1920 px (9:16 Story)'
      : card.aspectRatio === '1:1'
      ? '1080×1080 px (1:1)'
      : '1080×1350 px (4:5)';

  const activeRatioKey = ((card.aspectRatio as '4:5' | '16:9' | '9:16' | '1:1') || '4:5');
  const activeGuide = EPAPER_HF_SIZE_GUIDE[activeRatioKey] || EPAPER_HF_SIZE_GUIDE['4:5'];
  const hasPerRatioHeaders = Boolean((card as any).epaperHeadersByRatio);
  const hasPerRatioFooters = Boolean((card as any).epaperFootersByRatio);
  const activeHeaderSet = Boolean(
    hasPerRatioHeaders
      ? (card as any).epaperHeadersByRatio?.[activeRatioKey]
      : (card.headersByDesign?.['jacket-epaper'] || card.customHeaderPng)
  );
  const activeFooterSet = Boolean(
    hasPerRatioFooters
      ? (card as any).epaperFootersByRatio?.[activeRatioKey]
      : (card.footersByDesign?.['jacket-epaper'] || card.customFooterPng)
  );

  return (
    <div className="p-2.5 sm:p-5 border-t border-slate-800 bg-slate-950/80 space-y-3 sm:space-y-4 text-left overflow-x-clip">
      {/* Top Header Bar: Hidden on Mobile so Mobile opens directly to Sticky Size Selector */}
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div>
          <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-amber-400 shrink-0" />
            <span>WhatsApp एडिशन ई-पेपर स्टूडियो</span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            4:5 • 16:9 • 9:16 • 1:1 | कस्टम हेडर व फुटर PNG | रियल-टाइम प्रीव्यू
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin && epaperOnboarded && (
            <button
              type="button"
              onClick={() => setEpaperOnboarded(false)}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition bg-slate-900 text-slate-300 border border-slate-700 hover:text-white flex items-center gap-1"
              title="ई-पेपर प्रोफ़ाइल व RNI सेटिंग्स बदलें"
            >
              <span>⚙️ सेटअप / RNI</span>
            </button>
          )}
          {isMasterAdmin && (
            <>
              <button
                type="button"
                onClick={() => setSubMode('studio')}
                className={`hidden lg:inline-flex px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition items-center gap-1.5 ${
                  subMode === 'studio'
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'bg-slate-900 text-slate-300 border border-slate-700 hover:text-white'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5" />
                <span>ई-पेपर स्टूडियो</span>
              </button>
              <button
                type="button"
                onClick={() => setSubMode('generator')}
                className={`hidden lg:inline-flex px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition items-center gap-1.5 ${
                  subMode === 'generator'
                    ? 'bg-purple-500 text-white shadow-md'
                    : 'bg-slate-900 text-purple-300 border border-purple-500/40 hover:bg-purple-500/20'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>ई-पेपर जेनरेटर</span>
              </button>
            </>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      {!isAdmin && !epaperOnboarded ? (
        <form
          onSubmit={handleCompleteOnboarding}
          className="max-w-2xl mx-auto bg-slate-900/95 border border-amber-500/30 rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xl"
        >
          <div className="border-b border-slate-800 pb-3">
            <h5 className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
              <Newspaper className="w-5 h-5" />
              <span>ई-पेपर स्टूडियो — साइन-अप व चैनल सेटअप</span>
            </h5>
            <p className="text-xs text-slate-400 mt-1">
              आपकी प्रोफ़ाइल से लोगो और जानकारी लिंक है। दैनिक ई-पेपर बनाने से पहले कृपया नीचे दी गई बुनियादी जानकारी व डिफ़ॉल्ट मॉडल चुनें:
            </p>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            {(currentUser?.channelLogo || (currentUser as any)?.channelLogoUrl || (currentUser as any)?.channelLogoPngUrl) ? (
              <img
                src={currentUser?.channelLogo || (currentUser as any)?.channelLogoUrl || (currentUser as any)?.channelLogoPngUrl}
                alt="Channel Logo"
                className="w-12 h-12 rounded-xl object-contain bg-white p-1 border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 font-black text-xs shrink-0">
                LOGO
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-black text-white truncate">
                {(currentUser as any)?.channelNameHi || (currentUser as any)?.channelName || currentUser?.fullName || 'आपका न्यूज़ चैनल'}
              </div>
              <div className="text-[11px] text-emerald-400 font-bold truncate">
                प्लान श्रेणी: {userPlanTier.toUpperCase()} • {currentUser?.email}
              </div>
            </div>
            <span className="text-[10px] font-black px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0">
              ✓ ऑटो-फ़िल
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-black text-slate-300 block mb-1">संस्करण / शहर (City/Edition) *</label>
              <input
                type="text"
                required
                value={onboardCity}
                onChange={(e) => setOnboardCity(e.target.value)}
                placeholder="उदा. भोपाल, इंदौर, जयपुर..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-black text-slate-300 block mb-1">वेबसाइट / पोर्टल URL (वैकल्पिक)</label>
              <input
                type="text"
                value={onboardWebsite}
                onChange={(e) => setOnboardWebsite(e.target.value)}
                placeholder="https://www.yournews.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label className="text-[11px] font-black text-slate-300 block mb-1">सोशल मीडिया हैंडल (@)</label>
              <input
                type="text"
                value={onboardSocial}
                onChange={(e) => setOnboardSocial(e.target.value)}
                placeholder="@yourchannel"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-300 block">क्या आपका RNI नंबर पंजीकृत है?</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOnboardHasRni(true)}
                  className={`flex-1 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    onboardHasRni
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  ✓ हाँ (RNI है)
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardHasRni(false)}
                  className={`flex-1 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    !onboardHasRni
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  ✕ नहीं (बंद रखें)
                </button>
              </div>
              {onboardHasRni && (
                <input
                  type="text"
                  required={onboardHasRni}
                  value={onboardRniNumber}
                  onChange={(e) => setOnboardRniNumber(e.target.value)}
                  placeholder="RNI नंबर दर्ज करें (उदा. RNI: MPHIN/2026/001)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-emerald-500/40 text-xs text-white mt-1.5"
                />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-black text-amber-300 block">
              अपने पैकेज ({userPlanTier.toUpperCase()}) के लिए डिफ़ॉल्ट ई-पेपर मॉडल चुनें:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {userVisibleTemplates.map((tpl) => {
                const selected = (onboardTemplateId || userVisibleTemplates[0]?.id) === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setOnboardTemplateId(tpl.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      selected
                        ? 'border-amber-400 bg-amber-500/15 text-white ring-1 ring-amber-400/50'
                        : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black truncate">{tpl.name}</span>
                      <span className="text-[10px] font-black text-amber-400 shrink-0">{tpl.aspectRatio}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {tpl.description || (tpl.isFixed ? 'फ़िक्स्ड न्यूज़पेपर डिज़ाइन' : 'कस्टम मॉडल')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-200 leading-relaxed">
              <input
                type="checkbox"
                required
                checked={onboardSafetyConsent}
                onChange={(e) => setOnboardSafetyConsent(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
              />
              <span>
                हाँ, मैं ई-पेपर मॉड्यूल का प्रॉपर व जिम्मेदार तरीके से उपयोग करूंगा। मैं इस मॉड्यूल के माध्यम से कोई भी गलत, फर्जी या भ्रामक खबर प्रसारित नहीं करूंगा और इस मॉड्यूल में बनने वाली प्रत्येक खबर के लिए मैं स्वयं जिम्मेदार हूँ।
              </span>
            </label>
            <div className="text-[10px] text-amber-300/90 font-bold">
              नोट: यह साइन-अप अनुरोध और RNI अनुमति मास्टर एडमिन के अप्रूवल के लिए भेजी जाएगी।
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingOnboarding || !onboardSafetyConsent}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg cursor-pointer disabled:opacity-50"
          >
            {submittingOnboarding ? '⏳ सबमिट हो रहा है...' : '✅ सेटअप सेव करें व एडमिन अप्रूवल हेतु भेजें'}
          </button>
        </form>
      ) : subMode === 'studio' || !isMasterAdmin ? (
        <div className="space-y-4">
          {/* MOBILE FROZEN HEADER BAR (Top Size Strip + Ratio-Aware Preview + Steps) */}
          <div className="lg:hidden sticky top-0 z-40 bg-slate-950 border border-slate-800 rounded-2xl p-2.5 shadow-2xl space-y-2.5">
            {/* 1. Top Row: 4 Compact Size Buttons Left-to-Right */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-800/80">
              {(
                [
                  { id: '4:5', label: '4:5 पोर्ट्रेट' },
                  { id: '16:9', label: '16:9 वाइड' },
                  { id: '9:16', label: '9:16 स्टोरी' },
                  { id: '1:1', label: '1:1 स्क्वायर' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelectRatio(r.id as AspectRatio)}
                  className={`flex-1 min-w-[74px] py-1 px-2 rounded-lg text-[10px] font-black cursor-pointer border transition whitespace-nowrap ${
                    (card.aspectRatio || '4:5') === r.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {card.aspectRatio === '16:9' || card.aspectRatio === '1:1' ? (
              /* 16:9 Wide or 1:1 Square -> Full-Width Preview on Top + Horizontal Steps Just Below */
              <div className="space-y-2">
                <div className="w-full">
                  <EPaperLiveCanvas
                    card={card}
                    compact={false}
                    showAdminSafeZone={(isAdmin || isMasterAdmin) && showAdminSafeZone}
                    onUpdateImagePosition={(slot, pos) =>
                      updateCard({ imagePositions: { ...card.imagePositions, [slot]: pos } })
                    }
                  />
                </div>
                <div className="flex items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setCard((prev) => ({ ...buildSampleTestCard(), aspectRatio: prev.aspectRatio || '4:5' }));
                      setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                    }}
                    title="रीफ्रेश करें"
                    className="py-1.5 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[10px] font-black flex items-center gap-1 cursor-pointer shrink-0 active:scale-95 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3 shrink-0" />
                    <span>रीफ्रेश</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCard((prev) => ({
                        ...prev,
                        headline: '',
                        epaperHeadline: '',
                        formattedHeadline: '',
                        epaperSubHeadline: '',
                        epaperArticleBody: '',
                        epaperHighlights: [],
                        epaperQuoteText: '',
                        images: { main: '' },
                        epaperPhotoCaption: '',
                        epaperPhotoCaption2: '',
                        epaperPhotoCaption3: '',
                        epaperAd: prev.epaperAd ? { ...prev.epaperAd, showAd: false } : undefined,
                        updatedAt: Date.now(),
                      }));
                      setStatusMsg('🧹 ई-पेपर स्क्रीन क्लियर कर दी गई');
                    }}
                    title="डिलीट / क्लियर करें"
                    className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 cursor-pointer shrink-0 active:scale-95"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAdminSafeZone((v) => !v)}
                    title="सेफ ज़ोन"
                    className={`py-1.5 px-2 rounded-lg border flex items-center justify-center gap-1 cursor-pointer text-[10px] font-black shrink-0 active:scale-95 whitespace-nowrap ${
                      showAdminSafeZone
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span>🛡️</span>
                    <span>सेफ ज़ोन</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleDownloadEpaper}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 active:scale-95 whitespace-nowrap ${
                      isEpaperReadyForDownload
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                        : 'bg-slate-800 border border-slate-700 text-slate-400'
                    }`}
                  >
                    {isExporting ? <Loader2 className="w-3 h-3 animate-spin shrink-0" /> : <Download className="w-3 h-3 shrink-0" />}
                    <span>{isEpaperReadyForDownload ? 'डाउनलोड' : '🔒 डाउनलोड'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-800/80">
                  {STUDIO_STEPS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStep(st.id)}
                      className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[10.5px] font-black transition cursor-pointer flex items-center gap-1.5 ${
                        activeStep === st.id
                          ? 'bg-red-600 text-white shadow'
                          : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9.5px] font-black shrink-0 ${
                        activeStep === st.id ? 'bg-white text-red-600' : 'bg-amber-400 text-slate-950'
                      }`}>
                        {st.id}
                      </span>
                      <span>{st.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : card.aspectRatio === '9:16' ? (
              /* 9:16 Story -> Larger Preview on Left + Compact Steps 1-7 & 2x2 Controls Box Below Step 7 on Right */
              <div className="flex items-stretch gap-2">
                <div className="w-[58%] shrink-0 flex flex-col justify-start">
                  <EPaperLiveCanvas
                    card={card}
                    compact={false}
                    showAdminSafeZone={(isAdmin || isMasterAdmin) && showAdminSafeZone}
                    onUpdateImagePosition={(slot, pos) =>
                      updateCard({ imagePositions: { ...card.imagePositions, [slot]: pos } })
                    }
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                  <div className="flex-1 flex flex-col justify-between gap-1">
                    {STUDIO_STEPS.map((st) => {
                      const isAct = activeStep === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setActiveStep(st.id)}
                          className={`flex-1 w-full px-2 py-1 rounded-lg text-[9.5px] font-black text-left truncate transition cursor-pointer flex items-center gap-1 ${
                            isAct
                              ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-md ring-1 ring-white/30'
                              : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8.5px] font-black shrink-0 ${
                            isAct ? 'bg-white text-red-600' : 'bg-amber-400 text-slate-950'
                          }`}>
                            {st.id}
                          </span>
                          <span className="truncate">{st.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 2x2 Action Box Aligned Flush with 9:16 Preview Bottom */}
                  <div className="p-1.5 rounded-xl bg-slate-900/95 border border-slate-800 grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCard((prev) => ({ ...buildSampleTestCard(), aspectRatio: prev.aspectRatio || '9:16' }));
                        setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                      }}
                      className="py-1.5 px-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-[9.5px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                      <span>रिफ्रेश</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCard((prev) => ({
                          ...prev,
                          headline: '',
                          epaperHeadline: '',
                          formattedHeadline: '',
                          epaperSubHeadline: '',
                          epaperArticleBody: '',
                          epaperHighlights: [],
                          epaperQuoteText: '',
                          images: { main: '' },
                          epaperPhotoCaption: '',
                          epaperPhotoCaption2: '',
                          epaperPhotoCaption3: '',
                          epaperAd: prev.epaperAd ? { ...prev.epaperAd, showAd: false } : undefined,
                          updatedAt: Date.now(),
                        }));
                        setStatusMsg('🧹 ई-पेपर स्क्रीन क्लियर कर दी गई');
                      }}
                      className="py-1.5 px-1 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 text-[9.5px] font-black flex items-center justify-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap"
                    >
                      <Trash2 className="w-2.5 h-2.5 shrink-0" />
                      <span>डिलीट</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAdminSafeZone((v) => !v)}
                      className={`py-1.5 px-1 rounded-lg border text-[9.5px] font-black flex items-center justify-center gap-0.5 cursor-pointer active:scale-95 whitespace-nowrap ${
                        showAdminSafeZone
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      <span>🛡️</span>
                      <span>सेफ ज़ोन</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={handleDownloadEpaper}
                      className={`py-1.5 px-1 rounded-lg font-black text-[9.5px] flex items-center justify-center gap-0.5 cursor-pointer disabled:opacity-60 active:scale-95 whitespace-nowrap ${
                        isEpaperReadyForDownload
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                          : 'bg-slate-800 border border-slate-700 text-slate-400'
                      }`}
                    >
                      {isExporting ? <Loader2 className="w-2.5 h-2.5 animate-spin shrink-0" /> : <Download className="w-2.5 h-2.5 shrink-0" />}
                      <span>{isEpaperReadyForDownload ? 'डाउनलोड' : '🔒 डाउनलोड'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* 4:5 Portrait -> Steps 1-7 Stretch Flush to Preview Bottom + Full-Width Single-Line Controls Below */
              <div className="space-y-1.5">
                <div className="flex items-stretch gap-2">
                  <div className="w-[60%] shrink-0">
                    <EPaperLiveCanvas
                      card={card}
                      compact={false}
                      showAdminSafeZone={(isAdmin || isMasterAdmin) && showAdminSafeZone}
                      onUpdateImagePosition={(slot, pos) =>
                        updateCard({ imagePositions: { ...card.imagePositions, [slot]: pos } })
                      }
                    />
                  </div>

                  {/* Steps 1–7 Stretched Evenly to Match Preview Bottom Marking Line */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                    {STUDIO_STEPS.map((st) => {
                      const isAct = activeStep === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setActiveStep(st.id)}
                          className={`flex-1 w-full px-2 py-1 rounded-lg text-[10px] font-black text-left truncate transition cursor-pointer flex items-center gap-1.5 ${
                            isAct
                              ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-md ring-1 ring-white/30'
                              : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${
                            isAct ? 'bg-white text-red-600' : 'bg-amber-400 text-slate-950'
                          }`}>
                            {st.id}
                          </span>
                          <span className="truncate">{st.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Full-Width Single-Line Controls Below 4:5 Preview & Steps */}
                <div className="flex items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setCard((prev) => ({ ...buildSampleTestCard(), aspectRatio: prev.aspectRatio || '4:5' }));
                      setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                    }}
                    className="py-1.5 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer shrink-0 active:scale-95 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3 shrink-0" />
                    <span>रिफ्रेश</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCard((prev) => ({
                        ...prev,
                        headline: '',
                        epaperHeadline: '',
                        formattedHeadline: '',
                        epaperSubHeadline: '',
                        epaperArticleBody: '',
                        epaperHighlights: [],
                        epaperQuoteText: '',
                        images: { main: '' },
                        epaperPhotoCaption: '',
                        epaperPhotoCaption2: '',
                        epaperPhotoCaption3: '',
                        epaperAd: prev.epaperAd ? { ...prev.epaperAd, showAd: false } : undefined,
                        updatedAt: Date.now(),
                      }));
                      setStatusMsg('🧹 ई-पेपर स्क्रीन क्लियर कर दी गई');
                    }}
                    className="py-1.5 px-2 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer shrink-0 active:scale-95 whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3 shrink-0" />
                    <span>डिलीट</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAdminSafeZone((v) => !v)}
                    className={`py-1.5 px-2 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer shrink-0 active:scale-95 whitespace-nowrap ${
                      showAdminSafeZone
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    <span>🛡️</span>
                    <span>सेफ ज़ोन</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleDownloadEpaper}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-black text-[10.5px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 active:scale-95 whitespace-nowrap ${
                      isEpaperReadyForDownload
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                        : 'bg-slate-800 border border-slate-700 text-slate-400'
                    }`}
                  >
                    {isExporting ? <Loader2 className="w-3 h-3 animate-spin shrink-0" /> : <Download className="w-3 h-3 shrink-0" />}
                    <span>{isEpaperReadyForDownload ? 'डाउनलोड' : '🔒 डाउनलोड'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* DESKTOP & MOBILE MAIN WORKSPACE */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-16 space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5 truncate">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="truncate">फ़्रीज़ लाइव प्रीव्यू • {ratioDimensionsLabel}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(isAdmin || isMasterAdmin) && (
                      <button
                        type="button"
                        onClick={() => setShowAdminSafeZone((v) => !v)}
                        title="एडमिन सेफ ज़ोन मार्किंग (हेडर/फुटर व टेक्स्ट स्पेस)"
                        className={`px-2 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer transition ${
                          showAdminSafeZone
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                        }`}
                      >
                        <span>🛡️ सेफ ज़ोन</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCard((prev) => ({ ...buildSampleTestCard(), aspectRatio: prev.aspectRatio || '4:5' }));
                        setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                      }}
                      title="प्रीव्यू रीसेट / रीफ्रेश करें"
                      className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">रीसेट</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCard((prev) => ({
                          ...prev,
                          headline: '',
                          epaperHeadline: '',
                          formattedHeadline: '',
                          epaperSubHeadline: '',
                          epaperArticleBody: '',
                          epaperHighlights: [],
                          epaperQuoteText: '',
                          images: { main: '' },
                          epaperPhotoCaption: '',
                          epaperPhotoCaption2: '',
                          epaperPhotoCaption3: '',
                          epaperAd: prev.epaperAd ? { ...prev.epaperAd, showAd: false } : undefined,
                          updatedAt: Date.now(),
                        }));
                        setStatusMsg('🧹 ई-पेपर स्क्रीन क्लियर कर दी गई');
                      }}
                      title="स्क्रीन क्लियर करें (नया पेपर शुरू करें)"
                      className="px-2 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-700/50 text-rose-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">क्लियर</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={handleDownloadEpaper}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      <span>{isExporting ? 'एक्सपोर्ट...' : 'HD डाउनलोड'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-center bg-black/50 rounded-xl p-2 border border-slate-800">
                  <div className={`w-full ${card.aspectRatio === '16:9' ? 'max-w-[440px]' : card.aspectRatio === '9:16' ? 'max-w-[290px]' : 'max-w-[380px]'}`}>
                    <EPaperLiveCanvas
                      card={card}
                      showAdminSafeZone={(isAdmin || isMasterAdmin) && showAdminSafeZone}
                      onUpdateImagePosition={(slot, pos) =>
                        updateCard({ imagePositions: { ...card.imagePositions, [slot]: pos } })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1">
              <div className="hidden lg:grid lg:grid-cols-7 gap-1 w-full p-1.5 bg-slate-900 border border-slate-800 rounded-2xl sticky top-0 z-20 shadow-lg">
                {STUDIO_STEPS.map((st) => {
                  const isAct = activeStep === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStep(st.id)}
                      className={`w-full py-1.5 px-1.5 rounded-xl text-[10px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap min-w-0 ${
                        isAct
                          ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-md ring-1 ring-white/30'
                          : 'bg-slate-800/50 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9.5px] font-black shrink-0 ${
                        isAct ? 'bg-white text-red-600' : 'bg-amber-400 text-neutral-950'
                      }`}>
                        {st.id}
                      </span>
                      <span className="shrink-0">{st.icon}</span>
                      <span>{st.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <span className="text-xs sm:text-sm font-black text-amber-300">
                    {STUDIO_STEPS.find((s) => s.id === activeStep)?.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {activeStep > 1 && (
                      <button
                        type="button"
                        onClick={() => setActiveStep((prev) => Math.max(1, prev - 1) as any)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>पिछला</span>
                      </button>
                    )}
                    {activeStep < 7 && (
                      <button
                        type="button"
                        onClick={() => setActiveStep((prev) => Math.min(7, prev + 1) as any)}
                        className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <span>अगला</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {activeStep === 1 ? (
                  <div className="space-y-4">
                    <div className="hidden lg:block space-y-1.5">
                      <label className="text-xs font-bold text-slate-300 block">
                        1. कैनवास साइज़ चुनें (4:5 • 16:9 • 9:16 • 1:1):
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: '4:5', label: '4:5 (पोर्ट्रेट)' },
                            { id: '16:9', label: '16:9 (वाइड)' },
                            { id: '9:16', label: '9:16 (स्टोरी)' },
                            { id: '1:1', label: '1:1 (स्क्वायर)' },
                          ] as const
                        ).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleSelectRatio(r.id as AspectRatio)}
                            className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer border transition ${
                              card.aspectRatio === r.id
                                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Header/Footer Override Bar ABOVE Design Mode / Template Selector (Approval-based for all approved users & Admins) */}
                    {(isAdmin || isMasterAdmin || onboardApprovalStatus === 'approved') && (
                      <div className="p-2.5 rounded-xl bg-purple-950/25 border border-purple-500/35 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-purple-200 flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5 text-purple-400" />
                            <span>कस्टम हेडर / फुटर अपलोड ({activeRatioKey} — डिफ़ॉल्ट टेम्पलेट ओवरराइड)</span>
                          </span>
                          {(activeHeaderSet || activeFooterSet) && (
                            <span className="text-[9.5px] font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-700/50 px-2 py-0.5 rounded-full">
                              ✓ कस्टम हेडर/फुटर सक्रिय (टेम्पलेट हेडर हाइड)
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="flex items-center justify-between gap-1.5 p-1.5 rounded-lg bg-slate-950/90 border border-slate-800">
                            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-amber-300 flex-1 min-w-0">
                              <Upload className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{activeHeaderSet ? 'हेडर PNG बदलें' : 'कस्टम हेडर PNG चुनें'}</span>
                              <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'header', true)} />
                            </label>
                            {activeHeaderSet && (
                              <button
                                type="button"
                                onClick={() => handleResetHeaderOrFooter('header')}
                                className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9.5px] font-black cursor-pointer shrink-0"
                              >
                                रीसेट
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-1.5 p-1.5 rounded-lg bg-slate-950/90 border border-slate-800">
                            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-emerald-300 flex-1 min-w-0">
                              <Upload className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{activeFooterSet ? 'फुटर PNG बदलें' : 'कस्टम फुटर PNG चुनें'}</span>
                              <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'footer', true)} />
                            </label>
                            {activeFooterSet && (
                              <button
                                type="button"
                                onClick={() => handleResetHeaderOrFooter('footer')}
                                className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9.5px] font-black cursor-pointer shrink-0"
                              >
                                रीसेट
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Exclusive Mode Toggle: Choose Template vs Upload Custom Header/Footer */}
                    <div className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
                      <span className="text-[11px] font-black text-slate-300 block">
                        डिज़ाइन मोड चुनें ({activeRatioKey} के लिए):
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDesignSourceMode('template');
                            setHfValidationMsg(null);
                            const firstForSize = sizeMatchedTemplates[0];
                            if (firstForSize) applyTemplateToCard(firstForSize);
                          }}
                          className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer border transition flex items-center justify-center gap-1.5 ${
                            designSourceMode === 'template'
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                          }`}
                        >
                          <LayoutTemplate className="w-3.5 h-3.5" />
                          <span>टेम्प्लेट चुनें ({sizeMatchedTemplates.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDesignSourceMode('custom_hf')}
                          className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer border transition flex items-center justify-center gap-1.5 ${
                            designSourceMode === 'custom_hf'
                              ? 'bg-purple-600 text-white border-purple-400 shadow'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>कस्टम हेडर/फुटर अपलोड</span>
                        </button>
                      </div>
                    </div>

                    {designSourceMode === 'template' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <LayoutTemplate className="w-4 h-4" />
                          <span>2. {activeRatioKey} ई-पेपर श्रेणियां व टेम्पलेट चुनें ({categoryFilteredTemplates.length} उपलब्ध):</span>
                        </span>
                        {loadingTemplates && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
                      </div>

                      {/* Compact Left-to-Right 6 E-Paper Category Strip (No 'सभी श्रेणियां') */}
                      <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
                        {EPAPER_FRAME_CATEGORIES.map((cat) => {
                          const catCount = sizeMatchedTemplates.filter(
                            (t) => inferEpaperCategory(t) === cat.id
                          ).length;
                          const isCatActive = selectedEpaperCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setSelectedEpaperCategory(cat.id)}
                              className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition ${
                                isCatActive
                                  ? 'bg-purple-600 border-purple-400 text-white shadow'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <div className="text-[11px] font-black whitespace-nowrap">{cat.label}</div>
                              <div className="text-[9px] opacity-80 whitespace-nowrap">{catCount} फ्रेम्स</div>
                            </button>
                          );
                        })}
                      </div>

                      {categoryFilteredTemplates.length === 0 ? (
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 text-center">
                          {activeRatioKey} साइज़ में इस श्रेणी के लिए कोई टेम्पलेट नहीं मिला। अन्य श्रेणी या "कस्टम हेडर/फुटर अपलोड" चुनें।
                        </div>
                      ) : (
                      <div className="flex lg:grid lg:grid-cols-2 gap-2 overflow-x-auto no-scrollbar pb-1">
                        {categoryFilteredTemplates.map((tpl) => {
                          const active = card.epaperTemplateId === tpl.id;
                          return (
                            <div
                              key={tpl.id}
                              className={`min-w-[47%] lg:min-w-0 shrink-0 p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => applyTemplateToCard(tpl)}
                                className="text-left flex-1 min-w-0 cursor-pointer"
                              >
                                <div className="text-xs font-black flex items-center gap-1.5 truncate">
                                  <span className="truncate">{tpl.name}</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-black/50 text-amber-300 shrink-0">
                                    {tpl.aspectRatio}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {tpl.category
                                    ? (EPAPER_FRAME_CATEGORIES.find((c) => c.id === tpl.category)?.label || tpl.category)
                                    : tpl.isFixed
                                    ? 'फिक्स्ड डिज़ाइन'
                                    : tpl.assignedToEmail
                                    ? `यूज़र: ${tpl.assignedToEmail}`
                                    : 'कस्टम PNG टेम्पलेट'}
                                </div>
                              </button>
                              {isAdmin && !tpl.isFixed && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTemplate(tpl.id)}
                                  className="p-1.5 text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                                  title="हटाएँ"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      )}
                    </div>
                    ) : (
                    <div className="space-y-2.5 pt-2 border-t border-slate-800">
                      <div className="p-2.5 rounded-xl bg-sky-950/40 border border-sky-500/30 text-[11px] text-sky-200 space-y-1">
                        <div className="font-black text-sky-300">
                          📐 {activeGuide.canvasLabel} के लिए अनुशंसित साइज़ गाइड:
                        </div>
                        <div>• <strong>हेडर PNG/JPG:</strong> {activeGuide.headerRec}</div>
                        <div>• <strong>फुटर PNG/JPG:</strong> {activeGuide.footerRec}</div>
                      </div>
                      {hfValidationMsg && (
                        <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-[11px] font-bold text-rose-200">
                          {hfValidationMsg}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-300">
                          3. कस्टम हेडर व फुटर PNG/JPG ({activeRatioKey}):
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={applyHfToAllRatios}
                            onChange={(e) => setApplyHfToAllRatios(e.target.checked)}
                            className="w-3.5 h-3.5 accent-amber-400 cursor-pointer"
                          />
                          <span>सभी साइज़ (4:5, 16:9, 9:16, 1:1) पर लागू करें</span>
                        </label>
                      </div>

                      {/* Default Newspaper Header & Footer Library Suggestions */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                          <label className="font-bold text-amber-300 block">डिफ़ॉल्ट अखबारी हेडर सुझाव (लाइब्रेरी):</label>
                          <select
                            value={(card as any).epaperHeaderPreset || 'classic_masthead'}
                            onChange={(e) => updateCard({ ...({ epaperHeaderPreset: e.target.value } as any) })}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold"
                          >
                            {NEWSPAPER_HEADER_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                          <label className="font-bold text-emerald-300 block">डिफ़ॉल्ट अखबारी फुटर सुझाव (लाइब्रेरी):</label>
                          <select
                            value={(card as any).epaperFooterPreset || 'newspaper_rni_social'}
                            onChange={(e) => updateCard({ ...({ epaperFooterPreset: e.target.value } as any) })}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold"
                          >
                            {NEWSPAPER_FOOTER_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-300 flex-1 min-w-0">
                            <Upload className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              {activeHeaderSet ? 'हेडर PNG बदलें' : 'हेडर PNG अपलोड करें'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/*"
                              className="hidden"
                              onChange={(e) => handlePngUpload(e, 'header', true)}
                            />
                          </label>
                          {activeHeaderSet && (
                            <button
                              type="button"
                              onClick={() => handleResetHeaderOrFooter('header')}
                              className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px] font-black cursor-pointer"
                            >
                              रीसेट
                            </button>
                          )}
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-emerald-300 flex-1 min-w-0">
                            <Upload className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              {activeFooterSet ? 'फुटर PNG बदलें' : 'फुटर PNG अपलोड करें'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/*"
                              className="hidden"
                              onChange={(e) => handlePngUpload(e, 'footer', true)}
                            />
                          </label>
                          {activeFooterSet && (
                            <button
                              type="button"
                              onClick={() => handleResetHeaderOrFooter('footer')}
                              className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px] font-black cursor-pointer"
                            >
                              रीसेट
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setCard((prev) => ({ ...buildSampleTestCard(), aspectRatio: prev.aspectRatio || '4:5' }));
                          setStatusMsg('🧪 सभी टेस्टिंग अखबार एलिमेंट्स स्क्रीन पर लोड किए गए');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        🧪 टेस्टिंग एलिमेंट्स रीलोड करें
                      </button>
                    </div>
                  </div>
                ) : activeStep === 2 ? (
                  <div className="space-y-4">
                    <EPaperJacketEditor card={card} onChange={updateCard} activeSection="ai-pressnote" hideInternalTabs={true} />
                  </div>
                ) : activeStep === 3 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="content" hideInternalTabs={true} />
                ) : activeStep === 4 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="theme" hideInternalTabs={true} />
                ) : activeStep === 5 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="photos" hideInternalTabs={true} />
                ) : activeStep === 6 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="ads" hideInternalTabs={true} />
                ) : (
                  <EPaperJacketEditor
                    card={card}
                    onChange={updateCard}
                    activeSection="caption"
                    hideInternalTabs={true}
                    username={(currentUser as any)?.username || currentUser?.email?.split('@')[0]}
                    onDownloadEpaper={handleDownloadEpaper}
                    isExporting={isExporting}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <React.Suspense fallback={<div className="w-full h-72 flex items-center justify-center text-amber-400 text-xs font-bold">ई-पेपर फ्रेम जनरेटर लोड हो रहा है...</div>}>
          <DynamicFrameGeneratorModal
            isOpen={true}
            inline={true}
            lockMode={true}
            initialMode="epaper"
            currentUser={currentUser}
            onClose={() => setSubMode('studio')}
            onFramePublished={(tpl: any) => {
              loadTemplates();
              setSubMode('studio');
              if (tpl) applyTemplateToCard(tpl);
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
};