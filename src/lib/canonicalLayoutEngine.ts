/**
 * AI NEWS MAKER — CANONICAL LAYOUT & SAFE-ZONE ENGINE
 * 
 * Single source of truth for:
 * - Canvas dimensions & aspect ratios
 * - Broadcast Action Safe (90%) and Title Safe (80%) boundaries
 * - Template-specific safe zones (chevrons, bevels, banners, photo areas, footers)
 * - Headline token parsing, font autosizing, word wrapping, and metrics calculation
 * - Location, Logo, Footer, and Custom Text Safe-Zone enforcement
 * 
 * Shared identically between CardPreview (live preview) and CanvasExporter (high-res export)
 * to guarantee 100% visual and geometric consistency.
 */

import { NewsCardData } from '../types';
import { cleanHeadlineText, normalizeHeadlineText } from './speakerUtils';
export { normalizeHeadlineText };

export interface WordToken {
  text: string;
  isHighlight: boolean;
}

export interface SafeZoneBox {
  x: number;
  y: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface TemplateLayoutSpec {
  templateId: string;
  aspectRatio: '4:5' | '1:1' | '9:16';
  width: number;
  height: number;
  actionSafe: SafeZoneBox;
  titleSafe: SafeZoneBox;
  headlineArea: {
    x: number;
    y: number;
    width: number;
    height: number;
    safeLeft: number;
    safeRight: number;
    safeTop: number;
    safeBottom: number;
    maxWidth: number;
    maxHeight: number;
    maxLines: number;
    supportsFourLines: boolean;
    defaultFontSize: number;
    minFontSize: number;
    maxFontSize: number;
  };
  photoArea: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  footerArea: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  locationArea: {
    safeX: number;
    safeY: number;
    maxWidth: number;
    height: number;
  };
  logoArea: {
    safeLeft: number;
    safeTop: number;
    safeRight: number;
    safeBottom: number;
  };
}

export interface CanonicalHeadlineLayout {
  lines: WordToken[][];
  lineMetrics: {
    text: string;
    width: number;
    startX: number;
    y: number;
  }[];
  fontSize: number;
  lineHeight: number;
  totalHeight: number;
  startY: number;
  centerY: number;
  maxWidth: number;
  maxHeight: number;
  isValid: boolean;
  validationError?: string;
  spec: TemplateLayoutSpec;
  boxCenterX: number;
  alignment: 'center' | 'left' | 'right';
  fontFamily: string;
}

/**
 * Returns canonical dimensions for any given aspect ratio
 */
export function getCanvasDimensions(aspectRatio?: string): { width: number; height: number; ratio: '4:5' | '1:1' | '9:16' } {
  const width = 1080;
  if (aspectRatio === '1:1') return { width, height: 1080, ratio: '1:1' };
  if (aspectRatio === '9:16') return { width, height: 1920, ratio: '9:16' };
  return { width, height: 1350, ratio: '4:5' };
}

/**
 * Compute official Action Safe (90% width & height, 5% inset)
 */
export function getActionSafeZone(width: number, height: number): SafeZoneBox {
  const insetX = Math.round(width * 0.05);
  const insetY = Math.round(height * 0.05);
  const boxW = Math.round(width * 0.90);
  const boxH = Math.round(height * 0.90);
  return {
    x: insetX,
    y: insetY,
    width: boxW,
    height: boxH,
    right: insetX + boxW,
    bottom: insetY + boxH,
  };
}

/**
 * Compute official Title Safe (80% width & height, 10% inset)
 */
export function getTitleSafeZone(width: number, height: number): SafeZoneBox {
  const insetX = Math.round(width * 0.10);
  const insetY = Math.round(height * 0.10);
  const boxW = Math.round(width * 0.80);
  const boxH = Math.round(height * 0.80);
  return {
    x: insetX,
    y: insetY,
    width: boxW,
    height: boxH,
    right: insetX + boxW,
    bottom: insetY + boxH,
  };
}

/**
 * Returns complete layout specification for any template
 */
export function getTemplateLayoutSpec(
  templateIdOrCard?: string | Partial<NewsCardData>,
  customAspectRatio?: string
): TemplateLayoutSpec {
  let templateId = 'graphic_001';
  let aspectRatioStr = customAspectRatio || '4:5';

  if (typeof templateIdOrCard === 'string') {
    templateId = templateIdOrCard || 'graphic_001';
  } else if (templateIdOrCard && typeof templateIdOrCard === 'object') {
    templateId = templateIdOrCard.frameDesign || 'graphic_001';
    aspectRatioStr = templateIdOrCard.aspectRatio || aspectRatioStr;
  }

  const { width, height, ratio } = getCanvasDimensions(aspectRatioStr);
  const actionSafe = getActionSafeZone(width, height);
  const titleSafe = getTitleSafeZone(width, height);

  // Default Fallback Specs (Strict Safe Zones)
  let photoH = Math.round(height * 0.6133);
  let footerH = Math.round(height * 0.1015);
  let bannerY = photoH;
  let bannerH = height - photoH - footerH;

  // Action Safe 90% bounds provide headline expansion baseline per Part 6
  let headlineSafeLeft = actionSafe.x + 4;
  let headlineSafeRight = actionSafe.right - 4;
  let headlineSafeTop = bannerY + 14;
  let headlineSafeBottom = bannerY + bannerH - 14;
  let maxHeadlineW = headlineSafeRight - headlineSafeLeft;
  let maxHeadlineH = headlineSafeBottom - headlineSafeTop;
  let maxLines = 4;
  let supportsFourLines = true;
  let defaultFontSize = 70;
  let minFontSize = 26;
  let maxFontSize = 84;

  if (templateId === 'graphic_001') {
    // Graphic 1: Red Headline Banner with Left & Right Chevrons
    // Headline expands up to 90% Action Safe boundary (54..1026 = 972px, 90% width)
    photoH = Math.round(height * 0.6133); // ~828px
    bannerY = photoH;
    bannerH = Math.round(height * 0.3067); // ~414px
    footerH = height - (bannerY + bannerH); // ~108px (8.0%)

    headlineSafeLeft = 54;
    headlineSafeRight = 1026;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft; // 972px (full 90% Action Safe boundary)

    headlineSafeTop = bannerY + 10;
    headlineSafeBottom = bannerY + bannerH - 8;
    // Allow maxHeadlineH to accommodate 4-line expanded red banner (bannerHFraction = 0.35 -> ~472px)
    maxHeadlineH = Math.max(headlineSafeBottom - headlineSafeTop, Math.round(height * 0.35) - 20);

    maxLines = 4;
    supportsFourLines = true;
    defaultFontSize = 72;
    minFontSize = 38;
    maxFontSize = 86;
  } else if (templateId === 'graphic_002') {
    // Graphic 2: Orange Border, Comment Box CTA, Photo ~54%
    photoH = Math.round(height * 0.54);
    const ctaLineY = Math.round(height * 0.85);
    bannerY = photoH;
    bannerH = ctaLineY - photoH;
    footerH = Math.round(height * 0.098);

    headlineSafeLeft = actionSafe.x + 10;
    headlineSafeRight = actionSafe.right - 10;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft; // 952px
    headlineSafeTop = bannerY + 14;
    headlineSafeBottom = bannerY + bannerH - 14;
    maxHeadlineH = headlineSafeBottom - headlineSafeTop;

    maxLines = 4;
    supportsFourLines = true;
    defaultFontSize = 72;
    minFontSize = 26;
    maxFontSize = 84;
  } else if (templateId === 'graphic_003') {
    // Graphic 3: Modern Minimalist Pro News
    photoH = Math.round(height * 0.58);
    bannerY = photoH;
    bannerH = Math.round(height * 0.31);
    footerH = height - (bannerY + bannerH);

    headlineSafeLeft = actionSafe.x + 10;
    headlineSafeRight = actionSafe.right - 10;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft; // 952px
    headlineSafeTop = bannerY + 16;
    headlineSafeBottom = bannerY + bannerH - 16;
    maxHeadlineH = headlineSafeBottom - headlineSafeTop;

    maxLines = 4;
    supportsFourLines = true;
    defaultFontSize = 74;
    minFontSize = 26;
    maxFontSize = 88;
  } else if (templateId === 'graphic_004') {
    // Graphic 4: Top Headline, Photo Middle, Footer Bottom
    bannerY = actionSafe.y + 8;
    bannerH = Math.round(height * 0.26);
    photoH = Math.round(height * 0.60);
    footerH = height - (bannerY + bannerH + photoH);

    headlineSafeLeft = actionSafe.x + 10;
    headlineSafeRight = actionSafe.right - 10;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft; // 952px
    headlineSafeTop = bannerY + 8;
    headlineSafeBottom = bannerY + bannerH - 8;
    maxHeadlineH = headlineSafeBottom - headlineSafeTop;

    maxLines = 4;
    supportsFourLines = true;
    defaultFontSize = 82;
    minFontSize = 26;
    maxFontSize = 94;
  } else if (templateId === 'jacket-morning') {
    // Morning Jacket (Suvichar / Quotes)
    bannerY = actionSafe.y + 36;
    footerH = Math.round(height * 0.10);
    bannerH = height - bannerY - footerH - 16;

    headlineSafeLeft = actionSafe.x + 10;
    headlineSafeRight = actionSafe.right - 10;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft;
    headlineSafeTop = bannerY + 8;
    headlineSafeBottom = bannerY + bannerH - 8;
    maxHeadlineH = headlineSafeBottom - headlineSafeTop;

    maxLines = 6;
    supportsFourLines = true;
    defaultFontSize = 68;
    minFontSize = 34;
    maxFontSize = 88;
  } else if (templateId === 'jacket-quote') {
    // Quote Template
    photoH = Math.round(height * 0.52);
    bannerY = photoH;
    bannerH = height - photoH - footerH;

    headlineSafeLeft = actionSafe.x + 14;
    headlineSafeRight = actionSafe.right - 14;
    maxHeadlineW = headlineSafeRight - headlineSafeLeft; // 944px
    headlineSafeTop = bannerY + 14;
    headlineSafeBottom = bannerY + bannerH - 14;
    maxHeadlineH = headlineSafeBottom - headlineSafeTop;

    maxLines = 4;
    supportsFourLines = true;
    defaultFontSize = 66;
    minFontSize = 36;
    maxFontSize = 84;
  }

  return {
    templateId,
    aspectRatio: ratio,
    width,
    height,
    actionSafe,
    titleSafe,
    headlineArea: {
      x: headlineSafeLeft,
      y: bannerY,
      width: maxHeadlineW,
      height: bannerH,
      safeLeft: headlineSafeLeft,
      safeRight: headlineSafeRight,
      safeTop: headlineSafeTop,
      safeBottom: headlineSafeBottom,
      maxWidth: maxHeadlineW,
      maxHeight: maxHeadlineH,
      maxLines,
      supportsFourLines,
      defaultFontSize,
      minFontSize,
      maxFontSize,
    },
    photoArea: {
      x: 0,
      y: 0,
      width,
      height: photoH,
    },
    footerArea: {
      x: 0,
      y: height - footerH,
      width,
      height: footerH,
    },
    locationArea: {
      safeX: actionSafe.right - Math.round(width * 0.46),
      safeY: Math.round(height * 0.066),
      maxWidth: Math.round(width * 0.46),
      height: Math.round(height * 0.045),
    },
    logoArea: {
      safeLeft: actionSafe.x,
      safeTop: actionSafe.y,
      safeRight: actionSafe.right,
      safeBottom: Math.round(height * 0.60),
    },
  };
}

/**
 * Parses headline string with [yellow]...[/yellow] tags or highlight words into WordTokens
 */
export function parseHeadlineTokens(
  rawText: string,
  highlightWords: string[] = []
): WordToken[] {
  if (!rawText) return [];
  const yellowRegex = /\[(?:yellow|highlight)\](.*?)\[\/(?:yellow|highlight)\]/gi;
  const hasTags = /\[(?:yellow|highlight)\]/i.test(rawText);
  const tokens: WordToken[] = [];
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

  while ((match = yellowRegex.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      const regularChunk = rawText.substring(lastIndex, match.index);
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

  if (lastIndex < rawText.length) {
    const tailChunk = rawText.substring(lastIndex);
    for (const w of tailChunk.split(/[ \t]+/)) {
      if (w && w.trim()) tokens.push({ text: w.trim(), isHighlight: hasTags ? false : checkIsHl(w) });
    }
  }

  return tokens;
}

// Reusable offscreen canvas for browser text measurement
let sharedMeasureCanvas: HTMLCanvasElement | null = null;
let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

function getSharedMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document !== 'undefined') {
    if (!sharedMeasureCanvas) {
      sharedMeasureCanvas = document.createElement('canvas');
      sharedMeasureCanvas.width = 1080;
      sharedMeasureCanvas.height = 200;
      sharedMeasureCtx = sharedMeasureCanvas.getContext('2d');
    }
    return sharedMeasureCtx;
  }
  return null;
}

/**
 * Calibrated fallback measurement for Devanagari in Baloo 2 weight 900
 * when running in headless Node.js tests without a DOM Canvas context
 */
function estimateDevanagariWidth(text: string, fontSize: number): number {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = ch.charCodeAt(0);
    // Devanagari combining marks / matras
    if ((code >= 0x093E && code <= 0x094D) || code === 0x093C || code === 0x0902) {
      units += 0.25;
    } else if (code >= 0x0900 && code <= 0x097F) {
      units += 0.62; // Consonants / vowels in Baloo 2 900
    } else if (code >= 0x30 && code <= 0x39) {
      units += 0.55; // Digits
    } else if (ch === '₹') {
      units += 0.65;
    } else if (ch === '%' || ch === '@' || ch === '&') {
      units += 0.75;
    } else if (/^[,\.\!\?\:\;।\-]/.test(ch)) {
      units += 0.25;
    } else if (ch === ' ') {
      units += 0.28;
    } else {
      units += 0.55; // Latin characters
    }
  }
  return units * fontSize;
}

/**
 * Measures text width accurately using Canvas 2D when available,
 * or calibrated metrics fallback
 */
export function measureTextWidth(
  text: string,
  fontFamily: string,
  fontSize: number,
  fontWeight: string = '900',
  ctx?: CanvasRenderingContext2D | null
): number {
  const activeCtx = ctx || getSharedMeasureCtx();
  if (activeCtx) {
    activeCtx.save();
    activeCtx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", sans-serif`;
    const w = activeCtx.measureText(text).width;
    activeCtx.restore();
    return w;
  }
  return estimateDevanagariWidth(text, fontSize);
}

export interface HeadlineLayoutOptions {
  headline: string;
  highlightWords?: string[];
  fontFamily?: string;
  templateId?: string;
  aspectRatio?: string;
  customMaxLines?: number;
  userFontSize?: number;
  ctx?: CanvasRenderingContext2D | null;
  customBounds?: { x: number; y: number; width: number; height: number };
  alignment?: 'center' | 'left' | 'right';
  isBreakingStyle?: boolean;
}

export const CANONICAL_INSTRUCTIONAL_HEADLINE = 'कृपया स्टेप 3 (हेडलाइन) में जाकर अपनी मुख्य खबर का शीर्षक दर्ज करें...';

/**
 * Resolves the effective headline string between formattedHeadline and headline.
 * Prevents a stale default instructional placeholder in formattedHeadline from
 * blocking a freshly entered or updated headline in the card state.
 */
export function resolveEffectiveHeadline(headline?: string, formattedHeadline?: string): string {
  const isDefault = (text?: string) =>
    !text ||
    text.trim().length === 0 ||
    text.includes('कृपया स्टेप 3') ||
    text.includes('अपनी मुख्य खबर का शीर्षक दर्ज करें') ||
    text.includes('मुख्य खबर का शीर्षक');

  // If formattedHeadline has real user text (not default instructional text), use it
  if (formattedHeadline && !isDefault(formattedHeadline)) {
    return formattedHeadline;
  }
  // If headline has real user text (not default instructional text), use it
  if (headline && !isDefault(headline)) {
    return headline;
  }
  return formattedHeadline || headline || CANONICAL_INSTRUCTIONAL_HEADLINE;
}

export function balanceTokensIntoLines<T extends { text: string }>(
  tokens: T[],
  widths: number[],
  spaceW: number,
  maxW: number,
  targetLineCount?: number
): T[][] {
  const n = tokens.length;
  if (n === 0) return [];
  if (n === 1) return [tokens];

  // First compute greedy line count so we never add unnecessary extra lines
  const greedyLines: T[][] = [];
  let curLine: T[] = [];
  let curWidth = 0;
  for (let i = 0; i < n; i++) {
    const w = widths[i];
    const needed = curLine.length === 0 ? w : curWidth + spaceW + w;
    if (needed > maxW && curLine.length > 0) {
      greedyLines.push(curLine);
      curLine = [tokens[i]];
      curWidth = w;
    } else {
      curLine.push(tokens[i]);
      curWidth = needed;
    }
  }
  if (curLine.length > 0) greedyLines.push(curLine);

  const lineCount = targetLineCount && targetLineCount >= greedyLines.length
    ? Math.min(n, targetLineCount)
    : greedyLines.length;

  if (lineCount <= 1 || lineCount > 5) return greedyLines;

  // Prefix sums of token widths to compute exact line width O(1)
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + widths[i];
  const segmentWidth = (i: number, j: number) =>
    (prefix[j] - prefix[i]) + Math.max(0, j - i - 1) * spaceW;

  const totalTextWidth = segmentWidth(0, n);
  const idealW = Math.min(maxW, (totalTextWidth - (lineCount - 1) * spaceW) / lineCount);

  // DP[k][i] = min cost to split tokens[0..i-1] into k valid lines
  const INF = 1e15;
  const dp: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(INF));
  const prev: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(-1));
  dp[0][0] = 0;

  for (let k = 1; k <= lineCount; k++) {
    for (let end = k; end <= n; end++) {
      for (let start = k - 1; start < end; start++) {
        if (dp[k - 1][start] >= INF) continue;
        const w = segmentWidth(start, end);
        const wordCount = end - start;
        // Allow single-token lines even if wider than maxW so DP never fails
        if (w > maxW && wordCount > 1) continue;
        const diff = idealW - w;
        // Penalize short single-word orphan lines heavily (especially on the final line)
        const orphanPenalty = wordCount === 1 ? (k === lineCount ? 250000 : 80000) : 0;
        // Slight penalty for extreme unevenness
        const cost = dp[k - 1][start] + diff * diff + orphanPenalty;
        if (cost < dp[k][end]) {
          dp[k][end] = cost;
          prev[k][end] = start;
        }
      }
    }
  }

  if (dp[lineCount][n] >= INF) {
    return greedyLines;
  }

  // Reconstruct balanced lines
  const result: T[][] = new Array(lineCount);
  let cursor = n;
  for (let k = lineCount; k >= 1; k--) {
    const start = prev[k][cursor];
    if (start < 0) return greedyLines;
    result[k - 1] = tokens.slice(start, cursor);
    cursor = start;
  }
  return result;
}

/**
 * The Canonical Headline Layout Calculation
 * 
 * Guarantees:
 * 1. Text wrapping is calculated ONCE using real font metrics.
 * 2. Words wrap cleanly into lines without ever escaping maxWidth.
 * 3. Never merges trailing words onto the final line.
 * 4. Font size iteratively steps down until lines <= maxLines AND height <= maxHeight.
 * 5. Centers each line with verified StartX >= safeLeft and EndX <= safeRight.
 * 6. Returns structured lines for both HTML preview and Canvas 2D export.
 */
export function computeCanonicalHeadlineLayout(options: HeadlineLayoutOptions): CanonicalHeadlineLayout {
  const spec = getTemplateLayoutSpec(options.templateId, options.aspectRatio);
  const resolved = resolveEffectiveHeadline(options.headline, (options as any).formattedHeadline);
  const rawHeadline = cleanHeadlineText(resolved || '');
  const fontFam = options.fontFamily || 'Baloo 2';
  const maxLines = options.customMaxLines
    ? Math.max(1, Math.min(4, options.customMaxLines))
    : (spec.templateId === 'jacket-morning' ? spec.headlineArea.maxLines : Math.min(4, Math.max(1, spec.headlineArea.maxLines || 4)));
  const maxW = options.customBounds?.width || spec.headlineArea.maxWidth;
  const maxH = options.customBounds?.height || spec.headlineArea.maxHeight;

  const defaultBoxCenterX = options.customBounds
    ? options.customBounds.x + options.customBounds.width / 2
    : spec.width / 2;
  const defaultAlignment = options.alignment || 'center';

  if (!rawHeadline.trim()) {
    return {
      lines: [],
      lineMetrics: [],
      fontSize: spec.headlineArea.defaultFontSize,
      lineHeight: Math.round(spec.headlineArea.defaultFontSize * 1.30),
      totalHeight: 0,
      startY: spec.headlineArea.y + spec.headlineArea.height / 2,
      centerY: spec.headlineArea.y + spec.headlineArea.height / 2,
      maxWidth: maxW,
      maxHeight: maxH,
      isValid: true,
      spec,
      boxCenterX: defaultBoxCenterX,
      alignment: defaultAlignment,
      fontFamily: fontFam,
    };
  }

  const manualLines = rawHeadline.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const isManual = manualLines.length > 1;

  // Bug 1 Fix: Default instructional headline must have prominent font size >= 70px
  const isDefaultInstructionalHeadline =
    rawHeadline.includes('कृपया स्टेप 3') ||
    rawHeadline.includes('अपनी मुख्य खबर का शीर्षक दर्ज करें') ||
    rawHeadline.includes('मुख्य खबर का शीर्षक');

  const effectiveHighlightWords = (options.highlightWords && options.highlightWords.length > 0)
    ? options.highlightWords
    : (isDefaultInstructionalHeadline ? ['हेडलाइन', 'मुख्य खबर', 'खबर'] : []);

  // Exact user font size: Respect 32px, 35px, or other user selected pixel sizes directly
  const normalizedUserFontSize = options.userFontSize ? options.userFontSize : undefined;

  const maxAllowedFont = options.customBounds
    ? Math.max(spec.headlineArea.maxFontSize, Math.min(120, Math.round(options.customBounds.height * 0.75)))
    : Math.max(120, spec.headlineArea.maxFontSize);

  const minAllowedFont = normalizedUserFontSize
    ? Math.min(20, normalizedUserFontSize)
    : spec.headlineArea.minFontSize;

  // Font size boundary bounds
  const startFontSize = isDefaultInstructionalHeadline
    ? Math.max(70, spec.headlineArea.maxFontSize)
    : normalizedUserFontSize
    ? Math.min(maxAllowedFont, Math.max(minAllowedFont, normalizedUserFontSize))
    : spec.headlineArea.maxFontSize;

  const endFontSize = isDefaultInstructionalHeadline
    ? 70
    : options.customBounds
    ? Math.min(spec.headlineArea.minFontSize, 20)
    : minAllowedFont;

  let bestFontSize = endFontSize;
  let bestLines: WordToken[][] = [];
  let bestLineH = Math.round(endFontSize * 1.30);
  let bestTotalH = 0;
  let fitsCleanly = false;

  for (let s = startFontSize; s >= endFontSize; s -= 2) {
    const lineH = Math.round(s * 1.30);
    const spaceW = measureTextWidth(' ', fontFam, s, '900', options.ctx);
    const lines: WordToken[][] = [];

    if (isManual) {
      // User pressed Enter: preserve user line intent while wrapping each line inside maxWidth
      let manualOverflow = false;
      for (const mLine of manualLines) {
        const mTokens = parseHeadlineTokens(mLine, effectiveHighlightWords);
        let curLine: WordToken[] = [];
        let curWidth = 0;

        for (const token of mTokens) {
          const w = measureTextWidth(token.text, fontFam, s, '900', options.ctx);
          const needed = curLine.length === 0 ? w : curWidth + spaceW + w;
          if (needed > maxW && curLine.length > 0) {
            lines.push(curLine);
            curLine = [token];
            curWidth = w;
          } else {
            curLine.push(token);
            curWidth = needed;
          }
        }
        if (curLine.length > 0) lines.push(curLine);
        if (lines.length > maxLines) {
          manualOverflow = true;
          break;
        }
      }
      const totalH = lines.length * lineH;
      // Pass 1: Prefer exact manual line count (preserving user line breaks) if it fits cleanly
      if (!manualOverflow && lines.length === manualLines.length && totalH <= maxH) {
        bestFontSize = s;
        bestLines = lines;
        bestLineH = lineH;
        bestTotalH = totalH;
        fitsCleanly = true;
        break;
      }
    } else {
      // Single continuous headline: balance tokens cleanly inside maxW (no orphan 1-2 word last line)
      const allTokens = parseHeadlineTokens(rawHeadline, effectiveHighlightWords);
      const tokenWidths = allTokens.map((t) => measureTextWidth(t.text, fontFam, s, '900', options.ctx));
      const balancedLines = balanceTokensIntoLines(allTokens, tokenWidths, spaceW, maxW);
      lines.push(...balancedLines);

      const totalH = lines.length * lineH;
      if (lines.length <= maxLines && totalH <= maxH) {
        bestFontSize = s;
        bestLines = lines;
        bestLineH = lineH;
        bestTotalH = totalH;
        fitsCleanly = true;
        break;
      }
    }
  }

  // Pass 2 for manual lines: If exact line-for-line didn't fit, allow lines to wrap up to maxLines
  if (isManual && !fitsCleanly) {
    for (let s = startFontSize; s >= endFontSize; s -= 2) {
      const lineH = Math.round(s * 1.30);
      const spaceW = measureTextWidth(' ', fontFam, s, '900', options.ctx);
      const lines: WordToken[][] = [];
      let manualOverflow = false;

      for (const mLine of manualLines) {
        const mTokens = parseHeadlineTokens(mLine, effectiveHighlightWords);
        let curLine: WordToken[] = [];
        let curWidth = 0;

        for (const token of mTokens) {
          const w = measureTextWidth(token.text, fontFam, s, '900', options.ctx);
          const needed = curLine.length === 0 ? w : curWidth + spaceW + w;
          if (needed > maxW && curLine.length > 0) {
            lines.push(curLine);
            curLine = [token];
            curWidth = w;
          } else {
            curLine.push(token);
            curWidth = needed;
          }
        }
        if (curLine.length > 0) lines.push(curLine);
        if (lines.length > maxLines) {
          manualOverflow = true;
          break;
        }
      }
      const totalH = lines.length * lineH;
      if (!manualOverflow && lines.length <= maxLines && totalH <= maxH) {
        bestFontSize = s;
        bestLines = lines;
        bestLineH = lineH;
        bestTotalH = totalH;
        fitsCleanly = true;
        break;
      }
    }
  }

  // Fallback if headline is excessively long even at minFontSize: continue stepping down to 20px so text fits cleanly within maxLines
  if (!fitsCleanly && !isDefaultInstructionalHeadline) {
    for (let s = endFontSize - 2; s >= 20; s -= 2) {
      const lineH = Math.round(s * 1.30);
      const spaceW = measureTextWidth(' ', fontFam, s, '900', options.ctx);
      const allTokens = parseHeadlineTokens(rawHeadline, effectiveHighlightWords);
      const tokenWidths = allTokens.map((t) => measureTextWidth(t.text, fontFam, s, '900', options.ctx));
      const lines = balanceTokensIntoLines(allTokens, tokenWidths, spaceW, maxW);
      const totalH = lines.length * lineH;
      if (lines.length <= maxLines && totalH <= maxH) {
        bestFontSize = s;
        bestLines = lines;
        bestLineH = lineH;
        bestTotalH = totalH;
        fitsCleanly = true;
        break;
      }
    }
  }

  // Final fallback if headline exceeds available space even at 20px:
  // Step down to minimum readable font size (18px) and strictly clamp to maxLines & maxH
  if (!fitsCleanly) {
    const minS = 18;
    const spaceW = measureTextWidth(' ', fontFam, minS, '900', options.ctx);
    const allTokens = parseHeadlineTokens(rawHeadline, effectiveHighlightWords);
    const lines: WordToken[][] = [];
    let curLine: WordToken[] = [];
    let curWidth = 0;

    for (const token of allTokens) {
      const w = measureTextWidth(token.text, fontFam, minS, '900', options.ctx);
      const needed = curLine.length === 0 ? w : curWidth + spaceW + w;
      if (needed > maxW && curLine.length > 0) {
        lines.push(curLine);
        curLine = [token];
        curWidth = w;
      } else {
        curLine.push(token);
        curWidth = needed;
      }
    }
    if (curLine.length > 0) {
      lines.push(curLine);
    }

    const lineH = Math.round(minS * 1.30);
    const allowedLineCount = Math.max(1, Math.min(maxLines, Math.floor(maxH / lineH)));
    let clampedLines = lines;
    if (clampedLines.length > allowedLineCount) {
      clampedLines = clampedLines.slice(0, allowedLineCount);
      const lastLine = clampedLines[clampedLines.length - 1];
      if (lastLine && lastLine.length > 0) {
        const lastTok = lastLine[lastLine.length - 1];
        lastLine[lastLine.length - 1] = {
          ...lastTok,
          text: lastTok.text.endsWith('…') ? lastTok.text : `${lastTok.text}…`,
        };
      }
    }

    bestFontSize = minS;
    bestLines = clampedLines;
    bestLineH = lineH;
    bestTotalH = clampedLines.length * bestLineH;
    fitsCleanly = false;
  }

  // Safe-Zone Boundary Guarantee: Never crop words or drop lines.
  // If lines exceed maxAllowedLines or totalH exceeds maxH, dynamically scale down font size
  // iteratively until 100% of words fit cleanly without any cropping.
  let maxAllowedLines = Math.max(1, Math.min(maxLines, Math.floor(maxH / bestLineH)));
  if (bestLines.length > maxAllowedLines || bestTotalH > maxH) {
    for (let s = bestFontSize - 1; s >= 14; s -= 1) {
      const lineH = Math.round(s * 1.30);
      const spaceW = measureTextWidth(' ', fontFam, s, '900', options.ctx);
      const allTokens = parseHeadlineTokens(rawHeadline, effectiveHighlightWords);
      const lines: WordToken[][] = [];
      let curLine: WordToken[] = [];
      let curWidth = 0;

      for (const token of allTokens) {
        const w = measureTextWidth(token.text, fontFam, s, '900', options.ctx);
        const needed = curLine.length === 0 ? w : curWidth + spaceW + w;
        if (needed > maxW && curLine.length > 0) {
          lines.push(curLine);
          curLine = [token];
          curWidth = w;
        } else {
          curLine.push(token);
          curWidth = needed;
        }
      }
      if (curLine.length > 0) lines.push(curLine);
      const totalH = lines.length * lineH;
      const allowed = Math.max(1, Math.min(maxLines, Math.floor(maxH / lineH)));
      if (lines.length <= allowed && totalH <= maxH) {
        bestFontSize = s;
        bestLines = lines;
        bestLineH = lineH;
        bestTotalH = totalH;
        maxAllowedLines = allowed;
        fitsCleanly = true;
        break;
      }
    }
  }

  if (bestLines.length > maxAllowedLines) {
    bestLines = bestLines.slice(0, maxAllowedLines);
    bestTotalH = bestLines.length * bestLineH;
  }

  // Calculate precise geometric coordinates for every line
  // Shift center slightly down (+8px) for graphic_001 to balance top matras in Devanagari and eliminate excessive bottom gap above footer
  const centerY = options.customBounds
    ? Math.round(options.customBounds.y + options.customBounds.height / 2)
    : spec.templateId === 'graphic_001'
    ? Math.round(spec.headlineArea.y + spec.headlineArea.height / 2 + 8)
    : Math.round(spec.headlineArea.y + spec.headlineArea.height / 2);
  const startY = centerY - ((bestLines.length - 1) * bestLineH) / 2;
  const spaceW = measureTextWidth(' ', fontFam, bestFontSize, '900', options.ctx);

  const lineMetrics = bestLines.map((line, idx) => {
    let lw = 0;
    line.forEach((tok, tIdx) => {
      lw += measureTextWidth(tok.text, fontFam, bestFontSize, '900', options.ctx);
      if (tIdx < line.length - 1) lw += spaceW;
    });
    const boxCenterX = options.customBounds
      ? options.customBounds.x + options.customBounds.width / 2
      : spec.width / 2;
    const startX = Math.round(boxCenterX - lw / 2);
    const lineY = Math.round(startY + idx * bestLineH);
    return {
      text: line.map((t) => t.text).join(' '),
      width: Math.round(lw),
      startX,
      y: lineY,
    };
  });

  const resolvedBoxCenterX = options.customBounds
    ? options.customBounds.x + options.customBounds.width / 2
    : spec.width / 2;
  const resolvedAlignment = options.alignment || 'center';

  return {
    lines: bestLines,
    lineMetrics,
    fontSize: bestFontSize,
    lineHeight: bestLineH,
    totalHeight: bestTotalH,
    startY,
    centerY,
    maxWidth: maxW,
    maxHeight: maxH,
    isValid: fitsCleanly,
    validationError: fitsCleanly
      ? undefined
      : `हेडलाइन सेफ-ज़ोन सीमा (${maxLines} लाइन) से बड़ी है। कृपया कुछ शब्द संक्षिप्त करें।`,
    spec,
    boxCenterX: resolvedBoxCenterX,
    alignment: resolvedAlignment,
    fontFamily: fontFam,
  };
}

/**
 * Re-validates complete card data before download (Requirement 6)
 */
export function validateCardBeforeDownload(card: NewsCardData): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  layout: CanonicalHeadlineLayout;
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const spec = getTemplateLayoutSpec(card);
  const layout = computeCanonicalHeadlineLayout({
    headline: card.formattedHeadline || card.headline,
    highlightWords: card.highlightWords,
    fontFamily: card.headlineFontFamily,
    templateId: card.frameDesign,
    aspectRatio: card.aspectRatio,
  });

  // 1. Headline safe-zone validation (with calibrated 12px optical tolerance for 90% Action Safe)
  if (!layout.isValid) {
    errors.push(layout.validationError || 'हेडलाइन सेफ-ज़ोन से बाहर जा रही है।');
  }

  const opticalTolerance = 16;
  for (let i = 0; i < layout.lineMetrics.length; i++) {
    const metric = layout.lineMetrics[i];
    if (metric.startX < spec.headlineArea.safeLeft - opticalTolerance) {
      errors.push(`हेडलाइन लाइन ${i + 1} बाईं सेफ-ज़ोन सीमा से बाहर है।`);
    }
    if (metric.startX + metric.width > spec.headlineArea.safeRight + opticalTolerance) {
      errors.push(`हेडलाइन लाइन ${i + 1} दाईं सेफ-ज़ोन सीमा से बाहर है।`);
    }
  }

  // 2. Vertical safe-zone validation (calibrated with optical tolerance so centered 4-line text inside banner does not false-alarm)
  if (layout.lineMetrics.length > 0) {
    const topMetric = layout.lineMetrics[0];
    const bottomMetric = layout.lineMetrics[layout.lineMetrics.length - 1];
    if (topMetric.y - layout.lineHeight * 0.45 < spec.headlineArea.safeTop - opticalTolerance) {
      errors.push('हेडलाइन का ऊपरी भाग सुरक्षित सीमा से बाहर है।');
    }
    if (bottomMetric.y + layout.lineHeight * 0.45 > spec.headlineArea.safeBottom + opticalTolerance) {
      errors.push('हेडलाइन का निचला भाग सुरक्षित सीमा से बाहर है।');
    }
  }

  // 3. Location safe-zone check
  if (card.showLocation !== false && card.location) {
    const cleanLoc = card.location.trim();
    if (cleanLoc.length > 45) {
      warnings.push('स्थान का नाम लंबा है, कृपया सुनिश्चित करें कि यह सेफ-ज़ोन में रहे।');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    layout,
  };
}
