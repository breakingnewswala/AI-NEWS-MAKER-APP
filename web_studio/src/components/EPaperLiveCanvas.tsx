import React from 'react';
import { NewsCardData } from '../types';
import { getActiveHeaderPng } from '../lib/headerUtils';
import { getActiveFooterPng } from '../lib/footerUtils';

interface EPaperLiveCanvasProps {
  card: NewsCardData;
  compact?: boolean;
  showAdminSafeZone?: boolean;
  onUpdateImagePosition?: (slot: 'main' | 'second' | 'third', pos: { x: number; y: number; zoom: number }) => void;
}

const FONT_FAMILY_MAP: Record<string, string> = {
  'kohinoor-tiro': "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', Georgia, serif",
  'kohinoor-noto': "'Noto Sans Devanagari', 'Mangal', 'Nirmala UI', sans-serif",
  'tiro-khand': "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', Georgia, serif",
  'serif-traditional': "'Aparajita', 'Noto Serif Devanagari', 'Tiro Devanagari Hindi', serif",
  'serif-martel': "'Martel', 'Tiro Devanagari Hindi', Georgia, serif",
  'sans-modern': "'Mangal', 'Noto Sans Devanagari', 'Nirmala UI', sans-serif",
  'mukta-print': "'Mukta', 'Mangal', sans-serif",
  'kokila-khand': "'Kokila', 'Tiro Devanagari Hindi', serif",
  baloo: "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', Georgia, serif",
};

const HEADLINE_FONT_MAP: Record<string, string> = {
  'kohinoor-tiro': "'Kohinoor Devanagari', 'Noto Sans Devanagari', sans-serif",
  'kohinoor-noto': "'Khand', 'Kohinoor Devanagari', sans-serif",
  'tiro-khand': "'Khand', 'Tiro Devanagari Hindi', sans-serif",
  'serif-traditional': "'Noto Serif Devanagari', 'Tiro Devanagari Hindi', Georgia, serif",
  'serif-martel': "'Khand', 'Martel', Georgia, serif",
  'sans-modern': "'Teko', 'Khand', 'Noto Sans Devanagari', 'Mangal', sans-serif",
  'mukta-print': "'Khand', 'Mukta', sans-serif",
  'kokila-khand': "'Khand', 'Kohinoor Devanagari', sans-serif",
  baloo: "'Kohinoor Devanagari', 'Khand', sans-serif",
};

const ASPECT_RATIO_CLASS: Record<string, string> = {
  '4:5': 'aspect-[4/5]',
  '16:9': 'aspect-[16/9]',
  '9:16': 'aspect-[9/16]',
  '1:1': 'aspect-square',
};

function renderPhotoBox(
  url: string,
  caption: string | undefined,
  crop: { x?: number; y?: number; zoom?: number } | undefined,
  heightClass: string,
  compact: boolean,
  slot?: 'main' | 'second' | 'third',
  onUpdateImagePosition?: (slot: 'main' | 'second' | 'third', pos: { x: number; y: number; zoom: number }) => void
) {
  const x = crop?.x ?? 50;
  const y = crop?.y ?? 50;
  const zoom = Math.max(1, crop?.zoom ?? 1);
  const interactive = Boolean(!compact && slot && onUpdateImagePosition);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !slot || !onUpdateImagePosition) return;
    if ((e.target as HTMLElement)?.closest('button')) return;
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = x;
    const origY = y;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startClientX) / Math.max(40, box.width)) * 100;
      const dyPct = ((ev.clientY - startClientY) / Math.max(40, box.height)) * 100;
      onUpdateImagePosition(slot, {
        x: Math.max(0, Math.min(100, Math.round(origX - dxPct))),
        y: Math.max(0, Math.min(100, Math.round(origY - dyPct))),
        zoom,
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const nudge = (dx: number, dy: number, dz: number) => {
    if (!slot || !onUpdateImagePosition) return;
    onUpdateImagePosition(slot, {
      x: Math.max(0, Math.min(100, x + dx)),
      y: Math.max(0, Math.min(100, y + dy)),
      zoom: Number(Math.max(1, Math.min(2.6, zoom + dz)).toFixed(2)),
    });
  };

  return (
    <div className="border border-neutral-300 bg-neutral-100 rounded-sm overflow-hidden flex flex-col">
      <div
        onPointerDown={handlePointerDown}
        title={interactive ? 'फोटो को ड्रैग करके मूव करें या +/- से ज़ूम करें' : undefined}
        className={`group w-full ${heightClass} overflow-hidden relative bg-neutral-200 ${
          interactive ? 'cursor-move touch-none' : ''
        }`}
      >
        <img
          src={url}
          alt={caption || 'E-Paper Photo'}
          draggable={false}
          className="w-full h-full object-cover block pointer-events-none"
          style={{
            objectPosition: `${x}% ${y}%`,
            transform: zoom > 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${x}% ${y}%`,
          }}
        />
        {interactive && (
          <div className="absolute top-1 right-1 z-20 flex items-center gap-0.5 bg-slate-950/80 text-white rounded px-1 py-0.5 text-[8px] font-black opacity-85 group-hover:opacity-100 shadow">
            <button type="button" onClick={() => nudge(-8, 0, 0)} className="px-1 hover:text-amber-300 cursor-pointer" title="बाएं">◀</button>
            <button type="button" onClick={() => nudge(8, 0, 0)} className="px-1 hover:text-amber-300 cursor-pointer" title="दाएं">▶</button>
            <button type="button" onClick={() => nudge(0, 0, -0.15)} className="px-1 hover:text-amber-300 cursor-pointer" title="ज़ूम आउट">−</button>
            <button type="button" onClick={() => nudge(0, 0, 0.15)} className="px-1 hover:text-amber-300 cursor-pointer" title="ज़ूम इन">+</button>
            {(zoom > 1 || x !== 50 || y !== 50) && (
              <button
                type="button"
                onClick={() => slot && onUpdateImagePosition?.(slot, { x: 50, y: 50, zoom: 1 })}
                className="px-1 text-rose-300 hover:text-rose-200 cursor-pointer"
                title="रीसेट"
              >
                ↺
              </button>
            )}
          </div>
        )}
      </div>
      {caption && !compact && (
        <div className="px-1.5 py-0.5 bg-neutral-200/90 text-[7.5px] font-semibold text-neutral-800 truncate border-t border-neutral-300">
          फोटो: {caption}
        </div>
      )}
    </div>
  );
}

function renderAdCard(ad: any, compact: boolean, isMovable = false) {
  if (!ad?.showAd) return null;
  if (ad.adType === 'photo' && ad.imageUrl) {
    return (
      <div className="w-full h-full border border-red-400 rounded overflow-hidden bg-white shadow-sm">
        <img src={ad.imageUrl} alt={ad.title || 'Ad'} className="w-full h-full object-cover block" />
      </div>
    );
  }
  return (
    <div
      className={`border border-red-400 bg-[#FFFBF2] rounded overflow-hidden shadow-sm flex flex-col justify-center ${
        isMovable ? 'w-full h-full p-1.5 text-center' : compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
      }`}
    >
      <div className={`bg-red-700 text-white font-black rounded-sm px-1.5 py-0.5 truncate mx-auto ${compact ? 'text-[5px]' : 'text-[8px]'}`}>
        {ad.title || 'विज्ञापन'}
      </div>
      {ad.subtitle && !compact && (
        <div className="text-[7.5px] font-bold text-neutral-900 truncate mt-0.5 text-center">
          {ad.subtitle}
        </div>
      )}
      {ad.contact && !compact && (
        <div className="text-[7.5px] font-black text-red-700 truncate text-center">
          📞 {ad.contact}
        </div>
      )}
    </div>
  );
}

export const EPaperLiveCanvas: React.FC<EPaperLiveCanvasProps> = ({
  card,
  compact = false,
  showAdminSafeZone = false,
  onUpdateImagePosition,
}) => {
  const aspectClass = ASPECT_RATIO_CLASS[card.aspectRatio || '4:5'] || 'aspect-[4/5]';
  const paperBg = card.epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0';
  const fontKey = card.epaperFontFamily || 'kohinoor-tiro';
  const fontFamily = card.epaperBodyFont || FONT_FAMILY_MAP[fontKey] || FONT_FAMILY_MAP['kohinoor-tiro'];
  const headlineFontFamily = card.epaperHeadlineFont || HEADLINE_FONT_MAP[fontKey] || HEADLINE_FONT_MAP['kohinoor-tiro'];
  const subHeadlineFontFamily = card.epaperSubHeadlineFont || headlineFontFamily;

  const ratioKey = card.aspectRatio || '4:5';
  const hasPerRatioHeaders = Boolean((card as any).epaperHeadersByRatio);
  const hasPerRatioFooters = Boolean((card as any).epaperFootersByRatio);
  const headerUrl = hasPerRatioHeaders
    ? ((card as any).epaperHeadersByRatio?.[ratioKey] || '')
    : (getActiveHeaderPng(card) || '');
  const footerUrl = hasPerRatioFooters
    ? ((card as any).epaperFootersByRatio?.[ratioKey] || '')
    : (getActiveFooterPng(card) || '');
  const headerPreset = (card as any).epaperHeaderPreset || 'classic_masthead';
  const footerPreset = (card as any).epaperFooterPreset || 'newspaper_rni_social';
  const showDate = card.showDate !== false;

  const imgMain = card.images?.main || '';
  const imgSecond = card.images?.second || '';
  const imgThird = card.images?.third || '';

  const photoLayout = card.epaperPhotoLayout || (
    card.epaperPhotoCount === 0 ? '0_none' :
    card.epaperPhotoCount === 2 ? '2_side' :
    card.epaperPhotoCount === 3 ? '3_split' :
    '1_top'
  );

  const heightMode = card.epaperPhotoHeightMode || 'normal';
  const isWide = card.aspectRatio === '16:9';
  const isStory = card.aspectRatio === '9:16';
  const topPhotoHeightClass = compact
    ? 'h-8'
    : isWide
    ? heightMode === 'compact' ? 'h-12' : 'h-16'
    : isStory
    ? heightMode === 'compact' ? 'h-20' : heightMode === 'tall' ? 'h-36' : heightMode === 'extra-tall' ? 'h-40' : 'h-28'
    : heightMode === 'compact'
    ? 'h-16'
    : heightMode === 'tall'
    ? 'h-28'
    : heightMode === 'extra-tall'
    ? 'h-32'
    : 'h-22';

  const bottomPhotoHeightClass = compact ? 'h-7' : heightMode === 'compact' ? 'h-12' : 'h-16';

  const storyLayout = card.epaperStoryLayout || '2_equal_cols';
  const bodyText = (card.epaperArticleBody || '').trim();
  const extractFirstGrapheme = (txt: string): string => {
    if (!txt) return '';
    try {
      const Seg = (Intl as any)?.Segmenter;
      if (Seg) {
        const segs = Array.from(new Seg('hi', { granularity: 'grapheme' }).segment(txt)) as Array<{ segment: string }>;
        if (segs[0]?.segment) return segs[0].segment;
      }
    } catch {}
    const m = txt.match(/^[\u0900-\u097F][\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0901-\u0903\u093C]*(?:\u094D[\u0900-\u097F][\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0901-\u0903\u093C]*)?|^\S/);
    return m ? m[0] : Array.from(txt)[0] || '';
  };
  const firstChar = extractFirstGrapheme(bodyText);
  const restText = bodyText ? bodyText.slice(firstChar.length).trimStart() : '';
  const useDropCap = (card.epaperDropCap ?? true) && firstChar.length > 0;

  const bodySizePx = compact
    ? 6
    : Math.max(8.5, Math.min(12.5, Math.round((card.epaperFontSize || 17) * 0.58)));
  const headlineSizePx = compact
    ? 9
    : Math.max(13, Math.min(20, Math.round((card.headlineFontSize || 28) * (isWide ? 0.52 : 0.62))));
  const subHeadlineSizePx = compact
    ? 5.5
    : Math.max(7.5, Math.min(14, Math.round((card.epaperSubHeadlineFontSize || 20) * 0.48)));

  const todayDisplay =
    card.date ||
    new Date().toLocaleDateString('hi-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'long',
    });

  const ads = [card.epaperAd, (card as any).epaperAd2].filter((a) => a && a.showAd);
  const movableAds = ads.filter((a) => a?.placement === 'movable');
  const rightColAds = ads.filter((a) => a?.placement === 'right_col');
  const bottomStripAds = ads.filter((a) => a?.placement === 'bottom_strip' || a?.placement === 'auto' || !a?.placement);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-lg shadow-2xl border border-neutral-300 flex flex-col select-none`}
      style={{ backgroundColor: paperBg, fontFamily, color: '#111827' }}
    >
      {/* 1. TOP HEADER ZONE (CUSTOM PNG ZERO-GAP OR NEWSPAPER MASTHEAD PRESETS) */}
      {headerUrl ? (
        <div className="w-full shrink-0 overflow-hidden leading-none">
          <img
            src={headerUrl}
            alt="E-Paper Header"
            className="w-full h-auto max-h-24 object-cover object-top block"
          />
        </div>
      ) : (
        <div
          className={`w-full shrink-0 text-white border-b-2 ${
            headerPreset === 'bureau_edition'
              ? 'bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border-amber-400'
              : headerPreset === 'breaking_bulletin'
              ? 'bg-gradient-to-r from-neutral-950 via-red-900 to-neutral-950 border-red-500'
              : 'bg-gradient-to-r from-red-800 via-red-700 to-red-900 border-amber-400'
          } ${compact ? 'px-1.5 py-0.5' : isWide ? 'px-2.5 py-1' : 'px-3 py-1.5'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className={`${compact ? 'text-[8px]' : isWide ? 'text-xs' : 'text-sm'} font-black tracking-tight truncate`}>
                {card.channelNameHi || card.channelNameEn || 'BREAKING NEWS WALA'}
              </div>
              <div className={`${compact ? 'text-[5px]' : isWide ? 'text-[7.5px]' : 'text-[8.5px]'} text-amber-200 font-semibold truncate`}>
                {card.epaperCity || 'डिजिटल समाचार'} • {headerPreset === 'bureau_edition' ? 'राष्ट्रीय ब्यूरो संस्करण' : headerPreset === 'breaking_bulletin' ? 'विशेष ब्रेकिंग बुलेटिन' : 'WhatsApp ई-पेपर संस्करण'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. KICKER / RNI / OPTIONAL DATE BAR */}
      <div
        className={`w-full shrink-0 border-y border-neutral-300 flex items-center justify-between gap-1 bg-black/[0.03] ${
          compact ? 'px-1.5 py-0.5 text-[5px]' : 'px-2.5 py-0.5 text-[8.5px]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {card.epaperKicker && (() => {
            const rStyle = card.epaperRibbonStyle || 'solid';
            const rBg = card.epaperRibbonColor || '#B91C1C';
            const rFg = card.epaperRibbonTextColor || '#FFFFFF';
            const rFont =
              card.epaperRibbonFont === 'serif'
                ? "'Noto Serif Devanagari', Georgia, serif"
                : card.epaperRibbonFont === 'sans'
                ? "'Noto Sans Devanagari', sans-serif"
                : card.epaperRibbonFont === 'baloo'
                ? "'Baloo 2', 'Noto Sans Devanagari', sans-serif"
                : undefined;
            const radiusClass = rStyle === 'pill' ? 'rounded-full' : rStyle === 'sharp' ? 'rounded-none' : 'rounded-sm';
            const styleObj: React.CSSProperties = {
              fontFamily: rFont,
              ...(rStyle === 'outline'
                ? { backgroundColor: '#FFFFFF', border: `1.5px solid ${rBg}`, color: card.epaperRibbonTextColor || rBg }
                : rStyle === 'gradient'
                ? { background: `linear-gradient(90deg, ${rBg}, #7F1D1D)`, color: rFg }
                : { backgroundColor: rBg, color: rFg }),
            };
            return (
              <span className={`inline-flex items-center justify-center leading-none font-black px-2 py-1 shrink-0 ${radiusClass}`} style={styleObj}>
                {card.epaperKicker}
              </span>
            );
          })()}
          <span className="font-bold text-neutral-700 truncate">
            {(card as any).epaperEditionNumber || 'ई-पेपर विशेष संस्करण'}
            {card.epaperShowRni !== false && card.epaperRniNumber ? ` • ${card.epaperRniNumber}` : ''}
          </span>
        </div>
        {showDate && (
          <span className="font-bold text-neutral-800 shrink-0">
            {todayDisplay}
          </span>
        )}
      </div>

      {/* Optional Suvichar Strip */}
      {(card as any).epaperShowSuvichar && card.epaperSuvichar && !compact && (
        <div className="w-full shrink-0 bg-amber-100/80 border-b border-amber-300 px-2.5 py-0.5 text-[8px] font-bold text-amber-950 truncate text-center">
          ✨ {card.epaperSuvichar}
        </div>
      )}

      {/* 3. CENTER SAFE CONTENT AREA */}
      <div
        className={`relative flex-1 min-h-0 overflow-hidden flex flex-col ${
          compact ? 'px-1.5 py-1 gap-0.5' : 'px-2.5 py-1.5 gap-1'
        }`}
      >
        {/* Headline & Sub-headline */}
        <div className="shrink-0">
          <h2
            className="font-bold leading-[1.18] text-neutral-950"
            style={{ fontSize: `${headlineSizePx}px`, fontFamily: headlineFontFamily }}
          >
            {card.epaperHeadline || card.headline || 'मुख्य समाचार शीर्षक यहाँ दिखाई देगा'}
          </h2>
          {(card.epaperSubHeadline || card.subHeadline) && (
            <p
              className={`font-semibold text-neutral-700 leading-[1.4] mt-0.5 ${compact ? 'line-clamp-1' : 'line-clamp-2'}`}
              style={{ fontSize: `${subHeadlineSizePx}px`, fontFamily: subHeadlineFontFamily }}
            >
              {card.epaperSubHeadline || card.subHeadline}
            </p>
          )}
        </div>

        {/* Byline + Promo Tagline */}
        {(card.epaperByline || card.epaperPromoTagline) && (
          <div
            className={`shrink-0 border-y border-neutral-300 flex items-center justify-between gap-2 ${
              compact ? 'py-0.5 text-[4.8px]' : 'py-0.5 text-[8px]'
            }`}
          >
            <span className="font-bold text-neutral-800 truncate">
              ✍️ {card.epaperByline || card.channelNameHi || card.channelNameEn}
            </span>
            {card.epaperPromoTagline && (
              <span className="font-black text-red-700 truncate shrink-0">
                {card.epaperPromoTagline}
              </span>
            )}
          </div>
        )}

        {/* TOP PHOTOS (1_top, 2_side, 3_split, 1_top_2_bottom) */}
        {photoLayout === '1_top' && imgMain && (
          <div className="shrink-0">
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
          </div>
        )}

        {photoLayout === '2_side' && imgMain && (
          <div className={`shrink-0 grid gap-1.5 ${imgSecond ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, topPhotoHeightClass, compact, 'second', onUpdateImagePosition)}
          </div>
        )}

        {photoLayout === '3_split' && imgMain && (
          <div className="shrink-0 grid grid-cols-3 gap-1.5">
            <div className="col-span-2">
              {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
            </div>
            <div className="col-span-1 flex flex-col gap-1">
              {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, compact ? 'h-3.5' : 'h-10', compact, 'second', onUpdateImagePosition)}
              {imgThird && renderPhotoBox(imgThird, card.epaperPhotoCaption3, card.imagePositions?.third, compact ? 'h-3.5' : 'h-10', compact, 'third', onUpdateImagePosition)}
            </div>
          </div>
        )}

        {photoLayout === '1_top_2_bottom' && imgMain && (
          <div className="shrink-0">
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
          </div>
        )}

        {/* STORY COLUMNS + THUMBNAIL / QUOTE / HIGHLIGHTS / RIGHT-COL ADS */}
        <div className="flex-1 min-h-0 overflow-hidden flex gap-2">
          {storyLayout === 'story_with_highlights' ? (
            <>
              <div
                className="w-[62%] text-justify font-normal leading-[1.52] text-neutral-900 overflow-hidden pr-1.5 border-r border-neutral-300"
                style={{ fontSize: `${bodySizePx}px` }}
              >
                {photoLayout === '1_thumb_left' && imgMain && (
                  <div className="float-left w-[44%] mr-1.5 mb-1">
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-7' : 'h-14', compact, 'main', onUpdateImagePosition)}
                  </div>
                )}
                {useDropCap ? (
                  <>
                    <span
                      className="inline-block float-left font-black text-red-700 leading-[0.82] mr-1.5 mb-0.5"
                      style={{ fontSize: `${Math.round(bodySizePx * 2.05)}px` }}
                    >
                      {firstChar}
                    </span>
                    {restText}
                  </>
                ) : (
                  bodyText || 'खबर का विवरण यहाँ दिखाई देगा।'
                )}
              </div>
              <div className="w-[38%] flex flex-col gap-1 overflow-hidden">
                <div className="bg-amber-50 border border-amber-300 rounded p-1.5 overflow-hidden flex flex-col gap-0.5">
                  <div className={`${compact ? 'text-[5px]' : 'text-[8.5px]'} font-black text-red-800 border-b border-amber-300 pb-0.5`}>
                    📌 {card.epaperHighlightsTitle || 'मुख्य बिंदु'}
                  </div>
                  <ul className={`${compact ? 'text-[4.5px]' : 'text-[8px]'} space-y-0.5 text-neutral-800 font-semibold list-disc pl-3`}>
                    {(card.epaperHighlights || []).slice(0, 4).map((hl, i) => (
                      <li key={i} className="leading-tight">{hl}</li>
                    ))}
                  </ul>
                </div>
                {photoLayout === '1_below_highlights' && imgMain && (
                  <div className="shrink-0">
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-6' : 'h-14', compact, 'main', onUpdateImagePosition)}
                  </div>
                )}
                {!compact && rightColAds.map((ad, idx) => (
                  <div key={idx} className="shrink-0">{renderAdCard(ad, compact)}</div>
                ))}
              </div>
            </>
          ) : (
            <div className="w-full h-full overflow-hidden flex flex-col gap-1">
              <div
                className="flex-1 min-h-0 overflow-hidden text-justify font-normal leading-[1.52] text-neutral-900"
                style={{
                  fontSize: `${bodySizePx}px`,
                  columnCount: 2,
                  columnGap: compact ? '6px' : '12px',
                  columnRule: '1px solid #d4d4d8',
                }}
              >
                {photoLayout === '1_thumb_left' && imgMain && (
                  <div className="mb-1">
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-7' : 'h-14', compact, 'main', onUpdateImagePosition)}
                  </div>
                )}
                {useDropCap ? (
                  <>
                    <span
                      className="inline-block float-left font-black text-red-700 leading-[0.82] mr-1.5 mb-0.5"
                      style={{ fontSize: `${Math.round(bodySizePx * 2.0)}px` }}
                    >
                      {firstChar}
                    </span>
                    {restText}
                  </>
                ) : (
                  bodyText || 'खबर का विवरण यहाँ दिखाई देगा।'
                )}
              </div>

              {storyLayout === '2_cols_with_quote' && card.epaperQuoteText && !compact && (
                <div className="shrink-0 bg-red-50 border-l-4 border-red-700 px-2 py-1 rounded-r text-[8.5px]">
                  <p className="font-bold italic text-neutral-900 line-clamp-2">“{card.epaperQuoteText}”</p>
                  {card.epaperQuoteSpeaker && (
                    <p className="text-[7.5px] font-black text-red-800 text-right mt-0.5">— {card.epaperQuoteSpeaker}</p>
                  )}
                </div>
              )}

              {storyLayout === '2_cols_with_highlights' && (card.epaperHighlights?.length || 0) > 0 && !compact && (
                <div className="shrink-0 bg-amber-50 border border-amber-300 rounded px-2 py-1 text-[8px]">
                  <span className="font-black text-red-800 mr-1.5">
                    📌 {card.epaperHighlightsTitle || 'मुख्य बिंदु'}:
                  </span>
                  <span className="font-semibold text-neutral-800">
                    {(card.epaperHighlights || []).slice(0, 3).join(' • ')}
                  </span>
                </div>
              )}

              {photoLayout === '1_below_highlights' && imgMain && (
                <div className="shrink-0">
                  {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, bottomPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM PHOTOS (2_column_bottom, 1_top_2_bottom) */}
        {photoLayout === '2_column_bottom' && (imgMain || imgSecond) && (
          <div className={`shrink-0 grid gap-1.5 ${imgMain && imgSecond ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {imgMain && renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, bottomPhotoHeightClass, compact, 'main', onUpdateImagePosition)}
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, bottomPhotoHeightClass, compact, 'second', onUpdateImagePosition)}
          </div>
        )}

        {photoLayout === '1_top_2_bottom' && (imgSecond || imgThird) && (
          <div className={`shrink-0 grid gap-1.5 ${imgSecond && imgThird ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, bottomPhotoHeightClass, compact, 'second', onUpdateImagePosition)}
            {imgThird && renderPhotoBox(imgThird, card.epaperPhotoCaption3, card.imagePositions?.third, bottomPhotoHeightClass, compact, 'third', onUpdateImagePosition)}
          </div>
        )}

        {/* EXTRA READ HEADLINES ("और पढ़ें" 1-2 Text-Only Headlines for remaining space) */}
        {!compact && Array.isArray(card.epaperExtraReadHeadlines) && card.epaperExtraReadHeadlines.filter((h) => h && h.trim()).length > 0 && (
          <div className="shrink-0 bg-neutral-100 border border-neutral-300 rounded px-2 py-1 space-y-0.5">
            <div className="text-[7.5px] font-black text-red-800 uppercase tracking-wide">
              📰 और पढ़ें:
            </div>
            {card.epaperExtraReadHeadlines
              .filter((h) => h && h.trim())
              .slice(0, 2)
              .map((hl, i) => (
                <div key={i} className="text-[8px] font-bold text-neutral-900 leading-tight truncate">
                  • {hl}
                </div>
              ))}
          </div>
        )}

        {/* AUTO / BOTTOM STRIP ADS */}
        {!compact && bottomStripAds.length > 0 && (
          <div className={`shrink-0 grid gap-1.5 ${bottomStripAds.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {bottomStripAds.map((ad, idx) => (
              <div key={idx}>{renderAdCard(ad, compact)}</div>
            ))}
          </div>
        )}

        {/* MOVABLE ADS OVERLAY */}
        {!compact && movableAds.map((ad, idx) => (
          <div
            key={idx}
            className="absolute z-20 pointer-events-none"
            style={{
              left: `${ad?.x ?? 50}%`,
              top: `${ad?.y ?? 60}%`,
              width: `${ad?.width ?? 45}%`,
              height: `${ad?.height ?? 22}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {renderAdCard(ad, compact, true)}
          </div>
        ))}
      </div>

      {/* 4. BOTTOM FOOTER ZONE (CUSTOM PNG ZERO-GAP OR NEWSPAPER FOOTER PRESETS) */}
      {footerUrl ? (
        <div className="w-full shrink-0 mt-auto overflow-hidden leading-none">
          <img
            src={footerUrl}
            alt="E-Paper Footer"
            className="w-full h-auto max-h-16 object-cover object-bottom block"
          />
        </div>
      ) : (
        <div
          className={`w-full shrink-0 mt-auto text-white border-t-2 flex items-center justify-between ${
            footerPreset === 'whatsapp_reader_bar'
              ? 'bg-emerald-950 border-emerald-400'
              : footerPreset === 'daily_page_footer'
              ? 'bg-slate-900 border-amber-400'
              : 'bg-neutral-900 border-red-600'
          } ${compact ? 'px-1.5 py-0.5 text-[4.8px]' : isWide ? 'px-2.5 py-0.5 text-[7.5px]' : 'px-3 py-1 text-[8.5px]'}`}
        >
          <span className="font-bold text-amber-300 truncate">{card.channelNameHi || card.channelNameEn || 'BREAKING NEWS WALA'}</span>
          <span className="font-semibold text-neutral-300 truncate">
            {footerPreset === 'daily_page_footer'
              ? `पृष्ठ 1 • ${card.socialHandle || '@ainewsmaker'}`
              : footerPreset === 'whatsapp_reader_bar'
              ? `📲 WhatsApp रीडर • ${card.socialHandle || '@ainewsmaker'}`
              : card.socialHandle || '@ainewsmaker'}
          </span>
        </div>
      )}

      {/* 5. ADMIN-ONLY SAFE ZONE OVERLAY (Header above top line, Footer below bottom line, Text Safe Zone in middle) */}
      {showAdminSafeZone && !compact && (
        <div className="absolute inset-0 z-40 pointer-events-none">
          {/* Top Header Safe Boundary */}
          <div
            className="absolute inset-x-0 top-0 border-b-2 border-dashed border-amber-500 bg-amber-500/10 flex items-end justify-end px-1.5 pb-0.5"
            style={{ height: `${isWide ? 13 : isStory ? 9 : 11}%` }}
          >
            <span className="bg-amber-500 text-slate-950 text-[7px] font-black px-1 rounded-xs">
              ▲ हेडर सेफ लाइन (ऊपर रखें)
            </span>
          </div>

          {/* Center Text Safe Zone */}
          <div
            className="absolute border-2 border-dashed border-emerald-500/80 bg-emerald-500/5 flex items-start justify-end p-1"
            style={{
              top: `${(isWide ? 13 : isStory ? 9 : 11) + 0.8}%`,
              bottom: `${(isStory ? 5 : 6) + 0.8}%`,
              left: '3.5%',
              right: '3.5%',
            }}
          >
            <span className="bg-emerald-600 text-white text-[7px] font-black px-1 rounded-xs">
              🛡️ TEXT SAFE ZONE (हेडर/फुटर बाहर रखें)
            </span>
          </div>

          {/* Bottom Footer Safe Boundary */}
          <div
            className="absolute inset-x-0 bottom-0 border-t-2 border-dashed border-sky-500 bg-sky-500/10 flex items-start justify-end px-1.5 pt-0.5"
            style={{ height: `${isStory ? 5 : 6}%` }}
          >
            <span className="bg-sky-500 text-slate-950 text-[7px] font-black px-1 rounded-xs">
              ▼ फुटर सेफ लाइन (नीचे रखें)
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
