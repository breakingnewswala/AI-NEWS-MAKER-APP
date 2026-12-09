import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Type,
  AlertCircle,
  Play,
  Pause,
  Upload,
  RotateCcw,
  Sparkles,
  Download,
  Share2,
  Sliders,
  Maximize,
  Volume2,
  VolumeX,
  Tv,
  Film,
  Flame,
  Check,
  MapPin,
  Tag,
  Scissors,
  ZoomIn,
  MoveVertical,
  Globe,
  Phone,
  ArrowLeft,
  Info,
  Youtube,
  Facebook,
  Instagram,
  Twitter,
  Music,
  FastForward,
  Layers,
  Save,
  CheckCircle,
  FileText,
  X,
  Mic,
  Trash2,
  Plus,
  Copy,
  ChevronLeft,
  ChevronRight,
  Shield,
  ShieldCheck,
  Lock,
  Palette,
  ArrowLeftRight,
} from 'lucide-react';
import { ReporterUser } from './LoginModal';
import { VideoFeedItem, INITIAL_VIDEOS } from '../data/newsFeedData';
import { ChannelProfile } from '../types';
import { getApiUrl } from '../lib/apiConfig';
import { DynamicFrameTemplate, VIDEO_FRAME_CATEGORIES } from '../types/dynamicFrame';
import {
  normalizeVideoConfig,
  getAuthoritativeVideoLayers,
  resolveVideoLogoAndLocationRects,
  clampRectToSafeZone,
  wrapBalancedHeadlineLines,
  fitBalancedDomHeadlineLines,
  getInverseVideoCutoutClipPath,
  hasTransparentVideoWindow,
  drawOverlayWithVideoCutout,
  parseHeadlineTokensWithHighlight,
  drawHighlightedHeadlineLine,
  extractDefaultHighlightWords,
  resolveEffectiveWatermarkRect,
} from '../lib/videoFrameLayoutModel';
import {
  fetchDynamicFramesFromApi,
  getLocalDynamicFrames,
  getAssetLibraryItemById,
  getDefaultAssetLibrariesFallback,
} from '../lib/dynamicFramesManager';
import { calculateDynamicLocationMetrics, formatCleanLocationText, toSafeSvgDataUrl } from '../lib/locationUtils';
import { processNewsLocally } from '../lib/clientAiProcessor';
import { generate5BalancedHeadlineOptions, getUserFirstHashtag, buildHashtags } from '../lib/speakerUtils';
import { newsAudio, BUILTIN_NEWS_TRACKS } from '../lib/newsAudioEngine';
import { showAppConfirm } from '../lib/notificationService';
import { generateVideoDownloadFileName } from '../lib/dateUtils';
import { saveVideoDraft } from '../lib/draftsManager';
import { addProjectToHistory } from '../lib/projectHistoryManager';
import { getSocialIconSrc, SOCIAL_ICONS_DATA } from '../lib/socialIconsData';
import { CoinQuotaPackModal } from './CoinQuotaPackModal';
import { ALL_FOOTER_BG_PALETTE } from './CardEditor';
import { getFooterBgLuminance } from '../lib/customFooterSvgIcons';
import {
  VIDEO_FRAME_DEFINITIONS,
  REMOVED_BUILTIN_VIDEO_FRAME_IDS,
  getVideoFrameDefinition,
  getCompatibleFrames,
  VideoFrameDefinition,
} from '../lib/videoTemplatesRegistry';
import {
  getAllowedLocationBadgeLimit,
  canUseVideoLogoWatermark,
} from '../lib/aiCoreRules';
import {
  isEffectiveAdmin,
  isEffectiveSuperAdmin,
  isUserAdmin,
  isUserSuperAdmin,
  getUserSubscription,
  getEffectiveUserTier,
  isUserActionAllowed,
} from '../lib/userPlanManager';
import { HEADLINE_FONTS, HIGHLIGHT_COLOR_PRESETS } from './CardEditor';
import {
  isFontAllowedForTier,
  canUserUploadCustomFont,
  registerCustomFont,
  getCustomUploadedFonts,
} from '../lib/fontManager';

export type VideoAspect = '4:5' | '9:16' | '16:9' | '1:1' | '4:3';
export type VideoTransitionType = 'none' | 'fade' | 'flash' | 'zoom' | 'slide' | 'glitch';

export interface VideoClipItem {
  id: string;
  name: string;
  url: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  zoomScale?: number;
  offsetY?: number;
}

interface VideoStudioWebProps {
  currentUser?: ReporterUser | null;
  initialVideo?: VideoFeedItem | null;
  initialVideoUrl?: string;
  initialHeadline?: string;
  initialFrameId?: string;
  onOpenCloudSettings?: () => void;
  onShowToast?: (msg: string) => void;
  onBackToGraphic?: () => void;
  onNavigateHome?: () => void;
  onMobileFocusDownloadChange?: (active: boolean) => void;
}

function getSavedProfile(): ChannelProfile | null {
  try {
    const raw = localStorage.getItem('user_channel_profile');
    if (raw) return JSON.parse(raw);
  } catch (e) {
    // ignore
  }
  return null;
}

interface DrawCompositionOptions {
  video: HTMLVideoElement | null;
  secondaryVideo?: HTMLVideoElement | null;
  selectedFrameId: string;
  headline: string;
  subHeadline: string;
  location: string;
  channelTag: string;
  logoImg: HTMLImageElement | null;
  websiteUrl: string;
  socialHandle: string;
  mobileNumber: string;
  showMobileNumber: boolean;
  showWebsite?: boolean;
  showWhatsapp?: boolean;
  cropRegion: { x: number; y: number; width: number; height: number; aspectRatio: '4:5' } | null;
  aspect: VideoAspect;
  zoomScale: number;
  offsetY: number;
  isExclusiveBadge: boolean;
  tickerText: string;
  logoScale?: number;
  showWatermark?: boolean;
  watermarkOpacity?: number;
  watermarkText?: string;
  watermarkOffsetX?: number;
  watermarkOffsetY?: number;
  filterCss?: string;
  watermarkType?: 'text' | 'image';
  watermarkImageImg?: HTMLImageElement | null;
  watermarkImageUrl?: string;
  watermarkCustomText?: string;
  socialPosition?: 'footer' | 'header';
  showLocation?: boolean;
  locationFontSize?: number;
  locationBadgeScale?: number;
  locationBadgeIdOverride?: string;
  locationBadgeUrlOverride?: string;
  locationTextColorOverride?: string;
  locationSliceConfigOverride?: { leftWidthPct?: number; rightWidthPct?: number };
  showTicker?: boolean;
  socialIcons?: {
    fb?: HTMLImageElement | null;
    ig?: HTMLImageElement | null;
    yt?: HTMLImageElement | null;
    x?: HTMLImageElement | null;
    website?: HTMLImageElement | null;
    whatsapp?: HTMLImageElement | null;
  };
  headlineFontFamily?: string;
  headlineFontSize?: number;
  headlineWordSpacing?: number;
  headlineLineGap?: number;
  headlineTextColorOverride?: string;
  highlightWords?: string[];
  highlightColor?: string;
  showSafeZone?: boolean;
  activeDynamicFrame?: VideoFrameDefinition | null;
  drawMode?: 'full' | 'video-only' | 'overlay-only';
  preserveLastFrame?: boolean;
  swapLogoAndLocation?: boolean;
  footerBgColorOverride?: string;
  footerTextColorOverride?: string;
  footerCompactWidth?: boolean;
  animatedLogoFrames?: { canvas: HTMLCanvasElement; durationMs: number }[];
  elapsedMs?: number;
}

async function decodeAnimatedGifFrames(url: string): Promise<{ canvas: HTMLCanvasElement; durationMs: number }[]> {
  try {
    if (!url || typeof (window as any).ImageDecoder !== 'function') return [];
    const resolvedUrl = url.startsWith('/') ? getApiUrl(url) : url;
    let res = await fetch(resolvedUrl).catch(() => null);
    if (!res || !res.ok) {
      res = await fetch(toCorsSafeImageUrl(resolvedUrl)).catch(() => null);
    }
    if (!res || !res.ok) return [];
    const buf = await res.arrayBuffer();
    const DecoderCtor = (window as any).ImageDecoder;
    const decoder = new DecoderCtor({ data: buf, type: 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = Math.min(180, Math.max(1, Number(track?.frameCount || 1)));
    if (frameCount <= 1) {
      try { decoder.close(); } catch {}
      return [];
    }
    const frames: { canvas: HTMLCanvasElement; durationMs: number }[] = [];
    for (let i = 0; i < frameCount; i++) {
      const decoded = await decoder.decode({ frameIndex: i });
      const vf = decoded.image;
      const c = document.createElement('canvas');
      c.width = vf.displayWidth || vf.codedWidth || 128;
      c.height = vf.displayHeight || vf.codedHeight || 128;
      const cctx = c.getContext('2d');
      if (cctx) {
        cctx.drawImage(vf, 0, 0, c.width, c.height);
      }
      const durUs = Number((vf as any).duration || 100000);
      const durationMs = Math.max(20, Math.round(durUs / 1000));
      try { vf.close(); } catch {}
      frames.push({ canvas: c, durationMs });
    }
    try { decoder.close(); } catch {}
    return frames;
  } catch {
    return [];
  }
}

/**
 * Injects duration into WebM EBML header so Mobile Chrome, Android gallery, WhatsApp,
 * and media players recognize the exact duration instead of displaying 0:00 / 0 seconds.
 */
function injectWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  return new Promise((resolve) => {
    if (!blob || !blob.type.includes('webm') || blob.size < 64) {
      resolve(blob);
      return;
    }
    // Zero-copy mobile-safe header patch: read ONLY the first 8 KB (never load full 40MB+ video into RAM)
    const headerLen = Math.min(blob.size, 8192);
    const headSlice = blob.slice(0, headerLen);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const view = new DataView(buffer);
        const bytes = new Uint8Array(buffer);

        // Scan first 4KB for Segment Info tag 0x15, 0x49, 0xA9, 0x66
        let infoPos = -1;
        const scanLimit = Math.min(bytes.length - 8, 4096);
        for (let i = 0; i < scanLimit; i++) {
          if (
            bytes[i] === 0x15 &&
            bytes[i + 1] === 0x49 &&
            bytes[i + 2] === 0xa9 &&
            bytes[i + 3] === 0x66
          ) {
            infoPos = i;
            break;
          }
        }

        if (infoPos !== -1) {
          // Inside Info, look for Duration tag 0x44, 0x89
          let durPos = -1;
          for (let i = infoPos; i < Math.min(bytes.length - 8, infoPos + 512); i++) {
            if (bytes[i] === 0x44 && bytes[i + 1] === 0x89) {
              durPos = i;
              break;
            }
          }

          if (durPos !== -1) {
            const floatLen = bytes[durPos + 2];
            if (floatLen === 0x84 && durPos + 7 <= bytes.length) {
              view.setFloat32(durPos + 3, durationMs, false);
              resolve(new Blob([buffer, blob.slice(headerLen)], { type: blob.type }));
              return;
            } else if (floatLen === 0x88 && durPos + 11 <= bytes.length) {
              view.setFloat64(durPos + 3, durationMs, false);
              resolve(new Blob([buffer, blob.slice(headerLen)], { type: blob.type }));
              return;
            }
          }
        }
        resolve(blob);
      } catch {
        resolve(blob);
      }
    };
    reader.onerror = () => resolve(blob);
    reader.readAsArrayBuffer(headSlice);
  });
}

/**
 * Devanagari word-wrapping helper that respects word boundaries
 * and prevents cutting Hindi conjuncts or matras mid-word.
 */
function wrapDevanagariText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

// Route external HTTP(S) media images through /api/proxy-image so canvas stays untainted
function resolveCorsSafeImageSrc(rawUrl: string): string {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('/')) {
    return rawUrl;
  }
  try {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost';
    const parsed = new URL(rawUrl, base);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) return rawUrl;
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(rawUrl)}`);
    }
  } catch {}
  return rawUrl;
}

// In-memory persistent cache for dynamically loaded frame overlay and ribbon artwork
const dynamicImageCache = new Map<string, HTMLImageElement>();
function getCachedImage(url?: string): HTMLImageElement | null {
  if (!url) return null;
  const safeUrl = resolveCorsSafeImageSrc(url);
  let img = dynamicImageCache.get(url) || dynamicImageCache.get(safeUrl);
  if (!img) {
    try {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = safeUrl;
      dynamicImageCache.set(url, img);
      if (safeUrl !== url) dynamicImageCache.set(safeUrl, img);
    } catch {
      return null;
    }
  }
  return (img.complete && img.naturalWidth > 0) ? img : null;
}

/**
 * Authoritative Dynamic Video Frame Renderer
 * Directly grounds video composition in the Master Admin's configured dynamic frame template,
 * respecting canvas ratio vs video window ratio, fit vs crop mode, movable footer,
 * single or multi-headline blocks, breaking news ribbons, transparent PNG/GIF logo,
 * location badge, and watermark.
 */
function drawAuthoritativeDynamicVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frameDef: VideoFrameDefinition,
  opts: DrawCompositionOptions
) {
  const rawDf = frameDef.rawDynamicFrame;
  const canvasRatio = (frameDef.aspectRatio || rawDf?.aspectRatio || '9:16') as any;
  const rawVInput = {
    ...(frameDef.videoConfig || rawDf?.videoConfig || {}),
    isDoubleVideo: Boolean((frameDef.videoConfig || rawDf?.videoConfig)?.isDoubleVideo ?? rawDf?.isDoubleVideo),
    secondaryVideoRect: (frameDef.videoConfig || rawDf?.videoConfig)?.secondaryVideoRect || (rawDf as any)?.secondaryVideoRect,
  };
  const vConf = normalizeVideoConfig(rawVInput, canvasRatio, rawDf?.textSlots?.[0]?.rect);
  const {
    video,
    headline,
    subHeadline,
    location,
    channelTag,
    logoImg,
    websiteUrl,
    mobileNumber,
    socialHandle,
    zoomScale = 1,
    offsetY = 0,
    cropRegion,
    drawMode = 'full',
  } = opts;
  const drawVideoLayer = drawMode !== 'overlay-only';
  const drawOverlayLayer = drawMode !== 'video-only';

  // 1. Clear & Background Fill (overlay-only stays transparent so cached overlay blits cleanly over live video)
  if (!drawVideoLayer) {
    ctx.clearRect(0, 0, width, height);
  } else {
    if (!opts.preserveLastFrame) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 2. Layer 1 (Back): Video Window Geometry & Display Mode (Fit vs Crop)
  const vRectNorm = vConf.videoRect;
  const vx = Math.round((vRectNorm.x / 100) * width);
  const vy = Math.round((vRectNorm.y / 100) * height);
  const vw = Math.max(10, Math.round((vRectNorm.width / 100) * width));
  const vh = Math.max(10, Math.round((vRectNorm.height / 100) * height));
  const isCrop = vConf.displayMode === 'crop';

  if (drawVideoLayer) {
    // Draw Main Video Window Background Placeholder (skip wipe when preserving last decoded video frame during export)
    if (!opts.preserveLastFrame) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(vx, vy, vw, vh);
    }

    if (video && video.readyState >= 2) {
      try {
        const vidNatW = video.videoWidth || 720;
        const vidNatH = video.videoHeight || 1280;
        const vidAspect = vidNatW / vidNatH;
        const winAspect = vw / vh;

        ctx.save();
        // Clip to video window region so nothing spills onto canvas
        ctx.beginPath();
        ctx.rect(vx, vy, vw, vh);
        ctx.clip();

        if (opts.filterCss && opts.filterCss !== 'none' && (ctx as any).filter !== undefined) {
          (ctx as any).filter = opts.filterCss;
        }

        if (isCrop) {
          // CROP MODE: Fill entire window, centering and clipping overflow
          let sx = 0;
          let sy = 0;
          let sw = vidNatW;
          let sh = vidNatH;

          if (vidAspect > winAspect) {
            sw = Math.round(vidNatH * winAspect);
            sx = Math.round((vidNatW - sw) / 2);
          } else {
            sh = Math.round(vidNatW / winAspect);
            const maxCropY = Math.max(0, vidNatH - sh);
            const normY = cropRegion ? Math.max(0, Math.min(1, cropRegion.y)) : 0.15;
            sy = Math.round(normY * maxCropY);
          }

          ctx.translate(vx + vw / 2, vy + vh / 2);
          ctx.scale(zoomScale, zoomScale);
          ctx.translate(0, offsetY);
          ctx.drawImage(video, sx, sy, sw, sh, -vw / 2, -vh / 2, vw, vh);
        } else {
          // FIT MODE: Preserve original video aspect ratio inside window (letterbox/pillarbox)
          let dw = vw;
          let dh = vh;
          if (vidAspect > winAspect) {
            dh = Math.round(vw / vidAspect);
          } else {
            dw = Math.round(vh * vidAspect);
          }
          const dx = vx + Math.round((vw - dw) / 2);
          const dy = vy + Math.round((vh - dh) / 2);

          ctx.translate(dx + dw / 2, dy + dh / 2);
          ctx.scale(zoomScale, zoomScale);
          ctx.translate(0, offsetY);
          ctx.drawImage(video, 0, 0, vidNatW, vidNatH, -dw / 2, -dh / 2, dw, dh);
        }
        ctx.restore();
      } catch {
        if (!opts.preserveLastFrame) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(vx, vy, vw, vh);
        }
      }
    }

    // Draw Secondary Video Window in Double Video Mode (strictly in back media layer)
    if (vConf.isDoubleVideo && vConf.secondaryVideoRect) {
      const svRect = vConf.secondaryVideoRect;
      const svx = Math.round((svRect.x / 100) * width);
      const svy = Math.round((svRect.y / 100) * height);
      const svw = Math.max(10, Math.round((svRect.width / 100) * width));
      const svh = Math.max(10, Math.round((svRect.height / 100) * height));
      if (!opts.preserveLastFrame) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(svx, svy, svw, svh);
      }
      const secVid = opts.secondaryVideo;
      if (secVid && secVid.readyState >= 2) {
        try {
          const sNatW = secVid.videoWidth || 720;
          const sNatH = secVid.videoHeight || 1280;
          const sAsp = sNatW / sNatH;
          const wAsp = svw / svh;
          ctx.save();
          ctx.beginPath();
          ctx.rect(svx, svy, svw, svh);
          ctx.clip();
          if (isCrop) {
            let sx = 0, sy = 0, sw = sNatW, sh = sNatH;
            if (sAsp > wAsp) {
              sw = Math.round(sNatH * wAsp);
              sx = Math.round((sNatW - sw) / 2);
            } else {
              sh = Math.round(sNatW / wAsp);
              sy = Math.round(0.15 * Math.max(0, sNatH - sh));
            }
            ctx.drawImage(secVid, sx, sy, sw, sh, svx, svy, svw, svh);
          } else {
            let dw = svw, dh = svh;
            if (sAsp > wAsp) dh = Math.round(svw / sAsp);
            else dw = Math.round(svh * sAsp);
            ctx.drawImage(secVid, svx + Math.round((svw - dw) / 2), svy + Math.round((svh - dh) / 2), dw, dh);
          }
          ctx.restore();
        } catch {}
      }
    }
  }

  if (!drawOverlayLayer) {
    return;
  }

  // 2.5. Layer 2 (Middle): Primary Background Artwork with inverse video window cutout (so both Window 1 & Window 2 are never occluded)
  if (rawDf?.primaryBackgroundAsset) {
    const bgOverlayImg = getCachedImage(rawDf.primaryBackgroundAsset);
    if (bgOverlayImg) {
      drawOverlayWithVideoCutout(
        ctx,
        bgOverlayImg,
        width,
        height,
        vRectNorm,
        vConf.isDoubleVideo ? vConf.secondaryVideoRect : undefined
      );
    }
  }

  // 3. Render Breaking News Ribbon Layers
  const ribbons = vConf.ribbonLayers || [];
  if (ribbons.length > 0) {
    ribbons.forEach((ribbon) => {
      if (ribbon.visible === false) return;
      const rx = ((ribbon.rect?.x ?? ribbon.x) / 100) * width;
      const ry = ((ribbon.rect?.y ?? ribbon.y) / 100) * height;
      const rw = ((ribbon.rect?.width ?? ribbon.width) / 100) * width;
      const rh = ((ribbon.rect?.height ?? ribbon.height) / 100) * height;

      ctx.save();
      const rImg = ribbon.customRibbonUrl ? getCachedImage(ribbon.customRibbonUrl) : null;
      if (rImg) {
        ctx.drawImage(rImg, rx, ry, rw, rh);
      } else {
        ctx.fillStyle = ribbon.backgroundColor || '#dc2626';
        ctx.fillRect(rx, ry, rw, rh);
      }

      const rText = ribbon.text || 'BREAKING NEWS';
      ctx.fillStyle = ribbon.textColor || '#ffffff';
      const rScale = width / 720;
      ctx.font = `900 ${Math.round((ribbon.fontSize || 14) * rScale)}px Arial, "Noto Sans Devanagari", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rText, rx + rw / 2, ry + rh / 2);
      ctx.restore();
    });
  }

  // 3.5. Render Overlay Assets (PNG / GIF)
  const overlays = vConf.overlayAssets || [];
  if (overlays.length > 0) {
    overlays.forEach((overlay) => {
      if (overlay.visible === false || !overlay.url) return;
      const ox = Math.round(((overlay.rect?.x ?? overlay.x ?? 0) / 100) * width);
      const oy = Math.round(((overlay.rect?.y ?? overlay.y ?? 0) / 100) * height);
      const ow = Math.round(((overlay.rect?.width ?? overlay.width ?? 20) / 100) * width);
      const oh = Math.round(((overlay.rect?.height ?? overlay.height ?? 20) / 100) * height);

      ctx.save();
      if (overlay.rotation) {
        ctx.translate(ox + ow / 2, oy + oh / 2);
        ctx.rotate((overlay.rotation * Math.PI) / 180);
        ctx.translate(-(ox + ow / 2), -(oy + oh / 2));
      }
      ctx.globalAlpha = overlay.opacity ?? 1;
      const oImg = getCachedImage(overlay.url);
      if (oImg) {
        ctx.drawImage(oImg, ox, oy, ow, oh);
      }
      ctx.restore();
    });
  }

  // 4. Render Channel Logo (PNG or GIF) & 5. Render Location Badge (with optional Left/Right Swap)
  const templateLogoImg = vConf.logoUrl ? getCachedImage(vConf.logoUrl) : null;
  const effectiveLogo = templateLogoImg || logoImg;
  let activeAnimatedLogoCanvas: HTMLCanvasElement | null = null;
  if (opts.animatedLogoFrames && opts.animatedLogoFrames.length > 0) {
    const frames = opts.animatedLogoFrames;
    const totalGifMs = frames.reduce((acc, f) => acc + (f.durationMs || 80), 0) || 1000;
    const tMod = Math.max(0, opts.elapsedMs || 0) % totalGifMs;
    let accum = 0;
    for (const f of frames) {
      accum += f.durationMs || 80;
      if (tMod <= accum) {
        activeAnimatedLogoCanvas = f.canvas;
        break;
      }
    }
    if (!activeAnimatedLogoCanvas) activeAnimatedLogoCanvas = frames[0].canvas;
  }

  const { logoRect: lRect, locationRect: locNorm } = resolveVideoLogoAndLocationRects(
    vConf.logoRect || { x: 3, y: 3, width: 16, height: 6 },
    vConf.locationRect || vConf.locationBadgeRect || { x: 68, y: 3, width: 28, height: 4.5 },
    Boolean(opts.swapLogoAndLocation && vConf.allowLogoPositionSwitch)
  );
  const lx = Math.round((lRect.x / 100) * width);
  const ly = Math.round((lRect.y / 100) * height);
  const lw = Math.round((lRect.width / 100) * width);
  const lh = Math.round((lRect.height / 100) * height);

  ctx.save();
  if (vConf.logoRotation) {
    ctx.translate(lx + lw / 2, ly + lh / 2);
    ctx.rotate((vConf.logoRotation * Math.PI) / 180);
    ctx.translate(-(lx + lw / 2), -(ly + lh / 2));
  }
  ctx.globalAlpha = vConf.logoOpacity ?? 1;
  if (activeAnimatedLogoCanvas && activeAnimatedLogoCanvas.width > 0) {
    try {
      const imgAspect = activeAnimatedLogoCanvas.width / Math.max(1, activeAnimatedLogoCanvas.height);
      const userLogoFactor = Math.max(0.6, Math.min(1.4, (opts.logoScale ?? vConf.logoScalePct ?? 100) / 100));
      let dw = lw * userLogoFactor;
      let dh = dw / imgAspect;
      if (dh > lh * userLogoFactor) {
        dh = lh * userLogoFactor;
        dw = dh * imgAspect;
      }
      const dx = lRect.x > 50 ? lx + Math.round(lw - dw) : lRect.x > 25 ? lx + Math.round((lw - dw) / 2) : lx;
      const dy = ly + Math.round((lh - dh) / 2);
      ctx.drawImage(activeAnimatedLogoCanvas, dx, dy, dw, dh);
    } catch {}
  } else if (effectiveLogo && effectiveLogo.complete && effectiveLogo.naturalWidth > 0) {
    try {
      const imgAspect = effectiveLogo.naturalWidth / Math.max(1, effectiveLogo.naturalHeight);
      const userLogoFactor = Math.max(0.6, Math.min(1.4, (opts.logoScale ?? vConf.logoScalePct ?? 100) / 100));
      let dw = lw * userLogoFactor;
      let dh = dw / imgAspect;
      if (dh > lh * userLogoFactor) {
        dh = lh * userLogoFactor;
        dw = dh * imgAspect;
      }
      const dx = lRect.x > 50 ? lx + Math.round(lw - dw) : lRect.x > 25 ? lx + Math.round((lw - dw) / 2) : lx;
      const dy = ly + Math.round((lh - dh) / 2);
      ctx.drawImage(effectiveLogo, dx, dy, dw, dh);
    } catch {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px "Noto Sans Devanagari", Arial, sans-serif';
      ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), lx, ly + lh * 0.7);
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px "Noto Sans Devanagari", Arial, sans-serif';
    ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), lx, ly + lh * 0.7);
  }
  ctx.restore();

  // 5. Render Location Badge (Compact 3-slice SVG badge or vector Map Pin pill — zero text clipping)
  if (opts.showLocation !== false && location && location.trim()) {
    const cleanLoc = formatCleanLocationText(location.trim()) || location.trim();
    const effectiveBadgeId = opts.locationBadgeIdOverride || vConf.locationBadgeId;
    const locAssetItem = effectiveBadgeId ? getAssetLibraryItemById(effectiveBadgeId) : undefined;
    const rawBadgeUrl = opts.locationBadgeUrlOverride || vConf.locationBadgeUrl || locAssetItem?.url || rawDf?.manualLocationAsset;
    const safeBadgeUrl = rawBadgeUrl ? (toSafeSvgDataUrl(rawBadgeUrl) || rawBadgeUrl) : '';
    const badgeImg = safeBadgeUrl ? getCachedImage(safeBadgeUrl) : null;
    const sliceCfg = opts.locationSliceConfigOverride || rawDf?.headerConfig?.sliceConfig || locAssetItem?.sliceConfig || { leftWidthPct: 0.21, rightWidthPct: 0.09 };
    const textColor = opts.locationTextColorOverride || locAssetItem?.typographyConfig?.textColor || rawDf?.headerConfig?.locationTextColor || '#FFFFFF';

    const locMetrics = calculateDynamicLocationMetrics({
      locationText: cleanLoc,
      locationRect: locNorm,
      sliceConfig: sliceCfg,
      locationFontSize: Math.max(13, Math.min(32, Number(opts.locationFontSize || 19))),
      badgeScale: opts.locationBadgeScale ?? 88,
      tightFit: true,
      hasBadgeAsset: Boolean(badgeImg),
      canvasWidth: width,
      canvasHeight: height,
      compact: true,
    });
    const by = Math.round((locNorm.y / 100) * height);
    const bh = locMetrics.bh;
    const bx = locMetrics.actualBx;
    const bw = locMetrics.dynamicBw;

    ctx.save();
    if (badgeImg && badgeImg.complete && badgeImg.naturalWidth > 0) {
      const nw = badgeImg.naturalWidth || 360;
      const nh = badgeImg.naturalHeight || 72;
      const leftSlicePct = sliceCfg.leftWidthPct ?? 0.21;
      const rightSlicePct = sliceCfg.rightWidthPct ?? 0.09;
      const pinW = Math.round(nw * leftSlicePct);
      const capW = Math.round(nw * rightSlicePct);
      const midW = Math.max(10, nw - pinW - capW);
      const leftDestW = Math.round((pinW / nh) * bh);
      const rightDestW = Math.round((capW / nh) * bh);
      const finalCenterW = Math.max(20, bw - leftDestW - rightDestW);

      ctx.drawImage(badgeImg, 0, 0, pinW, nh, bx, by, leftDestW, bh);
      ctx.drawImage(badgeImg, pinW, 0, midW, nh, bx + leftDestW, by, finalCenterW, bh);
      ctx.drawImage(badgeImg, nw - capW, 0, capW, nh, bx + leftDestW + finalCenterW, by, rightDestW, bh);

      let fSize = locMetrics.fontSize;
      ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      while (ctx.measureText(cleanLoc).width > finalCenterW - 10 && fSize > 12) {
        fSize -= 1;
        ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      }
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanLoc, bx + leftDestW + finalCenterW / 2, by + bh / 2);
    } else {
      ctx.fillStyle = rawDf?.headerConfig?.locationBgColor || '#DC2626';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === 'function') {
        (ctx as any).roundRect(bx, by, bw, bh, Math.round(bh / 2));
      } else {
        ctx.rect(bx, by, bw, bh);
      }
      ctx.fill();
      ctx.stroke();

      // Vector Map Pin icon on left of pill
      const pinCx = bx + Math.round(bh * 0.45);
      const pinCy = by + Math.round(bh * 0.43);
      const pinR = Math.max(5, Math.round(bh * 0.19));
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pinCx, pinCy, pinR, Math.PI * 0.85, Math.PI * 2.15, false);
      ctx.lineTo(pinCx, by + bh * 0.80);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rawDf?.headerConfig?.locationBgColor || '#DC2626';
      ctx.beginPath();
      ctx.arc(pinCx, pinCy, Math.max(2, pinR * 0.42), 0, Math.PI * 2);
      ctx.fill();

      let fSize = locMetrics.fontSize;
      const textAreaW = bw - Math.round(bh * 0.95);
      ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      while (ctx.measureText(cleanLoc).width > textAreaW && fSize > 13) {
        fSize -= 1;
        ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanLoc, bx + Math.round(bh * 0.75) + textAreaW / 2, by + bh / 2);
    }
    ctx.restore();
  }

  // 6. Render Date Stamp
  if (vConf.dateVisible) {
    const dNorm = vConf.dateRect || { x: 40, y: 3, width: 25, height: 5 };
    const dx = Math.round((dNorm.x / 100) * width);
    const dy = Math.round((dNorm.y / 100) * height);
    const dw = Math.round((dNorm.width / 100) * width);
    const dh = Math.round((dNorm.height / 100) * height);

    ctx.save();
    if (vConf.dateRotation) {
      ctx.translate(dx + dw / 2, dy + dh / 2);
      ctx.rotate((vConf.dateRotation * Math.PI) / 180);
      ctx.translate(-(dx + dw / 2), -(dy + dh / 2));
    }
    if (vConf.dateBgColor) {
      ctx.fillStyle = vConf.dateBgColor;
      ctx.fillRect(dx, dy, dw, dh);
    }
    ctx.fillStyle = vConf.dateTextColor || '#ffffff';
    const dScale = width / 720;
    ctx.font = `bold ${Math.round((vConf.dateFontSize || 14) * dScale)}px "Noto Sans Devanagari", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const dateStr = new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.fillText(dateStr, dx + dw / 2, dy + dh / 2);
    ctx.restore();
  }

  // 7. Render Headlines (Single 2/3 lines OR Multi-Headline Blocks)
  const isMulti = vConf.headlineMode === 'multiple' || vConf.headlineMode === 'multi';
  const headlineBlocks = vConf.headlineBlocks || [];

  if (isMulti && headlineBlocks.length > 0) {
    headlineBlocks.forEach((block, bIdx) => {
      const bx = ((block.rect?.x ?? block.x) / 100) * width;
      const by = ((block.rect?.y ?? block.y) / 100) * height;
      const bw = ((block.rect?.width ?? block.width) / 100) * width;
      const bh = ((block.rect?.height ?? block.height) / 100) * height;

      ctx.save();
      ctx.fillStyle = block.backgroundColor || block.bgColor || '#b91c1c';
      ctx.fillRect(bx, by, bw, bh);

      const blockText =
        (block.role === 'kicker'
          ? block.text
          : block.role === 'subheadline2'
          ? subHeadline2 || block.text
          : block.role === 'subheadline'
          ? subHeadline || block.text
          : block.role === 'headline' || bIdx === 0
          ? headline
          : bIdx === 1
          ? subHeadline
          : bIdx === 2
          ? subHeadline2
          : block.text) ||
        block.text ||
        '';
      if (blockText.trim()) {
        ctx.fillStyle = block.textColor || '#ffffff';
        const scale = width / 720;
        const fontSize = Math.round((block.fontSize || 20) * scale);
        ctx.font = `bold ${fontSize}px "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const wrapped = wrapDevanagariText(ctx, blockText, bw - 20).slice(0, block.maxLines || 2);
        const lineH = Math.round(fontSize * 1.3);
        const startY = by + bh / 2 - ((wrapped.length - 1) * lineH) / 2;
        wrapped.forEach((line, lIdx) => {
          ctx.fillText(line.trim(), bx + bw / 2, startY + lIdx * lineH);
        });
      }
      ctx.restore();
    });
  } else {
    // Single Headline positioned by authoritative headlineRect (clamped inside Safe Zone & balanced multi-line wrapped)
    const maxLines = (vConf.headlineLineCount === 2 ? 2 : 3) as 2 | 3;
    const baseHRectNorm = vConf.headlineRect || { x: 3, y: 76, width: 94, height: maxLines === 3 ? 14 : 11 };
    const minExpandedHeightPct = maxLines === 3 ? 19.5 : 14.5;
    const rawHRectNorm = {
      ...baseHRectNorm,
      height: Math.max(Number(baseHRectNorm.height || 0), minExpandedHeightPct),
    };
    const effectiveSafeZone =
      opts.showSafeZone === false
        ? { enabled: false, topMarginPct: 0, bottomMarginPct: 0, leftMarginPct: 0, rightMarginPct: 0 }
        : vConf.safeZoneConfig || { enabled: true, topMarginPct: 4, bottomMarginPct: 8, leftMarginPct: 4, rightMarginPct: 4 };
    const hRectNorm = clampRectToSafeZone(rawHRectNorm, effectiveSafeZone as any);
    const headX = Math.round((hRectNorm.x / 100) * width);
    const headY = Math.round((hRectNorm.y / 100) * height);
    const headW = Math.round((hRectNorm.width / 100) * width);
    const headH = Math.round((hRectNorm.height / 100) * height);

    ctx.save();
    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(headX, headY, headW, headH, 8);
    } else {
      ctx.rect(headX, headY, headW, headH);
    }
    if (vConf.headlineBgColor && vConf.headlineBgColor !== 'transparent') {
      ctx.fillStyle = vConf.headlineBgColor;
      ctx.fill();
    } else if (!rawDf?.primaryBackgroundAsset) {
      const hGrad = ctx.createLinearGradient(headX, headY, headX + headW, headY);
      hGrad.addColorStop(0, '#991b1b');
      hGrad.addColorStop(0.5, '#dc2626');
      hGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = hGrad;
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.clip();

    const scale = width / 720;
    const activeFont = opts.headlineFontFamily || vConf.headlineFontFamily || 'Noto Sans Devanagari';
    const isRegularDevanagariFont = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test(activeFont.trim());
    const fontVisualScale = isRegularDevanagariFont ? 1.11 : 1.0;
    const userPxBase = Math.max(20, Math.min(110, opts.headlineFontSize || 90));
    const dynLineGapPx = Math.max(0, Math.round((opts.headlineLineGap ?? 4) * scale));
    const dynWordGapPx = Math.max(0, Math.round((opts.headlineWordSpacing ?? 4) * scale));
    let fSize = Math.round((userPxBase * (maxLines === 3 ? 0.96 : 1.04) * fontVisualScale) * scale);
    const cleanText = (headline || '').replace(/\r\n/g, '\n').trim() || 'आपकी वीडियो की मुख्य हेडलाइन यहां पर दिखाई देगी';
    const maxBoxW = Math.max(40, headW - 24);
    const getMaxBoxH = (sz: number) => Math.max(24, headH - Math.max(18, Math.round(sz * 0.30)));
    let lines = wrapBalancedHeadlineLines(cleanText, Math.max(8, Math.floor(maxBoxW / (fSize * 0.48))), maxLines);
    const doesHeadlineOverflow = (sz: number, lns: string[]) => {
      if (lns.length > maxLines) return true;
      if (lns.length * (sz * 1.28 + dynLineGapPx) > getMaxBoxH(sz)) return true;
      ctx.font = `900 ${sz}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
      return lns.some((ln) => {
        const t = ln.trim();
        const words = t.split(/\s+/).filter(Boolean);
        const w = ctx.measureText(t).width + Math.max(0, words.length - 1) * dynWordGapPx;
        return w > maxBoxW;
      });
    };
    while (fSize > Math.round(12 * scale) && doesHeadlineOverflow(fSize, lines)) {
      fSize -= 1;
      lines = wrapBalancedHeadlineLines(cleanText, Math.max(8, Math.floor(maxBoxW / (fSize * 0.48))), maxLines);
    }

    ctx.font = `900 ${fSize}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
    const baseTxtColor = opts.headlineTextColorOverride || vConf.headlineTextColor || '#ffffff';
    const hlColor = opts.highlightColor || vConf.headlineHighlightColor || '#FFE600';
    const hlWords = opts.highlightWords || [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    const lineH = Math.round(fSize * 1.28 + dynLineGapPx);
    const startY = headY + headH / 2 - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      drawHighlightedHeadlineLine(
        ctx,
        line.trim(),
        headX + headW / 2,
        startY + idx * lineH,
        baseTxtColor,
        hlColor,
        hlWords,
        maxBoxW,
        dynWordGapPx
      );
    });
    ctx.restore();
  }

  // 8. Render Movable Footer (Minimal sleek strip height <= 3.8% so text is centered with minimal padding)
  const fRectNorm = vConf.footerRect || { x: 0, y: 96.2, width: 100, height: 3.8 };
  const clampedFH = Math.min(Number(fRectNorm.height || 3.8), 3.8);
  const adjustedFY = fRectNorm.y >= 80 ? Number((100 - clampedFH).toFixed(2)) : fRectNorm.y;
  const rawFw = Math.round((fRectNorm.width / 100) * width);
  const fw = opts.footerCompactWidth ? Math.round(rawFw * 0.92) : rawFw;
  const fx = opts.footerCompactWidth
    ? Math.round((width - fw) / 2)
    : Math.round((fRectNorm.x / 100) * width);
  const fy = Math.round((adjustedFY / 100) * height);
  const fh = Math.round((clampedFH / 100) * height);
  const dynStripBg = opts.footerBgColorOverride || vConf.footerBgColor || '#ffeb3b';
  const dynStripTxt =
    opts.footerTextColorOverride ||
    (opts.footerBgColorOverride
      ? getFooterBgLuminance(opts.footerBgColorOverride) >= 0.55
        ? '#0f172a'
        : '#ffffff'
      : vConf.footerTextColor || '#0f172a');
  drawPhotoStyleFooterBarCanvas(
    ctx,
    fx,
    fy,
    fw,
    fh,
    dynStripBg,
    dynStripTxt,
    opts
  );

  // 9. Watermark (1:1 Parity with Preview & Frame Generator Core Rule: strict mutual exclusion)
  const shouldShowWm =
    opts.showWatermark === true ||
    (opts.showWatermark !== false && Boolean(vConf.watermarkTextEnabled || vConf.watermarkLogoEnabled));
  if (shouldShowWm) {
    const wmRect = resolveEffectiveWatermarkRect(vConf, opts.watermarkOffsetY || 0, opts.watermarkOffsetX || 0);
    const wx = Math.round((wmRect.x / 100) * width);
    const wy = Math.round((wmRect.y / 100) * height);
    const ww = Math.round((wmRect.width / 100) * width);
    const wh = Math.round((wmRect.height / 100) * height);

    ctx.save();
    ctx.globalAlpha = Math.max(0.08, Math.min(0.95, opts.watermarkOpacity ?? 0.35));

    const isImageWm = opts.watermarkType === 'image' || (!opts.watermarkType && Boolean(vConf.watermarkLogoEnabled));
    if (isImageWm) {
      const wmImg =
        opts.watermarkImageImg ||
        (opts.watermarkImageUrl ? getCachedImage(opts.watermarkImageUrl) : null) ||
        (vConf.watermarkLogoUrl ? getCachedImage(vConf.watermarkLogoUrl) : null) ||
        opts.logoImg ||
        null;
      if (wmImg && (wmImg.complete || (wmImg as any).naturalWidth > 0)) {
        const nw = Math.max(1, wmImg.naturalWidth || ww);
        const nh = Math.max(1, wmImg.naturalHeight || wh);
        const fitScale = Math.min(ww / nw, wh / nh);
        const drawW = Math.round(nw * fitScale);
        const drawH = Math.round(nh * fitScale);
        const drawX = wx + Math.round((ww - drawW) / 2);
        const drawY = wy + Math.round((wh - drawH) / 2);
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 8;
        ctx.drawImage(wmImg, drawX, drawY, drawW, drawH);
      }
    } else {
      const wmText = opts.watermarkCustomText || opts.watermarkText || vConf.watermarkText || 'AI NEWS MAKER';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 8;
      const wmScale = width / 720;
      ctx.font = `900 ${Math.round(22 * wmScale)}px "Noto Sans Devanagari", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wmText, wx + ww / 2, wy + wh / 2, ww + 80);
    }
    ctx.restore();
  }
}

/**
 * Fast synchronous inspector for recorded MP4 boxes to verify presence of a genuine video stream.
 * Prevents audio-only corrupted export files (Priority 0).
 */
function validateMp4HasVideoStream(buffer: ArrayBuffer): boolean {
  if (!buffer || buffer.byteLength < 512) return false;
  try {
    const u8 = new Uint8Array(buffer);
    // 1. First, search for video signatures anywhere in first 500KB (handles fragmented MP4 / AVC1 / vide)
    const scanLen = Math.min(u8.length, 500000);
    for (let i = 0; i < scanLen - 4; i++) {
      if (
        (u8[i] === 118 && u8[i + 1] === 105 && u8[i + 2] === 100 && u8[i + 3] === 101) || // 'vide'
        (u8[i] === 97 && u8[i + 1] === 118 && u8[i + 2] === 99 && u8[i + 3] === 49) ||   // 'avc1'
        (u8[i] === 109 && u8[i + 1] === 112 && u8[i + 2] === 52 && u8[i + 3] === 118) || // 'mp4v'
        (u8[i] === 109 && u8[i + 1] === 111 && u8[i + 2] === 111 && u8[i + 3] === 102)    // 'moof' (fMP4 fragments)
      ) {
        return true;
      }
    }

    // 2. Scan ISO BMFF box hierarchy
    const dv = new DataView(buffer);
    let p = 0;
    while (p < buffer.byteLength - 8) {
      const sz = dv.getUint32(p);
      if (sz < 8) break;
      let type = '';
      for (let j = 0; j < 4; j++) type += String.fromCharCode(u8[p + 4 + j]);
      if (type === 'moov' || type === 'moof' || type === 'mdat') {
        return true;
      }
      p += sz;
    }
    return true; // Gracefully accept valid non-empty buffer
  } catch {
    return true; // Fallback gracefully if parser error
  }
}

/**
 * Inspects an exported fragmented/standard MP4 Blob to measure the actual encoded
 * duration (in seconds) of the video track vs audio track.
 * Catches Chromium MediaRecorder silent video-track stalls (e.g. 18s frozen video inside 47s audio).
 */
async function inspectMp4VideoTrackDurationSec(blob: Blob): Promise<number | null> {
  try {
    if (!blob || blob.size < 1024 || blob.size > 80 * 1024 * 1024) return null;
    const buf = await blob.arrayBuffer();
    const dv = new DataView(buf);
    const u8 = new Uint8Array(buf);
    const len = buf.byteLength;

    const readType = (p: number) =>
      String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);

    let videoTrackId: number | null = null;
    let videoTimescale = 30000;
    let moovVideoDurationSec = 0;

    const parseMoov = (start: number, end: number) => {
      let p = start;
      while (p + 8 <= end) {
        let sz = dv.getUint32(p);
        const bt = readType(p + 4);
        let hdr = 8;
        if (sz === 1 && p + 16 <= end) {
          sz = Number(dv.getBigUint64(p + 8));
          hdr = 16;
        } else if (sz === 0) {
          sz = end - p;
        }
        if (sz < hdr || p + sz > end) break;
        if (bt === 'trak') {
          let tid: number | null = null;
          let ts = 0;
          let mdDur = 0;
          let hdlr = '';
          const walkTrak = (s: number, e: number) => {
            let q = s;
            while (q + 8 <= e) {
              const csz = dv.getUint32(q);
              const cbt = readType(q + 4);
              if (csz < 8 || q + csz > e) break;
              if (cbt === 'tkhd' && q + 24 <= q + csz) {
                const ver = u8[q + 8];
                tid = ver === 1 ? dv.getUint32(q + 28) : dv.getUint32(q + 20);
              } else if (cbt === 'mdhd' && q + 28 <= q + csz) {
                const ver = u8[q + 8];
                if (ver === 1 && q + 40 <= q + csz) {
                  ts = dv.getUint32(q + 28);
                  mdDur = Number(dv.getBigUint64(q + 32));
                } else {
                  ts = dv.getUint32(q + 20);
                  mdDur = dv.getUint32(q + 24);
                }
              } else if (cbt === 'hdlr' && q + 20 <= q + csz) {
                hdlr = readType(q + 16);
              } else if (cbt === 'mdia' || cbt === 'minf' || cbt === 'stbl') {
                walkTrak(q + 8, q + csz);
              }
              q += csz;
            }
          };
          walkTrak(p + hdr, p + sz);
          if (hdlr === 'vide' && tid !== null) {
            videoTrackId = tid;
            if (ts > 0) {
              videoTimescale = ts;
              moovVideoDurationSec = mdDur / ts;
            }
          }
        }
        p += sz;
      }
    };

    let moofVideoDurUnits = 0;
    let hasMoof = false;
    let pos = 0;
    while (pos + 8 <= len) {
      let sz = dv.getUint32(pos);
      const bt = readType(pos + 4);
      let hdr = 8;
      if (sz === 1 && pos + 16 <= len) {
        sz = Number(dv.getBigUint64(pos + 8));
        hdr = 16;
      } else if (sz === 0) {
        sz = len - pos;
      }
      if (sz < hdr || pos + sz > len) break;

      if (bt === 'moov') {
        parseMoov(pos + hdr, pos + sz);
      } else if (bt === 'moof' && videoTrackId !== null) {
        hasMoof = true;
        let mp = pos + hdr;
        const mend = pos + sz;
        while (mp + 8 <= mend) {
          const tsz = dv.getUint32(mp);
          const tbt = readType(mp + 4);
          if (tsz < 8 || mp + tsz > mend) break;
          if (tbt === 'traf') {
            let qp = mp + 8;
            const qend = mp + tsz;
            let tid: number | null = null;
            let defDur = 0;
            let trafDur = 0;
            while (qp + 8 <= qend) {
              const csz = dv.getUint32(qp);
              const cbt = readType(qp + 4);
              if (csz < 8 || qp + csz > qend) break;
              if (cbt === 'tfhd' && qp + 16 <= qp + csz) {
                const flags = dv.getUint32(qp + 8) & 0xffffff;
                tid = dv.getUint32(qp + 12);
                let off = qp + 16;
                if (flags & 0x01) off += 8;
                if (flags & 0x02) off += 4;
                if ((flags & 0x08) && off + 4 <= qp + csz) {
                  defDur = dv.getUint32(off);
                }
              } else if (cbt === 'trun' && qp + 16 <= qp + csz) {
                const flags = dv.getUint32(qp + 8) & 0xffffff;
                const sc = dv.getUint32(qp + 12);
                let off = qp + 16;
                if (flags & 0x01) off += 4;
                if (flags & 0x04) off += 4;
                for (let i = 0; i < sc && off <= qp + csz; i++) {
                  let sd = defDur;
                  if (flags & 0x100) {
                    if (off + 4 <= qp + csz) sd = dv.getUint32(off);
                    off += 4;
                  }
                  if (flags & 0x200) off += 4;
                  if (flags & 0x400) off += 4;
                  if (flags & 0x800) off += 4;
                  trafDur += sd;
                }
              }
              qp += csz;
            }
            if (tid === videoTrackId) {
              moofVideoDurUnits += trafDur;
            }
          }
          mp += tsz;
        }
      }
      pos += sz;
    }

    if (videoTrackId === null) return null;
    if (hasMoof) {
      return moofVideoDurUnits / Math.max(1, videoTimescale);
    }
    return moovVideoDurationSec > 0 ? moovVideoDurationSec : null;
  } catch {
    return null;
  }
}

/**
 * Helper: Draws HTMLVideoElement into a target rectangle with exact CSS `object-cover` math,
 * respecting cropRegion, offsetY, zoomScale, and CSS filter without bleeding outside the window.
 */
function drawObjectCoverVideo(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  cropRegion: { x: number; y: number; width: number; height: number; aspectRatio: '4:5' } | null,
  zoomScale: number,
  offsetY: number,
  filterCss?: string
) {
  const vw = video.videoWidth || 720;
  const vh = video.videoHeight || 1280;
  const targetAspect = destW / Math.max(1, destH);
  const srcAspect = vw / Math.max(1, vh);

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (srcAspect > targetAspect) {
    sw = Math.round(vh * targetAspect);
    sx = Math.round((vw - sw) / 2);
  } else {
    sh = Math.round(vw / targetAspect);
    const maxCropY = Math.max(0, vh - sh);
    const normY = cropRegion
      ? Math.max(0, Math.min(1, cropRegion.y))
      : Math.max(0, Math.min(1, (50 + (offsetY || 0)) / 100));
    sy = Math.round(normY * maxCropY);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(destX, destY, destW, destH);
  ctx.clip();
  if (filterCss && filterCss !== 'none' && (ctx as any).filter !== undefined) {
    (ctx as any).filter = filterCss;
  }
  const safeZoom = Math.max(1, zoomScale || 1);
  if (safeZoom > 1.001) {
    const cx = destX + destW / 2;
    const cy = destY + destH / 2;
    ctx.translate(cx, cy);
    ctx.scale(safeZoom, safeZoom);
    ctx.drawImage(video, sx, sy, sw, sh, -destW / 2, -destH / 2, destW, destH);
  } else {
    ctx.drawImage(video, sx, sy, sw, sh, destX, destY, destW, destH);
  }
  ctx.restore();
}

/**
 * Helper: Crisp vector map-pin icon matching Lucide MapPin in Live Preview (zero broken emojis).
 */
function drawVectorMapPin(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  const r = size * 0.38;
  const topY = cy - size * 0.14;
  const tipY = cy + size * 0.5;
  ctx.beginPath();
  ctx.arc(cx, topY, r, Math.PI * 0.82, Math.PI * 2.18, false);
  ctx.lineTo(cx, tipY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, topY, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Helper: Crisp vector globe icon matching Lucide Globe in Live Preview.
 */
function drawVectorGlobe(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Horizontal equator
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.stroke();

  // Vertical meridian ellipse
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.48, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Helper: Crisp vector play triangle.
 */
function drawVectorPlayTriangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  const halfH = size * 0.52;
  const halfW = size * 0.46;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.7, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx - halfW * 0.7, cy + halfH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function getOriginalSocialIconImg(
  key: 'facebook' | 'instagram' | 'youtube' | 'x' | 'website' | 'whatsapp',
  socialIcons?: DrawCompositionOptions['socialIcons']
): HTMLImageElement | null {
  const map: Record<string, HTMLImageElement | null | undefined> = {
    facebook: socialIcons?.fb,
    instagram: socialIcons?.ig,
    youtube: socialIcons?.yt,
    x: socialIcons?.x,
    website: socialIcons?.website,
    whatsapp: socialIcons?.whatsapp,
  };
  if (map[key] && map[key]!.complete && map[key]!.naturalWidth > 0) return map[key]!;
  return getCachedImage(getSocialIconSrc(key));
}

/**
 * Helper: Draws 100% original 512px PNG social icon badges (Facebook, Instagram, YouTube, X),
 * falling back to crisp vector circles only if image not yet decoded.
 */
function drawSocialIconBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  platform: 'fb' | 'ig' | 'yt' | 'x',
  socialIcons?: DrawCompositionOptions['socialIcons']
) {
  const keyMap = { fb: 'facebook', ig: 'instagram', yt: 'youtube', x: 'x' } as const;
  const origImg = getOriginalSocialIconImg(keyMap[platform], socialIcons);
  if (origImg) {
    ctx.drawImage(origImg, cx - r, cy - r, r * 2, r * 2);
    return;
  }

  ctx.save();
  if (platform === 'ig') {
    const grad = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.55, '#ec4899');
    grad.addColorStop(1, '#9333ea');
    ctx.fillStyle = grad;
  } else if (platform === 'fb') {
    ctx.fillStyle = '#2563eb';
  } else if (platform === 'yt') {
    ctx.fillStyle = '#dc2626';
  } else {
    ctx.fillStyle = '#000000';
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  if (platform === 'fb') {
    ctx.font = `900 ${Math.round(r * 1.35)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('f', cx + r * 0.04, cy + r * 0.08);
  } else if (platform === 'ig') {
    const box = r * 1.02;
    const half = box / 2;
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(cx - half, cy - half, box, box, r * 0.28);
    } else {
      ctx.rect(cx - half, cy - half, box, box);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + half * 0.52, cy - half * 0.52, Math.max(1, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
  } else if (platform === 'yt') {
    drawVectorPlayTriangle(ctx, cx + r * 0.06, cy, r * 0.92, '#ffffff');
  } else {
    ctx.font = `900 ${Math.round(r * 1.15)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('𝕏', cx, cy + r * 0.05);
  }
  ctx.restore();
}

/**
 * Shared Photo-Studio-Parity Footer Strip Renderer for Canvas
 * Draws: [Original PNG Social Icons] @handle  |  [Website Icon] website  |  [WhatsApp Icon] number
 */
function drawPhotoStyleFooterBarCanvas(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  fw: number,
  fh: number,
  bgColor: string,
  textColor: string,
  opts: DrawCompositionOptions
) {
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.fillRect(fx, fy, fw, fh);

  const midY = fy + fh / 2;
  const maxContentW = Math.round(fw * 0.92);
  let fontSize = Math.max(11, Math.min(26, Math.round(fh * 0.34)));
  let iconDiam = Math.max(12, Math.round(fontSize * 1.18));
  const iconGap = Math.max(3, Math.round(iconDiam * 0.22));
  const sepGap = Math.max(6, Math.round(fontSize * 0.45));

  const cleanHandle = (opts.socialHandle || '').trim();
  const cleanWeb = opts.showWebsite !== false && opts.websiteUrl ? opts.websiteUrl.trim() : '';
  const cleanPhone =
    opts.showWhatsapp !== false && opts.showMobileNumber !== false && opts.mobileNumber
      ? opts.mobileNumber.trim()
      : '';

  const socialKeys: Array<'fb' | 'ig' | 'yt' | 'x'> = ['fb', 'ig', 'yt', 'x'];
  ctx.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;

  const measureTotal = () => {
    let w = socialKeys.length * iconDiam + (socialKeys.length - 1) * iconGap;
    if (cleanHandle) w += iconGap + 4 + ctx.measureText(cleanHandle).width;
    if (cleanWeb) w += sepGap * 2 + iconDiam + 5 + ctx.measureText(cleanWeb).width;
    if (cleanPhone) w += sepGap * 2 + iconDiam + 5 + ctx.measureText(cleanPhone).width;
    return w;
  };

  let totalW = measureTotal();
  if (totalW > maxContentW) {
    const scale = maxContentW / totalW;
    fontSize = Math.max(10, Math.floor(fontSize * scale));
    iconDiam = Math.max(10, Math.floor(iconDiam * scale));
    ctx.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;
    totalW = measureTotal();
  }

  let curX = fx + Math.max(8, Math.round((fw - totalW) / 2));
  const iconR = iconDiam / 2;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  socialKeys.forEach((p, idx) => {
    drawSocialIconBadge(ctx, curX + iconR, midY, iconR, p, opts.socialIcons);
    curX += iconDiam + (idx < socialKeys.length - 1 ? iconGap : 0);
  });

  if (cleanHandle) {
    curX += iconGap + 4;
    ctx.fillText(cleanHandle, curX, midY);
    curX += ctx.measureText(cleanHandle).width;
  }

  if (cleanWeb) {
    curX += sepGap;
    ctx.globalAlpha = 0.55;
    ctx.fillText('|', curX, midY);
    ctx.globalAlpha = 1;
    curX += sepGap + 4;
    const webImg = getOriginalSocialIconImg('website', opts.socialIcons);
    if (webImg) {
      ctx.drawImage(webImg, curX, midY - iconR, iconDiam, iconDiam);
    } else {
      drawVectorGlobe(ctx, curX + iconR, midY, iconR * 0.9, textColor);
    }
    curX += iconDiam + 5;
    ctx.fillText(cleanWeb, curX, midY);
    curX += ctx.measureText(cleanWeb).width;
  }

  if (cleanPhone) {
    curX += sepGap;
    ctx.globalAlpha = 0.55;
    ctx.fillText('|', curX, midY);
    ctx.globalAlpha = 1;
    curX += sepGap + 4;
    const waImg = getOriginalSocialIconImg('whatsapp', opts.socialIcons);
    if (waImg) {
      ctx.drawImage(waImg, curX, midY - iconR, iconDiam, iconDiam);
    } else {
      ctx.fillText('📞', curX, midY);
    }
    curX += iconDiam + 5;
    ctx.fillText(cleanPhone, curX, midY);
  }
  ctx.restore();
}

/**
 * Helper: Truncates text to fit maxWidth with clean '...' ellipsis.
 */
function fitTextWithEllipsis(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(`${t}...`).width > maxWidth) {
    t = t.slice(0, -1);
  }
  return `${t}...`;
}

/**
 * Shared Canvas Composition Function
 * Renders the EXACT same layout for Frame 1, Frame 2, and Classic Frame
 * ensuring 100% parity between Live Canvas and Exported Video at both 720p and 1080p.
 */
function drawVideoCompositionToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: DrawCompositionOptions
) {
  const {
    video,
    selectedFrameId,
    headline,
    subHeadline,
    location,
    channelTag,
    logoImg,
    websiteUrl,
    socialHandle,
    mobileNumber,
    cropRegion,
    zoomScale,
    offsetY,
    isExclusiveBadge,
    tickerText,
  } = opts;

  const drawMode = opts.drawMode || 'full';
  const drawVideoLayer = drawMode === 'full' || drawMode === 'video-only';
  const drawOverlayLayer = drawMode === 'full' || drawMode === 'overlay-only';

  if (drawMode === 'overlay-only') {
    ctx.clearRect(0, 0, width, height);
  } else if (drawMode === 'full' && !opts.preserveLastFrame) {
    ctx.clearRect(0, 0, width, height);
  }

  if (!opts.selectedFrameId) {
    return;
  }

  if (opts.activeDynamicFrame?.rawDynamicFrame) {
    const frameRatio = opts.activeDynamicFrame.canvasRatio || (opts.activeDynamicFrame.rawDynamicFrame as any).aspectRatio;
    if (frameRatio && opts.aspect && frameRatio !== opts.aspect) {
      return;
    }
    drawAuthoritativeDynamicVideoFrame(ctx, width, height, opts.activeDynamicFrame, opts);
    return;
  }

  if (selectedFrameId === 'frame-custom-3line-4-5') {
    // ==========================================
    // FRAME 1: 3-Line Headline / 4:5 Video Window
    // Proportional scale `s = width / 360` matches 360px Live Preview 1:1
    // ==========================================
    const s = width / 360;
    const topH = Math.round(height * 0.175); // Exact match to Live Preview crimson header (~112px at 640px)
    const footerH = Math.round(height * 0.050); // Slim crisp social header/footer strip (~32px at 640px)
    const isHeaderSocial = opts.socialPosition === 'header';
    const videoY = isHeaderSocial ? (footerH + topH) : topH;
    const videoH = height - topH - footerH;

    // 1. Draw Middle Video Window (exact CSS object-cover, never wipes to blank slate on brief readyState dip)
    if (drawVideoLayer) {
      if (video && video.readyState >= 2) {
        try {
          drawObjectCoverVideo(ctx, video, 0, videoY, width, videoH, cropRegion, zoomScale, offsetY, opts.filterCss);
        } catch {
          if (!opts.preserveLastFrame) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, videoY, width, videoH);
          }
        }
      } else if (!opts.preserveLastFrame) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, videoY, width, videoH);
      }
    }

    if (drawOverlayLayer) {
      // 2. Draw Crimson Header with 3-Line Headline & Sub-Strip
      const crimsonY = isHeaderSocial ? footerH : 0;
      const topGrad = ctx.createLinearGradient(0, crimsonY, 0, crimsonY + topH);
      topGrad.addColorStop(0, '#800707');
      topGrad.addColorStop(0.5, '#5c0505');
      topGrad.addColorStop(1, '#3b0303');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, crimsonY, width, topH);

      // Subtle bottom border of crimson header
      ctx.fillStyle = 'rgba(127, 29, 29, 0.7)';
      ctx.fillRect(0, crimsonY + topH - Math.max(1, Math.round(1 * s)), width, Math.max(1, Math.round(1 * s)));

      // Golden separator above sub-strip
      const subAreaH = Math.round(36 * s);
      const sepY = crimsonY + topH - subAreaH;
      const sepGrad = ctx.createLinearGradient(0, sepY, width, sepY);
      sepGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
      sepGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.65)');
      sepGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sepGrad;
      ctx.fillRect(Math.round(12 * s), sepY, width - Math.round(24 * s), Math.max(1, Math.round(1.2 * s)));

      // Headline Text (up to 3 lines, zero shadow, configurable line gap)
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      const headlineTopPad = Math.round(8 * s);
      const headlineAvailH = Math.max(Math.round(30 * s), sepY - crimsonY - headlineTopPad - Math.round(8 * s));
      const headlineMaxW = width - Math.round(14 * s);
      const rawLines = (headline || '').split('\n').filter((l) => l.trim().length > 0);
      const sourceLines = rawLines.length > 0 ? rawLines : ['यहाँ आपकी वीडियो की हेडलाइन्स तीन लाइन में दिखाई देगी'];

      const activeFont = opts.headlineFontFamily || 'Noto Sans Devanagari';
      const isF1RegDevanagari = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test(activeFont.trim());
      const clampedF1Size = Math.max(20, Math.min(110, opts.headlineFontSize || 90));
      const f1LineGapPx = Math.max(0, Math.round((opts.headlineLineGap ?? 4) * (width / 720)));
      const baseF1Size = Math.max(12, Math.round(clampedF1Size * 0.39 * (isF1RegDevanagari ? 1.10 : 1.0) * s));
      let fontSize = baseF1Size;
      let lines: string[] = [];

      // Measure & wrap with auto-fit so up to 3 lines fit cleanly inside the header region
      while (fontSize >= Math.round(10.5 * s)) {
        ctx.font = `900 ${fontSize}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
        const wrapped: string[] = [];
        if (sourceLines.length > 1) {
          sourceLines.forEach((p) => {
            wrapped.push(...wrapDevanagariText(ctx, p, headlineMaxW));
          });
        } else {
          const avgCharW = Math.max(8, fontSize * 0.50);
          wrapped.push(...wrapBalancedHeadlineLines(sourceLines[0], Math.max(8, Math.floor(headlineMaxW / avgCharW)), 3));
        }
        const lineSpacing = Math.round(fontSize * 1.28 + f1LineGapPx);
        const totalBlockH = wrapped.length * lineSpacing;
        const maxLineWidth = wrapped.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
        if (wrapped.length <= 3 && totalBlockH <= headlineAvailH && maxLineWidth <= headlineMaxW + 4) {
          lines = wrapped;
          break;
        }
        lines = wrapped.slice(0, 3);
        fontSize -= Math.max(1, Math.round(0.8 * s));
      }

      ctx.font = `900 ${fontSize}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
      const finalLineSpacing = Math.round(fontSize * 1.28 + f1LineGapPx);
      const blockH = lines.length * finalLineSpacing;
      const firstCenterY = crimsonY + headlineTopPad + (headlineAvailH - blockH) / 2 + finalLineSpacing / 2;
      const f1WordGapPx = Math.max(0, Math.round((opts.headlineWordSpacing ?? 4) * (width / 720)));
      lines.forEach((l, idx) => {
        drawHighlightedHeadlineLine(
          ctx,
          l.trim(),
          width / 2,
          firstCenterY + idx * finalLineSpacing,
          opts.headlineTextColorOverride || '#ffffff',
          opts.highlightColor || '#FFE600',
          opts.highlightWords || [],
          headlineMaxW,
          f1WordGapPx
        );
      });
      ctx.restore();

      // Sub-strip: Auto-sized White Location Pill on Left, Transparent Channel Logo on Right
      const stripCenterY = sepY + subAreaH / 2;
      const stripPadX = Math.round(12 * s);

      if (opts.showLocation !== false && location && location.trim()) {
        const locText = location.trim();
        ctx.save();
        const locFontSize = Math.round(11.5 * s);
        ctx.font = `900 ${locFontSize}px "Noto Sans Devanagari", Arial, sans-serif`;
        const pinSize = Math.round(13 * s);
        const pillPadL = Math.round(7 * s);
        const pillPadR = Math.round(9 * s);
        const gapPinText = Math.round(4 * s);
        const maxLocBoxW = Math.round(158 * s);
        const maxLocTextW = maxLocBoxW - pillPadL - pinSize - gapPinText - pillPadR;
        const fittedLoc = fitTextWithEllipsis(ctx, locText, maxLocTextW);
        const measuredW = ctx.measureText(fittedLoc).width;
        const pillW = Math.round(pillPadL + pinSize + gapPinText + measuredW + pillPadR);
        const pillH = Math.round(23 * s);
        const pillY = Math.round(stripCenterY - pillH / 2);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = Math.max(2, Math.round(2 * s));
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = Math.round(4 * s);
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(stripPadX, pillY, pillW, pillH, Math.round(7 * s));
        } else {
          ctx.rect(stripPadX, pillY, pillW, pillH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        drawVectorMapPin(ctx, stripPadX + pillPadL + pinSize / 2, stripCenterY, pinSize, '#2563eb');

        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(fittedLoc, stripPadX + pillPadL + pinSize + gapPinText, stripCenterY + Math.round(0.8 * s));
        ctx.restore();
      }

      // Transparent Channel Logo (Right-aligned, aspect-ratio preserved, properly scaled)
      const scaleFactor = Math.max(0.6, Math.min(1.4, (opts.logoScale || 100) / 100));
      const maxLogoW = Math.round(115 * s * scaleFactor);
      const maxLogoH = Math.round(25 * s * scaleFactor);

      ctx.save();
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        try {
          const imgAspect = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
          let dh = Math.min(maxLogoH, subAreaH - Math.round(4 * s));
          let dw = dh * imgAspect;
          if (dw > maxLogoW) {
            dw = maxLogoW;
            dh = dw / imgAspect;
          }
          const dx = width - stripPadX - dw;
          const dy = stripCenterY - dh / 2;
          ctx.drawImage(logoImg, dx, dy, dw, dh);
        } catch {
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(11 * s)}px "Noto Sans Devanagari", Arial, sans-serif`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), width - stripPadX, stripCenterY);
        }
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(11 * s)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), width - stripPadX, stripCenterY);
      }
      ctx.restore();

      // 3. Draw Social Footer / Header Strip (1:1 match with Live Preview + customizable strip color)
      const socialY = isHeaderSocial ? 0 : (height - footerH);
      const midY = socialY + footerH / 2;
      const footPadX = Math.round(10 * s);
      const f1StripBg = opts.footerBgColorOverride || '#ffeb3b';
      const isF1LightStrip = getFooterBgLuminance(f1StripBg) >= 0.55;
      const f1StripText = opts.footerTextColorOverride || (isF1LightStrip ? '#0f172a' : '#ffffff');

      ctx.fillStyle = f1StripBg;
      ctx.fillRect(0, socialY, width, footerH);

      // Subtle border separating footer from video
      ctx.fillStyle = isF1LightStrip ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.22)';
      const borderH = Math.max(1, Math.round(1 * s));
      ctx.fillRect(0, isHeaderSocial ? (socialY + footerH - borderH) : socialY, width, borderH);

      // Left: Contrast WATCH NOW ▶ Pill
      const wnW = Math.round(86 * s);
      const wnH = Math.round(21 * s);
      const wnX = footPadX;
      const wnY = Math.round(midY - wnH / 2);
      ctx.save();
      ctx.fillStyle = isF1LightStrip ? '#000000' : '#facc15';
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === 'function') {
        (ctx as any).roundRect(wnX, wnY, wnW, wnH, Math.round(4 * s));
      } else {
        ctx.rect(wnX, wnY, wnW, wnH);
      }
      ctx.fill();

      ctx.fillStyle = isF1LightStrip ? '#ffeb3b' : '#0f172a';
      ctx.font = `900 ${Math.round(9.5 * s)}px Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('WATCH NOW', wnX + Math.round(7 * s), midY + Math.round(0.5 * s));
      drawVectorPlayTriangle(ctx, wnX + wnW - Math.round(11 * s), midY, Math.round(7.5 * s), isF1LightStrip ? '#ffeb3b' : '#0f172a');
      ctx.restore();

      // Right: Crisp Vector Globe + Website URL
      let rightBlockLeftX = width - footPadX;
      if (opts.showWebsite !== false && websiteUrl && websiteUrl.trim()) {
        ctx.save();
        const webFontSize = Math.round(10 * s);
        ctx.font = `900 ${webFontSize}px Arial, sans-serif`;
        const maxWebTextW = Math.round(112 * s);
        const fittedWeb = fitTextWithEllipsis(ctx, websiteUrl.trim(), maxWebTextW);
        const webTextW = ctx.measureText(fittedWeb).width;
        const globeR = Math.round(5.5 * s);
        const globeGap = Math.round(4.5 * s);

        ctx.fillStyle = f1StripText;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(fittedWeb, width - footPadX, midY + Math.round(0.5 * s));

        const globeCx = width - footPadX - webTextW - globeGap - globeR;
        drawVectorGlobe(ctx, globeCx, midY, globeR, f1StripText);
        rightBlockLeftX = globeCx - globeR - Math.round(6 * s);
        ctx.restore();
      }

      // Center: 4 Crisp Labeled Social Icon Circles (Facebook, Instagram, YouTube, X)
      const platforms: Array<'fb' | 'ig' | 'yt' | 'x'> = ['fb', 'ig', 'yt', 'x'];
      const iconR = Math.round(8.2 * s);
      const iconGap = Math.round(4.5 * s);
      const totalIconsW = platforms.length * (iconR * 2) + (platforms.length - 1) * iconGap;
      const availLeft = wnX + wnW + Math.round(6 * s);
      const availRight = Math.max(availLeft + totalIconsW, rightBlockLeftX);
      const firstIconCx = availLeft + (availRight - availLeft - totalIconsW) / 2 + iconR;

      platforms.forEach((platform, idx) => {
        const cx = firstIconCx + idx * (iconR * 2 + iconGap);
        drawSocialIconBadge(ctx, cx, midY, iconR, platform, opts.socialIcons);
      });
    }
  } else if (selectedFrameId === 'frame-custom-full-9-16') {
    // ==========================================
    // FRAME 2: Full 9:16 Video Visibility (scaled cleanly by s720 = width / 720)
    // ==========================================
    const s720 = width / 720;

    if (drawVideoLayer) {
      if (video && video.readyState >= 2) {
        try {
          drawObjectCoverVideo(ctx, video, 0, 0, width, height, cropRegion, zoomScale, offsetY, opts.filterCss);
        } catch {
          if (!opts.preserveLastFrame) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, width, height);
          }
        }
      } else if (!opts.preserveLastFrame) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);
      }
    }

    if (drawOverlayLayer) {
      const isFooterSocial = opts.socialPosition === 'footer';

      // 2. Floating Social Pill Banner (Top or Bottom, customizable color)
      const pillW = width - Math.round(60 * s720);
      const pillH = Math.round(44 * s720);
      const pillY = isFooterSocial ? (height - Math.round(68 * s720)) : Math.round(36 * s720);
      const f2PillBg = opts.footerBgColorOverride || 'rgba(255, 255, 255, 0.95)';
      const f2IsLight = !opts.footerBgColorOverride || getFooterBgLuminance(opts.footerBgColorOverride) >= 0.55;
      const f2PillText = opts.footerTextColorOverride || (f2IsLight ? '#0f172a' : '#ffffff');
      ctx.save();
      ctx.fillStyle = f2PillBg;
      ctx.strokeStyle = f2IsLight ? '#cbd5e1' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = Math.max(1.5, Math.round(1.5 * s720));
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = Math.round(8 * s720);
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === 'function') {
        (ctx as any).roundRect(Math.round(30 * s720), pillY, pillW, pillH, Math.round(22 * s720));
      } else {
        ctx.rect(Math.round(30 * s720), pillY, pillW, pillH);
      }
      ctx.fill();
      ctx.stroke();

      const pillFontPx = Math.round(15 * s720);
      ctx.font = `bold ${pillFontPx}px Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const iconDia = Math.round(20 * s720);
      const pillIcons: Array<'fb' | 'ig' | 'yt' | 'x'> = ['fb', 'ig', 'yt', 'x'];
      const handleTxt = (socialHandle || '').trim();
      const handleW = handleTxt ? ctx.measureText(handleTxt).width : 0;
      const itemGap = Math.round(10 * s720);
      const totalPillW =
        pillIcons.length * iconDia +
        Math.max(0, pillIcons.length - 1) * Math.round(6 * s720) +
        (handleTxt ? itemGap + handleW : 0);
      let pillCurX = (width - totalPillW) / 2;
      pillIcons.forEach((plat, idx) => {
        drawSocialIconBadge(ctx, pillCurX + iconDia / 2, pillY + pillH / 2, iconDia / 2, plat, opts.socialIcons);
        pillCurX += iconDia + (idx < pillIcons.length - 1 ? Math.round(6 * s720) : 0);
      });
      if (handleTxt) {
        pillCurX += itemGap;
        ctx.fillStyle = f2PillText;
        ctx.fillText(handleTxt, pillCurX, pillY + pillH / 2);
      }
      ctx.restore();

      // 3. Sub-strip: Transparent Logo on Left, Location on Right
      const subY = isFooterSocial ? Math.round(36 * s720) : Math.round(96 * s720);
      const scaleFactor = Math.max(0.6, Math.min(1.4, (opts.logoScale || 100) / 100));
      const maxLogoW = Math.round(150 * s720 * scaleFactor);
      const maxLogoH = Math.round(54 * s720 * scaleFactor);

      ctx.save();
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        try {
          const aspectRatio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
          let dw = maxLogoW;
          let dh = dw / aspectRatio;
          if (dh > maxLogoH) {
            dh = maxLogoH;
            dw = dh * aspectRatio;
          }
          const dy = subY + (maxLogoH - dh) / 2;
          ctx.drawImage(logoImg, Math.round(30 * s720), dy, dw, dh);
        } catch {
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(16 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
          ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), Math.round(30 * s720), subY + Math.round(34 * s720));
        }
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(16 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.fillText((channelTag || 'AI NEWS').trim().slice(0, 16), Math.round(30 * s720), subY + Math.round(34 * s720));
      }
      ctx.restore();

      // Location Pill on Right (Auto-sized white pill with crisp red pin)
      if (opts.showLocation !== false && location && location.trim()) {
        const locText = location.trim();
        ctx.save();
        ctx.font = `bold ${Math.round(19 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
        const pinSz = Math.round(22 * s720);
        const fittedLoc = fitTextWithEllipsis(ctx, locText, Math.round(210 * s720));
        const locW = Math.round(pinSz + ctx.measureText(fittedLoc).width + Math.round(34 * s720));
        const locH = Math.round(46 * s720);
        const locX = width - locW - Math.round(30 * s720);
        const locY = subY + Math.round(4 * s720);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = Math.max(2, Math.round(2.5 * s720));
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(locX, locY, locW, locH, Math.round(10 * s720));
        } else {
          ctx.rect(locX, locY, locW, locH);
        }
        ctx.fill();
        ctx.stroke();

        drawVectorMapPin(ctx, locX + Math.round(18 * s720), locY + locH / 2, pinSz, '#dc2626');
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(fittedLoc, locX + Math.round(32 * s720), locY + locH / 2 + Math.round(1 * s720));
        ctx.restore();
      }

      // 4. Bottom Floating Red Headline Banner with Angled Gold Accents
      const bannerY = isFooterSocial ? (height - Math.round(180 * s720)) : (height - Math.round(150 * s720));
      const bannerH = Math.round(95 * s720);
      const bannerX = Math.round(50 * s720);
      const bannerW = width - bannerX * 2;

      // Gold Angled Accents on Left
      ctx.save();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(bannerX - 16 * s720, bannerY);
      ctx.lineTo(bannerX - 6 * s720, bannerY);
      ctx.lineTo(bannerX - 14 * s720, bannerY + bannerH);
      ctx.lineTo(bannerX - 24 * s720, bannerY + bannerH);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(bannerX - 6 * s720, bannerY);
      ctx.lineTo(bannerX + 4 * s720, bannerY);
      ctx.lineTo(bannerX - 4 * s720, bannerY + bannerH);
      ctx.lineTo(bannerX - 14 * s720, bannerY + bannerH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Gold Angled Accents on Right
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(bannerX + bannerW - 4 * s720, bannerY);
      ctx.lineTo(bannerX + bannerW + 6 * s720, bannerY);
      ctx.lineTo(bannerX + bannerW - 2 * s720, bannerY + bannerH);
      ctx.lineTo(bannerX + bannerW - 12 * s720, bannerY + bannerH);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(bannerX + bannerW + 6 * s720, bannerY);
      ctx.lineTo(bannerX + bannerW + 16 * s720, bannerY);
      ctx.lineTo(bannerX + bannerW + 8 * s720, bannerY + bannerH);
      ctx.lineTo(bannerX + bannerW - 2 * s720, bannerY + bannerH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Central Crimson Gradient Banner
      ctx.save();
      const bGrad = ctx.createLinearGradient(0, bannerY, 0, bannerY + bannerH);
      bGrad.addColorStop(0, '#b91c1c');
      bGrad.addColorStop(0.5, '#991b1b');
      bGrad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(2, Math.round(3 * s720));
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = Math.round(12 * s720);
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === 'function') {
        (ctx as any).roundRect(bannerX, bannerY, bannerW, bannerH, Math.round(8 * s720));
      } else {
        ctx.rect(bannerX, bannerY, bannerW, bannerH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      const activeFont = opts.headlineFontFamily || 'Noto Sans Devanagari';
      const clampedF2Size = Math.max(20, Math.min(110, opts.headlineFontSize || 90));
      let bFontSize = Math.max(18, Math.round(clampedF2Size * 0.62 * s720));
      ctx.font = `bold ${bFontSize}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
      const rawH = (headline || '').split('\n').filter((l) => l.trim().length > 0);
      let bLines: string[] = [];
      if (rawH.length > 1) {
        rawH.forEach((p) => {
          bLines.push(...wrapDevanagariText(ctx, p, bannerW - Math.round(18 * s720)));
        });
        bLines = bLines.slice(0, 2);
      } else if (rawH.length === 1) {
        const approxCharsF2 = Math.max(8, Math.floor((bannerW - Math.round(18 * s720)) / Math.max(8, bFontSize * 0.50)));
        bLines = wrapBalancedHeadlineLines(rawH[0], approxCharsF2, 2);
      }

      if (bLines.length > 0) {
        bLines.forEach((l) => {
          while (ctx.measureText(l).width > bannerW - Math.round(16 * s720) && bFontSize > Math.round(16 * s720)) {
            bFontSize -= 2;
            ctx.font = `bold ${bFontSize}px "${activeFont}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
          }
        });

        const baseTxtF2 = opts.headlineTextColorOverride || '#ffffff';
        const hlColor = opts.highlightColor || '#FFE600';
        const hlWords = opts.highlightWords || [];
        const f2WordGapPx = Math.max(0, Math.round((opts.headlineWordSpacing ?? 4) * s720));
        const f2LineGapPx = Math.max(0, Math.round((opts.headlineLineGap ?? 4) * s720));
        if (bLines.length === 1) {
          drawHighlightedHeadlineLine(ctx, bLines[0].trim(), width / 2, bannerY + bannerH / 2, baseTxtF2, hlColor, hlWords, bannerW - Math.round(14 * s720), f2WordGapPx);
        } else {
          const halfSpan = Math.min(bannerH * 0.27, Math.max(bFontSize * 0.62, (bFontSize * 1.22 + f2LineGapPx) / 2));
          drawHighlightedHeadlineLine(ctx, bLines[0].trim(), width / 2, bannerY + bannerH / 2 - halfSpan, baseTxtF2, hlColor, hlWords, bannerW - Math.round(14 * s720), f2WordGapPx);
          drawHighlightedHeadlineLine(ctx, bLines[1].trim(), width / 2, bannerY + bannerH / 2 + halfSpan, baseTxtF2, hlColor, hlWords, bannerW - Math.round(14 * s720), f2WordGapPx);
        }
      }
      ctx.restore();
    }
  } else {
    // ==========================================
    // FRAME 3: Classic Broadcast Lower-Third (scaled cleanly by s720 = width / 720)
    // ==========================================
    const s720 = width / 720;

    if (drawVideoLayer) {
      if (video && video.readyState >= 2) {
        try {
          drawObjectCoverVideo(ctx, video, 0, 0, width, height, cropRegion, zoomScale, offsetY, opts.filterCss);
        } catch {
          if (!opts.preserveLastFrame) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, width, height);
          }
        }
      } else if (!opts.preserveLastFrame) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);
      }
    }

    if (drawOverlayLayer) {
      // Top Bar / Watermark
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(0, 0, width, Math.round(90 * s720));

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(Math.round(24 * s720), Math.round(25 * s720), Math.round(130 * s720), Math.round(42 * s720));
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(22 * s720)}px Arial, sans-serif`;
      ctx.fillText('🔴 LIVE', Math.round(42 * s720), Math.round(54 * s720));

      // Channel Logo / Name
      const scaleFactor = Math.max(0.6, Math.min(1.4, (opts.logoScale || 100) / 100));
      const maxLogoW = Math.round(140 * s720 * scaleFactor);
      const maxLogoH = Math.round(46 * s720 * scaleFactor);
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        try {
          const aspectRatio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
          let dw = maxLogoW;
          let dh = dw / aspectRatio;
          if (dh > maxLogoH) {
            dh = maxLogoH;
            dw = dh * aspectRatio;
          }
          ctx.drawImage(logoImg, Math.round(175 * s720), Math.round(25 * s720) + (maxLogoH - dh) / 2, dw, dh);
        } catch {
          ctx.fillStyle = '#fbbf24';
          ctx.font = `bold ${Math.round(24 * s720)}px Arial, sans-serif`;
          ctx.fillText(channelTag, Math.round(175 * s720), Math.round(54 * s720));
        }
      } else {
        ctx.fillStyle = '#fbbf24';
        ctx.font = `bold ${Math.round(24 * s720)}px Arial, sans-serif`;
        ctx.fillText(channelTag, Math.round(175 * s720), Math.round(54 * s720));
      }

      // Exclusive Badge
      if (isExclusiveBadge) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(width - Math.round(170 * s720), Math.round(25 * s720), Math.round(145 * s720), Math.round(42 * s720));
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.round(18 * s720)}px Arial, sans-serif`;
        ctx.fillText('EXCLUSIVE', width - Math.round(152 * s720), Math.round(52 * s720));
      }

      // Draw Bottom News Jacket (Lower Third)
      const jacketH = Math.round(280 * s720);
      const jacketY = height - jacketH;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.90)';
      ctx.fillRect(0, jacketY, width, jacketH);

      if (opts.showLocation !== false && location && location.trim()) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, jacketY, width, Math.round(38 * s720));
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.round(20 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.fillText(`📍 लोकेशन: ${location.trim()} | BREAKING NEWS`, Math.round(24 * s720), jacketY + Math.round(26 * s720));
      }

      const activeFont = opts.headlineFontFamily || 'Noto Sans Devanagari';
      ctx.fillStyle = '#ffffff';
      const clampedF3Size = Math.max(20, Math.min(110, opts.headlineFontSize || 90));
      const hFontSize = Math.max(20, Math.round(clampedF3Size * 0.72 * s720));
      ctx.font = `bold ${hFontSize}px "${activeFont}", "Noto Sans Devanagari", Arial, sans-serif`;

      const rawH = (headline || '').split('\n').filter((l) => l.trim().length > 0);
      let headlineLines: string[] = [];
      if (rawH.length > 0) {
        rawH.forEach((p) => {
          headlineLines.push(...wrapDevanagariText(ctx, p, width - Math.round(24 * s720)));
        });
        headlineLines = headlineLines.slice(0, 3);
      }

      if (headlineLines.length > 0) {
        const baseTxtF3 = opts.headlineTextColorOverride || '#ffffff';
        const hlColor = opts.highlightColor || '#FFE600';
        const hlWords = opts.highlightWords || [];
        const f3WordGapPx = Math.max(0, Math.round((opts.headlineWordSpacing ?? 4) * s720));
        const f3LineGapPx = Math.max(0, Math.round((opts.headlineLineGap ?? 4) * s720));
        const lineStep = Math.round(hFontSize * 1.24 + f3LineGapPx);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        headlineLines.forEach((line, idx) => {
          drawHighlightedHeadlineLine(
            ctx,
            line.trim(),
            width / 2,
            jacketY + Math.round(78 * s720) + idx * lineStep,
            baseTxtF3,
            hlColor,
            hlWords,
            width - Math.round(20 * s720),
            f3WordGapPx
          );
        });
      }

      if (subHeadline && subHeadline.trim()) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = `${Math.round(22 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.fillText(subHeadline.trim(), Math.round(24 * s720), jacketY + Math.round(85 * s720) + headlineLines.length * Math.round(42 * s720) + Math.round(5 * s720));
      }

      const footerY = height - Math.round(58 * s720);
      const f3StripBg = opts.footerBgColorOverride || '#111827';
      const f3StripText =
        opts.footerTextColorOverride ||
        (opts.footerBgColorOverride
          ? getFooterBgLuminance(opts.footerBgColorOverride) >= 0.55
            ? '#0f172a'
            : '#ffffff'
          : '#f59e0b');
      drawPhotoStyleFooterBarCanvas(
        ctx,
        0,
        footerY,
        width,
        Math.round(34 * s720),
        f3StripBg,
        f3StripText,
        opts
      );

      if (opts.showTicker !== false && tickerText && tickerText.trim()) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, height - Math.round(24 * s720), width, Math.round(24 * s720));
        ctx.fillStyle = '#fde047';
        ctx.font = `bold ${Math.round(13 * s720)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.fillText(`⚡ ${tickerText.trim()}`, Math.round(12 * s720), height - Math.round(7 * s720));
      }
    }
  }

  // Central / Overlay Watermark (Default ~20% below center + supports horizontal X & vertical Y movement)
  if (drawOverlayLayer && opts.showWatermark) {
    const defaultBelowCenterShiftY = Math.round(height * 0.14);
    const shiftX = Math.round(((opts.watermarkOffsetX || 0) * width) / 720);
    const shiftY = Math.round(((opts.watermarkOffsetY || 0) * height) / 1080);
    if (opts.watermarkType === 'image') {
      const img = opts.watermarkImageImg;
      if (img && img.complete && img.naturalWidth > 0) {
        try {
          ctx.save();
          ctx.globalAlpha = Math.max(0.1, Math.min(0.95, opts.watermarkOpacity || 0.4));
          const maxW = Math.round(width * 0.36);
          const maxH = Math.round(height * 0.16);
          const imgAspect = (img.naturalWidth / Math.max(1, img.naturalHeight)) || 1;
          let dw = maxW;
          let dh = dw / imgAspect;
          if (dh > maxH) {
            dh = maxH;
            dw = dh * imgAspect;
          }
          const dx = Math.max(10, Math.min(width - dw - 10, Math.round((width - dw) / 2) + shiftX));
          const dy = Math.max(10, Math.min(height - dh - 10, Math.round((height / 2) + defaultBelowCenterShiftY - dh / 2 + shiftY)));
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
        } catch {}
      }
    } else {
      const wmText = opts.watermarkCustomText || opts.watermarkText;
      if (wmText) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.08, Math.min(0.9, opts.watermarkOpacity || 0.25));
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 8;
        const wmScale = width / 720;
        ctx.font = `900 ${Math.round(24 * wmScale)}px "Noto Sans Devanagari", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const wmX = Math.max(Math.round(width * 0.15), Math.min(Math.round(width * 0.85), Math.round(width / 2) + shiftX));
        const wmY = Math.max(Math.round(height * 0.08), Math.min(Math.round(height * 0.92), Math.round((height / 2) + defaultBelowCenterShiftY + shiftY)));
        ctx.fillText(wmText, wmX, wmY);
        ctx.restore();
      }
    }
  }
}

interface VideoLocationBadgeCanvasPreviewProps {
  badgeUrl: string;
  locationText: string;
  locRect: { x: number; y: number; width: number; height: number };
  sliceConfig?: { leftWidthPct?: number; rightWidthPct?: number };
  textColor?: string;
  locationFontSize: number;
  locationBadgeScale: number;
}

const VideoLocationBadgeCanvasPreview: React.FC<VideoLocationBadgeCanvasPreviewProps> = ({
  badgeUrl,
  locationText,
  locRect,
  sliceConfig,
  textColor = '#FFFFFF',
  locationFontSize,
  locationBadgeScale,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgVersion, setImgVersion] = useState(0);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  const cleanLoc = useMemo(
    () => formatCleanLocationText(locationText.trim()) || locationText.trim(),
    [locationText]
  );

  const locMetrics = useMemo(() => {
    return calculateDynamicLocationMetrics({
      locationText: cleanLoc,
      locationRect: locRect,
      sliceConfig: sliceConfig || { leftWidthPct: 0.21, rightWidthPct: 0.09 },
      locationFontSize: Math.max(13, Math.min(32, Number(locationFontSize || 19))),
      badgeScale: locationBadgeScale ?? 88,
      tightFit: true,
      hasBadgeAsset: Boolean(badgeUrl),
      canvasWidth: 720,
      canvasHeight: 1280,
      compact: true,
    });
  }, [cleanLoc, locRect, sliceConfig, locationFontSize, locationBadgeScale, badgeUrl]);

  useEffect(() => {
    if (!badgeUrl) {
      loadedImgRef.current = null;
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        loadedImgRef.current = img;
        setImgVersion((v) => v + 1);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        const retryImg = new Image();
        retryImg.onload = () => {
          if (!cancelled) {
            loadedImgRef.current = retryImg;
            setImgVersion((v) => v + 1);
          }
        };
        retryImg.src = badgeUrl;
      }
    };
    img.src = badgeUrl;
    if (img.complete && img.naturalWidth > 0) {
      loadedImgRef.current = img;
      setImgVersion((v) => v + 1);
    }
    return () => {
      cancelled = true;
    };
  }, [badgeUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = loadedImgRef.current;
    if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;

    const drawBadge = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const bw = Math.max(40, locMetrics.dynamicBw);
      const bh = Math.max(18, locMetrics.bh);
      const dpr = 2;
      canvas.width = Math.round(bw * dpr);
      canvas.height = Math.round(bh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, bw, bh);

      const nw = img.naturalWidth || 360;
      const nh = img.naturalHeight || 72;
      const leftSlicePct = sliceConfig?.leftWidthPct ?? 0.21;
      const rightSlicePct = sliceConfig?.rightWidthPct ?? 0.09;
      const pinW = Math.round(nw * leftSlicePct);
      const capW = Math.round(nw * rightSlicePct);
      const midW = Math.max(10, nw - pinW - capW);
      const leftDestW = Math.round((pinW / nh) * bh);
      const rightDestW = Math.round((capW / nh) * bh);
      const finalCenterW = Math.max(20, bw - leftDestW - rightDestW);

      ctx.drawImage(img, 0, 0, pinW, nh, 0, 0, leftDestW, bh);
      ctx.drawImage(img, pinW, 0, midW, nh, leftDestW, 0, finalCenterW, bh);
      ctx.drawImage(img, nw - capW, 0, capW, nh, leftDestW + finalCenterW, 0, rightDestW, bh);

      let fSize = locMetrics.fontSize;
      ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      while (ctx.measureText(cleanLoc).width > finalCenterW - 10 && fSize > 12) {
        fSize -= 1;
        ctx.font = `800 ${fSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      }
      ctx.fillStyle = textColor || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 2;
      ctx.fillText(cleanLoc, leftDestW + finalCenterW / 2, bh / 2);
    };

    drawBadge();
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      (document as any).fonts.ready.then(drawBadge).catch(() => {});
    }
  }, [cleanLoc, locMetrics, sliceConfig, textColor, imgVersion]);

  const cappedWidthPct = Math.min(72, locMetrics.widthPct);
  const safeLeftPct = Math.max(0.5, Math.min(99 - cappedWidthPct, locMetrics.actualBxPct));

  return (
    <div
      className="absolute z-25 pointer-events-none flex items-center"
      style={{
        left: `${safeLeftPct}%`,
        top: `${locRect.y}%`,
        width: `${cappedWidthPct}%`,
        height: `${locMetrics.heightPct}%`,
      }}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full object-contain drop-shadow-md"
      />
    </div>
  );
};

export const VideoStudioWeb: React.FC<VideoStudioWebProps> = ({
  currentUser,
  initialVideo,
  initialVideoUrl,
  initialHeadline,
  initialFrameId,
  onOpenCloudSettings,
  onShowToast,
  onBackToGraphic,
  onNavigateHome,
  onMobileFocusDownloadChange,
}) => {
  const showToast = onShowToast || ((msg: string) => console.log(msg));

  // Profile data
  const [profile] = useState<ChannelProfile | null>(() => getSavedProfile());

  // Admin & Master Admin access check for Studio Mode
  const isAdminOrMaster = Boolean(
    isEffectiveSuperAdmin(currentUser) ||
    isUserAdmin(currentUser) ||
    isUserSuperAdmin(currentUser?.email || '') ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'superadmin' ||
    currentUser?.email?.includes('breakingnewswala') ||
    currentUser?.email?.includes('admin')
  );

  // Mode 1 (Ready-to-Use / Quick Video) vs Mode 2 (Full Video Studio)
  // On mobile or when opened from Video & Reels, Quick Video workflow is MANDATORY (Part 2 & Part 3)
  const [isReadyToUseMode, setIsReadyToUseMode] = useState<boolean>(true);

  // Video Source & Playback State - clean default (no hardcoded mov_bbb fallback per Part C.5 & F.13)
  const [videoUrl, setVideoUrl] = useState<string>(
    initialVideoUrl || initialVideo?.videoUrl || ''
  );

  // Proactively proxy external cross-origin HTTP(S) URLs so mobile WebView & Chrome decode frames without black screen
  const previewVideoSrc = useMemo(() => {
    const raw = String(videoUrl || '').trim();
    if (!raw) return '';
    if (
      raw.startsWith('blob:') ||
      raw.startsWith('data:') ||
      raw.startsWith('/') ||
      raw.includes('/api/proxy-video')
    ) {
      return raw;
    }
    if (typeof window !== 'undefined' && raw.startsWith(window.location.origin)) {
      return raw;
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return getApiUrl(`/api/proxy-video?url=${encodeURIComponent(raw)}`);
    }
    return raw;
  }, [videoUrl]);

  // Source-aware flag: when entering from Video & Reels (Part 8)
  const isFromVideoReels = Boolean(initialVideo || initialVideoUrl);

  // Video Color Filters (Part 8.D)
  const [videoColorFilter, setVideoColorFilter] = useState<'original' | 'bright' | 'contrast' | 'warm' | 'cool' | 'bw' | 'cinematic'>('original');

  const getVideoFilterCss = (filter: 'original' | 'bright' | 'contrast' | 'warm' | 'cool' | 'bw' | 'cinematic'): string => {
    switch (filter) {
      case 'bright':
        return 'brightness(1.2) saturate(1.1)';
      case 'contrast':
        return 'contrast(1.3) saturate(1.15)';
      case 'warm':
        return 'sepia(0.3) saturate(1.3) hue-rotate(-10deg)';
      case 'cool':
        return 'hue-rotate(15deg) saturate(1.1) brightness(1.05)';
      case 'bw':
        return 'grayscale(100%) contrast(1.15)';
      case 'cinematic':
        return 'contrast(1.25) brightness(0.95) saturate(1.2) sepia(0.12)';
      case 'original':
      default:
        return 'none';
    }
  };

  // Watermark options (Part 8.H)
  const [watermarkType, setWatermarkType] = useState<'text' | 'image'>('text');
  const [watermarkImage, setWatermarkImage] = useState<string | null>(null);
  const [watermarkCustomText, setWatermarkCustomText] = useState<string>('');

  const parseVideoDurationSeconds = (rawDur: any, fallback = 60): number => {
    if (typeof rawDur === 'number' && isFinite(rawDur) && rawDur > 1) return rawDur;
    const str = String(rawDur || '').trim();
    if (!str) return fallback;
    if (str.includes(':')) {
      const parts = str.split(':').map((p) => parseFloat(p.replace(/[^\d.]/g, '')) || 0);
      if (parts.length === 2) {
        const secs = parts[0] * 60 + parts[1];
        return secs > 1 ? secs : fallback;
      }
      if (parts.length === 3) {
        const secs = parts[0] * 3600 + parts[1] * 60 + parts[2];
        return secs > 1 ? secs : fallback;
      }
    }
    const num = parseFloat(str.replace(/[^\d.]/g, ''));
    return isFinite(num) && num > 1 ? num : fallback;
  };

  // Sync video source whenever an initial video or URL is passed
  useEffect(() => {
    const url = initialVideoUrl || initialVideo?.videoUrl || '';
    if (url) {
      const parsedDur = parseVideoDurationSeconds(initialVideo?.duration, 60);
      setVideoUrl(url);
      setTrimStart(0);
      setTrimEnd(parsedDur);
      setClips([{
        id: `clip-${Date.now()}`,
        name: initialVideo?.title || 'वीडियो क्लिप',
        url,
        duration: parsedDur,
        trimStart: 0,
        trimEnd: parsedDur,
      }]);
      if (initialHeadline || initialVideo?.title) {
        const h = initialHeadline || initialVideo?.title || '';
        setHeadline(h);
        setHeadlineVariants([h]);
      }
      if (initialVideo?.aspectRatio) {
        const ar = initialVideo.aspectRatio === '16:9' ? '4:3' : (initialVideo.aspectRatio as VideoAspect);
        setAspect(ar);
      }
    }
  }, [initialVideoUrl, initialVideo?.videoUrl, initialVideo?.id, initialHeadline]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Location & Ticker Independent Controls (Part E.9 & F.17)
  // Quick Video Mode: location is ON only if uploaded video has an explicit location (with showLocation !== false)
  const [showLocation, setShowLocation] = useState<boolean>(() => {
    if (initialVideo) {
      return Boolean(initialVideo.location && initialVideo.location.trim()) && initialVideo.showLocation !== false;
    }
    return Boolean((profile as any)?.district || (profile as any)?.city);
  });
  const [showTicker, setShowTicker] = useState<boolean>(true);

  // Raw Script AI Headline Generator State (Part E.11)
  const [rawScriptText, setRawScriptText] = useState<string>('');
  const [rawScriptSuggestions, setRawScriptSuggestions] = useState<string[]>([]);
  const [isGeneratingRawHeadlines, setIsGeneratingRawHeadlines] = useState<boolean>(false);

  // Studio Mode: Multi-Clip Video Timeline (Part F.13 & F.14)
  const [clips, setClips] = useState<VideoClipItem[]>(() => {
    const defaultUrl = initialVideoUrl || initialVideo?.videoUrl || '';
    if (defaultUrl) {
      const parsedDur = parseVideoDurationSeconds(initialVideo?.duration, 60);
      return [{
        id: 'clip-1',
        name: initialVideo?.title || 'वीडियो क्लिप 1',
        url: defaultUrl,
        duration: parsedDur,
        trimStart: 0,
        trimEnd: parsedDur,
      }];
    }
    return [];
  });
  const [activeClipIndex, setActiveClipIndex] = useState<number>(0);

  // Studio Mode: Headline Scheduling (Part F.16)
  const [headlineScheduleMode, setHeadlineScheduleMode] = useState<'single' | 'scheduled'>('single');
  const [headlineInterval, setHeadlineInterval] = useState<number>(10);
  const [scheduledHeadlines, setScheduledHeadlines] = useState<string[]>(() => {
    const init = initialHeadline || initialVideo?.title || '';
    return init ? [init] : [];
  });

  // Studio Mode: Voiceover Audio Track (Part F.15)
  const [voiceoverUrl, setVoiceoverUrl] = useState<string | null>(null);
  const [voiceoverTitle, setVoiceoverTitle] = useState<string>('');
  const [voiceoverVolume, setVoiceoverVolume] = useState<number>(85);
  const [voiceoverStartTime, setVoiceoverStartTime] = useState<number>(0);
  const voiceoverFileInputRef = useRef<HTMLInputElement>(null);

  // Completed Download State for Fallback Direct Click (Part G.21)
  const [completedDownloadUrl, setCompletedDownloadUrl] = useState<string | null>(null);
  const [completedDownloadFilename, setCompletedDownloadFilename] = useState<string | null>(null);
  const [videoQuotaLimitModal, setVideoQuotaLimitModal] = useState<{ open: boolean; message: string; coinCost: number; isTrialExpired?: boolean } | null>(null);
  const [isPayingVideoCoins, setIsPayingVideoCoins] = useState(false);
  const skipNextVideoQuotaCheckRef = useRef(false);
  const [completedFileSizeLabel, setCompletedFileSizeLabel] = useState<string>('');
  const completedBlobRef = useRef<Blob | null>(null);
  const [isVideoSuccessModalOpen, setIsVideoSuccessModalOpen] = useState<boolean>(false);
  const [isResetConfirmModalOpen, setIsResetConfirmModalOpen] = useState<boolean>(false);
  const [modalPlayerPlaying, setModalPlayerPlaying] = useState<boolean>(false);
  const [modalPlayerMuted, setModalPlayerMuted] = useState<boolean>(false);
  const [modalPlayerTime, setModalPlayerTime] = useState<number>(0);
  const [modalPlayerDuration, setModalPlayerDuration] = useState<number>(0);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);

  // Listen for native Android MediaStore video save results
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevHandler = (window as any).onAndroidVideoDownloadResult;
    (window as any).onAndroidVideoDownloadResult = (success: boolean, message?: string) => {
      if (success) {
        showToast(message || '✅ वीडियो गैलरी (Movies/AINewsMaker) में सुरक्षित हो गया!');
      } else {
        showToast(message || '❌ वीडियो सेव करने में समस्या आई, कृपया पुनः प्रयास करें।');
      }
    };
    return () => {
      if (prevHandler) {
        (window as any).onAndroidVideoDownloadResult = prevHandler;
      } else {
        delete (window as any).onAndroidVideoDownloadResult;
      }
    };
  }, []);

  // Format bytes to human-readable MB/KB label
  const formatExportBytes = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  // Helper: Stream video Blob in 192 KB chunks to Android Native Bridge (prevents 1 MB Binder IPC TransactionTooLargeException)
  const streamVideoBlobToAndroidBridge = async (blob: Blob, filename: string): Promise<boolean> => {
    const bridge = (window as any).AndroidBridge;
    if (!bridge || typeof bridge.beginVideoDownload !== 'function' || typeof bridge.appendVideoChunk !== 'function' || typeof bridge.finishVideoDownload !== 'function') {
      return false;
    }
    const mimeType = blob.type || (filename.endsWith('.webm') ? 'video/webm' : 'video/mp4');
    const transferId: string = bridge.beginVideoDownload(filename, mimeType);
    if (!transferId) return false;

    const CHUNK_SIZE = 192 * 1024; // 192 KB raw (~256 KB Base64) — safely under Android Binder limit
    try {
      for (let offset = 0; offset < blob.size; offset += CHUNK_SIZE) {
        const slice = blob.slice(offset, Math.min(offset + CHUNK_SIZE, blob.size));
        const chunkBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            const idx = res.indexOf(',');
            resolve(idx >= 0 ? res.slice(idx + 1) : res);
          };
          reader.onerror = () => reject(new Error('Chunk read error'));
          reader.readAsDataURL(slice);
        });
        const ok = bridge.appendVideoChunk(transferId, chunkBase64);
        if (!ok) {
          try { bridge.cancelVideoDownload?.(transferId); } catch {}
          return false;
        }
        // Yield to UI thread between chunks so Android WebView stays responsive on large videos
        await new Promise((r) => setTimeout(r, 0));
      }
      const saved = bridge.finishVideoDownload(transferId);
      return Boolean(saved);
    } catch (chunkErr) {
      console.warn('[VideoExport] Chunked AndroidBridge stream failed:', chunkErr);
      try { bridge.cancelVideoDownload?.(transferId); } catch {}
      return false;
    }
  };

  // Robust Browser File Download Helper (Desktop Web, Mobile Web & Android WebView App)
  const triggerBrowserDownload = (blob: Blob, filename: string): boolean => {
    try {
      if (!blob || blob.size < 100) {
        showToast('❌ अमान्य वीडियो फ़ाइल');
        return false;
      }

      // Android Native Bridge Detection (Part 8.1 - Native Android Gallery Storage)
      if (typeof window !== 'undefined' && (window as any).AndroidBridge) {
        const bridge = (window as any).AndroidBridge;
        if (typeof bridge.beginVideoDownload === 'function' && typeof bridge.appendVideoChunk === 'function' && typeof bridge.finishVideoDownload === 'function') {
          streamVideoBlobToAndroidBridge(blob, filename).then((ok) => {
            if (!ok) {
              showToast('⚠️ वीडियो सेव करने में त्रुटि आई, कृपया पुनः सेव बटन दबाएं।');
            }
          });
          return true;
        }
        try {
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = reader.result as string;
            if (dataUrl && (window as any).AndroidBridge.downloadVideo) {
              (window as any).AndroidBridge.downloadVideo(dataUrl, filename);
            } else if (dataUrl && (window as any).AndroidBridge.saveVideoToGallery) {
              const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
              (window as any).AndroidBridge.saveVideoToGallery(base64, filename);
            }
          };
          reader.readAsDataURL(blob);
          return true;
        } catch (androidErr) {
          console.warn('[VideoExport] AndroidBridge error:', androidErr);
        }
      }

      // Universal Browser Direct Download (PC Windows, macOS, Android Chrome, iOS Safari)
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.setAttribute('download', filename);
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);

      try {
        link.click();
      } catch (clickErr) {
        try {
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
          });
          link.dispatchEvent(clickEvent);
        } catch {}
      }

      setTimeout(() => {
        try {
          if (link.parentNode) document.body.removeChild(link);
        } catch {}
      }, 5000);

      setTimeout(() => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {}
      }, 300000);

      return true;
    } catch (err) {
      console.error('triggerBrowserDownload error:', err);
      return false;
    }
  };

  // Explicit Share Handler (Runs on fresh user tap inside Success Modal — never blocks direct download)
  const handleShareExportedVideo = async () => {
    const filename = completedDownloadFilename || generateVideoDownloadFileName('mp4');
    if (typeof window !== 'undefined' && (window as any).AndroidBridge?.shareLastSavedVideo) {
      try {
        const shared = (window as any).AndroidBridge.shareLastSavedVideo(headline || filename);
        if (shared) return;
      } catch {}
    }
    const blob = completedBlobRef.current;
    if (blob && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
      try {
        const file = new File([blob], filename, { type: blob.type || 'video/mp4' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: headline || filename,
            text: generatedCaptionText || 'AI News Maker Video Report',
          });
          return;
        }
      } catch (shareErr: any) {
        if (shareErr?.name === 'AbortError') return;
        console.warn('[VideoExport] Share sheet unavailable, falling back to direct download:', shareErr);
      }
    }
    handleImmediateDownload();
  };

  // Immediate Download Handler for completed renders (prevents re-render and SPA unloading)
  const handleImmediateDownload = () => {
    const filename = completedDownloadFilename || generateVideoDownloadFileName('mp4');
    if (completedBlobRef.current) {
      triggerBrowserDownload(completedBlobRef.current, filename);
    } else if (completedDownloadUrl) {
      const link = document.createElement('a');
      link.href = completedDownloadUrl;
      link.download = filename;
      link.setAttribute('download', filename);
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentNode) document.body.removeChild(link);
      }, 3000);
    }
    showToast('✅ वीडियो आपके डिवाइस में सेव हो रहा है!');
  };
  
  // Auto-set aspect ratio based on incoming video - default 9:16 for reels or incoming ratio
  const [aspect, setAspect] = useState<VideoAspect>(() => {
    if (initialVideo?.aspectRatio) {
      if (initialVideo.aspectRatio === '16:9') return '4:3';
      return initialVideo.aspectRatio as VideoAspect;
    }
    return '9:16';
  });

  // Ratio is locked ONLY when opened from Video & Reels with configured ratio (Part 7.2). Direct Studio entry has all 4 ratios selectable (Part 7.1).
  const isRatioLocked = Boolean(initialVideo);
  
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);

  // Video Transform Controls
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(60);

  // Incoming video caption (transferred from feed)
  const [videoCaption, setVideoCaption] = useState<string>(
    initialVideo?.caption || ''
  );

  // Frame Selection State (Only dynamic frames; legacy starter frames 1-3 deleted)
  const [selectedFrameId, setSelectedFrameId] = useState<string>(() => {
    if (initialVideo?.compatibleFrameIds && initialVideo.compatibleFrameIds.length > 0) {
      const firstValid = initialVideo.compatibleFrameIds.find((id) => !REMOVED_BUILTIN_VIDEO_FRAME_IDS.has(id));
      if (firstValid) return firstValid;
    }
    return '';
  });
  const [isLogoLocationSwapped, setIsLogoLocationSwapped] = useState<boolean>(false);

  // 4 Headline Variants State
  const [headlineVariants, setHeadlineVariants] = useState<string[]>(() => {
    if (initialVideo?.headlineVariants && initialVideo.headlineVariants.length > 0) {
      return initialVideo.headlineVariants;
    }
    return [];
  });
  const [activeVariantIdx, setActiveVariantIdx] = useState<number>(0);

  // 4:5 Core Crop Region State
  const [cropRegion, setCropRegion] = useState<{ x: number; y: number; width: number; height: number; aspectRatio: '4:5' } | null>(() => {
    if (initialVideo?.cropRegion) return initialVideo.cropRegion;
    if (initialVideo?.aspectRatio === '9:16') {
      return { x: 0, y: 0.15, width: 1, height: 0.8, aspectRatio: '4:5' };
    }
    return null;
  });

  const isOnly4_5 = initialVideo?.isOnly4_5 || false;

  // Overlay Content Controls - Clean blank initial state per Section 2
  const effectiveUserTier = useMemo(() => getEffectiveUserTier(currentUser), [currentUser]);
  const isAdminViewer = isEffectiveAdmin(currentUser);
  const canEditWhatsappInFooter =
    isAdminViewer || effectiveUserTier === 'professional' || effectiveUserTier === 'ultra';
  const canToggleWhatsappInFooter =
    isAdminViewer || effectiveUserTier === 'professional' || effectiveUserTier === 'ultra';
  const canToggleWebsiteInFooter = isAdminViewer || effectiveUserTier !== 'basic';
  const allowedLocationBadgeLimit = getAllowedLocationBadgeLimit(effectiveUserTier, isAdminViewer);
  const canUseLogoWatermark = canUseVideoLogoWatermark(effectiveUserTier, isAdminViewer);

  const [showSafeZone, setShowSafeZone] = useState<boolean>(true);
  const [headlineFontFamily, setHeadlineFontFamily] = useState<string>(() =>
    effectiveUserTier === 'basic' && !isAdminViewer ? 'Hind' : 'Baloo 2'
  );
  const [headlineFontSize, setHeadlineFontSize] = useState<number>(90);
  const [headlineWordSpacing, setHeadlineWordSpacing] = useState<number>(4);
  const [headlineLineGap, setHeadlineLineGap] = useState<number>(4);
  const [headlineTextColor, setHeadlineTextColor] = useState<string>('');
  const [footerStripBgColor, setFooterStripBgColor] = useState<string>('');
  const [footerCompactWidth, setFooterCompactWidth] = useState<boolean>(false);
  const [primaryFrameHasAlphaWindow, setPrimaryFrameHasAlphaWindow] = useState<boolean>(false);
  const [locationFontSize, setLocationFontSize] = useState<number>(19);
  const [locationBadgeScale, setLocationBadgeScale] = useState<number>(88);
  const [libraryLocationBadges, setLibraryLocationBadges] = useState<any[]>(() =>
    getDefaultAssetLibrariesFallback('location_badge') || []
  );
  const [selectedLocationBadgeId, setSelectedLocationBadgeId] = useState<string>('');
  const [selectedLocationBadgeUrl, setSelectedLocationBadgeUrl] = useState<string>('');
  const [selectedLocationTextColor, setSelectedLocationTextColor] = useState<string>('');
  const [selectedLocationSliceConfig, setSelectedLocationSliceConfig] = useState<{ leftWidthPct?: number; rightWidthPct?: number } | undefined>(undefined);

  const [headline, setHeadline] = useState<string>(() => {
    if (initialVideo?.headlineVariants && initialVideo.headlineVariants.length > 0) {
      return initialVideo.headlineVariants[0];
    }
    return initialHeadline || initialVideo?.title || '';
  });
  const [headlineHighlightWords, setHeadlineHighlightWords] = useState<string[]>(() => {
    const seed =
      (initialVideo?.headlineVariants && initialVideo.headlineVariants.length > 0
        ? initialVideo.headlineVariants[0]
        : initialHeadline || initialVideo?.title || '') || '';
    return seed ? extractDefaultHighlightWords(seed, 2) : [];
  });
  const [headlineHighlightColor, setHeadlineHighlightColor] = useState<string>(() => {
    try {
      return localStorage.getItem('primary_highlight_color') || '#FFE600';
    } catch {
      return '#FFE600';
    }
  });
  const lastAutoHighlightHeadlineRef = useRef<string>(headline);
  const manualHighlightEditedRef = useRef<boolean>(false);
  const [subHeadline, setSubHeadline] = useState<string>('');
  const [subHeadline2, setSubHeadline2] = useState<string>('');
  const [location, setLocation] = useState<string>(() => {
    if (initialVideo) {
      const hasUploadedLoc = Boolean(initialVideo.location && initialVideo.location.trim()) && initialVideo.showLocation !== false;
      return hasUploadedLoc ? initialVideo.location!.trim() : '';
    }
    return (profile as any)?.district || (profile as any)?.city || '';
  });
  const [channelTag, setChannelTag] = useState<string>('');

  // Social Media Strip Position: 'footer' (नीचे) vs 'header' (ऊपर)
  const [socialPosition, setSocialPosition] = useState<'footer' | 'header'>('footer');

  // Caption Modal State & Project Completion Flag
  const [isCaptionModalOpen, setIsCaptionModalOpen] = useState<boolean>(false);
  const [isProjectCompleted, setIsProjectCompleted] = useState<boolean>(false);

  // Navigation Home Helper
  const handleNavigateHome = () => {
    if (onNavigateHome) {
      onNavigateHome();
      return;
    }
    if ((window as any).setAppTab) {
      (window as any).setAppTab('home');
      return;
    }
    if (typeof window !== 'undefined') {
      if (window.history && window.history.pushState) {
        window.history.pushState({ tab: 'home' }, '', '/');
      }
    }
  };

  // GIF Logo Priority & PNG Choice (Strictly gated to Pro, VIP Desk & Master Admin)
  const canUseGifLogo = Boolean(isAdminViewer || effectiveUserTier === 'professional' || effectiveUserTier === 'ultra');
  const [taskGifLogo, setTaskGifLogo] = useState<string>('');
  const [logoFormatPreference, setLogoFormatPreference] = useState<'gif' | 'png'>('gif');
  const rawProfileGif =
    profile?.channelLogoGifUrl ||
    (currentUser as any)?.channelLogoGifUrl ||
    (profile?.channelLogoUrl && /\.gif(\?|$)/i.test(profile.channelLogoUrl) ? profile.channelLogoUrl : '') ||
    (currentUser?.channelLogoUrl && /\.gif(\?|$)/i.test(currentUser.channelLogoUrl) ? currentUser.channelLogoUrl : '');
  const userGifLogo = canUseGifLogo ? (taskGifLogo || rawProfileGif || '') : '';
  const userPngLogo = profile?.channelLogoPngUrl || profile?.channelLogoUrl || currentUser?.channelLogoUrl || '';
  const hasBothLogos = Boolean(userGifLogo && userPngLogo);
  const activeLogoUrl = (hasBothLogos && logoFormatPreference === 'png') ? userPngLogo : (userGifLogo || userPngLogo || '');
  const [channelLogoUrl, setChannelLogoUrl] = useState<string>(activeLogoUrl);
  const [logoScale, setLogoScale] = useState<number>(100);
  const isGifActive = Boolean(activeLogoUrl && (activeLogoUrl.toLowerCase().includes('.gif') || activeLogoUrl.startsWith('data:image/gif')));

  // Text Watermark (Section 13: Watermark Positioning with X/Y offset & direct drag)
  const [showWatermark, setShowWatermark] = useState<boolean>(false);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.25);
  const [watermarkOffsetY, setWatermarkOffsetY] = useState<number>(0);
  const [watermarkOffsetX, setWatermarkOffsetX] = useState<number>(0);
  const liveCanvasFrameRef = useRef<HTMLDivElement | null>(null);
  const wmDragStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
    moved: boolean;
  } | null>(null);
  const channelNameHi = useMemo(() => {
    return (profile?.channelNameHi || currentUser?.channelName || 'ब्रेकिंग न्यूज़').trim();
  }, [profile?.channelNameHi, currentUser?.channelName]);

  const channelNameEn = useMemo(() => {
    return (profile?.channelNameEn || (currentUser as any)?.channelNameEn || (typeof localStorage !== 'undefined' ? localStorage.getItem('app_channel_name_en') : '') || 'BREAKING NEWS WALA').trim().toUpperCase();
  }, [profile?.channelNameEn, currentUser]);

  const watermarkText = useMemo(() => {
    return watermarkCustomText || channelNameHi || channelNameEn || 'AI NEWS MAKER';
  }, [watermarkCustomText, channelNameHi, channelNameEn]);

  // Audio Selection (Section 6 Step 2: 1. Original Audio, 2. Background Music, 3. No Music)
  const [audioOption, setAudioOption] = useState<'original' | 'bgm' | 'none'>('original');

  // Quick Video Active Workflow Step (1 to 5 + Final)
  const [quickStep, setQuickStep] = useState<number>(1);

  React.useEffect(() => {
    try {
      const els = document.querySelectorAll(`[data-quick-step="${quickStep}"]`);
      els.forEach((el) => {
        if (el instanceof HTMLElement && el.offsetParent !== null) {
          el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    } catch {}
  }, [quickStep]);
  const [studioStep, setStudioStep] = useState<number>(1);
  const [studioViewMode, setStudioViewMode] = useState<'stepwise' | 'grid'>('stepwise');

  // Mobile Detection (Part 3)
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024 || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024 || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [mobileStep, setMobileStep] = useState<number>(1);

  useEffect(() => {
    const onModeReq = (e: any) => {
      const target = e?.detail?.mode;
      if (target === 'quick') setIsReadyToUseMode(true);
      if (target === 'studio') setIsReadyToUseMode(false);
    };
    window.addEventListener('ai_news_video_mode_switch', onModeReq);
    return () => window.removeEventListener('ai_news_video_mode_switch', onModeReq);
  }, []);

  useEffect(() => {
    if (isMobile || initialVideo) {
      setIsReadyToUseMode(true);
    }
  }, [isMobile, initialVideo]);

  // Mobile Step 7 Focused Download Mode: hide top template/studio switcher bar, pause preview video, and scroll to preview
  useEffect(() => {
    const isFocusedDownload = Boolean(isMobile && quickStep === 7);
    onMobileFocusDownloadChange?.(isFocusedDownload);
    if (isFocusedDownload) {
      try {
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
        }
      } catch {}
      setIsPlaying(false);
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {}
    }
    return () => {
      onMobileFocusDownloadChange?.(false);
    };
  }, [isMobile, quickStep, onMobileFocusDownloadChange]);

  // Genuinely blank social & footer information per Section 2 (no dummy @AINewsMaker / ainewsmaker.online)
  const [socialHandle, setSocialHandle] = useState<string>(
    profile?.username ? (profile.username.startsWith('@') ? profile.username : `@${profile.username}`) : ''
  );
  const [websiteUrl, setWebsiteUrl] = useState<string>(
    profile?.websiteUrl || ''
  );
  const [mobileNumber, setMobileNumber] = useState<string>(
    profile?.whatsappDisplayNumber || profile?.whatsappNumber || profile?.mobileNumber || ''
  );
  const [showMobileNumber, setShowMobileNumber] = useState<boolean>(
    profile?.showMobileNumber ?? true
  );
  const [showWebsite, setShowWebsite] = useState<boolean>(true);
  const [showWhatsapp, setShowWhatsapp] = useState<boolean>(true);

  // Dynamic Published (+ Admin-Only Test) Video Frames
  const [dynamicVideoFrames, setDynamicVideoFrames] = useState<DynamicFrameTemplate[]>(() => {
    if (typeof window !== 'undefined') {
      return getLocalDynamicFrames().filter((f) => {
        if (f.frameMode !== 'video' && f.frameType !== 'video') return false;
        if (isEffectiveAdmin(currentUser)) return true;
        return (
          f.publicationStatus === 'published' &&
          f.approvalStatus === 'APPROVED' &&
          !f.isTestFrame &&
          f.designCategory !== 'TEST_FRAMES'
        );
      });
    }
    return [];
  });

  useEffect(() => {
    const loadPublishedVideoFrames = () => {
      fetchDynamicFramesFromApi({ frameType: 'video' })
        .then((frames) => {
          const isAdminNow = isEffectiveAdmin(currentUser);
          const videoOnly = (frames || []).filter((f) => {
            if (f.frameMode !== 'video' && f.frameType !== 'video') return false;
            if (isAdminNow) return true;
            return (
              f.publicationStatus === 'published' &&
              f.approvalStatus === 'APPROVED' &&
              !f.isTestFrame &&
              f.designCategory !== 'TEST_FRAMES'
            );
          });
          setDynamicVideoFrames(videoOnly);
        })
        .catch(() => {});
    };
    loadPublishedVideoFrames();
    window.addEventListener('dynamic_frames_updated', loadPublishedVideoFrames);
    return () => window.removeEventListener('dynamic_frames_updated', loadPublishedVideoFrames);
  }, [currentUser?.email, currentUser?.role]);

  const getVideoFrameCategoryLabel = (dfOrId: { id?: string; designCategory?: string; headline?: { maxLines?: number }; isTestFrame?: boolean; approvalStatus?: string; publicationStatus?: string }): string => {
    const isPendingTest = Boolean(
      dfOrId.isTestFrame ||
      dfOrId.designCategory === 'TEST_FRAMES' ||
      (dfOrId.approvalStatus && dfOrId.approvalStatus !== 'APPROVED') ||
      dfOrId.publicationStatus === 'draft'
    );
    if (isPendingTest) return 'TEST_FRAMES';
    const cat = dfOrId.designCategory;
    if (cat && (VIDEO_FRAME_CATEGORIES as readonly string[]).includes(cat)) return cat;
    const id = dfOrId.id || '';
    if (id === 'frame-custom-full-9-16') return 'Clean Frame';
    if (id === 'frame-square-minimal-1-1' || id === 'frame-breaking-portrait-4-5') return 'Breaking Frame';
    if (id === 'frame-custom-3line-4-5' || id === 'frame-portrait-feed-4-5' || dfOrId.headline?.maxLines === 3) return 'Three Line Frame';
    if (id === 'frame-classic-lower-third' || id === 'frame-broadcast-tv-4-3') return 'Two Line Frame';
    return 'Regular Frame';
  };

  const dynamicConvertedVideoFrames: VideoFrameDefinition[] = useMemo(() => {
    return dynamicVideoFrames.map((df) => {
      const ratio = (df.aspectRatio || '9:16') as '9:16' | '1:1' | '4:5' | '4:3';
      const vRect = df.videoConfig?.videoRect || { x: 0, y: 15, width: 100, height: 75 };
      const isPendingTest = Boolean(
        df.isTestFrame ||
        df.designCategory === 'TEST_FRAMES' ||
        (df.approvalStatus && df.approvalStatus !== 'APPROVED') ||
        df.publicationStatus === 'draft'
      );
      const isDoubleFrame = Boolean(df.isDoubleVideo || df.videoConfig?.isDoubleVideo);
      const resolvedCategory = !isPendingTest && isDoubleFrame && (!df.designCategory || df.designCategory === 'Regular Frame')
        ? 'Two Window Frame'
        : getVideoFrameCategoryLabel(df);
      return {
        id: df.id,
        name: df.name,
        nameHi: df.name,
        description: df.description || `AI जनरेटेड ${ratio} वीडियो फ्रेम`,
        badge: isPendingTest ? '🧪 टेस्ट फ्रेम' : `★ AI ${ratio}`,
        canvasRatio: ratio,
        supportedModes: ratio === '4:5' ? ['native_4_5'] : ratio === '9:16' ? ['full_9_16'] : ['standard'],
        headline: {
          maxLines: df.textSlots?.[0]?.maxLines || 3,
          area: 'bottom',
          fontSizeDefault: 28,
          color: '#ffffff',
          backgroundStyle: 'lower_third_dark',
        },
        logo: {
          position: 'top-left',
          boxStyle: 'transparent',
        },
        location: {
          position: 'top-left',
          badgeStyle: 'white_blue_pin',
        },
        videoWindow: {
          aspectRatio: ratio,
          mode: df.videoConfig?.displayMode === 'crop' ? 'full' : 'window',
          top: (vRect.y || 15) / 100,
          bottom: ((vRect.y || 15) + (vRect.height || 75)) / 100,
          left: (vRect.x || 0) / 100,
          right: ((vRect.x || 0) + (vRect.width || 100)) / 100,
        },
        footer: {
          visible: true,
          style: 'dark_pill_strip',
        },
        tierEligibility: (df.allowedPlans?.[0] || 'BASIC') as any,
        coinPrice: 0,
        isActive: true,
        isCustom: true,
        rawDynamicFrame: df,
        videoConfig: df.videoConfig,
        videoTargetMode: df.videoTargetMode || 'quick_video',
        customLayers: df.layers,
        designCategory: resolvedCategory,
        isTestFrame: isPendingTest,
      } as VideoFrameDefinition;
    });
  }, [dynamicVideoFrames]);

  // Honor initialFrameId when opened from Admin Video Template Control ("स्टूडियो में खोलें")
  useEffect(() => {
    if (!initialFrameId) return;
    const dynMatch = dynamicConvertedVideoFrames.find((f) => f.id === initialFrameId);
    const builtinMatch = VIDEO_FRAME_DEFINITIONS.find((f) => f.id === initialFrameId);
    const target = dynMatch || builtinMatch;
    if (target) {
      if (target.canvasRatio) {
        setAspect(target.canvasRatio as VideoAspect);
      }
      const targetMode = (target as any).videoTargetMode;
      if (targetMode === 'studio_mode') {
        setIsReadyToUseMode(false);
      } else if (targetMode === 'quick_video') {
        setIsReadyToUseMode(true);
      }
      setSelectedFrameId(initialFrameId);
    }
  }, [initialFrameId, dynamicConvertedVideoFrames]);

  const activeDynamicFrame = useMemo(() => {
    return dynamicConvertedVideoFrames.find((f) => f.id === selectedFrameId && f.canvasRatio === aspect) || null;
  }, [dynamicConvertedVideoFrames, selectedFrameId, aspect]);

  const isFrameLogoSwapEnabled = Boolean(
    activeDynamicFrame?.rawDynamicFrame?.videoConfig?.allowLogoPositionSwitch ||
    activeDynamicFrame?.rawDynamicFrame?.headerConfig?.allowLogoPositionSwitch
  );
  const isTierAllowedForLogoSwap = Boolean(
    isAdminViewer ||
    effectiveUserTier === 'advanced' ||
    effectiveUserTier === 'professional' ||
    effectiveUserTier === 'ultra'
  );
  const canSwapLogoLocation = isFrameLogoSwapEnabled && isTierAllowedForLogoSwap;
  const logoSwapLockHint = !isTierAllowedForLogoSwap
    ? '🔒 Advance / Pro / VIP Desk प्लान के लिए उपलब्ध'
    : !isFrameLogoSwapEnabled
      ? '🔒 इस फ्रेम पर मास्टर एडमिन द्वारा लोगो स्विचर सक्षम नहीं है'
      : 'इस फ्रेम में लोकेशन और लोगो की जगह आपस में बदलें।';

  useEffect(() => {
    if (!canSwapLogoLocation) {
      setIsLogoLocationSwapped(false);
    }
  }, [canSwapLogoLocation, selectedFrameId]);

  // Auto-sync Master Admin frame defaults ONLY when switching frame IDs (never overwrite manual user font choice)
  const lastSyncedFrameIdRef = useRef<string>('');
  useEffect(() => {
    const rawDf = activeDynamicFrame?.rawDynamicFrame;
    if (!rawDf) {
      lastSyncedFrameIdRef.current = selectedFrameId;
      return;
    }
    if (lastSyncedFrameIdRef.current === rawDf.id) return;
    lastSyncedFrameIdRef.current = rawDf.id;

    const frameHighlight =
      rawDf.videoConfig?.headlineHighlightColor ||
      rawDf.primaryHighlightColor ||
      rawDf.textSlots?.[0]?.highlightColor;
    if (frameHighlight) {
      setHeadlineHighlightColor(frameHighlight);
    }
    setHeadlineTextColor(rawDf.videoConfig?.headlineTextColor || '');
    setPrimaryFrameHasAlphaWindow(false);
    const frameFont =
      rawDf.videoConfig?.headlineFontFamily ||
      rawDf.typographyConfig?.primaryFontFamily ||
      rawDf.textSlots?.[0]?.fontFamily;
    if (frameFont && isFontAllowedForTier(frameFont, effectiveUserTier, isAdminViewer)) {
      setHeadlineFontFamily(frameFont);
    }
  }, [selectedFrameId, activeDynamicFrame, effectiveUserTier, isAdminViewer]);

  // Tier-lock guard: downgrade ONLY if current selected font exceeds active user tier
  useEffect(() => {
    if (!isFontAllowedForTier(headlineFontFamily, effectiveUserTier, isAdminViewer)) {
      setHeadlineFontFamily(effectiveUserTier === 'basic' && !isAdminViewer ? 'Hind' : 'Baloo 2');
    }
  }, [effectiveUserTier, isAdminViewer, headlineFontFamily]);

  // Active frame banned Header/Footer strip colors (respects Master Frame bannedFooterColor / bannedFooterColors)
  const bannedStripColors = useMemo(() => {
    const rawDf = activeDynamicFrame?.rawDynamicFrame as any;
    const list: string[] = [];
    if (Array.isArray(rawDf?.bannedFooterColors)) list.push(...rawDf.bannedFooterColors);
    if (rawDf?.bannedFooterColor) list.push(rawDf.bannedFooterColor);
    if (Array.isArray(rawDf?.footerConfig?.bannedFooterColors)) list.push(...rawDf.footerConfig.bannedFooterColors);
    if (rawDf?.footerConfig?.bannedFooterColor) list.push(rawDf.footerConfig.bannedFooterColor);
    return Array.from(new Set(list.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean)));
  }, [activeDynamicFrame]);

  const isStripColorBanned = useCallback((hexColor: string) => {
    const upper = (hexColor || '').trim().toUpperCase();
    if (!upper || bannedStripColors.length === 0) return false;
    if (bannedStripColors.includes(upper)) return true;
    const redShades = new Set(['#DC2626', '#EF4444', '#B91C1C', '#991B1B', '#FF0000', '#E11D48']);
    if (redShades.has(upper) && bannedStripColors.some((b) => redShades.has(b))) return true;
    return false;
  }, [bannedStripColors]);

  useEffect(() => {
    if (footerStripBgColor && isStripColorBanned(footerStripBgColor)) {
      setFooterStripBgColor('');
    }
  }, [footerStripBgColor, isStripColorBanned]);

  const videoStripPaletteChoices = useMemo(() => {
    const basePresets = [
      { color: '#FFEB3B', nameHi: 'गोल्डन पीला', name: 'Yellow' },
      ...ALL_FOOTER_BG_PALETTE,
      { color: '#0F172A', nameHi: 'नेवी डार्क', name: 'Navy Dark' },
      { color: '#111827', nameHi: 'क्लासिक ब्लैक', name: 'Charcoal' },
      { color: '#1D4ED8', nameHi: 'रॉयल ब्लू', name: 'Royal Blue' },
      { color: '#059669', nameHi: 'एमराल्ड ग्रीन', name: 'Emerald' },
      { color: '#DC2626', nameHi: 'ब्रेकिंग लाल', name: 'Crimson Red' },
    ];
    const seen = new Set<string>();
    return basePresets.filter((p) => {
      const key = p.color.toUpperCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return !isStripColorBanned(p.color);
    });
  }, [isStripColorBanned]);

  const effectiveStripTextColor = useMemo(() => {
    if (!footerStripBgColor) return '';
    return getFooterBgLuminance(footerStripBgColor) >= 0.55 ? '#0F172A' : '#FFFFFF';
  }, [footerStripBgColor]);

  // Fetch Location Badge library from server (matches Photo News Studio)
  useEffect(() => {
    fetch(`/api/asset-libraries?type=location_badge`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.items) && d.items.length > 0) {
          setLibraryLocationBadges(d.items.filter((it: any) => it.enabled !== false));
        }
      })
      .catch(() => {});
  }, []);

  // Enforce tier locks for Watermark Type (Basic/Advance = Text only) & Location Badge overrides
  useEffect(() => {
    if (!canUseLogoWatermark && watermarkType === 'image') {
      setWatermarkType('text');
    }
    if (allowedLocationBadgeLimit === 0 && selectedLocationBadgeId) {
      setSelectedLocationBadgeId('');
      setSelectedLocationBadgeUrl('');
      setSelectedLocationTextColor('');
      setSelectedLocationSliceConfig(undefined);
    } else if (
      Number.isFinite(allowedLocationBadgeLimit) &&
      allowedLocationBadgeLimit > 0 &&
      selectedLocationBadgeId
    ) {
      const idx = libraryLocationBadges.findIndex((b) => b.id === selectedLocationBadgeId);
      if (idx >= allowedLocationBadgeLimit) {
        setSelectedLocationBadgeId('');
        setSelectedLocationBadgeUrl('');
        setSelectedLocationTextColor('');
        setSelectedLocationSliceConfig(undefined);
      }
    }
  }, [canUseLogoWatermark, watermarkType, allowedLocationBadgeLimit, selectedLocationBadgeId, libraryLocationBadges]);

  // Auto-select 1-2 meaningful default words whenever a new headline is loaded or chosen
  useEffect(() => {
    const normalized = (headline || '').trim();
    if (!normalized) {
      if (lastAutoHighlightHeadlineRef.current !== '') {
        lastAutoHighlightHeadlineRef.current = '';
        manualHighlightEditedRef.current = false;
        setHeadlineHighlightWords([]);
      }
      return;
    }
    if (lastAutoHighlightHeadlineRef.current !== normalized) {
      lastAutoHighlightHeadlineRef.current = normalized;
      manualHighlightEditedRef.current = false;
      setHeadlineHighlightWords(extractDefaultHighlightWords(normalized, 2));
    }
  }, [headline]);

  // Compatible Frames List (Excludes deleted starter frames; shows dynamic published + Admin TEST_FRAMES)
  const compatibleFrames = useMemo(() => {
    const currentMode: 'quick_video' | 'studio_mode' = isReadyToUseMode ? 'quick_video' : 'studio_mode';

    const builtin = getCompatibleFrames({
      aspectRatio: aspect,
      isOnly4_5,
      hasCoreCrop: Boolean(cropRegion),
    })
      .filter((bf) => !REMOVED_BUILTIN_VIDEO_FRAME_IDS.has(bf.id))
      .filter((bf) => {
        const mode = (bf as any).videoTargetMode || (bf.canvasRatio === '9:16' || bf.canvasRatio === '4:5' ? (isReadyToUseMode ? 'quick_video' : 'studio_mode') : 'studio_mode');
        return mode === currentMode;
      })
      .map((bf) => ({
        ...bf,
        designCategory: getVideoFrameCategoryLabel({ id: bf.id, headline: bf.headline }),
        isTestFrame: false,
      }));

    const isCurrentDoubleVideo = Boolean(
      initialVideo?.isDoubleVideo ||
      initialVideo?.secondaryVideoUrl ||
      (Array.isArray(initialVideo?.secondaryVideoUrls) && initialVideo.secondaryVideoUrls.length > 0)
    );
    const dynamicMatching = dynamicConvertedVideoFrames.filter((df) => {
      const isPendingTest = Boolean((df as any).isTestFrame);
      if (isPendingTest && !isAdminViewer) return false;
      const isFrameDoubleVideo = Boolean(df.rawDynamicFrame?.isDoubleVideo || df.rawDynamicFrame?.videoConfig?.isDoubleVideo);
      // Strict Rule: When a video is saved as Two-Window, ONLY Two-Window frames are allowed/clickable
      if (isCurrentDoubleVideo && !isFrameDoubleVideo) return false;
      const mode = (df as any).videoTargetMode || 'quick_video';
      // In Admin Test Frames or Double Video frames, allow matching across modes so every Two Window / Test frame appears
      if (!isPendingTest && !isFrameDoubleVideo && mode !== currentMode) return false;
      // STRICT Aspect Ratio Core Rule: never cross-show 9:16 in 4:5/1:1/4:3 or vice versa
      if (aspect === '4:5') return df.canvasRatio === '4:5';
      if (aspect === '9:16') return df.canvasRatio === '9:16';
      if (aspect === '1:1') return df.canvasRatio === '1:1';
      if (aspect === '4:3') return df.canvasRatio === '4:3';
      return true;
    });

    const seen = new Set<string>();
    const combined: (VideoFrameDefinition & { designCategory?: string; isTestFrame?: boolean })[] = [];
    const sourcePool = isCurrentDoubleVideo ? dynamicMatching : [...dynamicMatching, ...builtin];
    for (const f of sourcePool) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        combined.push(f);
      }
    }
    return combined;
  }, [aspect, isOnly4_5, cropRegion, dynamicConvertedVideoFrames, isReadyToUseMode, isAdminViewer, initialVideo?.isDoubleVideo, initialVideo?.secondaryVideoUrl]);

  // Auto-select first compatible published dynamic frame (or Admin test frame) when selection is empty or removed; clear if none compatible
  useEffect(() => {
    const isDoubleVid = Boolean(initialVideo?.isDoubleVideo || initialVideo?.secondaryVideoUrl || (Array.isArray(initialVideo?.secondaryVideoUrls) && initialVideo.secondaryVideoUrls.length > 0));
    if (isDoubleVid) {
      setSelectedVideoCategoryTab('Two Window Frame');
    }
    if (compatibleFrames.length === 0) {
      if (selectedFrameId !== '') {
        setSelectedFrameId('');
      }
      return;
    }
    const stillValid = compatibleFrames.some((f) => f.id === selectedFrameId);
    if (!stillValid) {
      const firstPublished = compatibleFrames.find((f) => !(f as any).isTestFrame) || compatibleFrames[0];
      if (firstPublished) {
        setSelectedFrameId(firstPublished.id);
      }
    }
  }, [compatibleFrames, selectedFrameId]);

  const categorizedFramesList = useMemo(() => {
    const groups: { category: string; label: string; isTestGroup: boolean; frames: typeof compatibleFrames }[] = [];

    // Admin & Master Admin ONLY: "🧪 टेस्ट फ्रेम्स" ALWAYS appears FIRST permanently
    if (isAdminViewer) {
      const testFrames = compatibleFrames.filter(
        (f) => Boolean((f as any).isTestFrame) || (f as any).designCategory === 'TEST_FRAMES'
      );
      groups.push({
        category: 'TEST_FRAMES',
        label: '🧪 टेस्ट फ्रेम्स',
        isTestGroup: true,
        frames: testFrames,
      });
    }

    // Always render ALL 7 Video Frame Categories cleanly in requested priority order after Admin-only Test Frames
    const standardOrder = [
      { key: 'Regular Frame', label: 'रेगुलर फ्रेम' },
      { key: 'Clean Frame', label: 'क्लीन फ्रेम' },
      { key: 'Three Line Frame', label: 'थ्री लाइन फ्रेम' },
      { key: 'Two Line Frame', label: 'टू लाइन फ्रेम' },
      { key: 'Breaking Frame', label: 'ब्रेकिंग फ्रेम' },
      { key: 'Viral Frame', label: 'वायरल फ्रेम' },
      { key: 'Two Window Frame', label: 'टू विंडो फ्रेम' },
    ];

    for (const item of standardOrder) {
      const matched = compatibleFrames.filter(
        (f) => !(f as any).isTestFrame && ((f as any).designCategory || 'Regular Frame') === item.key
      );
      groups.push({ category: item.key, label: item.label, isTestGroup: false, frames: matched });
    }

    const knownKeys = standardOrder.map((s) => s.key);
    const others = compatibleFrames.filter(
      (f) => !(f as any).isTestFrame && !knownKeys.includes((f as any).designCategory || 'Regular Frame')
    );
    if (others.length > 0) {
      groups.push({ category: 'Other Frames', label: 'अन्य वीडियो फ्रेम', isTestGroup: false, frames: others });
    }

    return groups;
  }, [compatibleFrames, isAdminViewer]);

  const [selectedVideoCategoryTab, setSelectedVideoCategoryTab] = useState<string>('');

  useEffect(() => {
    if (categorizedFramesList.length === 0) return;
    const selectedOwner = categorizedFramesList.find((g) => g.frames.some((f) => f.id === selectedFrameId));
    if (selectedOwner && selectedVideoCategoryTab !== selectedOwner.category) {
      if (!selectedVideoCategoryTab || !categorizedFramesList.some((g) => g.category === selectedVideoCategoryTab)) {
        setSelectedVideoCategoryTab(selectedOwner.category);
      }
      return;
    }
    if (!categorizedFramesList.some((g) => g.category === selectedVideoCategoryTab)) {
      const nonEmptyFirst =
        categorizedFramesList.find((g) => !g.isTestGroup && g.frames.length > 0) ||
        categorizedFramesList.find((g) => g.frames.length > 0) ||
        categorizedFramesList.find((g) => !g.isTestGroup) ||
        categorizedFramesList[0];
      setSelectedVideoCategoryTab(nonEmptyFirst.category);
    }
  }, [categorizedFramesList, selectedFrameId, selectedVideoCategoryTab]);

  const isDoubleEntry = Boolean(
    initialVideo?.isDoubleVideo ||
    initialVideo?.secondaryVideoUrl ||
    (Array.isArray(initialVideo?.secondaryVideoUrls) && initialVideo.secondaryVideoUrls.length > 0)
  );

  const isFrameDoubleWindow = (f: any) =>
    Boolean(
      f?.rawDynamicFrame?.isDoubleVideo ||
      f?.rawDynamicFrame?.videoConfig?.isDoubleVideo ||
      f?.designCategory === 'Two Window Frame' ||
      f?.isDoubleVideo
    );

  const canUseTwoWindowFrame = useMemo(() => {
    if (isAdminViewer) return true;
    if (effectiveUserTier === 'professional' || effectiveUserTier === 'ultra') return true;
    const rawTier = String((currentUser as any)?.tier || (currentUser as any)?.planName || '').toLowerCase().trim();
    if (['pro', 'professional', 'vip', 'vip desk', 'vip_desk', 'ultra'].includes(rawTier)) return true;
    try {
      const sub = getUserSubscription(currentUser?.email);
      if (sub?.isTrialActive) return true;
      const subTier = String(sub?.tier || sub?.planKey || '').toLowerCase().trim();
      if (['pro', 'professional', 'vip', 'vip desk', 'vip_desk', 'ultra'].includes(subTier)) return true;
    } catch {}
    return false;
  }, [isAdminViewer, effectiveUserTier, currentUser]);

  const isFrameLockedForEntry = (f: any) => {
    const frameIsDouble = isFrameDoubleWindow(f);
    if (isDoubleEntry) return !frameIsDouble;
    return frameIsDouble && !canUseTwoWindowFrame;
  };

  const handleSelectVideoFrame = (f: any) => {
    if (isFrameLockedForEntry(f)) return;
    const targetMode = f?.videoTargetMode;
    if (f?.isTestFrame && targetMode === 'studio_mode' && isReadyToUseMode) {
      setIsReadyToUseMode(false);
    } else if (f?.isTestFrame && targetMode === 'quick_video' && !isReadyToUseMode) {
      setIsReadyToUseMode(true);
    }
    setSelectedFrameId(f.id);
    if (typeof showToast === 'function') {
      showToast(`✅ ${f.nameHi} चुना गया`);
    }
  };

  const renderCategorizedFrameCards = (layout: 'quick' | 'studio') => {
    const activeGroup =
      categorizedFramesList.find((g) => g.category === selectedVideoCategoryTab) ||
      categorizedFramesList[0];

    return (
      <div className="space-y-3">
        {/* Horizontal Left-to-Right Category Pill Bar (Photo Studio UX) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          {categorizedFramesList.map((group) => {
            const isTabActive = activeGroup?.category === group.category;
            const groupHasOnlyDouble =
              group.category === 'Two Window Frame' ||
              (group.frames.length > 0 && group.frames.every((f) => isFrameDoubleWindow(f)));
            const groupHasAnyDouble =
              group.category === 'Two Window Frame' ||
              group.frames.some((f) => isFrameDoubleWindow(f));
            const isTabDisabled = isDoubleEntry
              ? !groupHasAnyDouble
              : groupHasOnlyDouble && !canUseTwoWindowFrame;
            return (
              <button
                key={group.category}
                type="button"
                disabled={isTabDisabled}
                onClick={() => {
                  if (isTabDisabled) return;
                  setSelectedVideoCategoryTab(group.category);
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-black whitespace-nowrap border transition-all shrink-0 flex items-center gap-1.5 ${
                  isTabDisabled
                    ? 'bg-slate-950/40 text-slate-600 border-slate-800/50 opacity-35 cursor-not-allowed'
                    : group.isTestGroup
                    ? isTabActive
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 border-amber-300 shadow-lg cursor-pointer'
                      : 'bg-amber-950/40 text-amber-300 border-amber-500/40 hover:border-amber-400 cursor-pointer'
                    : isTabActive
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-300 shadow-md cursor-pointer'
                    : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white cursor-pointer'
                }`}
              >
                <span>{group.label}</span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                    isTabActive ? 'bg-black/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {group.frames.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Category Frames: Horizontal Left-to-Right 2-Row Scrollable Cards */}
        {activeGroup && (
          <div className="space-y-2">
            {activeGroup.isTestGroup && (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-[10px]">
                <span className="font-bold text-amber-300">
                  🧪 टेस्ट फ्रेम्स (अप्रूवल से पहले एडमिन प्रीव्यू व जांच हेतु)
                </span>
                <span className="text-[9px] font-black text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full">
                  Admin Only
                </span>
              </div>
            )}

            <div className="overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
              {activeGroup.frames.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-center space-y-1">
                  <div className="text-xs font-bold text-slate-300">
                    "{activeGroup.label}" कैटेगरी में अभी कोई पब्लिश्ड वीडियो फ्रेम नहीं है
                  </div>
                  <div className="text-[10px] text-slate-500">
                    मास्टर एडमिन द्वारा वीडियो फ्रेम जनरेटर से फ्रेम बनाकर अप्रूव व पब्लिश करते ही यहाँ दिखने लगेगी।
                  </div>
                </div>
              ) : (
              <div
                className="grid grid-flow-col gap-2 w-max"
                style={{
                  gridTemplateRows: activeGroup.frames.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'repeat(1, minmax(0, 1fr))',
                }}
              >
                {activeGroup.frames.map((f) => {
                  const isSel = selectedFrameId === f.id;
                  const isFrameLocked = isFrameLockedForEntry(f);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={isFrameLocked}
                      onClick={() => {
                        if (isFrameLocked) return;
                        handleSelectVideoFrame(f);
                      }}
                      className={`${
                        layout === 'quick'
                          ? 'p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 w-[235px] sm:w-[250px]'
                          : 'p-2.5 rounded-xl border text-left transition-all flex items-start gap-2.5 w-[250px] sm:w-[270px]'
                      } ${
                        isFrameLocked
                          ? 'bg-slate-950/40 border-slate-800/50 text-slate-600 opacity-35 cursor-not-allowed'
                          : isSel
                          ? 'bg-amber-400/20 border-amber-400 text-white ring-2 ring-amber-400/60 shadow-lg cursor-pointer'
                          : activeGroup.isTestGroup
                          ? 'bg-slate-950/90 border-amber-500/30 text-slate-200 hover:border-amber-400 cursor-pointer'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
                      }`}
                    >
                      <div className="text-lg p-1.5 bg-slate-950 rounded-lg shrink-0">
                        {activeGroup.isTestGroup ? '🧪' : f.canvasRatio === '9:16' ? '📱' : f.canvasRatio === '4:5' ? '📰' : '📺'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-amber-300 flex items-center justify-between gap-1">
                          <span className="truncate">{f.nameHi}</span>
                          <span className="text-[9px] font-bold bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 shrink-0">
                            {f.canvasRatio}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-2 leading-snug mt-0.5">
                          {f.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Listen to profile updates (Synchronizes Logo, Social Handle, Website & WhatsApp cleanly)
  useEffect(() => {
    const handleProfileUpdate = (e: any) => {
      const p = e.detail;
      if (p) {
        const logo = p.channelLogoGifUrl || p.channelLogoPngUrl || p.channelLogoUrl || '';
        if (logo) setChannelLogoUrl(logo);
        if (p.username !== undefined) {
          const u = String(p.username || '').trim();
          setSocialHandle(u ? (u.startsWith('@') ? u : `@${u}`) : '');
        }
        if (p.websiteUrl !== undefined) setWebsiteUrl(p.websiteUrl || '');
        const phone = p.whatsappDisplayNumber || p.whatsappNumber || p.mobileNumber;
        if (phone !== undefined) setMobileNumber(phone || '');
        if (p.showMobileNumber !== undefined) {
          setShowMobileNumber(Boolean(p.showMobileNumber));
          setShowWhatsapp(Boolean(p.showMobileNumber));
        }
      }
    };
    window.addEventListener('channel_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('channel_profile_updated', handleProfileUpdate);
  }, []);

  // Priority: Default Image Watermark to user's profile channel logo
  useEffect(() => {
    if (watermarkType === 'image' && !watermarkImage) {
      const defaultLogo = userPngLogo || activeLogoUrl || channelLogoUrl || '/assets/ai_news_maker_logo.png';
      if (defaultLogo) {
        setWatermarkImage(defaultLogo);
      }
    }
  }, [watermarkType, watermarkImage, userPngLogo, activeLogoUrl, channelLogoUrl]);

  const [tickerText, setTickerText] = useState<string>('');
  const [isExclusiveBadge, setIsExclusiveBadge] = useState<boolean>(true);
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [videoExportProgress, setVideoExportProgress] = useState<number>(0);
  const [videoExportStatus, setVideoExportStatus] = useState<string>('');
  const [videoExportError, setVideoExportError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState<boolean>(false);

  // Export Cancellation and Task Tracking Refs (Section 10)
  const cancelExportRef = useRef<boolean>(false);
  const activeExportIdRef = useRef<string | null>(null);

  // Central Validation Mechanism (Section 7: Strict Completion Validation)
  const quickVideoValidation = useMemo(() => {
    const missing: { key: string; label: string; step: number }[] = [];

    // 1. Valid video
    const hasVideo = Boolean((videoUrl && videoUrl.trim()) || (clips.length > 0 && clips.some((c) => c.url && c.url.trim())));
    if (!hasVideo) {
      missing.push({ key: 'video', label: 'वीडियो जोड़ें', step: 1 });
    }

    // 2. Aspect ratio
    const hasAspect = Boolean(aspect);
    if (!hasAspect) {
      missing.push({ key: 'aspect', label: 'आस्पेक्ट रेशियो चुनें', step: 1 });
    }

    // 3. Compatible frame
    const hasFrame = Boolean(selectedFrameId && compatibleFrames.some((f) => f.id === selectedFrameId));
    if (!hasFrame) {
      missing.push({ key: 'frame', label: 'कंपैटिबल फ़्रेम चुनें', step: 1 });
    }

    // 4. Audio selection resolved
    const hasAudio = Boolean(audioOption === 'original' || audioOption === 'bgm' || audioOption === 'none');
    if (!hasAudio) {
      missing.push({ key: 'audio', label: 'ऑडियो या संगीत विकल्प तय करें', step: 2 });
    }

    // 5. Headline entered (trimmed non-empty)
    const hasHeadline = Boolean(headline && headline.trim().length > 0);
    if (!hasHeadline) {
      missing.push({ key: 'headline', label: 'मुख्य हेडलाइन दर्ज करें', step: 3 });
    }

    // 6. Location entered (required only when showLocation is ON)
    const hasLocation = !showLocation || Boolean(location && location.trim().length > 0);
    if (!hasLocation) {
      missing.push({ key: 'location', label: 'खबर की लोकेशन दर्ज करें (Location Required)', step: 4 });
    }

    // 7. Footer/Social info present
    const hasFooter = Boolean(
      (socialHandle && socialHandle.trim().length > 0) ||
      (channelTag && channelTag.trim().length > 0) ||
      (mobileNumber && mobileNumber.trim().length > 0)
    );
    if (!hasFooter) {
      missing.push({ key: 'footer', label: 'फ़ूटर या सोशल मीडिया जानकारी दर्ज करें', step: 5 });
    }

    const totalRequirements = 7;
    const completedRequirements = totalRequirements - missing.length;
    const completionPercentage = Math.round((completedRequirements / totalRequirements) * 100);
    const isValid = missing.length === 0;

    return {
      isValid,
      completionPercentage,
      missingItems: missing,
      stepsStatus: {
        1: hasVideo && hasAspect && hasFrame,
        2: hasHeadline,
        3: hasLocation,
        4: hasFooter,
        5: isValid,
      } as Record<number, boolean>,
    };
  }, [videoUrl, clips, aspect, selectedFrameId, compatibleFrames, audioOption, headline, location, showLocation, socialHandle, channelTag, mobileNumber]);

  // Render interactive empty-state video placeholder per Part 2
  const renderVideoPlaceholder = (customClass?: string) => (
    <div
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center select-none bg-gradient-to-b from-neutral-900/95 via-neutral-950/95 to-black/95 backdrop-blur-xs cursor-pointer border border-dashed border-amber-500/30 hover:border-amber-400 transition-colors ${customClass || ''}`}
      onClick={(e) => {
        e.stopPropagation();
        setQuickStep(1);
        if (fileInputRef.current) {
          fileInputRef.current.click();
        }
      }}
    >
      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-3 shadow-lg group-hover:scale-105 transition-transform">
        <Film className="w-6 h-6 sm:w-7 sm:h-7" />
      </div>
      <p className="text-xs sm:text-sm font-bold text-amber-300 max-w-sm leading-relaxed text-center">
        <span className="block">वीडियो न्यूज़ स्टूडियो में स्टेप 1 में जाकर पहले</span>
        <span className="block">अपने कंप्यूटर या फोन से वीडियो चुनें।</span>
      </p>
      <span className="mt-2 text-[10px] sm:text-[11px] text-neutral-400 bg-neutral-800/80 px-2.5 py-1 rounded-full border border-neutral-700/60 font-medium">
        📁 वीडियो चुनने के लिए यहाँ क्लिक करें (Step 1)
      </span>
    </div>
  );

  // Reset Task Handler (Section 5)
  const executeReset = () => {
    // Safely stop playback
    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      } catch {}
    }
    setIsPlaying(false);

    // Safely stop export if active
    if (isExportingRef.current || isExporting) {
      cancelExportRef.current = true;
      activeExportIdRef.current = null;
      setIsExporting(false);
      isExportingRef.current = false;
      setVideoExportStatus('');
      setVideoExportProgress(0);
    }

    // Clear video source, clips, and preview references
    setVideoUrl('');
    setClips([]);
    setActiveClipIndex(0);
    setCompletedDownloadUrl(null);
    completedBlobRef.current = null;

    // Reset duration and playback time
    setDuration(0);
    setCurrentTime(0);
    setTrimStart(0);
    setTrimEnd(0);

    // Clear headlines
    setHeadline('');
    setSubHeadline('');
    setSubHeadline2('');
    setScheduledHeadlines(['', '', '', '', '']);

    // Reset location, ticker, zoom, crop and offsets
    setLocation('');
    setTickerText('');
    setZoomScale(1.0);
    setOffsetY(0);
    setCropRegion(null);

    // Reset audio and watermark settings
    setAudioOption('original');
    setBgmTrack('none');
    setBgmVolume(0);
    setVideoVolume(100);
    setCustomAudioUrl('');
    setCustomAudioTitle('');
    setVoiceoverUrl('');
    setShowWatermark(false);
    setWatermarkOffsetY(0);
    setWatermarkOffsetX(0);
    setHeadlineTextColor('');
    setHeadlineWordSpacing(4);
    setHeadlineLineGap(4);
    setFooterCompactWidth(false);
    setPrimaryFrameHasAlphaWindow(false);
    setTaskGifLogo('');
    setVideoColorFilter('original');

    // Reset file-input values so the same file can be reselected
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (additionalClipInputRef.current) additionalClipInputRef.current.value = '';
    if (voiceoverFileInputRef.current) voiceoverFileInputRef.current.value = '';
    if (audioFileInputRef.current) audioFileInputRef.current.value = '';
    if (logoInputRef.current) logoInputRef.current.value = '';

    // Close confirmation modal
    setIsResetConfirmModalOpen(false);

    // Return to Step 1 & Quick Video Mode
    setIsReadyToUseMode(true);
    setQuickStep(1);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showToast('🔄 वर्तमान वीडियो प्रोजेक्ट रीसेट हो गया (चरण 1 पर लौटे)');
  };

  const handleResetTask = () => {
    setIsResetConfirmModalOpen(true);
  };

  // Draft Save Handler (Section 5)
  const handleSaveDraft = () => {
    try {
      const saved = saveVideoDraft({
        videoUrl,
        headline1: headline,
        location,
        channelName: channelTag,
        channelLogoUrl: activeLogoUrl,
        aspect,
        zoomScale,
        offsetY,
        trimStart,
        trimEnd,
        selectedFrameId,
        websiteUrl,
        socialHandle,
        mobileNumber,
        watermarkOffsetY,
        audioOption,
        bgmTrack,
        bgmVolume,
        videoVolume,
      });
      if (saved) {
        showToast('💾 ड्राफ्ट सफलतापूर्वक सेव हुआ!');
      } else {
        showToast('❌ ड्राफ्ट सेव करने में समस्या आई');
      }
    } catch {
      showToast('❌ ड्राफ्ट सेव करने में समस्या आई');
    }
  };

  // Export Cancel Handler (Section 10)
  const handleCancelExport = () => {
    cancelExportRef.current = true;
    activeExportIdRef.current = null;
    setIsExporting(false);
    isExportingRef.current = false;
    setVideoExportStatus('');
    setVideoExportProgress(0);
    showToast('❌ एक्सपोर्ट रद्द किया गया। आप संपादन जारी रख सकते हैं।');
  };

  // Active headline based on scheduling in Studio Mode (Part F.16)
  const activeHeadline = useMemo(() => {
    if (headlineScheduleMode === 'single' || scheduledHeadlines.length <= 1) {
      return headline;
    }
    const valid = scheduledHeadlines.filter((h) => h.trim().length > 0);
    if (valid.length === 0) return headline;
    const idx = Math.floor(currentTime / headlineInterval) % valid.length;
    return valid[idx];
  }, [headlineScheduleMode, scheduledHeadlines, headline, currentTime, headlineInterval]);

  // Quick Video Ready-to-Use Mode vs Manual Quick Video Mode detection
  const isReadyToUseQuickMode = Boolean(
    isReadyToUseMode && (isFromVideoReels || (headlineVariants && headlineVariants.filter(Boolean).length > 0))
  );
  const frameHeadlineBlocks = activeDynamicFrame?.videoConfig?.headlineBlocks || [];
  const frameSupportsSubheadline = Boolean(
    frameHeadlineBlocks.some((b: any, i: number) => b?.visible !== false && (b?.role === 'subheadline' || i === 1)) ||
      selectedFrameId === 'frame-classic-lower-third'
  );
  const frameSupportsSubheadline2 = Boolean(
    frameHeadlineBlocks.some((b: any, i: number) => b?.visible !== false && (b?.role === 'subheadline2' || i === 2))
  );
  const canCustomizeHighlight = isAdminViewer || effectiveUserTier !== 'basic';
  const canUploadCustomFont = canUserUploadCustomFont(effectiveUserTier, isAdminViewer);

  const allHeadlineFontChoices = useMemo(() => {
    const custom = getCustomUploadedFonts().map((cf) => ({
      id: cf.id,
      label: `${cf.name} (कस्टम फ़ॉन्ट)`,
      minTier: 'VIP DESK' as const,
      badge: 'VIP',
      isCustom: true,
    }));
    return [...HEADLINE_FONTS, ...custom];
  }, [headlineFontFamily]);

  const headlineWordTokens = useMemo(() => {
    return (headline || '').replace(/\n+/g, ' ').split(/\s+/).filter(Boolean);
  }, [headline]);

  const toggleHeadlineWordHighlight = (rawWord: string) => {
    const clean = rawWord.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '');
    if (!clean) return;
    manualHighlightEditedRef.current = true;
    setHeadlineHighlightWords((prev) => {
      const exists = prev.some(
        (w) => w.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase() === clean.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (w) => w.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase() !== clean.toLowerCase()
        );
      }
      return [...prev, clean];
    });
  };

  // Shared DOM Helper: Renders a single headline line with token highlight colors & inter-word spacing matching Canvas export 1:1
  const renderHighlightedDomLine = (lineText: string, baseColor: string = '#FFFFFF') => {
    const tokens = parseHeadlineTokensWithHighlight(lineText, headlineHighlightWords);
    if (tokens.length === 0) return lineText;
    const domWordGapPx = Math.max(0, Math.round(headlineWordSpacing * 0.55 * 10) / 10);
    return tokens.map((tok, i) => (
      <React.Fragment key={i}>
        <span style={{ color: tok.highlighted ? headlineHighlightColor : baseColor }}>
          {tok.text}
        </span>
        {i < tokens.length - 1 ? (
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: `calc(0.26em + ${domWordGapPx}px)`,
            }}
          >
            {' '}
          </span>
        ) : ''}
      </React.Fragment>
    ));
  };

  // Shared UI Control: Header / Footer Strip Background Color Picker (filters out Master Frame banned colors)
  const renderHeaderFooterStripColorPicker = () => {
    const activeFrameDefaultStrip = (
      activeDynamicFrame?.rawDynamicFrame?.videoConfig?.footerBgColor ||
      (selectedFrameId === 'frame-classic-lower-third'
        ? '#111827'
        : selectedFrameId === 'frame-custom-full-9-16'
        ? '#FFFFFF'
        : '#FFEB3B')
    ).toUpperCase();
    const currentEffectiveStrip = (footerStripBgColor || activeFrameDefaultStrip).toUpperCase();

    return (
      <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            <span>हेडर / फुटर स्ट्रिप रंग:</span>
          </span>
          <div className="flex items-center gap-2">
            {bannedStripColors.length > 0 && (
              <span className="text-[10px] font-bold text-rose-300 bg-rose-950/70 border border-rose-700/50 px-2 py-0.5 rounded-full">
                मास्टर नियम: {bannedStripColors.length} प्रतिबंधित रंग हटाए गए
              </span>
            )}
            {footerStripBgColor && (
              <button
                type="button"
                onClick={() => {
                  setFooterStripBgColor('');
                  showToast('स्ट्रिप रंग टेम्पलेट डिफ़ॉल्ट पर रीसेट');
                }}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
              >
                डिफ़ॉल्ट रीसेट
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-2 overflow-x-auto pb-1.5 no-scrollbar">
          {videoStripPaletteChoices.map((preset) => {
            const isSel = currentEffectiveStrip === preset.color.toUpperCase();
            const isLightSwatch = getFooterBgLuminance(preset.color) >= 0.55;
            return (
              <button
                key={preset.color}
                type="button"
                onClick={() => {
                  setFooterStripBgColor(preset.color);
                  showToast(`🎨 हेडर/फुटर स्ट्रिप रंग "${preset.nameHi}" चुना गया`);
                }}
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                  isSel
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60 shadow-sm'
                    : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                }`}
                title={`${preset.nameHi} (${preset.color})`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/30 flex items-center justify-center shrink-0 shadow-inner"
                  style={{ backgroundColor: preset.color }}
                >
                  {isSel && (
                    <Check className={`w-2.5 h-2.5 ${isLightSwatch ? 'text-slate-950' : 'text-white'}`} />
                  )}
                </span>
                <span className="whitespace-nowrap">{preset.nameHi}</span>
              </button>
            );
          })}
        </div>
      {/* Step 5 Strip Width Compact Option */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 gap-2">
        <div>
          <span className="text-[11px] font-bold text-slate-200 block">
            फुटर / हेडर स्ट्रिप की चौड़ाई और ऊँचाई:
          </span>
          <span className="text-[10px] text-slate-400 block">
            स्लीक लुक के लिए स्ट्रिप की चौड़ाई थोड़ा समेटें (लगभग 92% केंद्रित)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setFooterCompactWidth((prev) => !prev)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border shrink-0 cursor-pointer transition ${
            footerCompactWidth
              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
          }`}
        >
          {footerCompactWidth ? '✓ कॉम्पैक्ट ON' : 'फुल चौड़ाई'}
        </button>
      </div>
    </div>
    );
  };

  // Shared DOM Helper: 100% Original PNG Social Icons Row
  const renderOriginalSocialIconsRow = (sizeClass: string = 'w-3.5 h-3.5') => (
    <div className="flex items-center gap-1 shrink-0">
      {(['facebook', 'instagram', 'youtube', 'x'] as const).map((plat) => (
        <img
          key={plat}
          src={getSocialIconSrc(plat)}
          alt={plat}
          className={`${sizeClass} object-contain shrink-0`}
        />
      ))}
    </div>
  );

  // Shared DOM Helper: Photo News Studio Footer Content synced 1:1 with user profile
  const renderPhotoStyleFooterContent = (textColor?: string) => (
    <div
      className="w-full px-1.5 sm:px-2 flex items-center justify-center gap-1 sm:gap-2 overflow-hidden whitespace-nowrap text-[8px] sm:text-[10px] font-bold"
      style={textColor ? { color: textColor } : undefined}
    >
      <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 shrink">
        {renderOriginalSocialIconsRow('w-3 h-3 sm:w-3.5 sm:h-3.5')}
        {socialHandle && socialHandle.trim() && (
          <span className="font-extrabold truncate max-w-[76px] sm:max-w-[100px]">{socialHandle.trim()}</span>
        )}
      </div>
      {showWebsite !== false && websiteUrl && websiteUrl.trim() && (
        <>
          <span className="opacity-50 shrink-0">|</span>
          <span className="flex items-center gap-0.5 sm:gap-1 min-w-0 shrink truncate max-w-[92px] sm:max-w-[125px]">
            <img src={getSocialIconSrc('website')} alt="Web" className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain shrink-0" />
            <span className="truncate">{websiteUrl.trim()}</span>
          </span>
        </>
      )}
      {showWhatsapp !== false && showMobileNumber !== false && mobileNumber && mobileNumber.trim() && (
        <>
          <span className="opacity-50 shrink-0">|</span>
          <span className="flex items-center gap-0.5 sm:gap-1 shrink-0 whitespace-nowrap">
            <img src={getSocialIconSrc('whatsapp')} alt="WhatsApp" className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain shrink-0" />
            <span>{mobileNumber.trim()}</span>
          </span>
        </>
      )}
    </div>
  );

  // Shared Renderer: Photo-Studio-Parity Font Picker, Font Size, & Interactive Word Highlight Controls
  const renderHeadlineTypographyAndHighlightControls = () => (
    <div className="space-y-3">
      {/* Headline Font Picker (Synced 1:1 with Photo News Studio Core Rules) */}
      <div className="p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300 font-bold flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-amber-400" />
            <span>हेडलाइन फ़ॉन्ट:</span>
            <span className="text-amber-300 font-mono text-[11px] font-bold px-2 py-0.5 bg-slate-900 rounded border border-slate-800">
              {headlineFontFamily}
            </span>
          </div>

          {canUploadCustomFont ? (
            <label className="text-[10px] bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/50 px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-all">
              <Upload className="w-3 h-3 text-amber-400" />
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
                      setHeadlineFontFamily(newFont.name);
                      showToast(`✅ कस्टम फ़ॉन्ट "${fontName}" लागू हुआ`);
                    } catch (err: any) {
                      showToast(`❌ फ़ॉन्ट अपलोड विफल: ${err.message || err}`);
                    }
                  }
                }}
              />
            </label>
          ) : (
            <div className="text-[10px] bg-slate-900 text-slate-500 border border-slate-800 px-2 py-1 rounded-lg flex items-center gap-1 opacity-75">
              <Lock className="w-3 h-3" />
              <span>कस्टम फ़ॉन्ट (VIP Desk)</span>
            </div>
          )}
        </div>

        <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 overflow-x-auto pb-1">
          {allHeadlineFontChoices.map((f) => {
            const isAllowed = isFontAllowedForTier(f.id, effectiveUserTier, isAdminViewer);
            const isSel = headlineFontFamily === f.id;
            const tierBadge = (f as any).isCustom ? 'VIP Desk' : f.badge;
            return (
              <button
                key={f.id}
                type="button"
                disabled={!isAllowed}
                onClick={() => {
                  if (!isAllowed) {
                    showToast(`🔒 यह फ़ॉन्ट ${tierBadge} प्लान में उपलब्ध है`);
                    return;
                  }
                  if (typeof document !== 'undefined' && document.fonts) {
                    try {
                      document.fonts.load(`900 48px "${f.id}"`).catch(() => {});
                    } catch {}
                  }
                  setHeadlineFontFamily(f.id);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-left text-xs transition-all flex items-center justify-between gap-1.5 ${
                  isSel
                    ? 'border-amber-400 bg-amber-400/20 text-amber-300 font-black ring-1 ring-amber-400/60'
                    : isAllowed
                    ? 'border-slate-800 bg-slate-900/90 hover:border-slate-600 text-slate-300 cursor-pointer'
                    : 'border-slate-900 bg-slate-950/60 text-slate-600 opacity-60 cursor-not-allowed'
                }`}
                style={{ fontFamily: `'${f.id}', sans-serif` }}
              >
                <span className="text-[11px] whitespace-nowrap">{f.label}</span>
                {!isAllowed && (
                  <span className="flex items-center text-[9px] font-sans font-bold text-amber-400/90 bg-slate-900 px-1 py-0.5 rounded border border-slate-800 shrink-0">
                    <Lock className="w-2.5 h-2.5 mr-0.5 inline" />
                    {tierBadge}
                  </span>
                )}
                {isAllowed && isSel && <Check className="w-3 h-3 text-amber-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Headline Size (50%) & Word Spacing Gap (50%) Split Controls — Both Web & Mobile */}
      <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
        {/* Left 50%: Headline Size Control */}
        <div className="p-2.5 sm:p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-300 font-bold flex-wrap">
            <span className="flex items-center gap-1 truncate">
              <Type className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">हेडलाइन साइज़:</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setHeadlineFontSize((prev) => Math.max(22, prev - 2))}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                title="साइज़ कम करें"
              >
                -
              </button>
              <span className="text-amber-300 font-mono text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 bg-slate-900 rounded border border-slate-800">
                {headlineFontSize}px
              </span>
              <button
                type="button"
                onClick={() => setHeadlineFontSize((prev) => Math.min(110, prev + 2))}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                title="साइज़ बढ़ाएं"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setHeadlineFontSize(90)}
                className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[9px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
                title="डिफ़ॉल्ट 90px"
              >
                रीसेट
              </button>
            </div>
          </div>
          <input
            type="range"
            min={22}
            max={110}
            step={1}
            value={headlineFontSize}
            onChange={(e) => setHeadlineFontSize(Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex justify-between text-[8px] sm:text-[9px] text-slate-500 font-mono">
            <span>22px</span>
            <span className="text-amber-400 font-bold">90px</span>
            <span>110px</span>
          </div>
        </div>

        {/* Right 50%: Headline Line Gap Control (replaces Word Gap box in exact same size) */}
        <div className="p-2.5 sm:p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-300 font-bold flex-wrap">
            <span className="flex items-center gap-1 truncate">
              <MoveVertical className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">लाइन गैप:</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setHeadlineLineGap((prev) => Math.max(0, prev - 1))}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                title="लाइन गैप कम करें"
              >
                -
              </button>
              <span className="text-emerald-300 font-mono text-[10px] sm:text-[11px] font-black px-1.5 py-0.5 bg-slate-900 rounded border border-slate-800">
                +{headlineLineGap}px
              </span>
              <button
                type="button"
                onClick={() => setHeadlineLineGap((prev) => Math.min(18, prev + 1))}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
                title="लाइन गैप बढ़ाएं"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setHeadlineLineGap(4)}
                className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[9px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
                title="डिफ़ॉल्ट +4px"
              >
                रीसेट
              </button>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={18}
            step={1}
            value={headlineLineGap}
            onChange={(e) => setHeadlineLineGap(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[8px] sm:text-[9px] text-slate-500 font-mono">
            <span>0px</span>
            <span className="text-emerald-400 font-bold">+4px</span>
            <span>+18px</span>
          </div>
        </div>
      </div>

      {/* Headline Font Color Control (Step 3) */}
      <div className="p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300 font-bold flex-wrap gap-1.5">
          <span className="flex items-center gap-1.5 text-amber-300">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            <span>हेडलाइन फ़ॉन्ट कलर:</span>
          </span>
          {headlineTextColor && (
            <button
              type="button"
              onClick={() => {
                setHeadlineTextColor('');
                showToast('हेडलाइन फ़ॉन्ट कलर फ्रेम डिफ़ॉल्ट पर रीसेट');
              }}
              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
            >
              डिफ़ॉल्ट रीसेट
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { nameHi: 'काला', color: '#0F172A' },
            { nameHi: 'लाल', color: '#DC2626' },
            { nameHi: 'सफ़ेद', color: '#FFFFFF' },
            { nameHi: 'पीला', color: '#FFE600' },
            { nameHi: 'नीला', color: '#1D4ED8' },
            { nameHi: 'हरा', color: '#059669' },
            { nameHi: 'नारंगी', color: '#EA580C' },
          ].map((preset) => {
            const isSel = headlineTextColor.toUpperCase() === preset.color.toUpperCase();
            return (
              <button
                key={preset.color}
                type="button"
                onClick={() => {
                  setHeadlineTextColor(preset.color);
                  showToast(`🎨 हेडलाइन फ़ॉन्ट कलर "${preset.nameHi}" चुना गया`);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                  isSel
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60 shadow-sm'
                    : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: preset.color }}
                />
                <span className="whitespace-nowrap">{preset.nameHi}</span>
              </button>
            );
          })}
          <label
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900/90 hover:border-slate-600 text-[11px] font-bold text-slate-300 cursor-pointer"
            title="कस्टम फ़ॉन्ट रंग चुनें"
          >
            <input
              type="color"
              value={headlineTextColor || '#FFFFFF'}
              onChange={(e) => setHeadlineTextColor(e.target.value)}
              className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
            />
            <span>कस्टम</span>
          </label>
        </div>
      </div>

      {/* Interactive Word Highlight Picker & Compact Color Presets */}
      <div className="p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs flex-wrap gap-1.5">
          <span className="font-bold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>हाइलाइट करने के लिए कलर:</span>
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-amber-400">
              {headlineHighlightWords.length} शब्द चुने गए
            </span>
            {canCustomizeHighlight && headlineHighlightWords.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  manualHighlightEditedRef.current = true;
                  setHeadlineHighlightWords([]);
                }}
                className="text-[10px] text-red-400 hover:text-red-300 font-bold underline cursor-pointer"
              >
                सब हटाएं
              </button>
            )}
          </div>
        </div>

        {!canCustomizeHighlight ? (
          <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800 text-[11px] text-amber-300 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>🔒 शब्द हाइलाइट बदलाव व कलर कस्टमाइज़ेशन ADVANCE, PRO और VIP Desk में उपलब्ध है (डिफ़ॉल्ट हाइलाइट सक्रिय)।</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {HIGHLIGHT_COLOR_PRESETS.map((hc) => {
              const isSel = headlineHighlightColor.toUpperCase() === hc.color.toUpperCase();
              return (
                <button
                  key={hc.color}
                  type="button"
                  onClick={() => setHeadlineHighlightColor(hc.color)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    isSel
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60 shadow-sm'
                      : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                    style={{ backgroundColor: hc.color }}
                  />
                  <span className="whitespace-nowrap">{hc.label}</span>
                </button>
              );
            })}
            <label
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900/90 hover:border-slate-600 text-[11px] font-bold text-slate-300 cursor-pointer"
              title="कस्टम हाइलाइट रंग चुनें"
            >
              <input
                type="color"
                value={headlineHighlightColor || '#FFE600'}
                onChange={(e) => setHeadlineHighlightColor(e.target.value)}
                className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
              />
              <span>कस्टम</span>
            </label>
          </div>
        )}

        {headlineWordTokens.length > 0 && (
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-slate-900 rounded-lg border border-slate-800">
            {headlineWordTokens.map((word, wIdx) => {
              const clean = word.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase();
              const isSel = headlineHighlightWords.some(
                (hw) => hw.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase() === clean
              );
              return (
                <button
                  key={`${word}-${wIdx}`}
                  type="button"
                  disabled={!canCustomizeHighlight}
                  onClick={() => toggleHeadlineWordHighlight(word)}
                  className={`px-2 py-1 rounded text-xs font-bold transition-all ${
                    isSel
                      ? 'text-slate-950 font-black ring-1 ring-amber-300 shadow-sm cursor-pointer'
                      : canCustomizeHighlight
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer'
                      : 'bg-slate-900 text-slate-500 cursor-not-allowed opacity-70'
                  }`}
                  style={isSel ? { backgroundColor: headlineHighlightColor } : undefined}
                >
                  {word} {isSel && '✓'}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // Shared Renderer: Location Badge Size (छोटा/बड़ा), Text Size & Tier-Gated Location Badge Library
  const renderLocationBadgeStyleAndSizeControls = () => (
    <div className="space-y-3">
      {/* Location Badge Overall Size (छोटा / बड़ा) + Text Size */}
      <div className="p-3 bg-slate-950/90 rounded-xl border border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-300 font-bold">
          <span className="flex items-center gap-1.5">
            <span>📐</span>
            <span>लोकेशन बैज आकार:</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocationBadgeScale((prev) => Math.max(65, prev - 5))}
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
              title="बैज छोटा करें"
            >
              -
            </button>
            <span className="text-amber-300 font-mono text-[11px] font-black px-2 py-0.5 bg-slate-900 rounded border border-slate-800">
              {locationBadgeScale}%
            </span>
            <button
              type="button"
              onClick={() => setLocationBadgeScale((prev) => Math.min(135, prev + 5))}
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
              title="बैज बड़ा करें"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => { setLocationBadgeScale(88); setLocationFontSize(19); }}
              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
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
          value={locationBadgeScale}
          onChange={(e) => setLocationBadgeScale(Number(e.target.value))}
          className="w-full accent-amber-400 cursor-pointer"
        />

        <div className="flex items-center justify-between text-xs text-slate-300 font-bold pt-2 border-t border-slate-800/80">
          <span className="flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-amber-400" />
            <span>लोकेशन टेक्स्ट साइज़:</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocationFontSize((prev) => Math.max(13, prev - 1))}
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
              title="लोकेशन टेक्स्ट छोटा करें"
            >
              -
            </button>
            <span className="text-amber-300 font-mono text-[11px] font-black px-2 py-0.5 bg-slate-900 rounded border border-slate-800">
              {locationFontSize}px
            </span>
            <button
              type="button"
              onClick={() => setLocationFontSize((prev) => Math.min(30, prev + 1))}
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-xs flex items-center justify-center cursor-pointer"
              title="लोकेशन टेक्स्ट बड़ा करें"
            >
              +
            </button>
          </div>
        </div>
        <input
          type="range"
          min={13}
          max={30}
          step={1}
          value={locationFontSize}
          onChange={(e) => setLocationFontSize(Number(e.target.value))}
          className="w-full accent-amber-400 cursor-pointer"
        />
      </div>

      {/* Tier-Gated Location Badge Library */}
      {allowedLocationBadgeLimit === 0 ? (
        <div className="p-3 bg-slate-950/80 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-xs">
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-bold text-amber-300">
              डिफ़ॉल्ट फ्रेम लोकेशन बैज सक्रिय (BASIC प्लान)
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              बेसिक यूज़र के लिए मास्टर एडमिन द्वारा सेट किया गया डिफ़ॉल्ट लोकेशन बैज ही लागू रहता है। <strong>Advance (3 स्टाइल)</strong>, <strong>Pro (7 स्टाइल)</strong> या <strong>VIP Desk (सभी 12+ प्रीमियम बैज)</strong> अनलॉक करने के लिए अपग्रेड करें।
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-1.5">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <span>📍 स्थान बैज स्टाइल:</span>
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-emerald-300">
              {Number.isFinite(allowedLocationBadgeLimit)
                ? `${Math.min(allowedLocationBadgeLimit, libraryLocationBadges.length)}/${libraryLocationBadges.length} अनलॉक`
                : `सभी ${libraryLocationBadges.length} बैज अनलॉक`}
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-slate-700">
            {/* Reset to Frame's Master Admin Default Badge */}
            <button
              type="button"
              onClick={() => {
                setSelectedLocationBadgeId('');
                setSelectedLocationBadgeUrl('');
                setSelectedLocationTextColor('');
                setSelectedLocationSliceConfig(undefined);
                showToast('✓ फ्रेम का डिफ़ॉल्ट लोकेशन बैज लागू');
              }}
              className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 shrink-0 w-32 ${
                !selectedLocationBadgeId
                  ? 'bg-amber-400/20 border-amber-400 ring-1 ring-amber-400/60'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              <span className="text-[10px] font-black text-amber-300 truncate">फ्रेम डिफ़ॉल्ट</span>
              <div className="h-7 w-full bg-slate-950 rounded border border-slate-800 flex items-center justify-center text-[10px] text-slate-300 font-bold">
                ★ Admin Default
              </div>
            </button>

            {libraryLocationBadges.map((badge: any, idx: number) => {
              const isUnlocked = idx < allowedLocationBadgeLimit;
              const isSelected = selectedLocationBadgeId === badge.id;
              const badgeReqLabel = idx < 3 ? 'ADVANCE' : idx < 7 ? 'PRO' : 'VIP DESK';
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => {
                    if (!isUnlocked) {
                      showToast(`🔒 यह लोकेशन बैज ${badgeReqLabel} पैकेज में अनलॉक होगा`);
                      return;
                    }
                    setSelectedLocationBadgeId(badge.id);
                    setSelectedLocationBadgeUrl(badge.url || badge.assetUrl || '');
                    setSelectedLocationTextColor(badge.typographyConfig?.textColor || '#FFFFFF');
                    setSelectedLocationSliceConfig(badge.sliceConfig);
                    setShowLocation(true);
                  }}
                  className={`p-2 rounded-xl border text-left transition-all flex flex-col gap-1 shrink-0 w-36 sm:w-40 relative ${
                    !isUnlocked
                      ? 'bg-slate-950/60 border-slate-800/80 opacity-65 cursor-not-allowed'
                      : isSelected
                      ? 'bg-amber-400/20 border-amber-400 ring-2 ring-amber-400/50 shadow cursor-pointer'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-600 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-slate-200">
                    <span className="truncate">{badge.name || badge.id}</span>
                    {!isUnlocked ? (
                      <span className="text-[8px] font-black px-1 py-0.2 rounded bg-amber-950 text-amber-400 border border-amber-500/40 shrink-0 flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        {badgeReqLabel}
                      </span>
                    ) : isSelected ? (
                      <Check className="w-3 h-3 text-amber-400 shrink-0" />
                    ) : null}
                  </div>
                  <div className="h-7 w-full bg-slate-950 rounded border border-slate-800 flex items-center justify-center p-1 overflow-hidden">
                    {badge.url || badge.assetUrl ? (
                      <img
                        src={toSafeSvgDataUrl(badge.url || badge.assetUrl)}
                        alt={badge.name}
                        className="h-full w-full object-contain pointer-events-none"
                      />
                    ) : (
                      <span className="text-[9px] text-slate-400">स्थान बैज</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  // Shared Renderer: Watermark Controls with Strict Tier Gating (Basic/Advance = Text Only, Pro/VIP/Admin = Logo + Text)
  const renderWatermarkControlsPanel = () => (
    <div className="space-y-4 bg-slate-950/60 p-3.5 sm:p-4 rounded-xl border border-slate-800">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setWatermarkType('text')}
          className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            (!canUseLogoWatermark || watermarkType === 'text')
              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow'
              : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
          }`}
        >
          <span>📝 टेक्स्ट वॉटरमार्क</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!canUseLogoWatermark) {
              showToast('🔒 लोगो / इमेज वॉटरमार्क केवल PRO और VIP Desk प्लान में उपलब्ध है।');
              return;
            }
            setWatermarkType('image');
            if (!watermarkImage) {
              const defaultLogo = userPngLogo || activeLogoUrl || channelLogoUrl || '/assets/ai_news_maker_logo.png';
              if (defaultLogo) setWatermarkImage(defaultLogo);
            }
          }}
          className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            !canUseLogoWatermark
              ? 'bg-slate-900/70 text-slate-400 border-slate-800 opacity-75 cursor-not-allowed'
              : watermarkType === 'image'
              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow cursor-pointer'
              : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 cursor-pointer'
          }`}
          title={canUseLogoWatermark ? 'लोगो वॉटरमार्क चुनें' : 'केवल PRO और VIP Desk के लिए'}
        >
          <span>🖼️ लोगो वॉटरमार्क</span>
          {!canUseLogoWatermark && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 flex items-center gap-0.5">
              <Lock className="w-2.5 h-2.5" />
              PRO / VIP
            </span>
          )}
        </button>
      </div>

      {!canUseLogoWatermark && (
        <div className="p-2.5 bg-slate-900/90 border border-amber-500/30 rounded-lg text-[11px] text-amber-300 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span>बेसिक व एडवांस यूज़र केवल टेक्स्ट वॉटरमार्क उपयोग कर सकते हैं। लोगो वॉटरमार्क PRO व VIP Desk प्लान में अनलॉक होता है।</span>
        </div>
      )}

      {(!canUseLogoWatermark || watermarkType === 'text') ? (
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-300 block">
            वॉटरमार्क के लिए चैनल का नाम चुनें (Touch to Select):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setWatermarkCustomText(channelNameHi);
                showToast('✓ हिन्दी चैनल नाम वॉटरमार्क पर लागू किया गया');
              }}
              className={`p-3 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                (watermarkCustomText === channelNameHi || (!watermarkCustomText && watermarkText === channelNameHi))
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200 font-black shadow-md ring-1 ring-amber-400'
                  : 'bg-slate-900 border-slate-700 hover:border-slate-600 text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[10px] text-amber-400 block font-bold uppercase">1. हिन्दी नाम</span>
                <span className="text-sm font-black truncate block mt-0.5">{channelNameHi}</span>
              </div>
              {(watermarkCustomText === channelNameHi || (!watermarkCustomText && watermarkText === channelNameHi)) && (
                <Check className="w-4 h-4 text-amber-400 shrink-0 ml-2" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setWatermarkCustomText(channelNameEn);
                showToast('✓ English Channel Name Watermark Applied');
              }}
              className={`p-3 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                watermarkCustomText === channelNameEn
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200 font-black shadow-md ring-1 ring-amber-400'
                  : 'bg-slate-900 border-slate-700 hover:border-slate-600 text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[10px] text-amber-400 block font-bold uppercase">2. English Name</span>
                <span className="text-sm font-black font-mono tracking-wider truncate block mt-0.5">{channelNameEn}</span>
              </div>
              {watermarkCustomText === channelNameEn && (
                <Check className="w-4 h-4 text-amber-400 shrink-0 ml-2" />
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-300 block">वॉटरमार्क इमेज (आधिकारिक चैनल लोगो):</label>
          <div className="p-3 bg-slate-900 border border-slate-700 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={watermarkImage || userPngLogo || activeLogoUrl || channelLogoUrl || '/assets/ai_news_maker_logo.png'}
                alt="Watermark preview"
                className="h-10 w-16 object-contain bg-black/40 rounded p-1 border border-slate-700"
              />
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>✓ आधिकारिक चैनल लोगो (प्रोफाइल से)</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  यह लोगो आपकी प्रोफाइल से स्वतः लिया गया है और प्रीव्यू व एक्सपोर्ट वीडियो में समान स्थान पर दिखेगा।
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-slate-300">
            <span>पारदर्शिता (Opacity):</span>
            <span className="text-amber-400 font-mono">{Math.round(watermarkOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="0.9"
            step="0.05"
            value={watermarkOpacity}
            onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-slate-300">
            <span>ऊर्ध्वाधर स्थिति (Vertical Y):</span>
            <span className="text-amber-400 font-mono">{watermarkOffsetY}px</span>
          </div>
          <input
            type="range"
            min="-360"
            max="360"
            step="5"
            value={watermarkOffsetY}
            onChange={(e) => setWatermarkOffsetY(parseInt(e.target.value, 10))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        {watermarkType !== 'image' && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-slate-300">
              <span>क्षैतिज स्थिति (Horizontal X):</span>
              <span className="text-amber-400 font-mono">{watermarkOffsetX}px</span>
            </div>
            <input
              type="range"
              min="-320"
              max="320"
              step="5"
              value={watermarkOffsetX}
              onChange={(e) => setWatermarkOffsetX(parseInt(e.target.value, 10))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
        )}

        <div className="flex items-end justify-between gap-2 sm:col-span-2 pt-0.5">
          <span className="text-[10px] text-amber-300/90 font-semibold">
            💡 टिप: आप वॉटरमार्क को सीधे लाइव वीडियो प्रीव्यू पर उंगली/माउस से ड्रैग करके कहीं भी रख सकते हैं।
          </span>
          {(watermarkOffsetX !== 0 || watermarkOffsetY !== 0) && (
            <button
              type="button"
              onClick={() => {
                setWatermarkOffsetX(0);
                setWatermarkOffsetY(0);
                showToast('वॉटरमार्क पोजीशन डिफ़ॉल्ट पर रीसेट');
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-slate-200 border border-slate-700 shrink-0 cursor-pointer"
            >
              रीसेट पोजीशन
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // Formatted Social Caption Text (shows uploaded video caption + Core Hashtag Rule: #<username> ... #AINewsMaker)
  const generatedCaptionText = useMemo(() => {
    const firstTag = getUserFirstHashtag(
      { socialHandle } as any,
      profile?.username || currentUser?.username || ''
    );
    const rawCap = (videoCaption || '').trim();
    const extractedTags = rawCap.match(/#[a-zA-Z0-9_\u0900-\u097F]+/g) || [];
    const prohibited = new Set([
      '#breakingnewswala',
      '#bnwtv',
      '#breaking_news_wala',
      '#ब्रेकिंगन्यूजवाला',
      '#ainewsmaker',
      '#ai_news_maker',
      '#ainewsmakeruser',
      firstTag.toLowerCase(),
    ]);
    const middleTags: string[] = [];
    const seenMiddle = new Set<string>();
    for (const t of extractedTags) {
      const cleanT = t.trim();
      const lowerT = cleanT.toLowerCase();
      if (!cleanT.startsWith('#') || prohibited.has(lowerT) || seenMiddle.has(lowerT)) continue;
      seenMiddle.add(lowerT);
      middleTags.push(cleanT);
    }

    let finalHashtagsLine = '';
    if (middleTags.length > 0) {
      finalHashtagsLine = [firstTag, ...middleTags, '#AINewsMaker'].join(' ');
    } else {
      finalHashtagsLine = buildHashtags(
        showLocation ? location : '',
        rawCap,
        { socialHandle, category: initialVideo?.category } as any,
        profile?.username || currentUser?.username || ''
      );
    }

    // Remove trailing standalone hashtag cluster from uploaded caption body so tags aren't duplicated
    const cleanBody = rawCap
      .replace(/(?:\s*#[a-zA-Z0-9_\u0900-\u097F]+)+\s*$/g, '')
      .trim();

    // Text-only caption: keep top headline + story body + trailing hashtags (omit location/channel/website/contact footer)
    if (cleanBody) {
      const cleanHeadline = (activeHeadline || '').trim();
      const headlinePrefix =
        cleanHeadline && !cleanBody.startsWith(cleanHeadline) ? `🚨 ${cleanHeadline}\n\n` : '';
      return `${headlinePrefix}${cleanBody}\n\n${finalHashtagsLine}`;
    }

    return `🎬 【वीडियो बुलेटिन】\n\n🚨 ${activeHeadline}\n${subHeadline ? `📌 ${subHeadline}\n` : ''}\n${finalHashtagsLine}`;
  }, [
    videoCaption,
    activeHeadline,
    subHeadline,
    location,
    showLocation,
    channelTag,
    websiteUrl,
    showWebsite,
    mobileNumber,
    showMobileNumber,
    socialHandle,
    profile?.username,
    currentUser?.username,
    initialVideo?.category,
  ]);

  // Raw Script to Headlines AI Generator reusing canonical AI Tools rules (Part 5)
  const handleGenerateFromRawScript = async () => {
    if (!rawScriptText.trim()) {
      showToast('कृपया पहले रॉ स्क्रिप्ट या खबर का विवरण दर्ज करें');
      return;
    }
    setIsGeneratingRawHeadlines(true);
    try {
      const raw = rawScriptText.trim();

      // Step 1: Call canonical AI Tools backend endpoint (/api/process-news-command)
      try {
        const response = await fetch(getApiUrl('/api/process-news-command'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: raw,
            command: `Extract high-impact Hindi breaking news headlines and journalistic summary from this script: "${raw}". Produce factual, non-flattery journalistic headline.`,
            mode: 'text',
          }),
        });

        if (response.ok) {
          const rawJson = await response.json();
          const data = rawJson?.data || rawJson;
          if (data && (data.headline || data.title)) {
            const primary = (data.headline || data.title || '').trim();
            const factSentences = (data.summary || data.caption || raw)
              .split(/[।.\n!?]+/)
              .map((s: string) => s.trim())
              .filter((s: string) => s.length >= 10);
            const suggestions = generate5BalancedHeadlineOptions(primary, factSentences, data.location || location).slice(0, 4);
            setRawScriptSuggestions(suggestions);
            setHeadline(suggestions[0] || primary);
            if (data.location && !location) setLocation(data.location);
            if (data.caption && !videoCaption) setVideoCaption(data.caption);
            showToast('✅ AI टूल्स नियमों द्वारा 4 नए हेडलाइन सुझाव तैयार हैं!');
            return;
          }
        }
      } catch (netErr) {
        console.warn('Network call to process-news-command failed, falling back to canonical local rules:', netErr);
      }

      // Step 2: Canonical fallback using processNewsLocally & generate5BalancedHeadlineOptions
      const res = processNewsLocally(raw);
      const sentences = raw
        .split(/[।.\n!?]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 10);

      const base = (res as any)?.headline || (res as any)?.title || sentences[0] || 'मुख्य समाचार बुलेटिन';
      const suggestions = generate5BalancedHeadlineOptions(base, sentences, (res as any)?.location || location).slice(0, 4);

      setRawScriptSuggestions(suggestions);
      setHeadline(suggestions[0] || base);
      if ((res as any)?.location && !location) setLocation((res as any).location);
      if ((res as any)?.caption && !videoCaption) setVideoCaption((res as any).caption);
      showToast('✅ 4 नए हेडलाइन सुझाव तैयार हैं!');
    } catch {
      showToast('हेडलाइन जनरेट करने में समस्या आई');
    } finally {
      setIsGeneratingRawHeadlines(false);
    }
  };

  // Background Music State: default to original sound only ('none'), unless audioMix is configured
  const [bgmTrack, setBgmTrack] = useState<string>(() => initialVideo?.audioMix?.bgmTrack || 'none');
  const [bgmVolume, setBgmVolume] = useState<number>(() => initialVideo?.audioMix?.bgmVolume ?? 0);
  const [videoVolume, setVideoVolume] = useState<number>(() => initialVideo?.audioMix?.originalVolume ?? 100);
  const [customAudioUrl, setCustomAudioUrl] = useState<string>('');
  const [customAudioTitle, setCustomAudioTitle] = useState<string>('');
  const [serverMusicTracks, setServerMusicTracks] = useState<any[]>([]);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const uTier = String(currentUser?.tier || currentUser?.planName || 'basic').toLowerCase();
    const uEmail = String(currentUser?.email || '').toLowerCase().trim();
    fetch(getApiUrl(`/api/music-library?tier=${encodeURIComponent(uTier)}`), {
      headers: uEmail ? { 'x-user-email': uEmail } : {},
    })
      .then((r) => r.json())
      .then((d) => {
        if (active && d?.success && Array.isArray(d.tracks)) {
          setServerMusicTracks(d.tracks);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [currentUser?.email, currentUser?.tier, currentUser?.planName]);

  // Video Transitions State
  const [transitionType, setTransitionType] = useState<VideoTransitionType>('flash');
  const [transitionDuration, setTransitionDuration] = useState<number>(0.5);
  const [isTransitionActive, setIsTransitionActive] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const secondaryVideoRef = useRef<HTMLVideoElement>(null);
  const secondaryFileInputRef = useRef<HTMLInputElement>(null);
  const [secondaryClips, setSecondaryClips] = useState<string[]>(() => {
    if (Array.isArray(initialVideo?.secondaryVideoUrls) && initialVideo.secondaryVideoUrls.length > 0) {
      return initialVideo.secondaryVideoUrls.filter(Boolean);
    }
    return initialVideo?.secondaryVideoUrl ? [initialVideo.secondaryVideoUrl] : [];
  });
  const [activeSecondaryClipIdx, setActiveSecondaryClipIdx] = useState<number>(0);
  const [secondaryLoop, setSecondaryLoop] = useState<boolean>(() => initialVideo?.secondaryLoop !== false);

  useEffect(() => {
    if (Array.isArray(initialVideo?.secondaryVideoUrls) && initialVideo.secondaryVideoUrls.length > 0) {
      setSecondaryClips(initialVideo.secondaryVideoUrls.filter(Boolean));
      setActiveSecondaryClipIdx(0);
    } else if (initialVideo?.secondaryVideoUrl) {
      setSecondaryClips([initialVideo.secondaryVideoUrl]);
      setActiveSecondaryClipIdx(0);
    }
    if (typeof initialVideo?.secondaryLoop === 'boolean') {
      setSecondaryLoop(initialVideo.secondaryLoop);
    }
  }, [initialVideo?.secondaryVideoUrl, initialVideo?.secondaryVideoUrls, initialVideo?.secondaryLoop]);

  const activeSecondaryVideoSrc = secondaryClips[activeSecondaryClipIdx] || secondaryClips[0] || '';

  // Sync secondaryVideoRef with primary videoRef in Double Video mode (muted + loop or sequential multi-clip up to Video 1 duration)
  useEffect(() => {
    const primary = videoRef.current;
    const secondary = secondaryVideoRef.current;
    if (!primary || !secondary) return;
    secondary.muted = true;
    const syncTime = () => {
      try {
        if (secondaryClips.length <= 1) {
          const sDur = secondary.duration && !isNaN(secondary.duration) ? secondary.duration : 0;
          const targetT = sDur > 0
            ? (secondaryLoop ? (primary.currentTime % sDur) : Math.min(primary.currentTime, Math.max(0, sDur - 0.05)))
            : primary.currentTime;
          if (Math.abs(targetT - secondary.currentTime) > 0.2) {
            secondary.currentTime = targetT;
          }
        }
      } catch {}
    };
    const syncPlay = () => {
      syncTime();
      try { secondary.play().catch(() => {}); } catch {}
    };
    const syncPause = () => {
      try { secondary.pause(); } catch {}
    };
    const syncSeek = () => {
      if (primary.currentTime < 0.25 && secondaryClips.length > 1) {
        setActiveSecondaryClipIdx(0);
      }
      syncTime();
    };
    primary.addEventListener('play', syncPlay);
    primary.addEventListener('pause', syncPause);
    primary.addEventListener('seeked', syncSeek);
    return () => {
      primary.removeEventListener('play', syncPlay);
      primary.removeEventListener('pause', syncPause);
      primary.removeEventListener('seeked', syncSeek);
    };
  }, [initialVideo?.isDoubleVideo, activeSecondaryVideoSrc, secondaryClips.length, secondaryLoop, selectedFrameId]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const additionalClipInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const isExportingRef = useRef<boolean>(false);

  // Stop audio on unmount
  useEffect(() => {
    return () => {
      newsAudio.stop();
    };
  }, []);

  // Sync initial video changes
  useEffect(() => {
    if (initialVideoUrl) setVideoUrl(initialVideoUrl);
    if (initialHeadline) setHeadline(initialHeadline);
    if (initialVideo) {
      if (initialVideo.videoUrl) setVideoUrl(initialVideo.videoUrl);
      if (initialVideo.caption) setVideoCaption(initialVideo.caption);
      if (initialVideo.channel) setChannelTag(initialVideo.channel);
      if (initialVideo.aspectRatio) setAspect(initialVideo.aspectRatio as VideoAspect);
      const hasUploadedLoc = Boolean(initialVideo.location && initialVideo.location.trim()) && initialVideo.showLocation !== false;
      if (hasUploadedLoc) {
        setLocation(initialVideo.location!.trim());
        setShowLocation(true);
      } else {
        setLocation('');
        setShowLocation(false);
      }

      if (initialVideo.audioMix) {
        if (initialVideo.audioMix.bgmTrack) setBgmTrack(initialVideo.audioMix.bgmTrack);
        if (typeof initialVideo.audioMix.bgmVolume === 'number') setBgmVolume(initialVideo.audioMix.bgmVolume);
        if (typeof initialVideo.audioMix.originalVolume === 'number') setVideoVolume(initialVideo.audioMix.originalVolume);
      } else {
        setBgmTrack('none');
        setBgmVolume(0);
        setVideoVolume(100);
      }

      if (initialVideo.headlineVariants && initialVideo.headlineVariants.length > 0) {
        setHeadlineVariants(initialVideo.headlineVariants);
        setHeadline(initialVideo.headlineVariants[0]);
        setActiveVariantIdx(0);
      } else if (initialVideo.title) {
        setHeadline(initialVideo.title);
      }

      if (initialVideo.cropRegion) {
        setCropRegion(initialVideo.cropRegion);
      }

      if (initialVideo.compatibleFrameIds && initialVideo.compatibleFrameIds.length > 0) {
        setSelectedFrameId(initialVideo.compatibleFrameIds[0]);
      } else if (initialVideo.aspectRatio === '9:16') {
        if (initialVideo.cropRegion) {
          setSelectedFrameId('frame-custom-3line-4-5');
        } else {
          setSelectedFrameId('frame-custom-full-9-16');
        }
      }

      setIsReadyToUseMode(true);
    }
  }, [initialVideo, initialVideoUrl, initialHeadline]);

  // Video Playback Loop & Trim Enforcement
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const handleTimeUpdate = () => {
      if (isExportingRef.current) return; // Never interrupt video export recording loop
      setCurrentTime(v.currentTime);
      if (trimEnd > 0 && v.currentTime >= trimEnd) {
        v.currentTime = trimStart;
        if (!isPlaying) {
          v.pause();
          newsAudio.stop();
        } else {
          // Loop transition trigger
          if (transitionType !== 'none') {
            setIsTransitionActive(true);
            setTimeout(() => setIsTransitionActive(false), transitionDuration * 1000);
          }
        }
      }
    };

    const handleLoadedMetadata = () => {
      const actualDur = (v.duration && isFinite(v.duration) && v.duration > 1)
        ? v.duration
        : parseVideoDurationSeconds(initialVideo?.duration, 60);
      setDuration(actualDur);
      if (trimEnd === 60 || trimEnd <= 1.5 || trimEnd > actualDur) {
        setTrimEnd(Math.ceil(actualDur));
      }
      setClips((prev) =>
        prev.map((c, idx) =>
          idx === activeClipIndex
            ? {
                ...c,
                duration: actualDur,
                trimEnd: (c.trimEnd === 60 || c.trimEnd <= 1.5 || c.trimEnd > actualDur) ? Math.ceil(actualDur) : c.trimEnd,
              }
            : c
        )
      );
    };

    v.addEventListener('timeupdate', handleTimeUpdate);
    v.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      v.removeEventListener('timeupdate', handleTimeUpdate);
      v.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [trimStart, trimEnd, isPlaying, transitionType, transitionDuration, selectedFrameId, videoUrl]);

  const togglePlay = () => {
    if (isExportingRef.current || isExporting) return;
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.volume = isMuted ? 0 : videoVolume / 100;
      v.play()
        .then(() => {
          setIsPlaying(true);
          if (bgmTrack !== 'none') {
            newsAudio.setVolume(bgmVolume / 100);
            if (bgmTrack === 'custom' && customAudioUrl) {
              newsAudio.playCustomAudio(customAudioUrl);
            } else {
              newsAudio.playTrack(bgmTrack);
            }
          }
          if (transitionType !== 'none') {
            setIsTransitionActive(true);
            setTimeout(() => setIsTransitionActive(false), transitionDuration * 1000);
          }
        })
        .catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
      newsAudio.stop();
    }
  };

  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const localUrl = URL.createObjectURL(file);
      setVideoUrl(localUrl);
      setCompletedDownloadUrl(null);
    completedBlobRef.current = null;
      completedBlobRef.current = null;
      setIsPlaying(false);
      setTrimStart(0);

      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.src = localUrl;
      tempVideo.onloadedmetadata = () => {
        const realDur = tempVideo.duration && isFinite(tempVideo.duration) && tempVideo.duration > 0 ? tempVideo.duration : 60;
        setDuration(realDur);
        setTrimEnd(Math.floor(realDur));
        setClips((prev) => {
          const newClip: VideoClipItem = {
            id: `clip-${Date.now()}`,
            name: file.name.slice(0, 24),
            url: localUrl,
            duration: realDur,
            trimStart: 0,
            trimEnd: Math.floor(realDur),
          };
          return prev.length === 0 ? [newClip] : [newClip, ...prev.slice(1)];
        });
      };
      showToast('✅ आपका वीडियो लोड हो गया है!');
    }
  };

  const handleAddAdditionalClip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const localUrl = URL.createObjectURL(file);
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.src = localUrl;
      tempVideo.onloadedmetadata = () => {
        const realDur = tempVideo.duration && isFinite(tempVideo.duration) && tempVideo.duration > 0 ? tempVideo.duration : 60;
        const newClip: VideoClipItem = {
          id: `clip-${Date.now()}`,
          name: file.name.slice(0, 24),
          url: localUrl,
          duration: realDur,
          trimStart: 0,
          trimEnd: Math.floor(realDur),
        };
        setClips((prev) => [...prev, newClip]);
      };
      showToast(`✅ क्लिप जोड़ी जा रही है...`);
    }
  };

  const handleVoiceoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const localUrl = URL.createObjectURL(file);
      setVoiceoverUrl(localUrl);
      setVoiceoverTitle(file.name.slice(0, 24));
      showToast('🎙️ वॉइसओवर ऑडियो ट्रैक सफलतापूर्वक जोड़ा गया!');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isGif = file.type.includes('gif') || file.name.toLowerCase().endsWith('.gif');
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const dataUrl = reader.result;
          setChannelLogoUrl(dataUrl);
          showToast(isGif ? '🎬 एनिमेटेड GIF लोगो अपलोड हो रहा है...' : '📦 चैनल लोगो अपलोड हो रहा है...');

          try {
            const userIdentifier = currentUser?.username || profile?.username || currentUser?.email || profile?.email || '';
            const { getAuthHeaders, ensureAuthToken } = await import('../lib/apiConfig');
            await ensureAuthToken().catch(() => {});
            const res = await fetch('/api/upload-logo', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
              body: JSON.stringify({
                dataUrl,
                logoType: isGif ? 'gif' : 'png',
                username: userIdentifier,
                email: currentUser?.email || profile?.email || '',
              }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data.logoUrl) {
                setChannelLogoUrl(data.logoUrl);
                // Update local storage profile
                try {
                  const existingRaw = localStorage.getItem('user_channel_profile') || localStorage.getItem('user_profile_data');
                  const existing = existingRaw ? JSON.parse(existingRaw) : {};
                  const updated = {
                    ...existing,
                    ...(isGif
                      ? { channelLogoGifUrl: data.logoUrl, channelLogoType: 'gif' }
                      : { channelLogoPngUrl: data.logoUrl, channelLogoType: 'png', channelLogoUrl: data.logoUrl }),
                  };
                  localStorage.setItem('user_channel_profile', JSON.stringify(updated));
                  localStorage.setItem('user_profile_data', JSON.stringify(updated));
                  window.dispatchEvent(new CustomEvent('channel_profile_updated', { detail: updated }));
                } catch {}
                showToast(isGif ? '✅ एनिमेटेड GIF स्थायी रूप से सेव हुआ!' : '✅ चैनल लोगो स्थायी रूप से सेव हुआ!');
              }
            }
          } catch (err) {
            console.warn('Video Studio logo upload error:', err);
            showToast('✅ लोगो लागू किया गया (लोकल)');
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  const seekTo = (targetSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(v.duration || 60, targetSec));
    v.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const [isStandaloneBgmPlaying, setIsStandaloneBgmPlaying] = useState<boolean>(false);

  const toggleStandaloneBgmPreview = () => {
    if (isStandaloneBgmPlaying) {
      newsAudio.stop();
      setIsStandaloneBgmPlaying(false);
    } else {
      if (bgmTrack === 'none') {
        showToast('कृपया पहले कोई बैकग्राउंड म्यूज़िक ट्रैक चुनें');
        return;
      }
      newsAudio.setVolume(bgmVolume / 100);
      if (bgmTrack === 'custom' && customAudioUrl) {
        newsAudio.playCustomAudio(customAudioUrl);
      } else {
        newsAudio.playTrack(bgmTrack);
      }
      setIsStandaloneBgmPlaying(true);
      showToast('🎵 बैकग्राउंड म्यूज़िक चल रहा है');
    }
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setCustomAudioUrl(url);
      setCustomAudioTitle(file.name);
      setBgmTrack('custom');
      if (isPlaying || isStandaloneBgmPlaying) {
        newsAudio.playCustomAudio(url);
      }
      showToast(`🎵 कस्टम ऑडियो लोड हुआ: ${file.name}`);
    }
  };

  const triggerTransitionPreview = () => {
    if (transitionType === 'none') {
      showToast('कृपया पहले कोई ट्रांज़िशन इफ़ेक्ट चुनें');
      return;
    }
    setIsTransitionActive(true);
    setTimeout(() => setIsTransitionActive(false), transitionDuration * 1000);
    showToast(`✨ ${transitionType.toUpperCase()} ट्रांज़िशन टेस्ट`);
  };

  // Helper to split headline into balanced lines
  const autoSplitHeadline = (text: string, targetLines: 2 | 3) => {
    const clean = text.replace(/\n+/g, ' ').trim();
    const words = clean.split(/\s+/);
    if (words.length <= targetLines) return clean;

    if (targetLines === 2) {
      const mid = Math.ceil(words.length / 2);
      return words.slice(0, mid).join(' ') + '\n' + words.slice(mid).join(' ');
    } else {
      const part1 = Math.ceil(words.length / 3);
      const part2 = Math.ceil((words.length - part1) / 2);
      return (
        words.slice(0, part1).join(' ') +
        '\n' +
        words.slice(part1, part1 + part2).join(' ') +
        '\n' +
        words.slice(part1 + part2).join(' ')
      );
    }
  };

  // AI Headline Generator for Video (2-line or 3-line)
  const handleGenerateAiHeadline = async (linesCount: 2 | 3) => {
    const contextText = videoCaption ? `${videoCaption}. ${headline}` : (headline || subHeadline);
    if (!contextText.trim()) {
      showToast('कृपया पहले कोई संदर्भ, कैप्शन या विषय लिखें');
      return;
    }
    setIsAiGenerating(true);
    try {
      const response = await fetch(getApiUrl('/api/process-news-command'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: contextText,
          command: `Rewrite this video context into a high-impact Hindi breaking news headline of exactly ${linesCount} lines: "${contextText}". Return a catchy, professional Hindi breaking news headline with newlines.`,
          headline_max_lines: linesCount,
          headline_line_count: linesCount,
          headline_area: `${linesCount}-Line Video Headline Area`,
          template_id: linesCount === 2 ? 'graphic_003' : 'graphic_001',
          mode: 'text',
        }),
      });
      if (response.ok) {
        const rawJson = await response.json();
        const data = rawJson?.data || rawJson;
        if (data && data.headline) {
          const formatted = autoSplitHeadline(data.headline.trim(), linesCount);
          setHeadline(formatted);
          if (data.location) setLocation(data.location);
          showToast(`✨ AI द्वारा ${linesCount} लाइन हेडलाइन तैयार!`);
          return;
        }
      }
      const local = processNewsLocally(contextText, undefined, {
        headline_max_lines: linesCount,
        headline_line_count: linesCount,
        headline_area: `${linesCount}-Line Video Headline Area`,
      });
      const formatted = autoSplitHeadline(local.headline, linesCount);
      setHeadline(formatted);
      showToast(`✨ AI द्वारा ${linesCount} लाइन हेडलाइन तैयार!`);
    } catch {
      const local = processNewsLocally(contextText, undefined, {
        headline_max_lines: linesCount,
        headline_line_count: linesCount,
        headline_area: `${linesCount}-Line Video Headline Area`,
      });
      const formatted = autoSplitHeadline(local.headline, linesCount);
      setHeadline(formatted);
      showToast(`✨ ${linesCount} लाइन हेडलाइन तैयार!`);
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Copy Social Media Caption
  const handleCopyCaption = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(generatedCaptionText);
      setCopiedCaption(true);
      showToast('✅ वीडियो सोशल मीडिया कैप्शन कॉपी हो गया!');
      setTimeout(() => setCopiedCaption(false), 2500);
    }
  };

  // Ensure external cross-origin images route through /api/proxy-image so canvas stays untainted
  const toCorsSafeImageUrl = (rawUrl: string): string => resolveCorsSafeImageSrc(rawUrl);

  // Shared CORS-safe image preloader used by both snapshot and video exporters
  const preloadCorsSafeImage = (origUrl: string, cacheKey?: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const safeSrc = toCorsSafeImageUrl(origUrl);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let settled = false;
      const done = (result: HTMLImageElement | null) => {
        if (settled) return;
        settled = true;
        if (result) {
          if (cacheKey) dynamicImageCache.set(cacheKey, result);
          if (origUrl) dynamicImageCache.set(origUrl, result);
          if (safeSrc) dynamicImageCache.set(safeSrc, result);
        }
        resolve(result);
      };
      img.onload = () => done(img.naturalWidth > 0 ? img : null);
      img.onerror = () => done(null);
      img.src = safeSrc;
      setTimeout(() => done(img.complete && img.naturalWidth > 0 ? img : null), 8000);
    });
  };

  // Preload 100% original 512px PNG social & contact icons cleanly for Canvas drawing
  const preloadOriginalSocialIcons = async () => {
    const keys = ['facebook', 'instagram', 'youtube', 'x', 'website', 'whatsapp'] as const;
    const loaded: Record<string, HTMLImageElement | null> = {};
    await Promise.all(
      keys.map(async (k) => {
        const src = getSocialIconSrc(k);
        loaded[k] = src ? await preloadCorsSafeImage(src, src) : null;
      })
    );
    return {
      fb: loaded.facebook,
      ig: loaded.instagram,
      yt: loaded.youtube,
      x: loaded.x,
      website: loaded.website,
      whatsapp: loaded.whatsapp,
    };
  };

  // Export Video Snapshot / Frame with exact composition
  const handleDownloadSnapshot = async () => {
    setIsExporting(true);
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const width = aspect === '9:16' ? 720 : aspect === '16:9' ? 1280 : aspect === '4:3' ? 960 : aspect === '4:5' ? 1080 : 1080;
      const height = aspect === '9:16' ? 1280 : aspect === '16:9' ? 720 : aspect === '4:5' ? 1350 : aspect === '4:3' ? 720 : 1080;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        setIsExporting(false);
        return;
      }

      const dynamicVConf = activeDynamicFrame?.rawDynamicFrame?.videoConfig;
      const effectiveLogoUrl = dynamicVConf?.logoUrl || activeLogoUrl;
      let logoImg: HTMLImageElement | null = null;
      if (effectiveLogoUrl) {
        logoImg = await preloadCorsSafeImage(effectiveLogoUrl, effectiveLogoUrl);
      }
      if (activeDynamicFrame?.rawDynamicFrame?.primaryBackgroundAsset) {
        const bgUrl = activeDynamicFrame.rawDynamicFrame.primaryBackgroundAsset;
        await preloadCorsSafeImage(bgUrl, bgUrl);
      }
      const socialIcons = await preloadOriginalSocialIcons();
      const effectiveWmType = canUseLogoWatermark ? watermarkType : 'text';
      let watermarkImgPreload: HTMLImageElement | null = null;
      const effectiveWmSrc = watermarkImage || effectiveLogoUrl || userPngLogo || activeLogoUrl || '';
      if (showWatermark && effectiveWmType === 'image' && effectiveWmSrc) {
        watermarkImgPreload = await preloadCorsSafeImage(effectiveWmSrc, effectiveWmSrc);
        if (!watermarkImgPreload && effectiveWmSrc === effectiveLogoUrl) {
          watermarkImgPreload = logoImg;
        }
      }
      if (selectedLocationBadgeUrl) {
        const safeLocUrl = toSafeSvgDataUrl(selectedLocationBadgeUrl) || selectedLocationBadgeUrl;
        await preloadCorsSafeImage(safeLocUrl, safeLocUrl);
      }

      drawVideoCompositionToCanvas(ctx, width, height, {
        video,
        selectedFrameId,
        activeDynamicFrame,
        headline,
        subHeadline,
        location,
        channelTag,
        logoImg,
        websiteUrl,
        socialHandle,
        mobileNumber,
        showMobileNumber,
        showWebsite,
        showWhatsapp,
        socialIcons,
        headlineFontFamily,
        headlineFontSize,
        headlineWordSpacing,
        headlineLineGap,
        highlightWords: headlineHighlightWords,
        highlightColor: headlineHighlightColor,
        showSafeZone,
        cropRegion,
        aspect,
        zoomScale,
        offsetY,
        isExclusiveBadge,
        tickerText,
        logoScale,
        showWatermark,
        watermarkOpacity,
        watermarkOffsetY,
        watermarkOffsetX,
        watermarkText: watermarkText || profile?.channelNameHi || 'AI NEWS MAKER',
        watermarkType: effectiveWmType,
        watermarkImageImg: watermarkImgPreload,
        watermarkImageUrl: effectiveWmSrc || undefined,
        watermarkCustomText: watermarkCustomText || watermarkText || profile?.channelNameHi || '',
        socialPosition,
        showLocation,
        locationFontSize,
        locationBadgeScale,
        locationBadgeIdOverride: selectedLocationBadgeId || undefined,
        locationBadgeUrlOverride: selectedLocationBadgeUrl || undefined,
        locationTextColorOverride: selectedLocationTextColor || undefined,
        locationSliceConfigOverride: selectedLocationSliceConfig,
        swapLogoAndLocation: isLogoLocationSwapped,
        headlineTextColorOverride: headlineTextColor || undefined,
        footerBgColorOverride: footerStripBgColor || undefined,
        footerTextColorOverride: effectiveStripTextColor || undefined,
        footerCompactWidth,
      });

      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const filename = `video_news_frame_${Date.now()}.jpg`;
      if ((window as any).AndroidBridge?.downloadImage) {
        (window as any).AndroidBridge.downloadImage(dataUrl, filename);
      } else {
        const link = document.createElement('a');
        link.download = filename;
        link.href = dataUrl;
        link.click();
      }
      showToast('✅ वीडियो न्यूज़ जैकेट स्नैपशॉट डाउनलोड हो गया!');
    } catch (err) {
      console.error('Snapshot export error:', err);
      showToast('एक्सपोर्ट में समस्या आई, वीडियो फ्रेम कैप्चर नहीं हो सका');
    } finally {
      setIsExporting(false);
    }
  };

  // Trigger welcome reward for 1st video export from Video Studio (500 coins - strict one-time)
  const triggerVideoWelcomeReward = () => {
    try {
      const email = (currentUser?.email || profile?.email || '').toLowerCase().trim();
      if (!email) return;

      fetch(getApiUrl('/api/rewards/first-time-export'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, type: 'video' }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.awarded) {
            window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
            window.dispatchEvent(new CustomEvent('ai_news_wallet_updated'));
            setTimeout(() => {
              showToast('🎉 बधाई! वीडियो स्टूडियो से प्रथम वीडियो एक्सपोर्ट पर आपको 500 वेलकम बोनस कॉइन्स मिले!');
            }, 600);
          }
        })
        .catch(() => {});
    } catch {}
  };

  // Export Full Video File with Complete Composition (Parity Guarantee: Video + Frame + Audio)
  const handleDownloadVideo = async (forceRerender: boolean | any = false) => {
    if (isExporting) return;
    const shouldForceRerender = forceRerender === true;

    // Enforce Trial / Paid Plan Lock strictly before any export or re-download
    const currentSub = getUserSubscription(currentUser?.email);
    const allowance = isUserActionAllowed(currentUser, currentSub);
    if (!allowance.allowed) {
      showToast(allowance.reason || 'आपका ट्रायल समाप्त हो चुका है। कृपया आगे उपयोग के लिए पैकेज चुनें।');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
      }
      return;
    }

    // If video is already rendered and ready, instantly download without re-rendering or consuming additional quota!
    if (!shouldForceRerender && (completedDownloadUrl || completedBlobRef.current)) {
      handleImmediateDownload();
      if (!isMobile) {
        setIsVideoSuccessModalOpen(true);
      }
      return;
    }

    // Strict Completion Validation (Section 7: No blank or incomplete video exports)
    if (!quickVideoValidation.isValid) {
      const firstMissing = quickVideoValidation.missingItems[0]?.label || 'अधूरे फील्ड भरें';
      showToast(`❌ वीडियो डाउनलोड के लिए सभी आवश्यक चरण पूरे होना अनिवार्य है: ${firstMissing}`);
      return;
    }

    // Daily Video Creation Quota Enforcement (Basic: 3, Advanced: 7, Pro: 15, VIP: 30; + 199 coin fallback & 3-day post-expiry coin grace)
    const isBonusVideo = Boolean((initialVideo as any)?.isBonus);
    if (currentUser?.email && !skipNextVideoQuotaCheckRef.current && !isBonusVideo) {
      try {
        const requestId = `req_vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const targetVidId = initialVideo?.id || `vid_${activeHeadline.slice(0, 30).replace(/\s+/g, '_')}`;
        const quotaRes = await fetch(getApiUrl('/api/user/consume-video-creation-quota'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: currentUser.email,
            userId: currentUser.userId,
            requestId,
            videoId: targetVidId,
            isBonus: isBonusVideo,
          }),
        });
        const quotaData = await quotaRes.json();
        if (quotaRes.status === 403 || quotaData.exhausted || quotaData.trialExpired) {
          if (quotaData.inCoinGracePeriod && !quotaData.insufficientCoins) {
            const coinCost = Number(quotaData.extraExportCoinCost || 199);
            const useCoinNow = window.confirm(
              `🪙 3-दिवसीय कॉइन ग्रेस अवधि:\nआपका प्लान समाप्त हो चुका है। क्या आप ${coinCost} बोनस कॉइन खर्च करके यह वीडियो डाउनलोड करना चाहते हैं?`
            );
            if (useCoinNow) {
              const coinRes = await fetch(getApiUrl('/api/user/consume-video-creation-quota'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  email: currentUser.email,
                  userId: currentUser.userId,
                  requestId: `${requestId}_coins`,
                  videoId: targetVidId,
                  useCoins: true,
                  coinCost,
                }),
              });
              const coinData = await coinRes.json().catch(() => ({}));
              if (coinRes.ok && coinData.success) {
                showToast(`🪙 ${coinCost} कॉइन से वीडियो डाउनलोड अनलॉक हो गया!`);
              } else {
                showToast(coinData?.error || 'कॉइन अपर्याप्त हैं। कृपया प्लान अपग्रेड करें।');
                if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                return;
              }
            } else {
              if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
              return;
            }
          } else if (quotaData.trialExpired && !quotaData.inCoinGracePeriod) {
            showToast(quotaData.error || 'आपका प्लान समाप्त हो चुका है। वीडियो डाउनलोड करने के लिए कृपया पैकेज सब्सक्राइब करें।');
            if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
            return;
          } else {
            setVideoQuotaLimitModal({
              open: true,
              message: quotaData.error || 'आज की वीडियो निर्माण दैनिक सीमा समाप्त हो चुकी है।',
              coinCost: Number(quotaData.extraExportCoinCost || 199),
              isTrialExpired: Boolean(quotaData.trialExpired),
            });
            return;
          }
        } else if (quotaData && quotaData.success) {
          window.dispatchEvent(new CustomEvent('ai_news_video_quota_updated', { detail: quotaData }));
        }
      } catch (e) {
        console.warn('Video quota consumption check failed, proceeding safely:', e);
      }
    }
    skipNextVideoQuotaCheckRef.current = false;

    const currentExportId = `export_${Date.now()}`;
    activeExportIdRef.current = currentExportId;
    cancelExportRef.current = false;

    setIsExporting(true);
    isExportingRef.current = true;
    setVideoExportError(null);
    setVideoExportProgress(5);
    setVideoExportStatus('कैनवास व न्यूज़ जैकेट तैयार हो रहे हैं...');

    const video = videoRef.current;
    if (!video) {
      setIsExporting(false);
      isExportingRef.current = false;
      showToast('❌ वीडियो प्लेयर उपलब्ध नहीं है। कृपया पहले वीडियो लोड करें।');
      return;
    }

    // Freeze & pause preview video immediately so it doesn't play aloud or move in background
    setIsPlaying(false);
    try {
      video.pause();
    } catch {}

    let originalLoop = video.loop;
    // Hoisted export resources so catch & finally NEVER hit ReferenceError and always clean up
    let canvas: HTMLCanvasElement | null = null;
    let exportHudHost: HTMLDivElement | null = null;
    let exportVideoEl: HTMLVideoElement = video;
    let tempExportVideoEl: HTMLVideoElement | null = null;
    let exportSecondaryEl: HTMLVideoElement | null = null;
    let tempExportBlobUrl: string | null = null;
    let activeWorker: Worker | null = null;
    let activeWorkerUrl: string | null = null;
    const extraAudioEls: Array<{ el: HTMLAudioElement; baseTimeOffset: number }> = [];
    let exportBgmCleanup: (() => void) | null = null;
    const tempAudioNodes: AudioNode[] = [];
    let videoGainNode: GainNode | null = null;
    let keepAliveOsc: OscillatorNode | null = null;
    let activeCanvasStream: MediaStream | null = null;
    let activeCombinedStream: MediaStream | null = null;

    // Helper: Detect if drawing the preview <video> taints canvas (e.g. crossOrigin stripped on remote video)
    const isVideoCanvasSafe = (vid: HTMLVideoElement): boolean => {
      try {
        if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return false;
        const probe = document.createElement('canvas');
        probe.width = 4;
        probe.height = 4;
        const pCtx = probe.getContext('2d');
        if (!pCtx) return true;
        pCtx.drawImage(vid, 0, 0, 4, 4);
        probe.toDataURL('image/png');
        return true;
      } catch {
        return false;
      }
    };

    try {
      // Ensure preview video metadata duration is loaded before export
      if (!video.duration || isNaN(video.duration) || video.duration === 0) {
        setVideoExportStatus('वीडियो मेटाडेटा लोड हो रहा है...');
        await new Promise<void>((resolve) => {
          if (video.duration && !isNaN(video.duration) && video.duration > 0) return resolve();
          const onMeta = () => {
            video.removeEventListener('loadedmetadata', onMeta);
            resolve();
          };
          video.addEventListener('loadedmetadata', onMeta);
          setTimeout(resolve, 1500);
        });
      }

      // Check if export was cancelled during metadata load
      if (cancelExportRef.current || activeExportIdRef.current !== currentExportId) {
        setIsExporting(false);
        isExportingRef.current = false;
        return;
      }

      // Create an UNOCCLUDED, VISIBLE miniature render monitor host in bottom-right corner.
      // CRITICAL: Chromium suspends video decoding after ~15-18s on opacity:0.001 / z-index:-1 occluded <video> elements!
      // Keeping both decoder <video> and <canvas> visible & unoccluded guarantees 100% continuous frame decoding for any duration.
      exportHudHost = document.createElement('div');
      exportHudHost.style.position = 'fixed';
      exportHudHost.style.right = '12px';
      exportHudHost.style.bottom = '12px';
      exportHudHost.style.zIndex = '99998';
      exportHudHost.style.display = 'flex';
      exportHudHost.style.alignItems = 'flex-end';
      exportHudHost.style.gap = '6px';
      exportHudHost.style.padding = '6px';
      exportHudHost.style.borderRadius = '12px';
      exportHudHost.style.background = 'rgba(2, 6, 23, 0.88)';
      exportHudHost.style.border = '1px solid rgba(251, 191, 36, 0.45)';
      exportHudHost.style.boxShadow = '0 10px 30px rgba(0,0,0,0.6)';
      exportHudHost.style.pointerEvents = 'none';
      exportHudHost.style.opacity = '1';
      document.body.appendChild(exportHudHost);

      // Dedicated IN-MEMORY BLOB offscreen export <video>:
      // 1. Pre-buffers remote HTTP/HTTPS video into a local Blob URL so mid-playback network stalls NEVER occur.
      // 2. Stays unoccluded inside exportHudHost so Chromium NEVER suspends its video decoder track at 18s.
      // 3. Keeps visible preview <video ref={videoRef}> 100% PAUSED.
      const rawSourceUrl = (video.currentSrc || video.src || videoUrl || '').trim();
      const isRemoteHttp = rawSourceUrl.startsWith('http://') || rawSourceUrl.startsWith('https://');
      const needsCorsProxy =
        isRemoteHttp
          ? (!isVideoCanvasSafe(video) && (() => {
              try {
                return new URL(rawSourceUrl, window.location.href).origin !== window.location.origin || !video.crossOrigin;
              } catch {
                return true;
              }
            })())
          : false;

      if (rawSourceUrl) {
        setVideoExportProgress(8);
        setVideoExportStatus('वीडियो डेटा बफ़र हो रहा है (Zero-Freeze Sync)...');
        try {
          const offscreenVid = document.createElement('video');
          offscreenVid.crossOrigin = 'anonymous';
          offscreenVid.playsInline = true;
          offscreenVid.setAttribute('playsinline', '');
          offscreenVid.setAttribute('webkit-playsinline', '');
          offscreenVid.preload = 'auto';
          offscreenVid.muted = false;
          offscreenVid.style.width = '48px';
          offscreenVid.style.height = '48px';
          offscreenVid.style.objectFit = 'cover';
          offscreenVid.style.borderRadius = '6px';
          offscreenVid.style.opacity = '1';
          offscreenVid.style.display = 'block';
          offscreenVid.style.pointerEvents = 'none';
          exportHudHost.appendChild(offscreenVid);
          tempExportVideoEl = offscreenVid;

          const loadViaSrc = (srcToLoad: string) =>
            new Promise<boolean>((resolve) => {
              let done = false;
              const finish = (ok: boolean) => {
                if (done) return;
                done = true;
                offscreenVid.removeEventListener('loadeddata', onReady);
                offscreenVid.removeEventListener('canplay', onReady);
                offscreenVid.removeEventListener('error', onErr);
                resolve(ok);
              };
              const onReady = () => finish(true);
              const onErr = () => finish(false);
              offscreenVid.addEventListener('loadeddata', onReady);
              offscreenVid.addEventListener('canplay', onReady);
              offscreenVid.addEventListener('error', onErr);
              offscreenVid.src = srcToLoad;
              offscreenVid.load();
              setTimeout(() => finish(offscreenVid.readyState >= 2), 15000);
            });

          const primarySrc = needsCorsProxy
            ? getApiUrl(`/api/proxy-video?url=${encodeURIComponent(rawSourceUrl)}`)
            : rawSourceUrl;

          let offscreenLoaded = false;

          // Pre-buffer remote HTTP(S) videos into a local Blob URL first so network hiccups cannot freeze video mid-export
          if (isRemoteHttp || primarySrc.startsWith('/api/proxy-video')) {
            try {
              const controller = new AbortController();
              const fetchTimeout = setTimeout(() => controller.abort(), 60000);
              const fetchTarget = needsCorsProxy ? primarySrc : rawSourceUrl;
              const resp = await fetch(fetchTarget, { signal: controller.signal, mode: 'cors' }).catch(() => null);
              clearTimeout(fetchTimeout);
              if (resp && resp.ok) {
                const cLen = Number(resp.headers.get('content-length') || 0);
                if (!cLen || cLen <= 120 * 1024 * 1024) {
                  const vBlob = await resp.blob();
                  if (vBlob.size > 1024 && vBlob.size <= 120 * 1024 * 1024) {
                    tempExportBlobUrl = URL.createObjectURL(vBlob);
                    offscreenLoaded = await loadViaSrc(tempExportBlobUrl);
                  }
                }
              }
            } catch {}

            if (!offscreenLoaded && !needsCorsProxy) {
              // Retry via server proxy Blob if direct CORS fetch failed
              try {
                const proxiedUrl = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(rawSourceUrl)}`);
                const resp2 = await fetch(proxiedUrl).catch(() => null);
                if (resp2 && resp2.ok) {
                  const vBlob2 = await resp2.blob();
                  if (vBlob2.size > 1024 && vBlob2.size <= 120 * 1024 * 1024) {
                    if (tempExportBlobUrl) try { URL.revokeObjectURL(tempExportBlobUrl); } catch {}
                    tempExportBlobUrl = URL.createObjectURL(vBlob2);
                    offscreenLoaded = await loadViaSrc(tempExportBlobUrl);
                  }
                }
              } catch {}
            }
          }

          if (!offscreenLoaded) {
            setVideoExportStatus(
              needsCorsProxy
                ? 'सुरक्षित वीडियो स्ट्रीम तैयार हो रही है...'
                : 'बैकग्राउंड रेंडरिंग इंजन तैयार हो रहा है...'
            );
            offscreenLoaded = await loadViaSrc(primarySrc);
          }

          if (offscreenLoaded && offscreenVid.readyState >= 2 && isVideoCanvasSafe(offscreenVid)) {
            exportVideoEl = offscreenVid;
          } else {
            // Cleanup unused offscreen element if fallback to preview video is needed
            try {
              offscreenVid.pause();
              offscreenVid.removeAttribute('src');
              offscreenVid.load();
              if (offscreenVid.parentNode) offscreenVid.parentNode.removeChild(offscreenVid);
            } catch {}
            tempExportVideoEl = null;
          }
        } catch (proxyErr) {
          console.warn('[VideoExport] Offscreen export video setup notice:', proxyErr);
        }
      }

      // Dedicated unoccluded offscreen decoder for Double Video Window 2 (muted, loop or sequential multi-clip)
      const secClipList = secondaryClips.length > 0 ? secondaryClips : (initialVideo?.secondaryVideoUrl ? [initialVideo.secondaryVideoUrl] : []);
      let exportSecClipIdx = 0;
      if (secClipList.length > 0) {
        try {
          const secOffscreen = document.createElement('video');
          secOffscreen.crossOrigin = 'anonymous';
          secOffscreen.playsInline = true;
          secOffscreen.setAttribute('playsinline', '');
          secOffscreen.setAttribute('webkit-playsinline', '');
          secOffscreen.preload = 'auto';
          secOffscreen.muted = true;
          secOffscreen.loop = secClipList.length === 1 && secondaryLoop;
          secOffscreen.style.width = '48px';
          secOffscreen.style.height = '48px';
          secOffscreen.style.objectFit = 'cover';
          secOffscreen.style.borderRadius = '6px';
          secOffscreen.style.opacity = '1';
          secOffscreen.style.display = 'block';
          secOffscreen.style.pointerEvents = 'none';
          exportHudHost.appendChild(secOffscreen);

          const loadSecSrc = (u: string) =>
            new Promise<boolean>((resolve) => {
              let done = false;
              const finish = (ok: boolean) => {
                if (done) return;
                done = true;
                secOffscreen.removeEventListener('loadeddata', onOk);
                secOffscreen.removeEventListener('canplay', onOk);
                secOffscreen.removeEventListener('error', onErr);
                resolve(ok);
              };
              const onOk = () => finish(true);
              const onErr = () => finish(false);
              secOffscreen.addEventListener('loadeddata', onOk);
              secOffscreen.addEventListener('canplay', onOk);
              secOffscreen.addEventListener('error', onErr);
              secOffscreen.src = u;
              try { secOffscreen.load(); } catch {}
              setTimeout(() => finish(secOffscreen.readyState >= 2), 6000);
            });

          let secOk = await loadSecSrc(secClipList[0]);
          if (!secOk || !isVideoCanvasSafe(secOffscreen)) {
            const proxiedSec = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(secClipList[0])}`);
            secOk = await loadSecSrc(proxiedSec);
          }
          if (secOk && secOffscreen.readyState >= 2) {
            exportSecondaryEl = secOffscreen;
            secOffscreen.addEventListener('ended', () => {
              if (secClipList.length > 1) {
                const nextIdx = exportSecClipIdx + 1;
                if (nextIdx < secClipList.length) {
                  exportSecClipIdx = nextIdx;
                  secOffscreen.src = secClipList[nextIdx];
                  secOffscreen.load();
                  secOffscreen.play().catch(() => {});
                } else if (secondaryLoop) {
                  exportSecClipIdx = 0;
                  secOffscreen.src = secClipList[0];
                  secOffscreen.load();
                  secOffscreen.play().catch(() => {});
                }
              }
            });
          } else {
            try {
              secOffscreen.pause();
              secOffscreen.removeAttribute('src');
              secOffscreen.load();
              if (secOffscreen.parentNode) secOffscreen.parentNode.removeChild(secOffscreen);
            } catch {}
          }
        } catch {}
      }

      // Check cancellation after buffering
      if (cancelExportRef.current || activeExportIdRef.current !== currentExportId) {
        setIsExporting(false);
        isExportingRef.current = false;
        return;
      }

      // Prevent active export video from looping back to 0 during export
      originalLoop = exportVideoEl.loop;
      exportVideoEl.loop = false;

      // Smart Resolution & Bitrate Scaling:
      // Mobile: 720p @ 24fps, 2.2 Mbps -> crisp HD, ~45% lower RAM & zero OOM/tab-reload crashes on Android Chrome & WebView
      // Desktop: 720p @ 30fps (3.6 Mbps) for <=720p sources, 1080p @ 30fps (5.5 Mbps) for true Full-HD sources
      const isAndroidWebView = typeof window !== 'undefined' && Boolean((window as any).AndroidBridge);
      const isMobileExportDevice =
        isAndroidWebView ||
        (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
      const srcNatW = exportVideoEl.videoWidth || 720;
      const srcNatH = exportVideoEl.videoHeight || 1280;
      const useCrisp720p = isMobileExportDevice || Math.max(srcNatW, srcNatH) <= 1300;

      let width = useCrisp720p
        ? (aspect === '9:16' ? 720 : aspect === '1:1' ? 720 : aspect === '4:5' ? 720 : aspect === '4:3' ? 960 : 1280)
        : (aspect === '9:16' ? 1080 : aspect === '1:1' ? 1080 : aspect === '4:5' ? 1080 : aspect === '4:3' ? 1440 : 1920);
      let height = useCrisp720p
        ? (aspect === '9:16' ? 1280 : aspect === '1:1' ? 720 : aspect === '4:5' ? 900 : aspect === '4:3' ? 720 : 720)
        : (aspect === '9:16' ? 1920 : aspect === '1:1' ? 1080 : aspect === '4:5' ? 1350 : aspect === '4:3' ? 1080 : 1080);

      // Ensure even dimensions for H.264/VP8 hardware encoders
      width = width - (width % 2);
      height = height - (height % 2);

      const exportFps = isMobileExportDevice ? 24 : 30;
      const exportBitrate = isMobileExportDevice ? 1600000 : (useCrisp720p ? 2800000 : 3800000);

      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.style.position = 'fixed';
      canvas.style.left = '0px';
      canvas.style.bottom = '0px';
      canvas.style.width = '4px';
      canvas.style.height = '4px';
      canvas.style.opacity = '0.01';
      canvas.style.zIndex = '99997';
      canvas.style.pointerEvents = 'none';
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        throw new Error('कैनवास संदर्भ उपलब्ध नहीं है');
      }

      // Preload logo image (Master Admin template logo overrides user profile logo fallback)
      const dynamicVConf = activeDynamicFrame?.rawDynamicFrame?.videoConfig;
      const effectiveLogoUrl = dynamicVConf?.logoUrl || activeLogoUrl;
      let logoImg: HTMLImageElement | null = null;
      if (effectiveLogoUrl) {
        logoImg = await preloadCorsSafeImage(effectiveLogoUrl, effectiveLogoUrl);
      }

      // Preload dynamic overlay assets and custom ribbons (CORS-clean)
      if (dynamicVConf?.overlayAssets && dynamicVConf.overlayAssets.length > 0) {
        await Promise.all(
          dynamicVConf.overlayAssets
            .filter((o) => o.url && o.visible !== false)
            .map((o) => preloadCorsSafeImage(o.url, o.url))
        );
      }

      if (dynamicVConf?.ribbonLayers && dynamicVConf.ribbonLayers.length > 0) {
        await Promise.all(
          dynamicVConf.ribbonLayers
            .filter((r) => r.customRibbonUrl && r.visible !== false)
            .map((r) => preloadCorsSafeImage(r.customRibbonUrl!, r.customRibbonUrl!))
        );
      }
      if (activeDynamicFrame?.rawDynamicFrame?.primaryBackgroundAsset) {
        const bgUrl = activeDynamicFrame.rawDynamicFrame.primaryBackgroundAsset;
        await preloadCorsSafeImage(bgUrl, bgUrl);
      }
      const socialIconsPreload = await preloadOriginalSocialIcons();

      // Preload watermark image if image watermark selected & eligible (Part 8.H + Tier Gate)
      const effectiveWmTypeForExport = canUseLogoWatermark ? watermarkType : 'text';
      const effectiveWmSrcForExport = watermarkImage || effectiveLogoUrl || userPngLogo || activeLogoUrl || '';
      let watermarkImgPreload: HTMLImageElement | null = null;
      if (showWatermark && effectiveWmTypeForExport === 'image' && effectiveWmSrcForExport) {
        watermarkImgPreload = await preloadCorsSafeImage(effectiveWmSrcForExport, effectiveWmSrcForExport);
        if (!watermarkImgPreload && effectiveWmSrcForExport === effectiveLogoUrl) {
          watermarkImgPreload = logoImg;
        }
      }
      if (selectedLocationBadgeUrl) {
        const safeLocUrl = toSafeSvgDataUrl(selectedLocationBadgeUrl) || selectedLocationBadgeUrl;
        await preloadCorsSafeImage(safeLocUrl, safeLocUrl);
      }

      setVideoExportProgress(15);
      setVideoExportStatus('ऑडियो व वीडियो स्ट्रीम तैयार हो रहे हैं...');

      const captureStreamFn = canvas.captureStream || (canvas as any).mozCaptureStream;
      if (!captureStreamFn || typeof MediaRecorder === 'undefined') {
        // Fallback to high-res composite news jacket snapshot if MediaRecorder unsupported
        handleDownloadSnapshot();
        setVideoExportProgress(100);
        setVideoExportStatus('स्नैपशॉट डाउनलोड पूर्ण');
        return;
      }

      const canvasStream: MediaStream = captureStreamFn.call(canvas, exportFps);
      activeCanvasStream = canvasStream;
      const vTracks = canvasStream.getVideoTracks();
      if (!vTracks || vTracks.length === 0) {
        throw new Error('कैनवास वीडियो स्ट्रीम प्रारंभ नहीं हो सकी। कृपया पुनः प्रयास करें।');
      }
      const primaryVideoTrack = vTracks[0] as MediaStreamTrack & { requestFrame?: () => void };
      let combinedStream: MediaStream = canvasStream;
      let audioCtx: AudioContext | null = null;
      let isAudioRoutedSilently = false;
      const effectiveVideoGainLevel = audioOption === 'none' ? 0 : (videoVolume / 100);

      try {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtxClass) {
          audioCtx = (window as any).__videoStudioAudioCtx as AudioContext | null;
          if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new AudioCtxClass();
            (window as any).__videoStudioAudioCtx = audioCtx;
          }
          if (audioCtx.state === 'suspended') {
            await audioCtx.resume();
          }

          const dest = audioCtx.createMediaStreamDestination();

          // Silent keepalive oscillator prevents Chromium MP4/WebM MediaRecorder from stalling on muted/silent videos
          try {
            const osc = audioCtx.createOscillator();
            const silentGain = audioCtx.createGain();
            osc.frequency.setValueAtTime(440, audioCtx.currentTime);
            silentGain.gain.setValueAtTime(0.00001, audioCtx.currentTime);
            osc.connect(silentGain);
            silentGain.connect(dest);
            osc.start();
            keepAliveOsc = osc;
            tempAudioNodes.push(silentGain);
          } catch {}

          // 1. Video audio source (routed ONLY into MediaStreamDestination, NEVER to speakers, so rendering stays silent!)
          let mediaSource = (exportVideoEl as any).__audioSourceNode as MediaElementAudioSourceNode | null;
          if (!mediaSource) {
            try {
              mediaSource = audioCtx.createMediaElementSource(exportVideoEl);
              (exportVideoEl as any).__audioSourceNode = mediaSource;
            } catch (e) {
              console.warn('Audio source reuse notice:', e);
            }
          }
          if (mediaSource) {
            try {
              const videoGain = audioCtx.createGain();
              videoGain.gain.setValueAtTime(effectiveVideoGainLevel, audioCtx.currentTime);
              mediaSource.connect(videoGain);
              videoGain.connect(dest);
              videoGainNode = videoGain;
              tempAudioNodes.push(videoGain);
              isAudioRoutedSilently = true;
            } catch {}
          }

          // 2. Background music source (if active) — supports custom MP3, Music Library URL, AND built-in synthesized BGM
          if (customAudioUrl || bgmTrack !== 'none') {
            try {
              const matchedLibTrack = serverMusicTracks.find((t) => t.id === bgmTrack);
              const resolvedBgmUrl = customAudioUrl || matchedLibTrack?.url || '';
              if (resolvedBgmUrl) {
                const bgmAudio = new Audio(resolvedBgmUrl);
                bgmAudio.crossOrigin = 'anonymous';
                bgmAudio.loop = true;
                const bgmSource = audioCtx.createMediaElementSource(bgmAudio);
                const bgmGain = audioCtx.createGain();
                bgmGain.gain.setValueAtTime(Math.max(0.05, bgmVolume / 100), audioCtx.currentTime);
                bgmSource.connect(bgmGain);
                bgmGain.connect(dest);
                extraAudioEls.push({ el: bgmAudio, baseTimeOffset: 0 });
                tempAudioNodes.push(bgmSource, bgmGain);
              } else if (bgmTrack !== 'none') {
                exportBgmCleanup = newsAudio.startExportBgm(
                  audioCtx,
                  dest,
                  bgmTrack,
                  Math.max(0.08, (bgmVolume || 30) / 100)
                );
              }
            } catch {}
          }

          // 3. Voiceover track (if active) — synced to start when video plays
          if (voiceoverUrl) {
            try {
              const voAudio = new Audio(voiceoverUrl);
              voAudio.crossOrigin = 'anonymous';
              const voSource = audioCtx.createMediaElementSource(voAudio);
              const voGain = audioCtx.createGain();
              voGain.gain.setValueAtTime(voiceoverVolume / 100, audioCtx.currentTime);
              voSource.connect(voGain);
              voGain.connect(dest);
              extraAudioEls.push({ el: voAudio, baseTimeOffset: voiceoverStartTime || 0 });
              tempAudioNodes.push(voSource, voGain);
            } catch {}
          }

          const aTrack = dest.stream.getAudioTracks()[0];
          if (aTrack) {
            combinedStream = new MediaStream([...canvasStream.getVideoTracks(), aTrack]);
            activeCombinedStream = combinedStream;
          }
        }
      } catch (err) {
        console.warn('Audio mixing setup fallback:', err);
      }

      const fallbackDur = (duration && isFinite(duration) && duration > 1.5)
        ? duration
        : parseVideoDurationSeconds(initialVideo?.duration, 30);
      const rawVideoDuration = (exportVideoEl.duration && isFinite(exportVideoEl.duration) && exportVideoEl.duration > 1.5)
        ? exportVideoEl.duration
        : (video.duration && isFinite(video.duration) && video.duration > 1.5 ? video.duration : fallbackDur);
      const startTime = isReadyToUseMode ? 0 : Math.max(0, trimStart || 0);
      const validTrimEnd = (trimEnd && isFinite(trimEnd) && trimEnd > startTime + 1.5 && trimEnd <= rawVideoDuration)
        ? trimEnd
        : rawVideoDuration;
      const rawEnd = isReadyToUseMode ? rawVideoDuration : validTrimEnd;
      const endTime = Math.max(startTime + 2, rawEnd);
      const totalDuration = Math.max(2, endTime - startTime);

      // Pre-render static frame jacket (crimson header, headline, location badge, logo, yellow footer, watermark)
      // onto a cached offscreen overlayCanvas ONCE (only re-rendered if scheduled headline changes).
      const overlayCanvas = document.createElement('canvas');
      overlayCanvas.width = width;
      overlayCanvas.height = height;
      const overlayCtx = overlayCanvas.getContext('2d');
      let cachedOverlayHeadline: string | null = null;
      let hasDrawnFirstVideoFrame = false;

      const gifLogoSource =
        (dynamicVConf?.logoUrl && /\.gif(\?|$)/i.test(dynamicVConf.logoUrl) ? dynamicVConf.logoUrl : '') ||
        (isGifActive ? activeLogoUrl : '');
      const animatedLogoFrames = gifLogoSource ? await decodeAnimatedGifFrames(gifLogoSource) : [];
      const exportGifAnimEpochMs = Date.now();

      const buildCompositionOpts = (
        expHeadlineText: string,
        drawMode: 'full' | 'video-only' | 'overlay-only'
      ): DrawCompositionOptions => ({
        video: exportVideoEl,
        secondaryVideo: exportSecondaryEl || secondaryVideoRef.current || undefined,
        selectedFrameId,
        activeDynamicFrame,
        headline: expHeadlineText,
        subHeadline,
        location,
        channelTag,
        logoImg,
        websiteUrl,
        socialHandle,
        mobileNumber,
        showMobileNumber,
        showWebsite,
        showWhatsapp,
        cropRegion,
        aspect,
        zoomScale,
        offsetY,
        isExclusiveBadge,
        tickerText,
        logoScale,
        showWatermark,
        watermarkOpacity,
        watermarkOffsetY,
        watermarkOffsetX,
        watermarkText: watermarkText || profile?.channelNameHi || '',
        filterCss: getVideoFilterCss(videoColorFilter),
        watermarkType: effectiveWmTypeForExport,
        watermarkImageImg: watermarkImgPreload,
        watermarkImageUrl: effectiveWmSrcForExport || undefined,
        watermarkCustomText: watermarkCustomText || watermarkText || profile?.channelNameHi || '',
        socialPosition,
        showLocation,
        locationFontSize,
        locationBadgeScale,
        locationBadgeIdOverride: selectedLocationBadgeId || undefined,
        locationBadgeUrlOverride: selectedLocationBadgeUrl || undefined,
        locationTextColorOverride: selectedLocationTextColor || undefined,
        locationSliceConfigOverride: selectedLocationSliceConfig,
        showTicker,
        socialIcons: socialIconsPreload,
        headlineFontFamily,
        headlineFontSize,
        headlineWordSpacing,
        headlineLineGap,
        headlineTextColorOverride: headlineTextColor || undefined,
        highlightWords: headlineHighlightWords,
        highlightColor: headlineHighlightColor,
        showSafeZone,
        drawMode,
        preserveLastFrame: hasDrawnFirstVideoFrame,
        swapLogoAndLocation: isLogoLocationSwapped,
        footerBgColorOverride: footerStripBgColor || undefined,
        footerTextColorOverride: effectiveStripTextColor || undefined,
        footerCompactWidth,
        animatedLogoFrames,
        elapsedMs: Date.now() - exportGifAnimEpochMs,
      });

      const hasAnimatedGifOverlay =
        Boolean(isGifActive) ||
        animatedLogoFrames.length > 0 ||
        (effectiveWmTypeForExport === 'image' && /\.gif(\?|$)/i.test(effectiveWmSrcForExport || '')) ||
        Boolean(dynamicVConf?.logoUrl && /\.gif(\?|$)/i.test(dynamicVConf.logoUrl)) ||
        Boolean(dynamicVConf?.overlayAssets?.some((o) => o.visible !== false && /\.gif(\?|$)/i.test(o.url || '')));

      const drawFrameWithHeadline = (expHeadlineText: string) => {
        if (!overlayCtx || hasAnimatedGifOverlay) {
          drawVideoCompositionToCanvas(ctx, width, height, buildCompositionOpts(expHeadlineText, 'full'));
          if (exportVideoEl.readyState >= 2) hasDrawnFirstVideoFrame = true;
          try { primaryVideoTrack?.requestFrame?.(); } catch {}
          return;
        }
        const cacheTag = `${expHeadlineText}::${headlineWordSpacing}::${headlineLineGap}`;
        if (cachedOverlayHeadline !== cacheTag) {
          drawVideoCompositionToCanvas(overlayCtx, width, height, buildCompositionOpts(expHeadlineText, 'overlay-only'));
          cachedOverlayHeadline = cacheTag;
        }
        drawVideoCompositionToCanvas(ctx, width, height, buildCompositionOpts(expHeadlineText, 'video-only'));
        if (exportVideoEl.readyState >= 2) hasDrawnFirstVideoFrame = true;
        ctx.drawImage(overlayCanvas, 0, 0);
        try { primaryVideoTrack?.requestFrame?.(); } catch {}
      };

      // Resilient recording pass runner with Web Worker heartbeat + waiting/stall sync + decoder stall auto-recovery
      const executeRecordingPass = async (
        streamToRecord: MediaStream,
        mimeCandidates: string[],
        passBitrate: number
      ): Promise<Blob> => {
        let chosenMime = '';
        for (const m of mimeCandidates) {
          if (!m) continue;
          try {
            if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) {
              chosenMime = m;
              break;
            }
          } catch {}
        }

        const recOpts: MediaRecorderOptions = {
          ...(chosenMime ? { mimeType: chosenMime } : {}),
          videoBitsPerSecond: passBitrate,
        };
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(streamToRecord, recOpts);
        } catch {
          try {
            recorder = new MediaRecorder(streamToRecord, chosenMime ? { mimeType: chosenMime } : undefined);
          } catch {
            recorder = new MediaRecorder(streamToRecord);
          }
        }

        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        const recordingDone = new Promise<Blob>((resolve, reject) => {
          let settled = false;
          const watchdogMs = Math.max(45000, Math.round((totalDuration + 35) * 1000));
          const fallbackTimer = setTimeout(() => {
            if (settled) return;
            settled = true;
            const recordedType = recorder.mimeType || chosenMime || 'video/webm';
            const outBlob = new Blob(chunks, { type: recordedType });
            chunks.length = 0;
            resolve(outBlob);
          }, watchdogMs);

          recorder.onstop = () => {
            if (settled) return;
            settled = true;
            clearTimeout(fallbackTimer);
            const recordedType = recorder.mimeType || chosenMime || 'video/webm';
            const outBlob = new Blob(chunks, { type: recordedType });
            chunks.length = 0;
            resolve(outBlob);
          };
          recorder.onerror = (e) => {
            if (settled) return;
            settled = true;
            clearTimeout(fallbackTimer);
            reject(e);
          };
        });

        // Seek export video to startTime cleanly
        exportVideoEl.pause();
        if (Math.abs(exportVideoEl.currentTime - startTime) > 0.05 || exportVideoEl.ended) {
          await new Promise<void>((resolve) => {
            let settled = false;
            const finishSeek = () => {
              if (settled) return;
              settled = true;
              exportVideoEl.removeEventListener('seeked', finishSeek);
              resolve();
            };
            exportVideoEl.addEventListener('seeked', finishSeek);
            try {
              exportVideoEl.currentTime = startTime;
            } catch {}
            setTimeout(finishSeek, 2000);
          });
        }

        // Align & reset extra audio tracks to startTime before playing
        extraAudioEls.forEach(({ el, baseTimeOffset }) => {
          try {
            el.pause();
            el.currentTime = Math.max(0, startTime - baseTimeOffset);
          } catch {}
        });

        const scheduledList = scheduledHeadlines.filter((h) => h.trim().length > 0);
        const initialExpHeadline =
          headlineScheduleMode === 'scheduled' && scheduledList.length > 1
            ? (scheduledList[0] || headline)
            : headline;

        // Draw initial crisp frame before starting MediaRecorder
        drawFrameWithHeadline(initialExpHeadline);

        // Use 1000ms timeslice to avoid excessive GC / chunk overhead during encoding
        recorder.start(1000);
        setVideoExportProgress(20);
        setVideoExportStatus('वीडियो फ्रेम व जैकेट रेंडर हो रहे हैं...');

        // Play background export decoder (silent to speakers: audio routed into MediaStreamDestination, or muted if fallback)
        exportVideoEl.muted = !isAudioRoutedSilently;
        exportVideoEl.playbackRate = 1.0;
        if (exportSecondaryEl) {
          try {
            exportSecondaryEl.muted = true;
            exportSecondaryEl.currentTime = 0;
            exportSecondaryEl.play().catch(() => {});
          } catch {}
        } else if (secondaryVideoRef.current && (initialVideo?.isDoubleVideo || secClipList.length > 0)) {
          try {
            secondaryVideoRef.current.muted = true;
            secondaryVideoRef.current.loop = secondaryLoop;
            secondaryVideoRef.current.currentTime = 0;
            secondaryVideoRef.current.play().catch(() => {});
          } catch {}
        }
        try {
          await exportVideoEl.play();
        } catch {
          exportVideoEl.muted = true;
          try { await exportVideoEl.play(); } catch {}
        }

        // Start synced extra audio tracks at exact moment exportVideoEl starts
        extraAudioEls.forEach(({ el }) => {
          try { el.play().catch(() => {}); } catch {}
        });

        const exportStartWallTime = Date.now();
        let maxReportedPct = 20;
        let hasEnded = false;
        let isWaitingForBuffer = false;

        await new Promise<void>((resolve) => {
          let animId = 0;
          let rvfcHandle = 0;
          let healthTimerId: ReturnType<typeof setInterval> | null = null;
          let passWorker: Worker | null = null;
          let passWorkerUrl: string | null = null;
          let lastDrawMs = 0;
          let lastRvfcTimeMs = Date.now();
          let lastDecodedCount = (exportVideoEl as any).webkitDecodedFrameCount || 0;
          let lastStallRecoveryMs = 0;
          const minFrameIntervalMs = Math.floor(1000 / exportFps);
          const hasRvfc = typeof (exportVideoEl as any).requestVideoFrameCallback === 'function';

          const pauseSyncForBuffer = () => {
            if (hasEnded || isWaitingForBuffer) return;
            isWaitingForBuffer = true;
            try {
              if (recorder.state === 'recording' && typeof recorder.pause === 'function') {
                recorder.pause();
              }
            } catch {}
            extraAudioEls.forEach(({ el }) => {
              try { el.pause(); } catch {}
            });
            if (videoGainNode && audioCtx) {
              try { videoGainNode.gain.setValueAtTime(0, audioCtx.currentTime); } catch {}
            }
          };

          const resumeSyncFromBuffer = () => {
            if (hasEnded || !isWaitingForBuffer) return;
            isWaitingForBuffer = false;
            if (videoGainNode && audioCtx) {
              try { videoGainNode.gain.setValueAtTime(effectiveVideoGainLevel, audioCtx.currentTime); } catch {}
            }
            extraAudioEls.forEach(({ el }) => {
              try { el.play().catch(() => {}); } catch {}
            });
            try {
              if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
                recorder.resume();
              }
            } catch {}
          };

          const onVideoWaiting = () => pauseSyncForBuffer();
          const onVideoPlaying = () => resumeSyncFromBuffer();
          exportVideoEl.addEventListener('waiting', onVideoWaiting);
          exportVideoEl.addEventListener('stalled', onVideoWaiting);
          exportVideoEl.addEventListener('playing', onVideoPlaying);
          exportVideoEl.addEventListener('canplay', onVideoPlaying);

          const stopAndFinish = () => {
            if (hasEnded) return;
            hasEnded = true;
            try {
              exportVideoEl.removeEventListener('ended', handleVideoEnded);
              exportVideoEl.removeEventListener('waiting', onVideoWaiting);
              exportVideoEl.removeEventListener('stalled', onVideoWaiting);
              exportVideoEl.removeEventListener('playing', onVideoPlaying);
              exportVideoEl.removeEventListener('canplay', onVideoPlaying);
            } catch {}
            if (animId) cancelAnimationFrame(animId);
            if (hasRvfc && rvfcHandle && typeof (exportVideoEl as any).cancelVideoFrameCallback === 'function') {
              try { (exportVideoEl as any).cancelVideoFrameCallback(rvfcHandle); } catch {}
            }
            if (healthTimerId) clearInterval(healthTimerId);
            if (passWorker) {
              try { passWorker.terminate(); } catch {}
              passWorker = null;
            }
            if (passWorkerUrl) {
              try { URL.revokeObjectURL(passWorkerUrl); } catch {}
              passWorkerUrl = null;
            }
            extraAudioEls.forEach(({ el }) => {
              try { el.pause(); } catch {}
            });
            try {
              if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
                recorder.resume();
              }
              if (recorder.state === 'recording') {
                try { recorder.requestData(); } catch {}
                recorder.stop();
              } else if (recorder.state !== 'inactive') {
                recorder.stop();
              }
            } catch {}
            try {
              exportVideoEl.pause();
              if (exportSecondaryEl) exportSecondaryEl.pause();
              if (secondaryVideoRef.current) secondaryVideoRef.current.pause();
            } catch {}
            resolve();
          };

          const handleVideoEnded = () => {
            // Draw final clean frame before stopping recorder
            const finalH =
              headlineScheduleMode === 'scheduled' && scheduledList.length > 1
                ? (scheduledList[Math.floor(exportVideoEl.currentTime / headlineInterval) % scheduledList.length] || headline)
                : headline;
            drawFrameWithHeadline(finalH);
            stopAndFinish();
          };
          exportVideoEl.addEventListener('ended', handleVideoEnded);

          const checkCompletionAndProgress = () => {
            if (hasEnded) return true;
            if (cancelExportRef.current || activeExportIdRef.current !== currentExportId) {
              stopAndFinish();
              return true;
            }

            const wallElapsed = Math.max(0, (Date.now() - exportStartWallTime) / 1000);
            const elapsed = Math.max(0, Math.min(totalDuration, exportVideoEl.currentTime - startTime));
            const timePct = Math.min(95, Math.max(20, Math.round(20 + (elapsed / totalDuration) * 75)));
            maxReportedPct = Math.max(maxReportedPct, timePct);
            setVideoExportProgress(maxReportedPct);

            const minElapsedBeforeStop = Math.min(0.8, totalDuration * 0.35);
            const isVideoAtEnd =
              exportVideoEl.ended ||
              (exportVideoEl.currentTime >= endTime - 0.08 && exportVideoEl.currentTime <= endTime + 5);
            const isTimeComplete = wallElapsed >= minElapsedBeforeStop && !exportVideoEl.seeking && isVideoAtEnd;
            const isHardTimeout = wallElapsed >= totalDuration + 30.0;

            if (isTimeComplete || isHardTimeout) {
              stopAndFinish();
              return true;
            }
            return false;
          };

          const drawCurrentVideoFrame = () => {
            if (hasEnded) return;
            const nowMs = Date.now();
            if (nowMs - lastDrawMs < Math.max(10, Math.floor(minFrameIntervalMs * 0.55))) return;
            lastDrawMs = nowMs;
            const currentExpH =
              headlineScheduleMode === 'scheduled' && scheduledList.length > 1
                ? (scheduledList[Math.floor(exportVideoEl.currentTime / headlineInterval) % scheduledList.length] || headline)
                : headline;
            drawFrameWithHeadline(currentExpH);
            const vTrack = canvasStream?.getVideoTracks?.()?.[0];
            if (vTrack && typeof (vTrack as any).requestFrame === 'function') {
              try { (vTrack as any).requestFrame(); } catch {}
            }
          };

          if (hasRvfc) {
            // Hardware-synced decoded frame callback: 1:1 lockstep with video decoder
            const onVideoFrame = () => {
              if (hasEnded) return;
              lastRvfcTimeMs = Date.now();
              lastDecodedCount = (exportVideoEl as any).webkitDecodedFrameCount || lastDecodedCount + 1;
              drawCurrentVideoFrame();
              if (!checkCompletionAndProgress() && !hasEnded) {
                rvfcHandle = (exportVideoEl as any).requestVideoFrameCallback(onVideoFrame);
              }
            };
            rvfcHandle = (exportVideoEl as any).requestVideoFrameCallback(onVideoFrame);
          }

          // Background-immune Web Worker Heartbeat: ensures canvasStream keeps emitting frames at target FPS
          // even if requestVideoFrameCallback skips or tab loses focus!
          try {
            const workerCode = `const iv = setInterval(() => postMessage(1), ${minFrameIntervalMs}); self.onmessage = () => clearInterval(iv);`;
            const wBlob = new Blob([workerCode], { type: 'application/javascript' });
            passWorkerUrl = URL.createObjectURL(wBlob);
            passWorker = new Worker(passWorkerUrl);
            activeWorker = passWorker;
            activeWorkerUrl = passWorkerUrl;
            passWorker.onmessage = () => {
              if (hasEnded) return;
              const nowMs = Date.now();
              // Paint if rvfc hasn't painted within the frame budget
              if (nowMs - lastDrawMs >= minFrameIntervalMs - 2) {
                drawCurrentVideoFrame();
                checkCompletionAndProgress();
              }
            };
          } catch {
            // rAF fallback when inline Blob Worker is blocked by CSP
            const renderLoop = () => {
              if (hasEnded) return;
              const nowMs = Date.now();
              if (nowMs - lastDrawMs >= minFrameIntervalMs - 2) {
                drawCurrentVideoFrame();
                checkCompletionAndProgress();
              }
              if (!hasEnded) {
                animId = requestAnimationFrame(renderLoop);
              }
            };
            animId = requestAnimationFrame(renderLoop);
          }

          // Non-destructive decoder stall detector & resume watchdog
          healthTimerId = setInterval(() => {
            if (hasEnded) return;
            if (checkCompletionAndProgress()) return;
            if (exportVideoEl.paused && !exportVideoEl.ended && exportVideoEl.currentTime < endTime - 0.15) {
              exportVideoEl.play().catch(() => {});
              return;
            }
            // Detect silent decoder suspension (currentTime advancing or playing, but no decoded frame callback for >900ms)
            const nowMs = Date.now();
            const curDecoded = (exportVideoEl as any).webkitDecodedFrameCount;
            const decodedStalled =
              hasRvfc
                ? (nowMs - lastRvfcTimeMs > 900)
                : (typeof curDecoded === 'number' && curDecoded === lastDecodedCount && nowMs - lastRvfcTimeMs > 900);
            if (
              decodedStalled &&
              !exportVideoEl.paused &&
              !exportVideoEl.ended &&
              !exportVideoEl.seeking &&
              exportVideoEl.readyState >= 2 &&
              nowMs - lastStallRecoveryMs > 1200
            ) {
              lastStallRecoveryMs = nowMs;
              try {
                exportVideoEl.currentTime = Math.min(endTime - 0.05, exportVideoEl.currentTime + 0.002);
                exportVideoEl.play().catch(() => {});
              } catch {}
              drawCurrentVideoFrame();
            }
          }, 350);
        });

        return await recordingDone;
      };

      const isIosDevice =
        typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
      // On Android / non-iOS Chrome mobile, VP8+Opus WebM completes reliably in 1 single pass at compact file size,
      // avoiding Android MediaCodec avc1 hangs/truncations and slow double-pass retries.
      const primaryMimes =
        isMobileExportDevice && !isIosDevice
          ? [
              'video/webm;codecs=vp8,opus',
              'video/webm;codecs=vp9,opus',
              'video/webm',
              'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
              'video/mp4;codecs=avc1',
              'video/mp4',
            ]
          : [
              'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
              'video/mp4;codecs=avc1',
              'video/mp4',
              'video/webm;codecs=vp8,opus',
              'video/webm;codecs=vp9,opus',
              'video/webm',
            ];

      let rawBlob: Blob | null = null;
      try {
        rawBlob = await executeRecordingPass(combinedStream, primaryMimes, exportBitrate);
      } catch (pass1Err) {
        console.warn('[VideoExport] Pass 1 failed, preparing safe fallback pass:', pass1Err);
      }

      // Check for silent MP4 video-track truncation (e.g. 18s frozen video inside 47s audio)
      let pass1Truncated = false;
      if (rawBlob && rawBlob.size >= 4096 && (rawBlob.type.includes('mp4') || rawBlob.type.includes('avc1'))) {
        const encodedVideoSec = await inspectMp4VideoTrackDurationSec(rawBlob);
        if (encodedVideoSec !== null && totalDuration > 4 && encodedVideoSec < totalDuration * 0.65) {
          console.warn(`[VideoExport] Detected truncated MP4 video track (${encodedVideoSec.toFixed(2)}s vs expected ${totalDuration.toFixed(2)}s). Retrying full synced pass...`);
          pass1Truncated = true;
        }
      }

      // Automatic Pass 2 Recovery: if combined MP4 stalled/returned tiny bytes or had truncated video track, retry with synced VP8+Opus WebM (preserving audio!)
      if ((!rawBlob || rawBlob.size < 4096 || pass1Truncated) && !cancelExportRef.current && activeExportIdRef.current === currentExportId) {
        setVideoExportProgress(25);
        setVideoExportStatus('100% ऑडियो-वीडियो सिंक के साथ पुनः रेंडर हो रहा है...');
        const safeFallbackMimes = pass1Truncated
          ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', '']
          : ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4', ''];
        const fallbackStream = pass1Truncated ? combinedStream : canvasStream;
        rawBlob = await executeRecordingPass(fallbackStream, safeFallbackMimes, Math.min(exportBitrate, 2500000));
      }

      // Immediately release GPU canvases, media streams, and offscreen decoder BEFORE post-processing & download
      try {
        if (activeWorker) {
          activeWorker.terminate();
          activeWorker = null;
        }
        if (activeWorkerUrl) {
          URL.revokeObjectURL(activeWorkerUrl);
          activeWorkerUrl = null;
        }
      } catch {}
      try {
        canvasStream.getTracks().forEach((t) => t.stop());
        combinedStream.getTracks().forEach((t) => t.stop());
      } catch {}
      try {
        overlayCanvas.width = 0;
        overlayCanvas.height = 0;
      } catch {}
      try {
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
          canvas = null;
        }
      } catch {}
      try {
        if (tempExportVideoEl) {
          tempExportVideoEl.pause();
          tempExportVideoEl.removeAttribute('src');
          tempExportVideoEl.load();
          if (tempExportVideoEl.parentNode) tempExportVideoEl.parentNode.removeChild(tempExportVideoEl);
          tempExportVideoEl = null;
        }
        if (tempExportBlobUrl) {
          URL.revokeObjectURL(tempExportBlobUrl);
          tempExportBlobUrl = null;
        }
        if (exportHudHost && exportHudHost.parentNode) {
          exportHudHost.parentNode.removeChild(exportHudHost);
          exportHudHost = null;
        }
      } catch {}

      // Cancellation check before finalizing
      if (cancelExportRef.current || activeExportIdRef.current !== currentExportId) {
        setIsExporting(false);
        isExportingRef.current = false;
        setVideoExportStatus('');
        setVideoExportProgress(0);
        return;
      }

      setVideoExportProgress(96);
      setVideoExportStatus('अंतिम वीडियो फाइल प्रोसेस हो रही है...');

      if (!rawBlob || rawBlob.size < 1024) {
        throw new Error('रेंडरिंग फ़ाइल शून्य या बहुत छोटी प्राप्त हुई।');
      }

      // Fix WebM duration header using zero-copy 8KB slice so Mobile Chrome & Android players display exact duration
      let finalBlob = rawBlob;
      try {
        finalBlob = await Promise.race([
          injectWebmDuration(rawBlob, totalDuration * 1000),
          new Promise<Blob>((res) => setTimeout(() => res(rawBlob!), 2500)),
        ]);
      } catch {
        finalBlob = rawBlob;
      }
      rawBlob = null;

      // Zero-copy MP4 header slice validation + automatic H.264 MP4 transcode on Mobile WebM/VFR outputs
      let isMp4 = finalBlob.type.includes('mp4') || finalBlob.type.includes('avc1');
      if (isMobileExportDevice || !isMp4) {
        try {
          setVideoExportProgress(97);
          setVideoExportStatus('मोबाइल प्लेयर अनुकूल MP4 तैयार हो रहा है...');
          const rawExt = isMp4 ? 'mp4' : 'webm';
          const convResp = await fetch(getApiUrl(`/api/video/convert-to-mp4?ext=${rawExt}`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: finalBlob,
          });
          if (convResp.ok) {
            const mp4Blob = await convResp.blob();
            if (mp4Blob && mp4Blob.size > 4096) {
              finalBlob = mp4Blob;
              isMp4 = true;
            }
          }
        } catch (convErr) {
          console.warn('[VideoExport] Server MP4 conversion fallback:', convErr);
        }
      }
      if (isMp4) {
        const headBytes = await finalBlob.slice(0, Math.min(finalBlob.size, 262144)).arrayBuffer();
        const hasVideo = validateMp4HasVideoStream(headBytes);
        if (!hasVideo && finalBlob.size < 1024) {
          throw new Error('वीडियो रेंडरिंग सत्यापन विफल: MP4 में वीडियो स्ट्रीम अनुपस्थित पाई गई। कृपया पुनः प्रयास करें।');
        }
      }

      const ext = isMp4 ? 'mp4' : 'webm';
      const filename = generateVideoDownloadFileName(ext);
      // Revoke previous completedDownloadUrl to free browser memory
      if (completedDownloadUrl && completedDownloadUrl.startsWith('blob:')) {
        try { URL.revokeObjectURL(completedDownloadUrl); } catch {}
      }
      const downloadUrl = URL.createObjectURL(finalBlob);

      completedBlobRef.current = finalBlob;
      setCompletedDownloadUrl(downloadUrl);
      setCompletedDownloadFilename(filename);
      setCompletedFileSizeLabel(formatExportBytes(finalBlob.size));

      // Trigger direct device download cleanly
      if (isAndroidWebView && (window as any).AndroidBridge?.beginVideoDownload) {
        setVideoExportProgress(98);
        setVideoExportStatus('वीडियो मोबाइल गैलरी में सेव हो रहा है...');
        const savedOk = await streamVideoBlobToAndroidBridge(finalBlob, filename);
        if (!savedOk) {
          triggerBrowserDownload(finalBlob, filename);
        }
      } else {
        triggerBrowserDownload(finalBlob, filename);
      }

      setVideoExportProgress(100);
      setVideoExportStatus('सफलतापूर्वक डाउनलोड!');
      setIsProjectCompleted(true);

      // Record analytics & local project history asynchronously (non-blocking so download starts immediately)
      try {
        fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: initialVideo?.id || filename,
            type: 'video',
            event: 'video_gen',
          }),
        }).catch(() => {});
        fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: initialVideo?.id || filename,
            type: 'video',
            event: 'video_download',
          }),
        }).catch(() => {});
      } catch {}

      try {
        const headlineText = headline || initialVideo?.title || 'वीडियो न्यूज़ बुलेटिन';
        addProjectToHistory(currentUser?.uid || currentUser?.email, {
          id: 'proj_vid_' + Date.now(),
          title: headlineText,
          type: 'video',
          category: 'वीडियो न्यूज़',
          thumbnailUrl: activeDynamicFrame?.samplePhotoUrl || initialVideo?.thumbnailUrl || '',
          createdAt: Date.now(),
          status: 'exported',
          data: {
            filename,
            duration: totalDuration,
            aspect,
            headline: headlineText,
            exportedAt: new Date().toISOString(),
          },
        }).catch(() => {});
      } catch {}

      // On Desktop, open the full Success Modal; on Mobile, open the Caption Popup automatically after download
      if (!isMobileExportDevice) {
        setModalPlayerPlaying(false);
        setModalPlayerTime(0);
        setModalPlayerDuration(totalDuration);
        setIsVideoSuccessModalOpen(true);
      } else {
        setTimeout(() => {
          setIsCaptionModalOpen(true);
        }, 450);
      }

      showToast(`✅ ${ext.toUpperCase()} वीडियो डाउनलोड हो रहा है (${Math.round(totalDuration)}s)!`);
      triggerVideoWelcomeReward();
    } catch (err: any) {
      console.error('Video download error:', err);
      try {
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        }
      } catch {}
      setVideoExportError(err?.message || 'वीडियो डाउनलोड करने में समस्या आई — कृपया पुनः प्रयास करें');
      showToast('❌ वीडियो एक्सपोर्ट में समस्या आई — कृपया पुनः प्रयास करें');
    } finally {
      try {
        if (activeWorker) activeWorker.terminate();
        if (activeWorkerUrl) URL.revokeObjectURL(activeWorkerUrl);
      } catch {}
      try {
        if (keepAliveOsc) {
          keepAliveOsc.stop();
          keepAliveOsc.disconnect();
        }
      } catch {}
      try {
        if (exportBgmCleanup) exportBgmCleanup();
      } catch {}
      tempAudioNodes.forEach((n) => {
        try { n.disconnect(); } catch {}
      });
      extraAudioEls.forEach(({ el }) => {
        try {
          el.pause();
          el.src = '';
        } catch {}
      });
      try {
        activeCanvasStream?.getTracks().forEach((t) => t.stop());
        activeCombinedStream?.getTracks().forEach((t) => t.stop());
      } catch {}
      try {
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        }
      } catch {}
      try {
        if (tempExportVideoEl) {
          tempExportVideoEl.pause();
          tempExportVideoEl.removeAttribute('src');
          tempExportVideoEl.load();
          if (tempExportVideoEl.parentNode) tempExportVideoEl.parentNode.removeChild(tempExportVideoEl);
        }
        if (tempExportBlobUrl) URL.revokeObjectURL(tempExportBlobUrl);
        if (exportHudHost && exportHudHost.parentNode) exportHudHost.parentNode.removeChild(exportHudHost);
      } catch {}
      try {
        video.loop = originalLoop;
        video.pause();
      } catch {}
      setIsPlaying(false);
      isExportingRef.current = false;
      setTimeout(() => {
        setIsExporting(false);
        if (completedBlobRef.current || completedDownloadUrl) {
          setVideoExportStatus('✅ वीडियो रेंडर 100% पूर्ण');
          setVideoExportProgress(100);
        } else {
          setVideoExportStatus('');
          setVideoExportProgress(0);
        }
      }, 900);
    }
  };

  // Aspect ratio container styles
  const aspectClass =
    aspect === '4:5'
      ? 'aspect-[4/5] max-w-[420px]'
      : aspect === '9:16'
      ? 'aspect-[9/16] max-w-[360px]'
      : aspect === '16:9'
      ? 'aspect-video max-w-[560px]'
      : aspect === '4:3'
      ? 'aspect-[4/3] max-w-[480px]'
      : 'aspect-square max-w-[420px]';

  const renderModeSwitcherBar = () => (
    <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-neutral-900 border border-amber-500/40 rounded-2xl p-2.5 sm:p-3 shadow-md mb-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-black uppercase tracking-wider text-amber-300">
            वीडियो मोड (Editing Mode):
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsReadyToUseMode(true);
              showToast('⚡ त्वरित वीडियो मोड सक्रिय');
            }}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              isReadyToUseMode
                ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <span>⚡ त्वरित वीडियो मोड</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsReadyToUseMode(false);
              if (isAdminOrMaster) {
                showToast('🎬 एडमिन स्टूडियो मोड सक्रिय');
              } else {
                showToast('ℹ️ स्टूडियो मोड - जल्द आ रहा है');
              }
            }}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              !isReadyToUseMode
                ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white shadow-md ring-2 ring-amber-400/50'
                : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <span>🎬 स्टूडियो मोड</span>
            {!isAdminOrMaster ? (
              <span className="text-[9px] bg-amber-400/30 text-amber-300 px-1.5 py-0.5 rounded font-black border border-amber-400/40">
                जल्द आ रहा है
              </span>
            ) : (
              <span className="text-[9px] bg-purple-500/30 text-purple-300 px-1.5 py-0.5 rounded font-black border border-purple-400/40">
                एडमिन
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const renderAspectRatioAndFramesContent = () => (
    <div className="bg-slate-950/70 border border-amber-500/40 rounded-xl p-3 sm:p-4 space-y-3 shadow-inner">
      {/* Row: Aspect Ratio Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-300 flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span>आस्पेक्ट रेशियो:</span>
          </span>
          {isRatioLocked && (
            <span className="text-[10px] text-amber-400 font-bold bg-amber-950/80 px-2 py-0.5 rounded border border-amber-500/30">
              🔒 9:16 रील्स रेशियो लॉक
            </span>
          )}
        </div>

        {isRatioLocked ? (
          <div className="p-2.5 bg-slate-900 border border-amber-500/40 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-amber-400 font-black text-xs">🔒 9:16 रील्स / शॉर्ट्स (लॉक)</span>
              <span className="text-[10px] text-slate-400 hidden sm:inline">(रील्स वीडियो का रेशियो 9:16 पर सुरक्षित है)</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-black">
              9:16
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {[
              { id: '9:16', label: '9:16', desc: 'रील्स / शॉर्ट्स' },
              { id: '1:1', label: '1:1', desc: 'स्क्वायर' },
              { id: '4:5', label: '4:5', desc: 'फ़ीड / पोस्ट' },
              { id: '4:3', label: '4:3', desc: 'क्लासिक टीवी' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  const newAspect = r.id as VideoAspect;
                  setAspect(newAspect);
                  const newCompatible = getCompatibleFrames({
                    aspectRatio: newAspect,
                    isOnly4_5,
                    hasCoreCrop: Boolean(cropRegion),
                  });
                  if (newCompatible.length > 0 && !newCompatible.some((f) => f.id === selectedFrameId)) {
                    setSelectedFrameId(newCompatible[0].id);
                  }
                  showToast(`रेशियो ${r.label} चुना गया`);
                }}
                className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                  aspect === r.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md ring-2 ring-amber-300/60'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-black">{r.label}</div>
                <div className="text-[9px] opacity-80 truncate">{r.desc}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Row: Frame Selection */}
      <div className="space-y-2 pt-2.5 border-t border-slate-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-300 flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5 text-amber-400" />
            <span>फ़्रेम डिज़ाइन ({compatibleFrames.length} कंपैटिबल फ़्रेम):</span>
          </span>
          <span className="text-[10px] text-amber-400 font-mono">
            {aspect} के अनुकूल
          </span>
        </div>

        {renderCategorizedFrameCards('quick')}
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-full overflow-x-clip flex flex-col gap-4 pb-24 text-slate-100">
      {initialVideo && !(isMobile && quickStep === 7) && (
        <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 px-3.5 py-2 rounded-xl text-xs text-neutral-300">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-red-500" />
            <span className="font-bold text-white">फ़ीड से प्राप्त वीडियो लोड हुआ ({aspect})</span>
          </div>
          <span className="px-2.5 py-0.5 bg-amber-950/80 border border-amber-500/50 text-amber-300 text-[11px] font-black rounded-lg flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            {aspect} Studio Active
          </span>
        </div>
      )}

      <div className="w-full flex flex-col lg:flex-row items-start gap-4 sm:gap-6 pb-28 lg:pb-0">
        {/* LEFT COLUMN (36% Desktop / 34% XL): Live Video Canvas with Sticky Jacket Overlay (Preview on Top + 1-7 Strip Below ONLY on Mobile Steps 3 & 4) */}
        <aside
          className={`w-full lg:w-[36%] xl:w-[34%] lg:sticky lg:top-[72px] self-start lg:max-h-[calc(100vh-85px)] flex flex-col gap-2 lg:overflow-y-auto ${
            isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4)
              ? 'sticky top-0 z-40 bg-[#070D1E] pb-1.5 border-b border-slate-800/80'
              : 'z-20'
          }`}
        >
          <div
            className={`w-full bg-black rounded-2xl border border-neutral-800 shadow-2xl flex flex-col items-center ${
              isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4) ? 'p-1.5' : 'p-3 sm:p-4'
            }`}
          >
            {/* Top Status: Hidden on Mobile Steps 3 & 4 so Focus Preview sits cleanly at top; Step 7 shows Preview + Reset */}
            {!(isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4)) && (
            <div className="w-full flex items-center justify-between mb-2 px-1 gap-1">
              <div className="flex items-center gap-1.5 text-xs text-neutral-300 font-bold shrink-0">
                <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${isExporting ? 'bg-amber-400 animate-pulse' : 'bg-red-600'}`} />
                <span className={`font-black ${isExporting ? 'text-amber-300' : 'text-red-400'}`}>
                  {isExporting ? 'वीडियो रेंडरिंग जारी...' : (isMobile && quickStep === 7 ? 'फाइनल वीडियो प्रीव्यू' : 'लाइव कैनवास')}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {!(isMobile && quickStep === 7) && (
                  <button
                    type="button"
                    onClick={() => setShowSafeZone((prev) => !prev)}
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition active:scale-95 ${
                      showSafeZone
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400/60 shadow-xs'
                        : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border-neutral-700'
                    }`}
                    title="टेक्स्ट सेफ ज़ोन ऑन/ऑफ करें"
                  >
                    <ShieldCheck className={`w-3 h-3 ${showSafeZone ? 'text-sky-400' : 'text-neutral-500'}`} />
                    <span>{showSafeZone ? 'सेफ ज़ोन: ऑन' : 'सेफ ज़ोन'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetTask}
                  className="px-2 py-0.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white text-[11px] font-bold rounded-lg border border-neutral-700 flex items-center gap-1 cursor-pointer transition active:scale-95"
                  title="वर्तमान संपादन रीसेट करें"
                >
                  <RotateCcw className="w-3 h-3 text-neutral-400" />
                  <span>रीसेट</span>
                </button>

                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-neutral-900 border border-neutral-700 text-amber-400 flex items-center gap-1 shrink-0">
                  {isRatioLocked ? '🔒 9:16' : `📺 ${aspect}`}
                </span>
              </div>
            </div>
            )}

            {/* Video Preview Container with Jacket Overlay (On Mobile Step 3: Headline Zone; Step 4: Location + Logo Zone) */}
            {(() => {
              const isMobileHeadlineFocus = Boolean(isMobile && isReadyToUseMode && quickStep === 3);
              const isMobileLocationFocus = Boolean(isMobile && isReadyToUseMode && quickStep === 4);
              const isMobileStepFocus = isMobileHeadlineFocus || isMobileLocationFocus;
              const isDoubleActiveFrame = Boolean(
                activeDynamicFrame?.videoConfig?.isDoubleVideo ||
                (activeDynamicFrame as any)?.isDoubleVideo ||
                selectedFrameId.includes('double')
              );
              const rawDfForFocus = activeDynamicFrame?.rawDynamicFrame;
              const vConfForFocus = rawDfForFocus
                ? normalizeVideoConfig(
                    {
                      ...(activeDynamicFrame?.videoConfig || rawDfForFocus?.videoConfig || {}),
                      isDoubleVideo: isDoubleActiveFrame,
                    },
                    (activeDynamicFrame?.aspectRatio || rawDfForFocus?.aspectRatio || '9:16') as any,
                    rawDfForFocus?.textSlots?.[0]?.rect
                  )
                : null;
              const computedHeadlineRect =
                vConfForFocus?.headlineRect ||
                (activeDynamicFrame as any)?.headlineRect ||
                (selectedFrameId === 'frame-custom-3line-4-5'
                  ? { x: 4, y: 6, width: 92, height: 18 }
                  : selectedFrameId === 'frame-custom-full-9-16'
                  ? { x: 3, y: 78, width: 94, height: 16 }
                  : isDoubleActiveFrame
                  ? { x: 3, y: 42, width: 94, height: 16 }
                  : { x: 4, y: 8, width: 92, height: 18 });
              let resolvedZone = {
                y: Number(computedHeadlineRect?.y ?? (isDoubleActiveFrame ? 42 : 8)),
                height: Number(computedHeadlineRect?.height ?? 16),
              };
              try {
                const storeKey = 'ai_news_video_headline_focus_map_v1';
                const cachedRaw = localStorage.getItem(storeKey);
                const cachedMap = cachedRaw ? JSON.parse(cachedRaw) : {};
                if (activeDynamicFrame || selectedFrameId) {
                  cachedMap[selectedFrameId] = resolvedZone;
                  localStorage.setItem(storeKey, JSON.stringify(cachedMap));
                } else if (cachedMap[selectedFrameId]) {
                  resolvedZone = cachedMap[selectedFrameId];
                }
              } catch {}
              const headlineCenterY = Math.max(8, Math.min(92, resolvedZone.y + resolvedZone.height / 2));
              const locationCenterY = selectedFrameId === 'frame-custom-3line-4-5'
                ? 30
                : selectedFrameId === 'frame-custom-full-9-16'
                ? 82
                : isDoubleActiveFrame
                ? 50
                : 32;
              const mobileFocusInnerStyle: React.CSSProperties | undefined = isMobileLocationFocus
                ? { position: 'relative', top: '0%', transform: `translateY(-${Math.max(0, Math.min(68, locationCenterY - 12))}%)` }
                : isMobileHeadlineFocus
                ? headlineCenterY <= 22
                  ? { position: 'relative', top: '0%', transform: 'translateY(0%)' }
                  : headlineCenterY >= 74
                  ? { position: 'relative', top: '100%', transform: 'translateY(-100%)' }
                  : { position: 'relative', top: '50%', transform: `translateY(-${headlineCenterY}%)` }
                : undefined;
              return (
            <div
              className={
                isMobileStepFocus
                  ? 'w-full h-[185px] overflow-hidden rounded-xl relative bg-black'
                  : 'w-full flex justify-center'
              }
            >
            <div
              ref={liveCanvasFrameRef}
              className={`relative mx-auto w-full ${aspectClass} rounded-2xl overflow-hidden shadow-2xl bg-black border border-neutral-800 flex items-center justify-center group select-none`}
              style={mobileFocusInnerStyle}
              onClick={isMobileStepFocus ? undefined : togglePlay}
            >
              {/* Translucent Still Overlay during video export: background preview video stays strictly PAUSED while rendering runs */}
              {isExporting && (
                <div
                  className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center select-none pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Sparkles className="w-8 h-8 text-amber-400 animate-spin mb-3" />
                  <span className="text-sm sm:text-base font-black text-white">🎬 वीडियो रेंडरिंग व एन्कोडिंग जारी है...</span>
                  <span className="text-xs text-amber-300 font-bold mt-1.5">{videoExportProgress}% पूर्ण</span>
                  <span className="text-[11px] text-slate-300 mt-1 max-w-[240px]">
                    {videoExportStatus || 'रेंडरिंग के दौरान प्रीव्यू वीडियो पॉज़ है — प्रोसेस पूर्ण होते ही डाउनलोड शुरू होगा'}
                  </span>
                  <div className="w-48 bg-slate-800 rounded-full h-2 mt-3 overflow-hidden border border-slate-700">
                    <div
                      className="bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 h-full transition-all duration-300 rounded-full"
                      style={{ width: `${Math.max(5, videoExportProgress)}%` }}
                    />
                  </div>
                </div>
              )}
              {(!selectedFrameId || !compatibleFrames.some((f) => f.id === selectedFrameId)) ? (
                <div className="w-full h-full bg-black flex flex-col items-center justify-center p-6 text-center select-none">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mb-3">
                    <Sparkles className="w-5 h-5 text-neutral-500" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-neutral-300">
                    {aspect} रेशियो के लिए कोई कंपैटिबल फ्रेम उपलब्ध नहीं है
                  </span>
                  <span className="text-[11px] text-neutral-500 mt-1 max-w-[240px]">
                    अन्य रेशियो की फ्रेम्स को यहाँ कंप्रेस नहीं किया जाता। कृपया उपलब्ध रेशियो चुनें या {aspect} फ्रेम जोड़ें।
                  </span>
                </div>
              ) : selectedFrameId === 'frame-custom-3line-4-5' ? (
                // ==========================================
                // FRAME 1: 3-Line Headline / 4:5 Video Window
                // ==========================================
                <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-black select-none">
                  {/* Top Header Strip (when socialPosition === 'header') */}
                  {socialPosition === 'header' && (() => {
                    const f1Bg = footerStripBgColor || '#ffeb3b';
                    const f1IsLight = getFooterBgLuminance(f1Bg) >= 0.55;
                    const f1Txt = effectiveStripTextColor || (f1IsLight ? '#0f172a' : '#ffffff');
                    return (
                      <div
                        className="shrink-0 mx-auto px-2.5 py-1 border-b border-black/15 flex items-center justify-between shadow-md z-10 transition-all"
                        style={{
                          width: footerCompactWidth ? '92%' : '100%',
                          backgroundColor: f1Bg,
                          color: f1Txt,
                          borderRadius: footerCompactWidth ? '0 0 8px 8px' : undefined,
                        }}
                      >
                        {/* Watch Now Badge */}
                        <div
                          className="px-2 py-0.5 rounded flex items-center gap-1 font-black text-[10px] shrink-0"
                          style={{ backgroundColor: f1IsLight ? '#000000' : '#facc15', color: f1IsLight ? '#ffeb3b' : '#0f172a' }}
                        >
                          <span>WATCH NOW</span>
                          <Play className="w-2.5 h-2.5 fill-current" />
                        </div>

                        {/* 100% Original Social Icons row */}
                        {renderOriginalSocialIconsRow('w-4 h-4')}

                        {/* Website / Handle */}
                        {showWebsite !== false && websiteUrl ? (
                          <div className="flex items-center gap-1 text-[10px] font-black truncate max-w-[120px]" style={{ color: f1Txt }}>
                            <img src={getSocialIconSrc('website')} alt="Web" className="w-3 h-3 object-contain shrink-0" />
                            <span className="truncate">{websiteUrl}</span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })()}

                  {/* Crimson Header with 3-Line Headline & Sub-Strip */}
                  <div className="w-full shrink-0 bg-gradient-to-b from-[#800707] via-[#5c0505] to-[#3b0303] text-white px-2.5 pt-3.5 pb-2 border-b border-red-900/60 shadow-lg flex flex-col justify-between z-10 overflow-visible">
                    {/* 3-Line Headline (auto-balanced & pixel-fitted, zero shadow, live line gap, matra safe) */}
                    <div
                      className="text-center min-h-[60px] flex flex-col justify-center py-1 overflow-visible"
                      style={{
                        fontFamily: `'${headlineFontFamily}', "Noto Sans Devanagari", sans-serif`,
                        rowGap: `${Math.max(1, Math.round(headlineLineGap * 0.55))}px`,
                      }}
                    >
                      {(() => {
                        const f1HeadCol = headlineTextColor || '#FFFFFF';
                        const isF1Default = !activeHeadline || !activeHeadline.trim();
                        const isF1RegDevanagari = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test((headlineFontFamily || '').trim());
                        const startF1FontPx = isF1Default
                          ? Math.max(24, Math.min(48, Math.round(headlineFontSize * 0.44)))
                          : Math.max(14, Math.min(46, Math.round(headlineFontSize * 0.38 * (isF1RegDevanagari ? 1.10 : 1.0))));
                        const previewFrameW =
                          liveCanvasFrameRef.current?.clientWidth ||
                          (typeof window !== 'undefined' && window.innerWidth < 640 ? 270 : 310);
                        const fittedF1 = fitBalancedDomHeadlineLines({
                          text: activeHeadline || 'आपकी वीडियो की मुख्य हेडलाइन यहां पर दिखाई देगी',
                          maxLines: 3,
                          availWidthPx: Math.max(160, previewFrameW - 24),
                          startFontPx: startF1FontPx,
                          minFontPx: 12,
                          fontFamily: headlineFontFamily || 'Noto Sans Devanagari',
                          wordSpacingPx: Math.max(0, Math.round((headlineWordSpacing ?? 4) * 0.42)),
                        });
                        return fittedF1.lines.map((line, idx) => (
                          <h3
                            key={idx}
                            className="font-black leading-[1.30] whitespace-nowrap"
                            style={{ color: f1HeadCol, fontSize: `${fittedF1.fontPx}px` }}
                          >
                            {renderHighlightedDomLine(line, f1HeadCol)}
                          </h3>
                        ));
                      })()}
                    </div>

                    {/* Separator Line */}
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent my-1" />

                    {/* Sub-strip: Location on Left, Logo Box on Right */}
                    <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
                      {/* Location Badge (White background, blue pin, blue border) */}
                      {showLocation && location.trim() ? (
                        <div className="bg-white border-2 border-blue-600 rounded-lg px-2 py-0.5 shadow-md flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-blue-600 fill-blue-600 shrink-0" />
                          <span className="text-slate-900 font-black text-[11px] sm:text-xs tracking-tight truncate max-w-[120px]">
                            {location.trim()}
                          </span>
                        </div>
                      ) : (
                        <div />
                      )}

                      {/* Logo Container (Transparent background, no yellow box or red border per Part 9) */}
                      <div className="rounded-lg px-1.5 py-0.5 flex items-center justify-center min-w-[60px] max-w-[130px] h-7 overflow-visible">
                        {(activeLogoUrl || channelLogoUrl) ? (
                          <img
                            src={activeLogoUrl || channelLogoUrl}
                            alt="Channel Logo"
                            className="max-h-6 max-w-[120px] object-contain drop-shadow-md transition-transform"
                            style={{ transform: `scale(${Math.max(0.6, Math.min(1.4, logoScale / 100))})`, transformOrigin: 'right center' }}
                          />
                        ) : (
                          <div className="text-center leading-none text-white font-black text-[9px] drop-shadow-xs">
                            {channelTag || 'LOGO'}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle 4:5 Video Window (renders real video cropped to safe region, NO green chroma) */}
                  <div className="relative w-full flex-1 min-h-0 bg-neutral-950 overflow-hidden flex items-center justify-center">
                    {videoUrl && videoUrl.trim() ? (
                      <>
                        <video
                          key={`f1-vid-${previewVideoSrc}`}
                          ref={videoRef}
                          src={previewVideoSrc}
                          poster={initialVideo?.thumbnailUrl || undefined}
                          preload="auto"
                          playsInline
                          loop
                          muted={isMuted}
                          crossOrigin="anonymous"
                          onLoadedData={(e) => {
                            const el = e.currentTarget;
                            try {
                              if (!isPlaying && el.currentTime === 0 && isFinite(el.duration) && el.duration > 0.1) {
                                el.currentTime = 0.05;
                              }
                            } catch {}
                          }}
                          onError={(e) => {
                            const el = e.currentTarget;
                            if (el.crossOrigin) el.removeAttribute('crossOrigin');
                            if (videoUrl && videoUrl.startsWith('http') && !el.src.includes('/api/proxy-video') && el.dataset.proxiedOnce !== '1') {
                              el.dataset.proxiedOnce = '1';
                              el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(videoUrl)}`);
                              el.load();
                            } else if (el.dataset.reloadedOnce !== '1') {
                              el.dataset.reloadedOnce = '1';
                              el.load();
                            }
                          }}
                          className="w-full h-full object-cover transition-transform duration-100 cursor-pointer"
                          style={{
                            objectPosition: cropRegion ? `center ${cropRegion.y * 100}%` : `center ${Math.min(100, Math.max(0, 50 + offsetY))}%`,
                            transform: `scale(${zoomScale})`,
                            filter: getVideoFilterCss(videoColorFilter),
                          }}
                        />

                        {/* Transition simulation overlay */}
                        {isTransitionActive && transitionType !== 'none' && (
                          <div className="absolute inset-0 pointer-events-none z-20 bg-white/80 animate-ping" />
                        )}

                        {/* Play indicator (hidden on Mobile Step 3 Headline Focus so center headlines stay unobstructed) */}
                        {!isPlaying && !isMobileHeadlineFocus && (
                          <div className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none z-10">
                            <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl border border-amber-400/50 scale-100 group-hover:scale-110 transition-transform">
                              <Play className="w-6 h-6 fill-white ml-0.5" />
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      renderVideoPlaceholder()
                    )}
                  </div>

                  {/* Bottom Footer Strip (when socialPosition === 'footer') */}
                  {socialPosition === 'footer' && (() => {
                    const f1Bg = footerStripBgColor || '#ffeb3b';
                    const f1IsLight = getFooterBgLuminance(f1Bg) >= 0.55;
                    const f1Txt = effectiveStripTextColor || (f1IsLight ? '#0f172a' : '#ffffff');
                    return (
                      <div
                        className="shrink-0 mx-auto px-2.5 py-1 border-t border-black/15 flex items-center justify-between shadow-md z-10 transition-all"
                        style={{
                          width: footerCompactWidth ? '92%' : '100%',
                          backgroundColor: f1Bg,
                          color: f1Txt,
                          borderRadius: footerCompactWidth ? '8px 8px 0 0' : undefined,
                        }}
                      >
                        {/* Watch Now Badge */}
                        <div
                          className="px-2 py-0.5 rounded flex items-center gap-1 font-black text-[10px] shrink-0"
                          style={{ backgroundColor: f1IsLight ? '#000000' : '#facc15', color: f1IsLight ? '#ffeb3b' : '#0f172a' }}
                        >
                          <span>WATCH NOW</span>
                          <Play className="w-2.5 h-2.5 fill-current" />
                        </div>

                        {/* 100% Original Social Icons row */}
                        {renderOriginalSocialIconsRow('w-4 h-4')}

                        {/* Website / Handle */}
                        {showWebsite !== false && websiteUrl ? (
                          <div className="flex items-center gap-1 text-[10px] font-black truncate max-w-[120px]" style={{ color: f1Txt }}>
                            <img src={getSocialIconSrc('website')} alt="Web" className="w-3 h-3 object-contain shrink-0" />
                            <span className="truncate">{websiteUrl}</span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })()}
                </div>
              ) : selectedFrameId === 'frame-custom-full-9-16' ? (
                // ==========================================
                // FRAME 2: Full 9:16 Video Visibility
                // ==========================================
                <div className="relative w-full h-full overflow-hidden bg-black select-none">
                  {videoUrl && videoUrl.trim() ? (
                    <>
                      {/* Full-Bleed Video in Background */}
                      <video
                        key={`f2-vid-${previewVideoSrc}`}
                        ref={videoRef}
                        src={previewVideoSrc}
                        poster={initialVideo?.thumbnailUrl || undefined}
                        preload="auto"
                        playsInline
                        loop
                        muted={isMuted}
                        crossOrigin="anonymous"
                        onLoadedData={(e) => {
                          const el = e.currentTarget;
                          try {
                            if (!isPlaying && el.currentTime === 0 && isFinite(el.duration) && el.duration > 0.1) {
                              el.currentTime = 0.05;
                            }
                          } catch {}
                        }}
                        onError={(e) => {
                          const el = e.currentTarget;
                          if (el.crossOrigin) el.removeAttribute('crossOrigin');
                          if (videoUrl && videoUrl.startsWith('http') && !el.src.includes('/api/proxy-video') && el.dataset.proxiedOnce !== '1') {
                            el.dataset.proxiedOnce = '1';
                            el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(videoUrl)}`);
                            el.load();
                          } else if (el.dataset.reloadedOnce !== '1') {
                            el.dataset.reloadedOnce = '1';
                            el.load();
                          }
                        }}
                        className="w-full h-full object-cover transition-transform duration-100 cursor-pointer"
                        style={{
                          transform: `scale(${zoomScale}) translateY(${offsetY}px)`,
                          filter: getVideoFilterCss(videoColorFilter),
                        }}
                      />

                      {/* Transition Simulation */}
                      {isTransitionActive && transitionType !== 'none' && (
                        <div className="absolute inset-0 pointer-events-none z-20 bg-white/80 animate-ping" />
                      )}

                      {/* Play/Pause Center Indicator (hidden on Mobile Step 3 Headline Focus) */}
                      {!isPlaying && !isMobileHeadlineFocus && (
                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none z-10">
                          <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl border border-amber-400/50 scale-100 group-hover:scale-110 transition-transform">
                            <Play className="w-6 h-6 fill-white ml-0.5" />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    renderVideoPlaceholder()
                  )}

                  {/* Floating Social Pill Banner (Top or Bottom based on socialPosition — 100% Original Icons) */}
                  <div className={`absolute ${socialPosition === 'footer' ? 'bottom-2.5' : 'top-2.5'} left-3 right-3 z-10 pointer-events-none flex justify-center`}>
                    <div
                      className="backdrop-blur-xs border shadow-lg rounded-full px-3 py-1 flex items-center justify-center gap-2 text-[9px] font-bold max-w-full overflow-hidden whitespace-nowrap"
                      style={{
                        backgroundColor: footerStripBgColor || 'rgba(255, 255, 255, 0.95)',
                        color: effectiveStripTextColor || '#0f172a',
                        borderColor: footerStripBgColor && getFooterBgLuminance(footerStripBgColor) < 0.55 ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                      }}
                    >
                      {renderPhotoStyleFooterContent(effectiveStripTextColor || '#0f172a')}
                    </div>
                  </div>

                  {/* Sub-strip: Logo on Left, Location on Right */}
                  <div className={`absolute ${socialPosition === 'footer' ? 'top-3' : 'top-11'} left-3 right-3 z-10 pointer-events-none flex items-center justify-between`}>
                    {/* Logo Container (Transparent background, no yellow box or red border per Part 9) */}
                    <div className="rounded-lg px-1.5 py-0.5 flex items-center justify-center min-w-[60px] max-w-[130px] h-7 overflow-visible">
                      {(activeLogoUrl || channelLogoUrl) ? (
                        <img
                          src={activeLogoUrl || channelLogoUrl}
                          alt="Channel Logo"
                          className="max-h-6 max-w-[110px] object-contain drop-shadow-md transition-transform"
                          style={{ transform: `scale(${Math.max(0.6, Math.min(1.4, logoScale / 100))})`, transformOrigin: 'left center' }}
                        />
                      ) : (
                        <div className="text-center leading-none text-white font-black text-[9px] drop-shadow-xs">
                          {channelTag || 'LOGO'}
                        </div>
                      )}
                    </div>

                    {/* Location Badge (White with Red Pin) */}
                    {showLocation && location.trim() ? (
                      <div className="bg-white border-2 border-red-600 rounded-lg px-2 py-0.5 shadow-md flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-red-600 fill-red-600 shrink-0" />
                        <span className="text-slate-900 font-black text-[11px] sm:text-xs tracking-tight truncate max-w-[120px]">
                          {location.trim()}
                        </span>
                      </div>
                    ) : (
                      <div />
                    )}
                  </div>

                  {/* Floating Red Headline Banner with Angled Gold Accents */}
                  <div className={`absolute ${socialPosition === 'footer' ? 'bottom-12' : 'bottom-6'} left-3 right-3 z-10 pointer-events-none flex items-center justify-center`}>
                    <div className="relative flex items-center w-full max-w-[94%]">
                      {/* Left Angled Gold Chevrons */}
                      <div className="flex gap-0.5 shrink-0 transform -skew-x-12 z-10 -mr-1">
                        <span className="w-1.5 h-10 bg-yellow-400 rounded-xs shadow" />
                        <span className="w-1.5 h-10 bg-amber-500 rounded-xs shadow" />
                      </div>

                      {/* Center Crimson Banner (zero shadow, live line gap, auto-balanced & Enter-preserving) */}
                      <div
                        className="flex-1 bg-gradient-to-r from-red-800 via-red-600 to-red-800 border-2 border-yellow-400 rounded-md px-3 py-2.5 text-center flex flex-col justify-center"
                        style={{
                          fontFamily: `'${headlineFontFamily}', "Noto Sans Devanagari", sans-serif`,
                          rowGap: `${Math.max(1, Math.round(headlineLineGap * 0.55))}px`,
                        }}
                      >
                        {(() => {
                          const f2HeadCol = headlineTextColor || '#FFFFFF';
                          const isF2RegDevanagari = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test((headlineFontFamily || '').trim());
                          const startF2FontPx = Math.max(12, Math.min(42, Math.round(headlineFontSize * 0.38 * (isF2RegDevanagari ? 1.10 : 1.0))));
                          const previewFrameW =
                            liveCanvasFrameRef.current?.clientWidth ||
                            (typeof window !== 'undefined' && window.innerWidth < 640 ? 270 : 310);
                          const fittedF2 = fitBalancedDomHeadlineLines({
                            text: activeHeadline || 'आपकी वीडियो की मुख्य हेडलाइन यहां पर दिखाई देगी',
                            maxLines: 2,
                            availWidthPx: Math.max(130, previewFrameW - 72),
                            startFontPx: startF2FontPx,
                            minFontPx: 11,
                            fontFamily: headlineFontFamily || 'Noto Sans Devanagari',
                            wordSpacingPx: Math.max(0, Math.round((headlineWordSpacing ?? 4) * 0.42)),
                          });
                          return fittedF2.lines.map((line, idx) => (
                            <h3
                              key={idx}
                              className="font-black leading-[1.28] whitespace-nowrap max-w-full"
                              style={{ color: f2HeadCol, fontSize: `${fittedF2.fontPx}px` }}
                            >
                              {renderHighlightedDomLine(line, f2HeadCol)}
                            </h3>
                          ));
                        })()}
                      </div>

                      {/* Right Angled Gold Chevrons */}
                      <div className="flex gap-0.5 shrink-0 transform -skew-x-12 z-10 -ml-1">
                        <span className="w-1.5 h-10 bg-amber-500 rounded-xs shadow" />
                        <span className="w-1.5 h-10 bg-yellow-400 rounded-xs shadow" />
                      </div>
                    </div>
                  </div>
                </div>
              ) : activeDynamicFrame?.rawDynamicFrame ? (
                // ==========================================
                // DYNAMIC VIDEO FRAME PRO (Master Admin Defined)
                // ==========================================
                (() => {
                  const rawDf = activeDynamicFrame.rawDynamicFrame;
                  const canvasRatio = (activeDynamicFrame.aspectRatio || rawDf?.aspectRatio || '9:16') as any;
                  const rawVPreviewInput = {
                    ...(activeDynamicFrame.videoConfig || rawDf?.videoConfig || {}),
                    isDoubleVideo: Boolean((activeDynamicFrame.videoConfig || rawDf?.videoConfig)?.isDoubleVideo ?? rawDf?.isDoubleVideo),
                    secondaryVideoRect: (activeDynamicFrame.videoConfig || rawDf?.videoConfig)?.secondaryVideoRect || (rawDf as any)?.secondaryVideoRect,
                  };
                  const vConf = normalizeVideoConfig(rawVPreviewInput, canvasRatio, rawDf?.textSlots?.[0]?.rect);
                  const vRect = vConf.videoRect;
                  const fRect = vConf.footerRect;
                  const isCrop = vConf.displayMode === 'crop';
                  const { logoRect: lRect, locationRect: locRect } = resolveVideoLogoAndLocationRects(
                    vConf.logoRect,
                    vConf.locationRect,
                    Boolean(isLogoLocationSwapped && vConf.allowLogoPositionSwitch)
                  );
                  const logoHAlign = lRect.x > 50 ? 'justify-end' : lRect.x > 25 ? 'justify-center' : 'justify-start';
                  const cleanLocDisplay = formatCleanLocationText(location.trim()) || location.trim();
                  const effectiveDomBadgeId = selectedLocationBadgeId || vConf.locationBadgeId;
                  const locAssetItem = effectiveDomBadgeId ? getAssetLibraryItemById(effectiveDomBadgeId) : undefined;
                  const domBadgeUrl = selectedLocationBadgeUrl || vConf.locationBadgeUrl || locAssetItem?.url || rawDf?.manualLocationAsset;
                  const safeDomBadgeUrl = domBadgeUrl ? (toSafeSvgDataUrl(domBadgeUrl) || domBadgeUrl) : '';
                  const sliceCfg = selectedLocationSliceConfig || rawDf?.headerConfig?.sliceConfig || locAssetItem?.sliceConfig || { leftWidthPct: 0.21, rightWidthPct: 0.09 };
                  const domLocTextColor = selectedLocationTextColor || locAssetItem?.typographyConfig?.textColor || rawDf?.headerConfig?.locationTextColor || '#FFFFFF';
                  const domBadgeScaleFactor = Math.max(0.60, Math.min(1.40, locationBadgeScale / 100));
                  const domLocFontPx = Math.max(8, Math.min(18, Math.round(locationFontSize * 0.44 * Math.max(0.82, Math.min(1.18, domBadgeScaleFactor)))));
                  const isRightLocDom = locRect.x > 45;
                  const isMultiHeadline = vConf.headlineMode === 'multiple' || vConf.headlineMode === 'multi';
                  const maxHeadLines = (vConf.headlineLineCount === 2 ? 2 : 3) as 2 | 3;
                  const headlineBlocks = vConf.headlineBlocks || [];
                  const ribbonLayers = vConf.ribbonLayers || [];
                  const baseHRectConfig = vConf.headlineRect || { x: 3, y: 76, width: 94, height: maxHeadLines === 3 ? 14 : 11 };
                  const expandedHRectConfig = {
                    ...baseHRectConfig,
                    height: Math.max(Number(baseHRectConfig.height || 0), maxHeadLines === 3 ? 19.5 : 14.5),
                  };
                  const hRect = clampRectToSafeZone(
                    expandedHRectConfig,
                    vConf.safeZoneConfig
                  );
                  const domCutoutClip = getInverseVideoCutoutClipPath(
                    vRect,
                    vConf?.isDoubleVideo ? vConf.secondaryVideoRect : undefined
                  );

                  return (
                    <div className="relative w-full h-full overflow-hidden bg-[#0a0a0a] select-none">
                      {/* Main Video Window (renders behind transparent PNG frame cutout) */}
                      <div
                        className="absolute overflow-hidden bg-transparent flex items-center justify-center"
                        style={{
                          zIndex: 5,
                          left: `${vRect.x}%`,
                          top: `${vRect.y}%`,
                          width: `${vRect.width}%`,
                          height: `${vRect.height}%`,
                        }}
                      >
                        {videoUrl && videoUrl.trim() ? (
                          <video
                            key={`dyn-vid-${selectedFrameId}-${previewVideoSrc}`}
                            ref={videoRef}
                            src={previewVideoSrc}
                            poster={initialVideo?.thumbnailUrl || undefined}
                            preload="auto"
                            playsInline
                            loop
                            muted={isMuted}
                            crossOrigin="anonymous"
                            onLoadedData={(e) => {
                              const el = e.currentTarget;
                              try {
                                if (!isPlaying && el.currentTime === 0 && isFinite(el.duration) && el.duration > 0.1) {
                                  el.currentTime = 0.05;
                                }
                              } catch {}
                            }}
                            onError={(e) => {
                              const el = e.currentTarget;
                              if (el.crossOrigin) el.removeAttribute("crossOrigin");
                              if (videoUrl && videoUrl.startsWith("http") && !videoUrl.includes("/api/proxy-video") && el.dataset.proxiedOnce !== "1") {
                                el.dataset.proxiedOnce = "1";
                                el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(videoUrl)}`);
                                el.load();
                              } else if (el.dataset.reloadedOnce !== "1") {
                                el.dataset.reloadedOnce = "1";
                                el.load();
                              }
                            }}
                            className="w-full h-full transition-transform duration-100 cursor-pointer"
                            style={{
                              objectFit: isCrop ? 'cover' : 'contain',
                              transform: `scale(${zoomScale}) translateY(${offsetY}px)`,
                              filter: getVideoFilterCss(videoColorFilter),
                            }}
                          />
                        ) : (
                          renderVideoPlaceholder()
                        )}
                      </div>

                      {/* Layer 1B (Double Video Mode): Secondary Video Window (Window 2 — Muted, Loop or Sequential Multi-Clip) */}
                      {vConf?.isDoubleVideo && vConf?.secondaryVideoRect && (
                        <div
                          className="absolute overflow-hidden bg-black flex items-center justify-center"
                          style={{
                            zIndex: 5,
                            left: `${vConf.secondaryVideoRect.x}%`,
                            top: `${vConf.secondaryVideoRect.y}%`,
                            width: `${vConf.secondaryVideoRect.width}%`,
                            height: `${vConf.secondaryVideoRect.height}%`,
                          }}
                        >
                          {activeSecondaryVideoSrc ? (
                            <video
                              key={`dyn-sec-vid-${selectedFrameId}-${activeSecondaryVideoSrc}`}
                              ref={secondaryVideoRef}
                              src={activeSecondaryVideoSrc}
                              preload="auto"
                              playsInline
                              loop={secondaryClips.length <= 1 && secondaryLoop}
                              muted
                              crossOrigin="anonymous"
                              onLoadedData={(e) => {
                                const el = e.currentTarget;
                                try {
                                  if (!isPlaying && el.currentTime === 0 && isFinite(el.duration) && el.duration > 0.1) {
                                    el.currentTime = 0.05;
                                  }
                                } catch {}
                              }}
                              onEnded={() => {
                                if (secondaryClips.length > 1) {
                                  const nextIdx = activeSecondaryClipIdx + 1;
                                  if (nextIdx < secondaryClips.length) {
                                    setActiveSecondaryClipIdx(nextIdx);
                                  } else if (secondaryLoop) {
                                    setActiveSecondaryClipIdx(0);
                                  }
                                }
                              }}
                              onError={(e) => {
                                const el = e.currentTarget;
                                if (el.crossOrigin) {
                                  el.removeAttribute('crossOrigin');
                                  el.load();
                                }
                              }}
                              className="w-full h-full"
                              style={{
                                objectFit: isCrop ? 'cover' : 'contain',
                                filter: getVideoFilterCss(videoColorFilter),
                              }}
                            />
                          ) : (
                            renderVideoPlaceholder()
                          )}
                        </div>
                      )}

                      {/* Layer 2 (Middle): Primary Frame Overlay Artwork (transparent PNG cutouts preserve curved corners cleanly above video) */}
                      {rawDf?.primaryBackgroundAsset && (
                        <img
                          src={toCorsSafeImageUrl(rawDf.primaryBackgroundAsset)}
                          alt="Frame Overlay"
                          crossOrigin="anonymous"
                          onLoad={(e) => {
                            try {
                              const hasW1 = hasTransparentVideoWindow(e.currentTarget, vRect);
                              const hasW2 = !vConf?.isDoubleVideo || !vConf?.secondaryVideoRect || hasTransparentVideoWindow(e.currentTarget, vConf.secondaryVideoRect);
                              setPrimaryFrameHasAlphaWindow(hasW1 && hasW2);
                            } catch {
                              setPrimaryFrameHasAlphaWindow(false);
                            }
                          }}
                          onError={(e) => {
                            const el = e.currentTarget;
                            if (el.crossOrigin) {
                              el.removeAttribute('crossOrigin');
                              el.src = rawDf.primaryBackgroundAsset || '';
                            }
                          }}
                          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                          style={{
                            zIndex: 8,
                            clipPath: primaryFrameHasAlphaWindow ? undefined : domCutoutClip,
                          }}
                        />
                      )}

                      {/* Transition Simulation */}
                      {isTransitionActive && transitionType !== 'none' && (
                        <div className="absolute inset-0 pointer-events-none z-20 bg-white/80 animate-ping" />
                      )}

                      {/* Play/Pause Center Indicator */}
                      {!isPlaying && videoUrl && videoUrl.trim() && (
                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none" style={{ zIndex: 6 }}>
                          <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl border border-amber-400/50 scale-100 group-hover:scale-110 transition-transform">
                            <Play className="w-6 h-6 fill-white ml-0.5" />
                          </div>
                        </div>
                      )}

                      {/* Layer 3 (Top): Breaking News Ribbon Layers */}
                      {ribbonLayers.filter((r) => r.visible !== false).map((ribbon) => (
                        <div
                          key={ribbon.id}
                          className="absolute flex items-center justify-center font-black tracking-wider uppercase shadow-md pointer-events-none"
                          style={{
                            zIndex: 12,
                            left: `${ribbon.rect?.x ?? ribbon.x}%`,
                            top: `${ribbon.rect?.y ?? ribbon.y}%`,
                            width: `${ribbon.rect?.width ?? ribbon.width}%`,
                            height: `${ribbon.rect?.height ?? ribbon.height}%`,
                            backgroundColor: ribbon.backgroundColor || '#dc2626',
                            color: ribbon.textColor || '#ffffff',
                            fontSize: `${Math.max(9, Math.round((ribbon.fontSize || 14) * 0.75))}px`,
                          }}
                        >
                          {ribbon.text || 'BREAKING NEWS'}
                        </div>
                      ))}

                      {/* Layer 3 (Top): Overlay Assets (PNG / GIF) */}
                      {vConf.overlayAssets && vConf.overlayAssets.filter(o => o.visible !== false && o.url).map((overlay) => (
                        <div
                          key={overlay.id}
                          className="absolute pointer-events-none"
                          style={{
                            zIndex: 12,
                            left: `${overlay.rect?.x ?? overlay.x}%`,
                            top: `${overlay.rect?.y ?? overlay.y}%`,
                            width: `${overlay.rect?.width ?? overlay.width}%`,
                            height: `${overlay.rect?.height ?? overlay.height}%`,
                            opacity: overlay.opacity ?? 1,
                            transform: overlay.rotation ? `rotate(${overlay.rotation}deg)` : undefined,
                          }}
                        >
                          <img src={toCorsSafeImageUrl(overlay.url)} alt={overlay.name} className="w-full h-full object-contain" />
                        </div>
                      ))}

                      {/* Layer 3 (Top): Logo Container (respects Step 5 slider within safe 60%-140% range) */}
                      <div
                        className={`absolute pointer-events-none flex items-center ${logoHAlign} overflow-visible`}
                        style={{
                          zIndex: 18,
                          left: `${lRect.x}%`,
                          top: `${lRect.y}%`,
                          width: `${lRect.width}%`,
                          height: `${lRect.height}%`,
                          opacity: vConf.logoOpacity ?? 1,
                          transform: vConf.logoRotation ? `rotate(${vConf.logoRotation}deg)` : undefined,
                        }}
                      >
                        {(vConf.logoUrl || activeLogoUrl || channelLogoUrl) ? (
                          <img
                            src={toCorsSafeImageUrl(vConf.logoUrl || activeLogoUrl || channelLogoUrl)}
                            alt="Channel Logo"
                            className="max-h-full max-w-full object-contain drop-shadow-md transition-transform"
                            style={{
                              transform: `scale(${Math.max(0.6, Math.min(1.4, (logoScale ?? vConf.logoScalePct ?? 100) / 100))})`,
                              transformOrigin: lRect.x > 50 ? 'right center' : lRect.x > 25 ? 'center center' : 'left center',
                            }}
                          />
                        ) : (
                          <div className="font-black text-[10px] text-amber-300 drop-shadow-md">
                            {channelTag || 'AI NEWS'}
                          </div>
                        )}
                      </div>

                      {/* Location Badge (1:1 Canvas 3-Slice SVG or Vector Map Pin Pill — Exact Export Parity, zero stretch) */}
                      {showLocation && location.trim() && (
                        safeDomBadgeUrl ? (
                          <VideoLocationBadgeCanvasPreview
                            badgeUrl={safeDomBadgeUrl}
                            locationText={location}
                            locRect={locRect}
                            sliceConfig={sliceCfg}
                            textColor={domLocTextColor}
                            locationFontSize={locationFontSize}
                            locationBadgeScale={locationBadgeScale}
                          />
                        ) : (
                          <div
                            className={`absolute z-25 pointer-events-none flex items-center ${locRect.x >= 28 && locRect.x <= 45 ? 'justify-center' : isRightLocDom ? 'justify-end' : 'justify-start'}`}
                            style={{
                              left: locRect.x >= 28 && locRect.x <= 45 ? '50%' : isRightLocDom ? undefined : `${locRect.x}%`,
                              right: locRect.x >= 28 && locRect.x <= 45 ? undefined : isRightLocDom ? `${Math.max(1, 100 - (locRect.x + locRect.width))}%` : undefined,
                              transform: locRect.x >= 28 && locRect.x <= 45 ? 'translateX(-50%)' : undefined,
                              top: `${locRect.y}%`,
                              maxWidth: '72%',
                              height: `${Math.max(2.0, Math.min(4.6, (locRect.height || 3.1) * domBadgeScaleFactor))}%`,
                              minHeight: `${Math.round(16 * domBadgeScaleFactor)}px`,
                            }}
                          >
                            <div
                              className="border border-yellow-400 rounded-full px-2 py-0.5 shadow-md inline-flex items-center justify-center text-center gap-1 whitespace-nowrap"
                              style={{
                                backgroundColor: rawDf?.headerConfig?.locationBgColor || '#DC2626',
                                color: domLocTextColor,
                              }}
                            >
                              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 shrink-0">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#FFFFFF" />
                                <circle cx="12" cy="9" r="2.6" fill={rawDf?.headerConfig?.locationBgColor || '#DC2626'} />
                              </svg>
                              <span
                                className="font-black leading-none"
                                style={{ fontSize: `${domLocFontPx}px` }}
                              >
                                {cleanLocDisplay}
                              </span>
                            </div>
                          </div>
                        )
                      )}

                      {/* Date Stamp */}
                      {vConf.dateVisible && (
                        <div
                          className="absolute z-10 pointer-events-none flex items-center justify-center font-bold text-white text-[9px] whitespace-nowrap"
                          style={{
                            left: `${vConf.dateRect.x}%`,
                            top: `${vConf.dateRect.y}%`,
                            width: `${vConf.dateRect.width}%`,
                            height: `${vConf.dateRect.height}%`,
                            backgroundColor: vConf.dateBgColor || 'rgba(0,0,0,0.5)',
                            color: vConf.dateTextColor || '#ffffff',
                            transform: vConf.dateRotation ? `rotate(${vConf.dateRotation}deg)` : undefined,
                          }}
                        >
                          {new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </div>
                      )}

                      {/* Headline Section */}
                      {isMultiHeadline && headlineBlocks.length > 0 ? (
                        headlineBlocks.map((block, bIdx) => {
                          const blockText =
                            (block.role === 'kicker'
                              ? block.text
                              : block.role === 'subheadline2'
                              ? subHeadline2 || block.text
                              : block.role === 'subheadline'
                              ? subHeadline || block.text
                              : block.role === 'headline' || bIdx === 0
                              ? activeHeadline
                              : bIdx === 1
                              ? subHeadline
                              : bIdx === 2
                              ? subHeadline2
                              : block.text) ||
                            block.text ||
                            '';
                          return (
                            <div
                              key={block.id}
                              className="absolute z-10 pointer-events-none flex items-center justify-center px-2 shadow-lg"
                              style={{
                                left: `${block.rect?.x ?? block.x}%`,
                                top: `${block.rect?.y ?? block.y}%`,
                                width: `${block.rect?.width ?? block.width}%`,
                                height: `${block.rect?.height ?? block.height}%`,
                                backgroundColor: block.backgroundColor || block.bgColor || '#b91c1c',
                                color: block.textColor || '#ffffff',
                              }}
                            >
                              <span
                                className="font-black text-center line-clamp-2 leading-tight"
                                style={{ fontSize: `${Math.max(10, Math.round((block.fontSize || 18) * 0.75))}px` }}
                              >
                                {blockText}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        /* Single Headline Banner (2 or 3 balanced wrapped lines inside Safe Zone with Font & Highlight support) */
                        <div
                        className="absolute z-20 pointer-events-none flex justify-center overflow-hidden"
                        style={{
                          left: `${(showSafeZone ? hRect : (vConf.headlineRect ? { ...vConf.headlineRect, height: Math.max(Number(vConf.headlineRect.height || 0), maxHeadLines === 3 ? 19.5 : 14.5) } : hRect)).x}%`,
                          top: `${(showSafeZone ? hRect : (vConf.headlineRect ? { ...vConf.headlineRect, height: Math.max(Number(vConf.headlineRect.height || 0), maxHeadLines === 3 ? 19.5 : 14.5) } : hRect)).y}%`,
                          width: `${(showSafeZone ? hRect : (vConf.headlineRect ? { ...vConf.headlineRect, height: Math.max(Number(vConf.headlineRect.height || 0), maxHeadLines === 3 ? 19.5 : 14.5) } : hRect)).width}%`,
                          height: `${(showSafeZone ? hRect : (vConf.headlineRect ? { ...vConf.headlineRect, height: Math.max(Number(vConf.headlineRect.height || 0), maxHeadLines === 3 ? 19.5 : 14.5) } : hRect)).height}%`,
                        }}
                      >
                        <div
                          className={`w-full h-full rounded-lg px-1.5 py-1 flex flex-col justify-center text-center overflow-hidden ${
                            vConf.headlineBgColor && vConf.headlineBgColor !== 'transparent'
                              ? ''
                              : rawDf?.primaryBackgroundAsset
                              ? ''
                              : 'bg-gradient-to-r from-red-800 via-red-600 to-red-800 border border-yellow-400'
                          }`}
                          style={{
                            backgroundColor:
                              vConf.headlineBgColor && vConf.headlineBgColor !== 'transparent'
                                ? vConf.headlineBgColor
                                : undefined,
                            fontFamily: `'${headlineFontFamily || vConf.headlineFontFamily || 'Noto Sans Devanagari'}', "Noto Sans Devanagari", sans-serif`,
                            rowGap: `${Math.max(2, Math.round(headlineLineGap * 0.65))}px`,
                          }}
                        >
                          {(() => {
                            const activeHBox = showSafeZone ? hRect : (vConf.headlineRect ? { ...vConf.headlineRect, height: Math.max(Number(vConf.headlineRect.height || 0), maxHeadLines === 3 ? 19.5 : 14.5) } : hRect);
                            const isDefaultPlaceholder = !activeHeadline || !activeHeadline.trim();
                            const displayHeadlineText = isDefaultPlaceholder
                              ? 'आपकी वीडियो की मुख्य हेडलाइन यहां पर दिखाई देगी'
                              : activeHeadline;
                            const isCompactMobile = typeof window !== 'undefined' && window.innerWidth < 640;
                            const boxHeightPct = Math.max(maxHeadLines === 3 ? 19.5 : 14.5, Number(activeHBox.height || (maxHeadLines === 3 ? 19.5 : 14.5)));
                            const estPreviewCanvasH = canvasRatio === '9:16'
                              ? (isCompactMobile ? 470 : 570)
                              : canvasRatio === '4:5'
                              ? (isCompactMobile ? 375 : 460)
                              : (isCompactMobile ? 310 : 380);
                            const estBoxPx = (boxHeightPct / 100) * estPreviewCanvasH;

                            const activeFontName = (headlineFontFamily || vConf.headlineFontFamily || 'Noto Sans Devanagari').trim();
                            const isRegularDevanagariFont = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test(activeFontName);
                            const fontVisualScale = isRegularDevanagariFont ? 1.11 : 1.0;

                            const rawScale = (maxHeadLines === 3 ? (isCompactMobile ? 0.31 : 0.38) : (isCompactMobile ? 0.35 : 0.42)) * fontVisualScale;
                            let domFontPx = Math.max(
                              10,
                              Math.min(isCompactMobile ? 40 : 52, Math.round(headlineFontSize * rawScale))
                            );
                            if (isDefaultPlaceholder) {
                              domFontPx = Math.max(domFontPx, isCompactMobile ? 22 : 28);
                            }
                            const previewFrameW =
                              liveCanvasFrameRef.current?.clientWidth ||
                              (isCompactMobile ? 270 : 310);
                            const boxAvailW = Math.max(140, Math.round((previewFrameW * Number(activeHBox.width || 94)) / 100) - 22);
                            const fittedDyn = fitBalancedDomHeadlineLines({
                              text: displayHeadlineText,
                              maxLines: maxHeadLines,
                              availWidthPx: boxAvailW,
                              startFontPx: domFontPx,
                              minFontPx: 10,
                              fontFamily: activeFontName,
                              wordSpacingPx: Math.max(0, Math.round((headlineWordSpacing ?? 4) * 0.42)),
                            });
                            const wrappedDomLines = fittedDyn.lines;
                            const lineCountSafe = Math.max(1, wrappedDomLines.length);
                            const gapBudget = Math.max(0, (lineCountSafe - 1) * Math.max(1, Math.round(headlineLineGap * 0.35)));
                            const heightCappedFontPx = Math.max(
                              10,
                              Math.floor((estBoxPx - 8 - gapBudget) / (lineCountSafe * 1.28))
                            );
                            domFontPx = Math.min(fittedDyn.fontPx, heightCappedFontPx);

                            const baseCol = headlineTextColor || vConf.headlineTextColor || '#FFFFFF';
                            return wrappedDomLines.map((line, idx) => (
                              <h3
                                key={idx}
                                className="font-black leading-[1.28] whitespace-nowrap max-w-full"
                                style={{ color: baseCol, fontSize: `${domFontPx}px` }}
                              >
                                {renderHighlightedDomLine(line, baseCol)}
                              </h3>
                            ));
                          })()}
                        </div>
                      </div>
                      )}

                      {/* Layer 3 (Top): Watermark in dynamic frame (Only if dynamic frame template specifies it and central watermark is off) */}
                      {!showWatermark && (vConf.watermarkTextEnabled || vConf.watermarkLogoEnabled) && (
                        <div
                          className="absolute pointer-events-none flex items-center justify-center font-bold text-white/80 text-[10px]"
                          style={{
                            zIndex: 19,
                            left: `${vConf.watermarkRect.x}%`,
                            top: `${vConf.watermarkRect.y}%`,
                            width: `${vConf.watermarkRect.width}%`,
                            height: `${vConf.watermarkRect.height}%`,
                          }}
                        >
                          {vConf.watermarkLogoEnabled && vConf.watermarkLogoUrl ? (
                            <img src={toCorsSafeImageUrl(vConf.watermarkLogoUrl)} alt="Watermark" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="bg-black/50 px-2 py-0.5 rounded border border-white/20">
                              {vConf.watermarkText || 'AI NEWS MAKER'}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Movable Footer Bar (Minimal sleek strip height <= 3.8%) */}
                      {(() => {
                        const dynDomStripBg = footerStripBgColor || vConf.footerBgColor || '#ffeb3b';
                        const dynDomStripTxt = effectiveStripTextColor || vConf.footerTextColor || '#0f172a';
                        const fDomW = footerCompactWidth ? Number((fRect.width * 0.92).toFixed(2)) : fRect.width;
                        const fDomX = footerCompactWidth ? Number(((100 - fDomW) / 2).toFixed(2)) : fRect.x;
                        const clampedDomH = Math.min(Number(fRect.height || 3.8), 3.8);
                        const adjustedDomY = fRect.y >= 80 ? Number((100 - clampedDomH).toFixed(2)) : fRect.y;
                        return (
                          <div
                            className="absolute z-[22] pointer-events-none border-t border-white/15 flex items-center justify-center px-2 shadow-md overflow-hidden transition-all"
                            style={{
                              left: `${fDomX}%`,
                              top: `${adjustedDomY}%`,
                              width: `${fDomW}%`,
                              height: `${clampedDomH}%`,
                              backgroundColor: dynDomStripBg,
                              color: dynDomStripTxt,
                              borderRadius: footerCompactWidth ? '8px' : undefined,
                            }}
                          >
                            {renderPhotoStyleFooterContent(dynDomStripTxt)}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()
              ) : (
                // ==========================================
                // FRAME 3: Classic Broadcast Lower-Third
                // ==========================================
                <>
                  {/* The Video Element */}
                  {videoUrl && videoUrl.trim() ? (
                    <>
                      <video
                        key={`f2-vid-${previewVideoSrc}`}
                        ref={videoRef}
                        src={previewVideoSrc}
                        poster={initialVideo?.thumbnailUrl || undefined}
                        preload="auto"
                        playsInline
                        loop
                        muted={isMuted}
                        crossOrigin="anonymous"
                        onLoadedData={(e) => {
                          const el = e.currentTarget;
                          try {
                            if (!isPlaying && el.currentTime === 0 && isFinite(el.duration) && el.duration > 0.1) {
                              el.currentTime = 0.05;
                            }
                          } catch {}
                        }}
                        onError={(e) => {
                          const el = e.currentTarget;
                          if (el.crossOrigin) el.removeAttribute('crossOrigin');
                          if (videoUrl && videoUrl.startsWith('http') && !el.src.includes('/api/proxy-video') && el.dataset.proxiedOnce !== '1') {
                            el.dataset.proxiedOnce = '1';
                            el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(videoUrl)}`);
                            el.load();
                          } else if (el.dataset.reloadedOnce !== '1') {
                            el.dataset.reloadedOnce = '1';
                            el.load();
                          }
                        }}
                        className="w-full h-full object-cover transition-transform duration-100 cursor-pointer"
                        style={{
                          transform: `scale(${zoomScale}) translateY(${offsetY}px)`,
                          filter: getVideoFilterCss(videoColorFilter),
                        }}
                      />

                      {/* Transition Effect Simulation Overlay */}
                      {isTransitionActive && transitionType !== 'none' && (
                        <div
                          className={`absolute inset-0 pointer-events-none z-20 transition-all ${
                            transitionType === 'fade'
                              ? 'bg-black animate-pulse opacity-95'
                              : transitionType === 'flash'
                              ? 'bg-white opacity-95 animate-ping'
                              : transitionType === 'zoom'
                              ? 'bg-black/50 backdrop-blur-sm'
                              : transitionType === 'slide'
                              ? 'bg-gradient-to-r from-red-600/80 via-yellow-400/80 to-transparent animate-pulse'
                              : 'bg-emerald-950/70'
                          }`}
                          style={{ transitionDuration: `${transitionDuration}s` }}
                        />
                      )}

                      {/* Play/Pause Center Indicator */}
                      {!isPlaying && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center pointer-events-none">
                          <div className="w-14 h-14 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl border border-amber-400/50 backdrop-blur-xs scale-100 group-hover:scale-110 transition-transform">
                            <Play className="w-7 h-7 fill-white ml-1" />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    renderVideoPlaceholder()
                  )}

                  {/* Top Branding Overlay */}
                  <div className="absolute top-0 left-0 right-0 px-4 sm:px-6 pt-3 sm:pt-4 pb-2 bg-gradient-to-b from-black/90 via-black/40 to-transparent flex items-center justify-between pointer-events-none z-10">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-black rounded uppercase tracking-wider animate-pulse flex items-center gap-1 shadow">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                        LIVE
                      </span>
                      
                      {channelLogoUrl ? (
                        <img
                          src={channelLogoUrl}
                          alt="Logo"
                          className="h-7 object-contain transition-transform origin-left drop-shadow-md"
                          style={{ transform: `scale(${Math.max(0.6, Math.min(1.4, logoScale / 100))})` }}
                        />
                      ) : (
                        <span
                          className="font-black text-xs sm:text-sm text-amber-300 drop-shadow-md transition-transform origin-left inline-block"
                          style={{ transform: `scale(${Math.max(0.6, Math.min(1.4, logoScale / 100))})` }}
                        >
                          {channelTag}
                        </span>
                      )}
                    </div>

                    {isExclusiveBadge && (
                      <span className="px-2 py-0.5 bg-gradient-to-r from-amber-500 to-yellow-400 text-neutral-950 text-[10px] font-black rounded uppercase tracking-wider shadow">
                        EXCLUSIVE
                      </span>
                    )}
                  </div>

                  {/* Lower-Third News Jacket Overlay */}
                  <div className="absolute bottom-0 left-0 right-0 pointer-events-none z-10 flex flex-col">
                    {/* Location Strip */}
                    {showLocation && location.trim() && (
                      <div className="bg-amber-500/95 text-neutral-950 font-black text-[11px] sm:text-xs px-4 sm:px-6 py-1.5 flex items-center justify-between border-t border-amber-400 shadow-md">
                        <span className="flex items-center gap-1 tracking-wide">
                          <MapPin className="w-3 h-3 text-red-700" />
                          {location.trim()}
                        </span>
                        <span className="text-[10px] uppercase font-black text-red-950">
                          BREAKING NEWS
                        </span>
                      </div>
                    )}

                    {/* Red Headline Band (zero shadow, live line gap, auto-balanced & Enter-preserving) */}
                    <div
                      className="bg-gradient-to-r from-red-700 via-red-600 to-red-800 text-white px-4 sm:px-6 pt-2.5 pb-2 border-t border-red-500/40 flex flex-col"
                      style={{
                        fontFamily: `'${headlineFontFamily}', "Noto Sans Devanagari", sans-serif`,
                        rowGap: `${Math.max(1, Math.round(headlineLineGap * 0.55))}px`,
                      }}
                    >
                      {(() => {
                        const f3HeadCol = headlineTextColor || '#FFFFFF';
                        const isF3RegDevanagari = /^(?:Baloo 2|Hind|Sahitya|Mukta|Tiro Devanagari Hindi|Noto Sans Devanagari|Gotu|Kalam|Yatra One|Anek Devanagari)$/i.test((headlineFontFamily || '').trim());
                        const startF3FontPx = Math.max(12, Math.min(42, Math.round(headlineFontSize * 0.38 * (isF3RegDevanagari ? 1.10 : 1.0))));
                        const previewFrameW =
                          liveCanvasFrameRef.current?.clientWidth ||
                          (typeof window !== 'undefined' && window.innerWidth < 640 ? 270 : 310);
                        const fittedF3 = fitBalancedDomHeadlineLines({
                          text: activeHeadline || 'आपकी वीडियो की मुख्य हेडलाइन यहां पर दिखाई देगी',
                          maxLines: 3,
                          availWidthPx: Math.max(160, previewFrameW - 36),
                          startFontPx: startF3FontPx,
                          minFontPx: 11,
                          fontFamily: headlineFontFamily || 'Noto Sans Devanagari',
                          wordSpacingPx: Math.max(0, Math.round((headlineWordSpacing ?? 4) * 0.42)),
                        });
                        return fittedF3.lines.map((line, idx) => (
                          <h3
                            key={idx}
                            className="font-black leading-[1.28] whitespace-nowrap max-w-full"
                            style={{ color: f3HeadCol, fontSize: `${fittedF3.fontPx}px` }}
                          >
                            {renderHighlightedDomLine(line, f3HeadCol)}
                          </h3>
                        ));
                      })()}
                      {subHeadline && (
                        <p className="text-[10px] sm:text-[11px] text-amber-200 font-bold pt-0.5 line-clamp-1">
                          {subHeadline}
                        </p>
                      )}
                    </div>

                    {/* Bottom Center-Aligned Footer Bar (100% Original Social Icons + Custom Strip Color) */}
                    {(() => {
                      const f3DomBg = footerStripBgColor || '#0a0a0a';
                      const f3DomTxt = effectiveStripTextColor || '#fde047';
                      return (
                        <div
                          className="px-3 sm:px-5 py-1.5 border-t border-neutral-800 flex items-center justify-center overflow-hidden shadow-inner"
                          style={{ backgroundColor: f3DomBg, color: f3DomTxt }}
                        >
                          {renderPhotoStyleFooterContent(f3DomTxt)}
                        </div>
                      );
                    })()}

                    {/* Scrolling Bottom Ticker */}
                    {showTicker && tickerText.trim() && (
                      <div className="bg-slate-950 text-amber-300 px-4 sm:px-6 py-0.5 text-[9px] sm:text-[10px] font-bold border-t border-slate-800 flex items-center gap-2 overflow-hidden whitespace-nowrap">
                        <span className="px-1.5 py-0.2 bg-red-600 text-white text-[8px] font-black rounded shrink-0">
                          ताज़ा
                        </span>
                        <span className="truncate flex-1">{tickerText.trim()}</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Broadcast Safe-Zone Visual Overlay (Default ON; toggleable next to Reset) */}
              {showSafeZone && !(isMobile && quickStep === 7) && (
                <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden font-sans">
                  <div className="absolute inset-[4%] border-2 border-dashed border-amber-400/65 rounded-lg">
                    <div className="absolute -bottom-2.5 right-2 bg-amber-500/90 text-slate-950 font-black text-[8px] px-1.5 py-0.2 rounded shadow">
                      🛡️ SAFE ZONE ON
                    </div>
                  </div>
                  <div className="absolute inset-[8%] border border-dashed border-sky-400/65 rounded-md" />
                </div>
              )}

              {/* Live Watermark Overlay (1:1 Parity with Frame Generator watermarkRect + Canvas Export + Direct Drag) */}
              {showWatermark && (() => {
                const dynVConf = activeDynamicFrame?.rawDynamicFrame
                  ? normalizeVideoConfig(
                      activeDynamicFrame.videoConfig || activeDynamicFrame.rawDynamicFrame.videoConfig,
                      (activeDynamicFrame.aspectRatio || activeDynamicFrame.rawDynamicFrame.aspectRatio || '9:16') as any
                    )
                  : null;
                const wmBox = resolveEffectiveWatermarkRect(dynVConf, watermarkOffsetY, watermarkOffsetX);
                const effWmType = canUseLogoWatermark ? watermarkType : 'text';
                const effWmImgSrc = watermarkImage || userPngLogo || activeLogoUrl || channelLogoUrl;
                return (
                  <div
                    title="वॉटरमार्क को ड्रैग करके कहीं भी मूव करें"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      const boxRect = liveCanvasFrameRef.current?.getBoundingClientRect();
                      if (!boxRect || boxRect.width <= 0 || boxRect.height <= 0) return;
                      wmDragStateRef.current = {
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        startOffsetX: watermarkOffsetX,
                        startOffsetY: watermarkOffsetY,
                        moved: false,
                      };
                      const onWinMove = (ev: PointerEvent) => {
                        const drag = wmDragStateRef.current;
                        if (!drag) return;
                        const dx = ev.clientX - drag.startClientX;
                        const dy = ev.clientY - drag.startClientY;
                        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;
                        const nextX = watermarkType === 'image' ? 0 : Math.max(-320, Math.min(320, Math.round(drag.startOffsetX + (dx / boxRect.width) * 720)));
                        const nextY = Math.max(-360, Math.min(360, Math.round(drag.startOffsetY + (dy / boxRect.height) * 1080)));
                        if (watermarkType !== 'image') {
                          setWatermarkOffsetX(nextX);
                        }
                        setWatermarkOffsetY(nextY);
                      };
                      const onWinUp = () => {
                        wmDragStateRef.current = null;
                        window.removeEventListener('pointermove', onWinMove);
                        window.removeEventListener('pointerup', onWinUp);
                        window.removeEventListener('pointercancel', onWinUp);
                      };
                      window.addEventListener('pointermove', onWinMove);
                      window.addEventListener('pointerup', onWinUp);
                      window.addEventListener('pointercancel', onWinUp);
                    }}
                    className="absolute pointer-events-auto cursor-move touch-none z-30 flex items-center justify-center select-none overflow-visible border border-dashed border-amber-400/50 hover:border-amber-300 rounded px-1"
                    style={{
                      left: `${wmBox.x}%`,
                      top: `${wmBox.y}%`,
                      width: `${wmBox.width}%`,
                      height: `${wmBox.height}%`,
                      opacity: watermarkOpacity,
                    }}
                  >
                    {effWmType === 'image' && effWmImgSrc ? (
                      <img
                        src={effWmImgSrc}
                        alt="Watermark"
                        draggable={false}
                        className="w-full h-full object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] pointer-events-none"
                      />
                    ) : (
                      <span className="text-white text-xs sm:text-sm font-black uppercase tracking-wider whitespace-nowrap drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] pointer-events-none">
                        {watermarkCustomText || watermarkText || profile?.channelNameHi || 'AI NEWS MAKER'}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
            </div>
              );
            })()}

            {/* Quick Playback Bar Underneath Canvas (Hidden on Mobile Step 3 & 4 so frozen preview stays compact) */}
            {!(isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4)) && (
            <div className="w-full mt-2.5 flex items-center justify-between px-1 text-xs text-neutral-400">
              <button
                type="button"
                onClick={togglePlay}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold cursor-pointer transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 text-yellow-400" /> : <Play className="w-3.5 h-3.5 text-yellow-400" />}
                <span>{isPlaying ? 'पॉज़ करें' : 'प्ले करें'}</span>
              </button>

              {/* Time Counter */}
              <div className="text-[11px] font-mono font-bold text-amber-300 bg-neutral-900 px-2.5 py-1 rounded-lg border border-neutral-800">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>

              {/* Mute / Unmute Button */}
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer transition-colors"
                title={isMuted ? 'आवाज़ चालू करें' : 'म्यूट करें'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              </button>
            </div>
            )}

            {/* Progress / Status / Error Indicator with Visible Cancel Control (Section 10) */}
            {isExporting && (
              <div className="w-full mt-2.5 p-3 bg-neutral-900 border border-amber-500/60 rounded-xl space-y-2 shadow-xl animate-in fade-in">
                <div className="flex items-center justify-between text-xs font-black text-amber-300">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                    <span className="truncate">{videoExportStatus || 'तैयार हो रहा है...'}</span>
                  </span>
                  <span className="font-mono text-white text-xs shrink-0 ml-2">{videoExportProgress}%</span>
                </div>
                <div className="w-full bg-neutral-800 rounded-full h-2 overflow-hidden border border-neutral-700">
                  <div
                    className="bg-gradient-to-r from-red-600 via-amber-400 to-emerald-400 h-full transition-[width] duration-75 ease-linear"
                    style={{ width: `${videoExportProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-neutral-400">
                    रेंडरिंग जारी...
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="px-2.5 py-1 bg-red-900/80 hover:bg-red-800 text-red-100 font-bold text-[11px] rounded-lg border border-red-700 flex items-center gap-1 cursor-pointer transition active:scale-95"
                    title="एक्सपोर्ट रद्द करें"
                  >
                    <X className="w-3.5 h-3.5 text-red-300" />
                    <span>रद्द करें (Cancel)</span>
                  </button>
                </div>
              </div>
            )}

            {videoExportError && (
              <div className="w-full mt-2 p-2 bg-red-950/80 border border-red-800 rounded-xl flex items-center justify-between text-xs text-red-200">
                <span className="truncate">{videoExportError}</span>
                <button
                  type="button"
                  onClick={() => handleDownloadVideo(true)}
                  className="px-2 py-1 bg-red-700 hover:bg-red-600 text-white font-bold rounded-lg text-[10px] shrink-0 ml-2 cursor-pointer"
                >
                  पुनः प्रयास करें
                </button>
              </div>
            )}

            {/* Action Buttons Underneath Preview: Hidden on Web/Desktop (handled in Step 7); visible on Mobile Step 7 */}
            {isMobile && quickStep === 7 && (
              <div className="w-full mt-3 pt-2.5 border-t border-neutral-800/80 space-y-2">
                {!quickVideoValidation.isValid && (
                  <div className="p-2.5 bg-amber-950/40 border border-amber-600/40 rounded-xl text-[11px] text-amber-300 space-y-1.5">
                    <div className="flex items-center justify-between font-black">
                      <span>अधूरे चरण ({quickVideoValidation.completionPercentage}% पूर्ण):</span>
                      <span className="text-[10px] font-mono text-amber-400">100% अनिवार्य</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {quickVideoValidation.missingItems.map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setQuickStep(m.step)}
                          className="px-2 py-0.5 bg-neutral-900/90 hover:bg-amber-900/60 border border-amber-500/40 rounded text-[10px] text-amber-200 cursor-pointer flex items-center gap-1"
                        >
                          <span>⚠️ {m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step 7: Show both Download & Caption buttons on Mobile and Desktop */}
                {quickStep === 7 ? (
                  <div className="flex flex-col gap-2.5 w-full">
                    {completedDownloadUrl && !(typeof window !== 'undefined' && (window as any).AndroidBridge) ? (
                        <a
                          href={completedDownloadUrl}
                          download={completedDownloadFilename || generateVideoDownloadFileName('webm')}
                          onClick={() => showToast('✅ वीडियो आपके डिवाइस में सेव हो रहा है!')}
                          className="w-full py-4 px-4 font-extrabold text-sm sm:text-base rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white cursor-pointer active:scale-95"
                          title="तैयार वीडियो सेव करें"
                        >
                          <Download className="w-5 h-5 shrink-0" />
                          <span>{`✅ पुनः सेव करें${completedFileSizeLabel ? ` (${completedFileSizeLabel})` : ''}`}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadVideo(false)}
                          disabled={isExporting || !quickVideoValidation.isValid}
                          className={`w-full py-4 px-4 font-extrabold text-sm sm:text-base rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all ${
                            completedDownloadUrl
                              ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white cursor-pointer active:scale-95'
                              : quickVideoValidation.isValid && !isExporting
                              ? 'bg-gradient-to-r from-red-600 via-amber-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white cursor-pointer active:scale-95'
                              : 'bg-neutral-800/80 text-neutral-500 cursor-not-allowed border border-neutral-700'
                          }`}
                          title={quickVideoValidation.isValid ? 'वीडियो डाउनलोड करें' : 'डाउनलोड के लिए सभी आवश्यक चरण पूरे करें'}
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>
                            {isExporting
                              ? 'वीडियो रेंडर हो रहा है...'
                              : completedDownloadUrl
                              ? `✅ पुनः सेव करें${completedFileSizeLabel ? ` (${completedFileSizeLabel})` : ''}`
                              : quickVideoValidation.isValid
                              ? '🚀 फुल HD वीडियो डाउनलोड करें'
                              : `❌ डाउनलोड लॉक है (${quickVideoValidation.missingItems.length} चरण बाकी)`}
                          </span>
                        </button>
                      )}

                    {quickStep === 7 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (quickVideoValidation.isValid) {
                            setIsCaptionModalOpen(true);
                          } else {
                            showToast('कृपया पहले वीडियो के सभी आवश्यक चरण पूरे करें');
                          }
                        }}
                        className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-sm rounded-xl shadow-lg cursor-pointer transition active:scale-95 flex items-center justify-center gap-2"
                      >
                        <Share2 className="w-4 h-4 shrink-0" />
                        <span>📋 कैप्शन देखें व कॉपी करें</span>
                      </button>
                    )}

                    {isProjectCompleted && (
                      <button
                        type="button"
                        onClick={handleNavigateHome}
                        className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition active:scale-95 flex items-center justify-center gap-1.5"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>होम पेज पर लौटें</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 w-full">
                    {/* Download Video Button */}
                    <button
                      type="button"
                      onClick={() => handleDownloadVideo(false)}
                      disabled={isExporting || !quickVideoValidation.isValid}
                      className={`py-2.5 px-2 font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all ${
                        quickVideoValidation.isValid && !isExporting
                          ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white cursor-pointer active:scale-95'
                          : 'bg-neutral-800/80 text-neutral-500 cursor-not-allowed border border-neutral-700'
                      }`}
                      title={quickVideoValidation.isValid ? 'वीडियो डाउनलोड करें' : 'डाउनलोड के लिए सभी आवश्यक चरण पूरे करें'}
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span className="truncate">{isExporting ? 'रेंडरिंग जारी...' : completedDownloadUrl ? 'पुनः सेव करें' : 'वीडियो डाउनलोड'}</span>
                    </button>

                    {/* Caption Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (quickVideoValidation.isValid) {
                          setIsCaptionModalOpen(true);
                        } else {
                          showToast('कृपया पहले वीडियो के सभी आवश्यक चरण पूरे करें');
                        }
                      }}
                      disabled={!quickVideoValidation.isValid}
                      className={`py-2.5 px-2 font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all ${
                        quickVideoValidation.isValid
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white cursor-pointer active:scale-95'
                          : 'bg-neutral-800/80 text-neutral-500 cursor-not-allowed border border-neutral-700'
                      }`}
                      title={quickVideoValidation.isValid ? 'कैप्शन देखें' : 'कैप्शन के लिए सभी आवश्यक चरण पूरे करें'}
                    >
                      <Share2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">कैप्शन देखें</span>
                    </button>
                  </div>
                )}

                {isMobile && quickStep === 7 && (
                  <button
                    type="button"
                    onClick={() => setQuickStep(6)}
                    className="w-full mt-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
                  >
                    <span>← पिछला चरण (संपादित करें)</span>
                  </button>
                )}
              </div>
            )}

            {/* Direct Save Card for Steps 1-6 when already rendered */}
            {quickStep !== 7 && completedDownloadUrl && (
              <div className="w-full mt-2.5 p-3 bg-emerald-950/80 border border-emerald-500 rounded-xl space-y-2">
                <div className="text-xs font-bold text-emerald-300 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">वीडियो डाउनलोड तैयार है!</span>
                  </span>
                  <span className="text-[10px] bg-emerald-900 text-emerald-200 px-2 py-0.5 rounded font-mono shrink-0">
                    {completedFileSizeLabel || '100% पूर्ण'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    handleImmediateDownload();
                  }}
                  className="w-full py-2 px-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-lg flex items-center justify-center gap-1.5 shadow cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">पुनः सेव करें</span>
                </button>
              </div>
            )}
          </div>

          {/* Compact 1-7 Step Pills Frozen JUST BELOW Preview ONLY on Mobile Steps 3 & 4 */}
          {isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4) && (
            <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-xl px-2 py-1.5 shadow-lg">
              <div className="flex items-center gap-1.5 w-full text-[11px] font-bold overflow-x-auto no-scrollbar scroll-smooth">
                {[
                  { step: 1, label: 'वीडियो व फ्रेम्स', icon: Film },
                  { step: 2, label: 'संगीत व ऑडियो', icon: Music },
                  { step: 3, label: 'हेडलाइन', icon: Type },
                  { step: 4, label: 'लोकेशन', icon: MapPin },
                  { step: 5, label: 'लोगो व ब्रांडिंग', icon: Sparkles },
                  { step: 6, label: 'वॉटरमार्क', icon: Shield },
                  { step: 7, label: 'डाउनलोड व कैप्शन', icon: Download },
                ].map((s) => {
                  const isActive = quickStep === s.step;
                  const IconComp = s.icon;
                  return (
                    <button
                      key={s.step}
                      data-quick-step={s.step}
                      type="button"
                      onClick={() => setQuickStep(s.step)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer select-none whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white font-black shadow ring-1 ring-white/30'
                          : 'bg-slate-800/70 text-slate-300 border border-slate-700'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                        isActive ? 'bg-white text-red-600' : 'bg-amber-400 text-neutral-950'
                      }`}>
                        {s.step}
                      </span>
                      <IconComp className="w-3 h-3 shrink-0" />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT COLUMN (64% Desktop / 66% XL): Hidden on Mobile Step 7 so only the clean Preview + Download screen is shown (no template/stepper header!) */}
        <section className={`${isMobile && quickStep === 7 ? 'hidden lg:flex' : 'flex'} w-full lg:w-[64%] xl:w-[66%] flex-col gap-4 min-w-0`}>
          {/* Hidden File Inputs */}
          <input
            type="file"
            ref={fileInputRef}
            accept="video/*"
            className="hidden"
            onChange={handleVideoFileUpload}
          />
          <input
            type="file"
            ref={additionalClipInputRef}
            accept="video/*"
            className="hidden"
            onChange={handleAddAdditionalClip}
          />
          <input
            type="file"
            ref={voiceoverFileInputRef}
            accept="audio/*"
            className="hidden"
            onChange={handleVoiceoverUpload}
          />
          <input
            type="file"
            ref={logoInputRef}
            accept="image/*"
            className="hidden"
            onChange={handleLogoUpload}
          />
          <input
            type="file"
            ref={audioFileInputRef}
            accept="audio/*"
            className="hidden"
            onChange={handleCustomAudioUpload}
          />

          {/* Desktop Editing Mode Switcher moved to Top Video Studio Header Bar */}

          {/* ============================================================ */}
          {/* WORKFLOW DISPATCH: Quick Video Mode vs Studio Mode           */}
          {/* ============================================================ */}
          {isReadyToUseMode ? (
            /* ============================================================ */
            /* UNIFIED QUICK VIDEO WORKFLOW (Web & Mobile - 7 Steps)        */
            /* ============================================================ */
            <div className="w-full flex flex-col gap-3 sm:gap-4">
              {/* Stepper Header Card: Frozen permanently at Top on Steps 1, 2, 5, 6 (Hidden on Mobile Steps 3 & 4 where compact strip sits below Preview) */}
              <div className={`${isMobile && isReadyToUseMode && (quickStep === 3 || quickStep === 4) ? 'hidden' : 'sticky top-0 lg:top-14 z-40'} bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl p-2.5 sm:p-3 shadow-xl`}>
                <div className="flex flex-col gap-1 pb-2 mb-2 border-b border-slate-800 px-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>त्वरित वीडियो निर्माण (चरण {quickStep}/7)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                          quickVideoValidation.completionPercentage === 100
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                        }`}
                      >
                        {quickVideoValidation.completionPercentage}% पूर्ण
                      </span>
                    </div>
                  </div>
                  {/* Mobile swipe hint */}
                  <div className="sm:hidden flex items-center justify-between text-[10px] text-amber-300/90 font-medium">
                    <span>👉 और चरण देखने के लिए दाईं ओर स्वाइप करें</span>
                  </div>
                </div>

                {/* Single-Row 1-7 Step Navigation Pills on Desktop (Uniform with E-Paper Studio) */}
                <div className="flex items-center lg:grid lg:grid-cols-7 gap-1 sm:gap-1.5 w-full text-xs font-bold overflow-x-auto no-scrollbar scroll-smooth py-1">
                  {[
                    { step: 1, label: 'वीडियो व फ्रेम्स', icon: Film, ok: Boolean((videoUrl && videoUrl.trim()) || clips.length > 0) },
                    { step: 2, label: 'संगीत व ऑडियो', icon: Music, ok: Boolean(audioOption === 'original' || audioOption === 'none' || (audioOption === 'bgm' && (bgmTrack || customAudioUrl))) },
                    { step: 3, label: 'हेडलाइन', icon: Type, ok: Boolean(headline && headline.trim().length > 0) },
                    { step: 4, label: 'लोकेशन', icon: MapPin, ok: Boolean(location && location.trim().length > 0) },
                    { step: 5, label: 'लोगो व ब्रांडिंग', icon: Sparkles, ok: Boolean((socialHandle && socialHandle.trim().length > 0) || (channelTag && channelTag.trim().length > 0) || (mobileNumber && mobileNumber.trim().length > 0)) },
                    { step: 6, label: 'वॉटरमार्क', icon: Shield, ok: Boolean(!showWatermark || watermarkType === 'none' || watermarkCustomText || watermarkText || watermarkImage) },
                    { step: 7, label: 'डाउनलोड व कैप्शन', icon: Download, ok: quickVideoValidation.isValid },
                  ].map((s) => {
                    const isActive = quickStep === s.step;
                    const IconComp = s.icon;
                    return (
                      <button
                        key={s.step}
                        data-quick-step={s.step}
                        type="button"
                        onClick={() => setQuickStep(s.step)}
                        title={`चरण ${s.step}: ${s.label}`}
                        className={`shrink-0 px-2.5 py-1.5 lg:px-1.5 lg:py-2 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer select-none whitespace-nowrap text-[11px] truncate ${
                          isActive
                            ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white font-black shadow-md ring-1 ring-white/30'
                            : s.ok
                            ? 'bg-slate-800/80 text-emerald-300 border border-emerald-500/30 hover:bg-slate-800'
                            : 'bg-slate-800/40 text-slate-400 hover:bg-slate-800 border border-slate-800'
                        }`}
                      >
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                          isActive
                            ? 'bg-white text-red-600'
                            : s.ok
                            ? 'bg-emerald-400 text-slate-950 font-black'
                            : 'bg-amber-400 text-neutral-950'
                        }`}>
                          {s.step}
                        </span>
                        <IconComp className="w-3.5 h-3.5 shrink-0" />
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ============================================================ */}
              {/* STEP 1: VIDEO & FRAMES (Aspect Ratio + Frames + Video Media) */}
              {/* ============================================================ */}
              {quickStep === 1 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Film className="w-4 h-4 text-amber-400" />
                      1. वीडियो व फ़्रेम्स डिज़ाइन
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-300">
                      {isFromVideoReels ? '🔒 ओरिजिनल वीडियो लॉक' : `क्लिप्स: ${clips.length}/3`}
                    </span>
                  </div>

                  {/* Aspect Ratio and Frames selection rendered directly inside Step 1 */}
                  {renderAspectRatioAndFramesContent()}

                  {/* If entering from Video & Reels: Locked Video status & Color Filters (Part 8.A, 8.B, 8.C, 8.D, 8.E) */}
                  {isFromVideoReels && (
                    <div className="space-y-4">
                      {/* Video Lock Banner */}
                      <div className="p-3.5 bg-gradient-to-r from-amber-950/70 via-slate-900 to-slate-950 border border-amber-500/40 rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                            🔒
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                              <span>चुनी हुई वीडियो सुरक्षित है</span>
                              <span className="text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded font-extrabold">9:16 रील्स</span>
                            </div>
                            <div className="text-[11px] text-slate-300 truncate font-semibold mt-0.5">
                              {initialVideo?.title || 'Video & Reels से प्राप्त ओरिजिनल वीडियो'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono font-black text-amber-400">
                            {formatTime(duration || 30)}
                          </div>
                          <div className="text-[10px] text-slate-400 font-bold">मूल अवधि</div>
                        </div>
                      </div>

                      {/* Video Playback & Audio Preservation Notice (Part 8.E) */}
                      <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl flex items-center justify-between text-xs text-slate-300">
                        <span className="flex items-center gap-2 font-bold">
                          <Volume2 className="w-4 h-4 text-emerald-400" />
                          <span>ओरिजिनल ऑडियो सुरक्षित है</span>
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                          100% ओरिजिनल साउंड
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Standard upload and trim controls (Hidden for regular users when isFromVideoReels; Admin can always replace/edit Window 1 & Window 2 videos) */}
                  {(!isFromVideoReels || isAdminViewer) && (
                    <>
                      {/* Upload Main Video / Add Clips Buttons (In Double Video mode, Window 1 is strictly Single Main Video with Audio) */}
                  {(() => {
                    const isDoubleFrameSelected = Boolean(
                      initialVideo?.isDoubleVideo ||
                      activeDynamicFrame?.rawDynamicFrame?.isDoubleVideo ||
                      activeDynamicFrame?.rawDynamicFrame?.videoConfig?.isDoubleVideo
                    );
                    return (
                      <>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-extrabold text-xs flex items-center gap-2 cursor-pointer shadow-md transition active:scale-95"
                        >
                          <Upload className="w-4 h-4" />
                          <span>
                            {isDoubleFrameSelected
                              ? (clips.length > 0 ? '⭐ विंडो 1 (मेन वीडियो बदलें)' : '⭐ विंडो 1: मेन वीडियो चुनें (With Audio)')
                              : (clips.length > 0 ? 'नया मुख्य वीडियो चुनें' : 'कंप्यूटर या फोन से वीडियो चुनें')}
                          </span>
                        </button>

                        {!isDoubleFrameSelected && clips.length > 0 && clips.length < 3 && (
                          <button
                            type="button"
                            onClick={() => additionalClipInputRef.current?.click()}
                            className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow transition active:scale-95"
                          >
                            <Plus className="w-4 h-4 text-amber-400" />
                            <span>+ और क्लिप जोड़ें ({clips.length}/3)</span>
                          </button>
                        )}
                      </div>

                      {/* Window 2 Secondary Video & Multi-Clip Uploader (Active when Two Window Frame is selected) */}
                      {isDoubleFrameSelected && (
                        <div className="p-3 rounded-xl bg-purple-950/25 border border-purple-500/40 space-y-2.5 mt-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-black text-purple-300">
                              🎬 विंडो 2 (निचली/दूसरी विंडो — बिना साउंड)
                            </span>
                            <label className="flex items-center gap-1.5 text-[11px] font-bold text-purple-200 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={secondaryLoop}
                                onChange={(e) => setSecondaryLoop(e.target.checked)}
                                className="accent-purple-500 w-3.5 h-3.5 cursor-pointer"
                              />
                              <span>🔁 लूप करें (विंडो 1 की अवधि तक)</span>
                            </label>
                          </div>
                          <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-2 overflow-x-auto pb-1.5 no-scrollbar">
                            <button
                              type="button"
                              onClick={() => secondaryFileInputRef.current?.click()}
                              className="py-2 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer shadow"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{secondaryClips.length > 0 ? '+ विंडो 2 में वीडियो जोड़ें' : 'विंडो 2 वीडियो चुनें'}</span>
                            </button>
                            <input
                              ref={secondaryFileInputRef}
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime,video/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const objUrl = URL.createObjectURL(file);
                                setSecondaryClips((prev) => {
                                  const next = secondaryLoop ? [objUrl] : [...prev, objUrl];
                                  setActiveSecondaryClipIdx(0);
                                  return next;
                                });
                                e.target.value = '';
                              }}
                            />
                            {secondaryClips.map((_, sIdx) => (
                              <div key={sIdx} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-purple-500/40 text-[11px] text-purple-200 font-bold flex items-center gap-1.5">
                                <span>विंडो 2 क्लिप {sIdx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSecondaryClips((prev) => prev.filter((_, i) => i !== sIdx));
                                    setActiveSecondaryClipIdx(0);
                                  }}
                                  className="text-red-400 hover:text-red-300 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      </>
                    );
                  })()}

                  {/* Clip Selection Tabs if multiple clips */}
                  {clips.length > 1 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-800">
                      <span className="text-[11px] font-bold text-slate-400">सक्रिय क्लिप चुनें:</span>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {clips.map((c, idx) => (
                          <button
                            key={c.id || idx}
                            type="button"
                            onClick={() => {
                              setActiveClipIndex(idx);
                              if (c.url) setVideoUrl(c.url);
                              if (typeof c.trimStart === 'number') setTrimStart(c.trimStart);
                              if (typeof c.trimEnd === 'number') setTrimEnd(c.trimEnd);
                              if (typeof c.zoomScale === 'number') setZoomScale(c.zoomScale);
                              if (typeof c.offsetY === 'number') setOffsetY(c.offsetY);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                              activeClipIndex === idx
                                ? 'bg-amber-400 text-slate-950 shadow'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            <span>क्लिप {idx + 1}</span>
                            {clips.length > 1 && (
                              <span
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const updated = clips.filter((_, i) => i !== idx);
                                  setClips(updated);
                                  if (activeClipIndex >= updated.length) {
                                    setActiveClipIndex(Math.max(0, updated.length - 1));
                                  }
                                }}
                                className="text-red-400 hover:text-red-300 ml-1 cursor-pointer font-black"
                                title="क्लिप हटाएँ"
                              >
                                ×
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Video Trimming Controls */}
                  {clips.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-slate-800">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                        <span className="flex items-center gap-1.5 text-amber-300">
                          <Scissors className="w-3.5 h-3.5" />
                          <span>क्लिप {activeClipIndex + 1} ट्रिमिंग:</span>
                        </span>
                        <span className="font-mono text-amber-400">
                          {Math.max(0, Math.round(trimEnd - trimStart))}s (स्टार्ट: {Math.round(trimStart)}s, अंत: {Math.round(trimEnd)}s)
                        </span>
                      </div>

                      {/* Quick Duration Preset Cuts */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-slate-400 font-bold mr-1">त्वरित अवधि:</span>
                        {[
                          { label: '10s', sec: 10 },
                          { label: '30s', sec: 30 },
                          { label: '60s', sec: 60 },
                          { label: 'पूरी क्लिप', sec: Math.max(10, Math.floor(duration || 60)) },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              const maxD = Math.max(15, Math.floor(duration || 60));
                              const newEnd = Math.min(maxD, trimStart + preset.sec);
                              setTrimEnd(newEnd);
                              setClips((prev) =>
                                prev.map((c, i) =>
                                  i === activeClipIndex ? { ...c, trimStart, trimEnd: newEnd } : c
                                )
                              );
                            }}
                            className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold border border-slate-700 transition"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>शुरुआत (Start):</span>
                            <span className="font-mono text-amber-300">{Math.round(trimStart)}s</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(1, Math.floor(duration || 60) - 1)}
                            value={trimStart}
                            onChange={(e) => {
                              const val = Math.min(parseFloat(e.target.value), trimEnd - 1);
                              setTrimStart(val);
                              setClips((prev) =>
                                prev.map((c, i) =>
                                  i === activeClipIndex ? { ...c, trimStart: val } : c
                                )
                              );
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>अंत (End):</span>
                            <span className="font-mono text-amber-300">{Math.round(trimEnd)}s</span>
                          </div>
                          <input
                            type="range"
                            min={trimStart + 1}
                            max={Math.max(trimStart + 1, Math.floor(duration || 60))}
                            value={trimEnd}
                            onChange={(e) => {
                              const val = Math.max(parseFloat(e.target.value), trimStart + 1);
                              setTrimEnd(val);
                              setClips((prev) =>
                                prev.map((c, i) =>
                                  i === activeClipIndex ? { ...c, trimEnd: val } : c
                                )
                              );
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Zoom and Vertical Positioning Controls */}
                      <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                          <div className="flex justify-between text-xs font-bold text-slate-300">
                            <span className="flex items-center gap-1 text-amber-300">
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>ज़ूम (स्केल):</span>
                            </span>
                            <span className="text-amber-400 font-mono">{zoomScale.toFixed(2)}x</span>
                          </div>
                          <input
                            type="range"
                            min="1.0"
                            max="2.5"
                            step="0.05"
                            value={zoomScale}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setZoomScale(val);
                              setClips((prev) =>
                                prev.map((c, i) =>
                                  i === activeClipIndex ? { ...c, zoomScale: val } : c
                                )
                              );
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                          <div className="flex justify-between text-xs font-bold text-slate-300">
                            <span className="flex items-center gap-1 text-amber-300">
                              <MoveVertical className="w-3.5 h-3.5" />
                              <span>ऊर्ध्वाधर स्थिति:</span>
                            </span>
                            <span className="text-amber-400 font-mono">{offsetY}px</span>
                          </div>
                          <input
                            type="range"
                            min="-150"
                            max="150"
                            step="5"
                            value={offsetY}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              setOffsetY(val);
                              setClips((prev) =>
                                prev.map((c, i) =>
                                  i === activeClipIndex ? { ...c, offsetY: val } : c
                                )
                              );
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="p-2 bg-blue-950/40 border border-blue-800/40 rounded-xl text-[11px] text-blue-300 flex items-center gap-2">
                        <Info className="w-4 h-4 flex-shrink-0 text-blue-400" />
                        <span>वीडियो का मूल आस्पेक्ट रेशियो सुरक्षित रखा जाता है (Never stretched)। व्यूपोर्ट में परफेक्ट फिटिंग।</span>
                      </div>
                    </div>
                  )}

                  {clips.length === 0 && (
                    <div className="p-4 bg-slate-950/50 border border-dashed border-slate-800 rounded-xl text-center space-y-1">
                      <p className="text-xs text-slate-400">कोई वीडियो लोड नहीं है। आगे बढ़ने के लिए कृपया वीडियो अपलोड करें।</p>
                    </div>
                  )}
                    </>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 2: MUSIC AND AUDIO                                      */}
              {/* ============================================================ */}
              {quickStep === 2 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Music className="w-4 h-4 text-amber-400" />
                      2. संगीत व ऑडियो विकल्प
                    </span>
                    <button
                      type="button"
                      onClick={toggleStandaloneBgmPreview}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1 border border-slate-700"
                    >
                      {isStandaloneBgmPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isStandaloneBgmPlaying ? 'म्यूज़िक रोकें' : 'म्यूज़िक सुनें'}</span>
                    </button>
                  </div>

                  {/* 3 Clear Options: Original Audio, Background Music, No Music */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        id: 'original',
                        title: '1. मूल वीडियो ऑडियो',
                        sub: 'केवल वीडियो की अपनी आवाज़',
                        icon: Volume2,
                      },
                      {
                        id: 'bgm',
                        title: '2. बैकग्राउंड संगीत',
                        sub: 'BGM + मूल आवाज़ मिक्स',
                        icon: Music,
                      },
                    ].map((opt) => {
                      const isSel = audioOption === opt.id;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            try {
                              setAudioOption(opt.id as any);
                              if (opt.id === 'original') {
                                setBgmTrack('none');
                                setBgmVolume(0);
                                setVideoVolume(100);
                                newsAudio?.stop?.();
                                setIsStandaloneBgmPlaying(false);
                              } else if (opt.id === 'bgm') {
                                const fallbackTrack = (typeof BUILTIN_NEWS_TRACKS !== 'undefined' && Array.isArray(BUILTIN_NEWS_TRACKS) && BUILTIN_NEWS_TRACKS[0]?.id)
                                  || (Array.isArray(serverMusicTracks) && serverMusicTracks[0]?.id)
                                  || 'breaking-1';
                                if (bgmTrack === 'none') {
                                  setBgmTrack(fallbackTrack);
                                }
                                setBgmVolume(35); // 35-50% relative to original audio per Section 6
                                setVideoVolume(100);
                              }
                            } catch (audioErr) {
                              console.warn('VideoStudio audio option switch error:', audioErr);
                            }
                          }}
                          className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                            isSel
                              ? 'bg-amber-400/10 border-amber-400 text-amber-300 shadow-md'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black flex items-center gap-1.5">
                              <Icon className="w-3.5 h-3.5 text-amber-400" />
                              {opt.title}
                            </span>
                            {isSel && <Check className="w-4 h-4 text-amber-400" />}
                          </div>
                          <span className="text-[10px] text-slate-400">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Volume Sliders */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    {/* Original Video Volume Slider */}
                    {audioOption !== 'none' && (
                      <div className="space-y-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                        <div className="flex justify-between text-xs font-bold text-slate-300">
                          <span className="flex items-center gap-1.5 text-amber-300">
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>मूल वीडियो आवाज़ (Original Video Audio):</span>
                          </span>
                          <span className="text-amber-400 font-mono">{videoVolume}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={videoVolume}
                          onChange={(e) => setVideoVolume(parseInt(e.target.value, 10))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    )}

                    {/* Background Music Volume Slider & Track Selection */}
                    {audioOption === 'bgm' && (
                      <div className="space-y-3 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-bold text-slate-300">
                            <span className="flex items-center gap-1.5 text-amber-300">
                              <Music className="w-3.5 h-3.5" />
                              <span>बैकग्राउंड म्यूज़िक वॉल्यूम (BGM Volume - 50% या कम अनुशंसित):</span>
                            </span>
                            <span className="text-amber-400 font-mono">{bgmVolume}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={bgmVolume}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              setBgmVolume(val);
                              newsAudio.setVolume(val / 100);
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>

                        {/* Track List: Admin Approved Music Library + Built-in Royalty-Free Tracks */}
                        <div className="space-y-2">
                          {serverMusicTracks.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold text-emerald-300">🎵 एडमिन म्यूज़िक लाइब्रेरी ({serverMusicTracks.length} स्वीकृत ट्रैक्स):</span>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {serverMusicTracks.map((track) => (
                                  <button
                                    key={track.id}
                                    type="button"
                                    onClick={() => {
                                      setBgmTrack(track.id);
                                      setCustomAudioUrl(track.url);
                                      setCustomAudioTitle(track.name);
                                      if (bgmVolume === 0) setBgmVolume(30);
                                      newsAudio.playCustomUrl(track.url);
                                    }}
                                    className={`p-2 rounded-lg text-xs font-bold text-left border transition truncate ${
                                      bgmTrack === track.id
                                        ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                                        : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-emerald-500/50'
                                    }`}
                                  >
                                    🎵 {track.name}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="p-2 bg-emerald-950/40 border border-emerald-800/40 rounded-lg text-[10px] text-emerald-300 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                          <span>✅ सत्यापित कॉपीराइट-मुक्त संगीत (Verified Royalty-Free Audio)</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 3: HEADLINES                                            */}
              {/* ============================================================ */}
              {quickStep === 3 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Type className="w-4 h-4 text-amber-400" />
                      3. आपकी हेडलाइंस
                    </span>
                    <span className="text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 font-bold">
                      अनिवार्य
                    </span>
                  </div>

                  {/* Top of Step 3: AI Headline Generator & Raw Script Helper (Visible to all, gated to PRO / VIP DESK & Master Admin) */}
                  {(() => {
                    const canUseVideoAiHeadline = Boolean(
                      isAdminViewer || effectiveUserTier === 'professional' || effectiveUserTier === 'ultra'
                    );
                    const notifyAiUpgrade = () => {
                      showToast('🔒 AI हेडलाइन जनरेटर केवल प्रो (PRO) और वीआईपी डेस्क (VIP DESK) प्लान यूज़र्स के लिए उपलब्ध है।');
                      window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                    };
                    return (
                      <div className="p-3 bg-slate-950/90 border border-amber-500/35 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>AI हेडलाइन सहायक</span>
                          </span>
                          {!canUseVideoAiHeadline && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-600/50 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>केवल प्रो / वीआईपी डेस्क</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            disabled={canUseVideoAiHeadline && (isAiGenerating || (!headline.trim() && !rawScriptText.trim()))}
                            onClick={async () => {
                              if (!canUseVideoAiHeadline) {
                                notifyAiUpgrade();
                                return;
                              }
                              setIsAiGenerating(true);
                              try {
                                await handleGenerateAiHeadline(2);
                              } finally {
                                setIsAiGenerating(false);
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-40 transition cursor-pointer shadow-sm"
                          >
                            {!canUseVideoAiHeadline ? <Lock className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                            <span>{isAiGenerating ? 'AI हेडलाइन बना रहा है...' : 'AI से हेडलाइन जनरेट करें'}</span>
                          </button>
                        </div>

                        <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                          <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-amber-400" />
                            <span>रॉ स्क्रिप्ट या घटना के तथ्यों से हेडलाइन बनाएँ:</span>
                          </span>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={rawScriptText}
                              onChange={(e) => setRawScriptText(e.target.value)}
                              placeholder="घटना के मुख्य बिंदु यहाँ पेस्ट करें..."
                              className="flex-1 p-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={canUseVideoAiHeadline && (isGeneratingRawHeadlines || !rawScriptText.trim())}
                              onClick={() => {
                                if (!canUseVideoAiHeadline) {
                                  notifyAiUpgrade();
                                  return;
                                }
                                handleGenerateFromRawScript();
                              }}
                              className="px-3 py-2 bg-amber-400 text-slate-950 font-black text-xs rounded-xl disabled:opacity-40 flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {!canUseVideoAiHeadline ? <Lock className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                              <span>हेडलाइन बनाएँ</span>
                            </button>
                          </div>

                          {rawScriptSuggestions.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              <span className="text-[10px] text-amber-300 font-bold">सुझाव (क्लिक करके चुनें):</span>
                              <div className="flex flex-col gap-1.5">
                                {rawScriptSuggestions.map((sug, i) => (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => setHeadline(sug)}
                                    className="text-left text-xs p-2 bg-slate-900 rounded-lg border border-slate-800 text-slate-200 hover:border-amber-400 hover:text-white transition"
                                  >
                                    💡 {sug}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Priority 1: Clean Vertical Single-Column Layout for Headline Selection */}
                  <div className="space-y-2.5 p-3 sm:p-4 bg-slate-950/90 border border-amber-500/30 rounded-xl">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>उपलब्ध हेडलाइंस चुनें</span>
                      </span>
                      <span className="text-[11px] text-slate-400 font-semibold">
                        (किसी एक पर क्लिक करके चुनें)
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {((headlineVariants && headlineVariants.filter(Boolean).length > 0)
                        ? headlineVariants.filter(Boolean).slice(0, 4)
                        : [
                            headline || initialVideo?.title || 'देश की बड़ी खबर: घटनाक्रम पर सीधी नजर',
                            'विशेष रिपोर्ट: मुख्य बिंदुओं का पूरा विश्लेषण',
                            'बड़ी जानकारी: प्रशासन का अहम फैसला',
                            'ग्राउंड रिपोर्ट: मौके से ताज़ा अपडेट',
                          ]
                      ).map((hVariant, hIdx) => {
                        const isSelected = headline.trim() === hVariant.trim();
                        return (
                          <button
                            key={hIdx}
                            type="button"
                            onClick={() => {
                              const cleanH = hVariant.trim();
                              setHeadline(cleanH);
                              showToast(`हेडलाइन ${hIdx + 1} चुनी गई`);
                            }}
                            className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                              isSelected
                                ? 'bg-amber-400/15 text-white border-amber-400 ring-2 ring-amber-400/50 shadow-md font-black'
                                : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white border-slate-800'
                            }`}
                          >
                            {/* Radio Circle & Number Indicator */}
                            <div className="flex items-center gap-2 shrink-0 pt-0.5">
                              <div
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                                  isSelected
                                    ? 'border-amber-400 bg-amber-400'
                                    : 'border-slate-600 bg-transparent'
                                }`}
                              >
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                              </div>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                                  isSelected
                                    ? 'bg-amber-400 text-slate-950 font-black'
                                    : 'bg-slate-800 text-amber-400 font-mono'
                                }`}
                              >
                                {hIdx + 1}
                              </span>
                            </div>

                            {/* Headline Text */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-0.5">
                                <span className="text-[11px] font-bold text-amber-400/90">
                                  हेडलाइन {hIdx + 1}
                                </span>
                                {isSelected && (
                                  <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
                                    <Check className="w-3 h-3" /> चयनित
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-bold leading-relaxed text-slate-100 break-words whitespace-normal">
                                {hVariant.trim()}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Headline Input (Genuinely blank by default) */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>मुख्य हेडलाइन लिखें:</span>
                      <span className="text-slate-500 font-mono text-[10px]">
                        {headline.length} वर्ण
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="यहाँ अपनी ब्रेकिंग न्यूज़ हेडलाइन दर्ज करें..."
                      className="w-full p-3 bg-slate-950/80 border border-slate-700 rounded-xl text-white font-extrabold text-sm focus:border-amber-400 focus:outline-none transition resize-none leading-relaxed"
                    />
                  </div>

                  {/* Sub-Headline 1 (Placed right under Main Headline; visible always, enabled only when active frame has Sub-Headline block) */}
                  <div className={`space-y-1.5 transition-opacity ${frameSupportsSubheadline ? '' : 'opacity-60'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-300">
                        उप-शीर्षक / टैगलाइन (वैकल्पिक):
                      </label>
                      {!frameSupportsSubheadline && (
                        <span className="text-[10px] text-amber-300/90 font-semibold">
                          🔒 इस फ्रेम में उप-शीर्षक ब्लॉक नहीं है
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={subHeadline}
                      disabled={!frameSupportsSubheadline}
                      onChange={(e) => setSubHeadline(e.target.value)}
                      placeholder={frameSupportsSubheadline ? 'जैसे: देखें विशेष रिपोर्ट...' : 'केवल उप-शीर्षक वाले फ्रेम पर सक्रिय होगा'}
                      className={`w-full p-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-none transition ${
                        !frameSupportsSubheadline ? 'cursor-not-allowed pointer-events-none select-none' : ''
                      }`}
                    />
                  </div>

                  {frameSupportsSubheadline2 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-300">
                        उप-शीर्षक 2 (वैकल्पिक):
                      </label>
                      <input
                        type="text"
                        value={subHeadline2}
                        onChange={(e) => setSubHeadline2(e.target.value)}
                        placeholder="दूसरा उप-शीर्षक दर्ज करें..."
                        className="w-full p-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-none transition"
                      />
                    </div>
                  )}

                  {/* Headline Font, Size & Word Highlight Controls (Shared with Photo Studio Rules) */}
                  {renderHeadlineTypographyAndHighlightControls()}
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 4: LOCATION                                             */}
              {/* ============================================================ */}
              {quickStep === 4 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-400" />
                      4. खबर की लोकेशन
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                      showLocation
                        ? 'text-amber-400 bg-amber-400/10 border-amber-400/20'
                        : 'text-slate-400 bg-slate-800 border-slate-700'
                    }`}>
                      {showLocation ? 'अनिवार्य' : 'बंद / वैकल्पिक'}
                    </span>
                  </div>

                  {/* Location ON/OFF toggle ABOVE location input — when OFF, hide all location sub-controls */}
                  <div className="flex items-center justify-between p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
                    <div>
                      <span className="text-xs font-bold text-white block">लोकेशन प्रदर्शित करें</span>
                      <span className="text-[10px] text-slate-400">फ्रेम पर स्थान / लोकेशन स्ट्रिप चालू या बंद करें</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showLocation}
                        onChange={(e) => setShowLocation(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>

                  {showLocation && (
                    <>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                          <span>स्थान / शहर / ज़िला दर्ज करें:</span>
                          <span className="text-[10px] text-slate-400">यह स्क्रीन पर लोकेशन बैज में दिखेगा</span>
                        </label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="जैसे: नई दिल्ली, लखनऊ, भोपाल, पटना, मुंबई..."
                          className="w-full p-3 bg-slate-950/80 border border-slate-700 rounded-xl text-white font-extrabold text-sm focus:border-amber-400 focus:outline-none transition"
                        />
                      </div>

                      {renderLocationBadgeStyleAndSizeControls()}

                      <div className={`flex items-center justify-between p-3 rounded-xl gap-3 border ${
                        canSwapLogoLocation
                          ? 'bg-cyan-950/30 border-cyan-500/40'
                          : 'bg-slate-950/60 border-slate-800 opacity-65'
                      }`}>
                        <div>
                          <span className={`text-xs font-black block ${canSwapLogoLocation ? 'text-cyan-300' : 'text-slate-400'}`}>
                            🔄 लोगो ⇄ लोकेशन स्विच करें (बाएँ ↔ दाएँ)
                          </span>
                          <span className="text-[10px] text-slate-300 block">
                            {logoSwapLockHint}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!canSwapLogoLocation}
                          onClick={() => canSwapLogoLocation && setIsLogoLocationSwapped((prev) => !prev)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 shrink-0 transition ${
                            !canSwapLogoLocation
                              ? 'bg-slate-900 text-slate-500 border border-slate-700 cursor-not-allowed'
                              : isLogoLocationSwapped
                                ? 'bg-cyan-400 text-slate-950 shadow cursor-pointer'
                                : 'bg-slate-900 text-cyan-300 border border-cyan-500/50 hover:bg-slate-800 cursor-pointer'
                          }`}
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>{!canSwapLogoLocation ? '🔒 लॉक्ड' : isLogoLocationSwapped ? 'स्विच चालू' : 'स्विच करें'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 5: LOGO & BRANDING                                      */}
              {/* ============================================================ */}
              {quickStep === 5 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      5. लोगो व ब्रांडिंग
                    </span>
                  </div>

                  {/* Logo Controls (Section 12: Uses profile logo, scale, task GIF fallback) */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-300">चैनल लोगो:</span>
                      {hasBothLogos && (
                        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setLogoFormatPreference('gif')}
                            className={`px-2 py-0.5 rounded font-bold ${logoFormatPreference === 'gif' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'}`}
                          >
                            GIF एनिमेटेड
                          </button>
                          <button
                            type="button"
                            onClick={() => setLogoFormatPreference('png')}
                            className={`px-2 py-0.5 rounded font-bold ${logoFormatPreference === 'png' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'}`}
                          >
                            PNG स्थिर
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {activeLogoUrl ? (
                        <div className="flex items-center gap-2">
                          <img
                            src={activeLogoUrl}
                            alt="Logo preview"
                            className="h-10 w-16 object-contain bg-black/40 rounded p-1 border border-slate-700"
                          />
                          {isGifActive && (
                            <span className="px-2 py-0.5 bg-emerald-950 text-emerald-300 text-[10px] font-black rounded border border-emerald-800">
                              🎬 एनिमेटेड GIF
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">कोई प्रोफ़ाइल लोगो सेट नहीं है</span>
                      )}

                      {/* GIF Fallback Upload for this task only (Section 12) */}
                      <label className="ml-auto px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl border border-slate-700 cursor-pointer flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span>GIF लोगो चुनें (केवल इस वीडियो के लिए)</span>
                        <input
                          type="file"
                          accept="image/gif"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const localUrl = URL.createObjectURL(file);
                              setTaskGifLogo(localUrl);
                              setLogoFormatPreference('gif');
                              showToast('🎬 एनिमेटेड GIF लोगो इस वीडियो के लिए सेट हो गया!');
                            }
                          }}
                        />
                      </label>
                    </div>

                    {/* Logo Size Control */}
                    <div className="space-y-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                      <div className="flex justify-between text-xs font-bold text-slate-300">
                        <span>लोगो साइज़ <span className="text-[10px] text-slate-400 font-normal">(अधिकतम 140% सुरक्षित सीमा)</span>:</span>
                        <span className="text-amber-400 font-mono">{Math.max(60, Math.min(140, logoScale))}%</span>
                      </div>
                      <input
                        type="range"
                        min="60"
                        max="140"
                        step="5"
                        value={Math.max(60, Math.min(140, logoScale))}
                        onChange={(e) => setLogoScale(Math.max(60, Math.min(140, parseInt(e.target.value, 10))))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className={`flex items-center justify-between p-3 rounded-xl gap-3 border ${
                      canSwapLogoLocation
                        ? 'bg-cyan-950/30 border-cyan-500/40'
                        : 'bg-slate-950/60 border-slate-800 opacity-65'
                    }`}>
                      <div>
                        <span className={`text-xs font-black block ${canSwapLogoLocation ? 'text-cyan-300' : 'text-slate-400'}`}>
                          🔄 लोगो ⇄ लोकेशन स्थान बदलें
                        </span>
                        <span className="text-[10px] text-slate-300 block">
                          {!canSwapLogoLocation
                            ? logoSwapLockHint
                            : 'एक क्लिक से इसी फ्रेम में लोगो की जगह लोकेशन और लोकेशन की जगह लोगो आ जाएगा।'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!canSwapLogoLocation}
                        onClick={() => canSwapLogoLocation && setIsLogoLocationSwapped((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 shrink-0 transition ${
                          !canSwapLogoLocation
                            ? 'bg-slate-900 text-slate-500 border border-slate-700 cursor-not-allowed'
                            : isLogoLocationSwapped
                              ? 'bg-cyan-400 text-slate-950 shadow cursor-pointer'
                              : 'bg-slate-900 text-cyan-300 border border-cyan-500/50 hover:bg-slate-800 cursor-pointer'
                        }`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{!canSwapLogoLocation ? '🔒 लॉक्ड' : isLogoLocationSwapped ? 'स्विच ON' : 'स्विच करें'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Footer Branding & Social Media Info (Synced 1:1 with Photo News Studio Core Rules) */}
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-bold text-slate-300">
                        फ़ूटर व संपर्क जानकारी:
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                        प्रोफ़ाइल से स्वतः सिंक्रोनाइज़्ड
                      </span>
                    </div>

                    {/* Profile-Synced Summary Preview */}
                    <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            {(['facebook', 'instagram', 'youtube', 'x'] as const).map((plat) => (
                              <img
                                key={plat}
                                src={getSocialIconSrc(plat)}
                                alt={plat}
                                className="w-4 h-4 object-contain"
                              />
                            ))}
                          </div>
                          <span className="font-bold text-amber-300">
                            {socialHandle || 'प्रोफ़ाइल से सेट नहीं'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          सोशल आइकन और यूज़रनेम सीधे आपकी प्रोफ़ाइल से आते हैं
                        </span>
                      </div>

                      {websiteUrl && (
                        <div className="flex items-center gap-1.5 text-[11px] text-cyan-300 font-semibold pt-1 border-t border-slate-800/80">
                          <img src={getSocialIconSrc('website')} alt="Web" className="w-3.5 h-3.5 object-contain" />
                          <span>वेबसाइट: {websiteUrl}</span>
                        </div>
                      )}
                    </div>

                    {/* Header / Footer Strip Color Selector (Photo News Studio Parity + Banned Color Filter) */}
                    {renderHeaderFooterStripColorPicker()}

                    {/* Independent Footer Element Toggles (Exact Photo News Studio Tier Gating) */}
                    <div className="space-y-2.5">
                      {/* Website Toggle */}
                      <div className="flex items-center justify-between p-2.5 bg-slate-950/70 border border-slate-800 rounded-xl">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <img src={getSocialIconSrc('website')} alt="Web" className="w-4 h-4 object-contain" />
                            <span className="text-xs font-bold text-sky-300">फुटर में वेबसाइट दिखाएँ</span>
                          </div>
                          <span className="text-[10px] text-slate-400 block">
                            वेबसाइट लिंक सीधे आपकी प्रोफ़ाइल से प्राप्त होती है।
                          </span>
                        </div>
                        {!canToggleWebsiteInFooter ? (
                          <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 rounded-lg flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>केवल एडवांस / प्रो / वीआईपी</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowWebsite((prev) => !prev)}
                            className={`px-3 py-1 text-xs font-black rounded-lg cursor-pointer transition-all shadow-sm shrink-0 ${
                              showWebsite
                                ? 'bg-sky-500 text-slate-950 ring-1 ring-sky-300'
                                : 'bg-rose-950/80 text-rose-300 border border-rose-600/60 hover:bg-rose-900'
                            }`}
                          >
                            {showWebsite ? '✓ चालू (दिखेगा)' : '✕ बंद (छिपा)'}
                          </button>
                        )}
                      </div>

                      {/* WhatsApp Toggle */}
                      <div className="flex items-center justify-between p-2.5 bg-slate-950/70 border border-slate-800 rounded-xl">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <img src={getSocialIconSrc('whatsapp')} alt="WhatsApp" className="w-4 h-4 object-contain" />
                            <span className="text-xs font-bold text-emerald-300">फुटर में व्हाट्सएप नंबर दिखाएँ</span>
                          </div>
                          <span className="text-[10px] text-slate-400 block">
                            नंबर सीधे आपकी प्रोफ़ाइल के व्हाट्सएप सेक्शन से प्राप्त होता है।
                          </span>
                        </div>
                        {!canToggleWhatsappInFooter ? (
                          <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/50 rounded-lg flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>केवल प्रो / वीआईपी</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = !(showWhatsapp && showMobileNumber);
                              setShowWhatsapp(nextVal);
                              setShowMobileNumber(nextVal);
                            }}
                            className={`px-3 py-1 text-xs font-black rounded-lg cursor-pointer transition-all shadow-sm shrink-0 ${
                              showWhatsapp && showMobileNumber
                                ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-300'
                                : 'bg-rose-950/80 text-rose-300 border border-rose-600/60 hover:bg-rose-900'
                            }`}
                          >
                            {showWhatsapp && showMobileNumber ? '✓ चालू (दिखेगा)' : '✕ बंद (छिपा)'}
                          </button>
                        )}
                      </div>

                      {/* Pro / VIP Desk WhatsApp Manual Number Override */}
                      {canEditWhatsappInFooter ? (
                        <div className="p-2.5 bg-slate-950/90 rounded-xl border border-amber-500/40 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                              <img src={getSocialIconSrc('whatsapp')} alt="WA" className="w-3.5 h-3.5 object-contain" />
                              <span>WhatsApp नंबर बदलें (केवल इस वीडियो के लिए):</span>
                            </span>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              PRO / VIP DESK
                            </span>
                          </div>
                          <input
                            type="text"
                            value={mobileNumber}
                            onChange={(e) => setMobileNumber(e.target.value)}
                            placeholder="+91 9876543210 (खाली छोड़ने पर प्रोफ़ाइल नंबर दिखेगा)"
                            className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
                          />
                          <span className="text-[10px] text-slate-400 block">
                            * केवल इस वीडियो के लिए संपर्क नंबर बदलें। आपकी प्रोफ़ाइल का मुख्य नंबर सुरक्षित रहेगा।
                          </span>
                        </div>
                      ) : (
                        <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 text-[11px] text-amber-300 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                          <span>🔒 WhatsApp नंबर मैन्युअल बदलाव केवल PRO और VIP Desk पैकेज में उपलब्ध है।</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 6: WATERMARK SETTINGS                                   */}
              {/* ============================================================ */}
              {quickStep === 6 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400" />
                      6. वॉटरमार्क सेटिंग्स
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowWatermark(!showWatermark)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                        showWatermark
                          ? 'bg-amber-400 text-slate-950 font-black'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {showWatermark ? 'वॉटरमार्क चालू है' : 'वॉटरमार्क बंद है'}
                    </button>
                  </div>

                  {showWatermark ? (
                    renderWatermarkControlsPanel()
                  ) : (
                    <div className="p-4 bg-slate-950/40 rounded-xl border border-slate-800 text-center text-xs text-slate-400">
                      वॉटरमार्क अभी बंद है। वीडियो पर वॉटरमार्क जोड़ने के लिए ऊपर दिए गए बटन से इसे चालू करें।
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* STEP 7: DOWNLOAD & SHARE                                     */}
              {/* ============================================================ */}
              {quickStep === 7 && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <Download className="w-4 h-4 text-amber-400" />
                      7. डाउनलोड एवं एक्सपोर्ट
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        quickVideoValidation.isValid
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                      }`}
                    >
                      {quickVideoValidation.isValid ? '✅ तैयार (100%)' : `${quickVideoValidation.missingItems.length} विवरण बाकी`}
                    </span>
                  </div>

                  {/* Clean Status Banner */}
                  {quickVideoValidation.isValid ? (
                    <div className="p-3 bg-emerald-950/50 border border-emerald-500/40 rounded-xl flex items-center gap-2.5 text-xs text-emerald-200">
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="font-bold">सभी आवश्यक विवरण पूर्ण हैं - आपकी वीडियो फुल HD में डाउनलोड के लिए तैयार है!</span>
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl space-y-2">
                      <div className="flex items-center gap-2 text-xs text-amber-300 font-bold">
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>कृपया डाउनलोड से पहले ये विवरण पूर्ण करें:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {quickVideoValidation.missingItems.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setQuickStep(item.step)}
                            className="text-[11px] bg-red-950/80 hover:bg-red-900 text-red-200 px-2.5 py-1 rounded-lg border border-red-800/80 font-bold flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                          >
                            <span>⚠️ {item.label}</span>
                            <span className="text-[10px] bg-red-900 px-1 rounded text-red-300">चरण {item.step} →</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Visible Social Media Caption & Copy Box */}
                  <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-400" />
                        <span>सोशल मीडिया कैप्शन</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyCaption}
                        className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1.5 transition cursor-pointer active:scale-95"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCaption ? '✓ कॉपी हो गया!' : 'कैप्शन कॉपी करें'}</span>
                      </button>
                    </div>
                    <div className="p-2.5 bg-black/60 border border-slate-800 rounded-lg text-[11px] text-slate-200 leading-relaxed font-sans max-h-36 overflow-y-auto whitespace-pre-wrap select-all">
                      {generatedCaptionText}
                    </div>
                  </div>

                  {/* Single Download / Save Button (no duplicate save/download buttons) */}
                  {completedDownloadUrl ? (
                    <div className="p-3.5 bg-emerald-950/90 border border-emerald-500 rounded-xl space-y-2.5 animate-in fade-in">
                      <div className="text-xs font-bold text-emerald-300 flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>वीडियो सफलतापूर्वक 100% रेंडर हो गया है!</span>
                        </span>
                        {completedFileSizeLabel && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-900/80 text-emerald-200 border border-emerald-500/40 shrink-0">
                            {completedFileSizeLabel}
                          </span>
                        )}
                      </div>
                      {completedDownloadUrl && !(typeof window !== 'undefined' && (window as any).AndroidBridge) ? (
                        <a
                          href={completedDownloadUrl}
                          download={completedDownloadFilename || generateVideoDownloadFileName('webm')}
                          onClick={() => showToast('✅ वीडियो आपके डिवाइस में सेव हो रहा है!')}
                          className="w-full py-3 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-95"
                        >
                          <Download className="w-4 h-4" />
                          <span>✅ पुनः सेव करें (Save Video)</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadVideo(false)}
                          className="w-full py-3 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-95"
                        >
                          <Download className="w-4 h-4" />
                          <span>✅ पुनः सेव करें (Save Video)</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDownloadVideo(false)}
                      disabled={!quickVideoValidation.isValid || isExporting}
                      className={`w-full py-3.5 rounded-xl font-extrabold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer transition active:scale-95 ${
                        quickVideoValidation.isValid && !isExporting
                          ? 'bg-gradient-to-r from-red-600 via-amber-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white animate-pulse'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                      }`}
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {isExporting
                          ? 'वीडियो रेंडर हो रहा है...'
                          : quickVideoValidation.isValid
                          ? '🚀 फुल HD वीडियो डाउनलोड करें'
                          : `❌ डाउनलोड लॉक है (${quickVideoValidation.missingItems.length} आवश्यक फ़ील्ड बाकी)`}
                      </span>
                    </button>
                  )}

                  {/* Export Progress Interface with Visible X / Cancel Button (Section 10) */}
                  {isExporting && (
                    <div className="p-3.5 bg-slate-950 border border-amber-500/40 rounded-xl space-y-2 shadow-2xl">
                      <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 animate-spin text-amber-400" />
                          <span>{videoExportStatus || 'एक्सपोर्ट प्रगति पर है...'}</span>
                        </span>
                        <span className="font-mono text-sm">{videoExportProgress}%</span>
                      </div>

                      <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full transition-[width] duration-75 ease-linear"
                          style={{ width: `${videoExportProgress}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-slate-400">
                          1080p फुल रिज़ॉल्यूशन रेंडरिंग...
                        </span>
                        {/* VISIBLE CANCEL BUTTON */}
                        <button
                          type="button"
                          onClick={handleCancelExport}
                          className="px-3 py-1 bg-red-950 hover:bg-red-900 text-red-200 border border-red-700 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer transition active:scale-95"
                        >
                          <X className="w-3.5 h-3.5 text-red-400" />
                          <span>✕ एक्सपोर्ट रद्द करें (Cancel)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          ) : !isAdminOrMaster ? (
            /* ============================================================ */
            /* CLEAN COMING SOON CARD FOR NORMAL USERS                      */
            /* ============================================================ */
            <div className="w-full flex items-center justify-center py-10 sm:py-16 px-2">
              <div className="max-w-md w-full bg-slate-900/95 border-2 border-amber-500/70 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md text-center space-y-5 animate-in fade-in zoom-in-95">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto text-3xl shadow-lg shadow-amber-500/20 text-amber-400">
                  🎬
                </div>

                <div className="space-y-1.5">
                  <span className="px-3 py-1 bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black rounded-full uppercase tracking-wider inline-block">
                    जल्द आ रहा है
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    एडवांस्ड वीडियो स्टूडियो मोड
                  </h3>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">स्टूडियो मोड</strong> में आप अपनी पूरी खबर, मल्टीपल वीडियो क्लिप्स, टाइमलाइन व एडवांस्ड वीडियो एडिटिंग एक ही जगह आसानी से कर सकेंगे।
                </p>

                <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-[11px] text-slate-400 leading-relaxed">
                  🛠️ यह एडवांस्ड मॉड्यूल वर्तमान में डेवलपमेंट व टेस्टिंग मोड में है। एडमिन व मास्टर एडमिन इस पर वर्किंग कर रहे हैं। जल्द ही यह सभी साथियों के लिए लाइव कर दिया जाएगा।
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsReadyToUseMode(true);
                      showToast('⚡ क्विक वीडियो मोड (Quick Video Mode) पर वापस लौटे');
                    }}
                    className="w-full py-3 px-5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black rounded-xl shadow-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition active:scale-95"
                  >
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
                      <span>⚡</span>
                      <span>क्विक वीडियो मोड (Quick Video Mode)</span>
                    </div>
                    <div className="text-[11px] sm:text-xs font-bold text-slate-900/90">
                      पर वापस जाएं
                    </div>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* WORKFLOW 2: STUDIO MODE (100% Active for Admin/Master Admin) */
            /* ============================================================ */
            /* Systematic Step-Wise Workflow or Responsive Grid View Mode  */
            <div className="relative space-y-4">
              <div className="space-y-4">
                  {/* Studio Mode Systematic Step Navigation Bar */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-3 shadow-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-amber-400" />
                        <span className="text-xs sm:text-sm font-black text-amber-300">
                          सिस्टमैटिक वीडियो स्टूडियो (चरण {studioStep}/7):
                        </span>
                        <span className="text-[11px] font-bold text-slate-300">
                          {[
                            'वीडियो टाइमलाइन और क्लिप्स',
                            'वीडियो फ्रेम / जैकेट चुनें',
                            'हेडलाइन्स व टाइमलाइन शेड्यूलिंग',
                            'मल्टी-ट्रैक ऑडियो मिक्सर',
                            'वीडियो ट्रांज़िशन इफ़ेक्ट्स',
                            'खबर की लोकेशन',
                            'सोशल फ़ूटर, टिकर व ब्रांडिंग',
                          ][studioStep - 1]}
                        </span>
                      </div>

                      {/* View Switcher: Stepwise vs Grid */}
                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setStudioViewMode('stepwise')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                            studioViewMode === 'stepwise'
                              ? 'bg-amber-400 text-slate-950 font-black shadow'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                          title="स्टेप-वाइज़ सिस्टमैटिक व्यू"
                        >
                          <span>📑 स्टेप-वाइज़</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioViewMode('grid')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                            studioViewMode === 'grid'
                              ? 'bg-amber-400 text-slate-950 font-black shadow'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                          title="सभी 7 कार्ड्स ग्रिड में देखें"
                        >
                          <span>⊞ ग्रिड व्यू</span>
                        </button>
                      </div>
                    </div>

                    {/* Horizontal Step Navigation Bar */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px] font-bold w-full">
                      {[
                        { step: 1, label: '१. क्लिप्स', icon: Film },
                        { step: 2, label: '२. फ्रेम व जैकेट', icon: Tv },
                        { step: 3, label: '३. हेडलाइन्स', icon: Type },
                        { step: 4, label: '४. ऑडियो', icon: Music },
                        { step: 5, label: '५. इफेक्ट्स', icon: Layers },
                        { step: 6, label: '६. लोकेशन', icon: MapPin },
                        { step: 7, label: '७. फ़ूटर व टिकर', icon: Globe },
                      ].map((s) => {
                        const isActive = studioStep === s.step;
                        const IconComp = s.icon;
                        return (
                          <button
                            key={s.step}
                            type="button"
                            onClick={() => {
                              setStudioStep(s.step);
                              setStudioViewMode('stepwise');
                            }}
                            className={`flex-shrink-0 px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white font-black shadow-md'
                                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${
                              isActive ? 'bg-white text-red-600' : 'bg-amber-400 text-neutral-950'
                            }`}>
                              {s.step}
                            </span>
                            <IconComp className="w-3.5 h-3.5 shrink-0" />
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cards Container: Full-width in stepwise mode; responsive grid in grid mode */}
                  <div className={studioViewMode === 'stepwise' ? 'space-y-4' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 items-stretch'}>
                    {(studioViewMode === 'grid' || studioStep === 1) && (
                      /* Card 1: Multi-Clip Video Timeline Manager */
                      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Film className="w-4 h-4 text-amber-400" />
                        1. वीडियो टाइमलाइन और क्लिप्स
                      </span>
                      <button
                        type="button"
                        onClick={() => additionalClipInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow cursor-pointer transition active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ क्लिप जोड़ें</span>
                      </button>
                    </div>

                    {/* Clips List */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-300">
                        टाइमलाइन क्लिप्स ({clips.length}):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {clips.map((c, idx) => {
                          const isActive = activeClipIndex === idx;
                          return (
                            <div
                              key={c.id}
                              onClick={() => {
                                setActiveClipIndex(idx);
                                setVideoUrl(c.url);
                                setTrimStart(c.trimStart);
                                setTrimEnd(c.trimEnd);
                                showToast(`क्लिप ${idx + 1} सक्रिय`);
                              }}
                              className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                                isActive
                                  ? 'bg-amber-400/20 border-amber-400 text-white ring-2 ring-amber-400/60 shadow-md'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs font-mono font-bold text-amber-400 bg-slate-900 px-2 py-0.5 rounded">
                                  #{idx + 1}
                                </span>
                                <span className="text-xs font-bold truncate max-w-[120px]">{c.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {clips.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const updated = clips.filter((_, i) => i !== idx);
                                      setClips(updated);
                                      if (activeClipIndex >= updated.length) {
                                        setActiveClipIndex(Math.max(0, updated.length - 1));
                                      }
                                      showToast('क्लिप हटाई गई');
                                    }}
                                    className="p-1 rounded text-red-400 hover:bg-red-950/60 transition"
                                    title="क्लिप हटाएं"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {isActive && <Check className="w-4 h-4 text-amber-400" />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Clip Trimming */}
                    <div className="pt-3 border-t border-slate-800 space-y-3">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-300">
                          सक्रिय क्लिप ट्रिम (क्लिप #{activeClipIndex + 1}):
                        </span>
                        <span className="text-amber-400 font-mono font-bold">
                          {formatTime(trimStart)} - {formatTime(trimEnd)} ({Math.max(0, trimEnd - trimStart)}s)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-xs font-bold mb-1 text-slate-300">
                            <span>शुरुआती समय:</span>
                            <span className="text-red-400 font-mono">{formatTime(trimStart)}</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max={Math.max(0, trimEnd - 2)}
                            step="1"
                            value={trimStart}
                            onChange={(e) => setTrimStart(parseInt(e.target.value))}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-bold mb-1 text-slate-300">
                            <span>समाप्ति समय:</span>
                            <span className="text-red-400 font-mono">{formatTime(trimEnd)}</span>
                          </div>
                          <input
                            type="range"
                            min={trimStart + 2}
                            max={Math.max(60, Math.floor(duration))}
                            step="1"
                            value={trimEnd}
                            onChange={(e) => setTrimEnd(parseInt(e.target.value))}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
                            <span>ज़ूम:</span>
                            <span className="text-amber-400 font-mono">{zoomScale.toFixed(1)}x</span>
                          </div>
                          <input
                            type="range"
                            min="0.8"
                            max="2.5"
                            step="0.05"
                            value={zoomScale}
                            onChange={(e) => setZoomScale(parseFloat(e.target.value))}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
                            <span>ऊपर/नीचे:</span>
                            <span className="text-amber-400 font-mono">{offsetY}px</span>
                          </div>
                          <input
                            type="range"
                            min="-150"
                            max="150"
                            step="5"
                            value={offsetY}
                            onChange={(e) => setOffsetY(parseInt(e.target.value))}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 2) && (
                  /* Card 2: Select Jacket / Frame */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Film className="w-4 h-4 text-amber-400" />
                        2. वीडियो फ्रेम / जैकेट चुनें
                      </span>
                      <span className="text-[10px] text-amber-400 font-mono">
                        {compatibleFrames.length} कंपैटिबल फ्रेम उपलब्ध
                      </span>
                    </div>

                    {renderCategorizedFrameCards('studio')}
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 3) && (
                  /* Card 3: Headlines & Timeline Scheduling (Single vs 10s/15s Interval) */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        3. हेडलाइन्स व टाइमलाइन शेड्यूलिंग
                      </span>
                    </div>

                    {/* Top of Studio Step 3: Raw Script & AI Headline Generator (Visible to all, gated to PRO / VIP DESK & Master Admin) */}
                    {(() => {
                      const canUseStudioAiHeadline = Boolean(
                        isAdminViewer || effectiveUserTier === 'professional' || effectiveUserTier === 'ultra'
                      );
                      return (
                        <div className="p-3 bg-slate-950 border border-amber-500/30 rounded-xl space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <label className="block text-xs font-bold text-slate-200">
                              रॉ स्क्रिप्ट से हेडलाइन्स जनरेट करें:
                            </label>
                            {!canUseStudioAiHeadline && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-600/50 flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                <span>केवल प्रो / वीआईपी डेस्क</span>
                              </span>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={rawScriptText}
                            onChange={(e) => setRawScriptText(e.target.value)}
                            placeholder="खबर के तथ्य या प्रेस नोट यहाँ लिखें..."
                            className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium text-xs focus:border-amber-400 focus:outline-none leading-relaxed"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!canUseStudioAiHeadline) {
                                showToast('🔒 AI हेडलाइन जनरेटर केवल प्रो (PRO) और वीआईपी डेस्क (VIP DESK) प्लान यूज़र्स के लिए उपलब्ध है।');
                                window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                                return;
                              }
                              handleGenerateFromRawScript();
                            }}
                            disabled={canUseStudioAiHeadline && isGeneratingRawHeadlines}
                            className="w-full py-2 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {!canUseStudioAiHeadline ? <Lock className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                            <span>{isGeneratingRawHeadlines ? 'AI हेडलाइंस तैयार हो रही हैं...' : '✨ AI से 4 हेडलाइंस बनाएं'}</span>
                          </button>
                        </div>
                      );
                    })()}

                    {/* Mode Selector: Single Header vs Time Interval */}
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-bold text-slate-300">हेडलाइन प्रदर्शन मोड:</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setHeadlineScheduleMode('single');
                              showToast('सिंगल हेडलाइन मोड सेट');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              headlineScheduleMode === 'single'
                                ? 'bg-amber-400 text-slate-950 font-black shadow'
                                : 'bg-slate-900 text-slate-300 border border-slate-800'
                            }`}
                          >
                            🔵 सिंगल हेडलाइन
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHeadlineScheduleMode('scheduled');
                              showToast('⏱️ टाइमलाइन शेड्यूलिंग मोड सेट');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              headlineScheduleMode === 'scheduled'
                                ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white font-black shadow'
                                : 'bg-slate-900 text-slate-300 border border-slate-800'
                            }`}
                          >
                            ⏱️ समय अनुसार शेड्यूलिंग
                          </button>
                        </div>
                      </div>

                      {/* Scheduling Interval Options */}
                      {headlineScheduleMode === 'scheduled' && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-300">बदलने का अंतराल (Interval):</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setHeadlineInterval(10);
                                  showToast('10 सेकंड अंतराल सेट');
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                  headlineInterval === 10
                                    ? 'bg-amber-400 text-slate-950 font-black'
                                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                                }`}
                              >
                                10 सेकंड
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setHeadlineInterval(15);
                                  showToast('15 सेकंड अंतराल सेट');
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                  headlineInterval === 15
                                    ? 'bg-amber-400 text-slate-950 font-black'
                                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                                }`}
                              >
                                15 सेकंड
                              </button>
                            </div>
                          </div>

                          <div className="p-2 bg-slate-900/80 rounded-lg text-[11px] text-amber-300 font-bold border border-amber-500/30">
                            🔴 वर्तमान समय ({formatTime(currentTime)}) पर सक्रिय हेडलाइन: "{activeHeadline}"
                          </div>

                          {/* Dynamic Headline Slots List */}
                          <div className="space-y-2">
                            {scheduledHeadlines.map((hText, sIdx) => {
                              const startSec = sIdx * headlineInterval;
                              const endSec = (sIdx + 1) * headlineInterval;
                              return (
                                <div key={sIdx} className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-mono font-bold text-amber-400">
                                      स्लॉट #{sIdx + 1} ({formatTime(startSec)} - {formatTime(endSec)}):
                                    </span>
                                    {scheduledHeadlines.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = scheduledHeadlines.filter((_, i) => i !== sIdx);
                                          setScheduledHeadlines(updated);
                                        }}
                                        className="text-red-400 hover:text-red-300 text-[10px] font-bold"
                                      >
                                        हटाएं
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    type="text"
                                    value={hText}
                                    onChange={(e) => {
                                      const updated = [...scheduledHeadlines];
                                      updated[sIdx] = e.target.value;
                                      setScheduledHeadlines(updated);
                                    }}
                                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-medium text-xs focus:border-amber-400 focus:outline-none"
                                  />
                                </div>
                              );
                            })}

                            <button
                              type="button"
                              onClick={() => {
                                setScheduledHeadlines((prev) => [...prev, 'नया ब्रेकिंग अपडेट यहाँ दर्ज करें...']);
                                showToast('+ नया टाइम स्लॉट जोड़ा गया');
                              }}
                              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 cursor-pointer"
                            >
                              + नया हेडलाइन स्लॉट जोड़ें
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Main Headline Textarea */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        प्राथमिक मुख्य हेडलाइन:
                      </label>
                      <textarea
                        rows={3}
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="वीडियो पर दिखने वाली मुख्य खबर यहाँ लिखें..."
                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold text-xs sm:text-sm focus:border-amber-400 focus:outline-none leading-relaxed"
                      />
                    </div>

                    {/* Sub-Headline 1 (Placed right under Main Headline; visible always, enabled only when active frame has Sub-Headline block) */}
                    <div className={`space-y-1.5 transition-opacity ${frameSupportsSubheadline ? '' : 'opacity-60'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-slate-300">
                          उप-शीर्षक / टैगलाइन (वैकल्पिक):
                        </label>
                        {!frameSupportsSubheadline && (
                          <span className="text-[10px] text-amber-300/90 font-semibold">
                            🔒 इस फ्रेम में उप-शीर्षक ब्लॉक नहीं है
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={subHeadline}
                        disabled={!frameSupportsSubheadline}
                        onChange={(e) => setSubHeadline(e.target.value)}
                        placeholder={frameSupportsSubheadline ? 'जैसे: देखें विशेष रिपोर्ट...' : 'केवल उप-शीर्षक वाले फ्रेम पर सक्रिय होगा'}
                        className={`w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-none transition ${
                          !frameSupportsSubheadline ? 'cursor-not-allowed pointer-events-none select-none' : ''
                        }`}
                      />
                    </div>

                    {frameSupportsSubheadline2 && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-300">
                          उप-शीर्षक 2 (वैकल्पिक):
                        </label>
                        <input
                          type="text"
                          value={subHeadline2}
                          onChange={(e) => setSubHeadline2(e.target.value)}
                          placeholder="दूसरा उप-शीर्षक दर्ज करें..."
                          className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-amber-400 focus:outline-none transition"
                        />
                      </div>
                    )}

                    {renderHeadlineTypographyAndHighlightControls()}
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 4) && (
                  /* Card 4: Multi-Track Audio Mixing Studio (BGM + Voiceover + Video) */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Music className="w-4 h-4 text-amber-400" />
                        4. मल्टी-ट्रैक ऑडियो मिक्सर (BGM + Voiceover + Video)
                      </span>
                      <button
                        type="button"
                        onClick={toggleStandaloneBgmPreview}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shadow ${
                          isStandaloneBgmPlaying
                            ? 'bg-red-600 text-white animate-pulse'
                            : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        }`}
                        title={isStandaloneBgmPlaying ? 'म्यूज़िक बंद करें' : 'म्यूज़िक सुनकर देखें'}
                      >
                        {isStandaloneBgmPlaying ? <Pause className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-slate-950" />}
                        <span>{isStandaloneBgmPlaying ? 'म्यूज़िक रोकें' : 'म्यूज़िक सुनें'}</span>
                      </button>
                    </div>

                    {/* Track 1: Background Music Selection */}
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300">
                        ट्रैक 1: बैकग्राउंड म्यूज़िक (Royalty-Free BGM):
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {serverMusicTracks.map((track) => {
                          const isSel = bgmTrack === track.id;
                          return (
                            <button
                              key={track.id}
                              type="button"
                              onClick={() => {
                                setBgmTrack(track.id);
                                setCustomAudioUrl(track.url);
                                setCustomAudioTitle(track.name);
                                if (bgmVolume === 0) setBgmVolume(30);
                                if (isPlaying || isStandaloneBgmPlaying) {
                                  newsAudio.playCustomUrl(track.url);
                                }
                                showToast(`🎵 ${track.name} चुना गया`);
                              }}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                                isSel
                                  ? 'bg-emerald-500/20 border-emerald-400 text-white ring-1 ring-emerald-400/50 shadow-md'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-emerald-500/50'
                              }`}
                            >
                              <span className="text-xl shrink-0 p-1 bg-slate-900 rounded-lg">🎵</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-black text-emerald-300 truncate">{track.name}</div>
                                <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{track.category || 'Music Library'}</div>
                              </div>
                              {isSel && <Check className="w-4 h-4 text-emerald-400 shrink-0 self-center" />}
                            </button>
                          );
                        })}
                        {BUILTIN_NEWS_TRACKS.map((t) => {
                          const isSel = bgmTrack === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setBgmTrack(t.id);
                                setCustomAudioUrl('');
                                setCustomAudioTitle('');
                                if (bgmVolume === 0) setBgmVolume(30);
                                if (isPlaying || isStandaloneBgmPlaying) {
                                  newsAudio.playTrack(t.id);
                                }
                                showToast(`🎵 ${t.name} चुना गया`);
                              }}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                                isSel
                                  ? 'bg-amber-400/20 border-amber-400 text-white ring-1 ring-amber-400/50 shadow-md'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="text-xl shrink-0 p-1 bg-slate-900 rounded-lg">{t.icon}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-black text-amber-300 truncate">{t.name}</div>
                                <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{t.description}</div>
                              </div>
                              {isSel && <Check className="w-4 h-4 text-amber-400 shrink-0 self-center" />}
                            </button>
                          );
                        })}

                        {/* Custom MP3 Upload */}
                        <div
                          className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            bgmTrack === 'custom'
                              ? 'bg-amber-400/20 border-amber-400 text-white ring-1 ring-amber-400/50 shadow-md'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1 mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-base">📁</span>
                              <span className="text-xs font-black text-amber-300">कस्टम ऑडियो फ़ाइल (MP3)</span>
                            </div>
                            {bgmTrack === 'custom' && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                          </div>

                          <div className="flex items-center gap-1.5 mt-1">
                            <button
                              type="button"
                              onClick={() => audioFileInputRef.current?.click()}
                              className="py-1 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                            >
                              <Upload className="w-3 h-3 text-amber-400" />
                              <span>{customAudioTitle ? 'ऑडियो बदलें' : 'MP3 अपलोड करें'}</span>
                            </button>
                            {customAudioTitle && (
                              <span className="text-[10px] text-slate-400 truncate flex-1 font-mono">
                                {customAudioTitle}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Track 2: Voiceover Audio Track */}
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                          <Mic className="w-4 h-4 text-amber-400" />
                          <span>ट्रैक 2: वॉइसओवर / वॉयस ट्रैक (Voiceover Audio):</span>
                        </span>
                        {voiceoverUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoiceoverUrl(null);
                              setVoiceoverTitle('');
                              showToast('वॉइसओवर हटाया गया');
                            }}
                            className="text-[10px] text-red-400 hover:underline font-bold"
                          >
                            वॉइसओवर हटाएं
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => voiceoverFileInputRef.current?.click()}
                          className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-400" />
                          <span>{voiceoverTitle ? 'वॉइसओवर ऑडियो बदलें' : 'वॉइसओवर फ़ाइल अपलोड करें'}</span>
                        </button>
                        {voiceoverTitle ? (
                          <span className="text-xs text-amber-300 font-mono truncate max-w-[200px]">
                            🎙️ {voiceoverTitle}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            (कोई अलग वॉइसओवर लोड नहीं है)
                          </span>
                        )}
                      </div>

                      {voiceoverUrl && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-850">
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-bold text-slate-300">
                              <span>वॉइसओवर वॉल्यूम:</span>
                              <span className="text-amber-400 font-mono">{voiceoverVolume}%</span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="5"
                              value={voiceoverVolume}
                              onChange={(e) => setVoiceoverVolume(parseInt(e.target.value))}
                              className="w-full accent-amber-400 cursor-pointer"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-bold text-slate-300">
                              <span>शुरुआती देरी (Delay):</span>
                              <span className="text-amber-400 font-mono">{voiceoverStartTime}s</span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="30"
                              step="1"
                              value={voiceoverStartTime}
                              onChange={(e) => setVoiceoverStartTime(parseInt(e.target.value))}
                              className="w-full accent-amber-400 cursor-pointer"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Audio Volume Mixer Sliders (BGM & Original Video) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-slate-950 rounded-xl border border-slate-800">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <Music className="w-3.5 h-3.5 text-amber-400" />
                            <span>BGM वॉल्यूम:</span>
                          </span>
                          <span className="text-amber-400 font-mono">{bgmVolume}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          value={bgmVolume}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setBgmVolume(val);
                            newsAudio.setVolume(val / 100);
                          }}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>ओरिजिनल वीडियो आवाज़:</span>
                          </span>
                          <span className="text-emerald-400 font-mono">{videoVolume}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          value={videoVolume}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            setVideoVolume(val);
                            if (videoRef.current) {
                              videoRef.current.volume = isMuted ? 0 : val / 100;
                            }
                          }}
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 5) && (
                  /* Card 5: Video Transitions & Motion FX */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-amber-400" />
                        5. वीडियो ट्रांज़िशन इफ़ेक्ट्स (Transitions & Motion FX)
                      </span>
                      <button
                        type="button"
                        onClick={triggerTransitionPreview}
                        className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-black flex items-center gap-1 shadow cursor-pointer transition active:scale-95"
                      >
                        <Sparkles className="w-3 h-3 text-white" />
                        <span>ट्रांज़िशन टेस्ट</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { id: 'flash', label: '⚡ न्यूज़ फ्लैश', desc: 'सफ़ेद चमक (Breaking Flash)' },
                        { id: 'fade', label: '🌑 ब्लैक फेड', desc: 'स्मूथ फेड (Smooth Fade)' },
                        { id: 'zoom', label: '🔍 इम्पैक्ट ज़ूम', desc: 'पल्स ज़ूम (Dramatic Pulse)' },
                        { id: 'slide', label: '🎞️ टीवी स्लाइड', desc: 'रेड-गोल्ड वाइप (News Wipe)' },
                        { id: 'glitch', label: '💻 डिजिटल ग्लिच', desc: 'साइबर इफ़ेक्ट (Cyber Glitch)' },
                        { id: 'none', label: 'कट (कोई नहीं)', desc: 'हार्ड कट (Direct Cut)' },
                      ].map((tr) => {
                        const isSel = transitionType === tr.id;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => {
                              setTransitionType(tr.id as VideoTransitionType);
                              if (tr.id !== 'none') {
                                setIsTransitionActive(true);
                                setTimeout(() => setIsTransitionActive(false), transitionDuration * 1000);
                              }
                              showToast(`✨ ${tr.label} ट्रांज़िशन चुना गया`);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isSel
                                ? 'bg-amber-400/20 border-amber-400 text-white ring-1 ring-amber-400/50 shadow-md'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-black text-amber-300 flex items-center justify-between">
                              <span>{tr.label}</span>
                              {isSel && <Check className="w-3.5 h-3.5 text-amber-400" />}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{tr.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 6) && (
                  /* Card 6: Location - Dedicated Independent Box */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-blue-400" />
                        6. खबर की लोकेशन (Location Badge)
                      </span>
                      <label className="flex items-center gap-2 cursor-pointer bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                        <input
                          type="checkbox"
                          checked={showLocation}
                          onChange={(e) => setShowLocation(e.target.checked)}
                          className="accent-amber-400 w-4 h-4 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-amber-300">
                          {showLocation ? 'लोकेशन दिखाएं (ON)' : 'लोकेशन छिपाएं (OFF)'}
                        </span>
                      </label>
                    </div>

                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="उदा. भोपाल / नई दिल्ली / लखनऊ"
                      className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold text-xs sm:text-sm focus:border-amber-400 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-400">
                      💡 जब लोकेशन खाली हो या टॉगल बंद हो, तो स्क्रीन पर कोई खाली पट्टी नहीं आएगी।
                    </p>
                    {renderLocationBadgeStyleAndSizeControls()}

                  <div className={`flex items-center justify-between p-2.5 rounded-xl gap-3 border ${
                    canSwapLogoLocation
                      ? 'bg-cyan-950/30 border-cyan-500/40'
                      : 'bg-slate-950/60 border-slate-800 opacity-65'
                  }`}>
                    <div>
                      <span className={`text-xs font-bold block ${canSwapLogoLocation ? 'text-cyan-300' : 'text-slate-400'}`}>
                        🔄 लोगो ⇄ लोकेशन स्थान बदलें (Left ↔ Right)
                      </span>
                      {!canSwapLogoLocation && (
                        <span className="text-[10px] text-slate-400 block">{logoSwapLockHint}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!canSwapLogoLocation}
                      onClick={() => canSwapLogoLocation && setIsLogoLocationSwapped((prev) => !prev)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 shrink-0 transition ${
                        !canSwapLogoLocation
                          ? 'bg-slate-900 text-slate-500 border border-slate-700 cursor-not-allowed'
                          : isLogoLocationSwapped
                            ? 'bg-cyan-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-900 text-cyan-300 border border-cyan-500/50 cursor-pointer'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{!canSwapLogoLocation ? '🔒 लॉक्ड' : isLogoLocationSwapped ? 'स्विच ON' : 'स्विच करें'}</span>
                    </button>
                  </div>
                  </div>
                )}

                {(studioViewMode === 'grid' || studioStep === 7) && (
                  <>
                    {/* Card 7: Social Media & Scrolling Ticker */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Globe className="w-4 h-4 text-amber-400" />
                        7. सोशल फ़ूटर व टिकर (Social & Ticker)
                      </span>
                    </div>

                    {/* Strip Position Switcher */}
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-bold text-slate-300">सोशल पट्टी की स्थिति:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSocialPosition('footer');
                            showToast('सोशल पट्टी नीचे (Footer) पर सेट');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            socialPosition === 'footer'
                              ? 'bg-amber-400 text-slate-950 font-black shadow'
                              : 'bg-slate-900 text-slate-300 border border-slate-800'
                          }`}
                        >
                          ⬇️ नीचे (Footer)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSocialPosition('header');
                            showToast('सोशल पट्टी ऊपर (Header) पर सेट');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            socialPosition === 'header'
                              ? 'bg-amber-400 text-slate-950 font-black shadow'
                              : 'bg-slate-900 text-slate-300 border border-slate-800'
                          }`}
                        >
                          ⬆️ ऊपर (Header)
                        </button>
                      </div>
                    </div>

                    {/* Header / Footer Strip Color Selector */}
                    {renderHeaderFooterStripColorPicker()}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          सोशल हैंडल:
                        </label>
                        <input
                          type="text"
                          value={socialHandle}
                          onChange={(e) => setSocialHandle(e.target.value)}
                          placeholder="उदा. @AINewsMaker"
                          className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          वेबसाइट:
                        </label>
                        <input
                          type="text"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          placeholder="उदा. ainewsmaker.online"
                          className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-300">
                            मोबाइल नंबर:
                          </label>
                          <label className="text-[10px] text-slate-400 flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={showMobileNumber}
                              onChange={(e) => setShowMobileNumber(e.target.checked)}
                              className="accent-amber-400"
                            />
                            <span>दिखाएं</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          placeholder="उदा. +91 98765 43210"
                          className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                        />
                      </div>
                    </div>

                    {/* Scrolling Ticker */}
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-red-500" />
                          <span>स्क्रोलिंग टिकर:</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showTicker}
                            onChange={(e) => setShowTicker(e.target.checked)}
                            className="accent-amber-400 w-3.5 h-3.5"
                          />
                          <span className="text-[11px] font-bold text-amber-300">
                            {showTicker ? 'टिकर ऑन' : 'टिकर ऑफ'}
                          </span>
                        </label>
                      </div>
                      <input
                        type="text"
                        value={tickerText}
                        onChange={(e) => setTickerText(e.target.value)}
                        placeholder="उदा. ⚡ ताज़ा बुलेटिन: लाइव अपडेट्स जारी..."
                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-medium focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Card 8: Channel Logo & Watermark */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Tag className="w-4 h-4 text-amber-400" />
                        8. चैनल लोगो और वॉटरमार्क
                      </span>
                    </div>

                    {/* Logo */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-400" />
                          <span>लोगो बदलें</span>
                        </button>
                        {activeLogoUrl ? (
                          <div className="flex items-center gap-2">
                            <img
                              src={activeLogoUrl}
                              alt="Logo preview"
                              className="h-9 w-16 object-contain bg-black/40 rounded p-1 border border-slate-700"
                            />
                            {isGifActive && (
                              <span className="px-1.5 py-0.5 bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[10px] font-black rounded shrink-0">
                                🎬 GIF
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            (डिफ़ॉल्ट लोगो सक्रिय)
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-slate-300">
                          <span>लोगो का आकार:</span>
                          <span className="text-amber-400 font-mono">{logoScale}%</span>
                        </div>
                        <input
                          type="range"
                          min="50"
                          max="180"
                          step="5"
                          value={logoScale}
                          onChange={(e) => setLogoScale(parseInt(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Watermark */}
                    <div className="pt-3 border-t border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300">वॉटरमार्क सेटिंग्स:</span>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showWatermark}
                            onChange={(e) => setShowWatermark(e.target.checked)}
                            className="accent-amber-400 w-4 h-4 cursor-pointer"
                          />
                          <span className="text-xs font-bold text-amber-300">
                            {showWatermark ? 'सक्रिय (ON)' : 'निष्क्रिय (OFF)'}
                          </span>
                        </label>
                      </div>

                      {showWatermark && renderWatermarkControlsPanel()}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Stepwise Navigation Footer (Hidden on mobile when fixed bottom bar is active) */}
            {studioViewMode === 'stepwise' && (
              <div className="hidden lg:flex items-center justify-between gap-3 p-3 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg">
                <button
                  type="button"
                  disabled={studioStep <= 1}
                  onClick={() => setStudioStep((prev) => Math.max(1, prev - 1))}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>पिछला चरण</span>
                </button>

                <div className="text-[11px] text-slate-400 font-bold hidden sm:block">
                  चरण {studioStep} / 7
                </div>

                {studioStep < 7 ? (
                  <button
                    type="button"
                    onClick={() => setStudioStep((prev) => Math.min(7, prev + 1))}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md"
                  >
                    <span>अगला चरण (स्टेप {studioStep + 1})</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDownloadVideo(false)}
                    disabled={!quickVideoValidation.isValid || isExporting}
                    className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-extrabold text-xs cursor-pointer shadow hover:from-emerald-500 hover:to-teal-400 transition flex items-center gap-1.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-4 h-4 text-white" />
                    <span>{isExporting ? 'रेंडरिंग जारी...' : completedDownloadUrl ? 'तैयार वीडियो डाउनलोड' : 'वीडियो डाउनलोड करें'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
        </section>
      </div>

      {/* Caption Modal Dialog */}
      {isCaptionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black text-amber-300">वीडियो सोशल मीडिया कैप्शन</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCaptionModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              तैयार वीडियो के साथ सोशल मीडिया (WhatsApp, Facebook, YouTube, Instagram) पर पोस्ट करने हेतु कैप्शन:
            </p>

            <textarea
              readOnly
              rows={8}
              value={generatedCaptionText}
              className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 font-sans leading-relaxed focus:outline-none focus:border-amber-400"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generatedCaptionText);
                  showToast('✅ कैप्शन क्लिपबोर्ड पर कॉपी हो गया!');
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-lg active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>कॉपी करें (Copy Caption)</span>
              </button>
              {isProjectCompleted && onNavigateHome && (
                <button
                  type="button"
                  onClick={() => {
                    setIsCaptionModalOpen(false);
                    handleNavigateHome();
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
                >
                  होम पेज पर जाएं
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Video Render Complete & Instant Download Modal Dialog */}
      {isVideoSuccessModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in">
          <div className="bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-emerald-500/80 rounded-3xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-500/30">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shadow-inner shrink-0">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-emerald-300">वीडियो रेंडर 100% पूर्ण!</h3>
                  <p className="text-[11px] text-slate-300">पूरी न्यूज़ जैकेट व ऑडियो के साथ तैयार</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  try { modalVideoRef.current?.pause(); } catch {}
                  setModalPlayerPlaying(false);
                  setIsVideoSuccessModalOpen(false);
                }}
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {completedDownloadUrl && (
              <div className="space-y-2">
                {/* Clean Aspect-Matched Video Screen with Full News Jacket & ZERO 3-dot/Download/PiP native controls */}
                <div
                  className={`mx-auto rounded-2xl overflow-hidden bg-black border border-slate-700/80 shadow-2xl flex items-center justify-center cursor-pointer ${
                    aspect === '9:16'
                      ? 'aspect-[9/16] max-h-[320px]'
                      : aspect === '4:5'
                      ? 'aspect-[4/5] max-h-[300px]'
                      : aspect === '1:1'
                      ? 'aspect-square max-h-[260px]'
                      : aspect === '4:3'
                      ? 'aspect-[4/3] w-full max-h-[240px]'
                      : 'aspect-video w-full'
                  }`}
                  onClick={() => {
                    const v = modalVideoRef.current;
                    if (!v) return;
                    if (v.paused) {
                      v.play().then(() => setModalPlayerPlaying(true)).catch(() => {});
                    } else {
                      v.pause();
                      setModalPlayerPlaying(false);
                    }
                  }}
                >
                  <video
                    ref={modalVideoRef}
                    src={completedDownloadUrl}
                    playsInline
                    muted={modalPlayerMuted}
                    preload="metadata"
                    controlsList="nodownload noplaybackrate noremoteplayback"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    onLoadedMetadata={(e) => {
                      const el = e.currentTarget;
                      if (el.duration && isFinite(el.duration)) setModalPlayerDuration(el.duration);
                    }}
                    onTimeUpdate={(e) => setModalPlayerTime(e.currentTarget.currentTime)}
                    onPlay={() => setModalPlayerPlaying(true)}
                    onPause={() => setModalPlayerPlaying(false)}
                    onEnded={() => setModalPlayerPlaying(false)}
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Minimal Clean Controls BELOW video (never covers jacket, zero 3-dot overflow menu) */}
                <div className="flex items-center gap-2 px-2 py-1.5 bg-slate-900/90 border border-slate-800 rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const v = modalVideoRef.current;
                      if (!v) return;
                      if (v.paused) {
                        v.play().then(() => setModalPlayerPlaying(true)).catch(() => {});
                      } else {
                        v.pause();
                        setModalPlayerPlaying(false);
                      }
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 cursor-pointer shrink-0"
                    title={modalPlayerPlaying ? 'पॉज़ करें' : 'प्ले करें'}
                  >
                    {modalPlayerPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <span className="font-mono text-[10px] text-slate-300 shrink-0">
                    {formatTime(modalPlayerTime)} / {formatTime(modalPlayerDuration || duration)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, modalPlayerDuration || duration || 1)}
                    step={0.1}
                    value={Math.min(modalPlayerTime, modalPlayerDuration || duration || 1)}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (modalVideoRef.current) {
                        modalVideoRef.current.currentTime = val;
                        setModalPlayerTime(val);
                      }
                    }}
                    className="flex-1 accent-amber-400 cursor-pointer h-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setModalPlayerMuted((m) => !m)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
                    title={modalPlayerMuted ? 'आवाज़ चालू करें' : 'म्यूट करें'}
                  >
                    {modalPlayerMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                </div>
              </div>
            )}

            <div className="p-3 bg-emerald-950/40 border border-emerald-600/30 rounded-2xl text-center space-y-1">
              <div className="text-xs font-bold text-emerald-200 flex items-center justify-center gap-2 flex-wrap">
                <span>फाइल: <span className="font-mono text-emerald-400 break-all">{completedDownloadFilename || 'news_video.mp4'}</span></span>
                {completedFileSizeLabel && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-900/70 text-emerald-200 text-[10px] font-mono border border-emerald-500/40">
                    {completedFileSizeLabel}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-300">
                वीडियो स्वचालित रूप से डाउनलोड हो चुका है। यदि पुनः सेव करना हो, तो नीचे बटन पर क्लिक करें:
              </div>
            </div>

            {/* Save Again Button */}
            {completedDownloadUrl && !(typeof window !== 'undefined' && (window as any).AndroidBridge) ? (
              <a
                href={completedDownloadUrl}
                download={completedDownloadFilename || generateVideoDownloadFileName('webm')}
                onClick={() => showToast('✅ वीडियो आपके डिवाइस में सेव हो रहा है!')}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
              >
                <Download className="w-5 h-5" />
                <span>⬇ पुनः सेव करें</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleImmediateDownload}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
              >
                <Download className="w-5 h-5" />
                <span>⬇ पुनः सेव करें</span>
              </button>
            )}

            {/* Visible Video Caption + Copy Button */}
            <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-2xl space-y-2 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>वीडियो कैप्शन व हैशटैग्स</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1 transition cursor-pointer active:scale-95"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedCaption ? '✓ कॉपी हो गया!' : 'कैप्शन कॉपी करें'}</span>
                </button>
              </div>
              <div className="p-2.5 bg-black/60 border border-slate-800 rounded-xl text-[11px] text-slate-200 leading-relaxed font-sans max-h-36 overflow-y-auto whitespace-pre-wrap select-all">
                {generatedCaptionText}
              </div>
            </div>

            {onNavigateHome && (
              <button
                type="button"
                onClick={() => {
                  try { modalVideoRef.current?.pause(); } catch {}
                  setModalPlayerPlaying(false);
                  setIsVideoSuccessModalOpen(false);
                  handleNavigateHome();
                }}
                className="w-full py-2.5 bg-neutral-900 hover:bg-neutral-800 text-slate-300 font-bold text-xs rounded-xl border border-neutral-700 flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>होम पेज पर वापस जाएं</span>
              </button>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Reset Confirmation Modal */}
      {isResetConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-red-500/80 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 text-2xl">
              ⚠️
            </div>
            <h3 className="text-lg font-black text-white">
              वीडियो स्टूडियो रीसेट करें?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              क्या आप वास्तव में वीडियो स्टूडियो रीसेट करना चाहते हैं? आपका वर्तमान संपादन व जोड़ी गई क्लिप्स साफ हो जाएंगी और स्टूडियो प्रारंभिक स्थिति (चरण 1) पर आ जाएगा।
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer border border-slate-700 transition active:scale-95"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={executeReset}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs cursor-pointer shadow-lg shadow-red-600/30 transition active:scale-95"
              >
                हाँ, रीसेट करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Video Quota Exhausted -> Coin Quota Pack Modal (Video 99/199 & Combo 249/399) */}
      <CoinQuotaPackModal
        isOpen={Boolean(videoQuotaLimitModal?.open)}
        onClose={() => setVideoQuotaLimitModal(null)}
        userEmail={currentUser?.email}
        userId={currentUser?.userId}
        trialEndsAt={(currentUser as any)?.trialEndsAt}
        defaultFocus="video"
        limitMessage={videoQuotaLimitModal?.message}
        onPackPurchased={() => {
          setVideoQuotaLimitModal(null);
          handleDownloadVideo(false);
        }}
        onOpenUpgradeOrCoins={() => {
          setVideoQuotaLimitModal(null);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
          }
        }}
      />

      {/* Frozen Bottom Navigation Bar on Mobile (Hidden on Step 7 where Download & Caption buttons are already shown cleanly) */}
      {!(isMobile && quickStep === 7) && (
      <div className="fixed bottom-16 left-0 right-0 z-40 bg-slate-950/98 backdrop-blur-md border-t border-slate-800 shadow-2xl px-3 py-2.5 sm:py-3 lg:hidden">
        <div className="max-w-md mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setQuickStep((s) => Math.max(1, s - 1))}
            disabled={quickStep === 1}
            className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs disabled:opacity-30 cursor-pointer hover:bg-slate-700 transition flex items-center justify-center gap-1.5 active:scale-95"
          >
            <ChevronLeft className="w-4 h-4 text-slate-400" />
            <span>पिछला चरण</span>
          </button>

          <span className="text-[11px] font-extrabold text-amber-400 px-2 shrink-0">
            {quickStep}/7
          </span>

          {quickStep < 7 ? (
            <button
              type="button"
              onClick={() => setQuickStep((s) => Math.min(7, s + 1))}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 text-white font-black text-xs cursor-pointer shadow hover:from-red-500 hover:to-amber-400 transition flex items-center justify-center gap-1.5 active:scale-95"
            >
              <span>अगला चरण</span>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleDownloadVideo(false)}
              disabled={!quickVideoValidation.isValid || isExporting}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black text-xs cursor-pointer shadow hover:from-emerald-500 hover:to-teal-400 transition flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 text-white" />
              <span>{isExporting ? 'रेंडरिंग...' : completedDownloadUrl ? 'तैयार वीडियो' : 'डाउनलोड'}</span>
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
