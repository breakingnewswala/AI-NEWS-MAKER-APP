import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  FlaskConical,
  Loader2,
  Newspaper,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { getApiUrl, getAuthHeaders } from '../lib/apiConfig';
import { isUserMasterAdmin } from '../lib/userPlanManager';
import { EPAPER_FRAME_CATEGORIES } from './EPaperFrameDesignerPanel';

interface EPaperTemplateControlProps {
  currentUser?: any;
  onEditTemplate?: (tpl: any) => void;
  onNewTemplate?: (ratio?: '4:5' | '16:9' | '9:16' | '1:1') => void;
  onOpenEpaperStudio?: () => void;
}

export const EPaperTemplateControl: React.FC<EPaperTemplateControlProps> = ({
  currentUser,
  onEditTemplate,
  onNewTemplate,
  onOpenEpaperStudio,
}) => {
  const isMasterAdmin = useMemo(() => {
    if (isUserMasterAdmin(currentUser)) return true;
    return Boolean((window as any).isMasterAdminLoggedIn);
  }, [currentUser]);

  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeStatusTab, setActiveStatusTab] = useState<'published' | 'test_frames'>('published');
  const [selectedRatio, setSelectedRatio] = useState<'all' | '4:5' | '16:9' | '9:16' | '1:1'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'));
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadTemplates();
    const onUpdated = () => loadTemplates();
    window.addEventListener('epaper_templates_updated', onUpdated);
    return () => window.removeEventListener('epaper_templates_updated', onUpdated);
  }, []);

  const publishedTemplates = useMemo(
    () => templates.filter((t) => t.isFixed || t.approvalStatus !== 'TESTING'),
    [templates]
  );

  const testTemplates = useMemo(
    () => templates.filter((t) => !t.isFixed && t.approvalStatus === 'TESTING'),
    [templates]
  );

  const displayedTemplates = useMemo(() => {
    const base = activeStatusTab === 'test_frames' && isMasterAdmin ? testTemplates : publishedTemplates;
    return base.filter((t) => {
      if (selectedRatio !== 'all' && t.aspectRatio !== selectedRatio) return false;
      if (selectedCategory !== 'all' && (t.category || 'classic_epaper') !== selectedCategory) return false;
      return true;
    });
  }, [activeStatusTab, isMasterAdmin, testTemplates, publishedTemplates, selectedRatio, selectedCategory]);

  const handleSetPlanTier = async (tpl: any, nextTier: string) => {
    setBusyId(tpl.id);
    setStatusMsg(null);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          ...tpl,
          assignedPlanTier: nextTier,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) throw new Error(data?.error || 'अपडेट विफल');
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      window.dispatchEvent(new CustomEvent('epaper_templates_updated'));
      setStatusMsg(`✅ "${tpl.name}" अब ${nextTier ? nextTier.toUpperCase() : 'सभी प्लान'} के लिए एलोकेट हो गया!`);
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'त्रुटि'}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSetApprovalStatus = async (tpl: any, nextStatus: 'APPROVED' | 'TESTING') => {
    setBusyId(tpl.id);
    setStatusMsg(null);
    try {
      const resp = await fetch(getApiUrl('/api/epaper-templates'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          ...tpl,
          approvalStatus: nextStatus,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'अपडेट विफल');
      }
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      window.dispatchEvent(new CustomEvent('epaper_templates_updated'));
      setStatusMsg(
        nextStatus === 'APPROVED'
          ? `✅ "${tpl.name}" टेस्ट मोड से फाइनल प्रकाशित हो गया!`
          : `🧪 "${tpl.name}" टेस्ट मोड में शिफ्ट किया गया।`
      );
    } catch (err: any) {
      setStatusMsg(`❌ ${err?.message || 'त्रुटि'}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tpl: any) => {
    if (tpl.isFixed) return;
    setBusyId(tpl.id);
    try {
      const resp = await fetch(getApiUrl(`/api/epaper-templates/${encodeURIComponent(tpl.id)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await resp.json();
      if (data?.success && Array.isArray(data.templates)) {
        setTemplates(data.templates);
        window.dispatchEvent(new CustomEvent('epaper_templates_updated'));
        setStatusMsg(`🗑️ "${tpl.name}" हटा दिया गया।`);
      }
    } catch {}
    setBusyId(null);
  };

  return (
    <div className="space-y-4 text-left">
      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      {/* Top Controls: Published vs Test Mode + Refresh + New */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveStatusTab('published')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
              activeStatusTab === 'published'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
            }`}
          >
            <Newspaper className="w-4 h-4" />
            <span>📰 प्रकाशित ई-पेपर फ्रेम्स ({publishedTemplates.length})</span>
          </button>

          {isMasterAdmin && (
            <button
              type="button"
              onClick={() => setActiveStatusTab('test_frames')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 ${
                activeStatusTab === 'test_frames'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-md'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              <FlaskConical className="w-4 h-4" />
              <span>🧪 टेस्ट ई-पेपर फ्रेम्स ({testTemplates.length})</span>
              {testTemplates.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-red-600 text-white">
                  {testTemplates.length} लंबित
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTemplates}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            title="रीफ्रेश करें"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {onNewTemplate && (
            <button
              type="button"
              onClick={() => onNewTemplate(selectedRatio === 'all' ? '4:5' : selectedRatio)}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ नया ई-पेपर फ्रेम</span>
            </button>
          )}
        </div>
      </div>

      {/* Size & Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/80 border border-slate-800 rounded-xl p-2">
        <span className="text-[11px] font-black text-slate-400 px-1.5">साइज़ फ़िल्टर:</span>
        {(
          [
            { id: 'all', label: 'सभी साइज़' },
            { id: '4:5', label: '4:5 (पोर्ट्रेट)' },
            { id: '16:9', label: '16:9 (वाइड)' },
            { id: '9:16', label: '9:16 (स्टोरी)' },
            { id: '1:1', label: '1:1 (स्क्वायर)' },
          ] as const
        ).map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedRatio(r.id)}
            className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer transition border ${
              selectedRatio === r.id
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/80 border border-slate-800 rounded-xl p-2">
        <span className="text-[11px] font-black text-slate-400 px-1.5">कैटेगरी फ़िल्टर:</span>
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition border ${
            selectedCategory === 'all'
              ? 'bg-purple-600 text-white border-purple-400'
              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
          }`}
        >
          सभी श्रेणियाँ
        </button>
        {EPAPER_FRAME_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition border ${
              selectedCategory === cat.id
                ? 'bg-purple-600 text-white border-purple-400'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Templates Grid */}
      {displayedTemplates.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
          {activeStatusTab === 'test_frames'
            ? 'टेस्ट मोड में कोई ई-पेपर फ्रेम लंबित नहीं है।'
            : `${selectedRatio === 'all' ? '' : `${selectedRatio} साइज़ में `}कोई प्रकाशित ई-पेपर फ्रेम नहीं मिला।`}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {displayedTemplates.map((tpl) => {
            const catLabel =
              EPAPER_FRAME_CATEGORIES.find((c) => c.id === tpl.category)?.label ||
              (tpl.isFixed ? 'फिक्स्ड सिस्टम' : 'कस्टम ई-पेपर');
            const isTesting = tpl.approvalStatus === 'TESTING';
            return (
              <div
                key={tpl.id}
                className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between gap-3 shadow"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-sm font-black text-white leading-snug">{tpl.name}</h5>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-black shrink-0">
                      {tpl.aspectRatio || '4:5'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">
                      {catLabel}
                    </span>
                    {isTesting ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black">
                        🧪 टेस्ट मोड
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black">
                        ✅ फाइनल
                      </span>
                    )}
                    {tpl.assignedToEmail && (
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold truncate max-w-[160px]">
                        {tpl.assignedToEmail}
                      </span>
                    )}
                  </div>
                  {tpl.description && (
                    <p className="text-[11px] text-slate-400 line-clamp-2">{tpl.description}</p>
                  )}
                  {isMasterAdmin && !tpl.isFixed && (
                    <div className="pt-1 flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400 shrink-0">प्लान एलोकेशन:</span>
                      <select
                        value={tpl.assignedPlanTier || ''}
                        disabled={busyId === tpl.id}
                        onChange={(e) => handleSetPlanTier(tpl, e.target.value)}
                        className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-amber-300 cursor-pointer"
                      >
                        <option value="">सभी प्लान (All Plans)</option>
                        <option value="basic">Basic</option>
                        <option value="advance">Advance</option>
                        <option value="professional">Pro</option>
                        <option value="ultra">VIP Desk</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                  {isTesting && isMasterAdmin && (
                    <button
                      type="button"
                      disabled={busyId === tpl.id}
                      onClick={() => handleSetApprovalStatus(tpl, 'APPROVED')}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === tpl.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>अप्रूव व फाइनल करें</span>
                    </button>
                  )}
                  {!isTesting && !tpl.isFixed && isMasterAdmin && (
                    <button
                      type="button"
                      disabled={busyId === tpl.id}
                      onClick={() => handleSetApprovalStatus(tpl, 'TESTING')}
                      className="py-1.5 px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold text-[11px] cursor-pointer"
                    >
                      टेस्ट मोड में भेजें
                    </button>
                  )}
                  {!tpl.isFixed && onEditTemplate && (
                    <button
                      type="button"
                      onClick={() => onEditTemplate(tpl)}
                      className="py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>एडिट</span>
                    </button>
                  )}
                  {onOpenEpaperStudio && (
                    <button
                      type="button"
                      onClick={onOpenEpaperStudio}
                      className="py-1.5 px-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>स्टूडियो</span>
                    </button>
                  )}
                  {!tpl.isFixed && isMasterAdmin && (
                    <button
                      type="button"
                      disabled={busyId === tpl.id}
                      onClick={() => handleDelete(tpl)}
                      className="p-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-700/40 cursor-pointer"
                      title="हटाएँ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
