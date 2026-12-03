import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Download,
  Star,
  Lock,
  Crown,
  Share2,
  Sparkles,
  Layers,
  Image as ImageIcon,
  Type,
  Check,
  AlertTriangle,
  ExternalLink,
  Film,
  ZoomIn,
  RefreshCw,
  Palette,
  CheckCircle2,
} from 'lucide-react';
import {
  DynamicFrameTemplate,
  DynamicPlanTier,
  UserStoryPreference,
} from '../types/dynamicFrame';
import {
  getLocalDynamicFrames,
  fetchDynamicFramesFromApi,
  isPlanEligibleForFrame,
  normalizeDynamicPlanTier,
  getLocalPrimaryStoryFrameId,
  savePrimaryStoryPreferenceApi,
  DEFAULT_DYNAMIC_FRAMES,
  normalizeDynamicFrame,
} from '../lib/dynamicFramesManager';
import { getUserSubscription } from '../lib/userPlanManager';
import { downloadCanvas } from '../lib/CanvasExporter';
import { getApiBaseUrl } from '../lib/apiConfig';
import { formatCleanLocationText } from '../lib/locationUtils';
import { getCustomFooterSocialSvgDataUrl, getFooterBgLuminance, resolveCustomFooterIconTone } from '../lib/customFooterSvgIcons';
import { BUILTIN_RIBBONS } from '../lib/ribbonPresets';
import { STATEMENT_BACKGROUND_PRESETS } from '../lib/statementBackgroundPresets';
import {
  STARTER_DUMMY_STORY_TEMPLATES,
  getDeletedStoryTemplateIds,
} from './AdminStoryTemplateControl';

function extractDistinctStoryHeadlineAndSubheadline(newsPost: SocialMediaStoryModalProps['newsPost']): {
  headline: string;
  subheadline: string;
} {
  if (!newsPost) {
    return {
      headline: 'ताज़ा खबर यहाँ दिखाई देगी',
      subheadline: 'मुख्य समाचार का संक्षिप्त विवरण यहाँ प्रदर्शित होगा।',
    };
  }
  const rawHeadline = (newsPost.headline || newsPost.title || '')
    .replace(/\s+/g, ' ')
    .replace(/[|\-–—]+$/g, '')
    .trim();
  const rawBody = (newsPost.summary || newsPost.fullContent || newsPost.content || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Keep headline concise (~72 chars) so both Headline & Summary Sub-Headline breathe comfortably
  let crispHeadline = rawHeadline || 'ताज़ा बड़ी खबर';
  if (crispHeadline.length > 76) {
    const firstClause = crispHeadline.split(/[:|।?!,—–\-]/).map((s) => s.trim()).find((s) => s.length >= 22);
    crispHeadline = firstClause && firstClause.length <= 76
      ? firstClause
      : crispHeadline.slice(0, 74).replace(/\s+\S*$/, '').trim();
  }

  // Strip duplicate headline sentences from body so sub-headline provides genuinely NEW summary info
  const normHead = rawHeadline.toLowerCase().replace(/[^\w\u0900-\u097F]+/g, ' ').trim();
  const normCrisp = crispHeadline.toLowerCase().replace(/[^\w\u0900-\u097F]+/g, ' ').trim();
  const rawSentences = rawBody
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);

  const distinctSentences = rawSentences.filter((sent) => {
    const normS = sent.toLowerCase().replace(/[^\w\u0900-\u097F]+/g, ' ').trim();
    if (!normS || normS === normHead || normS === normCrisp) return false;
    if (normHead && (normS.startsWith(normHead.slice(0, 32)) || normHead.startsWith(normS.slice(0, 32)))) {
      return false;
    }
    return true;
  });

  let subheadline = distinctSentences.slice(0, 2).join(' ').trim();
  if (!subheadline && rawHeadline.length > crispHeadline.length + 14) {
    // Use remainder detail from long original title when RSS summary echoed title
    subheadline = rawHeadline.slice(crispHeadline.length).replace(/^[\s,:।\-–—]+/, '').trim();
  }
  if (!subheadline) {
    const loc = newsPost.location || newsPost.district || '';
    const cat = newsPost.category || 'ताज़ा अपडेट';
    subheadline = loc
      ? `${loc} से ${cat} की प्रमुख रिपोर्ट — पूरी जानकारी व विवरण देखें।`
      : `${cat} से जुड़ी अहम रिपोर्ट व मुख्य तथ्य।`;
  }
  if (subheadline.length > 175) {
    subheadline = subheadline.slice(0, 172).replace(/\s+\S*$/, '').trim() + '...';
  }
  return { headline: crispHeadline, subheadline };
}

export interface SocialMediaStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  newsPost: {
    id: string;
    title?: string;
    headline?: string;
    summary?: string;
    fullContent?: string;
    content?: string;
    imageUrl?: string;
    image?: string;
    images?: string[];
    location?: string;
    district?: string;
    category?: string;
    author?: string;
    sourceChannel?: string;
  } | null;
  currentUser?: any;
  onOpenStudioWithStory?: (storyConfig: any) => void;
  onNavigateToPlans?: () => void;
}

export const SocialMediaStoryModal: React.FC<SocialMediaStoryModalProps> = ({
  isOpen,
  onClose,
  newsPost,
  currentUser,
  onOpenStudioWithStory,
  onNavigateToPlans,
}) => {
  const [frames, setFrames] = useState<DynamicFrameTemplate[]>([]);
  const [selectedFrame, setSelectedFrame] = useState<DynamicFrameTemplate | null>(null);
  const [primaryFrameId, setPrimaryFrameId] = useState<string>('df_story_9_16_standard');
  const [isSettingPrimary, setIsSettingPrimary] = useState(false);

  // Story Customization State
  const [customHeadline, setCustomHeadline] = useState('');
  const [customSubheadline, setCustomSubheadline] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [speakerName, setSpeakerName] = useState('मुख्यमंत्री / वक्ता');
  const [speakerDesignation, setSpeakerDesignation] = useState('मध्य प्रदेश शासन');
  const [photoScale, setPhotoScale] = useState(1);
  const [photoOffsetY, setPhotoOffsetY] = useState(0);

  // Generation / Export State
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Determine user's effective plan tier
  const userSub = getUserSubscription(currentUser?.email);
  const rawTier = currentUser?.plan || currentUser?.tier || userSub?.plan || 'BASIC';
  const userPlanTier: DynamicPlanTier = normalizeDynamicPlanTier(rawTier);

  // Initialize or reload frames and story preference
  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      const deletedSet = new Set(getDeletedStoryTemplateIds());
      const allFrames = await fetchDynamicFramesFromApi('9:16');
      const storyFrames = allFrames.filter(
        (f) => f.aspectRatio === '9:16' && f.publicationStatus === 'published' && !deletedSet.has(f.id)
      );
      const loaded =
        storyFrames.length > 0
          ? storyFrames
          : DEFAULT_DYNAMIC_FRAMES.filter((f) => f.aspectRatio === '9:16' && !deletedSet.has(f.id));

      // Include curated editorial 9:16 story templates unless deleted by Master Admin
      const existingIds = new Set(loaded.map((f) => f.id));
      const combined = [...loaded];
      for (const starter of STARTER_DUMMY_STORY_TEMPLATES) {
        if (!deletedSet.has(starter.id) && !existingIds.has(starter.id)) {
          combined.push(starter);
        }
      }

      const normalizedList = combined.map(normalizeDynamicFrame);
      setFrames(normalizedList);

      const prefId = getLocalPrimaryStoryFrameId(currentUser?.email || currentUser?.userId);
      const fallbackDefaultId = normalizedList[0]?.id || 'df_story_editorial_gold_split';
      const resolvedPrefId = prefId && !deletedSet.has(prefId) ? prefId : fallbackDefaultId;
      setPrimaryFrameId(resolvedPrefId);

      // Select primary frame by default or the first available 9:16 frame
      const initial =
        normalizedList.find((f) => f.id === resolvedPrefId) ||
        normalizedList[0] ||
        STARTER_DUMMY_STORY_TEMPLATES[0];
      setSelectedFrame(initial);
    };

    loadData();
  }, [isOpen, currentUser?.email, currentUser?.userId]);

  // Sync post content into editable fields (distinct Headline hook + meaningful Summary Sub-Headline)
  useEffect(() => {
    if (newsPost) {
      const { headline, subheadline } = extractDistinctStoryHeadlineAndSubheadline(newsPost);
      setCustomHeadline(headline);
      setCustomSubheadline(subheadline);
      setCustomLocation(newsPost.location || newsPost.district || 'मध्य प्रदेश');
      setCustomPhotoUrl(newsPost.imageUrl || newsPost.image || (newsPost.images && newsPost.images[0]) || '/assets/preview_placeholder.jpg');
    }
  }, [newsPost]);

  // Is current frame eligible for user?
  const isEligible = selectedFrame ? isPlanEligibleForFrame(userPlanTier, selectedFrame.allowedPlans) : false;
  const isPrimary = selectedFrame?.id === primaryFrameId;

  // Handle Mark as Primary Story
  const handleTogglePrimary = async () => {
    if (!selectedFrame) return;
    setIsSettingPrimary(true);
    try {
      const targetId = selectedFrame.id;
      setPrimaryFrameId(targetId);
      const email = currentUser?.email || currentUser?.userId || 'default';
      await savePrimaryStoryPreferenceApi(targetId, email);
    } finally {
      setIsSettingPrimary(false);
    }
  };

  // Helper to load image
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = src;
    });
  };

  // Helper to wrap text
  const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    for (const w of words) {
      const testLine = currentLine ? `${currentLine} ${w}` : w;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth) {
        if (currentLine) lines.push(currentLine);
        currentLine = w;
        if (lines.length >= maxLines - 1) {
          break;
        }
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }
    return lines;
  };

  // Helper for Hindi formatted date
  const getFormattedDate = (format?: string): string => {
    const now = new Date();
    if (format === 'DD-MM-YYYY') {
      const d = String(now.getDate()).padStart(2, '0');
      const m = String(now.getMonth() + 1).padStart(2, '0');
      return `${d}-${m}-${now.getFullYear()}`;
    }
    if (format === 'YYYY-MM-DD') {
      const d = String(now.getDate()).padStart(2, '0');
      const m = String(now.getMonth() + 1).padStart(2, '0');
      return `${now.getFullYear()}-${m}-${d}`;
    }
    const monthsHi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    const daysHi = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
    const dayName = daysHi[now.getDay()];
    const monthName = monthsHi[now.getMonth()];
    return `${now.getDate()} ${monthName} ${now.getFullYear()}, ${dayName}`;
  };

  // Render high-res Canvas (1080 x 1920) for preview and export
  useEffect(() => {
    if (!isOpen || !selectedFrame || !canvasRef.current) return;

    const frame = normalizeDynamicFrame(selectedFrame);
    const canvas = canvasRef.current;
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isCancelled = false;

    const renderStory = async () => {
      // 1. Draw Canvas Background
      const isStatement = frame.isStatementFrame || frame.designCategory === 'बयानबाजी';

      if (isStatement) {
        const bgMode = frame.statementOptions?.backgroundMode || 'solid';
        if (bgMode === 'curated' && frame.statementOptions?.curatedBackgroundId) {
          const preset = STATEMENT_BACKGROUND_PRESETS.find((p) => p.id === frame.statementOptions?.curatedBackgroundId);
          const grad = ctx.createRadialGradient(1080 * 0.65, 1920 * 0.35, 60, 1080 * 0.5, 1920 * 0.5, 1920 * 0.7);
          if (preset?.category === 'crimson') {
            grad.addColorStop(0, '#DC2626');
            grad.addColorStop(0.5, '#991B1B');
            grad.addColorStop(1, '#450A0A');
          } else if (preset?.category === 'royal_blue') {
            grad.addColorStop(0, '#1D4ED8');
            grad.addColorStop(0.5, '#1E3A8A');
            grad.addColorStop(1, '#030712');
          } else if (preset?.category === 'black_gold') {
            grad.addColorStop(0, '#78350F');
            grad.addColorStop(0.4, '#1C1917');
            grad.addColorStop(1, '#09090B');
          } else if (preset?.category === 'charcoal') {
            grad.addColorStop(0, '#334155');
            grad.addColorStop(0.6, '#0F172A');
            grad.addColorStop(1, '#020617');
          } else {
            grad.addColorStop(0, '#991B1B');
            grad.addColorStop(0.6, '#450A0A');
            grad.addColorStop(1, '#1A0007');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 1080, 1920);
        } else if (bgMode === 'ai_generated') {
          const aiGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
          aiGrad.addColorStop(0, '#1E1B4B');
          aiGrad.addColorStop(0.5, '#0F172A');
          aiGrad.addColorStop(1, '#020617');
          ctx.fillStyle = aiGrad;
          ctx.fillRect(0, 0, 1080, 1920);
        } else {
          ctx.fillStyle = frame.statementOptions?.solidBackgroundHex || '#991B1B';
          ctx.fillRect(0, 0, 1080, 1920);
        }
      } else {
        const bgColor = frame.backgroundColor || '#0F172A';
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 1080, 1920);

        if (frame.backgroundImageUrl) {
          try {
            const bgImg = await loadImage(frame.backgroundImageUrl);
            if (!isCancelled && bgImg) {
              ctx.drawImage(bgImg, 0, 0, 1080, 1920);
            }
          } catch {
            // ignore bg image load error
          }
        }
      }

      // 2. Photo Slots
      const cutoutPos = frame.statementOptions?.cutoutPosition || 'right';

      for (const slot of frame.photoSlots) {
        let slotRectX = (slot.rect.x / 100) * 1080;
        let slotRectY = (slot.rect.y / 100) * 1920;
        let slotRectW = (slot.rect.width / 100) * 1080;
        let slotRectH = (slot.rect.height / 100) * 1920;

        // In statement frames, adjust horizontal position based on Left vs Right cutout preference
        if (isStatement && slot.slotType === 'cutout') {
          if (cutoutPos === 'left') {
            slotRectX = (4 / 100) * 1080;
          } else {
            slotRectX = (48 / 100) * 1080;
          }
        }

        const imgUrl = customPhotoUrl || '/assets/preview_placeholder.jpg';
        try {
          const photo = await loadImage(imgUrl);
          if (isCancelled) return;

          ctx.save();
          ctx.beginPath();
          ctx.rect(slotRectX, slotRectY, slotRectW, slotRectH);
          ctx.clip();

          const pAspect = photo.width / photo.height;
          const sAspect = slotRectW / slotRectH;
          let drawW = slotRectW;
          let drawH = slotRectH;
          let offX = slotRectX;
          let offY = slotRectY;

          if (pAspect > sAspect) {
            drawW = slotRectH * pAspect * photoScale;
            drawH = slotRectH * photoScale;
            offX = slotRectX + (slotRectW - drawW) / 2;
            offY = slotRectY + (slotRectH - drawH) / 2 + photoOffsetY;
          } else {
            drawW = slotRectW * photoScale;
            drawH = (slotRectW / pAspect) * photoScale;
            offX = slotRectX + (slotRectW - drawW) / 2;
            offY = slotRectY + (slotRectH - drawH) / 2 + photoOffsetY;
          }

          ctx.drawImage(photo, offX, offY, drawW, drawH);

          // Subtle gradient overlay at bottom of photo for text legibility on normal photos
          if (slot.slotType === 'normal') {
            const grad = ctx.createLinearGradient(slotRectX, slotRectY + slotRectH * 0.5, slotRectX, slotRectY + slotRectH);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, 'rgba(0,0,0,0.85)');
            ctx.fillStyle = grad;
            ctx.fillRect(slotRectX, slotRectY + slotRectH * 0.5, slotRectW, slotRectH * 0.5);
          }

          ctx.restore();
        } catch {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(slotRectX, slotRectY, slotRectW, slotRectH);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('फ़ोटो लोड हो रही है...', slotRectX + slotRectW / 2, slotRectY + slotRectH / 2);
        }
      }

      // Resolve saved User Channel Profile + currentUser branding metadata
      let savedProfile: Record<string, any> = {};
      try {
        const rawChannelProfile = localStorage.getItem('user_channel_profile');
        const rawUserProfile = localStorage.getItem('user_profile_data');
        const parsedUser = rawUserProfile ? JSON.parse(rawUserProfile) : {};
        const parsedChannel = rawChannelProfile ? JSON.parse(rawChannelProfile) : {};
        savedProfile = { ...parsedUser, ...parsedChannel };
      } catch {}

      const resolvedChannelName =
        savedProfile.channelNameHi ||
        savedProfile.channelNameEn ||
        savedProfile.channelName ||
        currentUser?.channelName ||
        'AI NEWS MAKER';
      const resolvedLogoSrc =
        savedProfile.channelLogoPngUrl ||
        savedProfile.channelLogoUrl ||
        currentUser?.channelLogoPngUrl ||
        currentUser?.channelLogoUrl ||
        '';
      const resolvedHandleRaw =
        savedProfile.socialHandle ||
        savedProfile.username ||
        savedProfile.handle ||
        currentUser?.username ||
        (currentUser?.email ? currentUser.email.split('@')[0] : '');
      const resolvedHandle = resolvedHandleRaw
        ? resolvedHandleRaw.startsWith('@')
          ? resolvedHandleRaw
          : `@${resolvedHandleRaw}`
        : '';
      const resolvedWebsiteRaw = String(savedProfile.websiteUrl || currentUser?.websiteUrl || '').trim();
      const resolvedWebsite = resolvedWebsiteRaw.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
      const resolvedWhatsapp = String(
        savedProfile.whatsappDisplayNumber ||
        savedProfile.whatsappNumber ||
        savedProfile.mobileNumber ||
        currentUser?.whatsappNumber ||
        currentUser?.phone ||
        ''
      ).trim();

      // 3. Channel Logo (Real PNG/URL Logo from Profile with aspect-fit + fallback pill)
      const headerCfg = frame.headerConfig;
      if (headerCfg?.showLogo !== false && headerCfg?.logoRect) {
        const lx = (headerCfg.logoRect.x / 100) * 1080;
        const ly = (headerCfg.logoRect.y / 100) * 1920;
        const lw = (headerCfg.logoRect.width / 100) * 1080;
        const lh = (headerCfg.logoRect.height / 100) * 1920;

        const scale = (headerCfg.logoScalePct || 100) / 100;
        const pad = headerCfg.logoPaddingPx ?? 4;
        const innerW = Math.max(20, (lw - pad * 2) * scale);
        const innerH = Math.max(20, (lh - pad * 2) * scale);
        const innerX = lx + pad;
        const innerY = ly + (lh - innerH) / 2;

        let logoDrawn = false;
        if (resolvedLogoSrc) {
          try {
            const logoImg = await loadImage(resolvedLogoSrc);
            if (isCancelled) return;
            if (logoImg && logoImg.width > 0 && logoImg.height > 0) {
              const lAspect = logoImg.width / logoImg.height;
              const boxAspect = innerW / innerH;
              let drawW = innerW;
              let drawH = innerH;
              if (lAspect > boxAspect) {
                drawH = innerW / lAspect;
              } else {
                drawW = innerH * lAspect;
              }
              const drawY = ly + (lh - drawH) / 2;
              ctx.save();
              ctx.shadowColor = 'rgba(0,0,0,0.45)';
              ctx.shadowBlur = 10;
              ctx.drawImage(logoImg, innerX, drawY, drawW, drawH);
              ctx.restore();
              logoDrawn = true;
            }
          } catch {
            // Fall through to text pill
          }
        }

        if (!logoDrawn) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(lx, ly, lw, lh, 14);
          ctx.fill();
          ctx.stroke();

          ctx.save();
          ctx.beginPath();
          ctx.rect(lx + pad, ly + pad, lw - pad * 2, lh - pad * 2);
          ctx.clip();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${Math.round(28 * scale)}px "Noto Sans Devanagari", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(resolvedChannelName, lx + lw / 2, ly + lh / 2);
          ctx.restore();
        }
      }

      // 4. Location Badge (Clean formatted text + crisp vector teardrop MapPin)
      const cleanLocText = formatCleanLocationText(customLocation);
      if (headerCfg?.showLocation !== false && cleanLocText && headerCfg?.locationRect) {
        const locX = (headerCfg.locationRect.x / 100) * 1080;
        const locY = (headerCfg.locationRect.y / 100) * 1920;
        const locW = (headerCfg.locationRect.width / 100) * 1080;
        const locH = (headerCfg.locationRect.height / 100) * 1920;

        ctx.save();
        ctx.font = 'bold 26px "Noto Sans Devanagari", sans-serif';
        const showPin = headerCfg.locationShowIcon !== false;
        const pinReserve = showPin ? 34 : 0;
        const measuredTextW = ctx.measureText(cleanLocText).width;
        const pillW = Math.min(locW, Math.max(150, measuredTextW + pinReserve + 44));
        // Anchor cleanly toward the right edge of locationRect so badge hugs text tightly
        const pillX = headerCfg.locationRect.x >= 45 ? locX + locW - pillW : locX;

        ctx.fillStyle = headerCfg.locationBgColor || 'rgba(220, 38, 38, 0.95)';
        ctx.beginPath();
        ctx.roundRect(pillX, locY, pillW, locH, locH / 2);
        ctx.fill();

        const locTextColor = headerCfg.locationTextColor || '#FFFFFF';
        const centerY = locY + locH / 2;
        const contentW = measuredTextW + pinReserve;
        let cursorX = pillX + (pillW - contentW) / 2;

        if (showPin) {
          const pinCx = cursorX + 10;
          const pinCy = centerY - 3;
          ctx.fillStyle = locTextColor;
          ctx.beginPath();
          ctx.arc(pinCx, pinCy, 7.5, Math.PI, 0, false);
          ctx.lineTo(pinCx, pinCy + 13);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = headerCfg.locationBgColor || '#DC2626';
          ctx.beginPath();
          ctx.arc(pinCx, pinCy, 3, 0, Math.PI * 2);
          ctx.fill();
          cursorX += pinReserve;
        }

        ctx.fillStyle = locTextColor;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cleanLocText, cursorX, centerY + 1, pillW - pinReserve - 24);
        ctx.restore();
      }

      // 5. Date Stamp (Independent Element with Rotation)
      if (headerCfg?.showDate !== false && headerCfg?.dateRect) {
        const dateX = (headerCfg.dateRect.x / 100) * 1080;
        const dateY = (headerCfg.dateRect.y / 100) * 1920;
        const dateW = (headerCfg.dateRect.width / 100) * 1080;
        const dateH = (headerCfg.dateRect.height / 100) * 1920;
        const dateText = getFormattedDate(headerCfg.dateFormat);
        const rot = headerCfg.dateRotation || 0;

        ctx.save();
        ctx.translate(dateX + dateW / 2, dateY + dateH / 2);
        if (rot !== 0) {
          ctx.rotate((rot * Math.PI) / 180);
        }

        ctx.fillStyle = headerCfg.dateTextColor || '#CBD5E1';
        ctx.font = `600 ${headerCfg.dateFontSize || 22}px "Noto Sans Devanagari", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(dateText, 0, 0);
        ctx.restore();
      }

      // 6. AI Watermark (Independent Element)
      if (frame.watermarkConfig?.enabled && frame.watermarkConfig.rect) {
        const wmRect = frame.watermarkConfig.rect;
        const wx = (wmRect.x / 100) * 1080;
        const wy = (wmRect.y / 100) * 1920;
        const ww = (wmRect.width / 100) * 1080;
        const wh = (wmRect.height / 100) * 1920;

        ctx.save();
        ctx.globalAlpha = frame.watermarkConfig.opacity || 0.8;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 6);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${frame.watermarkConfig.fontSize || 18}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(frame.watermarkConfig.label || 'AI GENERATED', wx + ww / 2, wy + wh / 2);
        ctx.restore();
      }

      // 7. Full Story Callout (Legible contrast on light/gold CTAs & default CTA if missing)
      const activeCallout =
        frame.fullStoryCalloutConfig?.enabled === false
          ? null
          : frame.fullStoryCalloutConfig?.rect
            ? frame.fullStoryCalloutConfig
            : !isStatement
              ? {
                  enabled: true,
                  text: 'पूरी खबर सोशल मीडिया पर पढ़ें',
                  rect: { x: 14, y: 87.2, width: 72, height: 4.4 },
                  bgColor: '#FACC15',
                  textColor: '#0A0A0A',
                  fontSize: 28,
                  showIcon: true,
                }
              : null;

      if (activeCallout && activeCallout.rect && activeCallout.text) {
        const callRect = activeCallout.rect;
        const cx = (callRect.x / 100) * 1080;
        const cy = (callRect.y / 100) * 1920;
        const cw = (callRect.width / 100) * 1080;
        const ch = (callRect.height / 100) * 1920;
        const bgHex = activeCallout.bgColor || '#FACC15';
        const isLightCalloutBg = !bgHex.startsWith('rgba') && getFooterBgLuminance(bgHex) >= 0.45;
        const callTextColor = activeCallout.textColor || (isLightCalloutBg ? '#0A0A0A' : '#FFFFFF');

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = bgHex;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cw, ch, Math.min(ch / 2, 18));
        ctx.fill();

        if (activeCallout.borderColor) {
          ctx.strokeStyle = activeCallout.borderColor;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.shadowBlur = 0;
        ctx.fillStyle = callTextColor;
        ctx.font = `800 ${activeCallout.fontSize || 28}px "Noto Sans Devanagari", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const calloutIcon = activeCallout.showIcon !== false ? '👉 ' : '';
        ctx.fillText(`${calloutIcon}${activeCallout.text}`, cx + cw / 2, cy + ch / 2 + 1, cw - 36);
        ctx.restore();
      }

      // 7.5 Optional POWERED BY Graphic Element (Strictly independent, disabled by default)
      if (frame.poweredByConfig?.enabled && frame.poweredByConfig.rect) {
        const pbRect = frame.poweredByConfig.rect;
        const pbx = (pbRect.x / 100) * 1080;
        const pby = (pbRect.y / 100) * 1920;
        const pbw = (pbRect.width / 100) * 1080;
        const pbh = (pbRect.height / 100) * 1920;

        ctx.save();
        ctx.globalAlpha = frame.poweredByConfig.opacity ?? 0.85;

        if (frame.poweredByConfig.rotation) {
          ctx.translate(pbx + pbw / 2, pby + pbh / 2);
          ctx.rotate((frame.poweredByConfig.rotation * Math.PI) / 180);
          ctx.translate(-(pbx + pbw / 2), -(pby + pbh / 2));
        }

        if (frame.poweredByConfig.bgColor) {
          ctx.fillStyle = frame.poweredByConfig.bgColor;
          ctx.beginPath();
          ctx.roundRect(pbx, pby, pbw, pbh, 6);
          ctx.fill();
        }

        if (frame.poweredByConfig.borderColor && (frame.poweredByConfig.borderWidth ?? 0) > 0) {
          ctx.strokeStyle = frame.poweredByConfig.borderColor;
          ctx.lineWidth = frame.poweredByConfig.borderWidth || 1;
          ctx.beginPath();
          ctx.roundRect(pbx, pby, pbw, pbh, 6);
          ctx.stroke();
        }

        ctx.fillStyle = frame.poweredByConfig.textColor || '#FFFFFF';
        ctx.font = `700 ${frame.poweredByConfig.fontSize || 18}px sans-serif`;
        const align = frame.poweredByConfig.alignment || 'center';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        const textX = align === 'left' ? pbx + 12 : align === 'right' ? pbx + pbw - 12 : pbx + pbw / 2;
        ctx.fillText(frame.poweredByConfig.text || 'POWERED BY AINEWSMAKER.ONLINE', textX, pby + pbh / 2);
        ctx.restore();
      }

      // 8. Breaking Ribbon (Configurable Layer Position and Rotation)
      if (frame.ribbonConfig?.enabled && frame.ribbonConfig.rect) {
        const ribbonR = frame.ribbonConfig.rect;
        const rx = (ribbonR.x / 100) * 1080;
        const ry = (ribbonR.y / 100) * 1920;
        const rw = (ribbonR.width / 100) * 1080;
        const rh = (ribbonR.height / 100) * 1920;
        const rot = frame.ribbonConfig.rotation || 0;

        ctx.save();
        ctx.translate(rx + rw / 2, ry + rh / 2);
        if (rot !== 0) {
          ctx.rotate((rot * Math.PI) / 180);
        }

        const ribGrad = ctx.createLinearGradient(-rw / 2, -rh / 2, rw / 2, -rh / 2);
        ribGrad.addColorStop(0, '#B91C1C');
        ribGrad.addColorStop(0.5, '#EF4444');
        ribGrad.addColorStop(1, '#991B1B');

        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 15;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = ribGrad;
        ctx.beginPath();
        ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 12);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 42px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowBlur = 0;
        ctx.fillText(frame.ribbonConfig.customRibbonText || '🔥 बड़ी खबर', 0, 0);
        ctx.restore();
      }

      // 9. Text Slots (Headline, Statement Quote, Speaker Attribution)
      for (const tSlot of frame.textSlots) {
        let tx = (tSlot.rect.x / 100) * 1080;
        let ty = (tSlot.rect.y / 100) * 1920;
        let tw = (tSlot.rect.width / 100) * 1080;
        let th = (tSlot.rect.height / 100) * 1920;

        // In statement frames, reflow text slots based on Left vs Right cutout preference
        if (isStatement) {
          if (cutoutPos === 'left') {
            if (tSlot.role === 'speaker_name' || tSlot.role === 'speaker_designation') {
              tx = (54 / 100) * 1080;
            }
          } else {
            if (tSlot.role === 'speaker_name' || tSlot.role === 'speaker_designation') {
              tx = (6 / 100) * 1080;
            }
          }
        }

        if (tSlot.backgroundColor && tSlot.backgroundColor !== 'transparent') {
          ctx.fillStyle = tSlot.backgroundColor;
          ctx.beginPath();
          ctx.roundRect(tx, ty, tw, th, 16);
          ctx.fill();
        }

        if (tSlot.role === 'headline') {
          ctx.fillStyle = tSlot.textColor || '#FFFFFF';
          const fontSize = Math.min(tSlot.fontSize || 68, 72);
          ctx.font = `bold ${fontSize}px "Noto Sans Devanagari", sans-serif`;
          ctx.textAlign = tSlot.alignment || 'left';
          ctx.textBaseline = 'alphabetic';

          const lines = wrapText(ctx, customHeadline, tw - 40, tSlot.maxLines || 3);
          const lineHeight = fontSize * (tSlot.lineHeight || 1.3);
          let startY = ty + 40 + fontSize;

          for (const line of lines) {
            const drawX = tSlot.alignment === 'center' ? tx + tw / 2 : tx + 20;
            ctx.fillText(line, drawX, startY);
            startY += lineHeight;
          }
        } else if (tSlot.role === 'subheadline' || tSlot.role === 'secondary_headline') {
          ctx.fillStyle = tSlot.textColor || '#CBD5E1';
          const fontSize = Math.min(tSlot.fontSize || 34, 40);
          ctx.font = `500 ${fontSize}px "Noto Sans Devanagari", sans-serif`;
          ctx.textAlign = tSlot.alignment || 'left';
          ctx.textBaseline = 'alphabetic';

          const textToDraw = customSubheadline || 'ताजा खबर का विस्तृत विवरण यहाँ प्रदर्शित होगा।';
          const lines = wrapText(ctx, textToDraw, tw - 40, tSlot.maxLines || 3);
          const lineHeight = fontSize * (tSlot.lineHeight || 1.35);
          let startY = ty + 30 + fontSize;

          for (const line of lines) {
            const drawX = tSlot.alignment === 'center' ? tx + tw / 2 : tx + 20;
            ctx.fillText(line, drawX, startY);
            startY += lineHeight;
          }
        } else if (tSlot.role === 'quote') {
          ctx.fillStyle = tSlot.textColor || '#F8FAFC';
          const fontSize = Math.min(tSlot.fontSize || 66, 68);
          ctx.font = `bold ${fontSize}px "Noto Sans Devanagari", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';

          const quoteText = `“ ${customHeadline} ”`;
          const lines = wrapText(ctx, quoteText, tw - 40, tSlot.maxLines || 4);
          let startY = ty + 60;
          for (const line of lines) {
            ctx.fillText(line, tx + 20, startY);
            startY += fontSize * (tSlot.lineHeight || 1.3);
          }
        } else if (tSlot.role === 'speaker_name') {
          ctx.fillStyle = tSlot.textColor || '#FFE600';
          ctx.font = 'bold 44px "Noto Sans Devanagari", sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(speakerName, tx + 20, ty + th / 2);
        } else if (tSlot.role === 'speaker_designation') {
          ctx.fillStyle = tSlot.textColor || '#CBD5E1';
          ctx.font = '30px "Noto Sans Devanagari", sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(speakerDesignation, tx + 20, ty + th / 2);
        }
      }

      // 10. PERMANENT PREDEFINED FOOTER (Complete Profile Strip: Social SVGs + Handle | Website | WhatsApp)
      const footerH = (frame.footerConfig.footerHeightRatio || 0.065) * 1920;
      const footerWpct = Math.max(70, Math.min(100, frame.footerConfig.footerWidthPct || 100));
      const footerW = (footerWpct / 100) * 1080;
      const footerAlign = frame.footerConfig.footerAlignment || 'center';
      const footerX = footerAlign === 'left' ? 0 : footerAlign === 'right' ? 1080 - footerW : (1080 - footerW) / 2;
      const footerY = 1920 - footerH;
      const footerBg = frame.footerConfig.footerBgColor || '#0B0F19';
      const isDarkFooterBg = getFooterBgLuminance(footerBg) < 0.45;
      const footerPrimaryColor =
        frame.footerConfig.footerTextColor || (isDarkFooterBg ? '#FFFFFF' : '#0F172A');
      const iconTone = resolveCustomFooterIconTone(footerBg, 'color');

      ctx.save();
      ctx.fillStyle = footerBg;
      if (footerWpct < 100) {
        ctx.beginPath();
        ctx.roundRect(footerX, footerY, footerW, footerH, [16, 16, 0, 0]);
        ctx.fill();
      } else {
        ctx.fillRect(footerX, footerY, footerW, footerH);
      }

      // Glowing top separator line
      const lineGrad = ctx.createLinearGradient(footerX, footerY, footerX + footerW, footerY);
      lineGrad.addColorStop(0, '#DC2626');
      lineGrad.addColorStop(0.5, '#EAB308');
      lineGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = lineGrad;
      ctx.fillRect(footerX, footerY, footerW, 5);

      const activeSocials: string[] = [];
      if (savedProfile.facebookUrl) activeSocials.push('facebook');
      if (savedProfile.instagramUrl) activeSocials.push('instagram');
      if (savedProfile.twitterUrl || savedProfile.xUrl) activeSocials.push('x');
      if (savedProfile.youtubeUrl) activeSocials.push('youtube');
      if (savedProfile.linkedinUrl) activeSocials.push('linkedin');
      if (activeSocials.length === 0 && resolvedHandle) {
        activeSocials.push('facebook', 'instagram', 'x', 'youtube');
      }

      type FooterGroup = { icons: string[]; text: string };
      const footerGroups: FooterGroup[] = [];
      if (resolvedHandle) {
        footerGroups.push({ icons: activeSocials.slice(0, 5), text: resolvedHandle });
      } else {
        footerGroups.push({ icons: activeSocials.slice(0, 4), text: resolvedChannelName });
      }
      if (resolvedWebsite) {
        footerGroups.push({ icons: ['website'], text: resolvedWebsite });
      }
      if (resolvedWhatsapp) {
        footerGroups.push({ icons: ['whatsapp'], text: resolvedWhatsapp });
      }

      // Load SVG icons once in parallel
      const uniqueIconKeys = Array.from(new Set(footerGroups.flatMap((g) => g.icons)));
      const iconImgMap = new Map<string, HTMLImageElement>();
      await Promise.all(
        uniqueIconKeys.map(async (plat) => {
          try {
            const svgUrl = getCustomFooterSocialSvgDataUrl(plat, iconTone, footerBg);
            const img = await loadImage(svgUrl);
            if (!isCancelled && img) {
              iconImgMap.set(plat, img);
            }
          } catch {}
        })
      );
      if (isCancelled) return;

      const baseFontPx = 24;
      const baseIconPx = 26;
      const iconGap = 6;
      const dividerGap = 28;
      ctx.font = `700 ${baseFontPx}px "Noto Sans Devanagari", sans-serif`;

      const measureGroup = (g: FooterGroup, scaleFactor: number) => {
        const iconSize = baseIconPx * scaleFactor;
        const gap = iconGap * scaleFactor;
        const iconsW = g.icons.length > 0 ? g.icons.length * iconSize + (g.icons.length - 1) * gap + 10 * scaleFactor : 0;
        ctx.font = `700 ${Math.round(baseFontPx * scaleFactor)}px "Noto Sans Devanagari", sans-serif`;
        const textW = ctx.measureText(g.text).width;
        return { iconsW, textW, total: iconsW + textW };
      };

      const totalAtScale1 =
        footerGroups.reduce((acc, g) => acc + measureGroup(g, 1).total, 0) +
        Math.max(0, footerGroups.length - 1) * dividerGap;
      const maxFooterContentW = footerW - 48;
      const fitScale = totalAtScale1 > maxFooterContentW ? Math.max(0.66, maxFooterContentW / totalAtScale1) : 1;

      const finalTotalW =
        footerGroups.reduce((acc, g) => acc + measureGroup(g, fitScale).total, 0) +
        Math.max(0, footerGroups.length - 1) * (dividerGap * fitScale);
      let cursorX = footerX + (footerW - finalTotalW) / 2;
      const rowMidY = footerY + 5 + (footerH - 5) / 2;

      ctx.font = `700 ${Math.round(baseFontPx * fitScale)}px "Noto Sans Devanagari", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      footerGroups.forEach((group, idx) => {
        if (idx > 0) {
          const divX = cursorX + (dividerGap * fitScale) / 2;
          ctx.fillStyle = isDarkFooterBg ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.25)';
          ctx.fillRect(divX - 1, rowMidY - 12 * fitScale, 2, 24 * fitScale);
          cursorX += dividerGap * fitScale;
        }

        const iconSize = baseIconPx * fitScale;
        const gap = iconGap * fitScale;
        for (const plat of group.icons) {
          const iconImg = iconImgMap.get(plat);
          if (iconImg) {
            ctx.drawImage(iconImg, cursorX, rowMidY - iconSize / 2, iconSize, iconSize);
          }
          cursorX += iconSize + gap;
        }
        if (group.icons.length > 0) {
          cursorX += 4 * fitScale;
        }

        ctx.fillStyle = footerPrimaryColor;
        ctx.fillText(group.text, cursorX, rowMidY + 1);
        cursorX += ctx.measureText(group.text).width;
      });

      ctx.restore();
    };

    renderStory();

    return () => {
      isCancelled = true;
    };
  }, [
    isOpen,
    selectedFrame,
    customHeadline,
    customSubheadline,
    customLocation,
    customPhotoUrl,
    speakerName,
    speakerDesignation,
    photoScale,
    photoOffsetY,
    currentUser,
  ]);

  // Handle Export / Download Story
  const handleExportStory = async () => {
    if (!selectedFrame || !canvasRef.current) return;
    setExportError(null);

    setIsExporting(true);
    try {
      const baseUrl = getApiBaseUrl();
      const authRes = await fetch(`${baseUrl}/api/dynamic-frames/verify-export-permission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frameId: selectedFrame.id,
          userTier: userPlanTier,
          email: currentUser?.email,
        }),
      });

      const authData = await authRes.json();
      if (!authRes.ok || !authData.allowed) {
        setExportError(authData.error || `यह फ्रेम ${selectedFrame.allowedPlans.join(', ')} प्लान के लिए आरक्षित है।`);
        return;
      }

      // Generate Download from Canvas
      const cleanTitle = (newsPost?.title || 'story').replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '_').slice(0, 30);
      const filename = `Story_${cleanTitle}_${Date.now()}.png`;
      await downloadCanvas(canvasRef.current, filename, 'image/png', 0.98);
      try {
        const baseUrl = getApiBaseUrl();
        fetch(`${baseUrl}/api/analytics/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newsPost?.id || selectedFrame.id,
            type: 'story',
            event: 'story_download',
          }),
        }).catch(() => {});
        fetch(`${baseUrl}/api/analytics/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newsPost?.id || selectedFrame.id,
            type: 'story',
            event: 'story_gen',
          }),
        }).catch(() => {});
      } catch {}

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 4000);
    } catch (err: any) {
      console.error('Story export error:', err);
      setExportError(err.message || 'स्टोरी डाउनलोड करने में विफल');
    } finally {
      setIsExporting(false);
    }
  };

  // Handle Open in Graphic Studio
  const handleOpenStudio = () => {
    try {
      const baseUrl = getApiBaseUrl();
      fetch(`${baseUrl}/api/analytics/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newsPost?.id || selectedFrame?.id || 'story',
          type: 'story',
          event: 'story_gen',
        }),
      }).catch(() => {});
    } catch {}
    if (onOpenStudioWithStory && selectedFrame) {
      onOpenStudioWithStory({
        frameId: selectedFrame.id,
        aspectRatio: '9:16',
        headline: customHeadline,
        location: customLocation,
        imageUrl: customPhotoUrl,
        speakerName,
        speakerDesignation,
      });
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-6xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96vh]">
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-slate-950/80 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-pink-600 to-indigo-600 text-white shadow-md">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                  सोशल मीडिया स्टोरी जनरेटर (9:16)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30">
                  Instagram • Facebook • WhatsApp
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate max-w-lg">
                खबर से 1080×1920 वर्टिकल स्टोरी बनाएं और अपने दर्शकों तक तुरंत पहुँचाएं।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="बंद करें"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body: Left 9:16 Canvas Preview + Right Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-y-auto flex-1">
          {/* LEFT: 9:16 Story Canvas Preview (lg:col-span-5) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-slate-950/90 rounded-xl p-3 border border-slate-800">
            <div className="relative w-full max-w-[340px] aspect-[9/16] bg-slate-900 rounded-xl overflow-hidden shadow-2xl border-2 border-slate-700/60 flex items-center justify-center">
              {/* Actual High-Res Canvas Scaled Responsively */}
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain"
                style={{ aspectRatio: '9/16' }}
              />

              {/* Locked Badge Overlay if Frame is Not Eligible */}
              {!isEligible && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center z-10 pointer-events-none">
                  <div className="p-3 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 mb-2">
                    <Lock className="w-8 h-8" />
                  </div>
                  <h4 className="text-sm font-bold text-white mb-1">प्रीमियम स्टोरी फ्रेम</h4>
                  <p className="text-xs text-amber-200/90 font-medium max-w-[200px]">
                    यह फ्रेम {selectedFrame?.allowedPlans.join(', ')} प्लान में उपलब्ध है।
                  </p>
                </div>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-between w-full max-w-[340px] px-1 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                1080 × 1920 Ultra HD
              </span>
              <span>स्थाई फुटर सुरक्षित ✓</span>
            </div>
          </div>

          {/* RIGHT: Controls & Frame Selection (lg:col-span-7) */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            {/* News Post Context Snippet */}
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {newsPost?.category || 'ताज़ा समाचार'}
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-slate-100 line-clamp-2">
                  {customHeadline}
                </h3>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>📍 {customLocation}</span>
                  <span>•</span>
                  <span>आईडी: #{newsPost?.id?.slice(0, 8)}</span>
                </p>
              </div>

              {selectedFrame && (
                <button
                  type="button"
                  onClick={handleTogglePrimary}
                  disabled={isSettingPrimary}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                    isPrimary
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm shadow-amber-500/10'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                  }`}
                  title="इसे अपनी प्राथमिक स्टोरी फ्रेम के रूप में सेट करें"
                >
                  <Star className={`w-3.5 h-3.5 ${isPrimary ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                  <span>{isPrimary ? 'मेरी प्राथमिक स्टोरी' : 'प्राथमिक बनाएं'}</span>
                </button>
              )}
            </div>

            {/* Frame Selector Grid */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-pink-400" />
                  9:16 स्टोरी फ्रेम चुनें ({frames.length})
                </label>
                <span className="text-[11px] text-slate-400">
                  वर्तमान प्लान: <strong className="text-indigo-400">{userPlanTier}</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[160px] overflow-y-auto p-1 bg-slate-950/40 rounded-xl border border-slate-800/80">
                {frames.map((frame) => {
                  const eligible = isPlanEligibleForFrame(userPlanTier, frame.allowedPlans);
                  const isCurPrimary = frame.id === primaryFrameId;
                  const isSelected = selectedFrame?.id === frame.id;

                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => setSelectedFrame(frame)}
                      className={`relative flex flex-col items-center p-2 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-indigo-600/20 border-indigo-500 ring-2 ring-indigo-500/30'
                          : 'bg-slate-900 hover:bg-slate-800/90 border-slate-800'
                      }`}
                    >
                      {/* Star Badge for Primary */}
                      {isCurPrimary && (
                        <span className="absolute top-1.5 left-1.5 p-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40" title="प्राथमिक स्टोरी">
                          <Star className="w-3 h-3 fill-amber-400" />
                        </span>
                      )}

                      {/* Lock Icon if not eligible */}
                      {!eligible && (
                        <span className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/90 text-amber-400 border border-amber-500/30" title="प्लान अपग्रेड आवश्यक">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}

                      <div className="w-full h-16 rounded-lg bg-slate-800 flex items-center justify-center overflow-hidden mb-1.5 border border-slate-700/50">
                        {frame.previewImageUrl ? (
                          <img
                            src={frame.previewImageUrl}
                            alt={frame.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <Film className="w-6 h-6 text-slate-500" />
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-slate-200 line-clamp-1 w-full text-center">
                        {frame.name}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-400 mt-0.5">
                        {frame.allowedPlans[0] || 'BASIC'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plan Lock Alert Banner */}
            {!isEligible && selectedFrame && (
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-600/15 to-orange-500/10 border-2 border-amber-500/40 rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-300">
                      यह फ्रेम {selectedFrame.allowedPlans.join(', ')} प्लान के लिए उपलब्ध है।
                    </h4>
                    <p className="text-[11px] text-amber-200/80">
                      इस डिजाइन का उपयोग करने के लिए अपना प्लान अपग्रेड करें।
                    </p>
                  </div>
                </div>

                {onNavigateToPlans && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToPlans();
                    }}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition-all cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>अपग्रेड करें</span>
                  </button>
                )}
              </div>
            )}

            {/* Story Content Customizer */}
            <div className="space-y-2.5 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Type className="w-4 h-4 text-indigo-400" />
                स्टोरी विवरण संपादित करें
              </span>

              <div className="space-y-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">हेडलाइन टेक्स्ट (बड़ी हेडलाइन):</label>
                  <input
                    type="text"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="स्टोरी हेडलाइन यहाँ लिखें..."
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">सब-हेडलाइन / मुख्य विवरण (Subheadline & Details):</label>
                  <textarea
                    rows={2}
                    value={customSubheadline}
                    onChange={(e) => setCustomSubheadline(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
                    placeholder="स्टोरी का संक्षिप्त विवरण यहाँ लिखें..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">स्थान (Location):</label>
                    <input
                      type="text"
                      value={customLocation}
                      onChange={(e) => setCustomLocation(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                      placeholder="भोपाल, मध्य प्रदेश"
                    />
                  </div>

                  {(selectedFrame?.isStatementFrame || selectedFrame?.designCategory === 'बयानबाजी') && (
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">वक्ता का नाम:</label>
                      <input
                        type="text"
                        value={speakerName}
                        onChange={(e) => setSpeakerName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500"
                        placeholder="नेता / अधिकारी का नाम"
                      />
                    </div>
                  )}
                </div>

                {/* Photo Zoom and Offset adjustments */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>फ़ोटो ज़ूम:</span>
                      <span>{Math.round(photoScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="2.0"
                      step="0.05"
                      value={photoScale}
                      onChange={(e) => setPhotoScale(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>फ़ोटो स्थिति (Y):</span>
                      <span>{photoOffsetY}px</span>
                    </div>
                    <input
                      type="range"
                      min="-200"
                      max="200"
                      step="10"
                      value={photoOffsetY}
                      onChange={(e) => setPhotoOffsetY(parseInt(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Error or Success Toast */}
            {exportError && (
              <div className="p-2.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{exportError}</span>
              </div>
            )}

            {exportSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>स्टोरी सफलतापूर्वक डाउनलोड हो गई (1080×1920 HD)!</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-auto pt-2 flex flex-col sm:flex-row items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportStory}
                disabled={!isEligible || isExporting}
                className={`w-full sm:flex-1 py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all ${
                  isEligible && !isExporting
                    ? 'bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white shadow-pink-600/20 cursor-pointer active:scale-98'
                    : 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-70'
                }`}
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>स्टोरी तैयार हो रही है...</span>
                  </>
                ) : !isEligible ? (
                  <>
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span>यह फ्रेम लॉक है (अपग्रेड आवश्यक)</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>स्टोरी डाउनलोड करें (1080×1920)</span>
                  </>
                )}
              </button>

              {onOpenStudioWithStory && (
                <button
                  type="button"
                  onClick={handleOpenStudio}
                  className="w-full sm:w-auto py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                  <span>स्टूडियो में खोलें</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
