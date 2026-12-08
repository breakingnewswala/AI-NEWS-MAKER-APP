import React from 'react';
import { NewsCardData } from '../types';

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

export const EPaperLiveCanvas: React.FC<EPaperLiveCanvasProps> = ({
  card,
  compact = false,
}) => {
  const aspectClass = ASPECT_RATIO_CLASS[card.aspectRatio || '4:5'] || 'aspect-[4/5]';
  const paperBg = card.epaperTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0';
  const fontFamily = FONT_FAMILY_MAP[card.epaperFontFamily || 'serif-traditional'] || FONT_FAMILY_MAP['serif-traditional'];

  const headerUrl = card.epaperHeaderImage || '';
  const footerUrl = card.epaperFooterImage || '';
  const showDate = card.showDate !== false;

  const photos = [
    card.imageUrl ? { url: card.imageUrl, caption: card.epaperPhotoCaptions?.[0] || '' } : null,
    ...(card.epaperSecondaryImages || [])
      .filter(Boolean)
      .slice(0, 2)
      .map((url, idx) => ({ url, caption: card.epaperPhotoCaptions?.[idx + 1] || '' })),
  ].filter(Boolean) as Array<{ url: string; caption: string }>;

  const storyLayout = card.epaperStoryLayout || '2_equal_cols';
  const bodyText = (card.epaperArticleBody || '').trim();
  const firstChar = bodyText ? Array.from(bodyText)[0] : '';
  const restText = bodyText ? Array.from(bodyText).slice(1).join('') : '';
  const useDropCap = (card.epaperDropCap ?? true) && firstChar.length > 0;

  const isWide = card.aspectRatio === '16:9';
  const bodySizePx = compact
    ? 6.5
    : Math.max(9.5, Math.min(13.5, Math.round((card.epaperFontSize || 17) * 0.62)));
  const headlineSizePx = compact
    ? 9.5
    : Math.max(14, Math.min(22, Math.round((card.headlineSize || 28) * (isWide ? 0.56 : 0.68))));

  const todayDisplay =
    card.date ||
    new Date().toLocaleDateString('hi-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'long',
    });

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-lg shadow-2xl border border-neutral-300 flex flex-col justify-between select-none`}
      style={{ backgroundColor: paperBg, fontFamily, color: '#111827' }}
    >
      {/* 1. TOP HEADER ZONE (PNG OR NEWSPAPER MASTHEAD) */}
      {headerUrl ? (
        <div
          className="w-full shrink-0 overflow-hidden bg-white"
          style={{ maxHeight: `${card.epaperHeaderHeightPercent || 16}%` }}
        >
          <img
            src={headerUrl}
            alt="E-Paper Header"
            className="w-full h-full object-contain object-top block"
          />
        </div>
      ) : (
        <div
          className={`w-full shrink-0 bg-gradient-to-r from-red-800 via-red-700 to-red-900 text-white border-b-2 border-amber-400 ${
            compact ? 'px-1.5 py-1' : 'px-3 py-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className={`${compact ? 'text-[9px]' : 'text-sm sm:text-base'} font-black tracking-tight truncate`}>
                {card.channelName || 'BREAKING NEWS WALA'}
              </div>
              <div className={`${compact ? 'text-[5.5px]' : 'text-[9px]'} text-amber-200 font-semibold truncate`}>
                {card.epaperCity || 'डिजिटल समाचार'} • WhatsApp ई-पेपर संस्करण
              </div>
            </div>
            {showDate && (
              <div className={`${compact ? 'text-[5px]' : 'text-[9px]'} text-right font-bold text-white/90 shrink-0`}>
                {todayDisplay}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. KICKER / RNI / OPTIONAL DATE BAR */}
      <div
        className={`w-full shrink-0 border-y border-neutral-300 flex items-center justify-between gap-1 bg-black/[0.03] ${
          compact ? 'px-1.5 py-0.5 text-[5.5px]' : 'px-2.5 py-1 text-[9px]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {card.epaperKicker && (
            <span className="bg-red-700 text-white font-black px-1.5 py-0.2 rounded-sm shrink-0">
              {card.epaperKicker}
            </span>
          )}
          <span className="font-bold text-neutral-700 truncate">
            {card.epaperEditionNumber || 'ई-पेपर विशेष संस्करण'}
            {card.epaperRniNumber ? ` • ${card.epaperRniNumber}` : ''}
          </span>
        </div>
        {showDate && (
          <span className="font-bold text-neutral-800 shrink-0">
            📅 {todayDisplay}
          </span>
        )}
      </div>

      {/* Optional Suvichar Strip */}
      {card.epaperShowSuvichar && card.epaperSuvichar && !compact && (
        <div className="w-full shrink-0 bg-amber-100/80 border-b border-amber-300 px-2.5 py-0.5 text-[8.5px] font-bold text-amber-950 truncate text-center">
          ✨ {card.epaperSuvichar}
        </div>
      )}

      {/* 3. CENTER SAFE CONTENT AREA */}
      <div
        className={`flex-1 min-h-0 overflow-hidden flex flex-col ${
          compact ? 'px-1.5 py-1 gap-0.5' : 'px-2.5 py-1.5 gap-1.5'
        }`}
      >
        {/* Headline & Sub-headline */}
        <div className="shrink-0">
          <h2
            className="font-black leading-[1.16] text-neutral-950"
            style={{ fontSize: `${headlineSizePx}px` }}
          >
            {card.headline || 'मुख्य समाचार शीर्षक यहाँ दिखाई देगा'}
          </h2>
          {card.subHeadline && (
            <p
              className={`font-bold text-neutral-700 leading-snug mt-0.5 ${
                compact ? 'text-[6px] line-clamp-1' : 'text-[10px] line-clamp-2'
              }`}
            >
              {card.subHeadline}
            </p>
          )}
        </div>

        {/* Byline + Promo Tagline */}
        {(card.epaperByline || card.epaperPromoTagline) && (
          <div
            className={`shrink-0 border-y border-neutral-300 flex items-center justify-between gap-2 ${
              compact ? 'py-0.5 text-[5px]' : 'py-0.5 text-[8.5px]'
            }`}
          >
            <span className="font-bold text-neutral-800 truncate">
              ✍️ {card.epaperByline || card.channelName}
            </span>
            {card.epaperPromoTagline && (
              <span className="font-black text-red-700 truncate shrink-0">
                {card.epaperPromoTagline}
              </span>
            )}
          </div>
        )}

        {/* Photos Grid (0-3) */}
        {photos.length > 0 && (
          <div
            className={`shrink-0 grid gap-1.5 ${
              photos.length === 1
                ? 'grid-cols-1'
                : photos.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
            }`}
          >
            {photos.map((ph, idx) => (
              <div key={idx} className="border border-neutral-300 bg-neutral-100 rounded-sm overflow-hidden">
                <img
                  src={ph.url}
                  alt={`Photo ${idx + 1}`}
                  className={`w-full object-cover block ${
                    compact
                      ? 'h-9'
                      : isWide
                      ? 'h-16'
                      : photos.length === 1
                      ? 'h-24 sm:h-28'
                      : 'h-20'
                  }`}
                />
                {ph.caption && !compact && (
                  <div className="px-1.5 py-0.5 bg-neutral-200/80 text-[8px] font-semibold text-neutral-800 truncate">
                    {ph.caption}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Story Columns + Quote / Highlights */}
        <div className="flex-1 min-h-0 overflow-hidden flex gap-2">
          {storyLayout === 'story_with_highlights' ? (
            <>
              <div
                className="w-[62%] text-justify leading-[1.38] text-neutral-900 overflow-hidden pr-1.5 border-r border-neutral-300"
                style={{ fontSize: `${bodySizePx}px` }}
              >
                {useDropCap ? (
                  <>
                    <span
                      className="float-left font-black text-red-700 leading-[0.85] mr-1 mt-0.5"
                      style={{ fontSize: `${bodySizePx * 2.3}px` }}
                    >
                      {firstChar}
                    </span>
                    {restText}
                  </>
                ) : (
                  bodyText || 'खबर का विवरण यहाँ दिखाई देगा।'
                )}
              </div>
              <div className="w-[38%] bg-amber-50 border border-amber-300 rounded p-1.5 overflow-hidden flex flex-col gap-1">
                <div className={`${compact ? 'text-[5.5px]' : 'text-[9px]'} font-black text-red-800 border-b border-amber-300 pb-0.5`}>
                  📌 {card.epaperHighlightsTitle || 'मुख्य बिंदु'}
                </div>
                <ul className={`${compact ? 'text-[5px]' : 'text-[8.5px]'} space-y-0.5 text-neutral-800 font-semibold list-disc pl-3`}>
                  {(card.epaperHighlights || []).slice(0, 4).map((hl, i) => (
                    <li key={i} className="leading-tight">{hl}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="w-full h-full overflow-hidden flex flex-col gap-1">
              <div
                className="flex-1 min-h-0 overflow-hidden text-justify leading-[1.38] text-neutral-900"
                style={{
                  fontSize: `${bodySizePx}px`,
                  columnCount: 2,
                  columnGap: compact ? '6px' : '12px',
                  columnRule: '1px solid #d4d4d8',
                }}
              >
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

              {storyLayout === '2_cols_with_quote' && card.epaperQuoteText && !compact && (
                <div className="shrink-0 bg-red-50 border-l-4 border-red-700 px-2 py-1 rounded-r text-[9px]">
                  <p className="font-bold italic text-neutral-900 line-clamp-2">“{card.epaperQuoteText}”</p>
                  {card.epaperQuoteSpeaker && (
                    <p className="text-[8px] font-black text-red-800 text-right mt-0.5">— {card.epaperQuoteSpeaker}</p>
                  )}
                </div>
              )}

              {storyLayout === '2_cols_with_highlights' && (card.epaperHighlights?.length || 0) > 0 && !compact && (
                <div className="shrink-0 bg-amber-50 border border-amber-300 rounded px-2 py-1 text-[8.5px]">
                  <span className="font-black text-red-800 mr-1.5">
                    📌 {card.epaperHighlightsTitle || 'मुख्य बिंदु'}:
                  </span>
                  <span className="font-semibold text-neutral-800">
                    {(card.epaperHighlights || []).slice(0, 3).join(' • ')}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Ad Strip inside Safe Zone */}
        {card.epaperAd?.showAd && !compact && (
          <div className="shrink-0 border border-amber-500 bg-amber-100/70 rounded px-2 py-1 flex items-center justify-between gap-2 text-[8.5px]">
            <div className="min-w-0">
              <span className="font-black text-red-800 mr-1">[विज्ञापन] {card.epaperAd.title}</span>
              <span className="text-neutral-800 font-semibold">{card.epaperAd.subtitle}</span>
            </div>
            {card.epaperAd.contact && (
              <span className="font-black text-neutral-950 shrink-0">📞 {card.epaperAd.contact}</span>
            )}
          </div>
        )}
      </div>

      {/* 4. BOTTOM FOOTER ZONE (PINNED TO BOTTOM) */}
      {footerUrl ? (
        <div
          className="w-full shrink-0 mt-auto overflow-hidden bg-white"
          style={{ maxHeight: `${card.epaperFooterHeightPercent || 12}%` }}
        >
          <img
            src={footerUrl}
            alt="E-Paper Footer"
            className="w-full h-full object-contain object-bottom block"
          />
        </div>
      ) : (
        <div
          className={`w-full shrink-0 mt-auto bg-neutral-900 text-white border-t-2 border-red-600 flex items-center justify-between ${
            compact ? 'px-1.5 py-0.5 text-[5px]' : 'px-3 py-1 text-[9px]'
          }`}
        >
          <span className="font-bold text-amber-300 truncate">{card.channelName || 'BREAKING NEWS WALA'}</span>
          <span className="font-semibold text-neutral-300 truncate">{card.socialHandle || '@ainewsmaker'}</span>
        </div>
      )}
    </div>
  );
};
