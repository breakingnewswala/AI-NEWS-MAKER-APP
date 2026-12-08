import React, { useState, useEffect, useMemo } from 'react';
import {
  Newspaper,
  Download,
  Sparkles,
  Upload,
  Trash2,
  Plus,
  Check,
  LayoutTemplate,
  ShieldCheck,
  Search,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  Wand2,
} from 'lucide-react';
import { NewsCardData, AspectRatio } from '../types';
import { EPaperJacketEditor } from './EPaperJacketEditor';
import { CardPreview } from './CardPreview';
import { renderCardToCanvas, downloadCanvas } from '../lib/CanvasExporter';
import { getAuthHeaders, getApiUrl } from '../lib/apiConfig';
import { ReporterUser } from './LoginModal';

export interface EPaperTemplateItem {
  id: string;
  name: string;
  description?: string;
  isFixed?: boolean;
  aspectRatio: '4:5' | '3:4' | '1:1';
  epaperTheme: 'subtle-cream' | 'pure-white';
  epaperFontFamily: 'serif-traditional' | 'serif-martel' | 'sans-modern' | 'baloo';
  epaperStoryLayout: '2_equal_cols' | 'story_with_highlights' | '2_cols_with_quote' | '2_cols_with_highlights';
  epaperPhotoLayout:
    | '1_top'
    | '1_thumb_left'
    | '1_below_highlights'
    | '2_side'
    | '3_split'
    | '1_top_2_bottom'
    | '2_column_bottom'
    | '0_none';
  epaperDropCap?: boolean;
  customHeaderUrl?: string;
  customFooterUrl?: string;
  headerHeightPct?: number;
  footerHeightPct?: number;
  safeMarginPx?: number;
  assignedToEmail?: string;
}

interface EPaperStudioModuleProps {
  currentUser?: ReporterUser | null;
  isAdmin?: boolean;
}

export const EPaperStudioModule: React.FC<EPaperStudioModuleProps> = ({
  currentUser,
  isAdmin = false,
}) => {
  const [subMode, setSubMode] = useState<'studio' | 'generator'>('studio');
  const [templates, setTemplates] = useState<EPaperTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // Home feed news selector
  const [homeFeedPosts, setHomeFeedPosts] = useState<any[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedSearch, setFeedSearch] = useState('');
  const [showFeedPicker, setShowFeedPicker] = useState(false);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Active E-Paper Card state (100% compatible with CardPreview & CanvasExporter 'jacket-epaper')
  const [card, setCard] = useState<NewsCardData>(() => ({
    id: `epaper-${Date.now()}`,
    headline: 'शहर में प्रशासन की बड़ी कार्रवाई, अतिक्रमण हटाने चला विशेष अभियान',
    epaperHeadline: 'शहर में प्रशासन की बड़ी कार्रवाई, अतिक्रमण हटाने चला विशेष अभियान',
    epaperSubHeadline: 'सुबह से पुलिस और नगर निगम अमले ने मुख्य मार्गों पर चलाया संयुक्त अभियान',
    epaperKicker: 'विशेष रिपोर्ट',
    epaperCity: 'भोपाल',
    epaperByline: `✍️ ${currentUser?.fullName || currentUser?.name || 'विशेष संवाददाता'}`,
    epaperArticleBody:
      'शहर के प्रमुख चौराहों और मुख्य बाजार क्षेत्र में यातायात व्यवस्था को सुगम बनाने के लिए प्रशासन ने मंगलवार सुबह विशेष अभियान शुरू किया। नगर निगम और यातायात पुलिस की संयुक्त टीम ने मुख्य मार्ग के दोनों ओर किए गए अस्थायी अतिक्रमण को हटाया। अधिकारियों ने स्पष्ट किया कि पैदल यात्रियों और वाहन चालकों की सुविधा के लिए यह कार्रवाई आगे भी जारी रहेगी। स्थानीय व्यापारियों से भी निर्धारित सीमा के भीतर ही सामग्री रखने की अपील की गई है।',
    epaperHighlightsTitle: 'कार्रवाई के मुख्य बिंदु',
    epaperHighlights: [
      'नगर निगम और पुलिस की संयुक्त टीम ने मुख्य मार्ग पर की कार्रवाई',
      'यातायात सुगम बनाने के लिए अस्थायी अतिक्रमण हटाए गए',
      'व्यापारियों को निर्धारित सीमा में व्यवसाय करने की समझाइश',
    ],
    epaperQuoteText: 'शहर की यातायात व्यवस्था सुधारने के लिए यह अभियान नियमित रूप से जारी रहेगा।',
    epaperQuoteSpeaker: 'प्रशासनिक अधिकारी',
    epaperShowQuote: false,
    epaperPromoTagline: `📢 अब आप भी भेजें अपनी खबर: ${currentUser?.mobileNumber || '9669802408'}`,
    epaperTheme: 'subtle-cream',
    epaperFontFamily: 'serif-traditional',
    epaperStoryLayout: '2_equal_cols',
    epaperPhotoLayout: '1_top',
    epaperPhotoHeightMode: 'normal',
    epaperFontSize: 18,
    epaperDropCap: true,
    epaperBalanceColumns: true,
    frameDesign: 'jacket-epaper',
    aspectRatio: '4:5',
    epaperTemplateId: 'epaper-fixed-classic-2col',
    location: 'भोपाल, मध्य प्रदेश',
    channelName: currentUser?.channelName || 'AI NEWS MAKER',
    website: currentUser?.website || 'ainewsmaker.online',
    mobileNumber: currentUser?.mobileNumber || '9669802408',
    socialHandle: currentUser?.socialHandle || '@ainewsmaker',
    headerPosition: 'top',
    showHeader: true,
    showFooter: true,
    showDate: true,
    showLocation: true,
    headerType: 'default',
    footerType: 'default',
    images: { main: '' },
    imagePositions: { main: { x: 50, y: 50, zoom: 1 } },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  } as unknown as NewsCardData));

  // Template Generator form state (Admin / Master Admin only)
  const [genName, setGenName] = useState('कस्टम ई-पेपर एडिशन');
  const [genDesc, setGenDesc] = useState('कस्टम हेडर व फुटर PNG के साथ 100% सेफ ज़ोन न्यूज़पेपर लेआउट');
  const [genRatio, setGenRatio] = useState<'4:5' | '3:4' | '1:1'>('4:5');
  const [genTheme, setGenTheme] = useState<'subtle-cream' | 'pure-white'>('subtle-cream');
  const [genFont, setGenFont] = useState<'serif-traditional' | 'serif-martel' | 'sans-modern' | 'baloo'>('serif-traditional');
  const [genStoryLayout, setGenStoryLayout] = useState<'2_equal_cols' | 'story_with_highlights' | '2_cols_with_quote' | '2_cols_with_highlights'>('2_equal_cols');
  const [genPhotoLayout, setGenPhotoLayout] = useState<EPaperTemplateItem['epaperPhotoLayout']>('1_top');
  const [genHeaderPng, setGenHeaderPng] = useState('');
  const [genFooterPng, setGenFooterPng] = useState('');
  const [genHeaderPct, setGenHeaderPct] = useState(11);
  const [genFooterPct, setGenFooterPct] = useState(6);
  const [genSafeMarginPx, setGenSafeMarginPx] = useState(50);
  const [genAssignedEmail, setGenAssignedEmail] = useState('');
  const [isSavingTpl, setIsSavingTpl] = useState(false);

  const loadTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'));
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
    } catch {}
    setLoadingTemplates(false);
  };

  const loadHomeFeed = async () => {
    setLoadingFeed(true);
    try {
      const resp = await fetch(getApiUrl('/api/news-posts?limit=30'));
      const data = await resp.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
      setHomeFeedPosts(list);
    } catch {}
    setLoadingFeed(false);
  };

  useEffect(() => {
    loadTemplates();
    loadHomeFeed();
  }, []);

  const updateCard = (updates: Partial<NewsCardData>) => {
    setCard((prev) => ({ ...prev, ...updates, updatedAt: Date.now() }));
  };

  const applyTemplateToCard = (tpl: EPaperTemplateItem) => {
    updateCard({
      epaperTemplateId: tpl.id,
      aspectRatio: tpl.aspectRatio as AspectRatio,
      epaperTheme: tpl.epaperTheme,
      epaperFontFamily: tpl.epaperFontFamily,
      epaperStoryLayout: tpl.epaperStoryLayout,
      epaperPhotoLayout: tpl.epaperPhotoLayout,
      epaperDropCap: tpl.epaperDropCap !== false,
      customHeaderUrl: tpl.customHeaderUrl || '',
      customFooterUrl: tpl.customFooterUrl || '',
      headerType: tpl.customHeaderUrl ? 'custom' : 'default',
      footerType: tpl.customFooterUrl ? 'custom' : 'default',
    });
    setStatusMsg(`✅ टेम्पलेट "${tpl.name}" (${tpl.aspectRatio}) लागू किया गया`);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const applyHomeFeedPost = (post: any) => {
    const title = String(post?.title || post?.headline || '').trim();
    const desc = String(post?.description || post?.summary || post?.content || '').trim();
    const imgUrl = String(post?.imageUrl || post?.image || '').trim();
    const loc = String(post?.location || post?.city || post?.district || 'भोपाल').trim();
    updateCard({
      headline: title || card.headline,
      epaperHeadline: title || card.epaperHeadline,
      epaperSubHeadline: post?.subtitle || post?.category || '',
      epaperCity: loc.split(',')[0].trim() || 'भोपाल',
      location: loc,
      epaperArticleBody: desc || card.epaperArticleBody,
      images: {
        ...card.images,
        main: imgUrl || card.images?.main || '',
      },
    });
    setShowFeedPicker(false);
    setStatusMsg('✅ होम फ़ीड की खबर ई-पेपर में लोड हो गई');
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleDownloadEpaper = async () => {
    setIsExporting(true);
    setStatusMsg(null);
    try {
      const canvas = await renderCardToCanvas(card);
      const ratioTag = String(card.aspectRatio || '4:5').replace(':', 'x');
      downloadCanvas(canvas, `epaper_${ratioTag}_${Date.now()}.jpg`);
      setStatusMsg('✅ HD ई-पेपर JPG सफलतापूर्वक डाउनलोड हो गया!');
    } catch (err: any) {
      setStatusMsg(`❌ एक्सपोर्ट त्रुटि: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePngUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'header' | 'footer', applyToStudioToo?: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'header') {
        setGenHeaderPng(dataUrl);
        if (applyToStudioToo) updateCard({ customHeaderUrl: dataUrl, headerType: 'custom' });
      } else {
        setGenFooterPng(dataUrl);
        if (applyToStudioToo) updateCard({ customFooterUrl: dataUrl, footerType: 'custom' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTemplate = async () => {
    if (!genName.trim()) {
      setStatusMsg('⚠️ कृपया टेम्पलेट का नाम दर्ज करें');
      return;
    }
    setIsSavingTpl(true);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          name: genName.trim(),
          description: genDesc.trim(),
          isFixed: false,
          aspectRatio: genRatio,
          epaperTheme: genTheme,
          epaperFontFamily: genFont,
          epaperStoryLayout: genStoryLayout,
          epaperPhotoLayout: genPhotoLayout,
          epaperDropCap: true,
          customHeaderUrl: genHeaderPng,
          customFooterUrl: genFooterPng,
          headerHeightPct: genHeaderPct,
          footerHeightPct: genFooterPct,
          safeMarginPx: genSafeMarginPx,
          assignedToEmail: genAssignedEmail.trim().toLowerCase(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'सेव करने में त्रुटि');
      }
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      setStatusMsg('✅ नया ई-पेपर टेम्पलेट सफलतापूर्वक सेव व प्रकाशित हो गया!');
      setSubMode('studio');
      if (data.template) applyTemplateToCard(data.template);
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'टेम्पलेट सेव विफल'}`);
    } finally {
      setIsSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      const resp = await fetch(getApiUrl(`/api/epaper-templates/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
        setStatusMsg('🗑️ कस्टम ई-पेपर टेम्पलेट हटाया गया');
      }
    } catch {}
  };

  const filteredPosts = useMemo(() => {
    const q = feedSearch.trim().toLowerCase();
    if (!q) return homeFeedPosts.slice(0, 15);
    return homeFeedPosts
      .filter((p) => String(p?.title || '').toLowerCase().includes(q) || String(p?.location || '').toLowerCase().includes(q))
      .slice(0, 15);
  }, [homeFeedPosts, feedSearch]);

  const ratioDimensionsLabel =
    card.aspectRatio === '3:4'
      ? '1080×1440 px (3:4)'
      : card.aspectRatio === '1:1'
      ? '1080×1080 px (1:1)'
      : '1080×1350 px (4:5)';

  return (
    <div className="p-4 sm:p-6 border-t border-slate-800 bg-slate-950/70 space-y-5 text-left">
      {/* Top Bar: Studio vs Template Generator (Admin & Master Admin) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-amber-400" />
            <span>WhatsApp एडिशन ई-पेपर मॉड्यूल (100% प्रामाणिक अखबार शैली)</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black">
              ADMIN LIVE
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            कस्टमाइज़ हेडर/फुटर PNG, सेफ ज़ोन कैनवास मार्किंग, होम फ़ीड/मैन्युअल प्रेस नोट और 4:5 • 3:4 • 1:1 एक्सपोर्ट।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode('studio')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
              subMode === 'studio'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-slate-900 text-slate-300 border border-slate-700 hover:text-white'
            }`}
          >
            <Newspaper className="w-3.5 h-3.5" />
            <span>ई-पेपर स्टूडियो</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubMode('generator')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                subMode === 'generator'
                  ? 'bg-purple-500 text-white shadow-md'
                  : 'bg-slate-900 text-purple-300 border border-purple-500/40 hover:bg-purple-500/20'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>ई-पेपर टेम्पलेट जेनरेटर</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      {subMode === 'studio' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: Controls, Templates, Source Picker, EPaperJacketEditor */}
          <div className="xl:col-span-7 space-y-4">
            {/* 1. Canvas Ratio & Home Feed Picker */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-black text-slate-300 mr-1">कैनवास साइज़:</span>
                  {(['4:5', '3:4', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updateCard({ aspectRatio: r as AspectRatio })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer border transition ${
                        card.aspectRatio === r
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowFeedPicker(!showFeedPicker)}
                  className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>होम फ़ीड से खबर चुनें</span>
                </button>
              </div>

              {showFeedPicker && (
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feedSearch}
                      onChange={(e) => setFeedSearch(e.target.value)}
                      placeholder="होम फ़ीड की खबर खोजें..."
                      className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={loadHomeFeed}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                      title="रीफ्रेश करें"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {filteredPosts.length === 0 ? (
                      <p className="text-[11px] text-slate-500 text-center py-3">कोई खबर नहीं मिली</p>
                    ) : (
                      filteredPosts.map((p, idx) => (
                        <button
                          key={p.id || idx}
                          type="button"
                          onClick={() => applyHomeFeedPost(p)}
                          className="w-full p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left flex items-center gap-2.5 cursor-pointer transition"
                        >
                          {p.imageUrl && (
                            <img src={p.imageUrl} alt="" className="w-10 h-10 rounded object-cover shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{p.title}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {p.location || p.category || 'ताज़ा समाचार'}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Fixed + Custom E-Paper Templates */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                    <LayoutTemplate className="w-3.5 h-3.5" />
                    <span>ई-पेपर टेम्पलेट्स (फिक्स्ड + कस्टम हेडर/फुटर):</span>
                  </span>
                  {loadingTemplates && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {templates.map((tpl) => {
                    const active = card.epaperTemplateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className={`shrink-0 px-3 py-2 rounded-xl border text-left transition flex items-center gap-2 ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applyTemplateToCard(tpl)}
                          className="text-left cursor-pointer"
                        >
                          <div className="text-[11px] font-black flex items-center gap-1.5">
                            <span>{tpl.name}</span>
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-black/40 text-amber-300">
                              {tpl.aspectRatio}
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-400">
                            {tpl.isFixed ? 'फिक्स्ड डिज़ाइन' : 'कस्टम PNG टेम्पलेट'}
                          </div>
                        </button>
                        {isAdmin && !tpl.isFixed && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id)}
                            className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                            title="हटाएँ"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Custom Header & Footer PNG Override */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 cursor-pointer text-[11px] font-bold text-slate-300">
                  <span className="flex items-center gap-1.5 truncate">
                    <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">कस्टम हेडर PNG ({card.customHeaderUrl ? 'सेट है' : 'डिफ़ॉल्ट'})</span>
                  </span>
                  <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'header', true)} />
                  {card.customHeaderUrl && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        updateCard({ customHeaderUrl: '', headerType: 'default' });
                      }}
                      className="text-rose-400 text-[10px] font-black"
                    >
                      रीसेट
                    </button>
                  )}
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 cursor-pointer text-[11px] font-bold text-slate-300">
                  <span className="flex items-center gap-1.5 truncate">
                    <Upload className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">कस्टम फुटर PNG ({card.customFooterUrl ? 'सेट है' : 'डिफ़ॉल्ट'})</span>
                  </span>
                  <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'footer', true)} />
                  {card.customFooterUrl && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        updateCard({ customFooterUrl: '', footerType: 'default' });
                      }}
                      className="text-rose-400 text-[10px] font-black"
                    >
                      रीसेट
                    </button>
                  )}
                </label>
              </div>
            </div>

            {/* 2. Full 5-Tab Newspaper Engine (Press Note AI, Story/Fonts, 0-3 Photos, Dual Ads, Caption) */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5">
              <EPaperJacketEditor card={card} onChange={updateCard} />
            </div>
          </div>

          {/* Right Column: Live WYSIWYG Preview + HD Download */}
          <div className="xl:col-span-5 space-y-3 xl:sticky xl:top-20">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>लाइव ई-पेपर प्रीव्यू ({ratioDimensionsLabel})</span>
                </span>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadEpaper}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>{isExporting ? 'एक्सपोर्ट हो रहा है...' : 'HD ई-पेपर डाउनलोड'}</span>
                </button>
              </div>

              <div className="flex justify-center bg-black/50 rounded-xl p-2 border border-slate-800">
                <div className="w-full max-w-[390px]">
                  <CardPreview card={card} onUpdateCard={updateCard} previewScale={0.36} />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Admin & Master Admin E-Paper Template Generator (Canvas Marking & Safe Zone) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4">
            <h5 className="text-sm font-black text-purple-300 flex items-center gap-2">
              <Wand2 className="w-4 h-4" />
              <span>ई-पेपर टेम्पलेट जेनरेटर (कस्टमाइज़ हेडर-फुटर PNG + सेफ ज़ोन मार्किंग)</span>
            </h5>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">टेम्पलेट का नाम *</label>
                <input
                  type="text"
                  value={genName}
                  onChange={(e) => setGenName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">यूज़र ईमेल (वैकल्पिक — सभी के लिए खाली छोड़ें)</label>
                <input
                  type="email"
                  value={genAssignedEmail}
                  onChange={(e) => setGenAssignedEmail(e.target.value)}
                  placeholder="user@gmail.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">कैनवास साइज़</label>
                <select
                  value={genRatio}
                  onChange={(e) => setGenRatio(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  <option value="4:5">4:5 (1080×1350)</option>
                  <option value="3:4">3:4 (1080×1440)</option>
                  <option value="1:1">1:1 (1080×1080)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">कागज का रंग</label>
                <select
                  value={genTheme}
                  onChange={(e) => setGenTheme(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  <option value="subtle-cream">न्यूजप्रिंट क्रीम (#FAF7F0)</option>
                  <option value="pure-white">प्योर व्हाइट (#FFFFFF)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">अखबारी फ़ॉन्ट</label>
                <select
                  value={genFont}
                  onChange={(e) => setGenFont(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  <option value="serif-traditional">Noto Serif (पारंपरिक)</option>
                  <option value="serif-martel">Martel Serif</option>
                  <option value="sans-modern">Noto Sans (आधुनिक)</option>
                  <option value="baloo">Baloo 2</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">स्टोरी कॉलम</label>
                <select
                  value={genStoryLayout}
                  onChange={(e) => setGenStoryLayout(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  <option value="2_equal_cols">2 बराबर कॉलम</option>
                  <option value="story_with_highlights">खबर + मुख्य बिंदु</option>
                  <option value="2_cols_with_quote">2 कॉलम + बयान</option>
                  <option value="2_cols_with_highlights">2 कॉलम + इनसेट</option>
                </select>
              </div>
            </div>

            {/* Header & Footer PNG Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>टॉप हेडर PNG (माइनर स्पेस: {genHeaderPct}%)</span>
                  {genHeaderPng && (
                    <button type="button" onClick={() => setGenHeaderPng('')} className="text-rose-400 text-[10px]">
                      हटाएँ
                    </button>
                  )}
                </div>
                <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-amber-400 cursor-pointer text-xs text-slate-300">
                  <ImageIcon className="w-4 h-4 text-amber-400" />
                  <span>{genHeaderPng ? 'हेडर PNG बदलें' : 'हेडर PNG अपलोड करें'}</span>
                  <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'header')} />
                </label>
                <input
                  type="range"
                  min={8}
                  max={16}
                  value={genHeaderPct}
                  onChange={(e) => setGenHeaderPct(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>बॉटम फुटर PNG (माइनर स्पेस: {genFooterPct}%)</span>
                  {genFooterPng && (
                    <button type="button" onClick={() => setGenFooterPng('')} className="text-rose-400 text-[10px]">
                      हटाएँ
                    </button>
                  )}
                </div>
                <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-emerald-400 cursor-pointer text-xs text-slate-300">
                  <ImageIcon className="w-4 h-4 text-emerald-400" />
                  <span>{genFooterPng ? 'फुटर PNG बदलें' : 'फुटर PNG अपलोड करें'}</span>
                  <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handlePngUpload(e, 'footer')} />
                </label>
                <input
                  type="range"
                  min={5}
                  max={10}
                  value={genFooterPct}
                  onChange={(e) => setGenFooterPct(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>सेफ साइड मार्जिन: {genSafeMarginPx}px (टेक्स्ट व इमेज कभी हेडर/फुटर को नहीं काटेंगे)</span>
              </div>
              <button
                type="button"
                disabled={isSavingTpl}
                onClick={handleSaveTemplate}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSavingTpl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>ई-पेपर टेम्पलेट सेव व प्रकाशित करें</span>
              </button>
            </div>
          </div>

          {/* Right: Interactive Canvas Safe Zone Marking Visualizer */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>कैनवास मार्किंग व सेफ ज़ोन प्रीव्यू ({genRatio})</span>
            </span>
            <div className="flex justify-center">
              <div
                className={`relative w-full max-w-[300px] border-2 border-slate-700 rounded-xl overflow-hidden shadow-2xl ${
                  genRatio === '3:4' ? 'aspect-[3/4]' : genRatio === '1:1' ? 'aspect-square' : 'aspect-[4/5]'
                }`}
                style={{ backgroundColor: genTheme === 'pure-white' ? '#FFFFFF' : '#FAF7F0' }}
              >
                {/* Top Header Zone */}
                <div
                  className="absolute inset-x-0 top-0 border-b-2 border-dashed border-amber-500 bg-amber-500/15 flex items-center justify-center overflow-hidden"
                  style={{ height: `${genHeaderPct}%` }}
                >
                  {genHeaderPng ? (
                    <img src={genHeaderPng} alt="Header PNG" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] font-black text-amber-800">HEADER PNG ZONE ({genHeaderPct}%)</span>
                  )}
                </div>

                {/* Center Safe Zone for Newspaper Text & Photos */}
                <div
                  className="absolute border-2 border-dashed border-emerald-600 bg-emerald-500/10 flex flex-col items-center justify-center p-2 text-center"
                  style={{
                    top: `${genHeaderPct + 1}%`,
                    bottom: `${genFooterPct + 1}%`,
                    left: `${Math.round((genSafeMarginPx / 1080) * 100)}%`,
                    right: `${Math.round((genSafeMarginPx / 1080) * 100)}%`,
                  }}
                >
                  <span className="text-[11px] font-black text-emerald-900">
                    🛡️ CENTER SAFE ZONE
                  </span>
                  <span className="text-[9px] font-bold text-slate-700 mt-1">
                    अखबार हेडलाइन, फोटो (0-3), 2-कॉलम खबर व विज्ञापन यहाँ सुरक्षित रहेंगे
                  </span>
                </div>

                {/* Bottom Footer Zone */}
                <div
                  className="absolute inset-x-0 bottom-0 border-t-2 border-dashed border-sky-600 bg-sky-500/15 flex items-center justify-center overflow-hidden"
                  style={{ height: `${genFooterPct}%` }}
                >
                  {genFooterPng ? (
                    <img src={genFooterPng} alt="Footer PNG" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] font-black text-sky-900">FOOTER PNG ZONE ({genFooterPct}%)</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
