/**
 * Official Vector Social Media SVG Icons strictly for Custom Footer Library (`custom_footer`).
 * Supports dynamic translation into Multicolor ('color'), Crisp White ('white'), and Crisp Black ('black')
 * across DOM previews and high-resolution Canvas/Video exports.
 * Platforms: Facebook, Instagram, X (Twitter), YouTube, LinkedIn, WhatsApp, and Web (website).
 */

export const CUSTOM_FOOTER_SOCIAL_PLATFORMS = [
  'facebook',
  'instagram',
  'x',
  'youtube',
  'linkedin',
  'whatsapp',
  'website',
] as const;

export type CustomFooterSocialPlatform = (typeof CUSTOM_FOOTER_SOCIAL_PLATFORMS)[number];
export type CustomFooterSvgTone = 'color' | 'white' | 'black';

export function getFooterBgLuminance(hexColor?: string): number {
  const cleanHex = String(hexColor || '#FFFFFF').replace('#', '').trim();
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16) / 255;
    const g = parseInt(cleanHex[1] + cleanHex[1], 16) / 255;
    const b = parseInt(cleanHex[2] + cleanHex[2], 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleanHex)) {
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return 1.0;
}

export function resolveCustomFooterIconTone(
  bgColor?: string,
  iconStyle?: 'color' | 'dark' | 'neutral' | 'white' | 'black' | 'auto'
): CustomFooterSvgTone {
  const isDarkBg = getFooterBgLuminance(bgColor) < 0.45;
  if (iconStyle === 'white') return 'white';
  if (iconStyle === 'black' || iconStyle === 'dark') return 'black';
  if (iconStyle === 'neutral') {
    return isDarkBg ? 'white' : 'black';
  }
  if (iconStyle === 'color') return 'color';
  // Default / 'auto': crisp white SVG on dark backgrounds, rich multicolor brand SVG on light backgrounds
  return isDarkBg ? 'white' : 'color';
}

function toSvgDataUrl(svgMarkup: string): string {
  try {
    if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
      const utf8Bytes = new TextEncoder().encode(svgMarkup);
      let binary = '';
      for (let i = 0; i < utf8Bytes.length; i++) {
        binary += String.fromCharCode(utf8Bytes[i]);
      }
      return `data:image/svg+xml;base64,${window.btoa(binary)}`;
    }
    if (typeof Buffer !== 'undefined') {
      return `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf8').toString('base64')}`;
    }
  } catch {}
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

const SVG_CACHE = new Map<string, string>();

export function getCustomFooterSocialSvgMarkup(
  platform: string,
  tone: CustomFooterSvgTone = 'color',
  bgHex?: string,
  customIconColor?: string
): string {
  const norm = platform === 'twitter' ? 'x' : platform.toLowerCase();
  const isDarkBg = getFooterBgLuminance(bgHex) < 0.45;
  const fgWhite = '#FFFFFF';
  const fgBlack = '#0F172A';
  const hasCustomHex = Boolean(customIconColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(customIconColor.trim()));
  const effectiveTone: CustomFooterSvgTone = hasCustomHex ? 'white' : tone;
  const monoFill = hasCustomHex ? customIconColor!.trim() : (effectiveTone === 'white' ? fgWhite : fgBlack);
  const cutoutFill = hasCustomHex
    ? (getFooterBgLuminance(customIconColor) < 0.45 ? fgWhite : fgBlack)
    : (effectiveTone === 'white' ? fgBlack : fgWhite);

  switch (norm) {
    case 'facebook': {
      const boxFill = effectiveTone === 'color' ? '#1877F2' : monoFill;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" rx="104" fill="${boxFill}"/><path d="M372 256h-66v196h-82V256h-42v-70h42v-46c0-56 34.5-86 84-86 23.8 0 44.5 1.8 50.5 2.6v58.5h-34.6c-27.2 0-32.5 12.9-32.5 31.9V186h65.8l-9.2 70z" fill="${cutoutFill}"/></svg>`;
    }

    case 'instagram': {
      if (effectiveTone === 'color') {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs><radialGradient id="igGrad1" cx="15%" cy="100%" r="105%"><stop offset="0%" stop-color="#FFDC80"/><stop offset="10%" stop-color="#FCAF45"/><stop offset="45%" stop-color="#F77737"/><stop offset="60%" stop-color="#F56040"/><stop offset="75%" stop-color="#FD1D1D"/><stop offset="90%" stop-color="#E1306C"/></radialGradient><radialGradient id="igGrad2" cx="0%" cy="100%" r="140%"><stop offset="35%" stop-color="#C13584" stop-opacity="0"/><stop offset="70%" stop-color="#833AB4" stop-opacity="0.85"/><stop offset="100%" stop-color="#405DE6" stop-opacity="1"/></radialGradient></defs><rect width="512" height="512" rx="115" fill="url(#igGrad1)"/><rect width="512" height="512" rx="115" fill="url(#igGrad2)"/><rect x="96" y="96" width="320" height="320" rx="80" fill="none" stroke="#FFFFFF" stroke-width="34"/><circle cx="256" cy="256" r="76" fill="none" stroke="#FFFFFF" stroke-width="34"/><circle cx="348" cy="164" r="22" fill="#FFFFFF"/></svg>`;
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" rx="115" fill="${monoFill}"/><rect x="96" y="96" width="320" height="320" rx="80" fill="none" stroke="${cutoutFill}" stroke-width="34"/><circle cx="256" cy="256" r="76" fill="none" stroke="${cutoutFill}" stroke-width="34"/><circle cx="348" cy="164" r="22" fill="${cutoutFill}"/></svg>`;
    }

    case 'x': {
      const boxFill = effectiveTone === 'color' ? (isDarkBg ? '#18181B' : '#000000') : monoFill;
      const strokeAttr = effectiveTone === 'color' && isDarkBg ? ' stroke="#FFFFFF" stroke-width="20"' : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect x="10" y="10" width="492" height="492" rx="96" fill="${boxFill}"${strokeAttr}/><path d="M389.2 108h56.7L322.2 249.7 468 404h-114l-89.3-116.7L162.5 404h-56.7l130.6-149.3L96 108h116.9l80.7 106.7L389.2 108zm-19.9 262.1h31.4L184.2 139.7h-33.7l218.8 230.4z" fill="${cutoutFill}"/></svg>`;
    }

    case 'youtube': {
      const boxFill = effectiveTone === 'color' ? '#FF0000' : monoFill;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" rx="110" fill="${boxFill}"/><path d="M204 156l148 100-148 100V156z" fill="${cutoutFill}"/></svg>`;
    }

    case 'linkedin': {
      const bgFill = effectiveTone === 'color' ? '#0A66C2' : monoFill;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><circle cx="256" cy="256" r="256" fill="${bgFill}"/><path d="M165.7 206.8h50.3v161.4h-50.3V206.8zM190.9 143.8c16.1 0 29.1 13 29.1 29.1s-13 29.1-29.1 29.1-29.1-13-29.1-29.1 13-29.1 29.1-29.1zm60.7 63h48.2v22.1h.7c6.7-12.7 23.1-26.1 47.5-26.1 50.8 0 60.2 33.4 60.2 76.9v88.5h-50.3v-78.5c0-18.7-.3-42.8-26.1-42.8-26.1 0-30.1 20.4-30.1 41.5v79.8h-50.3l.2-161.4z" fill="${cutoutFill}"/></svg>`;
    }

    case 'whatsapp': {
      const bgFill = effectiveTone === 'color' ? '#25D366' : monoFill;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><circle cx="256" cy="256" r="256" fill="${bgFill}"/><path d="M256.1 92C165.5 92 92 165.5 92 256.1c0 31.6 8.9 61.1 24.5 86.3L92 420l80.2-24.1c24.2 14.2 52.4 22.4 83.9 22.4 90.6 0 164.1-73.5 164.1-164.1S346.7 92 256.1 92zm95.4 233.1c-4 11.2-23.2 21.6-32.3 22.9-8.4 1.2-19.1 1.7-61.9-15.6-51.5-20.9-84.6-73.4-87.2-76.9-2.5-3.5-20.8-27.7-20.8-52.8 0-25.1 13.1-37.4 17.7-42.5 4.6-5.1 10-6.4 13.4-6.4s6.7.3 9.6.5c3.1.2 7.3-.8 11.4 9.1 4.2 10.2 14.4 35.1 15.6 37.6 1.3 2.5 2.1 5.5.5 8.7-1.7 3.3-2.5 5.3-5 8.3-2.5 2.9-5.3 6.6-7.6 8.8-2.5 2.5-5.1 5.3-2.2 10.3 2.9 5 13 21.4 27.9 34.6 19.2 17.1 35.4 22.4 40.4 24.9 5.1 2.5 8 2.1 11-1.3 2.9-3.4 12.6-14.7 16-19.8 3.4-5.1 6.7-4.2 11.3-2.5 4.6 1.7 29.1 13.7 34.1 16.2 5 2.5 8.4 3.8 9.6 5.9 1.3 2 1.3 11.8-2.7 23z" fill="${cutoutFill}"/></svg>`;
    }

    case 'website':
    default: {
      const globeFill = hasCustomHex ? monoFill : (tone === 'white' ? fgWhite : tone === 'black' ? fgBlack : (isDarkBg ? '#38BDF8' : '#0284C7'));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><path d="M256 32C132.3 32 32 132.3 32 256s100.3 224 224 224 224-100.3 224-224S379.7 32 256 32zm0 36.6c46.2 0 88.5 41.5 107.5 103.4H148.5C167.5 110.1 209.8 68.6 256 68.6zM137.4 198.6h237.2c3.4 18.5 5.4 38.3 5.4 57.4 0 19.1-2 38.9-5.4 57.4H137.4c-3.4-18.5-5.4-38.3-5.4-57.4 0-19.1 2-38.9 5.4-57.4zm118.6 244.8c-46.2 0-88.5-41.5-107.5-103.4h215c-19 61.9-61.3 103.4-107.5 103.4zM118.2 172h-40c21.8-44.5 58.2-79.6 103-99.3-27.4 28-48.4 62.5-63 99.3zm-40 168h40c14.6 36.8 35.6 71.3 63 99.3-44.8-19.7-81.2-54.8-103-99.3zm315.6 0h40c-21.8 44.5-58.2 79.6-103 99.3 27.4-28 48.4-62.5 63-99.3zm40-56h-46.7c3.2-18.2 5.1-37.5 5.1-58s-1.9-39.8-5.1-58h46.7c4.6 18.5 7.3 37.9 7.3 58s-2.7 39.5-7.3 58zm-40-112h-40c-14.6-36.8-35.6-71.3-63-99.3 44.8 19.7 81.2 54.8 103 99.3zM70.9 256c0-20.1 2.7-39.5 7.3-58h46.7c-3.2 18.2-5.1 37.5-5.1 58s1.9 39.8 5.1 58H78.2c-4.6-18.5-7.3-37.9-7.3-58z" fill="${globeFill}"/></svg>`;
    }
  }
}

export function getCustomFooterSocialSvgDataUrl(
  platform: string,
  tone: CustomFooterSvgTone = 'color',
  bgHex?: string,
  customIconColor?: string
): string {
  const isDark = getFooterBgLuminance(bgHex) < 0.45 ? '1' : '0';
  const cacheKey = `${platform}:${tone}:${isDark}:${customIconColor || ''}`;
  const existing = SVG_CACHE.get(cacheKey);
  if (existing) return existing;
  const dataUrl = toSvgDataUrl(getCustomFooterSocialSvgMarkup(platform, tone, bgHex, customIconColor));
  SVG_CACHE.set(cacheKey, dataUrl);
  return dataUrl;
}
