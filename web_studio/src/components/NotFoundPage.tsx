import React from 'react';
import { Home, Newspaper, Sparkles, Headphones, AlertTriangle } from 'lucide-react';

interface NotFoundPageProps {
  onNavigateToTab: (tab: 'home' | 'studio' | 'newsroom' | 'support') => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onNavigateToTab }) => {
  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-amber-400" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs font-black">
            HTTP 404 — PAGE NOT FOUND
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            क्षमा करें, यह पेज उपलब्ध नहीं है
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
            आप जिस लिंक या समाचार पेज को खोज रहे हैं वह हटा दिया गया है या उसका पता बदल गया है। नीचे दिए गए विकल्पों से मुख्य पृष्ठ पर जाएं।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onNavigateToTab('home')}
            className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Home className="w-4 h-4" />
            <span>होम स्क्रीन पर जाएं</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToTab('newsroom')}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Newspaper className="w-4 h-4 text-sky-400" />
            <span>लाइव न्यूज़ रूम</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToTab('studio')}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>न्यूज़ ग्राफ़िक स्टूडियो</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToTab('support')}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Headphones className="w-4 h-4 text-emerald-400" />
            <span>सहायता डेस्क (Support)</span>
          </button>
        </div>
      </div>
    </main>
  );
};
