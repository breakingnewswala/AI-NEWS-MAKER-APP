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
  Maximize2,
  Tv,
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
      title: 'होम फ़ीड से खबर चुनें या फ़िल्टर करें',
      icon: <Layers className="w-4 h-4 text-amber-300" />,
      stepBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      badge: 'होम फ़ीड',
      badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      description:
        'होम स्क्रीन पर देश, राजनीति, राज्य, खेल, व्यापार व क्राइम श्रेणियों में ताज़ा खबरें देखें और मनपसंद खबर चुनें।',
      tips: 'अपनी पसंद की श्रेणी चुनकर ज़रूरी खबरें तुरंत ढूंढ सकते हैं।',
    },
    {
      step: 2,
      title: '"खबर से ग्राफिक बनाएँ" बटन दबाएँ',
      icon: <Sparkles className="w-4 h-4 text-orange-300" />,
      stepBg: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      badge: 'एआई स्टूडियो',
      badgeColor: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
      description:
        'बटन दबाते ही एआई न्यूज़ मेकर का स्मार्ट लोडर खबर का विश्लेषण करता है और 5 संतुलित हेडलाइन विकल्प तुरंत तैयार करता है।',
      tips: 'यदि खबर पहले से स्वीकृत है, तो बिना अतिरिक्त कॉइन खर्च के तुरंत हेडलाइन मिल जाती हैं।',
    },
    {
      step: 3,
      title: '5 संतुलित एआई हेडलाइन में से सर्वश्रेष्ठ चुनें',
      icon: <Type className="w-4 h-4 text-rose-300" />,
      stepBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      badge: '5 हेडलाइन विकल्प',
      badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      description:
        'रेडियो बटन से अलग-अलग पत्रकारिता कोणों में से अपनी पसंदीदा हेडलाइन चुनें और आवश्यकतानुसार संपादित करें।',
      tips: 'हर हेडलाइन में शब्द और अक्षर संख्या लाइव दिखती है ताकि कार्ड एकदम संतुलित रहे।',
    },
    {
      step: 4,
      title: 'फोटो समीक्षा, अतिरिक्त फोटो व कटआउट जोड़ें',
      icon: <ImageIcon className="w-4 h-4 text-sky-300" />,
      stepBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      badge: 'मल्टी-फोटो ग्रिड',
      badgeColor: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
      description:
        'खबर की फोटो रखें या गैलरी से 3 अतिरिक्त फोटो जोड़कर 1, 2, 3 या 4 फोटो ग्रिड बनाएँ। पारदर्शी लीडर कटआउट भी जोड़ सकते हैं।',
      tips: 'फोटो को टच करके ज़ूम और पोजीशन आसानी से सेट की जा सकती है।',
    },
    {
      step: 5,
      title: 'लोकेशन, चैनल ब्रांडिंग व फुल एचडी डाउनलोड',
      icon: <Download className="w-4 h-4 text-emerald-300" />,
      stepBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      badge: 'फुल एचडी एक्सपोर्ट',
      badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      description:
        'अपना जिला या स्थान दर्ज करें। आपका चैनल लोगो, हेडर, फुटर और सोशल हैंडल अपने आप जुड़ जाएँगे — एक टैप में एचडी कार्ड सेव करें।',
      tips: 'तैयार कैप्शन को एक क्लिक में कॉपी करके व्हाट्सएप, इंस्टाग्राम या फेसबुक पर तुरंत शेयर करें।',
    },
  ];

  const videoSteps = [
    {
      step: 1,
      title: 'वीडियो व रील्स सेक्शन से वीडियो चुनें',
      icon: <Film className="w-4 h-4 text-rose-300" />,
      stepBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      badge: 'वीडियो फ़ीड',
      badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      description:
        'नीचे या ऊपर मेन्यू में "वीडियो व रील्स" टैब खोलें। ब्रेकिंग हाईलाइट्स, ट्रेंडिंग बाइट्स और ग्राउंड रिपोर्ट्स को सीधे प्ले करके देखें।',
      tips: 'बोनस वीडियो देखने और बनाने पर आपको अतिरिक्त रिवॉर्ड कॉइन्स भी मिलते हैं।',
    },
    {
      step: 2,
      title: '"इस वीडियो को बनाएँ" से वीडियो स्टूडियो खोलें',
      icon: <Video className="w-4 h-4 text-amber-300" />,
      stepBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      badge: 'वीडियो स्टूडियो',
      badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      description:
        'पसंदीदा वीडियो कार्ड पर "इस वीडियो को बनाएँ" दबाएँ। वीडियो तुरंत स्टूडियो में खुल जाएगा जहाँ आप अपनी चैनल ब्रांडिंग जोड़ सकते हैं।',
      tips: 'आप अपने फ़ोन की गैलरी से भी कस्टम MP4 वीडियो अपलोड करके न्यूज़ वीडियो बना सकते हैं।',
    },
    {
      step: 3,
      title: 'सही आस्पेक्ट रेश्यो चुनें (9:16, 16:9, 1:1)',
      icon: <Maximize2 className="w-4 h-4 text-sky-300" />,
      stepBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      badge: 'सोशल रेश्यो',
      badgeColor: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
      description:
        'इंस्टाग्राम रील्स व शॉर्ट्स के लिए 9:16 वर्टिकल, यूट्यूब के लिए 16:9 लैंडस्केप या फेसबुक के लिए 1:1 / 4:5 रेश्यो चुनें।',
      tips: 'रेश्यो बदलते ही न्यूज़ फ्रेम, हेडलाइन और टिकर अपने आप सही माप में सेट हो जाते हैं।',
    },
    {
      step: 4,
      title: 'टीवी न्यूज़ फ्रेम, ब्रेकिंग टिकर व लोगो जोड़ें',
      icon: <Tv className="w-4 h-4 text-yellow-300" />,
      stepBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
      badge: 'टीवी फ्रेम्स',
      badgeColor: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35',
      description:
        'सुपर ब्रेकिंग लाल पट्टी, चैनल हेडर, चलता लाइव टिकर, जिला लोकेशन और अपना चैनल लोगो वीडियो पर पेशेवर अंदाज़ में लगाएँ।',
      tips: 'हेडलाइन को 2 या 3 लाइनों में अपनी सुविधा के अनुसार तुरंत संपादित किया जा सकता है।',
    },
    {
      step: 5,
      title: 'बैकग्राउंड म्यूज़िक जोड़ें और सीधे डाउनलोड करें',
      icon: <Music className="w-4 h-4 text-emerald-300" />,
      stepBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      badge: 'ऑडियो व डाउनलोड',
      badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      description:
        'न्यूज़ बीट्स या ब्रेकिंग म्यूज़िक जोड़कर अंतिम स्टेप में वीडियो रेंडर करें और सीधे मोबाइल गैलरी में सेव या शेयर करें।',
      tips: 'रेंडर से पहले प्रीव्यू स्क्रीन पर पूरा लुक जांच लें और कैप्शन एक क्लिक में कॉपी करें।',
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
                सरल 5 स्टेप्स में फोटो व वीडियो न्यूज़ बनाना सीखें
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
              नीचे दिए गए 5 आसान चरणों का पालन करें।
            </div>
            <span
              className={`text-[11px] font-black px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${
                activeGuideTab === 'graphic'
                  ? 'text-amber-300 bg-amber-500/15 border-amber-400/35'
                  : 'text-rose-300 bg-rose-500/15 border-rose-400/35'
              }`}
            >
              5 सरल स्टेप्स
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
