import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Gauge,
  Search,
  Link2,
  Accessibility,
  History,
  Play,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { getApiUrl } from '../lib/cloudUrl';
import { getAdminAuthHeadersAsync } from '../lib/authService';

type TestSuiteId = 'health' | 'speed' | 'seo' | 'security' | 'accessibility' | 'links' | 'full';

export const AdminDevTestingCenter: React.FC = () => {
  const [overview, setOverview] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [targetUrl, setTargetUrl] = useState('https://www.ainewsmaker.online');
  const [runningSuite, setRunningSuite] = useState<TestSuiteId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const headers = await getAdminAuthHeadersAsync();
      const res = await fetch(getApiUrl('/api/admin/testing-center/overview'), { headers });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setOverview(json.overview || null);
        setHistory(Array.isArray(json.history) ? json.history : []);
        if (!selectedReport && Array.isArray(json.history) && json.history.length > 0) {
          setSelectedReport(json.history[0]);
        }
      }
    } catch {}
  }, [selectedReport]);

  useEffect(() => {
    loadOverview();
  }, []);

  const runSuite = async (suite: TestSuiteId, extra?: Record<string, any>) => {
    if (runningSuite) return;
    setRunningSuite(suite);
    setError(null);
    try {
      const headers = await getAdminAuthHeadersAsync();
      const res = await fetch(getApiUrl('/api/admin/testing-center/run'), {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ suite, targetUrl, ...(extra || {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setSelectedReport(json.report);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'टेस्ट चलाने में त्रुटि आई');
    } finally {
      setRunningSuite(null);
    }
  };

  const exportReportJson = () => {
    if (!selectedReport) return;
    const blob = new Blob([JSON.stringify(selectedReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-news-maker-audit-${selectedReport.suite}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusPill = (status: string) => {
    const s = String(status || '').toUpperCase();
    if (s === 'PASS' || s === 'HEALTHY') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[10px] font-black">
          <CheckCircle2 className="w-3 h-3" /> PASS
        </span>
      );
    }
    if (s === 'WARN' || s === 'PARTIAL') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950 border border-amber-500/40 text-amber-300 text-[10px] font-black">
          <AlertTriangle className="w-3 h-3" /> PARTIAL
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-950 border border-rose-500/40 text-rose-300 text-[10px] font-black">
        <XCircle className="w-3 h-3" /> FAIL
      </span>
    );
  };

  return (
    <div className="mt-4 pt-4 border-t border-slate-800 space-y-4 text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Website Health & Testing Center (मास्टर एडमिन)</span>
          </h4>
          <p className="text-[11px] text-slate-400">
            SEO, Speed/TTFB, Security Headers, Accessibility और Broken Links की लाइव जाँच
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(runningSuite)}
            onClick={() => runSuite('full')}
            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningSuite === 'full' ? 'पूर्ण ऑडिट जारी...' : 'Run Full Audit'}</span>
          </button>
          {selectedReport && (
            <button
              type="button"
              onClick={exportReportJson}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Report</span>
            </button>
          )}
        </div>
      </div>

      {/* Target URL + Quick Suite Buttons */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="url"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="https://www.ainewsmaker.online"
          className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        />
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['health', 'Health', RefreshCw],
              ['speed', 'Speed', Gauge],
              ['seo', 'SEO Scan', Search],
              ['security', 'Security', ShieldCheck],
              ['accessibility', 'A11y', Accessibility],
              ['links', 'Links', Link2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              disabled={Boolean(runningSuite)}
              onClick={() => runSuite(id)}
              className="px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Icon className={`w-3.5 h-3.5 ${runningSuite === id ? 'animate-spin text-amber-400' : 'text-amber-400'}`} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Overview Cards */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-slate-400 text-[10px]">समग्र स्वास्थ्य</div>
            <div className="mt-1">{renderStatusPill(overview.overallStatus || 'PASS')}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-slate-400 text-[10px]">डेटाबेस व Auth</div>
            <div className="mt-1 font-bold text-emerald-300">{overview.dbStatus || 'Connected'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-slate-400 text-[10px]">Sitemap / Robots</div>
            <div className="mt-1 font-bold text-white">{overview.seoFilesStatus || '200 OK'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-slate-400 text-[10px]">अंतिम रन</div>
            <div className="mt-1 font-bold text-slate-300">
              {overview.lastRunAt ? new Date(overview.lastRunAt).toLocaleTimeString('hi-IN') : '—'}
            </div>
          </div>
        </div>
      )}

      {/* Selected Report Results */}
      {selectedReport && (
        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="text-xs font-black text-white">
              रिपोर्ट: {String(selectedReport.suite || '').toUpperCase()} ({selectedReport.passedCount ?? 0}/
              {selectedReport.totalCount ?? 0} PASS)
            </div>
            <div className="text-[10px] text-slate-400">
              {selectedReport.completedAt ? new Date(selectedReport.completedAt).toLocaleString('hi-IN') : ''}
            </div>
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {(selectedReport.checks || []).map((c: any, idx: number) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800/80 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-200">{c.name}</div>
                  {c.detail && <div className="text-[11px] text-slate-400 break-all">{c.detail}</div>}
                </div>
                <div className="shrink-0">{renderStatusPill(c.status)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Test History */}
      {history.length > 0 && (
        <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="text-xs font-black text-slate-300 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span>टेस्ट इतिहास (पिछले {history.length} रन)</span>
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {history.slice(0, 8).map((h: any, idx: number) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedReport(h)}
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-[11px] cursor-pointer"
              >
                <span className="font-bold text-slate-200">
                  {String(h.suite || '').toUpperCase()} — {h.passedCount}/{h.totalCount} PASS
                </span>
                <span className="text-slate-400">
                  {h.completedAt ? new Date(h.completedAt).toLocaleTimeString('hi-IN') : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
