import React from 'react';
import { NewsCardData } from '../types';
import { getActiveHeaderPng } from '../lib/headerUtils';
import { getActiveFooterPng } from '../lib/footerUtils';

interface EPaperLiveCanvasProps {
  card: NewsCardData;
  compact?: boolean;
}

const FONT_FAMILY_MAP: Record<string, string> = {
  'serif-traditional': "'Noto Serif Devanagari', 'Noto Serif', Georgia, serif",
  'serif-martel': "'Martel', 'Noto Serif Devanagari', Georgia, serif",
  'sans-modern': "'Noto Sans Devanagari', 'Noto Sans', sans-serif",
  baloo: "'Baloo 2', 'Noto Sans Devanagari', sans-serif",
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
  compact: boolean
) {
  const x = crop?.x ?? 50;
  const y = crop?.y ?? 50;
  const zoom = Math.max(1, crop?.zoom ?? 1);
  return (
    <div className="border border-neutral-300 bg-neutral-100 rounded-sm overflow-hidden flex flex-col">
      <div className={`w-full ${heightClass} overflow-hidden relative bg-neutral-200`}>
        <img
          src={url}
          alt={caption || 'E-Paper Photo'}
          className="w-full h-full object-cover block"
          style={{
            objectPosition: `${x}% ${y}%`,
            transform: zoom > 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${x}% ${y}%`,
          }}
        />
      </div>
      {caption && !compact && (
        <div className="px-1.5 py-0.5 bg-neutral-200/90 text-[7.5px] font-semibold text-neutral-800 truncate border-t border-neutral-300">
          📷 {caption}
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
}) => {
  const aspectClass = ASPECT_RATIO_CLASS[card.aspectRatio || '4:5'] || 'aspect-[4/5]';
  const paperBg = card.epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0';
  const fontFamily = FONT_FAMILY_MAP[card.epaperFontFamily || 'serif-traditional'] || FONT_FAMILY_MAP['serif-traditional'];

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
  const topPhotoHeightClass = compact
    ? 'h-8'
    : isWide
    ? heightMode === 'compact' ? 'h-12' : 'h-16'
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
  const firstChar = bodyText ? Array.from(bodyText)[0] : '';
  const restText = bodyText ? Array.from(bodyText).slice(1).join('') : '';
  const useDropCap = (card.epaperDropCap ?? true) && firstChar.length > 0;

  const bodySizePx = compact
    ? 6
    : Math.max(8.5, Math.min(12.5, Math.round((card.epaperFontSize || 17) * 0.58)));
  const headlineSizePx = compact
    ? 9
    : Math.max(13, Math.min(20, Math.round((card.headlineFontSize || 28) * (isWide ? 0.52 : 0.62))));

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
      className={`relative w-full ${aspectClass} overflow-hidden rounded-lg shadow-2xl border border-neutral-300 flex flex-col justify-between select-none`}
      style={{ backgroundColor: paperBg, fontFamily, color: '#111827' }}
    >
      {/* 1. TOP HEADER ZONE (CUSTOM PNG FULL-FILL OR NEWSPAPER MASTHEAD PRESETS) */}
      {headerUrl ? (
        <div
          className="w-full shrink-0 overflow-hidden bg-white"
          style={{ height: isWide ? (compact ? '13%' : '12%') : (compact ? '16%' : '15%') }}
        >
          <img
            src={headerUrl}
            alt="E-Paper Header"
            className="w-full h-full object-fill block"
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
            {showDate && (
              <div className={`${compact ? 'text-[5px]' : isWide ? 'text-[7.5px]' : 'text-[8.5px]'} text-right font-bold text-white/90 shrink-0`}>
                {todayDisplay}
              </div>
            )}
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
          {card.epaperKicker && (
            <span className="bg-red-700 text-white font-black px-1.5 py-0.2 rounded-sm shrink-0">
              {card.epaperKicker}
            </span>
          )}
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
            className="font-black leading-[1.14] text-neutral-950"
            style={{ fontSize: `${headlineSizePx}px` }}
          >
            {card.epaperHeadline || card.headline || 'मुख्य समाचार शीर्षक यहाँ दिखाई देगा'}
          </h2>
          {(card.epaperSubHeadline || card.subHeadline) && (
            <p
              className={`font-bold text-neutral-700 leading-snug mt-0.5 ${
                compact ? 'text-[5.5px] line-clamp-1' : 'text-[9.5px] line-clamp-2'
              }`}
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
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact)}
          </div>
        )}

        {photoLayout === '2_side' && imgMain && (
          <div className={`shrink-0 grid gap-1.5 ${imgSecond ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact)}
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, topPhotoHeightClass, compact)}
          </div>
        )}

        {photoLayout === '3_split' && imgMain && (
          <div className="shrink-0 grid grid-cols-3 gap-1.5">
            <div className="col-span-2">
              {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact)}
            </div>
            <div className="col-span-1 flex flex-col gap-1">
              {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, compact ? 'h-3.5' : 'h-10', compact)}
              {imgThird && renderPhotoBox(imgThird, card.epaperPhotoCaption3, card.imagePositions?.third, compact ? 'h-3.5' : 'h-10', compact)}
            </div>
          </div>
        )}

        {photoLayout === '1_top_2_bottom' && imgMain && (
          <div className="shrink-0">
            {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, topPhotoHeightClass, compact)}
          </div>
        )}

        {/* STORY COLUMNS + THUMBNAIL / QUOTE / HIGHLIGHTS / RIGHT-COL ADS */}
        <div className="flex-1 min-h-0 overflow-hidden flex gap-2">
          {storyLayout === 'story_with_highlights' ? (
            <>
              <div
                className="w-[62%] text-justify leading-[1.35] text-neutral-900 overflow-hidden pr-1.5 border-r border-neutral-300"
                style={{ fontSize: `${bodySizePx}px` }}
              >
                {photoLayout === '1_thumb_left' && imgMain && (
                  <div className="float-left w-[44%] mr-1.5 mb-1">
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-7' : 'h-14', compact)}
                  </div>
                )}
                {useDropCap ? (
                  <>
                    <span
                      className="float-left font-black text-red-700 leading-[0.85] mr-1 mt-0.5"
                      style={{ fontSize: `${bodySizePx * 2.2}px` }}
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
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-6' : 'h-14', compact)}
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
                className="flex-1 min-h-0 overflow-hidden text-justify leading-[1.35] text-neutral-900"
                style={{
                  fontSize: `${bodySizePx}px`,
                  columnCount: 2,
                  columnGap: compact ? '6px' : '12px',
                  columnRule: '1px solid #d4d4d8',
                }}
              >
                {photoLayout === '1_thumb_left' && imgMain && (
                  <div className="mb-1">
                    {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, compact ? 'h-7' : 'h-14', compact)}
                  </div>
                )}
                {useDropCap ? (
                  <>
                    <span
                      className="float-left font-black text-red-700 leading-[0.85] mr-1 mt-0.5"
                      style={{ fontSize: `${bodySizePx * 2.1}px` }}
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
                  {renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, bottomPhotoHeightClass, compact)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM PHOTOS (2_column_bottom, 1_top_2_bottom) */}
        {photoLayout === '2_column_bottom' && (imgMain || imgSecond) && (
          <div className={`shrink-0 grid gap-1.5 ${imgMain && imgSecond ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {imgMain && renderPhotoBox(imgMain, card.epaperPhotoCaption, card.imagePositions?.main, bottomPhotoHeightClass, compact)}
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, bottomPhotoHeightClass, compact)}
          </div>
        )}

        {photoLayout === '1_top_2_bottom' && (imgSecond || imgThird) && (
          <div className={`shrink-0 grid gap-1.5 ${imgSecond && imgThird ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {imgSecond && renderPhotoBox(imgSecond, card.epaperPhotoCaption2, card.imagePositions?.second, bottomPhotoHeightClass, compact)}
            {imgThird && renderPhotoBox(imgThird, card.epaperPhotoCaption3, card.imagePositions?.third, bottomPhotoHeightClass, compact)}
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

      {/* 4. BOTTOM FOOTER ZONE (CUSTOM PNG FULL-FILL OR NEWSPAPER FOOTER PRESETS) */}
      {footerUrl ? (
        <div
          className="w-full shrink-0 mt-auto overflow-hidden bg-white"
          style={{ height: isWide ? (compact ? '10%' : '9%') : (compact ? '12%' : '11%') }}
        >
          <img
            src={footerUrl}
            alt="E-Paper Footer"
            className="w-full h-full object-fill block"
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
    </div>
  );
};
