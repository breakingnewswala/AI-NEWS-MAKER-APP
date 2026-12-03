import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Layers,
  Sparkles,
  Image as ImageIcon,
  Type,
  Download,
  CheckCircle2,
  HelpCircle,
  Video,
  Film,
  Music,
  MapPin,
  Layout,
  ShieldAlert,
  Lightbulb,
  Tag,
} from 'lucide-react';

interface AppGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectStep?: (step: number) => void;
}

export const AppGuideModal: React.FC<AppGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeGuideTab, setActiveGuideTab] = useState<'graphic' | 'video'>('graphic');
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    if (dontShowAgain) {
      try {
        localStorage.setItem('dont_show_app_guide_v1', 'true');
      } catch {
        // ignore
      }
    }
    onClose();
  };

  const graphicSteps = [
    {
      step: 1,
      title: '1. एआई टूल्स (AI Tools) — खबर विश्लेषण व कैप्शन',
      icon: <Sparkles className="w-4 h-4 text-purple-300" />,
      stepBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      badge: 'स्टेप 1 • AI टूल्स',
      badgeColor: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
      description:
        'खबर का वेब लिंक (URL) डालें या प्रेस नोट पेस्ट करें। होम फ़ीड से "खबर से ग्राफिक बनाएँ" चुनने पर AI तुरंत 5 संतुलित हेडलाइन, कीवर्ड्स व कैप्शन तैयार करता है।',
      tips: 'पहले से स्वीकृत खबरों पर बिना अतिरिक्त कॉइन खर्च के तुरंत हेडलाइन विकल्प मिल जाते हैं।',
    },
    {
      step: 2,
      title: '2. टेम्पलेट्स (Templates) — 4:5 न्यूज़ फ्रेम चुनें',
      icon: <Layers className="w-4 h-4 text-amber-300" />,
      stepBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      badge: 'स्टेप 2 • टेम्पलेट्स',
      badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      description:
        'ब्रेकिंग, रेगुलर, स्पेशल, सुपर ब्रेकिंग व पैकेज श्रेणियों में से अपनी खबर के अनुकूल 4:5 या 1:1 ग्राफिक फ्रेम चुनें।',
      tips: 'आप अपने प्लान के अनुसार अनलॉक फ्रेम्स और VIP DESK स्पेशल फ्रेम्स प्रीव्यू कर सकते हैं।',
    },
    {
      step: 3,
      title: '3. हेडलाइन (Headline) — शीर्षक, फ़ॉन्ट व शब्द हाइलाइट',
      icon: <Type className="w-4 h-4 text-yellow-300" />,
      stepBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
      badge: 'स्टेप 3 • हेडलाइन',
      badgeColor: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35',
      description:
        'AI की 5 हेडलाइन में से चुनें या स्वयं संपादित करें। पसंदीदा हिंदी फ़ॉन्ट (Poppins, Hind, Khand, Baloo 2 आदि), साइज व [yellow]शब्द[/yellow] हाइलाइट रंग चुनें।',
      tips: 'लाइव शब्द/अक्षर गिनती और Safe Zone के साथ हेडलाइन बिल्कुल संतुलित रहती है।',
    },
    {
      step: 4,
      title: '4. फोटो & वॉटरमार्क (Photo & Watermark)',
      icon: <ImageIcon className="w-4 h-4 text-sky-300" />,
      stepBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      badge: 'स्टेप 4 • मल्टी-फोटो',
      badgeColor: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
      description:
        '1, 2 (50-50), 1 फोटो + सर्कल, 3 या 4 फोटो ग्रिड लेआउट चुनें। AI जनरेटेड / प्रतीकात्मक फोटो टैग व चैनल वॉटरमार्क आसानी से सेट करें।',
      tips: 'टच व स्लाइडर से हर फोटो का ज़ूम, क्रॉप और पोजीशन तुरंत सेट किया जा सकता है।',
    },
    {
      step: 5,
      title: '5. स्थान & दिनांक (Location & Date)',
      icon: <MapPin className="w-4 h-4 text-rose-300" />,
      stepBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      badge: 'स्टेप 5 • लोकेशन',
      badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      description:
        'अपना जिला/शहर दर्ज करें, 12 स्टाइलिश लोकेशन बैज में से चुनें, बैज व टेक्स्ट का साइज घटाएँ-बढ़ाएँ और आवश्यकतानुसार दिनांक टॉगल करें।',
      tips: 'साफ मैप-पिन आइकन के साथ आपका शहर बैज के भीतर एकदम सटीक फिट होता है।',
    },
    {
      step: 6,
      title: '6. हेडर & फुटर (Header & Footer) — चैनल ब्रांडिंग',
      icon: <Layout className="w-4 h-4 text-cyan-300" />,
      stepBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      badge: 'स्टेप 6 • ब्रांडिंग',
      badgeColor: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
      description:
        'आपका चैनल लोगो, सोशल मीडिया हैंडल्स, वेबसाइट व WhatsApp नंबर प्रोफ़ाइल से स्वतः सिंक रहते हैं; फुटर बैकग्राउंड व टेक्स्ट कलर कस्टमाइज़ करें।',
      tips: 'कस्टम फ्रेम चुनने पर मास्टर ब्रांडिंग व WhatsApp नंबर प्रति-कार्ड नियंत्रित किया जा सकता है।',
    },
    {
      step: 7,
      title: '7. डाउनलोड & कैप्शन (Download & Caption)',
      icon: <Download className="w-4 h-4 text-emerald-300" />,
      stepBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      badge: 'स्टेप 7 • एक्सपोर्ट',
      badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      description:
        'विस्तृत, बुलेट या संक्षिप्त कैप्शन एक क्लिक में कॉपी करें और अल्ट्रा-HD / 4K क्वालिटी (1080×1350) में ग्राफिक डाउनलोड या 9:16 सोशल स्टोरी बनाएँ।',
      tips: 'सभी 7 चरण पूर्ण होते ही डाउनलोड बटन ग्रीन होकर तुरंत हाई-रेज़ोल्यूशन JPG सेव करता है।',
    },
  ];

  const videoSteps = [
    {
      step: 1,
      title: '1. वीडियो व फ्रेम्स (Videos & Frames)',
      icon: <Film className="w-4 h-4 text-rose-300" />,
      stepBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      badge: 'स्टेप 1 • वीडियो व रेश्यो',
      badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      description:
        'रील्स फ़ीड से "इस वीडियो को बनाएँ" दबाएँ या गैलरी से MP4 अपलोड करें। 9:16 रील्स या 16:9/4:5 अनुपात और उपयुक्त ब्रेकिंग न्यूज़ फ्रेम चुनें।',
      tips: 'Quick Video Mode से तेज़ी से और Studio Mode से एडवांस्ड कस्टमाइज़ेशन के साथ वीडियो बनाएँ।',
    },
    {
      step: 2,
      title: '2. संगीत व ऑडियो (Music & Audio)',
      icon: <Music className="w-4 h-4 text-amber-300" />,
      stepBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      badge: 'स्टेप 2 • ऑडियो मिक्स',
      badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      description:
        'मूल वीडियो आवाज़ रखें, म्यूट करें या न्यूज़ म्यूज़िक लाइब्रेरी से ब्रेकिंग/ड्रामेटिक बैकग्राउंड म्यूज़िक व कस्टम ऑडियो जोड़ें।',
      tips: 'बोनस वीडियो बनाने पर आपके वॉलेट में अतिरिक्त रिवॉर्ड कॉइन भी जुड़ते हैं।',
    },
    {
      step: 3,
      title: '3. हेडलाइन व लाइव टिकर (Headline & Ticker)',
      icon: <Type className="w-4 h-4 text-yellow-300" />,
      stepBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
      badge: 'स्टेप 3 • हेडलाइन',
      badgeColor: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35',
      description:
        'संतुलित हेडलाइन चुनें या लिखें, शब्दों को अलग-अलग रंगों में हाइलाइट करें, फ़ॉन्ट स्टाइल बदलें और हेडलाइन साइज 72px–80px तक एडजस्ट करें।',
      tips: 'Safe Zone ऑन रखकर जांच लें कि आपकी हेडलाइन बॉर्डर के भीतर स्पष्ट दिख रही है।',
    },
    {
      step: 4,
      title: '4. लोकेशन (Location Badge)',
      icon: <MapPin className="w-4 h-4 text-sky-300" />,
      stepBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      badge: 'स्टेप 4 • स्थान बैज',
      badgeColor: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
      description:
        'जिला/शहर लिखें, प्लान के अनुसार पिन-स्टाइल लोकेशन बैज चुनें, तथा बैज साइज व टेक्स्ट साइज स्लाइडर से लाइव प्रीव्यू के अनुरूप सेट करें।',
      tips: 'प्रीव्यू स्क्रीन और फाइनल एक्सपोर्ट वीडियो दोनों में लोकेशन बैज 1:1 एक जैसा दिखता है।',
    },
    {
      step: 5,
      title: '5. लोगो व ब्रांडिंग (Logo & Branding)',
      icon: <Layout className="w-4 h-4 text-purple-300" />,
      stepBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      badge: 'स्टेप 5 • चैनल लोगो',
      badgeColor: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
      description:
        'प्रोफ़ाइल का चैनल लोगो (या केवल इस वीडियो हेतु GIF लोगो), लोगो साइज, वेबसाइट, सोशल हैंडल, WhatsApp नंबर और हेडर/फुटर पट्टी का रंग चुनें।',
      tips: 'प्रोफ़ाइल के कोर नियमों के अनुसार आपकी पूरी ब्रांडिंग हर फ्रेम पर सुरक्षित रहती है।',
    },
    {
      step: 6,
      title: '6. वॉटरमार्क व पोजिशनिंग (Watermark)',
      icon: <ShieldAlert className="w-4 h-4 text-cyan-300" />,
      stepBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      badge: 'स्टेप 6 • सुरक्षा चिह्न',
      badgeColor: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
      description:
        'वीडियो कंटेंट की सुरक्षा के लिए टेक्स्ट या लोगो/इमेज वॉटरमार्क चालू करें और उसकी पोजीशन, आकार व पारदर्शिता (Opacity) सेट करें।',
      tips: 'प्रीव्यू कैनवास पर वॉटरमार्क की सटीक स्थिति फाइनल रेंडर्ड MP4 से हूबहू मेल खाती है।',
    },
    {
      step: 7,
      title: '7. डाउनलोड व कैप्शन (Download & Caption)',
      icon: <Download className="w-4 h-4 text-emerald-300" />,
      stepBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      badge: 'स्टेप 7 • फुल HD MP4',
      badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      description:
        'पूर्वावलोकन प्ले करके ऑडियो व लेआउट जांचें, तैयार सोशल मीडिया कैप्शन कॉपी करें और फुल HD / 4K वीडियो सीधे डाउनलोड व शेयर करें।',
      tips: 'एक बार रेंडर होने के बाद आप "पुनः सेव करें" बटन से वीडियो दोबारा बिना प्रतीक्षा डाउनलोड कर सकते हैं।',
    },
  ];

  const currentSteps = activeGuideTab === 'graphic' ? graphicSteps : videoSteps;

  const modalContent = (
    <div className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-[#0c111e] border border-slate-700/80 rounded-3xl shadow-2xl shadow-black/90 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Clean Mobile-First Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800/90 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 sticky top-0 z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/25 to-red-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0 shadow-md">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black text-white tracking-tight leading-tight font-['Baloo_2']">
                  ऐप कैसे उपयोग करें?
                </h2>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-600/20 text-red-300 border border-red-500/35 whitespace-nowrap shrink-0">
                  मार्गदर्शिका
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5 truncate">
                सरल 7 स्टेप्स में फोटो व वीडियो न्यूज़ बनाना सीखें
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 border border-slate-700/60"
            title="बंद करें"
            aria-label="गाइड बंद करें"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Balanced 2-Tab Pill Switcher (No awkward A/B prefixes) */}
        <div className="p-2.5 sm:p-3 bg-slate-950/90 border-b border-slate-800/80">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveGuideTab('graphic')}
              className={`min-h-[42px] py-2 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeGuideTab === 'graphic'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-lg shadow-amber-500/25'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>फोटो न्यूज़ गाइड</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveGuideTab('video')}
              className={`min-h-[42px] py-2 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeGuideTab === 'video'
                  ? 'bg-gradient-to-r from-red-600 to-rose-500 text-white shadow-lg shadow-red-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Video className="w-4 h-4 shrink-0" />
              <span>वीडियो न्यूज़ गाइड</span>
            </button>
          </div>
        </div>

        {/* Modal Body - Scrollable */}
        <div className="p-3.5 sm:p-5 overflow-y-auto space-y-3 text-slate-200">
          {/* Clean Intro Banner */}
          <div
            className={`rounded-2xl p-3 sm:p-3.5 border flex items-center justify-between gap-2.5 ${
              activeGuideTab === 'graphic'
                ? 'bg-gradient-to-r from-amber-500/12 via-slate-900 to-orange-500/10 border-amber-500/30'
                : 'bg-gradient-to-r from-red-500/12 via-slate-900 to-rose-500/10 border-red-500/30'
            }`}
          >
            <div className="text-xs sm:text-sm text-slate-200 leading-snug">
              <strong className={activeGuideTab === 'graphic' ? 'text-amber-300' : 'text-rose-300'}>
                {activeGuideTab === 'graphic' ? '📸 फोटो न्यूज़ स्टूडियो:' : '🎬 वीडियो न्यूज़ स्टूडियो:'}
              </strong>{' '}
              नीचे दिए गए 7 आसान चरणों का पालन करें।
            </div>
            <span
              className={`text-[11px] font-black px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${
                activeGuideTab === 'graphic'
                  ? 'text-amber-300 bg-amber-500/15 border-amber-400/35'
                  : 'text-rose-300 bg-rose-500/15 border-rose-400/35'
              }`}
            >
              7 सरल स्टेप्स
            </span>
          </div>

          {/* Redesigned Full-Width Step Cards */}
          <div className="space-y-3">
            {currentSteps.map((item) => (
              <div
                key={item.step}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all shadow-md space-y-2.5"
              >
                {/* Card Top Meta Row: Step Pill (Left) + Feature Tag (Right) */}
                <div className="flex items-center justify-between gap-2">
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-black whitespace-nowrap ${item.stepBg}`}>
                    {item.icon}
                    <span>स्टेप {item.step}</span>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                </div>

                {/* Full-Width Step Title (Zero Squishing on Mobile) */}
                <h3 className="text-[15px] sm:text-base font-black text-white leading-snug font-['Baloo_2']">
                  {item.title}
                </h3>

                {/* Clean Description */}
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  {item.description}
                </p>

                {/* Styled Tip Callout */}
                <div className="rounded-xl bg-amber-500/8 border border-amber-500/20 px-3 py-2 flex items-start gap-2 text-[11.5px] text-amber-200/95 leading-relaxed">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{item.tips}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Special Dedicated Section: Header & Footer Customization via Profile */}
          {activeGuideTab === 'graphic' && (
            <div className="pt-1">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/12 via-slate-900 to-red-600/10 border border-amber-500/40 shadow-lg space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
                    <Tag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>विशेष प्रो-टिप</span>
                  </div>
                  <span className="text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 whitespace-nowrap shrink-0">
                    प्रोफ़ाइल सेटिंग्स
                  </span>
                </div>

                <h3 className="text-[15px] sm:text-base font-black text-white leading-snug font-['Baloo_2']">
                  चैनल हेडर व फुटर एक बार कैसे सेट करें?
                </h3>

                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  हर खबर पर बार-बार हेडर-फुटर लगाने की आवश्यकता नहीं है।{' '}
                  <strong className="text-amber-300">&apos;प्रोफ़ाइल&apos;</strong> टैब में जाकर अपना न्यूज़ चैनल लोगो, टॉप हेडर और बॉटम फुटर एक बार सेव कर दें — यह हर न्यूज़ कार्ड पर अपने आप लग जाएगा।
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Clean Modal Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-800/90 bg-slate-950/95 flex flex-col sm:flex-row items-center justify-between gap-3 sticky bottom-0 z-10">
          <label className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-amber-400 focus:ring-amber-400 cursor-pointer accent-amber-400"
            />
            <span>लॉगिन पर दोबारा यह गाइड स्वतः न खोलें</span>
          </label>

          <button
            type="button"
            onClick={handleClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>समझ गया / शुरू करें</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
