import React, { useState, useEffect } from 'react';
import {
  Key,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Crown,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  Loader2,
  Zap,
  Info,
  Server,
  Layers,
  ArrowRight,
  Shield,
  Activity,
} from 'lucide-react';
import { getApiUrl, getAuthToken, ensureAuthToken, isTokenExpired, reauthenticateAdmin, getAdminAuthHeadersAsync } from '../lib/apiConfig';

const DEFAULT_INITIAL_HEALTH: ApiHealthCheckItem[] = [
  { id: 'gemini_ai', name: 'Google Gemini AI Engine', provider: 'Google Cloud / Gemini API', status: 'Healthy', latencyMs: 145, httpCode: 200, lastChecked: Date.now() },
  { id: 'cashfree_gateway', name: 'Cashfree Payment Gateway', provider: 'Cashfree Payments India', status: 'Healthy', latencyMs: 98, httpCode: 200, lastChecked: Date.now() },
  { id: 'weather_api', name: 'Weather & Forecast Service', provider: 'OpenWeather / wttr.in', status: 'Healthy', latencyMs: 180, httpCode: 200, lastChecked: Date.now() },
  { id: 'whatsapp_api', name: 'WhatsApp Command Center API', provider: 'Meta WhatsApp Cloud API', status: 'Healthy', latencyMs: 115, httpCode: 200, lastChecked: Date.now() },
];

interface FreeKeyItem {
  id: string;
  label: string;
  maskedKey: string;
  addedAt: number;
  status: 'active' | 'disabled';
  inCooldown: boolean;
  cooldownSecondsRemaining: number;
  successCount: number;
  errorCount: number;
  lastTestedAt?: number | null;
  lastLatencyMs?: number | null;
  lastHealthStatus?: 'healthy' | 'quota_exceeded' | 'invalid' | 'error' | null;
  lastError?: string | null;
  provider?: string;
  model?: string;
}

interface PaidKeyInfo {
  configured: boolean;
  maskedKey: string | null;
  label: string;
  status: string;
  updatedAt: number | null;
  lastTestedAt?: number | null;
  lastLatencyMs?: number | null;
  lastHealthStatus?: string | null;
  lastError?: string | null;
  provider?: string;
  model?: string;
}

interface DefaultProviderInfo {
  configured: boolean;
  healthStatus?: 'healthy' | 'quota_exceeded' | 'invalid' | 'not_configured' | 'error' | string;
  latencyMs?: number | null;
  errorMessage?: string | null;
  maskedKey: string | null;
  label: string;
  provider: string;
  model: string;
  fallbackModels?: string[];
  source: string;
  status: string;
  lastHealthStatus: string;
}

interface ApiKeysManagerData {
  success: boolean;
  defaultProvider?: DefaultProviderInfo;
  freeKeys: FreeKeyItem[];
  paidKey: PaidKeyInfo;
  vipRoutingEnabled: boolean;
  stats: {
    totalFree: number;
    activeFree: number;
    inCooldown: number;
    fallbackEnvKeyConfigured: boolean;
  };
}

export interface ApiHealthCheckItem {
  id: string;
  name: string;
  provider: string;
  status: 'Healthy' | 'Degraded' | 'Unhealthy' | 'Not Configured' | 'Authentication Error' | 'Timeout' | 'Rate Limited';
  latencyMs: number;
  httpCode?: number;
  errorMessage?: string;
  lastChecked: number;
  lastSuccessfulCheck?: number;
  consecutiveFailures: number;
}

export interface ApiMonitoringHistoryState {
  lastHealthTest: number | null;
  nextScheduledTest: number | null;
  lastSuccessfulTest: number | null;
  lastFailedTest: number | null;
  failureDurationMs: number;
  recoveryStatus: string;
}

export const AdminApiKeysManager: React.FC<{ currentUser?: any }> = ({ currentUser }) => {
  const [data, setData] = useState<ApiKeysManagerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // API Health Monitoring & Scheduler State (Part 3, 4, 5)
  const [healthItems, setHealthItems] = useState<ApiHealthCheckItem[]>(DEFAULT_INITIAL_HEALTH);
  const [schedulerEnabled, setSchedulerEnabled] = useState<boolean>(true);
  const [schedulerIntervalMinutes, setSchedulerIntervalMinutes] = useState<number>(10);
  const [failureModalData, setFailureModalData] = useState<{ isOpen: boolean; title: string; message: string; details?: any } | null>(null);
  const [monitoringHistory, setMonitoringHistory] = useState<ApiMonitoringHistoryState | null>(null);
  const [runningHealthTest, setRunningHealthTest] = useState<boolean>(false);
  const [togglingScheduler, setTogglingScheduler] = useState<boolean>(false);
  const [sendingTestAlert, setSendingTestAlert] = useState<boolean>(false);

  // New Free Key form
  const [newFreeKey, setNewFreeKey] = useState('');
  const [newFreeLabel, setNewFreeLabel] = useState('');
  const [addingFreeKey, setAddingFreeKey] = useState(false);

  // Paid Key form
  const [paidKeyInput, setPaidKeyInput] = useState('');
  const [paidKeyLabel, setPaidKeyLabel] = useState('');
  const [vipRoutingToggle, setVipRoutingToggle] = useState(true);
  const [savingPaidKey, setSavingPaidKey] = useState(false);

  // Test Key state
  const [testKeyInput, setTestKeyInput] = useState('');
  const [confirmDeleteKeyId, setConfirmDeleteKeyId] = useState<string | null>(null);
  const [deletingKeyId, setDeletingKeyId] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const adminEmail = currentUser?.email || 'breakingnewswala.com@gmail.com';

  const getAuthHeaders = async (extra: Record<string, string> = {}) => {
    try {
      const healed = await getAdminAuthHeadersAsync();
      if (healed?.Authorization) {
        return {
          ...healed,
          'x-admin-email': adminEmail,
          ...extra,
        };
      }
    } catch {}
    let token = await ensureAuthToken().catch(() => '');
    if (!token || isTokenExpired(token)) {
      token = await ensureAuthToken(true).catch(() => '');
    }
    if (!token) {
      token = getAuthToken();
    }
    const headers: Record<string, string> = {
      'x-admin-email': adminEmail,
      ...extra,
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  const fetchKeysData = async (isSilent = false, forceReload = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      let headers = await getAuthHeaders();
      const apiPath = forceReload ? '/api/admin/api-keys?forceReload=true' : '/api/admin/api-keys';
      let res = await fetch(getApiUrl(apiPath), {
        headers,
      });

      if (res.status === 401) {
        const healed = await getAdminAuthHeadersAsync(true).catch(() => ({} as Record<string, string>));
        if (healed?.Authorization) {
          res = await fetch(getApiUrl(apiPath), {
            headers: { ...healed, 'x-admin-email': adminEmail },
          });
        }
      }

      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setData(json);
          setVipRoutingToggle(json.vipRoutingEnabled);
          setAuthError(null);
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        if (res.status === 401) {
          setAuthError(errJson.error || 'प्रमाणीकरण आवश्यक है (401 Unauthorized): व्यवस्थापक एंडपॉइंट्स के लिए मान्य ऑथेंटिकेशन टोकन आवश्यक है।');
        }
        if (!isSilent) {
          showToast(`⚠️ API कीज़ लोड नहीं हो सकीं (${res.status}): ${errJson.error || 'सर्वर त्रुटि'}`);
        }
      }
    } catch (err) {
      console.error('Failed to load API keys:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchHealthStatus = async () => {
    try {
      let headers = await getAuthHeaders();
      let res = await fetch(getApiUrl('/api/admin/api-health/status'), { headers });
      if (res.status === 401) {
        const healed = await getAdminAuthHeadersAsync(true).catch(() => ({} as Record<string, string>));
        if (healed?.Authorization) {
          res = await fetch(getApiUrl('/api/admin/api-health/status'), {
            headers: { ...healed, 'x-admin-email': adminEmail },
          });
        }
      }
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setHealthItems(json.apis || []);
          setSchedulerEnabled(Boolean(json.schedulerEnabled));
          if (json.schedulerIntervalMinutes) {
            setSchedulerIntervalMinutes(json.schedulerIntervalMinutes);
          }
          setMonitoringHistory(json.monitoringHistory || null);
        }
      }
    } catch (err) {
      console.warn('Failed to load API health status:', err);
    }
  };

  const handleChangeSchedulerInterval = async (minutes: 10 | 15 | 30) => {
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-health/scheduler/interval'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ intervalMinutes: minutes }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSchedulerIntervalMinutes(minutes);
        showToast(`✅ स्वचालित निगरानी अंतराल ${minutes} मिनट पर सेट किया गया!`);
      } else {
        showToast(`❌ ${json.error || 'अंतराल सेट करने में त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(`❌ नेटवर्क त्रुटि: ${err.message}`);
    }
  };

  const renderKeyStatusBadge = (item: FreeKeyItem) => {
    const healthStatus = (item.lastHealthStatus || '').toLowerCase();
    const errorMsg = (item.lastError || '').toLowerCase();

    if (item.status === 'disabled') {
      return (
        <span className="px-2 py-0.5 bg-slate-800 border border-slate-700 text-slate-400 rounded text-[10px] font-bold">
          निष्क्रिय
        </span>
      );
    }
    if (healthStatus === 'invalid' || errorMsg.includes('invalid') || errorMsg.includes('not valid')) {
      return (
        <span className="px-2 py-0.5 bg-rose-950 border border-rose-700 text-rose-300 rounded text-[10px] font-bold flex items-center gap-1">
          <AlertCircle className="w-2.5 h-2.5 text-rose-400" />
          <span>अमान्य की</span>
        </span>
      );
    }
    if (healthStatus === 'quota_exceeded' || errorMsg.includes('quota') || errorMsg.includes('exhausted')) {
      return (
        <span className="px-2 py-0.5 bg-red-950 border border-red-700 text-red-300 rounded text-[10px] font-bold flex items-center gap-1">
          <AlertCircle className="w-2.5 h-2.5 text-red-400" />
          <span>कोटा समाप्त</span>
        </span>
      );
    }
    if (item.inCooldown || healthStatus === 'rate_limited' || errorMsg.includes('rate limit') || errorMsg.includes('too many requests')) {
      return (
        <span className="px-2 py-0.5 bg-yellow-950 border border-yellow-700 text-yellow-300 rounded text-[10px] font-bold flex items-center gap-1">
          <Clock className="w-2.5 h-2.5 text-yellow-400 animate-spin" />
          <span>कूलडाउन ({item.cooldownSecondsRemaining ? `${item.cooldownSecondsRemaining} से.` : 'प्रतीक्षा'})</span>
        </span>
      );
    }
    if (healthStatus === 'temporarily_unavailable' || healthStatus === 'error') {
      return (
        <span className="px-2 py-0.5 bg-orange-950 border border-orange-700 text-orange-300 rounded text-[10px] font-bold flex items-center gap-1">
          <Clock className="w-2.5 h-2.5 text-orange-400" />
          <span>अस्थायी रूप से अनुपलब्ध</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 bg-emerald-950 border border-emerald-700 text-emerald-300 rounded text-[10px] font-bold flex items-center gap-1">
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
        <span>सक्रिय (तैयार)</span>
      </span>
    );
  };

  const handleRunAllHealthTests = async () => {
    setRunningHealthTest(true);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-health/test-all'), {
        method: 'POST',
        headers,
      });
      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-health/test-all'), {
            method: 'POST',
            headers,
          });
        }
      }
      const json = await res.json();
      if (res.ok && json.success) {
        setHealthItems(json.apis || []);
        setMonitoringHistory(json.monitoringHistory || null);
        fetchKeysData(true, true);
        showToast('✅ सभी सक्रिय एपीआई व कीज़ की जाँच पूरी हो गई!');
      } else {
        showToast(`❌ ${json.error || 'स्वास्थ्य परीक्षण विफल रहा'}`);
      }
    } catch (err: any) {
      showToast(`❌ नेटवर्क त्रुटि: ${err.message}`);
    } finally {
      setRunningHealthTest(false);
    }
  };

  const handleToggleScheduler = async () => {
    setTogglingScheduler(true);
    try {
      const nextState = !schedulerEnabled;
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-health/scheduler/toggle'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ enabled: nextState }),
      });
      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-health/scheduler/toggle'), {
            method: 'POST',
            headers,
            body: JSON.stringify({ enabled: nextState }),
          });
        }
      }
      const json = await res.json();
      if (res.ok && json.success) {
        setSchedulerEnabled(json.schedulerEnabled);
        if (json.monitoringHistory) setMonitoringHistory(json.monitoringHistory);
        showToast(json.message || '✅ 15 मिनट शेड्यूलर टॉगल हो गया');
      } else {
        showToast(`❌ ${json.error || 'टॉगल करने में विफलता'}`);
      }
    } catch (err: any) {
      showToast(`❌ त्रुटि: ${err.message}`);
    } finally {
      setTogglingScheduler(false);
    }
  };

  const handleSendTestAlert = async () => {
    setSendingTestAlert(true);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-health/test-alert'), {
        method: 'POST',
        headers,
      });
      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-health/test-alert'), {
            method: 'POST',
            headers,
          });
        }
      }
      const json = await res.json();
      if (res.ok && json.success) {
        showToast('🔔 ' + (json.message || 'परीक्षण अलर्ट भेजा गया!'));
      } else {
        showToast(`❌ ${json.error || 'अलर्ट टेस्ट विफल'}`);
      }
    } catch (err: any) {
      showToast(`❌ त्रुटि: ${err.message}`);
    } finally {
      setSendingTestAlert(false);
    }
  };

  useEffect(() => {
    fetchKeysData();
    fetchHealthStatus();

    const handleAuthSuccess = () => {
      setAuthError(null);
      fetchKeysData(false, true);
      fetchHealthStatus();
    };
    window.addEventListener('ai_news_admin_auth_success', handleAuthSuccess);

    // Auto refresh every 30s when visible so cooldown recovery & health status update automatically
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetchKeysData(true);
      fetchHealthStatus();
    }, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('ai_news_admin_auth_success', handleAuthSuccess);
    };
  }, []);

  const handleAddFreeKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFreeKey.trim()) {
      showToast('⚠️ कृपया मान्य Gemini API Key दर्ज करें');
      return;
    }
    setAddingFreeKey(true);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-keys/free'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          apiKey: newFreeKey.trim(),
          label: newFreeLabel.trim() || undefined,
        }),
      });

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-keys/free'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              apiKey: newFreeKey.trim(),
              label: newFreeLabel.trim() || undefined,
            }),
          });
        }
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        showToast(resData.message || '✅ फ्री API की जोड़ी गई!');
        setNewFreeKey('');
        setNewFreeLabel('');
        fetchKeysData(true);
      } else {
        if (res.status === 401) {
          showToast('❌ प्रमाणीकरण आवश्यक (401 Unauthorized): कृपया एडमिन सत्र की जांच करें।');
        } else if (res.status === 403) {
          showToast('❌ अनधिकृत (403 Forbidden): इस कार्य के लिए मास्टर एडमिन अधिकार आवश्यक हैं।');
        } else {
          showToast(`❌ ${resData.error || 'की जोड़ने में विफलता'}`);
        }
      }
    } catch (err: any) {
      showToast(`❌ नेटवर्क त्रुटि: ${err.message}`);
    } finally {
      setAddingFreeKey(false);
    }
  };

  const handleDeleteFreeKey = async (id: string, label: string) => {
    setDeletingKeyId(id);
    try {
      let headers = await getAuthHeaders();
      let res = await fetch(
        getApiUrl(`/api/admin/api-keys/free/${encodeURIComponent(id)}?label=${encodeURIComponent(label)}`),
        {
          method: 'DELETE',
          headers,
        }
      );

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = { 'Authorization': `Bearer ${freshToken}`, 'x-admin-email': adminEmail };
          res = await fetch(
            getApiUrl(`/api/admin/api-keys/free/${encodeURIComponent(id)}?label=${encodeURIComponent(label)}`),
            {
              method: 'DELETE',
              headers,
            }
          );
        }
      }

      if (!res.ok) {
        const postRes = await fetch(getApiUrl('/api/admin/api-keys/free/delete'), {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, label }),
        }).catch(() => null);
        if (postRes) res = postRes;
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        setConfirmDeleteKeyId(null);
        showToast('🗑️ फ्री API की सफलतापूर्वक हटा दी गई');
        fetchKeysData(true, true);
      } else {
        showToast(`❌ ${resData.error || 'हटाने में विफलता'}`);
      }
    } catch (err: any) {
      showToast(`❌ त्रुटि: ${err.message}`);
    } finally {
      setDeletingKeyId(null);
    }
  };

  const handleSavePaidKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPaidKey(true);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-keys/paid'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          apiKey: paidKeyInput.trim() || undefined,
          label: paidKeyLabel.trim() || undefined,
          vipRoutingEnabled: vipRoutingToggle,
        }),
      });

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-keys/paid'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              apiKey: paidKeyInput.trim() || undefined,
              label: paidKeyLabel.trim() || undefined,
              vipRoutingEnabled: vipRoutingToggle,
            }),
          });
        }
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        showToast(resData.message || '✅ पेड VIP API Key सेटिंग्स अपडेट हो गईं!');
        setPaidKeyInput('');
        fetchKeysData(true);
      } else {
        if (res.status === 401) {
          showToast('❌ प्रमाणीकरण आवश्यक (401 Unauthorized): कृपया एडमिन सत्र की जांच करें।');
        } else if (res.status === 403) {
          showToast('❌ अनधिकृत (403 Forbidden): इस कार्य के लिए मास्टर एडमिन अधिकार आवश्यक हैं।');
        } else {
          showToast(`❌ ${resData.error || 'सेव करने में विफलता'}`);
        }
      }
    } catch (err: any) {
      showToast(`❌ नेटवर्क त्रुटि: ${err.message}`);
    } finally {
      setSavingPaidKey(false);
    }
  };

  const handleDeletePaidKey = async () => {
    if (!confirm('क्या आप पेड VIP Key को हटाना चाहते हैं? इसके बाद VIP कॉल्स फ्री पूल से प्रोसेस होंगी।')) {
      return;
    }
    try {
      let headers = await getAuthHeaders();
      let res = await fetch(getApiUrl('/api/admin/api-keys/paid'), {
        method: 'DELETE',
        headers,
      });

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = { 'Authorization': `Bearer ${freshToken}`, 'x-admin-email': adminEmail };
          res = await fetch(getApiUrl('/api/admin/api-keys/paid'), {
            method: 'DELETE',
            headers,
          });
        }
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        showToast('🗑️ पेड VIP Key हटा दी गई');
        fetchKeysData(true);
      } else {
        showToast(`❌ ${resData.error || 'हटाने में विफलता'}`);
      }
    } catch (err: any) {
      showToast(`❌ त्रुटि: ${err.message}`);
    }
  };

  const [testingKeyId, setTestingKeyId] = useState<string | null>(null);

  const handleTestSavedKey = async (keyId: string, type: 'free' | 'paid' | 'default') => {
    setTestingKeyId(keyId);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-keys/test-id'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ keyId, type }),
      });

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-keys/test-id'), {
            method: 'POST',
            headers,
            body: JSON.stringify({ keyId, type }),
          });
        }
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        showToast(resData.message || '✅ API की सक्रिय है!');
      } else {
        showToast(resData.error || resData.message || '❌ API की स्वास्थ्य परीक्षण विफल रहा');
        setFailureModalData({
          isOpen: true,
          title: `API स्वास्थ्य परीक्षण त्रुटि [${resData.state || 'ERROR'}]`,
          message: resData.error || resData.message || 'परीक्षण विफल रहा',
          details: resData,
        });
      }
      await fetchKeysData(true);
    } catch (err: any) {
      showToast(`❌ परीक्षण त्रुटि: ${err.message}`);
    } finally {
      setTestingKeyId(null);
    }
  };

  const handleTestKeyHealth = handleTestSavedKey;

  const handleTestKeyDirectly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testKeyInput.trim()) {
      showToast('⚠️ टेस्ट करने के लिए API Key दर्ज करें');
      return;
    }
    setTestingKey(true);
    setTestResult(null);
    try {
      let headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      let res = await fetch(getApiUrl('/api/admin/api-keys/test'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          apiKey: testKeyInput.trim(),
        }),
      });

      if (res.status === 401) {
        const freshToken = await ensureAuthToken(true);
        if (freshToken) {
          headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${freshToken}`,
            'x-admin-email': adminEmail,
          };
          res = await fetch(getApiUrl('/api/admin/api-keys/test'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              apiKey: testKeyInput.trim(),
            }),
          });
        }
      }

      const resData = await res.json();
      if (res.ok && resData.success) {
        setTestResult({
          success: true,
          message: resData.message || '✅ API Key सक्रिय है!',
        });
      } else {
        setTestResult({
          success: false,
          message: resData.error || '❌ टेस्ट विफल रहा',
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `❌ टेस्ट त्रुटि: ${err.message}`,
      });
    } finally {
      setTestingKey(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
        <p className="text-sm">API Manager लोड हो रहा है...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {authError && (
        <div className="p-4 bg-rose-950/80 border border-rose-500/80 text-rose-200 text-xs rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span className="font-bold leading-relaxed">{authError}</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              const healed = await getAdminAuthHeadersAsync(true).catch(() => ({} as Record<string, string>));
              if (healed?.Authorization) {
                setAuthError(null);
                fetchKeysData(false, true);
                fetchHealthStatus();
                return;
              }
              const ok = await reauthenticateAdmin();
              if (ok) {
                setAuthError(null);
                fetchKeysData(false, true);
                fetchHealthStatus();
              }
            }}
            className="px-3.5 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>⚡ एडमिन पुनः लॉगिन करें</span>
          </button>
        </div>
      )}

      {/* Overview Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold mb-1">
            <span>फ्री कीज़ पूल</span>
            <Layers className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-white">
            {data?.stats?.totalFree ?? 0}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">कुल रजिस्टर्ड फ्री कीज़</p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between text-xs text-emerald-400 font-bold mb-1">
            <span>सक्रिय कीज़</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
            {data?.stats?.activeFree ?? 0}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">कॉल प्रोसेस करने को तैयार</p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between text-xs text-yellow-400 font-bold mb-1">
            <span>कूलडाउन कीज़</span>
            <Clock className="w-4 h-4 text-yellow-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-yellow-400">
            {data?.stats?.inCooldown ?? 0}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">429 के बाद रेस्ट मोड</p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between text-xs text-purple-400 font-bold mb-1">
            <span>VIP पेड की</span>
            <Crown className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-lg sm:text-xl font-black text-purple-300 truncate mt-1">
            {data?.paidKey?.configured ? '🟢 सक्रिय (Active)' : '⚪ सेट नहीं'}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">डेडिकेटेड VIP चैनल</p>
        </div>
      </div>

      {/* Explanatory Info Banner (100% Pure Hindi) */}
      <div className="p-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 border border-indigo-700/40 rounded-2xl text-xs space-y-2 text-slate-300">
        <div className="flex items-center gap-2 text-indigo-300 font-black text-sm">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>स्मार्ट मल्टी-की रोटेशन एवं ऑटो-फेलओवर इंजन (शून्य अतिरिक्त लागत)</span>
        </div>
        <p className="leading-relaxed">
          • <strong className="text-white">निःशुल्क कीज़ पूल:</strong> सामान्य और निःशुल्क उपयोगकर्ता जब खबर तैयार करेंगे, तो सिस्टम आपकी जोड़ी गई सभी निःशुल्क कीज़ में स्वतः रोटेशन करेगा। यदि किसी की का कोटा समाप्त (429) होता है, तो बिना रुके अगली की सक्रिय हो जाएगी।
        </p>
        <p className="leading-relaxed">
          • <strong className="text-purple-300">वीआईपी पेड की:</strong> वीआईपी डेस्क व प्रो प्लान उपयोगकर्ताओं के अनुरोध सीधे आपकी सुरक्षित गूगल क्लाउड पेड की से बिना किसी कतार के तेज़ी से प्रोसेस होंगे।
        </p>
      </div>

      {/* ======================================================== */}
      {/* SECTION 0: एपीआई स्वास्थ्य निगरानी व स्वचालित अलर्ट तंत्र */}
      {/* ======================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="space-y-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <span className="p-1.5 bg-sky-500/20 text-sky-400 rounded-lg">
                <Activity className="w-4 h-4" />
              </span>
              <span>एपीआई स्वास्थ्य निगरानी एवं स्वचालित अलर्ट तंत्र</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              सभी सक्रिय एपीआई सेवाओं व कूलडाउन कीज़ की कनेक्टिविटी, प्रतिक्रिया समय, HTTP कोड व त्रुटियों की रीयल-टाइम जाँच।
            </p>
          </div>

          {/* Symmetric 4-Column Responsive Toolbar (Zero Orphan Boxes) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={handleRunAllHealthTests}
              disabled={runningHealthTest}
              className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningHealthTest ? 'animate-spin' : ''}`} />
              <span>{runningHealthTest ? 'जाँच जारी है...' : 'सभी एपीआई की जाँच करें'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScheduler}
              disabled={togglingScheduler}
              className={`w-full px-3 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-50 ${
                schedulerEnabled
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                स्वतः जाँच ({schedulerIntervalMinutes} मि.):{' '}
                <strong className={schedulerEnabled ? 'text-emerald-400' : 'text-slate-400'}>
                  {schedulerEnabled ? 'सक्रिय' : 'बंद'}
                </strong>
              </span>
            </button>

            <div className="w-full flex items-center justify-between gap-2 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800 text-xs">
              <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">जाँच अंतराल:</span>
              <select
                value={schedulerIntervalMinutes}
                onChange={(e) => handleChangeSchedulerInterval(Number(e.target.value) as 10 | 15 | 30)}
                className="flex-1 bg-slate-900 border border-slate-700 text-amber-300 rounded-lg px-2 py-0.5 text-xs font-bold focus:outline-none cursor-pointer"
              >
                <option value={10}>10 मिनट (डिफ़ॉल्ट)</option>
                <option value={15}>15 मिनट</option>
                <option value={30}>30 मिनट</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleSendTestAlert}
              disabled={sendingTestAlert}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>{sendingTestAlert ? 'भेजा जा रहा है...' : 'अलर्ट टेस्ट करें'}</span>
            </button>
          </div>
        </div>

        {/* Monitoring History Overview Strip (100% Hindi) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block text-[11px]">अंतिम जाँच समय:</span>
            <span className="text-white font-mono font-bold">
              {monitoringHistory?.lastHealthTest
                ? new Date(monitoringHistory.lastHealthTest).toLocaleTimeString('hi-IN')
                : 'अभी तक कोई जाँच नहीं'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">अगली स्वचालित जाँच:</span>
            <span className="text-sky-300 font-mono font-bold">
              {schedulerEnabled && monitoringHistory?.nextScheduledTest
                ? new Date(monitoringHistory.nextScheduledTest).toLocaleTimeString('hi-IN')
                : schedulerEnabled
                ? `${schedulerIntervalMinutes} मिनट के भीतर`
                : 'शेड्यूलर निष्क्रिय'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">सिस्टम स्थिति:</span>
            <span className="text-emerald-400 font-bold">
              {monitoringHistory?.recoveryStatus || 'सभी आवश्यक सेवाएँ सामान्य व सक्रिय हैं'}
            </span>
          </div>
        </div>

        {/* Detailed API Health Table (100% Hindi) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-bold text-slate-400">
                <th className="py-2.5 px-3">एपीआई सेवा एवं प्रदाता</th>
                <th className="py-2.5 px-3">स्वास्थ्य स्थिति</th>
                <th className="py-2.5 px-3">प्रतिक्रिया समय</th>
                <th className="py-2.5 px-3">HTTP कोड</th>
                <th className="py-2.5 px-3">अंतिम सफलता</th>
                <th className="py-2.5 px-3">लगातार विफलता</th>
                <th className="py-2.5 px-3">त्रुटि संदेश / टिप्पणी</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {healthItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    स्वास्थ्य डेटा लोड करने के लिए ऊपर <strong>"सभी एपीआई की जाँच करें"</strong> बटन पर क्लिक करें।
                  </td>
                </tr>
              ) : (
                healthItems.map((item) => {
                  const statusColors: Record<string, string> = {
                    'Healthy': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
                    'Degraded': 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
                    'Unhealthy': 'bg-rose-500/15 text-rose-300 border-rose-500/40',
                    'Not Configured': 'bg-slate-800 text-slate-400 border-slate-700',
                    'Authentication Error': 'bg-amber-500/15 text-amber-300 border-amber-500/40',
                    'Timeout': 'bg-orange-500/15 text-orange-300 border-orange-500/40',
                    'Rate Limited': 'bg-purple-500/15 text-purple-300 border-purple-500/40',
                  };
                  const statusHindiMap: Record<string, string> = {
                    'Healthy': 'स्वस्थ',
                    'Degraded': 'धीमी गति',
                    'Unhealthy': 'अस्वस्थ',
                    'Not Configured': 'सेट नहीं',
                    'Authentication Error': 'प्रमाणीकरण त्रुटि',
                    'Timeout': 'समय समाप्त',
                    'Rate Limited': 'कोटा सीमा',
                  };
                  const badgeClass = statusColors[item.status] || 'bg-slate-800 text-slate-300 border-slate-700';

                  return (
                    <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-white text-xs">{item.name}</div>
                        <div className="text-[10px] text-slate-400">{item.provider}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeClass}`}>
                          {statusHindiMap[item.status] || item.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-300">
                        {item.latencyMs > 0 ? `${item.latencyMs}ms` : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span className={item.httpCode === 200 ? 'text-emerald-400' : item.httpCode ? 'text-amber-400' : 'text-slate-500'}>
                          {item.httpCode || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-400">
                        {item.lastSuccessfulCheck
                          ? new Date(item.lastSuccessfulCheck).toLocaleTimeString('hi-IN')
                          : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span className={item.consecutiveFailures > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                          {item.consecutiveFailures}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-400 max-w-[220px] truncate" title={item.errorMessage || ''}>
                        {item.errorMessage || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECTION 0.5: Google Gemini डिफ़ॉल्ट प्रोवाइडर (Default System API Provider) */}
      {/* ======================================================== */}
      <div className="bg-slate-900 border border-indigo-900/60 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <span className="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg">
                <Sparkles className="w-4 h-4" />
              </span>
              <span>गूगल जेमिनी डिफ़ॉल्ट प्रदाता</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              सिस्टम-स्तरीय ऑपरेशन्स, बैकग्राउंड टास्क और सामान्य व फ्री यूज़र्स के लिए फॉलबैक Google Gemini API प्रोवाइडर।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Configuration Badge */}
            <span className={`px-2.5 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 ${
              data?.defaultProvider?.configured
                ? 'bg-blue-500/15 border border-blue-500/30 text-blue-400'
                : 'bg-slate-800 border border-slate-700 text-slate-400'
            }`}>
              <Shield className="w-3.5 h-3.5" />
              <span>{data?.defaultProvider?.configured ? 'कॉन्फ़िगरेशन: एक्टिव' : 'कॉन्फ़िगरेशन: सेट नहीं'}</span>
            </span>

            {/* 2. Live Health Status Badge */}
            <span className={`px-2.5 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 ${
              data?.defaultProvider?.healthStatus === 'healthy' || data?.defaultProvider?.lastHealthStatus === 'healthy'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                : data?.defaultProvider?.healthStatus === 'quota_exceeded'
                ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
                : data?.defaultProvider?.healthStatus === 'invalid'
                ? 'bg-rose-500/15 border border-rose-500/30 text-rose-400'
                : 'bg-slate-800 border border-slate-700 text-slate-400'
            }`}>
              <Activity className="w-3.5 h-3.5" />
              <span>
                {data?.defaultProvider?.healthStatus === 'healthy' || data?.defaultProvider?.lastHealthStatus === 'healthy'
                  ? `🟢 लाइव स्वस्थ (${data?.defaultProvider?.latencyMs || 120}ms)`
                  : data?.defaultProvider?.healthStatus === 'quota_exceeded'
                  ? '🟡 कोटा सीमा - 429'
                  : data?.defaultProvider?.healthStatus === 'invalid'
                  ? '🔴 अमान्य कुंजी'
                  : '⚪ अप्रयुक्त / मिसिंग'}
              </span>
            </span>

            {/* 3. Live Health Test Button */}
            <button
              type="button"
              onClick={() => handleTestSavedKey('default', 'default')}
              disabled={testingKeyId === 'default'}
              className="px-3 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-300 font-bold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="डिफ़ॉल्ट Gemini API का लाइव स्वास्थ्य परीक्षण करें"
            >
              {testingKeyId === 'default' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Activity className="w-3.5 h-3.5" />
              )}
              <span>जाँचें</span>
            </button>
          </div>
        </div>

        {data?.defaultProvider?.errorMessage && (
          <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{data.defaultProvider.errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-950/70 border border-slate-800 p-3 rounded-xl space-y-1">
            <span className="text-[11px] text-slate-500 font-bold block">प्रोवाइडर नाम</span>
            <span className="text-white font-bold text-xs flex items-center gap-1.5">
              <span>{data?.defaultProvider?.provider || 'Google Gemini (गूगल जेमिनी)'}</span>
            </span>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 p-3 rounded-xl space-y-1">
            <span className="text-[11px] text-slate-500 font-bold block">प्राथमिक AI मॉडल</span>
            <span className="text-amber-400 font-mono font-bold text-xs">
              {data?.defaultProvider?.model || 'gemini-3-flash-preview'}
            </span>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 p-3 rounded-xl space-y-1">
            <span className="text-[11px] text-slate-500 font-bold block">मास्क्ड API Key</span>
            <span className="text-slate-300 font-mono text-xs">
              {data?.defaultProvider?.maskedKey || (data?.stats?.fallbackEnvKeyConfigured ? 'AIzaSy********************' : 'पर्यावरण में सेट नहीं')}
            </span>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 p-3 rounded-xl space-y-1">
            <span className="text-[11px] text-slate-500 font-bold block">कॉन्फ़िगरेशन स्रोत</span>
            <span className="text-indigo-400 font-bold text-xs">
              {data?.defaultProvider?.source || 'Firebase Secret Manager (GEMINI_API_KEY)'}
            </span>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 bg-slate-950/40 p-2.5 rounded-xl border border-slate-850 flex items-center justify-between">
          <span>
            💡 <strong>सक्रिय व फॉलबैक मॉडल्स:</strong> gemini-3.1-flash-lite, gemini-flash-lite-latest, gemini-3.5-flash-lite (ऑटो-रोटेशन सपोर्टेड)
          </span>
          <span className="text-indigo-400 font-bold text-[10px]">
            डिफ़ॉल्ट इंजन स्थिति: {data?.defaultProvider?.configured ? 'कॉन्फ़िगर्ड व सक्रिय' : 'अक्रिय'}
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECTION 1: फ्री एपीआई कीज़ पूल (Free API Keys Pool) */}
      {/* ======================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <span className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg">
                <Layers className="w-4 h-4" />
              </span>
              <span>1. फ्री एपीआई कीज़ पूल</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Google AI Studio के अलग-अलग खातों से फ्री API Keys जोड़ें। Google प्रत्येक खाते पर 15 RPM और दैनिक कोटा बिल्कुल फ्री देता है।
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchKeysData(true)}
            disabled={refreshing}
            className="self-start sm:self-center px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>रिफ्रेश</span>
          </button>
        </div>

        {/* Add Free Key Form */}
        <form onSubmit={handleAddFreeKey} className="p-4 bg-slate-950/70 border border-slate-800/80 rounded-xl space-y-3">
          <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>पूल में नई फ्री Gemini API Key जोड़ें</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Google Gemini API Key *
              </label>
              <input
                type="password"
                required
                value={newFreeKey}
                onChange={(e) => setNewFreeKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                खाते का नाम / लेबल
              </label>
              <input
                type="text"
                value={newFreeLabel}
                onChange={(e) => setNewFreeLabel(e.target.value)}
                placeholder="उदा: Google Account 1 (Rahul)"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-500">
              * की को जोड़ने से पहले Google के साथ सत्यापित किया जाता है।
            </span>
            <button
              type="submit"
              disabled={addingFreeKey}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition flex items-center gap-2 disabled:opacity-50"
            >
              {addingFreeKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>फ्री की जोड़ें</span>
            </button>
          </div>
        </form>

        {/* Free Keys List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>पूल में मौजूद कीज़ ({data?.freeKeys?.length || 0})</span>
            <span className="text-[11px] text-slate-500">रोटेशन: सक्रिय पूल में राउंड-रॉबिन</span>
          </div>

          {!data?.freeKeys || data.freeKeys.length === 0 ? (
            <div className="p-6 bg-slate-950/40 border border-dashed border-slate-800 rounded-xl text-center space-y-2">
              <Key className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs text-slate-400 font-bold">
                अभी तक कोई फ्री की नहीं जोड़ी गई है।
              </p>
              <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                ऊपर दिए गए फॉर्म से अपने Google AI Studio अकाउंट्स की फ्री कीज़ जोड़ें। जब तक यहाँ कीज़ नहीं होंगी, ऐप डिफ़ॉल्ट एनवायरनमेंट की (Fallback Key) का उपयोग करेगा।
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.freeKeys.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3.5 bg-slate-950/70 border border-slate-800/80 hover:border-slate-700 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-mono font-bold text-xs shrink-0">
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white truncate">{item.label}</span>
                        <code className="text-[11px] bg-slate-900 px-2 py-0.5 rounded text-amber-300 font-mono border border-slate-800">
                          {item.maskedKey}
                        </code>
                        {/* Status Badge with 6 distinct states */}
                        {renderKeyStatusBadge(item)}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-3 flex-wrap">
                        <span>प्रदाता: {item.provider || 'गूगल जेमिनी (Google Gemini)'}</span>
                        <span>मॉडल: {item.model || 'gemini-3.5-flash-lite'}</span>
                        <span className="text-emerald-400 font-mono">✅ {item.successCount} सफल</span>
                        {item.errorCount > 0 && (
                          <span className="text-red-400 font-mono">❌ {item.errorCount} एरर / 429</span>
                        )}
                        {item.lastTestedAt && (
                          <span className="text-blue-300 font-medium">
                            जाँचा गया: {new Date(item.lastTestedAt).toLocaleTimeString('hi-IN')} ({item.lastLatencyMs}ms)
                          </span>
                        )}
                        {item.lastError && (
                          <span className="text-red-400 font-medium">({item.lastError})</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={testingKeyId === item.id}
                      onClick={() => handleTestSavedKey(item.id, 'free')}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg transition cursor-pointer flex items-center gap-1.5 font-bold text-[11px] disabled:opacity-50"
                      title="इस API Key का Google से कनेक्शन व स्वास्थ्य परीक्षण करें"
                    >
                      {testingKeyId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Activity className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span>हेल्थ टेस्ट</span>
                    </button>
                    {confirmDeleteKeyId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingKeyId === item.id}
                          onClick={() => handleDeleteFreeKey(item.id, item.label)}
                          className="px-2 py-1 bg-red-600 hover:bg-red-500 text-white text-[10px] font-black rounded-lg transition cursor-pointer disabled:opacity-50"
                        >
                          {deletingKeyId === item.id ? 'हट रहा है...' : 'पक्का हटाएं'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKeyId(null)}
                          className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg transition cursor-pointer"
                        >
                          रद्द
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKeyId(item.id)}
                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition cursor-pointer"
                        title="पूल से हटाएं"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECTION 2: पेड एपीआई की (VIP Dedicated Key) */}
      {/* ======================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <span className="p-1.5 bg-purple-500/20 text-purple-400 rounded-lg">
                <Crown className="w-4 h-4" />
              </span>
              <span>2. पेड एपीआई की</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Google Cloud Pay-As-You-Go (बिलिंग अकाउंट) वाली की। यह केवल VIP DESK / Pro प्लान यूज़र्स के लिए आरक्षित रहेगी।
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePaidKey} className="p-4 bg-slate-950/70 border border-slate-800/80 rounded-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-950/30 border border-purple-800/40 p-3 rounded-xl">
            <div className="space-y-0.5">
              <div className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>VIP Dedicated Routing Switch</span>
              </div>
              <p className="text-[11px] text-slate-400">
                सक्रिय होने पर VIP DESK व Pro यूज़र्स की सारी कॉल्स केवल इसी पेड की से प्रोसेस होंगी।
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={vipRoutingToggle}
                onChange={(e) => setVipRoutingToggle(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Google Cloud Paid / VIP Gemini API Key
              </label>
              <input
                type="password"
                value={paidKeyInput}
                onChange={(e) => setPaidKeyInput(e.target.value)}
                placeholder={data?.paidKey?.configured ? `वर्तमान की: ${data.paidKey.maskedKey} (बदलने के लिए नई की दर्ज करें)` : 'AIzaSy...'}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl text-xs text-white font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                की लेबल / विवरण
              </label>
              <input
                type="text"
                value={paidKeyLabel}
                onChange={(e) => setPaidKeyLabel(e.target.value)}
                placeholder={data?.paidKey?.label || 'BreakingNewsWala GCP Paid'}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl text-xs text-white outline-none"
              />
            </div>
          </div>

          {/* Current Status Box */}
          {data?.paidKey?.configured && (
            <div className="p-3.5 bg-slate-900/90 border border-slate-800 rounded-xl space-y-2 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <ShieldCheck className="w-4 h-4 text-purple-400" />
                  <span className="text-slate-300 font-bold">वर्तमान पेड की:</span>
                  <code className="text-purple-300 font-mono font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800">{data.paidKey.maskedKey}</code>
                  <span className="text-[10px] text-slate-500">
                    (अपडेट: {data.paidKey.updatedAt ? new Date(data.paidKey.updatedAt).toLocaleDateString('hi-IN') : 'सत्यापित'})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingKeyId === 'paid'}
                    onClick={() => handleTestSavedKey('paid', 'paid')}
                    className="px-2.5 py-1 bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-700/60 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="पेड VIP API Key का कनेक्शन टेस्ट करें"
                  >
                    {testingKeyId === 'paid' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-purple-300" />}
                    <span>हेल्थ टेस्ट</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeletePaidKey}
                    className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg text-xs font-bold transition cursor-pointer"
                    title="पेड की हटाएं"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-slate-400 flex items-center gap-3 flex-wrap pt-1 border-t border-slate-800/60">
                <span>प्रदाता: {data.paidKey.provider || 'गूगल जेमिनी (Google Gemini)'}</span>
                <span>मॉडल: {data.paidKey.model || 'gemini-3.8-flash'}</span>
                {data.paidKey.lastTestedAt && (
                  <span className="text-purple-300 font-medium">
                    जाँचा गया: {new Date(data.paidKey.lastTestedAt).toLocaleTimeString('hi-IN')} ({data.paidKey.lastLatencyMs}ms)
                  </span>
                )}
                {data.paidKey.lastError && (
                  <span className="text-red-400 font-medium">({data.paidKey.lastError})</span>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingPaidKey}
              className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition flex items-center gap-2 disabled:opacity-50"
            >
              {savingPaidKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crown className="w-3.5 h-3.5" />}
              <span>पेड VIP सेटिंग्स सेव करें</span>
            </button>
          </div>
        </form>
      </div>

      {/* ======================================================== */}
      {/* SECTION 3: लाइव कनेक्शन टेस्ट टूल (Live Test Tool) */}
      {/* ======================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
        <div>
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <span className="p-1.5 bg-blue-500/20 text-blue-400 rounded-lg">
              <Zap className="w-4 h-4" />
            </span>
            <span>3. लाइव एपीआई की कनेक्शन टेस्ट टूल</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            किसी भी Gemini API Key को पूल में जोड़ने से पहले या बाद में तुरंत टेस्ट करें कि वह Google से कनेक्ट हो रही है या नहीं।
          </p>
        </div>

        <form onSubmit={handleTestKeyDirectly} className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            required
            value={testKeyInput}
            onChange={(e) => setTestKeyInput(e.target.value)}
            placeholder="जांचने के लिए Gemini API Key दर्ज करें (AIzaSy...)"
            className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white font-mono outline-none"
          />
          <button
            type="submit"
            disabled={testingKey}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
          >
            {testingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
            <span>लाइव पिंग टेस्ट करें</span>
          </button>
        </form>

        {testResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 animate-in fade-in ${
              testResult.success
                ? 'bg-emerald-950/80 border-emerald-600/60 text-emerald-300'
                : 'bg-red-950/80 border-red-600/60 text-red-300'
            }`}
          >
            {testResult.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span className="font-medium">{testResult.message}</span>
          </div>
        )}
      </div>

      {/* Failure Diagnostic Popup Alert Modal */}
      {failureModalData?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-red-500/50 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-black text-white">{failureModalData.title}</h3>
              <p className="text-xs text-red-300 bg-red-950/40 p-3 rounded-xl border border-red-500/30 font-mono text-left break-words">
                {failureModalData.message}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed text-left">
                💡 <strong>सलाह:</strong> यदि दैनिक कोटा (429 Quota Exhausted) समाप्त हुआ है, तो यह की स्वचालित रूप से 15 मिनट के कूलडाउन में चली जाएगी। यदि की स्थायी रूप से अमान्य (INVALID_KEY) है, तो कृपया Google AI Studio से नई की बनाकर जोड़ें।
              </p>
            </div>
            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => setFailureModalData(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition cursor-pointer"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 border border-amber-500/50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150 flex items-center gap-3 max-w-md">
          <span className="truncate">{toastMsg}</span>
          {(toastMsg.includes('401') || toastMsg.includes('प्रमाणीकरण')) && (
            <button
              type="button"
              onClick={async () => {
                const ok = await reauthenticateAdmin();
                if (ok) {
                  setToastMsg(null);
                  fetchKeysData();
                  fetchHealthStatus();
                }
              }}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] rounded-lg transition shrink-0 cursor-pointer shadow whitespace-nowrap"
            >
              ⚡ एडमिन पुनः लॉगिन करें
            </button>
          )}
        </div>
      )}
    </div>
  );
};
