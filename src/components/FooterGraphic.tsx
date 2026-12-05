import React from 'react';
import { getSocialIconSrc } from '../lib/socialIconsData';
import { getCustomFooterSocialSvgDataUrl, resolveCustomFooterIconTone } from '../lib/customFooterSvgIcons';
import type { CustomFooterConfig } from '../types/dynamicFrame';

export interface FooterGraphicProps {
  channelName?: string;
  socialHandle?: string;
  whatsappNumber?: string;
  customFooterPng?: string;
  websiteUrl?: string;
  showWebsite?: boolean;
  showMobileNumber?: boolean;
  activeSocialIcons?: string[];
  footerBgColor?: string;
  footerTextColor?: string;
  footerIconStyle?: 'color' | 'dark' | 'neutral' | 'white' | 'black' | 'auto';
  showMasterBranding?: boolean;
  footerConfig?: CustomFooterConfig;
  previewScale?: number;
}

function getLuminance(hexColor: string): number {
  const cleanHex = (hexColor || '#FFFFFF').replace('#', '').trim();
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16) / 255;
    const g = parseInt(cleanHex[1] + cleanHex[1], 16) / 255;
    const b = parseInt(cleanHex[2] + cleanHex[2], 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return 1.0;
}

// Icon asset file paths matching uploaded images
const ICON_PATHS: Record<string, string> = {
  facebook: '/assets/icons/facebook.png',
  instagram: '/assets/icons/instagram.png',
  twitter: '/assets/icons/twitter.png',
  x: '/assets/icons/x.png',
  youtube: '/assets/icons/youtube.png',
  linkedin: '/assets/icons/linkedin.png',
  whatsapp: '/assets/icons/whatsapp.png',
  website: '/assets/icons/website.png',
};

export const FooterGraphic: React.FC<FooterGraphicProps> = ({
  channelName,
  socialHandle,
  whatsappNumber,
  customFooterPng,
  websiteUrl,
  showWebsite = true,
  showMobileNumber = true,
  activeSocialIcons = [],
  footerBgColor = '#FFFFFF',
  footerTextColor,
  footerIconStyle = 'color',
  showMasterBranding = true,
  footerConfig,
  previewScale,
}) => {
  const [footerImgError, setFooterImgError] = React.useState(false);
  React.useEffect(() => {
    setFooterImgError(false);
  }, [customFooterPng]);

  const isTransparentMode =
    footerConfig?.isTransparentBg === true ||
    footerConfig?.footerMode === 'png_footer' ||
    footerBgColor === 'transparent';
  const effectiveBgColor = isTransparentMode ? 'transparent' : (footerConfig?.footerBgColor || footerBgColor || '#FFFFFF');
  const effectiveCustomTextColor = footerConfig?.footerTextColor || footerTextColor;

  // If user provided custom Footer.png file or PNG Footer mode, render it directly without opaque solid fill when transparent
  if (customFooterPng && !footerImgError) {
    return (
      <div
        className="h-full w-full select-none overflow-hidden flex items-center justify-center"
        style={isTransparentMode ? undefined : { backgroundColor: effectiveBgColor }}
      >
        <img
          src={customFooterPng}
          alt=""
          className="w-full h-full object-contain block"
          onError={() => setFooterImgError(true)}
        />
      </div>
    );
  }

  // If Master Branding is disabled and no custom footer PNG, hide footer completely
  if (showMasterBranding === false) {
    return null;
  }

  // Calculate Contrast & Colors
  const luminance = getLuminance(effectiveBgColor);
  const isLightBg = luminance >= 0.5;
  const isWhiteCustomText = effectiveCustomTextColor && (
    effectiveCustomTextColor.toLowerCase() === '#ffffff' ||
    effectiveCustomTextColor.toLowerCase() === '#fff' ||
    effectiveCustomTextColor.toLowerCase() === 'white'
  );
  const effectiveTextColor = (effectiveCustomTextColor && effectiveCustomTextColor.trim() !== '' && !(isLightBg && isWhiteCustomText))
    ? effectiveCustomTextColor
    : (isLightBg ? '#0B132B' : '#FFFFFF');
  const separatorColor = isLightBg ? 'rgba(11, 19, 43, 0.4)' : 'rgba(255, 255, 255, 0.45)';
  const sepChar = footerConfig?.separator === 'none' ? '' : (footerConfig?.separator || '|');

  // 1. Social Username: From user profile only, no hardcoded '@AINewsMaker' default
  const rawHandle = (socialHandle || '').trim();
  const displayHandle = rawHandle
    ? (rawHandle.startsWith('@') || rawHandle.startsWith('/') ? rawHandle : `@${rawHandle}`)
    : '';

  // Social platforms: Facebook and Instagram are MANDATORY & locked (always included); YouTube, Twitter/X, LinkedIn optional
  const socialIconsList: string[] = [];
  if (activeSocialIcons.includes('youtube')) socialIconsList.push('youtube');
  // Facebook & Instagram are ALWAYS active and locked
  socialIconsList.push('facebook');
  socialIconsList.push('instagram');
  if (activeSocialIcons.includes('twitter') || activeSocialIcons.includes('x')) {
    socialIconsList.push(activeSocialIcons.includes('x') ? 'x' : 'twitter');
  }
  if (activeSocialIcons.includes('linkedin')) socialIconsList.push('linkedin');

  // 2. Website Element (Element 2) - Only if provided & enabled, no defaults
  const cleanWebsite = (websiteUrl || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
  const isWebsiteActive = Boolean(
    (footerConfig?.elements ? footerConfig.elements.showWebsite !== false : showWebsite !== false) && cleanWebsite
  );

  // 3. WhatsApp Element (Element 3) - Only if provided & enabled, no defaults
  const rawPhone = (whatsappNumber || '').trim().replace(/^\/+/, '');
  const cleanPhone = showMobileNumber !== false && rawPhone ? rawPhone : '';
  const isWhatsappActive = Boolean(
    (footerConfig?.elements ? footerConfig.elements.showPhone !== false : showMobileNumber !== false) && cleanPhone
  );

  // Format phone display (Priority 10: Formatted spacing for Indian mobile numbers)
  const rawDisplayPhone = cleanPhone
    ? (cleanPhone.startsWith('+') ? cleanPhone : `+91 ${cleanPhone}`)
    : '';
  const displayPhone = rawDisplayPhone.replace(/^(\+91\s*)(\d{5})(\d{5})$/, '$1$2 $3');

  // If user has not provided handle, website, or phone, display authentic default placeholder from template
  if (!displayHandle && !isWebsiteActive && !isWhatsappActive) {
    return (
      <div
        style={{
          backgroundColor: effectiveBgColor,
          color: effectiveTextColor,
          fontFamily: 'Noto Sans Devanagari, Arial, Helvetica, sans-serif',
        }}
        className="h-full w-full border-t border-neutral-300/40 px-2 sm:px-4 py-0 flex items-center justify-center select-none overflow-hidden text-center"
      >
        <span className="font-bold text-xs sm:text-sm tracking-wide text-center">
          | सोशल मीडिया / वेबसाइट जानकारी हेतु स्थान |
        </span>
      </div>
    );
  }

  // Determine active elements count for dynamic centering and adaptive sizing
  const activeElements: ('social' | 'website' | 'whatsapp')[] = ['social'];
  if (isWebsiteActive) activeElements.push('website');
  if (isWhatsappActive) activeElements.push('whatsapp');

  const totalActive = activeElements.length;
  const isMulti = totalActive >= 2;

  // Proportional font and icon sizes if previewScale is passed, or responsive tailwind fallback
  const computedFontSize = previewScale && previewScale > 0
    ? Math.max(8.5, Math.min(18, Math.round((totalActive >= 3 ? 29 : isMulti ? 33 : 37) * previewScale)))
    : undefined;
  const computedIconSize = previewScale && previewScale > 0
    ? Math.max(10, Math.min(24, Math.round((totalActive >= 3 ? 32 : isMulti ? 36 : 42) * previewScale)))
    : undefined;
  const computedGap = previewScale && previewScale > 0
    ? `${Math.max(3, Math.round((totalActive >= 3 ? 12 : 18) * previewScale))}px`
    : undefined;
  const computedInnerGap = previewScale && previewScale > 0
    ? `${Math.max(2, Math.round(5 * previewScale))}px`
    : undefined;

  // Responsive larger typography & uncropped icon sizes (Task 2 & User Request: icon and text further enlarged)
  const textSizeClass = totalActive >= 3
    ? 'text-[13.5px] sm:text-[15px]'
    : isMulti
    ? 'text-[14.5px] sm:text-[16px]'
    : 'text-[15.5px] sm:text-[17.5px]';

  const iconSizeClass = totalActive >= 3
    ? 'w-5 h-5 sm:w-5.5 sm:h-5.5'
    : isMulti
    ? 'w-5.5 h-5.5 sm:w-6 sm:h-6'
    : 'w-6 h-6 sm:w-6.5 sm:h-6.5';

  const pyClass = isMulti ? 'py-2 sm:py-2.5' : 'py-2.5 sm:py-3';
  const gapClass = totalActive >= 3 ? 'gap-2.5 sm:gap-4' : 'gap-3.5 sm:gap-5.5';

  const hasIndependentAlignments = Boolean(
    footerConfig && (
      footerConfig.channelNameAlign ||
      footerConfig.websiteAlign ||
      footerConfig.socialIconsAlign ||
      footerConfig.phoneAlign
    )
  );

  const customSvgIconColor = footerConfig?.footerIconColor;
  const useCustomSvgIcons = Boolean(footerConfig) || Boolean(customSvgIconColor) || isTransparentMode;
  const resolvedCustomSvgTone = useCustomSvgIcons
    ? resolveCustomFooterIconTone(effectiveBgColor, footerConfig?.footerIconStyle || footerIconStyle)
    : null;
  const resolveFooterIconSrc = (plat: string) =>
    resolvedCustomSvgTone
      ? getCustomFooterSocialSvgDataUrl(plat, resolvedCustomSvgTone, effectiveBgColor, customSvgIconColor)
      : getSocialIconSrc(plat);

  // Reusable Element Components
  const channelNameElement = (footerConfig?.elements?.showChannelName && channelName && channelName.trim()) ? (
    <span
      key="ch"
      style={{
        color: effectiveTextColor,
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
      }}
      className={`font-black ${textSizeClass} tracking-tight whitespace-nowrap`}
    >
      {channelName}
    </span>
  ) : null;

  const socialElement = (socialIconsList.length > 0 || displayHandle) ? (
    <div key="soc" className="flex items-center gap-1.5 sm:gap-2 shrink-0" style={{ gap: computedInnerGap }}>
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" style={{ gap: computedInnerGap }}>
        {socialIconsList.map((platform) => (
          <img
            key={platform}
            src={resolveFooterIconSrc(platform)}
            alt={platform}
            className={`${iconSizeClass} object-contain shrink-0`}
            style={{
              width: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
              height: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
            }}
            loading="eager"
            onError={(e) => {
              if (!useCustomSvgIcons) {
                const target = e.currentTarget;
                target.src = ICON_PATHS[platform] || `/assets/icons/${platform}.png`;
              }
            }}
          />
        ))}
      </div>
      {displayHandle && (
        <span
          style={{
            color: effectiveTextColor,
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
          }}
          className={`font-black ${textSizeClass} tracking-tight whitespace-nowrap`}
        >
          {displayHandle}
        </span>
      )}
    </div>
  ) : null;

  const websiteElement = isWebsiteActive ? (
    <div key="web" className="flex items-center gap-1.5 sm:gap-2 shrink-0" style={{ gap: computedInnerGap }}>
      <img
        src={resolveFooterIconSrc('website')}
        alt="Website"
        className={`${iconSizeClass} object-contain shrink-0`}
        style={{
          width: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
          height: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
        }}
        loading="eager"
        onError={(e) => {
          if (!useCustomSvgIcons) {
            const target = e.currentTarget;
            target.src = ICON_PATHS.website || '/assets/icons/website.png';
          }
        }}
      />
      <span
        style={{
          color: effectiveTextColor,
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
        }}
        className={`font-black ${textSizeClass} tracking-tight whitespace-nowrap`}
      >
        {cleanWebsite}
      </span>
    </div>
  ) : null;

  const phoneElement = isWhatsappActive ? (
    <div key="phone" className="flex items-center gap-1.5 sm:gap-2 shrink-0" style={{ gap: computedInnerGap }}>
      <img
        src={resolveFooterIconSrc('whatsapp')}
        alt="WhatsApp"
        className={`${iconSizeClass} object-contain shrink-0`}
        style={{
          width: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
          height: footerConfig?.iconSize ? `${footerConfig.iconSize}px` : computedIconSize ? `${computedIconSize}px` : undefined,
        }}
        loading="eager"
        onError={(e) => {
          if (!useCustomSvgIcons) {
            const target = e.currentTarget;
            target.src = ICON_PATHS.whatsapp || '/assets/icons/whatsapp.png';
          }
        }}
      />
      <span
        style={{
          color: effectiveTextColor,
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
        }}
        className={`font-black ${textSizeClass} tracking-tight whitespace-nowrap`}
      >
        {displayPhone}
      </span>
    </div>
  ) : null;

  if (hasIndependentAlignments) {
    const leftEls: React.ReactNode[] = [];
    const centerEls: React.ReactNode[] = [];
    const rightEls: React.ReactNode[] = [];

    const placeElement = (el: React.ReactNode, align?: 'left' | 'center' | 'right') => {
      if (!el) return;
      if (align === 'left') leftEls.push(el);
      else if (align === 'right') rightEls.push(el);
      else centerEls.push(el);
    };

    placeElement(channelNameElement, footerConfig?.channelNameAlign || 'left');
    placeElement(socialElement, footerConfig?.socialIconsAlign || 'left');
    placeElement(websiteElement, footerConfig?.websiteAlign || 'center');
    placeElement(phoneElement, footerConfig?.phoneAlign || 'right');

    return (
      <div
        style={{
          backgroundColor: effectiveBgColor,
          color: effectiveTextColor,
          fontFamily: 'Arial, Helvetica, sans-serif',
          paddingLeft: footerConfig?.paddingX ? `${footerConfig.paddingX}px` : undefined,
          paddingRight: footerConfig?.paddingX ? `${footerConfig.paddingX}px` : undefined,
        }}
        className="h-full w-full border-t border-neutral-300/40 px-2 sm:px-4 py-0 flex items-center justify-between select-none overflow-hidden"
      >
        <div
          className="flex items-center justify-start min-w-0 shrink-0"
          style={{ gap: footerConfig?.elementSpacing ? `${footerConfig.elementSpacing}px` : undefined }}
        >
          {leftEls}
        </div>
        <div
          className="flex items-center justify-center min-w-0 shrink-0"
          style={{ gap: footerConfig?.elementSpacing ? `${footerConfig.elementSpacing}px` : undefined }}
        >
          {centerEls}
        </div>
        <div
          className="flex items-center justify-end min-w-0 shrink-0"
          style={{ gap: footerConfig?.elementSpacing ? `${footerConfig.elementSpacing}px` : undefined }}
        >
          {rightEls}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: effectiveBgColor,
        color: effectiveTextColor,
        fontFamily: 'Arial, Helvetica, sans-serif',
        paddingLeft: footerConfig?.paddingX ? `${footerConfig.paddingX}px` : previewScale ? `${Math.max(4, Math.round(16 * previewScale))}px` : undefined,
        paddingRight: footerConfig?.paddingX ? `${footerConfig.paddingX}px` : previewScale ? `${Math.max(4, Math.round(16 * previewScale))}px` : undefined,
      }}
      className="h-full w-full border-t border-neutral-300/40 px-2 sm:px-4 py-0 flex items-center justify-center select-none overflow-hidden text-center"
    >
      {/* Dynamic Center Aligned Elements Row: Up to 3 elements, centered */}
      <div
        className={`flex items-center ${
          footerConfig?.alignment === 'left' ? 'justify-start' : footerConfig?.alignment === 'right' ? 'justify-end' : 'justify-center'
        } ${gapClass} max-w-full overflow-hidden flex-nowrap text-center`}
        style={{
          gap: footerConfig?.elementSpacing ? `${footerConfig.elementSpacing}px` : computedGap,
        }}
      >
        {/* ELEMENT 1: Social Media Icons + Username (No circular crop, original shape preserved) */}
        {socialElement}

        {/* Partition Divider 1 (between Social and Website, OR Social and WhatsApp if Website is hidden) */}
        {sepChar && (isWebsiteActive || isWhatsappActive) && socialElement && (
          <span
            style={{
              color: separatorColor,
              fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
            }}
            className="select-none text-xs sm:text-sm font-light opacity-50 shrink-0 px-0.5"
            aria-hidden="true"
          >
            {sepChar}
          </span>
        )}

        {/* ELEMENT 2: Website Icon + Website Address (if enabled & provided) */}
        {websiteElement}

        {/* Partition Divider 2 (between Website and WhatsApp if both are active) */}
        {sepChar && isWebsiteActive && isWhatsappActive && (
          <span
            style={{
              color: separatorColor,
              fontSize: computedFontSize ? `${computedFontSize}px` : undefined,
            }}
            className="select-none text-xs sm:text-sm font-light opacity-50 shrink-0 px-0.5"
            aria-hidden="true"
          >
            {sepChar}
          </span>
        )}

        {/* ELEMENT 3: WhatsApp Icon + WhatsApp Number (if enabled & provided) */}
        {phoneElement}
      </div>
    </div>
  );
};
