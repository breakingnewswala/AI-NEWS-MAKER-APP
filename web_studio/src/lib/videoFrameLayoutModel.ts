// AI NEWS MAKER — Authoritative Shared Video Frame Layout Model
// Canonical source of truth for:
// 1. Master Admin Preview (DynamicFrameGeneratorModal)
// 2. Canvas Marking (DynamicFrameGeneratorModal)
// 3. End-User DOM Live Preview (VideoStudioWeb)
// 4. Snapshot Poster (VideoStudioWeb)
// 5. Video Recording Initialization & requestVideoFrameCallback Loop (VideoStudioWeb)
// 6. MP4 Video Export

import {
  VideoFrameConfig,
  NormalizedRect,
  DynamicAspectRatio,
  HeadlineBlockConfig,
  VideoRibbonLayer,
  VideoOverlayAsset,
  SafeZoneConfig,
  calculateDefaultVideoRect,
} from '../types/dynamicFrame';

export { calculateDefaultVideoRect };

/**
 * Clamps a NormalizedRect cleanly inside the configured screen Safe Zone (x, y, width, height)
 * so text headlines and graphic elements never exceed screen-safe margins.
 */
export function clampRectToSafeZone(
  rect: NormalizedRect,
  safeZone?: SafeZoneConfig | null
): NormalizedRect {
  if (!safeZone || !safeZone.enabled) {
    return {
      ...rect,
      x: Math.max(0, Math.min(98, Number(rect.x || 0))),
      y: Math.max(0, Math.min(98, Number(rect.y || 0))),
      width: Math.max(2, Math.min(100 - Math.max(0, Number(rect.x || 0)), Number(rect.width || 10))),
      height: Math.max(2, Math.min(100 - Math.max(0, Number(rect.y || 0)), Number(rect.height || 5))),
    };
  }
  const minX = Math.max(0, safeZone.leftMarginPct ?? 3);
  const maxRight = 100 - Math.max(0, safeZone.rightMarginPct ?? 3);
  const minY = Math.max(0, safeZone.topMarginPct ?? 3);
  const maxBottom = 100 - Math.max(0, safeZone.bottomMarginPct ?? 6.5);
  const availW = Math.max(4, maxRight - minX);
  const availH = Math.max(3, maxBottom - minY);
  const w = Math.max(2, Math.min(availW, Number(rect.width || 10)));
  const h = Math.max(2, Math.min(availH, Number(rect.height || 5)));
  const x = Math.max(minX, Math.min(maxRight - w, Number(rect.x || minX)));
  const y = Math.max(minY, Math.min(maxBottom - h, Number(rect.y || minY)));
  return {
    ...rect,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width: Math.round(w * 10) / 10,
    height: Math.round(h * 10) / 10,
  };
}

/**
 * Wraps text into at most `targetLines` (2 or 3) lines for Devanagari/Latin text.
 * - If the user explicitly typed manual line breaks (`\n`), preserves each manual line in place
 *   (sub-wrapping only if a single manual line overflows `maxCharsPerLine`).
 * - If single-line prose is supplied without manual `\n`, automatically balances words cleanly across `targetLines`.
 */
export function wrapBalancedHeadlineLines(text: string, maxCharsPerLine: number, targetLines: 2 | 3 = 3): string[] {
  const rawInput = String(text || '').replace(/\r\n/g, '\n');
  if (!rawInput.trim()) return [];

  const wrapSingleSegment = (seg: string, limit: number): string[] => {
    const cleanSeg = seg.replace(/\s+/g, ' ').trim();
    if (!cleanSeg) return [];
    const words = cleanSeg.split(' ');
    const out: string[] = [];
    let cur = '';
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if (candidate.length > limit && cur) {
        out.push(cur);
        cur = w;
      } else {
        cur = candidate;
      }
    }
    if (cur) out.push(cur);
    return out;
  };

  const explicitLines = rawInput
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (explicitLines.length > 1) {
    const out: string[] = [];
    for (const line of explicitLines) {
      if (out.length >= targetLines) break;
      const pieces = wrapSingleSegment(line, Math.max(8, maxCharsPerLine + 2));
      for (const piece of pieces) {
        if (out.length >= targetLines) break;
        out.push(piece);
      }
    }
    return out.slice(0, targetLines);
  }

  const clean = explicitLines[0] || '';
  if (!clean) return [];
  const words = clean.split(' ').filter(Boolean);
  const rawWrapped = wrapSingleSegment(clean, maxCharsPerLine);

  // Determine natural desired line count capped by targetLines
  const desiredCount = Math.min(targetLines, Math.max(rawWrapped.length, 1));
  if (desiredCount <= 1 || words.length <= 1) return rawWrapped.slice(0, targetLines);

  // If words count <= desiredCount, 1 word per line up to words.length
  if (words.length <= desiredCount) {
    return words.slice(0, targetLines);
  }

  // Optimal balanced DP partition into k = desiredCount lines (prevents single-word orphan tails like "देगी")
  const n = words.length;
  const k = desiredCount;
  const totalLen = clean.length;
  const ideal = totalLen / k;

  const lineLen = (i: number, j: number): number => {
    let s = j - i - 1; // spaces
    for (let t = i; t < j; t++) s += words[t].length;
    return s;
  };

  // dp[line][idx] = min cost to format words[idx..n) into `line` lines
  const INF = 1e12;
  const dp: number[][] = Array.from({ length: k + 1 }, () => Array(n + 1).fill(INF));
  const nextBreak: number[][] = Array.from({ length: k + 1 }, () => Array(n + 1).fill(-1));
  dp[0][n] = 0;

  for (let linesLeft = 1; linesLeft <= k; linesLeft++) {
    for (let i = 0; i <= n - linesLeft; i++) {
      for (let j = i + 1; j <= n - (linesLeft - 1); j++) {
        const len = lineLen(i, j);
        // Allow gentle overflow only if even a single word exceeds maxCharsPerLine
        const hardLimit = Math.max(maxCharsPerLine + 4, Math.ceil(ideal * 1.55));
        if (j > i + 1 && len > hardLimit) continue;

        const overflow = len > maxCharsPerLine ? (len - maxCharsPerLine) * 80 : 0;
        const diff = len - ideal;
        let cost = diff * diff + overflow;

        // Heavily penalize single short orphan word on the last line when total words >= k + 1
        if (linesLeft === 1 && n >= k + 1 && j - i === 1 && len < Math.max(8, ideal * 0.55)) {
          cost += 2500;
        }
        // Prefer slightly shorter final line over top-heavy 1-word top or 1-word tail
        if (linesLeft === k && n >= k + 1 && j - i === 1 && len < Math.max(7, ideal * 0.48)) {
          cost += 1200;
        }

        const total = cost + dp[linesLeft - 1][j];
        if (total < dp[linesLeft][i]) {
          dp[linesLeft][i] = total;
          nextBreak[linesLeft][i] = j;
        }
      }
    }
  }

  if (dp[k][0] < INF / 2) {
    const balanced: string[] = [];
    let curIdx = 0;
    for (let rem = k; rem >= 1; rem--) {
      const nb = nextBreak[rem][curIdx];
      if (nb <= curIdx) break;
      balanced.push(words.slice(curIdx, nb).join(' '));
      curIdx = nb;
    }
    if (balanced.length > 0 && curIdx === n) {
      return balanced.slice(0, targetLines);
    }
  }

  return rawWrapped.slice(0, targetLines);
}

let _headlineMeasureCtx: CanvasRenderingContext2D | null = null;
function getHeadlineMeasureCtx(): CanvasRenderingContext2D | null {
  if (_headlineMeasureCtx) return _headlineMeasureCtx;
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    _headlineMeasureCtx = c.getContext('2d');
  } catch {
    _headlineMeasureCtx = null;
  }
  return _headlineMeasureCtx;
}

/**
 * Pixel-accurate DOM headline fitter: wraps text into balanced lines using
 * `wrapBalancedHeadlineLines` and shrinks fontPx if needed so NO line overflows
 * `availWidthPx` and triggers an unbalanced secondary browser wrap.
 */
export function fitBalancedDomHeadlineLines(opts: {
  text: string;
  maxLines: 2 | 3;
  availWidthPx: number;
  startFontPx: number;
  minFontPx?: number;
  fontFamily?: string;
  wordSpacingPx?: number;
  letterSpacingEm?: number;
}): { lines: string[]; fontPx: number } {
  const {
    text,
    maxLines,
    availWidthPx,
    startFontPx,
    minFontPx = 12,
    fontFamily = 'Noto Sans Devanagari',
    wordSpacingPx = 0,
    letterSpacingEm = 0,
  } = opts;
  const cleanText = String(text || '').replace(/\r\n/g, '\n').trim();
  const safeAvailW = Math.max(120, availWidthPx);
  const ctx = getHeadlineMeasureCtx();

  let fontPx = Math.max(minFontPx, Math.round(startFontPx));
  const computeLines = (sz: number) => {
    const approxChars = Math.max(8, Math.floor(safeAvailW / Math.max(6, sz * 0.48)));
    return wrapBalancedHeadlineLines(cleanText, approxChars, maxLines);
  };

  let lines = computeLines(fontPx);
  if (!ctx) {
    return { lines, fontPx };
  }

  const measureLineWidth = (line: string, sz: number): number => {
    const trimmed = line.trim();
    if (!trimmed) return 0;
    ctx.font = `900 ${sz}px "${fontFamily}", "Noto Sans Devanagari", "Baloo 2", Arial, sans-serif`;
    const words = trimmed.split(/\s+/).filter(Boolean);
    const baseW = ctx.measureText(trimmed).width;
    const extraWordGap = Math.max(0, words.length - 1) * Math.max(0, wordSpacingPx);
    const extraLetterGap = trimmed.length * sz * Math.max(0, letterSpacingEm);
    return baseW + extraWordGap + extraLetterGap;
  };

  while (fontPx > minFontPx) {
    const fitsAll =
      lines.length <= maxLines &&
      lines.every((ln) => measureLineWidth(ln, fontPx) <= safeAvailW);
    if (fitsAll) break;
    fontPx -= 1;
    lines = computeLines(fontPx);
  }

  return { lines, fontPx };
}

/**
 * Generates an evenodd CSS polygon clipPath that cuts a transparent window over `videoRect`
 * so an opaque frame overlay PNG/image can wrap header/headline/footer areas without covering <video>.
 */
export function getInverseVideoCutoutClipPath(
  videoRect?: NormalizedRect | null,
  secondaryVideoRect?: NormalizedRect | null
): string | undefined {
  if (!videoRect) return undefined;
  const x1 = Math.max(0, Math.min(100, Number(videoRect.x || 0)));
  const y1 = Math.max(0, Math.min(100, Number(videoRect.y || 0)));
  const x2 = Math.max(x1, Math.min(100, x1 + Number(videoRect.width || 100)));
  const y2 = Math.max(y1, Math.min(100, y1 + Number(videoRect.height || 100)));
  if (x2 - x1 <= 0.5 || y2 - y1 <= 0.5) return undefined;
  let holes = `${x1}% ${y1}%, ${x1}% ${y2}%, ${x2}% ${y2}%, ${x2}% ${y1}%, ${x1}% ${y1}%`;
  if (secondaryVideoRect && Number(secondaryVideoRect.width || 0) > 0.5 && Number(secondaryVideoRect.height || 0) > 0.5) {
    const sx1 = Math.max(0, Math.min(100, Number(secondaryVideoRect.x || 0)));
    const sy1 = Math.max(0, Math.min(100, Number(secondaryVideoRect.y || 0)));
    const sx2 = Math.max(sx1, Math.min(100, sx1 + Number(secondaryVideoRect.width || 100)));
    const sy2 = Math.max(sy1, Math.min(100, sy1 + Number(secondaryVideoRect.height || 100)));
    holes += `, 0% 0%, ${sx1}% ${sy1}%, ${sx1}% ${sy2}%, ${sx2}% ${sy2}%, ${sx2}% ${sy1}%, ${sx1}% ${sy1}%`;
  }
  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${holes})`;
}

const TRANSPARENT_WINDOW_CACHE = new WeakMap<HTMLImageElement, Map<string, boolean>>();

/**
 * Probes the interior of `videoRect` in `img` (once per image+rect) to detect
 * whether the uploaded PNG artwork already contains a transparent chroma/cutout window.
 */
export function hasTransparentVideoWindow(
  img: HTMLImageElement | null | undefined,
  videoRect?: NormalizedRect | null
): boolean {
  if (!img || !img.complete || img.naturalWidth === 0 || typeof document === 'undefined') return false;
  const rx = Math.round((videoRect?.x ?? 10) * 10) / 10;
  const ry = Math.round((videoRect?.y ?? 20) * 10) / 10;
  const rw = Math.round((videoRect?.width ?? 80) * 10) / 10;
  const rh = Math.round((videoRect?.height ?? 60) * 10) / 10;
  const cacheKey = `${rx}_${ry}_${rw}_${rh}`;

  let innerMap = TRANSPARENT_WINDOW_CACHE.get(img);
  if (innerMap && innerMap.has(cacheKey)) {
    return innerMap.get(cacheKey)!;
  }

  let hasAlphaWindow = false;
  try {
    const probeW = Math.min(160, Math.max(40, img.naturalWidth));
    const probeH = Math.max(40, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * probeW));
    const c = document.createElement('canvas');
    c.width = probeW;
    c.height = probeH;
    const pctx = c.getContext('2d', { willReadFrequently: true });
    if (pctx) {
      pctx.drawImage(img, 0, 0, probeW, probeH);
      const startX = Math.max(0, Math.floor(((rx + rw * 0.25) / 100) * probeW));
      const endX = Math.min(probeW - 1, Math.floor(((rx + rw * 0.75) / 100) * probeW));
      const startY = Math.max(0, Math.floor(((ry + rh * 0.25) / 100) * probeH));
      const endY = Math.min(probeH - 1, Math.floor(((ry + rh * 0.75) / 100) * probeH));
      if (endX > startX && endY > startY) {
        const sampleW = endX - startX + 1;
        const sampleH = endY - startY + 1;
        const data = pctx.getImageData(startX, startY, sampleW, sampleH).data;
        let transparentHits = 0;
        const step = Math.max(1, Math.floor(data.length / (4 * 36)));
        for (let i = 3; i < data.length; i += 4 * step) {
          if (data[i] < 200) {
            transparentHits++;
            if (transparentHits >= 2) {
              hasAlphaWindow = true;
              break;
            }
          }
        }
      }
    }
  } catch {
    hasAlphaWindow = false;
  }

  if (!innerMap) {
    innerMap = new Map();
    TRANSPARENT_WINDOW_CACHE.set(img, innerMap);
  }
  innerMap.set(cacheKey, hasAlphaWindow);
  return hasAlphaWindow;
}

/**
 * Draws an overlay artwork image onto Canvas.
 * - If the PNG already has a transparent cutout window inside `videoRect`, renders full overlay
 *   directly ON TOP of the video without rectangular clipping so curved borders wrap cleanly.
 * - If the overlay is opaque (no alpha cutout), punches out `videoRect` via `evenodd` clip so video stays visible.
 */
export function drawOverlayWithVideoCutout(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
  videoRect?: NormalizedRect | null,
  secondaryVideoRect?: NormalizedRect | null
): void {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const pngHasAlphaCutout1 = hasTransparentVideoWindow(img, videoRect);
  const hasSecondary = Boolean(secondaryVideoRect && secondaryVideoRect.width > 0.5 && secondaryVideoRect.height > 0.5);
  const pngHasAlphaCutout2 = hasSecondary ? hasTransparentVideoWindow(img, secondaryVideoRect) : true;
  ctx.save();
  if ((!pngHasAlphaCutout1 && videoRect && videoRect.width > 0.5 && videoRect.height > 0.5) || (hasSecondary && !pngHasAlphaCutout2)) {
    ctx.beginPath();
    ctx.rect(0, 0, canvasWidth, canvasHeight);
    if (!pngHasAlphaCutout1 && videoRect && videoRect.width > 0.5 && videoRect.height > 0.5) {
      ctx.rect(
        (videoRect.x / 100) * canvasWidth,
        (videoRect.y / 100) * canvasHeight,
        (videoRect.width / 100) * canvasWidth,
        (videoRect.height / 100) * canvasHeight
      );
    }
    if (hasSecondary && !pngHasAlphaCutout2 && secondaryVideoRect) {
      ctx.rect(
        (secondaryVideoRect.x / 100) * canvasWidth,
        (secondaryVideoRect.y / 100) * canvasHeight,
        (secondaryVideoRect.width / 100) * canvasWidth,
        (secondaryVideoRect.height / 100) * canvasHeight
      );
    }
    ctx.clip('evenodd');
  }
  ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
  ctx.restore();
}

function normalizeHighlightToken(tok: string): string {
  return (tok || '').trim().replace(/[.,:;!?।\-"'“”‘’()]/g, '').toLowerCase();
}

/**
 * Splits a single line of headline text into word tokens with highlight boolean flags,
 * supporting both individual words and multi-word highlight phrases.
 */
export function parseHeadlineTokensWithHighlight(
  lineText: string,
  highlightWords: string[] = []
): { text: string; highlighted: boolean }[] {
  const words = (lineText || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const cleanHighlights = highlightWords.map(normalizeHighlightToken).filter(Boolean);
  if (cleanHighlights.length === 0) {
    return words.map((w) => ({ text: w, highlighted: false }));
  }

  const singleSet = new Set(cleanHighlights.filter((h) => !h.includes(' ')));
  const multiPhrases = cleanHighlights.filter((h) => h.includes(' ')).map((p) => p.split(/\s+/));

  const flags = new Array<boolean>(words.length).fill(false);
  const normWords = words.map(normalizeHighlightToken);

  for (let i = 0; i < words.length; i++) {
    if (singleSet.has(normWords[i])) {
      flags[i] = true;
    }
    for (const phrase of multiPhrases) {
      if (i + phrase.length <= words.length) {
        let matched = true;
        for (let k = 0; k < phrase.length; k++) {
          if (normWords[i + k] !== phrase[k]) {
            matched = false;
            break;
          }
        }
        if (matched) {
          for (let k = 0; k < phrase.length; k++) flags[i + k] = true;
        }
      }
    }
  }

  return words.map((text, idx) => ({ text, highlighted: flags[idx] }));
}

const DEFAULT_HIGHLIGHT_STOP_WORDS = new Set([
  'में', 'के', 'की', 'का', 'से', 'को', 'ने', 'पर', 'और', 'या', 'भी', 'तो', 'ही',
  'है', 'हैं', 'था', 'थी', 'थे', 'हो', 'हुई', 'हुआ', 'हुए', 'होंगे', 'कर', 'करने',
  'किया', 'गया', 'गई', 'गए', 'रहा', 'रही', 'रहे', 'यह', 'वह', 'इस', 'उस', 'एक',
  'अब', 'नहीं', 'बाद', 'तक', 'लिए', 'साथ', 'अन्य', 'कई', 'जब', 'तब', 'कहा', 'बताया',
  'in', 'on', 'at', 'of', 'for', 'to', 'the', 'a', 'an', 'and', 'or', 'is', 'are', 'with',
]);

/**
 * Picks 1-2 meaningful content words from a headline so newly loaded / selected headlines
 * automatically showcase word highlights in the active frame's highlight color.
 */
export function extractDefaultHighlightWords(headlineText: string, maxWords: number = 2): string[] {
  const words = (headlineText || '').replace(/\n+/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxWords <= 0) return [];

  const candidates = words
    .map((w, idx) => ({
      raw: w,
      clean: normalizeHighlightToken(w),
      idx,
    }))
    .filter((item) => item.clean.length >= 2 && !DEFAULT_HIGHLIGHT_STOP_WORDS.has(item.clean));

  if (candidates.length === 0) {
    const first = words[0]?.trim();
    return first ? [first] : [];
  }

  const picked: string[] = [];
  const seenClean = new Set<string>();
  const preferredPool = candidates.filter((c) => c.clean.length >= 3 || /\d/.test(c.clean));
  const pool = preferredPool.length > 0 ? preferredPool : candidates;

  if (pool.length === 1) {
    return [pool[0].raw];
  }

  const midIdx = Math.min(pool.length - 1, Math.floor(pool.length / 2));
  const firstPick = pool[Math.min(1, pool.length - 1)] || pool[0];
  picked.push(firstPick.raw);
  seenClean.add(firstPick.clean);

  if (maxWords >= 2) {
    const secondPick =
      pool.find((c) => !seenClean.has(c.clean) && c.idx > firstPick.idx) ||
      pool[midIdx] ||
      pool.find((c) => !seenClean.has(c.clean));
    if (secondPick && !seenClean.has(secondPick.clean)) {
      picked.push(secondPick.raw);
    }
  }
  return picked.slice(0, maxWords);
}

/**
 * Computes canonical percentage coordinates for Video Watermark shared 1:1 between
 * Frame Generator layout, Live DOM Preview, Snapshot, and 1080p MP4 Export.
 * Default placement: centered horizontally and ~20% below vertical center of video area.
 */
export function resolveEffectiveWatermarkRect(
  vConf?: Partial<VideoFrameConfig> | null,
  watermarkOffsetY: number = 0,
  watermarkOffsetX: number = 0
): NormalizedRect {
  const raw = vConf?.watermarkRect;
  const isLegacyUnplacedStub =
    raw &&
    ((Number(raw.x) === 80 && Number(raw.y) === 35 && Number(raw.width) === 15 && Number(raw.height) === 3) ||
      (Number(raw.x) === 32 && Number(raw.y) === 46 && Number(raw.width) === 36 && Number(raw.height) === 10) ||
      (Number(raw.x) === 35 && Number(raw.y) === 48 && Number(raw.width) === 30 && Number(raw.height) === 6));
  const vWin = vConf?.videoRect || { x: 0, y: 0, width: 100, height: 100 };
  const targetDefaultH = Math.max(9, Math.min(18, Number(vWin.height || 100) * 0.14));
  // Center is at 50%; ~20% below center puts watermark center near 70% of videoRect height
  const defaultBelowCenterTop = Math.min(
    Number(vWin.y || 0) + Number(vWin.height || 100) - targetDefaultH - 3,
    Number(vWin.y || 0) + Number(vWin.height || 100) * 0.70 - targetDefaultH / 2
  );
  const centeredFallback: NormalizedRect = {
    x: Number(vWin.x || 0) + Number(vWin.width || 100) * 0.30,
    y: Math.max(Number(vWin.y || 0) + 4, defaultBelowCenterTop),
    width: Math.max(28, Number(vWin.width || 100) * 0.40),
    height: targetDefaultH,
  };
  const base =
    !isLegacyUnplacedStub && raw && Number(raw.width) > 1 && Number(raw.height) > 0.5
      ? raw
      : centeredFallback;

  const targetW = Math.max(22, Math.min(60, Number(base.width || 36)));
  const targetH = Math.max(7, Math.min(28, Number(base.height || 10)));
  const centerX = Number(base.x || 32) + Number(base.width || 36) / 2;
  const baseCenterY = Number(base.y || 64) + Number(base.height || 10) / 2;
  const offsetXPct = (Number(watermarkOffsetX || 0) / 720) * 100;
  const offsetYPct = (Number(watermarkOffsetY || 0) / 1080) * 100;

  const finalX = Math.max(2, Math.min(100 - targetW - 2, centerX - targetW / 2 + offsetXPct));
  const finalY = Math.max(2, Math.min(100 - targetH - 2, baseCenterY - targetH / 2 + offsetYPct));

  return {
    x: Math.round(finalX * 100) / 100,
    y: Math.round(finalY * 100) / 100,
    width: Math.round(targetW * 100) / 100,
    height: Math.round(targetH * 100) / 100,
  };
}

/**
 * Renders a single line of Devanagari/Latin headline text onto Canvas with per-word highlight coloring
 * and optional extra inter-word spacing so matras and words never touch or overlap.
 */
export function drawHighlightedHeadlineLine(
  ctx: CanvasRenderingContext2D,
  lineText: string,
  centerX: number,
  centerY: number,
  baseColor: string,
  highlightColor: string,
  highlightWords: string[] = [],
  maxLineWidth?: number,
  wordGapPx: number = 4
): void {
  const tokens = parseHeadlineTokensWithHighlight(lineText, highlightWords);
  if (tokens.length === 0) return;

  const extraWordGap = Math.max(0, Number.isFinite(wordGapPx) ? wordGapPx : 0);
  const hasAnyHighlight = tokens.some((t) => t.highlighted);
  if (!hasAnyHighlight && extraWordGap <= 0.1) {
    ctx.fillStyle = baseColor;
    ctx.textAlign = 'center';
    ctx.fillText(lineText.trim(), centerX, centerY, maxLineWidth);
    return;
  }

  const spaceW = ctx.measureText(' ').width + extraWordGap;
  const widths = tokens.map((t) => ctx.measureText(t.text).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
  const xScale = maxLineWidth && totalW > maxLineWidth ? maxLineWidth / totalW : 1;

  ctx.save();
  ctx.textAlign = 'left';
  if (xScale < 1) {
    ctx.translate(centerX, 0);
    ctx.scale(xScale, 1);
    ctx.translate(-centerX, 0);
  }
  let curX = centerX - totalW / 2;
  for (let i = 0; i < tokens.length; i++) {
    ctx.fillStyle = tokens[i].highlighted ? (highlightColor || '#FFE600') : baseColor;
    ctx.fillText(tokens[i].text, curX, centerY);
    curX += widths[i] + spaceW;
  }
  ctx.restore();
}

export interface NormalizedVideoLayout {
  config: VideoFrameConfig;
  canvasAspect: DynamicAspectRatio;
  canvasWidth: number;
  canvasHeight: number;
  layers: VideoLayoutLayer[];
}

export type VideoLayerType =
  | 'video'
  | 'ribbon'
  | 'overlay'
  | 'logo'
  | 'location'
  | 'date'
  | 'headline_single'
  | 'headline_block'
  | 'watermark'
  | 'footer';

export interface VideoLayoutLayer {
  id: string;
  type: VideoLayerType;
  name: string;
  rect: NormalizedRect;
  zIndex: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  data: any;
}

/**
 * Validates whether a NormalizedRect has valid coordinates within 0..100% canvas space.
 */
export function validateVideoFrameGeometry(rect?: Partial<NormalizedRect> | null): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!rect) {
    errors.push('Rectangle is null or undefined');
    return { valid: false, errors };
  }
  if (typeof rect.x !== 'number' || isNaN(rect.x)) errors.push('rect.x must be a valid number');
  if (typeof rect.y !== 'number' || isNaN(rect.y)) errors.push('rect.y must be a valid number');
  if (typeof rect.width !== 'number' || isNaN(rect.width) || rect.width <= 0) errors.push('rect.width must be > 0');
  if (typeof rect.height !== 'number' || isNaN(rect.height) || rect.height <= 0) errors.push('rect.height must be > 0');

  return { valid: errors.length === 0, errors };
}

/**
 * Normalizes a single HeadlineBlockConfig object, ensuring canonical `rect` geometry
 * and migrating legacy properties like `bgColor` -> `backgroundColor` and flat x, y coordinates.
 */
export function normalizeHeadlineBlock(b: any = {}, idx: number = 0): HeadlineBlockConfig {
  const rect: NormalizedRect = b.rect && typeof b.rect.width === 'number'
    ? {
        x: Number(b.rect.x || 0),
        y: Number(b.rect.y || 0),
        width: Number(b.rect.width || 86),
        height: Number(b.rect.height || 8),
      }
    : {
        x: Number(b.x ?? 7),
        y: Number(b.y ?? (68 + idx * 9)),
        width: Number(b.width ?? 86),
        height: Number(b.height ?? 8),
      };

  const bg = b.backgroundColor || b.bgColor || (idx === 0 ? '#b91c1c' : idx === 1 ? '#047857' : '#1e3a8a');

  return {
    id: String(b.id || `block_${idx + 1}`),
    name: String(b.name || b.role || `ब्लॉक #${idx + 1}`),
    role: String(b.role || (idx === 0 ? 'headline' : idx === 1 ? 'subheadline' : 'kicker')),
    rect,
    text: String(b.text || ''),
    fontFamily: String(b.fontFamily || 'Noto Sans Devanagari'),
    fontSize: Number(b.fontSize || (idx === 0 ? 32 : 24)),
    fontWeight: String(b.fontWeight || 'bold'),
    textColor: String(b.textColor || '#ffffff'),
    highlightColor: b.highlightColor ? String(b.highlightColor) : undefined,
    backgroundColor: bg,
    bgColor: bg,
    alignment: (b.alignment === 'left' || b.alignment === 'right') ? b.alignment : 'center',
    maxLines: b.maxLines === 3 ? 3 : b.maxLines === 2 ? 2 : 1,
    lineHeight: Number(b.lineHeight || 1.3),
    rotation: Number(b.rotation || 0),
    visible: b.visible !== false,
    zIndex: Number(b.zIndex ?? (20 + idx)),
    // Flat coordinates for backward compatibility
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Normalizes a single VideoRibbonLayer object with canonical `rect` geometry.
 */
export function normalizeVideoRibbonLayer(r: any = {}, idx: number = 0): VideoRibbonLayer {
  const rect: NormalizedRect = r.rect && typeof r.rect.width === 'number'
    ? {
        x: Number(r.rect.x || 0),
        y: Number(r.rect.y || 0),
        width: Number(r.rect.width || 100),
        height: Number(r.rect.height || 6),
      }
    : {
        x: Number(r.x ?? 0),
        y: Number(r.y ?? (58 + idx * 7)),
        width: Number(r.width ?? 100),
        height: Number(r.height ?? 6),
      };

  return {
    id: String(r.id || `ribbon_${idx + 1}`),
    ribbonId: String(r.ribbonId || r.id || 'ribbon_breaking_red'),
    name: String(r.name || `रिबन #${idx + 1}`),
    customRibbonUrl: r.customRibbonUrl ? String(r.customRibbonUrl) : undefined,
    rect,
    backgroundColor: String(r.backgroundColor || '#dc2626'),
    textColor: String(r.textColor || '#ffffff'),
    text: String(r.text || 'BREAKING NEWS'),
    fontSize: Number(r.fontSize || 14),
    visible: r.visible !== false,
    zIndex: Number(r.zIndex ?? (12 + idx)),
    rotation: Number(r.rotation || 0),
    isAnimatedGif: Boolean(r.isAnimatedGif),
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Normalizes a raw or partial videoConfig into an authoritative VideoFrameConfig contract,
 * automatically migrating legacy fields (e.g., 'multi' -> 'multiple', flat x/y/width/height -> rect,
 * locationBadgeRect -> locationRect, bgColor -> backgroundColor).
 */
export function normalizeVideoConfig(
  rawV: any = {},
  canvasRatio: DynamicAspectRatio = '9:16',
  fallbackTextSlotRect?: NormalizedRect
): VideoFrameConfig {
  const is916 = canvasRatio === '9:16';
  const displayMode: 'fit' | 'crop' = rawV.displayMode === 'crop' ? 'crop' : 'fit';
  const videoWindowAspectRatio = rawV.videoWindowAspectRatio || (is916 ? '9:16' : '16:9');

  // Video Window Rectangle
  const videoRect: NormalizedRect = rawV.videoRect && typeof rawV.videoRect.width === 'number'
    ? {
        x: Number(rawV.videoRect.x || 0),
        y: Number(rawV.videoRect.y || 0),
        width: Number(rawV.videoRect.width || 100),
        height: Number(rawV.videoRect.height || 100),
      }
    : calculateDefaultVideoRect(canvasRatio, videoWindowAspectRatio, 'center');

  // Footer Placement & Rectangle (sleek 5.4% strip height; slim oversized 8% defaults automatically)
  const footerPosition = rawV.footerPosition || 'bottom';
  const defaultFooterRect: NormalizedRect = footerPosition === 'top' || footerPosition === 'header'
    ? { x: 0, y: 0, width: 100, height: 5.4 }
    : { x: 0, y: 94.6, width: 100, height: 5.4 };

  const rawFooterH = rawV.footerRect && typeof rawV.footerRect.height === 'number' ? Number(rawV.footerRect.height) : defaultFooterRect.height;
  const rawFooterY = rawV.footerRect && typeof rawV.footerRect.y === 'number' ? Number(rawV.footerRect.y) : defaultFooterRect.y;
  const isOversizedDefault8 = Math.abs(rawFooterH - 8) < 0.05 && (rawFooterY <= 0.1 || Math.abs(rawFooterY - 92) < 0.2 || Math.abs(rawFooterY - 8) < 0.2);
  const slimmedH = isOversizedDefault8 ? 5.6 : rawFooterH;
  const slimmedY = isOversizedDefault8 && Math.abs(rawFooterY - 92) < 0.2 ? 94.4 : rawFooterY;

  const footerRect: NormalizedRect = rawV.footerRect && typeof rawV.footerRect.width === 'number'
    ? {
        x: Number(rawV.footerRect.x ?? defaultFooterRect.x),
        y: slimmedY,
        width: Number(rawV.footerRect.width ?? defaultFooterRect.width),
        height: slimmedH,
      }
    : defaultFooterRect;

  // Headline Mode: Canonical values are strictly 'single' | 'multiple'
  const rawHMode = String(rawV.headlineMode || '').toLowerCase().trim();
  const headlineMode: 'single' | 'multiple' = (rawHMode === 'multiple' || rawHMode === 'multi') ? 'multiple' : 'single';
  const headlineLineCount: 2 | 3 = rawV.headlineLineCount === 3 ? 3 : 2;

  // Authoritative Single Headline Rectangle (generous height for Devanagari matras)
  const defaultHeadlineRect: NormalizedRect = footerPosition === 'bottom'
    ? { x: 3, y: Math.max(50, Math.round(footerRect.y - (headlineLineCount === 3 ? 18 : 14) - 2)), width: 94, height: headlineLineCount === 3 ? 17 : 13 }
    : { x: 3, y: 80, width: 94, height: headlineLineCount === 3 ? 17 : 13 };

  const headlineRect: NormalizedRect = rawV.headlineRect && typeof rawV.headlineRect.width === 'number'
    ? {
        x: Number(rawV.headlineRect.x),
        y: Number(rawV.headlineRect.y),
        width: Number(rawV.headlineRect.width),
        height: Number(rawV.headlineRect.height),
      }
    : (fallbackTextSlotRect && typeof fallbackTextSlotRect.width === 'number'
        ? { ...fallbackTextSlotRect }
        : defaultHeadlineRect);

  // Headline Blocks (Multi-headline)
  const rawBlocks = Array.isArray(rawV.headlineBlocks) ? rawV.headlineBlocks : [];
  const headlineBlocks: HeadlineBlockConfig[] = rawBlocks.map((b: any, idx: number) =>
    normalizeHeadlineBlock(b, idx)
  );

  // Ribbon Layers
  const rawRibbons = Array.isArray(rawV.ribbonLayers) ? rawV.ribbonLayers : [];
  const ribbonLayers: VideoRibbonLayer[] = rawRibbons.map((r: any, idx: number) =>
    normalizeVideoRibbonLayer(r, idx)
  );

  // Overlay Assets (PNG / GIF)
  const rawOverlays = Array.isArray(rawV.overlayAssets) ? rawV.overlayAssets : [];
  const overlayAssets: VideoOverlayAsset[] = rawOverlays.map((o: any, idx: number) => {
    const rect: NormalizedRect = o.rect && typeof o.rect.width === 'number'
      ? {
          x: Number(o.rect.x || 0),
          y: Number(o.rect.y || 0),
          width: Number(o.rect.width || 20),
          height: Number(o.rect.height || 20),
        }
      : {
          x: Number(o.x ?? 75),
          y: Number(o.y ?? 10),
          width: Number(o.width ?? 20),
          height: Number(o.height ?? 20),
        };

    return {
      id: String(o.id || `overlay_${idx + 1}`),
      name: String(o.name || `ओवरले #${idx + 1}`),
      url: String(o.url || ''),
      mediaType: (o.mediaType === 'gif' || (o.url && String(o.url).endsWith('.gif'))) ? 'gif' : 'png',
      rect,
      visible: o.visible !== false,
      zIndex: Number(o.zIndex ?? (14 + idx)),
      rotation: Number(o.rotation || 0),
      opacity: Number(o.opacity ?? 1),
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    };
  });

  // Location Rectangle
  const rawLoc = rawV.locationRect || rawV.locationBadgeRect;
  const locationRect: NormalizedRect = rawLoc && typeof rawLoc.width === 'number'
    ? {
        x: Number(rawLoc.x),
        y: Number(rawLoc.y),
        width: Number(rawLoc.width),
        height: Number(rawLoc.height),
      }
    : { x: 68, y: 3, width: 28, height: 4.5 };

  // Logo Rectangle & Attributes
  const rawLogoRect = rawV.logoRect;
  const logoRect: NormalizedRect = rawLogoRect && typeof rawLogoRect.width === 'number'
    ? {
        x: Number(rawLogoRect.x),
        y: Number(rawLogoRect.y),
        width: Number(rawLogoRect.width),
        height: Number(rawLogoRect.height),
      }
    : { x: 3, y: 3, width: 16, height: 6 };

  const logoType: 'png' | 'gif' = (rawV.logoType === 'gif' || (rawV.logoUrl && String(rawV.logoUrl).endsWith('.gif'))) ? 'gif' : 'png';

  // Date Stamp
  const rawDateRect = rawV.dateRect;
  const dateRect: NormalizedRect = rawDateRect && typeof rawDateRect.width === 'number'
    ? {
        x: Number(rawDateRect.x),
        y: Number(rawDateRect.y),
        width: Number(rawDateRect.width),
        height: Number(rawDateRect.height),
      }
    : { x: 40, y: 3, width: 25, height: 5 };

  // Watermark
  const rawWatermarkRect = rawV.watermarkRect;
  const watermarkRect: NormalizedRect = rawWatermarkRect && typeof rawWatermarkRect.width === 'number'
    ? {
        x: Number(rawWatermarkRect.x),
        y: Number(rawWatermarkRect.y),
        width: Number(rawWatermarkRect.width),
        height: Number(rawWatermarkRect.height),
      }
    : { x: 35, y: 48, width: 30, height: 6 };

  return {
    displayMode,
    videoRect,
    footerPosition,
    footerRect,
    footerBgColor: rawV.footerBgColor,
    footerTextColor: rawV.footerTextColor,
    headlineTextColor: rawV.headlineTextColor,
    headlineBgColor: rawV.headlineBgColor,
    headlineHighlightColor: rawV.headlineHighlightColor,
    headlineFontFamily: rawV.headlineFontFamily,
    headlineFontSize: rawV.headlineFontSize,
    videoWindowAspectRatio,
    safeZoneEnabled: rawV.safeZoneEnabled !== false && Boolean(rawV.safeZoneEnabled || rawV.safeZoneConfig?.enabled),
    safeZoneConfig: rawV.safeZoneConfig,
    headlineMode,
    headlineLineCount,
    headlineRect,
    headlineBlocks,
    ribbonLayers,
    overlayAssets,
    locationBadgeUrl: rawV.locationBadgeUrl,
    locationBadgeId: rawV.locationBadgeId,
    locationBadgeStyle: rawV.locationBadgeStyle || 'pill',
    locationRect,
    locationBadgeRect: locationRect, // sync alias
    logoRect,
    logoUrl: rawV.logoUrl,
    logoType,
    logoScalePct: Number(rawV.logoScalePct ?? 100),
    logoOpacity: Number(rawV.logoOpacity ?? 1),
    logoRotation: Number(rawV.logoRotation ?? 0),
    allowLogoPositionSwitch: Boolean(rawV.allowLogoPositionSwitch),
    dateRect,
    dateVisible: Boolean(rawV.dateVisible),
    dateRotation: Number(rawV.dateRotation ?? 0),
    dateFontFamily: rawV.dateFontFamily || 'Noto Sans Devanagari',
    dateFontSize: Number(rawV.dateFontSize || 14),
    dateTextColor: rawV.dateTextColor || '#ffffff',
    dateBgColor: rawV.dateBgColor,
    watermarkTextEnabled: Boolean(rawV.watermarkTextEnabled),
    watermarkText: String(rawV.watermarkText || 'AI NEWS MAKER'),
    watermarkLogoEnabled: Boolean(rawV.watermarkLogoEnabled),
    watermarkLogoUrl: rawV.watermarkLogoUrl,
    watermarkUserAllowed: rawV.watermarkUserAllowed !== false,
    watermarkRect,
    cropFocalPoint: rawV.cropFocalPoint || { x: 0.5, y: 0.5 },
    isDoubleVideo: Boolean(rawV.isDoubleVideo),
    secondaryVideoRect:
      rawV.secondaryVideoRect && typeof rawV.secondaryVideoRect.width === 'number'
        ? {
            x: Number(rawV.secondaryVideoRect.x || 0),
            y: Number(rawV.secondaryVideoRect.y || 0),
            width: Number(rawV.secondaryVideoRect.width || 100),
            height: Number(rawV.secondaryVideoRect.height || 40),
          }
        : undefined,
  };
}

/**
 * Direct alias for normalizeVideoConfig to satisfy normalizeVideoFrameConfig naming requirement.
 */
export const normalizeVideoFrameConfig = normalizeVideoConfig;

/**
 * Sorts any list of video layers by effective zIndex ascending.
 */
export function sortVideoLayersByZIndex(layers: VideoLayoutLayer[]): VideoLayoutLayer[] {
  return [...layers].sort((a, b) => a.zIndex - b.zIndex);
}

/**
 * Converts a normalized percentage rectangle into absolute pixel coordinates.
 */
export function getVideoLayerRect(
  layer: NormalizedRect | { rect: NormalizedRect },
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number; width: number; height: number } {
  const r = 'rect' in layer ? layer.rect : layer;
  return {
    x: Math.round((r.x / 100) * canvasWidth),
    y: Math.round((r.y / 100) * canvasHeight),
    width: Math.round((r.width / 100) * canvasWidth),
    height: Math.round((r.height / 100) * canvasHeight),
  };
}

/**
 * Resolves effective Logo & Location rectangles when a frame enables Left/Right Logo <-> Location swapping.
 * Places Logo into Location's corner/slot (respecting Logo's readable width/height) and Location into Logo's slot.
 */
export function resolveVideoLogoAndLocationRects(
  logoRect?: NormalizedRect | null,
  locationRect?: NormalizedRect | null,
  swapped: boolean = false
): { logoRect: NormalizedRect; locationRect: NormalizedRect } {
  const origLogo: NormalizedRect = logoRect && typeof logoRect.width === 'number'
    ? { ...logoRect }
    : { x: 3, y: 3, width: 16, height: 6 };
  const origLoc: NormalizedRect = locationRect && typeof locationRect.width === 'number'
    ? { ...locationRect }
    : { x: 36, y: 3, width: 28, height: 4.5 };

  if (!swapped) {
    return { logoRect: origLogo, locationRect: origLoc };
  }

  const locIsRight = origLoc.x > 45;
  const logoIsRight = origLogo.x > 45;

  const newLogoX = locIsRight
    ? Math.max(0, Math.min(100 - origLogo.width, origLoc.x + origLoc.width - origLogo.width))
    : Math.max(0, Math.min(100 - origLogo.width, origLoc.x));
  const newLogoY = Math.max(0, Math.min(100 - origLogo.height, origLoc.y + (origLoc.height - origLogo.height) / 2));

  const newLocX = logoIsRight
    ? Math.max(0, Math.min(100 - origLoc.width, origLogo.x + origLogo.width - origLoc.width))
    : Math.max(0, Math.min(100 - origLoc.width, origLogo.x));
  const newLocY = Math.max(0, Math.min(100 - origLoc.height, origLogo.y + (origLogo.height - origLoc.height) / 2));

  return {
    logoRect: { ...origLogo, x: Math.round(newLogoX * 10) / 10, y: Math.round(newLogoY * 10) / 10 },
    locationRect: { ...origLoc, x: Math.round(newLocX * 10) / 10, y: Math.round(newLocY * 10) / 10 },
  };
}

export interface LogoLocationSwitchEligibility {
  isFrameEligible: boolean;
  isTierEligible: boolean;
  canToggle: boolean;
  lockReason: 'frame_disabled' | 'tier_locked' | null;
}

/**
 * Resolves whether the current user can toggle the Step 6 Header Logo <-> Location Switcher
 * on a given dynamic frame across Photo News Studio and Video News Studio.
 */
export function resolveLogoLocationSwitchEligibility(
  frame: {
    headerConfig?: { allowLogoPositionSwitch?: boolean } | null;
    videoConfig?: { allowLogoPositionSwitch?: boolean } | null;
    rawDynamicFrame?: {
      headerConfig?: { allowLogoPositionSwitch?: boolean } | null;
      videoConfig?: { allowLogoPositionSwitch?: boolean } | null;
    } | null;
    allowLogoPositionSwitch?: boolean;
  } | null | undefined,
  userTier: string | null | undefined,
  isAdmin: boolean = false
): LogoLocationSwitchEligibility {
  const isFrameEligible = Boolean(
    frame?.headerConfig?.allowLogoPositionSwitch ||
      frame?.videoConfig?.allowLogoPositionSwitch ||
      frame?.rawDynamicFrame?.headerConfig?.allowLogoPositionSwitch ||
      frame?.rawDynamicFrame?.videoConfig?.allowLogoPositionSwitch ||
      frame?.allowLogoPositionSwitch
  );

  const cleanTier = String(userTier || 'basic').toLowerCase().trim();
  const isVipAlias =
    cleanTier === 'ultra' ||
    cleanTier === 'vip' ||
    cleanTier === 'vip_desk' ||
    cleanTier === 'vip-desk' ||
    cleanTier === 'vip desk' ||
    cleanTier === 'vip_dash' ||
    cleanTier === 'vip-dash' ||
    cleanTier === 'vip dash' ||
    cleanTier === 'enterprise' ||
    cleanTier.includes('vip desk');
  const isTierEligible = Boolean(
    isAdmin ||
      (cleanTier !== 'basic' &&
        (isVipAlias || ['advanced', 'advance', 'professional', 'pro'].includes(cleanTier)))
  );

  const canToggle = isFrameEligible && isTierEligible;
  const lockReason: 'frame_disabled' | 'tier_locked' | null = !isFrameEligible
    ? 'frame_disabled'
    : !isTierEligible
      ? 'tier_locked'
      : null;

  return {
    isFrameEligible,
    isTierEligible,
    canToggle,
    lockReason,
  };
}

/**
 * Returns an authoritative sorted list of all active layers for DOM and Canvas composition.
 * Layers are sorted strictly by effective z-index so overlay elements render predictably on top of video.
 */
export function getAuthoritativeVideoLayers(
  vConf: VideoFrameConfig,
  context: {
    headlineText?: string;
    subHeadlineText?: string;
    locationText?: string;
    channelTag?: string;
    profileLogoUrl?: string;
    showLocation?: boolean;
    showWatermark?: boolean;
  } = {}
): VideoLayoutLayer[] {
  const layers: VideoLayoutLayer[] = [];

  // 1. Base Video Window Layer (Z: 0)
  layers.push({
    id: 'layer_main_video',
    type: 'video',
    name: 'मुख्य वीडियो (Main Video)',
    rect: vConf.videoRect,
    zIndex: 0,
    rotation: 0,
    opacity: 1,
    visible: true,
    data: {
      displayMode: vConf.displayMode,
      aspectRatio: vConf.videoWindowAspectRatio,
    },
  });

  // 2. Breaking News Ribbon Layers (Z: 10..14)
  if (vConf.ribbonLayers && vConf.ribbonLayers.length > 0) {
    vConf.ribbonLayers.forEach((r, idx) => {
      if (r.visible === false) return;
      layers.push({
        id: `layer_ribbon_${r.id}`,
        type: 'ribbon',
        name: r.name || `रिबन #${idx + 1}`,
        rect: r.rect,
        zIndex: r.zIndex ?? (10 + idx),
        rotation: r.rotation || 0,
        opacity: 1,
        visible: true,
        data: r,
      });
    });
  }

  // 3. Overlay Assets (PNG / GIF) (Z: 14..18)
  if (vConf.overlayAssets && vConf.overlayAssets.length > 0) {
    vConf.overlayAssets.forEach((o, idx) => {
      if (o.visible === false) return;
      layers.push({
        id: `layer_overlay_${o.id}`,
        type: 'overlay',
        name: o.name || `ओवरले #${idx + 1}`,
        rect: o.rect,
        zIndex: o.zIndex ?? (14 + idx),
        rotation: o.rotation || 0,
        opacity: o.opacity ?? 1,
        visible: true,
        data: o,
      });
    });
  }

  // 4. Channel Logo Layer (Z: 20)
  const resolvedLogoUrl = vConf.logoUrl || context.profileLogoUrl;
  layers.push({
    id: 'layer_logo',
    type: 'logo',
    name: 'चैनल लोगो (Logo)',
    rect: vConf.logoRect || { x: 3, y: 3, width: 22, height: 7 },
    zIndex: 20,
    rotation: vConf.logoRotation || 0,
    opacity: vConf.logoOpacity ?? 1,
    visible: true,
    data: {
      logoUrl: resolvedLogoUrl,
      logoType: vConf.logoType || 'png',
      scalePct: vConf.logoScalePct ?? 100,
      channelTag: context.channelTag || 'AI NEWS',
    },
  });

  // 5. Location Badge Layer (Z: 22)
  if (context.showLocation !== false && (vConf.locationRect || context.locationText)) {
    layers.push({
      id: 'layer_location',
      type: 'location',
      name: 'लोकेशन बैज (Location Badge)',
      rect: vConf.locationRect || { x: 68, y: 3, width: 29, height: 6 },
      zIndex: 22,
      rotation: 0,
      opacity: 1,
      visible: true,
      data: {
        location: context.locationText || 'भोपाल',
        badgeUrl: vConf.locationBadgeUrl,
        badgeStyle: vConf.locationBadgeStyle || 'pill',
      },
    });
  }

  // 6. Date Stamp Layer (Z: 24)
  if (vConf.dateVisible) {
    layers.push({
      id: 'layer_date',
      type: 'date',
      name: 'दिनांक मुहर (Date Stamp)',
      rect: vConf.dateRect || { x: 40, y: 3, width: 25, height: 5 },
      zIndex: 24,
      rotation: vConf.dateRotation || 0,
      opacity: 1,
      visible: true,
      data: {
        fontFamily: vConf.dateFontFamily || 'Noto Sans Devanagari',
        fontSize: vConf.dateFontSize || 14,
        textColor: vConf.dateTextColor || '#ffffff',
        bgColor: vConf.dateBgColor,
      },
    });
  }

  // 7. Headline Layers: Either Multi-Headline Blocks OR Single Headline
  if (vConf.headlineMode === 'multiple' && vConf.headlineBlocks && vConf.headlineBlocks.length > 0) {
    vConf.headlineBlocks.forEach((hb, bIdx) => {
      if (hb.visible === false) return;
      const blockText = (bIdx === 0 ? context.headlineText : bIdx === 1 ? context.subHeadlineText : hb.text) || hb.text || '';
      layers.push({
        id: `layer_headline_${hb.id}`,
        type: 'headline_block',
        name: hb.name || `हेडलाइन #${bIdx + 1} (${hb.role || 'Text'})`,
        rect: hb.rect,
        zIndex: hb.zIndex ?? (26 + bIdx),
        rotation: hb.rotation || 0,
        opacity: 1,
        visible: true,
        data: {
          ...hb,
          text: blockText,
        },
      });
    });
  } else {
    // Single Headline
    const hRect = vConf.headlineRect || { x: 3, y: 76, width: 94, height: vConf.headlineLineCount === 3 ? 14 : 11 };
    layers.push({
      id: 'layer_headline_main',
      type: 'headline_single',
      name: `मुख्य हेडलाइन (${vConf.headlineLineCount || 2} लाइन्स)`,
      rect: hRect,
      zIndex: 26,
      rotation: 0,
      opacity: 1,
      visible: true,
      data: {
        headline: context.headlineText || 'यहाँ आपकी वीडियो की मुख्य हेडलाइन दिखाई देगी',
        maxLines: vConf.headlineLineCount || 2,
      },
    });
  }

  // 8. Watermark Layer (Z: 30)
  if (context.showWatermark !== false && (vConf.watermarkTextEnabled || vConf.watermarkLogoEnabled)) {
    layers.push({
      id: 'layer_watermark',
      type: 'watermark',
      name: 'वॉटरमार्क (AI Watermark)',
      rect: vConf.watermarkRect || { x: 35, y: 48, width: 30, height: 6 },
      zIndex: 30,
      rotation: 0,
      opacity: 0.85,
      visible: true,
      data: {
        textEnabled: vConf.watermarkTextEnabled,
        text: vConf.watermarkText || 'AI NEWS MAKER',
        logoEnabled: vConf.watermarkLogoEnabled,
        logoUrl: vConf.watermarkLogoUrl,
      },
    });
  }

  // 9. Movable Footer Layer (Z: 35)
  const fRect = vConf.footerRect || (vConf.footerPosition === 'top' || vConf.footerPosition === 'header'
    ? { x: 0, y: 0, width: 100, height: 5.4 }
    : { x: 0, y: 94.6, width: 100, height: 5.4 });

  layers.push({
    id: 'layer_footer',
    type: 'footer',
    name: `फुटर (${vConf.footerPosition || 'bottom'})`,
    rect: fRect,
    zIndex: 35,
    rotation: 0,
    opacity: 1,
    visible: true,
    data: {
      position: vConf.footerPosition || 'bottom',
    },
  });

  // Sort visible layers strictly by effective zIndex ascending
  return sortVideoLayersByZIndex(layers);
}

/**
 * Calculates complete normalized layout dimensions and layer hierarchy for a given canvas size.
 */
export function calculateVideoFrameLayout(
  rawV: any = {},
  canvasRatio: DynamicAspectRatio = '9:16',
  canvasWidth?: number,
  canvasHeight?: number
): NormalizedVideoLayout {
  let defaultW = 1080;
  let defaultH = 1920;
  if (canvasRatio === '4:5') {
    defaultW = 1080;
    defaultH = 1350;
  } else if (canvasRatio === '1:1') {
    defaultW = 1080;
    defaultH = 1080;
  } else if (canvasRatio === '4:3') {
    defaultW = 1440;
    defaultH = 1080;
  }

  const w = canvasWidth || defaultW;
  const h = canvasHeight || defaultH;
  const config = normalizeVideoConfig(rawV, canvasRatio);
  const layers = getAuthoritativeVideoLayers(config);

  return {
    config,
    canvasAspect: canvasRatio,
    canvasWidth: w,
    canvasHeight: h,
    layers,
  };
}
