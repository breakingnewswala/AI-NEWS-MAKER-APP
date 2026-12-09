import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Move,
  Plus,
  ShieldCheck,
  Sparkles,
  Type,
  Users,
} from 'lucide-react';
import { getApiUrl, getAuthHeaders } from '../lib/apiConfig';

export const EPAPER_FRAME_CATEGORIES = [
  { id: 'classic_epaper', label: '📰 क्लासिक अखबार', desc: 'पारंपरिक 2-कॉलम अखबार कटिंग' },
  { id: 'inset_highlights', label: '📌 मुख्य बिंदु इनसेट', desc: 'मुख्य बिंदु बॉक्स व बुलेट्स' },
  { id: 'story_edition', label: '📱 स्टोरी एडिशन', desc: '9:16 WhatsApp व इंस्टा स्टोरी' },
  { id: 'digest_square', label: '🗞️ डाइजेस्ट फ्रेम', desc: '1:1 स्क्वायर न्यूज़ डाइजेस्ट' },
  { id: 'breaking_bulletin', label: '🚨 ब्रेकिंग बुलेटिन', desc: '16:9 वाइड या विशेष बुलेटिन' },
  { id: 'custom_edition', label: '✨ कस्टम एडिशन', desc: 'ब्रांडेड/कस्टम यूज़र एडिशन' },
] as const;

export type EpaperRatio = '4:5' | '16:9' | '9:16' | '1:1';

export type EpaperMarkKey =
  | 'logo'
  | 'date'
  | 'rni'
  | 'suvichar'
  | 'title'
  | 'headline'
  | 'subheadline'
  | 'subtitle'
  | 'body'
  | 'callout'
  | 'photo1'
  | 'photo2'
  | 'photo3'
  | 'website'
  | 'social';

export interface EpaperElementMark {
  enabled: boolean;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  fontSize?: number;
  textColor?: string;
  align?: 'left' | 'center' | 'right';
}

export interface PerRatioEpaperConfig {
  headerHeightPct: number;
  footerHeightPct: number;
  safeMarginPx: number;
  customHeaderUrl: string;
  customFooterUrl: string;
  defaultHeaderStyle: string;
  defaultFooterStyle: string;
  showDate: boolean;
  showRni: boolean;
  headlineFontSize: number;
  subheadlineFontSize: number;
  bodyFontSize: number;
  headlineColor: string;
  accentColor: string;
  elementMarks: Record<EpaperMarkKey, EpaperElementMark>;
}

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

export function buildDefaultMarksForRatio(ratio: EpaperRatio): Record<EpaperMarkKey, EpaperElementMark> {
  const isWide = ratio === '16:9';
  const isStory = ratio === '9:16';
  return {
    logo: { enabled: true, label: 'लोगो (Logo)', x: 3, y: 2, width: isWide ? 14 : 18, height: isStory ? 6 : 8, color: '#f59e0b' },
    rni: { enabled: true, label: 'RNI नंबर', x: isWide ? 19 : 23, y: 2, width: 26, height: 4, color: '#f43f5e' },
    date: { enabled: true, label: 'दिनांक (Date)', x: 72, y: 2, width: 24, height: 5, color: '#38bdf8' },
    suvichar: { enabled: true, label: 'सुविचार', x: 8, y: isStory ? 9 : 12, width: 84, height: 4, color: '#a855f7' },
    title: {
      enabled: true,
      label: 'टाइटल / किकर (Title)',
      x: 5,
      y: isStory ? 11 : 13,
      width: 44,
      height: 4,
      color: '#0ea5e9',
      fontSize: 14,
      textColor: '#b91c1c',
      align: 'left',
    },
    headline: {
      enabled: true,
      label: 'हेडिंग (Headline)',
      x: 5,
      y: isStory ? 15 : 18,
      width: 90,
      height: isWide ? 12 : 9,
      color: '#ef4444',
      fontSize: isWide ? 34 : isStory ? 38 : 36,
      textColor: '#111827',
      align: 'left',
    },
    subheadline: {
      enabled: true,
      label: 'सब-हेडिंग (Subhead)',
      x: 5,
      y: isWide ? 31 : isStory ? 25 : 28,
      width: 90,
      height: 5,
      color: '#6366f1',
      fontSize: 18,
      textColor: '#374151',
      align: 'left',
    },
    subtitle: {
      enabled: true,
      label: 'सब-टाइटल / बायलाइन',
      x: 5,
      y: isWide ? 34 : isStory ? 29 : 32,
      width: 90,
      height: 4,
      color: '#84cc16',
      fontSize: 13,
      textColor: '#4b5563',
      align: 'left',
    },
    photo1: {
      enabled: true,
      label: 'फोटो 1',
      x: 5,
      y: isWide ? 38 : isStory ? 31 : 35,
      width: isWide ? 38 : 44,
      height: isWide ? 46 : 24,
      color: '#06b6d4',
    },
    photo2: { enabled: false, label: 'फोटो 2', x: 52, y: 35, width: 42, height: 24, color: '#8b5cf6' },
    photo3: { enabled: false, label: 'फोटो 3', x: 5, y: 61, width: 42, height: 20, color: '#f97316' },
    body: {
      enabled: true,
      label: 'डिस्क्रिप्शन / खबर कॉलम',
      x: isWide ? 45 : 51,
      y: isWide ? 38 : 35,
      width: isWide ? 50 : 44,
      height: isWide ? 36 : 40,
      color: '#14b8a6',
      fontSize: 15,
      textColor: '#1f2937',
      align: 'left',
    },
    callout: {
      enabled: true,
      label: 'कॉल-आउट / मुख्य बिंदु',
      x: isWide ? 45 : 51,
      y: isWide ? 75 : 76,
      width: isWide ? 50 : 44,
      height: 13,
      color: '#f97316',
      fontSize: 13,
      textColor: '#7c2d12',
      align: 'left',
    },
    website: { enabled: true, label: 'वेबसाइट', x: 5, y: 94, width: 38, height: 4, color: '#10b981' },
    social: { enabled: true, label: 'सोशल (@)', x: 56, y: 94, width: 39, height: 4, color: '#ec4899' },
  };
}

function buildDefaultRatioConfig(ratio: EpaperRatio): PerRatioEpaperConfig {
  return {
    headerHeightPct: ratio === '9:16' ? 9 : ratio === '16:9' ? 12 : 11,
    footerHeightPct: ratio === '9:16' ? 5 : 6,
    safeMarginPx: ratio === '16:9' ? 40 : 50,
    customHeaderUrl: '',
    customFooterUrl: '',
    defaultHeaderStyle: 'classic_masthead',
    defaultFooterStyle: 'newspaper_rni_social',
    showDate: true,
    showRni: true,
    headlineFontSize: ratio === '16:9' ? 34 : 36,
    subheadlineFontSize: 18,
    bodyFontSize: 15,
    headlineColor: '#111827',
    accentColor: '#b91c1c',
    elementMarks: buildDefaultMarksForRatio(ratio),
  };
}

interface EPaperFrameDesignerPanelProps {
  initialTemplate?: any | null;
  onPublished?: (template: any) => void;
}

const EPAPER_UNICODE_FONT_OPTIONS = [
  { value: "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif", label: 'Kohinoor Devanagari' },
  { value: "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', serif", label: 'Tiro Devanagari Hindi' },
  { value: "'Noto Serif Devanagari', 'Tiro Devanagari Hindi', serif", label: 'Noto Serif Devanagari' },
  { value: "'Noto Sans Devanagari', 'Mangal', sans-serif", label: 'Noto Sans Devanagari' },
  { value: "'Khand', 'Kohinoor Devanagari', sans-serif", label: 'Khand (Headline)' },
  { value: "'Teko', 'Khand', sans-serif", label: 'Teko (Condensed)' },
  { value: "'Mukta', 'Mangal', sans-serif", label: 'Mukta' },
  { value: "'Mangal', 'Noto Sans Devanagari', sans-serif", label: 'Mangal (Unicode)' },
  { value: "'Kokila', 'Tiro Devanagari Hindi', serif", label: 'Kokila (Print)' },
  { value: "'Aparajita', 'Noto Serif Devanagari', serif", label: 'Aparajita (Print)' },
  { value: "'Nirmala UI', 'Noto Sans Devanagari', sans-serif", label: 'Nirmala UI' },
];

const CATEGORY_FONT_DEFAULTS: Record<string, {
  family: 'kohinoor-tiro' | 'kohinoor-noto' | 'tiro-khand' | 'serif-traditional' | 'sans-modern' | 'mukta-print' | 'kokila-khand';
  headlineFont: string;
  subheadlineFont: string;
  bodyFont: string;
}> = {
  classic_epaper: {
    family: 'kohinoor-tiro',
    headlineFont: "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif",
    subheadlineFont: "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif",
    bodyFont: "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', serif",
  },
  highlights_inset: {
    family: 'kohinoor-noto',
    headlineFont: "'Khand', 'Kohinoor Devanagari', sans-serif",
    subheadlineFont: "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif",
    bodyFont: "'Noto Sans Devanagari', 'Mangal', sans-serif",
  },
  story_edition: {
    family: 'sans-modern',
    headlineFont: "'Teko', 'Khand', sans-serif",
    subheadlineFont: "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif",
    bodyFont: "'Mangal', 'Noto Sans Devanagari', sans-serif",
  },
  digest_frame: {
    family: 'mukta-print',
    headlineFont: "'Khand', 'Kohinoor Devanagari', sans-serif",
    subheadlineFont: "'Mukta', 'Mangal', sans-serif",
    bodyFont: "'Mukta', 'Mangal', sans-serif",
  },
  breaking_bulletin: {
    family: 'kokila-khand',
    headlineFont: "'Khand', 'Kohinoor Devanagari', sans-serif",
    subheadlineFont: "'Noto Serif Devanagari', 'Tiro Devanagari Hindi', serif",
    bodyFont: "'Kokila', 'Tiro Devanagari Hindi', serif",
  },
  custom_edition: {
    family: 'serif-traditional',
    headlineFont: "'Noto Serif Devanagari', 'Tiro Devanagari Hindi', serif",
    subheadlineFont: "'Noto Serif Devanagari', 'Tiro Devanagari Hindi', serif",
    bodyFont: "'Aparajita', 'Noto Serif Devanagari', serif",
  },
};

export const EPaperFrameDesignerPanel: React.FC<EPaperFrameDesignerPanelProps> = ({
  initialTemplate = null,
  onPublished,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState<string>(initialTemplate?.name || '');
  const [description, setDescription] = useState<string>(initialTemplate?.description || '');
  const [category, setCategory] = useState<string>(initialTemplate?.category || 'classic_epaper');
  const [activeRatio, setActiveRatio] = useState<EpaperRatio>(
    (initialTemplate?.aspectRatio as EpaperRatio) || '4:5'
  );
  const [epaperTheme, setEpaperTheme] = useState<'subtle-cream' | 'pure-white'>(
    initialTemplate?.epaperTheme === 'pure-white' ? 'pure-white' : 'subtle-cream'
  );
  const [epaperFont, setEpaperFont] = useState<
    'kohinoor-tiro' | 'kohinoor-noto' | 'tiro-khand' | 'serif-traditional' | 'sans-modern' | 'mukta-print' | 'kokila-khand' | 'serif-martel' | 'baloo'
  >(initialTemplate?.epaperFontFamily || CATEGORY_FONT_DEFAULTS[initialTemplate?.category || 'classic_epaper']?.family || 'kohinoor-tiro');
  const [headlineFont, setHeadlineFont] = useState<string>(
    initialTemplate?.textElementConfig?.headlineFont ||
    initialTemplate?.epaperHeadlineFont ||
    CATEGORY_FONT_DEFAULTS[initialTemplate?.category || 'classic_epaper']?.headlineFont
  );
  const [subheadlineFont, setSubheadlineFont] = useState<string>(
    initialTemplate?.textElementConfig?.subheadlineFont ||
    initialTemplate?.epaperSubHeadlineFont ||
    CATEGORY_FONT_DEFAULTS[initialTemplate?.category || 'classic_epaper']?.subheadlineFont
  );
  const [bodyFont, setBodyFont] = useState<string>(
    initialTemplate?.textElementConfig?.bodyFont ||
    initialTemplate?.epaperBodyFont ||
    CATEGORY_FONT_DEFAULTS[initialTemplate?.category || 'classic_epaper']?.bodyFont
  );
  const [storyLayout, setStoryLayout] = useState<
    '2_equal_cols' | 'story_with_highlights' | '2_cols_with_quote' | '2_cols_with_highlights'
  >(initialTemplate?.epaperStoryLayout || '2_equal_cols');
  const [photoLayout, setPhotoLayout] = useState<string>(initialTemplate?.epaperPhotoLayout || '1_top');
  const [dropCap, setDropCap] = useState<boolean>(initialTemplate?.epaperDropCap !== false);
  const [withoutHeaderFooter, setWithoutHeaderFooter] = useState<boolean>(
    Boolean(initialTemplate?.withoutHeaderFooter)
  );
  const [suvicharText, setSuvicharText] = useState<string>(
    initialTemplate?.suvicharText || 'सत्यमेव जयते • निष्पक्ष व विश्वसनीय पत्रकारिता'
  );

  const [perRatioConfigs, setPerRatioConfigs] = useState<Record<EpaperRatio, PerRatioEpaperConfig>>(() => {
    const base: Record<EpaperRatio, PerRatioEpaperConfig> = {
      '4:5': buildDefaultRatioConfig('4:5'),
      '16:9': buildDefaultRatioConfig('16:9'),
      '9:16': buildDefaultRatioConfig('9:16'),
      '1:1': buildDefaultRatioConfig('1:1'),
    };
    if (initialTemplate?.perRatioConfigs) {
      (['4:5', '16:9', '9:16', '1:1'] as EpaperRatio[]).forEach((r) => {
        if (initialTemplate.perRatioConfigs[r]) {
          base[r] = {
            ...base[r],
            ...initialTemplate.perRatioConfigs[r],
            elementMarks: {
              ...base[r].elementMarks,
              ...(initialTemplate.perRatioConfigs[r].elementMarks || {}),
            },
          };
        }
      });
    }
    return base;
  });

  const [selectedMarkKey, setSelectedMarkKey] = useState<EpaperMarkKey>('headline');
  const [assignedPlanTiers, setAssignedPlanTiers] = useState<string[]>(() => {
    if (Array.isArray(initialTemplate?.assignedPlanTiers) && initialTemplate.assignedPlanTiers.length > 0) {
      return initialTemplate.assignedPlanTiers;
    }
    if (initialTemplate?.assignedPlanTier) {
      return [String(initialTemplate.assignedPlanTier).toLowerCase()];
    }
    return ['basic', 'advance', 'professional', 'ultra'];
  });
  const [isTestModeTarget, setIsTestModeTarget] = useState<boolean>(
    initialTemplate?.approvalStatus === 'TESTING'
  );

  const [rawScript, setRawScript] = useState('');
  const [aiPreviewHeadline, setAiPreviewHeadline] = useState('शहर में प्रशासन की बड़ी कार्रवाई, अतिक्रमण हटाने चला विशेष अभियान');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const togglePlanTier = (tierId: string) => {
    if (withoutHeaderFooter && (tierId === 'basic' || tierId === 'advance')) {
      return;
    }
    setAssignedPlanTiers((prev) =>
      prev.includes(tierId) ? prev.filter((t) => t !== tierId) : [...prev, tierId]
    );
  };

  const handleToggleWithoutHeaderFooter = (val: boolean) => {
    setWithoutHeaderFooter(val);
    if (val) {
      setAssignedPlanTiers(['professional', 'ultra']);
    }
  };

  const ratioCfg = perRatioConfigs[activeRatio];

  const updateRatioCfg = (patch: Partial<PerRatioEpaperConfig>) => {
    setPerRatioConfigs((prev) => ({
      ...prev,
      [activeRatio]: { ...prev[activeRatio], ...patch },
    }));
  };

  const updateMark = (key: EpaperMarkKey, patch: Partial<EpaperElementMark>) => {
    setPerRatioConfigs((prev) => ({
      ...prev,
      [activeRatio]: {
        ...prev[activeRatio],
        elementMarks: {
          ...prev[activeRatio].elementMarks,
          [key]: { ...prev[activeRatio].elementMarks[key], ...patch },
        },
      },
    }));
  };

  const handlePngUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'header' | 'footer') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 0;
        const h = img.naturalHeight || 1;
        const expectedW = activeRatio === '16:9' ? 1920 : 1080;
        const aspect = w / h;
        const minR = target === 'header' ? (activeRatio === '16:9' ? 7 : 3) : (activeRatio === '16:9' ? 10 : 5);
        if (aspect < minR || w < Math.round(expectedW * 0.55)) {
          setStatusMsg(
            `⚠️ ${activeRatio} के लिए अपलोड की गई ${target === 'header' ? 'हेडर' : 'फुटर'} इमेज (${w}×${h} px) छोटी या अनुपात से बाहर है। अनुशंसित चौड़ाई: ${expectedW} px.`
          );
        } else {
          setStatusMsg(null);
        }
      };
      img.src = dataUrl;
      if (target === 'header') updateRatioCfg({ customHeaderUrl: dataUrl });
      else updateRatioCfg({ customFooterUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const copyHeaderFooterToAllRatios = () => {
    const src = perRatioConfigs[activeRatio];
    setPerRatioConfigs((prev) => {
      const next = { ...prev };
      (['4:5', '16:9', '9:16', '1:1'] as EpaperRatio[]).forEach((r) => {
        next[r] = {
          ...next[r],
          customHeaderUrl: src.customHeaderUrl,
          customFooterUrl: src.customFooterUrl,
          defaultHeaderStyle: src.defaultHeaderStyle,
          defaultFooterStyle: src.defaultFooterStyle,
          showDate: src.showDate,
          showRni: src.showRni,
        };
      });
      return next;
    });
    setStatusMsg('✅ हेडर/फुटर डिज़ाइन सभी साइज़ (4:5, 16:9, 9:16, 1:1) पर लागू किया गया');
  };

  const handleAiTest = async () => {
    if (!rawScript.trim()) {
      setStatusMsg('⚠️ कृपया पहले कोई रॉ खबर या प्रेस नोट पेस्ट करें');
      return;
    }
    setIsGeneratingAi(true);
    try {
      const resp = await fetch(getApiUrl('/api/process-epaper-pressnote'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ rawText: rawScript.trim() }),
      });
      const data = await resp.json();
      if (data?.success && data?.data?.headline) {
        setAiPreviewHeadline(data.data.headline);
        setStatusMsg('✅ Gemini AI प्रीव्यू अपडेट हो गया');
      }
    } catch {
      setStatusMsg('❌ AI प्रीव्यू विफल रहा');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handlePublishTemplate = async (targetStatus: 'APPROVED' | 'TESTING' = 'APPROVED') => {
    if (!name.trim()) {
      setStatusMsg('⚠️ कृपया ई-पेपर फ्रेम का नाम दर्ज करें');
      setStep(1);
      return;
    }
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          id: initialTemplate?.id,
          name: name.trim(),
          description: description.trim() || `${activeRatio} ई-पेपर फ्रेम`,
          category,
          approvalStatus: targetStatus,
          isFixed: false,
          aspectRatio: activeRatio,
          epaperTheme,
          epaperFontFamily: epaperFont,
          epaperHeadlineFont: headlineFont,
          epaperSubHeadlineFont: subheadlineFont,
          epaperBodyFont: bodyFont,
          epaperStoryLayout: storyLayout,
          epaperPhotoLayout: photoLayout,
          epaperDropCap: dropCap,
          withoutHeaderFooter,
          customHeaderUrl: withoutHeaderFooter ? '' : ratioCfg.customHeaderUrl,
          customFooterUrl: withoutHeaderFooter ? '' : ratioCfg.customFooterUrl,
          headerHeightPct: withoutHeaderFooter ? 0 : ratioCfg.headerHeightPct,
          footerHeightPct: withoutHeaderFooter ? 0 : ratioCfg.footerHeightPct,
          safeMarginPx: ratioCfg.safeMarginPx,
          rniNumber: '',
          suvicharText: suvicharText.trim(),
          defaultHeaderStyle: ratioCfg.defaultHeaderStyle,
          defaultFooterStyle: ratioCfg.defaultFooterStyle,
          elementMarks: ratioCfg.elementMarks,
          textElementConfig: {
            headlineFontSize: ratioCfg.headlineFontSize,
            subheadlineFontSize: ratioCfg.subheadlineFontSize,
            bodyFontSize: ratioCfg.bodyFontSize,
            headlineColor: ratioCfg.headlineColor,
            accentColor: ratioCfg.accentColor,
            headlineFont,
            subheadlineFont,
            bodyFont,
          },
          perRatioConfigs,
          assignedToEmail: '',
          assignedPlanTier: assignedPlanTiers.length === 1 ? assignedPlanTiers[0] : '',
          assignedPlanTiers,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'सेव करने में त्रुटि');
      }
      setStatusMsg(
        targetStatus === 'TESTING'
          ? `🧪 ई-पेपर फ्रेम "${name.trim()}" टेस्ट मोड में सेव हो गया! (प्रोफाइल → EPaperTemplateControl से अप्रूव करें)`
          : `✅ ई-पेपर फ्रेम "${name.trim()}" अप्रूव व फाइनल प्रकाशित हो गया!`
      );
      window.dispatchEvent(new CustomEvent('epaper_templates_updated', { detail: data.template }));
      if (onPublished) onPublished(data.template);
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'ई-पेपर फ्रेम सेव विफल'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const selectedMark = ratioCfg.elementMarks[selectedMarkKey];

  return (
    <div className="p-4 sm:p-5 space-y-4 text-white">
      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      {/* 4-Step Wizard Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 1 as const, label: '1. नाम, श्रेणी व साइज़' },
          { id: 2 as const, label: '2. हेडर / फुटर व RNI' },
          { id: 3 as const, label: '3. टेक्स्ट, बॉक्स व मार्किंग' },
          { id: 4 as const, label: '4. प्लान, AI व पब्लिश' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer border transition ${
              step === s.id
                ? 'bg-purple-600 text-white border-purple-400 shadow-md'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive Per-Size Canvas Marking */}
        <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>कैनवास मार्किंग ({activeRatio}) — एलिमेंट ड्रैग करें</span>
            </span>
            <div className="flex gap-1">
              {(['4:5', '16:9', '9:16', '1:1'] as EpaperRatio[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveRatio(r)}
                  className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer border ${
                    activeRatio === r
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-center">
            <div
              ref={canvasRef}
              className={`relative w-full border-2 border-slate-700 rounded-xl overflow-hidden shadow-2xl select-none ${
                activeRatio === '16:9'
                  ? 'max-w-[390px] aspect-video'
                  : activeRatio === '9:16'
                  ? 'max-w-[230px] aspect-[9/16]'
                  : activeRatio === '1:1'
                  ? 'max-w-[300px] aspect-square'
                  : 'max-w-[300px] aspect-[4/5]'
              }`}
              style={{ backgroundColor: epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0' }}
            >
              {/* Header Zone (Hidden in Without Header/Footer Mode) */}
              {!withoutHeaderFooter && (
                <div
                  className="absolute inset-x-0 top-0 border-b-2 border-dashed border-amber-500 bg-amber-500/15 flex items-center justify-center overflow-hidden pointer-events-none"
                  style={{ height: `${ratioCfg.headerHeightPct}%` }}
                >
                  <span className="text-[9px] font-black text-amber-900">HEADER ({ratioCfg.headerHeightPct}%)</span>
                </div>
              )}

              {/* Safe Zone */}
              <div
                className="absolute border-2 border-dashed border-emerald-600/70 bg-emerald-500/5 pointer-events-none flex items-end justify-center p-1"
                style={{
                  top: `${withoutHeaderFooter ? 2 : ratioCfg.headerHeightPct + 1}%`,
                  bottom: `${withoutHeaderFooter ? 2 : ratioCfg.footerHeightPct + 1}%`,
                  left: `${Math.round((ratioCfg.safeMarginPx / 1080) * 100)}%`,
                  right: `${Math.round((ratioCfg.safeMarginPx / 1080) * 100)}%`,
                }}
              >
                <span className="text-[8px] font-bold text-emerald-800/80 truncate">
                  {withoutHeaderFooter ? '🛡️ TEXT & ELEMENT SAFE ZONE (कस्टम हेडर/फुटर हेतु तैयार)' : aiPreviewHeadline}
                </span>
              </div>

              {/* Footer Zone (Hidden in Without Header/Footer Mode) */}
              {!withoutHeaderFooter && (
                <div
                  className="absolute inset-x-0 bottom-0 border-t-2 border-dashed border-sky-600 bg-sky-500/15 flex items-center justify-center overflow-hidden pointer-events-none"
                  style={{ height: `${ratioCfg.footerHeightPct}%` }}
                >
                  <span className="text-[9px] font-black text-sky-900">FOOTER ({ratioCfg.footerHeightPct}%)</span>
                </div>
              )}

              {/* Draggable Elements */}
              {(Object.keys(ratioCfg.elementMarks) as EpaperMarkKey[]).map((key) => {
                const m = ratioCfg.elementMarks[key];
                if (!m?.enabled) return null;
                const isSel = selectedMarkKey === key;
                return (
                  <div
                    key={key}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setSelectedMarkKey(key);
                      const box = canvasRef.current?.getBoundingClientRect();
                      if (!box) return;
                      const startX = e.clientX;
                      const startY = e.clientY;
                      const origX = m.x;
                      const origY = m.y;
                      const onMove = (ev: PointerEvent) => {
                        const dxPct = ((ev.clientX - startX) / box.width) * 100;
                        const dyPct = ((ev.clientY - startY) / box.height) * 100;
                        updateMark(key, {
                          x: Math.max(0, Math.min(96 - m.width, Math.round(origX + dxPct))),
                          y: Math.max(0, Math.min(98 - m.height, Math.round(origY + dyPct))),
                        });
                      };
                      const onUp = () => {
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                      };
                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                    }}
                    className={`absolute cursor-move touch-none flex items-center justify-center rounded px-1 text-[8px] font-black truncate shadow-sm ${
                      isSel ? 'ring-2 ring-slate-900 z-30' : 'z-20 opacity-90'
                    }`}
                    style={{
                      left: `${m.x}%`,
                      top: `${m.y}%`,
                      width: `${m.width}%`,
                      height: `${m.height}%`,
                      backgroundColor: `${m.color}38`,
                      border: `1.5px solid ${m.color}`,
                      color: '#0f172a',
                      fontFamily:
                        key === 'headline'
                          ? headlineFont
                          : key === 'subheadline' || key === 'subtitle'
                          ? subheadlineFont
                          : bodyFont,
                    }}
                  >
                    {m.label}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Configuration Controls */}
        <div className="lg:col-span-7 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">ई-पेपर फ्रेम का नाम *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="उदा. दैनिक प्रीमियम 2-कॉलम एडिशन"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">विवरण (Description)</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="उदा. सभी साइज़ के लिए कस्टम अखबार फ्रेम"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-amber-300">ई-पेपर फ्रेम कैटेगरी चुनें (बाएं से दाएं):</label>
                <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
                  {EPAPER_FRAME_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategory(cat.id);
                        const def = CATEGORY_FONT_DEFAULTS[cat.id];
                        if (def) {
                          setEpaperFont(def.family);
                          setHeadlineFont(def.headlineFont);
                          setSubheadlineFont(def.subheadlineFont);
                          setBodyFont(def.bodyFont);
                        }
                      }}
                      className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition ${
                        category === cat.id
                          ? 'bg-purple-600 border-purple-400 text-white shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] font-black whitespace-nowrap">{cat.label}</div>
                      <div className="text-[9px] text-slate-300/80 whitespace-nowrap">{cat.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">डिफ़ॉल्ट साइज़</label>
                  <select
                    value={activeRatio}
                    onChange={(e) => setActiveRatio(e.target.value as EpaperRatio)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="4:5">4:5 (1080×1350)</option>
                    <option value="16:9">16:9 (1920×1080)</option>
                    <option value="9:16">9:16 (1080×1920)</option>
                    <option value="1:1">1:1 (1080×1080)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">कागज का रंग</label>
                  <select
                    value={epaperTheme}
                    onChange={(e) => setEpaperTheme(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="subtle-cream">क्रीम (#FAF7F0)</option>
                    <option value="pure-white">व्हाइट (#FFFFFF)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">फ़ॉन्ट पेयरिंग</label>
                  <select
                    value={epaperFont}
                    onChange={(e) => setEpaperFont(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="kohinoor-tiro">Kohinoor + Tiro</option>
                    <option value="kohinoor-noto">Kohinoor + Noto Sans</option>
                    <option value="tiro-khand">Khand + Tiro Hindi</option>
                    <option value="serif-traditional">Noto Serif + Aparajita</option>
                    <option value="sans-modern">Teko + Mangal</option>
                    <option value="mukta-print">Khand + Mukta</option>
                    <option value="kokila-khand">Khand + Kokila</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">कॉलम लेआउट</label>
                  <select
                    value={storyLayout}
                    onChange={(e) => setStoryLayout(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="2_equal_cols">2 बराबर कॉलम</option>
                    <option value="story_with_highlights">खबर + मुख्य बिंदु</option>
                    <option value="2_cols_with_quote">2 कॉलम + बयान</option>
                    <option value="2_cols_with_highlights">2 कॉलम + इनसेट</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-amber-300">साइज़ {activeRatio} के लिए हेडर व फुटर मोड:</span>
                {!withoutHeaderFooter && (
                  <button
                    type="button"
                    onClick={copyHeaderFooterToAllRatios}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[11px] cursor-pointer"
                  >
                    सभी साइज़ पर लागू करें
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleWithoutHeaderFooter(false)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    !withoutHeaderFooter
                      ? 'bg-amber-500/20 border-amber-400 text-white ring-1 ring-amber-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="font-black text-xs">📰 डिफ़ॉल्ट हेडर / फुटर (ON)</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">अखबार मास्टहेड व फुटर के साथ सभी प्लान के लिए</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleWithoutHeaderFooter(true)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    withoutHeaderFooter
                      ? 'bg-purple-600/25 border-purple-400 text-white ring-1 ring-purple-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="font-black text-xs">🛡️ विदाउट हेडर / फुटर (OFF — केवल सेफ ज़ोन)</div>
                  <div className="text-[10px] text-purple-200 mt-0.5">
                    केवल PRO व VIP DESK यूज़र्स/एडमिन के कस्टम हेडर-फुटर हेतु
                  </div>
                </button>
              </div>

              {withoutHeaderFooter ? (
                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/40 text-[11px] text-purple-200 space-y-1">
                  <div className="font-black">✓ विदाउट हेडर/फुटर मोड सक्रिय है</div>
                  <p className="text-slate-300">
                    कैनवास मार्किंग पर केवल टेक्स्ट व एलिमेंट सेफ ज़ोन दिखेगा। यह फ्रेम स्टेप 4 में स्वतः केवल <strong>PRO</strong> और <strong>VIP DESK</strong> प्लान पर लागू होगी (BASIC व ADVANCED अनटिक रहेंगे)।
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">डिफ़ॉल्ट अखबारी हेडर शैली</label>
                    <select
                      value={ratioCfg.defaultHeaderStyle}
                      onChange={(e) => updateRatioCfg({ defaultHeaderStyle: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                    >
                      {NEWSPAPER_HEADER_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                    <div className="mt-2">
                      <span className="text-[10px] text-amber-300 font-bold">हेडर ऊँचाई ({ratioCfg.headerHeightPct}%)</span>
                      <input
                        type="range"
                        min={6}
                        max={20}
                        value={ratioCfg.headerHeightPct}
                        onChange={(e) => updateRatioCfg({ headerHeightPct: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">डिफ़ॉल्ट अखबारी फुटर शैली</label>
                    <select
                      value={ratioCfg.defaultFooterStyle}
                      onChange={(e) => updateRatioCfg({ defaultFooterStyle: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                    >
                      {NEWSPAPER_FOOTER_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                    <div className="mt-2">
                      <span className="text-[10px] text-emerald-300 font-bold">फुटर ऊँचाई ({ratioCfg.footerHeightPct}%)</span>
                      <input
                        type="range"
                        min={4}
                        max={12}
                        value={ratioCfg.footerHeightPct}
                        onChange={(e) => updateRatioCfg({ footerHeightPct: Number(e.target.value) })}
                        className="w-full accent-emerald-400"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-300 mb-1">सुविचार / मोटो लाइन (डिफ़ॉल्ट)</label>
                <input
                  type="text"
                  value={suvicharText}
                  onChange={(e) => setSuvicharText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  नोट: RNI नंबर व दिनांक की पोज़िशनिंग अब <strong>स्टेप 3 (टेक्स्ट व कैनवास मार्किंग)</strong> में अंदर की ओर सेट है, और यूज़र स्टूडियो के स्टेप 3 से अपना RNI नंबर स्थायी रूप से सेव कर सकेंगे।
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 text-xs">
              {/* Real-Time Per-Element Font Selectors (Saved as Design Defaults in DB) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-900 border border-amber-500/30">
                <div>
                  <label className="text-[10px] font-bold text-amber-300 block mb-1">हेडिंग फ़ॉन्ट (Headline):</label>
                  <select
                    value={headlineFont}
                    onChange={(e) => setHeadlineFont(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-bold"
                  >
                    {EPAPER_UNICODE_FONT_OPTIONS.map((f) => (
                      <option key={`hl-${f.label}`} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-sky-300 block mb-1">सब-हेडिंग फ़ॉन्ट (Subhead):</label>
                  <select
                    value={subheadlineFont}
                    onChange={(e) => setSubheadlineFont(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-bold"
                  >
                    {EPAPER_UNICODE_FONT_OPTIONS.map((f) => (
                      <option key={`sh-${f.label}`} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-emerald-300 block mb-1">बॉडी फ़ॉन्ट (Body Text):</label>
                  <select
                    value={bodyFont}
                    onChange={(e) => setBodyFont(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-bold"
                  >
                    {EPAPER_UNICODE_FONT_OPTIONS.map((f) => (
                      <option key={`bd-${f.label}`} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block">हेडिंग साइज़ ({ratioCfg.headlineFontSize}px)</label>
                  <input
                    type="range"
                    min={22}
                    max={56}
                    value={ratioCfg.headlineFontSize}
                    onChange={(e) => updateRatioCfg({ headlineFontSize: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block">बॉडी टेक्स्ट ({ratioCfg.bodyFontSize}px)</label>
                  <input
                    type="range"
                    min={12}
                    max={24}
                    value={ratioCfg.bodyFontSize}
                    onChange={(e) => updateRatioCfg({ bodyFontSize: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block">हेडिंग रंग</label>
                  <input
                    type="color"
                    value={ratioCfg.headlineColor}
                    onChange={(e) => updateRatioCfg({ headlineColor: e.target.value })}
                    className="w-full h-7 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-2 pt-3">
                  <input type="checkbox" checked={dropCap} onChange={(e) => setDropCap(e.target.checked)} id="ep-dropcap" />
                  <label htmlFor="ep-dropcap" className="font-bold text-slate-200 cursor-pointer">ड्रॉप कैप</label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-black text-amber-300 flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5" />
                  <span>एलिमेंट मार्किंग ({activeRatio}):</span>
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-bold text-cyan-300 mr-1">फोटो:</span>
                  {[0, 1, 2, 3].map((cnt) => {
                    const activeCount =
                      (ratioCfg.elementMarks.photo1?.enabled ? 1 : 0) +
                      (ratioCfg.elementMarks.photo2?.enabled ? 1 : 0) +
                      (ratioCfg.elementMarks.photo3?.enabled ? 1 : 0);
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          updateMark('photo1', { enabled: cnt >= 1 });
                          updateMark('photo2', { enabled: cnt >= 2 });
                          updateMark('photo3', { enabled: cnt >= 3 });
                          setPhotoLayout(cnt === 0 ? '0_none' : cnt === 1 ? '1_top' : cnt === 2 ? '2_side' : '3_split');
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer border ${
                          activeCount === cnt ? 'bg-cyan-500 text-slate-950 border-cyan-400' : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        {cnt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ratioCfg.elementMarks) as EpaperMarkKey[]).map((key) => {
                  const m = ratioCfg.elementMarks[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedMarkKey(key)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-black cursor-pointer border flex items-center gap-1.5 ${
                        selectedMarkKey === key
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-slate-800'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedMark && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 items-center text-[10.5px]">
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedMark.enabled}
                      onChange={(e) => updateMark(selectedMarkKey, { enabled: e.target.checked })}
                    />
                    <span>सक्रिय</span>
                  </label>
                  <div>
                    <span className="text-slate-400">X: {selectedMark.x}%</span>
                    <input type="range" min={0} max={92} value={selectedMark.x} onChange={(e) => updateMark(selectedMarkKey, { x: Number(e.target.value) })} className="w-full accent-amber-400" />
                  </div>
                  <div>
                    <span className="text-slate-400">Y: {selectedMark.y}%</span>
                    <input type="range" min={0} max={95} value={selectedMark.y} onChange={(e) => updateMark(selectedMarkKey, { y: Number(e.target.value) })} className="w-full accent-amber-400" />
                  </div>
                  <div>
                    <span className="text-slate-400">W: {selectedMark.width}%</span>
                    <input type="range" min={8} max={96} value={selectedMark.width} onChange={(e) => updateMark(selectedMarkKey, { width: Number(e.target.value) })} className="w-full accent-sky-400" />
                  </div>
                  <div>
                    <span className="text-slate-400">H: {selectedMark.height}%</span>
                    <input type="range" min={3} max={65} value={selectedMark.height} onChange={(e) => updateMark(selectedMarkKey, { height: Number(e.target.value) })} className="w-full accent-sky-400" />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">मॉड्यूल / फ्रेम का नाम *</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="उदा. डिज़ाइन 1 / क्लासिक 4:5 मॉड्यूल"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">फ्रेम की विशेषताएं (वैकल्पिक)</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="विशेषताएं लिखें..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-black text-amber-300">डिज़ाइन कैटेगरी (बाएं से दाएं चुनें):</label>
                  <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setIsTestModeTarget(true)}
                      className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition ${
                        isTestModeTarget
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] font-black whitespace-nowrap">🧪 टेस्ट फ्रेम्स</div>
                      <div className="text-[9px] opacity-80 whitespace-nowrap">TEST_FRAMES</div>
                    </button>
                    {EPAPER_FRAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setIsTestModeTarget(false);
                          setCategory(cat.id);
                        }}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition ${
                          !isTestModeTarget && category === cat.id
                            ? 'bg-purple-600 border-purple-400 text-white shadow'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-black whitespace-nowrap">{cat.label}</div>
                        <div className="text-[9px] opacity-80 whitespace-nowrap">{cat.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {isTestModeTarget && (
                  <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-1.5">
                    <label className="block text-[11px] font-black text-amber-300">
                      यह टेस्ट फ्रेम किस कैटेगरी के लिए है (Target Category):
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/40 text-white font-bold text-xs"
                    >
                      {EPAPER_FRAME_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.label}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-300">
                    मेंबरशिप प्लान असाइनमेंट {withoutHeaderFooter ? '(विदाउट हेडर/फुटर: केवल PRO व VIP DESK लॉक्ड)' : '(किन प्लान्स में यह ई-पेपर डिज़ाइन दिखेगी)'}:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'basic', label: 'BASIC' },
                      { id: 'advance', label: 'ADVANCED' },
                      { id: 'professional', label: 'PRO' },
                      { id: 'ultra', label: 'VIP DESK' },
                    ].map((p) => {
                      const isLockedOut = withoutHeaderFooter && (p.id === 'basic' || p.id === 'advance');
                      const active = !isLockedOut && assignedPlanTiers.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isLockedOut}
                          onClick={() => togglePlanTier(p.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-black transition ${
                            isLockedOut
                              ? 'bg-slate-950/40 border-slate-800/50 text-slate-600 cursor-not-allowed opacity-50'
                              : active
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 cursor-pointer'
                              : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300 cursor-pointer'
                          }`}
                        >
                          {active ? '✓ ' : ''}{p.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-amber-300/80">
                    चयनित प्लान्स: {assignedPlanTiers.length > 0 ? assignedPlanTiers.map((t) => t.toUpperCase()).join(', ') : 'कोई नहीं (कम से कम एक प्लान चुनें)'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/30 space-y-2">
                <label className="font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>Google Gemini AI प्रीव्यू (वैकल्पिक):</span>
                </label>
                <textarea
                  rows={2}
                  value={rawScript}
                  onChange={(e) => setRawScript(e.target.value)}
                  placeholder="यहाँ कोई भी रॉ खबर पेस्ट करें..."
                  className="w-full p-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isGeneratingAi}
                    onClick={handleAiTest}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isGeneratingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>AI प्रीव्यू लगाएं</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handlePublishTemplate('TESTING')}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <span>🧪 टेस्ट मोड में सेव करें</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handlePublishTemplate('APPROVED')}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>अप्रूव व फाइनल प्रकाशित करें</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step Footer Navigation */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as any)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              ‹ पिछला
            </button>
            <div className="flex items-center gap-2">
              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1) as any)}
                  className="px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                >
                  अगला ›
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handlePublishTemplate('TESTING')}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-200 border border-amber-400/50 text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    🧪 टेस्ट मोड
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handlePublishTemplate('APPROVED')}
                    className="px-4 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>फाइनल प्रकाशित करें</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
