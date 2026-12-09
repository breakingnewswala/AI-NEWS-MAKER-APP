import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Upload,
  Layers,
  X,
  Check,
  Eye,
  EyeOff,
  Trash2,
  Lock,
  Unlock,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Plus,
  ShieldCheck,
  Crown,
  AlertTriangle,
  Move,
  Maximize2,
  Sliders,
  Image as ImageIcon,
  Type,
  FileCheck,
  RefreshCw,
  Info,
  Calendar,
  BadgeCheck,
  Copy,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
  RotateCw,
  ShieldAlert,
  Film,
  Download,
  MapPin,
  FileText,
  Camera,
  AlertCircle,
  CheckCircle2,
  Play,
  Loader2,
} from 'lucide-react';
import { EPaperFrameDesignerPanel } from './EPaperFrameDesignerPanel';
import {
  DynamicFrameTemplate,
  DynamicAspectRatio,
  DynamicDesignCategory,
  DYNAMIC_FRAME_CATEGORIES,
  VIDEO_FRAME_CATEGORIES,
  DynamicPlanTier,
  DYNAMIC_PLAN_TIERS,
  NormalizedRect,
  PhotoSlotConfig,
  PhotoSlotType,
  TextSlotConfig,
  FrameLayer,
  FrameLayerType,
  HeaderConfig,
  FooterConfig,
  RibbonConfig,
  WatermarkConfig,
  FullStoryCalloutConfig,
  PoweredByConfig,
  DividerLineConfig,
  SafeZoneConfig,
  StatementOptions,
  StatementBackgroundMode,
  FrameMode,
  NewsFrameCategory,
  PHOTO_ALLOWED_ASPECT_RATIOS,
  VIDEO_ALLOWED_ASPECT_RATIOS,
  PhotoLayoutMode,
  PhotoLayoutVariantConfig,
  LocationBadgeMode,
  DateStampStyle,
  WatermarkStyle,
  CalloutVisibilityPolicy,
  CalloutAssetMode,
  PrimaryBackgroundMode,
  VideoWindowAspectRatio,
  HeadlineDisplayMode,
  HeadlineLineCount,
  HeadlineBlockConfig,
  VideoRibbonLayer,
  VideoOverlayAsset,
  VideoFooterPlacement,
  calculateDefaultVideoRect,
} from '../types/dynamicFrame';
import {
  normalizeVideoConfig,
  getAuthoritativeVideoLayers,
  resolveVideoLogoAndLocationRects,
  clampRectToSafeZone,
  wrapBalancedHeadlineLines,
  getInverseVideoCutoutClipPath,
  drawOverlayWithVideoCutout,
} from '../lib/videoFrameLayoutModel';
import {
  saveDynamicFrameToApi,
  requestAiFrameAnalysis,
  AiFrameAnalysisResult,
  getLocalDynamicFrames,
  getDefaultAssetLibrariesFallback,
} from '../lib/dynamicFramesManager';
import { computeCanonicalHeadlineLayout, normalizeHeadlineText } from '../lib/canonicalLayoutEngine';
import { drawThemeFooterBar } from '../lib/CanvasExporter';
import { BUILTIN_RIBBONS } from '../lib/ribbonPresets';
import { STATEMENT_BACKGROUND_PRESETS } from '../lib/statementBackgroundPresets';
import { getAuthToken, ensureAuthToken, isTokenExpired, reauthenticateAdmin } from '../lib/apiConfig';
import { toSafeSvgDataUrl, calculateDynamicLocationMetrics, formatCleanLocationText } from '../lib/locationUtils';

/**
 * Robust image loader that avoids setting crossOrigin on data: and blob: URLs
 * to eliminate CORS/security failures in modern web engines.
 */
function loadImageSafe(src: string): Promise<HTMLImageElement> {
  const effectiveSrc = toSafeSvgDataUrl(src) || src;
  return new Promise((resolve, reject) => {
    if (!effectiveSrc) return reject(new Error('Empty src'));
    const img = new Image();
    if (!effectiveSrc.startsWith('data:') && !effectiveSrc.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => {
      // If external image fails with CORS, route through /api/proxy-image to guarantee clean canvas without tainting
      if (effectiveSrc.startsWith('http://') || effectiveSrc.startsWith('https://')) {
        const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(effectiveSrc)}`;
        const proxyImg = new Image();
        proxyImg.crossOrigin = 'anonymous';
        proxyImg.onload = () => resolve(proxyImg);
        proxyImg.onerror = () => reject(new Error(`Failed to load image via proxy: ${effectiveSrc.substring(0, 50)}`));
        proxyImg.src = proxyUrl;
      } else {
        reject(new Error(`Failed to load image: ${effectiveSrc.substring(0, 50)}`));
      }
    };
    img.src = effectiveSrc;
  });
}

/**
 * Removes baked-in fake checkerboard pattern from photo area if present in uploaded frame PNG
 */
function removeFakeCheckerboardFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  photoRect: { x: number; y: number; width: number; height: number }
) {
  try {
    const rx = Math.max(0, Math.floor((photoRect.x / 100) * width));
    const ry = Math.max(0, Math.floor((photoRect.y / 100) * height));
    const rw = Math.min(width - rx, Math.ceil((photoRect.width / 100) * width));
    const rh = Math.min(height - ry, Math.ceil((photoRect.height / 100) * height));

    if (rw <= 0 || rh <= 0) return;

    const imgData = ctx.getImageData(rx, ry, rw, rh);
    const data = imgData.data;
    let checkerboardCount = 0;
    const totalPixels = rw * rh;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a > 200) {
        const isWhite = r >= 240 && g >= 240 && b >= 240;
        const isGrey = r >= 180 && r <= 230 && Math.abs(r - g) <= 5 && Math.abs(g - b) <= 5;
        if (isWhite || isGrey) {
          checkerboardCount++;
        }
      }
    }

    if (checkerboardCount / totalPixels > 0.6) {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const isWhite = r >= 240 && g >= 240 && b >= 240;
        const isGrey = r >= 180 && r <= 230 && Math.abs(r - g) <= 5 && Math.abs(g - b) <= 5;
        if (isWhite || isGrey) {
          data[i + 3] = 0;
        }
      }
      ctx.putImageData(imgData, rx, ry);
    }
  } catch (err) {
    console.warn('Checkerboard scan error:', err);
  }
}

export const HIGHLIGHT_COLOR_PRESETS = [
  { color: '#FFE600', value: '#FFE600', label: 'पीला (Default)', bg: 'bg-[#FFE600]', text: 'text-neutral-900' },
  { color: '#EF4444', value: '#EF4444', label: 'लाल (Red)', bg: 'bg-red-500', text: 'text-white' },
  { color: '#FFFFFF', value: '#FFFFFF', label: 'सफ़ेद (White)', bg: 'bg-white', text: 'text-neutral-900' },
  { color: '#06B6D4', value: '#06B6D4', label: 'आसमानी (Cyan)', bg: 'bg-cyan-500', text: 'text-white' },
  { color: '#84CC16', value: '#84CC16', label: 'हरा (Lime)', bg: 'bg-lime-500', text: 'text-neutral-900' },
  { color: '#F97316', value: '#F97316', label: 'नारंगी (Orange)', bg: 'bg-orange-500', text: 'text-white' },
  { color: '#A855F7', value: '#A855F7', label: 'बैंगनी (Purple)', bg: 'bg-purple-500', text: 'text-white' },
  { color: '#EC4899', value: '#EC4899', label: 'गुलाबी (Pink)', bg: 'bg-pink-500', text: 'text-white' },
  { color: '#10B981', value: '#10B981', label: 'पन्ना (Emerald)', bg: 'bg-emerald-500', text: 'text-white' },
];

interface DynamicFrameGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFramePublished?: (frame: DynamicFrameTemplate) => void;
  onSaveSuccess?: () => void;
  initialFrame?: DynamicFrameTemplate | null;
  initialEpaperTemplate?: any | null;
  initialMode?: FrameMode;
  initialAspectRatio?: DynamicAspectRatio;
  initialFrameType?: 'standard' | 'story' | 'statement';
  initialNewsFrameCategory?: NewsFrameCategory;
  currentUser?: any;
  inline?: boolean;
  lockMode?: boolean;
}

// Revised 8-Step Wizard Order
type WizardStage =
  | 'upload_aspect'
  | 'ai_analysis'
  | 'ribbon_header_footer'
  | 'canvas_marking'
  | 'photo_slots_layout'
  | 'text_quote_config'
  | 'dual_live_preview'
  | 'plan_publish';

export function getDefaultLayoutVariants(aspectRatio: DynamicAspectRatio): PhotoLayoutVariantConfig[] {
  const isStory = aspectRatio === '9:16';
  const maxHeight = isStory ? 75 : 62;
  const halfHeight = (maxHeight - 1) / 2;

  return [
    {
      id: 'var_single',
      mode: 'single',
      label: 'सिंगल फोटो (1 Photo Full)',
      enabled: true,
      slots: [
        {
          id: 'slot_photo_1',
          name: 'मुख्य फोटो (Main Photo)',
          slotType: 'normal',
          rect: { x: 0, y: 0, width: 100, height: maxHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ],
    },
    {
      id: 'var_dual_50_50',
      mode: 'dual_50_50',
      label: 'ड्यूल 50:50 स्प्लिट (Side-by-Side)',
      enabled: true,
      slots: [
        {
          id: 'slot_photo_1',
          name: 'बायाँ फोटो (Left Photo)',
          slotType: 'normal',
          rect: { x: 0, y: 0, width: 49.5, height: maxHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_2',
          name: 'दायाँ फोटो (Right Photo)',
          slotType: 'normal',
          rect: { x: 50.5, y: 0, width: 49.5, height: maxHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ],
    },
    {
      id: 'var_dual_vertical',
      mode: 'dual_vertical',
      label: 'ड्यूल वर्टिकल (Top / Bottom)',
      enabled: true,
      slots: [
        {
          id: 'slot_photo_1',
          name: 'ऊपरी फोटो (Top Photo)',
          slotType: 'normal',
          rect: { x: 0, y: 0, width: 100, height: halfHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_2',
          name: 'निचला फोटो (Bottom Photo)',
          slotType: 'normal',
          rect: { x: 0, y: halfHeight + 1, width: 100, height: halfHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ],
    },
    {
      id: 'var_triple',
      mode: 'triple',
      label: 'ट्रिपल फोटो (1 Large + 2 Small)',
      enabled: true,
      slots: [
        {
          id: 'slot_photo_1',
          name: 'बड़ा फोटो (Left Main)',
          slotType: 'normal',
          rect: { x: 0, y: 0, width: 59.5, height: maxHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_2',
          name: 'छोटा फोटो 1 (Top Right)',
          slotType: 'normal',
          rect: { x: 60.5, y: 0, width: 39.5, height: halfHeight },
          required: false,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_3',
          name: 'छोटा फोटो 2 (Bottom Right)',
          slotType: 'normal',
          rect: { x: 60.5, y: halfHeight + 1, width: 39.5, height: halfHeight },
          required: false,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ],
    },
    {
      id: 'var_quad',
      mode: 'quad',
      label: 'फोर फोटो (2×2 Grid)',
      enabled: true,
      slots: [
        {
          id: 'slot_photo_1',
          name: 'फोटो 1 (Top Left)',
          slotType: 'normal',
          rect: { x: 0, y: 0, width: 49.5, height: halfHeight },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_2',
          name: 'फोटो 2 (Top Right)',
          slotType: 'normal',
          rect: { x: 50.5, y: 0, width: 49.5, height: halfHeight },
          required: false,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_3',
          name: 'फोटो 3 (Bottom Left)',
          slotType: 'normal',
          rect: { x: 0, y: halfHeight + 1, width: 49.5, height: halfHeight },
          required: false,
          cropMode: 'cover',
          bgRemoval: false,
        },
        {
          id: 'slot_photo_4',
          name: 'फोटो 4 (Bottom Right)',
          slotType: 'normal',
          rect: { x: 50.5, y: halfHeight + 1, width: 49.5, height: halfHeight },
          required: false,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ],
    },
  ];
}

export const DynamicFrameGeneratorModal: React.FC<DynamicFrameGeneratorModalProps> = ({
  isOpen,
  onClose,
  onFramePublished,
  onSaveSuccess,
  initialFrame,
  initialEpaperTemplate = null,
  initialMode = 'photo',
  initialAspectRatio,
  initialFrameType = 'standard',
  initialNewsFrameCategory,
  currentUser,
  inline = false,
  lockMode = false,
}) => {
  // Mobile Screen Detection
  const [isMobileScreen, setIsMobileScreen] = useState(false);
  useEffect(() => {
    const checkWidth = () => {
      setIsMobileScreen(typeof window !== 'undefined' && window.innerWidth < 768);
    };
    checkWidth();
    window.addEventListener('resize', checkWidth);

    const handleAuthSuccess = () => {
      setAnalysisStatusText((prev) => {
        if (prev && prev.startsWith('❌') && (prev.includes('401') || prev.includes('प्रमाणीकरण'))) {
          return null;
        }
        return prev;
      });
    };
    window.addEventListener('ai_news_admin_auth_success', handleAuthSuccess);

    return () => {
      window.removeEventListener('resize', checkWidth);
      window.removeEventListener('ai_news_admin_auth_success', handleAuthSuccess);
    };
  }, []);

  // Wizard Stage: Open directly at canvas_marking if editing existing frame
  const [currentStage, setCurrentStage] = useState<WizardStage>(initialFrame ? 'canvas_marking' : 'upload_aspect');

  // Generator Mode: Photo vs Video vs E-Paper
  const [generatorMode, setGeneratorMode] = useState<FrameMode>(
    initialFrame?.frameMode || initialMode || 'photo'
  );
  useEffect(() => {
    if ((lockMode || inline) && initialMode) {
      setGeneratorMode(initialMode);
    }
  }, [lockMode, inline, initialMode]);

  // Stage 1: Dual Upload & Ratio Selection
  const [sampleImage, setSampleImage] = useState<string>(initialFrame?.sampleReferenceUrl || '');
  const [sampleFileName, setSampleFileName] = useState<string>('');

  const [primaryBackgroundAsset, setPrimaryBackgroundAsset] = useState<string>(
    initialFrame?.primaryBackgroundAsset || ''
  );
  const [primaryBackgroundMode, setPrimaryBackgroundMode] = useState<PrimaryBackgroundMode>('image');
  const [primaryBackgroundHex, setPrimaryBackgroundHex] = useState<string>(
    initialFrame?.primaryBackgroundHex || '#0B1329'
  );
  const [primaryBgFileName, setPrimaryBgFileName] = useState<string>('');
  const [primaryBgDimensions, setPrimaryBgDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isPngTransparent, setIsPngTransparent] = useState<boolean | null>(null);


  // Typography Configuration (Part 4, Req 8)
  const [typographyFontFamily, setTypographyFontFamily] = useState<string>(
    initialFrame?.typographyConfig?.primaryFontFamily || 'Noto Sans Devanagari'
  );
  const [typographyFontSize, setTypographyFontSize] = useState<number>(
    initialFrame?.typographyConfig?.primaryFontSize || 70
  );
  const [typographyFontWeight, setTypographyFontWeight] = useState<string>(
    initialFrame?.typographyConfig?.fontWeight || 'bold'
  );

  // Video Pro Extended Configurations
  const [videoTargetMode, setVideoTargetMode] = useState<'quick_video' | 'studio_mode'>(
    initialFrame?.videoTargetMode || 'quick_video'
  );
  const [isExportingTestVideo, setIsExportingTestVideo] = useState<boolean>(false);
  const [videoDisplayMode, setVideoDisplayMode] = useState<'fit' | 'crop'>(
    initialFrame?.videoConfig?.displayMode || 'fit'
  );
  const [videoWindowRatio, setVideoWindowRatio] = useState<VideoWindowAspectRatio>(
    initialFrame?.videoConfig?.videoWindowAspectRatio ||
      (initialFrame?.aspectRatio === '9:16' ? '9:16' : initialFrame?.aspectRatio === '4:5' ? '16:9' : '16:9')
  );
  const [videoFooterPosition, setVideoFooterPosition] = useState<VideoFooterPlacement>(
    initialFrame?.videoConfig?.footerPosition || 'bottom'
  );
  const [footerRect, setFooterRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.footerRect || { x: 0, y: 94.6, width: 100, height: 5.4 }
  );
  const [headlineMode, setHeadlineMode] = useState<HeadlineDisplayMode>(
    initialFrame?.videoConfig?.headlineMode || 'single'
  );
  const [headlineLineCount, setHeadlineLineCount] = useState<HeadlineLineCount>(
    initialFrame?.videoConfig?.headlineLineCount || 3
  );
  const [videoHeadlineRect, setVideoHeadlineRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.headlineRect || initialFrame?.textSlots?.[0]?.rect || { x: 7, y: 63, width: 86, height: 27 }
  );
  const [headlineBlocks, setHeadlineBlocks] = useState<HeadlineBlockConfig[]>(
    initialFrame?.videoConfig?.headlineBlocks || []
  );
  const [videoRibbonLayers, setVideoRibbonLayers] = useState<VideoRibbonLayer[]>(
    initialFrame?.videoConfig?.ribbonLayers || []
  );
  const [videoOverlayAssets, setVideoOverlayAssets] = useState<VideoOverlayAsset[]>(
    initialFrame?.videoConfig?.overlayAssets || []
  );
  const [videoAspectLock, setVideoAspectLock] = useState<boolean>(true);
  const [videoFocalPreset, setVideoFocalPreset] = useState<'center' | 'top' | 'bottom'>('center');
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [isVideoMuted, setIsVideoMuted] = useState<boolean>(true);
  const [videoLogoType, setVideoLogoType] = useState<'png' | 'gif'>(
    initialFrame?.videoConfig?.logoType || 'png'
  );
  const [videoLogoUrl, setVideoLogoUrl] = useState<string>(
    initialFrame?.videoConfig?.logoUrl || ''
  );
  const [videoLogoScalePct, setVideoLogoScalePct] = useState<number>(
    initialFrame?.videoConfig?.logoScalePct || 100
  );
  const [videoLogoOpacity, setVideoLogoOpacity] = useState<number>(
    initialFrame?.videoConfig?.logoOpacity ?? 1
  );
  const [videoLogoRotation, setVideoLogoRotation] = useState<number>(
    initialFrame?.videoConfig?.logoRotation || 0
  );
  const [videoLogoRect, setVideoLogoRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.logoRect || { x: 5, y: 3.5, width: 16, height: 6 }
  );
  const [allowLogoPositionSwitch, setAllowLogoPositionSwitch] = useState<boolean>(
    Boolean(initialFrame?.headerConfig?.allowLogoPositionSwitch ?? initialFrame?.videoConfig?.allowLogoPositionSwitch ?? (initialFrame as any)?.allowLogoPositionSwitch)
  );
  const [isStep7LogoSwapped, setIsStep7LogoSwapped] = useState<boolean>(false);
  const [videoLocationBadgeUrl, setVideoLocationBadgeUrl] = useState<string>(
    initialFrame?.videoConfig?.locationBadgeUrl || ''
  );
  const [videoLocationBadgeStyle, setVideoLocationBadgeStyle] = useState<'pill' | 'box' | '3slice'>(
    initialFrame?.videoConfig?.locationBadgeStyle || 'pill'
  );
  const [videoLocationRect, setVideoLocationRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.locationRect || initialFrame?.videoConfig?.locationBadgeRect || { x: 5, y: 13.5, width: 28, height: 4.5 }
  );
  const [videoDateVisible, setVideoDateVisible] = useState<boolean>(
    Boolean(initialFrame?.videoConfig?.dateVisible)
  );
  const [videoDateRect, setVideoDateRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.dateRect || { x: 2, y: 35, width: 4, height: 26 }
  );
  const [videoDateRotation, setVideoDateRotation] = useState<number>(
    initialFrame?.videoConfig?.dateRotation ?? 270
  );
  const [videoWatermarkTextEnabled, setVideoWatermarkTextEnabled] = useState<boolean>(
    Boolean(initialFrame?.videoConfig?.watermarkTextEnabled)
  );
  const [videoWatermarkText, setVideoWatermarkText] = useState<string>(
    initialFrame?.videoConfig?.watermarkText || 'AI NEWS MAKER'
  );
  const [videoWatermarkLogoEnabled, setVideoWatermarkLogoEnabled] = useState<boolean>(
    Boolean(initialFrame?.videoConfig?.watermarkLogoEnabled)
  );
  const [videoWatermarkLogoUrl, setVideoWatermarkLogoUrl] = useState<string>(
    initialFrame?.videoConfig?.watermarkLogoUrl || ''
  );
  const [videoWatermarkUserAllowed, setVideoWatermarkUserAllowed] = useState<boolean>(
    initialFrame?.videoConfig?.watermarkUserAllowed !== false
  );
  const [videoWatermarkRect, setVideoWatermarkRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.watermarkRect || { x: 32, y: 66, width: 36, height: 10 }
  );
  const [videoRect, setVideoRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.videoRect ||
      calculateDefaultVideoRect(
        initialFrame?.aspectRatio || '9:16',
        initialFrame?.videoConfig?.videoWindowAspectRatio || (initialFrame?.aspectRatio === '9:16' ? '9:16' : '16:9'),
        'center'
      )
  );

  // Sample Media for Dual Live Preview (Req 6 & 18)
  const [samplePhotoPreview, setSamplePhotoPreview] = useState<string>(initialFrame?.samplePhotoUrl || '');
  const [samplePackageBgUrl, setSamplePackageBgUrl] = useState<string>((initialFrame as any)?.packageBgPhoto || '');
  const [sampleVideoPreview, setSampleVideoPreview] = useState<string>(initialFrame?.sampleVideoUrl || '');

  // Pre-designed Callout PNG (Req 9 & 11)
  const [manualCalloutAssetUrl, setManualCalloutAssetUrl] = useState<string>(
    initialFrame?.calloutAssetUrl || initialFrame?.fullStoryCalloutConfig?.manualCalloutAsset || ''
  );

  // Central Approved Built-in Fallbacks for Location Badge & Story Callout
  const FALLBACK_LOCATION_BADGES = [
  {
    "id": "loc_style_classic_ribbon_pin",
    "name": "Classic Ribbon Pin (क्लासिक रिबन पिन)",
    "type": "location_badge",
    "category": "ribbon",
    "styleKey": "classic_ribbon",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><defs><linearGradient id='crpGrad' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0%' stop-color='%23DC2626'/><stop offset='70%' stop-color='%23B91C1C'/><stop offset='100%' stop-color='%23991B1B'/></linearGradient></defs><rect x='3' y='4' width='354' height='64' rx='12' fill='url(%23crpGrad)' stroke='%23FACC15' stroke-width='2.5'/><path d='M34 12 C23.5 12 16 19.5 16 29.5 C16 42 34 60 34 60 C34 60 52 42 52 29.5 C52 19.5 44.5 12 34 12 Z' fill='%23FACC15' stroke='%237F1D1D' stroke-width='1.5'/><circle cx='34' cy='28.5' r='6.2' fill='%23991B1B'/><line x1='60' y1='14' x2='60' y2='58' stroke='%23FACC15' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_glassmorphism_pill",
    "name": "Glassmorphism Pill (ग्लासमॉर्फिज्म पिल)",
    "type": "location_badge",
    "category": "modern",
    "styleKey": "glass_pill",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='4' width='354' height='64' rx='32' fill='%230F172A' fill-opacity='0.94' stroke='%2306B6D4' stroke-width='2.5'/><path d='M35 12.5 C24.8 12.5 17.5 19.8 17.5 29.5 C17.5 41.8 35 59.5 35 59.5 C35 59.5 52.5 41.8 52.5 29.5 C52.5 19.8 45.2 12.5 35 12.5 Z' fill='%2306B6D4' stroke='%23ECFEFF' stroke-width='1.2'/><circle cx='35' cy='28.5' r='6' fill='%230F172A'/><line x1='60' y1='16' x2='60' y2='56' stroke='%2306B6D4' stroke-width='1.5' stroke-dasharray='3 3'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#38BDF8",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.055,
      "centerMinPct": 0.765
    }
  },
  {
    "id": "loc_style_3d_bevel_plate",
    "name": "3D Bevel Plate (3D बेवेल प्लेट)",
    "type": "location_badge",
    "category": "3d",
    "styleKey": "3d_bevel",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><defs><linearGradient id='bevelGrad' x1='0%' y1='0%' x2='0%' y2='100%'><stop offset='0%' stop-color='%23334155'/><stop offset='50%' stop-color='%231E293B'/><stop offset='100%' stop-color='%230F172A'/></linearGradient></defs><rect x='3' y='4' width='354' height='64' rx='10' fill='url(%23bevelGrad)' stroke='%2364748B' stroke-width='3'/><path d='M34 12.5 C24 12.5 16.5 19.8 16.5 29.5 C16.5 41.8 34 59.5 34 59.5 C34 59.5 51.5 41.8 51.5 29.5 C51.5 19.8 44 12.5 34 12.5 Z' fill='%23EF4444' stroke='%23F8FAFC' stroke-width='1.8'/><circle cx='34' cy='28.5' r='6' fill='%23FFFFFF'/><line x1='60' y1='14' x2='60' y2='58' stroke='%23F59E0B' stroke-width='2.5'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_minimal_tag",
    "name": "Minimal Tag (मिनिमल टैग)",
    "type": "location_badge",
    "category": "minimal",
    "styleKey": "minimal_tag",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='5' width='354' height='62' rx='8' fill='%230B0F19' fill-opacity='0.96' stroke='%23E2E8F0' stroke-width='2'/><path d='M33 13 C23.2 13 16 20 16 29.5 C16 41.5 33 59 33 59 C33 59 50 41.5 50 29.5 C50 20 42.8 13 33 13 Z' fill='%23FFFFFF' stroke='%23EF4444' stroke-width='1.5'/><circle cx='33' cy='28.5' r='5.8' fill='%23EF4444'/><line x1='57' y1='16' x2='57' y2='56' stroke='%23475569' stroke-width='1.5'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 20,
      "y": 15,
      "width": 76,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.17,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.785
    }
  },
  {
    "id": "loc_style_gradient_flare",
    "name": "Gradient Flare (ग्रेडिएंट फ्लेयर)",
    "type": "location_badge",
    "category": "vibrant",
    "styleKey": "gradient_flare",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><defs><linearGradient id='flareGrad' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0%' stop-color='%23EA580C'/><stop offset='50%' stop-color='%23DC2626'/><stop offset='100%' stop-color='%237F1D1D'/></linearGradient></defs><rect x='3' y='4' width='354' height='64' rx='16' fill='url(%23flareGrad)' stroke='%23FED7AA' stroke-width='2'/><path d='M34 12.5 C24 12.5 16.5 19.8 16.5 29.5 C16.5 41.8 34 59.5 34 59.5 C34 59.5 51.5 41.8 51.5 29.5 C51.5 19.8 44 12.5 34 12.5 Z' fill='%23FFF7ED' stroke='%239A3412' stroke-width='1.4'/><circle cx='34' cy='28.5' r='6' fill='%23EA580C'/><line x1='60' y1='14' x2='60' y2='58' stroke='%23FED7AA' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_dark_neon_outline",
    "name": "Dark Neon Outline (डार्क नियॉन आउटलाइन)",
    "type": "location_badge",
    "category": "neon",
    "styleKey": "dark_neon",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='4' width='354' height='64' rx='14' fill='%23050811' fill-opacity='0.96' stroke='%2322D3EE' stroke-width='3'/><path d='M33.5 12.5 C23.5 12.5 16 19.8 16 29.5 C16 41.8 33.5 59.5 33.5 59.5 C33.5 59.5 51 41.8 51 29.5 C51 19.8 43.5 12.5 33.5 12.5 Z' fill='%2322D3EE' stroke='%23ECFEFF' stroke-width='1.2'/><circle cx='33.5' cy='28.5' r='5.8' fill='%23050811'/><line x1='58' y1='14' x2='58' y2='58' stroke='%2322D3EE' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#22D3EE",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.175,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.78
    }
  },
  {
    "id": "loc_style_dual_tone_split",
    "name": "Dual Tone Split (ड्यूअल टोन स्प्लिट)",
    "type": "location_badge",
    "category": "dualtone",
    "styleKey": "dual_tone",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='4' width='354' height='64' rx='12' fill='%231E3A8A' stroke='%23FACC15' stroke-width='2'/><path d='M3 16 C3 9.4 8.4 4 15 4 L64 4 L52 68 L15 68 C8.4 68 3 62.6 3 56 Z' fill='%23DC2626'/><path d='M31 12.5 C21.5 12.5 14 19.8 14 29.5 C14 41.8 31 59.5 31 59.5 C31 59.5 48 41.8 48 29.5 C48 19.8 40.5 12.5 31 12.5 Z' fill='%23FACC15' stroke='%237F1D1D' stroke-width='1.2'/><circle cx='31' cy='28.5' r='5.8' fill='%23DC2626'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_vintage_stamp",
    "name": "Vintage Stamp (विंटेज स्टैम्प)",
    "type": "location_badge",
    "category": "vintage",
    "styleKey": "vintage_stamp",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='4' y='5' width='352' height='62' rx='6' fill='%23450A0A' stroke='%23FBBF24' stroke-width='2' stroke-dasharray='6 3'/><rect x='10' y='11' width='340' height='50' rx='4' fill='none' stroke='%23FBBF24' stroke-width='1'/><path d='M34.5 13 C25 13 18 20 18 29.5 C18 41.2 34.5 58 34.5 58 C34.5 58 51 41.2 51 29.5 C51 20 44 13 34.5 13 Z' fill='%23FBBF24' stroke='%23450A0A' stroke-width='1.2'/><circle cx='34.5' cy='28.5' r='5.8' fill='%23450A0A'/><line x1='60' y1='14' x2='60' y2='58' stroke='%23FBBF24' stroke-width='1.5'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FDE68A",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_modern_floating_capsule",
    "name": "Modern Floating Capsule (मॉडर्न फ्लोटिंग कैप्सूल)",
    "type": "location_badge",
    "category": "modern",
    "styleKey": "floating_capsule",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='4' width='354' height='64' rx='32' fill='%23111827' stroke='%2310B981' stroke-width='2.5'/><path d='M35 12.5 C24.8 12.5 17.5 19.8 17.5 29.5 C17.5 41.8 35 59.5 35 59.5 C35 59.5 52.5 41.8 52.5 29.5 C52.5 19.8 45.2 12.5 35 12.5 Z' fill='%2310B981' stroke='%23FFFFFF' stroke-width='1.2'/><circle cx='35' cy='28.5' r='5.8' fill='%23111827'/><line x1='60' y1='16' x2='60' y2='56' stroke='%2310B981' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.055,
      "centerMinPct": 0.765
    }
  },
  {
    "id": "loc_style_metallic_badge",
    "name": "Metallic Badge (मेटैलिक बैज)",
    "type": "location_badge",
    "category": "metallic",
    "styleKey": "metallic_badge",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><defs><linearGradient id='metalGrad' x1='0%' y1='0%' x2='100%' y2='100%'><stop offset='0%' stop-color='%23CBD5E1'/><stop offset='50%' stop-color='%2394A3B8'/><stop offset='100%' stop-color='%2364748B'/></linearGradient></defs><rect x='3' y='4' width='354' height='64' rx='10' fill='url(%23metalGrad)' stroke='%23F1F5F9' stroke-width='2.5'/><path d='M34 12.5 C24 12.5 16.5 19.8 16.5 29.5 C16.5 41.8 34 59.5 34 59.5 C34 59.5 51.5 41.8 51.5 29.5 C51.5 19.8 44 12.5 34 12.5 Z' fill='%23DC2626' stroke='%230F172A' stroke-width='1.6'/><circle cx='34' cy='28.5' r='5.8' fill='%23FFFFFF'/><line x1='60' y1='14' x2='60' y2='58' stroke='%230F172A' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#0F172A",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.775
    }
  },
  {
    "id": "loc_style_compact_chip",
    "name": "Compact Chip (कॉम्पैक्ट चिप)",
    "type": "location_badge",
    "category": "compact",
    "styleKey": "compact_chip",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='6' width='354' height='60' rx='6' fill='%2318181B' stroke='%23FFFFFF' stroke-width='2.5'/><path d='M33 13.5 C23.2 13.5 16 20.5 16 29.8 C16 41.5 33 58.5 33 58.5 C33 58.5 50 41.5 50 29.8 C50 20.5 42.8 13.5 33 13.5 Z' fill='%23EF4444' stroke='%23FFFFFF' stroke-width='1.5'/><circle cx='33' cy='29' r='5.6' fill='%23FFFFFF'/><line x1='57' y1='14' x2='57' y2='58' stroke='%23FFFFFF' stroke-width='1.5' stroke-opacity='0.65'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 20,
      "y": 15,
      "width": 76,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FFFFFF",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.17,
      "rightWidthPct": 0.045,
      "centerMinPct": 0.785
    }
  },
  {
    "id": "loc_style_elegant_outline_pill",
    "name": "Elegant Outline Pill (एलिगेंट आउटलाइन पिल)",
    "type": "location_badge",
    "category": "elegant",
    "styleKey": "elegant_pill",
    "url": "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='72' viewBox='0 0 360 72'><rect x='3' y='4' width='354' height='64' rx='32' fill='%23172554' stroke='%23EAB308' stroke-width='2.5'/><path d='M35 12.5 C24.8 12.5 17.5 19.8 17.5 29.5 C17.5 41.8 35 59.5 35 59.5 C35 59.5 52.5 41.8 52.5 29.5 C52.5 19.8 45.2 12.5 35 12.5 Z' fill='%23EAB308' stroke='%23FEF08A' stroke-width='1.2'/><circle cx='35' cy='28.5' r='5.8' fill='%23172554'/><line x1='60' y1='16' x2='60' y2='56' stroke='%23EAB308' stroke-width='2'/></svg>",
    "enabled": true,
    "textRegion": {
      "x": 22,
      "y": 15,
      "width": 74,
      "height": 70
    },
    "typographyConfig": {
      "fontFamily": "Mukta",
      "fontSize": 48,
      "fontWeight": "bold",
      "textColor": "#FEF08A",
      "textAlign": "center"
    },
    "sliceConfig": {
      "leftWidthPct": 0.18,
      "rightWidthPct": 0.055,
      "centerMinPct": 0.765
    }
  }
];

  const FALLBACK_CALLOUTS = [
    {
      id: 'callout_bully_forward_story',
      name: 'पूरी खबर का विवरण कॉलआउट (Full Story Callout)',
      category: 'general',
      type: 'callout_png',
      url: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='480' height='72' viewBox='0 0 480 72'><defs><linearGradient id='bgGrad' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0%' stop-color='%23DC2626'/><stop offset='60%' stop-color='%23991B1B'/><stop offset='100%' stop-color='%231E293B'/></linearGradient></defs><rect x='2' y='4' width='476' height='64' rx='32' fill='url(%23bgGrad)' stroke='%23FACC15' stroke-width='3'/><rect x='27' y='21' width='22' height='30' rx='3.5' fill='none' stroke='%23FACC15' stroke-width='2.6'/><line x1='32' y1='29' x2='44' y2='29' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><line x1='32' y1='36' x2='44' y2='36' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><line x1='32' y1='43' x2='40' y2='43' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><text x='64' y='44' font-family='Arial, sans-serif' font-weight='900' font-size='20' fill='%23FFFFFF'>पूरी खबर का विवरण डिस्क्रिप्शन में पढ़ें</text><circle cx='440' cy='36' r='15' fill='%23FACC15'/><path d='M433 36 H445 M440 30 L446 36 L440 42' stroke='%231E293B' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round' fill='none'/></svg>",
      assetUrl: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='480' height='72' viewBox='0 0 480 72'><defs><linearGradient id='bgGrad' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0%' stop-color='%23DC2626'/><stop offset='60%' stop-color='%23991B1B'/><stop offset='100%' stop-color='%231E293B'/></linearGradient></defs><rect x='2' y='4' width='476' height='64' rx='32' fill='url(%23bgGrad)' stroke='%23FACC15' stroke-width='3'/><rect x='27' y='21' width='22' height='30' rx='3.5' fill='none' stroke='%23FACC15' stroke-width='2.6'/><line x1='32' y1='29' x2='44' y2='29' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><line x1='32' y1='36' x2='44' y2='36' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><line x1='32' y1='43' x2='40' y2='43' stroke='%23FACC15' stroke-width='2.4' stroke-linecap='round'/><text x='64' y='44' font-family='Arial, sans-serif' font-weight='900' font-size='20' fill='%23FFFFFF'>पूरी खबर का विवरण डिस्क्रिप्शन में पढ़ें</text><circle cx='440' cy='36' r='15' fill='%23FACC15'/><path d='M433 36 H445 M440 30 L446 36 L440 42' stroke='%231E293B' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round' fill='none'/></svg>",
      enabled: true,
    },
  ];

  // Central Asset Libraries for Location Badge & Story Callout (Part 1 & 2: Expandable List UI)
  const [locationBadgeLibrary, setLocationBadgeLibrary] = useState<any[]>(FALLBACK_LOCATION_BADGES);
  const [calloutLibrary, setCalloutLibrary] = useState<any[]>(FALLBACK_CALLOUTS);
  const [suvicharCalloutLibrary, setSuvicharCalloutLibrary] = useState<any[]>(() =>
    getDefaultAssetLibrariesFallback('suvichar_callout').map((it) => ({
      ...it,
      url: it.url || (it as any).assetUrl || '',
      assetUrl: (it as any).assetUrl || it.url || '',
    }))
  );
  const [customFootersLibrary, setCustomFootersLibrary] = useState<any[]>([]);
  const [footerMode, setFooterMode] = useState<'branding' | 'custom_footer' | 'png_footer'>(
    initialFrame?.footerMode ||
    initialFrame?.footerConfig?.footerMode ||
    (initialFrame?.customFooterPngUrl || initialFrame?.footerConfig?.customFooterPngUrl ? 'png_footer' : initialFrame?.customFooterId ? 'custom_footer' : 'branding')
  );
  const [pngFooterUrl, setPngFooterUrl] = useState<string>(
    initialFrame?.customFooterPngUrl || initialFrame?.footerConfig?.customFooterPngUrl || ''
  );
  const [selectedCustomFooterId, setSelectedCustomFooterId] = useState<string>(
    initialFrame?.customFooterId || ''
  );
  const [testDownloadFormat, setTestDownloadFormat] = useState<'jpg' | 'png'>('jpg');
  const [testVersionMode, setTestVersionMode] = useState<'v1' | 'v2'>('v1');
  const [isCalloutListExpanded, setIsCalloutListExpanded] = useState<boolean>(true);
  const [isLocationBadgeListExpanded, setIsLocationBadgeListExpanded] = useState<boolean>(true);

  useEffect(() => {
    // Fetch central approved asset libraries with robust alias matching (Public endpoint to prevent perimeter 401)
    fetch('/api/asset-libraries')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.items)) {
          // Strictly separate Location Badges from Story Callouts (Part 2)
          const badges = d.items.filter((it: any) =>
            it.type === 'location_badge' || it.category === 'location_badge'
          ).map((it: any) => ({
            ...it,
            url: it.url || it.assetUrl || '',
            assetUrl: it.assetUrl || it.url || '',
          }));

          const callouts = d.items.filter((it: any) =>
            it.type === 'callout_png' ||
            it.category === 'callout_png' ||
            it.type === 'callout' ||
            it.type === 'story_callout' ||
            it.type === 'full_story' ||
            it.type === 'description_callout'
          ).map((it: any) => ({
            ...it,
            url: it.url || it.assetUrl || '',
            assetUrl: it.assetUrl || it.url || '',
          }));

          const suvicharCallouts = d.items.filter((it: any) =>
            it.type === 'suvichar_callout' ||
            it.category === 'suvichar_callout'
          ).map((it: any) => ({
            ...it,
            url: it.url || it.assetUrl || '',
            assetUrl: it.assetUrl || it.url || '',
          }));

          const footers = d.items.filter((it: any) =>
            it.type === 'custom_footer'
          );
          if (footers.length > 0) setCustomFootersLibrary(footers);

          if (badges.length > 0) setLocationBadgeLibrary(badges);
          if (callouts.length > 0) setCalloutLibrary(callouts);
          if (suvicharCallouts.length > 0) setSuvicharCalloutLibrary(suvicharCallouts);
        }
      })
      .catch((err) => {
        console.warn('Could not load asset libraries in modal:', err);
      });
  }, []);

  const resolvedInitialRatio: DynamicAspectRatio =
    initialFrame?.aspectRatio ||
    initialAspectRatio ||
    (initialFrameType === 'story' ? '9:16' : '4:5');

  const [selectedRatio, setSelectedRatio] = useState<DynamicAspectRatio>(resolvedInitialRatio);

  // Stage 2: AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<AiFrameAnalysisResult | null>(null);
  const [analysisStatusText, setAnalysisStatusText] = useState<string>('');

  // Stage 4: Interactive Canvas Marking State
  const [activeTool, setActiveTool] = useState<'select' | 'draw_rect'>('select');
  const [drawingElementType, setDrawingElementType] = useState<FrameLayerType>('photo');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>('layer_photo_1');
  const [activeSidebarTab, setActiveSidebarTab] = useState<'layers' | 'properties'>('layers');

  // Canvas Drag & Resize Engine State
  const canvasRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [currentDrawRect, setCurrentDrawRect] = useState<NormalizedRect | null>(null);

  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const [dragHandle, setDragHandle] = useState<'move' | 'nw' | 'ne' | 'se' | 'sw' | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [initialLayerRect, setInitialLayerRect] = useState<NormalizedRect | null>(null);

  // Stage 5: Dynamic Photo Slots & Multi-Photo Layout Variants
  const [layoutVariants, setLayoutVariants] = useState<PhotoLayoutVariantConfig[]>(() => {
    if (initialFrame?.photoLayoutVariants && initialFrame.photoLayoutVariants.length > 0) {
      return initialFrame.photoLayoutVariants;
    }
    const base = getDefaultLayoutVariants(resolvedInitialRatio);
    if (initialFrameType === 'story' && resolvedInitialRatio === '9:16') {
      return base.map((v, idx) =>
        idx === 0 && v.slots[0]
          ? { ...v, slots: [{ ...v.slots[0], rect: { x: 0, y: 34, width: 100, height: 59 } }] }
          : v
      );
    }
    return base;
  });

  const [activeLayoutMode, setActiveLayoutMode] = useState<PhotoLayoutMode>(
    initialFrame?.activePhotoLayoutMode || 'single'
  );

  const [photoSlots, setPhotoSlots] = useState<PhotoSlotConfig[]>(() => {
    if (initialFrame?.photoSlots && initialFrame.photoSlots.length > 0) {
      return initialFrame.photoSlots;
    }
    if (initialFrameType === 'story' && resolvedInitialRatio === '9:16') {
      return [
        {
          id: 'slot_photo_1',
          name: 'मुख्य स्टोरी फोटो (60%)',
          slotType: 'normal',
          rect: { x: 0, y: 34, width: 100, height: 59 },
          required: true,
          cropMode: 'cover',
          bgRemoval: false,
        },
      ];
    }
    const def = getDefaultLayoutVariants(resolvedInitialRatio)[0];
    return def.slots;
  });

  // When active layout mode changes, update photoSlots from layout variant
  const handleSelectLayoutMode = (mode: PhotoLayoutMode) => {
    setActiveLayoutMode(mode);
    const variant = layoutVariants.find((v) => v.mode === mode);
    if (variant && variant.slots.length > 0) {
      setPhotoSlots(variant.slots);
    }
  };

  // Stage 6: Text Elements Configuration & Devanagari Headline
  const [textSlots, setTextSlots] = useState<TextSlotConfig[]>(
    initialFrame?.textSlots && initialFrame.textSlots.length > 0
      ? initialFrame.textSlots
      : [
          {
            id: 'slot_text_headline',
            name: 'मुख्य हेडलाइन (Main Headline)',
            role: 'headline',
            rect:
              initialFrameType === 'story' && resolvedInitialRatio === '9:16'
                ? { x: 5, y: 11, width: 90, height: 22 }
                : { x: 7, y: 63, width: 86, height: 27 },
            fontFamily: 'Noto Sans Devanagari',
            fontSize: 70,
            fontWeight: 'bold',
            textColor: '#FFFFFF',
            alignment: 'center',
            maxLines: 3,
            lineHeight: 1.3,
            padding: 12,
            backgroundColor: 'transparent',
          },
        ]
  );

  // Module 8: Headline Box Customization Modal State
  const [isHeadlineCustomizerOpen, setIsHeadlineCustomizerOpen] = useState<boolean>(false);

  const userTier = (currentUser?.tier || 'basic').toLowerCase();
  const userRole = (currentUser?.role || '').toLowerCase();
  const userEmail = (currentUser?.email || '').toLowerCase();
  const isMasterOrAdmin =
    userRole === 'admin' ||
    userRole === 'superadmin' ||
    userEmail === 'breakingnewswala.com@gmail.com' ||
    userEmail === 'admin.ainewsmaker@gmail.com';
  const isProOrVipUser =
    isMasterOrAdmin ||
    userTier === 'pro' ||
    userTier === 'professional' ||
    userTier === 'vip' ||
    userTier === 'vip desk' ||
    userTier === 'ultra';

  // Statement / Bayaanbaazi & Photo 3-Mode settings
  const [newsFrameCategory, setNewsFrameCategory] = useState<NewsFrameCategory>(
    initialFrame?.newsFrameCategory || initialNewsFrameCategory || (initialFrame?.isStatementFrame || initialFrameType === 'statement' ? 'bayanbazi' : 'image_breaking')
  );
  const [isDoubleVideo, setIsDoubleVideo] = useState<boolean>(
    initialFrame?.isDoubleVideo || initialFrame?.videoConfig?.isDoubleVideo || false
  );
  const [secondaryVideoRect, setSecondaryVideoRect] = useState<NormalizedRect>(
    initialFrame?.videoConfig?.secondaryVideoRect || { x: 0, y: 55, width: 100, height: 35 }
  );
  const [isStatementFrame, setIsStatementFrame] = useState<boolean>(
    initialFrame?.isStatementFrame || initialFrame?.newsFrameCategory === 'bayanbazi' || initialFrameType === 'statement' || false
  );
  const [lockedBoxRatio, setLockedBoxRatio] = useState<'free' | '16:9' | '4:3' | '9:16' | '4:5' | '1:1'>('free');
  const [speakerBoxRect, setSpeakerBoxRect] = useState<NormalizedRect>(
    initialFrame?.statementOptions?.speakerBoxRect || { x: 52, y: 48, width: 42, height: 11 }
  );
  const [subheadlineRect, setSubheadlineRect] = useState<NormalizedRect>(
    initialFrame?.statementOptions?.subheadlineRect || { x: 8, y: 38, width: 84, height: 11 }
  );
  const [subheadlineFontSize, setSubheadlineFontSize] = useState<number>(
    initialFrame?.statementOptions?.subheadlineFontSize || 26
  );
  const [pngOverlayRect, setPngOverlayRect] = useState<NormalizedRect>(() => {
    const saved = initialFrame?.layers?.find((l) => l.id === 'layer_png_overlay')?.rect;
    if (saved) return saved;
    const isPkg = initialFrame?.newsFrameCategory === 'package_frame' || initialFrame?.designCategory === 'Package Frames';
    return isPkg ? { x: 18, y: 50, width: 64, height: 42 } : { x: 0, y: 0, width: 100, height: 100 };
  });
  const [sampleSpeakerName, setSampleSpeakerName] = useState<string>(
    initialFrame?.statementOptions?.speakerName || 'नेहा बोरा'
  );
  const [sampleSpeakerDesignation, setSampleSpeakerDesignation] = useState<string>(
    initialFrame?.statementOptions?.speakerDesignation || 'राष्ट्रीय अध्यक्ष, AISA'
  );
  const [sampleSubheadline, setSampleSubheadline] = useState<string>(
    initialFrame?.statementOptions?.subheadlineText || 'परिसीमन विधेयक के पक्ष में TMC के 20 सांसदों के वोट करने पर बयान'
  );
  const [statementBgMode, setStatementBgMode] = useState<StatementBackgroundMode>(
    initialFrame?.statementOptions?.backgroundMode || 'solid'
  );
  const [statementBgColor, setStatementBgColor] = useState<string>(
    initialFrame?.statementOptions?.solidBackgroundHex ||
      (initialFrame?.newsFrameCategory === 'suvichar' || initialFrame?.designCategory === 'Suvichar' ? '#FFF8EB' : '#C81E1E')
  );
  const [curatedBgId, setCuratedBgId] = useState<string>(
    initialFrame?.statementOptions?.curatedBackgroundId || 'bg_crimson_editorial'
  );
  const [aiBgPrompt, setAiBgPrompt] = useState<string>(
    initialFrame?.statementOptions?.aiPrompt || 'गंभीर राजनीतिक वक्तव्य के लिए डार्क एलिगेंट बैकग्राउंड'
  );
  const [statementCutoutPos, setStatementCutoutPos] = useState<'left' | 'right'>(
    initialFrame?.statementOptions?.cutoutPosition || 'right'
  );

  // Stage 3: Independent Header Elements (Logo, Location, Date, Watermark, Callout, Ribbon, PoweredBy, Footer)
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>(
    initialFrame?.headerConfig || {
      showLogo: true,
      logoPosition: 'top_left',
      logoRect: { x: 5, y: 3.5, width: 22, height: 9 },
      logoScalePct: 100,
      logoPaddingPx: 4,
      logoOpacity: 1.0,
      logoAlign: 'left',

      showLocation: true,
      locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 },
      locationStyle: 'pill',
      locationBgColor: '#DC2626',
      locationTextColor: '#000000',
      locationFontSize: 24,
      locationShowIcon: true,
      locationAlign: 'center',
      locationBadgeMode: 'dynamic_overlay',
      manualLocationAsset: '',

      showDate: false,
      dateRect: { x: 2, y: 35, width: 4, height: 26 },
      dateFormat: 'hi_full',
      dateFontSize: 20,
      dateTextColor: '#CBD5E1',
      dateBgColor: 'rgba(0,0,0,0.7)',
      dateOpacity: 0.9,
      dateRotation: 270,
      dateAlign: 'center',
      dateStampStyle: 'only_text',
    }
  );

  // Watermark (AI GENERATED / प्रतीकात्मक फोटो - Part 4 default: 270° Vertical Right Edge)
  const [watermarkConfig, setWatermarkConfig] = useState<WatermarkConfig>(
    initialFrame?.watermarkConfig || {
      enabled: false,
      type: 'text',
      label: 'AI GENERATED',
      customText: 'AI GENERATED',
      position: 'right_edge',
      rect: { x: 92, y: 35, width: 6, height: 25 },
      fontSize: 14,
      textColor: '#FFFFFF',
      bgColor: 'rgba(0,0,0,0.6)',
      opacity: 0.85,
      rotation: 270,
      align: 'center',
      watermarkStyle: 'badge',
    }
  );

  // Full Story Callout ("पूरी खबर डिस्क्रिप्शन में")
  const [fullStoryCalloutConfig, setFullStoryCalloutConfig] = useState<FullStoryCalloutConfig>(
    initialFrame?.fullStoryCalloutConfig || {
      enabled: false,
      text: 'पूरी खबर डिस्क्रिप्शन में',
      rect: { x: 10, y: 88, width: 80, height: 3.5 },
      fontSize: 18,
      textColor: '#FFFFFF',
      bgColor: '#DC2626',
      borderColor: '#FACC15',
      borderWidth: 1,
      align: 'center',
      showIcon: true,
      rotation: 0,
      calloutAssetMode: initialFrame?.fullStoryCalloutConfig?.calloutAssetMode || 'static_image',
      calloutVisibilityPolicy: 'optional',
      manualCalloutAsset: '',
    }
  );

  // Optional POWERED BY Element
  const [poweredByConfig, setPoweredByConfig] = useState<PoweredByConfig>(
    initialFrame?.poweredByConfig || {
      enabled: false,
      text: 'POWERED BY AINEWSMAKER.ONLINE',
      rect: { x: 55, y: 92, width: 42, height: 3.5 },
      fontSize: 16,
      textColor: '#FFFFFF',
      bgColor: 'rgba(15, 23, 42, 0.85)',
      borderColor: '#3B82F6',
      borderWidth: 1,
      opacity: 0.85,
      rotation: 0,
      alignment: 'center',
    }
  );

  // Partition / Divider Lines (Up to 3)
  const [dividerLines, setDividerLines] = useState<DividerLineConfig[]>(
    () => initialFrame?.dividerLines || []
  );

  // Safe Zone System
  const [safeZoneConfig, setSafeZoneConfig] = useState<SafeZoneConfig>(
    initialFrame?.safeZoneConfig || {
      enabled: true,
      topMarginPct: selectedRatio === '4:5' ? 4 : 5,
      bottomMarginPct: selectedRatio === '4:5' ? 8 : 6.5,
      leftMarginPct: 4,
      rightMarginPct: 4,
      headerSafeAreaPct: 12,
      footerSafeAreaPct: selectedRatio === '4:5' ? 8 : 6.5,
    }
  );

  // Permanent Protected Footer
  const [footerConfig, setFooterConfig] = useState<FooterConfig>(
    initialFrame?.footerConfig || {
      footerHeightRatio: selectedRatio === '4:5' ? 0.08 : 0.065,
      enforcePermanentFooter: true,
      footerBgColor: '#FFFFFF',
      footerTextColor: '#000000',
      footerWidthPct: 100,
      footerAlignment: 'center',
      footerInset: 0,
      primaryFooterColor: '#FFFFFF',
      bannedFooterColor: '',
    }
  );

  const [primaryFooterColor, setPrimaryFooterColor] = useState<string>(
    initialFrame?.footerConfig?.primaryFooterColor || initialFrame?.primaryFooterColor || initialFrame?.footerConfig?.footerBgColor || '#FFFFFF'
  );
  const [bannedFooterColors, setBannedFooterColors] = useState<string[]>(() => {
    if (Array.isArray(initialFrame?.bannedFooterColors) && initialFrame.bannedFooterColors.length > 0) {
      return initialFrame.bannedFooterColors;
    }
    const single = initialFrame?.footerConfig?.bannedFooterColor || initialFrame?.bannedFooterColor;
    return single ? [single] : [];
  });
  const bannedFooterColor = bannedFooterColors[0] || '';

  const isFooterColorConflict = useMemo(() => {
    if (footerMode !== 'branding' || !primaryFooterColor || bannedFooterColors.length === 0) return false;
    const pClean = primaryFooterColor.trim().toLowerCase();
    return bannedFooterColors.some((c) => c.trim().toLowerCase() === pClean);
  }, [footerMode, primaryFooterColor, bannedFooterColors]);

  // Ribbon
  const [ribbonConfig, setRibbonConfig] = useState<RibbonConfig>(
    initialFrame?.ribbonConfig || {
      enabled: false,
      ribbonId: 'speed-blue-red',
      customRibbonUrl: '/assets/breaking_news_ribbon.svg',
      rect: { x: 15, y: 60, width: 70, height: 8 },
      scalePct: 70,
      rotation: 0,
    }
  );

  // Comprehensive Layers State: Ensure all 8 canonical zones are always present and properly configured
  const [layers, setLayers] = useState<FrameLayer[]>(() => {
    const raw = initialFrame?.layers && initialFrame.layers.length > 0 ? [...initialFrame.layers] : [];
    const ensure = (id: string, name: string, type: FrameLayer['type'], rect: NormalizedRect, visible: boolean, zIndex: number, rotation: number = 0) => {
      const existing = raw.find((l) => l.id === id || l.type === type);
      if (!existing) {
        raw.push({ id, name, type, rect, visible, locked: type === 'footer', zIndex, rotation });
      } else {
        if (existing.rotation === undefined && rotation) existing.rotation = rotation;
      }
    };
    const h = initialFrame?.headerConfig;
    const w = initialFrame?.watermarkConfig;
    const c = initialFrame?.fullStoryCalloutConfig;

    const isInitialTextBreaking = Boolean(
      initialFrame?.newsFrameCategory === 'text_breaking' ||
      initialFrame?.designCategory === 'Text Breaking'
    );
    if (!isInitialTextBreaking) {
      ensure('layer_photo_1', 'मुख्य फोटो', 'photo', { x: 0, y: 0, width: 100, height: 61.33 }, true, 1);
    }
    ensure('layer_headline', 'हेडलाइन लेयर', 'text', { x: 7, y: 63, width: 86, height: 27 }, true, 5);
    ensure('layer_logo', 'चैनल लोगो', 'logo', h?.logoRect || { x: 5, y: 3.5, width: 22, height: 9 }, h?.showLogo !== false, 10, h?.logoRotation || 0);
    ensure('layer_location', 'लोकेशन बैज', 'location', h?.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 }, h?.showLocation !== false, 11, h?.locationRotation || 0);
    ensure('layer_date', 'दिनांक मुहर (Date Stamp)', 'date', h?.dateRect || { x: 5, y: 18.5, width: 34, height: 3.5 }, h?.showDate !== false, 12, h?.dateRotation ?? 270);
    ensure('layer_watermark', 'वॉटरमार्क (AI Watermark)', 'watermark', w?.rect || { x: 80, y: 35, width: 15, height: 3 }, w?.enabled !== false, 13, w?.rotation ?? 270);
    ensure('layer_callout', 'पूरी खबर कॉलआउट (Callout)', 'callout', c?.rect || { x: 10, y: 88, width: 80, height: 3.5 }, c?.enabled !== false, 14, c?.rotation || 0);
    ensure('layer_footer', 'स्थाई फुटर (Protected)', 'footer', { x: 0, y: 94.6, width: 100, height: 5.4 }, true, 20);

    return raw;
  });

  // Stage 8: Metadata & Publishing
  const [frameName, setFrameName] = useState<string>(initialFrame?.name || '');
  const [frameDescription, setFrameDescription] = useState<string>(initialFrame?.description || '');
  const [designCategory, setDesignCategory] = useState<DynamicDesignCategory>(
    initialFrame?.designCategory ||
      ((initialFrame?.frameMode || initialMode) === 'video'
        ? 'Regular Frame'
        : initialFrameType === 'story'
        ? 'Story Frames'
        : 'TEST_FRAMES')
  );
  const [testFrameTargetCategory, setTestFrameTargetCategory] = useState<string>(
    (initialFrame as any)?.targetCategory && (initialFrame as any).targetCategory !== 'TEST_FRAMES'
      ? (initialFrame as any).targetCategory
      : ''
  );
  const [isTestFrame, setIsTestFrame] = useState<boolean>(
    initialFrame?.isTestFrame !== undefined ? initialFrame.isTestFrame : true
  );
  const [approvalStatus, setApprovalStatus] = useState<'PENDING_TEST' | 'IN_TESTING' | 'APPROVED' | 'REJECTED'>(
    initialFrame?.approvalStatus || 'PENDING_TEST'
  );
  const [allowedPlans, setAllowedPlans] = useState<DynamicPlanTier[]>(
    initialFrame?.allowedPlans || ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK']
  );
  const [publicationStatus, setPublicationStatus] = useState<'draft' | 'preview' | 'published'>('published');
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Stage 7 Test Inputs State
  const [testPhotos, setTestPhotos] = useState<string[]>(['', '', '', '']);
  const [testHeadline, setTestHeadline] = useState<string>(
    'मध्य प्रदेश में भारी बारिश का अलर्ट जारी, सभी स्कूलों में छुट्टी घोषित'
  );

  // Part 2: Sample Test Mode (Dummy Text Input) State
  const [dummyLine1, setDummyLine1] = useState<string>('मध्य प्रदेश में भारी बारिश का');
  const [dummyLine2, setDummyLine2] = useState<string>('अलर्ट जारी, सभी स्कूलों में');
  const [dummyLine3, setDummyLine3] = useState<string>('छुट्टी घोषित');
  const [dummyLocation, setDummyLocation] = useState<string>('भोपाल');
  const [dummyCalloutText, setDummyCalloutText] = useState<string>('पूरी खबर डिस्क्रिप्शन में पढ़ें');
  const [isSampleTestModeExpanded, setIsSampleTestModeExpanded] = useState<boolean>(true);

  // Part 8: Layout Lock State (Protects canvas coordinates from accidental moves)
  const [isLayoutLocked, setIsLayoutLocked] = useState<boolean>(Boolean(initialFrame?.isLayoutLocked));

  const handleResetSampleText = () => {
    setDummyLine1('मध्य प्रदेश में भारी बारिश का');
    setDummyLine2('अलर्ट जारी, सभी स्कूलों में');
    setDummyLine3('छुट्टी घोषित');
    setDummyLocation('भोपाल');
    setDummyCalloutText('पूरी खबर डिस्क्रिप्शन में पढ़ें');
    setTestHeadline('मध्य प्रदेश में भारी बारिश का अलर्ट जारी, सभी स्कूलों में छुट्टी घोषित');
  };

  // Keep footer height aligned with ratio
  useEffect(() => {
    const fRatio = selectedRatio === '4:5' ? 0.08 : 0.065;
    setFooterConfig((prev) => ({
      ...prev,
      footerHeightRatio: fRatio,
      enforcePermanentFooter: true,
    }));
    setSafeZoneConfig((prev) => ({
      ...prev,
      topMarginPct: selectedRatio === '4:5' ? 4 : 5,
      bottomMarginPct: fRatio * 100,
      footerSafeAreaPct: fRatio * 100,
    }));
  }, [selectedRatio]);

  // Sync Logo Switcher flag & reset Stage 7 swap test when modal opens or initialFrame changes
  useEffect(() => {
    const nextAllowSwitch = Boolean(
      initialFrame?.headerConfig?.allowLogoPositionSwitch ??
      initialFrame?.videoConfig?.allowLogoPositionSwitch ??
      (initialFrame as any)?.allowLogoPositionSwitch
    );
    setAllowLogoPositionSwitch(nextAllowSwitch);
    setHeaderConfig((prev) => ({ ...prev, allowLogoPositionSwitch: nextAllowSwitch }));
    setIsStep7LogoSwapped(false);
  }, [initialFrame, isOpen]);

  // Synchronize dynamic elements into layers array whenever optional elements toggle
  const syncElementsToLayers = () => {
    const newLayers: FrameLayer[] = [];

    // Background layer (if statement frame and photo mode) - zIndex: 0
    if (isStatementFrame && generatorMode === 'photo') {
      newLayers.push({
        id: 'layer_bg',
        name: 'स्टेटमेंट बैकग्राउंड',
        type: 'background',
        rect: { x: 0, y: 0, width: 100, height: 100 - footerConfig.footerHeightRatio * 100 },
        visible: true,
        locked: true,
        zIndex: 0,
      });
    }

    // Core Layering Invariant: Photo or Video slots are ALWAYS locked to the deepest media layer (zIndex: 1)
    if (generatorMode === 'video') {
      newLayers.push({
        id: 'layer_main_video',
        name: isDoubleVideo ? `वीडियो 1 (Top/Primary)` : `मुख्य वीडियो (${videoWindowRatio})`,
        type: 'photo',
        rect: videoRect,
        visible: true,
        locked: false,
        zIndex: 1,
      });
      if (isDoubleVideo) {
        newLayers.push({
          id: 'layer_secondary_video',
          name: `वीडियो 2 (Bottom/Secondary)`,
          type: 'photo',
          rect: secondaryVideoRect,
          visible: true,
          locked: false,
          zIndex: 1,
        });
      }
    } else {
      const pngLayer = layers.find((l) => l.id === 'layer_png_overlay');
      const isPngUpperActive = Boolean(primaryBackgroundAsset && (!pngLayer || pngLayer.visible !== false));
      const isSecondLayerPhoto = !isPngUpperActive && Boolean(
        isStatementFrame ||
        newsFrameCategory === 'bayanbazi' ||
        designCategory === 'Package Frames' ||
        designCategory === 'Package Frame'
      );
      const isTextBreakingMode = Boolean(
        newsFrameCategory === 'text_breaking' ||
        designCategory === 'Text Breaking'
      );
      if (!isTextBreakingMode) {
        photoSlots.forEach((slot) => {
          const prevPhotoLayer = layers.find((l) => l.id === `layer_photo_${slot.id}`);
          newLayers.push({
            id: `layer_photo_${slot.id}`,
            name: slot.name || 'फोटो बॉक्स (Photo Box)',
            type: 'photo',
            rect: slot.rect,
            visible: prevPhotoLayer ? prevPhotoLayer.visible !== false : true,
            locked: false,
            zIndex: isSecondLayerPhoto ? 14 : 1,
          });
        });
      }
      if (primaryBackgroundAsset) {
        newLayers.push({
          id: 'layer_png_overlay',
          name: 'पीएनजी इमेज (PNG Image)',
          type: 'overlay' as any,
          rect: pngOverlayRect,
          visible: pngLayer ? pngLayer.visible !== false : true,
          locked: false,
          zIndex: 12,
        });
      }
    }

    // Headline / Text layers
    if (generatorMode === 'video') {
      if (headlineMode === 'multiple' && headlineBlocks.length > 0) {
        headlineBlocks.forEach((hb, idx) => {
          newLayers.push({
            id: `layer_headline_${hb.id}`,
            name: hb.name || `हेडलाइन #${idx + 1} (${hb.role || 'Text'})`,
            type: 'text',
            rect: hb.rect,
            visible: hb.visible !== false,
            locked: false,
            zIndex: hb.zIndex ?? (15 + idx),
          });
        });
      } else {
        newLayers.push({
          id: 'layer_headline_main',
          name: `मुख्य हेडलाइन (${headlineLineCount} लाइन्स)`,
          type: 'text',
          rect: videoHeadlineRect || textSlots[0]?.rect || { x: 7, y: 63, width: 86, height: 27 },
          visible: true,
          locked: false,
          zIndex: 15,
        });
      }
    } else {
      textSlots.forEach((slot, idx) => {
        newLayers.push({
          id: `layer_text_${slot.id}`,
          name: slot.name,
          type: 'text',
          rect: slot.rect,
          visible: true,
          locked: false,
          zIndex: 15 + idx,
        });
      });
      const subheadlineDefaultVisible = Boolean(
        isStatementFrame ||
        newsFrameCategory === 'bayanbazi' ||
        newsFrameCategory === 'package_frame' ||
        newsFrameCategory === 'text_breaking' ||
        newsFrameCategory === 'suvichar' ||
        designCategory === 'Package Frames' ||
        designCategory === 'Text Breaking' ||
        designCategory === 'Suvichar'
      );
      newLayers.push({
        id: 'layer_subheadline',
        name: 'सब-हेडलाइन (Subheadline)',
        type: 'text',
        rect: subheadlineRect,
        visible: subheadlineDefaultVisible,
        locked: false,
        zIndex: 17,
      });
      if (isStatementFrame || newsFrameCategory === 'bayanbazi') {
        newLayers.push({
          id: 'layer_speaker_box',
          name: 'नाम व उपनाम (Speaker Box)',
          type: 'text',
          rect: speakerBoxRect,
          visible: true,
          locked: false,
          zIndex: 18,
        });
      }
    }

    // Ribbon layers (Photo Mode ONLY — Removed from Video Frame Generator)
    if (generatorMode !== 'video') {
      if (ribbonConfig.enabled && ribbonConfig.rect) {
        newLayers.push({
          id: 'layer_ribbon',
          name: 'ब्रेकिंग रिबन (Ribbon)',
          type: 'ribbon',
          rect: ribbonConfig.rect,
          visible: true,
          locked: false,
          zIndex: 25,
        });
      }
    }

    // Logo layer
    newLayers.push({
      id: 'layer_logo',
      name: 'चैनल लोगो (Logo)',
      type: 'logo',
      rect: generatorMode === 'video' ? (videoLogoRect || headerConfig.logoRect || { x: 5, y: 3.5, width: 16, height: 6 }) : (headerConfig.logoRect || { x: 5, y: 3.5, width: 22, height: 9 }),
      visible: Boolean(headerConfig.showLogo),
      locked: false,
      zIndex: 30,
      rotation: generatorMode === 'video' ? (videoLogoRotation || headerConfig.logoRotation || 0) : (headerConfig.logoRotation || 0),
    });

    // Location Badge layer
    newLayers.push({
      id: 'layer_location',
      name: 'लोकेशन बैज (Location Badge)',
      type: 'location',
      rect: generatorMode === 'video' ? (videoLocationRect || headerConfig.locationRect || { x: 5, y: 12, width: 26, height: 4.2 }) : (headerConfig.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 }),
      visible: Boolean(headerConfig.showLocation),
      locked: false,
      zIndex: 31,
      rotation: headerConfig.locationRotation || 0,
    });

    // Date stamp & Frame Watermark layers: Photo Mode ONLY (Video Mode uses Studio category-wise watermark and no date)
    if (generatorMode !== 'video') {
      newLayers.push({
        id: 'layer_date',
        name: 'दिनांक मुहर (Date Stamp)',
        type: 'date',
        rect: headerConfig.dateRect || { x: 5, y: 18.5, width: 34, height: 3.5 },
        visible: Boolean(headerConfig.showDate),
        locked: false,
        zIndex: 32,
        rotation: headerConfig.dateRotation ?? 270,
      });

      newLayers.push({
        id: 'layer_watermark',
        name: 'वॉटरमार्क (AI Watermark)',
        type: 'watermark',
        rect: watermarkConfig.rect || { x: 80, y: 35, width: 15, height: 3 },
        visible: Boolean(watermarkConfig.enabled),
        locked: false,
        zIndex: 33,
        rotation: watermarkConfig.rotation ?? 270,
      });
    }

    // Callout layer: STRICTLY ONLY IN PHOTO MODE (Omitted 100% in video mode)
    if (generatorMode === 'photo') {
      newLayers.push({
        id: 'layer_callout',
        name: 'पूरी खबर कॉलआउट (Callout)',
        type: 'callout',
        rect: fullStoryCalloutConfig.rect || { x: 10, y: 88, width: 80, height: 3.5 },
        visible: Boolean(fullStoryCalloutConfig.enabled),
        locked: false,
        zIndex: 34,
        rotation: fullStoryCalloutConfig.rotation || 0,
      });
    }

    // Optional Powered By Branding layer (Photo mode)
    if (generatorMode === 'photo' && poweredByConfig.enabled && poweredByConfig.rect) {
      newLayers.push({
        id: 'layer_powered_by',
        name: 'POWERED BY बैज (Optional)',
        type: 'powered_by',
        rect: poweredByConfig.rect,
        visible: true,
        locked: false,
        zIndex: 35,
      });
    }

    // Footer layer
    if (generatorMode === 'video') {
      // Movable footer in video mode (can be in header, top, bottom, or custom coordinates)
      newLayers.push({
        id: 'layer_footer',
        name: 'मूवेबल फुटर (Movable Footer)',
        type: 'footer',
        rect: footerRect,
        visible: true,
        locked: false,
        zIndex: 50,
      });
    } else {
      // Protected permanent footer in photo mode (locked at bottom)
      const footerH = footerConfig.footerHeightRatio * 100;
      const footerW = footerConfig.footerWidthPct || 100;
      const footerX = footerConfig.footerAlignment === 'left' ? 0 : footerConfig.footerAlignment === 'right' ? 100 - footerW : (100 - footerW) / 2;
      newLayers.push({
        id: 'layer_footer',
        name: 'स्थाई फुटर (Permanent Footer)',
        type: 'footer',
        rect: { x: footerX, y: 100 - footerH, width: footerW, height: footerH },
        visible: true,
        locked: true,
        zIndex: 50,
      });
    }

    setLayers((prev) => {
      const prevMap = new Map(prev.map((p) => [p.id, p]));
      const prevPhotoDisabled = prev.some((p) => p.type === 'photo' && p.visible === false);
      return newLayers.map((nl) => {
        const old = prevMap.get(nl.id);
        if (!old) {
          if (nl.type === 'photo' && prevPhotoDisabled) {
            return { ...nl, visible: false };
          }
          return nl;
        }
        return {
          ...nl,
          visible: old.visible !== undefined ? old.visible : nl.visible,
          locked: old.locked !== undefined ? old.locked : nl.locked,
        };
      });
    });
  };

  useEffect(() => {
    syncElementsToLayers();
  }, [
    generatorMode,
    videoRect,
    footerRect,
    videoWindowRatio,
    videoRibbonLayers,
    headlineBlocks,
    headlineMode,
    headlineLineCount,
    videoHeadlineRect,
    videoLogoRect,
    videoLogoType,
    videoLogoRotation,
    videoLocationRect,
    videoDateRect,
    videoDateVisible,
    videoDateRotation,
    videoWatermarkRect,
    videoWatermarkTextEnabled,
    videoWatermarkLogoEnabled,
    photoSlots,
    textSlots,
    ribbonConfig.enabled,
    headerConfig.showLogo,
    headerConfig.showLocation,
    headerConfig.showDate,
    watermarkConfig.enabled,
    fullStoryCalloutConfig.enabled,
    poweredByConfig.enabled,
    isStatementFrame,
    newsFrameCategory,
    designCategory,
    primaryBackgroundAsset,
    pngOverlayRect,
    subheadlineRect,
    footerConfig.footerHeightRatio,
    footerConfig.footerWidthPct,
    footerConfig.footerAlignment,
  ]);

  // Stage 1 Upload Handlers
  const handleSampleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSampleFileName(file.name);

    if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) {
      setFeedbackMsg({ type: 'success', text: 'वीडियो से फ्रेम निकाला जा रहा है...' });
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;
      const objectUrl = URL.createObjectURL(file);
      video.src = objectUrl;
      setSampleVideoPreview(objectUrl);

      const captureFrame = () => {
        try {
          const maxDim = 1280;
          let targetW = video.videoWidth || 1080;
          let targetH = video.videoHeight || 1920;
          if (targetW > maxDim || targetH > maxDim) {
            if (targetW > targetH) {
              targetH = Math.round((targetH * maxDim) / targetW);
              targetW = maxDim;
            } else {
              targetW = Math.round((targetW * maxDim) / targetH);
              targetH = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const frameDataUrl = canvas.toDataURL('image/png');
            setSampleImage(frameDataUrl);
            setFeedbackMsg({ type: 'success', text: '✅ वीडियो फ्रेम सफलतापूर्वक निकाला गया और AI विश्लेषण हेतु तैयार है!' });
          }
        } catch (vErr: any) {
          console.warn('Video frame capture error:', vErr);
          setFeedbackMsg({ type: 'error', text: `वीडियो फ्रेम निकालने में समस्या आई: ${vErr?.message || 'असमर्थित प्रारूप'}।` });
        }
      };

      video.onloadeddata = () => {
        try {
          if (video.duration && !isNaN(video.duration)) {
            video.currentTime = Math.min(1.0, video.duration / 2);
          } else {
            captureFrame();
          }
        } catch {
          captureFrame();
        }
      };

      video.onseeked = () => {
        captureFrame();
      };

      video.onerror = () => {
        setFeedbackMsg({ type: 'error', text: 'वीडियो लोड करने में समस्या आई। कृपया मान्य MP4/WebM वीडियो चुनें।' });
      };

      try {
        video.load();
      } catch {}
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setSampleImage(ev.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePrimaryBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPrimaryBgFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        const dataUrl = ev.target.result as string;
        setPrimaryBackgroundAsset(dataUrl);
        setPrimaryBackgroundMode('image');

        const img = new Image();
        img.onload = () => {
          setPrimaryBgDimensions({ width: img.naturalWidth, height: img.naturalHeight });
          // Optimize oversized artwork (>1080w or >1920h) to standard canvas HD dimensions for instant loading
          if (img.naturalWidth > 1080 || img.naturalHeight > 1920) {
            try {
              const maxW = 1080;
              const maxH = 1920;
              const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
              const optCanvas = document.createElement('canvas');
              optCanvas.width = Math.round(img.naturalWidth * ratio);
              optCanvas.height = Math.round(img.naturalHeight * ratio);
              const optCtx = optCanvas.getContext('2d');
              if (optCtx) {
                optCtx.drawImage(img, 0, 0, optCanvas.width, optCanvas.height);
                const optDataUrl = optCanvas.toDataURL('image/png');
                setPrimaryBackgroundAsset(optDataUrl);
              }
            } catch (optErr) {
              console.warn('Canvas artwork optimization fallback:', optErr);
            }
          }
          try {
            const canvas = document.createElement('canvas');
            canvas.width = Math.min(img.naturalWidth, 150);
            canvas.height = Math.min(img.naturalHeight, 150);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
              let hasAlpha = false;
              for (let i = 3; i < imgData.length; i += 4) {
                if (imgData[i] < 250) {
                  hasAlpha = true;
                  break;
                }
              }
              setIsPngTransparent(hasAlpha);
            }
          } catch {
            setIsPngTransparent(null);
          }
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearPrimaryBg = () => {
    setPrimaryBackgroundAsset('');
    setPrimaryBgFileName('');
    setPrimaryBgDimensions(null);
    setIsPngTransparent(null);
  };

  const handleManualLocationUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setHeaderConfig((prev) => ({
          ...prev,
          manualLocationAsset: ev.target!.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualCalloutUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setFullStoryCalloutConfig((prev) => ({
          ...prev,
          manualCalloutAsset: ev.target!.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Test photo upload handler for Step 7
  const handleTestPhotoUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setTestPhotos((prev) => {
          const updated = [...prev];
          updated[index] = ev.target!.result as string;
          return updated;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const applyAiAnalysisLayout = (layout: AiFrameAnalysisResult) => {
    const hRect = layout.headlineRect || (layout as any).headlineArea;
    if (hRect) {
      setTextSlots((prev) => [
        {
          ...prev[0],
          rect: hRect,
          fontSize: (layout as any).headlineMaxLines === 2 ? 74 : 64,
          maxLines: (layout as any).headlineMaxLines || 3,
        },
      ]);
      if ((layout as any).headlineMaxLines === 2 || (layout as any).headlineMaxLines === 3) {
        setHeadlineLineCount((layout as any).headlineMaxLines);
      }
    }
    const pRect = (layout as any).videoRect || layout.recommendedPhotoSlots?.[0]?.rect || (layout as any).photoSlotArea;
    if (pRect && generatorMode !== 'video') {
      setPhotoSlots((prev) => [
        {
          ...prev[0],
          rect: pRect,
        },
      ]);
    }
    const lRect = layout.logoRect || (layout as any).logoArea;
    if (lRect) {
      setHeaderConfig((prev) => ({
        ...prev,
        showLogo: true,
        logoRect: lRect,
      }));
    }
    const locRect = layout.locationRect || (layout as any).locationArea;
    if (locRect) {
      setHeaderConfig((prev) => ({
        ...prev,
        showLocation: true,
        locationRect: locRect,
      }));
    }
    if (generatorMode !== 'video') {
      if (layout.dateRect) {
        setHeaderConfig((prev) => ({
          ...prev,
          showDate: true,
          dateRect: layout.dateRect,
        }));
      }
      if (layout.watermarkRect) {
        setWatermarkConfig((prev) => ({
          ...prev,
          enabled: true,
          rect: layout.watermarkRect,
        }));
      }
    }
    if (layout.footerRect) {
      const fH = Math.min(15, Math.max(5, layout.footerRect.height || 8));
      setFooterConfig((prev) => ({
        ...prev,
        footerHeightRatio: fH / 100,
        footerWidthPct: layout.footerRect.width || 100,
      }));
      if (generatorMode === 'video') {
        const fPos = (layout as any).footerPosition === 'top' || layout.footerRect.y < 12 ? 'top' : 'bottom';
        setVideoFooterPosition(fPos);
        setFooterRect({
          x: layout.footerRect.x ?? 0,
          y: layout.footerRect.y ?? (fPos === 'top' ? 0 : 100 - fH),
          width: layout.footerRect.width ?? 100,
          height: fH,
        });
      }
    }

    if (generatorMode === 'video') {
      if (pRect) setVideoRect(pRect);
      if (hRect) setVideoHeadlineRect(hRect);
      if (lRect) setVideoLogoRect(lRect);
      if (locRect) setVideoLocationRect(locRect);
      setVideoDateVisible(false);
      setVideoWatermarkTextEnabled(false);
      setVideoWatermarkLogoEnabled(false);
    }
  };

  // Stage 2: AI Gemini Multimodal Analysis
  const handleRunAiAnalysis = async () => {
    if (isAnalyzing) return;
    if (!sampleImage) {
      setFeedbackMsg({ type: 'error', text: 'कृपया पहले पैनल A में सैंपल ग्राफिक अपलोड करें।' });
      return;
    }
    setIsAnalyzing(true);
    setAnalysisStatusText('Gemini विज़न AI से सैंपल लेआउट का विश्लेषण हो रहा है...');
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token || isTokenExpired(token)) {
        token = await ensureAuthToken(true).catch(() => '');
      }
      if (!token) token = getAuthToken();
      let res = await requestAiFrameAnalysis(
        sampleImage,
        selectedRatio,
        token,
        primaryBackgroundAsset || undefined,
        generatorMode === 'video'
      );
      if (!res.success && res.error && (res.error.includes('401') || res.error.includes('प्रमाणीकरण'))) {
        const freshToken = await ensureAuthToken(true).catch(() => '');
        if (freshToken) {
          res = await requestAiFrameAnalysis(
            sampleImage,
            selectedRatio,
            freshToken,
            primaryBackgroundAsset || undefined,
            generatorMode === 'video'
          );
        }
      }
      if (res.success && res.result) {
        setAnalysisResult(res.result);
        applyAiAnalysisLayout(res.result);
        if (res.isFallback || res.warning) {
          setAnalysisStatusText(res.warning || 'कैलिब्रेटेड ज्यामितीय लेआउट सक्रिय किया गया है।');
        } else {
          setAnalysisStatusText('✅ विज़न विश्लेषण पूर्ण! तत्वों की पहचान कर लाइव प्रीव्यू में लागू कर दिया गया है।');
        }
      } else {
        setAnalysisStatusText(`❌ ${res.error || res.warning || 'AI विज़न विश्लेषण असफल रहा। कृपया पुनः प्रयास करें।'}`);
      }
    } catch (err: any) {
      setAnalysisStatusText(`❌ AI विश्लेषण में त्रुटि: ${err?.message || 'सर्वर से संपर्क नहीं हो सका'}। कृपया पुनः प्रयास करें।`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyAiAnalysis = () => {
    if (!analysisResult) return;
    applyAiAnalysisLayout(analysisResult);
    setFeedbackMsg({ type: 'success', text: 'AI लेआउट निर्देशांक सफलतापूर्वक लागू किए गए!' });
    setCurrentStage('ribbon_header_footer');
  };

  // Interactive Canvas Marking Engine Handlers (Pointer Event Engine with Touch & Mouse Drag)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Canvas pointer down for deselection or drawing
  };

  const handleLayerPointerDown = (layerId: string, handle: 'move' | 'nw' | 'ne' | 'se' | 'sw', e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedLayerId(layerId);
    if (isLayoutLocked) return;
    const targetLayer = layers.find((l) => l.id === layerId);
    if (!targetLayer) return;
    // In photo mode, footer is locked; in video mode, footer is movable!
    if (targetLayer.locked && targetLayer.type === 'footer' && generatorMode !== 'video') {
      return;
    }
    if (targetLayer.locked || (targetLayer.type === 'callout' && fullStoryCalloutConfig.isLocked)) return;

    setIsDraggingElement(true);
    setDragHandle(handle);
    setDragStartPos({ x: e.clientX, y: e.clientY });
    setInitialLayerRect({ ...targetLayer.rect });
  };

  const handleRotateActiveLayer = (deg: number) => {
    if (isLayoutLocked) return;
    if (!selectedLayerId) return;
    const cleanDeg = ((deg % 360) + 360) % 360;

    let updatedRect: any = null;
    setLayers((prev) =>
      prev.map((l) => {
        if (l.id !== selectedLayerId) return l;
        const w = l.rect.width;
        const h = l.rect.height;
        const rad = (cleanDeg * Math.PI) / 180;
        const halfEx = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
        const halfEy = (Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad))) / 2;

        const cx = l.rect.x + w / 2;
        const cy = l.rect.y + h / 2;
        const minX = safeZoneConfig.enabled ? safeZoneConfig.leftMarginPct : 0;
        const maxX = safeZoneConfig.enabled ? (100 - safeZoneConfig.rightMarginPct) : 100;
        const minY = safeZoneConfig.enabled ? safeZoneConfig.topMarginPct : 0;
        const footerHeightPct = footerConfig.footerHeightRatio * 100;
        const maxSafeY = safeZoneConfig.enabled ? (100 - safeZoneConfig.bottomMarginPct) : (100 - footerHeightPct);

        const minAllowedCx = minX + halfEx;
        const maxAllowedCx = maxX - halfEx;
        const minAllowedCy = minY + halfEy;
        const maxAllowedCy = maxSafeY - halfEy;

        const clampedCx = minAllowedCx > maxAllowedCx ? (minX + maxX) / 2 : Math.max(minAllowedCx, Math.min(maxAllowedCx, cx));
        const clampedCy = minAllowedCy > maxAllowedCy ? (minY + maxSafeY) / 2 : Math.max(minAllowedCy, Math.min(maxAllowedCy, cy));
        updatedRect = { ...l.rect, x: Math.round((clampedCx - w / 2) * 10) / 10, y: Math.round((clampedCy - h / 2) * 10) / 10 };

        return { ...l, rotation: cleanDeg, rect: updatedRect };
      })
    );

    if (selectedLayerId.startsWith('layer_photo_')) {
      const slotId = selectedLayerId.replace('layer_photo_', '');
      setPhotoSlots((prev) =>
        prev.map((s) => (s.id === slotId ? { ...s, rotation: cleanDeg, ...(updatedRect ? { rect: updatedRect } : {}) } : s))
      );
    } else if (selectedLayerId.startsWith('layer_text_')) {
      const slotId = selectedLayerId.replace('layer_text_', '');
      setTextSlots((prev) =>
        prev.map((s) => (s.id === slotId ? { ...s, rotation: cleanDeg, ...(updatedRect ? { rect: updatedRect } : {}) } : s))
      );
    } else if (selectedLayerId === 'layer_logo') {
      setHeaderConfig((prev) => ({ ...prev, logoRotation: cleanDeg, ...(updatedRect ? { logoRect: updatedRect } : {}) }));
    } else if (selectedLayerId === 'layer_location') {
      setHeaderConfig((prev) => ({ ...prev, locationRotation: cleanDeg, ...(updatedRect ? { locationRect: updatedRect } : {}) }));
    } else if (selectedLayerId === 'layer_date') {
      setHeaderConfig((prev) => ({ ...prev, dateRotation: cleanDeg, ...(updatedRect ? { dateRect: updatedRect } : {}) }));
    } else if (selectedLayerId === 'layer_watermark') {
      setWatermarkConfig((prev) => ({ ...prev, rotation: cleanDeg, ...(updatedRect ? { rect: updatedRect } : {}) }));
    } else if (selectedLayerId === 'layer_callout') {
      setFullStoryCalloutConfig((prev) => ({ ...prev, rotation: cleanDeg, ...(updatedRect ? { rect: updatedRect } : {}) }));
    }
  };

  const handleToggleLayerLock = (layerId: string) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, locked: !l.locked } : l))
    );
  };

  const handleToggleLayerVisibility = (layerId: string) => {
    if (isLayoutLocked) return;
    const target = layers.find((l) => l.id === layerId);
    if (!target) return;
    const nextVis = target.visible === false ? true : false;

    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, visible: nextVis } : l))
    );

    if (target.type === 'logo') setHeaderConfig((prev) => ({ ...prev, showLogo: nextVis }));
    if (target.type === 'location') setHeaderConfig((prev) => ({ ...prev, showLocation: nextVis }));
    if (target.type === 'date') setHeaderConfig((prev) => ({ ...prev, showDate: nextVis }));
    if (target.type === 'ribbon') setRibbonConfig((prev) => ({ ...prev, enabled: nextVis }));
    if (target.type === 'watermark') setWatermarkConfig((prev) => ({ ...prev, enabled: nextVis }));
    if (target.type === 'callout') setFullStoryCalloutConfig((prev) => ({ ...prev, enabled: nextVis }));
    if (target.type === 'powered_by') setPoweredByConfig((prev) => ({ ...prev, enabled: nextVis }));
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!canvasRef.current) return;
    const canvasBounds = canvasRef.current.getBoundingClientRect();

    if (isDraggingElement && dragStartPos && initialLayerRect && selectedLayerId) {
      const selectedLayer = layers.find((l) => l.id === selectedLayerId);
      if (!selectedLayer) return;

      const dxPx = e.clientX - dragStartPos.x;
      const dyPx = e.clientY - dragStartPos.y;
      const dxPct = (dxPx / canvasBounds.width) * 100;
      const dyPct = (dyPx / canvasBounds.height) * 100;

      const footerHeightPct = footerConfig.footerHeightRatio * 100;
      const maxY = 100 - footerHeightPct;

      let newRect = { ...initialLayerRect };
      if (dragHandle === 'move') {
        if (selectedLayer.type === 'footer') {
          if (generatorMode === 'video') {
            const newX = Math.max(0, Math.min(100 - initialLayerRect.width, initialLayerRect.x + dxPct));
            const newY = Math.max(0, Math.min(100 - initialLayerRect.height, initialLayerRect.y + dyPct));
            newRect = { ...initialLayerRect, x: Math.round(newX * 10) / 10, y: Math.round(newY * 10) / 10 };
            setFooterRect(newRect);
          } else {
            const newX = Math.max(0, Math.min(100 - initialLayerRect.width, initialLayerRect.x + dxPct));
            newRect = { ...initialLayerRect, x: newX, y: 100 - footerHeightPct };
          }
        } else {
          // Safe-zone boundary constraint accounting for element rotation
          const w = initialLayerRect.width;
          const h = initialLayerRect.height;
          const rot = (selectedLayer.rotation || 0) % 360;
          const rad = (rot * Math.PI) / 180;
          const halfEx = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
          const halfEy = (Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad))) / 2;

          const initCx = initialLayerRect.x + w / 2;
          const initCy = initialLayerRect.y + h / 2;
          const targetCx = initCx + dxPct;
          const targetCy = initCy + dyPct;

          const minX = safeZoneConfig.enabled ? safeZoneConfig.leftMarginPct : 0;
          const maxX = safeZoneConfig.enabled ? (100 - safeZoneConfig.rightMarginPct) : 100;
          const minY = safeZoneConfig.enabled ? safeZoneConfig.topMarginPct : 0;
          const maxSafeY = safeZoneConfig.enabled ? (100 - safeZoneConfig.bottomMarginPct) : maxY;

          const minAllowedCx = minX + halfEx;
          const maxAllowedCx = maxX - halfEx;
          const minAllowedCy = minY + halfEy;
          const maxAllowedCy = maxSafeY - halfEy;

          const clampedCx = minAllowedCx > maxAllowedCx ? (minX + maxX) / 2 : Math.max(minAllowedCx, Math.min(maxAllowedCx, targetCx));
          const clampedCy = minAllowedCy > maxAllowedCy ? (minY + maxSafeY) / 2 : Math.max(minAllowedCy, Math.min(maxAllowedCy, targetCy));

          newRect.x = Math.round((clampedCx - w / 2) * 10) / 10;
          newRect.y = Math.round((clampedCy - h / 2) * 10) / 10;
        }
      } else if (dragHandle === 'se') {
        newRect.width = Math.max(5, Math.min(100 - newRect.x, initialLayerRect.width + dxPct));
        newRect.height = Math.max(3, Math.min(maxY - newRect.y, initialLayerRect.height + dyPct));
      } else if (dragHandle === 'sw') {
        const potentialW = initialLayerRect.width - dxPct;
        if (potentialW > 5 && initialLayerRect.x + dxPct >= 0) {
          newRect.x = initialLayerRect.x + dxPct;
          newRect.width = potentialW;
        }
        newRect.height = Math.max(3, Math.min(maxY - newRect.y, initialLayerRect.height + dyPct));
      } else if (dragHandle === 'ne') {
        newRect.width = Math.max(5, Math.min(100 - newRect.x, initialLayerRect.width + dxPct));
        const potentialH = initialLayerRect.height - dyPct;
        if (potentialH > 3 && initialLayerRect.y + dyPct >= 0) {
          newRect.y = initialLayerRect.y + dyPct;
          newRect.height = potentialH;
        }
      }

      // Enforce Fixed Aspect Ratio Lock on Photo/Video boxes when resizing from corners
      if (
        dragHandle !== 'move' &&
        lockedBoxRatio !== 'free' &&
        (selectedLayer.type === 'photo' || selectedLayer.id === 'layer_main_video' || selectedLayer.id === 'layer_secondary_video')
      ) {
        const canvasAr = selectedRatio === '9:16' ? 9 / 16 : selectedRatio === '4:5' ? 4 / 5 : selectedRatio === '4:3' ? 4 / 3 : 1;
        const targetAr = lockedBoxRatio === '16:9' ? 16 / 9 : lockedBoxRatio === '4:3' ? 4 / 3 : lockedBoxRatio === '9:16' ? 9 / 16 : lockedBoxRatio === '4:5' ? 4 / 5 : 1;
        const lockedH = (newRect.width * canvasAr) / targetAr;
        if (newRect.y + lockedH <= maxY && lockedH >= 3) {
          newRect.height = Math.round(lockedH * 10) / 10;
        } else {
          const clampedH = Math.min(maxY - newRect.y, Math.max(3, lockedH));
          newRect.height = Math.round(clampedH * 10) / 10;
          newRect.width = Math.round(((clampedH * targetAr) / canvasAr) * 10) / 10;
        }
      } else if (dragHandle === 'nw') {
        const potentialW = initialLayerRect.width - dxPct;
        const potentialH = initialLayerRect.height - dyPct;
        if (potentialW > 5 && initialLayerRect.x + dxPct >= 0) {
          newRect.x = initialLayerRect.x + dxPct;
          newRect.width = potentialW;
        }
        if (potentialH > 3 && initialLayerRect.y + dyPct >= 0) {
          newRect.y = initialLayerRect.y + dyPct;
          newRect.height = potentialH;
        }
      }

      // Enforce Fixed Aspect Ratio Lock on Photo/Video boxes when resizing from corners
      if (
        dragHandle !== 'move' &&
        lockedBoxRatio !== 'free' &&
        (selectedLayer.type === 'photo' || selectedLayer.id === 'layer_main_video' || selectedLayer.id === 'layer_secondary_video')
      ) {
        const canvasAr = selectedRatio === '9:16' ? 9 / 16 : selectedRatio === '4:5' ? 4 / 5 : selectedRatio === '4:3' ? 4 / 3 : 1;
        const targetAr = lockedBoxRatio === '16:9' ? 16 / 9 : lockedBoxRatio === '4:3' ? 4 / 3 : lockedBoxRatio === '9:16' ? 9 / 16 : lockedBoxRatio === '4:5' ? 4 / 5 : 1;
        const lockedH = (newRect.width * canvasAr) / targetAr;
        if (newRect.y + lockedH <= maxY && lockedH >= 3) {
          newRect.height = Math.round(lockedH * 10) / 10;
        } else {
          const clampedH = Math.min(maxY - newRect.y, Math.max(3, lockedH));
          newRect.height = Math.round(clampedH * 10) / 10;
          newRect.width = Math.round(((clampedH * targetAr) / canvasAr) * 10) / 10;
        }
      }

      setLayers((prev) =>
        prev.map((l) => (l.id === selectedLayerId ? { ...l, rect: newRect } : l))
      );

      // Sync specific element state
      const cur = layers.find((l) => l.id === selectedLayerId);
      if (cur) {
        if (cur.type === 'logo') {
          setHeaderConfig((prev) => ({ ...prev, logoRect: newRect }));
          setVideoLogoRect(newRect);
        }
        if (cur.type === 'location') {
          setHeaderConfig((prev) => ({ ...prev, locationRect: newRect }));
          setVideoLocationRect(newRect);
        }
        if (cur.type === 'date') {
          setHeaderConfig((prev) => ({ ...prev, dateRect: newRect }));
          setVideoDateRect(newRect);
        }
        if (cur.type === 'ribbon') setRibbonConfig((prev) => ({ ...prev, rect: newRect }));
        if (cur.type === 'watermark') {
          setWatermarkConfig((prev) => ({ ...prev, rect: newRect }));
          setVideoWatermarkRect(newRect);
        }
        if (cur.type === 'callout') setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
        if (cur.type === 'powered_by') setPoweredByConfig((prev) => ({ ...prev, rect: newRect }));
        if (cur.type === 'footer') {
          if (generatorMode === 'video') {
            setFooterRect(newRect);
          } else {
            setFooterConfig((prev) => ({ ...prev, footerWidthPct: newRect.width }));
          }
        }
        if (cur.id === 'layer_main_video') {
          setVideoRect(newRect);
        }
        if (cur.id === 'layer_secondary_video') {
          setSecondaryVideoRect(newRect);
        }
        if (cur.id === 'layer_subheadline') {
          setSubheadlineRect(newRect);
        }
        if (cur.id === 'layer_png_overlay') {
          setPngOverlayRect(newRect);
        }
        if (cur.id === 'layer_speaker_box') {
          setSpeakerBoxRect(newRect);
        }
        if (cur.id.startsWith('layer_ribbon_')) {
          const ribId = cur.id.replace('layer_ribbon_', '');
          setVideoRibbonLayers((prev) => prev.map((r) => (r.id === ribId ? { ...r, rect: newRect } : r)));
        }
        if (cur.id.startsWith('layer_headline_')) {
          const hbId = cur.id.replace('layer_headline_', '');
          setHeadlineBlocks((prev) => prev.map((h) => (h.id === hbId ? { ...h, rect: newRect } : h)));
        }
        if (cur.id === 'layer_headline_main') {
          setVideoHeadlineRect(newRect);
          setTextSlots((prev) => prev.map((t, idx) => (idx === 0 ? { ...t, rect: newRect } : t)));
        }
        if (cur.type === 'photo' && cur.id.startsWith('layer_photo_')) {
          const slotId = cur.id.replace('layer_photo_', '');
          setPhotoSlots((prev) =>
            prev.map((s) => (s.id === slotId ? { ...s, rect: newRect } : s))
          );
        }
        if (cur.type === 'text' && cur.id.startsWith('layer_text_')) {
          const textId = cur.id.replace('layer_text_', '');
          setTextSlots((prev) =>
            prev.map((t) => (t.id === textId ? { ...t, rect: newRect } : t))
          );
        }
      }
    }
  };

  const handleCanvasPointerUp = () => {
    setIsDraggingElement(false);
    setDragHandle(null);
    setDragStartPos(null);
    setInitialLayerRect(null);
  };

  // Safe Zone Validation Warnings Calculation
  const safeZoneWarnings = useMemo(() => {
    if (!safeZoneConfig.enabled) return [];
    const warnings: string[] = [];
    const minX = safeZoneConfig.leftMarginPct;
    const maxX = 100 - safeZoneConfig.rightMarginPct;
    const minY = safeZoneConfig.topMarginPct;
    const maxY = 100 - safeZoneConfig.bottomMarginPct;

    if (generatorMode === 'video') {
      if (headlineMode === 'multiple' && headlineBlocks.length > 0) {
        headlineBlocks.filter((b) => b.visible !== false).forEach((hb, idx) => {
          if (hb.rect.x < minX || hb.rect.x + hb.rect.width > maxX) {
            warnings.push(`हेडलाइन ब्लॉक ${idx + 1} हॉरिजॉन्टल सेफ ज़ोन से बाहर जा रहा है`);
          }
          if (hb.rect.y < minY || hb.rect.y + hb.rect.height > maxY) {
            warnings.push(`हेडलाइन ब्लॉक ${idx + 1} वर्टिकल सेफ ज़ोन सीमा लांघ रहा है`);
          }
        });
      } else if (videoHeadlineRect) {
        if (videoHeadlineRect.x < minX || videoHeadlineRect.x + videoHeadlineRect.width > maxX) {
          warnings.push('वीडियो हेडलाइन हॉरिजॉन्टल सेफ ज़ोन से बाहर जा रही है');
        }
        if (videoHeadlineRect.y < minY || videoHeadlineRect.y + videoHeadlineRect.height > maxY) {
          warnings.push('वीडियो हेडलाइन वर्टिकल सेफ ज़ोन सीमा लांघ रही है');
        }
      }
      if (videoLogoRect && (videoLogoRect.x < minX || videoLogoRect.x + videoLogoRect.width > maxX || videoLogoRect.y < minY || videoLogoRect.y + videoLogoRect.height > maxY)) {
        warnings.push('चैनल लोगो सेफ ज़ोन सीमा के बाहर है');
      }
      if (videoLocationRect && (videoLocationRect.x < minX || videoLocationRect.x + videoLocationRect.width > maxX || videoLocationRect.y < minY || videoLocationRect.y + videoLocationRect.height > maxY)) {
        warnings.push('लोकेशन बैज सेफ ज़ोन सीमा के बाहर है');
      }
    } else {
      const headlineSlot = textSlots.find((t) => t.role === 'headline') || textSlots[0];
      if (headlineSlot) {
        if (headlineSlot.rect.x < minX || headlineSlot.rect.x + headlineSlot.rect.width > maxX) {
          warnings.push('हेडलाइन हॉरिजॉन्टल सेफ ज़ोन से बाहर जा रही है');
        }
        if (headlineSlot.rect.y < minY || headlineSlot.rect.y + headlineSlot.rect.height > maxY) {
          warnings.push('हेडलाइन वर्टिकल सेफ ज़ोन सीमा लांघ रही है');
        }
      }
    }
    return Array.from(new Set(warnings));
  }, [safeZoneConfig, textSlots, generatorMode, headlineMode, headlineBlocks, videoHeadlineRect, videoLogoRect, videoLocationRect]);

  // Statement Photo Left / Right Auto-Reflow
  const handleCutoutPositionChange = (pos: 'left' | 'right') => {
    setStatementCutoutPos(pos);
    if (pos === 'left') {
      setPhotoSlots((prev) =>
        prev.map((s) =>
          s.slotType === 'cutout'
            ? { ...s, rect: { x: 2, y: 46, width: 48, height: 47 } }
            : s
        )
      );
      setTextSlots((prev) =>
        prev.map((t) =>
          t.role === 'quote'
            ? { ...t, rect: { x: 44, y: 16, width: 52, height: 46 }, alignment: 'left' }
            : t.role === 'speaker_name'
            ? { ...t, rect: { x: 44, y: 68, width: 48, height: 7 }, alignment: 'left' }
            : t.role === 'speaker_designation'
            ? { ...t, rect: { x: 44, y: 76, width: 48, height: 6 }, alignment: 'left' }
            : t
        )
      );
    } else {
      setPhotoSlots((prev) =>
        prev.map((s) =>
          s.slotType === 'cutout'
            ? { ...s, rect: { x: 50, y: 46, width: 48, height: 47 } }
            : s
        )
      );
      setTextSlots((prev) =>
        prev.map((t) =>
          t.role === 'quote'
            ? { ...t, rect: { x: 4, y: 16, width: 48, height: 46 }, alignment: 'left' }
            : t.role === 'speaker_name'
            ? { ...t, rect: { x: 4, y: 68, width: 44, height: 7 }, alignment: 'left' }
            : t.role === 'speaker_designation'
            ? { ...t, rect: { x: 4, y: 76, width: 44, height: 6 }, alignment: 'left' }
            : t
        )
      );
    }
  };

  // Step 7: Full Resolution Authoritative Canonical Test Preview Download
  const handleDownloadTestPreview = async (formatOverride?: 'jpg' | 'png') => {
    const fmt = formatOverride || testDownloadFormat || 'jpg';
    try {
      // Ensure all Hindi Devanagari fonts are loaded before measuring/rendering (Part 6)
      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch {}
      }

      const canvas = document.createElement('canvas');
      const w = 1080;
      const h = selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 0. Base dark canvas (solid background, never fake checkerboard)
      ctx.fillStyle = '#0B1329';
      ctx.fillRect(0, 0, w, h);

      // LAYER 1: Photo Slots (Drawn at the bottom; skipped for Text Breaking or hidden photo layers)
      const isStage7TextBreaking = Boolean(
        newsFrameCategory === 'text_breaking' ||
        designCategory === 'Text Breaking'
      );
      const activeSlots = isStage7TextBreaking
        ? []
        : photoSlots.filter((slot) => {
            const pLayer = layers.find((l) => l.id === `layer_photo_${slot.id}`);
            return pLayer ? pLayer.visible !== false : true;
          });
      for (let i = 0; i < activeSlots.length; i++) {
        const slot = activeSlots[i];
        const testImgSrc = testPhotos[i] || samplePhotoPreview;
        const sx = (slot.rect.x / 100) * w;
        const sy = (slot.rect.y / 100) * h;
        const sw = (slot.rect.width / 100) * w;
        const sh = (slot.rect.height / 100) * h;
        const pRot = slot.rotation ?? 0;

        if (testImgSrc) {
          try {
            const pImg = await loadImageSafe(testImgSrc);
            ctx.save();
            ctx.beginPath();
            if (slot.cornerRadius) {
              const r = (slot.cornerRadius / 100) * sw;
              ctx.roundRect(sx, sy, sw, sh, r);
            } else {
              ctx.rect(sx, sy, sw, sh);
            }
            ctx.clip();

            if (pRot !== 0) {
              ctx.translate(sx + sw / 2, sy + sh / 2);
              ctx.rotate((pRot * Math.PI) / 180);
              ctx.translate(-(sx + sw / 2), -(sy + sh / 2));
            }

            const imgAspect = pImg.width / pImg.height;
            const slotAspect = sw / sh;
            let drawW = sw, drawH = sh, dx = sx, dy = sy;
            if (imgAspect > slotAspect) {
              drawW = sh * imgAspect;
              dx = sx - (drawW - sw) / 2;
            } else {
              drawH = sw / imgAspect;
              dy = sy - (drawH - sh) / 2;
            }
            ctx.drawImage(pImg, dx, dy, drawW, drawH);
            ctx.restore();
          } catch (err) {
            console.warn('Photo slot load error:', err);
          }
        } else {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(sx, sy, sw, sh);
          ctx.fillStyle = '#64748B';
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`फोटो स्लॉट ${i + 1}`, sx + sw / 2, sy + sh / 2);
        }
      }

      // LAYER 2: Panel B Original PNG Artwork (Drawn on top of photo)
      if (primaryBackgroundAsset) {
        try {
          const bgImg = await loadImageSafe(primaryBackgroundAsset);
          if (bgImg && bgImg.width > 0) {
            const primarySlot = activeSlots[0]?.rect || { x: 0, y: 0, width: 100, height: 60 };
            const tempC = document.createElement('canvas');
            tempC.width = w;
            tempC.height = h;
            const tCtx = tempC.getContext('2d');
            if (tCtx) {
              tCtx.drawImage(bgImg, 0, 0, w, h);
              removeFakeCheckerboardFromCanvas(tCtx, w, h, primarySlot);
              ctx.drawImage(tempC, 0, 0, w, h);
            } else {
              ctx.drawImage(bgImg, 0, 0, w, h);
            }
          }
        } catch (e) {
          console.warn('Panel B PNG Artwork load error in test download:', e);
        }
      }

      // LAYER 3: Main Headline (3 Lines Canonical Word-Wrapped Layout)
      const headlineSlot = textSlots[0] || {
        rect: { x: 7, y: 63, width: 86, height: 27 },
        backgroundColor: 'transparent',
        textColor: '#FFFFFF',
        fontSize: 70,
        fontFamily: 'Noto Sans Devanagari',
      };
      const hx = (headlineSlot.rect.x / 100) * w;
      const hy = (headlineSlot.rect.y / 100) * h;
      const hw = (headlineSlot.rect.width / 100) * w;
      const hh = (headlineSlot.rect.height / 100) * h;
      const hRot = headlineSlot.rotation ?? 0;

      if (headlineSlot.backgroundColor && headlineSlot.backgroundColor !== 'transparent') {
        ctx.fillStyle = headlineSlot.backgroundColor;
        ctx.fillRect(hx, hy, hw, hh);
      }

      const rawInput =
        testHeadline ||
        [dummyLine1, dummyLine2, dummyLine3].filter(Boolean).join('\n') ||
        'कृपया स्टेप 3 (हेडलाइन) में जाकर अपनी मुख्य खबर का शीर्षक दर्ज करें...';
      const textToDraw = normalizeHeadlineText(rawInput);

      const headlineAlign = (headlineSlot.alignment || 'center') as CanvasTextAlign;
      const paddedHw = Math.max(50, hw - 30);
      const targetFontSize = headlineSlot.fontSize || typographyFontSize || 70;
      const canonicalLayout = computeCanonicalHeadlineLayout({
        headline: textToDraw,
        fontFamily: headlineSlot.fontFamily || typographyFontFamily || 'Noto Sans Devanagari',
        aspectRatio: selectedRatio,
        isBreakingStyle: false,
        customBounds: { x: hx + 15, y: hy, width: paddedHw, height: hh },
        userFontSize: targetFontSize,
        customMaxLines: headlineSlot.maxLines || 3,
        alignment: headlineAlign as any,
        ctx,
      });

      ctx.save();
      // Clip to headline bounding area with a small safety margin
      ctx.beginPath();
      ctx.rect(hx - 2, hy - 2, hw + 4, hh + 4);
      ctx.clip();

      if (hRot !== 0) {
        ctx.translate(hx + hw / 2, hy + hh / 2);
        ctx.rotate((hRot * Math.PI) / 180);
        ctx.translate(-(hx + hw / 2), -(hy + hh / 2));
      }

      const textColor = headlineSlot.textColor || '#FFFFFF';
      const isBlack = textColor.toLowerCase() === '#000000' || textColor.toLowerCase() === 'black';
      ctx.fillStyle = textColor;
      ctx.font = `bold ${canonicalLayout.fontSize}px "${canonicalLayout.fontFamily}", "Noto Sans Devanagari", sans-serif`;
      ctx.textBaseline = 'middle';

      if (!isBlack) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }

      const lines = canonicalLayout.lines || [];
      const lineHeight = canonicalLayout.lineHeight || 60;

      lines.forEach((line: any, lIdx: number) => {
        const lineY = canonicalLayout.startY + lIdx * lineHeight;
        let totalLineWidth = 0;
        const spaceWidth = ctx.measureText(' ').width;
        const tokenWidths: number[] = [];

        const tokens: any[] = Array.isArray(line) ? line : [{ text: String(line || '') }];

        tokens.forEach((token: any, tIdx: number) => {
          const tText = typeof token === 'string' ? token : (token?.text || '');
          const tw = ctx.measureText(tText).width;
          tokenWidths.push(tw);
          totalLineWidth += tw;
          if (tIdx < tokens.length - 1) totalLineWidth += spaceWidth;
        });

        let curX = headlineAlign === 'center'
          ? Math.round(hx + (hw - totalLineWidth) / 2)
          : headlineAlign === 'left'
          ? Math.round(hx + 15)
          : Math.round(hx + hw - totalLineWidth - 15);

        // Safeguard to ensure text is never drawn outside [hx, hx + hw]
        curX = Math.max(hx + 5, Math.min(hx + hw - totalLineWidth - 5, curX));

        tokens.forEach((token: any, tIdx: number) => {
          const tText = typeof token === 'string' ? token : (token?.text || '');
          ctx.textAlign = 'left';
          ctx.fillText(tText, curX, lineY);
          curX += tokenWidths[tIdx] + spaceWidth;
        });
      });
      ctx.restore();

      const basePreviewLogoRect =
        generatorMode === 'video'
          ? (videoLogoRect || headerConfig.logoRect || { x: 5, y: 3.5, width: 16, height: 6 })
          : (headerConfig.logoRect || { x: 5, y: 3.5, width: 22, height: 9 });
      const basePreviewLocRect =
        generatorMode === 'video'
          ? (videoLocationRect || headerConfig.locationRect || { x: 5, y: 12, width: 26, height: 4.2 })
          : (headerConfig.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 });
      const { logoRect: effPreviewLogoRect, locationRect: effPreviewLocRect } = resolveVideoLogoAndLocationRects(
        basePreviewLogoRect,
        basePreviewLocRect,
        Boolean(allowLogoPositionSwitch && isStep7LogoSwapped)
      );

      // LAYER 4: Channel Logo
      if (headerConfig.showLogo) {
        const lRect = effPreviewLogoRect;
        const lx = (lRect.x / 100) * w;
        const ly = (lRect.y / 100) * h;
        const lw = (lRect.width / 100) * w;
        const lh = (lRect.height / 100) * h;
        const lRot = headerConfig.logoRotation ?? 0;
        try {
          const logoSrc = currentUser?.channelLogo || currentUser?.profileLogo || '/assets/breaking_news_wala_logo.png';
          let logoImg: HTMLImageElement;
          try {
            logoImg = await loadImageSafe(logoSrc);
          } catch {
            logoImg = await loadImageSafe('/assets/breaking_news_wala_logo.png');
          }
          if (logoImg && logoImg.width > 0) {
            ctx.save();
            if (lRot !== 0) {
              ctx.translate(lx + lw / 2, ly + lh / 2);
              ctx.rotate((lRot * Math.PI) / 180);
              ctx.translate(-(lx + lw / 2), -(ly + lh / 2));
            }
            const scale = (headerConfig.logoScalePct || 100) / 100;
            const targetW = lw * scale;
            const targetH = lh * scale;
            const lAspect = logoImg.width / logoImg.height;
            let drawW = targetW, drawH = targetH;
            if (lAspect > targetW / targetH) {
              drawH = targetW / lAspect;
            } else {
              drawW = targetH * lAspect;
            }
            const align = headerConfig.logoAlign || 'left';
            const dx = align === 'center' ? lx + (lw - drawW) / 2 : align === 'right' ? lx + lw - drawW : lx;
            const dy = ly + (lh - drawH) / 2;
            ctx.drawImage(logoImg, dx, dy, drawW, drawH);
            ctx.restore();
          }
        } catch (e) {
          console.warn('Channel Logo draw error in preview download:', e);
        }
      }

      // LAYER 5: Location Badge
      if (headerConfig.showLocation) {
        const locRect = effPreviewLocRect;
        const bx = (locRect.x / 100) * w;
        const by = (locRect.y / 100) * h;
        const bw = (locRect.width / 100) * w;
        const bh = (locRect.height / 100) * h;
        const locRot = headerConfig.locationRotation ?? 0;

        const badgeAsset =
          headerConfig.manualLocationAsset ||
          locationBadgeLibrary.find((b) => b.id === headerConfig.locationBadgeAssetId)?.url ||
          locationBadgeLibrary.find((b) => b.id === headerConfig.locationBadgeAssetId)?.assetUrl;

        ctx.save();
        if (locRot !== 0) {
          ctx.translate(bx + bw / 2, by + bh / 2);
          ctx.rotate((locRot * Math.PI) / 180);
          ctx.translate(-(bx + bw / 2), -(by + bh / 2));
        }

        let badgeDrawn = false;
        if (badgeAsset) {
          try {
            const bImg = await loadImageSafe(badgeAsset);
            if (bImg && bImg.width > 0) {
              const nw = bImg.width || 400;
              const nh = bImg.height || 100;

              // Smart 3-Slice horizontal stretching: Left pin/divider fixed, center stretches, right cap fixed
              const libBadge = locationBadgeLibrary.find(
                (b) => b.id === headerConfig.locationBadgeAssetId || (b.url || b.assetUrl) === badgeAsset
              );
              const leftSlicePct = headerConfig.sliceConfig?.leftWidthPct ?? libBadge?.sliceConfig?.leftWidthPct ?? 0.28;
              const rightSlicePct = headerConfig.sliceConfig?.rightWidthPct ?? libBadge?.sliceConfig?.rightWidthPct ?? 0.15;
              const pinW = Math.round(nw * leftSlicePct);
              const capW = Math.round(nw * rightSlicePct);
              const midW = Math.max(1, nw - pinW - capW);

              const leftDestW = (pinW / nh) * bh;
              const rightDestW = (capW / nh) * bh;
              const midDestW = Math.max(10, bw - leftDestW - rightDestW);

              ctx.drawImage(bImg, 0, 0, pinW, nh, bx, by, leftDestW, bh);
              ctx.drawImage(bImg, pinW, 0, midW, nh, bx + leftDestW, by, midDestW, bh);
              ctx.drawImage(bImg, nw - capW, 0, capW, nh, bx + leftDestW + midDestW, by, rightDestW, bh);
              badgeDrawn = true;

              const locText = dummyLocation || 'भोपाल';
              let locColor = headerConfig.locationTextColor || libBadge?.typographyConfig?.textColor || '#FFFFFF';

              // Text placed inside center stretchable compartment (never overlapping left pin)
              const tx = bx + leftDestW;
              const ty = by;
              const tw = midDestW;
              const th = bh;

              ctx.save();
              let fontSize = Math.max(14, Math.min(36, Math.round(th * 0.75)));
              ctx.font = `800 ${fontSize}px "Mukta", "Baloo 2", "Noto Sans Devanagari", sans-serif`;
              ctx.fillStyle = locColor || '#000000';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';

              // Dynamic text shrink if city name is long so it NEVER overflows
              let measuredW = ctx.measureText(locText).width;
              while (measuredW > tw - 4 && fontSize > 10) {
                fontSize -= 1;
                ctx.font = `800 ${fontSize}px "Mukta", "Baloo 2", "Noto Sans Devanagari", sans-serif`;
                measuredW = ctx.measureText(locText).width;
              }

              ctx.fillText(locText, tx + tw / 2, ty + th / 2);
              ctx.restore();
            }
          } catch (e) {
            console.warn('Failed to draw badge asset, falling back:', e);
          }
        }

        if (!badgeDrawn) {
          ctx.fillStyle = headerConfig.locationBgColor || '#DC2626';
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, bh / 2);
          ctx.fill();
          ctx.fillStyle = headerConfig.locationTextColor || '#FFFFFF';
          ctx.font = 'bold 22px "Noto Sans Devanagari", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`📍 ${dummyLocation || 'भोपाल'}`, bx + bw / 2, by + bh / 2);
        }
        ctx.restore();
      }

      // LAYER 6: Date Stamp
      if (headerConfig.showDate) {
        const dateRect = headerConfig.dateRect || { x: 5, y: 18.5, width: 34, height: 3.5 };
        const dx = (dateRect.x / 100) * w;
        const dy = (dateRect.y / 100) * h;
        const dw = (dateRect.width / 100) * w;
        const dh = (dateRect.height / 100) * h;
        const rot = headerConfig.dateRotation ?? 270;
        ctx.save();
        ctx.translate(dx + dw / 2, dy + dh / 2);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.fillStyle = headerConfig.dateTextColor || '#CBD5E1';
        ctx.font = 'bold 20px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const dateStr = new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
        ctx.fillText(dateStr, 0, 0);
        ctx.restore();
      }

      // LAYER 7: AI Watermark
      if (watermarkConfig.enabled) {
        const wm = watermarkConfig;
        const rotDeg = wm.rotation ?? 270;
        const op = wm.opacity ?? 0.85;
        const ww = ((wm.rect?.width ?? 15) / 100) * w;
        const wh = ((wm.rect?.height ?? 3) / 100) * h;
        let wx = ((wm.rect?.x ?? 74) / 100) * w + ww / 2;
        let wy = ((wm.rect?.y ?? 3.5) / 100) * h + wh / 2;
        ctx.save();
        ctx.globalAlpha = op;
        ctx.translate(wx, wy);
        ctx.rotate((rotDeg * Math.PI) / 180);
        ctx.fillStyle = wm.textColor || '#FFFFFF';
        ctx.font = 'bold 20px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wm.customText || wm.label || 'AI GENERATED', 0, 0);
        ctx.restore();
      }

      // LAYER 8: Full Story Callout
      if (fullStoryCalloutConfig.enabled) {
        const cRect = fullStoryCalloutConfig.rect || { x: 50, y: 85, width: 40, height: 4 };
        const cx = (cRect.x / 100) * w;
        const cy = (cRect.y / 100) * h;
        const cw = (cRect.width / 100) * w;
        const ch = (cRect.height / 100) * h;
        const cRot = fullStoryCalloutConfig.rotation ?? 0;

        const calloutAsset =
          fullStoryCalloutConfig.manualCalloutAsset ||
          manualCalloutAssetUrl ||
          calloutLibrary.find((c) => c.id === fullStoryCalloutConfig.calloutAssetId)?.url ||
          calloutLibrary.find((c) => c.id === fullStoryCalloutConfig.calloutAssetId)?.assetUrl;

        ctx.save();
        if (cRot !== 0) {
          ctx.translate(cx + cw / 2, cy + ch / 2);
          ctx.rotate((cRot * Math.PI) / 180);
          ctx.translate(-(cx + cw / 2), -(cy + ch / 2));
        }

        let calloutDrawn = false;
        if (calloutAsset) {
          try {
            const cImg = await loadImageSafe(calloutAsset);
            if (cImg && cImg.width > 0) {
              const cAspect = cImg.width / cImg.height;
              const boxAspect = cw / ch;
              let dw = cw, dh = ch;
              if (cAspect > boxAspect) {
                dh = cw / cAspect;
              } else {
                dw = ch * cAspect;
              }
              const dx = cx + (cw - dw) / 2;
              const dy = cy + (ch - dh) / 2;
              ctx.drawImage(cImg, dx, dy, dw, dh);
              calloutDrawn = true;
            }
          } catch (e) {
            console.warn('Failed to draw callout asset, falling back:', e);
          }
        }

        if (!calloutDrawn) {
          ctx.fillStyle = fullStoryCalloutConfig.bgColor || '#F59E0B';
          ctx.beginPath();
          ctx.roundRect(cx, cy, cw, ch, 6);
          ctx.fill();
          ctx.fillStyle = fullStoryCalloutConfig.textColor || '#0F172A';
          ctx.font = 'bold 22px "Noto Sans Devanagari", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            dummyCalloutText || fullStoryCalloutConfig.text || 'पूरी खबर डिस्क्रिप्शन में पढ़ें',
            cx + cw / 2,
            cy + ch / 2
          );
        }
        ctx.restore();
      }

      // LAYER 8.5: Partition / Divider Lines (Up to 3)
      if (dividerLines.length > 0) {
        dividerLines.filter((dl) => dl.enabled !== false).slice(0, 3).forEach((dl) => {
          const dx = (dl.rect.x / 100) * w;
          const dy = (dl.rect.y / 100) * h;
          const dw = (dl.rect.width / 100) * w;
          const dh = Math.max(2, (dl.rect.height / 100) * h);
          ctx.save();
          ctx.globalAlpha = dl.opacity ?? 0.9;
          if (dl.style === 'gradient') {
            const grad = ctx.createLinearGradient(dx, dy, dx + dw, dy);
            grad.addColorStop(0, 'rgba(255,255,255,0)');
            grad.addColorStop(0.2, dl.color || '#FACC15');
            grad.addColorStop(0.8, dl.color || '#FACC15');
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(dx, dy, dw, dh);
          } else if (dl.style === 'dashed') {
            ctx.strokeStyle = dl.color || '#FACC15';
            ctx.lineWidth = dh;
            ctx.setLineDash([12, 8]);
            ctx.beginPath();
            ctx.moveTo(dx, dy + dh / 2);
            ctx.lineTo(dx + dw, dy + dh / 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = dl.color || '#FACC15';
            ctx.fillRect(dx, dy, dw, dh);
          }
          ctx.restore();
        });
      }

      // LAYER 9: Permanent Protected Master Admin Brand Footer
      const fRatio = footerConfig.footerHeightRatio || (selectedRatio === '4:5' ? 0.08 : 0.065);
      const fh = Math.round(fRatio * h);
      const fw = Math.round(((footerConfig.footerWidthPct || 100) / 100) * w);
      const fx = Math.round((w - fw) / 2);
      const fy = h - fh;

      let footerBg = footerMode === 'png_footer'
        ? 'transparent'
        : (primaryFooterColor || footerConfig.primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF');
      if (footerMode === 'branding' && bannedFooterColor && footerBg.trim().toLowerCase() === bannedFooterColor.trim().toLowerCase()) {
        footerBg = '#0B1329';
      }

      const hexClean = footerBg.replace('#', '').trim();
      let isLightBg = true;
      if (hexClean.length === 6) {
        const r = parseInt(hexClean.substring(0, 2), 16);
        const g = parseInt(hexClean.substring(2, 4), 16);
        const b = parseInt(hexClean.substring(4, 6), 16);
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        isLightBg = lum >= 0.5;
      }
      const footerTextColor = footerConfig.footerTextColor || (isLightBg ? '#0A0A0A' : '#FFFFFF');
      const footerIconStyle = (footerConfig as any).footerIconStyle || 'color';

      // Master Admin Sample Footer (PNG Footer Transparent Mode vs Branding Bar)
      await drawThemeFooterBar(
        ctx,
        w,
        h,
        fh,
        '@breakingnewswala',
        '+91 96698 02408',
        footerMode === 'png_footer' && pngFooterUrl ? pngFooterUrl : undefined,
        'breakingnewswala.com',
        ['youtube', 'facebook', 'instagram', 'twitter'],
        true,
        footerBg,
        footerTextColor,
        footerIconStyle,
        true,
        footerMode === 'png_footer' ? { ...footerConfig, footerMode: 'png_footer', isTransparentBg: true, footerBgColor: 'transparent' } : footerConfig
      );

      // Trigger direct download (Part 7: Supports both JPG and lossless PNG)
      const isPng = fmt === 'png';
      const dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.95);
      const ext = isPng ? 'png' : 'jpg';
      const link = document.createElement('a');
      link.download = `Test_Frame_${frameName ? frameName.replace(/\s+/g, '_') : 'Preview'}_${Date.now()}.${ext}`;
      link.href = dataUrl;
      link.click();
      setFeedbackMsg({ type: 'success', text: `टेस्ट प्रीव्यू (${ext.toUpperCase()}) सफलतापूर्वक डाउनलोड हो गया!` });
    } catch (err: any) {
      console.error('Download test preview error:', err);
      setFeedbackMsg({ type: 'error', text: `डाउनलोड त्रुटि: ${err.message || 'कैनवास डाउनलोड विफल'}` });
    }
  };

  // Step 7: Direct Test Video Download (actual playable video with frame overlay)
  const handleDownloadTestVideo = async () => {
    setIsExportingTestVideo(true);
    setFeedbackMsg(null);
    let offscreenCanvas: HTMLCanvasElement | null = null;
    let tempVideo: HTMLVideoElement | null = null;
    let animId: number | null = null;
    let backupIntervalId: any = null;

    try {
      const w = selectedRatio === '4:3' ? 1440 : 1080;
      const h = selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080;

      offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = w;
      offscreenCanvas.height = h;
      offscreenCanvas.style.position = 'fixed';
      offscreenCanvas.style.left = '0px';
      offscreenCanvas.style.top = '0px';
      offscreenCanvas.style.width = '1px';
      offscreenCanvas.style.height = '1px';
      offscreenCanvas.style.opacity = '0.01';
      offscreenCanvas.style.pointerEvents = 'none';
      offscreenCanvas.style.zIndex = '-1';
      document.body.appendChild(offscreenCanvas);

      const ctx = offscreenCanvas.getContext('2d');
      if (!ctx) throw new Error('कैनवास संदर्भ उपलब्ध नहीं है');

      tempVideo = document.createElement('video');
      tempVideo.crossOrigin = 'anonymous';
      tempVideo.muted = true;
      tempVideo.playsInline = true;
      tempVideo.loop = true;
      tempVideo.src = sampleVideoPreview || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
      await new Promise<void>((resolve) => {
        tempVideo!.onloadeddata = () => resolve();
        tempVideo!.onerror = () => resolve();
        setTimeout(resolve, 3000);
      });
      try {
        await tempVideo.play();
      } catch {}

      let frameOverlayImg: HTMLImageElement | null = null;
      const framePngUrl = primaryBackgroundAsset || sampleImage;
      if (framePngUrl) {
        try {
          frameOverlayImg = new Image();
          frameOverlayImg.crossOrigin = 'anonymous';
          frameOverlayImg.src = framePngUrl;
          await new Promise<void>((resolve) => {
            if (frameOverlayImg!.complete && frameOverlayImg!.naturalWidth > 0) return resolve();
            frameOverlayImg!.onload = () => resolve();
            frameOverlayImg!.onerror = () => resolve();
            setTimeout(resolve, 2000);
          });
        } catch {}
      }

      let logoImg: HTMLImageElement | null = null;
      const logoSrc = videoLogoUrl || currentUser?.channelLogo || currentUser?.profileLogo || '/assets/breaking_news_wala_logo.png';
      if (logoSrc) {
        try {
          logoImg = new Image();
          logoImg.crossOrigin = 'anonymous';
          logoImg.src = logoSrc;
          await new Promise<void>((resolve) => {
            if (logoImg!.complete && logoImg!.naturalWidth > 0) return resolve();
            logoImg!.onload = () => resolve();
            logoImg!.onerror = () => resolve();
            setTimeout(resolve, 1500);
          });
        } catch {}
      }

      let calloutImg: HTMLImageElement | null = null;
      const calloutSrc = manualCalloutAssetUrl || fullStoryCalloutConfig?.manualCalloutAsset;
      if (calloutSrc) {
        try {
          calloutImg = new Image();
          calloutImg.crossOrigin = 'anonymous';
          calloutImg.src = calloutSrc;
          await new Promise<void>((resolve) => {
            if (calloutImg!.complete && calloutImg!.naturalWidth > 0) return resolve();
            calloutImg!.onload = () => resolve();
            calloutImg!.onerror = () => resolve();
            setTimeout(resolve, 1500);
          });
        } catch {}
      }

      const captureStreamFn = offscreenCanvas.captureStream || (offscreenCanvas as any).mozCaptureStream;
      if (!captureStreamFn || typeof MediaRecorder === 'undefined') {
        throw new Error('ब्राउज़र में वीडियो रिकॉर्डिंग समर्थित नहीं है।');
      }

      const stream = captureStreamFn.call(offscreenCanvas, 30);
      let mimeType = 'video/webm';
      const preferredMimes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      for (const m of preferredMimes) {
        if (MediaRecorder.isTypeSupported(m)) {
          mimeType = m;
          break;
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6000000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
        };
        recorder.onerror = (e) => reject(e);
      });

      recorder.start(100);

      const startTime = Date.now();
      const durationMs = 3500;

      await new Promise<void>((resolve) => {
        const drawFrame = () => {
          if (Date.now() - startTime >= durationMs) {
            resolve();
            return;
          }

          // 1. Background fill
          ctx.fillStyle = primaryBackgroundHex || '#0B1329';
          ctx.fillRect(0, 0, w, h);

          // 2. Moving Video Clip in configured videoRect
          const vx = (videoRect.x / 100) * w;
          const vy = (videoRect.y / 100) * h;
          const vw = (videoRect.width / 100) * w;
          const vh = (videoRect.height / 100) * h;
          ctx.save();
          ctx.beginPath();
          ctx.rect(vx, vy, vw, vh);
          ctx.clip();
          if (tempVideo && tempVideo.readyState >= 2) {
            ctx.drawImage(tempVideo, vx, vy, vw, vh);
          } else {
            ctx.fillStyle = '#1E293B';
            ctx.fillRect(vx, vy, vw, vh);
          }
          ctx.restore();

          // 3. Frame Overlay Artwork (punch cutout over videoRect so video never gets hidden)
          if (frameOverlayImg && frameOverlayImg.complete && frameOverlayImg.naturalWidth > 0) {
            drawOverlayWithVideoCutout(ctx, frameOverlayImg, w, h, videoRect);
          }

          const rawBaseLogoR = generatorMode === 'video' ? (videoLogoRect || { x: 5, y: 3.5, width: 16, height: 6 }) : (headerConfig.logoRect || { x: 5, y: 3.5, width: 22, height: 9 });
          const rawBaseLocR = generatorMode === 'video' ? (videoLocationRect || { x: 5, y: 12, width: 26, height: 4.2 }) : (headerConfig.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 });
          const { logoRect: swappedLogoR, locationRect: swappedLocR } = resolveVideoLogoAndLocationRects(
            rawBaseLogoR,
            rawBaseLocR,
            Boolean(allowLogoPositionSwitch && isStep7LogoSwapped)
          );

          // 4. Channel Logo
          if (headerConfig.showLogo !== false) {
            const lRect = safeZoneConfig.enabled ? clampRectToSafeZone(swappedLogoR, safeZoneConfig) : swappedLogoR;
            const lx = (lRect.x / 100) * w;
            const ly = (lRect.y / 100) * h;
            const lw = (lRect.width / 100) * w;
            const lh = (lRect.height / 100) * h;
            if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
              const aspect = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
              let dw = lw;
              let dh = dw / Math.max(0.1, aspect);
              if (dh > lh) {
                dh = lh;
                dw = dh * aspect;
              }
              ctx.drawImage(logoImg, lx + (lw - dw) / 2, ly + (lh - dh) / 2, dw, dh);
            } else {
              ctx.fillStyle = '#DC2626';
              ctx.fillRect(lx, ly, lw, lh);
              ctx.fillStyle = '#FFFFFF';
              ctx.font = `bold ${Math.round(14 * (w / 1080))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('NEWS LOGO', lx + lw / 2, ly + lh / 2);
            }
          }

          // 5. Location Badge
          if (headerConfig.showLocation !== false) {
            const locRect = safeZoneConfig.enabled ? clampRectToSafeZone(swappedLocR, safeZoneConfig) : swappedLocR;
            const lox = (locRect.x / 100) * w;
            const loy = (locRect.y / 100) * h;
            const low = (locRect.width / 100) * w;
            const loh = (locRect.height / 100) * h;
            ctx.fillStyle = headerConfig.locationBgColor || '#DC2626';
            ctx.beginPath();
            ctx.roundRect(lox, loy, low, loh, 8);
            ctx.fill();
            ctx.fillStyle = headerConfig.locationTextColor || '#FFFFFF';
            ctx.font = `bold ${Math.round(14 * (w / 1080))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`📍 ${dummyLocation || 'भोपाल'}`, lox + low / 2, loy + loh / 2);
          }

          // 6. Watermark
          const showWm = generatorMode === 'video' ? (videoWatermarkTextEnabled || videoWatermarkLogoEnabled) : watermarkConfig.enabled;
          if (showWm) {
            const wmRect = (generatorMode === 'video' ? videoWatermarkRect : watermarkConfig.rect) || { x: 70, y: 3.5, width: 25, height: 3.5 };
            const wx = (wmRect.x / 100) * w;
            const wy = (wmRect.y / 100) * h;
            const ww = (wmRect.width / 100) * w;
            const wh = (wmRect.height / 100) * h;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.beginPath();
            ctx.roundRect(wx, wy, ww, wh, 6);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold ${Math.round(12 * (w / 1080))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(videoWatermarkText || watermarkConfig.label || 'AI NEWS MAKER', wx + ww / 2, wy + wh / 2);
          }

          // 7. Ribbons
          if (generatorMode === 'video' && videoRibbonLayers.length > 0) {
            for (const r of videoRibbonLayers.filter((rb) => rb.visible !== false)) {
              const rx = (r.rect.x / 100) * w;
              const ry = (r.rect.y / 100) * h;
              const rw = (r.rect.width / 100) * w;
              const rh = (r.rect.height / 100) * h;
              ctx.fillStyle = r.backgroundColor || '#DC2626';
              ctx.fillRect(rx, ry, rw, rh);
              ctx.fillStyle = r.textColor || '#FFFFFF';
              ctx.font = `bold ${Math.round(14 * (w / 1080))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(r.text || 'BREAKING NEWS', rx + rw / 2, ry + rh / 2);
            }
          }

          // 8. Full Story Callout
          if (fullStoryCalloutConfig.enabled) {
            const cRect = fullStoryCalloutConfig.rect || { x: 10, y: 85, width: 80, height: 3.5 };
            const cx = (cRect.x / 100) * w;
            const cy = (cRect.y / 100) * h;
            const cw = (cRect.width / 100) * w;
            const ch = (cRect.height / 100) * h;
            if (calloutImg && calloutImg.complete && calloutImg.naturalWidth > 0) {
              ctx.drawImage(calloutImg, cx, cy, cw, ch);
            } else {
              ctx.fillStyle = fullStoryCalloutConfig.bgColor || '#DC2626';
              ctx.beginPath();
              ctx.roundRect(cx, cy, cw, ch, 8);
              ctx.fill();
              ctx.fillStyle = fullStoryCalloutConfig.textColor || '#FFFFFF';
              ctx.font = `bold ${Math.round(14 * (w / 1080))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(dummyCalloutText || fullStoryCalloutConfig.text || '📢 पूरी खबर डिस्क्रिप्शन में', cx + cw / 2, cy + ch / 2);
            }
          }

          // 9. Headline (Word-wrapped cleanly into 2/3 lines inside Safe Zone)
          const headlineText = (dummyLine1 || dummyLine2 || dummyLine3 ? `${dummyLine1} ${dummyLine2} ${dummyLine3}`.trim() : testHeadline) || 'AI NEWS MAKER - टेस्ट वीडियो फ्रेम प्रीव्यू';
          const tSlot = textSlots[0] || { rect: videoHeadlineRect || { x: 7, y: 63, width: 86, height: 27 }, fontSize: typographyFontSize || 48, textColor: '#FFFFFF', fontFamily: typographyFontFamily || 'Noto Sans Devanagari', alignment: 'center' };
          if (generatorMode === 'video' && headlineMode === 'multiple' && headlineBlocks.length > 0) {
            for (const hb of headlineBlocks.filter((b) => b.visible !== false)) {
              const bRect = clampRectToSafeZone(hb.rect, safeZoneConfig);
              const bx = (bRect.x / 100) * w;
              const by = (bRect.y / 100) * h;
              const bw = (bRect.width / 100) * w;
              const bh = (bRect.height / 100) * h;
              const bgC = hb.backgroundColor || hb.bgColor;
              if (bgC && bgC !== 'transparent') {
                ctx.fillStyle = bgC;
                ctx.fillRect(bx, by, bw, bh);
              }
              const fSz = Math.max(16, Math.round((hb.fontSize || 34) * (w / 1080)));
              ctx.font = `bold ${fSz}px "${hb.fontFamily || typographyFontFamily || 'Noto Sans Devanagari'}", sans-serif`;
              ctx.fillStyle = hb.textColor || '#FFFFFF';
              ctx.textAlign = (hb.alignment || 'center') as CanvasTextAlign;
              ctx.textBaseline = 'middle';
              const wrapped = wrapBalancedHeadlineLines(hb.text || headlineText, Math.max(12, Math.floor(bw / (fSz * 0.56))), 2);
              const lhPx = Math.round(fSz * 1.25);
              const startY = by + (bh - wrapped.length * lhPx) / 2 + lhPx / 2;
              const anchorX = hb.alignment === 'left' ? bx + 12 : hb.alignment === 'right' ? bx + bw - 12 : bx + bw / 2;
              wrapped.forEach((ln, idx) => ctx.fillText(ln, anchorX, startY + idx * lhPx, Math.max(40, bw - 20)));
            }
          } else {
            const rawHRect = generatorMode === 'video' ? (videoHeadlineRect || tSlot.rect) : tSlot.rect;
            const hRect = clampRectToSafeZone(rawHRect, safeZoneConfig);
            const hx = (hRect.x / 100) * w;
            const hy = (hRect.y / 100) * h;
            const hw = (hRect.width / 100) * w;
            const hh = (hRect.height / 100) * h;
            const maxLines = (generatorMode === 'video' ? headlineLineCount : (tSlot as any).maxLines) || 3;
            const targetF = Math.max(18, Math.round(((tSlot as any).fontSize || typographyFontSize || 48) * (w / 1080)));
            const testLines = wrapBalancedHeadlineLines(headlineText, Math.max(10, Math.floor((hw - 20) / (targetF * 0.54))), maxLines === 2 ? 2 : 3);
            const fitF = testLines.length * targetF * 1.32 > hh - 10 ? Math.max(16, Math.floor((hh - 10) / (testLines.length * 1.34))) : targetF;
            const finalLines = wrapBalancedHeadlineLines(headlineText, Math.max(10, Math.floor((hw - 20) / (fitF * 0.54))), maxLines === 2 ? 2 : 3);
            ctx.save();
            ctx.beginPath();
            ctx.rect(hx, hy, hw, hh);
            ctx.clip();
            if ((tSlot as any).backgroundColor && (tSlot as any).backgroundColor !== 'transparent') {
              ctx.fillStyle = (tSlot as any).backgroundColor;
              ctx.fillRect(hx, hy, hw, hh);
            }
            ctx.font = `bold ${fitF}px "${(tSlot as any).fontFamily || typographyFontFamily || 'Noto Sans Devanagari'}", sans-serif`;
            ctx.fillStyle = tSlot.textColor || '#FFFFFF';
            const hAlign = ((tSlot as any).alignment || 'center') as CanvasTextAlign;
            ctx.textAlign = hAlign;
            ctx.textBaseline = 'middle';
            const lhPx = Math.round(fitF * 1.32);
            const startY = hy + (hh - finalLines.length * lhPx) / 2 + lhPx / 2;
            const anchorX = hAlign === 'left' ? hx + 12 : hAlign === 'right' ? hx + hw - 12 : hx + hw / 2;
            finalLines.forEach((ln, idx) => ctx.fillText(ln, anchorX, startY + idx * lhPx, Math.max(40, hw - 24)));
            ctx.restore();
          }

          // 10. Footer Bar (Honoring movable footerRect and primaryFooterColor)
          const fRatio = footerConfig.footerHeightRatio || (selectedRatio === '4:5' ? 0.08 : 0.065);
          const fIsVid = generatorMode === 'video';
          const fw = Math.round(((fIsVid ? footerRect.width : (footerConfig.footerWidthPct || 100)) / 100) * w);
          const fh = Math.round(fIsVid ? (footerRect.height / 100) * h : fRatio * h);
          const fx = fIsVid ? Math.round((footerRect.x / 100) * w) : Math.round((w - fw) / 2);
          const fy = fIsVid ? Math.round((footerRect.y / 100) * h) : h - fh;
          const resolvedFooterBg = primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF';
          ctx.fillStyle = resolvedFooterBg;
          ctx.fillRect(fx, fy, fw, fh);
          ctx.fillStyle = footerConfig.footerTextColor || (resolvedFooterBg.toLowerCase() === '#ffffff' ? '#0A0A0A' : '#FFFFFF');
          ctx.font = `bold ${Math.round(18 * (w / 1080))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('BREAKING NEWS WALA | AI NEWS MAKER', fx + fw / 2, fy + fh / 2);

          try {
            const vTrack = stream.getVideoTracks()[0];
            if (vTrack && (vTrack as any).requestFrame) {
              (vTrack as any).requestFrame();
            }
          } catch {}

          animId = requestAnimationFrame(drawFrame);
        };

        animId = requestAnimationFrame(drawFrame);
        backupIntervalId = setInterval(drawFrame, 33);
      });

      if (animId) cancelAnimationFrame(animId);
      if (backupIntervalId) clearInterval(backupIntervalId);

      if (recorder.state === 'recording') {
        recorder.stop();
      }

      const videoBlob = await recordPromise;
      if (!videoBlob || videoBlob.size < 1000) {
        throw new Error('वीडियो रेंडरिंग विफल या शून्य आकार का वीडियो प्राप्त हुआ।');
      }

      const ext = videoBlob.type.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(videoBlob);
      const link = document.createElement('a');
      link.download = `test-video-frame-${frameName ? frameName.replace(/\s+/g, '_') : 'preview'}-${Date.now()}.${ext}`;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      setFeedbackMsg({ type: 'success', text: `✅ टेस्ट वीडियो (${ext.toUpperCase()}) सफलतापूर्वक डाउनलोड हो गया!` });
    } catch (err: any) {
      console.error('Test video export error:', err);
      setFeedbackMsg({ type: 'error', text: `वीडियो डाउनलोड त्रुटि: ${err.message || 'वीडियो निर्यात विफल'}` });
    } finally {
      if (animId) cancelAnimationFrame(animId);
      if (backupIntervalId) clearInterval(backupIntervalId);
      if (tempVideo) {
        try { tempVideo.pause(); } catch {}
      }
      if (offscreenCanvas && offscreenCanvas.parentNode) {
        try { offscreenCanvas.parentNode.removeChild(offscreenCanvas); } catch {}
      }
      setIsExportingTestVideo(false);
    }
  };

  // Step 8: Save & Publish Handler
  const handleSaveAndPublish = async () => {
    if (!frameName.trim()) {
      setFeedbackMsg({ type: 'error', text: 'कृपया फ्रेम का नाम दर्ज करें।' });
      return;
    }

    if (isFooterColorConflict) {
      setFeedbackMsg({ type: 'error', text: 'प्राइमरी फुटर रंग और प्रतिबंधित (Banned) फुटर रंग समान नहीं हो सकते! कृपया अलग रंग चुनें।' });
      return;
    }

    setIsSaving(true);
    setFeedbackMsg(null);

    const shrinkDataUrl = async (url?: string, maxDim = 640, quality = 0.72): Promise<string> => {
      if (!url || !url.startsWith('data:image/') || url.length < 90000) return url || '';
      try {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = url;
        });
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const cw = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
        const ch = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        if (!ctx) return url;
        ctx.drawImage(img, 0, 0, cw, ch);
        const isPng = url.startsWith('data:image/png');
        const out = c.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality);
        return out.length < url.length ? out : url;
      } catch {
        return url;
      }
    };

    const safeSampleImg = await shrinkDataUrl(sampleImage, 540, 0.65);
    const safeSamplePhoto = await shrinkDataUrl(samplePhotoPreview, 540, 0.68);
    const safePackageBg = await shrinkDataUrl(samplePackageBgUrl, 540, 0.68);
    const safePrimaryBg = await shrinkDataUrl(primaryBackgroundAsset, 720, 0.72);

    const isVideo = generatorMode === 'video';
    const effectiveSaveLogoUrl = videoLogoUrl || currentUser?.channelLogo || currentUser?.profileLogo || '';
    const derivedLogoType: 'png' | 'gif' =
      /\.gif(\?|#|$)/i.test(effectiveSaveLogoUrl) || /^data:image\/gif/i.test(effectiveSaveLogoUrl) ? 'gif' : 'png';
    const finalVersion = initialFrame?.id ? (initialFrame.version || 1) + 1 : 1;
    const isEditingApproved = Boolean(initialFrame?.id && initialFrame.approvalStatus === 'APPROVED' && !initialFrame.isTestFrame);
    const keepAsTestFrame = designCategory === 'TEST_FRAMES';
    const categoryFromMode =
      newsFrameCategory === 'suvichar'
        ? 'Suvichar'
        : newsFrameCategory === 'health'
        ? 'Health'
        : newsFrameCategory === 'bollywood'
        ? 'Bollywood'
        : newsFrameCategory === 'text_breaking'
        ? 'Text Breaking'
        : newsFrameCategory === 'package_frame'
        ? 'Package Frames'
        : newsFrameCategory === 'bayanbazi'
        ? 'बयानबाज़ी फ्रेम'
        : 'Regular Frames';
    const resolvedTargetCat = designCategory !== 'TEST_FRAMES'
      ? designCategory
      : (testFrameTargetCategory || ((initialFrame as any)?.targetCategory && (initialFrame as any).targetCategory !== 'TEST_FRAMES' ? (initialFrame as any).targetCategory : categoryFromMode));
    const templateData: Partial<DynamicFrameTemplate> = {
      ...(initialFrame?.id ? { id: initialFrame.id } : {}),
      name: frameName.trim(),
      description: frameDescription.trim(),
      frameMode: isVideo ? 'video' : 'photo',
      frameType: isVideo ? 'video' : selectedRatio === '9:16' ? 'story' : 'graphic',
      videoTargetMode: isVideo ? videoTargetMode : undefined,
      aspectRatio: selectedRatio,
      canvasWidth: selectedRatio === '4:3' ? 1440 : 1080,
      canvasHeight: selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080,
      sampleReferenceUrl: safeSampleImg.length > 180000 ? '' : safeSampleImg,
      samplePhotoUrl: safeSamplePhoto.length > 220000 ? '' : safeSamplePhoto,
      packageBgPhoto: safePackageBg || undefined,
      sampleVideoUrl: sampleVideoPreview,
      primaryBackgroundAsset: safePrimaryBg || undefined,
      primaryBackgroundMode: 'image',
      primaryBackgroundHex,
      previewImageUrl: safePrimaryBg || (safeSampleImg.length > 180000 ? '' : safeSampleImg),
      primaryFooterColor: (footerMode === 'png_footer' || footerConfig.isTransparentBg) ? 'transparent' : primaryFooterColor,
      bannedFooterColor: footerMode === 'branding' ? (bannedFooterColors[0] || '') : '',
      bannedFooterColors: footerMode === 'branding' ? bannedFooterColors : [],
      footerMode,
      customFooterId: footerMode === 'custom_footer' ? selectedCustomFooterId : undefined,
      customFooterPngUrl: footerMode === 'png_footer' ? (pngFooterUrl || undefined) : undefined,
      isTestFrame: keepAsTestFrame,
      approvalStatus: keepAsTestFrame ? 'PENDING_TEST' : 'APPROVED',
      designCategory: designCategory || (isVideo ? 'Regular Frame' : 'TEST_FRAMES'),
      targetCategory: resolvedTargetCat,
      allowedPlans: allowedPlans.length > 0 ? allowedPlans : (initialFrame?.allowedPlans || ['BASIC']),
      publicationStatus: keepAsTestFrame ? 'draft' : 'published',
      createdBy: currentUser?.email || initialFrame?.createdBy || 'breakingnewswala.com@gmail.com',
      version: finalVersion,
      primaryHighlightColor: textSlots[0]?.highlightColor || '#FFE600',
      quoteHighlightColor: textSlots[0]?.highlightColor || '#FFE600',
      quoteTextColor: textSlots[0]?.textColor || '#FFFFFF',
      maxLocationWords: headerConfig.maxLocationWords || 3,
      supportsLocationBadgeBackgroundColor: headerConfig.supportsLocationBadgeBackgroundColor !== false,
      headerConfig: {
        ...headerConfig,
        showDate: isVideo ? false : headerConfig.showDate,
        allowLogoPositionSwitch: allowLogoPositionSwitch,
        locationBadgeAssetId: headerConfig.locationBadgeAssetId,
        manualLocationAsset: videoLocationBadgeUrl || headerConfig.manualLocationAsset,
        locationBadgeMode: 'static_image',
        maxLocationWords: headerConfig.maxLocationWords || 3,
        supportsLocationBadgeBackgroundColor: headerConfig.supportsLocationBadgeBackgroundColor !== false,
        bannedLocationBadgeIds: headerConfig.bannedLocationBadgeIds || [],
      },
      footerConfig: {
        ...footerConfig,
        enforcePermanentFooter: true,
        footerMode,
        isTransparentBg: Boolean(footerMode === 'png_footer' || footerConfig.isTransparentBg),
        customFooterPngUrl: footerMode === 'png_footer' ? (pngFooterUrl || undefined) : undefined,
        primaryFooterColor: (footerMode === 'png_footer' || footerConfig.isTransparentBg) ? 'transparent' : primaryFooterColor,
        bannedFooterColor: footerMode === 'branding' ? bannedFooterColor : '',
        footerBgColor: (footerMode === 'png_footer' || footerConfig.isTransparentBg) ? 'transparent' : (primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF'),
      },
      photoSlots: (isVideo || newsFrameCategory === 'text_breaking' || designCategory === 'Text Breaking')
        ? []
        : photoSlots.filter((slot) => {
            const lyr = layers.find((l) => l.id === `layer_photo_${slot.id}`);
            return lyr ? lyr.visible !== false : true;
          }),
      photoLayoutVariants: isVideo ? [] : layoutVariants,
      activePhotoLayoutMode: activeLayoutMode,
      textSlots: textSlots.map((ts, idx) =>
        idx === 0
          ? {
              ...ts,
              fontFamily: typographyFontFamily || ts.fontFamily,
              fontSize: typographyFontSize || ts.fontSize,
              fontWeight: typographyFontWeight || ts.fontWeight,
              textColor: ts.textColor || '#FFFFFF',
              highlightColor: ts.highlightColor || '#FFE600',
              backgroundColor: ts.backgroundColor === '#B91C1C' ? 'transparent' : ts.backgroundColor || 'transparent',
            }
          : ts
      ),
      ribbonConfig: isVideo ? { ...ribbonConfig, enabled: false } : ribbonConfig,
      watermarkConfig: isVideo ? { ...watermarkConfig, enabled: false } : watermarkConfig,
      fullStoryCalloutConfig: isVideo
        ? {
            ...fullStoryCalloutConfig,
            enabled: false,
            manualCalloutAsset: undefined,
          }
        : {
            ...fullStoryCalloutConfig,
            enabled: Boolean(fullStoryCalloutConfig.enabled || manualCalloutAssetUrl || fullStoryCalloutConfig.calloutAssetId),
            calloutAssetId: fullStoryCalloutConfig.calloutAssetId,
            manualCalloutAsset: manualCalloutAssetUrl || fullStoryCalloutConfig.manualCalloutAsset,
            calloutAssetMode: 'static_image',
          },
      calloutAssetUrl: isVideo ? undefined : (manualCalloutAssetUrl || fullStoryCalloutConfig.manualCalloutAsset),
      locationBadgeAssetId: headerConfig.locationBadgeAssetId,
      manualLocationAsset: videoLocationBadgeUrl || headerConfig.manualLocationAsset,
      defaultLocationBadgeId: headerConfig.locationBadgeAssetId,
      bannedLocationBadgeIds: headerConfig.bannedLocationBadgeIds || [],
      allowedLocationBadgeIds: ((initialFrame as any)?.allowedLocationBadgeIds || locationBadgeLibrary.map(b => b.id)).filter(
        (id: string) => !(headerConfig.bannedLocationBadgeIds || []).includes(id)
      ),
      locationBadgeEnabled: headerConfig.showLocation !== false,
      locationBadgeAsset: videoLocationBadgeUrl || headerConfig.manualLocationAsset || (headerConfig.locationBadgeAssetId ? locationBadgeLibrary.find(b => b.id === headerConfig.locationBadgeAssetId)?.url : undefined),
      locationBadgePosition: headerConfig.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 },
      locationBadgeDimensions: headerConfig.locationRect ? { width: headerConfig.locationRect.width, height: headerConfig.locationRect.height } : { width: 28, height: 4.5 },
      locationTextStyle: headerConfig.typographyConfig,
      footerBrandingConfig: {
        footerBgColor: primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF',
        footerTextColor: footerConfig.footerTextColor || '#000000',
        primaryFooterColor,
        bannedFooterColor,
        bannedFooterColors: footerMode === 'branding' ? bannedFooterColors : [],
      },
      calloutAssetId: isVideo ? undefined : fullStoryCalloutConfig.calloutAssetId,
      sliceConfig: headerConfig.sliceConfig || (headerConfig.locationBadgeAssetId ? locationBadgeLibrary.find(b => b.id === headerConfig.locationBadgeAssetId)?.sliceConfig : undefined) || { leftWidthPct: 0.28, rightWidthPct: 0.15, centerMinPct: 0.57 },
      poweredByConfig,
      dividerLines,
      safeZoneConfig,
      layers,
      isLayoutLocked,
      newsFrameCategory: isVideo
        ? undefined
        : resolvedTargetCat === 'Text Breaking'
        ? 'text_breaking'
        : resolvedTargetCat === 'Package Frames' || resolvedTargetCat === 'Package Frame'
        ? 'package_frame'
        : resolvedTargetCat === 'Suvichar' || resolvedTargetCat === 'सुविचार'
        ? 'suvichar'
        : resolvedTargetCat === 'Health' || resolvedTargetCat === 'हेल्थ'
        ? 'health'
        : resolvedTargetCat === 'Bollywood' || resolvedTargetCat === 'बॉलीवुड'
        ? 'bollywood'
        : newsFrameCategory,
      isDoubleVideo: isVideo ? isDoubleVideo : false,
      isStatementFrame: isVideo ? false : (isStatementFrame || newsFrameCategory === 'bayanbazi'),
      statementOptions: {
        speakerName: sampleSpeakerName,
        speakerDesignation: sampleSpeakerDesignation,
        subheadlineText: sampleSubheadline,
        solidBackgroundHex: statementBgColor,
        backgroundMode: statementBgMode,
        curatedBackgroundId: curatedBgId,
        aiPrompt: aiBgPrompt,
        cutoutPosition: statementCutoutPos,
        speakerBoxRect,
        subheadlineRect,
        subheadlineFontSize,
        allowBackgroundSwitch: true,
        topEdgeBlend: newsFrameCategory === 'bayanbazi' || isStatementFrame,
      },
      // Video Pro Extended Manifest
      videoConfig: isVideo
        ? {
            displayMode: videoDisplayMode,
            videoRect: videoRect || { x: 0, y: videoFooterPosition === 'top' ? 20 : 12, width: 100, height: 76 },
            isDoubleVideo,
            secondaryVideoRect: isDoubleVideo ? secondaryVideoRect : undefined,
            supportedVideoAspectRatios: ['9:16', '4:5', '16:9', '1:1'],
            footerPosition: videoFooterPosition,
            footerRect: footerRect || { x: 0, y: videoFooterPosition === 'top' ? 0 : 94.6, width: 100, height: 5.4 },
            videoWindowAspectRatio: videoWindowRatio,
            safeZoneEnabled: safeZoneConfig.enabled,
            safeZoneConfig: safeZoneConfig,
            headlineMode: headlineMode,
            headlineLineCount: headlineLineCount,
            headlineRect: clampRectToSafeZone(
              videoHeadlineRect || textSlots[0]?.rect || { x: 7, y: 63, width: 86, height: 27 },
              safeZoneConfig
            ),
            headlineBlocks:
              headlineMode === 'multiple'
                ? headlineBlocks.map((hb) => ({ ...hb, rect: clampRectToSafeZone(hb.rect, safeZoneConfig) }))
                : [],
            footerBgColor: primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF',
            footerTextColor: footerConfig.footerTextColor || '#000000',
            headlineTextColor: textSlots[0]?.textColor || '#FFFFFF',
            headlineBgColor: textSlots[0]?.backgroundColor || 'transparent',
            headlineHighlightColor: textSlots[0]?.highlightColor || '#FFE600',
            headlineFontFamily: typographyFontFamily || textSlots[0]?.fontFamily || 'Noto Sans Devanagari',
            headlineFontSize: typographyFontSize || textSlots[0]?.fontSize || 48,
            ribbonLayers: [],
            overlayAssets: videoOverlayAssets,
            locationBadgeUrl: videoLocationBadgeUrl || headerConfig.manualLocationAsset,
            locationBadgeId: headerConfig.locationBadgeAssetId,
            locationBadgeStyle: videoLocationBadgeStyle,
            locationRect: videoLocationRect,
            locationBadgeRect: videoLocationRect,
            logoRect: videoLogoRect,
            logoUrl: videoLogoUrl || currentUser?.channelLogo || currentUser?.profileLogo,
            logoType: derivedLogoType,
            logoScalePct: videoLogoScalePct,
            logoOpacity: videoLogoOpacity,
            logoRotation: videoLogoRotation,
            allowLogoPositionSwitch,
            dateRect: videoDateRect,
            dateVisible: false,
            dateRotation: videoDateRotation,
            watermarkTextEnabled: videoWatermarkTextEnabled,
            watermarkText: videoWatermarkText,
            watermarkLogoEnabled: videoWatermarkLogoEnabled,
            watermarkLogoUrl: videoWatermarkLogoUrl,
            watermarkUserAllowed: true,
            watermarkRect: videoWatermarkRect || { x: 32, y: 46, width: 36, height: 10 },
            cropFocalPoint: videoFocalPreset,
          }
        : undefined,
      // Typography Manifest (Req 8)
      typographyConfig: {
        primaryFontFamily: typographyFontFamily,
        primaryFontSize: typographyFontSize,
        minFontSize: 24,
        fontWeight: typographyFontWeight,
      },
    };

    try {
      const token = getAuthToken();
      const res = await saveDynamicFrameToApi(templateData, token);
      if (res.success && res.frame) {
        setFeedbackMsg({
          type: 'success',
          text: `🎉 फ्रेम "${res.frame.name}" सफलतापूर्वक प्रकाशित हो गया!`,
        });
        window.dispatchEvent(new CustomEvent('template_plans_updated'));
        window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
        if (onFramePublished) onFramePublished(res.frame);
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setFeedbackMsg({ type: 'error', text: res.error || 'फ़्रेम पब्लिश करने में त्रुटि।' });
      }
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: e.message || 'नेटवर्क विफलता।' });
    } finally {
      setIsSaving(false);
    }
  };

  const activeLayer = layers.find((l) => l.id === selectedLayerId) || layers[0];

  const updateSelectedLayerRect = (updates: Partial<NormalizedRect>) => {
    if (!activeLayer) return;
    if (activeLayer.locked && (activeLayer.type !== 'footer' || generatorMode !== 'video')) return;
    const current = activeLayer.rect;
    let newX = updates.x !== undefined ? Math.max(0, Math.min(100 - (updates.width !== undefined ? updates.width : current.width), updates.x)) : current.x;
    let newY = updates.y !== undefined ? Math.max(0, Math.min(100 - (updates.height !== undefined ? updates.height : current.height), updates.y)) : current.y;
    let newW = updates.width !== undefined ? Math.max(2, Math.min(100 - newX, updates.width)) : current.width;
    let newH = updates.height !== undefined ? Math.max(1, Math.min(100 - newY, updates.height)) : current.height;

    let newRect: NormalizedRect = {
      ...current,
      x: Math.round(newX * 10) / 10,
      y: Math.round(newY * 10) / 10,
      width: Math.round(newW * 10) / 10,
      height: Math.round(newH * 10) / 10,
    };

    if (
      safeZoneConfig.enabled &&
      activeLayer.type !== 'footer' &&
      activeLayer.id !== 'layer_main_video' &&
      activeLayer.type !== 'photo'
    ) {
      newRect = clampRectToSafeZone(newRect, safeZoneConfig);
    }

    setLayers((prev) =>
      prev.map((l) => (l.id === activeLayer.id ? { ...l, rect: newRect } : l))
    );

    if (activeLayer.type === 'logo') {
      setHeaderConfig((prev) => ({ ...prev, logoRect: newRect }));
      setVideoLogoRect(newRect);
    }
    if (activeLayer.type === 'location') {
      setHeaderConfig((prev) => ({ ...prev, locationRect: newRect }));
      setVideoLocationRect(newRect);
    }
    if (activeLayer.type === 'date') {
      setHeaderConfig((prev) => ({ ...prev, dateRect: newRect }));
      setVideoDateRect(newRect);
    }
    if (activeLayer.type === 'ribbon') setRibbonConfig((prev) => ({ ...prev, rect: newRect }));
    if (activeLayer.type === 'watermark') {
      setWatermarkConfig((prev) => ({ ...prev, rect: newRect }));
      setVideoWatermarkRect(newRect);
    }
    if (activeLayer.type === 'callout') setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
    if (activeLayer.type === 'powered_by') setPoweredByConfig((prev) => ({ ...prev, rect: newRect }));
    if (activeLayer.type === 'footer') {
      if (generatorMode === 'video') {
        setFooterRect(newRect);
      } else {
        setFooterConfig((prev) => ({ ...prev, footerWidthPct: newRect.width }));
      }
    }
    if (activeLayer.id === 'layer_main_video') {
      setVideoRect(newRect);
    }
    if (activeLayer.id === 'layer_secondary_video') {
      setSecondaryVideoRect(newRect);
    }
    if (activeLayer.id === 'layer_subheadline') {
      setSubheadlineRect(newRect);
    }
    if (activeLayer.id === 'layer_png_overlay') {
      setPngOverlayRect(newRect);
    }
    if (activeLayer.id === 'layer_speaker_box') {
      setSpeakerBoxRect(newRect);
    }
    if (activeLayer.id.startsWith('layer_ribbon_')) {
      const ribId = activeLayer.id.replace('layer_ribbon_', '');
      setVideoRibbonLayers((prev) => prev.map((r) => (r.id === ribId ? { ...r, rect: newRect } : r)));
    }
    if (activeLayer.id.startsWith('layer_headline_')) {
      const hbId = activeLayer.id.replace('layer_headline_', '');
      setHeadlineBlocks((prev) => prev.map((h) => (h.id === hbId ? { ...h, rect: newRect } : h)));
    }
    if (activeLayer.id === 'layer_headline_main') {
      setVideoHeadlineRect(newRect);
      setTextSlots((prev) => prev.map((t, idx) => (idx === 0 ? { ...t, rect: newRect } : t)));
    }
    if (activeLayer.type === 'photo' && activeLayer.id.startsWith('layer_photo_')) {
      const slotId = activeLayer.id.replace('layer_photo_', '');
      setPhotoSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, rect: newRect } : s)));
    }
    if (activeLayer.type === 'text' && activeLayer.id.startsWith('layer_text_')) {
      const textId = activeLayer.id.replace('layer_text_', '');
      setTextSlots((prev) => prev.map((t) => (t.id === textId ? { ...t, rect: newRect } : t)));
    }
  };


  const WIZARD_STEPS: { id: WizardStage; label: string; number: number }[] = [
    { id: 'upload_aspect', label: '1. सैंपल, रेशियो व बैकग्राउंड', number: 1 },
    { id: 'ai_analysis', label: '2. AI एनालिसिस', number: 2 },
    { id: 'ribbon_header_footer', label: '3. रिबन, हेडर व फुटर', number: 3 },
    { id: 'canvas_marking', label: '4. कैनवास मार्किंग', number: 4 },
    { id: 'photo_slots_layout', label: generatorMode === 'video' ? '5. वीडियो स्पेस और सेफ ज़ोन' : '5. फोटो लेआउट्स', number: 5 },
    { id: 'text_quote_config', label: generatorMode === 'video' ? '6. वीडियो हेडलाइन सेटिंग्स' : '6. टेक्स्ट व कोट', number: 6 },
    { id: 'dual_live_preview', label: generatorMode === 'video' ? '7. वीडियो लाइव प्रीव्यू' : '7. ड्यूल लाइव प्रीव्यू', number: 7 },
    { id: 'plan_publish', label: '8. प्लान व पब्लिश', number: 8 },
  ];

  return (
    <div className={inline ? 'w-full' : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-4 overflow-y-auto'}>
      <div className={inline ? 'bg-slate-900 border border-slate-800 rounded-2xl w-full flex flex-col shadow-2xl overflow-hidden' : 'bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden'}>
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-red-500 flex items-center justify-center text-slate-950 shadow-md">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-white">
                  {generatorMode === 'photo'
                    ? 'A. AI फोटो फ्रेम जनरेटर (Photo Frame Pro)'
                    : generatorMode === 'video'
                    ? 'B. AI वीडियो फ्रेम जनरेटर'
                    : 'C. AI ई-पेपर फ्रेम जनरेटर (E-Paper Pro)'}
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-bold border border-red-500/30">
                  Master Admin Only
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {generatorMode === 'photo'
                  ? '4:5 व 9:16 फोटो फ्रेम्स • डुअल अपलोड • डायनामिक फोटो लेआउट्स • ड्यूल प्रीव्यू'
                  : generatorMode === 'video'
                  ? '9:16, 1:1, 4:5, 4:3 वीडियो फ्रेम्स • स्मार्ट लोकेशन बैज • लोगो ⇄ लोकेशन स्विच • लाइव प्रीव्यू'
                  : '4:5, 16:9, 9:16, 1:1 ई-पेपर फ्रेम्स • हेडर/फुटर/टेक्स्ट मार्किंग • कैटेगरी व पब्लिश'}
              </p>
            </div>
          </div>

          {/* Mode Switcher in Header (Hidden when locked to a single Studio tab) */}
          <div className="flex items-center gap-2">
            {!(lockMode || inline) && (
            <div className="bg-slate-950 p-1 rounded-xl border border-slate-700 flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setGeneratorMode('photo');
                  if (selectedRatio === '1:1' || selectedRatio === '4:3') {
                    setSelectedRatio('4:5');
                  }
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  generatorMode === 'photo'
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                फोटो फ्रेम
              </button>
              <button
                type="button"
                onClick={() => setGeneratorMode('video')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  generatorMode === 'video'
                    ? 'bg-indigo-600 text-white font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                वीडियो फ्रेम
              </button>
              <button
                type="button"
                onClick={() => setGeneratorMode('epaper')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  generatorMode === 'epaper'
                    ? 'bg-purple-600 text-white font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                ई-पेपर फ्रेम
              </button>
            </div>
            )}

            {!inline && (
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Screen Notice */}
        {isMobileScreen && (
          <div className="bg-amber-950/80 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-200 flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              📱 <strong>डेस्कटॉप स्क्रीन अनुशंसित:</strong> कैनवास मार्किंग और सटीक लेयर कोऑर्डिनेट नियंत्रण के लिए डेस्कटॉप स्क्रीन का उपयोग करें।
            </span>
          </div>
        )}

        {generatorMode === 'epaper' ? (
          <div className="flex-1 overflow-y-auto">
            <EPaperFrameDesignerPanel
              initialTemplate={initialEpaperTemplate}
              onPublished={(tpl) => {
                if (onFramePublished) onFramePublished(tpl as any);
                if (onSaveSuccess) onSaveSuccess();
              }}
            />
          </div>
        ) : (
        <>
        {/* 8-Step Wizard Navigation */}
        <div className="px-5 py-2 bg-slate-950/80 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0 font-bold">
          {WIZARD_STEPS.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => setCurrentStage(step.id)}
              className={`px-3 py-1 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                currentStage === step.id
                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                  : 'bg-slate-800/60 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        {/* Main Workspace Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* STAGE 1: SAMPLE, RATIO & PRIMARY BACKGROUND */}
          {currentStage === 'upload_aspect' && (
            <div className="space-y-6">
              {/* Ratio Selection */}
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
                <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5" />
                  कैनवास आस्पेक्ट रेशियो चुनें ({generatorMode === 'photo' ? 'फोटो: 4:5, 1:1 व 9:16' : 'वीडियो रेशियो'})
                </h4>
                {generatorMode === 'photo' ? (
                  <div className="space-y-4 pt-2">
                    {/* 3-Mode Photo Frame Classification: Text Breaking | Image Breaking | Bayanbazi */}
                    <div className="p-3 bg-slate-900/80 border border-amber-500/30 rounded-xl space-y-2">
                      <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        फोटो फ्रेम प्रकार चुनें (Frame Mode Category):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {[
                          { id: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग (Text Breaking)', desc: 'केवल टेक्स्ट व ब्रेकिंग कार्ड के लिए (बिना फोटो)' },
                          { id: 'image_breaking', label: 'रेगुलर न्यूज़ (Regular News)', desc: 'रेगुलर फोटो न्यूज़ व ब्रेकिंग ग्राफ़िक के लिए' },
                          { id: 'bayanbazi', label: 'बयानबाजी (Bayanbazi / Quote)', desc: 'फुटर फोटो/PNG, बयान, उप-हेडलाइन व नाम-उपनाम' },
                          { id: 'package_frame', label: 'पैकेज फ्रेम (Package Frame)', desc: '4:5 बैकग्राउंड + केंद्रित PNG कटआउट, हेडलाइन व सब-हेडलाइन' },
                          { id: 'suvichar', label: 'सुविचार (Suvichar)', desc: '4:5 प्रेरक सुविचार फ्रेम (सेंटर टेक्स्ट + लोगो + फुटर)' },
                          { id: 'health', label: 'हेल्थ (Health)', desc: '4:5 स्वास्थ्य टिप्स व इन्फोग्राफिक फ्रेम (फिक्स्ड हेडर-फुटर)' },
                          { id: 'bollywood', label: 'एंटरटेनमेंट', desc: '4:5 मनोरंजन व बॉलीवुड विशेष ग्राफिक फ्रेम' },
                        ].map((cat) => {
                          const isSelectedCat = newsFrameCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                const nextCat = cat.id as NewsFrameCategory;
                                setNewsFrameCategory(nextCat);
                                if (nextCat === 'bayanbazi') {
                                  setIsStatementFrame(true);
                                  setPhotoSlots((prev) =>
                                    prev.length > 0
                                      ? [{ ...prev[0], name: 'फुटर वक्ता फोटो (PNG/Blend)', slotType: 'cutout', topEdgeBlend: true, rect: { x: 10, y: 50, width: 80, height: 44 } }]
                                      : [{ id: 'slot_footer_speaker', name: 'फुटर वक्ता फोटो (PNG/Blend)', slotType: 'cutout', topEdgeBlend: true, rect: { x: 10, y: 50, width: 80, height: 44 }, required: true, cropMode: 'contain' }]
                                  );
                                } else if (nextCat === 'package_frame') {
                                  setIsStatementFrame(false);
                                  setSelectedRatio('4:5');
                                  setDesignCategory('Package Frames');
                                  setPrimaryBackgroundHex('#FCE7F3');
                                  setHeaderConfig((prev) => ({
                                    ...prev,
                                    showLogo: true,
                                    logoPosition: 'center',
                                    logoRect: { x: 39, y: 3, width: 22, height: 8 },
                                  }));
                                  setSubheadlineRect({ x: 8, y: 30, width: 84, height: 10 });
                                  setPhotoSlots([
                                    {
                                      id: 'slot_package_png',
                                      name: 'पैकेज PNG फोटो (Center Cutout)',
                                      slotType: 'cutout',
                                      topEdgeBlend: false,
                                      bgRemoval: true,
                                      rect: { x: 15, y: 43, width: 70, height: 49 },
                                      required: true,
                                      cropMode: 'contain',
                                    },
                                  ]);
                                } else if (nextCat === 'text_breaking') {
                                  setIsStatementFrame(false);
                                  setSelectedRatio('4:5');
                                  setDesignCategory('Text Breaking');
                                  setPhotoSlots([]);
                                  setPrimaryBackgroundHex('#7F1D1D');
                                  setHeaderConfig((prev) => ({
                                    ...prev,
                                    showLogo: true,
                                    logoPosition: 'center',
                                    logoRect: { x: 37, y: 4, width: 26, height: 10 },
                                    showLocation: true,
                                    locationRect: { x: 6, y: 78, width: 38, height: 5 },
                                  }));
                                  setRibbonConfig((prev) => ({
                                    ...prev,
                                    enabled: true,
                                    rect: { x: 20, y: 17, width: 60, height: 6.5 },
                                  }));
                                  setTextSlots((prev) =>
                                    prev.length > 0
                                      ? prev.map((ts, idx) =>
                                          idx === 0
                                            ? { ...ts, rect: { x: 6, y: 27, width: 88, height: 34 }, maxLines: 3, alignment: 'center' }
                                            : ts
                                        )
                                      : [{ id: 'text_main', name: 'मुख्य हेडलाइन', rect: { x: 6, y: 27, width: 88, height: 34 }, fontFamily: 'Baloo 2', fontSize: 64, fontWeight: 800, maxLines: 3, textColor: '#FFFFFF', highlightColor: '#FACC15', alignment: 'center', backgroundColor: 'transparent', lineHeight: 1.25 }]
                                  );
                                  setSubheadlineRect({ x: 8, y: 63, width: 84, height: 12 });
                                  setFullStoryCalloutConfig((prev) => ({
                                    ...prev,
                                    enabled: true,
                                    rect: { x: 46, y: 78, width: 48, height: 5 },
                                  }));
                                } else if (nextCat === 'suvichar' || nextCat === 'health' || nextCat === 'bollywood') {
                                  setIsStatementFrame(false);
                                  setSelectedRatio('4:5');
                                  setDesignCategory(
                                    nextCat === 'suvichar'
                                      ? 'Suvichar'
                                      : nextCat === 'health'
                                      ? 'Health'
                                      : 'Bollywood'
                                  );
                                  if (nextCat === 'suvichar') {
                                    setPrimaryBackgroundHex('#FFF8EB');
                                    setStatementBgColor('#FFF8EB');
                                    setCuratedBgId('suvichar_bg_sunrise_meadow_default');
                                    setSubheadlineRect({ x: 8, y: 68, width: 84, height: 11 });
                                    setSubheadlineFontSize(26);
                                    setTextSlots((prev) =>
                                      prev.map((ts, idx) =>
                                        idx === 0
                                          ? { ...ts, fontSize: 44, textColor: '#0F172A', highlightColor: '#B45309', rect: { x: 8, y: 27, width: 84, height: 32 }, alignment: 'center' }
                                          : ts
                                      )
                                    );
                                    setFullStoryCalloutConfig((prev) => ({
                                      ...prev,
                                      enabled: false,
                                      calloutVisibilityPolicy: 'disabled',
                                    }));
                                    setRibbonConfig((prev) => ({
                                      ...prev,
                                      enabled: true,
                                      ribbonLibraryType: 'suvichar',
                                      ribbonId: suvicharCalloutLibrary[0]?.id || 'suvichar_callout_suvichar',
                                      customRibbonUrl: suvicharCalloutLibrary[0]?.url || prev.customRibbonUrl,
                                      rect: { x: 15, y: 18, width: 70, height: 6 },
                                    }));
                                  }
                                } else {
                                  setIsStatementFrame(false);
                                }
                              }}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                isSelectedCat
                                  ? 'bg-amber-500/20 border-amber-400 text-white shadow'
                                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:border-slate-500'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black">{cat.label}</span>
                                {isSelectedCat && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              </div>
                              <div className="text-[9px] text-slate-400 mt-0.5">{cat.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                      {newsFrameCategory === 'bayanbazi' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">सैंपल वक्ता नाम (Name)</label>
                            <input
                              type="text"
                              value={sampleSpeakerName}
                              onChange={(e) => setSampleSpeakerName(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                              placeholder="जैसे: नेहा बोरा"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">सैंपल उपनाम/पद (Designation)</label>
                            <input
                              type="text"
                              value={sampleSpeakerDesignation}
                              onChange={(e) => setSampleSpeakerDesignation(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                              placeholder="जैसे: राष्ट्रीय अध्यक्ष, AISA"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">सैंपल सब-हेडलाइन (Subheadline)</label>
                            <input
                              type="text"
                              value={sampleSubheadline}
                              onChange={(e) => setSampleSubheadline(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                              placeholder="सब-हेडलाइन लिखें..."
                            />
                          </div>
                        </div>
                      )}
                      {newsFrameCategory === 'package_frame' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
                          <div>
                            <label className="text-[10px] text-amber-300 font-bold block mb-1">
                              बैकग्राउंड इमेज (PNG होने पर 35% ब्लेंड)
                            </label>
                            <div className="flex items-center gap-2">
                              <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer border border-slate-700">
                                <span>{samplePackageBgUrl ? 'BG बदलें' : 'BG चुनें'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                      if (ev.target?.result) setSamplePackageBgUrl(ev.target.result as string);
                                    };
                                    reader.readAsDataURL(file);
                                  }}
                                />
                              </label>
                              {samplePackageBgUrl && (
                                <button
                                  type="button"
                                  onClick={() => setSamplePackageBgUrl('')}
                                  className="px-2 py-1 rounded bg-rose-950/70 text-rose-300 text-[10px] font-bold cursor-pointer"
                                >
                                  हटाएं
                                </button>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] text-emerald-300 font-bold block mb-1">
                              सेंटर PNG कटआउट (रीलोकेटेबल)
                            </label>
                            <div className="flex items-center gap-2">
                              <label className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-[11px] font-bold cursor-pointer border border-emerald-500/40">
                                <span>{samplePhotoPreview ? 'PNG बदलें' : 'PNG चुनें'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                      if (ev.target?.result) {
                                        const url = ev.target.result as string;
                                        setSamplePhotoPreview(url);
                                        setTestPhotos([url]);
                                      }
                                    };
                                    reader.readAsDataURL(file);
                                  }}
                                />
                              </label>
                              {samplePhotoPreview && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSamplePhotoPreview('');
                                    setTestPhotos([]);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-950/70 text-rose-300 text-[10px] font-bold cursor-pointer"
                                >
                                  हटाएं
                                </button>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-1">सैंपल सब-हेडलाइन (Subheadline)</label>
                            <input
                              type="text"
                              value={sampleSubheadline}
                              onChange={(e) => setSampleSubheadline(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                              placeholder="सब-हेडलाइन लिखें..."
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRatio('4:5')}
                      className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        selectedRatio === '4:5'
                          ? 'bg-amber-500/10 border-amber-500 text-white shadow-lg'
                          : 'bg-slate-800/50 border-slate-700/80 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-black text-sm">4:5 पोर्ट्रेट</span>
                        {selectedRatio === '4:5' && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono">1080 × 1350 px</div>
                      <div className="text-[10px] text-slate-400 mt-1">रेगुलर समाचार व फ़ोटो न्यूज़ ग्राफ़िक्स</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedRatio('1:1')}
                      className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        selectedRatio === '1:1'
                          ? 'bg-amber-500/10 border-amber-500 text-white shadow-lg'
                          : 'bg-slate-800/50 border-slate-700/80 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-black text-sm">1:1 स्क्वायर</span>
                        {selectedRatio === '1:1' && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono">1080 × 1080 px</div>
                      <div className="text-[10px] text-slate-400 mt-1">स्क्वायर पोस्ट, इंस्टाग्राम व फेसबुक फीड</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedRatio('9:16')}
                      className={`p-3.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        selectedRatio === '9:16'
                          ? 'bg-amber-500/10 border-amber-500 text-white shadow-lg'
                          : 'bg-slate-800/50 border-slate-700/80 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-black text-sm">9:16 सोशल स्टोरी</span>
                        {selectedRatio === '9:16' && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono">1080 × 1920 px</div>
                      <div className="text-[10px] text-slate-400 mt-1">व्हाट्सएप स्टेटस, इंस्टा व एफबी स्टोरी</div>
                    </button>
                  </div>
                  </div>
                ) : (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { r: '9:16', label: '9:16 सोशल रील', desc: '1080 × 1920 px (रील्स व शॉर्ट्स)' },
                        { r: '4:5', label: '4:5 पोर्ट्रेट', desc: '1080 × 1350 px (वर्टिकल वीडियो)' },
                        { r: '1:1', label: '1:1 स्क्वायर', desc: '1080 × 1080 px (स्क्वायर वीडियो)' },
                        { r: '4:3', label: '4:3 टीवी क्लासिक', desc: '1440 × 1080 px (क्लासिक वीडियो)' },
                      ].map((item) => (
                        <button
                          key={item.r}
                          type="button"
                          onClick={() => {
                            const newCanvasRatio = item.r as DynamicAspectRatio;
                            setSelectedRatio(newCanvasRatio);
                            const newVRect = calculateDefaultVideoRect(newCanvasRatio, videoWindowRatio, videoFocalPreset);
                            setVideoRect(newVRect);
                          }}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            selectedRatio === item.r
                              ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-lg ring-1 ring-indigo-400'
                              : 'bg-slate-800/50 border-slate-700/80 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-black text-sm text-indigo-300">{item.r}</span>
                            {selectedRatio === item.r && <Check className="w-4 h-4 text-indigo-400" />}
                          </div>
                          <div className="text-[11px] font-bold text-white">{item.label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>

                    {/* Double Video Mode Toggle (Pro & VIP Desk Only) */}
                    <div className="p-3 bg-slate-900/80 border border-purple-500/30 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-purple-300 flex items-center gap-1.5">
                          <Film className="w-3.5 h-3.5 text-purple-400" />
                          वीडियो लेआउट प्रकार (Single vs Double Video):
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                          Double Video = Pro & VIP Desk Only
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsDoubleVideo(false);
                            setVideoRect(calculateDefaultVideoRect(selectedRatio, videoWindowRatio, videoFocalPreset));
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            !isDoubleVideo
                              ? 'bg-indigo-600/25 border-indigo-400 text-white'
                              : 'bg-slate-800/50 border-slate-700 text-slate-400'
                          }`}
                        >
                          <div className="text-xs font-black">सिंगल वीडियो फ्रेम</div>
                          <div className="text-[10px] text-slate-400">1 मुख्य वीडियो विंडो (सभी प्लान्स)</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDoubleVideo(true);
                            setVideoRect({ x: 0, y: 12, width: 100, height: 34 });
                            setSecondaryVideoRect({ x: 0, y: 54, width: 100, height: 34 });
                            setDesignCategory((prev) => (prev === 'TEST_FRAMES' ? 'TEST_FRAMES' : 'Two Window Frame'));
                            setAllowedPlans(['PRO', 'VIP DESK']);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isDoubleVideo
                              ? 'bg-purple-600/25 border-purple-400 text-white'
                              : 'bg-slate-800/50 border-slate-700 text-slate-400'
                          }`}
                        >
                          <div className="text-xs font-black">डबल वीडियो फ्रेम (Split-Screen)</div>
                          <div className="text-[10px] text-slate-400">वीडियो 1 + वीडियो 2 (केवल Pro व VIP Desk)</div>
                        </button>
                      </div>
                    </div>

                    {/* Independent Final Video Window Ratio Selection */}
                    <div className="p-3.5 bg-slate-900/80 border border-indigo-500/30 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-indigo-300 flex items-center gap-1.5">
                          <Film className="w-3.5 h-3.5 text-indigo-400" />
                          फाइनल वीडियो विंडो रेशियो (Final Video Window Ratio) - स्वतंत्र चयन:
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                          कैनवास: {selectedRatio} ⟷ वीडियो: {videoWindowRatio}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        कैनवास के भीतर वीडियो किस आस्पेक्ट रेशियो में चलेगा। यह कैनवास से 100% स्वतंत्र है।
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {[
                          { r: '9:16', badge: 'रील्स फुल', desc: '9:16 कैनवास हेतु' },
                          { r: '16:9', badge: 'न्यूज वाइड', desc: '4:5/1:1/4:3 में बेस्ट' },
                          { r: '4:5', badge: 'वर्टिकल', desc: '9:16 में 4:5 बॉक्स' },
                          { r: '4:3', badge: 'टीवी मानक', desc: 'क्लासिक टीवी विंडो' },
                          { r: '1:1', badge: 'स्क्वायर', desc: 'स्क्वायर वीडियो' },
                          { r: 'custom', badge: 'कस्टम', desc: 'स्टेप 4 में एडजस्ट' },
                        ].map((vr) => {
                          const isSel = videoWindowRatio === vr.r;
                          return (
                            <button
                              key={vr.r}
                              type="button"
                              onClick={() => {
                                const newRatio = vr.r as VideoWindowAspectRatio;
                                setVideoWindowRatio(newRatio);
                                const newVRect = calculateDefaultVideoRect(selectedRatio, newRatio, videoFocalPreset);
                                setVideoRect(newVRect);
                              }}
                              className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                                isSel
                                  ? 'bg-amber-500/20 border-amber-400 text-white shadow-sm ring-1 ring-amber-400'
                                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-black text-xs text-amber-300">{vr.r}</span>
                                {isSel && <Check className="w-3 h-3 text-amber-400" />}
                              </div>
                              <div className="text-[10px] font-bold text-slate-200 mt-0.5">{vr.badge}</div>
                              <div className="text-[9px] text-slate-400">{vr.desc}</div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Display Mode Selection: Fit vs Crop */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={() => setVideoDisplayMode('fit')}
                          className={`p-2 rounded-lg border text-left cursor-pointer transition flex items-center justify-between ${
                            videoDisplayMode === 'fit'
                              ? 'bg-emerald-950/40 border-emerald-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-xs text-emerald-300 block">विकल्प A: फुल वीडियो / फिट (Fit)</span>
                            <span className="text-[10px] text-slate-400">ओरिजिनल अनुपात सुरक्षित रहेगा, कोई हिस्सा नहीं कटेगा।</span>
                          </div>
                          {videoDisplayMode === 'fit' && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setVideoDisplayMode('crop')}
                          className={`p-2 rounded-lg border text-left cursor-pointer transition flex items-center justify-between ${
                            videoDisplayMode === 'crop'
                              ? 'bg-amber-950/40 border-amber-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-xs text-amber-300 block">विकल्प B: क्रॉप वीडियो (Crop Fill)</span>
                            <span className="text-[10px] text-slate-400">विंडो को पूरा भरने हेतु केंद्र से क्रॉप होगा।</span>
                          </div>
                          {videoDisplayMode === 'crop' && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {generatorMode === 'video' && (
                  <div className="p-3 bg-indigo-950/40 border border-indigo-500/40 rounded-xl text-xs text-indigo-200 flex items-center gap-2 mt-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      ✓ कैनवास आस्पेक्ट रेशियो ({selectedRatio}) और मुख्य वीडियो विंडो रेशियो ({videoWindowRatio}) दोनों स्वतंत्र हैं। स्टेप 4 व 5 में आप वीडियो विंडो को कहीं भी मूव या रीसाइज कर सकते हैं।
                    </span>
                  </div>
                )}
              </div>

              {/* Dual Upload Panels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Panel A: Sample Graphic Upload (For Reference & AI Analysis) */}
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      पैनल A: सैंपल ग्राफिक अपलोड (AI एनालिसिस संदर्भ)
                    </h4>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold">
                      रेफरेंस जैकेट
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    सैंपल न्यूज़ ग्राफिक अपलोड करें जिससे Gemini AI विज़न टेक्स्ट और फोटो स्लॉट की स्थिति पहचानेगा।
                  </p>
                  <div className="border-2 border-dashed border-slate-700 hover:border-amber-500/60 rounded-xl p-5 text-center cursor-pointer relative bg-slate-900/50 transition-colors">
                    <input
                      type="file"
                      accept={generatorMode === 'video' ? 'image/*,video/*' : 'image/*'}
                      onChange={handleSampleUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    <Upload className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                    <span className="text-xs font-bold text-white block">
                      {generatorMode === 'video' ? 'सैंपल वीडियो या ग्राफिक चुनें / ड्रैग करें' : 'सैंपल ग्राफिक चुनें या यहाँ ड्रैग करें'}
                    </span>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {generatorMode === 'video' ? 'MP4, WebM, PNG, JPG समर्थित' : 'PNG, JPG समर्थित'}
                    </span>
                  </div>
                  {sampleFileName && (
                    <div className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {sampleFileName}
                    </div>
                  )}
                  {sampleImage && (
                    <div className="w-28 h-36 border border-slate-700 rounded-lg overflow-hidden mx-auto mt-2">
                      <img src={sampleImage} alt="Sample" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                {/* Panel B: Primary Background Upload (Clean static artwork / PNG with transparency ONLY) */}
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      पैनल B: पारदर्शी PNG आर्टवर्क अपलोड (Transparent Artwork)
                    </h4>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-300 font-bold">
                      Layer 2 आर्टवर्क
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    फ्रेम का ओरिजिनल पारदर्शी PNG अपलोड करें जिसमें फोटो का कटआउट व कर्व्स हों। यह फोटो के ऊपर (Layer 2) बैठेगा जिससे कर्व्स व डिज़ाइन पूरी तरह सुरक्षित रहेंगे।
                  </p>

                  {!primaryBackgroundAsset ? (
                    <div className="border-2 border-dashed border-slate-700 hover:border-emerald-500/60 rounded-xl p-5 text-center cursor-pointer relative bg-slate-900/50 transition-colors">
                      <input
                        type="file"
                        accept="image/png,image/*"
                        onChange={handlePrimaryBgUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <ImageIcon className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                      <span className="text-xs font-bold text-white block">पारदर्शी PNG आर्टवर्क चुनें या ड्रैग करें</span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">केवल पारदर्शी PNG समर्थित (अनुशंसित 1080x1350 या 1080x1920)</span>
                    </div>
                  ) : (
                    <div className="space-y-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[200px]">{primaryBgFileName || 'Frame_Artwork.png'}</span>
                          </div>
                          {primaryBgDimensions && (
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                              आकार: {primaryBgDimensions.width} × {primaryBgDimensions.height} px
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer font-bold border border-slate-700">
                            बदलें
                            <input
                              type="file"
                              accept="image/png,image/*"
                              onChange={handlePrimaryBgUpload}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleClearPrimaryBg}
                            className="text-[10px] px-2 py-1 rounded bg-red-950/60 hover:bg-red-900/80 text-red-300 font-bold border border-red-500/40 cursor-pointer"
                          >
                            हटाएँ
                          </button>
                        </div>
                      </div>

                      {/* Alpha Transparency Status Badge */}
                      {isPngTransparent === true && (
                        <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-[11px] text-emerald-300 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>✓ पारदर्शी PNG सक्रिय: कटआउट व कर्व्स सुरक्षित हैं।</span>
                        </div>
                      )}
                      {isPngTransparent === false && (
                        <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>⚠️ चेतावनी: पारदर्शिता नहीं मिली। फोटो के कर्व्स सही दिखने हेतु पारदर्शी PNG का उपयोग करें।</span>
                        </div>
                      )}

                      {/* Checkered Transparency Thumbnail */}
                      <div
                        className="w-28 h-36 border border-slate-700 rounded-lg overflow-hidden mx-auto mt-2 relative shadow-inner"
                        style={{
                          backgroundImage: 'repeating-conic-gradient(#1e293b 0% 25%, #0f172a 0% 50%)',
                          backgroundSize: '16px 16px',
                        }}
                      >
                        <img
                          src={primaryBackgroundAsset}
                          alt="Primary Background"
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2: AI MULTIMODAL ANALYSIS */}
          {currentStage === 'ai_analysis' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="p-6 bg-slate-950/70 border border-slate-800 rounded-2xl text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="font-black text-base text-white text-center mx-auto">Gemini AI विज़न एनालिसिस</h4>
                <p className="text-xs text-slate-300 leading-relaxed text-center mx-auto">
                  सैंपल ग्राफिक को स्कैन करके हेडलाइन स्थिति, फोटो स्लॉट अनुपात, लोगो व लोकेशन बैज के निर्देशांक स्वतः पहचाने जाएंगे।
                </p>

                <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
                  <button
                    type="button"
                    disabled={isAnalyzing || !sampleImage}
                    onClick={handleRunAiAnalysis}
                    className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer transition transform active:scale-95"
                  >
                    {isAnalyzing ? 'एनालिसिस चल रहा है...' : '🚀 विज़न एनालिसिस प्रारंभ करें'}
                  </button>
                  {analysisStatusText && analysisStatusText.startsWith('❌') && (
                    <>
                      <button
                        type="button"
                        disabled={isAnalyzing || !sampleImage}
                        onClick={handleRunAiAnalysis}
                        className="px-4 py-2 bg-rose-600/30 hover:bg-rose-600/50 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        🔄 पुनः प्रयास करें
                      </button>
                      {(analysisStatusText.includes('401') || analysisStatusText.includes('प्रमाणीकरण') || analysisStatusText.includes('Unauthorized')) && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await reauthenticateAdmin();
                            if (ok) {
                              handleRunAiAnalysis();
                            }
                          }}
                          className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs shadow-lg transition cursor-pointer"
                        >
                          ⚡ एडमिन लॉगिन करें
                        </button>
                      )}
                    </>
                  )}
                </div>

                {analysisStatusText && (
                  <div className={`text-xs font-bold pt-2 text-center mx-auto ${analysisStatusText.startsWith('❌') ? 'text-rose-400' : analysisStatusText.startsWith('✅') ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {analysisStatusText}
                  </div>
                )}
              </div>

              {analysisResult && (
                <div className="p-5 bg-emerald-950/30 border border-emerald-500/40 rounded-2xl space-y-3 text-center mx-auto">
                  <div className="flex items-center justify-center gap-2 text-emerald-400 font-black text-sm text-center mx-auto">
                    <Check className="w-4 h-4" />
                    <span>सफलतापूर्वक पहचाने गए तत्व:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs text-slate-300 text-center mx-auto">
                    <div>• हेडलाइन लाइन: {analysisResult.headlineMaxLines || 3} लाइन्स</div>
                    <div>• {generatorMode === 'video' ? 'वीडियो स्लॉट' : 'फोटो स्लॉट'}: 1 मुख्य स्लॉट</div>
                    <div>• लोगो स्थिति: टॉप-लेफ्ट</div>
                    <div>• लोकेशन बैज: पिल स्टाइल</div>
                  </div>
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={handleApplyAiAnalysis}
                      className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs shadow cursor-pointer transition"
                    >
                      ✓ परिणाम लागू करें और स्टेप 3 पर बढ़ें
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 3: RIBBON, HEADER & FOOTER ELEMENTS */}
          {currentStage === 'ribbon_header_footer' && (
            <div className="space-y-6">
              {/* Channel Logo */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    चैनल लोगो {generatorMode === 'video' ? '(डिफ़ॉल्ट: GIF अपलोड होने पर GIF, अन्यथा PNG)' : '(Channel Logo)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={headerConfig.showLogo}
                    onChange={(e) => setHeaderConfig({ ...headerConfig, showLogo: e.target.checked })}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                </div>
                {headerConfig.showLogo && (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-900 rounded-xl border border-amber-500/30">
                      <div>
                        <span className="text-[11px] font-bold text-amber-300 block">
                          🔄 लोगो लेफ्ट-राइट स्विच अनुमति (Logo ⇄ Location Swap)
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          चालू करने पर Advance, Pro व VIP Desk यूज़र स्टूडियो के स्टेप 6 में लोगो और लोकेशन बॉक्स की जगह आपस में बदल सकेंगे।
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={allowLogoPositionSwitch}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setAllowLogoPositionSwitch(checked);
                            setHeaderConfig((prev) => ({ ...prev, allowLogoPositionSwitch: checked }));
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                          <span>लोगो स्केल: {headerConfig.logoScalePct ?? 100}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={headerConfig.logoScalePct ?? 100}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setHeaderConfig({ ...headerConfig, logoScalePct: val });
                            setVideoLogoScalePct(val);
                          }}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                          <span>पैडिंग: {headerConfig.logoPaddingPx ?? 4}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={30}
                          value={headerConfig.logoPaddingPx ?? 4}
                          onChange={(e) => setHeaderConfig({ ...headerConfig, logoPaddingPx: parseInt(e.target.value) })}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                          <span>पारदर्शिता: {Math.round((videoLogoOpacity ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={100}
                          value={Math.round((videoLogoOpacity ?? 1) * 100)}
                          onChange={(e) => {
                            const op = parseInt(e.target.value) / 100;
                            setVideoLogoOpacity(op);
                            setHeaderConfig({ ...headerConfig, logoOpacity: op });
                          }}
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block mb-1">अलाइनमेंट:</span>
                        <select
                          value={headerConfig.logoAlign || 'left'}
                          onChange={(e) => setHeaderConfig({ ...headerConfig, logoAlign: e.target.value as any })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Date Stamp & AI Watermark (Photo Mode ONLY — Video Mode uses automatic category-wise watermark and no date) */}
              {generatorMode !== 'video' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Date Stamp */}
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-amber-400" />
                      डेट स्टैम्प (Date Stamp)
                    </span>
                    <input
                      type="checkbox"
                      checked={headerConfig.showDate}
                      onChange={(e) => setHeaderConfig({ ...headerConfig, showDate: e.target.checked })}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                  </div>
                  {headerConfig.showDate && (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">डिज़ाइन स्टाइल (5 प्रकार)</label>
                          <select
                            value={headerConfig.dateStampStyle || 'only_text'}
                            onChange={(e) => setHeaderConfig({ ...headerConfig, dateStampStyle: e.target.value as any })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value="only_text">1. केवल टेक्स्ट</option>
                            <option value="white_on_black">2. ब्लैक बॉक्स पर व्हाइट</option>
                            <option value="custom_bg_text">3. कस्टम रंग</option>
                            <option value="circular_badge">4. सर्कुलर बैज</option>
                            <option value="rounded_badge">5. राउंडेड बैज</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">रोटेशन</label>
                          <select
                            value={headerConfig.dateRotation ?? 270}
                            onChange={(e) => setHeaderConfig({ ...headerConfig, dateRotation: parseInt(e.target.value) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value={270}>270° (वर्टिकल लेफ्ट एज - डिफ़ॉल्ट)</option>
                            <option value={0}>0° (हॉरिज़ॉन्टल)</option>
                            <option value={90}>90° (वर्टिकल राइट एज)</option>
                            <option value={180}>180° (उल्टा हॉरिज़ॉन्टल)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Watermark (Part 4: Rotation, Position & Type Controls) */}
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-sky-400" />
                      वाटरमार्क (AI Watermark)
                    </span>
                    <input
                      type="checkbox"
                      checked={watermarkConfig.enabled}
                      onChange={(e) => setWatermarkConfig({ ...watermarkConfig, enabled: e.target.checked })}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                  </div>
                  {watermarkConfig.enabled && (
                    <div className="space-y-2 pt-1">
                      {/* Watermark Type & Position */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">प्रकार (Type)</label>
                          <select
                            value={watermarkConfig.type || 'text'}
                            onChange={(e) => setWatermarkConfig({ ...watermarkConfig, type: e.target.value as any })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value="text">टेक्स्ट वाटरमार्क (Text)</option>
                            <option value="image">इमेज वाटरमार्क (Image)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">स्थिति (Position)</label>
                          <select
                            value={watermarkConfig.position || 'right_edge'}
                            onChange={(e) => setWatermarkConfig({ ...watermarkConfig, position: e.target.value as any })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value="right_edge">Right Edge (डिफ़ॉल्ट)</option>
                            <option value="left_edge">Left Edge</option>
                            <option value="top">Top</option>
                            <option value="bottom">Bottom</option>
                            <option value="center">Centre</option>
                            <option value="custom">Custom</option>
                          </select>
                        </div>
                      </div>

                      {/* Rotation (0, 90, 180, 270) & Opacity */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">रोटेशन (Rotation)</label>
                          <select
                            value={watermarkConfig.rotation ?? 270}
                            onChange={(e) => setWatermarkConfig({ ...watermarkConfig, rotation: parseInt(e.target.value) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value={270}>270° (ऊर्ध्वाधर - डिफ़ॉल्ट)</option>
                            <option value={0}>0° (सामान्य / हॉरिज़ॉन्टल)</option>
                            <option value={90}>90° (दायाँ झुकाव)</option>
                            <option value={180}>180° (उल्टा)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">पारदर्शिता: {Math.round((watermarkConfig.opacity ?? 0.85) * 100)}%</label>
                          <input
                            type="range"
                            min={20}
                            max={100}
                            value={Math.round((watermarkConfig.opacity ?? 0.85) * 100)}
                            onChange={(e) => setWatermarkConfig({ ...watermarkConfig, opacity: parseInt(e.target.value) / 100 })}
                            className="w-full accent-amber-500"
                          />
                        </div>
                      </div>

                      {/* Text vs Image Controls */}
                      {watermarkConfig.type === 'image' ? (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400 block">इमेज URL / पाथ</label>
                          <input
                            type="text"
                            value={watermarkConfig.imageUrl || ''}
                            onChange={(e) => setWatermarkConfig({ ...watermarkConfig, imageUrl: e.target.value })}
                            placeholder="/assets/ai_watermark.png या https://..."
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">लेबल / टेक्स्ट</label>
                            <input
                              type="text"
                              value={watermarkConfig.customText || watermarkConfig.label || 'AI GENERATED'}
                              onChange={(e) => setWatermarkConfig({ ...watermarkConfig, customText: e.target.value, label: e.target.value as any })}
                              placeholder="AI GENERATED"
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">रंग (Color)</label>
                            <input
                              type="color"
                              value={watermarkConfig.textColor || '#FFFFFF'}
                              onChange={(e) => setWatermarkConfig({ ...watermarkConfig, textColor: e.target.value })}
                              className="w-full h-7 bg-slate-900 rounded cursor-pointer"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              )}

              {/* Breaking / Suvichar Ribbon (Photo Mode ONLY) */}
              {generatorMode !== 'video' && (
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    रिबन (Breaking / Suvichar Ribbon)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={ribbonConfig.enabled}
                      onChange={(e) => setRibbonConfig({ ...ribbonConfig, enabled: e.target.checked })}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                  </div>
                </div>
                {ribbonConfig.enabled && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'breaking' as const, label: '📢 ब्रेकिंग न्यूज़ रिबन' },
                        { id: 'suvichar' as const, label: '🌅 सुविचार रिबन' },
                      ].map((opt) => {
                        const activeRibType = ribbonConfig.ribbonLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              const firstItem = opt.id === 'suvichar' ? suvicharCalloutLibrary[0] : BUILTIN_RIBBONS[0];
                              setRibbonConfig({
                                ...ribbonConfig,
                                ribbonLibraryType: opt.id,
                                ribbonId: firstItem?.id || ribbonConfig.ribbonId,
                                customRibbonUrl: firstItem?.url || ribbonConfig.customRibbonUrl,
                              });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              activeRibType === opt.id
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    {(() => {
                      const activeRibType = ribbonConfig.ribbonLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                      const ribItems = activeRibType === 'suvichar' ? suvicharCalloutLibrary : BUILTIN_RIBBONS;
                      return (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1.5 bg-slate-900/60 rounded-lg border border-slate-800">
                          {ribItems.map((r) => {
                            const isSel = ribbonConfig.ribbonId === r.id || ribbonConfig.customRibbonUrl === r.url;
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() =>
                                  setRibbonConfig({
                                    ...ribbonConfig,
                                    enabled: true,
                                    ribbonLibraryType: activeRibType,
                                    ribbonId: r.id,
                                    customRibbonUrl: r.url || ribbonConfig.customRibbonUrl,
                                  })
                                }
                                className={`p-1.5 rounded-lg border flex flex-col items-center gap-1 transition cursor-pointer ${
                                  isSel
                                    ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400'
                                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                                }`}
                              >
                                <img src={r.url} alt={r.name} className="h-6 max-w-full object-contain" />
                                <span className="text-[9px] font-bold text-slate-200 truncate w-full text-center">{r.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                    {generatorMode === 'video' && videoRibbonLayers.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <span className="text-[10px] text-amber-300 font-bold block">सक्रिय अतिरिक्त रिबन लेयर्स:</span>
                        {videoRibbonLayers.map((rib, rIdx) => (
                          <div key={rib.id} className="flex items-center justify-between p-2 bg-slate-900 rounded-lg border border-slate-800 text-[11px]">
                            <span className="font-bold text-slate-200">{rib.name} ({rib.type})</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono text-slate-400">Y: {Math.round(rib.rect.y)}%</span>
                              <button
                                type="button"
                                onClick={() => setVideoRibbonLayers(videoRibbonLayers.filter((_, i) => i !== rIdx))}
                                className="text-red-400 hover:text-red-300 text-[10px] font-bold"
                              >
                                हटाएँ
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              )}

              {/* Callouts Section: Photo Mode = Side-by-Side (Story Callout + Location Badge), Video Mode = Location Badge ONLY */}
              <div className={generatorMode === 'photo' ? 'grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch' : 'space-y-4'}>
                {/* LEFT: Full Story Callout (Photo Mode ONLY - Strictly Excluded from Video Mode) */}
                {generatorMode === 'photo' && (
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-amber-400" />
                        पूरी खबर विवरण कॉलआउट (Story Callout)
                      </span>
                      <input
                        type="checkbox"
                        checked={fullStoryCalloutConfig.enabled}
                        onChange={(e) => setFullStoryCalloutConfig({ ...fullStoryCalloutConfig, enabled: e.target.checked })}
                        className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </div>
                    {fullStoryCalloutConfig.enabled && (
                      <div className="space-y-2.5 pt-1">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">कॉलआउट टेक्स्ट</label>
                          <input
                            type="text"
                            value={fullStoryCalloutConfig.text}
                            onChange={(e) => setFullStoryCalloutConfig({ ...fullStoryCalloutConfig, text: e.target.value })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">विजिबिलिटी पॉलिसी</label>
                          <select
                            value={fullStoryCalloutConfig.calloutVisibilityPolicy || 'optional'}
                            onChange={(e) => setFullStoryCalloutConfig({ ...fullStoryCalloutConfig, calloutVisibilityPolicy: e.target.value as any })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                          >
                            <option value="optional">Optional (यूजर टॉगल कर सके)</option>
                            <option value="forced_on">Forced ON (हमेशा दिखे)</option>
                            <option value="disabled">Disabled (कभी न दिखे)</option>
                          </select>
                        </div>

                        {/* Approved Callout PNG Library Picker (Breaking vs Suvichar + Multi-Select) */}
                        <div className="space-y-1.5 pt-1">
                          <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                            {[
                              { id: 'breaking' as const, label: '📢 ब्रेकिंग न्यूज़ कॉलआउट' },
                              { id: 'suvichar' as const, label: '🌅 सुविचार कॉलआउट' },
                            ].map((opt) => {
                              const activeType = fullStoryCalloutConfig.calloutLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                              const isSel = activeType === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    setFullStoryCalloutConfig((prev) => ({
                                      ...prev,
                                      calloutLibraryType: opt.id,
                                    }))
                                  }
                                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                    isSel
                                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          {(() => {
                            const activeCalloutType = fullStoryCalloutConfig.calloutLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                            const activeList = activeCalloutType === 'suvichar' ? suvicharCalloutLibrary : calloutLibrary;
                            const selectedIds = fullStoryCalloutConfig.selectedCalloutIds || (fullStoryCalloutConfig.calloutAssetId ? [fullStoryCalloutConfig.calloutAssetId] : []);
                            const selectedUrls = fullStoryCalloutConfig.selectedCalloutUrls || (fullStoryCalloutConfig.manualCalloutAsset ? [fullStoryCalloutConfig.manualCalloutAsset] : []);
                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setIsCalloutListExpanded(!isCalloutListExpanded)}
                                  className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold text-slate-200">
                                      {activeCalloutType === 'suvichar' ? 'सुविचार कॉलआउट लाइब्रेरी' : 'केंद्रीय स्वीकृत कॉलआउट लाइब्रेरी'} ({activeList.length})
                                    </span>
                                    {selectedIds.length > 0 && (
                                      <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded font-semibold truncate max-w-[140px]">
                                        ✓ {selectedIds.length} चयनित
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-slate-400">
                                    {isCalloutListExpanded ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4" />}
                                  </div>
                                </button>

                                {isCalloutListExpanded && (
                                  <>
                                    {activeList.length > 0 ? (
                                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto p-2 bg-slate-900/60 rounded-xl border border-slate-800">
                                        {activeList.map((item) => {
                                          const assetUrl = item.url || item.assetUrl;
                                          const isSelected =
                                            selectedIds.includes(item.id) ||
                                            selectedUrls.includes(assetUrl) ||
                                            manualCalloutAssetUrl === assetUrl ||
                                            fullStoryCalloutConfig.manualCalloutAsset === assetUrl ||
                                            fullStoryCalloutConfig.calloutAssetId === item.id;
                                          return (
                                            <button
                                              key={item.id}
                                              type="button"
                                              onClick={() => {
                                                const nextIds = selectedIds.includes(item.id)
                                                  ? selectedIds.filter((id) => id !== item.id)
                                                  : [...selectedIds, item.id];
                                                const nextUrls = selectedUrls.includes(assetUrl)
                                                  ? selectedUrls.filter((u) => u !== assetUrl)
                                                  : [...selectedUrls, assetUrl];
                                                const primaryId = nextIds[0] || '';
                                                const primaryUrl = nextUrls[0] || '';
                                                setManualCalloutAssetUrl(primaryUrl);
                                                setFullStoryCalloutConfig({
                                                  ...fullStoryCalloutConfig,
                                                  enabled: true,
                                                  calloutLibraryType: activeCalloutType,
                                                  calloutAssetId: primaryId,
                                                  manualCalloutAsset: primaryUrl,
                                                  selectedCalloutIds: nextIds,
                                                  selectedCalloutUrls: nextUrls,
                                                  calloutAssetMode: 'static_image',
                                                });
                                              }}
                                              className={`p-2 rounded-lg border flex flex-col items-center gap-1.5 transition cursor-pointer text-left ${
                                                isSelected
                                                  ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400'
                                                  : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                                              }`}
                                            >
                                              <div className="w-full h-10 flex items-center justify-center bg-slate-950/80 rounded overflow-hidden p-1">
                                                <img src={assetUrl} alt={item.name} className="max-h-full max-w-full object-contain" />
                                              </div>
                                              <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                                                {item.name}
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="p-3 text-center text-[10px] text-slate-400 bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                                        इस श्रेणी में अभी कोई स्वीकृत डिज़ाइन उपलब्ध नहीं है।
                                      </div>
                                    )}
                                  </>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                  {fullStoryCalloutConfig.enabled && (
                    <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                      <span className="text-amber-400 font-bold block mb-0.5">प्लान नियम:</span>
                      Basic/Adv: फिक्स डिफ़ॉल्ट | Pro/VIP: वैकल्पिक चयन उपलब्ध
                    </div>
                  )}
                </div>
                )}

                {/* RIGHT: Location Badge */}
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-rose-400" />
                        लोकेशन बैज कॉलआउट (Location Badge Callout)
                      </span>
                      <input
                        type="checkbox"
                        checked={headerConfig.showLocation}
                        onChange={(e) => setHeaderConfig({ ...headerConfig, showLocation: e.target.checked })}
                        className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </div>
                    {headerConfig.showLocation && (() => {
                      const badgeAsset =
                        headerConfig.manualLocationAsset ||
                        locationBadgeLibrary.find((b) => b.id === headerConfig.locationBadgeAssetId)?.url ||
                        locationBadgeLibrary.find((b) => b.id === headerConfig.locationBadgeAssetId)?.assetUrl ||
                        (locationBadgeLibrary.length > 0 ? (locationBadgeLibrary[0].url || locationBadgeLibrary[0].assetUrl) : undefined);

                      return (
                        <div className="space-y-2.5 pt-1">
                          {/* Location Badge Library Selection */}
                          <div className="space-y-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsLocationBadgeListExpanded(!isLocationBadgeListExpanded)}
                              className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-slate-200">
                                  केंद्रीय स्वीकृत लोकेशन बैज लाइब्रेरी से चुनें ({locationBadgeLibrary.length})
                                </span>
                                {(headerConfig.manualLocationAsset || headerConfig.locationBadgeAssetId) && (
                                  <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded font-semibold truncate max-w-[140px]">
                                    ✓ {locationBadgeLibrary.find(b => b.id === headerConfig.locationBadgeAssetId || (b.url || b.assetUrl) === headerConfig.manualLocationAsset)?.name || 'चयनित'}
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-400">
                                {isLocationBadgeListExpanded ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4" />}
                              </div>
                            </button>

                            {isLocationBadgeListExpanded && (
                              <>
                                {locationBadgeLibrary.length > 0 ? (
                                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-900/60 rounded-xl border border-slate-800">
                                    {locationBadgeLibrary.map((item) => {
                                      const assetUrl = item.url || item.assetUrl;
                                      const isSelected = headerConfig.locationBadgeAssetId === item.id || headerConfig.manualLocationAsset === assetUrl;
                                      return (
                                        <button
                                          key={item.id}
                                          type="button"
                                          onClick={() => {
                                            const chosenColor = item.typographyConfig?.textColor || item.typographyConfig?.color || '#FFFFFF';
                                            if (generatorMode === 'video') {
                                              setVideoLocationBadgeUrl(assetUrl);
                                            }
                                            setHeaderConfig({
                                              ...headerConfig,
                                              showLocation: true,
                                              locationBadgeAssetId: item.id,
                                              manualLocationAsset: assetUrl,
                                              textRegion: item.textRegion,
                                              typographyConfig: item.typographyConfig,
                                              sliceConfig: item.sliceConfig || { leftWidthPct: 0.21, rightWidthPct: 0.09, centerMinPct: 0.7 },
                                              locationBadgeMode: 'static_image',
                                              locationTextColor: chosenColor,
                                            });
                                          }}
                                          className={`p-2 rounded-lg border flex flex-col items-center gap-1.5 transition cursor-pointer text-left ${
                                            isSelected
                                              ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400'
                                              : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                                          }`}
                                        >
                                          <div className="w-full h-10 flex items-center justify-center bg-slate-950/80 rounded overflow-hidden p-1">
                                            <img src={assetUrl} alt={item.name} className="max-h-full max-w-full object-contain" />
                                          </div>
                                          <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                                            {item.name}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="p-3 text-center text-[10px] text-slate-400 bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                                    इस श्रेणी में अभी कोई स्वीकृत डिज़ाइन उपलब्ध नहीं है।
                                  </div>
                                )}
                              </>
                            )}

                            {/* Location Text Color Control */}
                            <div className="mt-2.5 flex items-center justify-between bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                              <span className="text-[10px] text-slate-300 font-semibold">लोकेशन टेक्स्ट रंग:</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setHeaderConfig({ ...headerConfig, locationTextColor: '#000000' })}
                                  className={`px-2 py-0.5 text-[9px] font-bold rounded cursor-pointer border ${
                                    (headerConfig.locationTextColor || '#000000').toLowerCase() === '#000000'
                                      ? 'bg-black text-white border-amber-400'
                                      : 'bg-slate-800 text-slate-400 border-slate-700'
                                  }`}
                                >
                                  काला (Black)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHeaderConfig({ ...headerConfig, locationTextColor: '#FFFFFF' })}
                                  className={`px-2 py-0.5 text-[9px] font-bold rounded cursor-pointer border ${
                                    (headerConfig.locationTextColor || '').toLowerCase() === '#ffffff'
                                      ? 'bg-white text-black border-amber-400'
                                      : 'bg-slate-800 text-slate-400 border-slate-700'
                                  }`}
                                >
                                  सफेद (White)
                                </button>
                                <input
                                  type="color"
                                  value={headerConfig.locationTextColor || '#000000'}
                                  onChange={(e) => setHeaderConfig({ ...headerConfig, locationTextColor: e.target.value })}
                                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                                />
                              </div>
                            </div>

                            {/* AI 3-Slice Horizontal Stretching Markers */}
                            {badgeAsset && (
                              <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800 space-y-2 mt-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-amber-300">
                                    AI 3-स्लाइस स्मार्ट स्ट्रेचिंग (Smart Slices):
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHeaderConfig({
                                        ...headerConfig,
                                        sliceConfig: { leftWidthPct: 0.28, rightWidthPct: 0.15, centerMinPct: 0.57 },
                                      });
                                    }}
                                    className="text-[9px] text-amber-400 hover:underline cursor-pointer"
                                  >
                                    डिफ़ॉल्ट (28% / 15%)
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                  <div>
                                    <div className="flex justify-between text-slate-400 mb-0.5">
                                      <span>बायां पिन:</span>
                                      <span className="text-white font-bold">{Math.round((headerConfig.sliceConfig?.leftWidthPct ?? 0.28) * 100)}%</span>
                                    </div>
                                    <input
                                      type="range"
                                      min="10"
                                      max="50"
                                      value={Math.round((headerConfig.sliceConfig?.leftWidthPct ?? 0.28) * 100)}
                                      onChange={(e) => {
                                        const left = Number(e.target.value) / 100;
                                        const right = headerConfig.sliceConfig?.rightWidthPct ?? 0.15;
                                        setHeaderConfig({
                                          ...headerConfig,
                                          sliceConfig: {
                                            leftWidthPct: left,
                                            rightWidthPct: right,
                                            centerMinPct: Math.max(0.1, 1 - left - right),
                                          },
                                        });
                                      }}
                                      className="w-full accent-amber-500 h-1"
                                    />
                                  </div>
                                  <div>
                                    <div className="flex justify-between text-slate-400 mb-0.5">
                                      <span>दायां कैप:</span>
                                      <span className="text-white font-bold">{Math.round((headerConfig.sliceConfig?.rightWidthPct ?? 0.15) * 100)}%</span>
                                    </div>
                                    <input
                                      type="range"
                                      min="5"
                                      max="35"
                                      value={Math.round((headerConfig.sliceConfig?.rightWidthPct ?? 0.15) * 100)}
                                      onChange={(e) => {
                                        const right = Number(e.target.value) / 100;
                                        const left = headerConfig.sliceConfig?.leftWidthPct ?? 0.28;
                                        setHeaderConfig({
                                          ...headerConfig,
                                          sliceConfig: {
                                            leftWidthPct: left,
                                            rightWidthPct: right,
                                            centerMinPct: Math.max(0.1, 1 - left - right),
                                          },
                                        });
                                      }}
                                      className="w-full accent-amber-500 h-1"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Badge Preview (3-Slice Dynamic Sizing) */}
                            {badgeAsset && (() => {
                              const leftPct = Math.round((headerConfig.sliceConfig?.leftWidthPct ?? 0.21) * 100);
                              const rightPct = Math.round((headerConfig.sliceConfig?.rightWidthPct ?? 0.09) * 100);
                              const sampleCity = formatCleanLocationText(dummyLocation || 'भोपाल') || 'भोपाल';
                              return (
                                <div className="p-2 bg-slate-900/60 rounded-lg border border-slate-800 flex items-center justify-between mt-2">
                                  <span className="text-[10px] text-slate-400">बैज प्रीव्यू:</span>
                                  <div className="relative h-7 inline-flex items-stretch overflow-hidden rounded shadow" style={{ minWidth: '108px' }}>
                                    <div className="h-full shrink-0 overflow-hidden" style={{ width: '28px' }}>
                                      <img
                                        src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                        alt=""
                                        className="h-full max-w-none object-cover object-left"
                                        style={{ width: `${Math.round((28 * 100) / Math.max(12, leftPct))}px` }}
                                      />
                                    </div>
                                    <div className="relative flex-1 flex items-center justify-center px-2.5 overflow-hidden">
                                      <img
                                        src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                        alt=""
                                        className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                                        style={{ transform: 'scaleX(2.6)', transformOrigin: 'center center' }}
                                      />
                                      <span
                                        className="relative z-10 text-[10px] font-black whitespace-nowrap leading-none"
                                        style={{ color: headerConfig.locationTextColor || '#FFFFFF' }}
                                      >
                                        {sampleCity}
                                      </span>
                                    </div>
                                    <div className="h-full shrink-0 overflow-hidden" style={{ width: '10px' }}>
                                      <img
                                        src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                        alt=""
                                        className="h-full max-w-none object-cover object-right"
                                        style={{ width: `${Math.round((10 * 100) / Math.max(5, rightPct))}px` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Bug Group C3: Location Word Limit Configuration */}
                            <div className="mt-2.5 flex items-center justify-between bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                              <div>
                                <span className="text-[10px] text-slate-200 font-semibold block">लोकेशन शब्द सीमा (Word Limit):</span>
                                <span className="text-[9px] text-slate-400">अधिकतम शब्दों की सीमा (2, 3, या 4 शब्द)</span>
                              </div>
                              <select
                                value={headerConfig.maxLocationWords || 3}
                                onChange={(e) => setHeaderConfig({ ...headerConfig, maxLocationWords: parseInt(e.target.value) || 3 })}
                                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-xs text-white"
                              >
                                <option value={2}>अधिकतम 2 शब्द</option>
                                <option value={3}>अधिकतम 3 शब्द (डिफ़ॉल्ट)</option>
                                <option value={4}>अधिकतम 4 शब्द</option>
                              </select>
                            </div>

                            {/* Bug Group C4: Supports Location Background Color Toggle */}
                            <div className="mt-2 flex items-center justify-between bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                              <div>
                                <span className="text-[10px] text-slate-200 font-semibold block">डायनामिक बैकग्राउंड रंग अनुमति:</span>
                                <span className="text-[9px] text-slate-400">क्या यूज़र स्टूडियो में रंग बदल सकता है? (स्टैटिक बैज के लिए बंद रखें)</span>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={headerConfig.supportsLocationBadgeBackgroundColor !== false}
                                  onChange={(e) => setHeaderConfig({ ...headerConfig, supportsLocationBadgeBackgroundColor: e.target.checked })}
                                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                                />
                              </label>
                            </div>

                            {/* Banned Location Badges (e.g. ban red badges on red background) */}
                            <div className="mt-2 bg-slate-900/80 p-2.5 rounded-lg border border-red-500/30 space-y-1.5">
                              <span className="text-[10px] text-red-300 font-bold block">
                                प्रतिबंधित लोकेशन बैज (Banned Location Badges — स्टूडियो में छिपाएं):
                              </span>
                              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                                {locationBadgeLibrary.map((badge) => {
                                  const isBanned = (headerConfig.bannedLocationBadgeIds || []).includes(badge.id);
                                  return (
                                    <button
                                      key={badge.id}
                                      type="button"
                                      onClick={() => {
                                        const prev = headerConfig.bannedLocationBadgeIds || [];
                                        const next = isBanned ? prev.filter((id) => id !== badge.id) : [...prev, badge.id];
                                        setHeaderConfig({ ...headerConfig, bannedLocationBadgeIds: next });
                                      }}
                                      className={`px-2 py-1 rounded text-[9px] font-bold border flex items-center gap-1 cursor-pointer transition ${
                                        isBanned
                                          ? 'bg-red-600/30 border-red-500 text-red-200'
                                          : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
                                      }`}
                                    >
                                      <span>{isBanned ? '🚫' : '✓'}</span>
                                      <span className="truncate max-w-[90px]">{badge.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  {headerConfig.showLocation && (
                    <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                      <span className="text-rose-400 font-bold block mb-0.5">स्थान:</span>
                      सैंपल टेस्ट में भोपाल (📍 भोपाल) दिखेगा, लाइव में यूज़र का शहर
                    </div>
                  )}
                </div>
              </div>

              {/* Optional POWERED BY Element (Photo Mode ONLY) */}
              {generatorMode !== 'video' && (
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-400" />
                      <span>POWERED BY बैज (ऐच्छिक ग्राफ़िक तत्व)</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      स्थाई फुटर से स्वतंत्र। आवश्यकतानुसार ऑन/ऑफ करें (डिफ़ॉल्ट बंद)।
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={poweredByConfig.enabled}
                      onChange={(e) => setPoweredByConfig({ ...poweredByConfig, enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                  </label>
                </div>

                {poweredByConfig.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">बैज टेक्स्ट</label>
                      <input
                        type="text"
                        value={poweredByConfig.text}
                        onChange={(e) => setPoweredByConfig({ ...poweredByConfig, text: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">फ़ॉन्ट साइज़ (px)</label>
                      <input
                        type="number"
                        min={10}
                        max={36}
                        value={poweredByConfig.fontSize || 16}
                        onChange={(e) => setPoweredByConfig({ ...poweredByConfig, fontSize: parseInt(e.target.value) || 16 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Permanent Protected Footer */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    स्थाई फुटर सेटिंग्स (Protected Channel Profile Footer)
                  </h4>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                    सुरक्षित फुटर
                  </span>
                </div>

                {/* Conflict Alert Banner */}
                {isFooterColorConflict && (
                  <div className="p-3 bg-red-950/90 border border-red-500 rounded-xl text-xs font-bold text-red-200 flex items-center gap-2 shadow-lg animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>⚠️ प्राइमरी फुटर रंग और प्रतिबंधित (Banned) फुटर रंग समान नहीं हो सकते! कृपया अलग रंग चुनें।</span>
                  </div>
                )}

                {/* Mode A vs Mode B vs Mode C (PNG Footer) Mutual Exclusivity Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-3 rounded-xl bg-slate-900 p-1 border border-slate-800 gap-1">
                  <button
                    type="button"
                    onClick={() => setFooterMode('branding')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      footerMode === 'branding'
                        ? 'bg-amber-500 text-slate-950 font-black shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>Mode A: ब्रांडिंग कलर</span>
                    {footerMode === 'branding' && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isProOrVipUser) {
                        setFeedbackMsg({
                          type: 'error',
                          text: 'कस्टम फ़ुटर सुविधा केवल Pro और VIP Desk प्लान यूज़र्स के लिए उपलब्ध है।',
                        });
                        return;
                      }
                      setFooterMode('custom_footer');
                    }}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      footerMode === 'custom_footer'
                        ? 'bg-amber-500 text-slate-950 font-black shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>Mode B: कस्टम फ़ुटर</span>
                    {!isProOrVipUser ? (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-800">
                        🔒 Pro/VIP
                      </span>
                    ) : footerMode === 'custom_footer' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFooterMode('png_footer')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      footerMode === 'png_footer'
                        ? 'bg-amber-500 text-slate-950 font-black shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>Mode C: PNG फ़ुटर (बिना BG)</span>
                    {footerMode === 'png_footer' && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {footerMode === 'png_footer' ? (
                  <div className="p-3 bg-slate-900/80 border border-amber-500/40 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-[11px] font-bold text-amber-300 block">
                          डायरेक्ट PNG फ़ुटर (पारदर्शी बैकग्राउंड / बिना BG कलर)
                        </label>
                        <p className="text-[10px] text-slate-400">
                          PNG फ़ुटर चुनने पर बैकग्राउंड में कोई सॉलिड कलर नहीं लगेगा — सीधा PNG फ़ुटर और स्थायी डिफ़ॉल्ट आइकन/टेक्स्ट रंग लागू होंगे।
                        </p>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0">
                        PNG Mode
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{pngFooterUrl ? 'PNG फ़ुटर बदलें' : 'PNG फ़ुटर अपलोड करें'}</span>
                        <input
                          type="file"
                          accept="image/png,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              if (ev.target?.result) {
                                const dataUrl = String(ev.target.result);
                                setPngFooterUrl(dataUrl);
                                setFooterConfig((prev) => ({
                                  ...prev,
                                  footerMode: 'png_footer',
                                  isTransparentBg: true,
                                  footerBgColor: 'transparent',
                                  customFooterPngUrl: dataUrl,
                                }));
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {pngFooterUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setPngFooterUrl('');
                            setFooterConfig((prev) => ({
                              ...prev,
                              customFooterPngUrl: undefined,
                            }));
                          }}
                          className="px-2.5 py-2 bg-red-950/80 border border-red-700/60 text-red-200 hover:text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          हटाएं
                        </button>
                      )}
                    </div>
                    {pngFooterUrl && (
                      <div className="p-2 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-center">
                        <img src={pngFooterUrl} alt="PNG Footer Preview" className="max-h-14 w-auto object-contain" />
                      </div>
                    )}
                  </div>
                ) : footerMode === 'custom_footer' ? (
                  <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-amber-300 block">
                        कस्टम फ़ुटर लाइब्रेरी से चुनें (Custom Footer Library):
                      </label>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                        Mode B सक्रिय
                      </span>
                    </div>
                    {customFootersLibrary.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1">
                        {customFootersLibrary.map((cf) => {
                          const isSel = selectedCustomFooterId === cf.id;
                          return (
                            <button
                              key={cf.id}
                              type="button"
                              onClick={() => setSelectedCustomFooterId(cf.id)}
                              className={`p-2.5 rounded-lg border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                                isSel
                                  ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400'
                                  : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-white truncate">{cf.name}</span>
                                {isSel && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                <span className="inline-flex items-center gap-1">
                                  <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: cf.footerConfig?.footerBgColor || '#FFFFFF' }} />
                                  <span>BG</span>
                                </span>
                                <span>|</span>
                                <span>ऊंचाई: {cf.footerConfig?.footerHeightPct || 8}%</span>
                                <span>|</span>
                                <span>सेपरेटर: {cf.footerConfig?.separator || '|'}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 p-2">
                        कोई कस्टम फ़ुटर उपलब्ध नहीं है। कृपया कंट्रोल रूम के Asset Library में फ़ुटर डिज़ाइन करें।
                      </p>
                    )}
                  </div>
                ) : (
                  /* Mode A: Standard Footer Colour & Multi-Color Banned Settings */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Primary Footer Colour (Default for users) */}
                    <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2">
                      <label className="text-[11px] font-bold text-white block">
                        प्राइमरी फुटर रंग (Default Footer Colour) *
                      </label>
                      <p className="text-[10px] text-slate-400">
                        यूज़र्स के लिए डिफ़ॉल्ट फुटर बैकग्राउंड रंग।
                      </p>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="color"
                          value={primaryFooterColor}
                          onChange={(e) => {
                            setPrimaryFooterColor(e.target.value);
                            setFooterConfig((prev) => ({
                              ...prev,
                              primaryFooterColor: e.target.value,
                              footerBgColor: e.target.value,
                            }));
                          }}
                          className="w-10 h-8 rounded-lg bg-slate-800 border border-slate-700 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={primaryFooterColor}
                          onChange={(e) => {
                            setPrimaryFooterColor(e.target.value);
                            setFooterConfig((prev) => ({
                              ...prev,
                              primaryFooterColor: e.target.value,
                              footerBgColor: e.target.value,
                            }));
                          }}
                          className="px-2.5 py-1 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-xs w-28 uppercase"
                        />
                      </div>
                      {/* Presets with Banned Tooltip */}
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {['#FFFFFF', '#0F172A', '#FFE600', '#DC2626', '#000000', '#1E3A8A', '#047857'].map((c) => {
                          const isBanned = bannedFooterColors.some((bc) => bc.toLowerCase() === c.toLowerCase());
                          return (
                            <button
                              key={c}
                              type="button"
                              disabled={isBanned}
                              onClick={() => {
                                if (isBanned) return;
                                setPrimaryFooterColor(c);
                                setFooterConfig((prev) => ({
                                  ...prev,
                                  primaryFooterColor: c,
                                  footerBgColor: c,
                                }));
                              }}
                              className={`w-6 h-6 rounded-md border transition ${
                                isBanned
                                  ? 'opacity-30 cursor-not-allowed border-red-500 line-through'
                                  : primaryFooterColor.toLowerCase() === c.toLowerCase()
                                  ? 'ring-2 ring-amber-400 border-white cursor-pointer'
                                  : 'border-white/20 hover:scale-105 cursor-pointer'
                              }`}
                              style={{ backgroundColor: c }}
                              title={isBanned ? 'यह रंग इस Template के लिए Master Admin द्वारा प्रतिबंधित है।' : c}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Banned Footer Colours (Part 12: Multi-Color Selection) */}
                    <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-white block">
                          प्रतिबंधित फुटर रंग (Banned Footer Colours)
                        </label>
                        <span className="text-[9px] text-amber-400 font-bold">
                          {bannedFooterColors.length} रंग प्रतिबंधित
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        एडमिन द्वारा प्रतिबंधित रंग जिन्हें यूज़र स्टूडियो में नहीं चुन सकते।
                      </p>

                      {bannedFooterColors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-950 rounded-lg border border-slate-800">
                          {bannedFooterColors.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-red-950/80 border border-red-700/60 text-red-200"
                            >
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} />
                              <span>{c}</span>
                              <button
                                type="button"
                                onClick={() => setBannedFooterColors((prev) => prev.filter((bc) => bc.toLowerCase() !== c.toLowerCase()))}
                                className="text-red-400 hover:text-white ml-0.5 cursor-pointer font-bold"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="text-[9px] text-slate-400">क्विक टॉगल:</span>
                        {['#FFFFFF', '#000000', '#DC2626', '#FFE600', '#0F172A', '#16A34A', '#2563EB', '#EA580C', '#7C3AED'].map((c) => {
                          const isBanned = bannedFooterColors.some((bc) => bc.toLowerCase() === c.toLowerCase());
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                if (isBanned) {
                                  setBannedFooterColors((prev) => prev.filter((bc) => bc.toLowerCase() !== c.toLowerCase()));
                                } else {
                                  setBannedFooterColors((prev) => [...prev, c.toUpperCase()]);
                                }
                              }}
                              className={`w-6 h-6 rounded-md border flex items-center justify-center transition cursor-pointer ${
                                isBanned
                                  ? 'ring-2 ring-red-500 border-white relative'
                                  : 'border-white/20 hover:scale-105'
                              }`}
                              style={{ backgroundColor: c }}
                              title={isBanned ? `${c} (प्रतिबंधित - हटाने के लिए क्लिक करें)` : `${c} (प्रतिबंधित करने के लिए क्लिक करें)`}
                            >
                              {isBanned && <span className="text-[9px] font-black text-red-500 bg-white/90 rounded-full px-0.5">✕</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Transparent Footer Toggle (No Strip BG — Icons + Text Only) */}
                {footerMode === 'branding' && (
                  <div className="p-2.5 bg-slate-900/80 border border-emerald-500/30 rounded-xl flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-300 block">
                        पारदर्शी फुटर (बिना बैकग्राउंड स्ट्रिप — केवल आइकन व टेक्स्ट)
                      </span>
                      <span className="text-[10px] text-slate-400">
                        पीछे की पीली/सफेद/लाल पट्टी हटेगी — सिर्फ सोशल, वेब और WhatsApp आइकन + टेक्स्ट दिखेंगे।
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextTrans = !footerConfig.isTransparentBg;
                        setFooterConfig({
                          ...footerConfig,
                          isTransparentBg: nextTrans,
                          footerBgColor: nextTrans ? 'transparent' : (primaryFooterColor || '#FFFFFF'),
                        });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer transition shrink-0 ${
                        footerConfig.isTransparentBg
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {footerConfig.isTransparentBg ? 'चालू (Transparent ON)' : 'बंद (Solid Strip)'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">फुटर चौड़ाई (%)</label>
                    <input
                      type="number"
                      min={70}
                      max={100}
                      value={footerConfig.footerWidthPct || 100}
                      onChange={(e) => setFooterConfig({ ...footerConfig, footerWidthPct: parseInt(e.target.value) || 100 })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">स्थायी डिफ़ॉल्ट टेक्स्ट रंग</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={footerConfig.footerTextColor || '#000000'}
                        onChange={(e) => setFooterConfig({ ...footerConfig, footerTextColor: e.target.value })}
                        className="w-10 h-8 bg-slate-900 border border-slate-700 rounded-lg cursor-pointer"
                      />
                      <input
                        type="text"
                        value={footerConfig.footerTextColor || '#000000'}
                        onChange={(e) => setFooterConfig({ ...footerConfig, footerTextColor: e.target.value })}
                        className="px-2.5 py-1 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-xs w-28 uppercase"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">स्थायी आइकन रंग / स्टाइल</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'color', label: 'ब्रांड (रंगीन)' },
                        { id: 'white', label: 'सफेद (Light)' },
                        { id: 'black', label: 'गहरा (Dark)' },
                        { id: 'auto', label: 'ऑटो (Auto)' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFooterConfig({ ...footerConfig, footerIconStyle: opt.id as any, footerIconColor: undefined })}
                          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                            !footerConfig.footerIconColor && (footerConfig.footerIconStyle || 'color') === opt.id
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-800">
                      <label className="text-[10px] font-bold text-amber-300 block mb-1">
                        SVG आइकन सिंगल कलर (सभी आइकन का एक रंग):
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={footerConfig.footerIconColor || '#FFFFFF'}
                          onChange={(e) => setFooterConfig({ ...footerConfig, footerIconColor: e.target.value })}
                          className="w-8 h-7 bg-slate-900 border border-slate-700 rounded cursor-pointer"
                        />
                        <input
                          type="text"
                          value={footerConfig.footerIconColor || ''}
                          onChange={(e) => setFooterConfig({ ...footerConfig, footerIconColor: e.target.value || undefined })}
                          placeholder="#FFFFFF"
                          className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-white font-mono text-[11px] w-24 uppercase"
                        />
                        {footerConfig.footerIconColor && (
                          <button
                            type="button"
                            onClick={() => setFooterConfig({ ...footerConfig, footerIconColor: undefined })}
                            className="text-[10px] text-red-400 hover:text-white px-1.5 py-0.5 rounded bg-slate-800 cursor-pointer"
                          >
                            रीसेट
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Video Footer Position Selector (Part 7, Req 15) */}
                {generatorMode === 'video' && (
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <label className="text-[11px] font-bold text-amber-300 block">
                      वीडियो फुटर स्थिति (Movable Video Footer Position)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVideoFooterPosition('bottom');
                          setFooterRect({ x: 0, y: 92, width: 100, height: 8 });
                        }}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          videoFooterPosition === 'bottom'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>बॉटम (Bottom)</span>
                        <span className="text-[9px] opacity-70">निचले हिस्से में</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoFooterPosition('top');
                          setFooterRect({ x: 0, y: 0, width: 100, height: 8 });
                        }}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          videoFooterPosition === 'top'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>टॉप (Top)</span>
                        <span className="text-[9px] opacity-70">ऊपरी किनारे पर</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoFooterPosition('header');
                          setFooterRect({ x: 0, y: 8, width: 100, height: 8 });
                        }}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          videoFooterPosition === 'header'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>हेडर बार (Header)</span>
                        <span className="text-[9px] opacity-70">हेडर के ठीक नीचे</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoFooterPosition('custom')}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          videoFooterPosition === 'custom'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>कस्टम (Custom)</span>
                        <span className="text-[9px] opacity-70">स्टेप 4 में ड्रैग करें</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Video Watermark Controls removed from Video Frame Generator (handled automatically by category/channel settings in Video Studio) */}
              </div>
            </div>
          )}

          {/* STAGE 4: CANVAS MARKING & ELEMENT ADJUSTMENT */}
          {currentStage === 'canvas_marking' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Canvas Column */}
              <div className="lg:col-span-7 flex flex-col items-center">
                {/* Safe Zone & Layout Lock Toggle Header */}
                <div
                  className="flex items-center justify-between w-full mb-2"
                  style={{
                    maxWidth: selectedRatio === '4:5' ? '420px' : selectedRatio === '1:1' ? '400px' : selectedRatio === '4:3' ? '460px' : '320px',
                  }}
                >
                  <span className="text-xs font-bold text-slate-300">कैनवास मार्किंग (वेब एडिटर)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsLayoutLocked(!isLayoutLocked)}
                      className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 text-xs font-black transition-all cursor-pointer ${
                        isLayoutLocked
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-300'
                          : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700'
                      }`}
                    >
                      {isLayoutLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{isLayoutLocked ? 'लेआउट लॉक ON' : 'लेआउट लॉक करें'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSafeZoneConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
                      className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                        safeZoneConfig.enabled
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-sm'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>सेफ ज़ोन {safeZoneConfig.enabled ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                </div>

                {/* Safe Zone Warnings Banner */}
                {safeZoneConfig.enabled && safeZoneWarnings.length > 0 && (
                  <div
                    className="w-full mb-2 p-2 bg-amber-950/60 border border-amber-500/40 rounded-lg flex items-center gap-2 text-[11px] text-amber-200"
                    style={{
                      maxWidth: selectedRatio === '4:5' ? '420px' : selectedRatio === '1:1' ? '400px' : selectedRatio === '4:3' ? '460px' : '320px',
                    }}
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{safeZoneWarnings[0]}</span>
                    {safeZoneWarnings.length > 1 && (
                      <span className="text-[10px] bg-amber-500/30 px-1.5 py-0.2 rounded font-bold">
                        +{safeZoneWarnings.length - 1} और
                      </span>
                    )}
                  </div>
                )}

                {/* Interactive Canvas Box */}
                <div
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  className="relative border-4 border-slate-700 rounded-2xl overflow-hidden shadow-2xl bg-slate-950 select-none touch-none"
                  style={{
                    width: selectedRatio === '4:5' ? '420px' : selectedRatio === '1:1' ? '400px' : selectedRatio === '4:3' ? '460px' : '320px',
                    height: selectedRatio === '4:5' ? '525px' : selectedRatio === '1:1' ? '400px' : selectedRatio === '4:3' ? '345px' : '569px',
                    backgroundColor: '#0B1329',
                  }}
                >
                  {/* Underneath: Photo Slots (Photo Mode) OR Main Video Window (Video Mode) */}
                  {generatorMode === 'photo' ? (
                    (newsFrameCategory === 'text_breaking' || designCategory === 'Text Breaking'
                      ? []
                      : photoSlots.filter((slot) => {
                          const pLayer = layers.find((l) => l.id === `layer_photo_${slot.id}`);
                          return pLayer ? pLayer.visible !== false : true;
                        })
                    ).map((slot) => (
                      <div
                        key={slot.id}
                        className="absolute border border-dashed border-slate-600/60 bg-slate-800/40 pointer-events-none z-0 flex items-center justify-center"
                        style={{
                          left: `${slot.rect.x}%`,
                          top: `${slot.rect.y}%`,
                          width: `${slot.rect.width}%`,
                          height: `${slot.rect.height}%`,
                        }}
                      >
                        <Camera className="w-5 h-5 text-slate-500/50" />
                      </div>
                    ))
                  ) : (
                    <>
                      <div
                        className="absolute border-2 border-dashed border-amber-500/80 bg-amber-950/20 pointer-events-none flex flex-col items-center justify-center overflow-hidden"
                        style={{
                          zIndex: 1,
                          left: `${videoRect.x}%`,
                          top: `${videoRect.y}%`,
                          width: `${videoRect.width}%`,
                          height: `${videoRect.height}%`,
                        }}
                      >
                        <Film className="w-7 h-7 text-amber-400/80 mb-1" />
                        <span className="text-[9px] font-bold text-amber-300 bg-black/70 px-1.5 py-0.5 rounded">
                          {isDoubleVideo ? 'वीडियो 1 (Primary)' : `मुख्य वीडियो विंडो (${videoWindowRatio} • ${videoDisplayMode === 'fit' ? 'Fit' : 'Crop'})`}
                        </span>
                      </div>
                      {isDoubleVideo && (
                        <div
                          className="absolute border-2 border-dashed border-purple-400/80 bg-purple-950/20 pointer-events-none flex flex-col items-center justify-center overflow-hidden"
                          style={{
                            zIndex: 1,
                            left: `${secondaryVideoRect.x}%`,
                            top: `${secondaryVideoRect.y}%`,
                            width: `${secondaryVideoRect.width}%`,
                            height: `${secondaryVideoRect.height}%`,
                          }}
                        >
                          <Film className="w-6 h-6 text-purple-300/80 mb-1" />
                          <span className="text-[9px] font-bold text-purple-200 bg-black/70 px-1.5 py-0.5 rounded">
                            वीडियो 2 (Secondary)
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Panel B Artwork on top of photo/video slot (Always zIndex: 12 above back media layer zIndex: 1) */}
                  {primaryBackgroundAsset && layers.find((l) => l.id === 'layer_png_overlay')?.visible !== false ? (
                    <img
                      src={primaryBackgroundAsset}
                      alt="Canvas Artwork"
                      className="object-contain pointer-events-none absolute"
                      style={{
                        left: `${pngOverlayRect.x}%`,
                        top: `${pngOverlayRect.y}%`,
                        width: `${pngOverlayRect.width}%`,
                        height: `${pngOverlayRect.height}%`,
                        zIndex: 12,
                        clipPath: generatorMode === 'video' && !isDoubleVideo ? getInverseVideoCutoutClipPath(videoRect) : undefined,
                      }}
                    />
                  ) : sampleImage ? (
                    <img
                      src={sampleImage}
                      alt="Reference Sample"
                      className="w-full h-full object-cover pointer-events-none opacity-40 absolute inset-0"
                      style={{
                        zIndex: 12,
                        clipPath: generatorMode === 'video' && !isDoubleVideo ? getInverseVideoCutoutClipPath(videoRect) : undefined,
                      }}
                    />
                  ) : null}

                  {/* Safe Zone Visual Overlay (Always Top Layer zIndex: 45) */}
                  {safeZoneConfig.enabled && (
                    <div
                      className="absolute border-2 border-dashed border-cyan-400/80 pointer-events-none"
                      style={{
                        zIndex: 45,
                        top: `${safeZoneConfig.topMarginPct}%`,
                        bottom: `${safeZoneConfig.bottomMarginPct}%`,
                        left: `${safeZoneConfig.leftMarginPct}%`,
                        right: `${safeZoneConfig.rightMarginPct}%`,
                      }}
                    >
                      <div className="absolute top-1 left-1 bg-cyan-950/80 text-cyan-300 text-[8px] font-black px-1.5 py-0.5 rounded border border-cyan-500/30">
                        सुरक्षित सामग्री क्षेत्र
                      </div>
                    </div>
                  )}

                  {/* Draggable Element Layers */}
                  {layers.map((layer) => {
                    const isSelected = selectedLayerId === layer.id;
                    const isFooter = layer.type === 'footer';
                    const isHidden = layer.visible === false;
                    return (
                      <div
                        key={layer.id}
                        onPointerDown={(e) => handleLayerPointerDown(layer.id, 'move', e)}
                        className={`absolute border-2 transition-all flex flex-col justify-between p-1 select-none ${
                          isHidden
                            ? 'hidden pointer-events-none'
                            : isFooter
                            ? 'border-emerald-500 bg-emerald-500/25 cursor-pointer'
                            : isSelected
                            ? 'border-amber-400 bg-amber-500/30 ring-2 ring-amber-300 shadow-xl cursor-move'
                            : 'border-blue-500/70 bg-blue-500/15 hover:border-blue-400 hover:bg-blue-500/25 cursor-pointer'
                        }`}
                        style={{
                          left: `${layer.rect.x}%`,
                          top: `${layer.rect.y}%`,
                          width: `${layer.rect.width}%`,
                          height: `${layer.rect.height}%`,
                          zIndex: isSelected ? 40 : layer.zIndex,
                          transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
                          transformOrigin: 'center center',
                        }}
                      >
                        <div className="flex items-center justify-between pointer-events-none gap-1">
                          <span className="text-[8px] font-black text-white bg-slate-950/90 px-1 py-0.5 rounded truncate max-w-full">
                            {layer.name} {isHidden && <span className="text-red-400 text-[7px] font-bold">[OFF]</span>}
                          </span>
                          {isSelected && !isFooter && (
                            <span className="text-[7px] font-mono text-amber-300 bg-amber-950/80 px-1 py-0.2 rounded">
                              {Math.round(layer.rect.width)}×{Math.round(layer.rect.height)}% {layer.rotation ? `(${layer.rotation}°)` : ''}
                            </span>
                          )}
                        </div>

                        {/* Live Zone Visual Previews */}
                        {layer.type === 'location' && (
                          <div className="flex-1 flex items-center justify-center overflow-hidden pointer-events-none p-0.5">
                            <div
                              className="px-1.5 py-0.5 rounded text-[7px] font-bold text-white shadow flex items-center gap-0.5 truncate"
                              style={{
                                backgroundColor: headerConfig.locationBgColor || '#DC2626',
                                color: headerConfig.locationTextColor || '#FFFFFF',
                              }}
                            >
                              <span>📍 {dummyLocation || 'भोपाल'}</span>
                            </div>
                          </div>
                        )}

                        {layer.id === 'layer_speaker_box' && (
                          <div className="flex-1 flex flex-col items-center justify-center text-center overflow-hidden pointer-events-none px-1 leading-tight">
                            <span className="text-[10px] font-black text-white truncate max-w-full">
                              - {sampleSpeakerName || 'नेहा बोरा'}
                            </span>
                            <span className="text-[8px] font-semibold text-amber-200 truncate max-w-full">
                              {sampleSpeakerDesignation || 'राष्ट्रीय अध्यक्ष, AISA'}
                            </span>
                          </div>
                        )}

                        {layer.id === 'layer_subheadline' && (
                          <div className="flex-1 flex items-center justify-center text-center overflow-hidden pointer-events-none px-1">
                            <span className="text-[8px] font-bold text-slate-100 line-clamp-2">
                              {sampleSubheadline || 'सब-हेडलाइन प्रीव्यू'}
                            </span>
                          </div>
                        )}

                        {layer.type === 'date' && (
                          <div className="flex-1 flex items-center justify-center overflow-hidden pointer-events-none p-0.5">
                            <span className="text-[7px] font-bold text-slate-200 truncate">
                              📅 {new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' })}
                            </span>
                          </div>
                        )}

                        {layer.type === 'watermark' && (
                          <div className="flex-1 flex items-center justify-center overflow-hidden pointer-events-none p-0.5">
                            <span className="text-[7px] font-black text-amber-200 bg-black/70 px-1 py-0.2 rounded truncate">
                              {watermarkConfig.customText || watermarkConfig.label || 'AI GENERATED'}
                            </span>
                          </div>
                        )}

                        {layer.type === 'callout' && (
                          <div className="flex-1 flex items-center justify-center overflow-hidden pointer-events-none p-0.5">
                            <span className="text-[7px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-1 rounded truncate">
                              📢 पूरी खबर डिस्क्रिप्शन में पढ़ें
                            </span>
                          </div>
                        )}

                        {isFooter && (
                          <span className="text-[8px] font-bold text-emerald-300 text-center pointer-events-none">
                            🔒 सुरक्षित AI News Maker फुटर ({Math.round(layer.rect.width)}%)
                          </span>
                        )}

                        {isSelected && !isFooter && (
                          <>
                            <div
                              onPointerDown={(e) => handleLayerPointerDown(layer.id, 'nw', e)}
                              className="w-2.5 h-2.5 bg-white border-2 border-amber-500 absolute -top-1 -left-1 rounded-sm cursor-nwse-resize z-50 shadow-sm"
                            />
                            <div
                              onPointerDown={(e) => handleLayerPointerDown(layer.id, 'ne', e)}
                              className="w-2.5 h-2.5 bg-white border-2 border-amber-500 absolute -top-1 -right-1 rounded-sm cursor-nesw-resize z-50 shadow-sm"
                            />
                            <div
                              onPointerDown={(e) => handleLayerPointerDown(layer.id, 'se', e)}
                              className="w-2.5 h-2.5 bg-white border-2 border-amber-500 absolute -bottom-1 -right-1 rounded-sm cursor-nwse-resize z-50 shadow-sm"
                            />
                            <div
                              onPointerDown={(e) => handleLayerPointerDown(layer.id, 'sw', e)}
                              className="w-2.5 h-2.5 bg-white border-2 border-amber-500 absolute -bottom-1 -left-1 rounded-sm cursor-nesw-resize z-50 shadow-sm"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                  {dividerLines.filter((dl) => dl.enabled !== false).slice(0, 3).map((dl) => (
                    <div
                      key={dl.id}
                      className="absolute pointer-events-none z-25"
                      style={{
                        left: `${dl.rect.x}%`,
                        top: `${dl.rect.y}%`,
                        width: `${dl.rect.width}%`,
                        height: `${Math.max(0.3, dl.rect.height)}%`,
                        opacity: dl.opacity ?? 0.9,
                        background: dl.style === 'gradient'
                          ? `linear-gradient(90deg, transparent 0%, ${dl.color} 20%, ${dl.color} 80%, transparent 100%)`
                          : dl.style === 'dashed'
                          ? 'transparent'
                          : dl.color,
                        borderTop: dl.style === 'dashed' ? `2px dashed ${dl.color}` : undefined,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Sidebar: Layers List & Property Inspector */}
              <div className="lg:col-span-5 space-y-3 max-h-[620px] overflow-y-auto pr-1 scrollbar-thin">
                <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider">
                      लेयर सूची (Layers & Positions)
                    </h4>
                    <span className="text-[10px] text-slate-400 font-bold">{layers.length} लेयर्स</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                    {layers.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedLayerId(l.id)}
                        className={`p-2 rounded-lg flex items-center justify-between cursor-pointer transition text-left ${
                          selectedLayerId === l.id
                            ? 'bg-amber-500 text-slate-950 font-black shadow-md ring-1 ring-amber-300'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-850 border border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${l.visible !== false ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                          <span className="truncate text-[11px]">{l.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-1">
                          {l.visible === false && (
                            <span className="text-[8px] bg-slate-800 text-slate-400 px-1 py-0.2 rounded font-normal">बंद</span>
                          )}
                          {l.rotation ? <span className="text-[8px] font-mono opacity-80">{l.rotation}°</span> : null}
                          {l.locked && <Lock className="w-2.5 h-2.5 text-amber-300" />}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Partition / Divider Lines (Up to 3) */}
                <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-cyan-400 uppercase tracking-wider">
                      पार्टीशन लाइन्स (Partition Lines — Max 3)
                    </h4>
                    <button
                      type="button"
                      disabled={dividerLines.length >= 3}
                      onClick={() => {
                        if (dividerLines.length >= 3) return;
                        const idx = dividerLines.length + 1;
                        setDividerLines((prev) => [
                          ...prev,
                          {
                            id: `div_${Date.now()}`,
                            name: `पार्टीशन लाइन ${idx}`,
                            enabled: true,
                            rect: { x: 10, y: idx === 1 ? 25 : idx === 2 ? 61 : 76, width: 80, height: 0.45 },
                            color: '#FACC15',
                            style: 'gradient',
                            opacity: 0.9,
                          },
                        ]);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        dividerLines.length >= 3
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30'
                      }`}
                    >
                      + लाइन जोड़ें ({dividerLines.length}/3)
                    </button>
                  </div>
                  {dividerLines.length === 0 ? (
                    <p className="text-[10px] text-slate-500">
                      रिबन, हेडलाइन या सब-हेडलाइन के बीच सेपरेटर लाइन जोड़ने के लिए "+ लाइन जोड़ें" पर क्लिक करें।
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dividerLines.map((dl, idx) => (
                        <div key={dl.id} className="p-2 bg-slate-900 rounded-lg border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-white">{dl.name || `लाइन ${idx + 1}`}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDividerLines((prev) => prev.map((item) => item.id === dl.id ? { ...item, enabled: !item.enabled } : item))}
                                className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer ${dl.enabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                              >
                                {dl.enabled ? 'ON' : 'OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDividerLines((prev) => prev.filter((item) => item.id !== dl.id))}
                                className="px-2 py-0.5 rounded text-[9px] font-bold bg-red-900/50 text-red-300 hover:bg-red-800/60 cursor-pointer"
                              >
                                हटाएं
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                            <label className="text-slate-400">
                              X (%)
                              <input type="number" min={0} max={95} step={1} value={dl.rect.x} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, rect: { ...it.rect, x: Number(e.target.value) || 0 } } : it))} className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white" />
                            </label>
                            <label className="text-slate-400">
                              Y (%)
                              <input type="number" min={5} max={92} step={1} value={dl.rect.y} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, rect: { ...it.rect, y: Number(e.target.value) || 5 } } : it))} className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white" />
                            </label>
                            <label className="text-slate-400">
                              चौड़ाई (%)
                              <input type="number" min={10} max={100} step={1} value={dl.rect.width} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, rect: { ...it.rect, width: Number(e.target.value) || 10 } } : it))} className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white" />
                            </label>
                            <label className="text-slate-400">
                              मोटाई (%)
                              <input type="number" min={0.2} max={3} step={0.1} value={dl.rect.height} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, rect: { ...it.rect, height: Number(e.target.value) || 0.4 } } : it))} className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white" />
                            </label>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                            <label className="text-slate-400">
                              रंग
                              <input type="color" value={dl.color} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, color: e.target.value } : it))} className="w-full h-6 mt-0.5 bg-slate-950 border border-slate-700 rounded cursor-pointer" />
                            </label>
                            <label className="text-slate-400">
                              स्टाइल
                              <select value={dl.style || 'gradient'} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, style: e.target.value as any } : it))} className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-white">
                                <option value="gradient">ग्रेडिएंट (Fade)</option>
                                <option value="solid">सॉलिड (Solid)</option>
                                <option value="dashed">डैश्ड (Dashed)</option>
                              </select>
                            </label>
                            <label className="text-slate-400">
                              अपारदर्शिता
                              <input type="range" min={0.2} max={1} step={0.1} value={dl.opacity ?? 0.9} onChange={(e) => setDividerLines((prev) => prev.map((it) => it.id === dl.id ? { ...it, opacity: Number(e.target.value) } : it))} className="w-full mt-1.5 accent-cyan-400" />
                            </label>
                          </div>
                          <div className="pt-1.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-[10px] text-slate-400 font-bold">सेंटर अलाइन:</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setDividerLines((prev) =>
                                    prev.map((it) =>
                                      it.id === dl.id
                                        ? { ...it, rect: { ...it.rect, x: Number(((100 - (it.rect.width || 80)) / 2).toFixed(1)) } }
                                        : it
                                    )
                                  )
                                }
                                className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                              >
                                हॉरिजॉन्टल
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDividerLines((prev) =>
                                    prev.map((it) =>
                                      it.id === dl.id
                                        ? { ...it, rect: { ...it.rect, y: Number(((100 - (it.rect.height || 0.45)) / 2).toFixed(1)) } }
                                        : it
                                    )
                                  )
                                }
                                className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                              >
                                वर्टिकल
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDividerLines((prev) =>
                                    prev.map((it) =>
                                      it.id === dl.id
                                        ? {
                                            ...it,
                                            rect: {
                                              ...it.rect,
                                              x: Number(((100 - (it.rect.width || 80)) / 2).toFixed(1)),
                                              y: Number(((100 - (it.rect.height || 0.45)) / 2).toFixed(1)),
                                            },
                                          }
                                        : it
                                    )
                                  )
                                }
                                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 text-[10px] font-bold cursor-pointer"
                              >
                                दोनों सेंटर
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Active Layer Properties with Manual X, Y, W, H, Center Alignment & Nudge */}
                {activeLayer && (
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <h5 className="font-bold text-white flex items-center gap-1.5">
                        <span>लेयर: {activeLayer.name}</span>
                        {activeLayer.locked && <Lock className="w-3 h-3 text-amber-400" />}
                      </h5>
                      <span className="text-[10px] text-amber-400 font-mono">
                        z-index: {activeLayer.zIndex}
                      </span>
                    </div>

                    {/* Visibility & Status Toggle */}
                    <div className="flex items-center justify-between p-2 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-300 font-bold">लेयर दृश्यता (Visibility):</span>
                      <button
                        type="button"
                        disabled={isLayoutLocked}
                        onClick={() => handleToggleLayerVisibility(activeLayer.id)}
                        className={`px-2.5 py-1 rounded text-[10px] font-black transition cursor-pointer flex items-center gap-1 ${
                          activeLayer.visible !== false
                            ? 'bg-emerald-500 text-slate-950 shadow-sm'
                            : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'
                        }`}
                      >
                        <span>{activeLayer.visible !== false ? '✓ चालू (Visible: ON)' : '✕ बंद (Visible: OFF)'}</span>
                      </button>
                    </div>

                    {/* Package Frame Quick Sizing Preset for Footer Photo (16:9) & PNG Cutout */}
                    {activeLayer.type === 'photo' && (newsFrameCategory === 'package_frame' || designCategory === 'Package Frames' || designCategory === 'Package Frame') && (
                      <div className="p-2.5 bg-amber-950/30 border border-amber-500/40 rounded-lg space-y-1.5">
                        <span className="text-[10px] text-amber-300 font-bold block">पैकेज फ्रेम फुटर फोटो साइज (16:9 Footer BG):</span>
                        <button
                          type="button"
                          disabled={isLayoutLocked}
                          onClick={() => updateSelectedLayerRect({ x: 0, y: 47, width: 100, height: 45 })}
                          className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer transition"
                        >
                          📐 16:9 फुटर बैकग्राउंड फोटो सेट करें (नीचे फुटर के ऊपर)
                        </button>
                      </div>
                    )}

                    {/* Date Stamp Rotation & Style Selector */}
                    {activeLayer.type === 'date' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <span className="text-[10px] text-amber-300 font-bold block">डेट स्टैम्प रोटेशन (0°, 90°, 180°, 270°):</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { deg: 270, label: '270° (लेफ्ट वर्टिकल)' },
                            { deg: 0, label: '0° (हॉरिज़ॉन्टल)' },
                            { deg: 45, label: '45° (तिरछा/Diagonal)' },
                            { deg: 90, label: '90° (राइट वर्टिकल)' },
                            { deg: 180, label: '180° (उल्टा)' },
                          ].map((item) => (
                            <button
                              key={item.deg}
                              type="button"
                              disabled={isLayoutLocked}
                              onClick={() => {
                                handleRotateActiveLayer(item.deg);
                                setHeaderConfig((prev) => ({ ...prev, dateRotation: item.deg }));
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition ${
                                (headerConfig.dateRotation ?? 270) === item.deg
                                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Watermark Mode & Rotation Controls */}
                    {activeLayer.type === 'watermark' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <span className="text-[10px] text-amber-300 font-bold block">वॉटरमार्क मोड (Canonical Watermark Layer):</span>
                        <div className="grid grid-cols-3 gap-1">
                          {['AI GENERATED', 'प्रतीकात्मक फोटो', 'OFF'].map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              disabled={isLayoutLocked}
                              onClick={() => {
                                if (mode === 'OFF') {
                                  setWatermarkConfig((prev) => ({ ...prev, enabled: false }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'watermark' ? { ...l, visible: false } : l)));
                                } else {
                                  setWatermarkConfig((prev) => ({ ...prev, enabled: true, customText: mode, label: mode }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'watermark' ? { ...l, visible: true } : l)));
                                }
                              }}
                              className={`px-1.5 py-1 rounded text-[9px] font-bold cursor-pointer transition truncate ${
                                (mode === 'OFF' ? !watermarkConfig.enabled : (watermarkConfig.enabled && (watermarkConfig.customText === mode || watermarkConfig.label === mode)))
                                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>

                        <span className="text-[10px] text-amber-300 font-bold block pt-1">वॉटरमार्क रोटेशन (0°, 90°, 180°, 270°):</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { deg: 270, label: '270° (लेफ्ट वर्टिकल)' },
                            { deg: 0, label: '0° (हॉरिज़ॉन्टल)' },
                            { deg: 45, label: '45° (तिरछा/Diagonal)' },
                            { deg: 90, label: '90° (राइट वर्टिकल)' },
                            { deg: 180, label: '180° (उल्टा)' },
                          ].map((item) => (
                            <button
                              key={item.deg}
                              type="button"
                              disabled={isLayoutLocked || activeLayer.locked}
                              onClick={() => {
                                handleRotateActiveLayer(item.deg);
                                setWatermarkConfig((prev) => ({ ...prev, rotation: item.deg }));
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition ${
                                (watermarkConfig.rotation ?? 270) === item.deg
                                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Location Badge Background & Text Color Controls */}
                    {activeLayer.type === 'location' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <span className="text-[10px] text-amber-300 font-bold block">लोकेशन बैज स्टाइल (3-Slice Design):</span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">बैकग्राउंड रंग:</label>
                            <input
                              type="color"
                              disabled={isLayoutLocked}
                              value={headerConfig.locationBgColor || '#DC2626'}
                              onChange={(e) => setHeaderConfig((prev) => ({ ...prev, locationBgColor: e.target.value }))}
                              className="w-full h-7 rounded border border-slate-700 cursor-pointer bg-slate-950 p-0.5"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">टेक्स्ट रंग:</label>
                            <input
                              type="color"
                              disabled={isLayoutLocked}
                              value={headerConfig.locationTextColor || '#FFFFFF'}
                              onChange={(e) => setHeaderConfig((prev) => ({ ...prev, locationTextColor: e.target.value }))}
                              className="w-full h-7 rounded border border-slate-700 cursor-pointer bg-slate-950 p-0.5"
                            />
                          </div>
                        </div>
                        <div className="text-[9px] text-slate-400">
                          लोकेशन टेक्स्ट की लंबाई के अनुसार बैज की चौड़ाई लाइव स्टूडियो में स्वतः एडजस्ट होगी।
                        </div>
                      </div>
                    )}

                    {/* Full News Description / Callout Layer Controls (Bug 5 Fix) */}
                    {activeLayer.type === 'callout' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-amber-300 font-bold block">पूरी खबर कॉलआउट बॉक्स नियंत्रण (Callout Controls):</span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextLocked = !fullStoryCalloutConfig.isLocked;
                              setFullStoryCalloutConfig((prev) => ({ ...prev, isLocked: nextLocked }));
                              setLayers((prev) => prev.map((l) => (l.type === 'callout' ? { ...l, locked: nextLocked } : l)));
                            }}
                            className={`px-2 py-0.5 rounded text-[9px] font-bold flex items-center gap-1 transition cursor-pointer ${
                              fullStoryCalloutConfig.isLocked
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-slate-950 text-slate-400 border border-slate-700'
                            }`}
                          >
                            {fullStoryCalloutConfig.isLocked ? <Lock className="w-2.5 h-2.5 text-amber-400" /> : <Unlock className="w-2.5 h-2.5 text-slate-400" />}
                            <span>{fullStoryCalloutConfig.isLocked ? 'लॉक है' : 'अनलॉक'}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">फ़ॉन्ट साइज़ (px):</label>
                            <input
                              type="number"
                              min={12}
                              max={36}
                              disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                              value={fullStoryCalloutConfig.fontSize || 22}
                              onChange={(e) => {
                                const fs = parseInt(e.target.value) || 22;
                                setFullStoryCalloutConfig((prev) => ({ ...prev, fontSize: fs }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">लाइन हाइट / स्पेसिंग:</label>
                            <input
                              type="number"
                              step={0.1}
                              min={1.0}
                              max={2.5}
                              disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                              value={fullStoryCalloutConfig.lineHeight || 1.3}
                              onChange={(e) => {
                                const lh = parseFloat(e.target.value) || 1.3;
                                setFullStoryCalloutConfig((prev) => ({ ...prev, lineHeight: lh }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">अलाइनमेंट:</label>
                            <select
                              disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                              value={fullStoryCalloutConfig.align || 'center'}
                              onChange={(e) => {
                                const al = e.target.value as any;
                                setFullStoryCalloutConfig((prev) => ({ ...prev, align: al }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                            >
                              <option value="center">सेंटर</option>
                              <option value="left">लेफ्ट</option>
                              <option value="right">राइट</option>
                            </select>
                          </div>
                        </div>

                        <div className="p-2 bg-slate-950/80 rounded border border-amber-500/30 space-y-2 text-[10px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-amber-300">कॉलआउट प्रकार (Breaking / Suvichar):</span>
                            <div className="flex items-center gap-1">
                              {[
                                { id: 'breaking' as const, label: 'ब्रेकिंग न्यूज़' },
                                { id: 'suvichar' as const, label: 'सुविचार' },
                              ].map((opt) => {
                                const activeType = fullStoryCalloutConfig.calloutLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setFullStoryCalloutConfig((prev) => ({ ...prev, calloutLibraryType: opt.id }))}
                                    className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
                                      activeType === opt.id
                                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                                        : 'bg-slate-900 text-slate-300 border-slate-700'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          {(() => {
                            const activeType = fullStoryCalloutConfig.calloutLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking');
                            const activeList = activeType === 'suvichar' ? suvicharCalloutLibrary : calloutLibrary;
                            const selectedIds = fullStoryCalloutConfig.selectedCalloutIds || (fullStoryCalloutConfig.calloutAssetId ? [fullStoryCalloutConfig.calloutAssetId] : []);
                            const selectedUrls = fullStoryCalloutConfig.selectedCalloutUrls || (fullStoryCalloutConfig.manualCalloutAsset ? [fullStoryCalloutConfig.manualCalloutAsset] : []);
                            return (
                              <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pt-1">
                                {activeList.map((item) => {
                                  const assetUrl = item.url || item.assetUrl;
                                  const isSel = selectedIds.includes(item.id) || selectedUrls.includes(assetUrl);
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => {
                                        const nextIds = selectedIds.includes(item.id)
                                          ? selectedIds.filter((id) => id !== item.id)
                                          : [...selectedIds, item.id];
                                        const nextUrls = selectedUrls.includes(assetUrl)
                                          ? selectedUrls.filter((u) => u !== assetUrl)
                                          : [...selectedUrls, assetUrl];
                                        const primaryId = nextIds[0] || '';
                                        const primaryUrl = nextUrls[0] || '';
                                        setManualCalloutAssetUrl(primaryUrl);
                                        setFullStoryCalloutConfig((prev) => ({
                                          ...prev,
                                          enabled: true,
                                          calloutLibraryType: activeType,
                                          calloutAssetId: primaryId,
                                          manualCalloutAsset: primaryUrl,
                                          selectedCalloutIds: nextIds,
                                          selectedCalloutUrls: nextUrls,
                                          calloutAssetMode: 'static_image',
                                        }));
                                      }}
                                      className={`p-1.5 rounded border flex items-center gap-1.5 cursor-pointer text-left ${
                                        isSel
                                          ? 'border-amber-400 bg-amber-500/20 text-white'
                                          : 'border-slate-800 bg-slate-900 text-slate-300'
                                      }`}
                                    >
                                      <img src={assetUrl} alt={item.name} className="w-8 h-5 object-contain shrink-0" />
                                      <span className="text-[9px] font-bold truncate">{item.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Real-Time Size & Position Controls (Area 8) */}
                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <span className="text-[10px] text-amber-300 font-bold block">कॉलआउट साइज़ व पोज़ीशन (Real-time Resizing):</span>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                                <span>चौड़ाई (Width)</span>
                                <span className="font-mono text-amber-400 font-bold">{Math.round(fullStoryCalloutConfig.rect?.width ?? 80)}%</span>
                              </div>
                              <input
                                type="range"
                                min={20}
                                max={100}
                                step={1}
                                disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                                value={Math.round(fullStoryCalloutConfig.rect?.width ?? 80)}
                                onChange={(e) => {
                                  const w = parseInt(e.target.value, 10);
                                  const oldRect = fullStoryCalloutConfig.rect || { x: 10, y: 85, width: 80, height: 3.5 };
                                  const newRect = { ...oldRect, width: w };
                                  setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'callout' ? { ...l, rect: newRect } : l)));
                                }}
                                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                                <span>ऊंचाई (Height)</span>
                                <span className="font-mono text-amber-400 font-bold">{(fullStoryCalloutConfig.rect?.height ?? 3.5).toFixed(1)}%</span>
                              </div>
                              <input
                                type="range"
                                min={2}
                                max={15}
                                step={0.5}
                                disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                                value={fullStoryCalloutConfig.rect?.height ?? 3.5}
                                onChange={(e) => {
                                  const h = parseFloat(e.target.value);
                                  const oldRect = fullStoryCalloutConfig.rect || { x: 10, y: 85, width: 80, height: 3.5 };
                                  const newRect = { ...oldRect, height: h };
                                  setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'callout' ? { ...l, rect: newRect } : l)));
                                }}
                                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                                <span>X पोज़ीशन (Left)</span>
                                <span className="font-mono text-amber-400 font-bold">{Math.round(fullStoryCalloutConfig.rect?.x ?? 10)}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={90}
                                step={1}
                                disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                                value={Math.round(fullStoryCalloutConfig.rect?.x ?? 10)}
                                onChange={(e) => {
                                  const x = parseInt(e.target.value, 10);
                                  const oldRect = fullStoryCalloutConfig.rect || { x: 10, y: 85, width: 80, height: 3.5 };
                                  const newRect = { ...oldRect, x };
                                  setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'callout' ? { ...l, rect: newRect } : l)));
                                }}
                                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                                <span>Y पोज़ीशन (Top)</span>
                                <span className="font-mono text-amber-400 font-bold">{Math.round(fullStoryCalloutConfig.rect?.y ?? 85)}%</span>
                              </div>
                              <input
                                type="range"
                                min={50}
                                max={98}
                                step={0.5}
                                disabled={isLayoutLocked || fullStoryCalloutConfig.isLocked}
                                value={fullStoryCalloutConfig.rect?.y ?? 85}
                                onChange={(e) => {
                                  const y = parseFloat(e.target.value);
                                  const oldRect = fullStoryCalloutConfig.rect || { x: 10, y: 85, width: 80, height: 3.5 };
                                  const newRect = { ...oldRect, y };
                                  setFullStoryCalloutConfig((prev) => ({ ...prev, rect: newRect }));
                                  setLayers((prev) => prev.map((l) => (l.type === 'callout' ? { ...l, rect: newRect } : l)));
                                }}
                                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Photo & Video Box Fix Ratio Lock + Layer Position (Behind BG vs In Front of BG) */}
                    {(activeLayer.type === 'photo' || activeLayer.id === 'layer_main_video' || activeLayer.id === 'layer_secondary_video') && (
                      <div className="p-2.5 bg-slate-900 border border-emerald-500/30 rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-emerald-300 font-bold">
                            📐 बॉक्स Fix रेशियो लॉक (Corner Resize लॉक):
                          </span>
                          <span className="text-[9px] font-mono text-emerald-400">{lockedBoxRatio.toUpperCase()}</span>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                          {(['free', '16:9', '4:3', '9:16', '4:5', '1:1'] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => {
                                setLockedBoxRatio(r);
                                if (r !== 'free') {
                                  const canvasAr = selectedRatio === '9:16' ? 9 / 16 : selectedRatio === '4:5' ? 4 / 5 : selectedRatio === '4:3' ? 4 / 3 : 1;
                                  const targetAr = r === '16:9' ? 16 / 9 : r === '4:3' ? 4 / 3 : r === '9:16' ? 9 / 16 : r === '4:5' ? 4 / 5 : 1;
                                  const newH = Math.min(100 - activeLayer.rect.y, Math.max(5, Math.round(((activeLayer.rect.width * canvasAr) / targetAr) * 10) / 10));
                                  updateActiveLayerRect({ height: newH });
                                }
                              }}
                              className={`py-1 rounded border text-[9px] font-bold cursor-pointer ${
                                lockedBoxRatio === r
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                                  : 'bg-slate-950 text-slate-300 border-slate-700'
                              }`}
                            >
                              {r === 'free' ? 'Free' : r}
                            </button>
                          ))}
                        </div>
                        <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-amber-300 font-bold">लेयर पोज़ीशन:</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setLayers((prev) => prev.map((l) => (l.id === activeLayer.id ? { ...l, zIndex: 1 } : l)))}
                              className={`px-2 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                activeLayer.zIndex < 10 ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-400 border-slate-700'
                              }`}
                            >
                              BG के पीछे (z:1)
                            </button>
                            <button
                              type="button"
                              onClick={() => setLayers((prev) => prev.map((l) => (l.id === activeLayer.id ? { ...l, zIndex: 14 } : l)))}
                              className={`px-2 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                activeLayer.zIndex >= 10 ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-400 border-slate-700'
                              }`}
                            >
                              BG के सामने (z:14)
                            </button>
                          </div>
                        </div>
                        {primaryBackgroundAsset && (
                          <button
                            type="button"
                            onClick={() => {
                              setPrimaryBackgroundAsset('');
                              setPrimaryBackgroundMode('solid');
                            }}
                            className="w-full py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-[10px] font-bold cursor-pointer"
                          >
                            🧹 फिक्स बैकग्राउंड हटाएं (मल्टी-बैकग्राउंड लाइब्रेरी के लिए)
                          </button>
                        )}
                      </div>
                    )}

                    {/* Main Video Window Inspector Controls */}
                    {activeLayer.id === 'layer_main_video' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <span className="text-[10px] text-amber-300 font-bold block">
                          मुख्य वीडियो अनुपात व डिस्प्ले मोड (Video Window Controls):
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">विंडो रेशियो:</label>
                            <select
                              value={videoWindowRatio}
                              onChange={(e) => {
                                const newRatio = e.target.value as VideoWindowAspectRatio;
                                setVideoWindowRatio(newRatio);
                                const footerTop = videoFooterPosition === 'bottom' ? (footerRect?.y ?? 92) : 92;
                                const newRect = calculateDefaultVideoRect(selectedRatio, newRatio, videoFocalPreset, footerTop);
                                setVideoRect(newRect);
                                updateSelectedLayerRect(newRect);
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            >
                              <option value="9:16">9:16 (रील/स्टोरी)</option>
                              <option value="16:9">16:9 (वाइडस्क्रीन)</option>
                              <option value="4:5">4:5 (वर्टिकल)</option>
                              <option value="4:3">4:3 (क्लासिक)</option>
                              <option value="1:1">1:1 (स्क्वायर)</option>
                              <option value="custom">कस्टम</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[9px] text-slate-400 block mb-0.5">डिस्प्ले मोड:</label>
                            <select
                              value={videoDisplayMode}
                              onChange={(e) => setVideoDisplayMode(e.target.value as 'fit' | 'crop')}
                              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            >
                              <option value="fit">Fit (पूर्ण वीडियो सुरक्षित)</option>
                              <option value="crop">Crop (एरिया पूरी तरह भरें)</option>
                            </select>
                          </div>
                        </div>

                        {/* Presets */}
                        <div className="pt-1">
                          <span className="text-[9px] text-slate-400 block mb-1">प्रीसेट पोज़ीशन:</span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['center', 'top', 'bottom'] as const).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  setVideoFocalPreset(preset);
                                  const footerTop = videoFooterPosition === 'bottom' ? (footerRect?.y ?? 92) : 92;
                                  const newRect = calculateDefaultVideoRect(selectedRatio, videoWindowRatio, preset, footerTop);
                                  setVideoRect(newRect);
                                  updateSelectedLayerRect(newRect);
                                }}
                                className={`px-2 py-1 rounded text-[9px] font-bold cursor-pointer transition ${
                                  videoFocalPreset === preset
                                    ? 'bg-amber-400 text-slate-950 font-black'
                                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                {preset === 'center' ? 'केंद्र (Center)' : preset === 'top' ? 'शीर्ष (Top)' : 'नीचे (Bottom)'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Movable Footer Controls in Video Mode */}
                    {activeLayer.type === 'footer' && generatorMode === 'video' && (
                      <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2">
                        <span className="text-[10px] text-amber-300 font-bold block">
                          मूवेबल फुटर प्रीसेट (Movable Footer Presets):
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setVideoFooterPosition('bottom');
                              const r = { x: 0, y: 94.6, width: 100, height: 5.4 };
                              setFooterRect(r);
                              updateSelectedLayerRect(r);
                            }}
                            className="px-2 py-1 rounded text-[9px] font-bold bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700 cursor-pointer"
                          >
                            बॉटम (94.6%)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVideoFooterPosition('top');
                              const r = { x: 0, y: 0, width: 100, height: 5.4 };
                              setFooterRect(r);
                              updateSelectedLayerRect(r);
                            }}
                            className="px-2 py-1 rounded text-[9px] font-bold bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700 cursor-pointer"
                          >
                            शीर्ष (0%)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVideoFooterPosition('header');
                              const r = { x: 0, y: 5.4, width: 100, height: 5.4 };
                              setFooterRect(r);
                              updateSelectedLayerRect(r);
                            }}
                            className="px-2 py-1 rounded text-[9px] font-bold bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700 cursor-pointer"
                          >
                            हेडर बार (5.4%)
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Numeric X, Y, W, H Controls */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">X (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          disabled={activeLayer.locked}
                          value={Math.round(activeLayer.rect.x * 10) / 10}
                          onChange={(e) => updateSelectedLayerRect({ x: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono font-bold focus:border-amber-400"
                        />
                      </div>

                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Y (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          disabled={activeLayer.locked}
                          value={Math.round(activeLayer.rect.y * 10) / 10}
                          onChange={(e) => updateSelectedLayerRect({ y: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono font-bold focus:border-amber-400"
                        />
                      </div>

                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">
                          W (%)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="2"
                          max="100"
                          disabled={activeLayer.locked}
                          value={Math.round(activeLayer.rect.width * 10) / 10}
                          onChange={(e) => updateSelectedLayerRect({ width: parseFloat(e.target.value) || 2 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono font-bold focus:border-amber-400"
                        />
                      </div>

                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">
                          H (%)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="1"
                          max="100"
                          disabled={activeLayer.locked}
                          value={Math.round(activeLayer.rect.height * 10) / 10}
                          onChange={(e) => updateSelectedLayerRect({ height: parseFloat(e.target.value) || 1 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono font-bold focus:border-amber-400"
                        />
                      </div>
                    </div>

                    {/* Default Font Size Controls for Headline & Subheadline Layers */}
                    {activeLayer.type === 'text' && activeLayer.id !== 'layer_speaker_box' && (
                      <div className="p-2.5 bg-slate-900 border border-cyan-500/30 rounded-lg space-y-1.5">
                        {activeLayer.id === 'layer_subheadline' ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-cyan-300">डिफ़ॉल्ट सब-हेडलाइन फ़ॉन्ट साइज (px):</span>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={14}
                                max={64}
                                value={subheadlineFontSize}
                                onChange={(e) => setSubheadlineFontSize(Number(e.target.value) || 26)}
                                className="w-24 accent-cyan-400 cursor-pointer"
                              />
                              <input
                                type="number"
                                min={14}
                                max={64}
                                value={subheadlineFontSize}
                                onChange={(e) => setSubheadlineFontSize(Math.max(14, Math.min(64, Number(e.target.value) || 26)))}
                                className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white font-mono font-bold text-center"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-amber-300">डिफ़ॉल्ट हेडलाइन फ़ॉन्ट साइज (px):</span>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={18}
                                max={100}
                                value={textSlots[0]?.fontSize || 48}
                                onChange={(e) => {
                                  const fs = Number(e.target.value) || 48;
                                  setTextSlots((prev) => prev.map((ts, i) => (i === 0 ? { ...ts, fontSize: fs } : ts)));
                                }}
                                className="w-24 accent-amber-400 cursor-pointer"
                              />
                              <input
                                type="number"
                                min={18}
                                max={100}
                                value={textSlots[0]?.fontSize || 48}
                                onChange={(e) => {
                                  const fs = Math.max(18, Math.min(100, Number(e.target.value) || 48));
                                  setTextSlots((prev) => prev.map((ts, i) => (i === 0 ? { ...ts, fontSize: fs } : ts)));
                                }}
                                className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white font-mono font-bold text-center"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Center Alignment Buttons */}
                    <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 font-bold">सेंटर अलाइन:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ x: (100 - activeLayer.rect.width) / 2 })}
                          className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 hover:text-white cursor-pointer"
                        >
                          हॉरिजॉन्टल
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ y: (100 - activeLayer.rect.height) / 2 })}
                          className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 hover:text-white cursor-pointer"
                        >
                          वर्टिकल
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() =>
                            updateSelectedLayerRect({
                              x: (100 - activeLayer.rect.width) / 2,
                              y: (100 - activeLayer.rect.height) / 2,
                            })
                          }
                          className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 text-[10px] font-bold cursor-pointer"
                        >
                          दोनों सेंटर
                        </button>
                      </div>
                    </div>

                    {/* Move / Nudge & Resize Controls */}
                    <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 font-bold">नज / मूव:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ x: activeLayer.rect.x - 1 })}
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                          title="बाएं मूव करें (Left)"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ y: activeLayer.rect.y - 1 })}
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                          title="ऊपर मूव करें (Up)"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ y: activeLayer.rect.y + 1 })}
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                          title="नीचे मूव करें (Down)"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked}
                          onClick={() => updateSelectedLayerRect({ x: activeLayer.rect.x + 1 })}
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                          title="दाएं मूव करें (Right)"
                        >
                          →
                        </button>
                      </div>

                      <span className="text-[10px] text-slate-400 font-bold ml-2">साइज:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={activeLayer.locked || activeLayer.type === 'logo'}
                          onClick={() =>
                            updateSelectedLayerRect({
                              width: activeLayer.rect.width - 2,
                              height: activeLayer.rect.height - 2,
                            })
                          }
                          className={`px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-bold text-slate-300 ${activeLayer.type === 'logo' ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-800 cursor-pointer'}`}
                          title={activeLayer.type === 'logo' ? 'चैनल लोगो का साइज फिक्स है (22% × 9%)' : 'साइज घटाएं'}
                        >
                          - छोटा
                        </button>
                        <button
                          type="button"
                          disabled={activeLayer.locked || activeLayer.type === 'logo'}
                          onClick={() =>
                            updateSelectedLayerRect({
                              width: activeLayer.rect.width + 2,
                              height: activeLayer.rect.height + 2,
                            })
                          }
                          className={`px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-bold text-slate-300 ${activeLayer.type === 'logo' ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-800 cursor-pointer'}`}
                          title={activeLayer.type === 'logo' ? 'चैनल लोगो का साइज फिक्स है (22% × 9%)' : 'साइज बढ़ाएं'}
                        >
                          + बड़ा
                        </button>
                      </div>
                    </div>

                    {/* Part 7: Element Rotation Controls */}
                    <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 font-bold">रोटेशन (Rotation):</span>
                      <div className="flex items-center gap-1">
                        {[0, 90, 180, 270].map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            disabled={isLayoutLocked || activeLayer.locked}
                            onClick={() => handleRotateActiveLayer(deg)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                              (activeLayer.rotation || 0) === deg
                                ? 'bg-amber-400 text-slate-950 font-black shadow'
                                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {deg}°
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={isLayoutLocked || activeLayer.locked}
                          onClick={() => handleRotateActiveLayer(((activeLayer.rotation || 0) - 90 + 360) % 360)}
                          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold cursor-pointer"
                          title="90° वामावर्त घुमाएँ (-90°)"
                        >
                          ↶
                        </button>
                        <button
                          type="button"
                          disabled={isLayoutLocked || activeLayer.locked}
                          onClick={() => handleRotateActiveLayer(((activeLayer.rotation || 0) + 90) % 360)}
                          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold cursor-pointer"
                          title="90° दक्षिणावर्त घुमाएँ (+90°)"
                        >
                          ↷
                        </button>
                      </div>
                    </div>

                    {/* Part 8: Individual Layer Lock / Unlock */}
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 font-bold">लेयर लॉक स्थिति:</span>
                      <button
                        type="button"
                        onClick={() => handleToggleLayerLock(activeLayer.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 cursor-pointer transition ${
                          activeLayer.locked
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {activeLayer.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3 text-slate-400" />}
                        <span>{activeLayer.locked ? 'लेयर लॉक है' : 'लेयर अनलॉक है'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STAGE 5: PHOTO SLOTS (PHOTO MODE) OR VIDEO SPACE & SAFE ZONE (VIDEO MODE) */}
          {currentStage === 'photo_slots_layout' && (
            <div className="space-y-6">
              {generatorMode === 'video' ? (
                <div className="space-y-4">
                  {/* 1. Video Window Aspect Ratio & Display Mode */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Film className="w-4 h-4" />
                        वीडियो विंडो अनुपात व डिस्प्ले मोड (Video Window Ratio & Display Mode)
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-bold">
                        कैनवास: {selectedRatio} • विंडो: {videoWindowRatio}
                      </span>
                    </div>

                    {/* Window Ratio Options */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-2">
                        फाइनल वीडियो विंडो का अनुपात (Video Window Aspect Ratio)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        {[
                          { ratio: '9:16' as VideoWindowAspectRatio, label: '9:16', desc: 'रील / स्टोरी' },
                          { ratio: '16:9' as VideoWindowAspectRatio, label: '16:9', desc: 'वाइडस्क्रीन' },
                          { ratio: '4:5' as VideoWindowAspectRatio, label: '4:5', desc: 'वर्टिकल' },
                          { ratio: '4:3' as VideoWindowAspectRatio, label: '4:3', desc: 'क्लासिक' },
                          { ratio: '1:1' as VideoWindowAspectRatio, label: '1:1', desc: 'स्क्वायर' },
                          { ratio: 'custom' as VideoWindowAspectRatio, label: 'Custom', desc: 'कस्टम' },
                        ].map((item) => (
                          <button
                            key={item.ratio}
                            type="button"
                            onClick={() => {
                              setVideoWindowRatio(item.ratio);
                              if (item.ratio !== 'custom') {
                                const footerTop = videoFooterPosition === 'bottom' ? (footerRect?.y ?? 92) : 92;
                                const newRect = calculateDefaultVideoRect(selectedRatio, item.ratio, videoFocalPreset, footerTop);
                                setVideoRect(newRect);
                                updateSelectedLayerRect(newRect);
                              }
                            }}
                            className={`p-3 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-between ${
                              videoWindowRatio === item.ratio
                                ? 'bg-amber-500/20 border-amber-400 text-white shadow-md ring-1 ring-amber-400'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <span className="font-mono text-sm font-black text-amber-300">{item.label}</span>
                            <span className="text-[10px] text-slate-400 mt-1">{item.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Fit vs Crop Cards (Hidden in Double Video Mode — uses fixed dual windows) */}
                    {isDoubleVideo ? (
                      <div className="p-3 bg-purple-950/30 border border-purple-500/40 rounded-xl text-xs text-purple-200 font-bold">
                        🎬 डबल वीडियो मोड सक्रिय: इसमें दोनों वीडियो (Video 1 और Video 2) अपनी फिक्स डुअल विंडोज़ में चलते हैं — सिंगल-वीडियो Fit/Crop और Top/Bottom स्थिति नियंत्रण डिसेबल हैं।
                      </div>
                    ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div
                        onClick={() => setVideoDisplayMode('fit')}
                        className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-3 ${
                          videoDisplayMode === 'fit'
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow-lg'
                            : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <h5 className="font-black text-sm text-amber-300">विकल्प A: फुल वीडियो / फिट (Full Video / Fit)</h5>
                            {videoDisplayMode === 'fit' && <Check className="w-4 h-4 text-amber-400" />}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            पूरा वीडियो बिना किसी अनचाही क्रॉपिंग के विज़िबल एरिया में सुरक्षित रूप से फिट होगा। ओरिजिनल अनुपात सुरक्षित रहेगा।
                          </p>
                        </div>
                        <div className="text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-2 py-1 rounded">
                          displayMode: 'fit' (अनुशंसित)
                        </div>
                      </div>

                      <div
                        onClick={() => setVideoDisplayMode('crop')}
                        className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-3 ${
                          videoDisplayMode === 'crop'
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow-lg'
                            : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <h5 className="font-black text-sm text-amber-300">विकल्प B: क्रॉप वीडियो (Crop Video)</h5>
                            {videoDisplayMode === 'crop' && <Check className="w-4 h-4 text-amber-400" />}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            वीडियो विज़िबल एरिया को पूरी तरह भरने के लिए केंद्र से क्रॉप होगा। कोई खाली किनारा नहीं दिखेगा।
                          </p>
                        </div>
                        <div className="text-[10px] font-mono text-amber-400 bg-amber-950/40 px-2 py-1 rounded">
                          displayMode: 'crop' (फुल फिल)
                        </div>
                      </div>
                    </div>
                    )}
                  </div>

                  {/* 2. Placement Presets & Numeric Controls */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-4 h-4" />
                        वीडियो स्पेस स्थिति व निर्देशांक (Video Position & Coordinates)
                      </h4>
                      <button
                        type="button"
                        onClick={() => setVideoAspectLock(!videoAspectLock)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          videoAspectLock
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-900 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {videoAspectLock ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>रेशियो लॉक: {videoAspectLock ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>

                    {/* Presets */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
                        क्विक पोज़ीशन प्रीसेट्स (Quick Placement Presets)
                      </label>
                      <div className="grid grid-cols-3 gap-2.5">
                        {(['center', 'top', 'bottom'] as const).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setVideoFocalPreset(preset);
                              const footerTop = videoFooterPosition === 'bottom' ? (footerRect?.y ?? 92) : 92;
                              const newRect = calculateDefaultVideoRect(selectedRatio, videoWindowRatio, preset, footerTop);
                              setVideoRect(newRect);
                              updateSelectedLayerRect(newRect);
                            }}
                            className={`p-2.5 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                              videoFocalPreset === preset
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            <span>{preset === 'center' ? 'केंद्र (Center Balanced)' : preset === 'top' ? 'शीर्ष (Top Anchored)' : 'नीचे (Bottom Anchored)'}</span>
                            <span className="text-[9px] opacity-70">
                              {preset === 'center' ? 'ऊपर-नीचे संतुलित स्थान' : preset === 'top' ? 'शीर्ष पर वीडियो' : 'निचले हिस्से में वीडियो'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Numeric X, Y, W, H */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">X निर्देशांक (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={Math.round(videoRect.x * 10) / 10}
                          onChange={(e) => setVideoRect({ ...videoRect, x: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                        />
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">Y निर्देशांक (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={Math.round(videoRect.y * 10) / 10}
                          onChange={(e) => setVideoRect({ ...videoRect, y: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                        />
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">चौड़ाई W (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="10"
                          max="100"
                          value={Math.round(videoRect.width * 10) / 10}
                          onChange={(e) => setVideoRect({ ...videoRect, width: parseFloat(e.target.value) || 10 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                        />
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                        <label className="text-[10px] text-slate-400 font-bold block mb-1">ऊंचाई H (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="10"
                          max="100"
                          value={Math.round(videoRect.height * 10) / 10}
                          onChange={(e) => setVideoRect({ ...videoRect, height: parseFloat(e.target.value) || 10 })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3. Safe Zone Overlay Configuration */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-cyan-400" />
                        <h4 className="font-bold text-xs text-cyan-300 uppercase tracking-wider">
                          सुरक्षित सामग्री क्षेत्र (Video Safe Zone Configuration)
                        </h4>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={safeZoneConfig.enabled}
                          onChange={(e) => setSafeZoneConfig({ ...safeZoneConfig, enabled: e.target.checked })}
                          className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                        />
                        <span className="text-xs text-slate-300 ml-2 font-bold">
                          {safeZoneConfig.enabled ? 'सेफ ज़ोन चालू' : 'सेफ ज़ोन बंद'}
                        </span>
                      </label>
                    </div>
                    <p className="text-xs text-slate-400">
                      मेटा, इंस्टाग्राम रील्स और यूट्यूब शॉर्ट्स के UI बटनों (लाइक, शेयर, कमेंट) से सामग्री को सुरक्षित रखने के लिए मार्जिन सेट करें।
                    </p>

                    {safeZoneConfig.enabled && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">टॉप मार्जिन: {safeZoneConfig.topMarginPct}%</label>
                          <input
                            type="range"
                            min="0"
                            max="15"
                            value={safeZoneConfig.topMarginPct}
                            onChange={(e) => setSafeZoneConfig({ ...safeZoneConfig, topMarginPct: parseInt(e.target.value) || 0 })}
                            className="w-full accent-cyan-500 h-1"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">बॉटम मार्जिन: {safeZoneConfig.bottomMarginPct}%</label>
                          <input
                            type="range"
                            min="0"
                            max="25"
                            value={safeZoneConfig.bottomMarginPct}
                            onChange={(e) => setSafeZoneConfig({ ...safeZoneConfig, bottomMarginPct: parseInt(e.target.value) || 0 })}
                            className="w-full accent-cyan-500 h-1"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">बायां मार्जिन: {safeZoneConfig.leftMarginPct}%</label>
                          <input
                            type="range"
                            min="0"
                            max="15"
                            value={safeZoneConfig.leftMarginPct}
                            onChange={(e) => setSafeZoneConfig({ ...safeZoneConfig, leftMarginPct: parseInt(e.target.value) || 0 })}
                            className="w-full accent-cyan-500 h-1"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">दायां मार्जिन: {safeZoneConfig.rightMarginPct}%</label>
                          <input
                            type="range"
                            min="0"
                            max="20"
                            value={safeZoneConfig.rightMarginPct}
                            onChange={(e) => setSafeZoneConfig({ ...safeZoneConfig, rightMarginPct: parseInt(e.target.value) || 0 })}
                            className="w-full accent-cyan-500 h-1"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* PHOTO MODE: Original Photo Slots, Layout Variants, Statement Frame Options */
                <div className="space-y-6">
                  {/* Layout Mode Variants Selector */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-4 h-4" />
                        मल्टी-फोटो लेआउट वेरिएंट्स (Photo Layout Variants)
                      </h4>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={photoSlots.length >= 4}
                          onClick={() => {
                            if (photoSlots.length >= 4) return;
                            const newId = `slot_${Date.now()}`;
                            const newSlot: PhotoSlotConfig = {
                              id: newId,
                              name: `फोटो स्लॉट ${photoSlots.length + 1}`,
                              rect: { x: 10 + photoSlots.length * 5, y: 20 + photoSlots.length * 5, width: 40, height: 40 },
                              slotType: 'regular',
                              bgRemoval: false,
                              cropMode: 'cover',
                            };
                            setPhotoSlots((prev) => [...prev, newSlot]);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            photoSlots.length >= 4
                              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/50 hover:bg-amber-500/30'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ फोटो स्लॉट जोड़ें</span>
                        </button>
                        <span className="text-[10px] text-slate-400">यूजर इन अनुमत वेरिएंट्स में से चुन सकेंगे</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
                      {layoutVariants.map((v) => {
                        const isSelected = activeLayoutMode === v.mode;
                        return (
                          <div
                            key={v.id}
                            onClick={() => handleSelectLayoutMode(v.mode)}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition flex flex-col justify-between ${
                              isSelected
                                ? 'bg-amber-500/15 border-amber-400 text-white shadow'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-xs text-white">{v.label}</span>
                              <input
                                type="checkbox"
                                checked={v.enabled}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  setLayoutVariants((prev) =>
                                    prev.map((x) => (x.id === v.id ? { ...x, enabled: e.target.checked } : x))
                                  );
                                }}
                                className="w-3.5 h-3.5 accent-amber-500 rounded"
                              />
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">{v.slots.length} फोटो स्लॉट्स</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Statement Frame Options (If Enabled) */}
                  {isStatementFrame && (
                    <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
                      <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider">
                        वक्तव्य / बयानबाजी फ्रेम सेटिंग्स (Statement Frame Options)
                      </h4>

                      {/* Cutout Left / Right Positioning */}
                      <div>
                        <label className="text-xs font-bold text-amber-300 block mb-1.5">
                          वक्ता कटआउट फोटो पोज़ीशन (Photo Position)
                        </label>
                        <div className="grid grid-cols-2 gap-3 max-w-sm">
                          <button
                            type="button"
                            onClick={() => handleCutoutPositionChange('left')}
                            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              statementCutoutPos === 'left'
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md'
                                : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                          >
                            <AlignLeft className="w-4 h-4" />
                            <span>बाईं ओर (Left Cutout)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCutoutPositionChange('right')}
                            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              statementCutoutPos === 'right'
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md'
                                : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                          >
                            <AlignRight className="w-4 h-4" />
                            <span>दाईं ओर (Right Cutout)</span>
                          </button>
                        </div>
                      </div>

                      {/* Three Background Modes */}
                      <div>
                        <label className="text-xs font-bold text-amber-300 block mb-1.5">
                          स्टेटमेंट बैकग्राउंड मोड (3 Modes)
                        </label>
                        <div className="grid grid-cols-3 gap-2 max-w-md mb-3">
                          {(['solid', 'curated', 'ai_generated'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setStatementBgMode(m)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold capitalize transition-all cursor-pointer ${
                                statementBgMode === m
                                  ? 'bg-amber-500 text-slate-950 font-black'
                                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {m === 'solid' ? 'सॉलिड कलर' : m === 'curated' ? 'क्यूरेटेड लाइब्रेरी' : 'AI बैकग्राउंड'}
                            </button>
                          ))}
                        </div>

                        {statementBgMode === 'solid' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={statementBgColor}
                              onChange={(e) => setStatementBgColor(e.target.value)}
                              className="w-10 h-8 rounded border border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={statementBgColor}
                              onChange={(e) => setStatementBgColor(e.target.value)}
                              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white font-mono text-xs w-28"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Active Layout Slots List */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {photoSlots.map((slot, idx) => (
                      <div key={slot.id} className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-black text-xs text-amber-400">
                            फोटो स्लॉट #{idx + 1}: {slot.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                            {Math.round(slot.rect.width)}% × {Math.round(slot.rect.height)}%
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">स्लॉट प्रकार</label>
                            <select
                              value={slot.slotType || 'regular'}
                              onChange={(e) => {
                                const val = e.target.value as 'regular' | 'cutout';
                                setPhotoSlots((prev) =>
                                  prev.map((s) =>
                                    s.id === slot.id
                                      ? {
                                          ...s,
                                          slotType: val,
                                          bgRemoval: val === 'cutout',
                                        }
                                      : s
                                  )
                                );
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                            >
                              <option value="regular">रेगुलर (Box Photo)</option>
                              <option value="cutout">कटआउट (Bg Removal)</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">क्रॉप मोड</label>
                            <select
                              value={slot.cropMode || 'cover'}
                              onChange={(e) =>
                                setPhotoSlots((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, cropMode: e.target.value as any } : s))
                                )
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[11px]"
                            >
                              <option value="cover">Cover (पूर्ण भरें)</option>
                              <option value="contain">Contain (अनुपात सुरक्षित)</option>
                            </select>
                          </div>

                          <div className="flex items-center justify-between pt-4">
                            <span className="text-[11px] text-slate-300 font-bold">कटआउट</span>
                            <input
                              type="checkbox"
                              checked={slot.bgRemoval || slot.slotType === 'cutout'}
                              onChange={(e) =>
                                setPhotoSlots((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, bgRemoval: e.target.checked } : s))
                                )
                              }
                              className="w-4 h-4 accent-amber-500 rounded"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 6: TEXT CONFIGURATION (PHOTO) OR VIDEO HEADLINE SETTINGS (VIDEO) */}
          {currentStage === 'text_quote_config' && (
            <div className="space-y-6">
              {generatorMode === 'video' ? (
                <div className="space-y-4">
                  {/* Video Headline Header Card */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Type className="w-4 h-4" />
                        वीडियो हेडलाइन टाइपोग्राफी व मल्टी-ब्लॉक सेटिंग्स (Video Headline Settings)
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-bold">
                        {headlineMode === 'multiple' ? 'मल्टीपल हेडलाइन ब्लॉक्स' : `${headlineLineCount}-लाइन हेडलाइन`}
                      </span>
                    </div>

                    {/* Mode Toggle: Single Headline vs Multiple Headline Blocks */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setHeadlineMode('single')}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          headlineMode === 'single'
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-amber-300">विकल्प A: सिंगल हेडलाइन (2 या 3 लाइन्स)</span>
                          {headlineMode === 'single' && <Check className="w-4 h-4 text-amber-400" />}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          एक प्राथमिक समाचार शीर्षक जो 2 या 3 पंक्तियों में स्वतः टूटता और व्यवस्थित होता है।
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setHeadlineMode('multiple');
                          if (headlineBlocks.length === 0) {
                            setHeadlineBlocks([
                              {
                                id: 'block_kicker',
                                name: 'किकर / टैग (Kicker)',
                                role: 'kicker',
                                rect: { x: 7, y: 58, width: 35, height: 5 },
                                text: '🔴 बड़ी खबर',
                                fontFamily: 'Baloo 2',
                                fontSize: 32,
                                fontWeight: 'bold',
                                textColor: '#FFFFFF',
                                backgroundColor: '#DC2626',
                                bgColor: '#DC2626',
                                alignment: 'center',
                                maxLines: 1,
                                lineHeight: 1.2,
                                visible: true,
                                zIndex: 26,
                              },
                              {
                                id: 'block_headline',
                                name: 'मुख्य हेडलाइन (Headline)',
                                role: 'headline',
                                rect: { x: 7, y: 64, width: 86, height: 18 },
                                text: 'मध्य प्रदेश में भारी बारिश का अलर्ट जारी, स्कूलों में छुट्टी',
                                fontFamily: 'Noto Sans Devanagari',
                                fontSize: 56,
                                fontWeight: 'bold',
                                textColor: '#FFFFFF',
                                highlightColor: '#FFE600',
                                backgroundColor: 'transparent',
                                bgColor: 'transparent',
                                alignment: 'center',
                                maxLines: 2,
                                lineHeight: 1.3,
                                visible: true,
                                zIndex: 27,
                              },
                              {
                                id: 'block_subheadline',
                                name: 'उप-शीर्षक (Sub-headline)',
                                role: 'subheadline',
                                rect: { x: 7, y: 83, width: 86, height: 6 },
                                text: 'मौसम विभाग ने जारी किया रेड अलर्ट',
                                fontFamily: 'Hind',
                                fontSize: 36,
                                fontWeight: 'semibold',
                                textColor: '#FFE600',
                                backgroundColor: 'transparent',
                                bgColor: 'transparent',
                                alignment: 'center',
                                maxLines: 1,
                                lineHeight: 1.2,
                                visible: true,
                                zIndex: 28,
                              },
                            ]);
                          }
                        }}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          headlineMode === 'multiple'
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-amber-300">विकल्प B: मल्टीपल हेडलाइन ब्लॉक्स (Multi-Blocks)</span>
                          {headlineMode === 'multiple' && <Check className="w-4 h-4 text-amber-400" />}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          टैग (Kicker), मुख्य हेडलाइन और उप-शीर्षक (Sub-headline) अलग-अलग स्वतंत्र लेयर्स के रूप में।
                        </p>
                      </button>
                    </div>

                    {/* Single Headline 2-line vs 3-line Toggle */}
                    {headlineMode === 'single' && (
                      <div className="pt-2 border-t border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-300">अधिकतम पंक्तियाँ (Line Count):</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setHeadlineLineCount(2);
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, maxLines: 2 } : s)));
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                headlineLineCount === 2
                                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                                  : 'bg-slate-900 text-slate-400 border border-slate-700'
                              }`}
                            >
                              2-लाइन हेडलाइन
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeadlineLineCount(3);
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, maxLines: 3 } : s)));
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                headlineLineCount === 3
                                  ? 'bg-amber-400 text-slate-950 font-black shadow'
                                  : 'bg-slate-900 text-slate-400 border border-slate-700'
                              }`}
                            >
                              3-लाइन हेडलाइन (अनुशंसित)
                            </button>
                          </div>
                        </div>

                        {/* Typography Inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">देवनागरी फ़ॉन्ट</label>
                            <select
                              value={typographyFontFamily}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTypographyFontFamily(val);
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, fontFamily: val } : s)));
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white text-xs"
                            >
                              <option value="Noto Sans Devanagari">Noto Sans Devanagari (क्लीन)</option>
                              <option value="Baloo 2">Baloo 2 (बोल्ड हेडिंग)</option>
                              <option value="Kalam">Kalam (कलम - हस्तलिखित स्टाइल)</option>
                              <option value="Poppins">Poppins (पॉपिन्स)</option>
                              <option value="Hind">Hind (हिंद)</option>
                              <option value="Rozha One">Rozha One (रोज़ा वन - क्लासिक)</option>
                              <option value="Yatra One">Yatra One (यात्रा वन - विशिष्ट)</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">फ़ॉन्ट साइज़ (px)</label>
                            <input
                              type="number"
                              min={30}
                              max={120}
                              value={typographyFontSize}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 60;
                                setTypographyFontSize(val);
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, fontSize: val } : s)));
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono text-xs"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">मात्रा सुरक्षा लाइन-हाइट</label>
                            <input
                              type="number"
                              step={0.05}
                              min={1.1}
                              max={1.8}
                              value={textSlots[0]?.lineHeight || 1.3}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 1.3;
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, lineHeight: val } : s)));
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono text-xs"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">अलाइनमेंट</label>
                            <select
                              value={textSlots[0]?.alignment || 'center'}
                              onChange={(e) => {
                                const al = e.target.value as any;
                                setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, alignment: al } : s)));
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white text-xs"
                            >
                              <option value="center">Center (केंद्र)</option>
                              <option value="left">Left (बाएं)</option>
                              <option value="right">Right (दाएं)</option>
                            </select>
                          </div>
                        </div>

                        {/* Colors */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">टेक्स्ट रंग</label>
                            <input
                              type="color"
                              value={textSlots[0]?.textColor || '#FFFFFF'}
                              onChange={(e) => setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, textColor: e.target.value } : s)))}
                              className="w-full h-8 bg-slate-900 rounded cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-300 font-bold block mb-1">प्राइमरी हाइलाइट रंग (Highlight Color Palette)</label>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {HIGHLIGHT_COLOR_PRESETS.map((hc) => {
                                const isSel = (textSlots[0]?.highlightColor || '#FFE600').toUpperCase() === hc.color.toUpperCase();
                                return (
                                  <button
                                    key={hc.color}
                                    type="button"
                                    onClick={() => setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, highlightColor: hc.color } : s)))}
                                    className={`px-2 py-1 rounded text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                      isSel
                                        ? 'ring-2 ring-amber-400 font-black scale-105 shadow-md border-amber-400'
                                        : 'border-slate-700 opacity-80 hover:opacity-100 hover:border-slate-500'
                                    } ${hc.bg} ${hc.text}`}
                                    title={hc.label}
                                  >
                                    <span>{hc.label}</span>
                                    {isSel && <span className="font-black text-xs">✓</span>}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">बैकग्राउंड रंग</label>
                            <input
                              type="text"
                              value={textSlots[0]?.backgroundColor || 'transparent'}
                              onChange={(e) => setTextSlots((prev) => prev.map((s, i) => (i === 0 ? { ...s, backgroundColor: e.target.value } : s)))}
                              placeholder="transparent या #B91C1C"
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Multi-Headline Blocks List */}
                    {headlineMode === 'multiple' && (
                      <div className="pt-2 border-t border-slate-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-amber-300">
                            सक्रिय हेडलाइन ब्लॉक्स ({headlineBlocks.length}):
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setHeadlineBlocks([
                                  {
                                    id: 'block_headline',
                                    name: 'मुख्य हेडलाइन (Headline)',
                                    role: 'headline',
                                    rect: { x: 6, y: 63, width: 88, height: 18 },
                                    text: 'यहाँ आपकी वीडियो की मुख्य हेडलाइन दिखाई देगी',
                                    fontFamily: 'Noto Sans Devanagari',
                                    fontSize: 54,
                                    fontWeight: 'bold',
                                    textColor: '#FFFFFF',
                                    highlightColor: '#FFE600',
                                    backgroundColor: '#991b1b',
                                    bgColor: '#991b1b',
                                    alignment: 'center',
                                    maxLines: 2,
                                    lineHeight: 1.28,
                                    visible: true,
                                    zIndex: 27,
                                  },
                                  {
                                    id: 'block_subheadline_1',
                                    name: 'उप-शीर्षक 1 (Sub-Headline 1)',
                                    role: 'subheadline',
                                    rect: { x: 6, y: 82, width: 88, height: 7 },
                                    text: 'देखें विशेष रिपोर्ट...',
                                    fontFamily: 'Hind',
                                    fontSize: 34,
                                    fontWeight: 'semibold',
                                    textColor: '#FFE600',
                                    backgroundColor: '#1e293b',
                                    bgColor: '#1e293b',
                                    alignment: 'center',
                                    maxLines: 1,
                                    lineHeight: 1.25,
                                    visible: true,
                                    zIndex: 28,
                                  },
                                ]);
                              }}
                              className="px-2.5 py-1 bg-sky-500/20 text-sky-300 border border-sky-500/40 rounded-lg text-[11px] font-bold hover:bg-sky-500/30 cursor-pointer"
                            >
                              + हेडलाइन + सब-हेडलाइन 1
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeadlineBlocks([
                                  {
                                    id: 'block_headline',
                                    name: 'मुख्य हेडलाइन (Headline)',
                                    role: 'headline',
                                    rect: { x: 6, y: 60, width: 88, height: 16 },
                                    text: 'यहाँ आपकी वीडियो की मुख्य हेडलाइन दिखाई देगी',
                                    fontFamily: 'Noto Sans Devanagari',
                                    fontSize: 52,
                                    fontWeight: 'bold',
                                    textColor: '#FFFFFF',
                                    highlightColor: '#FFE600',
                                    backgroundColor: '#991b1b',
                                    bgColor: '#991b1b',
                                    alignment: 'center',
                                    maxLines: 2,
                                    lineHeight: 1.28,
                                    visible: true,
                                    zIndex: 27,
                                  },
                                  {
                                    id: 'block_subheadline_1',
                                    name: 'उप-शीर्षक 1 (Sub-Headline 1)',
                                    role: 'subheadline',
                                    rect: { x: 6, y: 77, width: 88, height: 6 },
                                    text: 'उप-शीर्षक 1: विशेष रिपोर्ट',
                                    fontFamily: 'Hind',
                                    fontSize: 32,
                                    fontWeight: 'semibold',
                                    textColor: '#FFE600',
                                    backgroundColor: '#1e293b',
                                    bgColor: '#1e293b',
                                    alignment: 'center',
                                    maxLines: 1,
                                    lineHeight: 1.25,
                                    visible: true,
                                    zIndex: 28,
                                  },
                                  {
                                    id: 'block_subheadline_2',
                                    name: 'उप-शीर्षक 2 (Sub-Headline 2)',
                                    role: 'subheadline2' as any,
                                    rect: { x: 6, y: 84, width: 88, height: 6 },
                                    text: 'उप-शीर्षक 2: मुख्य बिंदु',
                                    fontFamily: 'Hind',
                                    fontSize: 30,
                                    fontWeight: 'semibold',
                                    textColor: '#FFFFFF',
                                    backgroundColor: '#0f172a',
                                    bgColor: '#0f172a',
                                    alignment: 'center',
                                    maxLines: 1,
                                    lineHeight: 1.25,
                                    visible: true,
                                    zIndex: 29,
                                  },
                                ]);
                              }}
                              className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-lg text-[11px] font-bold hover:bg-emerald-500/30 cursor-pointer"
                            >
                              + हेडलाइन + सब 1 व सब 2
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const newId = `block_${Date.now()}`;
                                const isSecondSub = headlineBlocks.some((b) => b.role === 'subheadline');
                                const newBlock: HeadlineBlockConfig = {
                                  id: newId,
                                  name: isSecondSub ? 'उप-शीर्षक 2 (Sub-Headline 2)' : `सब-हेडलाइन #${headlineBlocks.length + 1}`,
                                  role: (isSecondSub ? 'subheadline2' : 'subheadline') as any,
                                  rect: { x: 7, y: isSecondSub ? 83 : 75, width: 86, height: 7 },
                                  text: isSecondSub ? 'उप-शीर्षक 2 टेक्स्ट' : 'नया हेडलाइन ब्लॉक',
                                  fontFamily: 'Noto Sans Devanagari',
                                  fontSize: 38,
                                  fontWeight: 'bold',
                                  textColor: '#FFFFFF',
                                  backgroundColor: 'transparent',
                                  bgColor: 'transparent',
                                  alignment: 'center',
                                  maxLines: 1,
                                  lineHeight: 1.25,
                                  visible: true,
                                  zIndex: 26 + headlineBlocks.length,
                                };
                                setHeadlineBlocks([...headlineBlocks, newBlock]);
                              }}
                              className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold hover:bg-amber-500/30 cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>+ नया ब्लॉक जोड़ें</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {headlineBlocks.map((hb, bIdx) => (
                            <div key={hb.id} className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-amber-300">ब्लॉक #{bIdx + 1}:</span>
                                  <select
                                    value={hb.role}
                                    onChange={(e) => {
                                      const r = e.target.value as any;
                                      setHeadlineBlocks(headlineBlocks.map((b, i) => (i === bIdx ? { ...b, role: r } : b)));
                                    }}
                                    className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-white font-bold"
                                  >
                                    <option value="kicker">Kicker / टैग</option>
                                    <option value="headline">मुख्य हेडलाइन</option>
                                    <option value="subheadline">सब-हेडलाइन 1 (Sub-Headline 1)</option>
                                    <option value="subheadline2">सब-हेडलाइन 2 (Sub-Headline 2)</option>
                                    <option value="breaking">ब्रेकिंग स्ट्रिप</option>
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setHeadlineBlocks(headlineBlocks.filter((_, i) => i !== bIdx))}
                                  className="text-red-400 hover:text-red-300 text-xs font-bold cursor-pointer"
                                >
                                  हटाएँ
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-slate-400 block mb-0.5">नमूना टेक्स्ट</label>
                                  <input
                                    type="text"
                                    value={hb.text}
                                    onChange={(e) => setHeadlineBlocks(headlineBlocks.map((b, i) => (i === bIdx ? { ...b, text: e.target.value } : b)))}
                                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-slate-400 block mb-0.5">फ़ॉन्ट साइज़</label>
                                  <input
                                    type="number"
                                    min={20}
                                    max={100}
                                    value={hb.fontSize}
                                    onChange={(e) => setHeadlineBlocks(headlineBlocks.map((b, i) => (i === bIdx ? { ...b, fontSize: parseInt(e.target.value) || 30 } : b)))}
                                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-mono text-xs"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Devanagari Matra Safety Live Verification Box */}
                    <div className="p-3 bg-slate-900/60 rounded-xl border border-emerald-500/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          देवनागरी मात्रा सुरक्षा टेस्ट (Devanagari Matra Safety Check)
                        </span>
                        <span className="text-[9px] text-slate-400">ऊपरी व निचली मात्राएं सुरक्षित</span>
                      </div>
                      <div className="p-2.5 bg-black/60 rounded-lg border border-slate-800 text-center">
                        <p
                          className="font-bold text-white text-sm leading-relaxed"
                          style={{
                            fontFamily: typographyFontFamily,
                            lineHeight: textSlots[0]?.lineHeight || 1.3,
                          }}
                        >
                          <span style={{ color: textSlots[0]?.highlightColor || '#FFE600' }}>मध्य प्रदेश</span> में भारी बारिश का अलर्ट जारी, सभी स्कूलों में छुट्टी घोषित
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* PHOTO MODE: Original Headline & Quote Settings */
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider">
                      हेडलाइन टाइपोग्राफी एवं रंग (Devanagari Headline)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsHeadlineCustomizerOpen(true)}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>हेडलाइन बॉक्स कस्टमाइज़ करें</span>
                    </button>
                  </div>
                  {textSlots.map((slot) => (
                    <div key={slot.id} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">देवनागरी फ़ॉन्ट</label>
                        <select
                          value={slot.fontFamily}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, fontFamily: val } : s))
                            );
                            setTypographyFontFamily(val);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white"
                        >
                          <option value="Noto Sans Devanagari">Noto Sans Devanagari</option>
                          <option value="Baloo 2">Baloo 2 (बोल्ड हेडिंग)</option>
                          <option value="Hind">Hind</option>
                          <option value="Rozha One">Rozha One</option>
                          <option value="Yatra One">Yatra One</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">फ़ॉन्ट साइज़ (px)</label>
                        <input
                          type="number"
                          min={30}
                          max={120}
                          value={slot.fontSize}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 60;
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, fontSize: val } : s))
                            );
                            setTypographyFontSize(val);
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">लाइन हाइट (मात्रा सुरक्षा 1.1 - 1.8)</label>
                        <input
                          type="number"
                          step={0.05}
                          min={1.1}
                          max={1.8}
                          value={slot.lineHeight || 1.3}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1.3;
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, lineHeight: val } : s))
                            );
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">अधिकतम लाइन्स</label>
                        <select
                          value={slot.maxLines}
                          onChange={(e) =>
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, maxLines: parseInt(e.target.value) || 3 } : s))
                            )
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white"
                        >
                          <option value={1}>1 लाइन</option>
                          <option value={2}>2 लाइन</option>
                          <option value={3}>3 लाइन</option>
                          <option value={4}>4 लाइन</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">टेक्स्ट रंग</label>
                        <input
                          type="color"
                          value={slot.textColor || '#FFFFFF'}
                          onChange={(e) =>
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, textColor: e.target.value } : s))
                            )
                          }
                          className="w-full h-8 bg-slate-900 rounded cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-300 font-bold block mb-1">हाइलाइट रंग (Highlight Color Palette)</label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {HIGHLIGHT_COLOR_PRESETS.map((hc) => {
                            const isSel = (slot.highlightColor || '#FFE600').toUpperCase() === hc.color.toUpperCase();
                            return (
                              <button
                                key={hc.color}
                                type="button"
                                onClick={() =>
                                  setTextSlots((prev) =>
                                    prev.map((s) => (s.id === slot.id ? { ...s, highlightColor: hc.color } : s))
                                  )
                                }
                                className={`px-2 py-1 rounded text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                  isSel
                                    ? 'ring-2 ring-amber-400 font-black scale-105 shadow-md border-amber-400'
                                    : 'border-slate-700 opacity-80 hover:opacity-100 hover:border-slate-500'
                                } ${hc.bg} ${hc.text}`}
                                title={hc.label}
                              >
                                <span>{hc.label}</span>
                                {isSel && <span className="font-black text-xs">✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">बैकग्राउंड रंग</label>
                        <input
                          type="text"
                          value={slot.backgroundColor || '#B91C1C'}
                          onChange={(e) =>
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, backgroundColor: e.target.value } : s))
                            )
                          }
                          placeholder="#B91C1C या transparent"
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block mb-0.5">अलाइनमेंट</label>
                        <select
                          value={slot.alignment || 'center'}
                          onChange={(e) =>
                            setTextSlots((prev) =>
                              prev.map((s) => (s.id === slot.id ? { ...s, alignment: e.target.value as any } : s))
                            )
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white"
                        >
                          <option value="center">Center</option>
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STAGE 7: DUAL LIVE PREVIEW SYSTEM */}
          {currentStage === 'dual_live_preview' && (
            <div className="space-y-6">
              {/* Test Controls Bar */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-sm text-white flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-400" />
                      <span>ड्यूल लाइव प्रीव्यू एवं इंटरएक्टिव टेस्टिंग</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      सैंपल संदर्भ की वास्तविक रेंडरिंग से तुलना करें और लाइव टेस्ट इनपुट बदलें।
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* TEST V1 / TEST V2 Version Parity Selector (Part 8) */}
                    <div className="flex items-center rounded-lg bg-slate-900 p-0.5 border border-slate-700">
                      <button
                        type="button"
                        onClick={() => setTestVersionMode('v1')}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          testVersionMode === 'v1'
                            ? 'bg-amber-400 text-slate-950 font-black shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        TEST V1 (स्टैंडर्ड)
                      </button>
                      <button
                        type="button"
                        onClick={() => setTestVersionMode('v2')}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          testVersionMode === 'v2'
                            ? 'bg-amber-400 text-slate-950 font-black shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        TEST V2 (ऑल लेयर्स)
                      </button>
                    </div>

                    {allowLogoPositionSwitch && (
                      <button
                        type="button"
                        onClick={() => setIsStep7LogoSwapped((s) => !s)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black border transition cursor-pointer flex items-center gap-1.5 ${
                          isStep7LogoSwapped
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow'
                            : 'bg-slate-900 text-cyan-300 border-cyan-500/40 hover:bg-slate-800'
                        }`}
                        title="फ्रेम में लोगो और लोकेशन को बाएँ ↔ दाएँ स्विच करके प्रीव्यू देखें"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{isStep7LogoSwapped ? 'लोगो ⇄ लोकेशन: बदला हुआ' : '🔄 लोगो ⇄ लोकेशन स्विच टेस्ट'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsHeadlineCustomizerOpen(true)}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-lg shadow transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>हेडलाइन बॉक्स कस्टमाइज़ करें</span>
                    </button>

                    {/* Format Toggle & Download Buttons (Part 7: Video mode downloads actual test video) */}
                    {generatorMode === 'video' ? (
                      <button
                        type="button"
                        onClick={handleDownloadTestVideo}
                        disabled={isExportingTestVideo}
                        className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 via-amber-600 to-yellow-500 hover:from-red-500 hover:to-amber-500 text-white font-black text-xs rounded-lg shadow-lg flex items-center gap-1.5 cursor-pointer transition transform active:scale-95 disabled:opacity-50"
                        title="टेस्ट वीडियो डाउनलोड करें (वास्तविक प्लेएबल वीडियो एक्सपोर्ट)"
                      >
                        {isExportingTestVideo ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>वीडियो बन रहा है...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>टेस्ट वीडियो डाउनलोड करें</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadTestPreview('jpg')}
                          className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-lg shadow flex items-center gap-1 cursor-pointer transition transform active:scale-95"
                          title="JPG फॉर्मेट में टेस्ट प्रीव्यू डाउनलोड करें"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>JPG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadTestPreview('png')}
                          className="px-3 py-1.5 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-black text-xs rounded-lg shadow flex items-center gap-1 cursor-pointer transition transform active:scale-95"
                          title="उच्च गुणवत्ता PNG फॉर्मेट में डाउनलोड करें"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PNG</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Part 2: Dedicated Sample Test Mode (Dummy Text Input) Panel */}
                <div className="pt-2 border-t border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setIsSampleTestModeExpanded(!isSampleTestModeExpanded)}
                      className="flex items-center gap-2 text-xs font-black text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>नमूना टेक्स्ट दर्ज करें (Sample Test Inputs)</span>
                      {isSampleTestModeExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetSampleText}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 text-[10px] font-bold cursor-pointer transition flex items-center gap-1"
                    >
                      <span>🔄 रीसेट नमूना टेक्स्ट</span>
                    </button>
                  </div>

                  {isSampleTestModeExpanded && (
                    <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
                      {/* Single Canonical Content Input (Phase 5) */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-bold text-slate-300">
                            वास्तविक हेडलाइन / नमूना टेक्स्ट (Single Canonical Content Input)
                          </label>
                          <span className="text-[9px] text-amber-400 font-mono">
                            Enter दबाकर लाइन तोड़ें (1-3 लाइनें)
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={testHeadline}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTestHeadline(val);
                            const lines = val.split(/\r?\n/).filter(Boolean);
                            setDummyLine1(lines[0] || '');
                            setDummyLine2(lines[1] || '');
                            setDummyLine3(lines[2] || '');
                          }}
                          placeholder="यहाँ अपनी मुख्य खबर का शीर्षक दर्ज करें..."
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white text-xs font-bold focus:border-amber-400 font-['Baloo_2'] leading-relaxed"
                        />
                      </div>

                      {/* Location & Callout Full Description */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">सैंपल लोकेशन (City/State)</label>
                          <input
                            type="text"
                            value={dummyLocation}
                            onChange={(e) => setDummyLocation(e.target.value)}
                            placeholder="भोपाल"
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs font-bold focus:border-amber-400"
                          />
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            {(['भोपाल', 'जबलपुर', 'छिंदवाड़ा'] as const).map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setDummyLocation(c)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                                  dummyLocation === c
                                    ? 'bg-amber-400 text-slate-950 font-black shadow'
                                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">कॉलआउट विवरण (Callout Text)</label>
                          <input
                            type="text"
                            value={dummyCalloutText}
                            onChange={(e) => setDummyCalloutText(e.target.value)}
                            placeholder="पूरी खबर डिस्क्रिप्शन में पढ़ें"
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs font-bold focus:border-amber-400"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Test Layout Switcher & Media Upload */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {generatorMode === 'photo' ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-400 mr-1">लेआउट टेस्ट:</span>
                      {layoutVariants.filter((v) => v.enabled).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelectLayoutMode(v.mode)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            activeLayoutMode === v.mode
                              ? 'bg-amber-400 text-slate-950 font-black'
                              : 'bg-slate-900 text-slate-300 border border-slate-800'
                          }`}
                        >
                          {v.label.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-400">प्लेयर कंट्रोल्स:</span>
                      <button
                        type="button"
                        onClick={() => setIsVideoPlaying(!isVideoPlaying)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                          isVideoPlaying
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {isVideoPlaying ? '⏸ पॉज़' : '▶ प्ले'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsVideoMuted(!isVideoMuted)}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-xs font-bold border border-slate-700 cursor-pointer"
                      >
                        {isVideoMuted ? '🔇 म्यूट' : '🔊 आवाज़'}
                      </button>
                    </div>
                  )}

                  {generatorMode === 'video' ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-400">सैंपल वीडियो:</span>
                      <label className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow">
                        <Upload className="w-3.5 h-3.5" />
                        <span>सैंपल वीडियो अपलोड (MP4/WebM)</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const url = URL.createObjectURL(file);
                              setSampleVideoPreview(url);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setSampleVideoPreview('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4')}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] font-bold border border-slate-700 cursor-pointer"
                      >
                        डिफ़ॉल्ट सैंपल वीडियो
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-400">सैंपल फोटो टेस्ट:</span>
                      <label className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-black cursor-pointer transition flex items-center gap-1.5 shadow">
                        <Upload className="w-3.5 h-3.5" />
                        <span>सैंपल फोटो अपलोड (Upload Sample Photo)</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                if (ev.target?.result) {
                                  const dataUrl = ev.target.result as string;
                                  setSamplePhotoPreview(dataUrl);
                                  setTestPhotos((prev) => [dataUrl, ...prev.slice(1)]);
                                }
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      {photoSlots.length > 1 && photoSlots.slice(1).map((slot, idx) => (
                        <label
                          key={slot.id}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] font-bold border border-slate-700 cursor-pointer"
                        >
                          स्लॉट {idx + 2}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleTestPhotoUpload(idx + 1, e)}
                            className="hidden"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Dual Previews Side-by-Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Preview A: Sample Reference Jacket (Reference Only) */}
                {/* Preview A - Original Reference */}
                <div className="flex flex-col items-center p-4 bg-slate-950/50 border border-slate-800 rounded-2xl space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                    <span>पैनल A: सैंपल संदर्भ जैकेट (Reference Only)</span>
                  </div>
                  <div
                    className="relative border-2 border-slate-700 rounded-xl overflow-hidden shadow-xl bg-black"
                    style={{
                      width: selectedRatio === '4:5' ? '280px' : selectedRatio === '1:1' ? '280px' : selectedRatio === '4:3' ? '320px' : '230px',
                      height: selectedRatio === '4:5' ? '350px' : selectedRatio === '1:1' ? '280px' : selectedRatio === '4:3' ? '240px' : '408px',
                    }}
                  >
                    {sampleImage ? (
                      <img src={sampleImage} alt="Sample Reference" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-600 text-xs">
                        <Upload className="w-6 h-6 mb-1 text-slate-700" />
                        <span>सैंपल ग्राफिक उपलब्ध नहीं</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Preview B - With Primary Background: Exact Canonical Composition with Layer Hierarchy */}
                <div className="flex flex-col items-center p-4 bg-slate-950/50 border border-amber-500/40 rounded-2xl space-y-2 shadow-xl">
                  <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>वास्तविक कैनोनिकल फ्रेम प्रीव्यू (Preview B)</span>
                  </div>

                  <div
                    className="relative border-4 border-amber-500/60 rounded-xl overflow-hidden shadow-2xl bg-[#0B1329]"
                    style={{
                      width: selectedRatio === '4:5' ? '280px' : selectedRatio === '1:1' ? '280px' : selectedRatio === '4:3' ? '320px' : '230px',
                      height: selectedRatio === '4:5' ? '350px' : selectedRatio === '1:1' ? '280px' : selectedRatio === '4:3' ? '240px' : '408px',
                    }}
                  >
                    {/* LAYER 1: Photo/Video Slots (Core Rule: Always deepest back media layer zIndex: 1) */}
                    {generatorMode === 'video' ? (
                      <>
                        <div
                          className="absolute overflow-hidden bg-black flex items-center justify-center"
                          style={{
                            zIndex: 1,
                            left: `${videoRect.x}%`,
                            top: `${videoRect.y}%`,
                            width: `${videoRect.width}%`,
                            height: `${videoRect.height}%`,
                          }}
                        >
                          <video
                            src={sampleVideoPreview || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className={`w-full h-full ${videoDisplayMode === 'crop' ? 'object-cover' : 'object-contain'}`}
                          />
                        </div>
                        {isDoubleVideo && (
                          <div
                            className="absolute overflow-hidden bg-black flex items-center justify-center"
                            style={{
                              zIndex: 1,
                              left: `${secondaryVideoRect.x}%`,
                              top: `${secondaryVideoRect.y}%`,
                              width: `${secondaryVideoRect.width}%`,
                              height: `${secondaryVideoRect.height}%`,
                            }}
                          >
                            <video
                              src={sampleVideoPreview || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'}
                              autoPlay
                              loop
                              muted
                              playsInline
                              className={`w-full h-full ${videoDisplayMode === 'crop' ? 'object-cover' : 'object-contain'}`}
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {(newsFrameCategory === 'package_frame' || designCategory === 'Package Frames' || designCategory === 'Package Frame') && samplePackageBgUrl && (() => {
                          const hasPkgPng = Boolean(testPhotos[0] || samplePhotoPreview);
                          const upwardBlendMask = 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, rgba(0,0,0,1) 46%, rgba(0,0,0,1) 100%)';
                          return (
                            <div
                              className="absolute inset-x-0 pointer-events-none overflow-hidden"
                              style={{
                                top: hasPkgPng ? '22%' : '32%',
                                height: hasPkgPng ? '70%' : '60%',
                                zIndex: 13,
                                opacity: hasPkgPng ? 0.35 : 1,
                                WebkitMaskImage: upwardBlendMask,
                                maskImage: upwardBlendMask,
                              }}
                            >
                              <img src={samplePackageBgUrl} alt="Package BG" className="w-full h-full object-cover object-center" />
                            </div>
                          );
                        })()}
                        {photoSlots.map((slot, idx) => {
                          const testSrc = testPhotos[idx] || samplePhotoPreview;
                          const isPkgMode = newsFrameCategory === 'package_frame' || designCategory === 'Package Frames' || designCategory === 'Package Frame';
                          const isPngUpperActive = Boolean(primaryBackgroundAsset && layers.find((l) => l.id === 'layer_png_overlay')?.visible !== false);
                          const isSecondLayerPhoto = !isPngUpperActive && Boolean(
                            isStatementFrame ||
                            newsFrameCategory === 'bayanbazi' ||
                            isPkgMode
                          );
                          if (isPkgMode && samplePackageBgUrl && !testSrc) {
                            return null;
                          }
                          return (
                            <div
                              key={slot.id}
                              className="absolute overflow-hidden"
                              style={{
                                zIndex: isSecondLayerPhoto ? 14 : 1,
                                left: `${slot.rect.x}%`,
                                top: `${slot.rect.y}%`,
                                width: `${slot.rect.width}%`,
                                height: `${slot.rect.height}%`,
                                borderRadius: `${slot.cornerRadius ?? 0}px`,
                              }}
                            >
                              {testSrc ? (
                                <img
                                  src={testSrc}
                                  alt={slot.name}
                                  className="w-full h-full"
                                  style={{
                                    objectFit: (isPkgMode || slot.slotType === 'cutout' || slot.cropMode === 'contain') ? 'contain' : 'cover',
                                    objectPosition: (isPkgMode || slot.slotType === 'cutout') ? 'center bottom' : 'center',
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-800/90 border border-dashed border-slate-600 flex flex-col items-center justify-center p-2 text-center text-slate-400">
                                  <Camera className="w-5 h-5 mb-1 text-slate-500" />
                                  <span className="text-[9px] font-bold">फोटो टच करने के लिए स्टेप 4 पर जाएं</span>
                                  <span className="text-[8px] text-slate-500">(यहां आपकी चुनी हुई फोटो प्रदर्शित होगी)</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </>
                    )}

                    {/* LAYER 2: Panel B Original PNG Artwork (zIndex: 12 - Cutout over videoRect in Video Mode so video is never obscured) */}
                    {primaryBackgroundAsset && layers.find((l) => l.id === 'layer_png_overlay')?.visible !== false && (
                      <img
                        src={primaryBackgroundAsset}
                        alt="Frame Overlay"
                        className="absolute object-contain pointer-events-none"
                        style={{
                          left: `${pngOverlayRect.x}%`,
                          top: `${pngOverlayRect.y}%`,
                          width: `${pngOverlayRect.width}%`,
                          height: `${pngOverlayRect.height}%`,
                          zIndex: 12,
                          clipPath: generatorMode === 'video' && !isDoubleVideo ? getInverseVideoCutoutClipPath(videoRect) : undefined,
                        }}
                      />
                    )}

                    {/* LAYER 3: Headlines (Always renders ABOVE PNG artwork at zIndex: 25) */}
                    {generatorMode === 'video' && headlineMode === 'multiple' && headlineBlocks.length > 0 ? (
                      headlineBlocks.filter((b) => b.visible !== false).map((hb, bIdx) => {
                        const clampedHb = clampRectToSafeZone(hb.rect, safeZoneConfig);
                        return (
                          <div
                            key={hb.id}
                            className={`absolute flex flex-col justify-center px-1 pointer-events-none select-none overflow-hidden ${
                              hb.alignment === 'left' ? 'items-start text-left' : hb.alignment === 'right' ? 'items-end text-right' : 'items-center text-center'
                            }`}
                            style={{
                              zIndex: 25,
                              left: `${clampedHb.x}%`,
                              top: `${clampedHb.y}%`,
                              width: `${clampedHb.width}%`,
                              height: `${clampedHb.height}%`,
                              backgroundColor: hb.backgroundColor && hb.backgroundColor !== 'transparent' ? hb.backgroundColor : (hb.bgColor && hb.bgColor !== 'transparent' ? hb.bgColor : undefined),
                            }}
                          >
                            <span
                              className="w-full font-bold leading-tight break-words"
                              style={{
                                fontFamily: hb.fontFamily || typographyFontFamily || 'Noto Sans Devanagari',
                                fontSize: `${Math.max(9, Math.round((hb.fontSize || 32) * 0.28))}px`,
                                color: hb.textColor || '#FFFFFF',
                                textShadow: '0 1px 4px rgba(0,0,0,0.9)',
                              }}
                            >
                              {bIdx === 0 && testHeadline.trim() ? testHeadline.trim() : (hb.text || (bIdx === 0 ? '🔴 बड़ी खबर' : bIdx === 1 ? 'मुख्य हेडलाइन' : 'उप-शीर्षक'))}
                            </span>
                          </div>
                        );
                      })
                    ) : (textSlots.length > 0 || generatorMode === 'video') && (() => {
                      const hSlot = textSlots[0] || {
                        id: 'text_1',
                        name: 'मुख्य हेडलाइन',
                        rect: videoHeadlineRect || { x: 7, y: 63, width: 86, height: 27 },
                        fontFamily: typographyFontFamily,
                        fontSize: typographyFontSize,
                        textColor: '#FFFFFF',
                        alignment: 'center',
                        maxLines: headlineLineCount || 3,
                      };
                      const rawActiveRect = generatorMode === 'video' ? (videoHeadlineRect || hSlot.rect) : hSlot.rect;
                      const activeRect = generatorMode === 'video' ? clampRectToSafeZone(rawActiveRect, safeZoneConfig) : rawActiveRect;
                      const rawText = normalizeHeadlineText(
                        testHeadline ||
                        [dummyLine1, dummyLine2, dummyLine3].filter(Boolean).join(' ') ||
                        'मध्य प्रदेश में भारी बारिश का अलर्ट जारी, सभी स्कूलों में छुट्टी घोषित'
                      );
                      const hRot = hSlot.rotation ?? 0;
                      const previewW = selectedRatio === '4:5' ? 280 : selectedRatio === '1:1' ? 280 : selectedRatio === '4:3' ? 320 : 230;
                      const canvasW = selectedRatio === '4:3' ? 1440 : 1080;
                      const canvasH = selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080;
                      const scale = previewW / canvasW;

                      const baseHw = Math.max(120, (activeRect.width / 100) * canvasW);
                      const baseHh = Math.max(60, (activeRect.height / 100) * canvasH);
                      const targetFontSize = hSlot.fontSize || typographyFontSize || 64;

                      const layout = computeCanonicalHeadlineLayout({
                        headline: rawText,
                        fontFamily: hSlot.fontFamily || typographyFontFamily || 'Noto Sans Devanagari',
                        aspectRatio: selectedRatio,
                        isBreakingStyle: false,
                        customBounds: { x: (activeRect.x / 100) * canvasW, y: (activeRect.y / 100) * canvasH, width: Math.max(100, baseHw - 24), height: baseHh },
                        userFontSize: targetFontSize,
                        customMaxLines: (generatorMode === 'video' ? headlineLineCount : hSlot.maxLines) || 3,
                        alignment: (hSlot.alignment || 'center') as any,
                      });

                      const renderedLines = (layout.lines && layout.lines.length > 0)
                        ? layout.lines.map((line: any) => Array.isArray(line) ? line.map((tok: any) => tok.text || tok).join(' ') : String(line || ''))
                        : [rawText];
                      const previewBoxH = Math.max(20, (activeRect.height / 100) * (canvasH * scale) - 8);
                      const maxLineCapFont = Math.max(8, Math.floor(previewBoxH / (Math.max(1, renderedLines.length) * 1.30)));
                      const previewFontSize = Math.min(maxLineCapFont, Math.max(9, Math.round((layout.fontSize || targetFontSize) * scale)));
                      const previewLineH = Math.max(11, Math.round(previewFontSize * 1.28));

                      return (
                        <div
                          className={`absolute flex flex-col justify-center px-2 py-1 pointer-events-none select-none overflow-hidden ${hSlot.alignment === 'left' ? 'items-start text-left' : hSlot.alignment === 'right' ? 'items-end text-right' : 'items-center text-center'}`}
                          style={{
                            zIndex: 25,
                            left: `${activeRect.x}%`,
                            top: `${activeRect.y}%`,
                            width: `${activeRect.width}%`,
                            height: `${activeRect.height}%`,
                            transform: hRot !== 0 ? `rotate(${hRot}deg)` : undefined,
                            transformOrigin: 'center center',
                            backgroundColor: hSlot.backgroundColor && hSlot.backgroundColor !== 'transparent' ? hSlot.backgroundColor : undefined,
                          }}
                        >
                          <div
                            className="w-full flex flex-col justify-center"
                            style={{
                              fontFamily: hSlot.fontFamily || typographyFontFamily || 'Noto Sans Devanagari',
                              color: textSlots[0]?.textColor || hSlot.textColor || '#FFFFFF',
                              fontSize: `${previewFontSize}px`,
                              textAlign: (hSlot.alignment as any) || 'center',
                              textShadow: hSlot.textColor?.toLowerCase() === '#000000' ? 'none' : '0 1px 4px rgba(0,0,0,0.9)',
                            }}
                          >
                            {renderedLines.map((lineText: string, lIdx: number) => (
                              <div
                                key={lIdx}
                                className="w-full font-bold leading-tight break-words"
                                style={{ minHeight: `${previewLineH}px`, lineHeight: `${previewLineH}px` }}
                              >
                                {lineText}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* LAYER 4 & 5: Channel Logo (zIndex: 30) & Location Badge (zIndex: 31) with optional Left-Right Swap */}
                    {(() => {
                      const baseLogoR = generatorMode === 'video' ? (videoLogoRect || { x: 5, y: 3.5, width: 16, height: 6 }) : (headerConfig.logoRect || { x: 5, y: 3.5, width: 22, height: 9 });
                      const baseLocR = generatorMode === 'video' ? (videoLocationRect || { x: 5, y: 12, width: 26, height: 4.2 }) : (headerConfig.locationRect || { x: 5, y: 13.5, width: 28, height: 4.5 });
                      const { logoRect: effLogoR, locationRect: effLocR } = resolveVideoLogoAndLocationRects(
                        baseLogoR,
                        baseLocR,
                        allowLogoPositionSwitch && isStep7LogoSwapped
                      );
                      const logoRot = generatorMode === 'video' ? (videoLogoRotation || 0) : (headerConfig.logoRotation || 0);
                      const logoSrc = generatorMode === 'video' && videoLogoUrl ? videoLogoUrl : (currentUser?.channelLogo || currentUser?.profileLogo || "/assets/breaking_news_wala_logo.png");
                      const logoHAlign = effLogoR.x > 50 ? 'justify-end' : effLogoR.x > 25 ? 'justify-center' : 'justify-start';
                      const locRot = generatorMode === 'video' ? 0 : (headerConfig.locationRotation ?? 0);
                      const selectedLocItem = locationBadgeLibrary.find((b) => b.id === headerConfig.locationBadgeAssetId);
                      const badgeAsset = generatorMode === 'video'
                        ? (videoLocationBadgeUrl || headerConfig.manualLocationAsset || selectedLocItem?.url || locationBadgeLibrary[0]?.url)
                        : (headerConfig.manualLocationAsset || selectedLocItem?.url || locationBadgeLibrary[0]?.url);
                      const locSliceCfg = headerConfig.sliceConfig || selectedLocItem?.sliceConfig || { leftWidthPct: 0.21, rightWidthPct: 0.09 };
                      const canvasW = selectedRatio === '4:3' ? 1440 : 1080;
                      const canvasH = selectedRatio === '4:5' ? 1350 : selectedRatio === '9:16' ? 1920 : 1080;
                      const previewW = selectedRatio === '4:5' ? 280 : selectedRatio === '1:1' ? 280 : selectedRatio === '4:3' ? 320 : 230;
                      const locMetrics = calculateDynamicLocationMetrics({
                        locationText: dummyLocation || 'भोपाल',
                        locationRect: effLocR,
                        sliceConfig: locSliceCfg,
                        locationFontSize: headerConfig.locationFontSize || 22,
                        hasBadgeAsset: Boolean(badgeAsset),
                        canvasWidth: canvasW,
                        canvasHeight: canvasH,
                      });
                      const scaleRatio = previewW / canvasW;
                      const leftPx = Math.max(14, Math.round(locMetrics.leftDestW * scaleRatio));
                      const rightPx = Math.max(5, Math.round(locMetrics.rightDestW * scaleRatio));
                      const leftSlicePct = locSliceCfg.leftWidthPct ?? 0.21;
                      const rightSlicePct = locSliceCfg.rightWidthPct ?? 0.09;
                      const badgePxW = Math.max(54, Math.round(locMetrics.dynamicBw * scaleRatio));
                      const isRightLoc = effLocR.x > 45;

                      return (
                        <>
                          {(generatorMode === 'video' || headerConfig.showLogo) && (
                            <div
                              className={`absolute flex items-center ${logoHAlign} p-0.5 pointer-events-none`}
                              style={{
                                zIndex: 30,
                                left: `${effLogoR.x}%`,
                                top: `${effLogoR.y}%`,
                                width: `${effLogoR.width}%`,
                                height: `${effLogoR.height}%`,
                                opacity: generatorMode === 'video' ? (videoLogoOpacity ?? 1) : (headerConfig.logoOpacity ?? 1),
                                transform: logoRot !== 0 ? `rotate(${logoRot}deg)` : undefined,
                                transformOrigin: 'center center',
                              }}
                            >
                              <img
                                src={logoSrc}
                                alt="Admin Logo"
                                className="max-h-full max-w-full object-contain drop-shadow"
                                style={{
                                  transform: `scale(${((generatorMode === 'video' ? videoLogoScalePct : headerConfig.logoScalePct) || 100) / 100})`,
                                }}
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = '/assets/breaking_news_wala_logo.png';
                                }}
                              />
                            </div>
                          )}

                          {(generatorMode === 'video' || headerConfig.showLocation) && (
                            <div
                              className={`absolute flex items-center pointer-events-none ${isRightLoc ? 'justify-end' : 'justify-start'}`}
                              style={{
                                zIndex: 31,
                                left: isRightLoc ? undefined : `${effLocR.x}%`,
                                right: isRightLoc ? `${Math.max(1, 100 - (effLocR.x + effLocR.width))}%` : undefined,
                                top: `${effLocR.y}%`,
                                minWidth: `${effLocR.width}%`,
                                height: `${Math.max(4, effLocR.height)}%`,
                                transform: locRot !== 0 ? `rotate(${locRot}deg)` : undefined,
                                transformOrigin: 'center center',
                              }}
                            >
                              {badgeAsset ? (
                                <div
                                  className="relative h-full inline-flex items-stretch overflow-hidden rounded shadow"
                                  style={{ width: `${badgePxW}px`, maxWidth: '165px' }}
                                >
                                  <div className="h-full shrink-0 overflow-hidden" style={{ width: `${leftPx}px` }}>
                                    <img
                                      src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                      alt=""
                                      className="h-full max-w-none object-cover object-left"
                                      style={{ width: `${Math.round(leftPx / leftSlicePct)}px` }}
                                    />
                                  </div>
                                  <div className="relative flex-1 flex items-center justify-center px-1.5 overflow-hidden">
                                    <img
                                      src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                      alt=""
                                      className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                                      style={{ transform: 'scaleX(2.6)', transformOrigin: 'center center' }}
                                    />
                                    <span
                                      className="relative z-10 text-[8.5px] font-black whitespace-nowrap leading-none"
                                      style={{ color: headerConfig.locationTextColor || '#FFFFFF' }}
                                    >
                                      {locMetrics.cleanLocText || 'भोपाल'}
                                    </span>
                                  </div>
                                  <div className="h-full shrink-0 overflow-hidden" style={{ width: `${rightPx}px` }}>
                                    <img
                                      src={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                                      alt=""
                                      className="h-full max-w-none object-cover object-right"
                                      style={{ width: `${Math.round(rightPx / rightSlicePct)}px` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <div
                                  className="rounded-full px-2 py-0.5 text-[8.5px] font-black text-white shadow inline-flex items-center gap-1 whitespace-nowrap"
                                  style={{
                                    backgroundColor: headerConfig.locationBgColor || '#DC2626',
                                    color: headerConfig.locationTextColor || '#FFFFFF',
                                  }}
                                >
                                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                                  <span>{locMetrics.cleanLocText || 'भोपाल'}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {/* LAYER 6: Date Stamp (Photo Mode ONLY — Removed from Video Frame Generator) */}
                    {generatorMode !== 'video' && headerConfig.showDate && (() => {
                      const dRect = headerConfig.dateRect || { x: 5, y: 18.5, width: 34, height: 3.5 };
                      const dateRot = headerConfig.dateRotation ?? 270;
                      return (
                        <div
                          className="absolute text-[8px] font-bold text-slate-300 pointer-events-none flex items-center justify-center whitespace-nowrap"
                          style={{
                            zIndex: 32,
                            left: `${dRect.x}%`,
                            top: `${dRect.y}%`,
                            width: `${dRect.width}%`,
                            height: `${dRect.height}%`,
                            transform: dateRot !== 0 ? `rotate(${dateRot}deg)` : undefined,
                            transformOrigin: 'center center',
                          }}
                        >
                          <span>{new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                        </div>
                      );
                    })()}

                    {/* LAYER 7: AI Watermark (Photo Mode ONLY — Video Mode uses automatic category-wise watermark in Studio) */}
                    {generatorMode !== 'video' && watermarkConfig.enabled && (() => {
                      const rot = watermarkConfig.rotation ?? (watermarkConfig.position === 'right_edge' ? 270 : 0);
                      const pos = watermarkConfig.position || 'right_edge';
                      let posStyle: React.CSSProperties = { right: '8px', top: '35%' };
                      let baseTranslate = 'translateY(-50%)';

                      if (pos === 'left_edge') {
                        posStyle = { left: '8px', top: '35%' };
                        baseTranslate = 'translateY(-50%)';
                      } else if (pos === 'top') {
                        posStyle = { top: '12px', left: '50%' };
                        baseTranslate = 'translateX(-50%)';
                      } else if (pos === 'bottom') {
                        posStyle = { bottom: '12px', left: '50%' };
                        baseTranslate = 'translateX(-50%)';
                      } else if (pos === 'center') {
                        posStyle = { top: '50%', left: '50%' };
                        baseTranslate = 'translate(-50%, -50%)';
                      } else if (watermarkConfig.rect?.x !== undefined) {
                        const wRect = watermarkConfig.rect;
                        posStyle = {
                          left: `${wRect.x + (wRect.width || 10) / 2}%`,
                          top: `${wRect.y + (wRect.height || 4) / 2}%`,
                          width: `${wRect.width || 10}%`,
                          height: `${wRect.height || 4}%`,
                        };
                        baseTranslate = 'translate(-50%, -50%)';
                      }

                      const transform = baseTranslate ? `${baseTranslate} rotate(${rot}deg)` : `rotate(${rot}deg)`;

                      return (
                        <div
                          className="absolute z-18 pointer-events-none flex items-center justify-center font-bold select-none"
                          style={{
                            ...posStyle,
                            transform,
                            transformOrigin: 'center center',
                            opacity: watermarkConfig.opacity ?? 0.85,
                          }}
                        >
                          {watermarkConfig.type === 'image' && watermarkConfig.imageUrl ? (
                            <img src={watermarkConfig.imageUrl} alt="Watermark" className="max-h-8 max-w-20 object-contain" />
                          ) : (
                            <span
                              className="text-[8px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap"
                              style={{
                                color: watermarkConfig.textColor || '#FFFFFF',
                                backgroundColor: watermarkConfig.watermarkStyle === 'box' ? (watermarkConfig.bgColor || 'rgba(0,0,0,0.6)') : 'transparent',
                                textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.7)',
                              }}
                            >
                              {watermarkConfig.customText || watermarkConfig.label || 'AI GENERATED'}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    {/* Breaking News Ribbons */}
                    {generatorMode === 'video' ? (
                      videoRibbonLayers.filter((r) => r.visible !== false).map((ribbon) => (
                        <div
                          key={ribbon.id}
                          className="absolute z-14 flex items-center justify-center font-black tracking-wider uppercase shadow-md pointer-events-none"
                          style={{
                            left: `${ribbon.rect.x}%`,
                            top: `${ribbon.rect.y}%`,
                            width: `${ribbon.rect.width}%`,
                            height: `${ribbon.rect.height}%`,
                            backgroundColor: ribbon.backgroundColor || '#dc2626',
                            color: ribbon.textColor || '#ffffff',
                            fontSize: '9px',
                          }}
                        >
                          {ribbon.text || 'BREAKING NEWS'}
                        </div>
                      ))
                    ) : (
                      ribbonConfig.enabled && ribbonConfig.customRibbonUrl && (
                        <div
                          className="absolute z-14 pointer-events-none"
                          style={{
                            left: `${ribbonConfig.rect?.x ?? 15}%`,
                            top: `${ribbonConfig.rect?.y ?? 60}%`,
                            width: `${ribbonConfig.rect?.width ?? 70}%`,
                          }}
                        >
                          <img src={ribbonConfig.customRibbonUrl} alt="Ribbon" className="w-full h-auto" />
                        </div>
                      )
                    )}

                    {/* Overlay Assets (PNG / GIF) in Video Mode */}
                    {generatorMode === 'video' && videoOverlayAssets.filter((o) => o.visible !== false && o.url).map((overlay) => (
                      <div
                        key={overlay.id}
                        className="absolute z-14 pointer-events-none"
                        style={{
                          left: `${overlay.rect.x}%`,
                          top: `${overlay.rect.y}%`,
                          width: `${overlay.rect.width}%`,
                          height: `${overlay.rect.height}%`,
                          opacity: overlay.opacity ?? 1,
                          transform: overlay.rotation ? `rotate(${overlay.rotation}deg)` : undefined,
                        }}
                      >
                        <img src={overlay.url} alt={overlay.name} className="w-full h-full object-contain" />
                      </div>
                    ))}

                    {/* LAYER 8: Full Story Callout (Photo Mode ONLY) */}
                    {generatorMode !== 'video' && fullStoryCalloutConfig.enabled && (() => {
                      const activeCalloutList = (fullStoryCalloutConfig.calloutLibraryType || (newsFrameCategory === 'suvichar' ? 'suvichar' : 'breaking')) === 'suvichar'
                        ? suvicharCalloutLibrary
                        : calloutLibrary;
                      const calloutAssets =
                        fullStoryCalloutConfig.selectedCalloutUrls && fullStoryCalloutConfig.selectedCalloutUrls.length > 0
                          ? fullStoryCalloutConfig.selectedCalloutUrls
                          : [
                              fullStoryCalloutConfig.manualCalloutAsset ||
                              manualCalloutAssetUrl ||
                              activeCalloutList.find(c => c.id === fullStoryCalloutConfig.calloutAssetId)?.url ||
                              activeCalloutList[0]?.url,
                            ].filter(Boolean) as string[];
                      const cRot = fullStoryCalloutConfig.rotation ?? 0;
                      return (
                        <div
                          className="absolute z-18 flex items-center justify-center gap-1.5 flex-wrap pointer-events-none"
                          style={{
                            left: `${fullStoryCalloutConfig.rect?.x ?? 10}%`,
                            top: `${fullStoryCalloutConfig.rect?.y ?? 85}%`,
                            width: `${fullStoryCalloutConfig.rect?.width ?? 80}%`,
                            height: `${fullStoryCalloutConfig.rect?.height ?? 3.5}%`,
                            transform: cRot !== 0 ? `rotate(${cRot}deg)` : undefined,
                            transformOrigin: 'center center',
                          }}
                        >
                          {fullStoryCalloutConfig.calloutAssetMode === 'static_image' && calloutAssets.length > 0 ? (
                            calloutAssets.map((assetSrc, cIdx) => (
                              <img
                                key={`${assetSrc}-${cIdx}`}
                                src={assetSrc}
                                alt={`Story Callout ${cIdx + 1}`}
                                className="max-h-full max-w-full object-contain"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ))
                          ) : (
                            <div
                              className="text-[8px] font-black px-2 py-0.5 rounded shadow flex items-center gap-1"
                              style={{
                                color: fullStoryCalloutConfig.textColor || '#FFFFFF',
                                backgroundColor: fullStoryCalloutConfig.bgColor || '#F59E0B',
                                border: `${fullStoryCalloutConfig.borderWidth ?? 1}px solid ${fullStoryCalloutConfig.borderColor || '#FACC15'}`,
                              }}
                            >
                              <span>📢</span>
                              <span>{dummyCalloutText || fullStoryCalloutConfig.text || ''}</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Optional POWERED BY Element (Photo Mode ONLY) */}
                    {generatorMode !== 'video' && poweredByConfig.enabled && (
                      <div
                        className="absolute text-[7px] font-bold px-1.5 py-0.5 rounded shadow-sm z-25 truncate max-w-[90%] pointer-events-none"
                        style={{
                          left: `${poweredByConfig.rect.x}%`,
                          top: `${poweredByConfig.rect.y}%`,
                          width: `${poweredByConfig.rect.width}%`,
                          color: poweredByConfig.textColor || '#FFFFFF',
                          backgroundColor: poweredByConfig.bgColor || 'rgba(15, 23, 42, 0.85)',
                          borderColor: poweredByConfig.borderColor || '#3B82F6',
                          borderWidth: `${poweredByConfig.borderWidth ?? 1}px`,
                          textAlign: poweredByConfig.alignment || 'center',
                          opacity: poweredByConfig.opacity ?? 0.85,
                          transform: `rotate(${poweredByConfig.rotation || 0}deg)`,
                        }}
                      >
                        {poweredByConfig.text || 'POWERED BY AINEWSMAKER.ONLINE'}
                      </div>
                    )}

                    {/* LAYER 9: Permanent Protected Footer (z-20) */}
                    {(() => {
                      const fRatio = footerConfig.footerHeightRatio || (selectedRatio === '4:5' ? 0.08 : 0.065);
                      const fHeightPct = fRatio * 100;
                      const fWidthPct = footerConfig.footerWidthPct || 100;
                      const isPngFooter = footerMode === 'png_footer';
                      let fBg = isPngFooter
                        ? 'transparent'
                        : (primaryFooterColor || footerConfig.primaryFooterColor || footerConfig.footerBgColor || '#FFFFFF');
                      if (footerMode === 'branding' && bannedFooterColor && fBg.trim().toLowerCase() === bannedFooterColor.trim().toLowerCase()) {
                        fBg = '#0B1329';
                      }
                      const hexClean = fBg.replace('#', '').trim();
                      let isLight = true;
                      if (hexClean.length === 6) {
                        const r = parseInt(hexClean.substring(0, 2), 16);
                        const g = parseInt(hexClean.substring(2, 4), 16);
                        const b = parseInt(hexClean.substring(4, 6), 16);
                        isLight = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 >= 0.5;
                      }
                      const fColor = footerConfig.footerTextColor || (isLight ? '#0A0A0A' : '#FFFFFF');
                      const isVid = generatorMode === 'video';
                      const fTop = isVid ? `${footerRect.y}%` : `${100 - fHeightPct}%`;
                      const fLeft = isVid ? `${footerRect.x}%` : `${(100 - fWidthPct) / 2}%`;
                      const fW = isVid ? `${footerRect.width}%` : `${fWidthPct}%`;
                      const fH = isVid ? `${footerRect.height}%` : `${fHeightPct}%`;
                      if (isPngFooter && pngFooterUrl) {
                        return (
                          <div
                            className="absolute flex items-center justify-center pointer-events-none select-none overflow-hidden"
                            style={{
                              zIndex: 50,
                              top: fTop,
                              left: fLeft,
                              width: fW,
                              height: fH,
                            }}
                          >
                            <img src={pngFooterUrl} alt="PNG Footer" className="w-full h-full object-contain" />
                          </div>
                        );
                      }
                      return (
                        <div
                          className="absolute flex items-center justify-between px-2 text-[7px] font-bold pointer-events-none select-none border-t border-white/20"
                          style={{
                            zIndex: 50,
                            top: fTop,
                            left: fLeft,
                            width: fW,
                            height: fH,
                            backgroundColor: fBg,
                            color: fColor,
                          }}
                        >
                          <div className="flex items-center gap-1">
                            <div className="flex items-center gap-0.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-red-600 flex items-center justify-center text-[5px] text-white font-black">▶</span>
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 flex items-center justify-center text-[5px] text-white font-black">f</span>
                              <span className="w-2.5 h-2.5 rounded-full bg-pink-600 flex items-center justify-center text-[5px] text-white font-black">📷</span>
                              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 flex items-center justify-center text-[5px] text-white font-black">𝕏</span>
                            </div>
                            <span className="truncate max-w-[95px] font-bold">@breakingnewswala</span>
                          </div>
                          <div className="flex items-center gap-1 text-[6.5px] truncate">
                            <span>🌐 breakingnewswala.com</span>
                            <span>|</span>
                            <span>📱 +91 96698 02408</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Sample Photo Upload Control for Test in Preview B - Photo Mode ONLY */}
                  {generatorMode === 'photo' && (
                    <div className="w-full flex flex-wrap items-center justify-center gap-2 pt-2">
                      {(newsFrameCategory === 'package_frame' || designCategory === 'Package Frames' || designCategory === 'Package Frame') && (
                        <>
                          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer shadow transition">
                            <Camera className="w-3.5 h-3.5" />
                            <span>{samplePackageBgUrl ? 'बैकग्राउंड इमेज बदलें' : 'बैकग्राउंड इमेज अपलोड करें'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = (ev) => {
                                  if (ev.target?.result) setSamplePackageBgUrl(ev.target.result as string);
                                };
                                reader.readAsDataURL(file);
                              }}
                              className="hidden"
                            />
                          </label>
                          {samplePackageBgUrl && (
                            <button
                              type="button"
                              onClick={() => setSamplePackageBgUrl('')}
                              className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                            >
                              BG हटाएँ
                            </button>
                          )}
                        </>
                      )}
                      <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow transition">
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {(newsFrameCategory === 'package_frame' || designCategory === 'Package Frames')
                            ? (samplePhotoPreview ? 'PNG कटआउट बदलें' : 'PNG कटआउट अपलोड करें')
                            : (samplePhotoPreview ? 'सैंपल फोटो बदलें' : 'सैंपल फोटो अपलोड करें (स्लॉट टेस्ट)')}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              if (ev.target?.result) {
                                const url = ev.target.result as string;
                                setSamplePhotoPreview(url);
                                setTestPhotos((prev) => {
                                  const u = [...prev];
                                  u[0] = url;
                                  return u;
                                });
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                          className="hidden"
                        />
                      </label>
                      {samplePhotoPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setSamplePhotoPreview('');
                            setTestPhotos([]);
                          }}
                          className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                        >
                          फोटो हटाएँ
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STAGE 8: PLAN & PUBLISH */}
          {currentStage === 'plan_publish' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">फ्रेम का नाम *</label>
                <input
                  type="text"
                  value={frameName}
                  onChange={(e) => setFrameName(e.target.value)}
                  placeholder="उदा. सुपर प्राइम 4:5 रेड फ्रेम"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">विवरण (Description)</label>
                <textarea
                  value={frameDescription}
                  onChange={(e) => setFrameDescription(e.target.value)}
                  rows={2}
                  placeholder="फ्रेम की विशेषताएं लिखें..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              {/* Primary Typography Synchronization Summary (Bug 7 Fix) */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="font-bold text-xs text-amber-400 uppercase tracking-wider">
                    प्राथमिक टाइपोग्राफी सेटिंग्स (Primary Headline Typography)
                  </h5>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/80 border border-emerald-600/40 px-2 py-0.5 rounded-full">
                    ✓ स्टेप 6 से सिंक्रोनाइज़्ड
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-[10px] text-slate-400 block mb-0.5 font-bold">फ़ॉन्ट फ़ैमिली</span>
                    <span className="text-xs text-white font-bold">{textSlots[0]?.fontFamily || typographyFontFamily}</span>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-[10px] text-slate-400 block mb-0.5 font-bold">फ़ॉन्ट साइज़</span>
                    <span className="text-xs text-amber-300 font-mono font-black">{textSlots[0]?.fontSize || typographyFontSize} px</span>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                    <span className="text-[10px] text-slate-400 block mb-0.5 font-bold">अधिकतम लाइन्स</span>
                    <span className="text-xs text-white font-bold">{textSlots[0]?.maxLines || 3} लाइन्स (मैक्स)</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  नोट: टाइपोग्राफी बदलने के लिए स्टेप 6 (टेक्स्ट व कोट) पर जाएँ।
                </p>
              </div>

              {/* Video Target Mode Selection (Quick Video vs Studio Mode) */}
              {generatorMode === 'video' && (
                <div className="p-4 bg-slate-950/80 border border-amber-500/40 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-amber-400" />
                    <label className="text-xs font-black text-amber-300">
                      फ्रेम किस मोड के लिए है? *
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setVideoTargetMode('quick_video')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                        videoTargetMode === 'quick_video'
                          ? 'bg-gradient-to-br from-amber-500/20 to-red-500/20 border-amber-400 text-white shadow-md'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="videoTargetMode"
                        checked={videoTargetMode === 'quick_video'}
                        onChange={() => setVideoTargetMode('quick_video')}
                        className="mt-1 accent-amber-400 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-black text-white">⚡ Quick Video Mode Test Frame</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">क्विक वीडियो मोड के लिए समर्पित टेस्ट फ्रेम</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVideoTargetMode('studio_mode')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                        videoTargetMode === 'studio_mode'
                          ? 'bg-gradient-to-br from-purple-500/20 to-indigo-500/20 border-purple-400 text-white shadow-md'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="videoTargetMode"
                        checked={videoTargetMode === 'studio_mode'}
                        onChange={() => setVideoTargetMode('studio_mode')}
                        className="mt-1 accent-purple-400 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-black text-white">🎬 Studio Mode Test Frame</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">स्टूडियो मोड टाइमलाइन के लिए समर्पित टेस्ट फ्रेम</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Design Category Selection */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  डिज़ाइन कैटेगरी (Design Category)
                </label>
                <select
                  value={designCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as any;
                    setDesignCategory(nextCat);
                    if (
                      generatorMode !== 'video' &&
                      (nextCat === 'Super Breaking' || nextCat === 'Text Breaking' || nextCat === 'Breaking Frame')
                    ) {
                      setRibbonConfig((prev) => ({
                        ...prev,
                        enabled: true,
                        ribbonId: prev.ribbonId || 'speed-blue-red',
                        customRibbonUrl: prev.customRibbonUrl || '/assets/breaking_news_ribbon.svg',
                        rect: prev.rect || { x: 15, y: 60, width: 70, height: 8 },
                      }));
                      setFullStoryCalloutConfig((prev) => ({
                        ...prev,
                        enabled: true,
                        calloutAssetId: prev.calloutAssetId || 'callout_breaking_news_banner',
                      }));
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold"
                >
                  {(generatorMode === 'video' ? VIDEO_FRAME_CATEGORIES : DYNAMIC_FRAME_CATEGORIES).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'TEST_FRAMES' ? 'टेस्ट फ्रेम्स (TEST_FRAMES)' : cat}
                    </option>
                  ))}
                </select>
              </div>

              {designCategory === 'TEST_FRAMES' && (
                <div>
                  <label className="text-xs font-bold text-amber-300 block mb-1">
                    यह टेस्ट फ्रेम किस कैटेगरी के लिए है (Target Category for Test Frame):
                  </label>
                  <select
                    value={testFrameTargetCategory || (newsFrameCategory === 'suvichar' ? 'Suvichar' : newsFrameCategory === 'health' ? 'Health' : newsFrameCategory === 'bollywood' ? 'Bollywood' : newsFrameCategory === 'text_breaking' ? 'Text Breaking' : newsFrameCategory === 'package_frame' ? 'Package Frames' : newsFrameCategory === 'bayanbazi' ? 'बयानबाज़ी फ्रेम' : 'Regular Frames')}
                    onChange={(e) => setTestFrameTargetCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-amber-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold"
                  >
                    {(generatorMode === 'video' ? VIDEO_FRAME_CATEGORIES : DYNAMIC_FRAME_CATEGORIES)
                      .filter((c) => c !== 'TEST_FRAMES')
                      .map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Plan Tier Assignment (Master Admin decides BASIC, ADVANCED, PRO, VIP DESK) */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">
                  मेंबरशिप प्लान असाइनमेंट (कौन-से प्लान्स में यह फ्रेम काम करेगी)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DYNAMIC_PLAN_TIERS.map((tier) => {
                    const isSelected = allowedPlans.includes(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setAllowedPlans((prev) => {
                            if (prev.includes(tier)) {
                              const next = prev.filter((t) => t !== tier);
                              return next.length > 0 ? next : [tier];
                            }
                            return [...prev, tier];
                          });
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300 shadow-sm'
                            : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        <span>{isSelected ? '✓' : '+'}</span>
                        <span>{tier}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  चयनित प्लान्स: <span className="text-amber-300 font-bold">{allowedPlans.join(', ')}</span> (कम से कम 1 प्लान आवश्यक)
                </p>
              </div>

              {/* Test Frame Workflow Notice (Area 12 & 13) */}
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>टेस्टिंग व पब्लिशिंग सुरक्षा नीति (Test Frame Workflow)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  यह नया फ्रेम सीधे <strong>'टेस्ट फ्रेम्स' (TEST_FRAMES)</strong> में सुरक्षित होगा (स्थिति: <span className="text-amber-400 font-mono font-bold">PENDING_TEST</span>)। मास्टर एडमिन कंट्रोल रूम से जांच, अनुमोदन एवं मेंबरशिप प्लान आवंटन के बाद ही यह प्रोडक्शन में लाइव होगा।
                </p>
              </div>

              {feedbackMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold ${
                    feedbackMsg.type === 'success'
                      ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                      : 'bg-red-950/60 border border-red-500/40 text-red-300'
                  }`}
                >
                  {feedbackMsg.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Navigation Bar */}
        <div className="px-5 py-3 bg-slate-800/90 border-t border-slate-700 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              const stages: WizardStage[] = [
                'upload_aspect',
                'ai_analysis',
                'ribbon_header_footer',
                'canvas_marking',
                'photo_slots_layout',
                'text_quote_config',
                'dual_live_preview',
                'plan_publish',
              ];
              const idx = stages.indexOf(currentStage);
              if (idx > 0) setCurrentStage(stages[idx - 1]);
            }}
            disabled={currentStage === 'upload_aspect'}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>पिछला</span>
          </button>

          {currentStage !== 'plan_publish' ? (
            <button
              type="button"
              onClick={() => {
                const stages: WizardStage[] = [
                  'upload_aspect',
                  'ai_analysis',
                  'ribbon_header_footer',
                  'canvas_marking',
                  'photo_slots_layout',
                  'text_quote_config',
                  'dual_live_preview',
                  'plan_publish',
                ];
                const idx = stages.indexOf(currentStage);
                if (idx < stages.length - 1) setCurrentStage(stages[idx + 1]);
              }}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <span>अगला</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAndPublish}
              className="px-6 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50"
            >
              <FileCheck className="w-4 h-4" />
              <span>{isSaving ? 'सेव हो रहा है...' : (designCategory === 'TEST_FRAMES' ? 'टेस्ट फ्रेम सेव करें' : 'Save & Publish Frame')}</span>
            </button>
          )}
        </div>

        {/* Module 8: Headline Box Customizer Modal */}
        {isHeadlineCustomizerOpen && (() => {
          const slot = textSlots[0] || {
            id: 'slot_text_headline',
            name: 'मुख्य हेडलाइन (Main Headline)',
            role: 'headline',
            rect: { x: 7, y: 63, width: 86, height: 27 },
            fontFamily: 'Noto Sans Devanagari',
            fontSize: 70,
            fontWeight: 'bold',
            textColor: '#FFFFFF',
            alignment: 'center',
            maxLines: 3,
            lineHeight: 1.3,
            padding: 12,
            backgroundColor: 'transparent',
          };
          const updateSlot = (patch: Partial<TextSlotConfig>) => {
            setTextSlots((prev) => {
              if (prev.length === 0) return [{ ...slot, ...patch }];
              return prev.map((s, idx) => (idx === 0 ? { ...s, ...patch } : s));
            });
            if (patch.rect && generatorMode === 'video') {
              setVideoHeadlineRect(patch.rect);
            }
            if (patch.fontFamily) setTypographyFontFamily(patch.fontFamily);
            if (patch.fontSize) setTypographyFontSize(patch.fontSize);
            if (patch.maxLines && generatorMode === 'video') setHeadlineLineCount(patch.maxLines as any);
          };

          return (
            <div role="dialog" aria-modal="true" className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 overflow-y-auto overscroll-contain">
              <div className="bg-slate-900 border border-amber-500/50 rounded-2xl max-w-2xl w-full p-5 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                      <Sliders className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">हेडलाइन बॉक्स कस्टमाइज़ करें (Headline Box Customizer)</h4>
                      <p className="text-[11px] text-slate-400">स्थिति, आकार, पैडिंग, अलाइनमेंट, रंग, बैकग्राउंड और बॉर्डर का पूर्ण नियंत्रण</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsHeadlineCustomizerOpen(false)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 1. Position & Size */}
                <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2.5">
                  <h5 className="text-xs font-black text-amber-400 uppercase tracking-wide">1. बॉक्स स्थिति व आकार (Position & Size)</h5>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">X (% क्षैतिज)</label>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={slot.rect.x}
                        onChange={(e) => updateSlot({ rect: { ...slot.rect, x: parseFloat(e.target.value) || 0 } })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Y (% लंबवत)</label>
                      <input
                        type="number"
                        min={0}
                        max={95}
                        value={slot.rect.y}
                        onChange={(e) => updateSlot({ rect: { ...slot.rect, y: parseFloat(e.target.value) || 0 } })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">चौड़ाई (Width %)</label>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={slot.rect.width}
                        onChange={(e) => updateSlot({ rect: { ...slot.rect, width: parseFloat(e.target.value) || 50 } })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">ऊँचाई (Height %)</label>
                      <input
                        type="number"
                        min={5}
                        max={70}
                        value={slot.rect.height}
                        onChange={(e) => updateSlot({ rect: { ...slot.rect, height: parseFloat(e.target.value) || 20 } })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">अंदरूनी पैडिंग (Padding px)</label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={slot.padding ?? 12}
                        onChange={(e) => updateSlot({ padding: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">टेक्स्ट अलाइनमेंट (Alignment)</label>
                      <select
                        value={slot.alignment || 'center'}
                        onChange={(e) => updateSlot({ alignment: e.target.value as any })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                      >
                        <option value="center">Center (बीच में)</option>
                        <option value="left">Left (बाएं)</option>
                        <option value="right">Right (दाएं)</option>
                        <option value="justify">Justify (बराबर)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. Typography & Lines */}
                <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2.5">
                  <h5 className="text-xs font-black text-amber-400 uppercase tracking-wide">2. टाइपोग्राफी व पंक्तियाँ (Typography & Spacing)</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">फ़ॉन्ट फ़ैमिली</label>
                      <select
                        value={slot.fontFamily}
                        onChange={(e) => updateSlot({ fontFamily: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-xs"
                      >
                        <option value="Noto Sans Devanagari">Noto Sans Devanagari</option>
                        <option value="Baloo 2">Baloo 2 (हेडिंग स्पेशल)</option>
                        <option value="Mukta">Mukta</option>
                        <option value="Hind">Hind</option>
                        <option value="Rozha One">Rozha One</option>
                        <option value="Yatra One">Yatra One</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">फ़ॉन्ट साइज़ ({slot.fontSize}px)</label>
                      <input
                        type="number"
                        min={20}
                        max={140}
                        value={slot.fontSize}
                        onChange={(e) => updateSlot({ fontSize: parseInt(e.target.value) || 50 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">लाइन स्पेसिंग ({slot.lineHeight || 1.3})</label>
                      <input
                        type="number"
                        step={0.05}
                        min={1.1}
                        max={2.0}
                        value={slot.lineHeight || 1.3}
                        onChange={(e) => updateSlot({ lineHeight: parseFloat(e.target.value) || 1.3 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">अधिकतम लाइन्स</label>
                      <select
                        value={slot.maxLines || 3}
                        onChange={(e) => updateSlot({ maxLines: parseInt(e.target.value) || 3 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-xs"
                      >
                        <option value={1}>1 लाइन</option>
                        <option value={2}>2 लाइन्स</option>
                        <option value={3}>3 लाइन्स</option>
                        <option value={4}>4 लाइन्स</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 3. Colors, Background & Borders */}
                <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2.5">
                  <h5 className="text-xs font-black text-amber-400 uppercase tracking-wide">3. रंग, बैकग्राउंड व बॉर्डर (Colors & Box Style)</h5>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">टेक्स्ट रंग</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={slot.textColor || '#FFFFFF'}
                          onChange={(e) => updateSlot({ textColor: e.target.value })}
                          className="w-7 h-7 bg-slate-900 rounded cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={slot.textColor || '#FFFFFF'}
                          onChange={(e) => updateSlot({ textColor: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white font-mono text-[11px]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 font-bold block mb-1.5">हाइलाइट रंग (Highlight Color Palette)</label>
                      <div className="flex flex-wrap gap-1.5">
                        {HIGHLIGHT_COLOR_PRESETS.map((hc) => {
                          const isSel = (slot.highlightColor || '#FFE600').toUpperCase() === hc.color.toUpperCase();
                          return (
                            <button
                              key={hc.color}
                              type="button"
                              onClick={() => updateSlot({ highlightColor: hc.color })}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSel
                                  ? 'ring-2 ring-amber-400 font-black scale-105 shadow-md border-amber-400'
                                  : 'border-slate-700 opacity-80 hover:opacity-100 hover:border-slate-500'
                              } ${hc.bg} ${hc.text}`}
                              title={hc.label}
                            >
                              <span>{hc.label}</span>
                              {isSel && <span className="font-black text-xs">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">बैकग्राउंड रंग</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={slot.backgroundColor && slot.backgroundColor !== 'transparent' ? slot.backgroundColor : '#000000'}
                          onChange={(e) => updateSlot({ backgroundColor: e.target.value })}
                          className="w-7 h-7 bg-slate-900 rounded cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={slot.backgroundColor || 'transparent'}
                          onChange={(e) => updateSlot({ backgroundColor: e.target.value })}
                          placeholder="transparent"
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white font-mono text-[11px]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">बैकग्राउंड अपारदर्शिता</label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={slot.backgroundOpacity !== undefined ? slot.backgroundOpacity : 1}
                        onChange={(e) => updateSlot({ backgroundOpacity: parseFloat(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                      <span className="text-[10px] text-slate-400 block text-right font-mono">
                        {Math.round((slot.backgroundOpacity !== undefined ? slot.backgroundOpacity : 1) * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">बॉर्डर चौड़ाई ({slot.borderWidth || 0}px)</label>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={slot.borderWidth || 0}
                        onChange={(e) => updateSlot({ borderWidth: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">बॉर्डर रंग</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={slot.borderColor || '#FACC15'}
                          onChange={(e) => updateSlot({ borderColor: e.target.value })}
                          className="w-7 h-7 bg-slate-900 rounded cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={slot.borderColor || '#FACC15'}
                          onChange={(e) => updateSlot({ borderColor: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white font-mono text-[11px]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">बॉर्डर रेडियस ({slot.borderRadius || 0}px)</label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={slot.borderRadius || 0}
                        onChange={(e) => updateSlot({ borderRadius: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Live Sample Preview Box */}
                <div className="p-3.5 bg-slate-950/80 border border-emerald-500/30 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      लाइव हेडलाइन बॉक्स प्रिव्यू
                    </span>
                    <span className="text-[10px] text-slate-500">X: {slot.rect.x}%, Y: {slot.rect.y}%, W: {slot.rect.width}%, H: {slot.rect.height}%</span>
                  </div>
                  <div
                    className="overflow-hidden transition-all text-center flex flex-col justify-center"
                    style={{
                      backgroundColor: slot.backgroundColor && slot.backgroundColor !== 'transparent'
                        ? slot.backgroundColor
                        : 'rgba(0, 0, 0, 0.4)',
                      opacity: slot.backgroundOpacity !== undefined ? slot.backgroundOpacity : 1,
                      border: slot.borderWidth ? `${slot.borderWidth}px solid ${slot.borderColor || '#FACC15'}` : '1px dashed rgba(255, 255, 255, 0.2)',
                      borderRadius: `${slot.borderRadius || 8}px`,
                      padding: `${slot.padding || 12}px`,
                    }}
                  >
                    <p
                      className="font-bold tracking-tight"
                      style={{
                        fontFamily: slot.fontFamily ? `"${slot.fontFamily}", sans-serif` : 'inherit',
                        fontSize: `${Math.max(14, Math.min(26, Math.round(slot.fontSize * 0.3)))}px`,
                        lineHeight: slot.lineHeight || 1.3,
                        color: slot.textColor || '#FFFFFF',
                        textAlign: slot.alignment || 'center',
                      }}
                    >
                      <span style={{ color: slot.highlightColor || '#FFE600' }}>रीवा पुलिस की</span> बड़ी कार्रवाई, नशीली कफ सिरप के साथ आरोपी गिरफ्तार
                    </p>
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsHeadlineCustomizerOpen(false)}
                    className="px-5 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>कस्टमाइज़ेशन लागू करें व बंद करें</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        </>
        )}
      </div>
    </div>
  );
};
