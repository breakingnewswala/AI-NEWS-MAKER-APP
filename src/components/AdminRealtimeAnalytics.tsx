import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Users,
  Smartphone,
  Monitor,
  RefreshCw,
  TrendingUp,
  CreditCard,
  Globe,
  Layers,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { getApiUrl } from '../lib/cloudUrl';
import { getAdminAuthHeadersAsync } from '../lib/authService';

type DateRangeFilter = 'live' | 'today' | 'yesterday' | '7d' | '30d' | 'custom';

export const AdminRealtimeAnalytics: React.FC = () => {
  const [range, setRange] = useState<DateRangeFilter>('live');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const fetchRealtimeData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeadersAsync();
      const params = new URLSearchParams({ range });
      if (range === 'custom' && customStart && customEnd) {
        params.set('startDate', customStart);
        params.set('endDate', customEnd);
      }
      const res = await fetch(getApiUrl(`/api/admin/realtime-analytics?${params.toString()}`), {
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setData(json);
    } catch (err: any) {
      setError(err?.message || 'रियल-टाइम एनालिटिक्स लोड करने में त्रुटि');
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  useEffect(() => {
    fetchRealtimeData();
  }, [fetchRealtimeData]);

  const live = data?.liveOverview || {};
  const users = data?.userActivity || {};
  const usage = data?.appUsage || {};
  const revenue = data?.subscriptionRevenue || {};
  const traffic = data?.trafficReports || {};
  const ga4Status = data?.ga4Status || {};

  return (
    <div className="space-y-4 text-slate-100">
      {/* Header + Date Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h4 className="text-sm sm:text-base font-black text-white">
              रियल-टाइम एनालिटिक्स
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {data?.lastUpdated
              ? `अंतिम अपडेट: ${new Date(data.lastUpdated).toLocaleString('hi-IN')}`
              : 'डेटा लोड हो रहा है...'}
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5">
          {(
            [
              ['live', 'लाइव'],
              ['today', 'आज'],
              ['yesterday', 'कल'],
              ['7d', '7 दिन'],
              ['custom', 'कस्टम'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRange(id)}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-black border cursor-pointer transition whitespace-nowrap shrink-0 ${
                range === id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={fetchRealtimeData}
            disabled={loading}
            className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] sm:text-xs font-bold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>रिफ्रेश</span>
          </button>
        </div>
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-xs">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
          />
          <span className="text-slate-400">से</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
          />
          <button
            type="button"
            onClick={fetchRealtimeData}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black cursor-pointer"
          >
            लागू करें
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* GA4 / Data Source Status Banner */}
      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          {ga4Status.configured ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="text-slate-300">
            <strong>डेटा स्रोत:</strong> लाइव सेशन हार्टबीट + आधिकारिक ऐप डेटाबेस।{' '}
            {ga4Status.configured
              ? `GA4 Property (${ga4Status.propertyId}) कनेक्टेड है।`
              : `GTM (${ga4Status.gtmContainerId || 'GTM-PFTVZL3G'}) सक्रिय है; सर्वर-साइड GA4 Data API के लिए GA4_PROPERTY_ID env सेट करें।`}
          </span>
        </div>
      </div>

      {/* A. Live Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-emerald-500/30">
          <div className="flex items-center justify-between text-[11px] text-emerald-300 font-bold">
            <span>सक्रिय यूज़र (अभी)</span>
            <Activity className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-white mt-1">{live.activeNow ?? 0}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            5 मि: {live.active5m ?? 0} • 30 मि: {live.active30m ?? 0}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-sky-500/30">
          <div className="flex items-center justify-between text-[11px] text-sky-300 font-bold">
            <span>कुल पंजीकृत यूज़र</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-white mt-1">{users.totalUsers ?? 0}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            आज नए: {users.newToday ?? 0} • 7 दिन: {users.newThisWeek ?? 0}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-amber-500/30">
          <div className="flex items-center justify-between text-[11px] text-amber-300 font-bold">
            <span>कुल ग्राफ़िक्स / वीडियो</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-white mt-1">
            {(usage.newsGraphicsGenerated ?? 0) + (usage.videoDownloads ?? 0)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            कार्ड: {usage.newsGraphicsGenerated ?? 0} • वीडियो: {usage.videoDownloads ?? 0}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-purple-500/30">
          <div className="flex items-center justify-between text-[11px] text-purple-300 font-bold">
            <span>सक्रिय सब्सक्रिप्शन</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-white mt-1">{revenue.activeSubscriptions ?? 0}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            कुल भुगतान राजस्व: ₹{Number(revenue.totalRevenueInr ?? 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* B & C: Device Split + Application Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
          <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            <span>ऐप व स्टूडियो उपयोग (Authoritative DB)</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
              <span className="text-slate-400">ग्राफ़िक्स जनरेट</span>
              <strong className="text-white">{usage.newsGraphicsGenerated ?? 0}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
              <span className="text-slate-400">वीडियो डाउनलोड</span>
              <strong className="text-white">{usage.videoDownloads ?? 0}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
              <span className="text-slate-400">शेयर / कैप्शन</span>
              <strong className="text-white">{(usage.shares ?? 0) + (usage.captionCopies ?? 0)}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
              <span className="text-slate-400">ई-पेपर</span>
              <strong className="text-white">{usage.epaperGenerated ?? 0}</strong>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
          <div className="text-xs font-black text-sky-300 flex items-center gap-1.5">
            <Globe className="w-4 h-4" />
            <span>डिवाइस वितरण व सक्रिय पेज (Live Heartbeat)</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="flex-1 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                मोबाइल
              </span>
              <strong className="text-white">{live.devices?.mobile ?? 0}</strong>
            </div>
            <div className="flex-1 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Monitor className="w-3.5 h-3.5 text-sky-400" />
                डेस्कटॉप
              </span>
              <strong className="text-white">{live.devices?.desktop ?? 0}</strong>
            </div>
          </div>
          <div className="text-[11px] text-slate-400">
            शीर्ष पेज:{' '}
            {(traffic.topPages || []).slice(0, 4).map((p: any) => `${p.path} (${p.views})`).join(' • ') ||
              'अभी कोई लाइव पेज डेटा नहीं'}
          </div>
        </div>
      </div>

      {/* D: Plan Distribution */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
        <div className="text-xs font-black text-purple-300">
          प्लान वितरण व भुगतान स्थिति (Authoritative Users & Orders DB)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {Object.entries(revenue.planDistribution || {}).map(([plan, count]) => (
            <div
              key={plan}
              className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between"
            >
              <span className="uppercase font-bold text-slate-300">{plan}</span>
              <span className="font-black text-amber-400">{String(count)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
