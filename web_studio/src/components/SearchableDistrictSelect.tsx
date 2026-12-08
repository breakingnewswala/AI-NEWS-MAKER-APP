import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

// Phonetic Latin-to-Devanagari prefix map so typing 'H' matches 'हरदा', 'N' matches 'निवाड़ी'/'नरसिंहपुर', etc.
const LATIN_TO_HINDI_PREFIX: Record<string, string[]> = {
  a: ['अ', 'आ', 'उ', 'ए', 'ऐ', 'ओ', 'औ'],
  b: ['ब', 'भ'],
  c: ['च', 'छ'],
  d: ['द', 'ध', 'ड', 'ढ'],
  e: ['इ', 'ई', 'ए', 'ऐ'],
  f: ['फ'],
  g: ['ग', 'घ'],
  h: ['ह'],
  i: ['इ', 'ई'],
  j: ['ज', 'झ'],
  k: ['क', 'ख'],
  l: ['ल'],
  m: ['म'],
  n: ['न', 'ण'],
  o: ['ओ', 'औ'],
  p: ['प', 'फ'],
  r: ['र'],
  s: ['स', 'श', 'ष'],
  t: ['त', 'थ', 'ट', 'ठ'],
  u: ['उ', 'ऊ'],
  v: ['व'],
  w: ['व'],
  y: ['य'],
  z: ['ज', 'ज़'],
};

function matchesDistrictQuery(district: string, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (district.toLowerCase().includes(q)) return true;
  const firstChar = q[0];
  const mappedPrefixes = LATIN_TO_HINDI_PREFIX[firstChar];
  if (mappedPrefixes && mappedPrefixes.some((p) => district.startsWith(p))) {
    return true;
  }
  return false;
}

interface SearchableDistrictSelectProps {
  value: string;
  onChange: (val: string) => void;
  districts: string[];
  placeholder?: string;
  className?: string;
}

export const SearchableDistrictSelect: React.FC<SearchableDistrictSelectProps> = ({
  value,
  onChange,
  districts,
  placeholder = 'सभी जिले',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const filtered = useMemo(() => {
    if (!query.trim()) return districts;
    return districts.filter((d) => matchesDistrictQuery(d, query));
  }, [districts, query]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && e.key.length === 1 && /[a-zA-Z\u0900-\u097F]/.test(e.key)) {
            e.preventDefault();
            setOpen(true);
            setTimeout(() => {
              setQuery(e.key);
              inputRef.current?.focus();
            }, 30);
          }
        }}
        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs flex items-center justify-between gap-2 focus:border-amber-400 focus:outline-hidden cursor-pointer text-left"
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-[130] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-64">
          <div className="p-1.5 border-b border-slate-800 flex items-center gap-1.5 bg-slate-950">
            <Search className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
                else if (e.key === 'Enter' && filtered.length > 0) {
                  e.preventDefault();
                  onChange(filtered[0]);
                  setOpen(false);
                }
              }}
              placeholder="खोजें (जैसे H=हरदा, N=निवाड़ी)..."
              className="w-full bg-transparent text-xs text-white focus:outline-hidden placeholder:text-slate-500"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-slate-400 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="overflow-y-auto divide-y divide-slate-800/50">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`w-full px-3 py-2 text-left text-xs transition cursor-pointer ${
                !value ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {placeholder}
            </button>
            {filtered.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => {
                  onChange(dist);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-xs transition cursor-pointer ${
                  value === dist ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                {dist}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-3 text-center text-[11px] text-slate-500">कोई जिला नहीं मिला</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
