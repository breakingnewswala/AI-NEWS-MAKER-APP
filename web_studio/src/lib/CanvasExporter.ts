import { NewsCardData, TextBreakingBadgeStyle } from '../types';
import { getActiveFooterPng } from './footerUtils';
import { getActiveHeaderPng } from './headerUtils';
import { getEffectiveSpeaker, cleanHeadlineText } from './speakerUtils';
import { getFormattedHindiDate } from './dateUtils';
import { shouldShowAppWatermark } from './userPlanManager';
import {
  computeCanonicalHeadlineLayout,
  getTemplateLayoutSpec,
  getActionSafeZone,
  getTitleSafeZone,
  validateCardBeforeDownload,
  WordToken,
  resolveEffectiveHeadline,
  balanceTokensIntoLines,
} from './canonicalLayoutEngine';
import {
  drawOriginalHeader,
  drawBreakingRedHeader,
  drawInvestigationHeader,
  drawQuoteHeader,
} from './HeaderDesigns';
import { getSocialIconSrc, SOCIAL_ICONS_DATA } from './socialIconsData';
import { getCustomFooterSocialSvgDataUrl, resolveCustomFooterIconTone } from './customFooterSvgIcons';
import { getApiUrl } from './apiConfig';
import {
  getDynamicFrameById,
  normalizeDynamicFrame,
  getAssetLibraryItemById,
  resolveLocationBadgeContrastColor,
} from './dynamicFramesManager';
import { formatCleanLocationText, toSafeSvgDataUrl } from './locationUtils';
import { DynamicFrame, resolveEffectivePhotoSlots } from '../types/dynamicFrame';
import { getBasicNewsTheme, isBasicNewsTheme } from './basicNewsThemes';

const FALLBACK_NEWS_BG = '/assets/preview_placeholder.jpg';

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

// Polyfill CanvasRenderingContext2D.prototype.roundRect for all browsers and Android WebViews
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (
    x: number,
    y: number,
    w: number,
    h: number,
    radii?: number | number[]
  ) {
    if (!radii) radii = 0;
    let r1 = 0, r2 = 0, r3 = 0, r4 = 0;
    if (typeof radii === 'number') {
      r1 = r2 = r3 = r4 = radii;
    } else if (Array.isArray(radii)) {
      if (radii.length === 1) {
        r1 = r2 = r3 = r4 = radii[0];
      } else if (radii.length === 2) {
        r1 = r3 = radii[0];
        r2 = r4 = radii[1];
      } else if (radii.length === 4) {
        [r1, r2, r3, r4] = radii;
      }
    }
    r1 = Math.min(r1, Math.abs(w) / 2, Math.abs(h) / 2);
    r2 = Math.min(r2, Math.abs(w) / 2, Math.abs(h) / 2);
    r3 = Math.min(r3, Math.abs(w) / 2, Math.abs(h) / 2);
    r4 = Math.min(r4, Math.abs(w) / 2, Math.abs(h) / 2);

    this.beginPath();
    this.moveTo(x + r1, y);
    this.arcTo(x + w, y, x + w, y + h, r2);
    this.arcTo(x + w, y + h, x, y + h, r3);
    this.arcTo(x, y + h, x, y, r4);
    this.arcTo(x, y, x + w, y, r1);
    this.closePath();
    return this;
  };
}

// Helper to get safe proxied image URL for remote/cross-origin resources
const getSafeImageUrl = (rawUrl: string): string => {
  if (!rawUrl || !rawUrl.trim()) return '';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;
  if (trimmed.startsWith('/api/proxy-image')) return getApiUrl(trimmed);
  if (
    typeof window !== 'undefined' &&
    (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
    (!trimmed.startsWith(window.location.origin) || trimmed.includes('storage.googleapis.com'))
  ) {
    return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`);
  }
  return trimmed;
};

export interface LoadImageOptions {
  isMandatory?: boolean;
  assetName?: string;
}

/**
 * High-resolution canvas renderer for News Graphic Cards (1080x1350 4:5 or 1080x1080 1:1)
 */
export const loadImage = async (
  src: string,
  options?: LoadImageOptions
): Promise<HTMLImageElement> => {
  if (!src || !src.trim()) {
    if (options?.isMandatory) {
      throw new Error(
        options.assetName
          ? `अनिवार्य ${options.assetName} लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या पुनः चुनें।`
          : 'अनिवार्य फ्रेम आर्टवर्क लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।'
      );
    }
    const fallback = new Image();
    fallback.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    await new Promise((r) => { fallback.onload = r; fallback.onerror = r; });
    return fallback;
  }

  // Bug M: Robust load attempt with retry for mandatory assets
  const maxAttempts = options?.isMandatory ? 2 : 1;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await loadImageSingle(src, options, attempt);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }
  }

  if (options?.isMandatory) {
    throw lastError || new Error(
      options.assetName
        ? `अनिवार्य ${options.assetName} लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या पुनः चुनें।`
        : 'अनिवार्य फ्रेम आर्टवर्क लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।'
    );
  }

  const fallback = new Image();
  fallback.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
  return fallback;
};

export const getDomImageFallback = (
  srcUrl?: string,
  allowGenericPhotoFallback: boolean = false
): HTMLImageElement | null => {
  if (typeof document === 'undefined') return null;
  try {
    const rawClean = (srcUrl || '').trim();
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('#news-card-container img, [data-card-preview="true"] img, img'));
    // 1. Exact or partial src match (never match blob: placeholders against unrelated remote/data URLs)
    if (rawClean && !rawClean.startsWith('blob:')) {
      for (const el of imgs) {
        if (el.complete && el.naturalWidth > 1 && el.src) {
          if (el.src === rawClean || el.src.includes(rawClean) || rawClean.includes(el.src)) {
            return el;
          }
        }
      }
    }
    // 2. Photo slot match inside news-card-container (ONLY when explicitly rescuing a main news photo!)
    if (allowGenericPhotoFallback) {
      const photoImg = document.querySelector<HTMLImageElement>('#news-card-container img[alt*="Photo"], #news-card-container img[alt*="फोटो"], #news-card-container .overflow-hidden img');
      if (photoImg && photoImg.complete && photoImg.naturalWidth > 1) {
        return photoImg;
      }
    }
  } catch {}
  return null;
};

const loadImageSingle = async (
  src: string,
  options?: LoadImageOptions,
  attempt: number = 1
): Promise<HTMLImageElement> => {
  let effectiveSrc = src.trim();

  // Unwrap any recursive or nested proxy calls to prevent double-proxying and self-referential SSRF
  while (effectiveSrc.includes('/api/proxy-image?url=')) {
    const parts = effectiveSrc.split('/api/proxy-image?url=');
    effectiveSrc = decodeURIComponent(parts[parts.length - 1]);
  }

  // If effectiveSrc starts with /api/proxy-image, resolve absolute API url
  if (effectiveSrc.startsWith('/api/proxy-image')) {
    effectiveSrc = getApiUrl(effectiveSrc);
  }

  // If source is a remote HTTP/HTTPS URL, convert it to a same-origin Blob URL or proxy to guarantee the canvas is NEVER tainted
  if (
    typeof window !== 'undefined' &&
    (effectiveSrc.startsWith('http://') || effectiveSrc.startsWith('https://')) &&
    !effectiveSrc.startsWith('blob:') &&
    !effectiveSrc.startsWith('data:')
  ) {
    try {
      // 1. If cross-origin or storage URL, try backend proxy first to avoid GCS CORS blocks
      const isCrossOrigin = !effectiveSrc.startsWith(window.location.origin) || effectiveSrc.includes('storage.googleapis.com');
      if (isCrossOrigin) {
        const proxiedUrl = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(effectiveSrc)}`);
        const proxyRes = await fetch(proxiedUrl).catch(() => null);
        if (proxyRes && proxyRes.ok) {
          const b = await proxyRes.blob();
          effectiveSrc = URL.createObjectURL(b);
        } else {
          // Direct fetch fallback
          const directRes = await fetch(effectiveSrc, { mode: 'cors' }).catch(() => null);
          if (directRes && directRes.ok) {
            const b = await directRes.blob();
            effectiveSrc = URL.createObjectURL(b);
          }
        }
      } else {
        const directRes = await fetch(effectiveSrc, { mode: 'cors' }).catch(() => null);
        if (directRes && directRes.ok) {
          const b = await directRes.blob();
          effectiveSrc = URL.createObjectURL(b);
        }
      }
    } catch {
      // If fetching fails, continue with original src and crossOrigin='anonymous'
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!effectiveSrc.startsWith('data:') && !effectiveSrc.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const finish = (result: HTMLImageElement) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    const isOverlayOrFrame = /logo|badge|callout|ribbon|watermark|icon|frame|overlay|background|bg_/i.test(effectiveSrc);
    const transparentFallback = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    const photoFallback = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" fill="%231e293b"><rect width="800" height="600"/></svg>';
    const getFallbackSrc = () => isOverlayOrFrame ? transparentFallback : photoFallback;

    const handleDecodeFailure = () => {
      clearTimeout(timeout);
      // Attempt DOM image rescue before failing
      const domImg = getDomImageFallback(effectiveSrc);
      if (domImg && domImg.naturalWidth > 1 && domImg.naturalHeight > 1) {
        finish(domImg);
        return;
      }

      if (options?.isMandatory) {
        if (!settled) {
          settled = true;
          reject(
            new Error(
              options.assetName
                ? `अनिवार्य ${options.assetName} लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या पुनः चुनें।`
                : 'अनिवार्य फ्रेम आर्टवर्क लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।'
            )
          );
        }
        return;
      }
      const fallback = new Image();
      fallback.src = getFallbackSrc();
      fallback.onload = () => finish(fallback);
      fallback.onerror = () => finish(fallback);
    };

    const handleDecodeSuccess = (targetImg: HTMLImageElement) => {
      if (options?.isMandatory) {
        if (targetImg.naturalWidth > 1 && targetImg.naturalHeight > 1) {
          finish(targetImg);
        } else {
          handleDecodeFailure();
        }
      } else {
        if (targetImg.naturalWidth > 0 && targetImg.naturalHeight > 0) {
          finish(targetImg);
        } else {
          handleDecodeFailure();
        }
      }
    };

    const timeout = setTimeout(handleDecodeFailure, 8000);

    img.onload = () => {
      clearTimeout(timeout);
      // If already loaded and valid dimensions exist, resolve immediately
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
        return;
      }
      if (typeof img.decode === 'function') {
        img.decode()
          .then(() => handleDecodeSuccess(img))
          .catch(() => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              finish(img);
            } else {
              handleDecodeFailure();
            }
          });
      } else {
        handleDecodeSuccess(img);
      }
    };
    img.onerror = () => {
      // If the proxied image failed, retry once with the raw target URL if present in query param
      if (effectiveSrc.includes('/api/proxy-image') && effectiveSrc.includes('url=')) {
        try {
          const urlMatch = effectiveSrc.match(/[?&]url=([^&]+)/);
          if (urlMatch && urlMatch[1]) {
            const rawUrl = decodeURIComponent(urlMatch[1]);
            const retryImg = new Image();
            retryImg.crossOrigin = 'anonymous';
            retryImg.onload = () => {
              clearTimeout(timeout);
              if (retryImg.naturalWidth > 0 && retryImg.naturalHeight > 0) {
                finish(retryImg);
                return;
              }
              if (typeof retryImg.decode === 'function') {
                retryImg.decode()
                  .then(() => handleDecodeSuccess(retryImg))
                  .catch(() => {
                    if (retryImg.naturalWidth > 0 && retryImg.naturalHeight > 0) {
                      finish(retryImg);
                    } else {
                      handleDecodeFailure();
                    }
                  });
              } else {
                handleDecodeSuccess(retryImg);
              }
            };
            retryImg.onerror = handleDecodeFailure;
            retryImg.src = rawUrl;
            return;
          }
        } catch {}
      }

      handleDecodeFailure();
    };
    img.src = effectiveSrc;
  });
};

// Professional Breaking News Curved Red Pointer Arrow SVG
const DEFAULT_3D_ARROW_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <defs>
    <linearGradient id="arrowBodyRed" x1="10%" y1="90%" x2="80%" y2="20%">
      <stop offset="0%" stop-color="#C00000" />
      <stop offset="45%" stop-color="#E50914" />
      <stop offset="100%" stop-color="#FF1E26" />
    </linearGradient>
    <linearGradient id="arrowSpineGloss" x1="10%" y1="90%" x2="60%" y2="30%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.1" />
      <stop offset="40%" stop-color="#FFFFFF" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.95" />
    </linearGradient>
  </defs>
  <!-- 1. Heavy Black Base Silhouette -->
  <path d="M 320 60 L 196 106 L 236 110 Q 120 160 70 310 L 104 344 Q 170 220 270 144 L 274 184 Z" fill="#000000" stroke="#000000" stroke-width="22" stroke-linejoin="round" stroke-linecap="round" />
  <!-- 2. Bold White Border (Sticker effect) -->
  <path d="M 320 60 L 196 106 L 236 110 Q 120 160 70 310 L 104 344 Q 170 220 270 144 L 274 184 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" />
  <!-- 3. Vibrant Red Body -->
  <path d="M 320 60 L 196 106 L 236 110 Q 120 160 70 310 L 104 344 Q 170 220 270 144 L 274 184 Z" fill="url(#arrowBodyRed)" stroke="#990000" stroke-width="3" stroke-linejoin="round" />
  <!-- 4. Glossy Highlight along Curved Spine -->
  <path d="M 85 300 Q 128 170 230 118" stroke="url(#arrowSpineGloss)" stroke-width="6" stroke-linecap="round" fill="none" />
  <!-- 5. Central Ridge Highlight on Arrowhead -->
  <line x1="240" y1="125" x2="312" y2="66" stroke="rgba(255, 255, 255, 0.85)" stroke-width="4" stroke-linecap="round" />
  <!-- 6. Wing Accent -->
  <line x1="202" y1="108" x2="236" y2="110" stroke="rgba(255, 255, 255, 0.6)" stroke-width="2.5" stroke-linecap="round" />
</svg>`)}`;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof (ctx as any).roundRect === 'function') {
    ctx.beginPath();
    (ctx as any).roundRect(x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

export async function renderCardToCanvas(card: NewsCardData): Promise<HTMLCanvasElement> {
  const selectedFontFamily = card.headlineFontFamily || 'Baloo 2';

  // Ensure selected font, Baloo 2, Devanagari, Poppins, and Arial fonts are fully ready before measuring or drawing
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
      const targetFonts = [selectedFontFamily, 'Baloo 2', 'Noto Sans Devanagari', 'Hind', 'Sahitya', 'Poppins', 'Rajdhani', 'Khand', 'Yatra One', 'Rozha One', 'Mukta', 'Tiro Devanagari Hindi', 'Kalam', 'Gotu', 'Martel', 'Anek Devanagari', 'Arial'];
      const targetWeights = ['700', '800', '900'];
      const devaSample = 'अआइईउऊकखगघचजटठडढणतथदधनपफबभमयरलवशषसह';
      for (const fam of targetFonts) {
        for (const w of targetWeights) {
          try { await document.fonts.load(`${w} 48px "${fam}"`, devaSample); } catch {}
          try { await document.fonts.load(`${w} 64px "${fam}"`, devaSample); } catch {}
          try { await document.fonts.load(`${w} 72px "${fam}"`, devaSample); } catch {}
          try { await document.fonts.load(`${w} 96px "${fam}"`, devaSample); } catch {}
          try { await document.fonts.load(`${w} 120px "${fam}"`, devaSample); } catch {}
        }
      }
    } catch (e) {
      // Continue if browser does not support font loading API
    }
  }

  const canvas = document.createElement('canvas');
  let width = 1080;
  let height = 1350; // 4:5 Instagram Portrait by default
  if (card.aspectRatio === '1:1') height = 1080;
  if (card.aspectRatio === '9:16') height = 1920;
  if (card.aspectRatio === '16:9') {
    width = 1920;
    height = 1080;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  // Background fallback
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, width, height);

  const footerBarHeight = 78;
  const isSuperBreaking = card.frameDesign === 'jacket-breaking-red';
  const isQuote = card.frameDesign === 'jacket-quote';

  // 0. Pre-calculate Headline Lines in selected font early so we know the exact dimensions
  // For quote template, side margin is 90px (width - 180). For standard templates, 48px (width - 96).
  const maxHeadlineWidth = isQuote ? width - 180 : width - 96;
  const isExplicitFontSize = Boolean(card.headlineFontSize && card.headlineFontSize > 0);
  let targetFontSize = isExplicitFontSize
    ? (card.headlineFontSize as number)
    : (isQuote ? 56 : 64);
  if (!isExplicitFontSize) {
    targetFontSize = Math.max(isQuote ? 44 : 52, Math.min(isQuote ? 64 : 80, targetFontSize));
  }

  ctx.save();
  const effectiveHeadlineText = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
  const rawHeadline = cleanHeadlineText(effectiveHeadlineText || '');
  const manualLines = rawHeadline.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const minAllowedFontSize = Math.min(24, targetFontSize);
  if (manualLines.length >= 2) {
    for (let s = targetFontSize; s >= minAllowedFontSize; s -= 2) {
      ctx.font = `800 ${s}px "${selectedFontFamily}", "Noto Sans Devanagari", sans-serif`;
      const allFit = manualLines.every((m) => {
        const cleanText = m.replace(/\[\/?(?:yellow|highlight)\]/g, '');
        return ctx.measureText(cleanText).width <= maxHeadlineWidth;
      });
      if (allFit) {
        targetFontSize = s;
        break;
      }
    }
  } else {
    // Auto-fit headline font size dynamically so entire headline fits cleanly in 3 balanced lines
    for (let s = targetFontSize; s >= minAllowedFontSize; s -= 2) {
      const testLines = getHeadlineLines(ctx, rawHeadline, card.highlightWords, maxHeadlineWidth, s, 0, selectedFontFamily);
      if (testLines.length <= 3 || s <= minAllowedFontSize) {
        targetFontSize = s;
        break;
      }
    }
  }

  // For Quote Template: Auto-fit headline font size so the entire block fits cleanly in lower 50%
  if (isQuote) {
    const quoteAreaAvailableH = height - footerBarHeight - Math.round(height * 0.50);
    for (let s = targetFontSize; s >= 36; s -= 2) {
      const testLineH = Math.round(s * 1.34);
      const testLines = getHeadlineLines(ctx, rawHeadline, card.highlightWords, maxHeadlineWidth, s, 3, selectedFontFamily);
      const testH = testLines.length * testLineH;
      // 42 (top badge) + 18 (gap) + testH + 18 (gap) + 42 (bottom badge) + 24 (gap) + 42 (speaker) = total
      const totalBlockH = 42 + 18 + testH + 18 + 42 + 24 + 42;
      if (totalBlockH <= quoteAreaAvailableH - 36 || s <= 38) {
        targetFontSize = s;
        break;
      }
    }
  }
  ctx.restore();

  const headlineFontSize = targetFontSize;
  const headlineLineHeight = Math.round(headlineFontSize * 1.34);
  const headlineLines = getHeadlineLines(
    ctx,
    effectiveHeadlineText,
    card.highlightWords,
    maxHeadlineWidth,
    headlineFontSize,
    isQuote || isSuperBreaking ? 4 : 3,
    selectedFontFamily
  );
  const totalHeadlineHeight = headlineLines.length * headlineLineHeight;

  // Standard headline positions
  const headlineBottomY = height - footerBarHeight - 22;
  const headlineStartY = headlineBottomY - totalHeadlineHeight;

  // For Super Breaking (jacket-breaking-red):
  // Headline is positioned close to the yellow footer (10px bottom gap), exactly removing unwanted empty space.
  // The white box and ribbon are positioned with clean breathing room above the headline, ensuring words never touch the ribbon.
  const showBreakingRibbon = card.showBreakingRibbon !== false;
  const ribbonW = Math.round(width * 0.70);
  const ribbonH = Math.round(ribbonW * (150 / 960));
  const ribbonHangInsideWhiteBox = Math.round(ribbonH * 0.46);
  const headlineBottomPaddingAboveFooter = 10;
  const superBreakingHeadlineTextY = (height - footerBarHeight - headlineBottomPaddingAboveFooter) - totalHeadlineHeight;
  const gapAboveHeadlineToRibbon = 44;
  const whiteBoxY = showBreakingRibbon
    ? superBreakingHeadlineTextY - gapAboveHeadlineToRibbon - ribbonHangInsideWhiteBox
    : superBreakingHeadlineTextY - 24;
  const whiteBoxH = (height - footerBarHeight) - whiteBoxY;
  const superBreakingRibbonY = whiteBoxY - Math.round(ribbonH * 0.5);

  // Photo bottom boundaries:
  // 1. Super Breaking: stops at top of white box (whiteBoxY), giving more space to the photo
  // 2. Quote (बयान): 54% photo height, leaving lower 46% for quote, speaker & footer without any dead black void
  // 3. Default Breaking News Wala & standard: stops below the middle line of the 3-line text, never touching the footer!
  const photoBottomY = isSuperBreaking
    ? whiteBoxY
    : isQuote
    ? Math.round(height * 0.52)
    : Math.round(headlineStartY + headlineLineHeight * 1.35);

  // Load custom logo image if provided, falling back to channel logo or default logo
  let customLogoImg: HTMLImageElement | undefined;
  const savedProf = typeof getSavedChannelProfile === 'function' ? getSavedChannelProfile() : null;
  const profileLogo =
    savedProf?.channelLogoPngUrl ||
    (savedProf?.channelLogoUrl?.endsWith('.gif') ? '' : savedProf?.channelLogoUrl);

  const effectiveLogoUrl =
    card.testLogoUrl ||
    card.customLogoPngUrl ||
    card.customLogoUrl ||
    card.channelLogoPngUrl ||
    card.channelLogoUrl ||
    card.activeLogoUrl ||
    profileLogo ||
    (card as any).channelLogo ||
    (card as any).logoUrl ||
    '/assets/breaking_news_wala_logo.png';
  if (effectiveLogoUrl) {
    try {
      customLogoImg = await loadImage(effectiveLogoUrl);
      if (!customLogoImg || customLogoImg.naturalWidth <= 1) {
        customLogoImg = await loadImage('/assets/breaking_news_wala_logo.png').catch(() => undefined);
      }
    } catch (logoErr) {
      console.warn('Logo load warning:', logoErr);
      try {
        customLogoImg = await loadImage('/assets/breaking_news_wala_logo.png');
      } catch {}
    }
  }

  // 1. Draw Authoritative Dynamic Frame if matched
  const rawDynamicFrame = card.customDynamicFrame || getDynamicFrameById(card.frameDesign || '');
  if (rawDynamicFrame) {
    const dynamicFrame = normalizeDynamicFrame(rawDynamicFrame);
    await drawAuthoritativeDynamicFrameCanvas(ctx, width, height, card, dynamicFrame, customLogoImg);
    return canvas;
  }

  // 1B. Draw Legacy Static Templates & 22 Basic News Themes
  if (!card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign)) {
    await drawGraphic001Canvas(ctx, width, height, card, customLogoImg);
    return canvas;
  }
  if (card.frameDesign === 'graphic_002') {
    await drawGraphic002Canvas(ctx, width, height, card, customLogoImg);
    return canvas;
  }
  if (card.frameDesign === 'graphic_003') {
    await drawGraphic003Canvas(ctx, width, height, card, customLogoImg);
    return canvas;
  }
  if (card.frameDesign === 'graphic_004') {
    await drawGraphic004Canvas(ctx, width, height, card, customLogoImg);
    return canvas;
  }
  if (card.frameDesign === 'jacket-default') {
    // Default Frame: Clean white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  } else if (card.frameDesign === 'jacket-morning') {
    await drawMorningJacketBackground(
      ctx,
      width,
      height,
      card.morningBgStyle,
      card.morningCustomBgUrl || card.images.main
    );
  } else if (card.frameDesign === 'jacket-epaper') {
    // E-Paper Jacket: Authentic Newsprint Cream (#FAF7F0) or Pure White (#FFFFFF)
    ctx.fillStyle = card.epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0';
    ctx.fillRect(0, 0, width, height);
  } else if (card.frameDesign === 'jacket-text-breaking') {
    await drawGeometricTextBackground(ctx, width, height, card.textBreakingBgStyle, card.textBreakingCustomBgUrl);
  } else {
  try {
    const photoToLoad = (card.images?.main && card.images.main.trim().length > 0)
      ? card.images.main
      : '/assets/placeholder_news_photo.svg';
    const mainImg = await loadImage(photoToLoad);

    // Read crop settings (defaults to Center: X=50%, Y=50%, Zoom=1)
    const mainCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
    const secondCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
    const thirdCrop = card.imagePositions?.third || { x: 50, y: 50, zoom: 1 };
    const fourthCrop = card.imagePositions?.fourth || { x: 50, y: 50, zoom: 1 };

    const mCropX = (mainCrop.x ?? 50) / 100;
    const mCropY = (mainCrop.y ?? 50) / 100;
    const mZoom = Math.max(1, mainCrop.zoom || 1);

    const sCropX = (secondCrop.x ?? 50) / 100;
    const sCropY = (secondCrop.y ?? 50) / 100;
    const sZoom = Math.max(1, secondCrop.zoom || 1);

    const tCropX = (thirdCrop.x ?? 50) / 100;
    const tCropY = (thirdCrop.y ?? 50) / 100;
    const tZoom = Math.max(1, thirdCrop.zoom || 1);

    const foCropX = (fourthCrop.x ?? 50) / 100;
    const foCropY = (fourthCrop.y ?? 50) / 100;
    const foZoom = Math.max(1, fourthCrop.zoom || 1);

    const canvasFilterStr = getCanvasFilterString(card.imageFilters);

    if (isQuote) {
      // Quote (बयान) Jacket: Strictly single image restricted to top 50%
      drawImageCover(ctx, mainImg, 0, 0, width, photoBottomY, mCropX, mCropY, mZoom, canvasFilterStr);
    } else if (card.layout === 'full' && !isSuperBreaking) {
      // Full bleed edge-to-edge image across entire card
      drawImageCover(ctx, mainImg, 0, 0, width, height, mCropX, mCropY, mZoom, canvasFilterStr);
    } else if (
      card.layout === 'single' ||
      !card.layout ||
      (card.layout === 'full' && isSuperBreaking)
    ) {
      // Single Image / Constrained photo: stops at photoBottomY
      drawImageCover(ctx, mainImg, 0, 0, width, photoBottomY, mCropX, mCropY, mZoom, canvasFilterStr);
    } else if (card.layout === 'split-v') {
      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));
      const resolvedThirdPhoto = (card.images?.third && card.images.third !== card.images.main)
        ? card.images.third
        : (availablePhotos[2] && availablePhotos[2] !== card.images.main ? availablePhotos[2] : (card.images?.third || ''));

      // 2 images: 35% Top, 65% Bottom (35-65 ratio as requested)
      const topH = photoBottomY * 0.35;
      const bottomH = photoBottomY * 0.65;
      drawImageCover(ctx, mainImg, 0, 0, width, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

      // Clean white divider line
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, topH - 2, width, 4);

      if (resolvedSecondPhoto) {
        const secondImg = await loadImage(resolvedSecondPhoto);
        drawImageCover(ctx, secondImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        drawImageCover(ctx, mainImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      }
    } else if (card.layout === 'double') {
      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));

      // 2 images: 50-50 Up & Down (50% आधी ऊपर, 50% आधी नीचे)
      const topH = photoBottomY * 0.50;
      const bottomH = photoBottomY * 0.50;
      drawImageCover(ctx, mainImg, 0, 0, width, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

      // Clean white divider line
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, topH - 2, width, 4);

      if (resolvedSecondPhoto) {
        const secondImg = await loadImage(resolvedSecondPhoto);
        drawImageCover(ctx, secondImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        drawImageCover(ctx, mainImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      }
    } else if (card.layout === 'double-h' || card.layout === 'split-h') {
      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));

      // Solid black background & partition
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, photoBottomY);

      // 2 horizontal columns side by side (लेफ्ट-राइट)
      const halfW = width / 2;
      drawImageCover(ctx, mainImg, 0, 0, halfW - 2, photoBottomY, mCropX, mCropY, mZoom, canvasFilterStr);
      if (resolvedSecondPhoto) {
        const secondImg = await loadImage(resolvedSecondPhoto);
        drawImageCover(ctx, secondImg, halfW + 2, 0, halfW - 2, photoBottomY, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(halfW, 0, halfW, photoBottomY);
      }
    } else if (card.layout === 'grid-3') {
      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));
      const resolvedThirdPhoto = (card.images?.third && card.images.third !== card.images.main)
        ? card.images.third
        : (availablePhotos[2] && availablePhotos[2] !== card.images.main ? availablePhotos[2] : (card.images?.third || ''));

      // Solid black background & partitions
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, photoBottomY);

      // 3 images: 2 on top, 1 wide at bottom
      const topH = photoBottomY * 0.52;
      const bottomH = photoBottomY * 0.48;
      const halfW = width / 2;

      // Top Left
      drawImageCover(ctx, mainImg, 0, 0, halfW - 3, topH - 3, mCropX, mCropY, mZoom, canvasFilterStr);

      // Top Right
      if (resolvedSecondPhoto) {
        const secondImg = await loadImage(resolvedSecondPhoto);
        drawImageCover(ctx, secondImg, halfW + 3, 0, halfW - 3, topH - 3, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(halfW, 0, halfW, topH);
      }

      // Bottom Wide
      if (resolvedThirdPhoto) {
        const thirdImg = await loadImage(resolvedThirdPhoto);
        drawImageCover(ctx, thirdImg, 0, topH + 3, width, bottomH - 3, tCropX, tCropY, tZoom, canvasFilterStr);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, topH, width, bottomH);
      }
    } else if (card.layout === 'grid-3-bottom') {
      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));
      const resolvedThirdPhoto = (card.images?.third && card.images.third !== card.images.main)
        ? card.images.third
        : (availablePhotos[2] && availablePhotos[2] !== card.images.main ? availablePhotos[2] : (card.images?.third || ''));

      // Solid black background & partitions
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, photoBottomY);

      // 3 images: 1 wide on top, 2 on bottom
      const topH = photoBottomY * 0.48;
      const bottomH = photoBottomY * 0.52;
      const halfW = width / 2;

      // Top Wide
      drawImageCover(ctx, mainImg, 0, 0, width, topH - 3, mCropX, mCropY, mZoom, canvasFilterStr);

      // Bottom Left
      if (resolvedSecondPhoto) {
        const secondImg = await loadImage(resolvedSecondPhoto);
        drawImageCover(ctx, secondImg, 0, topH + 3, halfW - 3, bottomH - 3, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, topH, halfW, bottomH);
      }

      // Bottom Right
      if (resolvedThirdPhoto) {
        const thirdImg = await loadImage(resolvedThirdPhoto);
        drawImageCover(ctx, thirdImg, halfW + 3, topH + 3, halfW - 3, bottomH - 3, tCropX, tCropY, tZoom, canvasFilterStr);
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(halfW, topH, halfW, bottomH);
      }
    } else if (card.layout === 'grid-4') {
      // 4 images: 2 on top, 2 on bottom (2x2 Grid)
      const topH = photoBottomY * 0.50;
      const bottomH = photoBottomY * 0.50;
      const halfW = width / 2;

      // Top Left (Main)
      drawImageCover(ctx, mainImg, 0, 0, halfW - 2, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

      // Top Right (Second)
      if (card.images.second) {
        const secondImg = await loadImage(card.images.second);
        drawImageCover(ctx, secondImg, halfW + 2, 0, halfW - 2, topH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        drawImageCover(ctx, mainImg, halfW + 2, 0, halfW - 2, topH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      }

      // Bottom Left (Third)
      if (card.images.third) {
        const thirdImg = await loadImage(card.images.third);
        drawImageCover(ctx, thirdImg, 0, topH + 2, halfW - 2, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
      } else {
        drawImageCover(ctx, mainImg, 0, topH + 2, halfW - 2, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
      }

      // Bottom Right (Fourth)
      if (card.images.fourth) {
        const fourthImg = await loadImage(card.images.fourth);
        drawImageCover(ctx, fourthImg, halfW + 2, topH + 2, halfW - 2, bottomH - 2, foCropX, foCropY, foZoom, canvasFilterStr);
      } else if (card.images.second) {
        const secondImg = await loadImage(card.images.second);
        drawImageCover(ctx, secondImg, halfW + 2, topH + 2, halfW - 2, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
      } else {
        drawImageCover(ctx, mainImg, halfW + 2, topH + 2, halfW - 2, bottomH - 2, mCropX, mCropY, mZoom, canvasFilterStr);
      }

      // White Grid Dividers
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, topH - 2, width, 4); // Horizontal line
      ctx.fillRect(halfW - 2, 0, 4, photoBottomY); // Vertical line
    }
  } catch (imgErr) {
    console.warn('Canvas image load warning:', imgErr);
  }

  // Smooth fade-out at the bottom of the photo into solid black for Quote (बयान) Template
  if (isQuote) {
    const fadeH = 200;
    const fadeStart = photoBottomY - fadeH;
    const fadeGrad = ctx.createLinearGradient(0, fadeStart, 0, photoBottomY);
    fadeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fadeGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.7)');
    fadeGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, fadeStart, width, fadeH + 2);
  }

  // Optional user dark overlay if requested
  if (card.darkOverlayOpacity && card.darkOverlayOpacity > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${card.darkOverlayOpacity})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle exclusive watermark across photo area
  if (card.showSuperBreakingWatermark || card.showWatermark || shouldShowAppWatermark()) {
    await drawUniversalWatermark(
      ctx,
      width,
      photoBottomY,
      card
    );
  }
  }

  // 4. Render Bottom Section: Morning Jacket vs Text Breaking vs Super Breaking vs Quote vs Standard Original
  if (card.frameDesign === 'jacket-default') {
    // ==========================================
    // DEFAULT FRAME (CLEAN WHITE, PINK LOCATION, YOUR LOGO, 3-LINE HEADLINE, GRAY FOOTER)
    // ==========================================
    await drawDefaultJacketContent(ctx, width, height, card, customLogoImg);
  } else if (card.frameDesign === 'jacket-morning') {
    // ==========================================
    // MORNING JACKET (HEALTH, QUOTE, POSITIVE TIPS)
    // ==========================================
    const headerHeight = 150;
    await drawMorningJacketContent(ctx, card, width, height, footerBarHeight, headerHeight);
  } else if (card.frameDesign === 'jacket-epaper') {
    // ==========================================
    // E-PAPER JACKET (NEWSPAPER FRONT-PAGE 2-COLUMN ARTICLE)
    // ==========================================
    let epaperHeaderH = 115;
    const epHdrUrl = (card as any).epaperHeadersByRatio?.[card.aspectRatio || '4:5'] || getActiveHeaderPng(card);
    if (epHdrUrl) {
      try {
        const hdrImg = await loadImage(epHdrUrl);
        if (hdrImg.width > 0 && hdrImg.height > 0) {
          epaperHeaderH = Math.min(260, Math.round(width / (hdrImg.width / hdrImg.height)));
        }
      } catch {}
    }
    await drawEPaperJacketContent(ctx, card, width, height, footerBarHeight, epaperHeaderH);
  } else if (card.frameDesign === 'jacket-text-breaking') {
    // ==========================================
    // TEXT BREAKING JACKET (NO PHOTO - EXCLUSIVE TEXT ONLY)
    // ==========================================
    const aboveFooterY = height - footerBarHeight - 54;

    // Badges directly above the footer bar:
    // Location (Left) and Callout Tag (Right)
    if (card.showLocation !== false && card.location) {
      drawLocationBadge(ctx, 48, aboveFooterY, card.location);
    }
    if (card.showCallout && card.calloutTag) {
      drawCalloutTag(ctx, width - 48, aboveFooterY, card.calloutTag);
    }

    // 3D Breaking News Badge (Moved upwards closer to header)
    const headerHeight = 110;
    const badgeCenterY = Math.round(headerHeight + (height * 0.082));
    drawTextBreaking3DBadge(ctx, width, badgeCenterY, card.textBreakingStyle, card.textBreakingCustomTitle, card.textBreakingTitleSize);

    // Centered Partition Line below 3D Badge (not full width, elegant centered line)
    const badgeBottomOffset = card.textBreakingStyle === 'breaking-ribbon' ? 48 : 66;
    const dividerY = Math.round(badgeCenterY + badgeBottomOffset);
    const dividerW = Math.round(width * 0.40);
    const dividerX = Math.round((width - dividerW) / 2);

    ctx.save();
    const divGrad = ctx.createLinearGradient(dividerX, 0, dividerX + dividerW, 0);
    divGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    divGrad.addColorStop(0.18, 'rgba(220, 38, 38, 0.9)');
    divGrad.addColorStop(0.5, 'rgba(220, 38, 38, 1)');
    divGrad.addColorStop(0.82, 'rgba(220, 38, 38, 0.9)');
    divGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dividerX, dividerY);
    ctx.lineTo(dividerX + dividerW, dividerY);
    ctx.stroke();

    // Subtle central diamond accent
    ctx.fillStyle = '#DC2626';
    ctx.save();
    ctx.translate(width / 2, dividerY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.restore();

    // Headline Text (Centered between divider and above-footer strip)
    const hlColor = card.highlightColor || '#DC2626';
    const headlineTopBound = dividerY + 32;
    const headlineBottomBound = aboveFooterY - 24;
    const availableHeadlineSpace = headlineBottomBound - headlineTopBound;
    const scaledLineH = Math.round(headlineLineHeight * 1.08);
    const totalHeadlineH = headlineLines.length * scaledLineH;
    const textBreakingHeadlineY = Math.max(
      headlineTopBound,
      Math.round(headlineTopBound + (availableHeadlineSpace - totalHeadlineH) / 2)
    );

    drawRenderedHeadlineLines(
      ctx,
      headlineLines,
      hlColor,
      width,
      textBreakingHeadlineY,
      Math.round(headlineFontSize * 1.14),
      scaledLineH,
      'center',
      56,
      true, // isLightBackground = true
      false,
      card.headlineFontFamily || 'Baloo 2'
    );

    drawPhotoDisclaimerWatermark(ctx, width, aboveFooterY - 30, card);
  } else if (card.frameDesign === 'jacket-breaking-red') {
    // Super Breaking Template: Badges above + Centered BREAKING NEWS ribbon + Solid pure white headline + Yellow footer

    // Solid white background plate
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, whiteBoxY, width, height - footerBarHeight - whiteBoxY);

    // Subtle divider at top of white plate
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(0, whiteBoxY, width, 2);

    if (showBreakingRibbon) {
      // Centered, scaled BREAKING NEWS Ribbon with gentle soft shadow touching border
      const ribbonScalePct = 70;
      await drawSuperBreakingRibbon(
        ctx,
        width,
        superBreakingRibbonY,
        card.customBreakingRibbonPng,
        ribbonScalePct
      );

      // Location Badge & Callout Tag floating ABOVE the ribbon
      const badgeY = superBreakingRibbonY - 48 - 14;
      if (card.location) {
        drawLocationBadge(ctx, 48, badgeY, card.location);
      }
      if (card.showCallout) {
        drawCalloutTag(ctx, width - 48, badgeY, card.calloutTag);
      }
    } else {
      // Ribbon hidden: Location & Callout badges positioned lower, sitting right above the white box plate!
      const badgeY = whiteBoxY - 48 - 12;
      if (card.location) {
        drawLocationBadge(ctx, 48, badgeY, card.location);
      }
      if (card.showCallout) {
        drawCalloutTag(ctx, width - 48, badgeY, card.calloutTag);
      }
    }

    // Photo Disclaimer Watermark if enabled (AI GENERATED or प्रतीकात्मक फोटो)
    drawPhotoDisclaimerWatermark(ctx, width, height, card);

    // 2-Line Headline inside the white box with comfortable top breathing space (never touching ribbon)
    const hlColor = card.highlightColor || '#DC2626';
    const headlineTextY = superBreakingHeadlineTextY;
    drawRenderedHeadlineLines(
      ctx,
      headlineLines,
      hlColor,
      width,
      headlineTextY,
      headlineFontSize,
      headlineLineHeight,
      'center',
      48,
      true, // isLightBackground = true
      false,
      card.headlineFontFamily || 'Baloo 2'
    );
  } else if (card.frameDesign === 'jacket-quote') {
    // ==========================================
    // Dedicated Quote (बयान) Template Layout
    // Single image in top 50%, clean solid black lower 50%
    // ==========================================

    // 1. Solid black for the lower 50% area
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, photoBottomY, width, height - photoBottomY);

    // 2. On-photo badges: Location (Left) & Callout Tag (Right) safely padded inwards (72px)
    const badgeY = photoBottomY - 58;
    if (card.showLocation !== false && card.location) {
      drawLocationBadge(ctx, 72, badgeY, card.location);
    }
    if (card.showCallout && card.calloutTag) {
      drawCalloutTag(ctx, width - 72, badgeY, card.calloutTag);
    }

    // Photo Disclaimer Watermark if enabled (AI GENERATED or प्रतीकात्मक फोटो)
    drawPhotoDisclaimerWatermark(ctx, width, Math.round(photoBottomY * 0.5), card);

    // 3. Mathematical vertical balancing for the Quote Block
    const quoteAreaTop = photoBottomY;
    const quoteAreaBottom = height - footerBarHeight;
    const quoteAreaH = quoteAreaBottom - quoteAreaTop;

    const quoteBadgeW = 74;
    const quoteBadgeH = 38;
    const speakerH = 46;

    // Get effective speaker attribution (respecting user entry, or auto-detecting from headline)
    const effectiveSpeaker = getEffectiveSpeaker(card.speakerName, card.speakerTitle, card.headline);
    const hasSpeaker = Boolean(effectiveSpeaker.name);

    // Total content height without gaps
    const totalContentH = quoteBadgeH + totalHeadlineHeight + quoteBadgeH + (hasSpeaker ? speakerH : 0);
    const numGaps = hasSpeaker ? 5 : 4;
    const gap = Math.max(18, Math.floor((quoteAreaH - totalContentH) / numGaps));

    let currentY = quoteAreaTop + gap;

    // A. Top Quote divider line & yellow badge with crisp opening Quote Icon
    const topQuoteY = currentY + Math.round(quoteBadgeH / 2);
    ctx.save();
    ctx.strokeStyle = '#FFE600';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100, topQuoteY);
    ctx.lineTo(width / 2 - quoteBadgeW / 2 - 12, topQuoteY);
    ctx.moveTo(width / 2 + quoteBadgeW / 2 + 12, topQuoteY);
    ctx.lineTo(width - 100, topQuoteY);
    ctx.stroke();

    // Top Yellow Box
    ctx.fillStyle = '#FFE600';
    ctx.beginPath();
    ctx.roundRect(width / 2 - quoteBadgeW / 2, topQuoteY - quoteBadgeH / 2, quoteBadgeW, quoteBadgeH, 8);
    ctx.fill();

    // Top Quote Vector Icon (Opening: isClosing = false)
    drawQuoteVectorIcon(ctx, width / 2, topQuoteY, 22, false);
    ctx.restore();

    currentY += quoteBadgeH + gap;

    // B. Headline / Statement Text (Always centered per master prompt)
    const quoteTextStartY = currentY;
    const effectiveAlign = 'center';
    drawRenderedHeadlineLines(
      ctx,
      headlineLines,
      card.highlightColor || '#FFE600',
      width,
      quoteTextStartY,
      headlineFontSize,
      headlineLineHeight,
      effectiveAlign,
      90, // Side margin 90px (width - 180 = 900px, matches quote divider lines)
      false, // isLightBackground = false
      true, // disableStroke = true (no black stroke artifacts on pure black)
      card.headlineFontFamily || 'Baloo 2'
    );

    currentY += totalHeadlineHeight + gap;

    // C. Bottom Quote divider line & yellow badge with crisp closing Quote Icon
    const bottomQuoteY = currentY + Math.round(quoteBadgeH / 2);
    ctx.save();
    ctx.strokeStyle = '#FFE600';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100, bottomQuoteY);
    ctx.lineTo(width / 2 - quoteBadgeW / 2 - 12, bottomQuoteY);
    ctx.moveTo(width / 2 + quoteBadgeW / 2 + 12, bottomQuoteY);
    ctx.lineTo(width - 100, bottomQuoteY);
    ctx.stroke();

    // Bottom Yellow Box
    ctx.fillStyle = '#FFE600';
    ctx.beginPath();
    ctx.roundRect(width / 2 - quoteBadgeW / 2, bottomQuoteY - quoteBadgeH / 2, quoteBadgeW, quoteBadgeH, 8);
    ctx.fill();

    // Bottom Quote Vector Icon (Closing: isClosing = true)
    drawQuoteVectorIcon(ctx, width / 2, bottomQuoteY, 22, true);
    ctx.restore();

    currentY += quoteBadgeH + gap;

    // D. Speaker Name & Designation: Symmetrically spaced with generous breathing room above footer
    if (hasSpeaker) {
      const speakerY = currentY + Math.round(speakerH / 2);
      drawSpeakerAttribution(ctx, width, speakerY, effectiveSpeaker.name, effectiveSpeaker.title);
    }
  } else {
    // Standard Original Layout
    const headlineBottomY = height - footerBarHeight - 22;
    const headlineStartY = headlineBottomY - totalHeadlineHeight;
    
    // Badge height is 40px.
    // Devanagari font (Baloo 2) upper matras (ि, ी, े, ै, ं, र्) extend ~24-26px above headlineStartY.
    // Setting badgeBottomGap to 58 ensures a generous, clean 32-34px visible air gap above the highest
    // matra (58px from base text top), matching the live preview screen perfectly.
    const badgeH = 40;
    const badgeBottomGap = 58;
    const topStripY = headlineStartY - badgeH - badgeBottomGap;

    // Compact, gentle headline gradient scrim (so photo remains 65%+ completely visible)
    const scrimTop = topStripY - 55;
    const scrimGradient = ctx.createLinearGradient(0, scrimTop, 0, height - footerBarHeight);
    scrimGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    scrimGradient.addColorStop(0.20, 'rgba(0, 0, 0, 0.65)');
    scrimGradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.92)');
    scrimGradient.addColorStop(1, 'rgba(0, 0, 0, 0.99)');
    ctx.fillStyle = scrimGradient;
    ctx.fillRect(0, scrimTop, width, height - footerBarHeight - scrimTop);

    // Top Strip: Location (Left) & "🔴 पूरी खबर डिस्क्रिप्शन में" (Right)
    if (card.location) {
      drawLocationBadge(ctx, 48, topStripY, card.location);
    }
    if (card.showCallout) {
      drawCalloutTag(ctx, width - 48, topStripY, card.calloutTag);
    }

    // Photo Disclaimer Watermark along Left Edge, Rotated 90°
    drawPhotoDisclaimerWatermark(ctx, width, height, card);

    // 3-Line News Headline Caption in Baloo 2 font - Justified / Center / Left
    drawRenderedHeadlineLines(
      ctx,
      headlineLines,
      card.highlightColor || '#FFE600',
      width,
      headlineStartY,
      headlineFontSize,
      headlineLineHeight,
      'center',
      48,
      false,
      false,
      card.headlineFontFamily || 'Baloo 2'
    );
  }

  // 7. Render Header / Jacket on the TOPMOST LAYER so it stays pristine, above photos & watermarks
  if (card.frameDesign === 'jacket-default') {
    // jacket-default already handled top bar and footer in drawDefaultJacketContent
  } else if (card.frameDesign === 'jacket-investigation') {
    // Special Investigation Header
    const headH = 64;
    const grad = ctx.createLinearGradient(0, 0, width, 0);
    grad.addColorStop(0, '#0a0a0a');
    grad.addColorStop(0.5, '#171717');
    grad.addColorStop(1, '#451a03');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, headH);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, headH - 4, width, 4);

    // Badge: 🔍 विशेष पड़ताल
    ctx.fillStyle = '#F59E0B';
    drawRoundedRect(ctx, 32, 12, 210, 40, 8);
    ctx.fill();
    ctx.font = '900 22px "Baloo 2", sans-serif';
    ctx.fillStyle = '#0a0a0a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔍 विशेष पड़ताल', 48, 32);

    ctx.font = '900 24px "Baloo 2", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(card.investigationCaseNumber || card.brandName || 'INVESTIGATION REPORT', 265, 32);

    ctx.font = '900 18px monospace';
    ctx.fillStyle = '#FBBF24';
    ctx.textAlign = 'right';
    ctx.fillText('EXCLUSIVE', width - 36, 32);
  } else if (card.showMasterBranding === false) {
    const activeHeaderPng =
      card.frameDesign === 'jacket-epaper' && (card as any).epaperHeadersByRatio
        ? ((card as any).epaperHeadersByRatio[card.aspectRatio || '4:5'] || undefined)
        : getActiveHeaderPng(card);
    if (activeHeaderPng) {
      try {
        const headerImg = await loadImage(activeHeaderPng);
        const headerAspect = headerImg.width / headerImg.height;
        const drawH = width / headerAspect;
        ctx.drawImage(headerImg, 0, 0, width, drawH);
      } catch (err) {
        console.warn('Custom header load error:', err);
      }
    }
  } else {
    const activeHeaderPng =
      card.frameDesign === 'jacket-epaper' && (card as any).epaperHeadersByRatio
        ? ((card as any).epaperHeadersByRatio[card.aspectRatio || '4:5'] || undefined)
        : getActiveHeaderPng(card);
    if (card.frameDesign === 'custom-png') {
      if (!card.hideDefaultHeaderInCustomFrame) {
        if (activeHeaderPng) {
          try {
            const headerImg = await loadImage(activeHeaderPng);
            const headerAspect = headerImg.width / headerImg.height;
            const drawH = width / headerAspect;
            ctx.drawImage(headerImg, 0, 0, width, drawH);
          } catch (err) {
            drawOriginalHeader(ctx, width, card, customLogoImg);
          }
        } else {
          drawOriginalHeader(ctx, width, card, customLogoImg);
        }
      }
    } else if (activeHeaderPng) {
      try {
        const headerImg = await loadImage(activeHeaderPng);
        const headerAspect = headerImg.width / headerImg.height;
        const drawH = width / headerAspect;
        ctx.drawImage(headerImg, 0, 0, width, drawH);
      } catch (err) {
        drawOriginalHeader(ctx, width, card, customLogoImg);
      }
    } else if (card.frameDesign === 'jacket-epaper') {
      drawEpaperMastheadHeader(ctx, width, card);
    } else {
      // jacket-original, jacket-breaking-red, jacket-quote & jacket-text-breaking use the official header!
      drawOriginalHeader(ctx, width, card, customLogoImg);
    }
  }

  // Full frame transparent overlay PNG when custom-png template is selected OR when frame overlay is uploaded
  if ((card.frameDesign === 'custom-png' || card.customFrameOverlayPng) && card.customFrameOverlayPng) {
    const isCustomPngTemplate = card.frameDesign === 'custom-png';
    const overlayImg = await loadImage(card.customFrameOverlayPng, {
      isMandatory: isCustomPngTemplate,
      assetName: 'कस्टम फ्रेम ओवरले',
    });
    if (isCustomPngTemplate && (!overlayImg || overlayImg.naturalWidth <= 1 || overlayImg.naturalHeight <= 1)) {
      throw new Error('अनिवार्य कस्टम फ्रेम ओवरले लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।');
    }
    ctx.drawImage(overlayImg, 0, 0, width, height);
  }

  // 7C. Date Stamp: Vertical along Right Wall, Rotated 270° in Hindi (Legacy / Standard only; Dynamic Frames render their own single date layer)
  const isDynamicFrameActive = Boolean(card.customDynamicFrame || (card.frameDesign && card.frameDesign.startsWith('df_')));
  if (card.showDate !== false && !isDynamicFrameActive && card.frameDesign !== 'jacket-default' && card.frameDesign !== 'jacket-text-breaking' && card.frameDesign !== 'jacket-morning' && card.frameDesign !== 'jacket-epaper') {
    drawDateStamp(ctx, width, height, card);
  }

  // 8. Permanent Theme Footer Bar (Exact reproduction of Footer.png)
  const activeFooter =
    card.frameDesign === 'jacket-epaper' && (card as any).epaperFootersByRatio
      ? ((card as any).epaperFootersByRatio[card.aspectRatio || '4:5'] || undefined)
      : getActiveFooterPng(card);
  const shouldDrawFooter =
    (card.showMasterBranding !== false || Boolean(activeFooter)) &&
    card.frameDesign !== 'jacket-default' &&
    !(card.frameDesign === 'custom-png' && card.hideDefaultFooterInCustomFrame);

  if (shouldDrawFooter) {
    if (card.frameDesign === 'jacket-epaper' && !activeFooter) {
      drawEpaperNewspaperFooter(ctx, width, height, footerBarHeight, card);
    } else {
      await drawThemeFooterBar(
        ctx,
        width,
        height,
        footerBarHeight,
        card.socialHandle,
        card.whatsappNumber,
        activeFooter,
        card.websiteUrl,
      card.activeSocialIcons as any,
      card.showMobileNumber,
      card.footerBgColor || '#FFFFFF',
      card.footerTextColor,
      card.footerIconStyle || 'color',
      card.showWebsite,
      card.customFooterConfig || (card.customDynamicFrame as any)?.footerConfig
    );
    }
  }

  // 9. Draw Custom Floating Text Overlays (Custom fonts, colors, badges)
  if (card.customTextOverlays && card.customTextOverlays.length > 0) {
    for (const item of card.customTextOverlays) {
      if (!item.text || !item.text.trim()) continue;
      ctx.save();
      const posX = (width * (item.x ?? 50)) / 100;
      const posY = (height * (item.y ?? 50)) / 100;
      const fontSize = Math.round((item.fontSize || 28) * 1.8);
      const fontFam = item.fontFamily || 'Baloo 2';
      ctx.font = `${item.isBold !== false ? '800' : '600'} ${fontSize}px "${fontFam}", sans-serif`;

      const metrics = ctx.measureText(item.text);
      const textW = metrics.width;
      const textH = fontSize * 1.2;
      const padX = 24;
      const padY = 12;

      if (item.backgroundColor && item.backgroundColor !== 'transparent') {
        ctx.fillStyle = item.backgroundColor;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
        const bStyle = item.boxStyle || 'curve';
        const boxX = posX - textW / 2 - padX;
        const boxY = posY - textH / 2 - padY;
        const totalW = textW + padX * 2;
        const totalH = textH + padY * 2;

        if (bStyle === 'square') {
          ctx.fillRect(boxX, boxY, totalW, totalH);
        } else if (bStyle === 'round') {
          drawRoundedRect(ctx, boxX, boxY, totalW, totalH, totalH / 2);
          ctx.fill();
        } else if (bStyle === 'news_style') {
          const slant = Math.round(totalH * 0.28);
          ctx.beginPath();
          ctx.moveTo(boxX + slant, boxY);
          ctx.lineTo(boxX + totalW, boxY);
          ctx.lineTo(boxX + totalW - slant, boxY + totalH);
          ctx.lineTo(boxX, boxY + totalH);
          ctx.closePath();
          ctx.fill();
        } else {
          drawRoundedRect(ctx, boxX, boxY, totalW, totalH, 14);
          ctx.fill();
        }
        ctx.shadowColor = 'transparent';
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
      }

      ctx.fillStyle = item.color || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, posX, posY);
      ctx.restore();
    }
  }

  // 10. Always render Watermark and Date Stamp on the TOPMOST visual layer of the canvas (skip Date Stamp for E-Paper & dedicated jackets)
  drawPhotoDisclaimerWatermark(ctx, width, height, card);
  if (
    card.showDate !== false &&
    !isDynamicFrameActive &&
    card.frameDesign !== 'jacket-default' &&
    card.frameDesign !== 'jacket-text-breaking' &&
    card.frameDesign !== 'jacket-morning' &&
    card.frameDesign !== 'jacket-epaper'
  ) {
    drawDateStamp(ctx, width, height, card);
  }

  return canvas;
}

function getCanvasFilterString(filters?: any): string {
  if (!filters) return 'none';
  const { brightness, contrast, saturate, sepia, grayscale } = filters;
  const parts: string[] = [];
  if (brightness !== undefined && brightness !== 100) parts.push(`brightness(${brightness}%)`);
  if (contrast !== undefined && contrast !== 100) parts.push(`contrast(${contrast}%)`);
  if (saturate !== undefined && saturate !== 100) parts.push(`saturate(${saturate}%)`);
  if (sepia !== undefined && sepia > 0) parts.push(`sepia(${sepia}%)`);
  if (grayscale !== undefined && grayscale > 0) parts.push(`grayscale(${grayscale}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

// Helper: Draw image with cover aspect ratio, custom crop (X/Y) and zoom
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  cropX: number = 0.5,
  cropY: number = 0.5,
  zoom: number = 1.0,
  filterStr?: string
) {
  const safeZoom = Math.max(1, zoom || 1);
  const imgRatio = img.width / img.height;
  const targetRatio = w / h;
  let baseSWidth: number;
  let baseSHeight: number;

  if (imgRatio > targetRatio) {
    baseSHeight = img.height;
    baseSWidth = img.height * targetRatio;
  } else {
    baseSWidth = img.width;
    baseSHeight = img.width / targetRatio;
  }

  // Calculate scaled sampling area
  const sWidth = baseSWidth / safeZoom;
  const sHeight = baseSHeight / safeZoom;

  // Maximum movable room in source image
  const maxMoveX = Math.max(0, img.width - sWidth);
  const maxMoveY = Math.max(0, img.height - sHeight);

  const safeCropX = Math.max(0, Math.min(1, cropX));
  const safeCropY = Math.max(0, Math.min(1, cropY));

  const sx = maxMoveX * safeCropX;
  const sy = maxMoveY * safeCropY;

  ctx.save();
  if (filterStr && filterStr !== 'none' && (ctx as any).filter !== undefined) {
    (ctx as any).filter = filterStr;
  }
  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
  ctx.restore();
}

// Signature Top-Right Swoosh Arcs
function drawTopRightSwoosh(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.save();
  const startX = width - 180;
  const endY = 240;

  // Outer Black swoosh
  ctx.fillStyle = '#050505';
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(startX - 20, 0);
  ctx.quadraticCurveTo(width - 20, 60, width, endY + 40);
  ctx.closePath();
  ctx.fill();

  // Middle Yellow swoosh
  ctx.fillStyle = '#FFDD00';
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(startX, 0);
  ctx.quadraticCurveTo(width - 15, 50, width, endY + 20);
  ctx.closePath();
  ctx.fill();

  // Inner Red swoosh
  ctx.fillStyle = '#E50914';
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(startX + 30, 0);
  ctx.quadraticCurveTo(width - 10, 40, width, endY);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Official Logo Badge at Top-Left
function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  brandName: string = 'AI News Maker',
  tagline: string = 'भारत के जिलों से आपके दिलों तक'
) {
  ctx.save();
  const boxW = 280;
  const boxH = 92;
  const radius = 16;

  // Shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;

  // Yellow rounded container
  ctx.fillStyle = '#FFEA00';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Red Border
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#D91A2A';
  ctx.stroke();

  // Blue Globe Icon (Left inside badge)
  const globeX = x + 44;
  const globeY = y + 42;
  const globeR = 30;
  ctx.beginPath();
  ctx.arc(globeX, globeY, globeR, 0, Math.PI * 2);
  ctx.fillStyle = '#1D4ED8';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  // Simple continents on globe in yellow/orange
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(globeX - 6, globeY - 6, 12, 0, Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(globeX + 8, globeY + 8, 10, 0, Math.PI);
  ctx.fill();

  // Latitude/longitude lines
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(globeX, globeY, globeR - 2, 10, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Text: "ब्रेकिंग" (Red)
  ctx.fillStyle = '#DC2626';
  ctx.font = 'bold 30px "Mukta", "Noto Sans Devanagari", sans-serif';
  ctx.fillText('ब्रेकिंग', x + 90, y + 36);

  // Text: "न्यूज़वाला" (Red)
  ctx.font = 'bold 24px "Mukta", "Noto Sans Devanagari", sans-serif';
  ctx.fillText('न्यूज़वाला', x + 90, y + 62);

  // Bottom Tagline bar inside badge
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(x + 88, y + 68, boxW - 96, 18, 4);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(tagline, x + 93, y + 81);

  ctx.restore();
}

// Top Location Badge (Above Headline with dynamic width & configurable color)
function drawLocationBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  locationText: string,
  bgColor?: string,
  textColor: string = '#FFFFFF'
) {
  if (!locationText) return;
  const cleanLoc = formatCleanLocationText(locationText) || 'लोकेशन';
  ctx.save();
  ctx.font = '800 20px "Baloo 2", "Noto Sans Devanagari", sans-serif';
  const textW = ctx.measureText(cleanLoc).width;
  const badgeW = Math.max(76, Math.round(textW + 44));
  const badgeH = 36;

  // Background color (Default: vibrant news blue or caller-specified badge color)
  const finalBgColor = bgColor || '#1D4ED8';
  ctx.fillStyle = finalBgColor;
  ctx.beginPath();
  ctx.roundRect(x, y, badgeW, badgeH, 6);
  ctx.fill();

  // Subtle highlight border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Standalone Teardrop Map Pin icon (white, no outer circle disc)
  const pinCx = x + 17;
  const pinCy = y + 14.5;
  const pinR = 6.2;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(pinCx, pinCy, pinR, Math.PI * 0.85, Math.PI * 2.15, false);
  ctx.lineTo(pinCx, y + badgeH - 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = finalBgColor;
  ctx.beginPath();
  ctx.arc(pinCx, pinCy, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Location text in crisp white, vertically centered
  ctx.fillStyle = textColor || '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanLoc, x + 28, y + badgeH / 2 + 1);

  ctx.restore();
}

// Callout Tag "🔴 पूरी खबर डिस्क्रिप्शन में" (Top Right above Headline)
function drawCalloutTag(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  y: number,
  text: string
) {
  const cleanText = (text || '').replace('🔴', '').trim();
  if (!cleanText) {
    return;
  }
  ctx.save();
  ctx.font = '800 22px "Baloo 2", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const textWidth = ctx.measureText(cleanText).width;
  const pillW = textWidth + 56;
  const pillH = 40;
  const pillX = rightX - pillW;

  // Background white box
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(pillX, y, pillW, pillH, 6);
  ctx.fill();

  // Yellow accent border
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFE600';
  ctx.stroke();

  // Red pulsing dot
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(pillX + 20, y + pillH / 2, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Text in Baloo 2
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanText, pillX + 36, y + pillH / 2 + 1);

  ctx.restore();
}

// Utility: wrap string into array of lines based on maxWidth and current context font
function wrapTextIntoLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return [];
  const words = text.split(/[ \t]+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testW = ctx.measureText(testLine).width;
    if (testW > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

// Background for Morning Jacket (Health, Quotes, Positive Updates)
async function drawMorningJacketBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgStyle?: 'light-mesh' | 'sunrise' | 'green-nature' | 'pure-white' | 'custom-image',
  customBgUrl?: string
) {
  ctx.save();
  if (customBgUrl && customBgUrl.trim().length > 0) {
    try {
      const bgImg = await loadImage(customBgUrl);
      drawImageCover(ctx, bgImg, 0, 0, width, height, 0.5, 0.5, 1);

      // 1. Subtle soft dark scrim (25% black) for high typography contrast - EXACT match to CardPreview bg-black/25
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle top vignette to protect custom header PNG - EXACT match to CardPreview h-28 from-black/60 via-black/20
      const topVignette = ctx.createLinearGradient(0, 0, 0, 240);
      topVignette.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
      topVignette.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
      topVignette.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topVignette;
      ctx.fillRect(0, 0, width, 240);

      // 3. Subtle bottom vignette to protect custom footer PNG - EXACT match to CardPreview h-32 from-black/70 via-black/30
      const botVignette = ctx.createLinearGradient(0, height - 280, 0, height);
      botVignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      botVignette.addColorStop(0.45, 'rgba(0, 0, 0, 0.30)');
      botVignette.addColorStop(1, 'rgba(0, 0, 0, 0.75)');
      ctx.fillStyle = botVignette;
      ctx.fillRect(0, height - 280, width, 280);

      ctx.restore();
      return;
    } catch {
      // Fallback to procedural background if custom image fails
    }
  }

  if (bgStyle === 'pure-white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  if (bgStyle === 'sunrise') {
    const sGrad = ctx.createLinearGradient(0, 0, width, height);
    sGrad.addColorStop(0, '#D97706'); // amber-600
    sGrad.addColorStop(0.5, '#EA580C'); // orange-500
    sGrad.addColorStop(1, '#9A3412'); // amber-800
    ctx.fillStyle = sGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  if (bgStyle === 'green-nature') {
    const gGrad = ctx.createLinearGradient(0, 0, width, height);
    gGrad.addColorStop(0, '#065F46'); // emerald-800
    gGrad.addColorStop(0.5, '#134E4A'); // teal-900
    gGrad.addColorStop(1, '#052E16'); // green-950
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  // Default: Atmospheric dark morning gradient with ambient glow - EXACT match to CardPreview
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#451A03'); // amber-950/80
  bgGrad.addColorStop(0.5, '#0A0A0A'); // neutral-950
  bgGrad.addColorStop(1, '#0A0A0A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft warm ambient circular glows
  const rad1 = ctx.createRadialGradient(width - 50, 50, 10, width - 50, 50, 520);
  rad1.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  rad1.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = rad1;
  ctx.fillRect(0, 0, width, height);

  const rad2 = ctx.createRadialGradient(50, height - 120, 10, 50, height - 120, 520);
  rad2.addColorStop(0, 'rgba(234, 88, 12, 0.22)');
  rad2.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = rad2;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

// ============================================================================
// GRAPHIC 1 — NEWS GRAPHIC TEMPLATE (graphic_001)
// Aspect Ratio: STRICT 4:5 (1080 x 1350)
// Plan: BASIC
function isColorDark(hexColor?: string): boolean {
  if (!hexColor || hexColor === 'transparent') return true;
  const hex = hexColor.replace('#', '');
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
  }
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
  }
  return true;
}

// ============================================================================
// AUTHORITATIVE DYNAMIC FRAME CANVAS EXPORTER
// Single source of truth rendering identical to Studio preview:
// Background, Multi-Photo Slots, Logo, Location Badge with internal textRegion,
// Story Callout PNG, Headline Typography (supporting #000000 black text), Footer.
// ============================================================================
async function drawAuthoritativeDynamicFrameCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  df: DynamicFrame,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  const canvasFilterStr = (card.imageFilter && card.imageFilter !== 'none')
    ? card.imageFilter
    : getCanvasFilterString(card.imageFilters);

  const isStatementFrame = Boolean(df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi');
  const isTextBreakingFrame = Boolean(df.newsFrameCategory === 'text_breaking' || df.designCategory === 'Text Breaking' || card.newsType === 'text_breaking');
  const isPackageFrame = Boolean(
    df.newsFrameCategory === 'package_frame' ||
    df.designCategory === 'Package Frames' ||
    df.designCategory === 'Package Frame' ||
    card.newsType === 'package_frame'
  );
  const isSuvicharFrame = Boolean(df.newsFrameCategory === 'suvichar' || df.designCategory === 'Suvichar' || card.newsType === 'suvichar');
  const isChangeableBgMode = isStatementFrame || isTextBreakingFrame || isPackageFrame || isSuvicharFrame;
  const pkgMainPhotoCheck = (card.images?.main || (card as any).photoUrl || (card.extractedArticlePhotos || [])[0] || '').trim();
  const isPkgPngLayoutExp = card.layout === 'package-png' || card.layout === 'package-png-circle';
  const hasPackagePngOverlay = Boolean(isPackageFrame && isPkgPngLayoutExp && pkgMainPhotoCheck && pkgMainPhotoCheck !== card.packageBgPhoto);
  const defaultCrimsonBgUrl = (!card.statementBackgroundImageUrl && !card.statementBackgroundColor && (isStatementFrame || isTextBreakingFrame || isPackageFrame))
    ? '/assets/default_crimson_pattern_bg.jpg'
    : undefined;
  const defaultSuvicharBgUrl = (!card.statementBackgroundImageUrl && !card.statementBackgroundColor && isSuvicharFrame)
    ? (getDefaultAssetLibrariesFallback('suvichar_background')[0]?.url || undefined)
    : undefined;
  const effectiveSuvicharSolidHexExp = isSuvicharFrame && df.statementOptions?.solidBackgroundHex?.toLowerCase() === '#c81e1e'
    ? undefined
    : df.statementOptions?.solidBackgroundHex;
  const effectiveStmtBgUrl = card.statementBackgroundImageUrl || defaultCrimsonBgUrl || defaultSuvicharBgUrl;
  const hasCustomBgOverride = isChangeableBgMode && Boolean(
    effectiveStmtBgUrl ||
    (card.statementBackgroundColor && card.statementBackgroundColor !== df.statementOptions?.solidBackgroundHex)
  );

  // 0. BASE CANVAS FILL (Supports changeable Bayanbazi / Text Breaking / Suvichar / Package backgrounds)
  ctx.fillStyle = isChangeableBgMode
    ? (card.statementBackgroundColor || effectiveSuvicharSolidHexExp || (isSuvicharFrame ? '#FFF8EB' : (df.primaryBackgroundHex || '#7F1D1D')))
    : (df.primaryBackgroundHex || '#0B1329');
  ctx.fillRect(0, 0, width, height);

  if (isChangeableBgMode && effectiveStmtBgUrl) {
    try {
      const stmtBgImg = await loadImage(getSafeImageUrl(effectiveStmtBgUrl));
      if (stmtBgImg && stmtBgImg.naturalWidth > 1) {
        ctx.save();
        if (isSuvicharFrame) {
          ctx.globalAlpha = Math.max(0.05, Math.min(1, card.suvicharBgOpacity ?? 0.35));
        }
        drawImageCover(ctx, stmtBgImg, 0, 0, width, height, 0.5, 0.5, 1, canvasFilterStr);
        ctx.restore();
      }
    } catch (e) {
      console.warn('Statement background image load error:', e);
    }
  }

  // LAYER 1: PHOTO SLOTS (Regular/Breaking: underneath PNG artwork; Bayanbazi/Package/SecondLayer: above BG artwork)
  const rawResolvedSlots = resolveEffectivePhotoSlots(df.photoSlots, card.layout).filter((slot, idx) => {
    const photoLayer = df.layers?.find((l) => l.id === `layer_photo_${slot.id}`) || (idx === 0 ? df.layers?.find((l) => l.type === 'photo') : undefined);
    return photoLayer ? photoLayer.visible !== false : true;
  });
  const pngOverlaySlotRectExp = df.layers?.find((l) => l.id === 'layer_png_overlay')?.rect;
  const effectivePhotoSlots = isTextBreakingFrame
    ? []
    : (isPackageFrame && isPkgPngLayoutExp)
    ? [{
        id: 'slot_pkg_png',
        name: 'पैकेज PNG कटआउट',
        slotType: 'cutout' as const,
        cropMode: 'contain' as const,
        bgRemoval: true,
        rect: (pngOverlaySlotRectExp && !(pngOverlaySlotRectExp.x === 0 && pngOverlaySlotRectExp.y === 0 && pngOverlaySlotRectExp.width === 100 && pngOverlaySlotRectExp.height === 100))
          ? pngOverlaySlotRectExp
          : { x: 10, y: 34, width: 80, height: 58 },
      }]
    : rawResolvedSlots;
  const explicitPhotoLayerZ = df.layers?.find((l) => l.type === 'photo')?.zIndex;
  const isPhotoSecondLayer = explicitPhotoLayerZ !== undefined
    ? explicitPhotoLayerZ >= 10
    : Boolean(
        df.isStatementFrame ||
        df.newsFrameCategory === 'bayanbazi' ||
        card.newsType === 'bayanbazi' ||
        df.newsFrameCategory === 'package_frame' ||
        df.designCategory === 'Package Frames' ||
        df.designCategory === 'Package Frame'
      );

  const drawDynamicPhotoSlots = async () => {
    if (!effectivePhotoSlots || effectivePhotoSlots.length === 0) return;
    for (let sIdx = 0; sIdx < effectivePhotoSlots.length; sIdx++) {
      const slot = effectivePhotoSlots[sIdx];
      const defaultAsset = slot.defaultAssetUrl || (sIdx === 0
        ? (df.id === 'df_testing_1_double'
          ? 'https://images.unsplash.com/photo-1531415074868-036b107e7752?w=800&q=80'
          : undefined)
        : (df.id === 'df_testing_1_double'
          ? 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&q=80'
          : undefined));
      const availablePhotos = card.extractedArticlePhotos || [];
      const rawMainPhoto = (card.images?.main || (card as any).photoUrl || (card as any).testSamplePhotoUrl || availablePhotos[0] || '').trim();
      const slotSrc = sIdx === 0
        ? rawMainPhoto
        : sIdx === 1
        ? ((card.secondaryPhoto || card.images?.second || availablePhotos[1] || '').trim())
        : sIdx === 2
        ? ((card.images?.third || availablePhotos[2] || '').trim())
        : sIdx === 3
        ? ((card.images?.fourth || availablePhotos[3] || '').trim())
        : ((availablePhotos[sIdx] || '').trim());
      const src = slotSrc || defaultAsset || (sIdx === 0 ? rawMainPhoto : undefined);
      if (!src) continue;

      try {
        const isMainRequired = sIdx === 0 && Boolean(rawMainPhoto);
        let pImg: HTMLImageElement;
        try {
          pImg = await loadImage(src, isMainRequired ? { isMandatory: true, assetName: 'समाचार फोटो' } : undefined);
        } catch (loadErr) {
          const domFallback = getDomImageFallback(src, sIdx === 0);
          if (domFallback && domFallback.naturalWidth > 1) {
            pImg = domFallback;
          } else {
            throw loadErr;
          }
        }
        if (isMainRequired && (pImg.naturalWidth <= 1 || pImg.naturalHeight <= 1)) {
          const domFallback = getDomImageFallback(src, true);
          if (domFallback && domFallback.naturalWidth > 1) {
            pImg = domFallback;
          } else {
            throw new Error('अनिवार्य समाचार फोटो लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फोटो पुनः चुनें।');
          }
        }
        const isBayanbaziSlot = Boolean(df.isStatementFrame || df.newsFrameCategory === 'bayanbazi' || card.newsType === 'bayanbazi');
        const isPkgCutoutSlot = Boolean(hasPackagePngOverlay && sIdx === 0);
        const footerTopPct = df.footerConfig?.rect?.y ?? 92;
        const expandedTopPct = isBayanbaziSlot
          ? Math.max(36, slot.rect.y - 16)
          : isPkgCutoutSlot
          ? Math.max(32, slot.rect.y - 12)
          : slot.rect.y;
        const expandedBottomPct = (isBayanbaziSlot || isPkgCutoutSlot)
          ? Math.min(footerTopPct, slot.rect.y + slot.rect.height)
          : (slot.rect.y + slot.rect.height);
        const slotX = (slot.rect.x / 100) * width;
        const slotY = (expandedTopPct / 100) * height;
        const slotW = (slot.rect.width / 100) * width;
        const slotH = (Math.max(slot.rect.height, expandedBottomPct - expandedTopPct) / 100) * height;

        const slotKey = slot.id || (sIdx === 0 ? 'main' : sIdx === 1 ? 'second' : sIdx === 2 ? 'third' : sIdx === 3 ? 'fourth' : `slot_${sIdx}`);
        const crop = card.imagePositions?.[slotKey] || (sIdx === 0 ? (card.imagePositions?.main || card.imagePosition) : undefined) || { x: 50, y: 50, zoom: 1 };
        const cropX = (crop.x ?? 50) / 100;
        const cropY = (crop.y ?? 50) / 100;
        const zoom = Math.max(1, crop.zoom ?? 1);

        const useTopBlend = Boolean(
          !(hasPackagePngOverlay && sIdx === 0) &&
          (
            slot.topEdgeBlend ||
            df.statementOptions?.topEdgeBlend ||
            (isStatementFrame && !slot.bgRemoval)
          )
        );

        ctx.save();
        ctx.beginPath();
        if (slot.borderRadius) {
          ctx.roundRect(slotX, slotY, slotW, slotH, slot.borderRadius);
        } else {
          ctx.rect(slotX, slotY, slotW, slotH);
        }
        ctx.clip();

        if (useTopBlend && typeof document !== 'undefined') {
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = Math.max(1, Math.round(slotW));
          tempCanvas.height = Math.max(1, Math.round(slotH));
          const tctx = tempCanvas.getContext('2d');
          if (tctx) {
            drawImageCover(tctx, pImg, 0, 0, tempCanvas.width, tempCanvas.height, cropX, cropY, zoom, canvasFilterStr);
            tctx.globalCompositeOperation = 'destination-in';
            const grad = tctx.createLinearGradient(0, 0, 0, tempCanvas.height);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(0.12, 'rgba(0,0,0,0.45)');
            grad.addColorStop(0.26, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,1)');
            tctx.fillStyle = grad;
            tctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
            ctx.drawImage(tempCanvas, slotX, slotY, slotW, slotH);
          } else {
            drawImageCover(ctx, pImg, slotX, slotY, slotW, slotH, cropX, cropY, zoom, canvasFilterStr);
          }
        } else if ((hasPackagePngOverlay && sIdx === 0) || slot.cropMode === 'contain' || slot.slotType === 'cutout' || slot.bgRemoval) {
          const isBayanCutout = Boolean(isStatementFrame && !(hasPackagePngOverlay && sIdx === 0));
          const isPkgPngCutout = Boolean(hasPackagePngOverlay && sIdx === 0);
          const effectiveZoom = isBayanCutout
            ? ((!crop.zoom || crop.zoom === 1) ? 1.24 : zoom * 1.24)
            : isPkgPngCutout
            ? ((!crop.zoom || crop.zoom === 1) ? 1.05 : zoom)
            : zoom;
          const imgRatio = pImg.naturalWidth / Math.max(1, pImg.naturalHeight);
          const slotRatio = slotW / Math.max(1, slotH);
          let dw = slotW;
          let dh = slotH;
          if (imgRatio > slotRatio) {
            dh = slotW / imgRatio;
          } else {
            dw = slotH * imgRatio;
          }
          const zoomedW = dw * effectiveZoom;
          const zoomedH = dh * effectiveZoom;
          const panFactor = isPkgPngCutout ? 0.85 : (isBayanCutout ? 0.65 : 0);
          const panShiftX = panFactor ? (((crop.x ?? 50) - 50) / 100) * slotW * panFactor : 0;
          const panShiftY = panFactor ? (((crop.y ?? 50) - 50) / 100) * slotH * panFactor : 0;
          const dx = (slotX + (slotW - zoomedW) * 0.5) + panShiftX;
          const dy = (slotY + (slotH - zoomedH)) + panShiftY;
          ctx.save();
          if (canvasFilterStr && canvasFilterStr !== 'none') ctx.filter = canvasFilterStr;
          ctx.drawImage(pImg, dx, dy, zoomedW, zoomedH);
          ctx.restore();
        } else {
          drawImageCover(ctx, pImg, slotX, slotY, slotW, slotH, cropX, cropY, zoom, canvasFilterStr);
        }
        ctx.restore();
      } catch (e) {
        if (sIdx === 0 && Boolean(rawMainPhoto)) {
          console.warn('Main photo slot load error in canvas exporter:', e);
          throw e;
        }
        console.warn('Photo slot load error:', e);
      }
    }
  };

  if (!isPhotoSecondLayer) {
    await drawDynamicPhotoSlots();
  }

  // LAYER 1.2: DYNAMIC FRAME CIRCLE PHOTO OVERLAY (1 Photo + 1 Circle Overlay Photo)
  const isCircleActive1 = Boolean(
    (card.layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.photoLayoutMode === 'single_circle' || card.showCirclePhoto === true) &&
    card.layout !== 'single' &&
    card.photoLayoutMode !== 'single'
  );
  if (isCircleActive1) {
    const circleSrc = card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto;
    if (circleSrc) {
      try {
        const circleImg = await loadImage(circleSrc);
        if (circleImg) {
          const cx = ((card.insetPosition?.x ?? 72) / 100) * width;
          const cy = ((card.insetPosition?.y ?? 28) / 100) * height;
          const radius = (((card.circlePhotoScale || 28) / 100) * width) / 2;

          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 6;

          ctx.beginPath();
          ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.clip();

          drawImageCover(ctx, circleImg, cx - radius, cy - radius, radius * 2, radius * 2, 0.5, 0.5, 1, canvasFilterStr);
          ctx.restore();
        }
      } catch (e) {
        console.warn('Dynamic frame inset circle photo error:', e);
      }
    }
  }

  // LAYER 1.5: DEDICATED TEXT WATERMARK (Priority 8: Strictly clipped to Photo Slots, drawn underneath PNG Artwork)
  const isImageWatermarkActive = Boolean(card.watermarkMode === 'image' || (card.watermarkType === 'image' && card.watermarkImage));
  const isTextWatermarkActive = (card.showTextWatermark === true || card.showSuperBreakingWatermark === true || card.watermarkMode === 'text') && !isImageWatermarkActive;

  if (isTextWatermarkActive || isImageWatermarkActive) {
    ctx.save();
    // Clip strictly to photo slot bounds so watermark NEVER bleeds onto headline, footer or frame borders
    ctx.beginPath();
    if (effectivePhotoSlots && effectivePhotoSlots.length > 0) {
      const maxHeadlineY = (df.textSlots?.[0]?.rect?.y ? (df.textSlots[0].rect.y / 100) * height : height * 0.6);
      effectivePhotoSlots.forEach(slot => {
        const sx = (slot.rect.x / 100) * width;
        const sy = (slot.rect.y / 100) * height;
        const sw = (slot.rect.width / 100) * width;
        const rawH = (slot.rect.height / 100) * height;
        const sh = Math.min(rawH, Math.max(0, maxHeadlineY - sy));
        ctx.rect(sx, sy, sw, sh);
      });
    } else {
      ctx.rect(0, 0, width, height * 0.58);
    }
    ctx.clip();

    if (isImageWatermarkActive && card.watermarkImage) {
      try {
        const wmImg = await loadImage(card.watermarkImage);
        if (wmImg) {
          const imgOpacity = card.textWatermarkOpacity ?? card.watermarkOpacity ?? 0.15;
          ctx.globalAlpha = Math.max(0.05, Math.min(0.65, imgOpacity));
          const logoW = Math.round((card.watermarkScale || 90) * (width / 1080));
          const logoH = Math.round(logoW * (wmImg.height / wmImg.width));
          ctx.save();
          ctx.translate(width / 2, height * 0.28);
          const wmRotDeg = card.watermarkRotation ?? -20;
          ctx.rotate((wmRotDeg * Math.PI) / 180);
          const stepX = Math.max(280, logoW + 80);
          const stepY = Math.max(100, logoH + 60);
          for (let row = -5; row <= 5; row++) {
            const offsetX = (row % 2) * (stepX / 2);
            for (let col = -3; col <= 3; col++) {
              ctx.drawImage(wmImg, col * stepX + offsetX - logoW / 2, row * stepY - logoH / 2, logoW, logoH);
            }
          }
          ctx.restore();
        }
      } catch (err) {
        console.warn('Image watermark load error in photo viewport:', err);
      }
    } else if (isTextWatermarkActive) {
      const textContent = (card.textWatermarkContent || card.channelNameEn || card.brandName || card.watermarkText || 'BREAKING NEWS WALA').trim();
      const textOpacity = card.textWatermarkOpacity ?? card.watermarkOpacity ?? 0.18;
      const textColor = card.textWatermarkColor || 'white';
      ctx.globalAlpha = Math.max(0.05, Math.min(0.65, textOpacity));

      const colorHex = textColor === 'black' ? '#000000' : textColor === 'red' ? '#DC2626' : '#FFFFFF';
      ctx.fillStyle = colorHex;
      ctx.font = '900 24px "Arial", "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.save();
      ctx.translate(width / 2, height * 0.28);
      const wmRotDeg = card.watermarkRotation ?? -20;
      ctx.rotate((wmRotDeg * Math.PI) / 180);
      const textMetrics = ctx.measureText(textContent.toUpperCase());
      const measuredW = textMetrics ? textMetrics.width : (textContent.length * 16);
      const stepX = Math.max(340, Math.round(measuredW + 120));
      const stepY = 110;
      for (let row = -5; row <= 5; row++) {
        const offsetX = (row % 2) * (stepX / 2);
        for (let col = -3; col <= 3; col++) {
          ctx.fillText(textContent.toUpperCase(), col * stepX + offsetX, row * stepY);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // LAYER 2: PANEL B ORIGINAL PNG ARTWORK OVERLAY (Preserving transparency & natural curves)
  const overlayUrl = (df as any).transparentOverlayAsset || (df as any).overlayAssetUrl;
  const bgArtworkUrl = (hasCustomBgOverride && overlayUrl) ? overlayUrl : df.primaryBackgroundAsset;
  if (bgArtworkUrl) {
    const bgImg = await loadImage(getSafeImageUrl(bgArtworkUrl), {
      isMandatory: true,
      assetName: 'फ्रेम आर्टवर्क',
    });
    if (!bgImg || bgImg.naturalWidth <= 1 || bgImg.naturalHeight <= 1) {
      throw new Error('फ्रेम आर्टवर्क लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।');
    }
    let skipOpaqueBase = false;
    if (hasCustomBgOverride && !overlayUrl && typeof document !== 'undefined') {
      try {
        const probe = document.createElement('canvas');
        probe.width = 48;
        probe.height = 48;
        const pctx = probe.getContext('2d');
        if (pctx) {
          pctx.drawImage(bgImg, 0, 0, 48, 48);
          const pData = pctx.getImageData(0, 0, 48, 48).data;
          let hasAlpha = false;
          for (let i = 3; i < pData.length; i += 4) {
            if (pData[i] < 245) {
              hasAlpha = true;
              break;
            }
          }
          if (!hasAlpha) skipOpaqueBase = true;
        }
      } catch {}
    }
    if (!skipOpaqueBase) {
      ctx.drawImage(bgImg, 0, 0, width, height);
    }
  }

  // 2.5 TRANSPARENT OVERLAY ASSET (If configured separately and not already drawn)
  if (overlayUrl && overlayUrl !== bgArtworkUrl) {
    const overlayImg = await loadImage(getSafeImageUrl(overlayUrl), {
      isMandatory: true,
      assetName: 'फ्रेम ओवरले',
    });
    if (!overlayImg || overlayImg.naturalWidth <= 1 || overlayImg.naturalHeight <= 1) {
      throw new Error('फ्रेम ओवरले लोड नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें या फ्रेम पुनः चुनें।');
    }
    ctx.drawImage(overlayImg, 0, 0, width, height);
  }

  // LAYER 2.7: PACKAGE FRAME FIXED FOOTER/BACKGROUND PHOTO (Upward header blend; bottom footer area)
  const effectivePkgBgPhoto = isPkgPngLayoutExp ? card.packageBgPhoto : (card.packageBgPhoto || card.images?.main);
  if (isPackageFrame && effectivePkgBgPhoto) {
    try {
      const pkgBgImg = await loadImage(getSafeImageUrl(effectivePkgBgPhoto));
      if (pkgBgImg && pkgBgImg.naturalWidth > 1) {
        const bgY = Math.round(height * (hasPackagePngOverlay ? 0.45 : 0.47));
        const bgH = Math.round(height * (hasPackagePngOverlay ? 0.47 : 0.45));
        ctx.save();
        ctx.globalAlpha = hasPackagePngOverlay ? 0.35 : 1.0;
        if (typeof document !== 'undefined') {
          const tempBg = document.createElement('canvas');
          tempBg.width = width;
          tempBg.height = bgH;
          const bctx = tempBg.getContext('2d');
          if (bctx) {
            drawImageCover(bctx, pkgBgImg, 0, 0, width, bgH, 0.5, 0.5, 1, canvasFilterStr);
            bctx.globalCompositeOperation = 'destination-in';
            const grad = bctx.createLinearGradient(0, 0, 0, bgH);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(0.28, 'rgba(0,0,0,0.45)');
            grad.addColorStop(0.58, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,1)');
            bctx.fillStyle = grad;
            bctx.fillRect(0, 0, width, bgH);
            ctx.drawImage(tempBg, 0, bgY, width, bgH);
          } else {
            drawImageCover(ctx, pkgBgImg, 0, bgY, width, bgH, 0.5, 0.5, 1, canvasFilterStr);
          }
        } else {
          drawImageCover(ctx, pkgBgImg, 0, bgY, width, bgH, 0.5, 0.5, 1, canvasFilterStr);
        }
        ctx.restore();
      }
    } catch (e) {
      console.warn('Package background photo load error:', e);
    }
  }

  // LAYER 2.8: PHOTO SLOTS FOR STATEMENT / PACKAGE FRAMES (Drawn above BG artwork & 35% Package BG, below Logo/Location/Callout/Text)
  if (isPhotoSecondLayer) {
    await drawDynamicPhotoSlots();
  }

  // 3. LOGO (Bug Group I1 & I2: Master Branding check & Logo scale)
  if (df.headerConfig?.showLogo && card.showMasterBranding !== false) {
    const lRect = df.headerConfig.logoRect || { x: 5, y: 3.5, width: 22, height: 9 };
    const lx = (lRect.x / 100) * width;
    const ly = (lRect.y / 100) * height;
    const lw = (lRect.width / 100) * width;
    const lh = (lRect.height / 100) * height;
    const savedProf = typeof getSavedChannelProfile === 'function' ? getSavedChannelProfile() : null;
    const profileLogo =
      savedProf?.channelLogoPngUrl ||
      (savedProf?.channelLogoUrl?.endsWith('.gif') ? '' : savedProf?.channelLogoUrl);

    const resolvedLogoUrl =
      card.testLogoUrl ||
      card.customLogoPngUrl ||
      card.customLogoUrl ||
      card.channelLogoPngUrl ||
      card.channelLogoUrl ||
      card.activeLogoUrl ||
      profileLogo ||
      (card as any).channelLogo ||
      (card as any).logoUrl ||
      '/assets/breaking_news_wala_logo.png';
    const logoToDraw = customLogoImg || (resolvedLogoUrl ? await loadImage(resolvedLogoUrl).catch(() => null) : null) || await loadImage('/assets/breaking_news_wala_logo.png').catch(() => null);
    if (logoToDraw) {
      ctx.save();
      if (df.headerConfig.logoOpacity !== undefined) {
        ctx.globalAlpha = df.headerConfig.logoOpacity;
      }
      const scaleMultiplier = (card.logoScale || 1.25) / 1.25;
      const lAspect = logoToDraw.width / logoToDraw.height;
      let drawW = lw * scaleMultiplier;
      let drawH = lh * scaleMultiplier;
      if (lAspect > lw / lh) {
        drawH = drawW / lAspect;
      } else {
        drawW = drawH * lAspect;
      }
      const drawX = lRect.x > 50
        ? lx + Math.max(0, lw - drawW)
        : lRect.x > 25
        ? lx + (lw - drawW) / 2
        : lx;
      ctx.drawImage(logoToDraw, drawX, ly + (lh - drawH) / 2, drawW, drawH);
      ctx.restore();
    }
  }

  // 4. LOCATION BADGE (Respects Photo News Studio card.showLocation toggle & selected location badge style)
  if (card.showLocation !== false && (df.headerConfig?.showLocation !== false)) {
    const badgeScaleFactor = Math.max(0.60, Math.min(1.40, (card.locationBadgeScale ?? 86) / 100));
    const baseHeightPct = df.headerConfig.locationRect?.height ? Math.min(Math.max(df.headerConfig.locationRect.height, 3.6), 4.1) : 3.85;
    const targetHeightPct = Number((baseHeightPct * badgeScaleFactor).toFixed(2));
    const locRect = df.headerConfig.locationRect
      ? { ...df.headerConfig.locationRect, height: targetHeightPct }
      : { x: 5, y: 13.5, width: 28, height: targetHeightPct };
    const bx = (locRect.x / 100) * width;
    const by = (locRect.y / 100) * height;
    const bh = (locRect.height / 100) * height;

    const badgeId = card.selectedLocationBadgeId || df.headerConfig?.locationBadgeAssetId || df.locationBadgeAssetId;
    const userSelectedBadge = card.selectedLocationBadgeId ? getAssetLibraryItemById(card.selectedLocationBadgeId) : undefined;
    const badgeItem = userSelectedBadge || (badgeId ? getAssetLibraryItemById(badgeId) : undefined);
    let locAsset = card.customLocationBadgeUrl || userSelectedBadge?.url || df.headerConfig?.manualLocationAsset || (df.headerConfig as any)?.locationBadgeAssetUrl;
    const isLegacyDotLoc = typeof locAsset === 'string' && locAsset.startsWith('data:image/svg+xml') && !/<path[^>]*d=['"][^'"]*C/i.test(locAsset);
    if (isLegacyDotLoc) {
      locAsset = badgeItem?.url || getAssetLibraryItemById('loc_style_dual_tone_split')?.url;
    }
    if (!locAsset && badgeItem?.url) {
      locAsset = badgeItem.url;
    }

    let badgeDrawn = false;
    if (locAsset) {
      try {
        const safeLocAsset = toSafeSvgDataUrl(locAsset);
        const badgeImg = await loadImage(safeLocAsset);
        if (badgeImg && badgeImg.naturalWidth > 1 && badgeImg.naturalHeight > 1) {
          const nw = badgeImg.naturalWidth || badgeImg.width || 360;
          const nh = badgeImg.naturalHeight || badgeImg.height || 72;

          // Smart 3-Slice horizontal stretching matched to the badge SVG geometry
          const leftSlicePct = badgeItem?.sliceConfig?.leftWidthPct ?? df.sliceConfig?.leftWidthPct ?? df.headerConfig?.sliceConfig?.leftWidthPct ?? 0.18;
          const rightSlicePct = badgeItem?.sliceConfig?.rightWidthPct ?? df.sliceConfig?.rightWidthPct ?? df.headerConfig?.sliceConfig?.rightWidthPct ?? 0.05;
          const pinW = Math.round(nw * leftSlicePct);
          const capW = Math.round(nw * rightSlicePct);
          const midW = Math.max(1, nw - pinW - capW);

          const leftDestW = (pinW / nh) * bh;
          const rightDestW = (capW / nh) * bh;

          ctx.save();
          const typo = df.headerConfig.typographyConfig;
          const baseLocFont = card.locationFontSize ?? typo?.fontSize ?? df.headerConfig.locationFontSize ?? 19;
          let fontSize = Math.max(13, Math.min(Math.round(bh * 0.62), Math.round(baseLocFont * (width / 1080) * Math.max(0.82, Math.min(1.18, badgeScaleFactor)))));
          let locColor = resolveLocationBadgeContrastColor(
            badgeItem,
            card.locationBgColor || df.headerConfig.locationBgColor,
            card.locationTextColor || df.headerConfig.locationTextColor || typo?.color
          );
          const cleanLocText = formatCleanLocationText(card.location || '');
          const locFontName = card.locationFont || typo?.fontFamily || 'Baloo 2';
          ctx.font = `${typo?.weight || 800} ${fontSize}px "${locFontName}", "Noto Sans Devanagari", sans-serif`;
          const measuredTextW = ctx.measureText(cleanLocText).width * 1.04;

          // Snug horizontal sizing: hug actual text cleanly with minimal clean padding
          const isRightAnchored = (locRect.x > 45);
          const maxBw = isRightAnchored
            ? Math.round(width * 0.72)
            : Math.min(Math.round(width * 0.72), width - bx - 20);
          const minCenterW = 16;
          const neededCenterW = Math.max(minCenterW, measuredTextW + 26);
          const minTotalW = Math.max(68, Math.round(bh * 1.8));
          const dynamicBw = Math.min(maxBw, Math.max(minTotalW, leftDestW + neededCenterW + rightDestW));
          const finalCenterW = Math.max(16, dynamicBw - leftDestW - rightDestW);

          // Auto-fit font size cleanly if string is extra long so text never touches divider or border
          while (ctx.measureText(cleanLocText).width > finalCenterW - 24 && fontSize > 14) {
            fontSize -= 1;
            ctx.font = `${typo?.weight || 800} ${fontSize}px "${locFontName}", "Noto Sans Devanagari", sans-serif`;
          }

          // If anchored on right, expanding to left keeps right margin intact
          const rightEdge = ((locRect.x + locRect.width) / 100) * width;
          const actualBx = isRightAnchored
            ? Math.max(Math.round(width * 0.28), Math.round(rightEdge - dynamicBw))
            : Math.round(bx);

          ctx.drawImage(badgeImg, 0, 0, pinW, nh, actualBx, by, leftDestW, bh);
          ctx.drawImage(badgeImg, pinW, 0, midW, nh, actualBx + leftDestW, by, finalCenterW, bh);
          ctx.drawImage(badgeImg, nw - capW, 0, capW, nh, actualBx + leftDestW + finalCenterW, by, rightDestW, bh);

          const textCenterX = actualBx + leftDestW + finalCenterW / 2;
          ctx.fillStyle = locColor;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          const metrics = ctx.measureText(cleanLocText);
          const ascent = metrics.actualBoundingBoxAscent || (fontSize * 0.7);
          const descent = metrics.actualBoundingBoxDescent || (fontSize * 0.2);
          const verticalOffset = (ascent - descent) / 2;
          const textCenterY = Math.round(by + bh / 2 + verticalOffset);
          ctx.fillText(cleanLocText, textCenterX, textCenterY);
          ctx.restore();
          badgeDrawn = true;
        }
      } catch (e) {
        console.warn('Location badge image load warning:', e);
      }
    }

    if (!badgeDrawn) {
      ctx.save();
      const cleanLocText = formatCleanLocationText(card.location || '');
      const baseFallbackFont = card.locationFontSize ?? 19;
      let fontSize = Math.max(13, Math.min(Math.round(bh * 0.62), Math.round(baseFallbackFont * (width / 1080) * Math.max(0.82, Math.min(1.18, badgeScaleFactor)))));
      const fallbackLocFont = card.locationFont || 'Baloo 2';
      ctx.font = `800 ${fontSize}px "${fallbackLocFont}", "Noto Sans Devanagari", sans-serif`;
      const measuredTextW = ctx.measureText(cleanLocText).width * 1.04;

      const isRightAnchored = (locRect.x > 45);
      const maxBw = isRightAnchored ? Math.round(width * 0.72) : Math.min(Math.round(width * 0.72), width - bx - 20);
      const pillPad = Math.round(bh * 0.65 + 18);
      const dynamicBw = Math.min(maxBw, Math.max(Math.round(bh * 1.85), Math.round(measuredTextW + pillPad)));
      const rightEdge = ((locRect.x + locRect.width) / 100) * width;
      const actualBx = isRightAnchored
        ? Math.max(Math.round(width * 0.28), Math.round(rightEdge - dynamicBw))
        : Math.round(bx);

      const isDarkBadge = df.headerConfig?.locationBadgeAssetId === 'loc_style_compact_chip' || df.locationBadgeAssetId === 'loc_style_compact_chip' || df.headerConfig?.locationStyle === 'box' || df.headerConfig?.locationStyle === 'compact_chip';
      ctx.fillStyle = isDarkBadge && !card.locationBgColor && !df.headerConfig?.locationBgColor ? '#18181B' : (card.locationBgColor || df.headerConfig.locationBgColor || '#DC2626');
      ctx.beginPath();
      ctx.roundRect(actualBx, by, dynamicBw, bh, (isDarkBadge || df.headerConfig.locationStyle === 'box') ? 6 : bh / 2);
      ctx.fill();

      // Stroke
      ctx.strokeStyle = isDarkBadge ? '#FFFFFF' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = isDarkBadge ? 2 : 1.5;
      ctx.stroke();

      const fallbackLocBg = isDarkBadge && !card.locationBgColor && !df.headerConfig?.locationBgColor ? '#18181B' : (card.locationBgColor || df.headerConfig.locationBgColor || '#DC2626');
      const locColor = resolveLocationBadgeContrastColor(
        badgeItem,
        fallbackLocBg,
        card.locationTextColor || df.headerConfig.locationTextColor
      );
      const showPin = df.headerConfig.locationShowIcon !== false;
      const pinHeadR = Math.round(bh * 0.22);
      const gap = showPin ? 7 : 0;
      const maxTextW = dynamicBw - (showPin ? pinHeadR * 2 + gap : 0) - 18;
      while (ctx.measureText(cleanLocText).width > maxTextW && fontSize > 13) {
        fontSize -= 1;
        ctx.font = `800 ${fontSize}px "${fallbackLocFont}", "Noto Sans Devanagari", sans-serif`;
      }
      const actualTextW = ctx.measureText(cleanLocText).width;
      const contentW = (showPin ? pinHeadR * 2 + gap : 0) + actualTextW;
      const contentStartX = actualBx + Math.round((dynamicBw - contentW) / 2);
      const pinCenterY = by + bh / 2;

      if (showPin) {
        const pinCenterX = contentStartX + pinHeadR;
        const pinHeadY = by + bh * 0.41;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pinCenterX, pinHeadY, pinHeadR, Math.PI * 0.85, Math.PI * 2.15, false);
        ctx.lineTo(pinCenterX, by + bh * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isDarkBadge ? '#DC2626' : (card.locationBgColor || df.headerConfig.locationBgColor || '#DC2626');
        ctx.beginPath();
        ctx.arc(pinCenterX, pinHeadY, Math.max(2, pinHeadR * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = locColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanLocText, contentStartX + (showPin ? pinHeadR * 2 + gap : 0), pinCenterY + 1);
      ctx.restore();
    }
  }

  // 4.5 DYNAMIC DATE STAMP (Part 10 & 11: Position, Rotation, Center-Pivot parity & Visibility Toggle)
  if ((df.headerConfig?.showDate || card.showDate !== false) && card.showDate !== false) {
    const dateRect = df.headerConfig?.dateRect || { x: 5, y: 18.5, width: 34, height: 3.5 };
    const dx = (dateRect.x / 100) * width;
    const dy = (dateRect.y / 100) * height;
    const dw = (dateRect.width / 100) * width;
    const dh = (dateRect.height / 100) * height;
    const rotDeg = card.dateRotation ?? df.headerConfig?.dateRotation ?? 270;
    const dateOpacity = card.dateOpacity ?? df.headerConfig?.dateOpacity ?? 0.90;
    const showDateBox = card.dateShowBox !== false && (Boolean(card.dateBoxColor) || Boolean(df.headerConfig?.dateBgColor) || df.headerConfig?.dateStampStyle !== 'only_text');
    const dateBg = showDateBox ? (card.dateBoxColor || df.headerConfig?.dateBgColor || 'rgba(0,0,0,0.75)') : undefined;

    ctx.save();
    ctx.globalAlpha = Math.max(0.15, Math.min(1.0, dateOpacity));
    ctx.translate(dx + dw / 2, dy + dh / 2);
    ctx.rotate((rotDeg * Math.PI) / 180);

    // Draw Date Background Badge or Box if configured
    if (dateBg) {
      ctx.fillStyle = dateBg;
      const bw = dw * 0.95;
      const bh = dh * 0.95;
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 6);
        ctx.fill();
      } else {
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      }
    }

    const dateFontSize = Math.round((df.headerConfig?.dateFontSize || 14) * (width / 1080) * 1.4);
    const dateFontName = card.dateFont || card.locationFont || 'Baloo 2';
    ctx.font = `bold ${dateFontSize}px "${dateFontName}", sans-serif`;
    ctx.fillStyle = df.headerConfig?.dateTextColor || '#CBD5E1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(card.dateStr || getFormattedHindiDate(), 0, 0);
    ctx.restore();
  }

  // 4.6 BREAKING NEWS RIBBON (100% Preview-to-Export Parity; strictly gated by df.ribbonConfig?.enabled)
  if (df.ribbonConfig?.enabled && card.showBreakingRibbon !== false) {
    const ribbonUrl = card.customBreakingRibbonPng || df.ribbonConfig?.customRibbonUrl || '/assets/breaking_news_ribbon.svg';
    const isSuvicharRibbonExp = Boolean(df.newsFrameCategory === 'suvichar' || df.designCategory === 'Suvichar' || card.newsType === 'suvichar');
    const rRect = df.ribbonConfig?.rect || { x: 15, y: isSuvicharRibbonExp ? 18 : 60, width: 70, height: 8 };
    let effectiveRibYPct = rRect.y;
    if (isTextBreakingFrame) {
      const safeBottom = df.fullStoryCalloutConfig?.enabled ? Math.min(82, (df.fullStoryCalloutConfig?.rect?.y ?? 85) - 1.5) : 82;
      const hlFont = card.headlineFontSize || df.typographyConfig?.primaryFontSize || 48;
      const subFont = card.subHeadlineFontSize || Math.round(hlFont * 0.50);
      const hasSub = card.textBreakingMode !== 'headline_only';
      const estHlPct = ((3 * hlFont * 1.25) / 1350) * 100;
      const estSubPct = hasSub ? ((2.2 * subFont * 1.25) / 1350) * 100 + 2 : 0;
      effectiveRibYPct = Math.max(14.5, Math.min(rRect.y, safeBottom - (estHlPct + estSubPct) - rRect.height - 2.2));
    }
    const rx = (rRect.x / 100) * width;
    const ry = (effectiveRibYPct / 100) * height;
    const rw = (rRect.width / 100) * width;
    const rh = (rRect.height / 100) * height;
    const rRot = df.ribbonConfig?.rotation || 0;
    try {
      const rImg = await loadImage(toSafeSvgDataUrl(ribbonUrl) || ribbonUrl);
      if (rImg && rImg.naturalWidth > 1 && rImg.naturalHeight > 1) {
        const scale = Math.min(rw / rImg.naturalWidth, rh / rImg.naturalHeight);
        const drawW = Math.round(rImg.naturalWidth * scale);
        const drawH = Math.round(rImg.naturalHeight * scale);
        const drawX = Math.round(rx + (rw - drawW) / 2);
        const drawY = Math.round(ry + (rh - drawH) / 2);
        ctx.save();
        ctx.translate(drawX + drawW / 2, drawY + drawH / 2);
        if (rRot !== 0) {
          ctx.rotate((rRot * Math.PI) / 180);
        }
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(rImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    } catch (e) {
      console.warn('Dynamic frame breaking ribbon export warning:', e);
    }
  }

  // 5. FULL STORY CALLOUT (Disabled on Suvichar — Suvichar uses Ribbon instead)
  const isCalloutEnabled = Boolean(
    !isSuvicharFrame && (
      df.fullStoryCalloutConfig?.calloutVisibilityPolicy === 'forced_on' ||
      (df.fullStoryCalloutConfig?.enabled !== false &&
        (df.fullStoryCalloutConfig?.enabled || Boolean(card.customCalloutAssetUrl)) &&
        df.fullStoryCalloutConfig?.calloutVisibilityPolicy !== 'disabled' &&
        card.showCallout !== false)
    )
  );
  if (isCalloutEnabled) {
    const multiCalloutUrlsExp = (df.fullStoryCalloutConfig?.selectedCalloutUrls || []).filter(Boolean);
    let calloutAsset = card.customCalloutAssetUrl || df.calloutAssetUrl || df.fullStoryCalloutConfig?.manualCalloutAsset || multiCalloutUrlsExp[0];
    if (!calloutAsset) {
      const calloutId = card.selectedCalloutId || df.fullStoryCalloutConfig?.calloutAssetId || df.calloutAssetId;
      if (calloutId) {
        const item = getAssetLibraryItemById(calloutId);
        if (item && item.url) {
          calloutAsset = item.url;
        }
      }
    }
    const calloutText = (card.calloutTag && card.calloutTag.trim()) || (df.fullStoryCalloutConfig.text && df.fullStoryCalloutConfig.text.trim()) || '';

    // If neither custom asset nor callout text is configured, do not force-draw any fallback callout
    if (calloutAsset || multiCalloutUrlsExp.length > 0 || calloutText) {
      const cRectRaw = df.fullStoryCalloutConfig?.rect || { x: 10, y: 85, width: 80, height: 3.5 };
      const calloutH = Math.min(cRectRaw.height || 3.5, 4.2);
      const footerH = df.footerConfig?.rect?.height ?? 8;
      const maxBottomY = 100 - footerH - 0.5;
      const calloutY = Math.min(cRectRaw.y ?? 85, maxBottomY - calloutH);
      const cRect = { ...cRectRaw, y: calloutY, height: calloutH };
      const cx = (cRect.x / 100) * width;
      const cy = (cRect.y / 100) * height;
      const cw = (cRect.width / 100) * width;
      const ch = (cRect.height / 100) * height;
      const cRot = df.fullStoryCalloutConfig.rotation || 0;
      const userScale = Math.max(0.6, Math.min(2.0, card.calloutScale ?? 0.82));

      ctx.save();
      ctx.translate(cx + cw / 2, cy + ch / 2);
      if (cRot !== 0) {
        ctx.rotate((cRot * Math.PI) / 180);
      }
      if (userScale !== 1.0) {
        ctx.scale(userScale, userScale);
      }
      ctx.translate(-(cx + cw / 2), -(cy + ch / 2));

      const urlsToDraw = multiCalloutUrlsExp.length > 1 ? multiCalloutUrlsExp : (calloutAsset ? [calloutAsset] : []);
      const loadedImgs: HTMLImageElement[] = [];
      for (const u of urlsToDraw) {
        try {
          const imgEl = await loadImage(toSafeSvgDataUrl(u));
          if (imgEl && imgEl.naturalWidth > 1 && imgEl.naturalHeight > 1) {
            loadedImgs.push(imgEl);
          }
        } catch (e) {
          console.warn('Callout asset load warning:', e);
        }
      }

      if (loadedImgs.length > 1) {
        const gap = Math.round(12 * (width / 1080));
        const slotW = (cw - gap * (loadedImgs.length - 1)) / loadedImgs.length;
        const dims = loadedImgs.map((im) => {
          const ow = im.naturalWidth || im.width || 320;
          const oh = im.naturalHeight || im.height || 64;
          const sc = Math.min(slotW / ow, ch / oh);
          return { im, w: Math.round(ow * sc), h: Math.round(oh * sc) };
        });
        const totalDrawW = dims.reduce((acc, d) => acc + d.w, 0) + gap * (dims.length - 1);
        let curX = Math.round(cx + (cw - totalDrawW) / 2);
        for (const d of dims) {
          const drawY = Math.round(cy + (ch - d.h) / 2);
          ctx.drawImage(d.im, curX, drawY, d.w, d.h);
          curX += d.w + gap;
        }
      } else {
        const cImg = loadedImgs[0] || null;
        if (cImg && cImg.naturalWidth > 1 && cImg.naturalHeight > 1) {
          const origW = cImg.naturalWidth || cImg.width || 480;
          const origH = cImg.naturalHeight || cImg.height || 72;
          const scale = Math.min(cw / origW, ch / origH);
          const drawW = Math.round(origW * scale);
          const drawH = Math.round(origH * scale);
          const drawX = Math.round(cx + (cw - drawW) / 2);
          const drawY = Math.round(cy + (ch - drawH) / 2);
          ctx.drawImage(cImg, drawX, drawY, drawW, drawH);
      } else if (calloutText) {
        const cleanCallout = calloutText.replace('🔴', '').trim().replace(/\s*नीचे(?=\s|$)/g, '') || 'पूरी खबर डिस्क्रिप्शन में पढ़ें';
        const fontSize = Math.round((df.fullStoryCalloutConfig?.fontSize || 26) * (width / 1080));
        ctx.font = `900 ${fontSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
        const textWidth = ctx.measureText(cleanCallout).width;
        const showIcon = df.fullStoryCalloutConfig?.showIcon !== false;
        const iconSize = Math.round(fontSize * 1.15);
        const iconGap = Math.round(fontSize * 0.45);
        const padX = Math.round(fontSize * 1.4);
        const padY = Math.round(fontSize * 0.5);

        const contentW = textWidth + (showIcon ? iconSize + iconGap : 0);
        const pillW = Math.min(cw, contentW + padX * 2);
        const pillH = Math.min(ch, fontSize + padY * 2);
        const pillRadius = pillH / 2;
        const pillX = Math.round(cx + (cw - pillW) / 2);
        const pillY = Math.round(cy + (ch - pillH) / 2);

        // Draw pill background with border
        ctx.fillStyle = df.fullStoryCalloutConfig?.bgColor || '#DC2626';
        ctx.strokeStyle = df.fullStoryCalloutConfig?.borderColor || '#FACC15';
        ctx.lineWidth = df.fullStoryCalloutConfig?.borderWidth ?? 2;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, pillRadius);
        ctx.fill();
        if ((df.fullStoryCalloutConfig?.borderWidth ?? 2) > 0) {
          ctx.stroke();
        }

        // Draw icon and text centered in the pill
        let startX = pillX + (pillW - contentW) / 2;
        const centerY = pillY + pillH / 2 + 1;
        if (showIcon) {
          ctx.font = `${iconSize}px "Segoe UI Emoji", "Noto Color Emoji", "Apple Color Emoji", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('📢', startX, centerY);
          startX += iconSize + iconGap;
        }

        ctx.fillStyle = df.fullStoryCalloutConfig?.textColor || '#FFFFFF';
        ctx.font = `900 ${fontSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cleanCallout, startX, centerY);
      }
      }
      ctx.restore();
    }
  }

  // 5.5 WATERMARK (Part 10 & 12: Dynamic User Mode Sync, Rotation, Position & Type Controls)
  const isDisclaimerOff = card.photoDisclaimerType === 'none' || (card.showAiGenerated === false && card.photoDisclaimerType !== 'representative' && card.photoDisclaimerType !== 'ai');
  if (df.watermarkConfig?.enabled && !isDisclaimerOff) {
    ctx.save();
    const wm = df.watermarkConfig;
    const rotDeg = card.watermarkRotation ?? wm.rotation ?? (wm.position === 'right_edge' ? 270 : 0);
    const op = card.watermarkOpacity ?? wm.opacity ?? 0.85;
    ctx.globalAlpha = Math.max(0.15, Math.min(1.0, op));

    let wx = width - 40;
    let wy = height * 0.35;
    if (wm.position === 'left_edge') {
      wx = 40;
      wy = height * 0.35;
    } else if (wm.position === 'top') {
      wx = width / 2;
      wy = 60;
    } else if (wm.position === 'bottom') {
      wx = width / 2;
      wy = height * 0.88;
    } else if (wm.position === 'center') {
      wx = width / 2;
      wy = height / 2;
    } else if (wm.rect?.x !== undefined) {
      wx = (wm.rect.x / 100) * width + ((wm.rect.width || 10) / 200) * width;
      wy = (wm.rect.y / 100) * height + ((wm.rect.height || 4) / 200) * height;
    }

    ctx.translate(wx, wy);
    ctx.rotate((rotDeg * Math.PI) / 180);

    if (wm.type === 'image' && wm.imageUrl) {
      try {
        const wmImg = await loadImage(wm.imageUrl);
        const imgW = (wm.imageSize || 120) * (width / 1080);
        const imgH = (imgW / wmImg.width) * wmImg.height;
        ctx.drawImage(wmImg, -imgW / 2, -imgH / 2, imgW, imgH);
      } catch (err) {
        console.warn('Watermark image load error:', err);
      }
    } else {
      const wmText = card.photoDisclaimerType === 'representative'
        ? (card.representativePhotoText || 'प्रतीकात्मक फोटो')
        : (card.aiGeneratedText || wm.customText || wm.label || 'AI GENERATED');
      const wmFontSize = Math.round((wm.fontSize || 14) * (width / 1080) * 1.5);
      const wmFontFamily = card.photoTagFont || 'Baloo 2';
      ctx.font = `bold ${wmFontSize}px "${wmFontFamily}", sans-serif`;

      const showWmBox = card.photoTagShowBox !== false && (Boolean(card.photoTagBoxColor) || wm.watermarkStyle === 'box' || wm.watermarkStyle === 'boxed' || wm.showBox !== false);
      if (showWmBox) {
        ctx.save();
        const textW = ctx.measureText(wmText).width;
        const boxPadX = 14;
        ctx.fillStyle = card.photoTagBoxColor || wm.bgColor || 'rgba(0,0,0,0.85)';
        const boxW = Math.round(textW + boxPadX * 2);
        const boxH = Math.round(wmFontSize * 1.6);
        if (typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 6);
          ctx.fill();
        } else {
          ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
        }
        ctx.restore();
      }

      ctx.fillStyle = card.photoTagTextColor || wm.textColor || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(wmText, 0, 1);
    }
    ctx.restore();
  }

  // 6. PRIMARY HEADLINE TEXT (Respecting #000000 Black Text & Max 4 Lines with Font Autoscaling)
  const textSlot = df.textSlots[0] || { rect: { x: 7, y: 63, width: 86, height: 27 }, textColor: '#FFFFFF', fontFamily: 'Baloo 2', backgroundColor: 'transparent' };
  const ribbonBottomPctExp = (isTextBreakingFrame && df.ribbonConfig?.enabled && card.showBreakingRibbon !== false)
    ? (Math.max(14.5, Math.min(df.ribbonConfig.rect?.y ?? 17, (df.fullStoryCalloutConfig?.enabled ? Math.min(82, (df.fullStoryCalloutConfig?.rect?.y ?? 85) - 1.5) : 82) - (((3 * (card.headlineFontSize || df.typographyConfig?.primaryFontSize || 48) * 1.25) / 1350) * 100 + (card.textBreakingMode !== 'headline_only' ? ((2.2 * (card.subHeadlineFontSize || Math.round((card.headlineFontSize || 48) * 0.5)) * 1.25) / 1350) * 100 + 2 : 0)) - (df.ribbonConfig.rect?.height ?? 6.5) - 2.2)) + (df.ribbonConfig.rect?.height ?? 6.5) + 2.0)
    : 0;
  const effectiveSlotYPct = Math.max(textSlot.rect.y, ribbonBottomPctExp);
  const hx = (textSlot.rect.x / 100) * width;
  const hy = (effectiveSlotYPct / 100) * height;
  const hw = (textSlot.rect.width / 100) * width;
  const hh = (textSlot.rect.height / 100) * height;

  const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
  const pkgBgHexExp = (
    card.statementBackgroundColor ||
    (!card.statementBackgroundImageUrl && isPackageFrame ? '#7F1D1D' : (!card.statementBackgroundImageUrl ? df.primaryBackgroundHex : '')) ||
    ''
  ).toLowerCase();
  const bgImgHintExp = `${card.statementBackgroundImageUrl || ''}`.toLowerCase();
  const isLightPkgBgExp = Boolean(
    (pkgBgHexExp && (
      pkgBgHexExp === '#ffffff' ||
      pkgBgHexExp === '#f1f5f9' ||
      pkgBgHexExp === '#f4ece1' ||
      pkgBgHexExp === '#fff8eb' ||
      pkgBgHexExp === '#fef3c7' ||
      getHexLuminance(pkgBgHexExp) > 0.55
    )) ||
    /light|white|cream|mint|silver|ivory|beige|pastel|सफेद|क्रीम|हल्का/.test(bgImgHintExp)
  );
  const isDarkPkgBgExp = !isLightPkgBgExp && (
    Boolean(card.statementBackgroundImageUrl) ||
    Boolean(card.statementBackgroundColor) ||
    isPackageFrame ||
    getHexLuminance(df.primaryBackgroundHex || '#0B1329') <= 0.55
  );
  const hlBoxStyleExp = card.headlineBoxStyle || 'clean';
  const textColor = card.headlineTextColor || (hlBoxStyleExp === 'light' ? '#0F172A' : hlBoxStyleExp === 'dark' ? '#FFFFFF' : (isLightPkgBgExp ? '#0F172A' : (isDarkPkgBgExp ? '#FFFFFF' : ((df as any).quoteTextColor || textSlot.textColor || card.textColor || '#FFFFFF'))));
  const isBlack = textColor.toLowerCase() === '#000000' || textColor.toLowerCase() === 'black' || textColor.toLowerCase() === '#0f172a';

  const hasBoxStyleBg = hlBoxStyleExp === 'light' || hlBoxStyleExp === 'dark';
  const hasBg = hasBoxStyleBg || (textSlot.backgroundColor && textSlot.backgroundColor !== 'transparent');
  const bgOpacity = textSlot.backgroundOpacity !== undefined ? textSlot.backgroundOpacity : 1;
  const borderWidth = (textSlot.borderWidth || 0) * (width / 1080);
  const borderColor = textSlot.borderColor || '#FACC15';
  const borderRadius = hasBoxStyleBg ? Math.max(12 * (width / 1080), (textSlot.borderRadius || 0) * (width / 1080)) : (textSlot.borderRadius || 0) * (width / 1080);

  if (hasBg || borderWidth > 0) {
    ctx.save();
    if (hasBg) {
      ctx.globalAlpha = bgOpacity;
      ctx.fillStyle = hlBoxStyleExp === 'light'
        ? 'rgba(255, 255, 255, 0.85)'
        : hlBoxStyleExp === 'dark'
        ? 'rgba(15, 23, 42, 0.78)'
        : textSlot.backgroundColor!;
      ctx.beginPath();
      if (borderRadius > 0 && typeof ctx.roundRect === 'function') {
        ctx.roundRect(hx, hy, hw, hh, borderRadius);
      } else {
        ctx.rect(hx, hy, hw, hh);
      }
      ctx.fill();
    }
    if (borderWidth > 0) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      ctx.beginPath();
      if (borderRadius > 0 && typeof ctx.roundRect === 'function') {
        ctx.roundRect(hx, hy, hw, hh, borderRadius);
      } else {
        ctx.rect(hx, hy, hw, hh);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Track headline bottom Y for fallback subheadline placement
  let renderedHeadlineBottomY = hy + hh * 0.65;
  let renderedHeadlineFontSize = Math.round(48 * (width / 1080));

  if (rawHeadline && rawHeadline.trim().length > 0) {
    ctx.save();
    const fontFam = card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || textSlot.fontFamily || 'Baloo 2';
    const highlightColor = card.highlightColor || (isLightPkgBgExp ? '#DC2626' : (isDarkPkgBgExp ? '#FFE600' : ((df as any).primaryHighlightColor || (df as any).quoteHighlightColor || textSlot.highlightColor || (isBlack ? '#DC2626' : '#FFE600'))));

    const align = ((card as any).headlineAlignment || textSlot.alignment || 'center') as CanvasTextAlign;
    const paddedHw = Math.max(50, hw - 30);
    const layout = computeCanonicalHeadlineLayout({
      headline: rawHeadline,
      highlightWords: card.highlightWords,
      fontFamily: fontFam,
      aspectRatio: card.aspectRatio || df.aspectRatio || '4:5',
      customBounds: { x: hx + 15, y: hy, width: paddedHw, height: hh },
      customMaxLines: (textSlot.maxLines || 4), // customMaxLines: 4 fallback
      userFontSize: card.headlineFontSize || df.typographyConfig?.primaryFontSize,
      alignment: align as any,
      ctx,
    });

    const lines = layout.lines || [];
    const totalLines = lines.length;
    const lineHeight = layout.lineHeight || 60;
    const startY = layout.startY + lineHeight / 2;
    renderedHeadlineFontSize = layout.fontSize;
    renderedHeadlineBottomY = layout.startY + totalLines * lineHeight;

    ctx.save();
    // Clip to headline bounding box with safety margin to prevent any text clipping
    ctx.beginPath();
    ctx.rect(hx - 2, hy - 4, hw + 4, hh + 12);
    ctx.clip();

    ctx.font = `900 ${layout.fontSize}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.textBaseline = 'middle';
    if (card.headlineShadowEnabled === false) {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    } else if (!isBlack) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    } else {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
    }

    lines.forEach((line, lIdx) => {
      const lineY = layout.startY + lIdx * lineHeight;
      let totalLineWidth = 0;
      const spaceWidth = ctx.measureText(' ').width;
      const tokenWidths: number[] = [];

      line.forEach((token, tIdx) => {
        const tw = ctx.measureText(token.text).width;
        tokenWidths.push(tw);
        totalLineWidth += tw;
        if (tIdx < line.length - 1) totalLineWidth += spaceWidth;
      });

      let curX = align === 'center'
        ? Math.round(hx + (hw - totalLineWidth) / 2)
        : align === 'left'
        ? Math.round(hx + 15)
        : Math.round(hx + hw - totalLineWidth - 15);

      // Safeguard against any right-side clipping
      curX = Math.max(hx + 5, Math.min(hx + hw - totalLineWidth - 5, curX));

      line.forEach((token, tIdx) => {
        ctx.fillStyle = token.isHighlight ? highlightColor : textColor;
        ctx.textAlign = 'left';
        if (card.headlineOutlineEnabled) {
          ctx.lineWidth = Math.max(2, Math.round(layout.fontSize * 0.06));
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
          ctx.strokeText(token.text, curX, lineY);
        }
        ctx.fillText(token.text, curX, lineY);
        curX += tokenWidths[tIdx] + spaceWidth;
      });
    });
    ctx.restore();
    ctx.restore();
  }

  // 6.5 STATEMENT / BAYANBAZI / PACKAGE / TEXT BREAKING / SUVICHAR SUBHEADLINE & SPEAKER BOX
  if (isStatementFrame || isPackageFrame || isTextBreakingFrame || isSuvicharFrame) {
    const stmtBgLower = (card.statementBackgroundColor || ((isSuvicharFrame && df.statementOptions?.solidBackgroundHex?.toLowerCase() === '#c81e1e') ? '#fff8eb' : df.statementOptions?.solidBackgroundHex) || df.primaryBackgroundHex || (isSuvicharFrame ? '#fff8eb' : '')).toLowerCase();
    const isLightStmtBg = (isSuvicharFrame && !card.statementBackgroundColor && !card.statementBackgroundImageUrl) || stmtBgLower === '#f1f5f9' || stmtBgLower === '#f4ece1' || stmtBgLower === '#ffffff' || stmtBgLower === '#fff8eb' || stmtBgLower === '#fef3c7';
    const srResolved = df.statementOptions?.subheadlineRect || df.layers?.find((l) => l.id === 'layer_subheadline' && l.visible !== false)?.rect;
    const frameHasSubheadlineExp = Boolean(
      srResolved ||
      df.layers?.some((l) => l.id === 'layer_subheadline' && l.visible !== false)
    );

    const subText = (card.subHeadline || (isSuvicharFrame ? card.morningThoughtQuote : '') || df.statementOptions?.subheadlineText || '').trim();
    if (subText && (isStatementFrame || isTextBreakingFrame || isSuvicharFrame || (isPackageFrame && frameHasSubheadlineExp))) {
      const sr = srResolved;
      const sx = sr ? (sr.x / 100) * width : hx;
      const sy = sr ? (sr.y / 100) * height : Math.min(height * 0.78, renderedHeadlineBottomY + 14);
      const sw = sr ? (sr.width / 100) * width : hw;
      const sh = sr ? (sr.height / 100) * height : Math.round(height * 0.12);
      const subBoxStyleExp = card.subHeadlineBoxStyle || 'clean';
      ctx.save();
      if (subBoxStyleExp === 'light' || subBoxStyleExp === 'dark') {
        ctx.fillStyle = subBoxStyleExp === 'light' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(15, 23, 42, 0.78)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(sx, sy, sw, sh, 10 * (width / 1080));
        } else {
          ctx.rect(sx, sy, sw, sh);
        }
        ctx.fill();
      }
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();
      const subAlign = (card.subHeadlineAlignment || card.headlineAlignment || 'center') as CanvasTextAlign;
      const subFontSizePx = Math.round((card.subHeadlineFontSize || df.statementOptions?.subheadlineFontSize || 26) * (width / 1080));
      ctx.fillStyle = card.subHeadlineColor || (subBoxStyleExp === 'light'
        ? '#0F172A'
        : subBoxStyleExp === 'dark'
        ? '#FFFFFF'
        : isLightStmtBg
        ? (isTextBreakingFrame ? '#0F172A' : '#1E293B')
        : (isTextBreakingFrame ? '#F8FAFC' : '#FDE68A'));
      ctx.font = `700 ${subFontSizePx}px "${card.subHeadlineFontFamily || card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`;
      ctx.textAlign = subAlign;
      ctx.textBaseline = 'middle';
      ctx.shadowColor = card.subHeadlineShadowEnabled === false ? 'transparent' : (isLightStmtBg ? 'transparent' : 'rgba(0,0,0,0.45)');
      ctx.shadowBlur = card.subHeadlineShadowEnabled === false ? 0 : 4;

      // Wrap into up to 2 balanced lines
      const words = subText.split(/\s+/);
      const subLines: string[] = [];
      let curLine = '';
      for (const word of words) {
        const testLine = curLine ? `${curLine} ${word}` : word;
        if (ctx.measureText(testLine).width <= sw - 24 || !curLine) {
          curLine = testLine;
        } else {
          subLines.push(curLine);
          curLine = word;
          if (subLines.length >= 2) break;
        }
      }
      if (curLine && subLines.length < 2) subLines.push(curLine);
      const subLineH = Math.round(subFontSizePx * 1.32) + Math.round((card.subHeadlineLineGap ?? 0) * (width / 1080));
      const blockH = subLines.length * subLineH;
      const firstLineY = sr ? sy + sh / 2 - blockH / 2 + subLineH / 2 : sy + subLineH / 2;
      const subDrawX = subAlign === 'left' ? sx + 12 : subAlign === 'right' ? sx + sw - 12 : sx + sw / 2;
      subLines.forEach((lineStr, lIdx) => {
        const ly = firstLineY + lIdx * subLineH;
        if (card.subHeadlineOutlineEnabled) {
          ctx.lineWidth = Math.max(1.5, Math.round(subFontSizePx * 0.06));
          ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.strokeText(lineStr, subDrawX, ly, sw - 24);
        }
        ctx.fillText(lineStr, subDrawX, ly, sw - 24);
      });
      ctx.restore();
    }

    const spkName = isStatementFrame ? (card.speakerName || df.statementOptions?.speakerName || '').trim() : '';
    const spkDesig = isStatementFrame ? (card.speakerDesignation || df.statementOptions?.speakerDesignation || '').trim() : '';
    if (spkName || spkDesig) {
      const spkRect = df.statementOptions?.speakerBoxRect || { x: 48, y: 46, width: 46, height: 12 };
      const bx = (spkRect.x / 100) * width;
      const by = (spkRect.y / 100) * height;
      const bw = (spkRect.width / 100) * width;
      const bh = (spkRect.height / 100) * height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const hasBoth = Boolean(spkName && spkDesig);
      const nameY = hasBoth ? by + bh * 0.36 : by + bh * 0.5;
      const desigY = hasBoth ? by + bh * 0.72 : by + bh * 0.5;
      const spkFont = card.speakerFontFamily || 'Noto Sans Devanagari';
      const spkDrawX = bx + bw / 2;
      if (spkName) {
        ctx.fillStyle = isLightStmtBg ? '#0F172A' : '#FFFFFF';
        ctx.font = `900 ${Math.round(36 * (width / 1080))}px "${spkFont}", "Noto Sans Devanagari", sans-serif`;
        ctx.shadowColor = isLightStmtBg ? 'transparent' : 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 4;
        ctx.fillText(`- ${spkName}`, spkDrawX, nameY, bw - 20);
      }
      if (spkDesig) {
        ctx.fillStyle = isLightStmtBg ? '#475569' : '#FDE68A';
        ctx.font = `600 ${Math.round(25 * (width / 1080))}px "${spkFont}", "Noto Sans Devanagari", sans-serif`;
        ctx.shadowColor = isLightStmtBg ? 'transparent' : 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 3;
        ctx.fillText(spkDesig, spkDrawX, desigY, bw - 20);
      }
      ctx.restore();
    }

    // Double Leader Bayanbazi (2nd Leader Photo + Quote + Name/Designation)
    if (card.doubleLeaderMode && (card.secondSpeakerName || card.secondSpeakerQuote || card.secondSpeakerPhoto)) {
      if (card.secondSpeakerPhoto) {
        try {
          const l2Img = await loadImage(getSafeImageUrl(card.secondSpeakerPhoto));
          if (l2Img && l2Img.naturalWidth > 1) {
            const l2x = width * 0.56;
            const l2y = height * 0.52;
            const l2w = width * 0.40;
            const l2h = height * 0.38;
            const scale = Math.min(l2w / l2Img.naturalWidth, l2h / l2Img.naturalHeight);
            const dw = l2Img.naturalWidth * scale;
            const dh = l2Img.naturalHeight * scale;
            ctx.drawImage(l2Img, l2x + (l2w - dw) / 2, l2y + (l2h - dh), dw, dh);
          }
        } catch {}
      }
      if (card.secondSpeakerQuote || card.secondSpeakerName) {
        const qx = width * 0.51;
        const qy = height * 0.40;
        const qw = width * 0.44;
        const qh = height * 0.11;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.roundRect(qx, qy, qw, qh, 14);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (card.secondSpeakerQuote) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `700 ${Math.round(22 * (width / 1080))}px "Noto Sans Devanagari", sans-serif`;
          ctx.fillText(`"${card.secondSpeakerQuote}"`, qx + qw / 2, qy + qh * 0.36, qw - 24);
        }
        if (card.secondSpeakerName) {
          ctx.fillStyle = '#FDE68A';
          ctx.font = `900 ${Math.round(20 * (width / 1080))}px "Noto Sans Devanagari", sans-serif`;
          const label = `- ${card.secondSpeakerName}${card.secondSpeakerDesignation ? ` (${card.secondSpeakerDesignation})` : ''}`;
          ctx.fillText(label, qx + qw / 2, qy + qh * 0.74, qw - 24);
        }
        ctx.restore();
      }
    }
  }

  // 6.6 PACKAGE FRAME & TEXT BREAKING CENTERED SUBHEADLINE / DETAILED DESCRIPTION (when no explicit subheadlineRect)
  const defaultTbSubPlaceholderExp = (isTextBreakingFrame && card.textBreakingMode !== 'headline_only' && !(card.subHeadline || df.statementOptions?.subheadlineText || '').trim())
    ? 'कृपया स्टेप 3 (सब-हेडलाइन) में जाकर अपनी मुख्य खबर का उपशीर्षक दर्ज करें'
    : '';
  const resolvedPkgSubTextExp = (card.subHeadline || df.statementOptions?.subheadlineText || defaultTbSubPlaceholderExp).trim();
  if ((isPackageFrame || isTextBreakingFrame) && !df.statementOptions?.subheadlineRect && resolvedPkgSubTextExp && (card.textBreakingMode !== 'headline_only' || !isTextBreakingFrame)) {
    const pkgSubText = resolvedPkgSubTextExp;
    const pkgBgHex = (card.statementBackgroundColor || df.primaryBackgroundHex || '').toLowerCase();
    const bgUrlHintExp = `${card.statementBackgroundImageUrl || ''}`.toLowerCase();
    const isLightPkgBg = pkgBgHex === '#ffffff' || pkgBgHex === '#f1f5f9' || pkgBgHex === '#f4ece1' || pkgBgHex === '#fff8eb' || pkgBgHex === '#fef3c7' || /light|white|cream|mint|silver|ivory|beige|pastel|सफेद|क्रीम|हल्का/.test(bgUrlHintExp);
    const subY = Math.min(renderedHeadlineBottomY + Math.round(14 * (width / 1080)), hy + hh - Math.round(50 * (width / 1080)));
    ctx.save();
    ctx.fillStyle = isLightPkgBg
      ? (isTextBreakingFrame ? '#0F172A' : '#B91C1C')
      : (isTextBreakingFrame ? '#F8FAFC' : '#FDE68A');
    const subFontPx = Math.round((card.subHeadlineFontSize || (isTextBreakingFrame ? 29 : 32)) * (width / 1080));
    const subAlign = (card.subHeadlineAlignment || 'center') as CanvasTextAlign;
    ctx.font = `700 ${subFontPx}px "${card.subHeadlineFontFamily || card.headlineFontFamily || df.typographyConfig?.primaryFontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = subAlign;
    ctx.textBaseline = 'top';
    const maxW = Math.max(120, hw - 28);
    const subX = subAlign === 'left' ? hx + 14 : subAlign === 'right' ? hx + hw - 14 : hx + hw / 2;
    if (isTextBreakingFrame) {
      const words = pkgSubText.split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > maxW && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
      lines.slice(0, 2).forEach((ln, idx) => {
        ctx.fillText(ln, subX, subY + idx * Math.round(subFontPx * 1.35), maxW);
      });
    } else {
      ctx.fillText(pkgSubText, subX, subY, maxW);
    }
    ctx.restore();
  }

  // 6.7 PARTITION / DIVIDER LINES (Up to 3)
  if (Array.isArray(df.dividerLines) && df.dividerLines.length > 0) {
    df.dividerLines.filter((dl) => dl.enabled !== false).slice(0, 3).forEach((dl) => {
      const dx = (dl.rect.x / 100) * width;
      const dy = (dl.rect.y / 100) * height;
      const dw = (dl.rect.width / 100) * width;
      const dh = Math.max(2, (dl.rect.height / 100) * height);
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

  // 7. PERMANENT THEME FOOTER (Respecting PNG Footer Transparent Mode & Custom Footer Exclusivity)
  const footerH = Math.round((df.footerConfig?.footerHeightRatio || 0.08) * height);
  const isPngFooterMode =
    df.footerMode === 'png_footer' ||
    df.footerConfig?.footerMode === 'png_footer' ||
    df.footerConfig?.isTransparentBg === true;
  const isCustomFooterMode =
    df.footerMode === 'custom_footer' ||
    df.footerConfig?.footerMode === 'custom_footer' ||
    Boolean((df as any).customFooterId);
  const activeFooter = isPngFooterMode
    ? (df.footerConfig?.customFooterPngUrl || df.customFooterPngUrl || getActiveFooterPng(card))
    : isCustomFooterMode
    ? undefined
    : getActiveFooterPng(card);
  const resolvedFooterConfig = isPngFooterMode
    ? { ...(df.footerConfig || {}), footerMode: 'png_footer', footerBgColor: 'transparent', isTransparentBg: true }
    : isCustomFooterMode
    ? ((df as any).footerConfig || card.customFooterConfig)
    : (card.customFooterConfig || (df as any).footerConfig);
  const resolvedFooterBg = isPngFooterMode
    ? 'transparent'
    : ((df as any).footerBrandingConfig?.footerBgColor || df.footerConfig?.footerBgColor || card.footerBgColor || '#FFFFFF');
  const resolvedFooterText =
    (df as any).footerBrandingConfig?.footerTextColor || df.footerConfig?.footerTextColor || card.footerTextColor || '#000000';
  const resolvedFooterIconStyle =
    (df.footerConfig as any)?.footerIconStyle || card.footerIconStyle || 'color';

  if (card.showMasterBranding !== false || Boolean(activeFooter) || isCustomFooterMode) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      footerH,
      card.socialHandle,
      card.whatsappNumber,
      activeFooter,
      card.websiteUrl,
      card.activeSocialIcons,
      card.showMobileNumber,
      resolvedFooterBg,
      resolvedFooterText,
      resolvedFooterIconStyle,
      card.showWebsite,
      resolvedFooterConfig
    );
  }

  ctx.restore();
}

// ============================================================================
// GRAPHIC 001: AUTHENTIC 4:5 DEFAULT PRIMARY NEWS GRAPHIC
// Loads real background image (/assets/primary_news_graphic_bg.jpg),
// Top-Left user logo badge, Top-Right user location pill,
// Top Photo Area (0 to 61.33% height; shows default camera/step 4 instructions when no photo is uploaded),
// Red Headline Area (61.33% to 89.85% height; shows default Step 3 instructions when no headline is entered,
// replaces with real-time white/yellow headline on red gradient when headline is entered),
// Bottom Footer Area (89.85% to 100% height; draws user's saved FooterGraphic)
// showTextGraphic: false (Part B / Section 3: Text graphic default is OFF on new graphics)
// ============================================================================
async function drawGraphic001Canvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  // 1. Load and Draw Authentic Primary Graphic Background Image
  let bgImg: HTMLImageElement | null = null;
  try {
    bgImg = await loadImage('/assets/primary_news_graphic_bg.jpg');
  } catch (err) {
    console.warn('Failed to load primary_news_graphic_bg.jpg with leading slash, trying relative path:', err);
    try {
      bgImg = await loadImage('assets/primary_news_graphic_bg.jpg');
    } catch {}
  }

  if (bgImg && bgImg.width > 0) {
    ctx.drawImage(bgImg, 0, 0, width, height);
  } else {
    // Graceful fallback to dark gradient if image fails to load
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#090A0E');
    bgGrad.addColorStop(0.5, '#0E1118');
    bgGrad.addColorStop(1, '#090A0E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. TOP PHOTO AREA (Dynamic Height based on headline line count, with ratio adjustments)
  const isStory = card.aspectRatio === '9:16';
  const isSquare = card.aspectRatio === '1:1';

  // Pre-calculate Headline Canonical Layout to dynamically size Photo & Red Banner based on line count (Requirement 8)
  const rawHeadlineForMetrics = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
  const fontFamForMetrics = card.headlineFontFamily || 'Baloo 2';
  const previewHeadlineLayout = computeCanonicalHeadlineLayout({
    headline: rawHeadlineForMetrics,
    highlightWords: card.highlightWords,
    fontFamily: fontFamForMetrics,
    templateId: 'graphic_001',
    aspectRatio: card.aspectRatio,
    userFontSize: card.headlineFontSize,
    ctx,
  });

  const headlineLineCount = (previewHeadlineLayout.lines && previewHeadlineLayout.lines.length > 0) ? previewHeadlineLayout.lines.length : 3;
  let bannerYFraction = 0.6133;
  let bannerHFraction = 0.3067;
  if (!isStory && !isSquare) {
    if (headlineLineCount <= 2) {
      bannerHFraction = 0.23;
      bannerYFraction = 0.69;
    } else if (headlineLineCount >= 4) {
      bannerHFraction = 0.35;
      bannerYFraction = 0.57;
    } else {
      bannerHFraction = 0.3067;
      bannerYFraction = 0.6133;
    }
  }

  const photoH = isStory ? Math.round(height * 0.64) : isSquare ? Math.round(height * 0.60) : Math.round(height * bannerYFraction);
  const bannerY = Math.round(height * bannerYFraction);
  const bannerH = Math.round(height * bannerHFraction);
  const hasValidMainPhoto = Boolean(
    card.images?.main &&
    card.images.main.trim().length > 0 &&
    card.images.main !== FALLBACK_NEWS_BG &&
    !card.images.main.includes('placeholder_news_photo') &&
    !card.images.main.includes('placeholder_news_search') &&
    !card.images.main.includes('preview_placeholder')
  );

  const mCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
  const sCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
  const tCrop = card.imagePositions?.third || { x: 50, y: 50, zoom: 1 };
  const foCrop = card.imagePositions?.fourth || { x: 50, y: 50, zoom: 1 };

  const mCropX = (mCrop.x ?? 50) / 100;
  const mCropY = (mCrop.y ?? 50) / 100;
  const mZoom = Math.max(1, mCrop.zoom || 1);

  const sCropX = (sCrop.x ?? 50) / 100;
  const sCropY = (sCrop.y ?? 50) / 100;
  const sZoom = Math.max(1, sCrop.zoom || 1);

  const tCropX = (tCrop.x ?? 50) / 100;
  const tCropY = (tCrop.y ?? 50) / 100;
  const tZoom = Math.max(1, tCrop.zoom || 1);

  const foCropX = (foCrop.x ?? 50) / 100;
  const foCropY = (foCrop.y ?? 50) / 100;
  const foZoom = Math.max(1, foCrop.zoom || 1);

  const canvasFilterStr = getCanvasFilterString(card.imageFilters);

  const getSafeCanvasPhotoUrl = (url?: string) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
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

  if (hasValidMainPhoto) {
    try {
      const mainImg = await loadImage(getSafeCanvasPhotoUrl(card.images.main));
      const layout = card.layout || 'single';

      const availablePhotos = card.extractedArticlePhotos || [];
      const resolvedSecondPhoto = (card.images?.second && card.images.second !== card.images.main)
        ? card.images.second
        : (availablePhotos[1] && availablePhotos[1] !== card.images.main ? availablePhotos[1] : (card.images?.second || ''));
      const resolvedThirdPhoto = (card.images?.third && card.images.third !== card.images.main)
        ? card.images.third
        : (availablePhotos[2] && availablePhotos[2] !== card.images.main ? availablePhotos[2] : (card.images?.third || ''));

      if (layout === 'single' || layout === 'full' || (layout as string) === 'inset-circle') {
        drawImageCover(ctx, mainImg, 0, 0, width, photoH, mCropX, mCropY, mZoom, canvasFilterStr);
      } else if (layout === 'split-v') {
        const topH = Math.round(photoH * 0.35);
        const bottomH = photoH - topH;
        drawImageCover(ctx, mainImg, 0, 0, width, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, topH - 2, width, 4);

        if (resolvedSecondPhoto) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(resolvedSecondPhoto));
          drawImageCover(ctx, secondImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, 0, topH + 2, width, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        }
      } else if (layout === 'double') {
        const halfH = Math.round(photoH * 0.5);
        drawImageCover(ctx, mainImg, 0, 0, width, halfH - 2, mCropX, mCropY, mZoom, canvasFilterStr);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, halfH - 2, width, 4);

        if (resolvedSecondPhoto) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(resolvedSecondPhoto));
          drawImageCover(ctx, secondImg, 0, halfH + 2, width, halfH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, 0, halfH + 2, width, halfH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        }
      } else if (layout === 'double-h' || layout === 'split-h') {
        const halfW = Math.round(width * 0.5);
        drawImageCover(ctx, mainImg, 0, 0, halfW - 2, photoH, mCropX, mCropY, mZoom, canvasFilterStr);
        ctx.fillStyle = '#000000';
        ctx.fillRect(halfW - 2, 0, 4, photoH);

        if (resolvedSecondPhoto) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(resolvedSecondPhoto));
          drawImageCover(ctx, secondImg, halfW + 2, 0, halfW - 2, photoH, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, halfW + 2, 0, halfW - 2, photoH, sCropX, sCropY, sZoom, canvasFilterStr);
        }
      } else if (layout === 'grid-3') {
        const topH = Math.round(photoH * 0.52);
        const bottomH = photoH - topH;
        const halfW = Math.round(width * 0.5);
        drawImageCover(ctx, mainImg, 0, 0, halfW - 2, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

        if (resolvedSecondPhoto) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(resolvedSecondPhoto));
          drawImageCover(ctx, secondImg, halfW + 2, 0, halfW - 2, topH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, halfW + 2, 0, halfW - 2, topH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        }

        if (resolvedThirdPhoto) {
          const thirdImg = await loadImage(getSafeCanvasPhotoUrl(resolvedThirdPhoto));
          drawImageCover(ctx, thirdImg, 0, topH + 2, width, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, 0, topH + 2, width, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        }
      } else if (layout === 'grid-3-bottom') {
        const topH = Math.round(photoH * 0.48);
        const bottomH = photoH - topH;
        const halfW = Math.round(width * 0.5);
        drawImageCover(ctx, mainImg, 0, 0, width, topH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

        if (resolvedSecondPhoto) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(resolvedSecondPhoto));
          drawImageCover(ctx, secondImg, 0, topH + 2, halfW - 2, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, 0, topH + 2, halfW - 2, bottomH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        }

        if (card.images?.third) {
          const thirdImg = await loadImage(getSafeCanvasPhotoUrl(card.images.third));
          drawImageCover(ctx, thirdImg, halfW + 2, topH + 2, halfW - 2, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, halfW + 2, topH + 2, halfW - 2, bottomH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        }
      } else if (layout === 'grid-4') {
        const halfH = Math.round(photoH * 0.5);
        const halfW = Math.round(width * 0.5);
        drawImageCover(ctx, mainImg, 0, 0, halfW - 2, halfH - 2, mCropX, mCropY, mZoom, canvasFilterStr);

        if (card.images?.second) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(card.images.second));
          drawImageCover(ctx, secondImg, halfW + 2, 0, halfW - 2, halfH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, halfW + 2, 0, halfW - 2, halfH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        }

        if (card.images?.third) {
          const thirdImg = await loadImage(getSafeCanvasPhotoUrl(card.images.third));
          drawImageCover(ctx, thirdImg, 0, halfH + 2, halfW - 2, halfH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, 0, halfH + 2, halfW - 2, halfH - 2, tCropX, tCropY, tZoom, canvasFilterStr);
        }

        if (card.images?.fourth) {
          const fourthImg = await loadImage(getSafeCanvasPhotoUrl(card.images.fourth));
          drawImageCover(ctx, fourthImg, halfW + 2, halfH + 2, halfW - 2, halfH - 2, foCropX, foCropY, foZoom, canvasFilterStr);
        } else if (card.images?.second) {
          const secondImg = await loadImage(getSafeCanvasPhotoUrl(card.images.second));
          drawImageCover(ctx, secondImg, halfW + 2, halfH + 2, halfW - 2, halfH - 2, sCropX, sCropY, sZoom, canvasFilterStr);
        } else {
          drawImageCover(ctx, mainImg, halfW + 2, halfH + 2, halfW - 2, halfH - 2, foCropX, foCropY, foZoom, canvasFilterStr);
        }
      }

      // Draw Circle Photo Overlay if active (1 Photo + 1 Circle Overlay Photo)
      const isCircleActive2 = Boolean(
        (layout === 'inset-circle' || card.photoLayoutMode === 'circle' || card.photoLayoutMode === 'single_circle' || card.showCirclePhoto === true) &&
        layout !== 'single' &&
        card.photoLayoutMode !== 'single'
      );
      if (isCircleActive2) {
        const circleSrc = card.images?.insetCircle || card.circlePhotoUrl || card.images?.second || card.secondaryPhoto;
        if (circleSrc) {
          try {
            const circleImg = await loadImage(getSafeCanvasPhotoUrl(circleSrc));
            const cX = Math.round(((card.insetPosition?.x ?? 72) / 100) * width);
            const cY = Math.round(((card.insetPosition?.y ?? 28) / 100) * photoH);
            const cDiameter = Math.round(((card.circlePhotoScale || 28) / 100) * width);
            const cRadius = Math.round(cDiameter / 2);

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 6;
            ctx.beginPath();
            ctx.arc(cX, cY, cRadius, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            ctx.save();
            ctx.beginPath();
            ctx.arc(cX, cY, cRadius - 3, 0, Math.PI * 2);
            ctx.clip();

            const cCrop = card.imagePositions?.insetCircle || { x: 50, y: 50, zoom: 1 };
            const cCropX = (cCrop.x ?? 50) / 100;
            const cCropY = (cCrop.y ?? 50) / 100;
            const cZoom = Math.max(1, cCrop.zoom || 1);
            drawImageCover(ctx, circleImg, cX - cRadius, cY - cRadius, cDiameter, cDiameter, cCropX, cCropY, cZoom, canvasFilterStr);
            ctx.restore();

            ctx.lineWidth = 6;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
            ctx.restore();
          } catch (cErr) {
            console.warn('[CanvasExporter] Could not draw circle photo overlay:', cErr);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to draw photos for graphic_001:', e);
    }
  }
  // NOTE: If !hasValidMainPhoto, nothing is drawn over the photo area,
  // allowing the authentic background image's camera icon and Step 4 instructions to show through!

  // 3. TOP-LEFT LOGO AREA (Positioned authentically at 5.5%, 5.5% and grows downward towards footer)
  if (card.showMasterBranding !== false) {
    ctx.save();
    const safeLeft = Math.round(width * 0.05);
    const safeTop = Math.round(height * 0.05);
    const safeRight = Math.round(width * 0.95);
    const safeBottom = Math.round(height * 0.60);
    const defaultX = Math.round(width * 0.055);

    const baseW = Math.round(width * 0.18);
    const baseH = Math.round(height * 0.115);
    const scale = Math.min(1.8, Math.max(0.5, card.logoSizePercent ? card.logoSizePercent / 100 : (card.logoScale ?? 1.0)));

    let lW = Math.round(baseW * scale);
    let lH = Math.round(baseH * scale);

    if (customLogoImg && customLogoImg.width > 0) {
      const lRatio = customLogoImg.width / customLogoImg.height;
      lW = Math.round(baseW * scale);
      lH = Math.round(lW / lRatio);
      if (lH > baseH * scale) {
        lH = Math.round(baseH * scale);
        lW = Math.round(lH * lRatio);
      }
    }

    if (lW > safeRight - safeLeft) lW = safeRight - safeLeft;
    if (lH > safeBottom - safeTop) lH = safeBottom - safeTop;

    // Location box vertical center is 8.85% (matching CardPreview)
    const locCenterY = Math.round(height * 0.0885);
    const defaultY = Math.max(safeTop, Math.round(locCenterY - lH / 2));

    const userPosX = card.logoX !== undefined ? Math.round((card.logoX / 100) * width) : defaultX;
    const userPosY = card.logoY !== undefined ? Math.round((card.logoY / 100) * height) : defaultY;

    let finalX = userPosX;
    let finalY = userPosY;

    // Inward clamping: ensure logo never crosses any edge of the inner safe zone
    // Top stays anchored so scaling expands downward towards footer
    if (finalX + lW > safeRight) finalX = Math.max(safeLeft, safeRight - lW);
    if (finalY + lH > safeBottom) finalY = Math.max(safeTop, safeBottom - lH);
    if (finalX < safeLeft) finalX = safeLeft;
    if (finalY < safeTop) finalY = safeTop;

    if (customLogoImg && customLogoImg.width > 0) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(customLogoImg, finalX, finalY, lW, lH);
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 36px "Poppins", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Your Logo', finalX + lW / 2, finalY + lH / 2);
    }
    ctx.restore();
  }

  // 4. TOP-RIGHT LOCATION PILL (Single dynamic location pill)
  if (card.showLocation !== false) {
    const rawLoc = card.location || '';
    const cleanLoc = formatCleanLocationText(rawLoc) || 'लोकेशन';

    const isBasicTheme = !card.frameDesign || card.frameDesign === 'graphic_001' || isBasicNewsTheme(card.frameDesign);
    const userSelectedBadge = (!isBasicTheme && card.selectedLocationBadgeId) ? getAssetLibraryItemById(card.selectedLocationBadgeId) : undefined;
    const badgeAsset = card.customLocationBadgeUrl || userSelectedBadge?.url;

    let badgeDrawn = false;
    const badgeScaleFactor = Math.max(0.60, Math.min(1.40, (card.locationBadgeScale ?? 86) / 100));
    const locHeightPct = Number((3.85 * badgeScaleFactor).toFixed(2));

    if (badgeAsset) {
      try {
        const safeLocAsset = toSafeSvgDataUrl(badgeAsset);
        const badgeImg = await loadImage(safeLocAsset);
        if (badgeImg && badgeImg.naturalWidth > 1 && badgeImg.naturalHeight > 1) {
          const nw = badgeImg.naturalWidth || badgeImg.width || 360;
          const nh = badgeImg.naturalHeight || badgeImg.height || 72;

          // 3-slice horizontal stretching matched to badge SVG geometry
          const leftSlicePct = userSelectedBadge?.sliceConfig?.leftWidthPct ?? 0.18;
          const rightSlicePct = userSelectedBadge?.sliceConfig?.rightWidthPct ?? 0.05;
          const pinW = Math.round(nw * leftSlicePct);
          const capW = Math.round(nw * rightSlicePct);
          const midW = Math.max(1, nw - pinW - capW);

          const bh = Math.round((locHeightPct / 100) * height);
          const by = Math.round(height * 0.066);

          const leftDestW = (pinW / nh) * bh;
          const rightDestW = (capW / nh) * bh;

          ctx.save();
          const locFontName = card.locationFont || 'Baloo 2';
          const baseLocFont = card.locationFontSize ?? 19;
          let fontSize = Math.max(13, Math.min(Math.round(bh * 0.62), Math.round(baseLocFont * (width / 1080) * Math.max(0.82, Math.min(1.18, badgeScaleFactor)))));
          ctx.font = `800 ${fontSize}px "${locFontName}", "Noto Sans Devanagari", sans-serif`;
          const measuredTextW = ctx.measureText(cleanLoc).width * 1.04;

          // Snug horizontal sizing: hug actual text cleanly with minimal clean padding
          const maxBw = Math.round(width * 0.72);
          const minCenterW = 16;
          const neededCenterW = Math.max(minCenterW, measuredTextW + 26);
          const minTotalW = Math.max(68, Math.round(bh * 1.8));
          const dynamicBw = Math.min(maxBw, Math.max(minTotalW, leftDestW + neededCenterW + rightDestW));
          const finalCenterW = Math.max(16, dynamicBw - leftDestW - rightDestW);

          while (ctx.measureText(cleanLoc).width > finalCenterW - 24 && fontSize > 14) {
            fontSize -= 1;
            ctx.font = `800 ${fontSize}px "${locFontName}", "Noto Sans Devanagari", sans-serif`;
          }

          // Right edge at 95% width (safe right)
          const rightEdge = Math.round(width * 0.95);
          const actualBx = Math.max(Math.round(width * 0.28), Math.round(rightEdge - dynamicBw));

          ctx.drawImage(badgeImg, 0, 0, pinW, nh, actualBx, by, leftDestW, bh);
          ctx.drawImage(badgeImg, pinW, 0, midW, nh, actualBx + leftDestW, by, finalCenterW, bh);
          ctx.drawImage(badgeImg, nw - capW, 0, capW, nh, actualBx + leftDestW + finalCenterW, by, rightDestW, bh);

          const textCenterX = actualBx + leftDestW + finalCenterW / 2;
          ctx.fillStyle = card.locationTextColor || '#FFFFFF';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          const metrics = ctx.measureText(cleanLoc);
          const ascent = metrics.actualBoundingBoxAscent || (fontSize * 0.7);
          const descent = metrics.actualBoundingBoxDescent || (fontSize * 0.2);
          const verticalOffset = (ascent - descent) / 2;
          const textCenterY = Math.round(by + bh / 2 + verticalOffset);
          ctx.fillText(cleanLoc, textCenterX, textCenterY);
          ctx.restore();
          badgeDrawn = true;
        }
      } catch (e) {
        console.warn('graphic_001 location badge load warning:', e);
      }
    }

    if (!badgeDrawn) {
      ctx.save();
      const locPillFont = card.locationFont || 'Noto Sans Devanagari';
      const basePillFont = card.locationFontSize ?? 19;
      const locH = Math.round((locHeightPct / 100) * height);
      let locFontSize = Math.max(13, Math.min(Math.round(locH * 0.62), Math.round(basePillFont * (width / 1080) * Math.max(0.82, Math.min(1.18, badgeScaleFactor)))));
      ctx.font = `800 ${locFontSize}px "${locPillFont}", sans-serif`;
      const locTextW = ctx.measureText(cleanLoc).width * 1.04;
      const maxPillW = Math.round(width * 0.72);
      const pillPad = Math.round(locH * 0.65 + 18);
      const locW = Math.min(maxPillW, Math.max(Math.round(locH * 1.85), Math.round(locTextW + pillPad)));
      // Position inside Action Safe (5% inset from right edge = width * 0.95 = 1026px)
      const locX = Math.round(width * 0.95) - locW;
      const locY = Math.round(height * 0.066);

      // Location Pill container with selectable soft color (default: #FFFFFF)
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = card.locationBgColor || '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(locX, locY, locW, locH, locH / 2);
      ctx.fill();

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowColor = 'transparent';

      // Calculate dynamic font size and composite centering inside pill
      const pinHeadR = Math.max(5, Math.round(locH * 0.24));
      const pinDiameter = pinHeadR * 2;
      const gap = 7;
      const maxLocTextW = locW - (pinDiameter + gap) - 16;
      ctx.font = `800 ${locFontSize}px "${locPillFont}", sans-serif`;
      while (ctx.measureText(cleanLoc).width > maxLocTextW && locFontSize > 13) {
        locFontSize -= 1;
        ctx.font = `800 ${locFontSize}px "${locPillFont}", sans-serif`;
      }
      const actualTextW = ctx.measureText(cleanLoc).width;
      const contentW = pinDiameter + gap + actualTextW;
      const startX = locX + Math.max(8, Math.round((locW - contentW) / 2));
      const pinCenterX = startX + pinHeadR;
      const pinCenterY = locY + locH / 2;
      const textStartX = startX + pinDiameter + gap;

      // Crisp White Vector Map Pin Icon (100% reliable vector, zero network asset dependency)
      const pinHeadY = locY + locH * 0.40;
      ctx.save();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      // Top circular arc of teardrop pin (NO enclosing circle disc)
      ctx.arc(pinCenterX, pinHeadY, pinHeadR, Math.PI * 0.85, Math.PI * 2.15, false);
      // Pointed tip extending to bottom
      ctx.lineTo(pinCenterX, locY + locH * 0.84);
      ctx.closePath();
      ctx.fill();

      // Inner keyhole cutout circle (white)
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pinCenterX, pinHeadY, Math.max(2, pinHeadR * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Location Text (Bold Dark Black, centered horizontally & vertically inside composite)
      ctx.fillStyle = card.locationTextColor || '#090A0E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanLoc, textStartX, pinCenterY + 1);
      ctx.restore();
    }
  }

  // 5. RED HEADLINE AREA (Dynamic Height & Position auto-adjusted to headline lines)
  const hasUserHeadline = Boolean(
    card.headline &&
    card.headline.trim().length > 0 &&
    !card.headline.includes('यहाँ आपकी हेडलाइन आएगी') &&
    !card.headline.includes('आपकी चुनी गयी खबर को यहां') &&
    !card.headline.includes('यहाँ आपकी न्यूज़ की') &&
    !card.headline.includes('स्टेप 3 में जाकर अपनी मुख्य खबर') &&
    card.headline.trim() !== 'आप स्टेप 3 (हेडलाइन) में जाकर अपनी मुख्य खबर के शीर्षक को दर्ज कर सकते हैं' &&
    !card.headline.includes('आप स्टेप 3')
  );

  const activeBasicTheme = getBasicNewsTheme(card.frameDesign);

  // Always draw authentic headline gradient banner with chevrons and streak beam
  ctx.save();
  const redGrad = ctx.createLinearGradient(0, bannerY, 0, bannerY + bannerH);
  activeBasicTheme.canvasGradientStops.forEach(([pos, col]) => {
    redGrad.addColorStop(pos, col);
  });
  ctx.fillStyle = redGrad;
  ctx.fillRect(0, bannerY, width, bannerH);

  // Left & Right Distinct Theme Accent Stripes (strictly bounded to bannerY .. bannerY + bannerH)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bannerY, width, bannerH);
  ctx.clip();
  ctx.fillStyle = activeBasicTheme.chevronColor;
  ctx.globalAlpha = activeBasicTheme.isLightPlate ? 0.35 : 0.6;
  const chevronW = width * 0.10; // 10% width matching CardPreview
  const accent = activeBasicTheme.accentStyle || 'chevrons';

  if (accent === 'tech-bars') {
    const bars = [
      { y: 30, w: 70 }, { y: 70, w: 90 }, { y: 110, w: 50 }, { y: 150, w: 85 },
      { y: 190, w: 60 }, { y: 230, w: 95 }, { y: 270, w: 45 }, { y: 310, w: 80 },
      { y: 350, w: 65 }, { y: 390, w: 75 }
    ];
    bars.forEach((b) => {
      const barH = (14 / 440) * bannerH;
      const curY = bannerY + (b.y / 440) * bannerH;
      const curW = (b.w / 100) * chevronW;
      ctx.fillRect(0, curY, curW, barH);
      ctx.fillRect(width - curW, curY, curW, barH);
    });
  } else if (accent === 'diamonds') {
    const diamonds = [
      { cy: 55, rx: 30, ry: 25 },
      { cy: 160, rx: 35, ry: 30 },
      { cy: 270, rx: 35, ry: 30 },
      { cy: 380, rx: 35, ry: 30 }
    ];
    diamonds.forEach((d) => {
      const cY = bannerY + (d.cy / 440) * bannerH;
      const rY = (d.ry / 440) * bannerH;
      const rX = (d.rx / 100) * chevronW;
      // Left diamond
      const cXLeft = chevronW * 0.45;
      ctx.beginPath();
      ctx.moveTo(cXLeft, cY - rY);
      ctx.lineTo(cXLeft + rX, cY);
      ctx.lineTo(cXLeft, cY + rY);
      ctx.lineTo(cXLeft - rX, cY);
      ctx.closePath();
      ctx.fill();
      // Right diamond
      const cXRight = width - chevronW * 0.45;
      ctx.beginPath();
      ctx.moveTo(cXRight, cY - rY);
      ctx.lineTo(cXRight + rX, cY);
      ctx.lineTo(cXRight, cY + rY);
      ctx.lineTo(cXRight - rX, cY);
      ctx.closePath();
      ctx.fill();
    });
  } else if (accent === 'minimal-lines') {
    const lines = [
      { x: 15, y: 20, h: 400, w: 10 },
      { x: 40, y: 60, h: 320, w: 8 },
      { x: 62, y: 100, h: 240, w: 6 }
    ];
    lines.forEach((l) => {
      const lineH = (l.h / 440) * bannerH;
      const curY = bannerY + (l.y / 440) * bannerH;
      const curW = (l.w / 100) * chevronW;
      const curXLeft = (l.x / 100) * chevronW;
      ctx.fillRect(curXLeft, curY, curW, lineH);
      const curXRight = width - curXLeft - curW;
      ctx.fillRect(curXRight, curY, curW, lineH);
    });
  } else if (accent === 'dots') {
    const dots = [
      { x: 25, y: 40, r: 10 }, { x: 55, y: 40, r: 8 },
      { x: 25, y: 100, r: 12 }, { x: 65, y: 100, r: 9 },
      { x: 25, y: 160, r: 14 }, { x: 70, y: 160, r: 10 },
      { x: 25, y: 220, r: 14 }, { x: 70, y: 220, r: 10 },
      { x: 25, y: 280, r: 12 }, { x: 65, y: 280, r: 9 },
      { x: 25, y: 340, r: 10 }, { x: 55, y: 340, r: 8 },
      { x: 25, y: 400, r: 8 }, { x: 50, y: 400, r: 6 }
    ];
    dots.forEach((dot) => {
      const curY = bannerY + (dot.y / 440) * bannerH;
      const curR = (dot.r / 440) * bannerH;
      const curXLeft = (dot.x / 100) * chevronW;
      ctx.beginPath();
      ctx.arc(curXLeft, curY, curR, 0, Math.PI * 2);
      ctx.fill();
      const curXRight = width - (dot.x / 100) * chevronW;
      ctx.beginPath();
      ctx.arc(curXRight, curY, curR, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Default chevrons
    const drawChevronLeft = (pts: [number, number][]) => {
      ctx.beginPath();
      ctx.moveTo((pts[0][0] / 100) * chevronW, bannerY + (pts[0][1] / 440) * bannerH);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo((pts[i][0] / 100) * chevronW, bannerY + (pts[i][1] / 440) * bannerH);
      }
      ctx.closePath();
      ctx.fill();
    };

    const drawChevronRight = (pts: [number, number][]) => {
      ctx.beginPath();
      ctx.moveTo(width - ((100 - pts[0][0]) / 100) * chevronW, bannerY + (pts[0][1] / 440) * bannerH);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(width - ((100 - pts[i][0]) / 100) * chevronW, bannerY + (pts[i][1] / 440) * bannerH);
      }
      ctx.closePath();
      ctx.fill();
    };

    drawChevronLeft([[0, 20], [60, 20], [30, 80], [0, 80]]);
    drawChevronLeft([[0, 100], [75, 100], [35, 180], [0, 180]]);
    drawChevronLeft([[0, 200], [90, 200], [40, 300], [0, 300]]);
    drawChevronLeft([[0, 320], [80, 320], [30, 420], [0, 420]]);

    drawChevronRight([[100, 20], [40, 20], [70, 80], [100, 80]]);
    drawChevronRight([[100, 100], [25, 100], [65, 180], [100, 180]]);
    drawChevronRight([[100, 200], [10, 200], [60, 300], [100, 300]]);
    drawChevronRight([[100, 320], [20, 320], [70, 420], [100, 420]]);
  }
  ctx.restore();

  // Glowing Divider Beam above headline banner with theme-specific gradient shadow (matching CardPreview)
  const beamGlowColor = activeBasicTheme.headlineHighlightColor || (activeBasicTheme.isLightPlate ? '#DC2626' : '#FFE600');
  const streakGrad = ctx.createLinearGradient(0, bannerY, width, bannerY);
  activeBasicTheme.beamCanvasStops.forEach(([pos, col]) => {
    streakGrad.addColorStop(pos, col);
  });
  ctx.save();
  ctx.shadowColor = beamGlowColor;
  ctx.shadowBlur = 12;
  ctx.fillStyle = streakGrad;
  ctx.fillRect(0, bannerY - 3, width, 6);
  ctx.restore();

  // Bevel highlight lines matching banner edges
  ctx.fillStyle = activeBasicTheme.bevelTopColor;
  ctx.fillRect(0, bannerY, width, 3);
  ctx.fillStyle = activeBasicTheme.bevelBottomColor;
  ctx.fillRect(0, bannerY + bannerH - 3, width, 3);

  if (hasUserHeadline) {
    // Render headline text using Canonical Layout & Safe-Zone Engine (Part E: Up to 4 lines support)
    const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
    const fontFam = card.headlineFontFamily || 'Baloo 2';
    let highlightColor = card.highlightColor || (activeBasicTheme.isLightPlate ? (activeBasicTheme.headlineHighlightColor || '#DC2626') : (activeBasicTheme.headlineHighlightColor || '#FFE600'));
    if (activeBasicTheme.isLightPlate) {
      const lower = (highlightColor || '').toLowerCase();
      if (!card.highlightColor || lower.includes('ffe600') || lower.includes('facc15') || lower.includes('fde047') || lower.includes('yellow') || lower.includes('fef08a') || getHexLuminance(highlightColor) > 0.55) {
        highlightColor = activeBasicTheme.headlineHighlightColor || '#DC2626';
      }
    } else if (getHexLuminance(highlightColor) < 0.42) {
      highlightColor = activeBasicTheme.headlineHighlightColor || '#FFE600';
    }
    const defaultTextColor = activeBasicTheme.isLightPlate ? '#0B132B' : (activeBasicTheme.headlineTextColor || '#FFFFFF');

    // Use previewHeadlineLayout to maintain 100% WYSIWYG line-break parity with CardPreview
    const layout = (previewHeadlineLayout && previewHeadlineLayout.lines && previewHeadlineLayout.lines.length > 0)
      ? previewHeadlineLayout
      : computeCanonicalHeadlineLayout({
          headline: rawHeadline,
          highlightWords: card.highlightWords,
          fontFamily: fontFam,
          templateId: 'graphic_001',
          aspectRatio: card.aspectRatio,
          userFontSize: card.headlineFontSize,
          ctx,
        });

    const centerY = Math.round(bannerY + bannerH / 2 + 6);
    const startY = centerY - ((layout.lines.length - 1) * layout.lineHeight) / 2;

    ctx.font = `900 ${layout.fontSize}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.textBaseline = 'middle';
    if (activeBasicTheme.isLightPlate) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
    }

    layout.lines.forEach((line, lineIdx) => {
      const metric = layout.lineMetrics[lineIdx] || { startX: Math.round(width / 2), y: Math.round(startY + lineIdx * layout.lineHeight) };
      let curX = metric.startX;
      const lineY = Math.round(startY + lineIdx * layout.lineHeight);

      for (let i = 0; i < line.length; i++) {
        const token = line[i];
        const nextToken = line[i + 1];
        const isNextPunctuation = nextToken && /^[\,\.\!\?\:\;।\-]/.test(nextToken.text);
        const spacing = (i < line.length - 1 && !isNextPunctuation) ? ' ' : '';
        ctx.fillStyle = token.isHighlight ? highlightColor : defaultTextColor;
        ctx.fillText(token.text, curX, lineY);
        curX += ctx.measureText(token.text + spacing).width;
      }
    });
  }
  ctx.restore();

  // 6. BOTTOM FOOTER AREA (Exact 8.0% / 0.08 footer height ratio = 108px on 1350px canvas, remaining from 92.0%)
  const footerH = height - (bannerY + bannerH);
  const activeFooter = getActiveFooterPng(card);
  if (card.showMasterBranding !== false || Boolean(activeFooter)) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      footerH,
      card.socialHandle,
      card.whatsappNumber,
      activeFooter,
      card.websiteUrl,
      card.activeSocialIcons,
      card.showMobileNumber,
      card.footerBgColor || activeBasicTheme.footerBgColor,
      card.footerTextColor || activeBasicTheme.footerTextColor,
      card.footerIconStyle || 'color',
      card.showWebsite
    );
  }

  // 7. Custom Header PNG if assigned
  const activeHeader = getActiveHeaderPng(card);
  if (activeHeader) {
    try {
      const hImg = await loadImage(activeHeader);
      const hAspect = hImg.width / hImg.height;
      const drawH = width / hAspect;
      ctx.drawImage(hImg, 0, 0, width, drawH);
    } catch {}
  }

  // 8. Custom 4:5 Master Frame Overlay
  if (card.customFrameOverlayPng) {
    try {
      const overlayImg = await loadImage(card.customFrameOverlayPng);
      ctx.drawImage(overlayImg, 0, 0, width, height);
    } catch {}
  }

  // 9. Part C: Universal Text Watermark across photo area (0 to photoH)
  if (card.showTextWatermark === true || card.showWatermark === true || card.showSuperBreakingWatermark === true) {
    await drawUniversalWatermark(ctx, width, photoH, card);
  }

  // 10. Part J: Custom Text Overlays (Single-line horizontal nowrap, safe-zone clamped, custom bg color)
  if (card.customTextOverlays && card.customTextOverlays.length > 0) {
    for (const item of card.customTextOverlays) {
      ctx.save();
      const clampedX = Math.max(8, Math.min(92, item.x));
      const clampedY = Math.max(8, Math.min(92, item.y));
      const posX = (clampedX / 100) * width;
      const posY = (clampedY / 100) * height;
      const fSize = Math.max(16, Math.round(item.fontSize * (width / 420) * 0.9));
      ctx.font = `${item.isBold !== false ? '800' : '500'} ${fSize}px "${item.fontFamily || 'Arial'}", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      const textMetrics = ctx.measureText(item.text);
      const textW = textMetrics.width;
      const padX = (item.backgroundColor && item.backgroundColor !== 'transparent') ? 22 : 8;
      const padY = (item.backgroundColor && item.backgroundColor !== 'transparent') ? 10 : 4;
      const boxW = textW + padX * 2;
      const boxH = fSize + padY * 2;

      if (item.backgroundColor && item.backgroundColor !== 'transparent') {
        ctx.fillStyle = item.backgroundColor;
        const bStyle = item.boxStyle || 'curve';
        const boxX = posX - boxW / 2;
        const boxY = posY - boxH / 2;

        if (bStyle === 'square') {
          ctx.fillRect(boxX, boxY, boxW, boxH);
        } else if (bStyle === 'round') {
          ctx.beginPath();
          drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxH / 2);
          ctx.fill();
        } else if (bStyle === 'news_style') {
          const slant = Math.round(boxH * 0.28);
          ctx.beginPath();
          ctx.moveTo(boxX + slant, boxY);
          ctx.lineTo(boxX + boxW, boxY);
          ctx.lineTo(boxX + boxW - slant, boxY + boxH);
          ctx.lineTo(boxX, boxY + boxH);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 12);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
      }

      ctx.fillStyle = item.color || '#FFFFFF';
      ctx.fillText(item.text, posX, posY);
      ctx.restore();
    }
  }

  // 11. TOPMOST VISUAL LAYERS: WATERMARK & DATE STAMP
  drawPhotoDisclaimerWatermark(ctx, width, height, card);
  drawDateStamp(ctx, width, height, card);

  ctx.restore();
}

async function drawGraphic002Canvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  const orangeBorderW = 12;
  const photoH = Math.round(height * 0.53); // ~715px

  // 1. TOP PHOTO AREA (12 to photoH, with outer orange border)
  let hasValidPhoto = false;
  const pBoxX = orangeBorderW;
  const pBoxY = orangeBorderW;
  const pBoxW = width - orangeBorderW * 2;
  const pBoxH = photoH - orangeBorderW;

  const mCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
  const mCropX = (mCrop.x ?? 50) / 100;
  const mCropY = (mCrop.y ?? 50) / 100;
  const mZoom = Math.max(1, mCrop.zoom || 1);

  const sCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
  const sCropX = (sCrop.x ?? 50) / 100;
  const sCropY = (sCrop.y ?? 50) / 100;
  const sZoom = Math.max(1, sCrop.zoom || 1);

  const layout = card.layout || 'single';

  if (card.images?.main && card.images.main.trim().length > 0 && card.images.main !== '/assets/placeholder_news_photo.svg') {
    try {
      const mainImg = await loadImage(card.images.main);
      if (layout === 'single' || layout === 'full' || (layout as string) === 'inset-circle') {
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, pBoxH, mCropX, mCropY, mZoom);
      } else if (layout === 'split-v') {
        // 35% Top, 65% Bottom
        const topH = Math.round(pBoxH * 0.35);
        const bottomH = pBoxH - topH;
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, topH - 2, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(pBoxX, pBoxY + topH - 2, pBoxW, 4);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX, pBoxY + topH + 2, pBoxW, bottomH - 2, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX, pBoxY + topH + 2, pBoxW, bottomH - 2, sCropX, sCropY, sZoom);
        }
      } else if (layout === 'double') {
        // 50% Top, 50% Bottom
        const halfH = Math.round(pBoxH * 0.5);
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, halfH - 2, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#000000';
        ctx.fillRect(pBoxX, pBoxY + halfH - 2, pBoxW, 4);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX, pBoxY + halfH + 2, pBoxW, halfH - 2, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX, pBoxY + halfH + 2, pBoxW, halfH - 2, sCropX, sCropY, sZoom);
        }
      } else if (layout === 'double-h' || layout === 'split-h') {
        // 50% Left, 50% Right
        const halfW = Math.round(pBoxW * 0.5);
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, halfW - 2, pBoxH, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#000000';
        ctx.fillRect(pBoxX + halfW - 2, pBoxY, 4, pBoxH);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX + halfW + 2, pBoxY, halfW - 2, pBoxH, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX + halfW + 2, pBoxY, halfW - 2, pBoxH, sCropX, sCropY, sZoom);
        }
      } else {
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, pBoxH, mCropX, mCropY, mZoom);
      }
      hasValidPhoto = true;
    } catch (e) {
      console.warn('Failed to load main image for graphic_002', e);
    }
  }

  if (!hasValidPhoto) {
    // Elegant Placeholder Photo Area matching the sample reference
    const pGrad = ctx.createLinearGradient(0, 0, 0, photoH);
    pGrad.addColorStop(0, '#1E293B');
    pGrad.addColorStop(0.5, '#0F172A');
    pGrad.addColorStop(1, '#020617');
    ctx.fillStyle = pGrad;
    ctx.fillRect(orangeBorderW, orangeBorderW, width - orangeBorderW * 2, photoH - orangeBorderW);

    // Center placeholder card
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    const phW = 440;
    const phH = 140;
    const phX = (width - phW) / 2;
    const phY = (photoH - phH) / 2 + 20;
    ctx.beginPath();
    ctx.roundRect(phX, phY, phW, phH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 36px "Poppins", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YOUR PHOTO', width / 2, phY + 48);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '700 22px "Noto Sans Devanagari", sans-serif';
    ctx.fillText('यहाँ आपकी फोटो रहेगी', width / 2, phY + 96);
    ctx.restore();
  }

  // 2. LOCATION BOX (Top-Left of photo)
  // Rounded white box with red border #DC2626
  if (card.showLocation !== false) {
    const locBoxX = 36;
    const locBoxY = 32;
    const locBoxW = 290;
    const locBoxH = 82;
    const locRadius = 14;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(locBoxX, locBoxY, locBoxW, locBoxH, locRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Red Pin Icon on the left
    const pinCenterX = locBoxX + 36;
    const pinCenterY = locBoxY + locBoxH / 2;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(pinCenterX, pinCenterY - 4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pinCenterX - 11, pinCenterY - 2);
    ctx.lineTo(pinCenterX + 11, pinCenterY - 2);
    ctx.lineTo(pinCenterX, pinCenterY + 14);
    ctx.closePath();
    ctx.fill();

    // White dot inside pin
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(pinCenterX, pinCenterY - 4, 5, 0, Math.PI * 2);
    ctx.fill();

    // Location text (Clean actual location only)
    const locTextX = locBoxX + 66;
    const cleanLoc = formatCleanLocationText(card.location || '');
    ctx.fillStyle = '#000000';
    ctx.font = '900 24px "Noto Sans Devanagari", "Poppins", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanLoc.slice(0, 24), locTextX, locBoxY + locBoxH / 2 + 2);
    ctx.restore();
  }

  // 3. LOGO BOX (Top-Right of photo)
  // Warm ivory/white rounded box with orange/red border #EA580C
  if (card.showMasterBranding !== false) {
    const logoBoxW = 290;
    const logoBoxH = 82;
    const logoBoxX = width - logoBoxW - 36;
    const logoBoxY = 32;
    const logoRadius = 14;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.roundRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, logoRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (customLogoImg) {
      const scale = card.logoScale ?? 1.25;
      const maxLogoW = (logoBoxW - 24) * scale;
      const maxLogoH = (logoBoxH - 18) * scale;
      const logoRatio = customLogoImg.width / customLogoImg.height;
      let renderW = maxLogoW;
      let renderH = maxLogoW / logoRatio;
      if (renderH > maxLogoH) {
        renderH = maxLogoH;
        renderW = maxLogoH * logoRatio;
      }
      const renderX = logoBoxX + (logoBoxW - renderW) / 2;
      const renderY = logoBoxY + (logoBoxH - renderH) / 2;
      ctx.drawImage(customLogoImg, renderX, renderY, renderW, renderH);
    } else {
      // Globe / Icon circle on left
      const globeCenterX = logoBoxX + 36;
      const globeCenterY = logoBoxY + logoBoxH / 2;

      const gGrad = ctx.createLinearGradient(globeCenterX - 18, globeCenterY - 18, globeCenterX + 18, globeCenterY + 18);
      gGrad.addColorStop(0, '#2563EB');
      gGrad.addColorStop(0.5, '#0284C7');
      gGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(globeCenterX, globeCenterY, 18, 0, Math.PI * 2);
      ctx.fill();

      // Continent silhouettes inside globe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(globeCenterX - 4, globeCenterY - 4, 8, 0, Math.PI * 1.5);
      ctx.fill();

      // Logo text (Line 1: YOUR LOGO in orange-red, Line 2: Hindi subtext)
      const logoTextX = logoBoxX + 66;
      ctx.fillStyle = '#DC2626';
      ctx.font = '900 23px "Poppins", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('YOUR LOGO', logoTextX, logoBoxY + 38);

      ctx.fillStyle = '#111827';
      ctx.font = '700 16px "Noto Sans Devanagari", sans-serif';
      ctx.fillText('यहाँ आपका लोगो रहेगा', logoTextX, logoBoxY + 65);
    }
    ctx.restore();
  }

  // 4. BOTTOM AREA (Headline + CTA + Footer)
  // Background: Warm off-white subtle paper tone (#FAF8F5)
  const bottomY = photoH;
  const bottomH = height - photoH;
  ctx.save();
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(orangeBorderW, bottomY, width - orangeBorderW * 2, bottomH - orangeBorderW);

  // Subtle paper / cement noise lines across headline section
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.035)';
  ctx.lineWidth = 1;
  for (let ny = bottomY + 20; ny < height - 120; ny += 28) {
    ctx.beginPath();
    ctx.moveTo(orangeBorderW + 20, ny);
    ctx.lineTo(width - orangeBorderW - 20, ny);
    ctx.stroke();
  }
  ctx.restore();

  // 5. FIXED FOOTER (110px at bottom: Y = 1240 to 1350)
  const activeFooter = getActiveFooterPng(card);
  if (card.showMasterBranding !== false || Boolean(activeFooter)) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      110,
      card.socialHandle,
      card.whatsappNumber,
      activeFooter,
      card.websiteUrl,
      card.activeSocialIcons,
      card.showMobileNumber,
      '#FFE600',
      '#000000',
      'color',
      card.showWebsite
    );
  }

  // Custom Header PNG or Custom Full Frame Overlay PNG
  if (card.showMasterBranding === false) {
    const activeHeader = getActiveHeaderPng(card);
    if (activeHeader) {
      try {
        const headerImg = await loadImage(activeHeader);
        const headerH = Math.min(180, Math.round(width * (headerImg.height / headerImg.width)));
        ctx.drawImage(headerImg, 0, 0, width, headerH);
      } catch (err) {
        console.warn('Failed to draw custom header PNG in graphic_002', err);
      }
    }
  }

  if (card.customFrameOverlayPng && (card.frameDesign === 'custom-png' || card.showMasterBranding === false)) {
    try {
      const frameImg = await loadImage(card.customFrameOverlayPng);
      ctx.drawImage(frameImg, 0, 0, width, height);
    } catch {}
  }

  // 6. DESCRIPTION CTA (Y = 1172)
  // Horizontal Red Line across with centered pill: [📄 पूरी खबर कमेंट बॉक्स में]
  const ctaLineY = 1172;
  ctx.save();
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(48, ctaLineY);
  ctx.lineTo(width - 48, ctaLineY);
  ctx.stroke();

  const pillW = 540;
  const pillH = 66;
  const pillX = (width - pillW) / 2;
  const pillY = ctaLineY - pillH / 2;

  ctx.shadowColor = 'rgba(201, 0, 0, 0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = '#C90000';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#990000';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Document Icon inside pill
  const docX = pillX + 44;
  const docY = pillY + pillH / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(docX - 16, docY - 16, 28, 32, 4);
  ctx.fill();
  ctx.fillStyle = '#C90000';
  ctx.fillRect(docX - 11, docY - 9, 18, 3);
  ctx.fillRect(docX - 11, docY - 2, 18, 3);
  ctx.fillRect(docX - 11, docY + 5, 12, 3);

  // Exact text: "पूरी खबर कमेंट बॉक्स में" (Strictly single line)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 27px "Baloo 2", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('पूरी खबर कमेंट बॉक्स में', pillX + pillW / 2 + 16, docY);
  ctx.restore();

  // 7. HEADLINE AREA (Y = 730 to 1130)
  // Centered, Maximum 3 Lines, Black text with Orange Highlight support
  const maxHeadlineW = width - 120;
  const headlineAreaCenterY = (photoH + ctaLineY) / 2 - 15;
  const hasUserHeadline = card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार';

  if (!hasUserHeadline) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Line 1: YOUR (black) HEADLINE (orange #EA580C)
    const yourFont = '900 74px "Poppins", sans-serif';
    ctx.font = yourFont;
    const yourW = ctx.measureText('YOUR ').width;
    const headW = ctx.measureText('HEADLINE').width;
    const line1TotalW = yourW + headW;
    const line1StartX = width / 2 - line1TotalW / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#000000';
    ctx.fillText('YOUR ', line1StartX, headlineAreaCenterY - 80);

    ctx.fillStyle = '#EA580C';
    ctx.fillText('HEADLINE', line1StartX + yourW, headlineAreaCenterY - 80);

    // Line 2: यहाँ आपकी (black) हेडलाइन (orange) आएगी (black)
    ctx.font = '900 58px "Baloo 2", sans-serif';
    const p1W = ctx.measureText('यहाँ आपकी ').width;
    const p2W = ctx.measureText('हेडलाइन ').width;
    const p3W = ctx.measureText('आएगी').width;
    const line2TotalW = p1W + p2W + p3W;
    const line2StartX = width / 2 - line2TotalW / 2;

    ctx.fillStyle = '#111827';
    ctx.fillText('यहाँ आपकी ', line2StartX, headlineAreaCenterY + 4);
    ctx.fillStyle = '#EA580C';
    ctx.fillText('हेडलाइन ', line2StartX + p1W, headlineAreaCenterY + 4);
    ctx.fillStyle = '#111827';
    ctx.fillText('आएगी', line2StartX + p1W + p2W, headlineAreaCenterY + 4);

    // Line 3: Subtitle
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 32px "Baloo 2", sans-serif';
    ctx.fillText('(अधिकतम 3 लाइन में, आपके टेक्स्ट के अनुसार)', width / 2, headlineAreaCenterY + 76);
    ctx.restore();
  } else {
    ctx.save();
    const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
    const fontFam = card.headlineFontFamily || 'Baloo 2';
    const highlightColor = card.highlightColor || '#EA580C';

    const layout = computeCanonicalHeadlineLayout({
      headline: rawHeadline,
      highlightWords: card.highlightWords,
      fontFamily: fontFam,
      templateId: 'graphic_002',
      aspectRatio: card.aspectRatio,
      userFontSize: card.headlineFontSize,
      ctx,
    });

    ctx.font = `900 ${layout.fontSize}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.textBaseline = 'middle';

    layout.lines.forEach((line, lineIdx) => {
      const metric = layout.lineMetrics[lineIdx];
      let curX = metric.startX;
      const lineY = metric.y;

      for (let i = 0; i < line.length; i++) {
        const token = line[i];
        const nextToken = line[i + 1];
        const isNextPunctuation = nextToken && /^[\,\.\!\?\:\;।\-]/.test(nextToken.text);
        const spacing = (i < line.length - 1 && !isNextPunctuation) ? ' ' : '';
        ctx.fillStyle = token.isHighlight ? highlightColor : '#111827';
        ctx.fillText(token.text, curX, lineY);
        curX += ctx.measureText(token.text + spacing).width;
      }
    });
    ctx.restore();
  }

  // 8. FINAL CRISP OUTER ORANGE BORDER (#EA580C)
  ctx.save();
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, width - 14, height - 14);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// GRAPHIC 3 — NEWS GRAPHIC TEMPLATE (graphic_003)
// Aspect Ratio: STRICT 4:5 (1080 x 1350)
// Plan: PRO
// Full-Bleed Photo with Lower Dark Gradient Readability Overlay
// Top-Left Location & Date Pill, Top-Right Channel Logo Box
// Direct Headline Overlay (Max 3 lines, White + Golden-Yellow Highlight)
// Sleek Dark Bottom Fixed Social Footer Bar
// ============================================================================
async function drawGraphic003Canvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  // 1. FULL-BLEED PHOTO (Full Canvas 1080 x 1350)
  let hasValidPhoto = false;
  const pBoxX = 0;
  const pBoxY = 0;
  const pBoxW = width;
  const pBoxH = height;

  const mCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
  const mCropX = (mCrop.x ?? 50) / 100;
  const mCropY = (mCrop.y ?? 50) / 100;
  const mZoom = Math.max(1, mCrop.zoom || 1);

  const sCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
  const sCropX = (sCrop.x ?? 50) / 100;
  const sCropY = (sCrop.y ?? 50) / 100;
  const sZoom = Math.max(1, sCrop.zoom || 1);

  const layout = card.layout || 'single';

  if (card.images?.main && card.images.main.trim().length > 0 && card.images.main !== '/assets/placeholder_news_photo.svg') {
    try {
      const mainImg = await loadImage(card.images.main);
      if (layout === 'single' || layout === 'full' || (layout as string) === 'inset-circle') {
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, pBoxH, mCropX, mCropY, mZoom);
      } else if (layout === 'split-v') {
        // 35% Top, 65% Bottom
        const topH = Math.round(pBoxH * 0.35);
        const bottomH = pBoxH - topH;
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, topH - 2, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(pBoxX, pBoxY + topH - 2, pBoxW, 4);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX, pBoxY + topH + 2, pBoxW, bottomH - 2, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX, pBoxY + topH + 2, pBoxW, bottomH - 2, sCropX, sCropY, sZoom);
        }
      } else if (layout === 'double') {
        // 50% Top, 50% Bottom
        const halfH = Math.round(pBoxH * 0.5);
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, halfH - 2, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#000000';
        ctx.fillRect(pBoxX, pBoxY + halfH - 2, pBoxW, 4);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX, pBoxY + halfH + 2, pBoxW, halfH - 2, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX, pBoxY + halfH + 2, pBoxW, halfH - 2, sCropX, sCropY, sZoom);
        }
      } else if (layout === 'double-h' || layout === 'split-h') {
        // 50% Left, 50% Right
        const halfW = Math.round(pBoxW * 0.5);
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, halfW - 2, pBoxH, mCropX, mCropY, mZoom);
        ctx.fillStyle = '#000000';
        ctx.fillRect(pBoxX + halfW - 2, pBoxY, 4, pBoxH);
        if (card.images?.second) {
          const secondImg = await loadImage(card.images.second);
          drawImageCover(ctx, secondImg, pBoxX + halfW + 2, pBoxY, halfW - 2, pBoxH, sCropX, sCropY, sZoom);
        } else {
          drawImageCover(ctx, mainImg, pBoxX + halfW + 2, pBoxY, halfW - 2, pBoxH, sCropX, sCropY, sZoom);
        }
      } else {
        drawImageCover(ctx, mainImg, pBoxX, pBoxY, pBoxW, pBoxH, mCropX, mCropY, mZoom);
      }
      hasValidPhoto = true;
    } catch (e) {
      console.warn('Failed to load main image for graphic_003', e);
    }
  }

  if (!hasValidPhoto) {
    // Elegant Cinematic Full-Canvas Photo Placeholder
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#1E293B');
    bgGrad.addColorStop(0.4, '#0F172A');
    bgGrad.addColorStop(0.8, '#020617');
    bgGrad.addColorStop(1, '#000000');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Center photo placeholder badge
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2.5;
    const phW = 460;
    const phH = 150;
    const phX = (width - phW) / 2;
    const phY = height * 0.35;
    ctx.beginPath();
    ctx.roundRect(phX, phY, phW, phH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 38px "Poppins", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YOUR PHOTO', width / 2, phY + 52);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 24px "Noto Sans Devanagari", sans-serif';
    ctx.fillText('यहाँ आपकी फुल-फ्रेम फोटो रहेगी', width / 2, phY + 104);
    ctx.restore();
  }

  // 2. READABILITY OVERLAYS (Top vignette & Lower strong gradient)
  // Top Vignette for Logo & Location clarity
  const topGrad = ctx.createLinearGradient(0, 0, 0, 240);
  topGrad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
  topGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.35)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 240);

  // Lower Dark Gradient Overlay for Headline & Footer
  // Starts around Y = 500 (transparent) and gets progressively darker towards bottom
  const botGrad = ctx.createLinearGradient(0, height * 0.42, 0, height);
  botGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  botGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.55)');
  botGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.88)');
  botGrad.addColorStop(0.95, 'rgba(0, 0, 0, 0.98)');
  botGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height * 0.42, width, height * 0.58);

  // 3. TOP-LEFT LOCATION & DATE BADGE
  if (card.showLocation !== false) {
    const locBoxX = 36;
    const locBoxY = 36;
    const locBoxW = 320;
    const locBoxH = 84;
    const locRadius = 14;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(locBoxX, locBoxY, locBoxW, locBoxH, locRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Red Location Pin on Left
    const pinCenterX = locBoxX + 36;
    const pinCenterY = locBoxY + locBoxH / 2;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(pinCenterX, pinCenterY - 4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pinCenterX - 11, pinCenterY - 2);
    ctx.lineTo(pinCenterX + 11, pinCenterY - 2);
    ctx.lineTo(pinCenterX, pinCenterY + 14);
    ctx.closePath();
    ctx.fill();

    // White dot inside pin
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(pinCenterX, pinCenterY - 4, 5, 0, Math.PI * 2);
    ctx.fill();

    // Location text & date (Clean actual location only)
    const locTextX = locBoxX + 66;
    const cleanLoc = formatCleanLocationText(card.location || '');
    ctx.fillStyle = '#000000';
    ctx.font = '900 24px "Noto Sans Devanagari", "Poppins", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanLoc.slice(0, 24), locTextX, locBoxY + locBoxH / 2 + 2);
    ctx.restore();
  }

  // 4. TOP-RIGHT LOGO BOX
  if (card.showMasterBranding !== false) {
    const logoBoxW = 290;
    const logoBoxH = 84;
    const logoBoxX = width - logoBoxW - 36;
    const logoBoxY = 36;
    const logoRadius = 14;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, logoRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (customLogoImg) {
      const scale = card.logoScale ?? 1.25;
      const maxLogoW = (logoBoxW - 24) * scale;
      const maxLogoH = (logoBoxH - 18) * scale;
      const logoRatio = customLogoImg.width / customLogoImg.height;
      let renderW = maxLogoW;
      let renderH = maxLogoW / logoRatio;
      if (renderH > maxLogoH) {
        renderH = maxLogoH;
        renderW = maxLogoH * logoRatio;
      }
      const renderX = logoBoxX + (logoBoxW - renderW) / 2;
      const renderY = logoBoxY + (logoBoxH - renderH) / 2;
      ctx.drawImage(customLogoImg, renderX, renderY, renderW, renderH);
    } else {
      // Globe / Icon circle on left
      const globeCenterX = logoBoxX + 36;
      const globeCenterY = logoBoxY + logoBoxH / 2;

      const gGrad = ctx.createLinearGradient(globeCenterX - 18, globeCenterY - 18, globeCenterX + 18, globeCenterY + 18);
      gGrad.addColorStop(0, '#2563EB');
      gGrad.addColorStop(0.5, '#0284C7');
      gGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(globeCenterX, globeCenterY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(globeCenterX - 4, globeCenterY - 4, 8, 0, Math.PI * 1.5);
      ctx.fill();

      const logoTextX = logoBoxX + 66;
      ctx.fillStyle = '#DC2626';
      ctx.font = '900 23px "Poppins", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('YOUR LOGO', logoTextX, logoBoxY + 38);

      ctx.fillStyle = '#111827';
      ctx.font = '700 16px "Noto Sans Devanagari", sans-serif';
      ctx.fillText('यहाँ आपका लोगो रहेगा', logoTextX, logoBoxY + 65);
    }
    ctx.restore();
  }

  // 5. FIXED FOOTER (100px at bottom: Y = 1250 to 1350)
  const footerH = 100;
  const footerY = height - footerH;
  const activeFooter = getActiveFooterPng(card);
  if (card.showMasterBranding !== false || Boolean(activeFooter)) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      footerH,
      card.socialHandle,
      card.whatsappNumber,
      activeFooter,
      card.websiteUrl,
      card.activeSocialIcons,
      card.showMobileNumber,
      '#020617',
      '#FFFFFF',
      'color',
      card.showWebsite
    );
  }

  // 6. LARGE BOLD HEADLINE DIRECT OVERLAY ON PHOTO (Y = 820 to 1220)
  // Directly on dark gradient overlay, Max 3 Lines, Crisp White with Golden-Yellow Highlight
  const maxHeadlineW = width - 120;
  const headlineAreaCenterY = (height * 0.58 + footerY) / 2 + 10;
  const hasUserHeadline = card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार';

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;

  if (!hasUserHeadline) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Line 1: YOUR (White) HEADLINE (Golden Yellow #FFE600)
    const yourFont = '900 78px "Poppins", sans-serif';
    ctx.font = yourFont;
    const yourW = ctx.measureText('YOUR ').width;
    const headW = ctx.measureText('HEADLINE').width;
    const line1TotalW = yourW + headW;
    const line1StartX = width / 2 - line1TotalW / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('YOUR ', line1StartX, headlineAreaCenterY - 84);

    ctx.fillStyle = '#FFE600';
    ctx.fillText('HEADLINE', line1StartX + yourW, headlineAreaCenterY - 84);

    // Line 2: यहाँ आपकी (White) हेडलाइन (Yellow) आएगी (White)
    ctx.font = '900 62px "Baloo 2", sans-serif';
    const p1W = ctx.measureText('यहाँ आपकी ').width;
    const p2W = ctx.measureText('हेडलाइन ').width;
    const p3W = ctx.measureText('आएगी').width;
    const line2TotalW = p1W + p2W + p3W;
    const line2StartX = width / 2 - line2TotalW / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('यहाँ आपकी ', line2StartX, headlineAreaCenterY + 6);
    ctx.fillStyle = '#FFE600';
    ctx.fillText('हेडलाइन ', line2StartX + p1W, headlineAreaCenterY + 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('आएगी', line2StartX + p1W + p2W, headlineAreaCenterY + 6);

    // Line 3: Subtitle
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D1D5DB';
    ctx.font = '700 34px "Baloo 2", sans-serif';
    ctx.fillText('(अधिकतम 3 लाइन में, आपके टेक्स्ट के अनुसार)', width / 2, headlineAreaCenterY + 84);
  } else {
    const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
    const fontFam = card.headlineFontFamily || 'Baloo 2';
    const highlightColor = card.highlightColor || '#FFE600';

    const layout = computeCanonicalHeadlineLayout({
      headline: rawHeadline,
      highlightWords: card.highlightWords,
      fontFamily: fontFam,
      templateId: 'graphic_003',
      aspectRatio: card.aspectRatio,
      userFontSize: card.headlineFontSize,
      ctx,
    });

    ctx.font = `900 ${layout.fontSize}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.textBaseline = 'middle';

    layout.lines.forEach((line, lineIdx) => {
      const metric = layout.lineMetrics[lineIdx];
      let curX = metric.startX;
      const lineY = metric.y;

      for (let i = 0; i < line.length; i++) {
        const token = line[i];
        const nextToken = line[i + 1];
        const isNextPunctuation = nextToken && /^[\,\.\!\?\:\;।\-]/.test(nextToken.text);
        const spacing = (i < line.length - 1 && !isNextPunctuation) ? ' ' : '';
        ctx.fillStyle = token.isHighlight ? highlightColor : '#FFFFFF';
        ctx.fillText(token.text, curX, lineY);
        curX += ctx.measureText(token.text + spacing).width;
      }
    });
  }
  ctx.restore();

  // Custom Header PNG or Custom Full Frame Overlay PNG
  if (card.showMasterBranding === false) {
    const activeHeader = getActiveHeaderPng(card);
    if (activeHeader) {
      try {
        const headerImg = await loadImage(activeHeader);
        const headerH = Math.min(180, Math.round(width * (headerImg.height / headerImg.width)));
        ctx.drawImage(headerImg, 0, 0, width, headerH);
      } catch (err) {
        console.warn('Failed to draw custom header PNG in graphic_003', err);
      }
    }
  }

  if (card.customFrameOverlayPng && (card.frameDesign === 'custom-png' || card.showMasterBranding === false)) {
    try {
      const frameImg = await loadImage(card.customFrameOverlayPng);
      ctx.drawImage(frameImg, 0, 0, width, height);
    } catch {}
  }

  ctx.restore();
}

// ============================================================================
// GRAPHIC 4 — NEWS GRAPHIC TEMPLATE (graphic_004)
// Aspect Ratio: STRICT 4:5 (1080 x 1350)
// Plan: VIP DESK
// White Canvas with Thin Black Outer Border
// Top-Centered Logo Container flanked by Horizontal Black Accent Lines
// Bold High-Impact Centered Headline (Line 1 Black, Line 2 Bright Red)
// Additional Information / Sub-Headline (Black & Red Combo) + Separator Line
// Lower Photo Section (Single Photo or Dual-Photo Side-by-Side Collage)
// Tilted Distressed Red Rubber Stamp ("गिरफ्तार" / Custom) with 3D Gavel
// Fixed Solid Black Social Footer with Yellow Handles & Date Badge
// ============================================================================
async function drawGraphic004Canvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  // 1. PURE WHITE CANVAS BACKGROUND
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // 2. TOP CENTER LOGO WITH FLANKING ACCENT LINES (Y: ~16 to ~96)
  if (card.showMasterBranding !== false) {
    const logoBoxW = 310;
    const logoBoxH = 78;
    const logoBoxX = (width - logoBoxW) / 2;
    const logoBoxY = 18;
    const logoRadius = 14;
    const lineY = logoBoxY + logoBoxH / 2;

    // Left & Right Horizontal Black Rules
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(24, lineY);
    ctx.lineTo(logoBoxX - 14, lineY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(logoBoxX + logoBoxW + 14, lineY);
    ctx.lineTo(width - 24, lineY);
    ctx.stroke();

    // Centered Logo Container
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.roundRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, logoRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (customLogoImg) {
      const scale = card.logoScale ?? 1.25;
      const maxLogoW = (logoBoxW - 24) * scale;
      const maxLogoH = (logoBoxH - 16) * scale;
      const logoRatio = customLogoImg.width / customLogoImg.height;
      let renderW = maxLogoW;
      let renderH = maxLogoW / logoRatio;
      if (renderH > maxLogoH) {
        renderH = maxLogoH;
        renderW = maxLogoH * logoRatio;
      }
      const renderX = logoBoxX + (logoBoxW - renderW) / 2;
      const renderY = logoBoxY + (logoBoxH - renderH) / 2;
      ctx.drawImage(customLogoImg, renderX, renderY, renderW, renderH);
    } else {
      // Globe / Icon circle on left
      const globeCenterX = logoBoxX + 42;
      const globeCenterY = logoBoxY + logoBoxH / 2;

      const gGrad = ctx.createLinearGradient(globeCenterX - 18, globeCenterY - 18, globeCenterX + 18, globeCenterY + 18);
      gGrad.addColorStop(0, '#2563EB');
      gGrad.addColorStop(0.5, '#0284C7');
      gGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(globeCenterX, globeCenterY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(globeCenterX - 4, globeCenterY - 4, 8, 0, Math.PI * 1.5);
      ctx.fill();

      const logoTextX = logoBoxX + 74;
      ctx.fillStyle = '#DC2626';
      ctx.font = '900 23px "Poppins", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('YOUR LOGO', logoTextX, logoBoxY + 36);

      ctx.fillStyle = '#111827';
      ctx.font = '700 16px "Noto Sans Devanagari", sans-serif';
      ctx.fillText('यहाँ आपका लोगो रहेगा', logoTextX, logoBoxY + 63);
    }
    ctx.restore();
  }

  // 3. MAIN HEADLINE SECTION (Y: 106 to 340)
  // Very Bold, Dominant Centered Typography (Line 1 Black, Line 2 Bright Red #DC2626)
  const hasUserHeadline = card.headline && card.headline.trim().length > 0 && card.headline.trim() !== 'ताज़ा समाचार';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (!hasUserHeadline) {
    // Exact sample reference text:
    // Line 1: पन्ना कलेक्टर को (Black, ~88px)
    // Line 2: गिरफ्तार कर पेश करो! (Red, ~102px)
    ctx.fillStyle = '#000000';
    ctx.font = '900 88px "Baloo 2", sans-serif';
    ctx.fillText('पन्ना कलेक्टर को', width / 2, 168);

    ctx.fillStyle = '#DC2626';
    ctx.font = '900 102px "Baloo 2", sans-serif';
    ctx.fillText('गिरफ्तार कर पेश करो!', width / 2, 272);
  } else {
    const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);
    const fontFam = card.headlineFontFamily || 'Baloo 2';
    const highlightColor = card.highlightColor || '#DC2626';

    const layout = computeCanonicalHeadlineLayout({
      headline: rawHeadline,
      highlightWords: card.highlightWords,
      fontFamily: fontFam,
      templateId: 'graphic_004',
      aspectRatio: card.aspectRatio,
      userFontSize: card.headlineFontSize,
      ctx,
    });

    ctx.font = `900 ${layout.fontSize}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.textBaseline = 'middle';

    layout.lines.forEach((line, lineIdx) => {
      const metric = layout.lineMetrics[lineIdx];
      let curX = metric.startX;
      const lineY = metric.y;

      for (let i = 0; i < line.length; i++) {
        const token = line[i];
        const nextToken = line[i + 1];
        const isNextPunctuation = nextToken && /^[\,\.\!\?\:\;।\-]/.test(nextToken.text);
        const spacing = (i < line.length - 1 && !isNextPunctuation) ? ' ' : '';
        const defaultColor = lineIdx === 0 ? '#000000' : '#DC2626';
        ctx.fillStyle = token.isHighlight ? highlightColor : defaultColor;
        ctx.fillText(token.text, curX, lineY);
        curX += ctx.measureText(token.text + spacing).width;
      }
    });
  }
  ctx.restore();

  // 4. ADDITIONAL INFORMATION / SUB-HEADLINE (Y: 345 to 440)
  // Centered, Max 2 lines: Line 1 Black, Line 2 Red
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const userAddInfo = card.additionalInfo && card.additionalInfo.trim().length > 0 ? card.additionalInfo.trim() : '';

  if (!userAddInfo) {
    // Exact sample reference text:
    // Line 1: एमपी हाईकोर्ट का सख्त आदेश, (Black, 42px)
    // Line 2: प्रशासनिक महकमे में मचा हड़कंप! (Red, 45px)
    ctx.fillStyle = '#000000';
    ctx.font = '900 42px "Baloo 2", sans-serif';
    ctx.fillText('एमपी हाईकोर्ट का सख्त आदेश,', width / 2, 368);

    ctx.fillStyle = '#DC2626';
    ctx.font = '900 45px "Baloo 2", sans-serif';
    ctx.fillText('प्रशासनिक महकमे में मचा हड़कंप!', width / 2, 418);
  } else {
    const parts = userAddInfo.split('\n');
    if (parts.length === 1) {
      ctx.fillStyle = '#000000';
      ctx.font = '900 40px "Baloo 2", sans-serif';
      ctx.fillText(parts[0], width / 2, 392);
    } else {
      ctx.fillStyle = '#000000';
      ctx.font = '900 40px "Baloo 2", sans-serif';
      ctx.fillText(parts[0], width / 2, 370);

      ctx.fillStyle = '#DC2626';
      ctx.font = '900 42px "Baloo 2", sans-serif';
      ctx.fillText(parts[1], width / 2, 416);
    }
  }
  ctx.restore();

  // 5. HORIZONTAL DIVIDER RULE (Y = 448)
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(20, 448);
  ctx.lineTo(width - 20, 448);
  ctx.stroke();

  // 6. PHOTO SECTION (Y: 450 to 1240, Height: 790px)
  // Supports Single Photo OR Dual Photo Collage (Photo 1 + Photo 2 side-by-side)
  const photoY = 452;
  const photoH = 788;
  const photoW = width - 40; // 1040
  const photoX = 20;

  const hasPhoto1 = card.images?.main && card.images.main.trim().length > 0 && card.images.main !== '/assets/placeholder_news_photo.svg';
  const secondPhotoUrl = card.secondaryPhoto || card.images?.second || (card.images as any)?.secondary;
  const hasPhoto2 = secondPhotoUrl && secondPhotoUrl.trim().length > 0;

  if (hasPhoto2 && hasPhoto1) {
    // Dual Photo Collage: Left Photo (50%) + Right Photo (50%) with 6px white separator
    const singleW = (photoW - 6) / 2;
    try {
      const img1 = await loadImage(card.images.main);
      const crop1 = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
      drawImageCover(ctx, img1, photoX, photoY, singleW, photoH, (crop1.x ?? 50) / 100, (crop1.y ?? 50) / 100, crop1.zoom || 1);
    } catch (e) {
      console.warn('Failed to load dual photo 1', e);
    }

    try {
      const img2 = await loadImage(secondPhotoUrl);
      drawImageCover(ctx, img2, photoX + singleW + 6, photoY, singleW, photoH, 0.5, 0.5, 1);
    } catch (e) {
      console.warn('Failed to load dual photo 2', e);
    }

    // White dividing vertical line
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(photoX + singleW, photoY, 6, photoH);
  } else if (hasPhoto1) {
    // Single Full-Width Photo
    try {
      const img = await loadImage(card.images.main);
      const crop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
      drawImageCover(ctx, img, photoX, photoY, photoW, photoH, (crop.x ?? 50) / 100, (crop.y ?? 50) / 100, crop.zoom || 1);
    } catch (e) {
      console.warn('Failed to load main photo for graphic_004', e);
    }
  } else {
    // Dual-Photo Sample / Placeholder Collage
    const singleW = (photoW - 6) / 2;

    // Left Placeholder
    const lGrad = ctx.createLinearGradient(photoX, photoY, photoX + singleW, photoY + photoH);
    lGrad.addColorStop(0, '#334155');
    lGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = lGrad;
    ctx.fillRect(photoX, photoY, singleW, photoH);

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px "Poppins", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PHOTO 1', photoX + singleW / 2, photoY + photoH / 2 - 20);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 18px "Noto Sans Devanagari", sans-serif';
    ctx.fillText('मुख्य संबंधित तस्वीर', photoX + singleW / 2, photoY + photoH / 2 + 18);
    ctx.restore();

    // Right Placeholder
    const rGrad = ctx.createLinearGradient(photoX + singleW + 6, photoY, photoX + photoW, photoY + photoH);
    rGrad.addColorStop(0, '#1E293B');
    rGrad.addColorStop(1, '#020617');
    ctx.fillStyle = rGrad;
    ctx.fillRect(photoX + singleW + 6, photoY, singleW, photoH);

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px "Poppins", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PHOTO 2', photoX + singleW + 6 + singleW / 2, photoY + photoH / 2 - 20);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 18px "Noto Sans Devanagari", sans-serif';
    ctx.fillText('संदर्भ / कार्रवाई तस्वीर', photoX + singleW + 6 + singleW / 2, photoY + photoH / 2 + 18);
    ctx.restore();

    // White dividing vertical line
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(photoX + singleW, photoY, 6, photoH);
  }

  // 7. SPECIAL HIGHLIGHT ELEMENT: TILTED RED RUBBER STAMP WITH 3D GAVEL
  if (card.showGraphic004Stamp !== false) {
    ctx.save();
    const stampText = card.graphic004StampText || 'गिरफ्तार';

    // Position of stamp center
    const stampCenterX = 525;
    const stampCenterY = 1010;
    ctx.translate(stampCenterX, stampCenterY);
    ctx.rotate((-11 * Math.PI) / 180);

    const sW = 460;
    const sH = 144;
    const sRadius = 14;

    // Distressed Outer Red Border Box
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    ctx.fillStyle = '#C90000';
    ctx.beginPath();
    ctx.roundRect(-sW / 2, -sH / 2, sW, sH, sRadius);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // White Inner Frame Line
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-sW / 2 + 8, -sH / 2 + 8, sW - 16, sH - 16, sRadius - 4);
    ctx.stroke();

    // Second Thin White Line (Double stamp effect)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-sW / 2 + 15, -sH / 2 + 15, sW - 30, sH - 30, sRadius - 6);
    ctx.stroke();

    // Stamp Hindi Text in Bold White
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 84px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stampText, 0, 4);

    // Grunge stamp overlay speckles
    ctx.fillStyle = 'rgba(201, 0, 0, 0.35)';
    for (let i = 0; i < 15; i++) {
      const rx = (Math.sin(i * 12.3) * sW) / 2.2;
      const ry = (Math.cos(i * 9.7) * sH) / 2.2;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3D JUDGE'S GAVEL ICON (Right of the stamp, resting on sound block)
    ctx.save();
    const gavelBaseX = 850;
    const gavelBaseY = 1060;

    // Sound Block Base
    const sbGrad = ctx.createLinearGradient(gavelBaseX - 110, gavelBaseY, gavelBaseX + 110, gavelBaseY);
    sbGrad.addColorStop(0, '#261108');
    sbGrad.addColorStop(0.5, '#5C2B14');
    sbGrad.addColorStop(1, '#1A0B05');
    ctx.fillStyle = sbGrad;
    ctx.beginPath();
    ctx.ellipse(gavelBaseX, gavelBaseY + 32, 105, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Sound Block Top Rim Highlight
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(gavelBaseX, gavelBaseY + 22, 90, 26, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Gavel Head & Handle (Tilted)
    ctx.translate(gavelBaseX + 10, gavelBaseY - 30);
    ctx.rotate((18 * Math.PI) / 180);

    // Handle
    const hGrad = ctx.createLinearGradient(-15, -120, 15, -120);
    hGrad.addColorStop(0, '#3E1C0D');
    hGrad.addColorStop(0.5, '#7C3A1D');
    hGrad.addColorStop(1, '#2E150A');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.roundRect(-9, -135, 18, 140, 8);
    ctx.fill();

    // Gavel Head Cylinder
    const headW = 100;
    const headH = 50;
    const ghGrad = ctx.createLinearGradient(-headW / 2, 0, headW / 2, 0);
    ghGrad.addColorStop(0, '#3E1C0D');
    ghGrad.addColorStop(0.35, '#683118');
    ghGrad.addColorStop(0.5, '#EAB308');
    ghGrad.addColorStop(0.65, '#FACC15');
    ghGrad.addColorStop(0.7, '#683118');
    ghGrad.addColorStop(1, '#2E150A');
    ctx.fillStyle = ghGrad;
    ctx.beginPath();
    ctx.roundRect(-headW / 2, -headH / 2, headW, headH, 10);
    ctx.fill();

    // Brass metal ring accent lines
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -headH / 2);
    ctx.lineTo(-6, headH / 2);
    ctx.moveTo(12, -headH / 2);
    ctx.lineTo(12, headH / 2);
    ctx.stroke();

    ctx.restore();
  }

  // 8. FIXED SOLID BLACK FOOTER (Y: 1240 to 1350, Height: 110px)
  const activeFooter = getActiveFooterPng(card);
  if (card.showMasterBranding !== false || Boolean(activeFooter)) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      110,
      card.socialHandle,
      card.whatsappNumber,
      activeFooter,
      card.websiteUrl,
      card.activeSocialIcons,
      card.showMobileNumber,
      '#000000',
      '#FFE600',
      'color',
      card.showWebsite
    );
  }

  // 9. CRISP OUTER BLACK FRAME BORDER (8px)
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, width - 10, height - 10);
  ctx.restore();

  ctx.restore();
}

// Draw Default Jacket Content (Clean White, Pink Location Tag, YOUR LOGO, 3-Line Headline, Gray Footer Bar)
async function drawDefaultJacketContent(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData,
  customLogoImg?: HTMLImageElement
) {
  ctx.save();

  // 1. Fill canvas with crisp pure white
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // 2. If photo is present (not fallback placeholder), draw it in middle area
  if (card.images?.main && card.images.main.trim().length > 0 && card.images.main !== '/assets/placeholder_news_photo.svg') {
    try {
      const img = await loadImage(card.images.main);
      const crop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
      const cropX = (crop.x ?? 50) / 100;
      const cropY = (crop.y ?? 50) / 100;
      const zoom = Math.max(1, crop.zoom || 1);
      drawImageCover(ctx, img, 48, 160, width - 96, Math.round(height * 0.46), cropX, cropY, zoom);
    } catch (e) {
      console.warn('Failed to load image in default jacket', e);
    }
  }

  // 3. Top-Left: Location Pill with Pink/Magenta border
  if (card.showLocation !== false) {
    const locText = card.location || 'खबर की लोकेशन';
    ctx.font = '800 28px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(locText).width;
    const boxX = 48;
    const boxY = 48;
    const boxW = textW + 68;
    const boxH = 54;
    const radius = 10;

    // White rounded box
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, radius);
    ctx.fill();

    // Magenta/Pink border #E11D48
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Magenta Map Pin icon
    const pinX = boxX + 26;
    const pinY = boxY + boxH / 2 - 2;
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.arc(pinX, pinY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pinX - 7, pinY + 1);
    ctx.lineTo(pinX + 7, pinY + 1);
    ctx.lineTo(pinX, pinY + 14);
    ctx.closePath();
    ctx.fill();

    // Location text
    ctx.fillStyle = '#111827';
    ctx.fillText(locText, boxX + 46, boxY + boxH / 2 + 3);
  }

  // 4. Top-Right: YOUR LOGO or Custom Logo (with user logoScale) - only if master branding enabled
  if (card.showMasterBranding !== false) {
    const userScale = Math.max(0.5, Math.min(2.0, card.logoScale ?? 1.25));
    if (customLogoImg) {
      const maxLogoW = 240 * userScale;
      const maxLogoH = 100 * userScale;
      const scale = Math.min(maxLogoW / customLogoImg.width, maxLogoH / customLogoImg.height);
      const drawW = customLogoImg.width * scale;
      const drawH = customLogoImg.height * scale;
      ctx.drawImage(customLogoImg, width - 48 - drawW, 48, drawW, drawH);
    } else {
      // "YOUR LOGO" stacked vertically in bold black
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      const logoFontSize = Math.round(48 * userScale);
      ctx.font = `900 ${logoFontSize}px "Mukta", sans-serif`;
      ctx.letterSpacing = '2px';
      ctx.fillText('YOUR', width - 48, 48 + Math.round(38 * userScale));
      ctx.fillText('LOGO', width - 48, 48 + Math.round(86 * userScale));
      ctx.letterSpacing = '0px';
    }
  }

  // 5. Clean Center-Aligned Footer Bar at the bottom
  const footerBarH = 76;
  const footerY = height - footerBarH;
  if (card.showMasterBranding !== false) {
    await drawThemeFooterBar(
      ctx,
      width,
      height,
      footerBarH,
      card.socialHandle,
      card.whatsappNumber,
      card.customFooterPng,
      card.websiteUrl,
      card.activeSocialIcons as any,
      card.showMobileNumber,
      card.footerBgColor || '#FFFFFF',
      card.footerTextColor,
      card.footerIconStyle || 'color',
      card.showWebsite,
      card.customFooterConfig || (card.customDynamicFrame as any)?.footerConfig
    );
  }

  // 6. Headline: 2-3 lines centered, bold black, positioned cleanly in lower-middle above footer
  const rawHeadline = card.headline || 'आपकी चुनी गयी खबर को यहां\nपर २-३ लाइन में लिखा जाएगा\nटेम्पलेट्स से पसंदीदा फ्रेम चुनें';
  const headlineLines = rawHeadline.split('\n').filter(Boolean);
  
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.max(36, Math.min(54, Math.round((card.headlineFontSize || 33) * 1.35)));
  const headlineFont = card.headlineFontFamily || 'Baloo 2';
  ctx.font = `800 ${fontSize}px "${headlineFont}", "Noto Sans Devanagari", sans-serif`;
  const lineHeight = Math.round(fontSize * 1.38);

  const totalHeadlineH = headlineLines.length * lineHeight;
  const headlineCenterY = footerY - (totalHeadlineH / 2) - 50;
  const startY = headlineCenterY - ((headlineLines.length - 1) * lineHeight) / 2;

  headlineLines.forEach((line, idx) => {
    ctx.fillText(line.trim(), width / 2, startY + idx * lineHeight);
  });

  ctx.restore();
}

// Draw Morning Jacket Content (Headline, Sub-intro, Section Title, Cards, Takeaway, Note & Centered Callout Tag)
async function drawMorningJacketContent(
  ctx: CanvasRenderingContext2D,
  card: NewsCardData,
  width: number,
  height: number,
  footerBarHeight: number,
  headerHeight: number
) {
  ctx.save();

  // =========================================================================
  // SINGLE SUVICHAR / MORNING JACKET (RICH THEMES & EXPANDABLE SIZING)
  // =========================================================================
  // Safe area between header and footer
  const availableTop = headerHeight + 12;
  const availableBottom = height - footerBarHeight - 14;
  const availableH = availableBottom - availableTop;

  // Box width based on card.morningBoxWidth ('standard' = 90%, 'wide' = 94%, 'expanded' = 97%)
  const widthRatio = card.morningBoxWidth === 'expanded' ? 0.97 : (card.morningBoxWidth === 'wide' ? 0.94 : 0.90);
  const boxW = Math.round(width * widthRatio);
  const boxX = Math.round((width - boxW) / 2);

  // Font calculations - Scales headline font size to 1080px canvas (allows larger text up to 94px)
  let hlFontSize = Math.round((card.headlineFontSize || 26) * 2.2);
  hlFontSize = Math.max(38, Math.min(94, hlFontSize));
  const hlLineH = Math.round(hlFontSize * 1.36);

  // Raw headline containing [yellow]...[/yellow] tags
  const rawHeadline = resolveEffectiveHeadline(card.headline, card.formattedHeadline);

  ctx.font = `900 ${hlFontSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
  const tokenLines = getHeadlineLines(
    ctx,
    rawHeadline,
    card.highlightWords || [],
    boxW - 90,
    hlFontSize,
    7 // Allow up to 7 lines comfortably
  );
  const totalHlH = tokenLines.length * hlLineH;

  // Sub-quote text calculations
  const subText = card.morningThoughtQuote || card.morningTakeaway || card.morningSubIntro || '';
  let subFontSize = Math.round((card.morningSubQuoteFontSize || 14) * 1.9);
  subFontSize = Math.max(22, Math.min(42, subFontSize));
  const subLineH = Math.round(subFontSize * 1.36);

  ctx.font = `600 ${subFontSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
  const subLines = subText ? wrapTextIntoLines(ctx, subText, boxW - 100) : [];
  const totalSubH = subLines.length > 0 ? (subLines.length * subLineH + 54) : 0;

  // Natural content height calculation
  const quoteMarkH = card.morningShowQuotes !== false ? 50 : 0;
  const topPadding = 56;
  const bottomPadding = 48;
  const contentTotalH = topPadding + quoteMarkH + totalHlH + totalSubH + bottomPadding;

  // Box Height calculation based on morningBoxHeightMode:
  // 'auto': naturally hugs content based on larger font
  // 'expanded': fills at least 72% of safe height
  // 'fill-safe-area': fills up to 84% of safe height so header/footer don't look empty
  let targetBoxH = contentTotalH;
  if (card.morningBoxHeightMode === 'fill-safe-area') {
    targetBoxH = Math.max(contentTotalH, Math.round(availableH * 0.84));
  } else if (card.morningBoxHeightMode === 'expanded') {
    targetBoxH = Math.max(contentTotalH, Math.round(availableH * 0.72));
  }

  const boxH = Math.min(availableH - 8, Math.max(280, targetBoxH));
  const boxY = Math.round(availableTop + (availableH - boxH) / 2);

  // Extra space distribution for vertical centering
  const extraVertical = Math.max(0, boxH - contentTotalH);
  const verticalShift = Math.round(extraVertical / 2);

  const designStyle = card.morningDesignStyle || 'frosted-obsidian';
  const isCinematic = designStyle === 'cinematic-text';
  const isIvory = designStyle === 'editorial-ivory';
  const isRoyal = designStyle === 'royal-gold';
  const isDivine = designStyle === 'spiritual-divine';
  const isEmerald = designStyle === 'emerald-zen';

  if (!isCinematic) {
    // Render the card box according to theme
    if (isRoyal) {
      // 1. Royal Gold Theme (Velvet Dark Obsidian with Double Gold Border & Ornamental Trim)
      ctx.fillStyle = 'rgba(14, 10, 8, 0.90)';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.fill();

      // Outer gold border
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.stroke();

      // Inner thin gold border
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, boxX + 8, boxY + 8, boxW - 16, boxH - 16, 22);
      ctx.stroke();

      // Soft amber center glow
      const glow = ctx.createRadialGradient(width / 2, boxY + boxH / 2, 20, width / 2, boxY + boxH / 2, 380);
      glow.addColorStop(0, 'rgba(245, 158, 11, 0.15)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.fill();
    } else if (isDivine) {
      // 2. Spiritual Divine Theme (Sacred Deep Saffron Amber with Glowing Aura)
      ctx.fillStyle = 'rgba(28, 12, 4, 0.88)';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();

      // Saffron to Gold border gradient
      const divineGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
      divineGrad.addColorStop(0, '#EA580C');
      divineGrad.addColorStop(0.5, '#F59E0B');
      divineGrad.addColorStop(1, '#EA580C');
      ctx.strokeStyle = divineGrad;
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.stroke();

      const glow = ctx.createRadialGradient(width / 2, boxY + 30, 20, width / 2, boxY + 30, 320);
      glow.addColorStop(0, 'rgba(234, 88, 12, 0.25)');
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();
    } else if (isIvory) {
      // 3. Editorial Ivory Theme (Frosted Ivory White Card with Luxury Gold & Charcoal)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.fill();

      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.stroke();

      // Soft inner hairline
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, boxX + 6, boxY + 6, boxW - 12, boxH - 12, 24);
      ctx.stroke();
    } else if (isEmerald) {
      // 4. Emerald Zen Theme (Deep Forest Jade with Golden Accents)
      ctx.fillStyle = 'rgba(6, 32, 18, 0.88)';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();

      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.stroke();

      const glow = ctx.createRadialGradient(width / 2, boxY + 20, 15, width / 2, boxY + 20, 280);
      glow.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
      glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = glow;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();
    } else {
      // Default: 'frosted-obsidian'
      ctx.fillStyle = 'rgba(0, 0, 0, 0.80)';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.stroke();

      const glow = ctx.createRadialGradient(width / 2, boxY + 10, 10, width / 2, boxY + 10, 300);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
      ctx.fill();
    }
  } else {
    // 'cinematic-text': Full-width dark ambient scrim (no enclosing card box)
    const scrimGrad = ctx.createLinearGradient(0, availableTop, 0, availableBottom);
    scrimGrad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
    scrimGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.72)');
    scrimGrad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(0, availableTop, width, availableH);
  }

  // 2. Top Attached Badge (Golden / Saffron / Jade / Crimson pill)
  const badgeText = card.morningBadgeText || '🌅 आज का विचार';
  ctx.font = '900 24px "Baloo 2", "Noto Sans Devanagari", sans-serif';
  const badgeTextW = ctx.measureText(badgeText).width;
  const badgeW = badgeTextW + 68;
  const badgeH = 54;
  const badgeX = Math.round(width / 2 - badgeW / 2);
  const badgeY = Math.round(boxY - badgeH / 2);

  const bGrad = ctx.createLinearGradient(badgeX, 0, badgeX + badgeW, 0);
  if (isDivine) {
    bGrad.addColorStop(0, '#EA580C');
    bGrad.addColorStop(0.5, '#F59E0B');
    bGrad.addColorStop(1, '#EA580C');
  } else if (isEmerald) {
    bGrad.addColorStop(0, '#047857');
    bGrad.addColorStop(0.5, '#10B981');
    bGrad.addColorStop(1, '#047857');
  } else if (isRoyal) {
    bGrad.addColorStop(0, '#B45309');
    bGrad.addColorStop(0.5, '#F59E0B');
    bGrad.addColorStop(1, '#B45309');
  } else {
    bGrad.addColorStop(0, '#F59E0B');
    bGrad.addColorStop(0.5, '#FACC15');
    bGrad.addColorStop(1, '#F59E0B');
  }
  ctx.fillStyle = bGrad;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 27);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 27);
  ctx.stroke();

  ctx.fillStyle = isEmerald ? '#FFFFFF' : '#0A0A0A';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, width / 2, badgeY + badgeH / 2 + 2);
  ctx.textBaseline = 'top';

  // 3. Quotation Mark
  let innerY = boxY + topPadding + verticalShift;
  if (card.morningShowQuotes !== false) {
    ctx.font = 'bold 54px serif';
    ctx.fillStyle = isIvory ? '#B45309' : (isEmerald ? '#6EE7B7' : '#FACC15');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('“', width / 2, innerY);
    innerY += quoteMarkH;
  }

  // 4. Headline (White & Yellow or Dark Charcoal & Ruby in Ivory)
  const hlColor = card.highlightColor || (isIvory ? '#B45309' : (isEmerald ? '#FACC15' : '#FFE600'));
  drawRenderedHeadlineLines(
    ctx,
    tokenLines,
    hlColor,
    width,
    innerY,
    hlFontSize,
    hlLineH,
    card.morningTextAlignment || 'center',
    boxX + 45,
    isIvory, // isLightBackground
    false    // disableStroke
  );
  innerY += totalHlH;

  // 5. Sub-quote / Takeaway below divider
  if (subLines.length > 0) {
    innerY += 16;

    // Divider
    const divGrad = ctx.createLinearGradient(boxX + 45, 0, boxX + boxW - 45, 0);
    if (isIvory) {
      divGrad.addColorStop(0, 'rgba(180, 83, 9, 0.1)');
      divGrad.addColorStop(0.5, '#D97706');
      divGrad.addColorStop(1, 'rgba(180, 83, 9, 0.1)');
    } else {
      divGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
      divGrad.addColorStop(0.2, 'rgba(255, 255, 255, 0.65)');
      divGrad.addColorStop(0.5, '#FDE047');
      divGrad.addColorStop(0.8, 'rgba(255, 255, 255, 0.65)');
      divGrad.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
    }

    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(boxX + 45, innerY);
    ctx.lineTo(boxX + boxW - 45, innerY);
    ctx.stroke();

    innerY += 24;

    ctx.font = `600 ${subFontSize}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = isIvory ? '#374151' : (isEmerald ? '#D1FAE5' : '#FEF08A');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    subLines.forEach((sLine) => {
      ctx.fillText(sLine, width / 2, innerY);
      innerY += subLineH;
    });
  }

  // NOTE: card.showCallout ("पूरी खबर डिस्क्रिप्शन में") is completely deleted from Morning Jacket per user instruction!

  ctx.restore();
}

// Helper: Draw text line with true newspaper justification (spacing out words flush to margins)
function drawJustifiedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  targetWidth: number,
  isLastLineOfParagraph: boolean = false
) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 1 || isLastLineOfParagraph) {
    // Normal left-aligned for last line of paragraph or single word
    ctx.textAlign = 'left';
    ctx.fillText(trimmed, x, y);
    return;
  }

  // Calculate width of each word
  let totalWordsWidth = 0;
  const wordWidths: number[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = ctx.measureText(words[i]).width;
    wordWidths.push(w);
    totalWordsWidth += w;
  }

  const spaceSlots = words.length - 1;
  const remainingSpace = targetWidth - totalWordsWidth;
  const standardSpaceWidth = ctx.measureText(' ').width;

  // Safeguard: if words are too wide, or if space would stretch absurdly (> 3.2x normal space), fall back to left
  if (remainingSpace <= 0 || (remainingSpace / spaceSlots) > standardSpaceWidth * 3.2) {
    ctx.textAlign = 'left';
    ctx.fillText(trimmed, x, y);
    return;
  }

  const spaceWidth = remainingSpace / spaceSlots;
  let currentX = x;
  ctx.textAlign = 'left';

  for (let i = 0; i < words.length; i++) {
    ctx.fillText(words[i], currentX, y);
    currentX += wordWidths[i] + spaceWidth;
  }
}

// Helper: Wrap story text into lines while remembering which line ends a paragraph
interface WrappedStoryLine {
  text: string;
  isParagraphEnd: boolean;
}

function wrapStoryIntoLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): WrappedStoryLine[] {
  const rawParagraphs = text.split(/\r?\n/).map(p => p.trim()).filter(Boolean);
  const result: WrappedStoryLine[] = [];

  for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx++) {
    const pText = rawParagraphs[pIdx];
    const words = pText.split(/\s+/).filter(Boolean);
    let currentLine = '';

    for (let wIdx = 0; wIdx < words.length; wIdx++) {
      const testLine = currentLine ? `${currentLine} ${words[wIdx]}` : words[wIdx];
      const testW = ctx.measureText(testLine).width;

      if (testW <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine) {
          result.push({ text: currentLine, isParagraphEnd: false });
        }
        currentLine = words[wIdx];
      }
    }

    if (currentLine) {
      result.push({ text: currentLine, isParagraphEnd: true });
    }
  }

  return result;
}

// Helper: Resolve authentic Unicode newspaper font families (Body = 400 Regular, Headline = Bold Kohinoor/Khand/Teko/Serif)
function getCanvasEpaperFont(card: NewsCardData): string {
  if (card.epaperBodyFont) return card.epaperBodyFont;
  switch (card.epaperFontFamily) {
    case 'kohinoor-tiro':
      return '"Tiro Devanagari Hindi", "Noto Serif Devanagari", Georgia, serif';
    case 'kohinoor-noto':
      return '"Noto Sans Devanagari", "Mangal", "Nirmala UI", sans-serif';
    case 'tiro-khand':
      return '"Tiro Devanagari Hindi", "Noto Serif Devanagari", Georgia, serif';
    case 'serif-traditional':
      return '"Aparajita", "Noto Serif Devanagari", "Tiro Devanagari Hindi", serif';
    case 'serif-martel':
      return '"Martel", "Tiro Devanagari Hindi", Georgia, serif';
    case 'sans-modern':
      return '"Mangal", "Noto Sans Devanagari", "Nirmala UI", sans-serif';
    case 'mukta-print':
      return '"Mukta", "Mangal", sans-serif';
    case 'kokila-khand':
      return '"Kokila", "Tiro Devanagari Hindi", serif';
    default:
      return '"Tiro Devanagari Hindi", "Noto Serif Devanagari", Georgia, serif';
  }
}

function getCanvasEpaperHeadlineFont(card: NewsCardData): string {
  if (card.epaperHeadlineFont) return card.epaperHeadlineFont;
  switch (card.epaperFontFamily) {
    case 'kohinoor-tiro':
      return '"Kohinoor Devanagari", "Noto Sans Devanagari", sans-serif';
    case 'kohinoor-noto':
      return '"Khand", "Kohinoor Devanagari", sans-serif';
    case 'tiro-khand':
      return '"Khand", "Tiro Devanagari Hindi", sans-serif';
    case 'serif-traditional':
      return '"Noto Serif Devanagari", "Tiro Devanagari Hindi", Georgia, serif';
    case 'serif-martel':
      return '"Khand", "Martel", Georgia, serif';
    case 'sans-modern':
      return '"Teko", "Khand", "Noto Sans Devanagari", "Mangal", sans-serif';
    case 'mukta-print':
      return '"Khand", "Mukta", sans-serif';
    case 'kokila-khand':
      return '"Khand", "Kohinoor Devanagari", sans-serif';
    default:
      return '"Kohinoor Devanagari", "Khand", sans-serif';
  }
}

function drawEpaperMastheadHeader(ctx: CanvasRenderingContext2D, width: number, card: NewsCardData): void {
  const headerPreset = (card as any).epaperHeaderPreset || 'classic_masthead';
  const hdrH = 112;
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  if (headerPreset === 'bureau_edition') {
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.5, '#172554');
    grad.addColorStop(1, '#0F172A');
  } else if (headerPreset === 'breaking_bulletin') {
    grad.addColorStop(0, '#0A0A0A');
    grad.addColorStop(0.5, '#7F1D1D');
    grad.addColorStop(1, '#0A0A0A');
  } else {
    grad.addColorStop(0, '#991B1B');
    grad.addColorStop(0.5, '#B91C1C');
    grad.addColorStop(1, '#7F1D1D');
  }
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, hdrH);
  ctx.fillStyle = headerPreset === 'breaking_bulletin' ? '#EF4444' : '#FBBF24';
  ctx.fillRect(0, hdrH - 4, width, 4);

  const hlFont = getCanvasEpaperHeadlineFont(card);
  const title = (card.channelNameHi || card.channelNameEn || 'BREAKING NEWS WALA').toUpperCase();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 36px ${hlFont}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 36, 44, width - 72);

  const sub = `${card.epaperCity || 'डिजिटल समाचार'} • ${
    headerPreset === 'bureau_edition'
      ? 'राष्ट्रीय ब्यूरो संस्करण'
      : headerPreset === 'breaking_bulletin'
      ? 'विशेष ब्रेकिंग बुलेटिन'
      : 'WhatsApp ई-पेपर संस्करण'
  }`;
  ctx.fillStyle = '#FDE68A';
  ctx.font = `700 18px ${getCanvasEpaperFont(card)}`;
  ctx.fillText(sub, 36, 82, width - 72);
  ctx.restore();
}

function drawEpaperNewspaperFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  footerBarHeight: number,
  card: NewsCardData
): void {
  const footerPreset = (card as any).epaperFooterPreset || 'newspaper_rni_social';
  const ftrH = Math.max(54, Math.min(72, footerBarHeight || 60));
  const y = height - ftrH;
  ctx.save();
  ctx.fillStyle =
    footerPreset === 'whatsapp_reader_bar'
      ? '#022C22'
      : footerPreset === 'daily_page_footer'
      ? '#0F172A'
      : '#171717';
  ctx.fillRect(0, y, width, ftrH);
  ctx.fillStyle =
    footerPreset === 'whatsapp_reader_bar'
      ? '#34D399'
      : footerPreset === 'daily_page_footer'
      ? '#FBBF24'
      : '#DC2626';
  ctx.fillRect(0, y, width, 4);

  const font = getCanvasEpaperFont(card);
  ctx.font = `800 20px ${font}`;
  ctx.fillStyle = '#FCD34D';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.channelNameHi || card.channelNameEn || 'BREAKING NEWS WALA', 36, y + ftrH / 2 + 2, width * 0.5);

  const rightTxt =
    footerPreset === 'daily_page_footer'
      ? `पृष्ठ 1 • ${card.socialHandle || '@ainewsmaker'}`
      : footerPreset === 'whatsapp_reader_bar'
      ? `WhatsApp रीडर • ${card.socialHandle || '@ainewsmaker'}`
      : card.socialHandle || '@ainewsmaker';
  ctx.font = `700 18px ${font}`;
  ctx.fillStyle = '#D4D4D8';
  ctx.textAlign = 'right';
  ctx.fillText(rightTxt, width - 36, y + ftrH / 2 + 2, width * 0.44);
  ctx.restore();
}

function getCanvasEpaperPaperBg(card: NewsCardData): string {
  if (card.epaperTheme === 'pure-white') return '#FFFFFF';
  return '#FAF8F2';
}

// Helper: Draw Leader / Official Quote Callout Box
function drawEpaperQuoteBox(
  ctx: CanvasRenderingContext2D,
  quoteText: string,
  speakerName: string,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fontFamily: string = '"Baloo 2", sans-serif'
) {
  ctx.fillStyle = '#FEF2F2';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.fill();

  ctx.strokeStyle = '#FECACA';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.stroke();

  // Left red accent bar
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, 6, boxH, [8, 0, 0, 8]);
  ctx.fill();

  // Large quotation mark & header
  ctx.font = `900 24px ${fontFamily}`;
  ctx.fillStyle = '#DC2626';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', boxX + 16, boxY + 8);

  ctx.font = `800 16px ${fontFamily}`;
  ctx.fillStyle = '#991B1B';
  ctx.fillText('बयान / प्रतिक्रिया', boxX + 38, boxY + 12);

  // Quote text wrapped
  ctx.font = `italic 700 16px ${fontFamily}`;
  ctx.fillStyle = '#1F2937';
  const qLines = wrapTextIntoLines(ctx, `"${quoteText}"`, boxW - 32).slice(0, 4);
  let qY = boxY + 36;
  qLines.forEach((line) => {
    ctx.fillText(line, boxX + 16, qY);
    qY += 22;
  });

  // Speaker name
  if (speakerName) {
    ctx.font = `900 15px ${fontFamily}`;
    ctx.fillStyle = '#DC2626';
    ctx.textAlign = 'right';
    ctx.fillText(`— ${speakerName}`, boxX + boxW - 16, boxY + boxH - 22);
  }
}

// Helper: Draw E-Paper Highlights / Key Points Inset Box
function drawEpaperHighlightsBox(
  ctx: CanvasRenderingContext2D,
  card: NewsCardData,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fontFamily: string = '"Baloo 2", sans-serif'
) {
  ctx.fillStyle = '#FFFDF5';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.stroke();

  // Red accent on left border
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, 6, boxH, [8, 0, 0, 8]);
  ctx.fill();

  // Highlights Box Title
  let hlY = boxY + 12;
  ctx.font = `900 19px ${fontFamily}`;
  ctx.fillStyle = '#B91C1C';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`📍 ${card.epaperHighlightsTitle || 'मुख्य बिंदु'}`, boxX + 16, hlY);
  hlY += 28;

  // Hairline separator inside box
  ctx.strokeStyle = '#FEE2E2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + 14, hlY);
  ctx.lineTo(boxX + boxW - 14, hlY);
  ctx.stroke();
  hlY += 10;

  // Highlights Bullets
  const highlights = (card.epaperHighlights && card.epaperHighlights.length > 0)
    ? card.epaperHighlights.slice(0, 4)
    : [
        'प्रशासनिक दल ने मौके पर पहुंचकर की त्वरित कार्रवाई',
        'दोषियों के विरुद्ध सख्त वैधानिक धाराओं में केस दर्ज',
      ];

  const hlBulletSpacing = Math.max(4, Math.min(14, Math.floor((boxH - (hlY - boxY) - highlights.length * 40) / highlights.length)));

  highlights.forEach((hlItem) => {
    ctx.font = `700 18px ${fontFamily}`;
    ctx.fillStyle = '#DC2626';
    ctx.fillText('•', boxX + 16, hlY);

    ctx.font = `600 17px ${fontFamily}`;
    ctx.fillStyle = '#1F2937';
    const bulletLines = wrapTextIntoLines(ctx, hlItem, boxW - 42).slice(0, 2);
    bulletLines.forEach((bLine) => {
      ctx.fillText(bLine, boxX + 28, hlY);
      hlY += 23;
    });
    hlY += hlBulletSpacing;
  });
}

// Helper: Draw E-Paper Advertisement / Space-Filling Box
async function drawEpaperAdBox(
  ctx: CanvasRenderingContext2D,
  ad: any,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fontFamily: string = '"Baloo 2", sans-serif'
) {
  if (boxW <= 20 || boxH <= 20) return;
  ctx.save();

  // If user uploaded a custom graphic / banner
  if (ad?.type === 'image' && ad?.imageUrl) {
    try {
      const adImg = await loadImage(ad.imageUrl);
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
      ctx.fill();

      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
      ctx.stroke();

      const cropX = (ad.crop?.x ?? 50) / 100;
      const cropY = (ad.crop?.y ?? 50) / 100;
      const cropZoom = Math.max(1, ad.crop?.zoom || 1);

      ctx.save();
      drawRoundedRect(ctx, boxX + 2, boxY + 2, boxW - 4, boxH - 4, 4);
      ctx.clip();
      drawImageCover(ctx, adImg, boxX + 2, boxY + 2, boxW - 4, boxH - 4, cropX, cropY, cropZoom);
      ctx.restore();

      // Top right label: "विज्ञापन"
      ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
      drawRoundedRect(ctx, boxX + boxW - 58, boxY + 3, 55, 18, 3);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 11px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('विज्ञापन', boxX + boxW - 30, boxY + 12);

      ctx.restore();
      return;
    } catch (err) {
      console.warn('Epaper ad image load error:', err);
    }
  }

  // Template Ad (Classified, Wishes, Commercial, Notice)
  const isWishes = ad?.templateType === 'wishes';
  const isCommercial = ad?.templateType === 'commercial';
  const isNotice = ad?.templateType === 'notice';

  // Backdrop: warm off-white / light cream / festive tint
  ctx.fillStyle = isWishes ? '#FFFDF0' : isNotice ? '#F8FAFC' : '#FFF9F5';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.fill();

  // Outer border
  ctx.strokeStyle = isNotice ? '#334155' : '#DC2626';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.stroke();

  // Inner dashed decorative border
  ctx.strokeStyle = isNotice ? '#94A3B8' : '#F87171';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  drawRoundedRect(ctx, boxX + 4, boxY + 4, boxW - 8, boxH - 8, 4);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top Badge / Header Pill
  const pillText = isWishes
    ? '💐 हार्दिक शुभकामनाएं'
    : isCommercial
    ? '🏢 व्यावसायिक विज्ञापन'
    : isNotice
    ? '📢 सार्वजनिक सूचना'
    : '📢 स्थान रिक्त है • विज्ञापन';

  ctx.font = '800 13px "Baloo 2", sans-serif';
  const pillW = Math.min(boxW - 20, ctx.measureText(pillText).width + 20);
  const pillH = 22;
  const pillX = boxX + (boxW - pillW) / 2;
  const pillY = boxY + 8;

  ctx.fillStyle = isNotice ? '#1E293B' : '#DC2626';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 4);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2);

  // Main Heading Title
  const rawTitle = ad?.title || (
    isWishes ? 'सफलता एवं उज्ज्वल भविष्य की अनंत बधाई' :
    isCommercial ? 'व्यावसायिक प्रचार-प्रसार हेतु संपर्क करें' :
    isNotice ? 'सर्वसाधारण को सूचित किया जाता है' :
    'स्थान रिक्त है — विज्ञापन हेतु संपर्क करें'
  );

  let contentY = pillY + pillH + 10;
  const titleFontSize = boxH > 160 ? 17 : 14;
  ctx.font = `900 ${titleFontSize}px ${fontFamily}`;
  ctx.fillStyle = isNotice ? '#0F172A' : '#7F1D1D';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const titleLines = wrapTextIntoLines(ctx, rawTitle, boxW - 24).slice(0, 2);
  titleLines.forEach((tLine) => {
    ctx.fillText(tLine, boxX + boxW / 2, contentY);
    contentY += titleFontSize + 4;
  });

  // Subtitle / message (if vertical space allows)
  if (boxH > 110 && ad?.subtitle) {
    ctx.font = `600 13px ${fontFamily}`;
    ctx.fillStyle = '#4B5563';
    const subLines = wrapTextIntoLines(ctx, ad.subtitle, boxW - 28).slice(0, 2);
    subLines.forEach((sLine) => {
      ctx.fillText(sLine, boxX + boxW / 2, contentY);
      contentY += 17;
    });
  }

  // Contact Phone Badge (prominent)
  const phoneText = ad?.phone ? `📞 संपर्क: ${ad.phone}` : '📞 संपर्क: 96698-02408';
  if (boxH >= 100) {
    const phoneY = Math.min(boxY + boxH - 32, contentY + 6);
    ctx.font = '800 14px "Baloo 2", sans-serif';
    const phonePillW = Math.min(boxW - 24, ctx.measureText(phoneText).width + 16);
    const phonePillH = 24;
    const phoneX = boxX + (boxW - phonePillW) / 2;

    ctx.fillStyle = isNotice ? '#F1F5F9' : '#FEF2F2';
    drawRoundedRect(ctx, phoneX, phoneY, phonePillW, phonePillH, 4);
    ctx.fill();
    ctx.strokeStyle = isNotice ? '#CBD5E1' : '#FCA5A5';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, phoneX, phoneY, phonePillW, phonePillH, 4);
    ctx.stroke();

    ctx.fillStyle = isNotice ? '#1E293B' : '#DC2626';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(phoneText, phoneX + phonePillW / 2, phoneY + phonePillH / 2);
  }

  // Bottom Sponsor / Courtesy Line
  if (boxH > 160 && ad?.sponsorName) {
    ctx.font = `700 12px ${fontFamily}`;
    ctx.fillStyle = '#6B7280';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(ad.sponsorName, boxX + boxW / 2, boxY + boxH - 8);
  }

  ctx.restore();
}

// Helper: Draw E-Paper Secondary News / Sidebar Story Box
function drawEpaperSecondaryStoryBox(
  ctx: CanvasRenderingContext2D,
  card: NewsCardData,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fontFamily: string = '"Baloo 2", sans-serif'
) {
  if (boxW <= 20 || boxH <= 40) return;
  ctx.save();

  // Background
  ctx.fillStyle = '#F9FAFB';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.fill();

  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.stroke();

  // Left solid accent border (Navy blue)
  ctx.fillStyle = '#1E40AF';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, 5, boxH, [6, 0, 0, 6]);
  ctx.fill();

  // Header Title
  const title = card.epaperSecondaryStoryTitle || 'संबंधित खबर / अन्य जानकारी';
  ctx.font = `900 18px ${fontFamily}`;
  ctx.fillStyle = '#1E3A8A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`📰 ${title}`, boxX + 14, boxY + 10);

  // Hairline divider
  ctx.strokeStyle = '#DBEAFE';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + 12, boxY + 34);
  ctx.lineTo(boxX + boxW - 12, boxY + 34);
  ctx.stroke();

  // Story Body Lines
  const bodyText = card.epaperSecondaryStoryBody || '';
  if (bodyText) {
    const fontSize = 16;
    const lineH = Math.round(fontSize * 1.38);
    ctx.font = `600 ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = '#1F2937';
    const lines = wrapTextIntoLines(ctx, bodyText, boxW - 24);
    const maxLines = Math.floor((boxH - 44) / lineH);
    let curLineY = boxY + 42;
    lines.slice(0, maxLines).forEach((line) => {
      ctx.fillText(line, boxX + 14, curLineY);
      curLineY += lineH;
    });
  }

  ctx.restore();
}

// Helper: Wrap story into lines with authentic Devanagari drop cap
interface DropCapColData {
  lines: { text: string; xOffset: number; width: number; isParagraphEnd: boolean }[];
  dropChar: string | null;
  dropCapW: number;
  dropCapFontSize: number;
}

function wrapStoryIntoDropCapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  colW: number,
  epaperFont: string,
  bodyFontSize: number,
  bodyLineH: number,
  hasDropCap: boolean
): DropCapColData {
  const trimmed = text.trim();
  if (!trimmed) {
    return { lines: [], dropChar: null, dropCapW: 0, dropCapFontSize: 0 };
  }

  if (!hasDropCap) {
    ctx.font = `400 ${bodyFontSize}px ${epaperFont}`;
    const raw = wrapStoryIntoLines(ctx, trimmed, colW);
    return {
      lines: raw.map((r) => ({ text: r.text, xOffset: 0, width: colW, isParagraphEnd: r.isParagraphEnd })),
      dropChar: null,
      dropCapW: 0,
      dropCapFontSize: 0,
    };
  }

  // Authentic Devanagari Newspaper Drop Cap (Grapheme-safe so matras like सि, को never split)
  let dropChar = '';
  try {
    const Seg = (Intl as any)?.Segmenter;
    if (Seg) {
      const segs = Array.from(new Seg('hi', { granularity: 'grapheme' }).segment(trimmed)) as Array<{ segment: string }>;
      dropChar = segs[0]?.segment || '';
    }
  } catch {}
  if (!dropChar) {
    const firstClusterMatch = trimmed.match(/^[\u0900-\u097F][\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0901-\u0903\u093C]*(?:\u094D[\u0900-\u097F][\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0901-\u0903\u093C]*)?|^\S/);
    dropChar = firstClusterMatch ? firstClusterMatch[0] : trimmed.charAt(0);
  }
  const remainingText = trimmed.slice(dropChar.length).trimStart();

  const dropCapFontSize = Math.round(bodyLineH * 2.15);
  ctx.save();
  ctx.font = `900 ${dropCapFontSize}px ${epaperFont}`;
  const dropCapW = Math.round(ctx.measureText(dropChar).width + 10);
  ctx.restore();

  ctx.font = `400 ${bodyFontSize}px ${epaperFont}`;

  const rawParagraphs = remainingText.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
  const lines: { text: string; xOffset: number; width: number; isParagraphEnd: boolean }[] = [];

  let lineCount = 0;
  for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx++) {
    const pText = rawParagraphs[pIdx];
    const words = pText.split(/\s+/).filter(Boolean);
    let currentLine = '';

    for (let wIdx = 0; wIdx < words.length; wIdx++) {
      const lineW = lineCount < 2 ? colW - dropCapW : colW;
      const testLine = currentLine ? `${currentLine} ${words[wIdx]}` : words[wIdx];
      const testW = ctx.measureText(testLine).width;

      if (testW <= lineW) {
        currentLine = testLine;
      } else {
        if (currentLine) {
          const xOff = lineCount < 2 ? dropCapW : 0;
          lines.push({ text: currentLine, xOffset: xOff, width: lineW, isParagraphEnd: false });
          lineCount++;
        }
        currentLine = words[wIdx];
      }
    }

    if (currentLine) {
      const lineW = lineCount < 2 ? colW - dropCapW : colW;
      const xOff = lineCount < 2 ? dropCapW : 0;
      lines.push({ text: currentLine, xOffset: xOff, width: lineW, isParagraphEnd: true });
      lineCount++;
    }
  }

  return { lines, dropChar, dropCapW, dropCapFontSize };
}

function renderStoryDropCapColumn(
  ctx: CanvasRenderingContext2D,
  colData: DropCapColData,
  startX: number,
  startY: number,
  colW: number,
  bodyFontSize: number,
  bodyLineH: number,
  epaperFont: string,
  startLineIdx: number,
  maxLinesToRender: number
): number {
  if (colData.dropChar && startLineIdx === 0) {
    ctx.save();
    ctx.font = `900 ${colData.dropCapFontSize}px ${epaperFont}`;
    ctx.fillStyle = '#DC2626';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(colData.dropChar, startX, startY - 2);
    ctx.restore();
  }

  ctx.font = `400 ${bodyFontSize}px ${epaperFont}`;
  ctx.fillStyle = '#171717';
  ctx.textBaseline = 'top';

  const linesSlice = colData.lines.slice(startLineIdx, startLineIdx + maxLinesToRender);
  let curLineY = startY;
  linesSlice.forEach((line) => {
    drawJustifiedLine(ctx, line.text, startX + line.xOffset, curLineY, line.width, line.isParagraphEnd);
    curLineY += bodyLineH;
  });

  return linesSlice.length;
}

// Draw E-Paper Newspaper Jacket Content (Masthead kicker, Bold headline, Sub-headline, Byline with Promo CTA, 0-3 Photos, Space-filling 2-Column Story & Highlights Box)
async function drawEPaperJacketContent(
  ctx: CanvasRenderingContext2D,
  card: NewsCardData,
  width: number,
  height: number,
  footerBarHeight: number,
  headerHeight: number
) {
  ctx.save();

  const epaperFont = getCanvasEpaperFont(card);
  const epaperHeadlineFont = getCanvasEpaperHeadlineFont(card);
  const paperBg = getCanvasEpaperPaperBg(card);

  // Background is pure crisp white (or authentic newsprint / subtle cream)
  ctx.fillStyle = paperBg;
  ctx.fillRect(0, 0, width, height);

  // Margins and layout - 50px safe margins so side swooshes/curves never crop text
  const marginX = 50;
  const contentW = width - marginX * 2;
  const startX = marginX;
  // Header clearance: 30px breathing room below header graphic to prevent top curve collision
  let curY = headerHeight + 30;

  // 1. Top Newspaper Kicker Bar (with customizable ribbon style, color & font)
  const kickerText = card.epaperKicker || 'विशेष रिपोर्ट';
  const ribbonFont =
    card.epaperRibbonFont === 'serif'
      ? "'Noto Serif Devanagari', Georgia, serif"
      : card.epaperRibbonFont === 'sans'
      ? "'Noto Sans Devanagari', sans-serif"
      : card.epaperRibbonFont === 'baloo'
      ? "'Baloo 2', 'Noto Sans Devanagari', sans-serif"
      : epaperFont;
  const ribbonStyle = card.epaperRibbonStyle || 'solid';
  const ribbonBg = card.epaperRibbonColor || '#DC2626';
  const ribbonFg = card.epaperRibbonTextColor || '#FFFFFF';
  ctx.font = `900 18px ${ribbonFont}`;
  const kickerBadgeW = ctx.measureText(kickerText).width + 26;
  const ribbonRadius = ribbonStyle === 'pill' ? 14 : ribbonStyle === 'sharp' ? 0 : 4;

  if (ribbonStyle === 'outline') {
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, startX, curY, kickerBadgeW, 28, ribbonRadius);
    ctx.fill();
    ctx.strokeStyle = ribbonBg;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, startX, curY, kickerBadgeW, 28, ribbonRadius);
    ctx.stroke();
    ctx.fillStyle = card.epaperRibbonTextColor || ribbonBg;
  } else {
    if (ribbonStyle === 'gradient') {
      const grad = ctx.createLinearGradient(startX, curY, startX + kickerBadgeW, curY);
      grad.addColorStop(0, ribbonBg);
      grad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = ribbonBg;
    }
    drawRoundedRect(ctx, startX, curY, kickerBadgeW, 28, ribbonRadius);
    ctx.fill();
    ctx.fillStyle = ribbonFg;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // Visual vertical center for Devanagari shirorekha inside 28px badge
  ctx.fillText(kickerText, startX + 13, curY + 15.5);

  // Sub-kicker + RNI text
  ctx.fillStyle = '#4B5563';
  ctx.font = `700 17px ${epaperFont}`;
  const rniPart = card.epaperShowRni !== false && card.epaperRniNumber ? ` • ${card.epaperRniNumber}` : '';
  ctx.fillText(`• ई-पेपर विशेष संस्करण${rniPart}`, startX + kickerBadgeW + 10, curY + 15.5);

  // Right date text (Single Date, respects showDate toggle, safe maxWidth so never clipped)
  if (card.showDate !== false) {
    const dateText = card.dateStr || getFormattedHindiDate();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B5563';
    ctx.font = `700 16px ${epaperFont}`;
    ctx.fillText(dateText, startX + contentW, curY + 15.5, 250);
  }

  curY += 34;

  // Hairline divider below kicker
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(startX, curY);
  ctx.lineTo(startX + contentW, curY);
  ctx.stroke();

  curY += 12; // Breathing room below hairline so top vowel signs are never clipped

  // 1b. Optional Newspaper Suvichar Strip (synced with EPaperLiveCanvas)
  if ((card as any).epaperShowSuvichar && card.epaperSuvichar) {
    ctx.fillStyle = '#FEF3C7';
    drawRoundedRect(ctx, startX, curY, contentW, 28, 4);
    ctx.fill();
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, startX, curY, contentW, 28, 4);
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.font = `800 15px ${epaperFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.epaperSuvichar, startX + contentW / 2, curY + 14);
    curY += 36;
  }

  // 2. Main Newspaper Headline (Bold 700/800 Newspaper Display Font, generous line-height for Hindi ascenders)
  const rawHl = card.epaperHeadline || card.headline || '';
  const userHlSize = card.headlineFontSize || 26;
  const hlFontSize = Math.max(28, Math.min(42, Math.round(userHlSize * 1.28)));
  const hlLineH = Math.round(hlFontSize * 1.32);
  ctx.font = `700 ${hlFontSize}px ${epaperHeadlineFont}`;
  ctx.fillStyle = '#0A0A0A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const headlineLines = wrapTextIntoLines(ctx, rawHl, contentW).slice(0, 2);
  headlineLines.forEach((line) => {
    ctx.fillText(line, startX, curY);
    curY += hlLineH;
  });

  curY += 4;

  // 3. Sub-headline (SemiBold 600 per Newspaper Core Rule)
  if (card.epaperSubHeadline) {
    const subSize = Math.max(16, Math.min(34, Math.round((card.epaperSubHeadlineFontSize || 20) * 1.1)));
    const epaperSubFont = card.epaperSubHeadlineFont || epaperHeadlineFont;
    ctx.font = `600 ${subSize}px ${epaperSubFont}`;
    ctx.fillStyle = '#374151';
    const subLines = wrapTextIntoLines(ctx, card.epaperSubHeadline, contentW).slice(0, 2);
    subLines.forEach((sLine) => {
      ctx.fillText(sLine, startX, curY);
      curY += Math.round(subSize * 1.35);
    });
    curY += 4;
  }

  // 4. Byline Bar: Left Reporter Name, Right Promotional Line
  curY += 6;
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(startX, curY);
  ctx.lineTo(startX + contentW, curY);
  ctx.stroke();

  curY += 8;
  ctx.font = `800 20px ${epaperFont}`;
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const reporterByline = card.epaperByline || 'विशेष संवाददाता';
  ctx.fillText(`✍️  ${reporterByline}`, startX, curY + 12);

  // Right Side: Promotional Tagline / Call to Action
  const promoText = card.epaperPromoTagline || '📢 अब आप भी भेजें अपनी खबर हम तक: 96698-02408';
  ctx.textAlign = 'right';
  ctx.font = `700 17px ${epaperFont}`;
  ctx.fillStyle = '#DC2626';
  ctx.fillText(promoText, startX + contentW, curY + 12);

  curY += 24;
  ctx.beginPath();
  ctx.moveTo(startX, curY);
  ctx.lineTo(startX + contentW, curY);
  ctx.stroke();

  curY += 14;

  // 5. Layout Configuration & Space Filling Math
  const bottomLimit = height - footerBarHeight - 14;
  const bodyAreaTop = curY;
  const bodyAreaBottom = bottomLimit;
  const bodyAreaH = bodyAreaBottom - bodyAreaTop;
  const bodyAreaW = contentW;
  const availableRemainingH = bottomLimit - curY;

  // Active photo layout
  const photoLayout = card.epaperPhotoLayout || (
    card.epaperPhotoCount === 0 ? '0_none' :
    card.epaperPhotoCount === 2 ? '2_side' :
    card.epaperPhotoCount === 3 ? '3_split' :
    '1_top'
  );

  // Retrieve user crop/pan/zoom settings for all photos
  const mainCrop = card.imagePositions?.main || { x: 50, y: 50, zoom: 1 };
  const secondCrop = card.imagePositions?.second || { x: 50, y: 50, zoom: 1 };
  const thirdCrop = card.imagePositions?.third || { x: 50, y: 50, zoom: 1 };

  const mCropX = (mainCrop.x ?? 50) / 100;
  const mCropY = (mainCrop.y ?? 50) / 100;
  const mZoom = Math.max(1, mainCrop.zoom || 1);

  const sCropX = (secondCrop.x ?? 50) / 100;
  const sCropY = (secondCrop.y ?? 50) / 100;
  const sZoom = Math.max(1, secondCrop.zoom || 1);

  const tCropX = (thirdCrop.x ?? 50) / 100;
  const tCropY = (thirdCrop.y ?? 50) / 100;
  const tZoom = Math.max(1, thirdCrop.zoom || 1);

  // Base Photo Section Height synced proportionally with Live Preview
  const isStoryTall = height >= 1800;
  let basePhotoH = isStoryTall
    ? Math.min(420, Math.max(240, Math.round(availableRemainingH * 0.28)))
    : Math.min(230, Math.max(175, Math.round(availableRemainingH * 0.28)));
  if (card.epaperPhotoHeightMode === 'compact') {
    basePhotoH = isStoryTall ? 220 : 160;
  } else if (card.epaperPhotoHeightMode === 'tall') {
    basePhotoH = isStoryTall ? 400 : 275;
  } else if (card.epaperPhotoHeightMode === 'extra-tall') {
    basePhotoH = isStoryTall ? 470 : 320;
  }

  // 6. Top Photos Rendering (for 1_top, 2_side, 3_split, 1_top_2_bottom)
  if (photoLayout === '1_top' && card.images.main) {
    try {
      const img1 = await loadImage(card.images.main);
      const captionH = card.epaperPhotoCaption ? 26 : 0;
      const imgH = basePhotoH - captionH;

      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, startX, curY, contentW, basePhotoH, 8);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, startX, curY, contentW, basePhotoH, 8);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, startX + 4, curY + 4, contentW - 8, imgH - 4, 6);
      ctx.clip();
      drawImageCover(ctx, img1, startX + 4, curY + 4, contentW - 8, imgH - 4, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = 'italic 600 17px "Baloo 2", sans-serif';
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption}`, startX + 12, curY + imgH + captionH / 2);
      }

      curY += basePhotoH + 14;
    } catch (err) {
      console.warn('Epaper image 1 load error:', err);
    }
  } else if (photoLayout === '2_side' && card.images.main) {
    try {
      const gap = 12;
      const colW = (contentW - gap) / 2;
      const captionH = (card.epaperPhotoCaption || card.epaperPhotoCaption2) ? 26 : 0;
      const imgH = basePhotoH - captionH;

      const [img1, img2] = await Promise.all([
        loadImage(card.images.main),
        loadImage(card.images.second || card.images.main),
      ]);

      // Photo 1
      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, startX, curY, colW, basePhotoH, 8);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, startX, curY, colW, basePhotoH, 8);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, startX + 4, curY + 4, colW - 8, imgH - 4, 6);
      ctx.clip();
      drawImageCover(ctx, img1, startX + 4, curY + 4, colW - 8, imgH - 4, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = 'italic 600 16px "Baloo 2", sans-serif';
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`������ ${card.epaperPhotoCaption}`, startX + 8, curY + imgH + captionH / 2);
      }

      // Photo 2
      const col2X = startX + colW + gap;
      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, col2X, curY, colW, basePhotoH, 8);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, col2X, curY, colW, basePhotoH, 8);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, col2X + 4, curY + 4, colW - 8, imgH - 4, 6);
      ctx.clip();
      drawImageCover(ctx, img2, col2X + 4, curY + 4, colW - 8, imgH - 4, sCropX, sCropY, sZoom);
      ctx.restore();

      if (card.epaperPhotoCaption2) {
        ctx.font = 'italic 600 16px "Baloo 2", sans-serif';
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption2}`, col2X + 8, curY + imgH + captionH / 2);
      }

      curY += basePhotoH + 14;
    } catch (err) {
      console.warn('Epaper image 2 load error:', err);
    }
  } else if (photoLayout === '3_split' && card.images.main) {
    try {
      const gap = 12;
      const leftColW = Math.round(contentW * 0.58);
      const rightColW = contentW - leftColW - gap;
      const [img1, img2, img3] = await Promise.all([
        loadImage(card.images.main),
        loadImage(card.images.second || card.images.main),
        loadImage(card.images.third || card.images.main),
      ]);

      // Left Photo
      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, startX, curY, leftColW, basePhotoH, 8);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, startX, curY, leftColW, basePhotoH, 8);
      ctx.stroke();

      const leftCaptionH = card.epaperPhotoCaption ? 26 : 0;
      ctx.save();
      drawRoundedRect(ctx, startX + 4, curY + 4, leftColW - 8, basePhotoH - leftCaptionH - 4, 6);
      ctx.clip();
      drawImageCover(ctx, img1, startX + 4, curY + 4, leftColW - 8, basePhotoH - leftCaptionH - 4, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = 'italic 600 16px "Baloo 2", sans-serif';
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption}`, startX + 8, curY + basePhotoH - leftCaptionH / 2);
      }

      // Right 2 small stacked photos
      const rightColX = startX + leftColW + gap;
      const smallH = (basePhotoH - gap) / 2;

      // Small 1
      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, rightColX, curY, rightColW, smallH, 6);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, rightColX, curY, rightColW, smallH, 6);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, rightColX + 3, curY + 3, rightColW - 6, smallH - 6, 4);
      ctx.clip();
      drawImageCover(ctx, img2, rightColX + 3, curY + 3, rightColW - 6, smallH - 6, sCropX, sCropY, sZoom);
      ctx.restore();

      // Small 2
      const small2Y = curY + smallH + gap;
      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, rightColX, small2Y, rightColW, smallH, 6);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, rightColX, small2Y, rightColW, smallH, 6);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, rightColX + 3, small2Y + 3, rightColW - 6, smallH - 6, 4);
      ctx.clip();
      drawImageCover(ctx, img3, rightColX + 3, small2Y + 3, rightColW - 6, smallH - 6, tCropX, tCropY, tZoom);
      ctx.restore();

      curY += basePhotoH + 14;
    } catch (err) {
      console.warn('Epaper image 3 load error:', err);
    }
  } else if (photoLayout === '1_top_2_bottom' && card.images.main) {
    try {
      const topH = Math.round(basePhotoH * 0.60);
      const img1 = await loadImage(card.images.main);
      const captionH = card.epaperPhotoCaption ? 24 : 0;
      const imgH = topH - captionH;

      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, startX, curY, contentW, topH, 8);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, startX, curY, contentW, topH, 8);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, startX + 4, curY + 4, contentW - 8, imgH - 4, 6);
      ctx.clip();
      drawImageCover(ctx, img1, startX + 4, curY + 4, contentW - 8, imgH - 4, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = 'italic 600 16px "Baloo 2", sans-serif';
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption}`, startX + 12, curY + imgH + captionH / 2);
      }

      curY += topH + 14;
    } catch (err) {
      console.warn('Epaper top image load error:', err);
    }
  }

  // 7. Column Layout: Story Body & Highlights (Handling 1_below_highlights, 1_thumb_left, 2_column_bottom, etc.)
  const articleGap = 16;
  const articleLeftW = Math.round(contentW * 0.58);
  const articleRightW = contentW - articleLeftW - articleGap;
  const boxX = startX + articleLeftW + articleGap;
  const boxW = articleRightW;

  const hasBottomStrip = card.epaperAd?.showAd && card.epaperAd.placement === 'bottom_strip';
  const bottomStripH = hasBottomStrip
    ? Math.min(150, Math.max(75, Math.round(contentW * 0.13 * (card.epaperAd?.height ? card.epaperAd.height / 25 : 1))))
    : 0;
  const bottomStripGap = hasBottomStrip ? 12 : 0;

  const hasBottomInlinePhotos = photoLayout === '1_top_2_bottom' || photoLayout === '2_column_bottom';
  const inlinePhotoH = hasBottomInlinePhotos ? 140 : 0;
  const inlinePhotoGap = hasBottomInlinePhotos ? 12 : 0;

  const bottomPhotoY = bottomLimit - (hasBottomStrip ? (bottomStripH + bottomStripGap) : 0) - inlinePhotoH;
  const reservedBottomH = (hasBottomStrip ? (bottomStripH + bottomStripGap) : 0) +
                          (hasBottomInlinePhotos ? (inlinePhotoH + inlinePhotoGap) : 0);
  const textSectionBottomLimit = bottomLimit - reservedBottomH;

  // Typography for Body Text: scaled proportionally to 1080px canvas so Autofill & Download match Preview 100%
  const rawBodySz = card.epaperFontSize || 18;
  const bodyFontSize = Math.max(20, Math.min(34, Math.round(rawBodySz * 1.38)));
  const bodyLineH = Math.round(bodyFontSize * 1.50);
  const hasDropCap = card.epaperDropCap !== false;
  ctx.font = `400 ${bodyFontSize}px ${epaperFont}`;
  ctx.fillStyle = '#171717';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const fullArticleText = (card.epaperArticleBody || '').trim() ||
    'जिले में प्रशासन और पुलिस की संयुक्त टीम ने बड़ी कार्रवाई करते हुए स्थिति को नियंत्रित किया। ग्रामीणों की शिकायतों के आधार पर वरिष्ठ अधिकारियों ने संयुक्त दल गठित कर मौके पर पहुंचकर जांच की और आवश्यक दिशा-निर्देश दिए।';

  // Branch A: Layout '1_thumb_left' (Small thumbnail in left column, story flows under it)
  if (photoLayout === '1_thumb_left' && card.images.main) {
    const thumbH = 170;
    try {
      const img1 = await loadImage(card.images.main);
      const capH = card.epaperPhotoCaption ? 24 : 0;
      const actualImgH = thumbH - capH;

      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, startX, curY, articleLeftW, thumbH, 6);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, startX, curY, articleLeftW, thumbH, 6);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, startX + 3, curY + 3, articleLeftW - 6, actualImgH - 3, 4);
      ctx.clip();
      drawImageCover(ctx, img1, startX + 3, curY + 3, articleLeftW - 6, actualImgH - 3, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = `italic 600 15px ${epaperFont}`;
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption}`, startX + 8, curY + actualImgH + capH / 2);
      }
    } catch (err) {
      console.warn('Thumb left load error:', err);
    }

    // Story flows below the thumbnail down to textSectionBottomLimit with true newspaper justification
    const storyStartY = curY + thumbH + 12;
    const storyAvailableH = textSectionBottomLimit - storyStartY;
    const maxStoryLines = Math.max(6, Math.floor(storyAvailableH / bodyLineH));

    const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, articleLeftW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);
    renderStoryDropCapColumn(ctx, colData, startX, storyStartY, articleLeftW, bodyFontSize, bodyLineH, epaperFont, 0, maxStoryLines);

    // Right Column: Highlights Box OR Highlights on top + Ad Box on bottom
    const showRightAd = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
    if (showRightAd) {
      const fullRightH = textSectionBottomLimit - curY;
      const hlBoxH = Math.min(230, Math.max(140, Math.round(fullRightH * 0.44)));
      drawEpaperHighlightsBox(ctx, card, boxX, curY, boxW, hlBoxH, epaperFont);

      const adY = curY + hlBoxH + 12;
      const adH = textSectionBottomLimit - adY;
      await drawEpaperAdBox(ctx, card.epaperAd!, boxX, adY, boxW, adH, epaperFont);
    } else {
      const boxH = textSectionBottomLimit - curY;
      drawEpaperHighlightsBox(ctx, card, boxX, curY, boxW, boxH, epaperFont);
    }
  }
  // Branch B: Layout '1_below_highlights' (Full story in left column; Right column has Highlights + Photo 1)
  else if (photoLayout === '1_below_highlights' && card.images.main) {
    const fullColH = textSectionBottomLimit - curY;
    const maxStoryLines = Math.max(10, Math.floor(fullColH / bodyLineH));

    const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, articleLeftW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);
    renderStoryDropCapColumn(ctx, colData, startX, curY, articleLeftW, bodyFontSize, bodyLineH, epaperFont, 0, maxStoryLines);

    // Right Column: Upper section = Highlights Box (60%), Lower section = Photo 1 (compact, synced with Preview)
    const rightBoxH = Math.min(340, Math.max(210, Math.round(fullColH * 0.56)));
    drawEpaperHighlightsBox(ctx, card, boxX, curY, boxW, rightBoxH, epaperFont);

    const rightPhotoY = curY + rightBoxH + 10;
    const rightPhotoH = Math.min(200, Math.max(130, textSectionBottomLimit - rightPhotoY));

    try {
      const img1 = await loadImage(card.images.main);
      const capH = card.epaperPhotoCaption ? 24 : 0;
      const actualImgH = rightPhotoH - capH;

      ctx.fillStyle = '#F3F4F6';
      drawRoundedRect(ctx, boxX, rightPhotoY, boxW, rightPhotoH, 6);
      ctx.fill();
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, boxX, rightPhotoY, boxW, rightPhotoH, 6);
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, boxX + 3, rightPhotoY + 3, boxW - 6, actualImgH - 3, 4);
      ctx.clip();
      drawImageCover(ctx, img1, boxX + 3, rightPhotoY + 3, boxW - 6, actualImgH - 3, mCropX, mCropY, mZoom);
      ctx.restore();

      if (card.epaperPhotoCaption) {
        ctx.font = `italic 600 15px ${epaperFont}`;
        ctx.fillStyle = '#4B5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`फोटो: ${card.epaperPhotoCaption}`, boxX + 8, rightPhotoY + actualImgH + capH / 2);
      }
    } catch (err) {
      console.warn('Right photo load error:', err);
    }
  }
  // Branch C: 2-Column Story / Highlights / Quote Callout Options
  else {
    const remainingTextH = textSectionBottomLimit - curY;
    const storyLayoutMode = card.epaperStoryLayout || '2_equal_cols';

      // Option C1: 2 Equal Columns (Continuous story flowing directly below both photos, 100% Justified)
    if (storyLayoutMode === '2_equal_cols') {
      const colGap = 24;
      const colW = Math.floor((contentW - colGap) / 2);
      const col1X = startX;
      const col2X = startX + colW + colGap;

      const showCol2Ad = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
      const adH = showCol2Ad ? Math.min(180, Math.max(90, Math.round(remainingTextH * 0.32))) : 0;
      const col2StoryH = showCol2Ad ? (remainingTextH - adH - 12) : remainingTextH;

      const maxLinesCol1 = Math.max(6, Math.floor(remainingTextH / bodyLineH));
      const maxLinesCol2 = Math.max(3, Math.floor(col2StoryH / bodyLineH));
      const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, colW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);

      // Distribute lines between the two columns
      let col1Count = Math.min(maxLinesCol1, Math.ceil(colData.lines.length / 2));
      if (showCol2Ad && colData.lines.length > maxLinesCol1 + maxLinesCol2) {
        col1Count = maxLinesCol1;
      } else if (!showCol2Ad && colData.lines.length > maxLinesCol1 * 2) {
        col1Count = maxLinesCol1;
      }
      if (card.epaperBalanceColumns === false && colData.lines.length <= maxLinesCol1) {
        col1Count = colData.lines.length;
      }

      // Render Column 1 (Under Left Photo with drop cap if enabled) - Justified
      const linesCol1 = renderStoryDropCapColumn(ctx, colData, col1X, curY, colW, bodyFontSize, bodyLineH, epaperFont, 0, col1Count);

      // Render Column 2 (Under Right Photo without drop cap) - Justified
      const linesCol2 = renderStoryDropCapColumn(ctx, colData, col2X, curY, colW, bodyFontSize, bodyLineH, epaperFont, col1Count, maxLinesCol2);

      // Vertical newspaper column hairline separator
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + colW + colGap / 2, curY + 2);
      ctx.lineTo(startX + colW + colGap / 2, textSectionBottomLimit - 4);
      ctx.stroke();

      if (showCol2Ad && card.epaperAd) {
        const adY = textSectionBottomLimit - adH;
        await drawEpaperAdBox(ctx, card.epaperAd, col2X, adY, colW, adH, epaperFont);
      } else {
        // Check remaining empty space in Column 2 below text
        const col2UsedH = linesCol2 * bodyLineH;
        const col2GapStartY = curY + col2UsedH + (linesCol2 > 0 ? 12 : 0);
        const col2GapH = textSectionBottomLimit - col2GapStartY;

        if (col2GapH >= 70 && card.epaperSecondaryStoryBody) {
          drawEpaperSecondaryStoryBox(ctx, card, col2X, col2GapStartY, colW, col2GapH, epaperFont);
        }
      }
    }
    // Option C2: 2 Columns with Leader / Official Quote Callout Box
    else if (storyLayoutMode === '2_cols_with_quote') {
      const colGap = 24;
      const colW = Math.floor((contentW - colGap) / 2);
      const col1X = startX;
      const col2X = startX + colW + colGap;

      const maxLinesCol1 = Math.max(6, Math.floor(remainingTextH / bodyLineH));
      const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, colW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);

      // Top Quote Box
      const quoteBoxH = 150;
      const quoteText = card.epaperQuoteText || 'जनहित और पारदर्शी प्रशासनिक व्यवस्था के लिए हम पूरी तरह प्रतिबद्ध हैं। किसी भी स्तर पर लापरवाही बर्दाश्त नहीं की जाएगी।';
      const speakerName = card.epaperQuoteSpeaker || card.epaperByline?.split('/')[0]?.trim() || 'प्रशासनिक प्रवक्ता';
      drawEpaperQuoteBox(ctx, quoteText, speakerName, col2X, curY, colW, quoteBoxH, epaperFont);

      const col2StoryStartY = curY + quoteBoxH + 12;
      const col2RemainingH = textSectionBottomLimit - col2StoryStartY;
      const maxLinesCol2 = Math.max(3, Math.floor(col2RemainingH / bodyLineH));

      // Intelligent column balancing so Column 2 under the quote isn't left empty
      let col1Count = maxLinesCol1;
      const totalLines = colData.lines.length;
      if (card.epaperBalanceColumns !== false) {
        if (totalLines <= maxLinesCol2 + 6) {
          col1Count = Math.min(maxLinesCol1, Math.max(4, Math.ceil(totalLines * 0.58)));
        } else if (totalLines < maxLinesCol1 + maxLinesCol2) {
          col1Count = Math.min(maxLinesCol1, totalLines - Math.min(maxLinesCol2, Math.floor((totalLines - maxLinesCol1 * 0.3) / 2)));
        }
      }

      // Render Column 1 (Full or balanced story down left side)
      const linesCol1 = renderStoryDropCapColumn(ctx, colData, col1X, curY, colW, bodyFontSize, bodyLineH, epaperFont, 0, col1Count);

      // Render Column 2 below the quote box
      const linesCol2 = renderStoryDropCapColumn(ctx, colData, col2X, col2StoryStartY, colW, bodyFontSize, bodyLineH, epaperFont, col1Count, maxLinesCol2);

      // Hairline separator
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + colW + colGap / 2, curY + 2);
      ctx.lineTo(startX + colW + colGap / 2, textSectionBottomLimit - 4);
      ctx.stroke();

      // Check remaining empty space in Column 2 below the story
      const col2UsedH = linesCol2 * bodyLineH;
      const col2GapStartY = col2StoryStartY + col2UsedH + (linesCol2 > 0 ? 12 : 0);
      const col2GapH = textSectionBottomLimit - col2GapStartY;

      if (col2GapH >= 70) {
        if (card.epaperSecondaryStoryBody) {
          drawEpaperSecondaryStoryBox(ctx, card, col2X, col2GapStartY, colW, col2GapH, epaperFont);
        } else if (card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column')) {
          await drawEpaperAdBox(ctx, card.epaperAd, col2X, col2GapStartY, colW, col2GapH, epaperFont);
        } else if (card.epaperAd?.showAd === true || (card.epaperAd?.showAd === undefined && linesCol2 === 0)) {
          // Automatic fill with classified ad space filler
          const defaultAd = card.epaperAd || {
            type: 'template',
            templateType: 'classified',
            title: 'स्थान रिक्त है - विज्ञापन हेतु संपर्क करें',
            subtitle: 'ई-पेपर विशेष संस्करण में प्रचार प्रसार के लिए',
            phone: card.whatsappNumber || '96698-02408',
            sponsorName: card.channelNameHi || card.brandName || 'डिजिटल न्यूज़ नेटवर्क',
          };
          await drawEpaperAdBox(ctx, defaultAd, col2X, col2GapStartY, colW, col2GapH, epaperFont);
        }
      }
    }
    // Option C3: 2 Columns with Story on top + Full-Width Bottom Highlights Strip (100% synced with Live Preview)
    else if (storyLayoutMode === '2_cols_with_highlights') {
      const hasHl = (card.epaperHighlights?.length || 0) > 0;
      const hlStripH = hasHl ? Math.min(115, Math.max(76, Math.round(remainingTextH * 0.24))) : 0;
      const storyAreaH = hasHl ? Math.max(120, remainingTextH - hlStripH - 12) : remainingTextH;

      const colGap = 24;
      const colW = Math.floor((contentW - colGap) / 2);
      const col1X = startX;
      const col2X = startX + colW + colGap;

      const maxLinesPerCol = Math.max(4, Math.floor(storyAreaH / bodyLineH));
      const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, colW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);
      const col1Count = Math.min(maxLinesPerCol, Math.ceil(colData.lines.length / 2));

      renderStoryDropCapColumn(ctx, colData, col1X, curY, colW, bodyFontSize, bodyLineH, epaperFont, 0, col1Count);
      renderStoryDropCapColumn(ctx, colData, col2X, curY, colW, bodyFontSize, bodyLineH, epaperFont, col1Count, maxLinesPerCol);

      // Hairline separator between columns
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + colW + colGap / 2, curY + 2);
      ctx.lineTo(startX + colW + colGap / 2, curY + storyAreaH - 4);
      ctx.stroke();

      if (hasHl) {
        const hlStripY = textSectionBottomLimit - hlStripH;
        ctx.fillStyle = '#FFFBEB';
        drawRoundedRect(ctx, startX, hlStripY, contentW, hlStripH, 6);
        ctx.fill();
        ctx.strokeStyle = '#FCD34D';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, startX, hlStripY, contentW, hlStripH, 6);
        ctx.stroke();

        ctx.fillStyle = '#991B1B';
        ctx.font = `900 17px ${epaperFont}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const hlTitleText = `${card.epaperHighlightsTitle || 'मुख्य बिंदु'}:`;
        ctx.fillText(hlTitleText, startX + 12, hlStripY + 10);

        const joinedHl = (card.epaperHighlights || []).slice(0, 4).join('  •  ');
        ctx.fillStyle = '#1F2937';
        ctx.font = `600 15px ${epaperFont}`;
        const hlLines = wrapTextIntoLines(ctx, joinedHl, contentW - 24).slice(0, 3);
        let hlY = hlStripY + 34;
        hlLines.forEach((l) => {
          ctx.fillText(l, startX + 12, hlY);
          hlY += 21;
        });
      }
    }
    // Option C4: Classic (Left Main Story ~58% width, Right Inset Highlights Box + Optional Ad)
    else {
      const maxPossibleLines = Math.max(6, Math.floor(remainingTextH / bodyLineH));
      const colData = wrapStoryIntoDropCapLines(ctx, fullArticleText, articleLeftW, epaperFont, bodyFontSize, bodyLineH, hasDropCap);
      renderStoryDropCapColumn(ctx, colData, startX, curY, articleLeftW, bodyFontSize, bodyLineH, epaperFont, 0, maxPossibleLines);

      // Right Column: Inset Highlights Box (📍 मुख्य बिंदु) OR Highlights on top + Ad on bottom
      const showRightAd = card.epaperAd?.showAd && (card.epaperAd.placement === 'auto_fill' || card.epaperAd.placement === 'right_column');
      if (showRightAd) {
        const fullRightH = textSectionBottomLimit - curY;
        const hlBoxH = Math.min(230, Math.max(140, Math.round(fullRightH * 0.44)));
        drawEpaperHighlightsBox(ctx, card, boxX, curY, boxW, hlBoxH, epaperFont);

        const adY = curY + hlBoxH + 12;
        const adH = textSectionBottomLimit - adY;
        await drawEpaperAdBox(ctx, card.epaperAd!, boxX, adY, boxW, adH, epaperFont);
      } else {
        const boxH = Math.max(160, remainingTextH);
        drawEpaperHighlightsBox(ctx, card, boxX, curY, boxW, boxH, epaperFont);
      }
    }
  }

  // Extra "और पढ़ें" Text-Only Headlines (1-2 headlines for remaining space)
  const extraHeadlines = Array.isArray(card.epaperExtraReadHeadlines)
    ? card.epaperExtraReadHeadlines.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 2)
    : [];
  if (extraHeadlines.length > 0) {
    const extraBoxH = extraHeadlines.length === 2 ? 78 : 54;
    const extraY = (hasBottomStrip ? bottomLimit - bottomStripH - extraBoxH - 8 : bottomLimit - extraBoxH);
    ctx.save();
    ctx.fillStyle = '#F3F4F6';
    drawRoundedRect(ctx, startX, extraY, contentW, extraBoxH, 6);
    ctx.fill();
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, startX, extraY, contentW, extraBoxH, 6);
    ctx.stroke();

    ctx.fillStyle = '#991B1B';
    ctx.font = `900 15px ${epaperHeadlineFont}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('और पढ़ें:', startX + 12, extraY + 8);

    ctx.fillStyle = '#111827';
    ctx.font = `700 16px ${epaperFont}`;
    extraHeadlines.forEach((hl, i) => {
      ctx.fillText(`• ${hl}`, startX + 12, extraY + 28 + i * 22, contentW - 24);
    });
    ctx.restore();
  }

  // Movable or Bottom Strip Advertisement (if enabled)
  if (card.epaperAd?.showAd) {
    const ad = card.epaperAd;
    if (ad.placement === 'movable') {
      const adX = startX + (bodyAreaW * (ad.x ?? 50)) / 100;
      const adY = bodyAreaTop + (bodyAreaH * (ad.y ?? 60)) / 100;
      const adW = (bodyAreaW * (ad.width ?? 45)) / 100;
      const adH = (bodyAreaH * (ad.height ?? 25)) / 100;
      await drawEpaperAdBox(ctx, ad, adX, adY, adW, adH, epaperFont);
    } else if (hasBottomStrip) {
      const stripY = bottomLimit - bottomStripH;
      await drawEpaperAdBox(ctx, ad, startX, stripY, contentW, bottomStripH, epaperFont);
    }
  }

  // Second Advertisement (Auto-Fill or Movable or Right Column - if enabled)
  if (card.epaperSecondAd?.showAd) {
    const ad2 = card.epaperSecondAd;
    const rightColGap = 24;
    const rightColW = Math.floor((contentW - rightColGap) / 2);
    const rightColX = startX + rightColW + rightColGap;

    if (ad2.placement === 'movable') {
      const ad2X = startX + (bodyAreaW * (ad2.x ?? 52)) / 100;
      const ad2Y = bodyAreaTop + (bodyAreaH * (ad2.y ?? 68)) / 100;
      const ad2W = (bodyAreaW * (ad2.width ?? 44)) / 100;
      const ad2H = (bodyAreaH * (ad2.height ?? 22)) / 100;
      await drawEpaperAdBox(ctx, ad2, ad2X, ad2Y, ad2W, ad2H, epaperFont);
    } else if (ad2.placement === 'bottom_strip') {
      const stripY = bottomLimit - (hasBottomStrip ? bottomStripH * 2 : bottomStripH);
      await drawEpaperAdBox(ctx, ad2, startX, stripY, contentW, bottomStripH, epaperFont);
    } else if (ad2.placement === 'right_column') {
      const ad2Y = curY;
      const ad2H = Math.max(160, bottomLimit - curY);
      await drawEpaperAdBox(ctx, ad2, rightColX, ad2Y, rightColW, ad2H, epaperFont);
    } else if (ad2.placement === 'auto_fill') {
      const ad2Y = Math.max(curY, bodyAreaTop + bodyAreaH * 0.55);
      const ad2H = Math.max(140, bottomLimit - ad2Y);
      await drawEpaperAdBox(ctx, ad2, rightColX, ad2Y, rightColW, ad2H, epaperFont);
    }
  }

  // 8. Render Bottom Inline Photos (if 1_top_2_bottom or 2_column_bottom)
  // Strictly placed at bottomPhotoY right above the footer so they NEVER get cut off or disappear!
  if (hasBottomInlinePhotos) {
    // Bottom Photo 1 (under left column)
    const imgSecondSrc = card.images.second || card.images.main;
    if (imgSecondSrc) {
      try {
        const bImg1 = await loadImage(imgSecondSrc);
        const bCapH = card.epaperPhotoCaption2 ? 22 : 0;
        const bImgH = inlinePhotoH - bCapH;

        ctx.fillStyle = '#F3F4F6';
        drawRoundedRect(ctx, startX, bottomPhotoY, articleLeftW, inlinePhotoH, 6);
        ctx.fill();
        ctx.strokeStyle = '#D1D5DB';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, startX, bottomPhotoY, articleLeftW, inlinePhotoH, 6);
        ctx.stroke();

        ctx.save();
        drawRoundedRect(ctx, startX + 3, bottomPhotoY + 3, articleLeftW - 6, bImgH - 3, 4);
        ctx.clip();
        drawImageCover(ctx, bImg1, startX + 3, bottomPhotoY + 3, articleLeftW - 6, bImgH - 3, sCropX, sCropY, sZoom);
        ctx.restore();

        if (card.epaperPhotoCaption2) {
          ctx.font = `italic 600 15px ${epaperFont}`;
          ctx.fillStyle = '#4B5563';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`फोटो: ${card.epaperPhotoCaption2}`, startX + 8, bottomPhotoY + bImgH + bCapH / 2);
        }
      } catch (err) {
        console.warn('Epaper bottom image 1 load error:', err);
      }
    }

    // Bottom Photo 2 (under right highlights column)
    const imgThirdSrc = card.images.third || card.images.second || card.images.main;
    if (imgThirdSrc) {
      try {
        const bImg2 = await loadImage(imgThirdSrc);
        const bCapH = card.epaperPhotoCaption3 ? 22 : 0;
        const bImgH = inlinePhotoH - bCapH;

        ctx.fillStyle = '#F3F4F6';
        drawRoundedRect(ctx, boxX, bottomPhotoY, boxW, inlinePhotoH, 6);
        ctx.fill();
        ctx.strokeStyle = '#D1D5DB';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, boxX, bottomPhotoY, boxW, inlinePhotoH, 6);
        ctx.stroke();

        ctx.save();
        drawRoundedRect(ctx, boxX + 3, bottomPhotoY + 3, boxW - 6, bImgH - 3, 4);
        ctx.clip();
        drawImageCover(ctx, bImg2, boxX + 3, bottomPhotoY + 3, boxW - 6, bImgH - 3, tCropX, tCropY, tZoom);
        ctx.restore();

        if (card.epaperPhotoCaption3) {
          ctx.font = `italic 600 15px ${epaperFont}`;
          ctx.fillStyle = '#4B5563';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`फोटो: ${card.epaperPhotoCaption3}`, boxX + 8, bottomPhotoY + bImgH + bCapH / 2);
        }
      } catch (err) {
        console.warn('Epaper bottom image 2 load error:', err);
      }
    }
  }

  // 9. Watermark Overlay (Text or uploaded PNG Logo)
  if (card.showWatermark || card.showSuperBreakingWatermark || shouldShowAppWatermark()) {
    await drawUniversalWatermark(ctx, width, height - footerBarHeight, card);
  }

  ctx.restore();
}

// Background for Text Breaking Jacket: Subtle 3D Isometric Geometric Hexagonal Mesh on Crisp Off-White
async function drawGeometricTextBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgStyle?: 'light-geo' | 'pure-white' | 'dark-news' | 'custom-image',
  customBgUrl?: string
) {
  ctx.save();
  if (bgStyle === 'custom-image' && customBgUrl) {
    try {
      const bgImg = await loadImage(customBgUrl);
      ctx.drawImage(bgImg, 0, 0, width, height);
      ctx.restore();
      return;
    } catch {
      // Fallback to light-geo if custom image fails to load
    }
  }

  if (bgStyle === 'pure-white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  if (bgStyle === 'dark-news') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  // Default: subtle isometric hexagonal / triangular pattern on crisp off-white
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.4, '#F8FAFC');
  bgGrad.addColorStop(1, '#EEF2F6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.45;

  const hexR = 52;
  const hexH = hexR * Math.sqrt(3);

  for (let y = -hexH; y < height + hexH * 2; y += hexH) {
    for (let x = -hexR * 2; x < width + hexR * 3; x += hexR * 3) {
      // Hexagon outline
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const rad = (Math.PI / 3) * i;
        const hx = x + hexR * Math.cos(rad);
        const hy = y + hexR * Math.sin(rad);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // Triangles inside hexagon
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + hexR, y);
      ctx.moveTo(x, y);
      ctx.lineTo(x + hexR * Math.cos((Math.PI * 2) / 3), y + hexR * Math.sin((Math.PI * 2) / 3));
      ctx.moveTo(x, y);
      ctx.lineTo(x + hexR * Math.cos((Math.PI * 4) / 3), y + hexR * Math.sin((Math.PI * 4) / 3));
      ctx.stroke();
    }
  }

  ctx.restore();
}

// 3D Breaking News Badge for Text Breaking Jacket (9 Variations: 3D, Flat, Solid, Hindi)
function drawTextBreaking3DBadge(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  badgeCenterY: number,
  style: TextBreakingBadgeStyle = 'breaking-3d-en',
  customTitle?: string,
  titleSize: 'sm' | 'md' | 'lg' = 'md'
) {
  ctx.save();
  const centerX = Math.round(canvasWidth / 2);

  // Apply scaling based on titleSize & text length
  const baseScale = titleSize === 'sm' ? 0.8 : titleSize === 'lg' ? 1.15 : 1.0;
  const textLen = customTitle ? customTitle.length : 12;
  const lengthFactor = textLen > 18 ? 0.72 : textLen > 14 ? 0.82 : textLen > 10 ? 0.92 : 1.0;
  const finalScale = baseScale * lengthFactor;

  if (finalScale !== 1.0) {
    ctx.translate(centerX, badgeCenterY);
    ctx.scale(finalScale, finalScale);
    ctx.translate(-centerX, -badgeCenterY);
  }

  // New Style 1: FLAT MODERN RED (Clean, Less 3D, High Readability)
  if (style === 'breaking-flat-red') {
    const word1 = customTitle ? customTitle.split(' ')[0] : 'BREAKING';
    const word2 = customTitle ? customTitle.split(' ').slice(1).join(' ') || 'NEWS' : 'NEWS';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 62px "Impact", "Arial Black", "Montserrat", sans-serif';
    const y1 = badgeCenterY - 38;
    ctx.fillStyle = '#DC2626';
    ctx.fillText(word1, centerX, y1);

    ctx.font = '900 110px "Impact", "Arial Black", "Montserrat", sans-serif';
    const y2 = badgeCenterY + 42;
    ctx.fillStyle = '#B91C1C';
    ctx.fillText(word2, centerX, y2);
  } else if (style === 'breaking-solid-bar') {
    // New Style 2: SOLID RED TV BAR (Solid Plate with crisp white text)
    const text = customTitle || 'BREAKING NEWS';
    ctx.font = '900 52px "Impact", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(text).width;
    const barW = Math.max(520, textW + 120);
    const barH = 82;
    const barX = centerX - barW / 2;
    const barY = badgeCenterY - barH / 2;

    // Drop shadow
    ctx.shadowColor = 'rgba(185, 28, 28, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;

    // Solid red plate
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#991B1B');
    barGrad.addColorStop(0.5, '#DC2626');
    barGrad.addColorStop(1, '#991B1B');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 12);
    ctx.fill();

    // Border
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pulse dot + text
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(barX + 36, badgeCenterY, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillText(text, centerX + 16, badgeCenterY + 2);
  } else if (style === 'breaking-simple-hi') {
    // New Style 3: SIMPLE HINDI BOLD (Clean Non-3D Hindi)
    const word1 = customTitle ? customTitle.split(' ')[0] : 'ब्रेकिंग';
    const word2 = customTitle ? customTitle.split(' ').slice(1).join(' ') || 'न्यूज़' : 'न्यूज़';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 70px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    const y1 = badgeCenterY - 40;
    ctx.fillStyle = '#DC2626';
    ctx.fillText(word1, centerX, y1);

    ctx.font = '900 114px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    const y2 = badgeCenterY + 44;
    ctx.fillStyle = '#991B1B';
    ctx.fillText(word2, centerX, y2);
  } else if (style === 'breaking-3d-en') {
    // 1. 3D BOLD RED ENGLISH (BREAKING / NEWS) - Matches User's Sample!
    const word1 = customTitle ? customTitle.split(' ')[0] : 'BREAKING';
    const word2 = customTitle ? customTitle.split(' ').slice(1).join(' ') || 'NEWS' : 'NEWS';

    // Word 1: BREAKING
    ctx.font = '900 66px "Impact", "Arial Black", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const y1 = badgeCenterY - 48;
    // 3D Shadow Layers
    for (let o = 5; o >= 1; o--) {
      ctx.fillStyle = o <= 2 ? '#940c0c' : o <= 4 ? '#780909' : '#5c0707';
      ctx.fillText(word1, centerX, y1 + o);
    }
    // Front Face
    ctx.fillStyle = '#E01414';
    ctx.fillText(word1, centerX, y1);

    // Word 2: NEWS (Giant 3D Extruded)
    ctx.font = '900 118px "Impact", "Arial Black", "Montserrat", sans-serif';
    const y2 = badgeCenterY + 44;

    // Drop Shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;

    // 3D Extrusion
    for (let o = 7; o >= 1; o--) {
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = o <= 2 ? '#990c0c' : o <= 4 ? '#800909' : '#4d0505';
      ctx.fillText(word2, centerX, y2 + o);
    }

    // Front Face with vibrant gradient
    const newsGrad = ctx.createLinearGradient(0, y2 - 60, 0, y2 + 60);
    newsGrad.addColorStop(0, '#FF2020');
    newsGrad.addColorStop(0.5, '#E31212');
    newsGrad.addColorStop(1, '#B90D0D');
    ctx.fillStyle = newsGrad;
    ctx.fillText(word2, centerX, y2);

    // Subtle specular highlight on top bevel
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeText(word2, centerX, y2 - 1);
    ctx.restore();
  } else if (style === 'breaking-3d-hi') {
    // 2. 3D BOLD RED HINDI (ब्रेकिंग / न्यूज़)
    const word1 = customTitle ? customTitle.split(' ')[0] : 'ब्रेकिंग';
    const word2 = customTitle ? customTitle.split(' ').slice(1).join(' ') || 'न्यूज़' : 'न्यूज़';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Word 1: ब्रेकिंग
    ctx.font = '900 74px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    const y1 = badgeCenterY - 48;
    for (let o = 5; o >= 1; o--) {
      ctx.fillStyle = o <= 2 ? '#940c0c' : '#5c0707';
      ctx.fillText(word1, centerX, y1 + o);
    }
    ctx.fillStyle = '#E01414';
    ctx.fillText(word1, centerX, y1);

    // Word 2: न्यूज़
    ctx.font = '900 120px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    const y2 = badgeCenterY + 46;
    for (let o = 7; o >= 1; o--) {
      ctx.fillStyle = o <= 2 ? '#990c0c' : '#4d0505';
      ctx.fillText(word2, centerX, y2 + o);
    }
    const hiGrad = ctx.createLinearGradient(0, y2 - 60, 0, y2 + 60);
    hiGrad.addColorStop(0, '#FF2020');
    hiGrad.addColorStop(1, '#B90D0D');
    ctx.fillStyle = hiGrad;
    ctx.fillText(word2, centerX, y2);
  } else if (style === 'breaking-ribbon') {
    // 3. 3D GLOSSY RED RIBBON
    const ribbonText = customTitle || 'BREAKING NEWS';
    ctx.font = '900 48px "Impact", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(ribbonText).width;
    const bannerW = Math.max(500, textW + 120);
    const bannerH = 78;
    const bannerX = centerX - bannerW / 2;
    const bannerY = badgeCenterY - bannerH / 2;

    // Outer Drop Shadow
    ctx.shadowColor = 'rgba(200, 0, 0, 0.4)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    // Crimson gradient
    const grad = ctx.createLinearGradient(0, bannerY, 0, bannerY + bannerH);
    grad.addColorStop(0, '#FF1A1A');
    grad.addColorStop(0.5, '#C80000');
    grad.addColorStop(1, '#7A0000');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 12);
    ctx.fill();

    // Gold border trim
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Text with Stars
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`★ ${ribbonText} ★`, centerX, badgeCenterY + 2);
  } else if (style === 'breaking-gold') {
    // 4. ⚡ बड़ी ख़बर / BIG BREAKING
    const titleText = customTitle || 'बड़ी ख़बर';

    // Top Pill
    const pillW = 260;
    const pillH = 38;
    const pillX = centerX - pillW / 2;
    const pillY = badgeCenterY - 58;
    const pillGrad = ctx.createLinearGradient(pillX, 0, pillX + pillW, 0);
    pillGrad.addColorStop(0, '#991B1B');
    pillGrad.addColorStop(0.5, '#DC2626');
    pillGrad.addColorStop(1, '#991B1B');
    ctx.fillStyle = pillGrad;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 19);
    ctx.fill();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '900 20px "Baloo 2", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡ BIG BREAKING', centerX, pillY + pillH / 2 + 1);

    // Giant Golden Text
    ctx.font = '900 96px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    const y2 = badgeCenterY + 34;
    const goldGrad = ctx.createLinearGradient(0, y2 - 50, 0, y2 + 50);
    goldGrad.addColorStop(0, '#FFDE00');
    goldGrad.addColorStop(1, '#E65100');
    ctx.fillStyle = goldGrad;
    ctx.fillText(titleText, centerX, y2);
  } else if (style === 'breaking-duotone') {
    // 5. RED & BLACK DUOTONE
    const word1 = customTitle ? customTitle.split(' ')[0] : 'BREAKING';
    const word2 = customTitle ? customTitle.split(' ').slice(1).join(' ') || 'NEWS' : 'NEWS';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 70px "Impact", "Arial Black", sans-serif';
    const y1 = badgeCenterY - 44;
    ctx.fillStyle = '#DC2626';
    ctx.fillText(word1, centerX, y1);

    ctx.font = '900 120px "Impact", "Arial Black", sans-serif';
    const y2 = badgeCenterY + 48;
    ctx.fillStyle = '#0F172A';
    ctx.fillText(word2, centerX, y2);
  } else {
    // 6. EXCLUSIVE BREAKING
    const pillW = 200;
    const pillH = 34;
    const pillX = centerX - pillW / 2;
    const pillY = badgeCenterY - 54;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '900 18px "Montserrat", sans-serif';
    ctx.fillStyle = '#FBBF24';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXCLUSIVE', centerX, pillY + pillH / 2);

    ctx.font = '900 86px "Impact", "Arial Black", sans-serif';
    const y2 = badgeCenterY + 36;
    ctx.fillStyle = '#E01414';
    ctx.fillText(customTitle || 'BREAKING NEWS', centerX, y2);
  }

  ctx.restore();
}

// Speaker Attribution for Quote (बयान) template: Single Line Centered
// Speaker Name (larger, bold white) + separator in yellow + Designation/Title (crisp light tone)
function drawSpeakerAttribution(
  ctx: CanvasRenderingContext2D,
  width: number,
  speakerY: number,
  speakerName: string,
  speakerTitle?: string
) {
  if (!speakerName && !speakerTitle) return;
  ctx.save();
  ctx.textBaseline = 'middle';

  let cleanName = speakerName.trim();
  if (cleanName && !cleanName.startsWith('—') && !cleanName.startsWith('-')) {
    cleanName = `— ${cleanName}`;
  }

  const cleanTitle = speakerTitle ? speakerTitle.trim() : '';

  const nameFont = '900 36px "Baloo 2", sans-serif';
  const sepFont = '800 30px "Baloo 2", sans-serif';
  const titleFont = '700 28px "Baloo 2", sans-serif';

  ctx.font = nameFont;
  const nameW = ctx.measureText(cleanName).width;

  let sepW = 0;
  let titleW = 0;
  const sepText = ' | ';

  if (cleanTitle) {
    ctx.font = sepFont;
    sepW = ctx.measureText(sepText).width;
    ctx.font = titleFont;
    titleW = ctx.measureText(cleanTitle).width;
  }

  const totalW = nameW + sepW + titleW;
  let startX = Math.round((width - totalW) / 2);

  // Open text layout per user request (no round box/pill), with clean drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  // Draw Speaker Name (slightly bigger, bold white)
  ctx.font = nameFont;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText(cleanName, startX, speakerY);
  startX += nameW;

  // Draw Separator and Designation / Title
  if (cleanTitle) {
    ctx.font = sepFont;
    ctx.fillStyle = '#FFE600';
    ctx.fillText(sepText, startX, speakerY);
    startX += sepW;

    ctx.font = titleFont;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(cleanTitle, startX, speakerY);
  }

  ctx.restore();
}

// Vertical Photo Disclaimer Watermark along Left Edge/Wall, Rotated 90° (AI GENERATED (प्रतीकात्मक फोटो))
function drawPhotoDisclaimerWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData
) {
  if (card.photoDisclaimerType === 'none') return;
  const isDisclaimerActive =
    card.photoDisclaimerType === 'ai' ||
    card.photoDisclaimerType === 'representative' ||
    (card.showAiGenerated && card.photoDisclaimerType !== 'none');

  // Single Watermark Instance: If dynamic frame has its own watermark enabled, suppress legacy photo disclaimer
  if ((card as any).customDynamicFrame?.watermarkConfig?.enabled) return;
  if (!isDisclaimerActive) return;

  const disclaimerText =
    card.photoDisclaimerType === 'representative'
      ? card.representativePhotoText || 'प्रतीकात्मक फोटो'
      : card.aiGeneratedText || 'AI GENERATED (प्रतीकात्मक फोटो)';

  ctx.save();
  // Placed right along the left wall of the photo area
  const x = Math.max(34, Math.round(width * 0.038));
  const y = height * 0.44;
  ctx.translate(x, y);
  const wmRotDeg = card.watermarkRotation ?? (card as any).watermarkRotation ?? 270;
  ctx.rotate((wmRotDeg * Math.PI) / 180);

  const wmFontSize = 16;
  ctx.font = `800 ${wmFontSize}px "Baloo 2", system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Compact padding & box control
  const showBox = card.photoTagShowBox !== false;
  const boxBg = card.photoTagBoxColor || 'rgba(0, 0, 0, 0.85)';
  const textWidth = ctx.measureText(disclaimerText).width;
  const boxW = Math.round(textWidth + 28);
  const pillH = Math.round(wmFontSize * 1.6);

  if (showBox) {
    // Translucent styled backdrop
    ctx.fillStyle = boxBg;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -pillH / 2, boxW, pillH, 5);
    ctx.fill();

    // Subtle border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
  } else {
    // Text-only mode: crisp white text with strong dark drop shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#FFFFFF';
  }

  ctx.fillText(disclaimerText, 0, 1);
  ctx.restore();
}

// Vertical Date Stamp along Right Edge/Wall, Rotated 90°
function drawDateStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData
) {
  if (card.showDate === false) return;
  const dateText = card.dateStr || getFormattedHindiDate();
  if (!dateText || !dateText.trim()) return;

  ctx.save();
  const x = width - Math.max(34, Math.round(width * 0.038));
  const y = Math.round(height * 0.22);
  ctx.translate(x, y);
  const dateRotDeg = card.dateRotation ?? (card as any).dateRotation ?? 90;
  ctx.rotate((dateRotDeg * Math.PI) / 180);

  ctx.font = '700 24px "Baloo 2", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const showBox = card.dateShowBox !== false;
  if (showBox) {
    const textWidth = ctx.measureText(dateText).width;
    const boxW = Math.round(textWidth + 24);
    const boxH = 40;
    const boxX = -boxW / 2;
    const boxY = -boxH / 2;
    const boxColor = card.dateBoxColor || 'rgba(0, 0, 0, 0.85)';

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = boxColor;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = showBox ? 2 : 8;
  ctx.fillText(dateText, 0, 0);

  ctx.restore();
}

function drawAiGeneratedWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string = 'AI GENERATED'
) {
  ctx.save();
  // Safe Zone enforced position on left wall
  const safeLeft = Math.max(34, Math.round(width * 0.038));
  const x = safeLeft;
  const y = height * 0.44;
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);

  ctx.font = '800 14px "Baloo 2", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  if ('letterSpacing' in ctx) {
    (ctx as any).letterSpacing = '2px';
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textWidth = ctx.measureText(text).width + 44;
  const pillH = 26;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.roundRect(-textWidth / 2, -pillH / 2, textWidth, pillH, 4);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.fillText(text, 0, 1);

  ctx.restore();
}

// Professional Breaking News Curved Red Pointer Arrow
// Placed to the bottom-left of the circle, pointing UP-RIGHT directly into the circle
function drawRed3DPointerArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  arrowImg: HTMLImageElement
) {
  ctx.save();
  const arrowW = radius * 1.55;
  const arrowH = radius * 1.55;

  // In 400x400 viewBox, arrowhead tip is at (320, 60) => 80% X, 15% Y.
  // We align the tip to touch the lower-left perimeter of the circle (angle 225°: cx - 0.707*R, cy + 0.707*R)
  const targetTipX = cx - radius * 0.707;
  const targetTipY = cy + radius * 0.707;

  const arrowX = targetTipX - 0.80 * arrowW;
  const arrowY = targetTipY - 0.15 * arrowH;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(arrowImg, arrowX, arrowY, arrowW, arrowH);
  ctx.restore();
}

// Parse words and break into lines (supports 3 lines for standard breaking news, or 4-6 lines for quotes/jackets)
function getHeadlineLines(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  highlightWords: string[],
  maxWidth: number,
  fontSize: number,
  maxLines: number = 3,
  fontFamily: string = 'Baloo 2'
): WordToken[][] {
  ctx.save();
  ctx.font = `900 ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", sans-serif`;

  const parseTokensFromChunk = (chunk: string): WordToken[] => {
    const tokens: WordToken[] = [];
    const yellowRegex = /\[(?:yellow|highlight)\](.*?)\[\/(?:yellow|highlight)\]/g;
    const hasTags = /\[(?:yellow|highlight)\]/i.test(chunk);
    let lastIndex = 0;
    let match;

    const checkIsHl = (word: string): boolean => {
      if (hasTags) return false;
      if (!highlightWords || highlightWords.length === 0) return false;
      const cleanW = word.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase();
      return highlightWords.some((hw) => {
        if (!hw) return false;
        const cleanHw = hw.trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase();
        return cleanW === cleanHw;
      });
    };

    while ((match = yellowRegex.exec(chunk)) !== null) {
      if (match.index > lastIndex) {
        const regularChunk = chunk.substring(lastIndex, match.index);
        for (const w of regularChunk.split(/[ \t]+/)) {
          if (w && w.trim()) tokens.push({ text: w.trim(), isHighlight: false });
        }
      }
      const highlightChunk = match[1];
      for (const w of highlightChunk.split(/[ \t]+/)) {
        if (w && w.trim()) tokens.push({ text: w.trim(), isHighlight: true });
      }
      lastIndex = yellowRegex.lastIndex;
    }

    if (lastIndex < chunk.length) {
      const tailChunk = chunk.substring(lastIndex);
      for (const w of tailChunk.split(/[ \t]+/)) {
        if (w && w.trim()) tokens.push({ text: w.trim(), isHighlight: hasTags ? false : checkIsHl(w) });
      }
    }

    return tokens;
  };

  const manualLines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const spaceWidth = ctx.measureText(' ').width;
  const lines: WordToken[][] = [];

  if (manualLines.length > 1) {
    // User explicitly created lines using Enter in the editor
    for (const mLine of manualLines) {
      const lineTokens = parseTokensFromChunk(mLine);
      if (lineTokens.length === 0) continue;

      let curLine: WordToken[] = [];
      let curWidth = 0;

      for (const token of lineTokens) {
        const wordWidth = ctx.measureText(token.text).width;
        if (curWidth + wordWidth > maxWidth && curLine.length > 0) {
          lines.push(curLine);
          curLine = [token];
          curWidth = wordWidth + spaceWidth;
        } else {
          curLine.push(token);
          curWidth += wordWidth + spaceWidth;
        }
      }
      if (curLine.length > 0) {
        lines.push(curLine);
      }
    }
  } else {
    // Single block of text: distribute tokens cleanly & symmetrically across lines (no 1-2 word orphan line)
    const allTokens = parseTokensFromChunk(rawText);
    const widths = allTokens.map((t) => ctx.measureText(t.text).width);
    const balanced = balanceTokensIntoLines(allTokens, widths, spaceWidth, maxWidth);
    lines.push(...balanced);
  }

  // Cap lines cleanly without dumping excess words onto the final line
  if (maxLines > 0 && lines.length > maxLines) {
    lines.splice(maxLines);
  }

  ctx.restore();
  return lines;
}

// Render BREAKING NEWS Ribbon (Centered, scaled nicely, subtle shadow, matches uploaded PNG)
async function drawSuperBreakingRibbon(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  ribbonY: number,
  customRibbonUrl?: string,
  scalePercent: number = 70
) {
  ctx.save();
  const clampedScale = Math.max(0.50, Math.min(0.95, scalePercent / 100));
  const ribbonW = Math.round(canvasWidth * clampedScale); // User configured scale
  const ribbonH = Math.round(ribbonW * (150 / 960)); // Proportional to SVG aspect ratio
  const startX = Math.round((canvasWidth - ribbonW) / 2);

  // Softer shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  try {
    const imgUrl = customRibbonUrl || '/assets/breaking_news_ribbon.svg';
    const ribbonImg = await loadImage(imgUrl);
    ctx.drawImage(ribbonImg, startX, ribbonY, ribbonW, ribbonH);
    ctx.restore();
    return;
  } catch (err) {
    console.warn('Could not load ribbon image, using vector fallback', err);
  }

  // Vector fallback matching uploaded BREAKING NEWS WALA.png
  const slantOffset = Math.round(ribbonH * 0.28);
  const leftW = Math.round(ribbonW * 0.48);

  // Top speed lines
  ctx.fillStyle = '#E50914';
  ctx.fillRect(startX + Math.round(ribbonW * 0.25), ribbonY - 6, Math.round(ribbonW * 0.58), 6);
  ctx.fillStyle = '#2244E8';
  ctx.fillRect(startX + 18, ribbonY + 6, Math.round(ribbonW * 0.45), 5);

  // Left Blue Parallelogram: BREAKING
  ctx.beginPath();
  ctx.moveTo(startX + slantOffset, ribbonY + 16);
  ctx.lineTo(startX + leftW + slantOffset, ribbonY + 16);
  ctx.lineTo(startX + leftW, ribbonY + ribbonH - 16);
  ctx.lineTo(startX, ribbonY + ribbonH - 16);
  ctx.closePath();
  ctx.fillStyle = '#2244E8';
  ctx.fill();

  // Right Red Parallelogram: NEWS
  const rightStartX = startX + leftW + 6;
  ctx.beginPath();
  ctx.moveTo(rightStartX + slantOffset, ribbonY + 14);
  ctx.lineTo(startX + ribbonW + slantOffset, ribbonY + 14);
  ctx.lineTo(startX + ribbonW, ribbonY + ribbonH - 14);
  ctx.lineTo(rightStartX, ribbonY + ribbonH - 14);
  ctx.closePath();
  ctx.fillStyle = '#E50914';
  ctx.fill();

  // Text BREAKING
  ctx.shadowColor = 'transparent';
  ctx.font = 'italic 900 48px sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BREAKING', startX + leftW / 2 + slantOffset / 2, ribbonY + ribbonH / 2);

  // Text NEWS
  ctx.font = 'italic 900 52px sans-serif';
  ctx.fillText('NEWS', rightStartX + (ribbonW - (rightStartX - startX)) / 2 + slantOffset / 2, ribbonY + ribbonH / 2);

  // Bottom speed lines
  ctx.fillStyle = '#E50914';
  ctx.fillRect(startX + Math.round(ribbonW * 0.16), ribbonY + ribbonH - 8, Math.round(ribbonW * 0.32), 5);
  ctx.fillStyle = '#2244E8';
  ctx.fillRect(startX + Math.round(ribbonW * 0.30), ribbonY + ribbonH + 2, Math.round(ribbonW * 0.52), 6);

  ctx.restore();
}

// Crisp Double Quotation Mark Vector Icon (Opening or Closing)
function drawQuoteVectorIcon(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  size: number = 22,
  isClosing: boolean = false
) {
  ctx.save();
  ctx.translate(centerX, centerY);
  if (!isClosing) {
    ctx.rotate(Math.PI);
  }
  ctx.fillStyle = '#000000';

  const scale = size / 24;
  const drawSingleComma = (ox: number) => {
    ctx.save();
    ctx.translate(ox, 0);

    // 1. Head circle
    ctx.beginPath();
    ctx.arc(0, -3.5 * scale, 4.2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // 2. Smooth curved tail pointing down and curving left
    ctx.beginPath();
    ctx.moveTo(3.5 * scale, -2.5 * scale);
    ctx.bezierCurveTo(3.5 * scale, 2.5 * scale, 1 * scale, 6.5 * scale, -4 * scale, 8.5 * scale);
    ctx.lineTo(-3.8 * scale, 6.5 * scale);
    ctx.bezierCurveTo(-0.5 * scale, 4 * scale, 1 * scale, 1.5 * scale, 1 * scale, -2.5 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawSingleComma(-6 * scale);
  drawSingleComma(6 * scale);
  ctx.restore();
}

// Render Subtle Watermark across canvas/photo area with Text or uploaded PNG Image Logo
async function drawUniversalWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: NewsCardData
) {
  const isTextWmActive = Boolean(card.showTextWatermark === true || card.showSuperBreakingWatermark === true || (card.watermarkMode === 'text' && card.showWatermark));
  const isImageWatermark = card.watermarkType === 'image' && !!card.watermarkImage;

  if (!isTextWmActive && !isImageWatermark) return;

  const opacity = card.textWatermarkOpacity ?? card.watermarkOpacity ?? (card.breakingWatermarkOpacity ?? 0.15);
  const color = card.textWatermarkColor || card.watermarkColor || (card.breakingWatermarkColor ?? 'white');

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  if (isImageWatermark && card.watermarkImage) {
    try {
      const wmImg = await loadImage(card.watermarkImage);
      ctx.globalAlpha = opacity;

      // Small logo width repeated in a neat diagonal staggered grid
      const logoW = card.watermarkScale || 96;
      const logoH = (wmImg.height / (wmImg.width || 1)) * logoW;
      const stepX = logoW + 90;
      const stepY = logoH + 70;

      ctx.translate(width / 2, height / 2);
      ctx.rotate((-22 * Math.PI) / 180);
      ctx.translate(-width / 2, -height / 2);

      for (let y = -height * 0.8; y < height * 1.8; y += stepY) {
        // Stagger every other row
        const rowOffset = (Math.round(y / stepY) % 2 === 0) ? 0 : stepX / 2;
        for (let x = -width * 0.8; x < width * 1.8; x += stepX) {
          ctx.drawImage(wmImg, x + rowOffset, y, logoW, logoH);
        }
      }
    } catch (err) {
      console.warn('Universal watermark image load error:', err);
    }
  } else {
    // Text Watermark
    ctx.rotate((-22 * Math.PI) / 180);
    const fontSize = card.watermarkScale || 32;
    ctx.font = `900 ${fontSize}px Arial, Helvetica, sans-serif`;

    if (color === 'black') {
      ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
    } else if (color === 'red') {
      ctx.fillStyle = `rgba(220, 38, 38, ${opacity})`;
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textToDraw = (
      card.textWatermarkContent ||
      card.channelNameEn ||
      card.watermarkText ||
      card.breakingWatermarkText ||
      (shouldShowAppWatermark() ? 'AI NEWS MAKER APP' : 'BREAKING NEWS WALA')
    ).toUpperCase();

    const stepX = Math.max(320, textToDraw.length * (fontSize * 0.65) + 110);
    const stepY = fontSize * 3.4;

    for (let y = -height * 1.5; y < height * 2.5; y += stepY) {
      const rowOffset = (Math.round(y / stepY) % 2 === 0) ? 0 : stepX / 2;
      for (let x = -width * 1.5; x < width * 2.5; x += stepX) {
        ctx.fillText(textToDraw, x + rowOffset, y);
      }
    }
  }

  ctx.restore();
}

// Render the 3-line headline caption - Justified (Default) or Center or Left
function drawRenderedHeadlineLines(
  ctx: CanvasRenderingContext2D,
  lines: WordToken[][],
  highlightColor: string,
  canvasWidth: number,
  startY: number,
  fontSize: number,
  lineHeight: number,
  align: 'justify' | 'center' | 'left' = 'justify',
  margin: number = 48,
  isLightBackground: boolean = false,
  disableStroke: boolean = false,
  fontFamily: string = 'Baloo 2'
) {
  ctx.save();
  ctx.font = `800 ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const spaceWidth = ctx.measureText(' ').width;
  const targetLineWidth = canvasWidth - margin * 2;

  lines.forEach((line, lineIdx) => {
    const isLastLine = lineIdx === lines.length - 1;
    const gaps = line.length - 1;

    // Calculate total pure word width
    let totalWordWidth = 0;
    line.forEach((token) => {
      totalWordWidth += ctx.measureText(token.text).width;
    });

    const naturalLineWidth = totalWordWidth + gaps * spaceWidth;

    let curX: number;
    let currentSpaceWidth = spaceWidth;

    if (align === 'justify') {
      if (gaps > 0) {
        const extraSpace = targetLineWidth - totalWordWidth;
        const justifiedSpace = extraSpace / gaps;

        // In Justify mode:
        // If not the last line, or if the last line is substantially filled (>= 58% of width)
        if (!isLastLine || (naturalLineWidth / targetLineWidth >= 0.58 && justifiedSpace <= spaceWidth * 2.8)) {
          currentSpaceWidth = Math.max(spaceWidth, justifiedSpace);
          curX = margin;
        } else {
          // If the last line has very few words, center it with slightly enhanced word spacing
          const lastLineSpace = Math.min(spaceWidth * 1.5, Math.max(spaceWidth, justifiedSpace));
          const adjustedWidth = totalWordWidth + gaps * lastLineSpace;
          curX = Math.round((canvasWidth - adjustedWidth) / 2);
          currentSpaceWidth = lastLineSpace;
        }
      } else {
        // Single word on the line: center it
        curX = Math.round((canvasWidth - totalWordWidth) / 2);
      }
    } else if (align === 'left') {
      curX = margin;
      currentSpaceWidth = spaceWidth;
    } else {
      // Center
      curX = Math.round((canvasWidth - naturalLineWidth) / 2);
      currentSpaceWidth = spaceWidth;
    }

    const curY = startY + lineIdx * lineHeight;

    line.forEach((token) => {
      const wordW = ctx.measureText(token.text).width;

      if (!isLightBackground && !disableStroke) {
        // Heavy stroke shadow for punchy readability
        ctx.lineWidth = Math.min(6, Math.max(3, fontSize * 0.08));
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
        ctx.strokeText(token.text, curX, curY);
      }

      // Fill color
      let tokenHighlight = highlightColor;
      if (token.isHighlight && isLightBackground) {
        const lower = (highlightColor || '').toLowerCase();
        if (lower.includes('ffe600') || lower.includes('facc15') || lower.includes('fde047') || lower.includes('yellow') || lower.includes('fef08a')) {
          tokenHighlight = '#DC2626';
        }
      }
      ctx.fillStyle = token.isHighlight
        ? tokenHighlight
        : isLightBackground
        ? '#0A0A0A'
        : '#FFFFFF';
      ctx.fillText(token.text, curX, curY);

      curX += wordW + currentSpaceWidth;
    });
  });

  ctx.restore();
}

// Theme Footer Bar (Exact reproduction of Center-Aligned Profile Footer)
export async function drawThemeFooterBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  barH: number,
  socialHandle: string = '/AINewsMaker',
  whatsappNumber: string = '+91 96698 02408',
  customFooterPng?: string,
  websiteUrl?: string,
  activeSocialIcons?: string[],
  showMobileNumber?: boolean,
  footerBgColor: string = '#FFFFFF',
  footerTextColor?: string,
  footerIconStyle: 'color' | 'dark' | 'neutral' | 'white' | 'black' | 'auto' = 'color',
  showWebsite?: boolean,
  customFooterConfig?: any
) {
  const barY = height - barH;
  const bgColor = customFooterConfig?.isTransparentBg || customFooterConfig?.footerMode === 'png_footer'
    ? 'transparent'
    : (customFooterConfig?.footerBgColor || footerBgColor || '#FFFFFF');

  // If user uploaded custom Footer.png or PNG Footer Mode, draw directly without painting a solid rectangle when transparent
  if (customFooterPng) {
    try {
      const footerImg = await loadImage(customFooterPng);
      const footerAspect = footerImg.width / footerImg.height;
      const drawH = width / footerAspect;
      ctx.save();
      if (bgColor && bgColor !== 'transparent' && customFooterConfig?.isTransparentBg !== true) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, barY, width, barH);
      }
      ctx.drawImage(footerImg, 0, height - drawH, width, drawH);
      ctx.restore();
      return;
    } catch (err) {
      console.warn('Custom footer load error:', err);
    }
  }

  ctx.save();

  // Background color
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, barY, width, barH);

  // Determine contrast
  const hex = bgColor.replace('#', '').trim();
  let luminance = 1.0;
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16) / 255;
    const g = parseInt(hex[1] + hex[1], 16) / 255;
    const b = parseInt(hex[2] + hex[2], 16) / 255;
    luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  } else if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const isLightBg = luminance >= 0.5;
  const effectiveCustomText = customFooterConfig?.footerTextColor || footerTextColor;
  const isWhiteCustom = effectiveCustomText && (
    effectiveCustomText.toLowerCase() === '#ffffff' ||
    effectiveCustomText.toLowerCase() === '#fff' ||
    effectiveCustomText.toLowerCase() === 'white'
  );
  const textColor = (effectiveCustomText && effectiveCustomText.trim() && !(isLightBg && isWhiteCustom))
    ? effectiveCustomText
    : (isLightBg ? '#0B132B' : '#FFFFFF');
  const separatorColor = isLightBg ? 'rgba(11, 19, 43, 0.4)' : 'rgba(255, 255, 255, 0.45)';

  // Top subtle border line (Centered with frame-proportional width)
  const footerWidthPct = (customFooterConfig?.footerWidthPct ?? 92);
  const borderW = Math.round((footerWidthPct / 100) * width);
  const borderX = Math.round((width - borderW) / 2);
  ctx.strokeStyle = isLightBg ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(borderX, barY);
  ctx.lineTo(borderX + borderW, barY);
  ctx.stroke();

  const iconY = barY + barH / 2;

  // Clean social handle (only from user profile, no '@AINewsMaker' default)
  let displayHandle = (socialHandle || '').trim();
  if (displayHandle && !displayHandle.startsWith('@') && !displayHandle.startsWith('/')) {
    displayHandle = `@${displayHandle}`;
  }

  // Clean website (only if provided and enabled)
  const rawWebsite = (websiteUrl || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
  const cleanWebsite = showWebsite !== false ? rawWebsite : '';

  // Clean phone number (only if provided and enabled) - Priority 10: Cleanly formatted with spacing
  const shouldShowPhone = showMobileNumber !== false && Boolean(whatsappNumber && whatsappNumber.trim());
  const cleanPhone = shouldShowPhone
    ? whatsappNumber.replace(/^\/+/, '').trim()
    : '';
  const rawDisplayPhone = cleanPhone
    ? (cleanPhone.startsWith('+') ? cleanPhone : `+91 ${cleanPhone}`)
    : '';
  const displayPhone = rawDisplayPhone.replace(/^(\+91\s*)(\d{5})(\d{5})$/, '$1$2 $3');

  // Active social icons: Facebook & Instagram are MANDATORY (always locked/included)
  const icons: string[] = [];
  const rawIcons = Array.isArray(activeSocialIcons) ? activeSocialIcons : [];
  if (rawIcons.includes('youtube')) icons.push('youtube');
  icons.push('facebook');
  icons.push('instagram');
  if (rawIcons.includes('twitter') || rawIcons.includes('x')) icons.push(rawIcons.includes('x') ? 'x' : 'twitter');
  if (rawIcons.includes('linkedin')) icons.push('linkedin');

  // Base typography & sizing - Noticeably larger text (Task 2 & User Request)
  let baseFontSize = 28;
  let iconRadius = 16;
  const iconDiameter = iconRadius * 2;
  const iconSpacing = 8;
  const iconsGroupWidth = icons.length * iconDiameter + Math.max(0, icons.length - 1) * iconSpacing;

  ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
  const handleWidth = displayHandle ? ctx.measureText(displayHandle).width : 0;
  const separatorWidth = ctx.measureText('|').width;

  const webIconWidth = cleanWebsite ? 30 : 0;
  const webTextWidth = cleanWebsite ? ctx.measureText(cleanWebsite).width : 0;
  const webGroupWidth = cleanWebsite ? webIconWidth + 8 + webTextWidth : 0;

  const phoneIconWidth = cleanPhone ? 30 : 0;
  const phoneTextWidth = cleanPhone ? ctx.measureText(displayPhone).width : 0;
  const phoneGroupWidth = cleanPhone ? phoneIconWidth + 8 + phoneTextWidth : 0;

  if (!displayHandle && !cleanWebsite && !cleanPhone) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = `700 24px "Noto Sans Devanagari", Arial, sans-serif`;
    ctx.fillText('| सोशल मीडिया / वेबसाइट जानकारी हेतु स्थान |', width / 2, iconY);
    ctx.restore();
    return;
  }

  const hasSocial = icons.length > 0 || Boolean(displayHandle);
  const socialGroupWidth = iconsGroupWidth + (displayHandle ? 8 + handleWidth : 0);

  // Total raw width
  let totalWidth = socialGroupWidth;
  if (hasSocial && webGroupWidth > 0) totalWidth += 18 + separatorWidth + 18;
  totalWidth += webGroupWidth;
  if ((hasSocial || webGroupWidth > 0) && phoneGroupWidth > 0) totalWidth += 18 + separatorWidth + 18;
  totalWidth += phoneGroupWidth;

  // Adaptive scale to strictly fit inside 90% Action Safe boundary (54px inset on each side = 972px)
  const safeMarginX = Math.round(width * 0.05);
  const maxAllowedWidth = Math.round(width * 0.90);
  const scale = totalWidth > maxAllowedWidth ? maxAllowedWidth / totalWidth : 1;

  if (scale < 1) {
    baseFontSize = Math.max(15, Math.round(baseFontSize * scale));
    iconRadius = Math.max(10, Math.round(iconRadius * scale));
  }

  // Recalculate with scaled values
  const finalIconDiam = iconRadius * 2;
  const finalIconSpacing = Math.round(iconSpacing * scale);
  const finalIconsGroupWidth = icons.length * finalIconDiam + Math.max(0, icons.length - 1) * finalIconSpacing;

  ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
  const finalHandleWidth = displayHandle ? ctx.measureText(displayHandle).width : 0;
  const finalSepWidth = ctx.measureText('|').width;
  const finalWebTextWidth = cleanWebsite ? ctx.measureText(cleanWebsite).width : 0;
  const finalPhoneTextWidth = cleanPhone ? ctx.measureText(displayPhone).width : 0;
  const finalWebIconWidth = cleanWebsite ? Math.round(24 * scale) : 0;
  const finalPhoneIconWidth = cleanPhone ? Math.round(24 * scale) : 0;
  const finalSepMargin = Math.round(16 * scale);

  let finalTotalWidth = finalIconsGroupWidth + (displayHandle ? Math.round(8 * scale) + finalHandleWidth : 0);
  if (cleanWebsite) {
    if (hasSocial) finalTotalWidth += finalSepMargin * 2 + finalSepWidth;
    finalTotalWidth += finalWebIconWidth + 6 + finalWebTextWidth;
  }
  if (cleanPhone) {
    if (hasSocial || cleanWebsite) finalTotalWidth += finalSepMargin * 2 + finalSepWidth;
    finalTotalWidth += finalPhoneIconWidth + 6 + finalPhoneTextWidth;
  }

  let curX = Math.max(safeMarginX, Math.round((width - finalTotalWidth) / 2));

  const useCustomFooterSvgs = Boolean(customFooterConfig);
  const customFooterSvgTone = useCustomFooterSvgs
    ? resolveCustomFooterIconTone(bgColor, customFooterConfig?.footerIconStyle || footerIconStyle)
    : null;
  const resolveExporterFooterIcon = (key: string) =>
    customFooterSvgTone
      ? getCustomFooterSocialSvgDataUrl(key, customFooterSvgTone, bgColor)
      : getSocialIconSrc(key);

  const iconCache: Record<string, HTMLImageElement> = {};
  await Promise.all(
    ['facebook', 'instagram', 'twitter', 'x', 'youtube', 'linkedin', 'whatsapp', 'website'].map(async (key) => {
      try {
        const src = resolveExporterFooterIcon(key);
        iconCache[key] = await loadImage(src);
      } catch (err) {
        console.warn(`Failed to preload icon ${key}:`, err);
      }
    })
  );

  // Helper to draw authentic original icon without circular clipping or distortion
  const drawOriginalIcon = (x: number, type: string) => {
    const directKey = (type === 'twitter' || type === 'x') ? (iconCache['x'] ? 'x' : 'twitter') : type;
    const img = iconCache[directKey] || iconCache[type];
    if (img && img.naturalWidth > 0) {
      ctx.save();
      // Draw authentic 512x512 / crisp vector SVG icon preserving natural shape and transparency
      ctx.drawImage(img, x, iconY - iconRadius, finalIconDiam, finalIconDiam);
      ctx.restore();
      return;
    }

    const dataUri = customFooterSvgTone
      ? getCustomFooterSocialSvgDataUrl(type, customFooterSvgTone, bgColor)
      : SOCIAL_ICONS_DATA[type] || (type === 'twitter' ? SOCIAL_ICONS_DATA.x : undefined);
    if (dataUri) {
      const syncImg = new Image();
      syncImg.src = dataUri;
      if (syncImg.complete && syncImg.naturalWidth > 0) {
        ctx.save();
        ctx.drawImage(syncImg, x, iconY - iconRadius, finalIconDiam, finalIconDiam);
        ctx.restore();
        return;
      }
    }
  };

  const hasIndependentAlignments = Boolean(
    customFooterConfig && (
      customFooterConfig.channelNameAlign ||
      customFooterConfig.websiteAlign ||
      customFooterConfig.socialIconsAlign ||
      customFooterConfig.phoneAlign
    )
  );

  if (hasIndependentAlignments) {
    const drawSocialBlock = (startX: number) => {
      let x = startX;
      for (const iconType of icons) {
        drawOriginalIcon(x, iconType);
        x += finalIconDiam + finalIconSpacing;
      }
      if (icons.length > 0) x += Math.round(6 * scale);
      if (displayHandle) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textColor;
        ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
        ctx.fillText(displayHandle, x, iconY);
      }
    };

    const drawWebsiteBlock = (startX: number) => {
      let x = startX;
      const webImg = iconCache['website'];
      if (webImg && webImg.naturalWidth > 0) {
        ctx.drawImage(webImg, x, iconY - Math.round(finalWebIconWidth / 2), finalWebIconWidth, finalWebIconWidth);
      } else {
        const syncImg = new Image();
        syncImg.src = customFooterSvgTone ? getCustomFooterSocialSvgDataUrl('website', customFooterSvgTone, bgColor) : SOCIAL_ICONS_DATA.website;
        if (syncImg.complete && syncImg.naturalWidth > 0) {
          ctx.drawImage(syncImg, x, iconY - Math.round(finalWebIconWidth / 2), finalWebIconWidth, finalWebIconWidth);
        } else {
          ctx.fillStyle = isLightBg ? '#2563EB' : '#60A5FA';
          ctx.font = `${Math.round(baseFontSize * 0.9)}px Arial, sans-serif`;
          ctx.fillText('🌐', x, iconY);
        }
      }
      x += finalWebIconWidth + 6;
      ctx.fillStyle = textColor;
      ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
      ctx.fillText(cleanWebsite, x, iconY);
    };

    const drawPhoneBlock = (startX: number) => {
      let x = startX;
      const phoneImg = iconCache['whatsapp'];
      if (phoneImg && phoneImg.naturalWidth > 0) {
        ctx.drawImage(phoneImg, x, iconY - Math.round(finalPhoneIconWidth / 2), finalPhoneIconWidth, finalPhoneIconWidth);
      } else {
        const syncImg = new Image();
        syncImg.src = customFooterSvgTone ? getCustomFooterSocialSvgDataUrl('whatsapp', customFooterSvgTone, bgColor) : SOCIAL_ICONS_DATA.whatsapp;
        if (syncImg.complete && syncImg.naturalWidth > 0) {
          ctx.drawImage(syncImg, x, iconY - Math.round(finalPhoneIconWidth / 2), finalPhoneIconWidth, finalPhoneIconWidth);
        } else {
          ctx.fillStyle = isLightBg ? '#059669' : '#34D399';
          ctx.font = `${Math.round(baseFontSize * 0.9)}px Arial, sans-serif`;
          ctx.fillText('📞', x, iconY);
        }
      }
      x += finalPhoneIconWidth + 6;
      ctx.fillStyle = textColor;
      ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
      ctx.fillText(displayPhone, x, iconY);
    };

    const socialWidth = hasSocial ? finalIconsGroupWidth + (displayHandle ? Math.round(8 * scale) + finalHandleWidth : 0) : 0;
    const websiteWidth = cleanWebsite ? finalWebIconWidth + 6 + finalWebTextWidth : 0;
    const phoneWidth = cleanPhone ? finalPhoneIconWidth + 6 + finalPhoneTextWidth : 0;

    const leftItems: { width: number; draw: (x: number) => void }[] = [];
    const centerItems: { width: number; draw: (x: number) => void }[] = [];
    const rightItems: { width: number; draw: (x: number) => void }[] = [];

    const assignItem = (w: number, drawFn: (x: number) => void, align?: string) => {
      if (w <= 0) return;
      if (align === 'left') leftItems.push({ width: w, draw: drawFn });
      else if (align === 'right') rightItems.push({ width: w, draw: drawFn });
      else centerItems.push({ width: w, draw: drawFn });
    };

    assignItem(socialWidth, drawSocialBlock, customFooterConfig.socialIconsAlign || 'left');
    assignItem(websiteWidth, drawWebsiteBlock, customFooterConfig.websiteAlign || 'center');
    assignItem(phoneWidth, drawPhoneBlock, customFooterConfig.phoneAlign || 'right');

    const itemSpacing = Math.round((customFooterConfig.elementSpacing || 16) * scale);

    // Draw Left Items
    let curL = safeMarginX;
    for (const it of leftItems) {
      it.draw(curL);
      curL += it.width + itemSpacing;
    }

    // Draw Right Items
    const totalRightW = rightItems.reduce((acc, it) => acc + it.width, 0) + Math.max(0, rightItems.length - 1) * itemSpacing;
    let curR = width - safeMarginX - totalRightW;
    for (const it of rightItems) {
      it.draw(curR);
      curR += it.width + itemSpacing;
    }

    // Draw Center Items
    const totalCenterW = centerItems.reduce((acc, it) => acc + it.width, 0) + Math.max(0, centerItems.length - 1) * itemSpacing;
    let curC = Math.round((width - totalCenterW) / 2);
    for (const it of centerItems) {
      it.draw(curC);
      curC += it.width + itemSpacing;
    }

    ctx.restore();
    return;
  }

  // 1. Draw Social Icons
  for (const iconType of icons) {
    drawOriginalIcon(curX, iconType);
    curX += finalIconDiam + finalIconSpacing;
  }
  if (icons.length > 0) {
    curX += Math.round(6 * scale);
  }

  // 2. Draw Social Handle (if present in user profile)
  if (displayHandle) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
    ctx.fillText(displayHandle, curX, iconY);
    curX += finalHandleWidth;
  }

  // 3. Draw Separator and Website
  if (cleanWebsite) {
    if (hasSocial) {
      curX += finalSepMargin;
      ctx.fillStyle = separatorColor;
      ctx.font = `500 ${baseFontSize}px Arial, sans-serif`;
      ctx.fillText('|', curX, iconY);
      curX += finalSepWidth + finalSepMargin;
    }

    // Website icon (authentic uncropped SVG for custom footer, PNG for default)
    const webImg = iconCache['website'];
    if (webImg && webImg.naturalWidth > 0) {
      ctx.drawImage(webImg, curX, iconY - Math.round(finalWebIconWidth / 2), finalWebIconWidth, finalWebIconWidth);
    } else {
      const syncImg = new Image();
      syncImg.src = customFooterSvgTone ? getCustomFooterSocialSvgDataUrl('website', customFooterSvgTone, bgColor) : SOCIAL_ICONS_DATA.website;
      if (syncImg.complete && syncImg.naturalWidth > 0) {
        ctx.drawImage(syncImg, curX, iconY - Math.round(finalWebIconWidth / 2), finalWebIconWidth, finalWebIconWidth);
      } else {
        ctx.fillStyle = isLightBg ? '#2563EB' : '#60A5FA';
        ctx.font = `${Math.round(baseFontSize * 0.9)}px Arial, sans-serif`;
        ctx.fillText('🌐', curX, iconY);
      }
    }
    curX += finalWebIconWidth + 6;

    // Website text
    ctx.fillStyle = textColor;
    ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
    ctx.fillText(cleanWebsite, curX, iconY);
    curX += finalWebTextWidth;
  }

  // 4. Draw Separator and Phone Number
  if (cleanPhone) {
    if (hasSocial || cleanWebsite) {
      curX += finalSepMargin;
      ctx.fillStyle = separatorColor;
      ctx.font = `500 ${baseFontSize}px Arial, sans-serif`;
      ctx.fillText('|', curX, iconY);
      curX += finalSepWidth + finalSepMargin;
    }

    // Phone / WhatsApp icon (authentic uncropped, NO circular clip)
    const phoneImg = iconCache['whatsapp'];
    if (phoneImg && phoneImg.naturalWidth > 0) {
      ctx.drawImage(phoneImg, curX, iconY - Math.round(finalPhoneIconWidth / 2), finalPhoneIconWidth, finalPhoneIconWidth);
    } else {
      const syncImg = new Image();
      syncImg.src = customFooterSvgTone ? getCustomFooterSocialSvgDataUrl('whatsapp', customFooterSvgTone, bgColor) : SOCIAL_ICONS_DATA.whatsapp;
      if (syncImg.complete && syncImg.naturalWidth > 0) {
        ctx.drawImage(syncImg, curX, iconY - Math.round(finalPhoneIconWidth / 2), finalPhoneIconWidth, finalPhoneIconWidth);
      } else {
        ctx.fillStyle = isLightBg ? '#059669' : '#34D399';
        ctx.font = `${Math.round(baseFontSize * 0.9)}px Arial, sans-serif`;
        ctx.fillText('📞', curX, iconY);
      }
    }
    curX += finalPhoneIconWidth + 6;

    // Phone text
    ctx.fillStyle = textColor;
    ctx.font = `700 ${baseFontSize}px Arial, Helvetica, sans-serif`;
    ctx.fillText(displayPhone, curX, iconY);
    curX += finalPhoneTextWidth;
  }

  ctx.restore();
}

/**
 * html2canvas 1080x1350 Card Exporter
 * Generates an ultra-crisp 1080x1350 canvas directly from the DOM preview
 */
export async function generateCardCanvas(
  elementId: string = 'news-card-preview'
): Promise<HTMLCanvasElement> {
  const element =
    document.getElementById(elementId) ||
    document.getElementById('news-card-container') ||
    document.querySelector('[data-card-preview="true"]');
  if (!element) throw new Error('Preview element not found');

  const htmlElement = element as HTMLElement;

  // 1. Ensure fonts are loaded
  if (typeof document !== 'undefined' && (document as any).fonts && (document as any).fonts.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {}
  }

  // 2. Ensure all nested images are loaded
  const imgElements = Array.from(htmlElement.querySelectorAll('img'));
  if (imgElements.length > 0) {
    await Promise.all(
      imgElements.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
        });
      })
    );
  }

  // 3. Temporarily reset transform & border radius for true full-bleed output
  const origTransform = htmlElement.style.transform;
  const origBorderRadius = htmlElement.style.borderRadius;
  htmlElement.style.transform = 'none';
  htmlElement.style.borderRadius = '0px';

  try {
    const elemWidth = htmlElement.offsetWidth || 540;
    const elemHeight = htmlElement.offsetHeight || (elemWidth * 1.25);
    const ratio = elemHeight / elemWidth;
    const targetWidth = 1080;
    const targetHeight = ratio < 1.1 ? 1080 : ratio > 1.5 ? 1920 : 1350;
    const dynamicScale = targetWidth / elemWidth;

    // Pre-bake any data-top-blend images & inline loaded images to data URLs so html2canvas never drops masked/CORS photos
    const liveImgs = Array.from(htmlElement.querySelectorAll('img')) as HTMLImageElement[];
    const bakedSrcMap = new Map<number, string>();
    liveImgs.forEach((liveImg, idx) => {
      try {
        if (!liveImg.complete || liveImg.naturalWidth === 0) return;
        const hasTopBlend = Boolean(liveImg.closest('[data-top-blend="true"]'));
        const isExternal = liveImg.src && !liveImg.src.startsWith('data:') && !liveImg.src.startsWith('blob:');
        if (!hasTopBlend && !isExternal) return;
        const tmp = document.createElement('canvas');
        const cw = liveImg.naturalWidth;
        const ch = liveImg.naturalHeight;
        tmp.width = cw;
        tmp.height = ch;
        const tctx = tmp.getContext('2d');
        if (!tctx) return;
        tctx.drawImage(liveImg, 0, 0, cw, ch);
        if (hasTopBlend) {
          tctx.globalCompositeOperation = 'destination-in';
          const grad = tctx.createLinearGradient(0, 0, 0, ch);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.12, 'rgba(0,0,0,0.45)');
          grad.addColorStop(0.26, 'rgba(0,0,0,1)');
          grad.addColorStop(1, 'rgba(0,0,0,1)');
          tctx.fillStyle = grad;
          tctx.fillRect(0, 0, cw, ch);
          tctx.globalCompositeOperation = 'source-over';
        }
        bakedSrcMap.set(idx, tmp.toDataURL('image/png'));
      } catch {
        // Ignore tainted canvas; html2canvas will still attempt with useCORS
      }
    });

    const html2canvas = (await import('html2canvas')).default;
    const rawCanvas = await html2canvas(htmlElement, {
      scale: dynamicScale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#0a0a0a',
      logging: false,
      imageTimeout: 15000,
      onclone: (clonedDoc: Document) => {
        const clonedRoot =
          clonedDoc.getElementById(elementId) ||
          clonedDoc.getElementById('news-card-container') ||
          clonedDoc.querySelector('[data-card-preview="true"]');
        if (!clonedRoot) return;
        // Strip CSS mask-image (html2canvas hides masked elements) since top-edge fade is pre-baked onto the image
        const maskedEls = clonedRoot.querySelectorAll('[data-top-blend="true"]');
        maskedEls.forEach((el) => {
          const hEl = el as HTMLElement;
          hEl.style.webkitMaskImage = 'none';
          hEl.style.maskImage = 'none';
        });
        const clonedImgs = Array.from(clonedRoot.querySelectorAll('img')) as HTMLImageElement[];
        clonedImgs.forEach((cImg, idx) => {
          const baked = bakedSrcMap.get(idx);
          if (baked) {
            cImg.src = baked;
          }
        });
      },
    });

    // Create normalized target canvas (1080x1080 for 1:1, 1080x1350 for 4:5, 1080x1920 for 9:16)
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = targetWidth;
    finalCanvas.height = targetHeight;
    const ctx = finalCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(rawCanvas, 0, 0, targetWidth, targetHeight);
    }
    return finalCanvas;
  } finally {
    htmlElement.style.transform = origTransform;
    htmlElement.style.borderRadius = origBorderRadius;
  }
}

/**
 * Downloads a canvas as high-quality PNG or JPG, with blob support and routing to Android Gallery if running in Android app
 */
export function downloadCanvas(
  canvas: HTMLCanvasElement,
  filename: string = 'breaking-news.png',
  format: 'png' | 'jpeg' = 'png'
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    try {
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const quality = format === 'jpeg' ? 0.95 : 1.0;
      const finalExt = format === 'jpeg' ? '.jpg' : '.png';
      let cleanFilename = filename;
      if (!cleanFilename.toLowerCase().endsWith(finalExt)) {
        cleanFilename = cleanFilename.replace(/\.[^/.]+$/, '') + finalExt;
      }

      // For JPEG export: JPEG doesn't support alpha transparency.
      // Render onto an opaque solid white canvas to prevent black background or corrupt export
      let exportCanvas = canvas;
      if (format === 'jpeg') {
        const jpgCanvas = document.createElement('canvas');
        jpgCanvas.width = canvas.width;
        jpgCanvas.height = canvas.height;
        const jctx = jpgCanvas.getContext('2d');
        if (jctx) {
          jctx.fillStyle = '#FFFFFF';
          jctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
          jctx.drawImage(canvas, 0, 0);
          exportCanvas = jpgCanvas;
        }
      }

      // Safe Data URL generator with fallback
      const getSafeDataUrl = (): string | null => {
        try {
          return exportCanvas.toDataURL(mime, quality);
        } catch (e) {
          console.warn('Canvas toDataURL direct call warning:', e);
          try {
            return exportCanvas.toDataURL('image/png');
          } catch (e2) {
            console.warn('Canvas toDataURL fallback failed:', e2);
            return null;
          }
        }
      };

function triggerGraphicWelcomeReward() {
  if (typeof window === 'undefined') return;
  try {
    let email = '';
    const rawSession = localStorage.getItem('reporter_auth_session') || localStorage.getItem('ai_news_user');
    if (rawSession) {
      const u = JSON.parse(rawSession);
      email = u.email || '';
    }
    if (!email) return;

    // Call atomic first-time export reward endpoint
    fetch(getApiUrl('/api/rewards/first-time-export'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, type: 'graphic' }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.awarded) {
          window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
          setTimeout(() => {
            alert('🎉 बधाई! पहले ग्राफिक डाउनलोड पर आपको 500 वेलकम बोनस कॉइन्स मिले!');
          }, 500);
        }
      })
      .catch(() => {});

    // Also call legacy wallet endpoint for backward compatibility
    fetch(getApiUrl('/api/wallet/claim-welcome-reward'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, rewardType: 'graphic' }),
    }).catch(() => {});
  } catch {}
}

      // 1. Android Native Bridge integration (saves directly into Android MediaStore / Pictures Gallery)
      if (
        typeof window !== 'undefined' &&
        (window as any).AndroidBridge &&
        typeof (window as any).AndroidBridge.downloadImage === 'function'
      ) {
        try {
          const dataUrl = getSafeDataUrl();
          if (dataUrl) {
            (window as any).AndroidBridge.downloadImage(dataUrl, cleanFilename);
            triggerGraphicWelcomeReward();
            resolve(true);
            return;
          }
        } catch (bridgeErr) {
          console.warn('AndroidBridge call failed, falling back to browser download', bridgeErr);
        }
      }

      // 2. Blob-based object URL download (Primary Web strategy with mobile compatibility)
      let downloadTriggered = false;
      const isMobile = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

      if (typeof exportCanvas.toBlob === 'function') {
        try {
          exportCanvas.toBlob(
            async (blob) => {
              if (blob) {
                downloadTriggered = true;
                const objectUrl = URL.createObjectURL(blob);

                // Mobile-friendly download: try anchor click first
                try {
                  const link = document.createElement('a');
                  link.download = cleanFilename;
                  link.href = objectUrl;
                  link.style.display = 'none';
                  document.body.appendChild(link);
                  link.click();
                  setTimeout(() => {
                    if (link.parentNode) {
                      document.body.removeChild(link);
                    }
                  }, 1000);
                } catch (clickErr) {
                  console.warn('Anchor click failed:', clickErr);
                  // Mobile Web Share fallback
                  if (isMobile && navigator.share && navigator.canShare) {
                    try {
                      const file = new File([blob], cleanFilename, { type: mime });
                      if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                          files: [file],
                          title: cleanFilename,
                        });
                      }
                    } catch (shareErr) {
                      console.warn('Mobile share failed:', shareErr);
                    }
                  }
                }

                // Keep objectUrl alive for 60 seconds so mobile download managers can finish writing the file
                setTimeout(() => {
                  try {
                    URL.revokeObjectURL(objectUrl);
                  } catch {}
                }, 60000);

                triggerGraphicWelcomeReward();
                resolve(true);
              } else {
                fallbackDirectDownload();
              }
            },
            mime,
            quality
          );
        } catch (blobErr) {
          console.warn('canvas.toBlob threw, trying direct dataUrl fallback:', blobErr);
          fallbackDirectDownload();
        }
      } else {
        fallbackDirectDownload();
      }

      function fallbackDirectDownload() {
        if (downloadTriggered) return;
        try {
          const dataUrl = getSafeDataUrl();
          if (dataUrl) {
            downloadTriggered = true;
            const link = document.createElement('a');
            link.download = cleanFilename;
            link.href = dataUrl;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
              if (link.parentNode) {
                document.body.removeChild(link);
              }
            }, 1000);

            // On mobile devices where download attribute might be blocked, open in new tab
            if (isMobile) {
              setTimeout(() => {
                try {
                  const win = window.open(dataUrl, '_blank');
                  if (!win) {
                    window.location.href = dataUrl;
                  }
                } catch {}
              }, 400);
            }

            triggerGraphicWelcomeReward();
            resolve(true);
            return;
          }
        } catch (fallbackErr) {
          console.warn('Direct fallback failed:', fallbackErr);
        }
        reject(new Error('ग्राफ़िक इमेज तैयार करने में त्रुटि आई। कृपया फ़ोटो पुनः लोड कर डाउनलोड करें।'));
      }
    } catch (err) {
      console.error('downloadCanvas error:', err);
      reject(err);
    }
  });
}

if (typeof window !== 'undefined') {
  (window as any).__CANVAS_EXPORTER__ = {
    loadImage,
    renderCardToCanvas,
    generateCardCanvas,
    downloadCanvas,
  };
}

