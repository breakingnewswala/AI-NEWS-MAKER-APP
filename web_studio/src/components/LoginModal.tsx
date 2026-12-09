import React, { useState, useEffect } from 'react';
import { registerOrUpdateUser, fetchAuthoritativeSubscription } from '../lib/userPlanManager';
import { safeLocalStorageSet } from '../lib/storageUtils';
import { getApiUrl, getAuthHeaders, setAuthToken, isTokenExpired } from '../lib/apiConfig';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged } from 'firebase/auth';
import { auth, FIREBASE_CONFIG } from '../lib/firebaseConfig';
import {
  getAllIndianStates,
  getDistrictsForState,
  getDistrictsByState,
  inferStateFromDistrict,
} from '../data/indianStatesDistricts';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  Sparkles,
  LogIn,
  UserPlus,
  CheckCircle2,
  MapPin,
  Briefcase,
  Crown,
} from 'lucide-react';

export interface SocialMediaAccount {
  enabled: boolean;
  name: string;
  url: string;
}

export interface UserSocialLinks {
  facebook?: SocialMediaAccount;
  instagram?: SocialMediaAccount;
  youtube?: SocialMediaAccount;
  twitter?: SocialMediaAccount;
}

export interface ReporterUser {
  userId?: string;
  uid?: string;
  id?: string;
  username: string;
  name: string;
  role: 'reporter' | 'admin' | 'superadmin' | 'bureau' | 'user';
  state?: string;
  district?: string;
  defaultLocation?: string;
  accountType?: 'channel' | 'reporter';
  email?: string;
  channelName?: string;
  channelLogoUrl?: string;
  channelWebsite?: string;
  mobileNumber?: string;
  showMobileOnGraphics?: boolean;
  socialLinks?: UserSocialLinks;
  planTier?: string;
  tier?: string;
  avatarUrl?: string;
  token?: string;
  package?: any;
}

interface LoginModalProps {
  isOpen: boolean;
  onLoginSuccess: (user: ReporterUser) => void;
  onClose?: () => void;
  initialMode?: 'user' | 'admin' | 'signup';
  onOpenProfileSetup?: (user: ReporterUser) => void;
}

// Default role configurations (Strictly Master Admin only)
const DEFAULT_ACCOUNTS: Record<string, { pass: string; user: ReporterUser }> = {
  'breakingnewswala.com@gmail.com': {
    pass: '',
    user: {
      username: 'breakingnewswala',
      name: 'मुख्य संपादक (Chief Editor)',
      role: 'superadmin' as any,
      district: 'भोपाल',
      email: 'breakingnewswala.com@gmail.com',
      planTier: 'ultra',
    },
  },
};

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onLoginSuccess,
  onClose,
  initialMode = 'user',
  onOpenProfileSetup,
}) => {
  const [isAdminMode, setIsAdminMode] = useState<boolean>(initialMode === 'admin');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialMode === 'signup' ? 'signup' : 'login');

  useEffect(() => {
    setIsAdminMode(initialMode === 'admin');
    setAuthMode(initialMode === 'signup' ? 'signup' : 'login');
  }, [initialMode, isOpen]);
  
  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sign Up fields
  const [signupName, setSignupName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupRole, setSignupRole] = useState<'admin' | 'reporter' | 'bureau'>('reporter');
  const [signupState, setSignupState] = useState('मध्य प्रदेश');
  const [signupDistrict, setSignupDistrict] = useState('भोपाल');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [totpPrompt, setTotpPrompt] = useState<{
    mode: 'password' | 'google';
    identifier?: string;
    password?: string;
    rawEmail?: string;
    displayName?: string;
    idToken?: string;
    accessToken?: string;
  } | null>(null);
  const [totpCodeInput, setTotpCodeInput] = useState('');

  // Focus on mount
  useEffect(() => {
    if (isOpen) {
      setIsAdminMode(initialMode === 'admin');
      setAuthMode(initialMode === 'signup' ? 'signup' : 'login');
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [isOpen, initialMode]);

  const processGoogleUserRef = React.useRef<any>(null);

  // Resume Mobile Chrome First-Party OAuth2 Redirect or Firebase signInWithRedirect result on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let handled = false;

    // 1. Check First-Party Google OAuth2 Implicit Redirect hash (#access_token=...&state=login_modal_oauth)
    try {
      const hashStr = window.location.hash || '';
      if (hashStr.includes('access_token=') && hashStr.includes('state=login_modal_oauth')) {
        const params = new URLSearchParams(hashStr.replace(/^#/, ''));
        const accTok = params.get('access_token');
        if (accTok) {
          handled = true;
          setLoading(true);
          safeLocalStorageSet('google_access_token', accTok);
          try {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          } catch {}
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accTok}` },
          })
            .then((r) => r.json())
            .then((u) => {
              if (u?.email && processGoogleUserRef.current) {
                processGoogleUserRef.current(u.email, u.name, undefined, accTok);
              } else {
                setLoading(false);
              }
            })
            .catch(() => setLoading(false));
          return;
        }
      }
    } catch {}

    if (!auth) return;
    const pendingTs = Number(
      sessionStorage.getItem('login_modal_redirect_pending') ||
        localStorage.getItem('login_modal_redirect_pending') ||
        '0'
    );
    const isRedirectPending = pendingTs > 0 && Date.now() - pendingTs < 10 * 60 * 1000;
    if (!isRedirectPending) return;

    const resumeUser = async (fbUser: any) => {
      if (!fbUser?.email || handled) return;
      handled = true;
      try {
        sessionStorage.removeItem('login_modal_redirect_pending');
        localStorage.removeItem('login_modal_redirect_pending');
      } catch {}
      setLoading(true);
      let idTok = '';
      try {
        idTok = (await fbUser.getIdToken(true)) || '';
        if (idTok) safeLocalStorageSet('firebase_id_token', idTok);
      } catch {}
      if (processGoogleUserRef.current) {
        await processGoogleUserRef.current(fbUser.email, fbUser.displayName || undefined, idTok);
      }
    };

    getRedirectResult(auth)
      .then((res) => {
        if (res?.user?.email) {
          resumeUser(res.user);
        } else if (auth.currentUser?.email) {
          resumeUser(auth.currentUser);
        }
      })
      .catch(() => {
        if (auth.currentUser?.email) {
          resumeUser(auth.currentUser);
        }
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser?.email && !handled) {
        resumeUser(fbUser);
      }
    });
    return () => unsub();
  }, []);

  if (!isOpen || !isAdminMode) return null;

  // Helper to process authenticated Google User
  const processGoogleUser = async (rawEmail: string, displayName?: string, idToken?: string, accessToken?: string, overrideTotp?: string) => {
      // 1. Strict whitespace cleaning
      const cleanEmail = rawEmail.replace(/\s+/g, '').trim().toLowerCase();

      // 2. Strict email regex validation
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(cleanEmail)) {
        setLoading(false);
        setErrorMessage('कृपया एक वैध ईमेल पता दर्ज करें (उदा. user@gmail.com)।');
        return;
      }

      if (accessToken) {
        try { localStorage.setItem('google_access_token', accessToken); } catch {}
      }
      if (idToken) {
        try { localStorage.setItem('google_id_token', idToken); } catch {}
      }

      const isSuper = cleanEmail === 'admin.ainewsmaker@gmail.com';
      const isAdmin = cleanEmail === 'breakingnewswala.com@gmail.com' || cleanEmail === 'breakingnewsvala.com@gmail.com';

      let safeUsername = '';
      if (isSuper) {
        safeUsername = 'AI News Maker';
      } else if (isAdmin) {
        safeUsername = 'breakingnewswala';
      } else {
        try {
          const savedProfileStr = localStorage.getItem(`user_profile_${cleanEmail}`);
          if (savedProfileStr) {
            const parsed = JSON.parse(savedProfileStr);
            if (parsed.username && !parsed.username.includes('@') && !parsed.username.includes('.')) {
              safeUsername = parsed.username.replace(/^@/, '');
            }
          }
        } catch {}

        if (!safeUsername && displayName) {
          const cleanName = displayName.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().trim();
          if (cleanName.length >= 3) {
            safeUsername = cleanName.slice(0, 16);
          }
        }

        if (!safeUsername) {
          safeUsername = `reporter_${Math.floor(1000 + Math.random() * 9000)}`;
        }
      }

      const defaultName = displayName || (isSuper ? 'सुपर एडमिन' : (isAdmin ? 'मुख्य संपादक' : 'User'));

      let user: ReporterUser = {
        username: safeUsername,
        name: defaultName.charAt(0).toUpperCase() + defaultName.slice(1),
        role: isSuper ? 'superadmin' : (isAdmin ? 'superadmin' : 'reporter'),
        email: cleanEmail,
        district: isSuper ? 'हेडक्वार्टर सेंट्रल डेस्क' : (isAdmin ? 'भोपाल' : ''),
        planTier: isSuper || isAdmin ? 'ultra' : 'basic',
      };
      if (isSuper || isAdmin) {
        (user as any).state = 'मध्य प्रदेश';
      }

      let isServerProfileComplete = false;
      // Authenticate & sync with Cloud backend /api/auth/login
      try {
        const candidateLocalToken = typeof localStorage !== 'undefined' ? localStorage.getItem('reporter_auth_token') : null;
        const validLocalToken = candidateLocalToken && !isTokenExpired(candidateLocalToken) ? candidateLocalToken : null;
        const activeToken = idToken || accessToken || validLocalToken;
        const res = await fetch(getApiUrl('/api/auth/login'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
          },
          body: JSON.stringify({
            identifier: cleanEmail,
            firebaseToken: idToken || activeToken || undefined,
            idToken: idToken || undefined,
            accessToken: accessToken || undefined,
            ...(overrideTotp ? { totpCode: overrideTotp } : {}),
            profileData: {
              email: cleanEmail,
              name: user.name,
              username: user.username,
            },
          }),
        });
        if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          setLoading(false);
          setErrorMessage(errData.error || 'अनधिकृत: आपका खाता व्यवस्थापक द्वारा ब्लॉक किया गया है। सहायता के लिए सपोर्ट से संपर्क करें।');
          localStorage.setItem(`user_blocked_${cleanEmail}`, 'true');
          window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: { email: cleanEmail } }));
          return;
        }

        if (res.ok || res.status === 401) {
          const data = await res.json().catch(() => ({}));
          if (data?.requiresTotp) {
            setTotpPrompt({
              mode: 'google',
              rawEmail,
              displayName,
              idToken,
              accessToken,
            });
            setLoading(false);
            if (data.error) setErrorMessage(data.error);
            else setSuccessMessage(data.message || 'कृपया Google Authenticator से 6-अंकों का OTP दर्ज करें।');
            return;
          }
          if (res.status === 401 && !data?.requiresTotp) {
            setLoading(false);
            setErrorMessage(data?.error || 'Google प्रमाणीकरण सर्वर से सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।');
            return;
          }
          if (res.ok) {
            if (data.isBlocked || data.user?.isBlocked) {
            setLoading(false);
            setErrorMessage('अनधिकृत: आपका खाता व्यवस्थापक द्वारा ब्लॉक किया गया है।');
            localStorage.setItem(`user_blocked_${cleanEmail}`, 'true');
            window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: data.user }));
            return;
          }

          if (data.success && data.user) {
            user.role = data.user.role || user.role;
            user.planTier = data.user.tier || data.user.planTier || user.planTier;
            user.tier = data.user.tier || user.tier;
            if (data.user.district || data.user.location) {
              user.district = data.user.district || data.user.location;
            }
            if (data.user.state) {
              (user as any).state = data.user.state;
            }
            user.channelName = data.user.channelNameHi || user.channelName;
            user.channelLogoUrl = data.user.channelLogoUrl || user.channelLogoUrl;
            isServerProfileComplete = Boolean(data.isProfileComplete || data.user.isProfileComplete);
            if (data.user.username && !data.user.username.includes('@')) {
              user.username = data.user.username;
            }
            if (data.token) {
              localStorage.setItem('reporter_auth_token', data.token);
              setAuthToken(data.token);
              (user as any).token = data.token;
            }
            if (data.user.trialStartedAt || data.user.createdAt) {
              const tStart = Number(data.user.trialStartedAt || data.user.createdAt);
              if (tStart > 0) {
                localStorage.setItem(`user_trial_start_${cleanEmail}`, String(tStart));
                const maxEnds = tStart + 3 * 24 * 60 * 60 * 1000;
                const tEnds = data.user.trialEndsAt ? Math.min(Number(data.user.trialEndsAt), maxEnds) : maxEnds;
                localStorage.setItem(`user_trial_ends_${cleanEmail}`, String(tEnds));
                if (!data.user.hasActivePaidPlan && (!data.user.tier || data.user.tier === 'basic')) {
                  if (data.user.isTrialExpired || Date.now() >= tEnds) {
                    localStorage.setItem(`user_trial_expired_${cleanEmail}`, 'true');
                  } else {
                    localStorage.removeItem(`user_trial_expired_${cleanEmail}`);
                  }
                }
              }
            }
            (user as any).createdAt = data.user.createdAt;
            (user as any).trialStartedAt = data.user.trialStartedAt;
            (user as any).trialEndsAt = data.user.trialEndsAt;
            (user as any).isTrialExpired = data.user.isTrialExpired;
            (user as any).hasActivePaidPlan = data.user.hasActivePaidPlan;
            localStorage.removeItem('user_explicitly_logged_out');
          }

          if (!isServerProfileComplete && !isSuper && !isAdmin) {
            setLoading(false);
            onClose();
            localStorage.setItem('auth_current_step', '2');
            localStorage.removeItem(`onboarding_completed_${cleanEmail}`);
            localStorage.removeItem('is_onboarding_completed');
            if (onOpenProfileSetup) {
              onOpenProfileSetup(user);
            } else {
              window.dispatchEvent(new CustomEvent('open_auth_welcome_screen', { detail: { step: 2 } }));
            }
            return;
          }
          }
        }
      } catch (authErr) {
        console.warn('Cloud auth sync error:', authErr);
      }

      try {
        let customAccounts: Record<string, { pass: string; user: ReporterUser }> = {};
        const stored = localStorage.getItem('reporter_custom_accounts');
        if (stored) customAccounts = JSON.parse(stored);
        customAccounts[cleanEmail] = { pass: 'google_linked', user };
        localStorage.setItem('reporter_custom_accounts', JSON.stringify(customAccounts));
        localStorage.setItem('reporter_auth_session', JSON.stringify(user));

        try {
          const effectiveTier = isSuper || isAdmin ? 'ultra' : (user.planTier || user.tier || 'basic');
          const tierPlanNames: Record<string, string> = { basic: 'BASIC', advanced: 'ADVANCE', professional: 'PRO', ultra: 'VIP DESK' };
          registerOrUpdateUser({
            email: cleanEmail,
            name: user.name,
            username: user.username,
            role: user.role,
            tier: effectiveTier,
            planName: isSuper || isAdmin ? 'VIP DESK' : (tierPlanNames[effectiveTier] || 'BASIC'),
            isLocked: Boolean((isSuper || isAdmin) || (isServerProfileComplete && !isAdmin && !isSuper)),
            createdAt: (user as any).createdAt,
            trialStartedAt: (user as any).trialStartedAt,
            trialEndsAt: (user as any).trialEndsAt,
            isTrialExpired: (user as any).isTrialExpired,
            hasActivePaidPlan: (user as any).hasActivePaidPlan,
          });
          fetchAuthoritativeSubscription(cleanEmail).catch(() => {});
        } catch (gRegErr) {
          console.warn('Error syncing Google user in LoginModal:', gRegErr);
        }
      } catch (e) {}

      // Persist to server user-profile endpoint
      try {
        const profileSyncBody: any = {
          username: user.username,
          fullName: user.name,
          email: user.email,
          role: user.role,
        };
        if (user.district && user.district !== 'डिजिटल डेस्क' && user.district !== 'सेंट्रल डेस्क') {
          profileSyncBody.district = user.district;
        }
        if ((user as any).state) {
          profileSyncBody.state = (user as any).state;
        }
        fetch(getApiUrl('/api/user-profile'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify(profileSyncBody),
        }).catch(() => {});

        // Hydrate authoritative user profile into localStorage
        fetch(getApiUrl(`/api/user-profile?email=${encodeURIComponent(cleanEmail)}`), {
          headers: getAuthHeaders(),
        })
          .then((r) => r.json())
          .then((profData) => {
            if (profData?.success && profData?.profile) {
              localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(profData.profile));
              localStorage.setItem('user_channel_profile', JSON.stringify(profData.profile));
            }
          })
          .catch(() => {});
      } catch {}

      try {
        window.dispatchEvent(
          new CustomEvent('ai_news_admin_auth_success', {
            detail: { token: (user as any).token || getAuthHeaders().Authorization, user },
          })
        );
      } catch {}
      setSuccessMessage(`🎉 खाता सत्यापित हो गया (${user.role === 'admin' || user.role === 'superadmin' ? '👑 एडमिन' : '👤 रिपोर्टर'})!`);
      setTimeout(() => {
        setLoading(false);
        onLoginSuccess(user);
        onClose();
      }, 400);
    };
  processGoogleUserRef.current = processGoogleUser;

  const triggerFirebasePopupOrRedirect = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      if (userCredential?.user?.email) {
        let idToken = '';
        try {
          idToken = (await userCredential.user.getIdToken()) || '';
          if (idToken) {
            safeLocalStorageSet('firebase_id_token', idToken);
          }
        } catch (tokenErr) {
          console.warn('Could not retrieve Firebase ID token:', tokenErr);
        }
        processGoogleUser(
          userCredential.user.email,
          userCredential.user.displayName || undefined,
          idToken
        );
        return;
      }
      setLoading(false);
    } catch (firebaseErr: any) {
      console.warn('Firebase popup notice:', firebaseErr);
      if (firebaseErr?.code === 'auth/popup-closed-by-user' || firebaseErr?.code === 'auth/cancelled-popup-request') {
        setLoading(false);
        return;
      }
      if (firebaseErr?.code === 'auth/popup-blocked' || firebaseErr?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          const oAuthClientId = (FIREBASE_CONFIG as any)?.oAuthClientId || '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';
          const redirectUri = encodeURIComponent(`${window.location.origin}/`);
          const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(oAuthClientId)}&redirect_uri=${redirectUri}&response_type=token&scope=${encodeURIComponent('email profile openid')}&prompt=select_account&state=login_modal_oauth`;
          window.location.assign(oauthUrl);
          return;
        } catch (redirErr) {
          console.warn('LoginModal OAuth redirect fallback notice:', redirErr);
        }
      }
      setLoading(false);
      setErrorMessage('Google लॉगिन पॉप-अप पूरा नहीं हो सका। कृपया पुनः प्रयास करें।');
    }
  };

  // Handle Real Google Login (Single Clean Picker — Android Bridge / Mobile OAuth2 / Desktop Firebase Popup + Redirect Fallback)
  const handleGoogleLogin = () => {
    if (loading) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      (window as any).google?.accounts?.id?.cancel?.();
      (window as any).google?.accounts?.id?.disableAutoSelect?.();
    } catch {}

    // 1. Check Native Android Bridge
    if (typeof window !== 'undefined' && (window as any).AndroidBridge?.signInWithGoogle) {
      try {
        (window as any).AndroidBridge.signInWithGoogle();
        return;
      } catch (err) {
        console.warn('AndroidBridge.signInWithGoogle error:', err);
      }
    }

    const oAuthClientId = (FIREBASE_CONFIG as any)?.oAuthClientId || '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';

    // 2. Universal Desktop & Mobile Chrome synchronous OAuth 2.0 Account Selector (bypasses Firebase IdentityToolkit App Check 401)
    if (typeof window !== 'undefined' && (window as any).google?.accounts?.oauth2) {
      try {
        const tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: oAuthClientId,
          scope: 'email profile openid',
          callback: async (tokenResponse: any) => {
            if (tokenResponse?.access_token) {
              try {
                safeLocalStorageSet('google_access_token', tokenResponse.access_token);
                const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const userData = await res.json();
                if (userData?.email) {
                  processGoogleUser(userData.email, userData.name, undefined, tokenResponse.access_token);
                  return;
                }
              } catch (fetchErr) {
                console.warn('Google userinfo fetch error, trying server exchange:', fetchErr);
                try {
                  const srvRes = await fetch(getApiUrl('/api/auth/login'), {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${tokenResponse.access_token}`,
                    },
                    body: JSON.stringify({ accessToken: tokenResponse.access_token }),
                  });
                  if (srvRes.ok) {
                    const srvData = await srvRes.json();
                    if (srvData?.user?.email) {
                      processGoogleUser(srvData.user.email, srvData.user.name, undefined, tokenResponse.access_token);
                      return;
                    }
                  }
                } catch {}
              }
            }
            setLoading(false);
          },
          error_callback: (error: any) => {
            console.warn('Google auth popup error or closed:', error);
            if (error?.type === 'popup_closed') {
              setLoading(false);
              return;
            }
            // Fallback to Firebase Auth popup / Mobile Chrome redirect when GIS popup is blocked or fails
            triggerFirebasePopupOrRedirect();
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (oauthErr) {
        console.warn('OAuth initTokenClient error:', oauthErr);
      }
    }

    // 3. Single Firebase Auth signInWithPopup with Mobile Chrome signInWithRedirect fallback
    triggerFirebasePopupOrRedirect();
  };

  // Handle Sign In
  const handleLogin = async (e?: React.FormEvent, customUser?: string, customPass?: string) => {
    if (e) e.preventDefault();
    if (loading) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanUser = (customUser || username).replace(/\s+/g, '').trim().toLowerCase();
    const cleanPass = (customPass || password).trim();

    if (!cleanUser || !cleanPass) {
      setErrorMessage('कृपया यूज़रनेम और पासवर्ड दोनों दर्ज करें।');
      return;
    }

    setLoading(true);

    // 1. First attempt Cloud Backend /api/auth/login
    try {
      const res = await fetch(getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanUser,
          password: cleanPass,
          ...(totpPrompt?.mode === 'password' && totpCodeInput.trim() ? { totpCode: totpCodeInput.trim() } : {}),
        }),
      });
      if (res.ok || res.status === 401) {
        const data = await res.json().catch(() => ({}));
        if (data?.requiresTotp) {
          setTotpPrompt({ mode: 'password', identifier: cleanUser, password: cleanPass });
          setLoading(false);
          if (data.error) setErrorMessage(data.error);
          else setSuccessMessage(data.message || 'कृपया Google Authenticator से 6-अंकों का OTP दर्ज करें।');
          return;
        }
        if (res.ok && data.success && data.user) {
          const authUser: ReporterUser = {
            username: data.user.username || cleanUser,
            name: data.user.fullName || data.user.name || cleanUser,
            role: data.user.role || 'reporter',
            district: data.user.district || data.user.location || '',
            email: data.user.email || (cleanUser.includes('@') ? cleanUser : undefined),
            planTier: data.user.tier || 'basic',
            channelName: data.user.channelNameHi,
            channelLogoUrl: data.user.channelLogoUrl,
            mobileNumber: data.user.mobileNumber,
            channelWebsite: data.user.websiteUrl,
            token: data.token,
            isBlocked: Boolean(data.isBlocked || data.user.isBlocked),
          };
          if (data.user.state) {
            (authUser as any).state = data.user.state;
          }
          const cleanEmail = (authUser.email || cleanUser).toLowerCase().trim();
          if (cleanEmail.includes('@')) {
            fetch(getApiUrl(`/api/user-profile?email=${encodeURIComponent(cleanEmail)}`), {
              headers: data.token ? { Authorization: `Bearer ${data.token}` } : {},
            })
              .then((r) => r.json())
              .then((profData) => {
                if (profData?.success && profData?.profile) {
                  localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(profData.profile));
                  localStorage.setItem('user_channel_profile', JSON.stringify(profData.profile));
                }
              })
              .catch(() => {});
          }
          if (data.isBlocked || data.user.isBlocked) {
            const cleanEm = (authUser.email || cleanUser).toLowerCase().trim();
            localStorage.setItem(`user_blocked_${cleanEm}`, 'true');
            window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: data.user }));
          }
          if (data.token) {
            localStorage.setItem('reporter_auth_token', data.token);
            localStorage.setItem('auth_token', data.token);
            setAuthToken(data.token);
            if (authUser.role === 'admin' || authUser.email === 'breakingnewswala.com@gmail.com' || authUser.email === 'admin.ainewsmaker@gmail.com') {
              try {
                window.dispatchEvent(new CustomEvent('ai_news_admin_auth_success', { detail: { token: data.token, user: authUser } }));
              } catch {}
            }
          }
          localStorage.removeItem('user_explicitly_logged_out');
          localStorage.setItem('reporter_auth_session', JSON.stringify(authUser));
          setTotpPrompt(null);
          setTotpCodeInput('');
          setLoading(false);
          onLoginSuccess(authUser);
          return;
        }
        if (!res.ok) {
          setErrorMessage(data?.error || 'अमान्य यूज़रनेम या पासवर्ड');
          setLoading(false);
          return;
        }
      } else if (res.status === 401 || res.status === 400 || res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        setLoading(false);
        setErrorMessage(errData.error || 'गलत यूज़रनेम या पासवर्ड! कृपया सही क्रेडेंशियल्स दर्ज करें।');
        return;
      }
    } catch (e) {
      console.warn('Backend login connection error, checking local:', e);
    }

    // Admin accounts MUST strictly authenticate via server to obtain cryptographic session tokens
    const isAdminAccount = cleanUser === 'breakingnewswala.com@gmail.com' || cleanUser === 'admin.ainewsmaker@gmail.com' || cleanUser === 'admin';
    if (isAdminAccount) {
      setLoading(false);
      setErrorMessage('सर्वर से संपर्क नहीं हो सका या प्रमाणीकरण विफल रहा। कृपया वैध इंटरनेट कनेक्शन व अधिकृत पासवर्ड के साथ पुनः प्रयास करें।');
      return;
    }

    // 2. Check local reporter accounts fallback
    let customAccounts: Record<string, { pass: string; user: ReporterUser }> = {};
    try {
      const stored = localStorage.getItem('reporter_custom_accounts');
      if (stored) {
        customAccounts = JSON.parse(stored);
      }
    } catch (err) {
      console.warn('Failed to parse custom accounts:', err);
    }

    const allAccounts = { ...DEFAULT_ACCOUNTS, ...customAccounts };
    const matched = allAccounts[cleanUser];

    if (matched && matched.pass && cleanPass && matched.pass === cleanPass && cleanPass.length >= 6) {
      localStorage.setItem('reporter_auth_session', JSON.stringify(matched.user));
      setLoading(false);
      onLoginSuccess(matched.user);
    } else {
      setLoading(false);
      setErrorMessage('गलत यूज़रनेम या पासवर्ड! कृपया सही क्रेडेंशियल्स दर्ज करें।');
    }
  };


  // Handle Sign Up
  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanName = signupName.trim();
    const cleanUser = signupUsername.trim().toLowerCase();
    const cleanPass = signupPassword.trim();
    const cleanDist = signupDistrict.trim() || (signupRole === 'admin' ? 'सेंट्रल डेस्क' : 'सामान्य');

    if (!cleanName || !cleanUser || !cleanPass) {
      setErrorMessage('कृपया नाम, यूज़रनेम और पासवर्ड सभी आवश्यक फ़ील्ड भरें।');
      return;
    }

    if (cleanUser.length < 3) {
      setErrorMessage('यूज़रनेम कम से कम 3 अक्षरों का होना चाहिए।');
      return;
    }

    if (cleanPass.length < 4) {
      setErrorMessage('पासवर्ड कम से कम 4 अक्षरों का होना चाहिए।');
      return;
    }

    setLoading(true);

    setTimeout(() => {
      let customAccounts: Record<string, { pass: string; user: ReporterUser }> = {};
      try {
        const stored = localStorage.getItem('reporter_custom_accounts');
        if (stored) {
          customAccounts = JSON.parse(stored);
        }
      } catch (err) {
        console.warn('Failed to read custom accounts:', err);
      }

      const allAccounts = { ...DEFAULT_ACCOUNTS, ...customAccounts };

      if (allAccounts[cleanUser]) {
        setLoading(false);
        setErrorMessage(`यूज़रनेम "${cleanUser}" पहले से मौजूद है! कृपया कोई दूसरा यूज़रनेम चुनें।`);
        return;
      }

      const newUser: ReporterUser = {
        username: cleanUser,
        name: cleanName,
        role: signupRole,
        district: cleanDist,
      };

      customAccounts[cleanUser] = {
        pass: cleanPass,
        user: newUser,
      };

      try {
        localStorage.setItem('reporter_custom_accounts', JSON.stringify(customAccounts));
        localStorage.setItem('reporter_auth_session', JSON.stringify(newUser));
      try {
        registerOrUpdateUser({
          email: cleanUser.includes('@') ? cleanUser : `${cleanUser}@ainewsmaker.online`,
          name: cleanName,
          username: cleanUser,
          role: signupRole,
          tier: signupRole === 'admin' ? 'ultra' : 'basic',
          isLocked: signupRole !== 'admin',
        });
      } catch (regErr) {
        console.warn('Error syncing new user in LoginModal:', regErr);
      }
      } catch (saveErr) {
        console.warn('Error storing new account:', saveErr);
      }

      setLoading(false);
      setSuccessMessage('🎉 खाता सफलतापूर्वक बन गया! प्रोफ़ाइल सेटअप किया जा रहा है...');
      setTimeout(() => {
        onLoginSuccess(newUser);
        if (onOpenProfileSetup) {
          onOpenProfileSetup(newUser);
        }
      }, 500);
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/90 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto">
        {/* Top Header Banner */}
        <div className="relative bg-gradient-to-r from-red-700 via-red-600 to-amber-600 p-5 text-white text-center">
          <div className="w-14 h-14 mx-auto mb-2 rounded-2xl overflow-hidden bg-neutral-950/60 border border-yellow-400/40 p-1 flex items-center justify-center shadow-xl">
            <img src="/pwa-192x192.png" alt="ब्रेकिंग न्यूजवाला लोगो" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black font-['Baloo_2'] tracking-wide">
            AI News Maker App
          </h2>
          <p className="text-xs text-yellow-200 font-semibold mt-0.5">
            (स्मार्ट एआई न्यूज़ व सोशल मीडिया ग्राफिक स्टूडियो)
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-black/40 border border-yellow-400/40 text-[11px] font-bold text-yellow-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>वेब व ऐप एक्सेस पोर्टल</span>
          </div>
        </div>

        {/* Clean Google-Only Header Bar */}
        <div className="bg-neutral-950/60 border-b border-neutral-800 px-5 py-2.5 flex items-center justify-center gap-2 text-xs font-black text-amber-300">
          <LogIn className="w-4 h-4" />
          <span>Google खाते से सुरक्षित लॉगिन</span>
        </div>

        {/* Modal Form Content */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {errorMessage && (
            <div className="p-3 bg-red-950/80 border border-red-800/80 rounded-xl text-xs text-red-200 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-950/80 border border-emerald-800/80 rounded-xl text-xs text-emerald-200 flex items-start gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* GOOGLE AUTHENTICATOR 2FA OTP STEP */}
          {totpPrompt && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (totpCodeInput.trim().length !== 6) return;
                setErrorMessage(null);
                if (totpPrompt.mode === 'google' && totpPrompt.rawEmail) {
                  setLoading(true);
                  processGoogleUser(
                    totpPrompt.rawEmail,
                    totpPrompt.displayName,
                    totpPrompt.idToken,
                    totpPrompt.accessToken,
                    totpCodeInput.trim()
                  );
                } else {
                  handleLogin(undefined, totpPrompt.identifier, totpPrompt.password);
                }
              }}
              className="space-y-4 p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40"
            >
              <div className="text-center space-y-1">
                <div className="text-sm font-black text-emerald-300">🔐 Google Authenticator 2FA सत्यापन</div>
                <p className="text-xs text-slate-300">
                  अपने फोन में Google Authenticator ऐप से 6-अंकों का OTP दर्ज करें।
                </p>
              </div>
              <input
                type="text"
                maxLength={6}
                autoFocus
                required
                value={totpCodeInput}
                onChange={(e) => setTotpCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full bg-neutral-950 border border-emerald-500/60 rounded-xl px-4 py-3 text-center text-xl font-mono tracking-[0.4em] text-white focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTotpPrompt(null);
                    setTotpCodeInput('');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
                >
                  वापस
                </button>
                <button
                  type="submit"
                  disabled={loading || totpCodeInput.trim().length !== 6}
                  className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'सत्यापित हो रहा है...' : '✓ OTP सत्यापित कर लॉगिन करें'}
                </button>
              </div>
            </form>
          )}

          {/* SIGN IN FORM (Google Login + Admin Credentials Form) */}
          {authMode === 'login' && !totpPrompt && (
            <div className="space-y-4 py-2">
              <div className="p-4 bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/10 border border-amber-500/30 rounded-2xl text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-slate-950 mx-auto shadow-lg">
                  <Lock className="w-6 h-6 text-slate-950" />
                </div>
                <h3 className="text-sm font-black text-white">
                  मास्टर एडमिन व यूज़र सुरक्षित लॉगिन
                </h3>
                <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                  आगे बढ़ने के लिए अपने Google खाते (Gmail) से सुरक्षित लॉगिन करें।
                </p>
              </div>

              {/* Google One-Click Login Only */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-3.5 px-4 bg-white hover:bg-neutral-100 text-neutral-900 font-black text-sm rounded-xl shadow-xl flex items-center justify-center gap-3 transition-all cursor-pointer transform active:scale-95"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <span>Google से जारी रखें (Continue with Google)</span>
              </button>

              {(() => {
                let adminEmailCand = '';
                try {
                  const sRaw = localStorage.getItem('reporter_auth_session') || localStorage.getItem('ai_news_user');
                  if (sRaw) {
                    const s = JSON.parse(sRaw);
                    const em = String(s?.email || '').toLowerCase().trim();
                    if (em === 'breakingnewswala.com@gmail.com' || em === 'breakingnewsvala.com@gmail.com' || em === 'admin.ainewsmaker@gmail.com' || s?.role === 'superadmin' || s?.role === 'admin') {
                      adminEmailCand = em || 'breakingnewswala.com@gmail.com';
                    }
                  }
                } catch {}
                if (!adminEmailCand) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setSuccessMessage(null);
                      setTotpPrompt({
                        mode: 'password',
                        identifier: adminEmailCand,
                        password: 'admin',
                      });
                    }}
                    className="w-full py-2.5 px-4 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/50 text-emerald-200 font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <KeyRound className="w-4 h-4 text-emerald-400" />
                    <span>🔐 सीधे Google Authenticator OTP से सत्यापित करें</span>
                  </button>
                );
              })()}

              <p className="text-[11px] text-neutral-400 text-center">
                🔒 आपका डेटा पूरी तरह सुरक्षित है।
              </p>
            </div>
          )}
        </div>

        {/* Footer info with close button if modal can be dismissed */}
        <div className="bg-neutral-950 px-5 py-3 border-t border-neutral-800 flex items-center justify-between">
          <p className="text-[11px] text-neutral-500">
            AI News Maker • मल्टी-यूज़र वेब व मोबाइल डैशबोर्ड
          </p>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-neutral-400 hover:text-white font-bold cursor-pointer transition-colors"
            >
              बंद करें
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

