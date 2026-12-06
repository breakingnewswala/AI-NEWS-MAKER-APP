import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  UserPlus,
  Trash2,
  Copy,
  Check,
  QrCode,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { getApiUrl } from '../lib/apiConfig';
import { ensureAuthToken, getAuthToken, isTokenExpired } from '../lib/authService';

interface TeamAdminEntry {
  email: string;
  name: string;
  role: 'admin';
  enabled: boolean;
  addedBy: string;
  addedAt: number;
}

interface TrackedAccount {
  email: string;
  totpEnabled: boolean;
  hasPassword: boolean;
}

export const AdminSecurityAndTeamManager: React.FC<{ currentUser?: any }> = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [callerEmail, setCallerEmail] = useState('');
  const [isMaster, setIsMaster] = useState(false);
  const [callerTotpEnabled, setCallerTotpEnabled] = useState(false);
  const [callerHasPassword, setCallerHasPassword] = useState(false);
  const [teamAdmins, setTeamAdmins] = useState<TeamAdminEntry[]>([]);
  const [trackedAccounts, setTrackedAccounts] = useState<TrackedAccount[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // TOTP Setup state
  const [totpSetupData, setTotpSetupData] = useState<{ secret: string; otpauthUri: string; email: string } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Password Setup state
  const [pwTargetEmail, setPwTargetEmail] = useState('admin.ainewsmaker@gmail.com');
  const [pwNewValue, setPwNewValue] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // Team Admin Add state
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [teamBusy, setTeamBusy] = useState(false);

  const adminEmail = (currentUser?.email || 'breakingnewswala.com@gmail.com').toLowerCase().trim();

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const getHeaders = async (extra: Record<string, string> = {}) => {
    let token = await ensureAuthToken().catch(() => '');
    if (!token || isTokenExpired(token)) {
      token = await ensureAuthToken(true).catch(() => '');
    }
    if (!token) token = getAuthToken();
    return {
      'x-admin-email': adminEmail,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  };

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const headers = await getHeaders();
      const res = await fetch(getApiUrl('/api/admin/security/status'), { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setCallerEmail(data.callerEmail || adminEmail);
          setIsMaster(Boolean(data.isMaster));
          setCallerTotpEnabled(Boolean(data.callerTotpEnabled));
          setCallerHasPassword(Boolean(data.callerHasPassword));
          setTeamAdmins(Array.isArray(data.teamAdmins) ? data.teamAdmins : []);
          setTrackedAccounts(Array.isArray(data.trackedAccounts) ? data.trackedAccounts : []);
          if (!data.isMaster && data.callerEmail) {
            setPwTargetEmail(data.callerEmail);
          }
        }
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
  }, [adminEmail]);

  const handleStartTotpSetup = async (targetEmail?: string) => {
    setTotpBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/security/totp/setup'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetEmail: targetEmail || callerEmail || adminEmail }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTotpSetupData({ secret: data.secret, otpauthUri: data.otpauthUri, email: data.email });
        setTotpVerifyCode('');
      } else {
        showToast(`❌ ${data.error || 'QR कोड जनरेट करने में त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(`❌ ${err.message}`);
    } finally {
      setTotpBusy(false);
    }
  };

  const handleVerifyEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpSetupData || totpVerifyCode.trim().length !== 6) return;
    setTotpBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/security/totp/verify-enable'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetEmail: totpSetupData.email, code: totpVerifyCode.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || '✅ Google Authenticator सक्रिय हो गया!');
        setTotpSetupData(null);
        setTotpVerifyCode('');
        fetchStatus();
      } else {
        showToast(`❌ ${data.error || 'कोड सत्यापन विफल'}`);
      }
    } catch (err: any) {
      showToast(`❌ ${err.message}`);
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (targetEmail?: string) => {
    setTotpBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/security/totp/disable'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetEmail: targetEmail || callerEmail || adminEmail }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('🔓 Google Authenticator (2FA) बंद कर दिया गया');
        fetchStatus();
      } else {
        showToast(`❌ ${data.error || '2FA बंद करने में त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(`❌ ${err.message}`);
    } finally {
      setTotpBusy(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTargetEmail.trim() || pwNewValue.trim().length < 6) {
      showToast('❌ कृपया वैध ईमेल और कम से कम 6 अक्षरों का पासवर्ड दर्ज करें।');
      return;
    }
    setPwBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/security/password'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          targetEmail: pwTargetEmail.trim().toLowerCase(),
          newPassword: pwNewValue.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || '✅ पासवर्ड सेव हो गया!');
        setPwNewValue('');
        fetchStatus();
      } else {
        showToast(`❌ ${data.error || 'पासवर्ड सेव करने में त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(`❌ ${err.message}`);
    } finally {
      setPwBusy(false);
    }
  };

  const handleAddTeamAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim() || !newAdminEmail.includes('@')) {
      showToast('❌ कृपया वैध टीम ईमेल दर्ज करें।');
      return;
    }
    setTeamBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/team-admins'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newAdminName.trim() || 'Team Support Admin',
          email: newAdminEmail.trim().toLowerCase(),
          password: newAdminPassword.trim() || undefined,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || '✅ टीम सपोर्ट एडमिन जोड़ा गया!');
        setNewAdminName('');
        setNewAdminEmail('');
        setNewAdminPassword('');
        fetchStatus();
      } else {
        showToast(`❌ ${data.error || 'टीम एडमिन जोड़ने में त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(`❌ ${err.message}`);
    } finally {
      setTeamBusy(false);
    }
  };

  const handleToggleTeamAdmin = async (entry: TeamAdminEntry) => {
    setTeamBusy(true);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(getApiUrl('/api/admin/team-admins'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: entry.name,
          email: entry.email,
          enabled: !entry.enabled,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(!entry.enabled ? `✅ ${entry.email} सक्रिय किया गया` : `⏸️ ${entry.email} निष्क्रिय किया गया`);
        fetchStatus();
      }
    } catch {}
    setTeamBusy(false);
  };

  const handleDeleteTeamAdmin = async (email: string) => {
    setTeamBusy(true);
    try {
      const headers = await getHeaders();
      const res = await fetch(getApiUrl(`/api/admin/team-admins/${encodeURIComponent(email)}`), {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`🗑️ ${email} टीम एडमिन से हटाया गया`);
        fetchStatus();
      }
    } catch {}
    setTeamBusy(false);
  };

  if (loading) {
    return (
      <div className="p-6 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
        <span>सुरक्षा व टीम सेटिंग्स लोड हो रही हैं...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="p-3 rounded-xl bg-slate-800 border border-amber-400/60 text-white text-xs font-bold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* 1. Google Authenticator (TOTP 2FA) Setup */}
      <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black text-white">1. Google Authenticator (2FA OTP सुरक्षा)</h4>
              <p className="text-[11px] text-slate-400">
                लॉगिन (Google या पासवर्ड) के बाद Google Authenticator का 6-अंकों का OTP अनिवार्य करें।
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                callerTotpEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {callerTotpEnabled ? '✓ 2FA सक्रिय' : '2FA निष्क्रिय'}
            </span>
            {callerTotpEnabled ? (
              <button
                type="button"
                disabled={totpBusy}
                onClick={() => handleDisableTotp()}
                className="px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 text-xs font-bold cursor-pointer transition"
              >
                2FA बंद करें
              </button>
            ) : (
              <button
                type="button"
                disabled={totpBusy}
                onClick={() => handleStartTotpSetup()}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer transition"
              >
                {totpBusy ? 'लोड हो रहा है...' : '🔗 Google Authenticator कनेक्ट करें'}
              </button>
            )}
          </div>
        </div>

        {totpSetupData && (
          <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="p-2 bg-white rounded-xl shrink-0">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(totpSetupData.otpauthUri)}`}
                  alt="Google Authenticator QR"
                  className="w-36 h-36"
                />
              </div>
              <div className="flex-1 space-y-2 text-xs">
                <p className="font-bold text-emerald-300">
                  अकाउंट: <span className="text-white">{totpSetupData.email}</span>
                </p>
                <p className="text-slate-300">
                  1) अपने फोन में <strong>Google Authenticator</strong> ऐप खोलें और ऊपर दिया QR कोड स्कैन करें (या नीचे दी Key मैन्युअल डालें):
                </p>
                <div className="flex items-center gap-2 bg-slate-900 px-3 py-2 rounded-lg border border-slate-800">
                  <code className="text-amber-300 font-mono text-xs break-all flex-1">{totpSetupData.secret}</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(totpSetupData.secret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 2000);
                    }}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                    title="कॉपी करें"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <form onSubmit={handleVerifyEnableTotp} className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={6}
                    value={totpVerifyCode}
                    onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-अंकों का OTP डालें"
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-sm tracking-widest w-44"
                  />
                  <button
                    type="submit"
                    disabled={totpBusy || totpVerifyCode.length !== 6}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
                  >
                    ✓ सत्यापित कर सक्रिय करें
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Email + Password Login Setup */}
      <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-500/40 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-black text-white">
              2. ईमेल + पासवर्ड लॉगिन सेटअप (admin.ainewsmaker@gmail.com व एडमिन पासवर्ड)
            </h4>
            <p className="text-[11px] text-slate-400">
              Google लॉगिन के साथ-साथ सीधे ईमेल और पासवर्ड से लॉगिन करने के लिए पासवर्ड बनाएं या बदलें।
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {isMaster ? (
            <select
              value={pwTargetEmail}
              onChange={(e) => setPwTargetEmail(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white cursor-pointer"
            >
              <option value="admin.ainewsmaker@gmail.com">admin.ainewsmaker@gmail.com (Admin)</option>
              <option value="breakingnewswala.com@gmail.com">breakingnewswala.com@gmail.com (Master)</option>
              {teamAdmins.map((t) => (
                <option key={t.email} value={t.email}>
                  {t.email} (Team Admin)
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              readOnly
              value={callerEmail || adminEmail}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400"
            />
          )}
          <input
            type="password"
            value={pwNewValue}
            onChange={(e) => setPwNewValue(e.target.value)}
            placeholder="नया पासवर्ड दर्ज करें (न्यूनतम 6 अक्षर)"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <button
            type="submit"
            disabled={pwBusy || pwNewValue.trim().length < 6}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
          >
            {pwBusy ? 'सेव हो रहा है...' : '🔑 पासवर्ड सेव करें'}
          </button>
        </form>
      </div>

      {/* 3. Team Support Admins Management (Master Admin Only) */}
      {isMaster && (
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-indigo-500/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white">3. टीम सपोर्ट एडमिन प्रबंधन (Master Admin Only)</h4>
                <p className="text-[11px] text-slate-400">
                  किसी भी नए व्यक्ति को टीम सपोर्ट में एडमिन एक्सेस दें (वे एडमिन पैनल व सभी एडमिन टूल्स उपयोग कर पाएंगे)।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchStatus}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="रिफ्रेश करें"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleAddTeamAdmin} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="नाम (उदा. Rahul Support)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="ईमेल पता (user@gmail.com)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="password"
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              placeholder="पासवर्ड (वैकल्पिक, 6+ अक्षर)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              disabled={teamBusy}
              className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs cursor-pointer disabled:opacity-50"
            >
              {teamBusy ? 'जुड़ रहा है...' : '+ टीम एडमिन बनाएं'}
            </button>
          </form>

          {teamAdmins.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              {teamAdmins.map((ta) => {
                const acct = trackedAccounts.find((a) => a.email === ta.email.toLowerCase());
                return (
                  <div
                    key={ta.email}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-white flex items-center gap-2">
                        <span>{ta.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          TEAM ADMIN
                        </span>
                        {acct?.totpEnabled && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            2FA ON
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{ta.email}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleTeamAdmin(ta)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          ta.enabled
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {ta.enabled ? 'सक्रिय' : 'बंद'}
                      </button>
                      {acct?.totpEnabled && (
                        <button
                          type="button"
                          onClick={() => handleDisableTotp(ta.email)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold cursor-pointer"
                        >
                          2FA रीसेट
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTeamAdmin(ta.email)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-950/40 cursor-pointer"
                        title="हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
