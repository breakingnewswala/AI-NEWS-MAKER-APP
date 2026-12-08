import React, { useRef, useState, useEffect } from 'react';
import { NewsCardData } from '../types';
import { MapPin, Quote, FileText, Camera } from 'lucide-react';
import { HeaderGraphic } from './HeaderGraphic';
import { FooterGraphic } from './FooterGraphic';
import { TextBreakingBadge } from './TextBreakingBadge';
import { getActiveFooterPng } from '../lib/footerUtils';
import { getActiveHeaderPng } from '../lib/headerUtils';
import { getEffectiveSpeaker, cleanHeadlineText } from '../lib/speakerUtils';
import { getFormattedHindiDate } from '../lib/dateUtils';
import { shouldShowAppWatermark } from '../lib/userPlanManager';
import { getApiUrl } from '../lib/apiConfig';
import {
  getDynamicFrameById,
  normalizeDynamicFrame,
  getAssetLibraryItemById,
  getDefaultAssetLibrariesFallback,
  resolveLocationBadgeContrastColor,
} from '../lib/dynamicFramesManager';
import { resolveEffectivePhotoSlots } from '../types/dynamicFrame';
import { formatCleanLocationText, calculateDynamicLocationMetrics, toSafeSvgDataUrl } from '../lib/locationUtils';
import {
  computeCanonicalHeadlineLayout,
  getTemplateLayoutSpec,
  getActionSafeZone,
  getTitleSafeZone,
  resolveEffectiveHeadline,
} from '../lib/canonicalLayoutEngine';
import { getBasicNewsTheme, isBasicNewsTheme } from '../lib/basicNewsThemes';
import { resolveVideoLogoAndLocationRects } from '../lib/videoFrameLayoutModel';

function getSavedChannelProfile(): { channelLogoPngUrl?: string; channelLogoUrl?: string } | null {
  try {
    if (typeof window !== 'undefined') {
      if ((window as any).AndroidBridge?.getChannelProfile) {
        const nativeJson = (window as any).AndroidBridge.getChannelProfile();
        if (nativeJson && nativeJson !== '{}') {
          const parsed = JSON.parse(nativeJson);
          if (parsed) return parsed;
        }
      }
      const raw = localStorage.getItem('ai_news_channel_profile_v1') || localStorage.getItem('channel_profile');
      if (raw) return JSON.parse(raw);
    }
  } catch {}
  return null;
}

function getHexLuminance(hex?: string): number {
  if (!hex || typeof hex !== 'string') return 0.5;
  const clean = hex.trim().replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.5;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

interface CardPreviewProps {
  card: NewsCardData;
  scale?: number;
  className?: string;
  containerClassName?: string;
  showSafeZone?: boolean;
  showPreviewWatermark?: boolean;
  onChange?: (updates: Partial<NewsCardData>) => void;
  onFrameLoadStatusChange?: (status: 'ready' | 'loading' | 'error') => void;
}

const FALLBACK_NEWS_BG = '/assets/preview_placeholder.jpg';

const handleImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
  const target = e.currentTarget;
  const currentSrc = target.src;
  // If proxied image failed, try loading original raw image directly
  if (currentSrc.includes('/api/proxy-image')) {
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
  // Avoid destructive display:none which permanently hides DOM element across React re-renders
  target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
};

const DynamicLocationBadgePreview: React.FC<{
  cleanLoc: string;
  badgeAsset?: string;
  sliceConfig?: { leftWidthPct?: number; rightWidthPct?: number };
  locColor: string;
  locBgColor?: string;
  fontFamily: string;
  fontSize: number;
  showIcon?: boolean;
  styleMode?: string;
  previewScale: number;
  widthPct: number;
  heightPct: number;
  xPct: number;
  yPct: number;
  rotation?: number;
  isRightAnchored?: boolean;
  rectWidthPct?: number;
  dynamicBw?: number;
  bh?: number;
  leftDestW?: number;
  rightDestW?: number;
}> = ({
  cleanLoc,
  badgeAsset,
  sliceConfig,
  locColor,
  locBgColor,
  fontFamily,
  fontSize,
  showIcon,
  styleMode,
  previewScale,
  widthPct,
  heightPct,
  xPct,
  yPct,
  rotation,
  isRightAnchored,
  rectWidthPct,
  dynamicBw,
  bh,
  leftDestW,
  rightDestW,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [imgLoaded, setImgLoaded] = React.useState(false);
  const [imgError, setImgError] = React.useState(false);
  const leftSlicePct = sliceConfig?.leftWidthPct ?? 0.21;
  const rightSlicePct = sliceConfig?.rightWidthPct ?? 0.09;
  const [offsets, setOffsets] = React.useState({
    leftPct: leftSlicePct * 100,
    rightPct: rightSlicePct * 100,
  });

  React.useEffect(() => {
    if (!badgeAsset) {
      setImgLoaded(false);
      return;
    }
    const safeUrl = toSafeSvgDataUrl(badgeAsset) || badgeAsset;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled && img.naturalWidth > 1) {
        setImgLoaded(true);
        setImgError(false);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setImgError(true);
        setImgLoaded(false);
      }
    };
    img.src = safeUrl;
    return () => {
      cancelled = true;
    };
  }, [badgeAsset]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgLoaded || !badgeAsset) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const safeUrl = toSafeSvgDataUrl(badgeAsset) || badgeAsset;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const nw = img.naturalWidth || 360;
      const nh = img.naturalHeight || 72;
      const cw = canvas.width;
      const ch = canvas.height;

      ctx.clearRect(0, 0, cw, ch);

      const pinW = Math.round(nw * leftSlicePct);
      const capW = Math.round(nw * rightSlicePct);
      const midW = Math.max(1, nw - pinW - capW);

      const lDestW = leftDestW || (pinW / nh) * ch;
      const rDestW = rightDestW || (capW / nh) * ch;
      const midDestW = Math.max(1, cw - lDestW - rDestW);

      ctx.drawImage(img, 0, 0, pinW, nh, 0, 0, lDestW, ch);
      ctx.drawImage(img, pinW, 0, midW, nh, lDestW, 0, midDestW, ch);
      ctx.drawImage(img, nw - capW, 0, capW, nh, lDestW + midDestW, 0, rDestW, ch);

      if (cw > 0) {
        const rawLp = (lDestW / cw) * 100;
        const rawRp = (rDestW / cw) * 100;
        const lp = Number(Math.min(34, rawLp).toFixed(2));
        const rp = Number(Math.min(16, rawRp).toFixed(2));
        setOffsets({ leftPct: lp, rightPct: rp });
      }
    };
    img.src = safeUrl;
  }, [badgeAsset, imgLoaded, leftSlicePct, rightSlicePct, widthPct, heightPct, dynamicBw, bh, leftDestW, rightDestW]);

  const isBox = styleMode === 'box' || styleMode === 'compact_chip';
  const borderRadius = isBox ? '6px' : '9999px';
  const fallbackBg = locBgColor || (isBox ? '#B91C1C' : '#DC2626');

  const safeWidthPct = cleanLoc ? Math.max(widthPct, 18) : widthPct;
  const positionStyle: React.CSSProperties = isRightAnchored
    ? {
        right: `${Math.max(5, 100 - (xPct + (rectWidthPct ?? 24)))}%`,
        top: `${Math.max(3, yPct)}%`,
        width: `${safeWidthPct}%`,
        maxWidth: '70%',
        height: `${heightPct}%`,
        transform: (rotation ?? 0) !== 0 ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: 'center center',
      }
    : {
        left: `${Math.max(4, xPct)}%`,
        top: `${Math.max(3, yPct)}%`,
        width: `${safeWidthPct}%`,
        maxWidth: '70%',
        height: `${heightPct}%`,
        transform: (rotation ?? 0) !== 0 ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: 'center center',
      };

  return (
    <div
      className="absolute pointer-events-auto flex items-center justify-center font-bold select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] z-30"
      style={positionStyle}
    >
      {badgeAsset && !imgError ? (
        <div className="relative flex items-center justify-center h-full w-full overflow-hidden" style={{ borderRadius }}>
          <canvas
            ref={canvasRef}
            width={Math.round(dynamicBw || 400)}
            height={Math.round(bh || 54)}
            className="relative z-5 w-full h-full pointer-events-none"
          />
          <div
            className="absolute inset-y-0 flex items-center justify-center text-center overflow-hidden px-1 z-10"
            style={{
              left: `${offsets.leftPct}%`,
              right: `${offsets.rightPct}%`,
            }}
          >
            <span
              className="truncate drop-shadow-sm font-black leading-none"
              style={{
                color: locColor,
                fontFamily: `"${fontFamily}", "Noto Sans Devanagari", sans-serif`,
                fontSize: `${Math.max(4.5, Number((fontSize * previewScale).toFixed(1)))}px`,
              }}
            >
              {cleanLoc}
            </span>
          </div>
        </div>
      ) : (
        <div
          className="relative flex items-center justify-center text-center h-full w-full px-3 shadow-md gap-1.5"
          style={{
            backgroundColor: fallbackBg,
            color: locColor,
            borderRadius,
            border: isBox ? '1.5px solid #FFFFFF' : '1.5px solid rgba(255, 255, 255, 0.4)',
          }}
        >
          {showIcon !== false && (
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 drop-shadow-xs">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#FFFFFF" />
              <circle cx="12" cy="9" r="2.7" fill={fallbackBg} />
            </svg>
          )}
          <span
            className="truncate font-black tracking-wide"
            style={{
              color: locColor,
              fontFamily: `"${fontFamily}", "Noto Sans Devanagari", sans-serif`,
              fontSize: `${Math.max(9, Math.round(fontSize * previewScale))}px`,
            }}
          >
            {cleanLoc}
          </span>
        </div>
      )}
    </div>
  );
};

export const CardPreview: React.FC<CardPreviewProps> = ({ card: rawCard, scale = 1, className, showSafeZone = false, showPreviewWatermark = false, onChange, onFrameLoadStatusChange }) => {
  // If Admin Test Mode is active, override preview identity cleanly without modifying real admin profile
  const card = React.useMemo(() => {
    if (!rawCard.isTestMode) return rawCard;
    return {
      ...rawCard,
      brandName: rawCard.testChannelName || rawCard.brandName,
      channelNameHi: rawCard.testChannelName || rawCard.channelNameHi,
      socialHandle: rawCard.testSocialHandle || rawCard.socialHandle,
      customLogoUrl: rawCard.testLogoUrl || rawCard.customLogoUrl,
      images: rawCard.testSamplePhotoUrl
        ? { ...rawCard.images, main: rawCard.testSamplePhotoUrl }
        : rawCard.images,
    };
  }, [rawCard]);

  const [dynamicFramesRevision, setDynamicFramesRevision] = React.useState<number>(0);
  React.useEffect(() => {
    const handleUpdate = () => setDynamicFramesRevision((v) => v + 1);
    window.addEventListener('ai_news_dynamic_frames_updated', handleUpdate);
    window.addEventListener('dynamic_frames_updated', handleUpdate);
    window.addEventListener('template_plans_updated', handleUpdate);
    return () => {
      window.removeEventListener('ai_news_dynamic_frames_updated', handleUpdate);
      window.removeEventListener('dynamic_frames_updated', handleUpdate);
      window.removeEventListener('template_plans_updated', handleUpdate);
    };
  }, []);

  const currentDynamicFrame = React.useMemo(() => {
    const raw = card.customDynamicFrame || (card.frameDesign ? getDynamicFrameById(card.frameDesign) : null);
    return raw ? normalizeDynamicFrame(raw) : null;
  }, [card.customDynamicFrame, card.frameDesign, dynamicFramesRevision]);
  const df = currentDynamicFrame;

  const [frameAssetStatus, setFrameAssetStatus] = React.useState<'ready' | 'loading' | 'error'>('ready');
  const [isPrimaryArtworkOpaque, setIsPrimaryArtworkOpaque] = React.useState<boolean>(false);
  const dfBgArtworkUrl = df?.primaryBackgroundAsset || '';
  const customOverlayArtworkUrl = !df && card.customFrameOverlayPng ? card.customFrameOverlayPng : '';
  const isExpectingDfArtwork = Boolean(
    (card.frameDesign?.startsWith('df_') && !df && !card.customDynamicFrame) ||
    dfBgArtworkUrl ||
    (card.frameDesign === 'custom-png' && !customOverlayArtworkUrl) ||
    customOverlayArtworkUrl
  );

  React.useEffect(() => {
    if (card.frameDesign?.startsWith('df_') && !df && !card.customDynamicFrame) {
      setFrameAssetStatus('error');
      onFrameLoadStatusChange?.('error');
      return;
    }
    if (card.frameDesign === 'custom-png' && !customOverlayArtworkUrl) {
      setFrameAssetStatus('error');
      onFrameLoadStatusChange?.('error');
      return;
    }
    const isPngLayerHidden = Boolean(df?.layers?.find((l) => l.id === 'layer_png_overlay')?.visible === false);
    const hasCustomStmtBg = Boolean(
      card.statementBackgroundImageUrl ||
      (card.statementBackgroundColor && card.statementBackgroundColor !== df?.statementOptions?.solidBackgroundHex)
    );
    const isArtworkSuppressed = isPngLayerHidden || hasCustomStmtBg || Boolean(df?.newsFrameCategory === 'text_breaking' || card.newsType === 'text_breaking');
    if ((dfBgArtworkUrl && !isArtworkSuppressed) || customOverlayArtworkUrl) {
      setFrameAssetStatus('loading');
      onFrameLoadStatusChange?.('loading');
      // Safety fallback: never leave download button locked in 'loading' for cached/fast SVG or data URLs
      const timer = window.setTimeout(() => {
        setFrameAssetStatus((prev) => {
          if (prev === 'loading') {
            onFrameLoadStatusChange?.('ready');
            return 'ready';
          }
          return prev;
        });
      }, 1200);
      return () => window.clearTimeout(timer);
    }
    setFrameAssetStatus('ready');
    onFrameLoadStatusChange?.('ready');
  }, [card.frameDesign, df?.id, dfBgArtworkUrl, customOverlayArtworkUrl, Boolean(card.customDynamicFrame), card.statementBackgroundImageUrl, card.statementBackgroundColor, card.newsType]);

  const isSuperBreaking = card.frameDesign === 'jacket-breaking-red';
  const resolvedMainRaw = (
    card.images?.main ||
    (card as any).photoUrl ||
    (card as any).testSamplePhotoUrl ||
    ''
  ).trim();

  const hasUploadedPhoto = Boolean(
    (resolvedMainRaw &&
      resolvedMainRaw.length > 0 &&
      resolvedMainRaw !== FALLBACK_NEWS_BG &&
      !resolvedMainRaw.includes('placeholder_news_photo') &&
      !resolvedMainRaw.includes('placeholder_news_search') &&
      !resolvedMainRaw.includes('preview_placeholder')) ||
    (card.images?.second && card.images.second.trim().length > 0)
  );
  const getProxiedImageUrl = (url?: string) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (trimmed.includes('/api/proxy-image')) {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
      return getApiUrl(trimmed);
    }
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://')
    ) {
      if (
        typeof window !== 'undefined' &&
        !trimmed.startsWith(window.location.origin)
      ) {
        return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`);
      }
    }
    return trimmed;
  };

  const mainPhotoSrc = hasUploadedPhoto
    ? getProxiedImageUrl(resolvedMainRaw)
    : '';

  const resolvedSecond = (card.images?.second && card.images.second.trim().length > 0 && card.images.second !== card.images.main)
    ? card.images.second
    : (card.extractedArticlePhotos && card.extractedArticlePhotos[1] && card.extractedArticlePhotos[1] !== card.images?.main
        ? card.extractedArticlePhotos[1]
        : (card.images?.second || ''));
  const secondPhotoSrc = resolvedSecond
    ? getProxiedImageUrl(resolvedSecond)
    : '';

  const resolvedThird = (card.images?.third && card.images.third.trim().length > 0 && card.images.third !== card.images.main)
    ? card.images.third
    : (card.extractedArticlePhotos && card.extractedArticlePhotos[2] && card.extractedArticlePhotos[2] !== card.images?.main
        ? card.extractedArticlePhotos[2]
        : (card.images?.third || ''));
  const thirdPhotoSrc = resolvedThird
    ? getProxiedImageUrl(resolvedThird)
    : '';

  const resolvedFourth = (card.images?.fourth && card.images.fourth.trim().length > 0 && card.images.fourth !== card.images.main)
    ? card.images.fourth
    : (card.extractedArticlePhotos && card.extractedArticlePhotos[3] && card.extractedArticlePhotos[3] !== card.images?.main
        ? card.extractedArticlePhotos[3]
        : (card.images?.fourth || ''));
  const fourthPhotoSrc = resolvedFourth
    ? getProxiedImageUrl(resolvedFourth)
    : secondPhotoSrc;
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomPlateRef = useRef<HTMLDivElement>(null);
  const contentAreaRef = useRef<HTMLDivElement>(null);
  const bodyAreaRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(480);
  const [bottomPlateHeight, setBottomPlateHeight] = useState<number>(146);
  const [calloutImgError, setCalloutImgError] = useState<boolean>(false);

  React.useEffect(() => {
    setCalloutImgError(false);
  }, [card.frameDesign, card.customCalloutAssetUrl]);

  // Interactive Movable Ad Box State
  const [isDraggingAd, setIsDraggingAd] = useState(false);
  const [isResizingAd, setIsResizingAd] = useState(false);
  const dragStartRef = useRef<{ target: 'ad1' | 'ad2'; startX: number; startY: number; initX: number; initY: number; initW: number; initH: number } | null>(null);

  // Interactive Logo Safe-Zone Dragging State (Part A)
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const logoDragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number } | null>(null);

  const handleLogoMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onChange) return;
    setIsDraggingLogo(true);
    logoDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: card.logoX !== undefined ? card.logoX : 5.5,
      initY: card.logoY !== undefined ? card.logoY : Math.max(1.5, 8.85 - (11.5 * (card.logoScale ?? 1.25)) / 2),
    };
  };

  const handleLogoTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!onChange || e.touches.length === 0) return;
    setIsDraggingLogo(true);
    logoDragStartRef.current = {
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
      initX: card.logoX !== undefined ? card.logoX : 5.5,
      initY: card.logoY !== undefined ? card.logoY : Math.max(1.5, 8.85 - (11.5 * (card.logoScale ?? 1.25)) / 2),
    };
  };

  const handleAdMouseDown = (e: React.MouseEvent, target: 'ad1' | 'ad2' = 'ad1') => {
    e.stopPropagation();
    if (!onChange) return;
    setIsDraggingAd(true);
    const adObj = target === 'ad2' ? card.epaperSecondAd : card.epaperAd;
    dragStartRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      initX: adObj?.x ?? (target === 'ad2' ? 52 : 50),
      initY: adObj?.y ?? (target === 'ad2' ? 68 : 60),
      initW: adObj?.width ?? (target === 'ad2' ? 44 : 45),
      initH: adObj?.height ?? (target === 'ad2' ? 22 : 25),
    };
  };

  const handleResizeMouseDown = (e: React.MouseEvent, target: 'ad1' | 'ad2' = 'ad1') => {
    e.stopPropagation();
    if (!onChange) return;
    setIsResizingAd(true);
    const adObj = target === 'ad2' ? card.epaperSecondAd : card.epaperAd;
    dragStartRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      initX: adObj?.x ?? (target === 'ad2' ? 52 : 50),
      initY: adObj?.y ?? (target === 'ad2' ? 68 : 60),
      initW: adObj?.width ?? (target === 'ad2' ? 44 : 45),
      initH: adObj?.height ?? (target === 'ad2' ? 22 : 25),
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingLogo && logoDragStartRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const deltaXPercent = ((e.clientX - logoDragStartRef.current.startX) / rect.width) * 100;
        const deltaYPercent = ((e.clientY - logoDragStartRef.current.startY) / rect.height) * 100;

        const SAFE_MIN_X = 5.0;
        const SAFE_MIN_Y = 5.0;
        const SAFE_MAX_X = 95.0;
        const SAFE_MAX_Y = 60;
        const baseW = 18;
        const baseH = 11.5;
        const scale = Math.min(1.8, Math.max(0.5, card.logoScale ?? 1.25));
        const lW = baseW * scale;
        const lH = baseH * scale;

        const maxPosX = Math.max(SAFE_MIN_X, SAFE_MAX_X - lW);
        const maxPosY = Math.max(SAFE_MIN_Y, SAFE_MAX_Y - lH);

        const newX = Math.max(SAFE_MIN_X, Math.min(maxPosX, Math.round((logoDragStartRef.current.initX + deltaXPercent) * 10) / 10));
        const newY = Math.max(SAFE_MIN_Y, Math.min(maxPosY, Math.round((logoDragStartRef.current.initY + deltaYPercent) * 10) / 10));

        onChange?.({
          logoX: newX,
          logoY: newY,
        });
        return;
      }

      const container = bodyAreaRef.current || contentAreaRef.current;
      if (!dragStartRef.current || !container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const deltaXPercent = ((e.clientX - dragStartRef.current.startX) / rect.width) * 100;
      const deltaYPercent = ((e.clientY - dragStartRef.current.startY) / rect.height) * 100;
      const target = dragStartRef.current.target;
      const curAd = target === 'ad2' ? card.epaperSecondAd : card.epaperAd;

      if (isDraggingAd) {
        const curW = curAd?.width ?? 45;
        const curH = curAd?.height ?? 25;
        const newX = Math.max(0, Math.min(100 - curW, Math.round(dragStartRef.current.initX + deltaXPercent)));
        const newY = Math.max(0, Math.min(100 - curH, Math.round(dragStartRef.current.initY + deltaYPercent)));
        if (target === 'ad2') {
          onChange?.({
            epaperSecondAd: {
              ...(card.epaperSecondAd || ({} as any)),
              x: newX,
              y: newY,
            },
          });
        } else {
          onChange?.({
            epaperAd: {
              ...card.epaperAd!,
              x: newX,
              y: newY,
            },
          });
        }
      } else if (isResizingAd) {
        const curX = curAd?.x ?? 0;
        const curY = curAd?.y ?? 0;
        const newW = Math.max(18, Math.min(100 - curX, Math.round(dragStartRef.current.initW + deltaXPercent)));
        const newH = Math.max(10, Math.min(100 - curY, Math.round(dragStartRef.current.initH + deltaYPercent)));
        if (target === 'ad2') {
          onChange?.({
            epaperSecondAd: {
              ...(card.epaperSecondAd || ({} as any)),
              width: newW,
              height: newH,
            },
          });
        } else {
          onChange?.({
            epaperAd: {
              ...card.epaperAd!,
              width: newW,
              height: newH,
            },
          });
        }
      }
    };

    const handleMouseUp = () => {
      setIsDraggingAd(false);
      setIsResizingAd(false);
      setIsDraggingLogo(false);
      dragStartRef.current = null;
      logoDragStartRef.current = null;
    };

    if (isDraggingAd || isResizingAd || isDraggingLogo) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleMouseMove as any);
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove as any);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDraggingAd, isResizingAd, isDraggingLogo, card.epaperAd, card.logoScale, onChange]);

  // Synchronize container width with ResizeObserver for 100% exact 1080px canvas font matching
  useEffect(() => {
    if (!containerRef.current) return;
    const updateW = () => {
      if (containerRef.current) {
        const w = Math.round(containerRef.current.offsetWidth);
        if (w > 0) {
          setContainerWidth((prev) => (Math.abs(prev - w) > 2 ? w : prev));
        }
      }
    };
    updateW();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const newW = Math.round(entry.contentRect.width);
        if (newW > 0) {
          setContainerWidth((prev) => (Math.abs(prev - newW) > 2 ? newW : prev));
        }
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!isSuperBreaking) return;
    const updateHeight = () => {
      if (bottomPlateRef.current) {
        const h = Math.round(bottomPlateRef.current.offsetHeight);
        if (h > 0) {
          setBottomPlateHeight((prev) => (Math.abs(prev - h) > 2 ? h : prev));
        }
      }
    };
    updateHeight();
    const timer = setTimeout(updateHeight, 100);
    return () => clearTimeout(timer);
  }, [
    isSuperBreaking,
    card.headline,
    card.formattedHeadline,
    card.headlineFontSize,
    card.showBreakingRibbon,
    card.breakingRibbonOffsetY,
    card.breakingRibbonScale,
    card.socialHandle,
    card.whatsappNumber,
  ]);

  // Trigger layout recalculation & re-paint whenever selected headline font's Devanagari glyph subset finishes loading
  const [fontReadyTick, setFontReadyTick] = React.useState(0);
  React.useEffect(() => {
    const activeFont = (card.headlineFontFamily || df?.typographyConfig?.primaryFontFamily || df?.textSlots?.[0]?.fontFamily || 'Baloo 2').trim();
    if (typeof document === 'undefined' || !document.fonts) return;
    let cancelled = false;
    const sampleDeva = 'अआइईउऊकखगघचजटठडढणतथदधनपफबभमयरलवशषसह';
    const bump = () => {
      if (!cancelled) setFontReadyTick((t) => t + 1);
    };
    Promise.allSettled([
      document.fonts.load(`700 48px "${activeFont}"`, sampleDeva),
      document.fonts.load(`800 48px "${activeFont}"`, sampleDeva),
      document.fonts.load(`900 48px "${activeFont}"`, sampleDeva),
      document.fonts.load(`400 48px "${activeFont}"`, sampleDeva),
    ]).then(bump).catch(() => {});
    const onCustomFontLoaded = () => bump();
    window.addEventListener('headline_font_loaded', onCustomFontLoaded);
    return () => {
      cancelled = true;
      window.removeEventListener('headline_font_loaded', onCustomFontLoaded);
    };
  }, [card.headlineFontFamily, df]);

  // Exact proportional scale matching CanvasExporter 1080px canvas
  const previewScale = containerWidth > 0 ? containerWidth / 1080 : 0.4;
  const effectivePaddingX = Math.max(6, Math.round(52 * previewScale));

  // Single Canonical Layout Calculation for live preview (Shared with CanvasExporter)
  const canonicalLayout = React.useMemo(() => {
    const activeDf = df;
    const activeFont = card.headlineFontFamily || activeDf?.typographyConfig?.primaryFontFamily || activeDf?.textSlots?.[0]?.fontFamily || 'Baloo 2';
    const textSlotRect = activeDf?.textSlots?.[0]?.rect;
    const canvasH = (activeDf?.aspectRatio === '9:16' || card.aspectRatio === '9:16') ? 1920 : (activeDf?.aspectRatio === '1:1' || card.aspectRatio === '1:1') ? 1080 : 1350;
    const paddedHw = textSlotRect ? Math.max(50, ((textSlotRect.width / 100) * 1080) - 10) : 0;

    // Check if callout is active to avoid headline overlapping or cropping into callout strip
    const isCalloutActive = Boolean(
      activeDf?.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'forced_on' ||
      ((activeDf?.fullStoryCalloutConfig?.enabled || Boolean(card.customCalloutAssetUrl)) &&
        activeDf?.fullStoryCalloutConfig?.calloutVisibilityPolicy !== 'disabled' &&
        card.showCallout !== false)
    );
    const calloutRawY = activeDf?.fullStoryCalloutConfig?.rect?.y ?? 85;
    const maxAvailableSlotH = (isCalloutActive && textSlotRect && calloutRawY > textSlotRect.y)
      ? Math.min(textSlotRect.height, calloutRawY - textSlotRect.y - 1.2)
      : (textSlotRect?.height ?? 27);

    const customBounds = textSlotRect ? {
      x: ((textSlotRect.x / 100) * 1080) + 5,
      y: (textSlotRect.y / 100) * canvasH,
      width: paddedHw,
      height: (maxAvailableSlotH / 100) * canvasH,
    } : undefined;

    const effectiveHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);

    return computeCanonicalHeadlineLayout({
      headline: effectiveHeadline,
      highlightWords: card.highlightWords,
      fontFamily: activeFont,
      templateId: (!card.frameDesign || isBasicNewsTheme(card.frameDesign)) ? 'graphic_001' : card.frameDesign,
      aspectRatio: (activeDf?.aspectRatio as any) || card.aspectRatio || '4:5',
      userFontSize: card.headlineFontSize || activeDf?.typographyConfig?.primaryFontSize,
      customBounds,
      customMaxLines: activeDf?.textSlots?.[0]?.maxLines || 4,
      alignment: (card.headlineAlignment as any) || (activeDf?.textSlots?.[0]?.alignment as any) || 'center',
    });
  }, [
    card.formattedHeadline,
    card.headline,
    card.highlightWords,
    card.headlineFontFamily,
    card.headlineAlignment,
    card.frameDesign,
    card.aspectRatio,
    card.headlineFontSize,
    df,
    fontReadyTick,
  ]);

  // Canonical preview font size scaled proportionally to preview container (true miniature on mobile/tablet)
  // Dynamic Red Headline Box Auto-Adjustment (Requirement 8)
  const headlineLineCount = (canonicalLayout.lines && canonicalLayout.lines.length > 0) ? canonicalLayout.lines.length : 3;
  const dynamicBannerMetrics = React.useMemo(() => {
    if (card.aspectRatio === '9:16') {
      return { top: '64%', height: '28%', photoBottom: 'calc(36% - 1.5px)' };
    }
    if (card.aspectRatio === '1:1') {
      return { top: '60%', height: '32%', photoBottom: 'calc(40% - 1.5px)' };
    }
    // 4:5 Portrait default graphic
    if (headlineLineCount <= 2) {
      return { top: '69%', height: '23%', photoBottom: 'calc(31% - 1.5px)' };
    }
    if (headlineLineCount >= 4) {
      return { top: '57%', height: '35%', photoBottom: 'calc(43% - 1.5px)' };
    }
    return { top: '61.33%', height: '30.67%', photoBottom: 'calc(38.67% - 1.5px)' };
  }, [card.aspectRatio, headlineLineCount]);
  const effectivePreviewFontSize = Math.max(7, Math.round(canonicalLayout.fontSize * previewScale));

  // Render Canonical Headline Lines matching exported canvas layout pixel-for-pixel
  const renderFormattedHeadline = (customColor?: string, customHighlight?: string) => {
    if (!canonicalLayout.lines || canonicalLayout.lines.length === 0) return null;

    const isBasicTheme = !card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign);
    const basicTheme = getBasicNewsTheme(card.frameDesign);
    const isGraphic1 = card.frameDesign === 'graphic_001';
    const isGraphic2 = card.frameDesign === 'graphic_002';
    const isGraphic3 = card.frameDesign === 'graphic_003';
    const isGraphic4 = card.frameDesign === 'graphic_004';
    const isDefault = card.frameDesign === 'jacket-default';
    const isSuperBreaking = card.frameDesign === 'jacket-breaking-red';
    const isTextBreaking = card.frameDesign === 'jacket-text-breaking';
    const isMorning = card.frameDesign === 'jacket-morning';
    const isIvory = isMorning && card.morningDesignStyle === 'editorial-ivory';
    const isEmerald = isMorning && card.morningDesignStyle === 'emerald-zen';
    const isLightTemplate = isBasicTheme
      ? Boolean(basicTheme.isLightPlate)
      : (isGraphic2 || isGraphic4 || isDefault || isSuperBreaking || isTextBreaking || isIvory);

    // Base and highlight colors
    const baseTextColor = customColor || (isBasicTheme
      ? (basicTheme.isLightPlate ? '#0B132B' : (basicTheme.headlineTextColor || '#FFFFFF'))
      : ((isGraphic2 || isGraphic4 || isIvory || isDefault)
        ? '#000000'
        : (isGraphic1 || isGraphic3 ? '#FFFFFF' : (isMorning ? '#FFFFFF' : (isLightTemplate ? '#000000' : '#FFFFFF')))));

    const defaultTemplateHighlight = df?.primaryHighlightColor || df?.quoteHighlightColor || (isBasicTheme
      ? (basicTheme.isLightPlate ? (basicTheme.headlineHighlightColor || '#DC2626') : (basicTheme.headlineHighlightColor || '#FFE600'))
      : (isGraphic4
        ? '#DC2626'
        : isGraphic2
        ? '#EA580C'
        : isIvory
        ? '#B45309'
        : isEmerald
        ? '#FACC15'
        : isLightTemplate
        ? '#DC2626'
        : '#FFE600'));

    const isYellowish = (c?: string) => {
      if (!c) return false;
      const lower = c.toLowerCase();
      return lower.includes('ffe600') || lower.includes('facc15') || lower.includes('fde047') || lower.includes('fef08a') || lower.includes('yellow') || lower.includes('eab308') || lower.includes('f59e0b');
    };

    let highlightColor = customHighlight || card.highlightColor || defaultTemplateHighlight;
    if (isLightTemplate || (isBasicTheme && basicTheme.isLightPlate)) {
      if (!customHighlight && (isYellowish(highlightColor) || getHexLuminance(highlightColor) > 0.55)) {
        highlightColor = (isBasicTheme && basicTheme.headlineHighlightColor) ? basicTheme.headlineHighlightColor : '#DC2626';
      }
    } else if (isBasicTheme && !basicTheme.isLightPlate) {
      if (!customHighlight && getHexLuminance(highlightColor) < 0.42) {
        highlightColor = basicTheme.headlineHighlightColor || '#FFE600';
      }
    }
    const isBlackText = baseTextColor.toLowerCase() === '#000000' || baseTextColor.toLowerCase() === 'black' || baseTextColor.toLowerCase() === '#0f172a' || baseTextColor.toLowerCase() === '#0b132b';

    const effectiveFontSize = Math.max(7, Math.round(canonicalLayout.fontSize * previewScale));
    const effectiveLineHeight = Math.max(9, Math.round(canonicalLayout.lineHeight * previewScale));

    const headlineAlign = canonicalLayout.alignment || 'center';
    const alignContainerClass = headlineAlign === 'left' ? 'items-start justify-start text-left' : headlineAlign === 'right' ? 'items-end justify-end text-right' : 'items-center justify-center text-center';
    const alignLineClass = headlineAlign === 'left' ? 'items-center justify-start text-left' : headlineAlign === 'right' ? 'items-center justify-end text-right' : 'items-center justify-center text-center';

    return (
      <div data-testid="canonical-headline-preview" className={`w-full flex flex-col ${alignContainerClass} select-none pointer-events-none`}>
        {canonicalLayout.lines.map((line, lIdx) => (
          <div
            key={lIdx}
            className={`w-full flex ${alignLineClass} whitespace-nowrap leading-none`}
            style={{
              minHeight: `${effectiveLineHeight}px`,
              marginBottom: lIdx < canonicalLayout.lines.length - 1 ? `${Math.round((2 + (card.headlineLineGap ?? 0)) * previewScale)}px` : undefined,
            }}
          >
            {line.map((token, tIdx) => {
              const nextToken = line[tIdx + 1];
              const isNextPunctuation = nextToken && /^[\,\.\!\?\:\;।\-]/.test(nextToken.text);
              return (
                <span
                  key={tIdx}
                  style={{
                    color: token.isHighlight ? highlightColor : baseTextColor,
                    fontSize: `${effectiveFontSize}px`,
                    fontFamily: `"${card.headlineFontFamily || df?.typographyConfig?.primaryFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                    fontWeight: 900,
                    textShadow: card.headlineShadowEnabled === false
                      ? 'none'
                      : (card.headlineShadowEnabled === true || (!isIvory && !isBlackText && !isLightTemplate))
                        ? '0 2px 6px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.95)'
                        : 'none',
                    WebkitTextStroke: card.headlineOutlineEnabled ? '1.2px rgba(0,0,0,0.95)' : undefined,
                    paintOrder: card.headlineOutlineEnabled ? 'stroke fill' : undefined,
                    marginRight: (tIdx < line.length - 1 && !isNextPunctuation)
                      ? `${Math.max(1.5, Math.round(effectiveFontSize * 0.26))}px`
                      : undefined,
                  }}
                  className="inline-block"
                >
                  {token.text}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  // Aspect ratio class: True 4:5 (1080x1350) default, or 16:9 / 9:16 / 1:1 when selected template specifies it
  const resolvedRatio = (() => {
    const r = df?.aspectRatio || card.aspectRatio || '4:5';
    if (r === '9:16') return '9:16';
    if (r === '16:9') return '16:9';
    if (r === '1:1') return '1:1';
    return '4:5';
  })();
  const aspectClass =
    resolvedRatio === '9:16'
      ? 'aspect-[9/16]'
      : resolvedRatio === '16:9'
      ? 'aspect-video'
      : resolvedRatio === '1:1'
      ? 'aspect-square'
      : 'aspect-[4/5]';
  const aspectCssRatio =
    resolvedRatio === '9:16'
      ? '9 / 16'
      : resolvedRatio === '16:9'
      ? '16 / 9'
      : resolvedRatio === '1:1'
      ? '1 / 1'
      : '4 / 5';

  const getFilterCss = (filters?: typeof card.imageFilters): string => {
    if (!filters) return 'none';
    const { brightness, contrast, saturate, sepia, grayscale } = filters;
    const parts: string[] = [];
    if (brightness !== undefined && brightness !== 100) parts.push(`brightness(${brightness}%)`);
    if (contrast !== undefined && contrast !== 100) parts.push(`contrast(${contrast}%)`);
    if (saturate !== undefined && saturate !== 100) parts.push(`saturate(${saturate}%)`);
    if (sepia !== undefined && sepia > 0) parts.push(`sepia(${sepia}%)`);
    if (grayscale !== undefined && grayscale > 0) parts.push(`grayscale(${grayscale}%)`);
    return parts.length > 0 ? parts.join(' ') : 'none';
  };

  const filterCss = getFilterCss(card.imageFilters);

  const getImageStyle = (pos?: { x: number; y: number; zoom?: number }) => {
    const x = pos?.x ?? 50;
    const y = pos?.y ?? 50;
    const zoom = Math.max(1, pos?.zoom ?? 1);
    return {
      objectPosition: `${x}% ${y}%`,
      transform: zoom > 1 ? `scale(${zoom})` : undefined,
      transformOrigin: `${x}% ${y}%`,
      filter: filterCss !== 'none' ? filterCss : undefined,
    };
  };

  const mainStyle = getImageStyle(card.imagePositions?.main);
  const secondStyle = getImageStyle(card.imagePositions?.second);
  const thirdStyle = getImageStyle(card.imagePositions?.third);
  const fourthStyle = getImageStyle(card.imagePositions?.fourth);
  const insetCircleStyle = getImageStyle(card.imagePositions?.insetCircle);

  // E-Paper authentic newspaper font family resolution
  const getEpaperFontFamily = (family?: string) => {
    switch (family) {
      case 'serif-traditional':
        return "'Noto Serif Devanagari', Georgia, serif";
      case 'serif-martel':
        return "'Martel', Georgia, serif";
      case 'sans-modern':
        return "'Noto Sans Devanagari', sans-serif";
      case 'baloo':
        return "'Baloo 2', cursive, sans-serif";
      default:
        return "'Noto Serif Devanagari', Georgia, serif";
    }
  };

  const epaperFontFamily = getEpaperFontFamily(card.epaperFontFamily);
  const epaperPaperBg = card.epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF8F2';
  const hasDropCap = card.epaperDropCap !== false;

  return (
    <div
      ref={containerRef}
      id="news-card-container"
      className={`relative w-full mx-auto overflow-hidden rounded-2xl shadow-2xl bg-neutral-900 select-none ${aspectClass} ${!isBasicNewsTheme(card.frameDesign) && card.frameDesign === 'graphic_002' ? 'border-[5px] sm:border-[8px] border-[#EA580C]' : !isBasicNewsTheme(card.frameDesign) && card.frameDesign === 'graphic_004' ? 'border-[4px] sm:border-[6px] border-black bg-white' : ''} ${className || ''}`}
      style={{
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        aspectRatio: aspectCssRatio,
      }}
    >
      {/* 0. BASE BACKGROUND FOR DYNAMIC FRAMES (Supports changeable Bayanbazi / Statement backgrounds at zIndex: 0) */}
      {(() => {
        if (!df) return null;
        const isBayanbazi = Boolean(df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi');
        const isTextBreaking = Boolean(df.newsFrameCategory === 'text_breaking' || df.designCategory === 'Text Breaking' || card.newsType === 'text_breaking');
        const isPackage = Boolean(df.newsFrameCategory === 'package_frame' || df.designCategory === 'Package Frames' || df.designCategory === 'Package Frame' || card.newsType === 'package_frame');
        const isSuvicharFrame = Boolean(df.newsFrameCategory === 'suvichar' || df.designCategory === 'Suvichar' || card.newsType === 'suvichar');
        const isStatement = Boolean(
          isBayanbazi ||
          isTextBreaking ||
          isPackage ||
          isSuvicharFrame
        );
        const defaultCrimsonBgUrl = (!card.statementBackgroundImageUrl && !card.statementBackgroundColor && (isBayanbazi || isTextBreaking || isPackage))
          ? '/assets/default_crimson_pattern_bg.jpg'
          : undefined;
        const defaultSuvicharBgUrl = (!card.statementBackgroundImageUrl && !card.statementBackgroundColor && isSuvicharFrame)
          ? (getDefaultAssetLibrariesFallback('suvichar_background')[0]?.url || undefined)
          : undefined;
        const effectiveSuvicharSolidHex = isSuvicharFrame && df.statementOptions?.solidBackgroundHex?.toLowerCase() === '#c81e1e'
          ? undefined
          : df.statementOptions?.solidBackgroundHex;
        const effectiveBgUrl = card.statementBackgroundImageUrl || defaultCrimsonBgUrl || defaultSuvicharBgUrl;
        const bgHex = isStatement
          ? (card.statementBackgroundColor || effectiveSuvicharSolidHex || (isSuvicharFrame ? '#FFF8EB' : (df.primaryBackgroundHex || '#7F1D1D')))
          : (df.primaryBackgroundHex || '#0B1329');
        return (
          <div
            className="absolute inset-0 overflow-hidden pointer-events-none select-none"
            style={{ zIndex: 0, backgroundColor: bgHex }}
          >
            {effectiveBgUrl && (
              <img
                src={getProxiedImageUrl(effectiveBgUrl)}
                alt="Background Library"
                className="w-full h-full object-cover"
                style={{ opacity: isSuvicharFrame ? (card.suvicharBgOpacity ?? 0.35) : 1 }}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            )}
          </div>
        );
      })()}

      {/* 0A2. PACKAGE FRAME FIXED FOOTER/BACKGROUND PHOTO (Element 1: Blended upward toward header; 35% opacity when PNG cutout is present, 100% otherwise) */}
      {(() => {
        if (!df) return null;
        const isPackageFrame = Boolean(
          df.newsFrameCategory === 'package_frame' ||
          df.designCategory === 'Package Frames' ||
          df.designCategory === 'Package Frame' ||
          card.newsType === 'package_frame'
        );
        if (!isPackageFrame) return null;
        const isPkgPngMode = card.layout === 'package-png' || card.layout === 'package-png-circle';
        const effectivePackageBg = isPkgPngMode
          ? card.packageBgPhoto
          : (card.packageBgPhoto || mainPhotoSrc);
        if (!effectivePackageBg) return null;
        const hasPackagePngOverlay = Boolean(isPkgPngMode && card.packageBgPhoto && mainPhotoSrc && mainPhotoSrc !== card.packageBgPhoto);
        const upwardBlendMask = 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 28%, rgba(0,0,0,1) 58%, rgba(0,0,0,1) 100%)';
        return (
          <div
            className="absolute inset-x-0 pointer-events-none overflow-hidden select-none"
            style={{
              top: hasPackagePngOverlay ? '45%' : '47%',
              height: hasPackagePngOverlay ? '47%' : '45%',
              zIndex: 13,
              opacity: hasPackagePngOverlay ? 0.35 : 1,
              WebkitMaskImage: upwardBlendMask,
              maskImage: upwardBlendMask,
            }}
          >
            <img
              src={getProxiedImageUrl(effectivePackageBg)}
              crossOrigin="anonymous"
              alt="Package Background"
              className="w-full h-full object-cover object-center"
              onError={handleImgError}
            />
          </div>
        );
      })()}

      {/* 0B. DYNAMIC FRAME PHOTO SLOTS (Regular/Breaking: zIndex 1 behind PNG; Bayanbazi/Package: zIndex 15 above BG artwork & 35% Package BG) */}
      {(() => {
        if (!df) return null;
        const isTextBreakingFrame = Boolean(
          df.newsFrameCategory === 'text_breaking' ||
          df.designCategory === 'Text Breaking' ||
          card.newsType === 'text_breaking'
        );
        if (isTextBreakingFrame) return null;
        const isPackageFrame = Boolean(
          df.newsFrameCategory === 'package_frame' ||
          df.designCategory === 'Package Frames' ||
          df.designCategory === 'Package Frame' ||
          card.newsType === 'package_frame'
        );
        const isPkgPngLayout = card.layout === 'package-png' || card.layout === 'package-png-circle';
        const hasPackagePngOverlay = Boolean(isPackageFrame && isPkgPngLayout && mainPhotoSrc && mainPhotoSrc !== card.packageBgPhoto);
        if (isPackageFrame && !isPkgPngLayout && (card.packageBgPhoto || mainPhotoSrc)) return null;
        const pngOverlaySlotRect = df.layers?.find((l) => l.id === 'layer_png_overlay')?.rect;
        const rawSlots = resolveEffectivePhotoSlots(df.photoSlots, card.layout).filter((slot, idx) => {
          const photoLayer = df.layers?.find((l) => l.id === `layer_photo_${slot.id}`) || (idx === 0 ? df.layers?.find((l) => l.type === 'photo') : undefined);
          return photoLayer ? photoLayer.visible !== false : true;
        });
        const effectiveSlots = (isPackageFrame && isPkgPngLayout)
          ? [{
              id: 'slot_pkg_png',
              name: 'पैकेज PNG कटआउट',
              slotType: 'cutout' as const,
              cropMode: 'contain' as const,
              bgRemoval: true,
              rect: (pngOverlaySlotRect && !(pngOverlaySlotRect.x === 0 && pngOverlaySlotRect.y === 0 && pngOverlaySlotRect.width === 100 && pngOverlaySlotRect.height === 100))
                ? pngOverlaySlotRect
                : { x: 10, y: 34, width: 80, height: 58 },
            }]
          : rawSlots;
        if (!effectiveSlots || effectiveSlots.length === 0) return null;
        const explicitPhotoLayerZ = df.layers?.find((l) => l.type === 'photo')?.zIndex;
        const isPhotoSecondLayer = explicitPhotoLayerZ !== undefined
          ? explicitPhotoLayerZ >= 10
          : Boolean(
              df.isStatementFrame ||
              df.newsFrameCategory === 'bayanbazi' ||
              card.newsType === 'bayanbazi' ||
              isPackageFrame
            );
        return (
          <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" style={{ zIndex: isPhotoSecondLayer ? 15 : 1 }}>
            {effectiveSlots.map((slot, sIdx) => {
              const defaultAsset = slot.defaultAssetUrl || (sIdx === 0
                ? (df.id === 'df_testing_1_double'
                  ? 'https://images.unsplash.com/photo-1531415074868-036b107e7752?w=800&q=80'
                  : undefined)
                : (df.id === 'df_testing_1_double'
                  ? 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&q=80'
                  : undefined));
              const availablePhotos = card.extractedArticlePhotos || [];
              const slotSrc = sIdx === 0
                ? (mainPhotoSrc || availablePhotos[0])
                : sIdx === 1
                ? (card.secondaryPhoto || card.images?.second || availablePhotos[1])
                : sIdx === 2
                ? (card.images?.third || availablePhotos[2])
                : sIdx === 3
                ? (card.images?.fourth || availablePhotos[3])
                : availablePhotos[sIdx];
              const src = slotSrc || defaultAsset || (sIdx === 0 ? mainPhotoSrc : undefined);
              if (!src) {
                if (df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi' || (isPackageFrame && card.packageBgPhoto)) {
                  return null;
                }
                const isSuperBreakingSlotBg = Boolean(
                  df.newsFrameCategory === 'super_breaking' ||
                  df.designCategory === 'Super Breaking' ||
                  df.designCategory === 'Super Breaking Frame'
                );
                const sbRibbonTop = (isSuperBreakingSlotBg && df.ribbonConfig?.enabled && df.ribbonConfig?.rect?.y)
                  ? df.ribbonConfig.rect.y
                  : 100;
                const sbSlotTop = isSuperBreakingSlotBg ? Math.max(4, slot.rect.y - 3) : slot.rect.y;
                const sbSlotH = isSuperBreakingSlotBg ? Math.min(slot.rect.height, sbRibbonTop - sbSlotTop - 2) : slot.rect.height;
                return (
                  <div
                    key={slot.id || sIdx}
                    className={`absolute overflow-hidden flex flex-col items-center justify-center p-4 text-center pointer-events-none select-none ${
                      isSuperBreakingSlotBg
                        ? 'bg-red-950/85 border border-red-500/50 backdrop-blur-xs'
                        : isPackageFrame
                          ? 'bg-gradient-to-b from-slate-900/40 via-slate-950/75 to-slate-950/90 backdrop-blur-md'
                          : 'bg-gradient-to-br from-slate-900/80 via-slate-950/75 to-indigo-950/60 border border-slate-700/40 backdrop-blur-md'
                    }`}
                    style={{
                      left: `${slot.rect.x}%`,
                      top: `${sbSlotTop}%`,
                      width: `${slot.rect.width}%`,
                      height: `${Math.max(18, sbSlotH)}%`,
                      borderRadius: slot.borderRadius ? `${slot.borderRadius}px` : undefined,
                      ...(isPackageFrame
                        ? {
                            maskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 18%, black 38%, black 100%)',
                            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 18%, black 38%, black 100%)',
                          }
                        : {}),
                    }}
                  >
                    {!isPackageFrame && (
                      <div className="absolute inset-0 pointer-events-none opacity-35 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.16),transparent_60%),radial-gradient(circle_at_75%_70%,rgba(239,68,68,0.22),transparent_55%)] blur-xl" />
                    )}
                    <div className="relative z-10 w-12 h-12 rounded-full bg-slate-900/85 border border-slate-600/60 flex items-center justify-center mb-2 shadow-lg">
                      <Camera className="w-6 h-6 text-slate-200 stroke-[1.75]" />
                    </div>
                    <span className="relative z-10 text-xs sm:text-sm font-bold text-white font-['Noto_Sans_Devanagari'] drop-shadow-md">
                      फ़ोटो लगाने के लिए स्टेप 4 पर जाएं
                    </span>
                    <span className="relative z-10 text-[10px] sm:text-[11px] text-slate-300 font-['Noto_Sans_Devanagari'] mt-0.5 drop-shadow-sm">
                      (यहाँ आपकी चयनित फ़ोटो प्रदर्शित होगी)
                    </span>
                  </div>
                );
              }
              const slotPosKey = slot.id || (sIdx === 0 ? 'main' : sIdx === 1 ? 'second' : sIdx === 2 ? 'third' : sIdx === 3 ? 'fourth' : `slot_${sIdx}`);
              const slotCrop = card.imagePositions?.[slotPosKey] || (sIdx === 0 ? (card.imagePositions?.main || card.imagePosition) : undefined);
              const slotCropStyle = getImageStyle(slotCrop);
              const useTopBlend = Boolean(
                !(hasPackagePngOverlay && sIdx === 0) &&
                (
                  slot.topEdgeBlend ||
                  df.statementOptions?.topEdgeBlend ||
                  ((df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi') && !slot.bgRemoval)
                )
              );
              const topBlendMask = useTopBlend
                ? 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 12%, rgba(0,0,0,1) 26%, rgba(0,0,0,1) 100%)'
                : undefined;

              const isBayanbaziSlot = Boolean(df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi');
              const isCutoutSlot = Boolean((hasPackagePngOverlay && sIdx === 0) || slot.cropMode === 'contain' || slot.slotType === 'cutout' || slot.bgRemoval);
              const footerTopLimit = df.footerConfig?.rect?.y ?? 92;
              const isPkgCutoutSlot = Boolean(isPackageFrame && isCutoutSlot);
              const expandedTop = isBayanbaziSlot
                ? Math.max(36, slot.rect.y - 16)
                : isPkgCutoutSlot
                ? Math.max(32, slot.rect.y - 12)
                : slot.rect.y;
              const expandedBottom = (isBayanbaziSlot || isPkgCutoutSlot)
                ? Math.min(footerTopLimit, slot.rect.y + slot.rect.height)
                : (slot.rect.y + slot.rect.height);
              const expandedHeight = Math.max(slot.rect.height, expandedBottom - expandedTop);
              const panOffsetX = ((slotCrop?.x ?? 50) - 50) * (isPkgCutoutSlot ? 0.85 : 0.65);
              const panOffsetY = ((slotCrop?.y ?? 50) - 50) * (isPkgCutoutSlot ? 0.85 : 0.65);
              const effectiveBayanScale = (isBayanbaziSlot || isPkgCutoutSlot)
                ? ((!slotCrop?.zoom || slotCrop.zoom === 1) ? (isBayanbaziSlot ? 1.24 : 1.05) : slotCrop.zoom * (isBayanbaziSlot ? 1.24 : 1.0))
                : (slotCrop?.zoom ?? 1);
              const bayanDefaultZoomTransform = (isBayanbaziSlot || isPkgCutoutSlot) && isCutoutSlot
                ? `translate(${panOffsetX}%, ${panOffsetY}%) scale(${effectiveBayanScale})`
                : slotCropStyle.transform;

              return (
                <div
                  key={slot.id || sIdx}
                  data-top-blend={useTopBlend ? 'true' : undefined}
                  className="absolute overflow-hidden"
                  style={{
                    left: `${slot.rect.x}%`,
                    top: `${expandedTop}%`,
                    width: `${slot.rect.width}%`,
                    height: `${expandedHeight}%`,
                    borderRadius: slot.borderRadius ? `${slot.borderRadius}px` : undefined,
                    WebkitMaskImage: topBlendMask,
                    maskImage: topBlendMask,
                  }}
                >
                  <img
                    src={getProxiedImageUrl(src)}
                    crossOrigin="anonymous"
                    alt={slot.name || `Photo Slot ${sIdx + 1}`}
                    className="w-full h-full"
                    style={{
                      ...slotCropStyle,
                      objectFit: isCutoutSlot ? 'contain' : ((slot.cropMode as any) || 'cover'),
                      objectPosition: (hasPackagePngOverlay && sIdx === 0)
                        ? 'center bottom'
                        : ((isBayanbaziSlot || isPkgCutoutSlot) && isCutoutSlot)
                        ? 'center bottom'
                        : undefined,
                      transformOrigin: ((isBayanbaziSlot || isPkgCutoutSlot) && isCutoutSlot) ? 'center bottom' : slotCropStyle.transformOrigin,
                      transform: bayanDefaultZoomTransform,
                    }}
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (target.src.includes('/api/proxy-image') && src && !src.includes('/api/proxy-image')) {
                        target.removeAttribute('crossorigin');
                        target.src = src;
                        return;
                      }
                      if (target.hasAttribute('crossorigin') && src) {
                        target.removeAttribute('crossorigin');
                        target.src = src;
                        return;
                      }
                      handleImgError(e);
                    }}
                  />
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* 0B1. DYNAMIC FRAME CIRCLE PHOTO OVERLAY (1 Photo + 1 Circle Overlay Photo) */}
      {df && ((card.layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.photoLayoutMode === 'single_circle' || card.showCirclePhoto === true) && card.layout !== 'single' && card.photoLayoutMode !== 'single') && (
        <div
          className="absolute z-15 pointer-events-none"
          style={{
            left: `${card.insetPosition?.x ?? 72}%`,
            top: `${card.insetPosition?.y ?? 28}%`,
            width: `${card.circlePhotoScale || 28}%`,
            aspectRatio: '1/1',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div className="w-full h-full rounded-full border-[3px] sm:border-[4px] border-white shadow-2xl overflow-hidden bg-neutral-900 relative">
            {(card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto) ? (
              <img
                src={card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto}
                alt="Circle Overlay"
                className="w-full h-full object-cover"
                onError={handleImgError}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-900/90 text-[10px] text-white">
                सर्कल फोटो
              </div>
            )}
          </div>
        </div>
      )}

      {/* 0B2. DYNAMIC FRAME TEXT WATERMARK (Layer 3: Strictly clipped to Photo Slots, drawn underneath PNG Artwork) */}
      {df && (card.showTextWatermark === true || card.showSuperBreakingWatermark === true || card.watermarkMode === 'text' || card.watermarkMode === 'image') && (() => {
        const primarySlot = df.photoSlots?.[0]?.rect;
        const leftPct = primarySlot ? primarySlot.x : 0;
        const topPct = primarySlot ? primarySlot.y : 0;
        const widthPct = primarySlot ? primarySlot.width : 100;
        const maxHeadlineY = df.textSlots?.[0]?.rect ? Math.max(30, df.textSlots[0].rect.y) : 60;
        const heightPct = primarySlot ? Math.min(primarySlot.height, maxHeadlineY - topPct) : (df.photoSlots?.[0]?.rect?.height ? Math.min(((df.photoSlots[0].rect.y || 0) + df.photoSlots[0].rect.height), maxHeadlineY) : maxHeadlineY);

        return (
          <div
            className="absolute pointer-events-none z-10 overflow-hidden flex flex-col justify-around select-none"
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              maxHeight: `${heightPct}%`,
            }}
          >
            <div className="w-[200%] -ml-[50%] flex flex-col gap-8 sm:gap-11 -rotate-20">
              {[...Array(6)].map((_, rIdx) => (
                <div key={rIdx} className="flex whitespace-nowrap gap-12 sm:gap-16 shrink-0 font-black tracking-widest">
                  {[...Array(8)].map((_, cIdx) => (
                    card.watermarkType === 'image' && card.watermarkImage ? (
                      <img
                        key={cIdx}
                        src={card.watermarkImage}
                        alt=""
                        className="object-contain"
                        style={{
                          width: `${Math.round((card.watermarkScale || 90) * 0.45)}px`,
                          opacity: card.textWatermarkOpacity ?? card.watermarkOpacity ?? 0.15,
                        }}
                      />
                    ) : (
                      <span
                        key={cIdx}
                        className="flex items-center gap-1.5 shrink-0 uppercase"
                        style={{
                          fontFamily: 'Arial, Helvetica, sans-serif',
                          fontWeight: 900,
                          color:
                            (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'black'
                              ? `rgba(0, 0, 0, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`
                              : (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'red'
                              ? `rgba(220, 38, 38, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`
                              : `rgba(255, 255, 255, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`,
                          textShadow:
                            (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'black'
                              ? '0 1px 2px rgba(255,255,255,0.15)'
                              : '0 1px 2px rgba(0,0,0,0.45)',
                          fontSize: '15px',
                        }}
                      >
                        {card.textWatermarkContent || card.channelNameEn || card.watermarkText || card.breakingWatermarkText || (shouldShowAppWatermark() ? 'AI NEWS MAKER APP' : 'BREAKING NEWS WALA')}
                      </span>
                    )
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* 0C. DYNAMIC FRAME PANEL B PNG ARTWORK OVERLAY (Layer 2: Always above photo slots zIndex: 1, preserving transparent cutouts & shadows) */}
      {(() => {
        if (!df) return null;
        const isStatementFrame = Boolean(
          df.isStatementFrame ||
          df.newsFrameCategory === 'bayanbazi' ||
          card.newsType === 'bayanbazi' ||
          df.newsFrameCategory === 'text_breaking' ||
          card.newsType === 'text_breaking' ||
          df.newsFrameCategory === 'suvichar' ||
          card.newsType === 'suvichar' ||
          df.newsFrameCategory === 'package_frame' ||
          df.designCategory === 'Package Frames' ||
          df.designCategory === 'Package Frame' ||
          card.newsType === 'package_frame'
        );
        const hasCustomBgOverride = isStatementFrame && Boolean(
          card.statementBackgroundImageUrl ||
          (card.statementBackgroundColor && card.statementBackgroundColor !== df.statementOptions?.solidBackgroundHex)
        );
        const overlayAsset = (df as any).transparentOverlayAsset || (df as any).overlayAssetUrl;
        const bgUrl = (hasCustomBgOverride && overlayAsset) ? overlayAsset : df.primaryBackgroundAsset;
        if (!bgUrl) return null;
        const pngLayerMeta = df.layers?.find((l) => l.id === 'layer_png_overlay');
        if (pngLayerMeta?.visible === false) return null;
        const shouldHideOpaqueBg = hasCustomBgOverride && !overlayAsset && isPrimaryArtworkOpaque;
        const pngRect = pngLayerMeta?.rect;
        const isCustomPngRect = Boolean(pngRect && !(pngRect.x === 0 && pngRect.y === 0 && pngRect.width === 100 && pngRect.height === 100));
        return (
          <div
            className="absolute overflow-hidden pointer-events-none select-none"
            style={
              isCustomPngRect && pngRect
                ? {
                    left: `${pngRect.x}%`,
                    top: `${pngRect.y}%`,
                    width: `${pngRect.width}%`,
                    height: `${pngRect.height}%`,
                    zIndex: 12,
                    display: shouldHideOpaqueBg ? 'none' : undefined,
                  }
                : {
                    inset: 0,
                    zIndex: 12,
                    display: shouldHideOpaqueBg ? 'none' : undefined,
                  }
            }
          >
            <img
              key={`df-bg-${df.id}-${bgUrl}`}
              src={getProxiedImageUrl(bgUrl)}
              crossOrigin="anonymous"
              alt="Dynamic Frame Artwork Overlay"
              className="w-full h-full object-contain pointer-events-none select-none"
              onLoad={(e) => {
                const imgEl = e.currentTarget;
                if (imgEl.naturalWidth > 1) {
                  setFrameAssetStatus('ready');
                  onFrameLoadStatusChange?.('ready');
                  try {
                    const c = document.createElement('canvas');
                    c.width = 48;
                    c.height = 48;
                    const cctx = c.getContext('2d');
                    if (cctx) {
                      cctx.drawImage(imgEl, 0, 0, 48, 48);
                      const data = cctx.getImageData(0, 0, 48, 48).data;
                      let hasAlpha = false;
                      for (let i = 3; i < data.length; i += 4) {
                        if (data[i] < 245) {
                          hasAlpha = true;
                          break;
                        }
                      }
                      setIsPrimaryArtworkOpaque(!hasAlpha);
                    }
                  } catch {
                    setIsPrimaryArtworkOpaque(false);
                  }
                } else {
                  setFrameAssetStatus('error');
                  onFrameLoadStatusChange?.('error');
                }
              }}
              onError={(e) => {
                const target = e.currentTarget;
                const currentSrc = target.src;
                if (currentSrc.includes('/api/proxy-image') && bgUrl && !bgUrl.includes('/api/proxy-image')) {
                  target.src = bgUrl;
                  return;
                }
                setFrameAssetStatus('error');
                onFrameLoadStatusChange?.('error');
              }}
            />
          </div>
        );
      })()}
      {frameAssetStatus === 'error' && isExpectingDfArtwork && (
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 z-40 pointer-events-none flex justify-center">
          <div className="px-3 py-2 rounded-xl bg-red-950/90 border border-red-500/80 text-red-100 text-[11px] font-bold text-center shadow-2xl">
            ⚠️ फ्रेम इमेज लोड नहीं हुई — कृपया इंटरनेट जांचें या दूसरी फ्रेम चुनें
          </div>
        </div>
      )}

      {/* 0. BASE BACKGROUND FOR GRAPHIC_001 & 22 BASIC THEMES */}
      {!df && (!card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign)) && (
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
          <img
            src="/assets/primary_news_graphic_bg.jpg"
            alt="Primary Graphic Background"
            className="w-full h-full object-cover"
            crossOrigin="anonymous"
          />
        </div>
      )}

      {/* 1. BACKGROUND PHOTOS ACCORDING TO USER'S SELECTED LAYOUT */}
      {card.frameDesign === 'jacket-morning' ? (
        <div className="absolute inset-0 z-0 bg-neutral-950 overflow-hidden">
          {(card.morningCustomBgUrl || (card.images?.main && card.images.main.trim().length > 0)) ? (
            <div className="w-full h-full relative">
              <img
                src={card.morningCustomBgUrl || card.images?.main || ''}
                alt="Morning Background"
                className="w-full h-full object-cover transform scale-105"
                crossOrigin="anonymous"
              />
              {/* Subtle top & bottom vignette to protect custom header & footer PNGs */}
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none" />
              {/* Center subtle soft dark scrim for high typography contrast */}
              <div className="absolute inset-0 bg-black/25 pointer-events-none" />
            </div>
          ) : card.morningBgStyle === 'sunrise' ? (
            <div className="w-full h-full bg-gradient-to-br from-amber-600 via-orange-500 to-amber-800" />
          ) : card.morningBgStyle === 'green-nature' ? (
            <div className="w-full h-full bg-gradient-to-br from-emerald-800 via-teal-900 to-green-950" />
          ) : (
            <div className="w-full h-full relative bg-gradient-to-b from-amber-950/80 via-neutral-950 to-neutral-950 flex items-center justify-center">
              <div className="absolute -top-10 -right-10 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-10 -left-10 w-96 h-96 bg-orange-600/20 rounded-full blur-3xl pointer-events-none" />
            </div>
          )}
        </div>
      ) : (card.frameDesign === 'jacket-epaper' || card.frameDesign === 'jacket-default') ? (
        <div className="absolute inset-0 z-0 bg-white overflow-hidden" />
      ) : card.frameDesign === 'jacket-text-breaking' ? (
        <div className="absolute inset-0 z-0 bg-[#F6F7F9] overflow-hidden">
          {card.textBreakingBgStyle === 'custom-image' && card.textBreakingCustomBgUrl ? (
            <img
              src={card.textBreakingCustomBgUrl}
              alt="Custom Breaking Background"
              className="w-full h-full object-cover"
            />
          ) : card.textBreakingBgStyle === 'pure-white' ? (
            <div className="w-full h-full bg-white" />
          ) : card.textBreakingBgStyle === 'dark-news' ? (
            <div className="w-full h-full bg-[#090D16]" />
          ) : (
            <>
              {/* Geometric isometric hexagonal / triangular mesh matching ABP Live sample */}
              <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="text-breaking-mesh" width="60" height="103.92" patternUnits="userSpaceOnUse">
                    <path
                      d="M30 0 L60 17.32 L60 51.96 L30 69.28 L0 51.96 L0 17.32 Z M30 51.96 L60 69.28 L60 103.92 L30 121.24 L0 103.92 L0 69.28 Z"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="0.8"
                    />
                    <path
                      d="M30 0 L30 69.28 M0 17.32 L60 51.96 M60 17.32 L0 51.96 M30 51.96 L30 121.24 M0 69.28 L60 103.92 M60 69.28 L0 103.92"
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="0.5"
                    />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#text-breaking-mesh)" />
              </svg>
              <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-transparent to-neutral-900/5 pointer-events-none" />
            </>
          )}
        </div>
      ) : (!df) ? (
      <div
        className={`absolute inset-x-0 z-10 overflow-hidden transition-all duration-150 ${(!card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign)) ? 'bg-transparent' : 'bg-neutral-950'}`}
        style={{
          top: (!isBasicNewsTheme(card.frameDesign) && card.frameDesign === 'graphic_004') ? '33.2%' : '0px',
          bottom: (!card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign))
            ? dynamicBannerMetrics.photoBottom
            : card.frameDesign === 'graphic_003'
            ? '0px'
            : card.frameDesign === 'graphic_002'
            ? '47%'
            : card.frameDesign === 'graphic_004'
            ? '58px'
            : isSuperBreaking
            ? `${bottomPlateHeight}px`
            : card.frameDesign === 'jacket-quote'
            ? '48%'
            : '84px',
        }}
      >
        {/* Graphic 4 Special Photo Treatment: Supports Dual Photo Collage or Single Photo (Legacy non-basic only) */}
        {!isBasicNewsTheme(card.frameDesign) && card.frameDesign === 'graphic_004' ? (
          (card.secondaryPhoto || card.images?.second) ? (
            <div className="w-full h-full flex overflow-hidden">
              <div className="w-1/2 h-full overflow-hidden relative border-r-2 border-white">
                <img
                  src={mainPhotoSrc}
                  alt=""
                  className="w-full h-full object-cover transition-all duration-150"
                  style={mainStyle}
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              </div>
              <div className="w-1/2 h-full overflow-hidden relative">
                <img
                  src={secondPhotoSrc}
                  alt=""
                  className="w-full h-full object-cover transition-all duration-150"
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              </div>
            </div>
          ) : card.images?.main && card.images.main.trim().length > 0 && card.images.main !== '/assets/placeholder_news_photo.svg' ? (
            <div className="w-full h-full overflow-hidden relative">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
          ) : (
            /* Dual Photo Collage Sample/Placeholder */
            <div className="w-full h-full flex overflow-hidden">
              <div className="w-1/2 h-full bg-gradient-to-br from-slate-700 to-slate-900 border-r-2 border-white flex flex-col items-center justify-center text-center p-2">
                <span className="font-black text-sm sm:text-base text-white font-['Poppins']">PHOTO 1</span>
                <span className="font-bold text-[10px] text-slate-300 font-['Noto_Sans_Devanagari'] mt-0.5">मुख्य संबंधित तस्वीर</span>
              </div>
              <div className="w-1/2 h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center text-center p-2">
                <span className="font-black text-sm sm:text-base text-white font-['Poppins']">PHOTO 2</span>
                <span className="font-bold text-[10px] text-slate-300 font-['Noto_Sans_Devanagari'] mt-0.5">संदर्भ / कार्रवाई तस्वीर</span>
              </div>
            </div>
          )
        ) : null}

        {/* Fade-out at the bottom of the photo into solid black for Quote Template */}
        {card.frameDesign === 'jacket-quote' && (
          <div className="absolute inset-x-0 bottom-0 h-36 sm:h-44 bg-gradient-to-b from-transparent via-black/75 to-black pointer-events-none z-10" />
        )}
        {/* Render photo layouts when user has uploaded a photo, otherwise show Neutral Blank Photo Area */}
        {hasUploadedPhoto ? (
          <>
            {/* Layout 1: Single Image (Clear, Bright, Prominent) & Inset Circle Base */}
            {(isBasicNewsTheme(card.frameDesign) || card.frameDesign !== 'graphic_004') && (card.layout === 'single' || !card.layout || card.layout === 'inset-circle') && (
              <div className="w-full h-full overflow-hidden relative">
            <img
              src={mainPhotoSrc}
              alt="News Photo"
              className="w-full h-full object-cover transition-all duration-150"
              style={mainStyle}
              crossOrigin="anonymous"
              onError={handleImgError}
            />
          </div>
        )}

        {/* Layout 2: Full Image (Edge to edge with maximum picture visibility) */}
        {card.layout === 'full' && (
          <div className="w-full h-full overflow-hidden relative">
            <img
              src={mainPhotoSrc}
              alt=""
              className="w-full h-full object-cover transition-all duration-150"
              style={mainStyle}
              crossOrigin="anonymous"
              onError={handleImgError}
            />
          </div>
        )}

        {/* Layout 3A: Double Image (35-65 Up & Down: 35% ऊपर, 65% नीचे) */}
        {card.layout === 'split-v' && (
          <div className="w-full h-full flex flex-col">
            {/* Top Frame: 35% Height */}
            <div className="w-full h-[35%] overflow-hidden relative border-b-2 border-white/40">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            {/* Bottom Frame: 65% Remaining Height with custom crop support */}
            <div className="w-full h-[65%] overflow-hidden relative">
              <img
                src={secondPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={secondStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
          </div>
        )}

        {/* Layout 3B: Double Image (50-50 Up & Down: 50% आधी ऊपर, 50% आधी नीचे) */}
        {card.layout === 'double' && (
          <div className="w-full h-full flex flex-col">
            {/* Top Frame: 50% Height */}
            <div className="w-full h-[50%] overflow-hidden relative border-b-2 border-white/40">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            {/* Bottom Frame: 50% Height */}
            <div className="w-full h-[50%] overflow-hidden relative">
              <img
                src={secondPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={secondStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
          </div>
        )}

        {/* Layout 3C: Double Image (50-50 Left & Right: साइड-बाई-साइड) */}
        {(card.layout === 'double-h' || card.layout === 'split-h') && (
          <div className="w-full h-full grid grid-cols-2 gap-0.5 bg-black">
            <div className="w-full h-full overflow-hidden relative bg-black">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            <div className="w-full h-full overflow-hidden relative bg-black">
              {secondPhotoSrc ? (
                <img
                  src={secondPhotoSrc}
                  alt=""
                  className="w-full h-full object-cover transition-all duration-150"
                  style={secondStyle}
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              ) : (
                <div className="w-full h-full bg-black flex items-center justify-center text-slate-700 text-xs">फोटो 2</div>
              )}
            </div>
          </div>
        )}

        {/* Layout 4A: Three Image (2 फोटो ऊपर, 1 चौड़ी फोटो नीचे) */}
        {card.layout === 'grid-3' && (
          <div className="w-full h-full flex flex-col gap-0.5 bg-black">
            <div className="w-full h-[52%] grid grid-cols-2 gap-0.5 bg-black">
              <div className="w-full h-full overflow-hidden relative bg-black">
                <img
                  src={mainPhotoSrc}
                  alt=""
                  className="w-full h-full object-cover transition-all duration-150"
                  style={mainStyle}
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              </div>
              <div className="w-full h-full overflow-hidden relative bg-black">
                {secondPhotoSrc ? (
                  <img
                    src={secondPhotoSrc}
                    alt=""
                    className="w-full h-full object-cover transition-all duration-150"
                    style={secondStyle}
                    crossOrigin="anonymous"
                    onError={handleImgError}
                  />
                ) : (
                  <div className="w-full h-full bg-black flex items-center justify-center text-slate-700 text-xs">फोटो 2</div>
                )}
              </div>
            </div>
            <div className="w-full h-[48%] overflow-hidden relative bg-black">
              {thirdPhotoSrc ? (
                <img
                  src={thirdPhotoSrc}
                  alt=""
                  className="w-full h-full object-cover transition-all duration-150"
                  style={thirdStyle}
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              ) : (
                <div className="w-full h-full bg-black flex items-center justify-center text-slate-700 text-xs">फोटो 3</div>
              )}
            </div>
          </div>
        )}

        {/* Layout 4B: Three Image (1 चौड़ी फोटो ऊपर, 2 फोटो नीचे) */}
        {card.layout === 'grid-3-bottom' && (
          <div className="w-full h-full flex flex-col gap-0.5 bg-black">
            <div className="w-full h-[48%] overflow-hidden relative bg-black">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            <div className="w-full h-[52%] grid grid-cols-2 gap-0.5 bg-black">
              <div className="w-full h-full overflow-hidden relative bg-black">
                {secondPhotoSrc ? (
                  <img
                    src={secondPhotoSrc}
                    alt=""
                    className="w-full h-full object-cover transition-all duration-150"
                    style={secondStyle}
                    crossOrigin="anonymous"
                    onError={handleImgError}
                  />
                ) : (
                  <div className="w-full h-full bg-black flex items-center justify-center text-slate-700 text-xs">फोटो 2</div>
                )}
              </div>
              <div className="w-full h-full overflow-hidden relative bg-black">
                {thirdPhotoSrc ? (
                  <img
                    src={thirdPhotoSrc}
                    alt=""
                    className="w-full h-full object-cover transition-all duration-150"
                    style={thirdStyle}
                    crossOrigin="anonymous"
                    onError={handleImgError}
                  />
                ) : (
                  <div className="w-full h-full bg-black flex items-center justify-center text-slate-700 text-xs">फोटो 3</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Layout 4C: Four Image (4 फोटो: 2 ऊपर, 2 नीचे - 2x2 Grid) */}
        {card.layout === 'grid-4' && (
          <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5">
            {/* Top Left */}
            <div className="w-full h-full overflow-hidden relative">
              <img
                src={mainPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={mainStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            {/* Top Right */}
            <div className="w-full h-full overflow-hidden relative">
              <img
                src={secondPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={secondStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            {/* Bottom Left */}
            <div className="w-full h-full overflow-hidden relative">
              <img
                src={thirdPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={thirdStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
            {/* Bottom Right */}
            <div className="w-full h-full overflow-hidden relative">
              <img
                src={fourthPhotoSrc}
                alt=""
                className="w-full h-full object-cover transition-all duration-150"
                style={fourthStyle}
                crossOrigin="anonymous"
                onError={handleImgError}
              />
            </div>
          </div>
        )}
          </>
        ) : (
          /* Neutral Blank Photo Area (Single clean state) */
          <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center select-none bg-gradient-to-br from-slate-900/80 via-slate-950/75 to-indigo-950/60 backdrop-blur-md overflow-hidden">
            <div className="absolute inset-0 pointer-events-none opacity-35 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.16),transparent_60%),radial-gradient(circle_at_75%_70%,rgba(239,68,68,0.22),transparent_55%)] blur-xl" />
            <div className="relative z-10 w-14 h-14 rounded-full bg-slate-900/85 border border-slate-600/60 flex items-center justify-center mb-3 shadow-lg">
              <Camera className="w-7 h-7 text-slate-200 stroke-[1.75]" />
            </div>
            <span className="relative z-10 text-sm sm:text-base font-bold text-white font-['Noto_Sans_Devanagari'] drop-shadow-md">
              फ़ोटो लगाने के लिए स्टेप 4 पर जाएं
            </span>
            <span className="relative z-10 text-[11px] text-slate-300 font-['Noto_Sans_Devanagari'] mt-1 drop-shadow-sm">
              (यहाँ आपकी चयनित फ़ोटो प्रदर्शित होगी)
            </span>
          </div>
        )}

        {/* Circle Photo Overlay (1 Photo + 1 Circle Overlay Photo) */}
        {((card.layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.photoLayoutMode === 'single_circle' || card.showCirclePhoto === true) && card.layout !== 'single' && card.photoLayoutMode !== 'single') && (
          <div
            className="absolute z-15 pointer-events-none"
            style={{
              left: `${card.insetPosition?.x ?? 72}%`,
              top: `${card.insetPosition?.y ?? 28}%`,
              width: `${card.circlePhotoScale || 28}%`,
              aspectRatio: '1/1',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="w-full h-full rounded-full border-[3px] sm:border-[4px] border-white shadow-2xl overflow-hidden bg-neutral-900 relative">
              {(card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto) ? (
                <img
                  src={card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto}
                  alt="Circle Inset"
                  className="w-full h-full object-cover transition-all duration-150"
                  style={insetCircleStyle}
                  crossOrigin="anonymous"
                  onError={handleImgError}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/90 text-white/70 p-2 text-center text-[10px]">
                  <span>सर्कल फोटो</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Optional user-controlled dark overlay */}
        {card.darkOverlayOpacity > 0 && (
          <div
            className="absolute inset-0 bg-black pointer-events-none"
            style={{ opacity: card.darkOverlayOpacity }}
          />
        )}

        {/* Universal subtle watermark across photo area */}
        {(card.showTextWatermark === true || card.showSuperBreakingWatermark === true) && (
          <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden flex flex-col justify-around select-none">
            <div className="w-[200%] -ml-[50%] flex flex-col gap-8 sm:gap-11 -rotate-20">
              {[...Array(6)].map((_, rIdx) => (
                <div key={rIdx} className="flex whitespace-nowrap gap-12 sm:gap-16 shrink-0 font-black tracking-widest">
                  {[...Array(8)].map((_, cIdx) => (
                    card.watermarkType === 'image' && card.watermarkImage ? (
                      <img
                        key={cIdx}
                        src={card.watermarkImage}
                        alt=""
                        className="object-contain"
                        style={{
                          width: `${Math.round((card.watermarkScale || 90) * 0.45)}px`,
                          opacity: card.textWatermarkOpacity ?? card.watermarkOpacity ?? 0.15,
                        }}
                      />
                    ) : (
                      <span
                        key={cIdx}
                        className="flex items-center gap-1.5 shrink-0 uppercase"
                        style={{
                          fontFamily: 'Arial, Helvetica, sans-serif',
                          fontWeight: 900,
                          color:
                            (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'black'
                              ? `rgba(0, 0, 0, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`
                              : (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'red'
                              ? `rgba(220, 38, 38, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`
                              : `rgba(255, 255, 255, ${card.textWatermarkOpacity ?? card.watermarkOpacity ?? card.breakingWatermarkOpacity ?? 0.15})`,
                          textShadow:
                            (card.textWatermarkColor || card.watermarkColor || card.breakingWatermarkColor) === 'black'
                              ? '0 1px 2px rgba(255,255,255,0.15)'
                              : '0 1px 2px rgba(0,0,0,0.45)',
                          fontSize: '15px',
                        }}
                      >
                        {card.textWatermarkContent || card.channelNameEn || card.watermarkText || card.breakingWatermarkText || (shouldShowAppWatermark() ? 'AI NEWS MAKER APP' : 'BREAKING NEWS WALA')}
                      </span>
                    )
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      ) : null}

      {/* 2. THEME HEADER JACKET - Set to topmost layer z-40 so it stays above all borders and photo */}
      <div className="relative z-40">
        {card.frameDesign === 'jacket-investigation' ? (
          <div className="bg-gradient-to-r from-neutral-950 via-neutral-900 to-amber-950 text-white px-4 py-2 flex items-center justify-between shadow-xl border-b-2 border-yellow-500">
            <div className="flex items-center gap-2">
              <span className="bg-amber-500 text-neutral-950 text-xs font-black px-2 py-0.5 rounded shadow">
                🔍 विशेष पड़ताल
              </span>
              <span className="text-xs sm:text-sm font-black tracking-wide">
                {card.investigationCaseNumber || 'INVESTIGATION REPORT'}
              </span>
            </div>
            <span className="text-[10px] font-bold text-amber-400 font-mono tracking-wider">
              EXCLUSIVE
            </span>
          </div>
        ) : card.showMasterBranding === false ? (
          getActiveHeaderPng(card) ? (
            <HeaderGraphic customHeaderPng={getActiveHeaderPng(card)} />
          ) : null
        ) : getActiveHeaderPng(card) ? (
          <HeaderGraphic customHeaderPng={getActiveHeaderPng(card)} />
        ) : (Boolean(currentDynamicFrame) || Boolean(card.customDynamicFrame) || card.frameDesign === 'graphic_001' || card.frameDesign === 'graphic_002' || card.frameDesign === 'graphic_003' || card.frameDesign === 'graphic_004' || isBasicNewsTheme(card.frameDesign) || !card.frameDesign || card.frameDesign === 'jacket-default' || (card.frameDesign && card.frameDesign.startsWith('df_')) || card.frameDesign === 'classic_breaking' || Boolean(card.channelLogoUrl || card.channelLogoPngUrl)) ? (
          /* Dynamic frames, canonical graphic templates, and frames with channel logos have their own dedicated header and logo elements */
          null
        ) : card.frameDesign === 'custom-png' ? (
          !card.hideDefaultHeaderInCustomFrame && (
            <HeaderGraphic
              customHeaderPng={getActiveHeaderPng(card)}
              brandTagline={card.brandTagline}
              brandName={card.brandName}
              customLogoUrl={card.customLogoUrl}
              logoScale={card.logoScale ?? 1.0}
            />
          )
        ) : (
          /* jacket-original, jacket-breaking-red, jacket-quote & jacket-text-breaking use the brand header */
          <HeaderGraphic
            customHeaderPng={getActiveHeaderPng(card)}
            brandTagline={card.brandTagline}
            brandName={card.brandName}
            customLogoUrl={card.customLogoUrl}
            logoScale={card.logoScale ?? 1.0}
          />
        )}
      </div>

      {/* Optional Full Frame Overlay PNG - active when customFrameOverlayPng is present and not dynamic frame */}
      {!df && card.customFrameOverlayPng && (
        <img
          key={`custom-overlay-${card.customFrameOverlayPng}`}
          src={getProxiedImageUrl(card.customFrameOverlayPng)}
          alt="Frame Overlay"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none z-25"
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 1) {
              setFrameAssetStatus('ready');
              onFrameLoadStatusChange?.('ready');
            } else {
              setFrameAssetStatus('error');
              onFrameLoadStatusChange?.('error');
            }
          }}
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src.includes('/api/proxy-image') && card.customFrameOverlayPng) {
              target.src = card.customFrameOverlayPng;
              return;
            }
            setFrameAssetStatus('error');
            onFrameLoadStatusChange?.('error');
          }}
        />
      )}

      {/* 2B. PHOTO DISCLAIMER Watermark (AI GENERATED (प्रतीकात्मक फोटो)): Vertical along Left Wall, Rotated 90° - Topmost Visual Layer */}
      {!df && !card.frameDesign?.startsWith('df_') && !currentDynamicFrame?.watermarkConfig?.enabled && (card.photoDisclaimerType === 'ai' ||
        card.photoDisclaimerType === 'representative' ||
        (card.showAiGenerated && card.photoDisclaimerType !== 'none')) && (() => {
        const showBox = card.photoTagShowBox !== false;
        const boxBg = card.photoTagBoxColor || 'rgba(0,0,0,0.85)';
        const text = card.photoDisclaimerType === 'representative'
          ? (card.representativePhotoText || 'प्रतीकात्मक फोटो')
          : (card.aiGeneratedText || 'AI GENERATED');
        return (
          <div
            className="absolute left-2.5 sm:left-3.5 top-[44%] -translate-y-1/2 pointer-events-none z-50 flex items-center justify-center select-none"
            style={{ width: '24px', height: '140px' }}
          >
            <div
              className={`absolute whitespace-nowrap px-3 py-1 rounded shadow-md flex items-center justify-center text-center ${
                showBox ? 'border border-white/30' : ''
              }`}
              style={{
                transform: `rotate(${card.watermarkRotation ?? (card as any).watermarkRotation ?? 270}deg)`,
                transformOrigin: 'center center',
                backgroundColor: showBox ? boxBg : 'transparent',
              }}
            >
              <span className={`text-[8.5px] sm:text-[10px] font-black uppercase text-white inline-flex items-center justify-center text-center leading-none font-['Baloo_2',sans-serif] ${
                showBox ? 'drop-shadow' : 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
              }`}>
                {text}
              </span>
            </div>
          </div>
        );
      })()}

      {/* 2C. DATE STAMP: Vertical along Right Wall, Rotated 90° - Topmost Visual Layer (Standard frames only; Dynamic frames use their own date layer) */}
      {card.showDate !== false && !currentDynamicFrame && !card.customDynamicFrame && !card.frameDesign?.startsWith('df_') && card.frameDesign !== 'jacket-epaper' && (
        <div
          className="absolute right-3 sm:right-4 top-[22%] -translate-y-1/2 pointer-events-none z-50 flex items-center justify-center select-none"
          style={{ width: '32px', height: '180px' }}
        >
          <div
            className={`absolute whitespace-nowrap flex items-center justify-center ${
              card.dateShowBox !== false
                ? 'px-2 py-0.5 rounded-md border border-white/25 shadow-md backdrop-blur-[1px]'
                : ''
            }`}
            style={{
              transform: `rotate(${card.dateRotation ?? (card as any).dateRotation ?? 90}deg)`,
              transformOrigin: 'center center',
              backgroundColor: card.dateShowBox !== false
                ? (card.dateBoxColor || 'rgba(0, 0, 0, 0.85)')
                : 'transparent',
            }}
          >
            <span
              className="font-bold tracking-wider text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] font-['Baloo_2',sans-serif]"
              style={{
                fontSize: `${Math.max(10, Math.min(13, Math.round(20 * previewScale)))}px`,
              }}
            >
              {card.dateStr || getFormattedHindiDate()}
            </span>
          </div>
        </div>
      )}

      {/* 3. BOTTOM SECTION: DYNAMIC FRAME vs GRAPHIC 1 vs DEFAULT FRAME vs MORNING JACKET vs TEXT BREAKING vs SUPER BREAKING vs QUOTE vs STANDARD ORIGINAL */}
      {df ? (
        (() => {
          const isFrameSwapAllowed = Boolean(
            df.headerConfig?.allowLogoPositionSwitch || df.videoConfig?.allowLogoPositionSwitch
          );
          const { logoRect: effectiveLogoRect, locationRect: effectiveLocationRect } =
            resolveVideoLogoAndLocationRects(
              df.headerConfig?.logoRect,
              df.headerConfig?.locationRect,
              Boolean(card.swapLogoAndLocation && isFrameSwapAllowed)
            );
          return (
            <div className="absolute inset-0 z-20 pointer-events-none select-none">
              {/* Dynamic Logo */}
              {df.headerConfig?.showLogo && card.showMasterBranding !== false && (() => {
                const isTextBreakingLogo = Boolean(df.newsFrameCategory === 'text_breaking' || df.designCategory === 'Text Breaking' || card.newsType === 'text_breaking');
                const lRectX = isTextBreakingLogo ? (df.headerConfig.logoPosition === 'center' ? (df.headerConfig.logoRect?.x ?? 37) : 37) : (effectiveLogoRect?.x ?? df.headerConfig.logoRect?.x ?? 5);
                const lRectY = isTextBreakingLogo ? Math.min(effectiveLogoRect?.y ?? df.headerConfig.logoRect?.y ?? 4, 8) : (effectiveLogoRect?.y ?? df.headerConfig.logoRect?.y ?? 3.5);
                const lRectW = effectiveLogoRect?.width ?? df.headerConfig.logoRect?.width ?? (isTextBreakingLogo ? 26 : 22);
                const lRectH = effectiveLogoRect?.height ?? df.headerConfig.logoRect?.height ?? (isTextBreakingLogo ? 10 : 9);
                const justifyClass = isTextBreakingLogo ? 'justify-center' : (lRectX > 50 ? 'justify-end' : lRectX > 25 ? 'justify-center' : 'justify-start');
                const originStyle = isTextBreakingLogo ? 'top center' : (lRectX > 50 ? 'top right' : lRectX > 25 ? 'top center' : 'top left');
                return (
                <div
                  className={`absolute pointer-events-auto flex items-center ${justifyClass}`}
                  style={{
                    left: `${lRectX}%`,
                    top: `${lRectY}%`,
                    width: `${lRectW}%`,
                    height: `${lRectH}%`,
                    opacity: df.headerConfig.logoOpacity ?? 1,
                    transform: card.logoScale ? `scale(${(card.logoScale) / 1.25})` : undefined,
                    transformOrigin: originStyle,
                  }}
                >
                  <img
                    src={getProxiedImageUrl(
                      card.testLogoUrl ||
                      card.customLogoPngUrl ||
                      card.customLogoUrl ||
                      card.channelLogoPngUrl ||
                      card.channelLogoUrl ||
                      card.activeLogoUrl ||
                      getSavedChannelProfile()?.channelLogoPngUrl ||
                      (getSavedChannelProfile()?.channelLogoUrl?.endsWith('.gif') ? '' : getSavedChannelProfile()?.channelLogoUrl) ||
                      '/assets/breaking_news_wala_logo.png'
                    )}
                    alt="Channel Logo"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      const fallback = (card.channelNameEn?.includes('AI News Maker') || card.brandName?.includes('एआई न्यूज़'))
                        ? '/assets/ai_news_maker_logo.png'
                        : '/assets/breaking_news_wala_logo.png';
                      if (!target.src.includes(fallback)) {
                        target.src = fallback;
                      }
                    }}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                );
              })()}

              {/* Dynamic Location Badge */}
              {df.headerConfig?.showLocation !== false && card.showLocation !== false && (() => {
                const cleanLoc = formatCleanLocationText(card.location) || 'भोपाल';
                const badgeId = card.selectedLocationBadgeId || df.headerConfig?.locationBadgeAssetId || df.locationBadgeAssetId;
                const userSelectedBadge = card.selectedLocationBadgeId ? getAssetLibraryItemById(card.selectedLocationBadgeId) : undefined;
                const badgeItem = userSelectedBadge || (badgeId ? getAssetLibraryItemById(badgeId) : undefined);
                let badgeAsset = card.customLocationBadgeUrl || userSelectedBadge?.url || df.headerConfig?.manualLocationAsset || (df.headerConfig as any)?.locationBadgeAssetUrl;
                const isLegacyDotSvg = typeof badgeAsset === 'string' && badgeAsset.startsWith('data:image/svg+xml') && !/<path[^>]*d=['"][^'"]*C/i.test(badgeAsset);
                if (isLegacyDotSvg && badgeItem?.url) {
                  badgeAsset = badgeItem.url;
                }
                if ((!badgeAsset || isLegacyDotSvg) && badgeItem?.url) {
                  badgeAsset = badgeItem.url;
                }
                const fallbackBadgeItem = getAssetLibraryItemById('loc_style_classic_ribbon_pin') || getAssetLibraryItemById('loc_style_dual_tone_split');
                const effectiveBadgeAsset = (badgeAsset && !isLegacyDotSvg ? badgeAsset : fallbackBadgeItem?.url);
                const effectiveSliceConfig = badgeItem?.sliceConfig || fallbackBadgeItem?.sliceConfig || df.sliceConfig || df.headerConfig?.sliceConfig;
                const styleMode = df.headerConfig?.locationBadgeAssetId || df.locationBadgeAssetId || df.headerConfig?.locationStyle;
                const isDarkChip = styleMode === 'loc_style_compact_chip' || styleMode === 'compact_chip' || styleMode === 'box';
                const locBgColor = card.locationBgColor || df.headerConfig.locationBgColor || (isDarkChip ? '#18181B' : '#DC2626');
                const locColor = resolveLocationBadgeContrastColor(
                  badgeItem || fallbackBadgeItem,
                  locBgColor,
                  card.locationTextColor || df.headerConfig.locationTextColor
                );
                const locBorderRadius = df.headerConfig.locationStyle === 'box' ? '6px' : '9999px';

                const baseLocRect = effectiveLocationRect || df.headerConfig.locationRect;
                const widenedLocRect = baseLocRect
                  ? { ...baseLocRect, width: Math.max(baseLocRect.width || 24, 34) }
                  : { x: 6, y: 78, width: 38, height: 5 };
                const dynamicLoc = calculateDynamicLocationMetrics({
                  locationText: cleanLoc,
                  locationRect: widenedLocRect,
                  sliceConfig: effectiveSliceConfig,
                  typographyConfig: df.headerConfig.typographyConfig,
                  locationFontSize: card.locationFontSize ?? df.headerConfig.locationFontSize ?? 19,
                  badgeScale: card.locationBadgeScale ?? 86,
                  tightFit: true,
                  hasBadgeAsset: Boolean(effectiveBadgeAsset),
                });

                const xPct = effectiveLocationRect?.x ?? df.headerConfig?.locationRect?.x ?? 68;
                const yPct = effectiveLocationRect?.y ?? df.headerConfig?.locationRect?.y ?? 4;
                const isRightAnchored = xPct > 45;

                // Ensure toSafeSvgDataUrl(badgeAsset) is explicitly called for safe rendering
                const safeBadgeUrl = toSafeSvgDataUrl(effectiveBadgeAsset);

                return (
                  <DynamicLocationBadgePreview
                    cleanLoc={cleanLoc}
                    badgeAsset={safeBadgeUrl || effectiveBadgeAsset}
                    sliceConfig={effectiveSliceConfig}
                    locColor={locColor}
                    locBgColor={locBgColor}
                    fontFamily={card.locationFont || df.headerConfig.typographyConfig?.fontFamily || 'Baloo 2'}
                    fontSize={dynamicLoc.fontSize}
                    showIcon={df.headerConfig.locationShowIcon !== false}
                    styleMode={df.headerConfig.locationStyle}
                    previewScale={previewScale}
                    widthPct={dynamicLoc.widthPct}
                    heightPct={dynamicLoc.heightPct}
                    xPct={xPct}
                    yPct={yPct}
                    rotation={df.headerConfig.locationRotation}
                    isRightAnchored={isRightAnchored}
                    rectWidthPct={effectiveLocationRect?.width ?? df.headerConfig?.locationRect?.width ?? 24}
                    dynamicBw={dynamicLoc.dynamicBw}
                    bh={dynamicLoc.bh}
                    leftDestW={dynamicLoc.leftDestW}
                    rightDestW={dynamicLoc.rightDestW}
                  />
                );
              })()}

              {/* Dynamic Date Stamp (Always visible when showDate !== false with authentic Date Box/Badge support) */}
              {(df.headerConfig?.showDate || card.showDate !== false) && card.showDate !== false && (() => {
                const rot = card.dateRotation ?? df.headerConfig?.dateRotation ?? 0;
                const showDateBox = card.dateShowBox !== false && (Boolean(card.dateBoxColor) || Boolean(df.headerConfig?.dateBgColor) || df.headerConfig?.dateStampStyle !== 'only_text');
                const dateBg = showDateBox ? (card.dateBoxColor || df.headerConfig?.dateBgColor || 'rgba(0,0,0,0.75)') : undefined;
                const dateColor = df.headerConfig?.dateTextColor || '#CBD5E1';
                const dateAsset = (df.headerConfig as any)?.dateBoxAssetUrl || (card as any)?.customDateAssetUrl;

                return (
                  <div
                    className="absolute pointer-events-auto flex items-center justify-center text-center font-bold overflow-hidden"
                    style={{
                      left: `${df.headerConfig?.dateRect?.x ?? 5}%`,
                      top: `${df.headerConfig?.dateRect?.y ?? 18.5}%`,
                      width: `${df.headerConfig?.dateRect?.width ?? 34}%`,
                      height: `${df.headerConfig?.dateRect?.height ?? 3.5}%`,
                      transform: rot !== 0 ? `rotate(${rot}deg)` : undefined,
                      transformOrigin: 'center center',
                      color: dateColor,
                      backgroundColor: !dateAsset && dateBg ? dateBg : undefined,
                      borderRadius: df.headerConfig?.dateStampStyle === 'rounded_badge' ? '9999px' : '4px',
                      fontFamily: card.dateFont || card.locationFont || 'Baloo 2',
                      fontSize: `${Math.max(9, Math.round((df.headerConfig?.dateFontSize || 14) * previewScale))}px`,
                    }}
                  >
                    {dateAsset && (
                      <img src={dateAsset} alt="Date Box" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                    )}
                    <span className="truncate relative z-10 px-2 py-0.5 flex items-center justify-center leading-none text-center">
                      {card.dateStr || getFormattedHindiDate()}
                    </span>
                  </div>
                );
              })()}

              {/* Breaking News Ribbon (Strictly gated by df.ribbonConfig?.enabled so ribbons never leak across templates) */}
              {Boolean(df.ribbonConfig?.enabled && card.showBreakingRibbon !== false) && (() => {
                const isTextBreakingRibbon = Boolean(
                  df.newsFrameCategory === 'text_breaking' ||
                  df.designCategory === 'Text Breaking' ||
                  card.newsType === 'text_breaking'
                );
                const isSuvicharRibbon = Boolean(
                  df.newsFrameCategory === 'suvichar' ||
                  df.designCategory === 'Suvichar' ||
                  card.newsType === 'suvichar'
                );
                const baseRibbonY = df.ribbonConfig?.rect?.y ?? (isSuvicharRibbon ? 18 : 60);
                const ribbonH = df.ribbonConfig?.rect?.height ?? 8;
                let effectiveRibbonY = baseRibbonY;
                if (isTextBreakingRibbon) {
                  const calloutRawY = df.fullStoryCalloutConfig?.rect?.y ?? 85;
                  const isCalloutActive = Boolean(
                    ((df.fullStoryCalloutConfig?.enabled || Boolean(card.customCalloutAssetUrl)) &&
                      df.fullStoryCalloutConfig?.calloutVisibilityPolicy !== 'disabled' &&
                      card.showCallout !== false)
                  );
                  const safeBottom = isCalloutActive ? Math.min(82, calloutRawY - 1.5) : 82;
                  const hlFont = card.headlineFontSize || df.typographyConfig?.primaryFontSize || 48;
                  const subFont = card.subHeadlineFontSize || Math.round(hlFont * 0.50);
                  const hasSub = card.textBreakingMode !== 'headline_only';
                  const estLines = Math.max(1, canonicalLayout.lines?.length || 2);
                  const estHlPct = ((estLines * hlFont * 1.25) / 1350) * 100;
                  const estSubPct = hasSub ? ((2.2 * subFont * 1.25) / 1350) * 100 + 2 : 0;
                  effectiveRibbonY = Math.max(14.5, Math.min(baseRibbonY, safeBottom - (estHlPct + estSubPct) - ribbonH - 2.2));
                }
                return (
                <div
                  className="absolute pointer-events-auto"
                  style={{
                    left: `${df.ribbonConfig?.rect?.x ?? 15}%`,
                    top: `${effectiveRibbonY}%`,
                    width: `${df.ribbonConfig?.rect?.width ?? 70}%`,
                    height: `${ribbonH}%`,
                    transform: `rotate(${df.ribbonConfig?.rotation || 0}deg)`,
                  }}
                >
                  <img
                    src={card.customBreakingRibbonPng || df.ribbonConfig?.customRibbonUrl || '/assets/breaking_news_ribbon.svg'}
                    alt="Ribbon"
                    className="w-full h-full object-contain"
                  />
                </div>
                );
              })()}

              {/* Watermark (Part 10 & 12: Dynamic User Mode Sync, Position, Rotation, Center-Pivot parity) */}
              {df.watermarkConfig?.enabled && (() => {
                const isWatermarkOff = card.photoDisclaimerType === 'none' || (card.showAiGenerated === false && card.photoDisclaimerType !== 'representative' && card.photoDisclaimerType !== 'ai');
                if (isWatermarkOff) return null;

                const rot = card.watermarkRotation ?? df.watermarkConfig.rotation ?? (df.watermarkConfig.position === 'right_edge' ? 270 : 0);
                const pos = df.watermarkConfig.position || 'right_edge';
                let posStyle: React.CSSProperties = { right: '12px', top: '35%' };
                let baseTranslate = 'translateY(-50%)';

                if (pos === 'left_edge') {
                  posStyle = { left: '12px', top: '35%' };
                  baseTranslate = 'translateY(-50%)';
                } else if (pos === 'top') {
                  posStyle = { top: '16px', left: '50%' };
                  baseTranslate = 'translateX(-50%)';
                } else if (pos === 'bottom') {
                  posStyle = { bottom: '16px', left: '50%' };
                  baseTranslate = 'translateX(-50%)';
                } else if (pos === 'center') {
                  posStyle = { top: '50%', left: '50%' };
                  baseTranslate = 'translate(-50%, -50%)';
                } else if (df.watermarkConfig.rect?.x !== undefined) {
                  const wRect = df.watermarkConfig.rect;
                  posStyle = {
                    left: `${wRect.x + (wRect.width || 10) / 2}%`,
                    top: `${wRect.y + (wRect.height || 4) / 2}%`,
                    width: `${wRect.width || 10}%`,
                    height: `${wRect.height || 4}%`,
                  };
                  baseTranslate = 'translate(-50%, -50%)';
                }

                const transform = baseTranslate ? `${baseTranslate} rotate(${rot}deg)` : `rotate(${rot}deg)`;
                const wmText = card.photoDisclaimerType === 'representative'
                  ? (card.representativePhotoText || 'प्रतीकात्मक फोटो')
                  : (card.aiGeneratedText || df.watermarkConfig.customText || df.watermarkConfig.label || 'AI GENERATED');

                return (
                  <div
                    className="absolute pointer-events-auto flex items-center justify-center font-bold z-30 select-none"
                    style={{
                      ...posStyle,
                      transform,
                      transformOrigin: 'center center',
                      opacity: df.watermarkConfig.opacity ?? 0.85,
                    }}
                  >
                    {df.watermarkConfig.type === 'image' && df.watermarkConfig.imageUrl ? (
                      <img
                        src={df.watermarkConfig.imageUrl}
                        alt="Watermark"
                        className="max-h-8 max-w-20 object-contain"
                      />
                    ) : (
                      <span
                        className="px-2.5 py-1 rounded text-center whitespace-nowrap flex items-center justify-center leading-none font-bold"
                        style={{
                          backgroundColor: card.photoTagShowBox !== false
                            ? (card.photoTagBoxColor || (df.watermarkConfig.watermarkStyle === 'box' || df.watermarkConfig.watermarkStyle === 'boxed' ? df.watermarkConfig.bgColor : 'rgba(0,0,0,0.85)'))
                            : 'transparent',
                          color: card.photoTagTextColor || df.watermarkConfig.textColor || '#FFFFFF',
                          fontFamily: card.photoTagFont || 'Baloo 2',
                          fontSize: `${Math.max(8, Math.round((df.watermarkConfig.fontSize || 14) * previewScale))}px`,
                          textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.7)',
                          borderRadius: card.photoTagShowBox !== false ? '4px' : undefined,
                          lineHeight: 1,
                        }}
                      >
                        {wmText}
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* Full Story Callout (Disabled on Suvichar — Suvichar uses Ribbon instead) */}
              {(() => {
                const isSuvicharCalloutCtx = Boolean(
                  df.newsFrameCategory === 'suvichar' ||
                  df.designCategory === 'Suvichar' ||
                  card.newsType === 'suvichar'
                );
                if (isSuvicharCalloutCtx) return false;
                return Boolean(
                  df.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'forced_on' ||
                  (df.fullStoryCalloutConfig?.enabled !== false &&
                    (df.fullStoryCalloutConfig?.enabled || Boolean(card.customCalloutAssetUrl)) &&
                    df.fullStoryCalloutConfig?.calloutVisibilityPolicy !== 'disabled' &&
                    card.showCallout !== false)
                );
              })() && (
                (() => {
                  const multiCalloutUrls = (df.fullStoryCalloutConfig?.selectedCalloutUrls || []).filter(Boolean);
                  let calloutUrl = card.customCalloutAssetUrl || df.calloutAssetUrl || df.fullStoryCalloutConfig?.manualCalloutAsset || multiCalloutUrls[0];
                  if (!calloutUrl) {
                    const calloutId = card.selectedCalloutId || df.fullStoryCalloutConfig?.calloutAssetId || df.calloutAssetId;
                    if (calloutId) {
                      const item = getAssetLibraryItemById(calloutId);
                      if (item && item.url) calloutUrl = item.url;
                    }
                  }
                  // Priority 2: Master Admin global default Callout Library item
                  if (!calloutUrl && (df.fullStoryCalloutConfig?.enabled || df.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'forced_on')) {
                    const defaultItem = getAssetLibraryItemById('callout_bully_forward_story') || getDefaultAssetLibrariesFallback('callout_png')[0];
                    if (defaultItem && defaultItem.url) calloutUrl = defaultItem.url;
                  }
                  const effectiveCalloutText = (card.calloutTag && card.calloutTag.trim()) || (df.fullStoryCalloutConfig.text && df.fullStoryCalloutConfig.text.trim()) || '';
                  if (!calloutUrl && multiCalloutUrls.length === 0 && !effectiveCalloutText) return null;

                  const calloutRawY = df.fullStoryCalloutConfig?.rect?.y ?? 85;
                  const calloutRawH = Math.min(df.fullStoryCalloutConfig?.rect?.height ?? 3.5, 4.2);
                  const footerH = df.footerConfig?.rect?.height ?? 8;
                  const maxBottomY = 100 - footerH - 0.5;
                  const calloutY = Math.min(calloutRawY, maxBottomY - calloutRawH);
                  const isImageMode = Boolean((calloutUrl || multiCalloutUrls.length > 0) && !calloutImgError && df.fullStoryCalloutConfig?.calloutAssetMode !== 'styled_box');
                  const displayUrls = multiCalloutUrls.length > 0 ? multiCalloutUrls : (calloutUrl ? [calloutUrl] : []);

                  return (
                    <div
                      className="absolute pointer-events-auto flex items-center justify-center gap-1.5 flex-wrap select-none"
                      style={{
                        left: `${df.fullStoryCalloutConfig?.rect?.x ?? 10}%`,
                        top: `${calloutY}%`,
                        minWidth: `${df.fullStoryCalloutConfig?.rect?.width ?? 48}%`,
                        maxWidth: '92%',
                        width: isImageMode ? `${df.fullStoryCalloutConfig?.rect?.width ?? 80}%` : 'auto',
                        height: `${calloutRawH}%`,
                        transform: `rotate(${df.fullStoryCalloutConfig?.rotation || 0}deg) scale(${card.calloutScale ?? 0.82})`,
                        transformOrigin: 'center center',
                      }}
                    >
                      {isImageMode ? (
                        displayUrls.map((cUrl, cIdx) => (
                          <img
                            key={`${cUrl}-${cIdx}`}
                            src={toSafeSvgDataUrl(cUrl) || cUrl}
                            alt={`Callout ${cIdx + 1}`}
                            className="h-full max-w-full object-contain"
                            onError={() => setCalloutImgError(true)}
                          />
                        ))
                      ) : (
                        <div
                          className="font-bold px-4 py-1 sm:px-5 sm:py-1.5 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] flex items-center justify-center text-center gap-2 whitespace-nowrap select-none"
                          style={{
                            color: df.fullStoryCalloutConfig?.textColor || '#FFFFFF',
                            backgroundColor: df.fullStoryCalloutConfig?.bgColor || '#DC2626',
                            border: `${df.fullStoryCalloutConfig?.borderWidth ?? 1.5}px solid ${df.fullStoryCalloutConfig?.borderColor || '#FACC15'}`,
                            fontSize: `${Math.max(12, Math.round((df.fullStoryCalloutConfig?.fontSize || 22) * previewScale))}px`,
                            letterSpacing: '0.02em',
                          }}
                        >
                          {df.fullStoryCalloutConfig?.showIcon !== false && <span className="text-sm sm:text-base leading-none">📢</span>}
                          <span className="drop-shadow-xs">{effectiveCalloutText || 'पूरी खबर डिस्क्रिप्शन में पढ़ें'}</span>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}

              {/* Optional POWERED BY Element */}
              {df.poweredByConfig?.enabled && (
                <div
                  className="absolute pointer-events-auto px-2 py-0.5 rounded shadow-sm text-center font-bold truncate"
                  style={{
                    left: `${df.poweredByConfig.rect?.x ?? 55}%`,
                    top: `${df.poweredByConfig.rect?.y ?? 92}%`,
                    width: `${df.poweredByConfig.rect?.width ?? 42}%`,
                    height: `${df.poweredByConfig.rect?.height ?? 3.5}%`,
                    backgroundColor: df.poweredByConfig.bgColor || 'rgba(15, 23, 42, 0.85)',
                    color: df.poweredByConfig.textColor || '#FFFFFF',
                    borderColor: df.poweredByConfig.borderColor || '#3B82F6',
                    borderWidth: `${df.poweredByConfig.borderWidth ?? 1}px`,
                    opacity: df.poweredByConfig.opacity ?? 0.85,
                    transform: `rotate(${df.poweredByConfig.rotation || 0}deg)`,
                    fontSize: `${Math.max(8, Math.round((df.poweredByConfig.fontSize || 14) * previewScale))}px`,
                  }}
                >
                  {df.poweredByConfig.text || 'POWERED BY AINEWSMAKER.ONLINE'}
                </div>
              )}

              {/* Headline */}
              {(() => {
                const textSlots = df.textSlots && df.textSlots.length > 0 ? df.textSlots : [{ rect: { x: 7, y: 63, width: 86, height: 27 }, alignment: 'center', textColor: '#FFFFFF' }];
                const slot0 = textSlots[0];
                const hlBoxStyle = card.headlineBoxStyle || 'clean';
                const hbBg = hlBoxStyle === 'light'
                  ? 'rgba(255, 255, 255, 0.85)'
                  : hlBoxStyle === 'dark'
                  ? 'rgba(15, 23, 42, 0.78)'
                  : (slot0?.backgroundColor && slot0.backgroundColor !== 'transparent' ? slot0.backgroundColor : 'transparent');
                const hbOpacity = slot0?.backgroundOpacity !== undefined ? slot0.backgroundOpacity : 1;
                const hbBorderWidth = (slot0?.borderWidth || 0) * previewScale;
                const hbBorderColor = slot0?.borderColor || '#FACC15';
                const hbBorderRadius = hlBoxStyle !== 'clean' ? Math.max(8 * previewScale, (slot0?.borderRadius || 0) * previewScale) : (slot0?.borderRadius || 0) * previewScale;
                const hbPadding = hlBoxStyle !== 'clean' ? Math.max(8 * previewScale, (slot0?.padding || 0) * previewScale) : (slot0?.padding || 0) * previewScale;

                // Ensure headline height stops cleanly above callout strip to prevent clipping
                const isCalloutActive = Boolean(
                  df.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'forced_on' ||
                  ((df.fullStoryCalloutConfig?.enabled || Boolean(card.customCalloutAssetUrl)) &&
                    df.fullStoryCalloutConfig?.calloutVisibilityPolicy !== 'disabled' &&
                    card.showCallout !== false)
                );
                const isPackageFrameHeader = Boolean(
                  df.newsFrameCategory === 'package_frame' ||
                  df.designCategory === 'Package Frames' ||
                  df.designCategory === 'Package Frame' ||
                  card.newsType === 'package_frame'
                );
                const isTextBreakingSub = Boolean(
                  df.newsFrameCategory === 'text_breaking' ||
                  df.designCategory === 'Text Breaking' ||
                  card.newsType === 'text_breaking'
                );
                const isSuvicharHeader = Boolean(
                  df.newsFrameCategory === 'suvichar' ||
                  df.designCategory === 'Suvichar' ||
                  card.newsType === 'suvichar'
                );
                const effectiveSubheadlineRect = df.statementOptions?.subheadlineRect || df.layers?.find((l) => l.id === 'layer_subheadline' && l.visible !== false)?.rect;
                const frameHasSubheadline = Boolean(
                  effectiveSubheadlineRect ||
                  df.layers?.some((l) => l.id === 'layer_subheadline' && l.visible !== false)
                );
                const calloutRawY = df.fullStoryCalloutConfig?.rect?.y ?? 85;
                const rawSlotY = slot0?.rect?.y ?? 63;
                const ribbonEnabledTB = Boolean(isTextBreakingSub && df.ribbonConfig?.enabled && card.showBreakingRibbon !== false);
                const baseRibbonY = df.ribbonConfig?.rect?.y ?? 17;
                const ribbonH = df.ribbonConfig?.rect?.height ?? 6.5;
                const safeBottomTB = isCalloutActive ? Math.min(82, calloutRawY - 1.5) : 82;
                const hlFontTB = card.headlineFontSize || df.typographyConfig?.primaryFontSize || 48;
                const subFontTB = card.subHeadlineFontSize || Math.round(hlFontTB * 0.50);
                const hasSubTB = isTextBreakingSub && card.textBreakingMode !== 'headline_only';
                const estLinesTB = Math.max(1, canonicalLayout.lines?.length || 2);
                const estHlPctTB = ((estLinesTB * hlFontTB * 1.25) / 1350) * 100;
                const estSubPctTB = hasSubTB ? ((2.2 * subFontTB * 1.25) / 1350) * 100 + 2 : 0;
                const totalTextPctTB = estHlPctTB + estSubPctTB;
                const effectiveRibbonYTB = ribbonEnabledTB
                  ? Math.max(14.5, Math.min(baseRibbonY, safeBottomTB - totalTextPctTB - ribbonH - 2.2))
                  : baseRibbonY;
                const ribbonBottomPct = ribbonEnabledTB ? (effectiveRibbonYTB + ribbonH + 2.0) : 0;
                const slotY = Math.max(rawSlotY, ribbonBottomPct);
                const rawSlotH = slot0?.rect?.height ?? 27;
                const effectiveSlotH = isTextBreakingSub
                  ? Math.max(18, safeBottomTB - slotY)
                  : ((isCalloutActive && calloutRawY > slotY)
                    ? Math.min(rawSlotH, calloutRawY - slotY - 1.2)
                    : rawSlotH);
                const tbOverflowScale = (isTextBreakingSub && totalTextPctTB > effectiveSlotH)
                  ? Math.max(0.62, effectiveSlotH / totalTextPctTB)
                  : 1;
                const defaultSuvicharLightFallback = isSuvicharHeader && !card.statementBackgroundImageUrl && !card.statementBackgroundColor && (!df.statementOptions?.solidBackgroundHex || df.statementOptions.solidBackgroundHex.toLowerCase() === '#c81e1e');
                const pkgBgHex = (
                  card.statementBackgroundColor ||
                  (!card.statementBackgroundImageUrl && isPackageFrameHeader ? '#7F1D1D' : (!card.statementBackgroundImageUrl ? (defaultSuvicharLightFallback ? '#FFF8EB' : df.primaryBackgroundHex) : '')) ||
                  ''
                ).toLowerCase();
                const bgImgHint = `${card.statementBackgroundImageUrl || ''}`.toLowerCase();
                const matchedBgLibItem = card.statementBackgroundImageUrl
                  ? getDefaultAssetLibrariesFallback('suvichar_background').find((it) => it.url === card.statementBackgroundImageUrl)
                  : undefined;
                const isLightPkgBg = Boolean(
                  defaultSuvicharLightFallback ||
                  (pkgBgHex && (
                    pkgBgHex === '#ffffff' ||
                    pkgBgHex === '#f1f5f9' ||
                    pkgBgHex === '#f4ece1' ||
                    pkgBgHex === '#fff8eb' ||
                    pkgBgHex === '#fef3c7' ||
                    getHexLuminance(pkgBgHex) > 0.55
                  )) ||
                  (matchedBgLibItem as any)?.bgTheme === 'light' ||
                  matchedBgLibItem?.theme === 'light' ||
                  /light|white|cream|mint|silver|ivory|beige|pastel|सफेद|क्रीम|हल्का/.test(bgImgHint)
                );
                const isDarkPkgBg = !isLightPkgBg && (
                  Boolean(card.statementBackgroundImageUrl) ||
                  Boolean(card.statementBackgroundColor) ||
                  isPackageFrameHeader ||
                  getHexLuminance(df.primaryBackgroundHex || '#0B1329') <= 0.55
                );
                const isDefaultDarkPkg = !card.statementBackgroundImageUrl && !card.statementBackgroundColor && isPackageFrameHeader;
                let resolvedHlColor = card.headlineTextColor || (hlBoxStyle === 'light' ? '#0F172A' : hlBoxStyle === 'dark' ? '#FFFFFF' : (isLightPkgBg ? '#0F172A' : (isDarkPkgBg ? '#FFFFFF' : (slot0?.textColor || card.textColor || '#FFFFFF'))));
                if (!card.headlineTextColor) {
                  if ((hlBoxStyle === 'dark' || (hlBoxStyle === 'clean' && isDarkPkgBg)) && getHexLuminance(resolvedHlColor) < 0.25) {
                    resolvedHlColor = '#FFFFFF';
                  } else if ((hlBoxStyle === 'light' || (hlBoxStyle === 'clean' && isLightPkgBg)) && getHexLuminance(resolvedHlColor) > 0.55) {
                    resolvedHlColor = '#0F172A';
                  }
                }
                const resolvedHlHighlight = card.highlightColor || ((hlBoxStyle === 'light' || isLightPkgBg) ? '#DC2626' : (isDarkPkgBg ? '#FFE600' : undefined));
                const defaultTbSubPlaceholder = (isTextBreakingSub && card.textBreakingMode !== 'headline_only' && !(card.subHeadline || df.statementOptions?.subheadlineText || '').trim())
                  ? 'कृपया स्टेप 3 (सब-हेडलाइन) में जाकर अपनी मुख्य खबर का उपशीर्षक दर्ज करें'
                  : '';
                const effectiveSubText = (card.subHeadline || (isSuvicharHeader ? card.morningThoughtQuote : '') || df.statementOptions?.subheadlineText || defaultTbSubPlaceholder).trim();

                const effectiveHeadlineAlign = (card as any).headlineAlignment || (isPackageFrameHeader ? 'center' : (slot0?.alignment as any)) || 'center';
                return (
                  <div
                    className={`absolute pointer-events-auto flex flex-col items-center overflow-visible z-15 ${effectiveHeadlineAlign === 'left' ? 'justify-center text-left' : effectiveHeadlineAlign === 'right' ? 'justify-center text-right' : 'justify-center text-center'}`}
                    style={{
                      left: `${slot0?.rect?.x ?? 5}%`,
                      top: `${slotY}%`,
                      width: `${slot0?.rect?.width ?? 90}%`,
                      height: `${effectiveSlotH}%`,
                      backgroundColor: hbBg,
                      opacity: hbOpacity,
                      border: hbBorderWidth > 0 ? `${hbBorderWidth}px solid ${hbBorderColor}` : undefined,
                      borderRadius: hbBorderRadius > 0 ? `${hbBorderRadius}px` : undefined,
                      padding: hbPadding > 0 ? `${hbPadding}px` : undefined,
                    }}
                  >
                    <h1
                      className={`font-black leading-snug w-full overflow-visible pb-0.5 ${card.headlineShadowEnabled === false ? '' : 'drop-shadow-md'}`}
                      style={{
                        color: resolvedHlColor,
                        fontFamily: `"${card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || slot0?.fontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                        fontSize: `${Math.max(7, Math.round(effectivePreviewFontSize * tbOverflowScale))}px`,
                        textAlign: effectiveHeadlineAlign,
                        textShadow: card.headlineShadowEnabled === false ? 'none' : '0 2px 6px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.95)',
                        WebkitTextStroke: card.headlineOutlineEnabled ? '1.3px rgba(0, 0, 0, 0.95)' : undefined,
                        paintOrder: card.headlineOutlineEnabled ? 'stroke fill' : undefined,
                      }}
                    >
                      {renderFormattedHeadline(resolvedHlColor, resolvedHlHighlight)}
                    </h1>
                    {((isPackageFrameHeader && frameHasSubheadline) || isTextBreakingSub || isSuvicharHeader) && !effectiveSubheadlineRect && effectiveSubText && (card.textBreakingMode !== 'headline_only' || !isTextBreakingSub) && (
                      <p
                        className={`font-bold leading-snug w-full mt-2 px-2 overflow-visible ${isTextBreakingSub ? '' : 'line-clamp-2'}`}
                        style={{
                          textAlign: card.subHeadlineAlignment || card.headlineAlignment || 'center',
                          fontSize: `${Math.max(10, Math.round((card.subHeadlineFontSize ? card.subHeadlineFontSize * previewScale : effectivePreviewFontSize * (isTextBreakingSub ? 0.50 : 0.56)) * tbOverflowScale))}px`,
                          lineHeight: card.subHeadlineLineGap ? `${1.3 + card.subHeadlineLineGap * 0.04}` : undefined,
                          backgroundColor: card.subHeadlineBoxStyle === 'light' ? 'rgba(255, 255, 255, 0.85)' : card.subHeadlineBoxStyle === 'dark' ? 'rgba(15, 23, 42, 0.78)' : undefined,
                          borderRadius: card.subHeadlineBoxStyle && card.subHeadlineBoxStyle !== 'clean' ? `${Math.round(8 * previewScale)}px` : undefined,
                          padding: card.subHeadlineBoxStyle && card.subHeadlineBoxStyle !== 'clean' ? `${Math.round(6 * previewScale)}px ${Math.round(10 * previewScale)}px` : undefined,
                          color: card.subHeadlineColor || (card.subHeadlineBoxStyle === 'light' ? '#0F172A' : card.subHeadlineBoxStyle === 'dark' ? '#FFFFFF' : (isLightPkgBg ? (isTextBreakingSub ? '#0F172A' : '#B91C1C') : (isTextBreakingSub ? '#F8FAFC' : '#FDE68A'))),
                          textShadow: card.subHeadlineShadowEnabled === false ? 'none' : '0 1px 4px rgba(0,0,0,0.45)',
                          WebkitTextStroke: card.subHeadlineOutlineEnabled ? '0.8px rgba(0,0,0,0.8)' : undefined,
                          fontFamily: `"${card.subHeadlineFontFamily || card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                        }}
                      >
                        {effectiveSubText}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Partition / Divider Lines (Up to 3) */}
              {Array.isArray(df.dividerLines) && df.dividerLines.filter((dl) => dl.enabled !== false).slice(0, 3).map((dl) => (
                <div
                  key={dl.id}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${dl.rect.x}%`,
                    top: `${dl.rect.y}%`,
                    width: `${dl.rect.width}%`,
                    height: `${Math.max(0.25, dl.rect.height)}%`,
                    opacity: dl.opacity ?? 0.9,
                    zIndex: 18,
                    background: dl.style === 'gradient'
                      ? `linear-gradient(90deg, transparent 0%, ${dl.color || '#FACC15'} 20%, ${dl.color || '#FACC15'} 80%, transparent 100%)`
                      : dl.style === 'dashed'
                      ? 'transparent'
                      : (dl.color || '#FACC15'),
                    borderTop: dl.style === 'dashed' ? `${Math.max(2, Math.round(dl.rect.height * 6))}px dashed ${dl.color || '#FACC15'}` : undefined,
                  }}
                />
              ))}

              {/* Permanent Theme Footer (PNG Footer Transparent Mode & Custom Footer Exclusivity) */}
              {(() => {
                const isPngFooterMode =
                  df.footerMode === 'png_footer' ||
                  df.footerConfig?.footerMode === 'png_footer' ||
                  df.footerConfig?.isTransparentBg === true;
                const isCustomFooterMode =
                  df.footerMode === 'custom_footer' ||
                  df.footerConfig?.footerMode === 'custom_footer' ||
                  Boolean((df as any).customFooterId);
                const resolvedFooterPng = isPngFooterMode
                  ? (df.footerConfig?.customFooterPngUrl || df.customFooterPngUrl || getActiveFooterPng(card))
                  : isCustomFooterMode
                  ? undefined
                  : getActiveFooterPng(card);
                const baseResolvedFooter = isPngFooterMode
                  ? { ...(df.footerConfig || {}), footerMode: 'png_footer' as const, isTransparentBg: true, footerBgColor: 'transparent' }
                  : isCustomFooterMode
                  ? (df as any)?.footerConfig || card.customFooterConfig
                  : (card.customFooterConfig || (df as any)?.footerConfig);
                const resolvedFooterConfig = {
                  ...(baseResolvedFooter || {}),
                  ...(df.footerConfig?.footerIconColor ? { footerIconColor: df.footerConfig.footerIconColor } : {}),
                  ...(df.footerConfig?.footerIconStyle ? { footerIconStyle: df.footerConfig.footerIconStyle } : {}),
                  ...(df.footerConfig?.footerTextColor ? { footerTextColor: df.footerConfig.footerTextColor } : {}),
                  ...(df.footerConfig?.isTransparentBg !== undefined ? { isTransparentBg: df.footerConfig.isTransparentBg } : {}),
                };
                return (
                  <div
                    className="absolute bottom-0 inset-x-0 pointer-events-auto"
                    style={{
                      height: `${(df.footerConfig?.footerHeightRatio || 0.08) * 100}%`,
                      width: `${card.footerWidthPct || df.footerConfig?.footerWidthPct || 100}%`,
                      left: `${(100 - (card.footerWidthPct || df.footerConfig?.footerWidthPct || 100)) / 2}%`,
                    }}
                  >
                    <FooterGraphic
                      socialHandle={card.socialHandle}
                      channelName={card.channelNameEn || card.channelNameHi || card.brandName}
                      whatsappNumber={card.whatsappNumber}
                      customFooterPng={resolvedFooterPng}
                      websiteUrl={card.websiteUrl}
                      showWebsite={card.showWebsite}
                      showMobileNumber={card.showMobileNumber}
                      activeSocialIcons={card.activeSocialIcons}
                      footerBgColor={isPngFooterMode ? 'transparent' : (df.footerConfig?.footerBgColor || card.footerBgColor)}
                      footerTextColor={df.footerConfig?.footerTextColor || card.footerTextColor}
                      footerIconStyle={(df.footerConfig as any)?.footerIconStyle || card.footerIconStyle}
                      showMasterBranding={card.showMasterBranding}
                      footerConfig={resolvedFooterConfig}
                      previewScale={previewScale}
                    />
                  </div>
                );
              })()}

              {/* Bayanbazi / Package Frame / Text Breaking / Suvichar Subheadline & Unified Speaker Box */}
              {(df.isStatementFrame ||
                df.newsFrameCategory === 'bayanbazi' ||
                card.newsType === 'bayanbazi' ||
                df.newsFrameCategory === 'package_frame' ||
                df.designCategory === 'Package Frames' ||
                df.designCategory === 'Package Frame' ||
                card.newsType === 'package_frame' ||
                df.newsFrameCategory === 'text_breaking' ||
                card.newsType === 'text_breaking' ||
                df.newsFrameCategory === 'suvichar' ||
                df.designCategory === 'Suvichar' ||
                card.newsType === 'suvichar') && (
                <>
                  {(() => {
                    const resolvedSubRect = df.statementOptions?.subheadlineRect || df.layers?.find((l) => l.id === 'layer_subheadline' && l.visible !== false)?.rect;
                    const isSuvicharSubCtx = df.newsFrameCategory === 'suvichar' || df.designCategory === 'Suvichar' || card.newsType === 'suvichar';
                    const subTextVal = card.subHeadline || (isSuvicharSubCtx ? card.morningThoughtQuote : '') || df.statementOptions?.subheadlineText;
                    if (!resolvedSubRect || !subTextVal) return null;
                    if ((df.newsFrameCategory === 'package_frame' || df.designCategory === 'Package Frames' || df.designCategory === 'Package Frame' || card.newsType === 'package_frame') && !df.layers?.every((l) => l.id !== 'layer_subheadline' || l.visible !== false)) return null;
                    const subBoxStyle = card.subHeadlineBoxStyle || 'clean';
                    const bg = (card.statementBackgroundColor || ((isSuvicharSubCtx && df.statementOptions?.solidBackgroundHex?.toLowerCase() === '#c81e1e') ? '#fff8eb' : df.statementOptions?.solidBackgroundHex) || df.primaryBackgroundHex || (isSuvicharSubCtx ? '#fff8eb' : '')).toLowerCase();
                    const isLightBg = isSuvicharSubCtx && !card.statementBackgroundColor && !card.statementBackgroundImageUrl
                      ? true
                      : (bg === '#f1f5f9' || bg === '#f4ece1' || bg === '#ffffff' || bg === '#fff8eb' || bg === '#fef3c7');
                    return (
                    <div
                      className={`absolute flex items-center px-2 pointer-events-none select-none overflow-visible ${
                        (card.subHeadlineAlignment || card.headlineAlignment) === 'left'
                          ? 'justify-start text-left'
                          : (card.subHeadlineAlignment || card.headlineAlignment) === 'right'
                          ? 'justify-end text-right'
                          : 'justify-center text-center'
                      }`}
                      style={{
                        zIndex: 25,
                        left: `${resolvedSubRect.x}%`,
                        top: `${resolvedSubRect.y}%`,
                        width: `${resolvedSubRect.width}%`,
                        minHeight: `${resolvedSubRect.height}%`,
                        backgroundColor: subBoxStyle === 'light' ? 'rgba(255, 255, 255, 0.85)' : subBoxStyle === 'dark' ? 'rgba(15, 23, 42, 0.78)' : undefined,
                        borderRadius: subBoxStyle !== 'clean' ? `${Math.round(8 * previewScale)}px` : undefined,
                        padding: subBoxStyle !== 'clean' ? `${Math.round(6 * previewScale)}px ${Math.round(10 * previewScale)}px` : undefined,
                      }}
                    >
                      <span
                        className={`font-bold overflow-visible ${card.subHeadlineShadowEnabled === false ? '' : 'drop-shadow-sm'}`}
                        style={{
                          fontSize: `${Math.max(11, Math.round((card.subHeadlineFontSize || df.statementOptions?.subheadlineFontSize || 26) * previewScale))}px`,
                          lineHeight: card.subHeadlineLineGap ? `${1.3 + card.subHeadlineLineGap * 0.04}` : '1.35',
                          fontFamily: `"${card.subHeadlineFontFamily || card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                          color: card.subHeadlineColor || (subBoxStyle === 'light' ? '#0F172A' : subBoxStyle === 'dark' ? '#FFFFFF' : (isLightBg ? '#1E293B' : '#FFFFFF')),
                          textShadow: card.subHeadlineShadowEnabled === false ? 'none' : undefined,
                          WebkitTextStroke: card.subHeadlineOutlineEnabled ? '0.8px rgba(0,0,0,0.8)' : undefined,
                        }}
                      >
                        {subTextVal}
                      </span>
                    </div>
                    );
                  })()}
                  {(() => {
                    const isBayanSpeakerAllowed = Boolean(df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi');
                    if (!isBayanSpeakerAllowed) return null;
                    const speakerRect = df.statementOptions?.speakerBoxRect || { x: 48, y: 46, width: 46, height: 12 };
                    if (!(card.speakerName || df.statementOptions?.speakerName || card.speakerDesignation || df.statementOptions?.speakerDesignation)) {
                      return null;
                    }
                    return (
                    <div
                      className="absolute flex flex-col items-center justify-center text-center px-2 py-1 pointer-events-none select-none overflow-visible leading-normal"
                      style={{
                        zIndex: 26,
                        left: `${speakerRect.x}%`,
                        top: `${speakerRect.y}%`,
                        width: `${speakerRect.width}%`,
                        minHeight: `${speakerRect.height}%`,
                      }}
                    >
                      {(card.speakerName || df.statementOptions?.speakerName) && (
                        <span
                          className="font-black max-w-full drop-shadow-sm leading-normal py-0.5 overflow-visible"
                          style={{
                            fontFamily: `"${card.speakerFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                            fontSize: `${Math.max(12, Math.round(20 * previewScale))}px`,
                            color: (() => {
                              const bg = (card.statementBackgroundColor || df.statementOptions?.solidBackgroundHex || '').toLowerCase();
                              return bg === '#f1f5f9' || bg === '#f4ece1' || bg === '#ffffff' ? '#0F172A' : '#FFFFFF';
                            })(),
                          }}
                        >
                          - {card.speakerName || df.statementOptions?.speakerName}
                        </span>
                      )}
                      {(card.speakerDesignation || df.statementOptions?.speakerDesignation) && (
                        <span
                          className="font-semibold max-w-full mt-0.5 leading-normal overflow-visible"
                          style={{
                            fontFamily: `"${card.speakerFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                            fontSize: `${Math.max(9, Math.round(14 * previewScale))}px`,
                            color: (() => {
                              const bg = (card.statementBackgroundColor || df.statementOptions?.solidBackgroundHex || '').toLowerCase();
                              return bg === '#f1f5f9' || bg === '#f4ece1' || bg === '#ffffff' ? '#475569' : '#FDE68A';
                            })(),
                          }}
                        >
                          {card.speakerDesignation || df.statementOptions?.speakerDesignation}
                        </span>
                      )}
                    </div>
                    );
                  })()}
                  {card.doubleLeaderMode && (card.secondSpeakerName || card.secondSpeakerQuote || card.secondSpeakerPhoto) && (
                    <>
                      {card.secondSpeakerPhoto && (
                        <div
                          className="absolute pointer-events-none select-none overflow-hidden"
                          style={{ zIndex: 16, right: '4%', top: '52%', width: '40%', height: '38%' }}
                        >
                          <img
                            src={getProxiedImageUrl(card.secondSpeakerPhoto)}
                            alt={card.secondSpeakerName || 'Leader 2'}
                            className="w-full h-full object-contain object-bottom"
                          />
                        </div>
                      )}
                      {(card.secondSpeakerQuote || card.secondSpeakerName) && (
                        <div
                          className="absolute flex flex-col items-center justify-center text-center px-2 py-1 rounded-xl bg-black/55 border border-amber-400/35 pointer-events-none select-none"
                          style={{ zIndex: 26, right: '5%', top: '40%', width: '44%' }}
                        >
                          {card.secondSpeakerQuote && (
                            <span
                              className="font-bold text-white leading-snug line-clamp-2"
                              style={{ fontSize: `${Math.max(10, Math.round(15 * previewScale))}px` }}
                            >
                              "{card.secondSpeakerQuote}"
                            </span>
                          )}
                          {card.secondSpeakerName && (
                            <span
                              className="font-black text-amber-300 mt-0.5 truncate max-w-full"
                              style={{ fontSize: `${Math.max(9, Math.round(13 * previewScale))}px` }}
                            >
                              - {card.secondSpeakerName}{card.secondSpeakerDesignation ? ` (${card.secondSpeakerDesignation})` : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          );
        })()
      ) : (!card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign)) ? (
        /* ================= GRAPHIC 1 & 22 BASIC NEWS THEMES (AUTHENTIC 4:5 PRIMARY NEWS GRAPHIC) ================= */
        (() => {
          const activeBasicTheme = getBasicNewsTheme(card.frameDesign);
          return (
        <div className="absolute inset-0 z-20 pointer-events-none select-none overflow-hidden">
          {/* Custom Header PNG if user assigned custom header */}
          {getActiveHeaderPng(card) && (
            <div className="absolute top-0 inset-x-0 z-35 pointer-events-none">
              <img
                src={getActiveHeaderPng(card)}
                alt="Custom Header"
                className="w-full h-auto object-contain block"
              />
            </div>
          )}

          {/* Top-Left Channel Logo Area: Displays login user's transparent PNG logo in designated logo area */}
          {/* Top-Left Channel Logo Area: Positioned authentically at 5.5%, 5.5% and grows downward towards footer */}
          {card.showMasterBranding !== false && (() => {
            const SAFE_MIN_X = 5.0;
            const SAFE_MIN_Y = 1.5;
            const SAFE_MAX_X = 92;
            const SAFE_MAX_Y = 60;
            const DEFAULT_X = 5.5;

            const baseW = 18;
            const baseH = 11.5;
            const scale = Math.min(1.8, Math.max(0.5, card.logoScale ?? 1.0));
            const lW = baseW * scale;
            const lH = baseH * scale;

            // Location Box center is 8.85% (top: 6.6%, height: 4.5% -> center = 8.85%)
            const DEFAULT_Y = Math.max(SAFE_MIN_Y, 8.85 - lH / 2);

            let posX = card.logoX !== undefined ? card.logoX : DEFAULT_X;
            let posY = card.logoY !== undefined ? card.logoY : DEFAULT_Y;

            // Inward clamping: ensure logo never crosses any edge of the inner safe zone
            // Top stays anchored so scaling expands downward towards footer
            if (posX + lW > SAFE_MAX_X) posX = Math.max(SAFE_MIN_X, SAFE_MAX_X - lW);
            if (posY + lH > SAFE_MAX_Y) posY = Math.max(SAFE_MIN_Y, SAFE_MAX_Y - lH);
            if (posX < SAFE_MIN_X) posX = SAFE_MIN_X;
            if (posY < SAFE_MIN_Y) posY = SAFE_MIN_Y;

            return (
              <div
                className="absolute z-30 flex items-center justify-center select-none cursor-move pointer-events-auto"
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  width: `${lW}%`,
                  height: `${lH}%`,
                  transformOrigin: 'top left',
                }}
                onMouseDown={handleLogoMouseDown}
                onTouchStart={handleLogoTouchStart}
                title="लोगो (सेफ ज़ोन के भीतर खींचें या आकार बदलें)"
              >
                {card.customLogoUrl ? (
                  <img
                    src={getProxiedImageUrl(card.customLogoUrl)}
                    alt="Channel Logo"
                    className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] pointer-events-none"
                    crossOrigin={(card.customLogoUrl.startsWith('http://') || card.customLogoUrl.startsWith('https://')) && typeof window !== 'undefined' && !card.customLogoUrl.startsWith(window.location.origin) ? 'anonymous' : undefined}
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.removeAttribute('crossorigin');
                      const fallback = (card.channelNameEn?.includes('AI News Maker') || card.brandName?.includes('एआई न्यूज़'))
                        ? '/assets/ai_news_maker_logo.png'
                        : '/assets/breaking_news_wala_logo.png';
                      if (!target.src.endsWith(fallback)) {
                        target.src = fallback;
                      }
                    }}
                  />
                ) : (
                  <span className="text-white font-black text-lg sm:text-xl md:text-2xl tracking-tighter drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] font-['Poppins'] pointer-events-none">
                    आपका लोगो
                  </span>
                )}
              </div>
            );
          })()}

          {/* Top-Right Location Box: Displays user's actual location in selected badge style or authentic default pill */}
          {card.showLocation !== false && (() => {
            const cleanLoc = formatCleanLocationText(card.location) || 'लोकेशन';
            const selectedBadge = card.selectedLocationBadgeId ? getAssetLibraryItemById(card.selectedLocationBadgeId) : undefined;
            const badgeAsset = card.customLocationBadgeUrl || selectedBadge?.url;

            if (badgeAsset) {
              const badgeItemObj = card.selectedLocationBadgeId ? getAssetLibraryItemById(card.selectedLocationBadgeId) : undefined;
              const dynamicLoc = calculateDynamicLocationMetrics({
                locationText: cleanLoc,
                locationRect: { x: 68, y: 6.6, width: 28, height: 3.9 },
                sliceConfig: badgeItemObj?.sliceConfig,
                locationFontSize: card.locationFontSize ?? 19,
                badgeScale: card.locationBadgeScale ?? 86,
                tightFit: true,
                hasBadgeAsset: true,
              });
              return (
                <DynamicLocationBadgePreview
                  cleanLoc={cleanLoc}
                  badgeAsset={toSafeSvgDataUrl(badgeAsset) || badgeAsset}
                  sliceConfig={badgeItemObj?.sliceConfig}
                  locColor={resolveLocationBadgeContrastColor(badgeItemObj, card.locationBgColor || '#DC2626', card.locationTextColor)}
                  locBgColor={card.locationBgColor || '#DC2626'}
                  fontFamily={card.locationFont || 'Baloo 2'}
                  fontSize={dynamicLoc.fontSize}
                  showIcon={true}
                  previewScale={previewScale}
                  widthPct={dynamicLoc.widthPct}
                  heightPct={dynamicLoc.heightPct}
                  xPct={68}
                  yPct={6.6}
                  isRightAnchored={true}
                  dynamicBw={dynamicLoc.dynamicBw}
                  bh={dynamicLoc.bh}
                  leftDestW={dynamicLoc.leftDestW}
                  rightDestW={dynamicLoc.rightDestW}
                />
              );
            }

            // Authentic Default White Pill with Crisp Teardrop Red Pin Icon
            const dynamicLoc = calculateDynamicLocationMetrics({
              locationText: cleanLoc,
              locationRect: { x: 68, y: 6.6, width: 28, height: 3.9 },
              locationFontSize: card.locationFontSize ?? 19,
              badgeScale: card.locationBadgeScale ?? 86,
              tightFit: true,
              hasBadgeAsset: false,
            });

            // Scaled padding, icon size, and font size based on previewScale
            const badgeScaleFactor = (card.locationBadgeScale ?? 86) / 100;
            const scaledPadY = Math.max(1, Math.round(3 * previewScale * badgeScaleFactor));
            const scaledPadX = Math.max(4, Math.round(10 * previewScale * badgeScaleFactor));
            const scaledPinIcon = Math.max(8, Math.round(17 * previewScale * badgeScaleFactor));
            const scaledFontSize = Math.max(8, Math.round(dynamicLoc.fontSize * previewScale));

            return (
              <div
                className="absolute z-30 flex items-center justify-center rounded-full shadow-[0_4px_16px_rgba(0,0,0,0.6)] border border-slate-200 pointer-events-auto select-none"
                style={{
                  right: '5%',
                  top: '6.6%',
                  height: `${dynamicLoc.heightPct}%`,
                  minHeight: `${Math.max(15, Math.round(28 * previewScale * badgeScaleFactor))}px`,
                  width: `${dynamicLoc.widthPct}%`,
                  minWidth: `${Math.max(54, Math.round(dynamicLoc.dynamicBw * previewScale))}px`,
                  maxWidth: '75%',
                  padding: `${scaledPadY}px ${scaledPadX}px`,
                  gap: `${Math.max(2, Math.round(5 * previewScale))}px`,
                  backgroundColor: card.locationBgColor || '#FFFFFF',
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="shrink-0 drop-shadow-xs"
                  style={{
                    width: `${scaledPinIcon}px`,
                    height: `${scaledPinIcon}px`,
                  }}
                >
                  <path
                    d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                    fill="#DC2626"
                    stroke="#7F1D1D"
                    strokeWidth="1.2"
                  />
                  <circle cx="12" cy="9" r="2.7" fill="#FFFFFF" />
                </svg>
                <span
                  className="font-bold tracking-normal whitespace-nowrap leading-none text-center"
                  style={{
                    color: resolveLocationBadgeContrastColor(null, card.locationBgColor || '#FFFFFF', card.locationTextColor || '#090A0E'),
                    fontSize: `${scaledFontSize}px`,
                    fontFamily: card.locationFont ? `"${card.locationFont}", "Noto Sans Devanagari", sans-serif` : undefined,
                  }}
                >
                  {cleanLoc}
                </span>
              </div>
            );
          })()}

          {/* Headline Area (Dynamic Top & Height Auto-Adjusted to line count):
              - Always renders the authentic theme banner overlay to ensure clean default slate.
              - When user writes a headline, text is rendered centered in real time. */}
          <div
            className="absolute inset-x-0 z-25 flex items-center justify-center px-4 sm:px-8 pointer-events-auto"
            style={{
              top: dynamicBannerMetrics.top,
              height: dynamicBannerMetrics.height,
              background: activeBasicTheme.plateGradient,
              boxShadow: activeBasicTheme.isLightPlate
                ? 'inset 0 2px 6px rgba(0, 0, 0, 0.08), inset 0 -2px 6px rgba(0, 0, 0, 0.12)'
                : 'inset 0 2px 10px rgba(255, 255, 255, 0.25), inset 0 -2px 10px rgba(0, 0, 0, 0.4)',
            }}
          >
            {/* Glowing Divider Beam above headline banner matching CanvasExporter */}
            {(() => {
              const beamGlowColor = activeBasicTheme.headlineHighlightColor || (activeBasicTheme.isLightPlate ? '#DC2626' : '#FFE600');
              return (
                <div
                  className="absolute inset-x-0 -top-[3px] h-[6px] pointer-events-none"
                  style={{
                    background: activeBasicTheme.beamGradient,
                    boxShadow: `0 0 12px ${beamGlowColor}, 0 0 4px ${beamGlowColor}`,
                  }}
                />
              );
            })()}
            {/* Subtle top & bottom banner highlight bevels */}
            <div
              className="absolute inset-x-0 top-0 h-[3px] opacity-85 pointer-events-none"
              style={{
                background: `linear-gradient(90deg, transparent, ${activeBasicTheme.bevelTopColor}, transparent)`,
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-[3px] opacity-75 pointer-events-none"
              style={{
                background: `linear-gradient(90deg, transparent, ${activeBasicTheme.bevelBottomColor}, transparent)`,
              }}
            />

            {/* Distinct Side Decorative Accents for each Theme Style */}
            {(() => {
              const accent = activeBasicTheme.accentStyle || 'chevrons';
              const opac = activeBasicTheme.isLightPlate ? 0.35 : 0.6;
              const col = activeBasicTheme.chevronColor;

              if (accent === 'tech-bars') {
                return (
                  <>
                    <svg className="absolute left-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <rect x="0" y="30" width="70" height="14" rx="2" />
                        <rect x="0" y="70" width="90" height="14" rx="2" />
                        <rect x="0" y="110" width="50" height="14" rx="2" />
                        <rect x="0" y="150" width="85" height="14" rx="2" />
                        <rect x="0" y="190" width="60" height="14" rx="2" />
                        <rect x="0" y="230" width="95" height="14" rx="2" />
                        <rect x="0" y="270" width="45" height="14" rx="2" />
                        <rect x="0" y="310" width="80" height="14" rx="2" />
                        <rect x="0" y="350" width="65" height="14" rx="2" />
                        <rect x="0" y="390" width="75" height="14" rx="2" />
                      </g>
                    </svg>
                    <svg className="absolute right-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <rect x="30" y="30" width="70" height="14" rx="2" />
                        <rect x="10" y="70" width="90" height="14" rx="2" />
                        <rect x="50" y="110" width="50" height="14" rx="2" />
                        <rect x="15" y="150" width="85" height="14" rx="2" />
                        <rect x="40" y="190" width="60" height="14" rx="2" />
                        <rect x="5" y="230" width="95" height="14" rx="2" />
                        <rect x="55" y="270" width="45" height="14" rx="2" />
                        <rect x="20" y="310" width="80" height="14" rx="2" />
                        <rect x="35" y="350" width="65" height="14" rx="2" />
                        <rect x="25" y="390" width="75" height="14" rx="2" />
                      </g>
                    </svg>
                  </>
                );
              }
              if (accent === 'diamonds') {
                return (
                  <>
                    <svg className="absolute left-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <polygon points="40,30 70,55 40,80 10,55" />
                        <polygon points="50,130 85,160 50,190 15,160" />
                        <polygon points="45,240 80,270 45,300 10,270" />
                        <polygon points="50,350 85,380 50,410 15,380" />
                      </g>
                    </svg>
                    <svg className="absolute right-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <polygon points="60,30 90,55 60,80 30,55" />
                        <polygon points="50,130 85,160 50,190 15,160" />
                        <polygon points="55,240 90,270 55,300 20,270" />
                        <polygon points="50,350 85,380 50,410 15,380" />
                      </g>
                    </svg>
                  </>
                );
              }
              if (accent === 'minimal-lines') {
                return (
                  <>
                    <svg className="absolute left-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <rect x="15" y="20" width="10" height="400" rx="4" />
                        <rect x="40" y="60" width="8" height="320" rx="3" />
                        <rect x="62" y="100" width="6" height="240" rx="2" />
                      </g>
                    </svg>
                    <svg className="absolute right-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <rect x="75" y="20" width="10" height="400" rx="4" />
                        <rect x="52" y="60" width="8" height="320" rx="3" />
                        <rect x="32" y="100" width="6" height="240" rx="2" />
                      </g>
                    </svg>
                  </>
                );
              }
              if (accent === 'dots') {
                return (
                  <>
                    <svg className="absolute left-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <circle cx="25" cy="40" r="10" />
                        <circle cx="55" cy="40" r="8" />
                        <circle cx="25" cy="100" r="12" />
                        <circle cx="65" cy="100" r="9" />
                        <circle cx="25" cy="160" r="14" />
                        <circle cx="70" cy="160" r="10" />
                        <circle cx="25" cy="220" r="14" />
                        <circle cx="70" cy="220" r="10" />
                        <circle cx="25" cy="280" r="12" />
                        <circle cx="65" cy="280" r="9" />
                        <circle cx="25" cy="340" r="10" />
                        <circle cx="55" cy="340" r="8" />
                        <circle cx="25" cy="400" r="8" />
                        <circle cx="50" cy="400" r="6" />
                      </g>
                    </svg>
                    <svg className="absolute right-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                      <g fill={col} opacity={opac}>
                        <circle cx="75" cy="40" r="10" />
                        <circle cx="45" cy="40" r="8" />
                        <circle cx="75" cy="100" r="12" />
                        <circle cx="35" cy="100" r="9" />
                        <circle cx="75" cy="160" r="14" />
                        <circle cx="30" cy="160" r="10" />
                        <circle cx="75" cy="220" r="14" />
                        <circle cx="30" cy="220" r="10" />
                        <circle cx="75" cy="280" r="12" />
                        <circle cx="35" cy="280" r="9" />
                        <circle cx="75" cy="340" r="10" />
                        <circle cx="45" cy="340" r="8" />
                        <circle cx="75" cy="400" r="8" />
                        <circle cx="50" cy="400" r="6" />
                      </g>
                    </svg>
                  </>
                );
              }

              // Default: classic chevrons
              return (
                <>
                  <svg className="absolute left-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                    <g fill={col} opacity={opac}>
                      <polygon points="0,20 60,20 30,80 0,80" />
                      <polygon points="0,100 75,100 35,180 0,180" />
                      <polygon points="0,200 90,200 40,300 0,300" />
                      <polygon points="0,320 80,320 30,420 0,420" />
                    </g>
                  </svg>
                  <svg className="absolute right-0 inset-y-0 h-full w-[10%] pointer-events-none" viewBox="0 0 100 440" preserveAspectRatio="none">
                    <g fill={col} opacity={opac}>
                      <polygon points="100,20 40,20 70,80 100,80" />
                      <polygon points="100,100 25,100 65,180 100,180" />
                      <polygon points="100,200 10,200 60,300 100,300" />
                      <polygon points="100,320 20,320 70,420 100,420" />
                    </g>
                  </svg>
                </>
              );
            })()}

            {/* Headline Text: Center vertically & horizontally within 90% Action Safe bounds */}
            <div className="relative z-10 w-full h-full flex items-center justify-center px-[5%] pt-2 sm:pt-3">
              <div className="w-full flex items-center justify-center text-center">
                {Boolean(
                  card.headline &&
                  card.headline.trim().length > 0 &&
                  !card.headline.includes('यहाँ आपकी हेडलाइन आएगी') &&
                  !card.headline.includes('आपकी चुनी गयी खबर को यहां') &&
                  !card.headline.includes('यहाँ आपकी न्यूज़ की') &&
                  !card.headline.includes('स्टेप 3 में जाकर अपनी मुख्य खबर') &&
                  card.headline.trim() !== 'आप स्टेप 3 (हेडलाइन) में जाकर अपनी मुख्य खबर के शीर्षक को दर्ज कर सकते हैं' &&
                  !card.headline.includes('आप स्टेप 3')
                ) ? (
                  renderFormattedHeadline()
                ) : null}
              </div>
            </div>
          </div>

          {/* Bottom Master Branding Footer (Bottom 0 to 8.0%):
              Renders user's actual saved Footer with correct social media icons */}
          <div
            className="absolute inset-x-0 bottom-0 z-30 flex items-center pointer-events-auto shadow-[0_-2px_10px_rgba(0,0,0,0.1)] px-1.5 overflow-hidden"
            style={{
              height: '8.0%',
              backgroundColor: card.footerBgColor || activeBasicTheme.footerBgColor,
            }}
          >
            <FooterGraphic
              socialHandle={card.socialHandle}
              channelName={card.channelNameEn || card.channelNameHi || card.brandName}
              whatsappNumber={card.whatsappNumber}
              customFooterPng={getActiveFooterPng(card)}
              websiteUrl={card.websiteUrl}
              showWebsite={card.showWebsite}
              showMobileNumber={card.showMobileNumber}
              activeSocialIcons={card.activeSocialIcons}
              footerBgColor={card.footerBgColor || activeBasicTheme.footerBgColor}
              footerTextColor={card.footerTextColor || activeBasicTheme.footerTextColor}
              footerIconStyle={card.footerIconStyle || 'color'}
              showMasterBranding={card.showMasterBranding}
              footerConfig={card.customFooterConfig || (df as any)?.footerConfig}
              previewScale={previewScale}
            />
          </div>
        </div>
          );
        })()
      ) : card.frameDesign === 'graphic_002' ? (/* ================= GRAPHIC 2 (THIN ORANGE BORDER, 4:5 TOP PHOTO, LOGO & LOCATION BOXES, TEXTURED HEADLINE WITH ORANGE ACCENTS, "पूरी खबर कमेंट बॉक्स में" CTA, YELLOW FOOTER) ================= */
        <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
          {/* Top Overlay: Location Box (Left), Logo Box (Right) */}
          <div className="relative w-full h-[53%] p-3 sm:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between w-full pointer-events-auto">
              {/* Location Box (Top Left): Sleek glassmorphic badge with orange border & pin */}
              {card.showLocation !== false && card.location && card.location.trim() && (
                <div className="bg-black/60 backdrop-blur-md border border-[#EA580C]/80 rounded-full px-3 py-1 sm:px-3.5 sm:py-1.5 flex items-center gap-1.5 shadow-lg max-w-[48%]">
                  <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-tr from-[#EA580C] to-amber-500 flex items-center justify-center shrink-0 shadow-xs">
                    <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-white font-['Noto_Sans_Devanagari'] tracking-wide truncate inline-block translate-y-[2px] leading-tight">
                    {formatCleanLocationText(card.location)}
                  </span>
                </div>
              )}

              {/* Logo Box (Top Right): Clean Transparent Logo (Hidden when Master Branding is OFF) */}
              {card.showMasterBranding !== false && (
                <div
                  className="ml-auto flex items-center justify-end transition-transform pointer-events-auto max-w-[48%]"
                  style={{
                    transform: `scale(${card.logoScale ?? 1.25})`,
                    transformOrigin: 'top right',
                  }}
                >
                  {card.customLogoUrl ? (
                    <img
                      src={getProxiedImageUrl(card.customLogoUrl)}
                      alt="Channel Logo"
                      className="max-h-12 sm:max-h-16 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] bg-transparent"
                      onError={(e) => {
                        const target = e.currentTarget;
                        const fallback = (card.channelNameEn?.includes('AI News Maker') || card.brandName?.includes('एआई न्यूज़'))
                          ? '/assets/ai_news_maker_logo.png'
                          : '/assets/breaking_news_wala_logo.png';
                        if (!target.src.includes(fallback)) {
                          target.src = fallback;
                        }
                      }}
                    />
                  ) : (
                    <div className="border border-[#EA580C] rounded-lg px-2.5 sm:px-3 py-0.5 sm:py-1 bg-black/40 backdrop-blur-xs flex items-center justify-center shadow-md">
                      <span className="font-black text-xs sm:text-sm text-[#EA580C] font-['Poppins'] tracking-wider">
                        YOUR LOGO
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Area: Off-White Subtle Textured Headline Area (47%) + Red CTA + Yellow Fixed Footer */}
          <div className="relative w-full h-[47%] bg-[#FAF8F5] border-t-2 border-[#EA580C]/40 flex flex-col justify-between overflow-hidden">
            {/* Subtle Textured / Paper Grunge Pattern */}
            <div className="absolute inset-0 pointer-events-none opacity-25">
              <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                <filter id="noise-paper">
                  <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" stitchTiles="stitch" />
                  <feColorMatrix type="saturate" values="0" />
                </filter>
                <rect width="100%" height="100%" filter="url(#noise-paper)" fill="#000" opacity="0.15" />
              </svg>
            </div>

            {/* Headline Section: Max 3 Lines, Centered, Black with Orange Accents */}
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-2 text-center">
              {card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार' ? (
                <h1
                  className="font-black leading-snug tracking-tight text-neutral-950 transition-all line-clamp-3"
                  style={{
                    fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                    fontSize: `${effectivePreviewFontSize}px`,
                  }}
                >
                  {renderFormattedHeadline()}
                </h1>
              ) : (
                <div className="flex flex-col items-center text-center">
                  <div className="flex items-center justify-center gap-2 font-black text-2xl sm:text-4xl font-['Poppins'] tracking-tight">
                    <span className="text-neutral-950">YOUR</span>
                    <span className="text-[#EA580C]">HEADLINE</span>
                  </div>
                  <div className="font-black text-xl sm:text-3xl text-neutral-950 font-['Baloo_2'] mt-1 flex items-center justify-center gap-1.5 flex-wrap">
                    <span>यहाँ आपकी</span>
                    <span className="text-[#EA580C]">हेडलाइन</span>
                    <span>आएगी</span>
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-neutral-500 font-['Baloo_2'] mt-0.5">
                    (अधिकतम 3 लाइन में, आपके टेक्स्ट के अनुसार)
                  </span>
                </div>
              )}
            </div>

            {/* Description CTA: Centered Red Rounded Rectangle Pill with Horizontal Accent Lines */}
            <div className="relative z-10 w-full px-4 sm:px-6 mb-2">
              <div className="relative flex items-center justify-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t-2 border-[#DC2626]" />
                </div>
                <div className="relative bg-[#C90000] border border-[#990000] text-white px-5 sm:px-7 py-1.5 rounded-full shadow-md flex items-center gap-2 whitespace-nowrap">
                  <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
                  <span className="font-black text-xs sm:text-sm tracking-wide font-['Baloo_2']">
                    पूरी खबर कमेंट बॉक्स में
                  </span>
                </div>
              </div>
            </div>

            {/* Fixed Footer: Yellow Bar (#FFE600) with Master Branding */}
            <div className="relative z-10 w-full pointer-events-auto">
              <FooterGraphic
                socialHandle={card.socialHandle}
                channelName={card.channelNameEn || card.channelNameHi || card.brandName}
                whatsappNumber={card.whatsappNumber}
                customFooterPng={getActiveFooterPng(card)}
                websiteUrl={card.websiteUrl}
                showWebsite={card.showWebsite}
                showMobileNumber={card.showMobileNumber}
                activeSocialIcons={card.activeSocialIcons}
                footerBgColor="#FFE600"
                footerTextColor="#000000"
                footerIconStyle="color"
                showMasterBranding={card.showMasterBranding}
                previewScale={previewScale}
              />
            </div>
          </div>
        </div>
      ) : card.frameDesign === 'graphic_003' ? (
        /* ================= GRAPHIC 3 (FULL-BLEED PHOTO, LOWER DARK GRADIENT OVERLAY, TOP-LEFT LOCATION & DATE, TOP-RIGHT LOGO, DIRECT 3-LINE HEADLINE OVERLAY WITH GOLDEN HIGHLIGHT, SLEEK DARK FOOTER) ================= */
        <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
          {/* Top Vignette Overlay for crisp logo & location contrast */}
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/80 via-black/35 to-transparent pointer-events-none z-10" />

          {/* Top Row: Location & Date Pill (Top-Left) & Channel Logo (Top-Right) */}
          <div className="relative z-20 w-full p-3 sm:p-5 flex items-start justify-between pointer-events-auto">
            {/* Top-Left: Location & Date Pill: Sleek glassmorphic badge with golden pin */}
            {card.showLocation !== false && card.location && card.location.trim() && (
              <div className="bg-black/60 backdrop-blur-md border border-amber-500/70 rounded-full px-3 py-1 sm:px-3.5 sm:py-1.5 flex items-center gap-1.5 shadow-xl max-w-[48%]">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center shrink-0 shadow-xs">
                  <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-neutral-950 stroke-[2.5]" />
                </div>
                <span className="font-bold text-xs sm:text-sm text-white font-['Noto_Sans_Devanagari'] tracking-wide truncate inline-block translate-y-[2px] leading-tight">
                  {formatCleanLocationText(card.location)}
                </span>
              </div>
            )}

            {/* Top-Right: Logo Box (Hidden when Master Branding is OFF) */}
            {card.showMasterBranding !== false && (
              <div
                className="ml-auto flex items-center justify-end transition-transform pointer-events-auto max-w-[48%]"
                style={{
                  transform: `scale(${card.logoScale ?? 1.25})`,
                  transformOrigin: 'top right',
                }}
              >
                {card.customLogoUrl ? (
                  <img
                    src={getProxiedImageUrl(card.customLogoUrl)}
                    alt="Channel Logo"
                    className="max-h-12 sm:max-h-16 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] bg-transparent"
                    onError={(e) => {
                      const target = e.currentTarget;
                      const fallback = (card.channelNameEn?.includes('AI News Maker') || card.brandName?.includes('एआई न्यूज़'))
                        ? '/assets/ai_news_maker_logo.png'
                        : '/assets/breaking_news_wala_logo.png';
                      if (!target.src.includes(fallback)) {
                        target.src = fallback;
                      }
                    }}
                  />
                ) : (
                  <div className="border border-amber-400 rounded-lg px-2.5 sm:px-3 py-0.5 sm:py-1 bg-black/40 backdrop-blur-xs flex items-center justify-center shadow-lg">
                    <span className="font-black text-xs sm:text-sm text-amber-400 font-['Poppins'] tracking-wider">
                      YOUR LOGO
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Lower Readability Gradient & Direct Headline Overlay + Bottom Footer */}
          <div className="relative z-20 w-full flex flex-col justify-end">
            {/* Cinematic Gradient: Transparent at top -> Deep Black at bottom */}
            <div className="absolute inset-x-0 -top-44 bottom-0 bg-gradient-to-t from-black via-black/90 via-black/50 to-transparent pointer-events-none -z-10" />

            {/* Headline Section: Directly on photo/gradient, Max 3 Lines, Bold Typography */}
            <div className="w-full px-5 sm:px-8 pb-5 text-center">
              {card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार' ? (
                <h1
                  className="font-black leading-snug tracking-tight text-white transition-all line-clamp-3 drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]"
                  style={{
                    fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                    fontSize: `${effectivePreviewFontSize}px`,
                  }}
                >
                  {renderFormattedHeadline()}
                </h1>
              ) : (
                <div className="flex flex-col items-center text-center drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]">
                  <div className="flex items-center justify-center gap-2 font-black text-2xl sm:text-4xl font-['Poppins'] tracking-tight">
                    <span className="text-white">YOUR</span>
                    <span className="text-[#FFE600]">HEADLINE</span>
                  </div>
                  <div className="font-black text-xl sm:text-3xl text-white font-['Baloo_2'] mt-1 flex items-center justify-center gap-1.5 flex-wrap">
                    <span>यहाँ आपकी</span>
                    <span className="text-[#FFE600]">हेडलाइन</span>
                    <span>आएगी</span>
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-neutral-300 font-['Baloo_2'] mt-0.5">
                    (अधिकतम 3 लाइन में, आपके टेक्स्ट के अनुसार)
                  </span>
                </div>
              )}
            </div>

            {/* Sleek Dark Fixed Social Footer Bar */}
            <div className="w-full pointer-events-auto">
              <FooterGraphic
                socialHandle={card.socialHandle}
                channelName={card.channelNameEn || card.channelNameHi || card.brandName}
                whatsappNumber={card.whatsappNumber}
                customFooterPng={getActiveFooterPng(card)}
                websiteUrl={card.websiteUrl}
                showWebsite={card.showWebsite}
                showMobileNumber={card.showMobileNumber}
                activeSocialIcons={card.activeSocialIcons}
                footerBgColor="#020617"
                footerTextColor="#FFFFFF"
                footerIconStyle="color"
                showMasterBranding={card.showMasterBranding}
                previewScale={previewScale}
              />
            </div>
          </div>
        </div>
      ) : card.frameDesign === 'graphic_004' ? (
        /* ================= GRAPHIC 4 (WHITE CANVAS, TOP CENTER LOGO FLANKED BY RULES, BOLD BLACK & RED HEADLINE, SUB-HEADLINE, BOTTOM PHOTO/COLLAGE, RED RUBBER STAMP & GAVEL, SOLID BLACK FOOTER WITH DATE) ================= */
        <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
          {/* Top White Section: 33.2% Height (Logo + Main Headline + Additional Info) */}
          <div className="relative w-full h-[33.2%] bg-white border-b-2 border-black flex flex-col justify-between px-2.5 sm:px-4 py-1.5 sm:py-2 pointer-events-auto">
            {/* Row 1: Centered Logo Container with Flanking Black Accent Lines */}
            <div className="relative flex items-center justify-center w-full my-0.5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t-[1.5px] sm:border-t-2 border-black" />
              </div>
              {card.showMasterBranding !== false && (
                <div
                  className="relative px-2.5 py-0.5 sm:px-3.5 sm:py-1 flex items-center gap-1.5 transition-transform max-w-[65%]"
                  style={{
                    transform: `scale(${card.logoScale ?? 1.25})`,
                  }}
                >
                  {card.customLogoUrl ? (
                    <img
                      src={getProxiedImageUrl(card.customLogoUrl)}
                      alt="Channel Logo"
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement;
                        if (!target.src.includes('/assets/ai_news_maker_logo.png') && !target.src.includes('/assets/breaking_news_wala_logo.png')) {
                          target.src = '/assets/ai_news_maker_logo.png';
                        }
                      }}
                      className="max-h-6 sm:max-h-8 w-auto object-contain drop-shadow-xs bg-transparent"
                    />
                  ) : (
                    <div className="border border-neutral-900 rounded-md px-2 py-0.5 bg-white/80">
                      <span className="font-black text-[10px] sm:text-[11px] text-neutral-950 font-['Poppins'] tracking-wider">
                        YOUR LOGO
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Row 2: Main Headline (Centered, High Impact, Line 1 Black, Line 2 Red) */}
            <div className="flex-1 flex flex-col items-center justify-center text-center px-1">
              {card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार' ? (
                <h1
                  className="font-black leading-[1.18] tracking-tight text-neutral-950 transition-all line-clamp-3"
                  style={{
                    fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                    fontSize: `${effectivePreviewFontSize}px`,
                  }}
                >
                  {renderFormattedHeadline()}
                </h1>
              ) : (
                <div className="flex flex-col items-center text-center leading-[1.15]">
                  <span className="font-black text-lg sm:text-2xl text-black font-['Baloo_2']">
                    पन्ना कलेक्टर को
                  </span>
                  <span className="font-black text-xl sm:text-3xl text-[#DC2626] font-['Baloo_2']">
                    गिरफ्तार कर पेश करो!
                  </span>
                </div>
              )}
            </div>

            {/* Row 3: Additional Information / Sub-Headline (Centered, Black + Red) */}
            <div className="text-center pb-0.5">
              {card.additionalInfo && card.additionalInfo.trim().length > 0 ? (
                <p className="font-black text-[10px] sm:text-[12px] text-neutral-900 font-['Baloo_2'] leading-snug line-clamp-2">
                  {card.additionalInfo}
                </p>
              ) : (
                <div className="flex flex-col items-center leading-tight text-center font-['Baloo_2']">
                  <span className="font-black text-[10px] sm:text-[12px] text-black">
                    एमपी हाईकोर्ट का सख्त आदेश,
                  </span>
                  <span className="font-black text-[10.5px] sm:text-[12.5px] text-[#DC2626]">
                    प्रशासनिक महकमे में मचा हड़कंप!
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Middle Over-Photo Elements: Red Rubber Stamp & 3D Gavel */}
          <div className="relative flex-1 pointer-events-none">
            {card.showGraphic004Stamp !== false && (
              <div className="absolute right-3 sm:right-6 bottom-4 sm:bottom-6 flex items-center gap-1 sm:gap-2 z-25 pointer-events-auto select-none">
                {/* Tilted Distressed Red Rubber Stamp */}
                <div
                  className="relative bg-[#C90000] border-2 sm:border-[3px] border-white px-3 sm:px-5 py-1 sm:py-1.5 rounded-xl shadow-2xl flex items-center justify-center transform -rotate-11 transition-transform hover:scale-105"
                  style={{
                    boxShadow: '0 10px 25px -5px rgba(201, 0, 0, 0.6), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
                  }}
                >
                  <div className="absolute inset-0.5 border border-white/60 rounded-lg pointer-events-none" />
                  <span className="font-black text-xl sm:text-3xl text-white font-['Baloo_2'] tracking-wide drop-shadow-sm">
                    {card.graphic004StampText || 'गिरफ्तार'}
                  </span>
                </div>

                {/* Gavel Emoji / Graphic */}
                <div className="relative text-2xl sm:text-4xl drop-shadow-md select-none">
                  🔨
                </div>
              </div>
            )}
          </div>

          {/* Bottom Fixed Black Footer with Yellow Details & Date Badge */}
          <div className="relative z-20 w-full pointer-events-auto">
            <FooterGraphic
              socialHandle={card.socialHandle}
              channelName={card.channelNameEn || card.channelNameHi || card.brandName}
              whatsappNumber={card.whatsappNumber}
              customFooterPng={getActiveFooterPng(card)}
              websiteUrl={card.websiteUrl}
              showWebsite={card.showWebsite}
              showMobileNumber={card.showMobileNumber}
              activeSocialIcons={card.activeSocialIcons}
              footerBgColor="#000000"
              footerTextColor="#FFE600"
              footerIconStyle="color"
              showMasterBranding={card.showMasterBranding}
              previewScale={previewScale}
            />
          </div>
        </div>
      ) : card.frameDesign === 'jacket-default' ? (
        /* ================= DEFAULT FRAME (CLEAN WHITE, PINK LOCATION, YOUR LOGO, 3-LINE HEADLINE, SOLID GRAY FOOTER) ================= */
        <div className="absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none select-none">
          {/* Top Row: Left = Location Pill with Pink/Magenta border, Right = YOUR LOGO / Custom Logo */}
          <div className="flex items-start justify-between w-full pointer-events-auto">
            {/* Top Left: Location Box with Pink border & Pin */}
            {card.showLocation !== false && (
              <div className="bg-white border-2 border-[#E11D48] rounded-md px-3 py-1 flex items-center gap-1.5 shadow-xs">
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E11D48] fill-[#E11D48] shrink-0" />
                <span className="font-extrabold text-xs sm:text-sm text-neutral-900 font-['Baloo_2'] tracking-wide inline-block translate-y-[2px] leading-tight">
                  {card.location || 'खबर की लोकेशन'}
                </span>
              </div>
            )}

            {/* Top Right: Custom Logo or Crisp Bold 'YOUR LOGO' with dynamic logo scaling (Hidden when Master Branding is OFF) */}
            {card.showMasterBranding !== false && (
              <div
                className="ml-auto flex flex-col items-end pointer-events-auto transition-transform"
                style={{
                  transform: `scale(${card.logoScale ?? 1.25})`,
                  transformOrigin: 'top right',
                }}
              >
                {card.customLogoUrl ? (
                  <img
                    src={getProxiedImageUrl(card.customLogoUrl)}
                    alt="Logo"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      if (!target.src.includes('/assets/ai_news_maker_logo.png') && !target.src.includes('/assets/breaking_news_wala_logo.png')) {
                        target.src = '/assets/ai_news_maker_logo.png';
                      }
                    }}
                    className="h-12 sm:h-16 w-auto object-contain max-w-[150px] bg-transparent"
                  />
                ) : (
                  <div className="flex flex-col text-right leading-[0.88] select-none">
                    <span className="text-xl sm:text-2xl font-black text-black tracking-wider font-['Mukta',sans-serif]">
                      YOUR
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-black tracking-wider font-['Mukta',sans-serif]">
                      LOGO
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Optional Middle Photo if user uploaded an image */}
          {card.images?.main && card.images.main.trim() !== '' && card.images.main !== FALLBACK_NEWS_BG && (
            <div className="flex-1 my-2 overflow-hidden rounded-md relative pointer-events-auto">
              <img
                src={card.images.main}
                alt=""
                className="w-full h-full object-cover"
                style={mainStyle}
              />
            </div>
          )}

          {/* Bottom Container: 3-Line Headline & Solid Gray Footer Strip */}
          <div className="w-full flex flex-col items-center gap-4 sm:gap-6 mt-auto">
            {/* Headline: 3 Lines Centered, Bold Black */}
            <div
              className="w-full px-2 sm:px-4 text-center pointer-events-auto"
              style={{
                paddingLeft: `${effectivePaddingX}px`,
                paddingRight: `${effectivePaddingX}px`,
              }}
            >
              <h1
                className="font-black text-black leading-[1.35] text-center drop-shadow-none"
                style={{
                  fontSize: `${effectivePreviewFontSize}px`,
                  fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                }}
              >
                {renderFormattedHeadline()}
              </h1>
            </div>

            {/* Center-Aligned Clean Footer Bar */}
            <div className="w-[calc(100%+2rem)] sm:w-[calc(100%+3rem)] -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 pointer-events-auto">
              <FooterGraphic
                socialHandle={card.socialHandle}
                channelName={card.channelNameEn || card.channelNameHi || card.brandName}
                whatsappNumber={card.whatsappNumber}
                customFooterPng={getActiveFooterPng(card)}
                websiteUrl={card.websiteUrl}
                showWebsite={card.showWebsite}
                showMobileNumber={card.showMobileNumber}
                activeSocialIcons={card.activeSocialIcons}
                footerBgColor={card.footerBgColor}
                footerTextColor={card.footerTextColor}
                footerIconStyle={card.footerIconStyle}
                showMasterBranding={card.showMasterBranding}
                previewScale={previewScale}
              />
            </div>
          </div>
        </div>
      ) : card.frameDesign === 'jacket-morning' ? (
        /* ================= MORNING JACKET (THOUGHT / HEALTH / POSITIVE WITH BACKGROUND IMAGE) ================= */
        <div className="absolute inset-x-0 bottom-0 top-[52px] sm:top-[68px] z-20 flex flex-col justify-between pointer-events-none">
          {/* Middle Content: Clean, strictly inside header-to-footer safe zone */}
          <div className="flex-1 flex flex-col justify-center px-2 sm:px-4 py-1 pointer-events-auto">
            {(() => {
              const theme = card.morningDesignStyle || 'frosted-obsidian';
              const isIvory = theme === 'editorial-ivory';
              const isEmerald = theme === 'emerald-zen';
              const isRoyal = theme === 'royal-gold';
              const isDivine = theme === 'spiritual-divine';
              const isCinematic = theme === 'cinematic-text';

              const boxMaxWidth = card.morningBoxWidth === 'expanded' ? '97%' : (card.morningBoxWidth === 'wide' ? '93%' : '88%');
              const minHeightStyle = card.morningBoxHeightMode === 'fill-safe-area' ? '76%' : (card.morningBoxHeightMode === 'expanded' ? '62%' : 'auto');

              // Theme-specific styles
              let containerBg = 'bg-black/80';
              let containerBorder = 'border-white/30';
              let glowBg = 'bg-amber-400/20';
              let quoteColor = 'text-yellow-400';
              let textColor = 'text-white';
              let subTextColor = 'text-yellow-100';
              let dividerBorder = 'border-white/30';
              let badgeBg = 'linear-gradient(to right, #F59E0B, #FACC15, #F59E0B)';
              let badgeTextColor = 'text-neutral-950';

              if (isRoyal) {
                containerBg = 'bg-[#0E0A08]/92';
                containerBorder = 'border-amber-500/80';
                glowBg = 'bg-amber-500/30';
                quoteColor = 'text-amber-400';
                textColor = 'text-white';
                subTextColor = 'text-amber-200';
                dividerBorder = 'border-amber-500/40';
                badgeBg = 'linear-gradient(to right, #D97706, #FDE68A, #D97706)';
                badgeTextColor = 'text-neutral-950';
              } else if (isDivine) {
                containerBg = 'bg-[#180A04]/90';
                containerBorder = 'border-orange-500/70';
                glowBg = 'bg-orange-500/25';
                quoteColor = 'text-amber-300';
                textColor = 'text-white';
                subTextColor = 'text-amber-100';
                dividerBorder = 'border-orange-500/35';
                badgeBg = 'linear-gradient(to right, #EA580C, #FDE047, #EA580C)';
                badgeTextColor = 'text-neutral-950';
              } else if (isIvory) {
                containerBg = 'bg-[#FDFBF7]/95 shadow-2xl';
                containerBorder = 'border-amber-700/50';
                glowBg = 'bg-amber-500/10';
                quoteColor = 'text-amber-700';
                textColor = 'text-neutral-900';
                subTextColor = 'text-neutral-700';
                dividerBorder = 'border-amber-800/20';
                badgeBg = 'linear-gradient(to right, #B45309, #D97706, #B45309)';
                badgeTextColor = 'text-white';
              } else if (isEmerald) {
                containerBg = 'bg-[#041D10]/92';
                containerBorder = 'border-emerald-500/70';
                glowBg = 'bg-emerald-500/25';
                quoteColor = 'text-emerald-400';
                textColor = 'text-white';
                subTextColor = 'text-emerald-100';
                dividerBorder = 'border-emerald-500/35';
                badgeBg = 'linear-gradient(to right, #059669, #34D399, #059669)';
                badgeTextColor = 'text-neutral-950';
              } else if (isCinematic) {
                containerBg = 'bg-black/55 backdrop-blur-sm';
                containerBorder = 'border-white/15';
                glowBg = 'bg-amber-400/10';
                quoteColor = 'text-yellow-400';
                textColor = 'text-white';
                subTextColor = 'text-yellow-200';
                dividerBorder = 'border-white/20';
                badgeBg = 'linear-gradient(to right, #D97706, #FBBF24, #D97706)';
                badgeTextColor = 'text-neutral-950';
              }

              return (
                <div
                  className="w-full mx-auto relative flex flex-col items-center"
                  style={{ maxWidth: boxMaxWidth }}
                >
                  {/* Top Badge: Attached directly to the top edge of the box, overlapping by half */}
                  <div
                    className="relative z-30 shadow-xl flex items-center justify-center"
                    style={{
                      marginBottom: `-${Math.round(20 * previewScale)}px`,
                    }}
                  >
                    <div
                      className={`inline-flex items-center justify-center font-black font-['Baloo_2'] tracking-wide border shadow-2xl ${badgeTextColor} whitespace-nowrap`}
                      style={{
                        height: `${Math.max(22, Math.round(52 * previewScale))}px`,
                        padding: `0 ${Math.max(10, Math.round(24 * previewScale))}px`,
                        fontSize: `${Math.max(9, Math.round(24 * previewScale))}px`,
                        borderRadius: '9999px',
                        borderWidth: `${Math.max(1.5, Math.round(3.5 * previewScale))}px`,
                        borderColor: '#FFFFFF',
                        background: badgeBg,
                      }}
                    >
                      <span>{card.morningBadgeText || '🌅 आज का विचार'}</span>
                    </div>
                  </div>

                  {/* Center Floating Card for the Thought */}
                  <div
                    className={`w-full ${containerBg} backdrop-blur-md border ${containerBorder} shadow-2xl flex flex-col items-center justify-center text-center relative`}
                    style={{
                      borderWidth: isCinematic ? '1px' : `${Math.max(1.5, Math.round(3 * previewScale))}px`,
                      borderRadius: `${Math.max(12, Math.round(32 * previewScale))}px`,
                      paddingTop: `${Math.max(14, Math.round(46 * previewScale))}px`,
                      paddingBottom: `${Math.max(10, Math.round(36 * previewScale))}px`,
                      paddingLeft: `${Math.max(10, Math.round(36 * previewScale))}px`,
                      paddingRight: `${Math.max(10, Math.round(36 * previewScale))}px`,
                      minHeight: minHeightStyle,
                    }}
                  >
                    {/* Soft warm radial glow */}
                    <div
                      className={`absolute top-0 left-1/2 -translate-x-1/2 ${glowBg} rounded-full blur-xl pointer-events-none`}
                      style={{
                        width: `${Math.round(280 * previewScale)}px`,
                        height: `${Math.round(120 * previewScale)}px`,
                      }}
                    />

                    {/* Decorative quotation mark */}
                    {card.morningShowQuotes !== false && (
                      <span
                        className={`font-serif ${quoteColor} leading-none select-none block drop-shadow`}
                        style={{
                          fontSize: `${Math.max(16, Math.round(50 * previewScale))}px`,
                          marginBottom: `${Math.max(2, Math.round(8 * previewScale))}px`,
                        }}
                      >
                        “
                      </span>
                    )}

                    {/* Main Thought / Message */}
                    <h1
                      className={`font-black tracking-normal leading-[1.36] text-center ${textColor} overflow-visible ${isIvory ? '' : 'drop-shadow-lg'}`}
                      style={{
                        fontSize: `${Math.max(10, Math.round(Math.max(36, Math.min(84, Math.round((card.headlineFontSize || 20) * 2.15))) * previewScale))}px`,
                        fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                      }}
                    >
                      {renderFormattedHeadline()}
                    </h1>

                    {/* Sub-takeaway or quote elaboration if present */}
                    {(card.morningThoughtQuote || card.morningTakeaway || card.morningSubIntro) && (
                      <div
                        className={`border-t ${dividerBorder} w-full relative`}
                        style={{
                          marginTop: `${Math.max(6, Math.round(18 * previewScale))}px`,
                          paddingTop: `${Math.max(6, Math.round(14 * previewScale))}px`,
                          borderTopWidth: `${Math.max(1, Math.round(2 * previewScale))}px`,
                          maxWidth: '92%',
                        }}
                      >
                        {/* Subtle center accent on partition line */}
                        <div
                          className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-yellow-400/80 rounded-full"
                          style={{
                            width: `${Math.round(96 * previewScale)}px`,
                            height: `${Math.max(1.5, Math.round(2.5 * previewScale))}px`,
                          }}
                        />
                        <p
                          className={`${subTextColor} font-semibold leading-[1.35] font-['Baloo_2'] text-center whitespace-pre-line ${isIvory ? '' : 'drop-shadow'}`}
                          style={{
                            fontSize: `${Math.max(11, Math.round(Math.max(22, Math.min(38, Math.round((card.morningSubQuoteFontSize || 14) * 1.85))) * previewScale))}px`,
                          }}
                        >
                          {card.morningThoughtQuote || card.morningTakeaway || card.morningSubIntro}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Footer Bar (Manual PNG or default) */}
          <FooterGraphic
            socialHandle={card.socialHandle}
            whatsappNumber={card.whatsappNumber}
            customFooterPng={getActiveFooterPng(card)}
            websiteUrl={card.websiteUrl}
            showWebsite={card.showWebsite}
            showMobileNumber={card.showMobileNumber}
            activeSocialIcons={card.activeSocialIcons}
            footerBgColor={card.footerBgColor}
            footerTextColor={card.footerTextColor}
            footerIconStyle={card.footerIconStyle}
            showMasterBranding={card.showMasterBranding}
            previewScale={previewScale}
          />
        </div>
      ) : card.frameDesign === 'jacket-epaper' ? (
        /* ================= E-PAPER JACKET (NEWSPAPER FRONT-PAGE 2-COLUMN ARTICLE) ================= */
        <div
          className="absolute inset-x-0 bottom-0 top-[58px] sm:top-[74px] z-20 flex flex-col justify-between pointer-events-none"
          style={{ backgroundColor: epaperPaperBg }}
        >
          {/* Universal Watermark overlay permanently eliminated */}
          {false && (card.showWatermark || card.showSuperBreakingWatermark || shouldShowAppWatermark()) && (
            <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden flex flex-col justify-around select-none">
              <div className="w-[200%] -ml-[50%] flex flex-col gap-8 -rotate-20">
                {[...Array(8)].map((_, rIdx) => (
                  <div key={rIdx} className="flex whitespace-nowrap gap-12 shrink-0">
                    {[...Array(8)].map((_, cIdx) => (
                      card.watermarkType === 'image' && card.watermarkImage ? (
                        <img
                          key={cIdx}
                          src={card.watermarkImage}
                          alt=""
                          className="object-contain"
                          style={{
                            width: `${Math.round((card.watermarkScale || 90) * 0.40)}px`,
                            opacity: card.watermarkOpacity ?? 0.12,
                          }}
                        />
                      ) : (
                        <span
                          key={cIdx}
                          className="font-black uppercase tracking-widest text-[12px]"
                          style={{
                            fontFamily: 'Arial, Helvetica, sans-serif',
                            color:
                              card.watermarkColor === 'black'
                                ? `rgba(0, 0, 0, ${card.watermarkOpacity ?? 0.12})`
                                : card.watermarkColor === 'red'
                                ? `rgba(220, 38, 38, ${card.watermarkOpacity ?? 0.12})`
                                : `rgba(0, 0, 0, ${card.watermarkOpacity ?? 0.10})`,
                          }}
                        >
                          {card.watermarkText || card.breakingWatermarkText || (shouldShowAppWatermark() ? 'AI NEWS MAKER APP' : 'BREAKING NEWS WALA')}
                        </span>
                      )
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Middle Newspaper Article Area: strictly inside header-to-footer safe zone */}
          <div
            ref={contentAreaRef}
            className="relative flex-1 flex flex-col justify-between px-4 sm:px-6 py-2.5 pointer-events-auto overflow-hidden text-neutral-900"
            style={{ backgroundColor: epaperPaperBg, fontFamily: epaperFontFamily }}
          >
            {/* Top Newspaper Masthead / Kicker & Headline */}
            <div className="w-full flex flex-col">
              {/* Kicker Ribbon */}
              <div className="flex items-center justify-between pb-1 border-b border-neutral-300">
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block bg-red-600 text-white font-black uppercase tracking-wider rounded px-1.5 py-0.5"
                    style={{
                      fontFamily: epaperFontFamily,
                      fontSize: `${Math.max(10, Math.round(18 * previewScale))}px`,
                    }}
                  >
                    {card.epaperKicker || 'विशेष रिपोर्ट'}
                  </span>
                  <span
                    className="font-bold text-neutral-600"
                    style={{
                      fontFamily: epaperFontFamily,
                      fontSize: `${Math.max(10, Math.round(18 * previewScale))}px`,
                    }}
                  >
                    • ई-पेपर विशेष संस्करण{card.epaperRniNumber ? ` • ${card.epaperRniNumber}` : ''}
                  </span>
                </div>
                <span
                  className="font-bold text-neutral-500"
                  style={{
                    fontFamily: epaperFontFamily,
                    fontSize: `${Math.max(10, Math.round(18 * previewScale))}px`,
                  }}
                >
                  {card.dateStr || getFormattedHindiDate()}
                </span>
              </div>
              {card.epaperSuvichar && (
                <div
                  className="w-full text-center py-0.5 bg-amber-50/90 border-b border-amber-300/70 text-red-800 font-bold truncate"
                  style={{
                    fontFamily: epaperFontFamily,
                    fontSize: `${Math.max(9.5, Math.round(16 * previewScale))}px`,
                  }}
                >
                  💡 सुविचार: {card.epaperSuvichar}
                </div>
              )}

              {/* Main Newspaper Headline (Line height & top padding prevent Hindi ascender clipping) */}
              <h1
                className="font-black text-neutral-950 leading-[1.32] tracking-tight pt-1 pb-0.5 line-clamp-2"
                style={{
                  fontFamily: epaperFontFamily,
                  fontSize: `${Math.max(13, Math.round((card.headlineFontSize || 26) * 1.28 * previewScale))}px`,
                }}
              >
                {card.epaperHeadline || card.headline}
              </h1>

              {/* Sub-headline */}
              {card.epaperSubHeadline && (
                <p
                  className="text-neutral-700 font-semibold leading-tight mb-1 line-clamp-2"
                  style={{
                    fontFamily: epaperFontFamily,
                    fontSize: `${Math.max(10.5, Math.round(20 * previewScale))}px`,
                  }}
                >
                  {card.epaperSubHeadline}
                </p>
              )}

              {/* Byline Bar: Left Reporter Name, Right Promotional Call-to-Action */}
              <div
                className="flex items-center justify-between py-0.5 border-y border-neutral-300 mb-1.5 font-bold text-neutral-800"
                style={{
                  fontFamily: epaperFontFamily,
                  fontSize: `${Math.max(10, Math.round(18 * previewScale))}px`,
                }}
              >
                <div className="flex items-center gap-1 truncate max-w-[55%]">
                  <span>✍️</span>
                  <span className="truncate">{card.epaperByline || 'विशेष संवाददाता'}</span>
                </div>
                <div className="text-red-600 font-bold text-right truncate max-w-[45%]">
                  {card.epaperPromoTagline || '📢 अब आप भी भेजें अपनी खबर हम तक'}
                </div>
              </div>
            </div>

            {/* Reusable Ad Box Helper */}
            {(() => null)()}
            {/* Photos & Multi-Column Story Content */}
            {(() => {
              const renderAdBox = (ad: any, customClass: string = '') => {
                if (!ad) return null;
                const isImage = ad.type === 'image' && ad.imageUrl;
                const isWishes = ad.templateType === 'wishes';
                const isNotice = ad.templateType === 'notice';
                const isCommercial = ad.templateType === 'commercial';

                if (isImage) {
                  const cropX = ad.crop?.x ?? 50;
                  const cropY = ad.crop?.y ?? 50;
                  const cropZoom = ad.crop?.zoom ?? 1;

                  return (
                    <div className={`relative border border-red-600 rounded bg-white overflow-hidden shadow-sm flex flex-col justify-center ${customClass}`}>
                      <img
                        src={ad.imageUrl}
                        alt="Ad Banner"
                        className="w-full h-full object-cover"
                        style={{
                          objectPosition: `${cropX}% ${cropY}%`,
                          transform: `scale(${cropZoom})`,
                          transformOrigin: `${cropX}% ${cropY}%`,
                        }}
                        onError={handleImgError}
                      />
                      <div className="absolute top-0.5 right-0.5 bg-red-600 text-white font-bold text-[8px] px-1 py-0.2 rounded shadow">
                        विज्ञापन
                      </div>
                    </div>
                  );
                }

                // Template Ad Box
                const bgClass = isWishes ? 'bg-amber-50/95 border-amber-500' : isNotice ? 'bg-slate-50 border-slate-700' : 'bg-red-50/90 border-red-600';
                const pillBg = isNotice ? 'bg-slate-800' : 'bg-red-600';
                const pillText = isWishes ? '💐 हार्दिक शुभकामनाएं' : isCommercial ? '🏢 व्यावसायिक विज्ञापन' : isNotice ? '📢 सार्वजनिक सूचना' : '📢 स्थान रिक्त है • विज्ञापन';
                const titleText = ad.title || (isWishes ? 'सफलता एवं उज्ज्वल भविष्य की अनंत बधाई' : isCommercial ? 'व्यावसायिक प्रचार-प्रसार हेतु संपर्क करें' : isNotice ? 'सर्वसाधारण को सूचित किया जाता है' : 'स्थान रिक्त है — विज्ञापन हेतु संपर्क करें');
                const phoneText = ad.phone ? `📞 ${ad.phone}` : (card.whatsappNumber ? `📞 ${card.whatsappNumber}` : '📞 96698-02408');

                return (
                  <div
                    className={`border-2 border-dashed p-1.5 rounded flex flex-col justify-between items-center text-center shadow-xs overflow-hidden ${bgClass} ${customClass}`}
                    style={{ fontFamily: epaperFontFamily }}
                  >
                    <div className="w-full flex flex-col items-center">
                      <span className={`${pillBg} text-white font-black text-[8px] px-1.5 py-0.5 rounded-full uppercase tracking-wider mb-0.5`}>
                        {pillText}
                      </span>
                      <p className="font-black text-neutral-900 leading-tight line-clamp-2" style={{ fontSize: `${Math.max(8.5, Math.round(15 * previewScale))}px` }}>
                        {titleText}
                      </p>
                      {ad.subtitle && (
                        <p className="text-neutral-600 text-[8px] font-medium mt-0.5 line-clamp-1">
                          {ad.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="w-full flex items-center justify-center gap-1 mt-0.5">
                      <span className="bg-white/95 border border-red-300 text-red-700 font-black text-[8px] px-1.5 py-0.5 rounded shadow-xs">
                        {phoneText}
                      </span>
                    </div>

                    {ad.sponsorName && (
                      <p className="text-neutral-500 text-[7.5px] font-semibold mt-0.5 truncate">
                        {ad.sponsorName}
                      </p>
                    )}
                  </div>
                );
              };

              const renderSecondaryStoryBox = (customClass: string = '') => {
                if (!card.epaperSecondaryStoryBody) return null;
                return (
                  <div
                    className={`bg-blue-50/80 border-l-3 border-l-blue-700 border border-blue-200 rounded p-1.5 shadow-sm flex flex-col justify-between overflow-hidden ${customClass}`}
                    style={{ fontFamily: epaperFontFamily }}
                  >
                    <div>
                      <div
                        className="font-black text-blue-900 flex items-center gap-1 mb-0.5 border-b border-blue-200 pb-0.5"
                        style={{ fontSize: `${Math.max(7.5, Math.round(16 * previewScale))}px` }}
                      >
                        <span>📰 {card.epaperSecondaryStoryTitle || 'संबंधित खबर / अन्य जानकारी'}</span>
                      </div>
                      <p
                        className="text-neutral-900 font-medium leading-snug line-clamp-5 whitespace-pre-line text-justify"
                        style={{ fontSize: `${Math.max(7, Math.round(14.5 * previewScale))}px` }}
                      >
                        {card.epaperSecondaryStoryBody}
                      </p>
                    </div>
                  </div>
                );
              };
              const renderLayoutContent = () => {
                const layout = card.epaperPhotoLayout || (
                  card.epaperPhotoCount === 0 ? '0_none' :
                  card.epaperPhotoCount === 2 ? '2_side' :
                  card.epaperPhotoCount === 3 ? '3_split' :
                  '1_top'
                );

              const mainCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
              const secondCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
              const thirdCrop = card.imagePositions?.third || { x: 50, y: 50, zoom: 1 };

              const getCropStyle = (crop: { x?: number; y?: number; zoom?: number }) => ({
                objectPosition: `${crop.x ?? 50}% ${crop.y ?? 50}%`,
                transform: `scale(${crop.zoom ?? 1})`,
                transformOrigin: `${crop.x ?? 50}% ${crop.y ?? 50}%`,
              });

              const heightClass =
                card.epaperPhotoHeightMode === 'compact'
                  ? 'h-20 sm:h-24'
                  : card.epaperPhotoHeightMode === 'tall'
                  ? 'h-32 sm:h-40'
                  : card.epaperPhotoHeightMode === 'extra-tall'
                  ? 'h-38 sm:h-46'
                  : 'h-26 sm:h-32';

              const renderHighlightsBox = (extraClass: string = '') => (
                <div
                  className={`bg-amber-50/80 border-l-3 border-l-red-600 border border-neutral-200 rounded p-1.5 shadow-sm flex flex-col justify-between ${extraClass}`}
                  style={{ fontFamily: epaperFontFamily }}
                >
                  <div>
                    <div
                      className="font-black text-red-700 uppercase tracking-wide flex items-center gap-1 mb-1 border-b border-red-200 pb-0.5"
                      style={{ fontSize: `${Math.max(7.5, Math.round(18 * previewScale))}px` }}
                    >
                      <span>📍</span>
                      <span className="truncate">{card.epaperHighlightsTitle || 'मुख्य बिंदु'}</span>
                    </div>
                    <ul className="space-y-1">
                      {(card.epaperHighlights && card.epaperHighlights.length > 0
                        ? card.epaperHighlights.slice(0, 4)
                        : [
                            'प्रशासनिक दल ने मौके पर पहुंचकर की त्वरित कार्रवाई',
                            'दोषियों के विरुद्ध सख्त वैधानिक धाराओं में केस दर्ज',
                          ]
                      ).map((hl, i) => (
                        <li
                          key={i}
                          className="text-neutral-900 font-bold flex items-start gap-1 leading-snug"
                          style={{ fontSize: `${Math.max(7, Math.round(16.5 * previewScale))}px` }}
                        >
                          <span className="text-red-600 font-black">•</span>
                          <span>{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );

              const renderQuoteBox = (extraClass: string = '') => (
                <div
                  className={`bg-red-50/90 border-l-3 border-l-red-600 border border-red-200 rounded p-1.5 shadow-sm flex flex-col justify-between ${extraClass}`}
                  style={{ fontFamily: epaperFontFamily }}
                >
                  <div>
                    <div
                      className="font-black text-red-800 flex items-center gap-1 mb-0.5 border-b border-red-200/80 pb-0.5"
                      style={{ fontSize: `${Math.max(7.5, Math.round(17 * previewScale))}px` }}
                    >
                      <span className="text-red-600 text-sm font-serif">“</span>
                      <span>बयान / प्रतिक्रिया</span>
                    </div>
                    <p
                      className="text-neutral-900 font-semibold italic leading-snug line-clamp-4"
                      style={{ fontSize: `${Math.max(7.5, Math.round(16 * previewScale))}px` }}
                    >
                      "{card.epaperQuoteText || 'जनहित और निष्पक्ष कार्रवाई के लिए प्रशासन पूरी तरह मुस्तैद है। किसी भी स्तर पर लापरवाही बर्दाश्त नहीं होगी।'}"
                    </p>
                  </div>
                  {(card.epaperQuoteSpeaker || card.epaperByline) && (
                    <p
                      className="text-red-700 font-black text-right mt-1 truncate"
                      style={{ fontSize: `${Math.max(6.5, Math.round(14.5 * previewScale))}px` }}
                    >
                      — {card.epaperQuoteSpeaker || card.epaperByline?.split('/')[0]?.trim()}
                    </p>
                  )}
                </div>
              );

              // Responsive, crisp newspaper story text size with justified margins matching CanvasExporter 100%
              const canvasFontSize = Math.max(14, Math.min(28, card.epaperFontSize || 17));
              const bodyFontSizePx = Math.max(8.5, Math.round(canvasFontSize * previewScale));
              const bodyLineHPx = Math.round(bodyFontSizePx * 1.38);
              const fullArticle = card.epaperArticleBody || 'जिले में प्रशासन और पुलिस की संयुक्त टीम ने बड़ी कार्रवाई करते हुए स्थिति को नियंत्रित किया। ग्रामीणों की शिकायतों के आधार पर वरिष्ठ अधिकारियों ने संयुक्त दल गठित कर मौके पर पहुंचकर जांच की और आवश्यक दिशा-निर्देश दिए।';

              const dropCapClass = hasDropCap
                ? 'first-letter:float-left first-letter:text-2xl sm:first-letter:text-3xl first-letter:font-black first-letter:mr-1.5 first-letter:text-red-700 first-letter:leading-none'
                : '';

              const renderStorySection = () => {
                const storyLayoutMode = card.epaperStoryLayout || '2_equal_cols';

                // 1. Option: 2 Equal Columns (Continuous story flowing directly below both photos, 100% Justified)
                if (storyLayoutMode === '2_equal_cols') {
                  const totalLen = fullArticle.length;
                  const isBalanced = card.epaperBalanceColumns !== false;
                  const splitRatio = isBalanced ? 0.50 : 0.60;
                  let splitIndex = Math.floor(totalLen * splitRatio);
                  const nextSpace = fullArticle.indexOf(' ', splitIndex);
                  if (nextSpace !== -1 && nextSpace < splitIndex + 30) {
                    splitIndex = nextSpace;
                  }
                  const col1Text = fullArticle.slice(0, splitIndex).trim();
                  const col2Text = fullArticle.slice(splitIndex).trim();
                  const showAdInCol2 = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');

                  return (
                    <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                      <div className="grid grid-cols-2 gap-3 flex-1 min-h-0 overflow-hidden text-neutral-900" style={{ fontFamily: epaperFontFamily }}>
                        <div
                          className="flex flex-col font-semibold overflow-hidden border-r border-neutral-200 pr-2"
                          style={{
                            textAlign: 'justify',
                            textJustify: 'inter-word',
                            fontSize: `${bodyFontSizePx}px`,
                            lineHeight: `${bodyLineHPx}px`,
                          }}
                        >
                          <p className={`whitespace-pre-line ${dropCapClass}`}>
                            {col1Text}
                          </p>
                        </div>
                        <div
                          className="flex flex-col justify-between font-semibold overflow-hidden pl-0.5"
                          style={{
                            textAlign: 'justify',
                            textJustify: 'inter-word',
                            fontSize: `${bodyFontSizePx}px`,
                            lineHeight: `${bodyLineHPx}px`,
                          }}
                        >
                          <p className="whitespace-pre-line flex-1 overflow-hidden">
                            {col2Text}
                          </p>
                          {/* Optional Secondary Story or Auto-Fill Ad Box in empty Column space */}
                          {card.epaperSecondaryStoryBody ? (
                            <div className="mt-1 shrink-0">
                              {renderSecondaryStoryBox('w-full')}
                            </div>
                          ) : showAdInCol2 ? (
                            <div className="mt-1 shrink-0">
                              {renderAdBox(card.epaperAd, 'w-full min-h-[65px]')}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                }

                // 2. Option: 2 Columns with Leader Quote Call-out
                if (storyLayoutMode === '2_cols_with_quote') {
                  const totalLen = fullArticle.length;
                  const isBalanced = card.epaperBalanceColumns !== false;
                  const splitRatio = isBalanced ? 0.56 : 0.72;
                  let splitIndex = Math.floor(totalLen * splitRatio);
                  const nextSpace = fullArticle.indexOf(' ', splitIndex);
                  if (nextSpace !== -1 && nextSpace < splitIndex + 30) {
                    splitIndex = nextSpace;
                  }
                  const col1Text = fullArticle.slice(0, splitIndex).trim();
                  const col2Text = fullArticle.slice(splitIndex).trim();

                  const shouldRenderAdInCol2 = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
                  const shouldRenderSecondaryStory = !!card.epaperSecondaryStoryBody;

                  return (
                    <div className="grid grid-cols-12 gap-2 flex-1 min-h-0 overflow-hidden text-neutral-800" style={{ fontFamily: epaperFontFamily }}>
                      <div
                        className="col-span-6 flex flex-col font-semibold text-neutral-900 overflow-hidden border-r border-neutral-200 pr-1.5"
                        style={{
                          textAlign: 'justify',
                          textJustify: 'inter-word',
                          fontSize: `${bodyFontSizePx}px`,
                          lineHeight: `${bodyLineHPx}px`,
                        }}
                      >
                        <p className={`whitespace-pre-line ${dropCapClass}`}>
                          {col1Text}
                        </p>
                      </div>
                      <div className="col-span-6 flex flex-col justify-between overflow-hidden gap-1.5">
                        {renderQuoteBox('shrink-0')}
                        
                        {col2Text && (
                          <div
                            className="flex-1 font-semibold text-neutral-900 overflow-hidden"
                            style={{
                              textAlign: 'justify',
                              textJustify: 'inter-word',
                              fontSize: `${bodyFontSizePx}px`,
                              lineHeight: `${bodyLineHPx}px`,
                            }}
                          >
                            <p className="whitespace-pre-line">
                              {col2Text}
                            </p>
                          </div>
                        )}

                        {shouldRenderSecondaryStory ? (
                          renderSecondaryStoryBox('shrink-0')
                        ) : shouldRenderAdInCol2 ? (
                          renderAdBox(card.epaperAd, 'shrink-0 min-h-[65px]')
                        ) : (!col2Text || shouldRenderAdInCol2 || card.epaperAd?.showAd !== false) ? (
                          renderAdBox(card.epaperAd || {
                            type: 'template',
                            templateType: 'classified',
                            title: 'स्थान रिक्त है - विज्ञापन हेतु संपर्क करें',
                            subtitle: 'ई-पेपर विशेष संस्करण में प्रचार प्रसार के लिए',
                            phone: card.whatsappNumber || '96698-02408',
                            sponsorName: card.channelNameHi || card.brandName || 'डिजिटल न्यूज़ नेटवर्क',
                          }, 'shrink-0 min-h-[65px]')
                        ) : null}
                      </div>
                    </div>
                  );
                }

                // 3. Option: 2 Columns with Highlights Box
                if (storyLayoutMode === '2_cols_with_highlights') {
                  const halfLen = Math.floor(fullArticle.length * 0.52);
                  const col1Text = fullArticle.slice(0, halfLen);
                  const col2Text = fullArticle.slice(halfLen);

                  return (
                    <div className="grid grid-cols-12 gap-2 flex-1 min-h-0 overflow-hidden text-neutral-800" style={{ fontFamily: epaperFontFamily }}>
                      <div
                        className="col-span-6 flex flex-col font-semibold text-neutral-900 overflow-hidden border-r border-neutral-200 pr-1.5"
                        style={{
                          textAlign: 'justify',
                          textJustify: 'inter-word',
                          fontSize: `${bodyFontSizePx}px`,
                          lineHeight: `${bodyLineHPx}px`,
                        }}
                      >
                        <p className={`whitespace-pre-line ${dropCapClass}`}>
                          {col1Text}
                        </p>
                      </div>
                      <div className="col-span-6 flex flex-col justify-between overflow-hidden gap-1.5">
                        <div
                          className="flex-1 font-semibold text-neutral-900 overflow-hidden"
                          style={{
                            textAlign: 'justify',
                            textJustify: 'inter-word',
                            fontSize: `${bodyFontSizePx}px`,
                            lineHeight: `${bodyLineHPx}px`,
                          }}
                        >
                          <p className="whitespace-pre-line">
                            {col2Text}
                          </p>
                        </div>
                        {renderHighlightsBox('shrink-0')}
                      </div>
                    </div>
                  );
                }

                // 4. Option: Classic (Left Main Story ~58% width, Right Highlights Box + Optional Ad)
                const showRightAd = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
                return (
                  <div className="grid grid-cols-12 gap-2 flex-1 min-h-0 overflow-hidden text-neutral-800" style={{ fontFamily: epaperFontFamily }}>
                    <div
                      className="col-span-7 flex flex-col justify-between overflow-hidden"
                      style={{
                        textAlign: 'justify',
                        textJustify: 'inter-word',
                        fontSize: `${bodyFontSizePx}px`,
                        lineHeight: `${bodyLineHPx}px`,
                      }}
                    >
                      <p className={`text-neutral-900 font-semibold whitespace-pre-line ${dropCapClass}`}>
                        {fullArticle}
                      </p>
                    </div>
                    <div className="col-span-5 flex flex-col justify-between overflow-hidden gap-1.5">
                      <div className={showRightAd ? 'shrink-0' : 'h-full overflow-hidden'}>
                        {renderHighlightsBox(showRightAd ? 'h-auto' : 'h-full')}
                      </div>
                      {showRightAd && (
                        <div className="flex-1 min-h-[85px] overflow-hidden flex flex-col justify-end">
                          {renderAdBox(card.epaperAd, 'w-full h-full min-h-[85px]')}
                        </div>
                      )}
                      {card.epaperSecondaryStoryBody && renderSecondaryStoryBox('shrink-0')}
                    </div>
                  </div>
                );
              };

              // 1. Layout: 1_below_highlights (Left: 100% full story height; Right: Highlights on top + Photo 1 below)
              if (layout === '1_below_highlights' && card.images?.main) {
                return (
                  <div className="flex-1 grid grid-cols-12 gap-2 overflow-hidden text-neutral-800" style={{ fontFamily: epaperFontFamily }}>
                    <div
                      className="col-span-7 flex flex-col justify-between leading-relaxed overflow-hidden"
                      style={{
                        textAlign: 'justify',
                        textJustify: 'inter-word',
                        fontSize: `${bodyFontSizePx}px`,
                      }}
                    >
                      <p className={`text-neutral-900 font-semibold leading-relaxed whitespace-pre-line ${dropCapClass}`}>
                        {fullArticle}
                      </p>
                    </div>
                    <div className="col-span-5 flex flex-col justify-between overflow-hidden gap-1.5">
                      <div className="flex-1 overflow-hidden">
                        {renderHighlightsBox('h-full')}
                      </div>
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm shrink-0">
                        <div className="w-full h-20 sm:h-26 overflow-hidden rounded-sm bg-neutral-200">
                          <img
                            src={card.images.main}
                            alt="News Photo"
                            className="w-full h-full object-cover transition-transform"
                            style={getCropStyle(mainCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption && (
                          <p
                            className="text-neutral-600 font-medium italic mt-0.5 px-0.5 line-clamp-1"
                            style={{
                              fontFamily: epaperFontFamily,
                              fontSize: `${Math.max(6.5, Math.round(15 * previewScale))}px`,
                            }}
                          >
                            📷 {card.epaperPhotoCaption}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // 2. Layout: 1_thumb_left (Left: compact thumbnail with story below; Right: full highlights box OR highlights on top + Ad on bottom)
              if (layout === '1_thumb_left' && card.images?.main) {
                const showRightAd = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
                return (
                  <div className="flex-1 grid grid-cols-12 gap-2 overflow-hidden text-neutral-800" style={{ fontFamily: epaperFontFamily }}>
                    <div className="col-span-7 flex flex-col overflow-hidden leading-relaxed gap-1.5">
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm shrink-0">
                        <div className="w-full h-18 sm:h-22 overflow-hidden rounded-sm bg-neutral-200">
                          <img
                            src={card.images.main}
                            alt="News Photo"
                            className="w-full h-full object-cover transition-transform"
                            style={getCropStyle(mainCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption && (
                          <p
                            className="text-neutral-600 font-medium italic mt-0.5 px-0.5 line-clamp-1"
                            style={{
                              fontFamily: epaperFontFamily,
                              fontSize: `${Math.max(6.5, Math.round(15 * previewScale))}px`,
                            }}
                          >
                            📷 {card.epaperPhotoCaption}
                          </p>
                        )}
                      </div>
                      <div
                        className="flex-1 overflow-hidden"
                        style={{
                          textAlign: 'justify',
                          textJustify: 'inter-word',
                          fontSize: `${bodyFontSizePx}px`,
                          lineHeight: `${bodyLineHPx}px`,
                        }}
                      >
                        <p className={`text-neutral-900 font-semibold leading-relaxed whitespace-pre-line ${dropCapClass}`}>
                          {fullArticle}
                        </p>
                      </div>
                    </div>
                    <div className="col-span-5 flex flex-col justify-between overflow-hidden gap-1.5">
                      <div className={showRightAd ? 'shrink-0' : 'h-full overflow-hidden'}>
                        {renderHighlightsBox(showRightAd ? 'h-auto' : 'h-full')}
                      </div>
                      {showRightAd && (
                        <div className="flex-1 min-h-[85px] overflow-hidden flex flex-col justify-end">
                          {renderAdBox(card.epaperAd, 'w-full h-full min-h-[85px]')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              // 3. Layout: 2_column_bottom (Story & Highlights on top; 2 Photos strictly anchored at bottom above footer)
              if (layout === '2_column_bottom') {
                return (
                  <div className="flex-1 flex flex-col justify-between overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-hidden mb-1">
                      {renderStorySection()}
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1.5 shrink-0">
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                        <div className="w-full h-14 sm:h-18 overflow-hidden rounded-sm bg-neutral-200">
                          <img
                            src={card.images?.second || card.images?.main || ''}
                            alt="Photo 1"
                            className="w-full h-full object-cover transition-transform"
                            style={getCropStyle(secondCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption2 && (
                          <p
                            className="text-neutral-600 italic truncate mt-0.5 px-0.5"
                            style={{
                              fontFamily: epaperFontFamily,
                              fontSize: `${Math.max(6, Math.round(14 * previewScale))}px`,
                            }}
                          >
                            📷 {card.epaperPhotoCaption2}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                        <div className="w-full h-14 sm:h-18 overflow-hidden rounded-sm bg-neutral-200">
                          <img
                            src={card.images?.third || card.images?.second || card.images?.main || ''}
                            alt="Photo 2"
                            className="w-full h-full object-cover transition-transform"
                            style={getCropStyle(thirdCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption3 && (
                          <p
                            className="text-neutral-600 italic truncate mt-0.5 px-0.5"
                            style={{
                              fontFamily: epaperFontFamily,
                              fontSize: `${Math.max(6, Math.round(14 * previewScale))}px`,
                            }}
                          >
                            📷 {card.epaperPhotoCaption3}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // Standard Top Photos Layouts (1_top, 2_side, 3_split, 1_top_2_bottom, 0_none)
              return (
                <div className="flex-1 flex flex-col justify-between overflow-hidden" style={{ fontFamily: epaperFontFamily }}>
                  {/* Top Photo Section */}
                  {card.images?.main && layout !== '0_none' && (
                    <div className="w-full mb-1.5 shrink-0">
                      {layout === '1_top' && (
                        <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                          <div className={`w-full ${heightClass} overflow-hidden rounded-sm bg-neutral-200`}>
                            <img
                              src={card.images.main}
                              alt="E-Paper News"
                              className="w-full h-full object-cover transition-transform"
                              style={getCropStyle(mainCrop)}
                            />
                          </div>
                          {card.epaperPhotoCaption && (
                            <p
                              className="text-neutral-600 font-medium italic mt-0.5 px-1 line-clamp-1"
                              style={{
                                fontFamily: epaperFontFamily,
                                fontSize: `${Math.max(6.5, Math.round(16 * previewScale))}px`,
                              }}
                            >
                              📷 {card.epaperPhotoCaption}
                            </p>
                          )}
                        </div>
                      )}

                      {layout === '2_side' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                            <div className={`w-full ${heightClass} overflow-hidden rounded-sm bg-neutral-200`}>
                              <img
                                src={card.images.main}
                                alt="Photo 1"
                                className="w-full h-full object-cover transition-transform"
                                style={getCropStyle(mainCrop)}
                              />
                            </div>
                            {card.epaperPhotoCaption && (
                              <p
                                className="text-neutral-600 font-medium italic mt-0.5 px-0.5 line-clamp-1"
                                style={{
                                  fontFamily: epaperFontFamily,
                                  fontSize: `${Math.max(6, Math.round(15 * previewScale))}px`,
                                }}
                              >
                                📷 {card.epaperPhotoCaption}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                            <div className={`w-full ${heightClass} overflow-hidden rounded-sm bg-neutral-200`}>
                              <img
                                src={card.images?.second || card.images?.main || ''}
                                alt="Photo 2"
                                className="w-full h-full object-cover transition-transform"
                                style={getCropStyle(secondCrop)}
                              />
                            </div>
                            {card.epaperPhotoCaption2 && (
                              <p
                                className="text-neutral-600 font-medium italic mt-0.5 px-0.5 line-clamp-1"
                                style={{
                                  fontFamily: epaperFontFamily,
                                  fontSize: `${Math.max(6, Math.round(15 * previewScale))}px`,
                                }}
                              >
                                📷 {card.epaperPhotoCaption2}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {layout === '3_split' && (
                        <div className="grid grid-cols-12 gap-1.5">
                          <div className="col-span-7 flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                            <div className={`w-full ${heightClass} overflow-hidden rounded-sm bg-neutral-200`}>
                              <img
                                src={card.images?.main || ''}
                                alt="Photo 1"
                                className="w-full h-full object-cover transition-transform"
                                style={getCropStyle(mainCrop)}
                              />
                            </div>
                            {card.epaperPhotoCaption && (
                              <p
                                className="text-neutral-600 font-medium italic mt-0.5 px-0.5 line-clamp-1"
                                style={{
                                  fontFamily: epaperFontFamily,
                                  fontSize: `${Math.max(6, Math.round(15 * previewScale))}px`,
                                }}
                              >
                                📷 {card.epaperPhotoCaption}
                              </p>
                            )}
                          </div>
                          <div className="col-span-5 flex flex-col gap-1.5">
                            <div className="flex-1 flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                              <div className="w-full h-11 sm:h-14 overflow-hidden rounded-sm bg-neutral-200">
                                <img
                                  src={card.images?.second || card.images?.main || ''}
                                  alt="Photo 2"
                                  className="w-full h-full object-cover transition-transform"
                                  style={getCropStyle(secondCrop)}
                                />
                              </div>
                            </div>
                            <div className="flex-1 flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                              <div className="w-full h-11 sm:h-14 overflow-hidden rounded-sm bg-neutral-200">
                                <img
                                  src={card.images?.third || card.images?.main || ''}
                                  alt="Photo 3"
                                  className="w-full h-full object-cover transition-transform"
                                  style={getCropStyle(thirdCrop)}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {layout === '1_top_2_bottom' && (
                        <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-1 shadow-sm">
                          <div className="w-full h-16 sm:h-20 overflow-hidden rounded-sm bg-neutral-200">
                            <img
                              src={card.images?.main || ''}
                              alt="Top Photo"
                              className="w-full h-full object-cover transition-transform"
                              style={getCropStyle(mainCrop)}
                            />
                          </div>
                          {card.epaperPhotoCaption && (
                            <p
                              className="text-neutral-600 font-medium italic mt-0.5 px-1 line-clamp-1 text-[6.5px]"
                              style={{ fontFamily: epaperFontFamily }}
                            >
                              📷 {card.epaperPhotoCaption}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dynamic Story & Highlights / Multi-Column Section */}
                  <div className="flex-1 min-h-0 overflow-hidden mb-1 flex flex-col">
                    {renderStorySection()}
                  </div>

                  {/* Bottom Photos for 1_top_2_bottom */}
                  {layout === '1_top_2_bottom' && (
                    <div className="grid grid-cols-2 gap-1.5 mt-1.5 shrink-0">
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-0.5">
                        <div className="w-full h-11 sm:h-13 overflow-hidden rounded bg-neutral-200">
                          <img
                            src={card.images?.second || card.images?.main || ''}
                            alt="Bottom Photo 1"
                            className="w-full h-full object-cover"
                            style={getCropStyle(secondCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption2 && (
                          <p className="text-neutral-600 italic text-[6px] truncate mt-0.5" style={{ fontFamily: epaperFontFamily }}>
                            📷 {card.epaperPhotoCaption2}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col bg-neutral-100 border border-neutral-300 rounded p-0.5">
                        <div className="w-full h-11 sm:h-13 overflow-hidden rounded bg-neutral-200">
                          <img
                            src={card.images?.third || card.images?.second || card.images?.main || ''}
                            alt="Bottom Photo 2"
                            className="w-full h-full object-cover"
                            style={getCropStyle(thirdCrop)}
                          />
                        </div>
                        {card.epaperPhotoCaption3 && (
                          <p className="text-neutral-600 italic text-[6px] truncate mt-0.5" style={{ fontFamily: epaperFontFamily }}>
                            📷 {card.epaperPhotoCaption3}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div
                ref={bodyAreaRef}
                className="flex-1 flex flex-col min-h-0 overflow-hidden relative justify-between"
              >
                {/* Photo & Story layout */}
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  {renderLayoutContent()}
                </div>

                {/* Bottom Strip Advertisement (Always pinned at bottom, story sits cleanly above it) */}
                {card.epaperAd?.showAd && card.epaperAd.placement === 'bottom_strip' && (
                  <div className="w-full shrink-0 pt-1.5 z-10">
                    {renderAdBox(card.epaperAd, 'w-full h-14 sm:h-18')}
                  </div>
                )}

                {/* Second Ad: Bottom Strip */}
                {card.epaperSecondAd?.showAd && card.epaperSecondAd.placement === 'bottom_strip' && (
                  <div className="w-full shrink-0 pt-1.5 z-10">
                    {renderAdBox(card.epaperSecondAd, 'w-full h-14 sm:h-18')}
                  </div>
                )}

                {/* Movable Advertisement 1 overlay inside the content area */}
                {card.epaperAd?.showAd && card.epaperAd.placement === 'movable' && (
                  <div
                    className="absolute z-30 cursor-move select-none group border-2 border-red-500/80 hover:border-red-600 rounded shadow-md bg-white transition-shadow"
                    style={{
                      left: `${card.epaperAd.x ?? 50}%`,
                      top: `${card.epaperAd.y ?? 60}%`,
                      width: `${card.epaperAd.width ?? 45}%`,
                      height: `${card.epaperAd.height ?? 25}%`,
                    }}
                    onMouseDown={(e) => handleAdMouseDown(e, 'ad1')}
                  >
                    <div className="w-full h-full relative overflow-hidden">
                      {renderAdBox(card.epaperAd, 'w-full h-full')}
                      <div className="absolute top-1 left-1 bg-neutral-950/80 text-white text-[8px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 pointer-events-none z-30">
                        <span>✥ ड्रैग करें</span>
                      </div>
                      {/* Bottom-right corner resize handle */}
                      <div
                        className="absolute bottom-0 right-0 w-4 h-4 bg-red-600 text-white cursor-se-resize flex items-center justify-center text-[9px] font-black z-40 rounded-tl shadow"
                        title="साइज बदलने के लिए खींचें"
                        onMouseDown={(e) => handleResizeMouseDown(e, 'ad1')}
                      >
                        ↘
                      </div>
                    </div>
                  </div>
                )}

                {/* Movable Advertisement 2 overlay inside the content area */}
                {card.epaperSecondAd?.showAd && card.epaperSecondAd.placement === 'movable' && (
                  <div
                    className="absolute z-30 cursor-move select-none group border-2 border-amber-500/90 hover:border-amber-600 rounded shadow-md bg-white transition-shadow"
                    style={{
                      left: `${card.epaperSecondAd.x ?? 52}%`,
                      top: `${card.epaperSecondAd.y ?? 68}%`,
                      width: `${card.epaperSecondAd.width ?? 44}%`,
                      height: `${card.epaperSecondAd.height ?? 22}%`,
                    }}
                    onMouseDown={(e) => handleAdMouseDown(e, 'ad2')}
                  >
                    <div className="w-full h-full relative overflow-hidden">
                      {renderAdBox(card.epaperSecondAd, 'w-full h-full')}
                      <div className="absolute top-1 left-1 bg-amber-600 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow flex items-center gap-0.5 pointer-events-none z-30">
                        <span>✥ विज्ञापन 2</span>
                      </div>
                      {/* Bottom-right corner resize handle */}
                      <div
                        className="absolute bottom-0 right-0 w-4 h-4 bg-amber-600 text-white cursor-se-resize flex items-center justify-center text-[9px] font-black z-40 rounded-tl shadow"
                        title="साइज बदलने के लिए खींचें"
                        onMouseDown={(e) => handleResizeMouseDown(e, 'ad2')}
                      >
                        ↘
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
          </div>

          {/* Yellow/Custom Footer Graphic at Bottom */}
          <FooterGraphic
            socialHandle={card.socialHandle}
            whatsappNumber={card.whatsappNumber}
            customFooterPng={getActiveFooterPng(card)}
            websiteUrl={card.websiteUrl}
            showWebsite={card.showWebsite}
            showMobileNumber={card.showMobileNumber}
            activeSocialIcons={card.activeSocialIcons}
            footerBgColor={card.footerBgColor}
            footerTextColor={card.footerTextColor}
            footerIconStyle={card.footerIconStyle}
            showMasterBranding={card.showMasterBranding}
            previewScale={previewScale}
          />
        </div>
      ) : card.frameDesign === 'jacket-text-breaking' ? (
        /* ================= TEXT BREAKING JACKET (EXCLUSIVE TEXT-ONLY) ================= */
        <div className="absolute inset-x-0 bottom-0 top-[66px] sm:top-[80px] z-20 flex flex-col justify-between">
          {/* Middle Main Content: 3D Breaking News Badge + Centered Partition Line + Headline */}
          <div className="flex-1 flex flex-col justify-start items-center px-4 sm:px-8 pt-2 sm:pt-3 pb-2">
            {/* 3D Breaking News Badge (Moved upwards closer to header) */}
            <div className="mb-2">
              <TextBreakingBadge
                style={card.textBreakingStyle || 'breaking-3d-en'}
                customTitle={card.textBreakingCustomTitle}
                titleSize={card.textBreakingTitleSize}
              />
            </div>

            {/* Centered Partition Line (Elegant middle divider, not full width) */}
            <div className="flex items-center justify-center gap-2 mb-3 sm:mb-4 w-full max-w-[42%] mx-auto">
              <div className="h-[2px] sm:h-[2.5px] flex-1 bg-gradient-to-r from-transparent via-red-600 to-red-600 rounded-full" />
              <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rotate-45 bg-red-600 shrink-0 shadow-sm" />
              <div className="h-[2px] sm:h-[2.5px] flex-1 bg-gradient-to-r from-red-600 via-red-600 to-transparent rounded-full" />
            </div>

            {/* Centered Headline with highlighted words in red */}
            <div className="flex-1 flex items-center justify-center w-full max-w-[96%] mx-auto px-2">
              <h1
                className="font-black tracking-normal leading-[1.3] text-center overflow-visible text-neutral-950"
                style={{
                  fontSize: `${Math.round(effectivePreviewFontSize * 1.15)}px`,
                  fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                }}
              >
                {renderFormattedHeadline()}
              </h1>
            </div>
          </div>

          {/* Above Footer: Location & "पूरी खबर डिस्क्रिप्शन में" Strip */}
          <div className="flex flex-col justify-end w-full">
            <div className="flex items-center justify-between px-3 sm:px-6 mb-2">
              {/* Location Badge (Left) */}
              {card.showLocation !== false && card.location ? (
                <div
                  className="bg-red-600 border border-red-500/90 text-white rounded px-2 sm:px-2.5 flex items-center gap-1 shadow-md shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                  style={{
                    height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                    fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                  }}
                >
                  <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white fill-white shrink-0" />
                  <span className="font-black font-['Baloo_2'] tracking-wide truncate">
                    {formatCleanLocationText(card.location)}
                  </span>
                </div>
              ) : (
                <div />
              )}

              {/* Callout Tag: "🔴 पूरी खबर..." (Right) */}
              {card.showCallout && card.calloutTag?.replace('🔴', '').trim() && (
                <div
                  className="bg-white border-2 border-yellow-400 rounded px-2 sm:px-2.5 shadow-md flex items-center gap-1 shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                  style={{
                    height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                    fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                  }}
                >
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                  <span className="text-neutral-950 font-black font-['Baloo_2'] truncate">
                    {card.calloutTag.replace('🔴', '').trim()}
                  </span>
                </div>
              )}
            </div>

            {/* Yellow Footer Graphic */}
            <FooterGraphic
              socialHandle={card.socialHandle}
              channelName={card.channelNameEn || card.channelNameHi || card.brandName}
              whatsappNumber={card.whatsappNumber}
              customFooterPng={getActiveFooterPng(card)}
              websiteUrl={card.websiteUrl}
              showWebsite={card.showWebsite}
              showMobileNumber={card.showMobileNumber}
              activeSocialIcons={card.activeSocialIcons}
              footerBgColor={card.footerBgColor}
              footerTextColor={card.footerTextColor}
              footerIconStyle={card.footerIconStyle}
              showMasterBranding={card.showMasterBranding}
              previewScale={previewScale}
            />
          </div>
        </div>
      ) : card.frameDesign === 'jacket-breaking-red' ? (
        /* ================= SUPER BREAKING JACKET LAYOUT ================= */
        <div className="absolute bottom-0 inset-x-0 z-20 flex flex-col justify-end">
          {/* A. Location & Callout Tag floating ABOVE the Breaking News ribbon or resting above white box if ribbon is hidden */}
          <div className={`flex items-center justify-between px-3 sm:px-6 pointer-events-none ${card.showBreakingRibbon === false ? 'mb-1.5' : 'mb-2'}`}>
            {/* Location Badge (Left) */}
            {card.location ? (
              <div
                className="bg-red-600 border border-red-500/90 text-white rounded px-2 sm:px-2.5 flex items-center gap-1 shadow-[0_4px_12px_rgba(0,0,0,0.6)] shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden pointer-events-auto"
                style={{
                  height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                  fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                }}
              >
                <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white fill-white shrink-0" />
                <span className="font-black font-['Baloo_2'] tracking-wide truncate">
                  {formatCleanLocationText(card.location)}
                </span>
              </div>
            ) : (
              <div />
            )}

            {/* Callout Tag (Right) */}
            {card.showCallout && card.calloutTag?.replace('🔴', '').trim() && (
              <div
                className="bg-white border-2 border-yellow-400 rounded px-2 sm:px-2.5 shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center gap-1 shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden pointer-events-auto"
                style={{
                  height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                  fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                }}
              >
                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                <span className="text-neutral-950 font-black font-['Baloo_2'] truncate">
                  {card.calloutTag.replace('🔴', '').trim()}
                </span>
              </div>
            )}
          </div>

          {/* B. BREAKING NEWS Ribbon (Centered, 70% width, half-in half-out of white box) - Can be hidden by editor */}
          {card.showBreakingRibbon !== false && (
            <div className="relative w-full z-25 flex justify-center items-center select-none -mb-2 px-6">
              <img
                src={card.customBreakingRibbonPng || '/assets/breaking_news_ribbon.svg'}
                alt="BREAKING NEWS"
                className="h-auto object-contain filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.30)] transition-all"
                style={{
                  width: '70%',
                  maxWidth: '440px',
                }}
              />
            </div>
          )}

          {/* Wrapper for Bottom White Headline Plate + Footer (Measured by bottomPlateRef) */}
          <div ref={bottomPlateRef} className="w-full flex flex-col z-20">
            {/* C. Solid Pure White Background with Headline positioned closer to Footer, removing unwanted space */}
            <div
              className="bg-white pb-1.5 sm:pb-2 shadow-xl flex flex-col justify-end border-t border-neutral-200"
              style={{
                paddingLeft: `${effectivePaddingX}px`,
                paddingRight: `${effectivePaddingX}px`,
                paddingTop: card.showBreakingRibbon === false ? '14px' : '36px',
              }}
            >
              <h1
                className="font-black tracking-normal leading-[1.34] text-[#0A0A0A] text-center"
                style={{
                  fontSize: `${effectivePreviewFontSize}px`,
                  fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                }}
              >
                {renderFormattedHeadline()}
              </h1>
            </div>

            {/* D. Yellow Footer Graphic */}
            <FooterGraphic
              socialHandle={card.socialHandle}
              channelName={card.channelNameEn || card.channelNameHi || card.brandName}
              whatsappNumber={card.whatsappNumber}
              customFooterPng={getActiveFooterPng(card)}
              websiteUrl={card.websiteUrl}
              showWebsite={card.showWebsite}
              showMobileNumber={card.showMobileNumber}
              activeSocialIcons={card.activeSocialIcons}
              footerBgColor={card.footerBgColor}
              footerTextColor={card.footerTextColor}
              footerIconStyle={card.footerIconStyle}
              showMasterBranding={card.showMasterBranding}
              previewScale={previewScale}
            />
          </div>
        </div>
      ) : card.frameDesign === 'jacket-quote' ? (
        /* ================= QUOTE (बयान) JACKET LAYOUT (52/48 split, Centered Statement) ================= */
        (() => {
          const effectiveSpeaker = getEffectiveSpeaker(card.speakerName, card.speakerTitle, card.headline);
          const hasSpeaker = Boolean(effectiveSpeaker.name);

          return (
            <div className="absolute bottom-0 inset-x-0 top-[52%] z-20 flex flex-col justify-between bg-black">
              {/* Top Strip: Location (Left) & Callout Tag (Right) floating on photo above black plate */}
              <div className="absolute top-[-36px] sm:top-[-40px] inset-x-0 flex items-center justify-between px-3 sm:px-4 z-20 pointer-events-none">
                {card.showLocation !== false && card.location ? (
                  <div
                    className="bg-red-600 border border-red-500/90 text-white rounded px-2 sm:px-2.5 flex items-center gap-1 shadow-[0_4px_12px_rgba(0,0,0,0.6)] shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                    style={{
                      height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                      fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                    }}
                  >
                    <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white fill-white shrink-0" />
                    <span className="font-black font-['Baloo_2'] tracking-wide truncate">
                      {card.location}
                    </span>
                  </div>
                ) : (
                  <div />
                )}

                {card.showCallout && card.calloutTag?.replace('🔴', '').trim() ? (
                  <div
                    className="bg-white border-2 border-yellow-400 rounded px-2 sm:px-2.5 shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center gap-1 shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                    style={{
                      height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                      fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                    }}
                  >
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                    <span className="text-neutral-950 font-black font-['Baloo_2'] truncate">
                      {card.calloutTag.replace('🔴', '').trim()}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Main Statement Container - perfectly distributed in black area */}
              <div className="flex-1 flex flex-col justify-evenly px-3 sm:px-6 py-1.5">
                {/* A. Top Quote Line & Yellow Badge with Quote Icon */}
                <div className="flex items-center justify-center gap-2 sm:gap-3">
                  <div className="h-[2px] flex-1 bg-[#FFE600] max-w-[80px] sm:max-w-[120px]" />
                  <div className="bg-[#FFE600] text-black px-3.5 py-1 rounded-lg flex items-center justify-center shadow-md">
                    <Quote className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black fill-black" />
                  </div>
                  <div className="h-[2px] flex-1 bg-[#FFE600] max-w-[80px] sm:max-w-[120px]" />
                </div>

                {/* B. 2-3 Line Headline / Statement Quote */}
                <div className="px-2 sm:px-4 py-0.5">
                  <h1
                    className="font-black tracking-normal leading-[1.36] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] text-center"
                    style={{
                      fontSize: `${effectivePreviewFontSize}px`,
                      fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                      textAlignLast: 'center',
                    }}
                  >
                    {renderFormattedHeadline()}
                  </h1>
                </div>

                {/* C. Bottom Quote Line & Yellow Badge with Closing Quote Icon */}
                <div className="flex items-center justify-center gap-2 sm:gap-3">
                  <div className="h-[2px] flex-1 bg-[#FFE600] max-w-[80px] sm:max-w-[120px]" />
                  <div className="bg-[#FFE600] text-black px-3.5 py-1 rounded-lg flex items-center justify-center shadow-md">
                    <Quote className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black fill-black rotate-180" />
                  </div>
                  <div className="h-[2px] flex-1 bg-[#FFE600] max-w-[80px] sm:max-w-[120px]" />
                </div>

                {/* D. Speaker Name & Designation (Open Text, No Round Box) */}
                {hasSpeaker && (
                  <div className="flex items-center justify-center pt-1 pb-0.5">
                    <div className="inline-flex items-center gap-2 text-center font-['Baloo_2'] tracking-wide max-w-[95%] overflow-hidden">
                      <span className="text-white font-black text-sm sm:text-base whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {effectiveSpeaker.name.startsWith('—') || effectiveSpeaker.name.startsWith('-')
                          ? effectiveSpeaker.name
                          : `— ${effectiveSpeaker.name}`}
                      </span>
                      {effectiveSpeaker.title && (
                        <>
                          <span className="text-[#FFE600] font-bold text-sm shrink-0">|</span>
                          <span className="text-neutral-200 font-semibold text-xs sm:text-sm truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                            {effectiveSpeaker.title}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* E. Yellow Footer Graphic (Same as all other templates) */}
              <FooterGraphic
                socialHandle={card.socialHandle}
                channelName={card.channelNameEn || card.channelNameHi || card.brandName}
                whatsappNumber={card.whatsappNumber}
                customFooterPng={getActiveFooterPng(card)}
                websiteUrl={card.websiteUrl}
                showWebsite={card.showWebsite}
                showMobileNumber={card.showMobileNumber}
                activeSocialIcons={card.activeSocialIcons}
                footerBgColor={card.footerBgColor}
                footerTextColor={card.footerTextColor}
                footerIconStyle={card.footerIconStyle}
                showMasterBranding={card.showMasterBranding}
                previewScale={previewScale}
              />
            </div>
          );
        })()
) : (
        /* ================= STANDARD ORIGINAL JACKET LAYOUT ================= */
        <div className="absolute bottom-0 inset-x-0 z-20 flex flex-col justify-end pt-8 pb-0 bg-gradient-to-t from-black via-black/95 via-50% to-transparent">
          {/* Top Strip above Caption: Location & "🔴 पूरी खबर डिस्क्रिप्शन में" */}
          <div className="flex items-center justify-between px-3 sm:px-6 mb-2 sm:mb-3">
            {/* Location Badge (Placed at top space above headline) */}
            {card.location ? (
              <div
                className="bg-red-600 border border-red-500/80 text-white rounded px-2 sm:px-2.5 flex items-center gap-1 shadow-md shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                style={{
                  height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                  fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                }}
              >
                <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white fill-white shrink-0" />
                <span className="font-black font-['Baloo_2'] tracking-wide truncate">
                  {formatCleanLocationText(card.location)}
                </span>
              </div>
            ) : (
              <div />
            )}

            {/* Callout Tag: "🔴 पूरी खबर..." */}
            {card.showCallout && card.calloutTag?.replace('🔴', '').trim() && (
              <div
                className="bg-white border-2 border-yellow-400 rounded px-2 sm:px-2.5 shadow-md flex items-center gap-1 shrink-0 whitespace-nowrap max-w-[48%] overflow-hidden"
                style={{
                  height: `${Math.max(22, Math.min(32, Math.round(44 * previewScale)))}px`,
                  fontSize: `${Math.max(11, Math.min(14, Math.round(24 * previewScale)))}px`,
                }}
              >
                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                <span className="text-neutral-950 font-black font-['Baloo_2'] truncate">
                  {card.calloutTag.replace('🔴', '').trim()}
                </span>
              </div>
            )}
          </div>

          {/* 3-Line News Headline Caption in Baloo 2 font - Justified (Default) or Center or Left */}
          <div
            className="pt-1.5 pb-2.5 sm:pb-3 overflow-visible"
            style={{
              paddingLeft: `${effectivePaddingX}px`,
              paddingRight: `${effectivePaddingX}px`,
            }}
          >
            <h1
              className="font-black tracking-normal leading-[1.38] overflow-visible drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] text-center"
              style={{
                fontSize: `${effectivePreviewFontSize}px`,
                fontFamily: `"${card.headlineFontFamily || 'Baloo 2'}", "Noto Sans Devanagari", sans-serif`,
                textAlignLast: 'center',
              }}
            >
              {renderFormattedHeadline()}
            </h1>
          </div>

          {/* 4. PERMANENT THEME FOOTER BAR (Matching Footer.png) */}
          {!(card.frameDesign === 'custom-png' && card.hideDefaultFooterInCustomFrame) && (
            <FooterGraphic
              socialHandle={card.socialHandle}
              channelName={card.channelNameEn || card.channelNameHi || card.brandName}
              whatsappNumber={card.whatsappNumber}
              customFooterPng={getActiveFooterPng(card)}
              websiteUrl={card.websiteUrl}
              showWebsite={card.showWebsite}
              showMobileNumber={card.showMobileNumber}
              activeSocialIcons={card.activeSocialIcons}
              footerBgColor={card.footerBgColor}
              footerTextColor={card.footerTextColor}
              footerIconStyle={card.footerIconStyle}
              showMasterBranding={card.showMasterBranding}
              previewScale={previewScale}
            />
          )}
        </div>
      )}

      {/* Floating Custom Text Overlays with custom fonts, colors, box styles (square, round, curve, news_style) */}
      {card.customTextOverlays && card.customTextOverlays.length > 0 && (
        <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
          {card.customTextOverlays.map((item) => {
            const hasBg = Boolean(item.backgroundColor && item.backgroundColor !== 'transparent');
            const bStyle = item.boxStyle || 'curve';

            let borderRadius = '10px';
            let clipPath: string | undefined = undefined;
            const transform = 'translate(-50%, -50%)';

            if (hasBg) {
              if (bStyle === 'square') {
                borderRadius = '0px';
              } else if (bStyle === 'round') {
                borderRadius = '9999px';
              } else if (bStyle === 'news_style') {
                borderRadius = '2px';
                clipPath = 'polygon(10px 0%, 100% 0%, calc(100% - 10px) 100%, 0% 100%)';
              } else {
                borderRadius = '12px';
              }
            }

            return (
              <div
                key={item.id}
                className="absolute select-none pointer-events-auto shadow-md transition-transform"
                style={{
                  left: `${Math.max(8, Math.min(92, item.x))}%`,
                  top: `${Math.max(8, Math.min(92, item.y))}%`,
                  transform,
                  fontFamily: item.fontFamily ? `"${item.fontFamily}", sans-serif` : 'inherit',
                  fontSize: `${Math.max(11, Math.round(item.fontSize * previewScale * 1.6))}px`,
                  color: item.color || '#FFFFFF',
                  backgroundColor: hasBg ? item.backgroundColor : 'transparent',
                  fontWeight: item.isBold !== false ? 800 : 500,
                  padding: hasBg ? (bStyle === 'news_style' ? '4px 18px' : '4px 12px') : '2px 6px',
                  borderRadius: hasBg ? borderRadius : undefined,
                  clipPath: hasBg ? clipPath : undefined,
                  border: hasBg && bStyle !== 'news_style' ? '1px solid rgba(255,255,255,0.25)' : 'none',
                  textShadow: hasBg ? 'none' : '0 2px 4px rgba(0,0,0,0.9), 0 0 3px #000',
                  whiteSpace: 'nowrap',
                  maxWidth: '85%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.text}
              </div>
            );
          })}
        </div>
      )}

      {/* Broadcast Safe-Zone Overlay (Title Safe 80% and Action Safe 90%) */}
      {showSafeZone && (
        <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden font-sans">
          {/* Action Safe (90% boundary: 5% inset) */}
          <div
            className="absolute inset-[5%] border-2 border-dashed border-amber-400/80 rounded-lg pointer-events-none"
            style={{ boxShadow: 'inset 0 0 0 1000px rgba(0, 0, 0, 0.25)' }}
          >
            {/* Action Safe Tag */}
            <div className="absolute -top-3 left-3 bg-amber-500 text-neutral-950 font-black text-[9px] px-1.5 py-0.5 rounded shadow">
              🛡️ 90% ACTION SAFE (हेडलाइन व विजुअल)
            </div>
            {/* Corner brackets */}
            <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-amber-400" />
            <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-amber-400" />
            <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-amber-400" />
            <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-amber-400" />
          </div>

          {/* Title Safe (80% boundary: 10% inset) */}
          <div className="absolute inset-[10%] border-2 border-dashed border-sky-400/90 rounded-md pointer-events-none">
            {/* Title Safe Tag */}
            <div className="absolute -top-3 right-3 bg-sky-500 text-neutral-950 font-black text-[9px] px-1.5 py-0.5 rounded shadow">
              📐 80% TITLE SAFE (हेडलाइंस व टेक्स्ट)
            </div>
          </div>

          {/* Center Crosshair */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
            <div className="w-6 h-0.5 bg-white/70 absolute" />
            <div className="h-6 w-0.5 bg-white/70 absolute" />
            <div className="w-2.5 h-2.5 rounded-full border border-sky-400 absolute" />
          </div>

          {/* Bottom Live Safe Status Pill */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-neutral-900/90 border border-sky-400/60 text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg backdrop-blur-sm whitespace-nowrap">
            ✓ सेफ-ज़ोन सक्रिय: एक्सपोर्ट से पूर्व सीमा जांचें
          </div>
        </div>
      )}

      {/* Preview Screen Subtle Watermark Overlay (Mobile "ग्राफिक प्रीव्यू देखें" Modal Only — never on desktop live editor or HD export) */}
      {showPreviewWatermark && (
      <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden flex flex-col justify-around select-none opacity-40">
        <div className="w-[200%] -ml-[50%] flex flex-col gap-10 -rotate-24">
          {[0, 1, 2, 3, 4].map((rIdx) => (
            <div key={rIdx} className="flex whitespace-nowrap gap-12 shrink-0 font-black tracking-widest">
              {[0, 1, 2, 3, 4, 5].map((cIdx) => (
                <span
                  key={cIdx}
                  className="uppercase text-white/30 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                  style={{
                    fontFamily: 'Arial, Helvetica, sans-serif',
                    fontSize: `${Math.max(7, Math.round(28 * previewScale))}px`,
                  }}
                >
                  AI NEWS MAKER • PREVIEW
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      )}
    </div>
  );
};
