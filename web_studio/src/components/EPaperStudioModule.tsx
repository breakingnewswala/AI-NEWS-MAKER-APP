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
  isFixed?: boolean;
  aspectRatio: '4:5' | '16:9' | '9:16' | '1:1';
  epaperTheme: 'subtle-cream' | 'pure-white';
  epaperFontFamily: 'serif-traditional' | 'serif-martel' | 'sans-modern' | 'baloo';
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
  assignedToEmail?: string;
  assignedPlanTier?: string;
}

interface EPaperStudioModuleProps {
  currentUser?: ReporterUser | null;
  isAdmin?: boolean;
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
  id: 1 | 2 | 3 | 4 | 5 | 6;
  shortLabel: string;
  label: string;
  editorSection?: 'ai-pressnote' | 'content' | 'theme' | 'photos' | 'ads' | 'caption';
}> = [
  { id: 1, shortLabel: '1. फ्रेम/हेडर', label: '1. साइज, टेम्पलेट, दिनांक व हेडर/फुटर' },
  { id: 2, shortLabel: '2. प्रेस नोट', label: '2. होम फ़ीड / AI प्रेस नोट', editorSection: 'ai-pressnote' },
  { id: 3, shortLabel: '3. हेडलाइन/खबर', label: '3. हेडलाइन, बायलाइन व खबर', editorSection: 'content' },
  { id: 4, shortLabel: '4. थीम/कॉलम', label: '4. अखबार थीम, फ़ॉन्ट व कॉलम', editorSection: 'theme' },
  { id: 5, shortLabel: '5. फोटो (1-3)', label: '5. मल्टी-फोटो ग्रिड व क्रॉप', editorSection: 'photos' },
  { id: 6, shortLabel: '6. विज्ञापन/डाउनलोड', label: '6. विज्ञापन, कैप्शन व एक्सपोर्ट', editorSection: 'ads' },
];

export const EPaperStudioModule: React.FC<EPaperStudioModuleProps> = ({
  currentUser,
  isAdmin = false,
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
  const [onboardCity, setOnboardCity] = useState<string>('भोपाल');
  const [onboardHasRni, setOnboardHasRni] = useState<boolean>(false);
  const [onboardRniNumber, setOnboardRniNumber] = useState<string>('');
  const [onboardWebsite, setOnboardWebsite] = useState<string>(
    () => (currentUser as any)?.website || (currentUser as any)?.channelWebsite || ''
  );
  const [onboardSocial, setOnboardSocial] = useState<string>(
    () => (currentUser as any)?.socialHandle || (currentUser as any)?.instagramId || ''
  );
  const [onboardTemplateId, setOnboardTemplateId] = useState<string>('');
  const [subMode, setSubMode] = useState<'studio' | 'generator'>('studio');
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [step6SubView, setStep6SubView] = useState<'ads' | 'caption'>('ads');
  const [genStep, setGenStep] = useState<1 | 2 | 3 | 4>(1);
  const [genShowRni, setGenShowRni] = useState<boolean>(true);
  const [applyHfToAllRatios, setApplyHfToAllRatios] = useState<boolean>(false);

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
      epaperFontFamily: 'serif-traditional',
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
      const resp = await fetch(getApiUrl('/api/news-posts?limit=30'));
      const data = await resp.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
      setHomeFeedPosts(list);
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
    if (isAdmin) return templates;
    const emailLower = (currentUser?.email || '').toLowerCase();
    return templates.filter((tpl) => {
      if (tpl.isFixed) return true;
      if (tpl.assignedToEmail && tpl.assignedToEmail.toLowerCase() === emailLower) return true;
      if (tpl.assignedPlanTier) {
        return tpl.assignedPlanTier.toLowerCase() === userPlanTier;
      }
      return !tpl.assignedToEmail;
    });
  }, [templates, isAdmin, currentUser, userPlanTier]);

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

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      completed: true,
      city: onboardCity.trim() || 'भोपाल',
      hasRni: onboardHasRni,
      rniNumber: onboardHasRni ? onboardRniNumber.trim() : '',
      website: onboardWebsite.trim(),
      socialHandle: onboardSocial.trim(),
      selectedTemplateId: onboardTemplateId,
      updatedAt: Date.now(),
    };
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
    setEpaperOnboarded(true);
    setStatusMsg('✅ आपका ई-पेपर स्टूडियो सेटअप पूरा हो गया है! अब आप दैनिक ई-पेपर बना सकते हैं।');
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const updateCard = (updates: Partial<NewsCardData>) => {
    setCard((prev) => ({ ...prev, ...updates, updatedAt: Date.now() }));
  };

  const applyTemplateToCard = (tpl: EPaperTemplateItem) => {
    setCard((prev) => {
      const hdrPatch = setActiveHeaderPng(prev, tpl.customHeaderUrl || undefined, 'jacket-epaper');
      const ftrPatch = setActiveFooterPng({ ...prev, ...hdrPatch }, tpl.customFooterUrl || undefined);
      return {
        ...prev,
        ...hdrPatch,
        ...ftrPatch,
        epaperTemplateId: tpl.id,
        aspectRatio: tpl.aspectRatio as AspectRatio,
        epaperTheme: tpl.epaperTheme,
        epaperFontFamily: tpl.epaperFontFamily,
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
    setStatusMsg(`✅ टेम्पलेट "${tpl.name}" (${tpl.aspectRatio}) लागू किया गया`);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const applyHomeFeedPost = (post: any) => {
    const title = String(post?.title || post?.headline || '').trim();
    const desc = String(post?.description || post?.summary || post?.content || '').trim();
    const imgUrl = String(post?.imageUrl || post?.image || '').trim();
    const loc = String(post?.location || post?.city || post?.district || 'भोपाल').trim();
    updateCard({
      headline: title || card.headline,
      epaperHeadline: title || card.epaperHeadline,
      epaperSubHeadline: post?.subtitle || post?.category || '',
      epaperCity: loc.split(',')[0].trim() || 'भोपाल',
      location: loc,
      epaperArticleBody: desc || card.epaperArticleBody,
      images: {
        ...card.images,
        main: imgUrl || card.images?.main || '/assets/sample_news_bus.svg',
      },
    });
    setShowFeedPicker(false);
    setStatusMsg('✅ होम फ़ीड की खबर ई-पेपर में लोड हो गई');
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleDownloadEpaper = async () => {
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

  const activeRatioKey = card.aspectRatio || '4:5';
  const activeHeaderSet = Boolean(
    (card as any).epaperHeadersByRatio?.[activeRatioKey] ||
      card.headersByDesign?.['jacket-epaper'] ||
      card.customHeaderPng
  );
  const activeFooterSet = Boolean(
    (card as any).epaperFootersByRatio?.[activeRatioKey] ||
      card.footersByDesign?.['jacket-epaper'] ||
      card.customFooterPng
  );

  return (
    <div className="p-2.5 sm:p-5 border-t border-slate-800 bg-slate-950/80 space-y-3 sm:space-y-4 text-left overflow-x-clip">
      {/* Top Header Bar: Clean Hindi Header + Desktop Generator Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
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
          {isAdmin && (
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
            {currentUser?.channelLogo ? (
              <img
                src={currentUser.channelLogo}
                alt="Channel Logo"
                className="w-12 h-12 rounded-xl object-contain bg-white p-1 border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 font-black text-xs shrink-0">
                LOGO
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white truncate">
                {(currentUser as any)?.channelNameHi || (currentUser as any)?.channelName || currentUser?.fullName || 'आपका न्यूज़ चैनल'}
              </div>
              <div className="text-[11px] text-emerald-400 font-bold">
                प्लान श्रेणी: {userPlanTier.toUpperCase()} • {currentUser?.email}
              </div>
            </div>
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

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg cursor-pointer"
          >
            ✅ सेटअप सेव करें व ई-पेपर स्टूडियो शुरू करें
          </button>
        </form>
      ) : subMode === 'studio' || !isAdmin ? (
        <div className="space-y-4">
          {/* MOBILE FROZEN HEADER BAR (Top Size Strip + Ratio-Aware Preview + Steps) */}
          <div className="lg:hidden sticky top-0 z-40 bg-slate-950 border border-slate-800 rounded-2xl p-2 shadow-2xl space-y-2">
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
                  onClick={() => updateCard({ aspectRatio: r.id as AspectRatio })}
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
                <div className={`mx-auto ${card.aspectRatio === '1:1' ? 'max-w-[235px]' : 'w-full'}`}>
                  <EPaperLiveCanvas card={card} compact={false} />
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-black text-amber-300 truncate">{ratioDimensionsLabel}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setCard(buildSampleTestCard());
                        setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                      }}
                      title="रीसेट करें"
                      className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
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
                      title="स्क्रीन क्लियर करें"
                      className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={handleDownloadEpaper}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-[10px] flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {isExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                      <span>डाउनलोड</span>
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-800/80">
                  {STUDIO_STEPS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStep(st.id)}
                      className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[10.5px] font-black transition cursor-pointer ${
                        activeStep === st.id
                          ? 'bg-red-600 text-white shadow'
                          : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {st.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* 4:5 Portrait or 9:16 Story -> ~68% Left Preview + ~32% Right Editor Steps */
              <div className="flex items-stretch gap-2">
                <div className="w-[66%] shrink-0 flex flex-col justify-center">
                  <div className={card.aspectRatio === '9:16' ? 'max-w-[175px] mx-auto w-full' : 'w-full'}>
                    <EPaperLiveCanvas card={card} compact={false} />
                  </div>
                  <div className="text-[9px] text-center text-amber-300 font-bold mt-1 truncate">
                    {ratioDimensionsLabel}
                  </div>
                </div>

                <div className="w-[34%] min-w-0 flex flex-col justify-between gap-1.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCard(buildSampleTestCard());
                          setStatusMsg('🔄 ई-पेपर प्रीव्यू रीसेट/रीफ्रेश हो गया');
                        }}
                        title="रीसेट करें"
                        className="flex-1 p-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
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
                        title="क्लियर करें"
                        className="flex-1 p-1 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={handleDownloadEpaper}
                      className="w-full py-1.5 px-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {isExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                      <span>डाउनलोड</span>
                    </button>
                  </div>

                  <div className="space-y-1 flex-1 flex flex-col justify-center">
                    {STUDIO_STEPS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setActiveStep(st.id)}
                        className={`w-full px-2 py-1.5 rounded-lg text-[10px] font-black text-left truncate transition cursor-pointer ${
                          activeStep === st.id
                            ? 'bg-red-600 text-white shadow'
                            : 'bg-slate-900 text-slate-300 border border-slate-800'
                        }`}
                      >
                        {st.shortLabel}
                      </button>
                    ))}
                  </div>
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
                    <button
                      type="button"
                      onClick={() => {
                        setCard(buildSampleTestCard());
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
                    <EPaperLiveCanvas card={card} />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1">
              <div className="hidden lg:grid grid-cols-6 gap-1 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl sticky top-0 z-20">
                {STUDIO_STEPS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveStep(st.id)}
                    className={`py-2 px-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer text-center truncate ${
                      activeStep === st.id
                        ? 'bg-red-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                ))}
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
                    {activeStep < 6 && (
                      <button
                        type="button"
                        onClick={() => setActiveStep((prev) => Math.min(6, prev + 1) as any)}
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
                    <div className="space-y-1.5">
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
                            onClick={() => updateCard({ aspectRatio: r.id as AspectRatio })}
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

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <LayoutTemplate className="w-4 h-4" />
                          <span>2. ई-पेपर टेम्पलेट चुनें (बाएँ-दाएँ स्क्रॉल करें):</span>
                        </span>
                        {loadingTemplates && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
                      </div>
                      <div className="flex lg:grid lg:grid-cols-2 gap-2 overflow-x-auto no-scrollbar pb-1">
                        {userVisibleTemplates.map((tpl) => {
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
                                  {tpl.isFixed ? 'फिक्स्ड डिज़ाइन' : tpl.assignedToEmail ? `यूज़र: ${tpl.assignedToEmail}` : 'कस्टम PNG टेम्पलेट'}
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
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-300">
                          3. कस्टम हेडर व फुटर PNG ({activeRatioKey}):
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

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateCard({ showDate: card.showDate === false })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                            card.showDate !== false
                              ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
                              : 'bg-slate-950 border-slate-700 text-slate-400'
                          }`}
                        >
                          <span>📅 दिनांक:</span>
                          <span>{card.showDate !== false ? 'ON' : 'OFF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updateCard({ epaperShowRni: card.epaperShowRni === false })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                            card.epaperShowRni !== false
                              ? 'bg-sky-950/50 border-sky-500/60 text-sky-300'
                              : 'bg-slate-950 border-slate-700 text-slate-400'
                          }`}
                        >
                          <span>🏷️ RNI नंबर:</span>
                          <span>{card.epaperShowRni !== false ? 'ON' : 'OFF'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setCard(buildSampleTestCard());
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
                    <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                          <Search className="w-4 h-4" />
                          <span>होम फ़ीड से खबर चुनें (1-क्लिक में ई-पेपर तैयार):</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowFeedPicker(!showFeedPicker)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 text-[11px] font-black cursor-pointer"
                        >
                          {showFeedPicker ? 'बंद करें' : 'खबरें देखें'}
                        </button>
                      </div>

                      {showFeedPicker && (
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={feedSearch}
                              onChange={(e) => setFeedSearch(e.target.value)}
                              placeholder="खबर या शहर का नाम खोजें..."
                              className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-sky-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={loadHomeFeed}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                            {filteredPosts.length === 0 ? (
                              <p className="text-[11px] text-slate-500 text-center py-3">कोई खबर नहीं मिली</p>
                            ) : (
                              filteredPosts.map((p, idx) => (
                                <button
                                  key={p.id || idx}
                                  type="button"
                                  onClick={() => applyHomeFeedPost(p)}
                                  className="w-full p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left flex items-center gap-2.5 cursor-pointer"
                                >
                                  {p.imageUrl && (
                                    <img src={p.imageUrl} alt="" className="w-9 h-9 rounded object-cover shrink-0" />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-white truncate">{p.title}</p>
                                    <p className="text-[10px] text-slate-400 truncate">
                                      {p.location || p.category || 'ताज़ा समाचार'}
                                    </p>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <EPaperJacketEditor card={card} onChange={updateCard} activeSection="ai-pressnote" hideInternalTabs={true} />
                  </div>
                ) : activeStep === 3 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="content" hideInternalTabs={true} />
                ) : activeStep === 4 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="theme" hideInternalTabs={true} />
                ) : activeStep === 5 ? (
                  <EPaperJacketEditor card={card} onChange={updateCard} activeSection="photos" hideInternalTabs={true} />
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setStep6SubView('ads')}
                        className={`py-2 rounded-lg text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 ${
                          step6SubView === 'ads' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>विज्ञापन बॉक्स (1 & 2)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep6SubView('caption')}
                        className={`py-2 rounded-lg text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 ${
                          step6SubView === 'caption' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Type className="w-3.5 h-3.5" />
                        <span>कैप्शन व एक्सपोर्ट</span>
                      </button>
                    </div>

                    <EPaperJacketEditor
                      card={card}
                      onChange={updateCard}
                      activeSection={step6SubView}
                      hideInternalTabs={true}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Admin & Master Admin E-Paper Template Generator (Web Only: Left Canvas Marking + Right Steps 1-4) */
        <div className="hidden lg:block space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 lg:order-2 space-y-3 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1">
              {/* Desktop Step Switcher */}
              <div className="hidden lg:grid grid-cols-4 gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl sticky top-0 z-20">
                {[
                  { id: 1 as const, label: '1. यूज़र अकाउंट' },
                  { id: 2 as const, label: '2. हेडर/फुटर व RNI' },
                  { id: 3 as const, label: '3. बॉक्स-वाइज़ पोजिशन' },
                  { id: 4 as const, label: '4. AI व पब्लिश' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setGenStep(st.id)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black text-center truncate transition cursor-pointer ${
                      genStep === st.id ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

            {/* 1. Plan-Wise User Accounts Selector */}
            <div className={`${genStep === 1 ? 'block' : 'hidden'} bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-xs sm:text-sm font-black text-sky-300 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>1. यूज़र अकाउंट चुनें (प्लान अनुसार — प्रोफ़ाइल से टेम्पलेट जोड़ें)</span>
                </h5>
                {loadingUsers && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'सभी यूज़र्स' },
                    { id: 'basic', label: 'बेसिक (Basic)' },
                    { id: 'advance', label: 'एडवांस (Advance)' },
                    { id: 'professional', label: 'प्रो (Pro)' },
                    { id: 'ultra', label: 'वीआईपी डैश (VIP Desk)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setUserPlanFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer border transition ${
                      userPlanFilter === tab.id
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="नाम, ईमेल या चैनल से यूज़र खोजें..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
                {genAssignedEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      setGenAssignedEmail('');
                      setGenAssignedPlanTier('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 text-[11px] font-black cursor-pointer"
                  >
                    अनलॉक (सभी यूज़र्स)
                  </button>
                )}
              </div>

              <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {filteredUsers.slice(0, 20).map((u, idx) => {
                  const em = String(u?.email || '').toLowerCase().trim();
                  const selected = em && genAssignedEmail === em;
                  const tier = normalizePlanTier(u);
                  return (
                    <button
                      key={em || idx}
                      type="button"
                      onClick={() => {
                        setGenAssignedEmail(em);
                        setGenAssignedPlanTier(tier);
                        setGenName(`${u?.channelName || u?.fullName || em.split('@')[0]} ई-पेपर`);
                      }}
                      className={`p-2 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/20 border-emerald-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-black truncate">{u?.channelName || u?.fullName || u?.name || em}</div>
                        <div className="text-[9.5px] text-slate-400 truncate">{em}</div>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-black uppercase text-amber-300 shrink-0">
                        {tier === 'ultra' ? 'VIP' : tier}
                      </span>
                    </button>
                  );
                })}
              </div>
              {genAssignedEmail && (
                <div className="text-[11px] text-emerald-300 font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>चयनित प्रोफ़ाइल: {genAssignedEmail} (सेव करने पर यह टेम्पलेट इनकी प्रोफ़ाइल से जुड़ जाएगा)</span>
                </div>
              )}
            </div>

            {/* 2. Template Details, Default Newspaper Headers/Footers & PNG Upload */}
            <div className={`${genStep === 2 || genStep === 3 || genStep === 4 ? 'block' : 'hidden'} bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4`}>
              <div className={`${genStep === 2 ? 'block' : 'hidden'} space-y-3`}>
              <h5 className="text-xs sm:text-sm font-black text-purple-300 flex items-center gap-2">
                <Wand2 className="w-4 h-4" />
                <span>2. ई-पेपर टेम्पलेट सेटिंग्स व डिफ़ॉल्ट अखबार हेडर/फुटर</span>
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">टेम्पलेट का नाम *</label>
                  <input
                    type="text"
                    value={genName}
                    onChange={(e) => setGenName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-300">RNI नंबर / रजिस्ट्रेशन</label>
                    <button
                      type="button"
                      onClick={() => setGenShowRni((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[10px] font-black border cursor-pointer ${
                        genShowRni
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-950 border-slate-700 text-slate-400'
                      }`}
                    >
                      RNI: {genShowRni ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={genRniNumber}
                    disabled={!genShowRni}
                    onChange={(e) => setGenRniNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white disabled:opacity-45"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">सुविचार / मोटो लाइन (हेडर के नीचे)</label>
                <input
                  type="text"
                  value={genSuvicharText}
                  onChange={(e) => setGenSuvicharText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">कैनवास साइज़</label>
                  <select
                    value={genRatio}
                    onChange={(e) => setGenRatio(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="4:5">4:5 (1080×1350)</option>
                    <option value="16:9">16:9 (1920×1080)</option>
                    <option value="9:16">9:16 (1080×1920 Story)</option>
                    <option value="1:1">1:1 (1080×1080)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">कागज का रंग</label>
                  <select
                    value={genTheme}
                    onChange={(e) => setGenTheme(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="subtle-cream">न्यूजप्रिंट क्रीम (#FAF7F0)</option>
                    <option value="pure-white">प्योर व्हाइट (#FFFFFF)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">अखबारी फ़ॉन्ट</label>
                  <select
                    value={genFont}
                    onChange={(e) => setGenFont(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="serif-traditional">Noto Serif (पारंपरिक)</option>
                    <option value="serif-martel">Martel Serif</option>
                    <option value="sans-modern">Noto Sans (आधुनिक)</option>
                    <option value="baloo">Baloo 2</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">स्टोरी कॉलम</label>
                  <select
                    value={genStoryLayout}
                    onChange={(e) => setGenStoryLayout(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="2_equal_cols">2 बराबर कॉलम</option>
                    <option value="story_with_highlights">खबर + मुख्य बिंदु</option>
                    <option value="2_cols_with_quote">2 कॉलम + बयान</option>
                    <option value="2_cols_with_highlights">2 कॉलम + इनसेट</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">डिफ़ॉल्ट अखबारी हेडर शैली</label>
                  <select
                    value={genHeaderStyle}
                    onChange={(e) => setGenHeaderStyle(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    {NEWSPAPER_HEADER_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">डिफ़ॉल्ट अखबारी फुटर शैली</label>
                  <select
                    value={genFooterStyle}
                    onChange={(e) => setGenFooterStyle(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    {NEWSPAPER_FOOTER_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Header & Footer PNG Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                    <span>टॉप हेडर PNG ({genHeaderPct}%)</span>
                    {genHeaderPng && (
                      <button type="button" onClick={() => setGenHeaderPng('')} className="text-rose-400 text-[10px]">
                        हटाएँ
                      </button>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-amber-400 cursor-pointer text-xs text-slate-300">
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    <span>{genHeaderPng ? 'हेडर PNG बदलें' : 'हेडर PNG अपलोड करें'}</span>
                    <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'header')} />
                  </label>
                  <input
                    type="range"
                    min={8}
                    max={16}
                    value={genHeaderPct}
                    onChange={(e) => setGenHeaderPct(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                    <span>बॉटम फुटर PNG ({genFooterPct}%)</span>
                    {genFooterPng && (
                      <button type="button" onClick={() => setGenFooterPng('')} className="text-rose-400 text-[10px]">
                        हटाएँ
                      </button>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-emerald-400 cursor-pointer text-xs text-slate-300">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>{genFooterPng ? 'फुटर PNG बदलें' : 'फुटर PNG अपलोड करें'}</span>
                    <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'footer')} />
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={10}
                    value={genFooterPct}
                    onChange={(e) => setGenFooterPct(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>
              </div>
              </div>

              {/* 3. Interactive Canvas Marking Element Selector */}
              <div className={`${genStep === 3 ? 'block' : 'hidden'} p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5`}>
                <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-700/40 text-[10.5px] text-emerald-200">
                  ✅ <b>बॉक्स-वाइज़ डिफ़ॉल्ट ऑटो-फ़िल:</b> यहाँ सेट किए गए बॉक्स (लोगो, दिनांक, RNI, सुविचार, वेबसाइट, सोशल `@`) पर हर यूज़र का डिफ़ॉल्ट लोगो, सोशल यूज़रनेम और जानकारी स्वतः फ़िल होगी, और सेंटर सेफ़ ज़ोन में खबर सेट होगी।
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5" />
                    <span>3. कैनवास मार्किंग एलिमेंट्स (प्रीव्यू पर ड्रैग करें या X/Y सेट करें):</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-cyan-300 mr-1">फोटो बॉक्स:</span>
                    {[0, 1, 2, 3].map((cnt) => {
                      const activeCount =
                        (elementMarks.photo1?.enabled ? 1 : 0) +
                        (elementMarks.photo2?.enabled ? 1 : 0) +
                        (elementMarks.photo3?.enabled ? 1 : 0);
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            setElementMarks((prev) => ({
                              ...prev,
                              photo1: { ...prev.photo1, enabled: cnt >= 1 },
                              photo2: { ...prev.photo2, enabled: cnt >= 2 },
                              photo3: { ...prev.photo3, enabled: cnt >= 3 },
                            }));
                            setGenPhotoLayout(
                              cnt === 0 ? '0_none' : cnt === 1 ? '1_top' : cnt === 2 ? '2_side' : '3_split'
                            );
                            if (cnt >= 1) setSelectedMarkKey('photo1');
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer border ${
                            activeCount === cnt
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                              : 'bg-slate-900 text-slate-300 border-slate-700'
                          }`}
                        >
                          {cnt}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(elementMarks) as EpaperMarkKey[]).map((key) => {
                    const m = elementMarks[key];
                    const active = selectedMarkKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedMarkKey(key)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer border flex items-center gap-1.5 ${
                          active ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const sel = elementMarks[selectedMarkKey];
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 text-[10.5px] items-center">
                      <label className="flex items-center gap-1.5 font-bold text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sel.enabled}
                          onChange={(e) =>
                            setElementMarks((prev) => ({
                              ...prev,
                              [selectedMarkKey]: { ...prev[selectedMarkKey], enabled: e.target.checked },
                            }))
                          }
                        />
                        <span>सक्रिय</span>
                      </label>
                      <div>
                        <span className="text-slate-400">X: {sel.x}%</span>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          value={sel.x}
                          onChange={(e) =>
                            setElementMarks((prev) => ({
                              ...prev,
                              [selectedMarkKey]: { ...prev[selectedMarkKey], x: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-amber-400"
                        />
                      </div>
                      <div>
                        <span className="text-slate-400">Y: {sel.y}%</span>
                        <input
                          type="range"
                          min={0}
                          max={95}
                          value={sel.y}
                          onChange={(e) =>
                            setElementMarks((prev) => ({
                              ...prev,
                              [selectedMarkKey]: { ...prev[selectedMarkKey], y: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-amber-400"
                        />
                      </div>
                      <div>
                        <span className="text-slate-400">W: {sel.width}%</span>
                        <input
                          type="range"
                          min={10}
                          max={96}
                          value={sel.width}
                          onChange={(e) =>
                            setElementMarks((prev) => ({
                              ...prev,
                              [selectedMarkKey]: { ...prev[selectedMarkKey], width: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-sky-400"
                        />
                      </div>
                      <div>
                        <span className="text-slate-400">H: {sel.height}%</span>
                        <input
                          type="range"
                          min={3}
                          max={65}
                          value={sel.height}
                          onChange={(e) =>
                            setElementMarks((prev) => ({
                              ...prev,
                              [selectedMarkKey]: { ...prev[selectedMarkKey], height: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-sky-400"
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 4. Google Gemini Raw Script Generator inside E-Paper Generator */}
              <div className={`${genStep === 4 ? 'block' : 'hidden'} p-3 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2`}>
                <label className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>4. Google Gemini AI (रॉ स्क्रिप्ट डालें — सीधे पेपर पर अप्लाई करें):</span>
                </label>
                <textarea
                  rows={2}
                  value={genRawScript}
                  onChange={(e) => setGenRawScript(e.target.value)}
                  placeholder="यहाँ कोई भी रॉ खबर या प्रेस नोट पेस्ट करें..."
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isGeneratingAi}
                    onClick={handleGeminiRawScriptGenerate}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isGeneratingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{isGeneratingAi ? 'Gemini बना रहा है...' : 'Gemini AI से पेपर पर लगाएं'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingTpl}
                    onClick={handleSaveTemplate}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSavingTpl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    <span>सेव व प्रकाशित करें</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Left: Interactive Canvas Safe Zone Marking Visualizer (Always Frozen on Left) */}
          <div className="lg:col-span-5 lg:order-1 lg:sticky lg:top-16 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>इंटरैक्टिव कैनवास मार्किंग ({genRatio}) — एलिमेंट ड्रैग करें</span>
            </span>
            <div className="flex justify-center">
              <div
                ref={genCanvasRef}
                className={`relative w-full border-2 border-slate-700 rounded-xl overflow-hidden shadow-2xl select-none ${
                  genRatio === '16:9'
                    ? 'max-w-[390px] aspect-video'
                    : genRatio === '9:16'
                    ? 'max-w-[235px] aspect-[9/16]'
                    : genRatio === '1:1'
                    ? 'max-w-[310px] aspect-square'
                    : 'max-w-[310px] aspect-[4/5]'
                }`}
                style={{ backgroundColor: genTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0' }}
              >
                <div
                  className="absolute inset-x-0 top-0 border-b-2 border-dashed border-amber-500 bg-amber-500/15 flex items-center justify-center overflow-hidden pointer-events-none"
                  style={{ height: `${genHeaderPct}%` }}
                >
                  {genHeaderPng ? (
                    <img src={genHeaderPng} alt="Header PNG" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] font-black text-amber-800">HEADER PNG ZONE ({genHeaderPct}%)</span>
                  )}
                </div>

                <div
                  className="absolute border-2 border-dashed border-emerald-600 bg-emerald-500/10 flex flex-col items-center justify-center p-2 text-center pointer-events-none"
                  style={{
                    top: `${genHeaderPct + 1}%`,
                    bottom: `${genFooterPct + 1}%`,
                    left: `${Math.round((genSafeMarginPx / 1080) * 100)}%`,
                    right: `${Math.round((genSafeMarginPx / 1080) * 100)}%`,
                  }}
                >
                  <span className="text-[11px] font-black text-emerald-900">🛡️ CENTER SAFE ZONE</span>
                  <span className="text-[9px] font-bold text-slate-700 mt-1">
                    अखबार हेडलाइन, फोटो (0-3), 2-कॉलम खबर व विज्ञापन यहाँ सुरक्षित रहेंगे
                  </span>
                </div>

                <div
                  className="absolute inset-x-0 bottom-0 border-t-2 border-dashed border-sky-600 bg-sky-500/15 flex items-center justify-center overflow-hidden pointer-events-none"
                  style={{ height: `${genFooterPct}%` }}
                >
                  {genFooterPng ? (
                    <img src={genFooterPng} alt="Footer PNG" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] font-black text-sky-900">FOOTER PNG ZONE ({genFooterPct}%)</span>
                  )}
                </div>

                {/* Draggable Canvas Marking Element Overlays */}
                {(Object.keys(elementMarks) as EpaperMarkKey[]).map((key) => {
                  const m = elementMarks[key];
                  if (!m.enabled) return null;
                  const isSel = selectedMarkKey === key;
                  return (
                    <div
                      key={key}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setSelectedMarkKey(key);
                        const box = genCanvasRef.current?.getBoundingClientRect();
                        if (!box) return;
                        const startX = e.clientX;
                        const startY = e.clientY;
                        const origX = m.x;
                        const origY = m.y;
                        const onMove = (ev: PointerEvent) => {
                          const dxPct = ((ev.clientX - startX) / box.width) * 100;
                          const dyPct = ((ev.clientY - startY) / box.height) * 100;
                          setElementMarks((prev) => ({
                            ...prev,
                            [key]: {
                              ...prev[key],
                              x: Math.max(0, Math.min(95 - prev[key].width, Math.round(origX + dxPct))),
                              y: Math.max(0, Math.min(98 - prev[key].height, Math.round(origY + dyPct))),
                            },
                          }));
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMove);
                          window.removeEventListener('pointerup', onUp);
                        };
                        window.addEventListener('pointermove', onMove);
                        window.addEventListener('pointerup', onUp);
                      }}
                      className={`absolute cursor-move touch-none flex items-center justify-center rounded px-1 text-[8px] font-black truncate shadow-sm ${
                        isSel ? 'ring-2 ring-white z-30' : 'z-20 opacity-90'
                      }`}
                      style={{
                        left: `${m.x}%`,
                        top: `${m.y}%`,
                        width: `${m.width}%`,
                        height: `${m.height}%`,
                        backgroundColor: `${m.color}44`,
                        border: `1.5px solid ${m.color}`,
                        color: '#0f172a',
                      }}
                    >
                      {m.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
