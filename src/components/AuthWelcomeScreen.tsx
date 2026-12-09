import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  Mail,
  Crown,
  Sparkles,
  Tv,
  ArrowLeft,
  Eye,
  EyeOff,
  Upload,
  Crop,
  Globe,
  Phone,
  User,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  AtSign,
  Zap,
  Wand2,
  Palette,
  Layers,
  Share2,
  Mic,
  Flame,
  Video,
  PenTool,
  Newspaper,
  ShieldCheck,
  ShieldAlert,
  Timer,
  Check,
  Film,
  ArrowRight,
  Bell,
  Coins,
  Link2,
  FileText,
  Loader2,
} from 'lucide-react';
import { ReporterUser } from './LoginModal';
import { FolderClockIcon } from '../icons/FolderClockIcon';
import { ChannelProfile } from '../types';
import { LogoCropperModal } from './LogoCropperModal';
import {
  getUserSubscription,
  fetchAuthoritativeSubscription,
  savePrimaryMobileNumber,
  activateFreeTrial,
  registerOrUpdateUser,
  isUserAdmin,
  isUserSuperAdmin,
  getPlanUsers,
  setAdminSystemMode,
  checkAccountUniqueness,
} from '../lib/userPlanManager';
import { isChannelRestricted } from '../lib/restrictedChannelsManager';
import { HelpAndPoliciesView } from './HelpAndPoliciesView';
import { getApiUrl, ensureAuthToken, setAuthToken, getAuthToken, isTokenExpired } from '../lib/apiConfig';
import { safeLocalStorageSet, safeLocalStorageGet, safeLocalStorageRemove, compressImageBase64 } from '../lib/storageUtils';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithCredential, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, FIREBASE_CONFIG } from '../lib/firebaseConfig';
import {
  getAllIndianStates,
  getDistrictsForState,
  getDistrictsByState,
  inferStateFromDistrict,
} from '../data/indianStatesDistricts';

function decodeGoogleJwt(token: string): { email?: string; name?: string; picture?: string } | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (base64.length % 4)) % 4;
    base64 = base64.padEnd(base64.length + padLen, '=');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export interface AuthWelcomeScreenProps {
  initialStep?: 1 | 2;
  currentUser?: ReporterUser | null;
  onLoginSuccess: (user: ReporterUser) => void;
  onPendingUserAuth?: (user: ReporterUser) => void;
  onCompleteDetails: (profile: ChannelProfile, updatedUser?: ReporterUser) => void;
  onOpenGoogleApiGuide?: () => void;
  onClose?: () => void;
  onBackToHome?: () => void;
  onSwitchAccount?: () => void;
}

export const KNOWN_REGISTERED_USERS: Record<
  string,
  Partial<ChannelProfile & { role: 'admin' | 'superadmin' | 'reporter' | 'user'; district: string }>
> = {
  'admin.ainewsmaker@gmail.com': {
    channelNameHi: 'एआई न्यूज़ मेकर',
    channelNameEn: 'AI News Maker',
    channelLogoUrl: '/assets/ai_news_maker_logo.png',
    channelLogoType: 'png',
    username: 'AI News Maker',
    mobileNumber: '9669802408',
    websiteUrl: 'ainewsmaker.online',
    fullName: 'सुपर एडमिन (Super Admin)',
    district: 'हेडक्वार्टर सेंट्रल डेस्क',
    role: 'superadmin',
  },
  'breakingnewswala.com@gmail.com': {
    channelNameHi: 'ब्रेकिंग न्यूज़ वाला',
    channelNameEn: 'BREAKING NEWS WALA',
    channelLogoUrl: '/assets/breaking_news_wala_logo.png',
    channelLogoType: 'png',
    username: 'breakingnewswala',
    mobileNumber: '9669802408',
    websiteUrl: 'breakingnewswala.com',
    fullName: 'मुख्य संपादक',
    district: 'भोपाल',
    role: 'superadmin',
  },
};

export interface FeatureCardItem {
  id: number;
  step: 1 | 2 | 3;
  name: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  borderColor: string;
  badge?: string;
}

export const HOME_FEATURE_CARDS: FeatureCardItem[] = [
  // चरण 1 (1 - 4): मुख्य ग्राफ़िक्स व फ्रेम्स
  {
    id: 1,
    step: 1,
    name: '7-स्टेप क्विक न्यूज़ मेकर',
    desc: 'ग्राफिक हो या वीडियो, सिर्फ 7 आसान चरणों में अपनी न्यूज़ तैयार करें, डाउनलोड करें और साझा करें।',
    icon: Wand2,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
    badge: '7 आसान चरण',
  },
  {
    id: 2,
    step: 1,
    name: 'HD न्यूज़ ग्राफिक्स व पोस्ट',
    desc: 'समाचार के लिए आकर्षक, स्पष्ट और पेशेवर ग्राफिक्स तथा सोशल मीडिया पोस्ट बनाएँ।',
    icon: Palette,
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    badge: 'HD क्वालिटी',
  },
  {
    id: 3,
    step: 1,
    name: '50+ रेडी-टू-यूज़ फ्रेम्स',
    desc: 'तैयार न्यूज़ फ्रेम और डिज़ाइन टेम्पलेट चुनें तथा कम समय में अपना ग्राफिक बनाएँ।',
    icon: Layers,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
  },
  {
    id: 4,
    step: 1,
    name: 'ई-पेपर स्टूडियो',
    desc: 'अपनी खबरों को व्यवस्थित करके डिजिटल समाचार पत्र तैयार करें।',
    icon: Newspaper,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    badge: 'जल्द आ रहा है',
  },

  // चरण 2 (5 - 8): AI हेडलाइंस, वॉइसओवर व वीडियो
  {
    id: 5,
    step: 2,
    name: 'AI हेडलाइंस व वॉइसओवर',
    desc: 'समाचार के लिए उपयुक्त हेडलाइन बनाएँ और अपनी खबर के लिए वॉइसओवर तैयार करें।',
    icon: Mic,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
    badge: 'AI पावर्ड',
  },
  {
    id: 6,
    step: 2,
    name: 'वीडियो एडिटिंग स्टूडियो',
    desc: 'अपने वीडियो और रील्स को संपादित करें तथा उन्हें प्रकाशित करने के लिए तैयार करें।',
    icon: Video,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
  },
  {
    id: 7,
    step: 2,
    name: 'रेडी-टू-यूज़ वीडियो व रील्स',
    desc: 'तैयार वीडियो और रील्स चुनें, उपलब्ध विकल्पों के अनुसार उनका उपयोग करें या उनमें संपादन करें।',
    icon: Film,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
  },
  {
    id: 8,
    step: 2,
    name: 'स्मार्ट सोशल मीडिया कैप्शन',
    desc: 'फेसबुक, इंस्टाग्राम और अन्य सामाजिक माध्यमों के लिए विस्तृत, संक्षिप्त और बिंदुवार कैप्शन तैयार करें।',
    icon: FileText,
    color: 'text-teal-400',
    bgColor: 'bg-teal-500/10',
    borderColor: 'border-teal-500/30',
  },

  // चरण 3 (9 - 12): स्मार्ट टूल्स, अलर्ट्स व न्यूज़रूम ड्राफ्ट्स
  {
    id: 9,
    step: 3,
    name: 'ब्रेकिंग न्यूज़ अलर्ट्स',
    desc: 'उपलब्ध समाचार सूचनाओं और ब्रेकिंग न्यूज़ अलर्ट के माध्यम से महत्वपूर्ण खबरों की जानकारी पाएँ।',
    icon: Bell,
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
  },
  {
    id: 10,
    step: 3,
    name: 'बोनस कॉइन्स व रिवॉर्ड्स',
    desc: 'योग्य गतिविधियों में भाग लें, बोनस कॉइन्स पाएँ और उपलब्ध पुरस्कार सुविधाओं का लाभ उठाएँ।',
    icon: Coins,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
  },
  {
    id: 11,
    step: 3,
    name: 'वेब लिंक से न्यूज़ कार्ड',
    desc: 'समाचार का वेब लिंक डालें, उपलब्ध लेख की सामग्री प्राप्त करें और उससे न्यूज़ कार्ड तैयार करें।',
    icon: Link2,
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/30',
  },
  {
    id: 12,
    step: 3,
    name: 'न्यूज़रूम ड्राफ्ट्स व प्रोजेक्ट्स',
    desc: 'अपने समाचार, ग्राफिक्स और वीडियो के अधूरे काम सुरक्षित रखें तथा बाद में वहीं से संपादन जारी रखें।',
    icon: FolderClockIcon,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
  },
];

export const AuthWelcomeScreen: React.FC<AuthWelcomeScreenProps> = ({
  initialStep = 1,
  currentUser = null,
  onLoginSuccess,
  onPendingUserAuth,
  onCompleteDetails,
}) => {
  // Step State: 1 = Login / Sign Up, 2 = Channel & Reporter Details Setup
  const [currentStep, setCurrentStep] = useState<1 | 2>(() => {
    if (initialStep === 2) return 2;
    try {
      const explicitLogout = safeLocalStorageGet('user_explicitly_logged_out');
      const stepFromStorage = safeLocalStorageGet('auth_current_step');
      const savedSess = safeLocalStorageGet('reporter_auth_session');
      if (explicitLogout !== 'true' && stepFromStorage === '2' && savedSess) {
        const parsed = JSON.parse(savedSess);
        if (parsed?.email && !isUserAdmin(parsed)) {
          return 2;
        }
      }
    } catch {}
    return 1;
  });

  useEffect(() => {
    const stepFromStorage = safeLocalStorageGet('auth_current_step');
    const explicitLogout = safeLocalStorageGet('user_explicitly_logged_out');
    const savedSess = safeLocalStorageGet('reporter_auth_session');
    let savedNonAdminUser: ReporterUser | null = null;
    if (savedSess && explicitLogout !== 'true') {
      try {
        const parsed = JSON.parse(savedSess);
        if (parsed?.email && !isUserAdmin(parsed)) {
          savedNonAdminUser = parsed;
        }
      } catch {}
    }
    const shouldEnterStep2 =
      explicitLogout !== 'true' &&
      (initialStep === 2 ||
        (Boolean(currentUser?.email) && !isUserAdmin(currentUser) && stepFromStorage === '2') ||
        (Boolean(savedNonAdminUser) && stepFromStorage === '2'));
    if (shouldEnterStep2 && currentStep !== 2) {
      if (savedNonAdminUser) {
        setTempRegisteredUser((prev) => prev || savedNonAdminUser);
      }
      setCurrentStep(2);
      setSetupWizardStep(1);
      setIsGoogleLoggedIn(true);
      setIsLoggingIn(false);
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {}
    }
  }, [initialStep, currentUser?.email, currentStep]);

  // Two-Step Setup Wizard for Registration: 1 = Profile & Channel Details, 2 = Channel Branding & Social Media
  const [setupWizardStep, setSetupWizardStep] = useState<1 | 2>(1);

  // Terms Acceptance State (Mandatory)
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(() => {
    try {
      const email = (currentUser?.email || '').toLowerCase().trim();
      return email ? localStorage.getItem(`terms_accepted_${email}`) === 'true' : false;
    } catch {
      return false;
    }
  });
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'privacy' | null>(null);

  // WhatsApp Updates & Notifications Consent (Compulsory Checkbox 2)
  const [whatsappMarketingConsent, setWhatsappMarketingConsent] = useState<boolean>(false);

  // Channel Name Linguistic Script Warning and Confirmation Modal States
  const [showChannelNameConfirmModal, setShowChannelNameConfirmModal] = useState<boolean>(false);
  const [scriptWarningHi, setScriptWarningHi] = useState<string>('');
  const [scriptWarningEn, setScriptWarningEn] = useState<string>('');

  // Login Form States (for Admin Login)
  const [loginErrorMsg, setLoginErrorMsg] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isPopupBlocked, setIsPopupBlocked] = useState<boolean>(false);
  const [showCredentialsLogin, setShowCredentialsLogin] = useState<boolean>(false);
  const [reporterIdentifier, setReporterIdentifier] = useState<string>('');
  const [reporterPassword, setReporterPassword] = useState<string>('');
  const [isCredentialsSubmitting, setIsCredentialsSubmitting] = useState<boolean>(false);
  const [totpNeeded, setTotpNeeded] = useState<boolean>(false);
  const [totpCode, setTotpCode] = useState<string>('');
  const [googleTotpPending, setGoogleTotpPending] = useState<{
    email: string;
    name?: string;
    picture?: string;
    idToken?: string;
    message?: string;
    error?: string;
  } | null>(null);
  const [googleTotpInput, setGoogleTotpInput] = useState<string>('');

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCredentialsSubmitting) return;
    const cleanUser = reporterIdentifier.trim().toLowerCase();
    const cleanPass = reporterPassword.trim();
    if (!cleanUser || !cleanPass) {
      setLoginErrorMsg('कृपया यूज़रनेम / ईमेल और पासवर्ड दर्ज करें।');
      return;
    }
    setIsCredentialsSubmitting(true);
    setLoginErrorMsg('');
    try {
      const res = await fetch(getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanUser,
          password: cleanPass,
          ...(totpNeeded && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      if (res.ok || res.status === 401) {
        const data = await res.json().catch(() => ({}));
        if (data?.requiresTotp) {
          setTotpNeeded(true);
          setLoginErrorMsg(data.error || data.message || 'कृपया Google Authenticator से 6-अंकों का OTP दर्ज करें।');
          return;
        }
        if (res.ok && data.success && data.user) {
          const authUser: ReporterUser = {
            username: data.user.username || cleanUser,
            name: data.user.fullName || data.user.name || cleanUser,
            role: data.user.role || 'reporter',
            district: data.user.district || 'सेंट्रल डेस्क',
            email: data.user.email || (cleanUser.includes('@') ? cleanUser : undefined),
            planTier: data.user.tier || 'basic',
            channelName: data.user.channelNameHi,
            channelLogoUrl: data.user.channelLogoUrl,
            mobileNumber: data.user.mobileNumber,
            channelWebsite: data.user.websiteUrl,
            token: data.token,
            isBlocked: Boolean(data.isBlocked || data.user.isBlocked),
          };
          if (data.isBlocked || data.user.isBlocked) {
            const cleanEm = (authUser.email || cleanUser).toLowerCase().trim();
            safeLocalStorageSet(`user_blocked_${cleanEm}`, 'true');
            window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: data.user }));
          }
          if (data.token) {
            safeLocalStorageSet('reporter_auth_token', data.token);
            setAuthToken(data.token);
          }
          safeLocalStorageSet('reporter_auth_session', JSON.stringify(authUser));
          setTotpNeeded(false);
          setTotpCode('');
          onLoginSuccess(authUser);
          return;
        }
        if (!res.ok) {
          setLoginErrorMsg(data?.error || 'गलत यूज़रनेम या पासवर्ड! कृपया सही विवरण दर्ज करें।');
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setLoginErrorMsg(errData.error || 'गलत यूज़रनेम या पासवर्ड! कृपया सही विवरण दर्ज करें।');
      }
    } catch {
      setLoginErrorMsg('सर्वर से कनेक्ट करने में त्रुटि। कृपया पुनः प्रयास करें।');
    } finally {
      setIsCredentialsSubmitting(false);
    }
  };

  // Home Screen Feature Stepper & Mandatory Agreement States
  const [homeStep, setHomeStep] = useState<1 | 2 | 3 | 4>(() => {
    try {
      const pendingTs = Number(
        sessionStorage.getItem('google_login_redirect_pending') ||
          localStorage.getItem('google_login_redirect_pending') ||
          '0'
      );
      if (pendingTs > 0 && Date.now() - pendingTs < 10 * 60 * 1000) {
        return 4;
      }
    } catch {}
    return 1;
  });
  const [maxUnlockedHomeStep, setMaxUnlockedHomeStep] = useState<number>(() => {
    try {
      const pendingTs = Number(
        sessionStorage.getItem('google_login_redirect_pending') ||
          localStorage.getItem('google_login_redirect_pending') ||
          '0'
      );
      if (pendingTs > 0 && Date.now() - pendingTs < 10 * 60 * 1000) {
        return 4;
      }
    } catch {}
    return 1;
  });
  const [channelRulesAgreed, setChannelRulesAgreed] = useState<boolean>(() => {
    try {
      const pendingTs = Number(
        sessionStorage.getItem('google_login_redirect_pending') ||
          localStorage.getItem('google_login_redirect_pending') ||
          '0'
      );
      if (pendingTs > 0 && Date.now() - pendingTs < 10 * 60 * 1000) {
        return localStorage.getItem('user_channel_rules_agreed') === 'true';
      }
    } catch {}
    return false;
  });
  const [viewAllFeaturesMode, setViewAllFeaturesMode] = useState<boolean>(false);
  const [showEmailLoginForm, setShowEmailLoginForm] = useState<boolean>(false);
  const [customLoginEmail, setCustomLoginEmail] = useState<string>('');

  const googleTokenClientRef = useRef<any>(null);
  const channelRulesAgreedRef = useRef<boolean>(channelRulesAgreed);
  channelRulesAgreedRef.current = channelRulesAgreed;
  const googleSignInLockRef = useRef<boolean>(false);

  // Pre-initialize ONLY the OAuth2 Token Client (never auto-trigger Chrome floating One-Tap/FedCM prompt).
  // Google Sign-In stays strictly blocked until the user explicitly ticks the channel rules checkbox.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const oAuthClientId =
      (FIREBASE_CONFIG as any)?.oAuthClientId ||
      '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';

    let cancelled = false;
    let attempts = 0;

    const initGsi = () => {
      if (cancelled) return;
      const gAccounts = (window as any).google?.accounts;
      if (!gAccounts) {
        if (attempts < 10) {
          attempts++;
          setTimeout(initGsi, 600);
        }
        return;
      }

      // Explicitly disable & cancel Chrome auto One-Tap / FedCM floating popup so double popups
      // or bypassing the rules checkbox can NEVER happen.
      if (gAccounts.id) {
        try {
          gAccounts.id.disableAutoSelect?.();
          gAccounts.id.cancel?.();
        } catch {}
      }

      // Pre-initialize OAuth2 Token Client so onClick calls requestAccessToken() SYNCHRONOUSLY inside click gesture
      if (gAccounts.oauth2 && !googleTokenClientRef.current) {
        try {
          googleTokenClientRef.current = gAccounts.oauth2.initTokenClient({
            client_id: oAuthClientId,
            scope: 'email profile openid',
            callback: async (tokenResponse: any) => {
              if (!channelRulesAgreedRef.current) {
                googleSignInLockRef.current = false;
                setIsLoggingIn(false);
                setLoginErrorMsg('कृपया पहले चैनल दिशा-निर्देशों की सहमति के चेकबॉक्स को टिक करें।');
                return;
              }
              if (tokenResponse?.access_token) {
                try {
                  setIsLoggingIn(true);
                  safeLocalStorageSet('google_access_token', tokenResponse.access_token);
                  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                  });
                  const userData = await res.json();
                  if (userData?.email) {
                    await handleGoogleSuccessRef.current(
                      userData.email,
                      userData.name,
                      userData.picture,
                      tokenResponse.access_token
                    );
                    googleSignInLockRef.current = false;
                    return;
                  }
                } catch (fetchErr) {
                  console.warn('Google userinfo fetch error, trying backend verification:', fetchErr);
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
                        await handleGoogleSuccessRef.current(
                          srvData.user.email,
                          srvData.user.name,
                          srvData.user.photoUrl || srvData.user.avatar,
                          tokenResponse.access_token
                        );
                        googleSignInLockRef.current = false;
                        return;
                      }
                    }
                  } catch {}
                }
              }
              googleSignInLockRef.current = false;
              setIsLoggingIn(false);
            },
            error_callback: (error: any) => {
              console.warn('Google OAuth2 popup status:', error);
              googleSignInLockRef.current = false;
              if (error?.type === 'popup_closed') {
                setIsLoggingIn(false);
                return;
              }
              if (error?.type === 'popup_failed_to_open') {
                setIsPopupBlocked(true);
                setLoginErrorMsg(
                  'ब्राउज़र पॉप-अप अवरोधक सक्रिय है। कृपया नीचे दिए गए "Google से लॉगिन करें" बटन पर टैप करें या Chrome में पॉप-अप की अनुमति दें।'
                );
              } else {
                setIsPopupBlocked(true);
                setLoginErrorMsg('Google लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।');
              }
              setIsLoggingIn(false);
            },
          });
        } catch (oauthInitErr) {
          console.warn('Error pre-initializing GIS OAuth2 token client:', oauthInitErr);
        }
      }
    };

    initGsi();
    return () => {
      cancelled = true;
    };
  }, [homeStep]);

  const handleToggleRulesAgreement = () => {
    const nextVal = !channelRulesAgreed;
    setChannelRulesAgreed(nextVal);
    channelRulesAgreedRef.current = nextVal;
    if (!nextVal) {
      setIsPopupBlocked(false);
      setLoginErrorMsg('');
      try {
        (window as any).google?.accounts?.id?.cancel?.();
      } catch {}
    }
    try {
      localStorage.setItem('user_channel_rules_agreed', String(nextVal));
    } catch {}
  };

  // Step 2: Channel & Reporter Details States
  const savedProfileStr = typeof window !== 'undefined' ? localStorage.getItem('user_channel_profile') : null;
  const initialProfile: Partial<ChannelProfile> = (savedProfileStr && savedProfileStr !== 'null') ? (JSON.parse(savedProfileStr) || {}) : {};
  const subscription = getUserSubscription();

  const [accountType, setAccountType] = useState<'channel' | 'reporter'>(() => {
    const existing = initialProfile?.accountType || (currentUser as any)?.accountType;
    return existing === 'reporter' ? 'reporter' : 'channel';
  });

  const [detailFullName, setDetailFullName] = useState<string>(
    currentUser?.name || initialProfile.fullName || ''
  );
  const [reportingDistrict, setReportingDistrict] = useState<string>(
    currentUser?.district || initialProfile.district || ''
  );
  const [reportingState, setReportingState] = useState<string>(() => {
    const rawState = (currentUser?.state || initialProfile.state || '').trim();
    if (rawState) return rawState;
    const rawDist = (currentUser?.district || initialProfile.district || '').trim();
    return inferStateFromDistrict(rawDist) || 'मध्य प्रदेश';
  });
  const [detailCityName, setDetailCityName] = useState<string>(
    currentUser?.city || (initialProfile as any)?.city || ''
  );
  const [reporterDesignation, setReporterDesignation] = useState<string>(
    currentUser?.designation || (initialProfile as any)?.designation || ''
  );

  // Permanent Primary Mobile Number
  const [primaryMobileNumber, setPrimaryMobileNumber] = useState<string>(
    subscription.primaryMobile || initialProfile.mobileNumber || ''
  );
  const [whatsappCountryCode, setWhatsappCountryCode] = useState<string>('+91');
  const [whatsappOtp, setWhatsappOtp] = useState<string>('');
  const [whatsappVerificationId, setWhatsappVerificationId] = useState<string>('');
  const [isWhatsappVerified, setIsWhatsappVerified] = useState<boolean>(
    Boolean(subscription.isMobileLocked || initialProfile.whatsappVerified || (subscription.primaryMobile && subscription.primaryMobile.length === 10))
  );
  const [verifiedWhatsappNumber, setVerifiedWhatsappNumber] = useState<string>(
    subscription.primaryMobile || initialProfile.mobileNumber || ''
  );
  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [otpCooldown, setOtpCooldown] = useState<number>(0);
  const [otpStatusMsg, setOtpStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const handleSendWhatsAppOtp = async () => {
    setOtpStatusMsg(null);
    const cleanDigits = primaryMobileNumber.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length !== 10) {
      setOtpStatusMsg({ type: 'error', text: 'कृपया वैध 10-अंकों का WhatsApp नंबर दर्ज करें।' });
      return;
    }
    setIsSendingOtp(true);
    try {
      const activeEmail = (currentUser?.email || tempRegisteredUser?.email || '').toLowerCase().trim();
      const res = await fetch(getApiUrl('/api/auth/send-whatsapp-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanDigits,
          countryCode: whatsappCountryCode,
          purpose: 'signup',
          email: activeEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setWhatsappVerificationId(data.verificationId);
        setOtpSent(true);
        setOtpCooldown(data.cooldownSeconds || 60);
        setOtpStatusMsg({ type: 'success', text: '✅ आपके WhatsApp पर 6-अंकों का OTP भेज दिया गया है।' });
      } else {
        const errorText = data.error || 'WhatsApp OTP भेजने में विफल।';
        setOtpStatusMsg({ type: 'error', text: `⚠️ ${errorText}` });
      }
    } catch (err: any) {
      setOtpStatusMsg({ type: 'error', text: `⚠️ सर्वर कनेक्शन त्रुटि: ${err.message || 'OTP भेजा नहीं जा सका।'}` });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyWhatsAppOtp = async () => {
    setOtpStatusMsg(null);
    const cleanDigits = primaryMobileNumber.replace(/\D/g, '').slice(-10);
    const cleanOtp = whatsappOtp.trim();
    if (!whatsappVerificationId) {
      setOtpStatusMsg({ type: 'error', text: 'कृपया पहले OTP भेजें।' });
      return;
    }
    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      setOtpStatusMsg({ type: 'error', text: 'कृपया 6-अंकों का सही OTP दर्ज करें।' });
      return;
    }
    setIsVerifyingOtp(true);
    try {
      const activeEmail = (currentUser?.email || tempRegisteredUser?.email || '').toLowerCase().trim();
      const res = await fetch(getApiUrl('/api/auth/verify-whatsapp-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationId: whatsappVerificationId,
          phone: cleanDigits,
          otp: cleanOtp,
          email: activeEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        setIsWhatsappVerified(true);
        setVerifiedWhatsappNumber(cleanDigits);
        setOtpStatusMsg({ type: 'success', text: '🎉 बधाई! आपका WhatsApp नंबर सफलतापूर्वक सत्यापित हो गया है।' });
        setStep2ErrorMsg('');
      } else {
        const errorText = data.error || 'अमान्य OTP।';
        setOtpStatusMsg({ type: 'error', text: `⚠️ ${errorText}` });
      }
    } catch (err: any) {
      setOtpStatusMsg({ type: 'error', text: `⚠️ सत्यापन त्रुटि: ${err.message || 'OTP सत्यापित नहीं हो सका।'}` });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const [detailChannelNameHi, setDetailChannelNameHi] = useState<string>(
    initialProfile.channelNameHi || ''
  );
  const [detailChannelNameEn, setDetailChannelNameEn] = useState<string>(
    initialProfile.channelNameEn || ''
  );
  const [detailChannelLogoUrl, setDetailChannelLogoUrl] = useState<string>(
    initialProfile.channelLogoUrl || ''
  );
  const [detailChannelLogoGifUrl, setDetailChannelLogoGifUrl] = useState<string>(
    initialProfile.channelLogoGifUrl || ''
  );
  const [detailChannelLogoType, setDetailChannelLogoType] = useState<'png' | 'gif'>(
    initialProfile.channelLogoType || 'png'
  );

  // Validation Error State for Step 2 setup
  const [step2ErrorMsg, setStep2ErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [socialIcons, setSocialIcons] = useState({
    youtube: initialProfile?.socialIcons?.youtube ?? true,
    facebook: initialProfile?.socialIcons?.facebook ?? true,
    instagram: initialProfile?.socialIcons?.instagram ?? true,
    twitter: initialProfile?.socialIcons?.twitter ?? false,
    linkedin: initialProfile?.socialIcons?.linkedin ?? false,
  });

  const [username, setUsername] = useState<string>(initialProfile.username || '');
  const [isUsernameCustomized, setIsUsernameCustomized] = useState<boolean>(false);

  // Graphic display contact number & visibility toggle (shown at bottom)
  const [graphicContactNumber, setGraphicContactNumber] = useState<string>(
    initialProfile.mobileNumber || subscription.primaryMobile || ''
  );
  const [showMobileNumber, setShowMobileNumber] = useState<boolean>(
    initialProfile.showMobileNumber !== undefined ? initialProfile.showMobileNumber : true
  );

  const [websiteUrl, setWebsiteUrl] = useState<string>(
    initialProfile.websiteUrl || ''
  );
  const [tempRegisteredUser, setTempRegisteredUser] = useState<ReporterUser | null>(null);
  const [isGoogleLoggedIn, setIsGoogleLoggedIn] = useState<boolean>(false);

  const clearCachedGoogleSession = async () => {
    try {
      const prevGoogleToken = localStorage.getItem('google_access_token') || '';
      const gAccounts = (window as any).google?.accounts;
      if (gAccounts?.id) {
        try {
          gAccounts.id.disableAutoSelect?.();
          gAccounts.id.cancel?.();
        } catch {}
      }
      if (prevGoogleToken && gAccounts?.oauth2?.revoke) {
        try {
          gAccounts.oauth2.revoke(prevGoogleToken, () => {});
        } catch {}
      }
      googleTokenClientRef.current = null;
      googleSignInLockRef.current = false;
      sessionStorage.setItem('force_google_account_select', '1');
      sessionStorage.removeItem('google_login_redirect_pending');

      const keysToClear = [
        'ai_news_user',
        'reporter_auth_session',
        'firebase_id_token',
        'google_access_token',
        'ai_news_auth_token',
        'auth_token',
        'google_login_redirect_pending',
      ];
      keysToClear.forEach((k) => {
        safeLocalStorageRemove(k);
        try { sessionStorage.removeItem(k); } catch {}
      });
      safeLocalStorageSet('user_explicitly_logged_out', 'true');
      safeLocalStorageSet('auth_current_step', '1');
    } catch {}
    try {
      (window as any).AndroidBridge?.signOutGoogle?.();
    } catch {}
    try {
      await signOut(auth);
    } catch {}
  };

  const handleSwitchGoogleEmail = async () => {
    await clearCachedGoogleSession();
    setTempRegisteredUser(null);
    setIsGoogleLoggedIn(false);
    setSetupWizardStep(1);
    setCurrentStep(1);
    onSwitchAccount?.();
  };

  const handleBackToHome = async () => {
    try {
      safeLocalStorageRemove('show_auth_welcome_screen');
    } catch {}
    await clearCachedGoogleSession();
    setTempRegisteredUser(null);
    setIsGoogleLoggedIn(false);
    setSetupWizardStep(1);
    setCurrentStep(1);
    if (onBackToHome) {
      onBackToHome();
    } else {
      onClose?.();
    }
  };

  // Logo Cropper Modal & File Inputs
  const [isCropperOpen, setIsCropperOpen] = useState<boolean>(false);
  const [cropperRawImage, setCropperRawImage] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gifFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-save onboarding draft so leaving midway retains progress
  useEffect(() => {
    const activeEmail = (currentUser?.email || tempRegisteredUser?.email || '').toLowerCase().trim();
    if (activeEmail && currentStep === 2) {
      const draftObj = {
        fullName: detailFullName,
        district: reportingDistrict,
        city: detailCityName,
        designation: reporterDesignation,
        channelNameHi: detailChannelNameHi,
        channelNameEn: detailChannelNameEn,
        username,
        mobileNumber: primaryMobileNumber,
        graphicContactNumber,
        channelLogoUrl: (detailChannelLogoUrl && detailChannelLogoUrl.startsWith('data:image/') && detailChannelLogoUrl.length > 50000) ? '' : detailChannelLogoUrl,
        channelLogoGifUrl: (detailChannelLogoGifUrl && detailChannelLogoGifUrl.startsWith('data:image/') && detailChannelLogoGifUrl.length > 50000) ? '' : detailChannelLogoGifUrl,
        channelLogoType: detailChannelLogoType,
        websiteUrl,
        acceptedTerms,
        whatsappMarketingConsent,
      };
      try {
        safeLocalStorageSet(`onboarding_draft_${activeEmail}`, JSON.stringify(draftObj));
      } catch {}
    }
  }, [
    detailFullName,
    reportingDistrict,
    detailCityName,
    reporterDesignation,
    detailChannelNameHi,
    detailChannelNameEn,
    username,
    primaryMobileNumber,
    graphicContactNumber,
    detailChannelLogoUrl,
    detailChannelLogoGifUrl,
    detailChannelLogoType,
    websiteUrl,
    acceptedTerms,
    whatsappMarketingConsent,
    currentStep,
    currentUser,
    tempRegisteredUser,
  ]);

  // Sync user details if currentUser updates
  useEffect(() => {
    if (currentUser) {
      if (!detailFullName && currentUser.name) setDetailFullName(currentUser.name);
      if (currentUser.district && !reportingDistrict) setReportingDistrict(currentUser.district);
      if ((currentUser as any).city && !detailCityName) setDetailCityName((currentUser as any).city);
      if ((currentUser as any).designation && !reporterDesignation) setReporterDesignation((currentUser as any).designation);
    }
  }, [currentUser]);

  // Clean website input by stripping protocol and www (without trimming mid-typing on mobile)
  const handleWebsiteChange = (val: string) => {
    const cleaned = val
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '');
    setWebsiteUrl(cleaned);
  };

  // Optional GIF logo upload handler
  const handleGifUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        setDetailChannelLogoGifUrl(result);
        setDetailChannelLogoType('gif');
      };
      reader.readAsDataURL(file);
    }
  };



  // Helper to generate a clean username strictly from display name (never from Google email)
  const generateSafeUsernameFromName = (displayName?: string, channelName?: string): string => {
    let base = '';
    if (displayName && typeof displayName === 'string') {
      const clean = displayName.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().trim();
      if (clean.length >= 3) base = clean.slice(0, 16);
    }
    if (!base && channelName && typeof channelName === 'string') {
      const clean = channelName.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().trim();
      if (clean.length >= 3) base = clean.slice(0, 16);
    }
    if (!base) base = 'reporter';
    base = base.replace(/@.*$/, '').replace(/\..*$/, '');
    return base || 'reporter';
  };

  // 1. Google User Success Handler (Handles Existing User vs New Google User -> Direct Home Feed)
  const handleGoogleUserSuccess = async (email: string, name?: string, picture?: string, idToken?: string, overrideTotp?: string) => {
    googleSignInLockRef.current = false;
    safeLocalStorageRemove('user_explicitly_logged_out');
    safeLocalStorageRemove('show_auth_welcome_screen');
    try {
      sessionStorage.removeItem('google_login_redirect_pending');
      localStorage.removeItem('google_login_redirect_pending');
    } catch {}
    const cleanEmail = email.toLowerCase().trim();

    const isSuper = isUserSuperAdmin(cleanEmail);
    let isAssignedAdmin = false;
    try {
      const users = getPlanUsers();
      const matched = users.find((u) => u.email.toLowerCase().trim() === cleanEmail);
      if (matched && (matched.role === 'admin' || matched.role === 'superadmin')) {
        isAssignedAdmin = true;
      }
    } catch {}
    const isAdmin = isSuper || isAssignedAdmin;

    // 0. Exchange Google / Firebase token with backend /api/auth/login FIRST so we immediately obtain
    //    an authoritative HMAC session token + cloud profile (works for JWT ID tokens AND ya29.* OAuth access tokens)
    const userProfileKey = `user_profile_${cleanEmail}`;
    let serverProfile: any = null;
    let isAccountBlocked = localStorage.getItem(`user_blocked_${cleanEmail}`) === 'true';
    let serverLoginSaysComplete = false;

    const rawExchangeTok =
      idToken ||
      safeLocalStorageGet('firebase_id_token') ||
      safeLocalStorageGet('google_id_token') ||
      safeLocalStorageGet('google_access_token') ||
      getAuthToken() ||
      '';
    const isGoogleAccessTok = Boolean(rawExchangeTok && rawExchangeTok.startsWith('ya29.'));
    const canExchangeTok = Boolean(
      rawExchangeTok && (isGoogleAccessTok || !isTokenExpired(rawExchangeTok))
    );

    if (canExchangeTok) {
      try {
        const loginRes = await fetch(getApiUrl('/api/auth/login'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${rawExchangeTok}`,
          },
          body: JSON.stringify({
            identifier: cleanEmail,
            email: cleanEmail,
            firebaseToken: isGoogleAccessTok ? undefined : rawExchangeTok,
            idToken: isGoogleAccessTok ? undefined : rawExchangeTok,
            accessToken: isGoogleAccessTok ? rawExchangeTok : undefined,
            ...(overrideTotp ? { totpCode: overrideTotp } : {}),
            profileData: {
              email: cleanEmail,
              name: name || undefined,
            },
          }),
        });
        if (loginRes.status === 403) {
          const blockedData = await loginRes.json().catch(() => ({}));
          if (blockedData?.isBlocked || blockedData?.user?.isBlocked) {
            isAccountBlocked = true;
            if (blockedData?.user) serverProfile = blockedData.user;
          }
        } else if (loginRes.ok || loginRes.status === 401) {
          const loginData = await loginRes.json().catch(() => ({}));
          if (loginData?.requiresTotp) {
            setIsLoggingIn(false);
            setGoogleTotpPending({
              email: cleanEmail,
              name,
              picture,
              idToken: rawExchangeTok || idToken,
              message: loginData.message,
              error: loginData.error,
            });
            return;
          }
          if (loginRes.ok) {
            setGoogleTotpPending(null);
            setGoogleTotpInput('');
            if (loginData?.token) {
              setAuthToken(loginData.token);
              safeLocalStorageSet('reporter_auth_token', loginData.token);
              safeLocalStorageSet('auth_token', loginData.token);
            }
            if (loginData?.isBlocked || loginData?.user?.isBlocked) {
              isAccountBlocked = true;
            }
            if (loginData?.isProfileComplete) {
              serverLoginSaysComplete = true;
            }
            if (loginData?.user) {
              serverProfile = {
                ...loginData.user,
                isProfileComplete: Boolean(loginData.isProfileComplete || loginData.user.isProfileComplete),
              };
            }
          }
        }
      } catch (ex) {
        console.warn('[AUTH] Initial /api/auth/login exchange note:', ex);
      }
    }

    // 0b. Hydrate full Server Database Profile across devices (now authenticated with session token!)
    try {
      const authTok = getAuthToken();
      const headers: Record<string, string> = {};
      if (authTok) headers['Authorization'] = `Bearer ${authTok}`;
      const res = await fetch(getApiUrl(`/api/user-profile?email=${encodeURIComponent(cleanEmail)}`), { headers });
      if (res.ok) {
        const data = await res.json();
        const prof = data?.profile !== undefined ? data.profile : (data?.email || data?.username ? data : null);
        if (prof) {
          serverProfile = serverProfile ? { ...serverProfile, ...prof } : prof;
          if (prof.isBlocked || data.isBlocked) {
            isAccountBlocked = true;
          }
        }
      }
    } catch {}

    if (!serverProfile) {
      try {
        const uRes = await fetch(getApiUrl('/api/users'));
        if (uRes.ok) {
          const uList = await uRes.json();
          if (Array.isArray(uList)) {
            const found = uList.find((u: any) => u.email && u.email.toLowerCase().trim() === cleanEmail);
            if (found) {
              serverProfile = {
                fullName: found.fullName || found.name,
                username: found.username,
                channelNameHi: found.channelNameHi || found.channelName,
                channelNameEn: found.channelNameEn,
                channelLogoUrl: found.channelLogoUrl,
                channelLogoPngUrl: found.channelLogoPngUrl || found.channelLogoUrl,
                channelLogoGifUrl: found.channelLogoGifUrl,
                channelLogoType: found.channelLogoType || 'png',
                mobileNumber: found.mobileNumber || found.mobile,
                whatsappNumber: found.whatsappNumber || found.mobileNumber || found.mobile,
                district: found.district,
                websiteUrl: found.websiteUrl,
                role: found.role,
                tier: found.tier,
                isBlocked: Boolean(found.isBlocked),
                isProfileComplete: found.isProfileComplete,
                whatsappMarketingConsent: found.whatsappMarketingConsent,
                createdAt: found.createdAt,
                trialStartedAt: found.trialStartedAt,
                trialEndsAt: found.trialEndsAt,
                expiresAt: found.expiresAt,
                isTrialExpired: found.isTrialExpired,
                hasActivePaidPlan: found.hasActivePaidPlan,
              };
              if (found.isBlocked) {
                isAccountBlocked = true;
              }
            }
          }
        }
      } catch {}
    }

    // Persist authoritative trial timestamps from serverProfile if present so re-login NEVER restarts an existing or expired 3-day trial
    if (serverProfile?.trialStartedAt || serverProfile?.createdAt) {
      const authoritativeStart = Number(serverProfile.trialStartedAt || serverProfile.createdAt);
      if (authoritativeStart > 0) {
        safeLocalStorageSet(`user_trial_start_${cleanEmail}`, String(authoritativeStart));
        safeLocalStorageSet('ai_news_maker_trial_start', String(authoritativeStart));
        const max3DayEnds = authoritativeStart + 3 * 24 * 60 * 60 * 1000;
        const authoritativeEnds = serverProfile.trialEndsAt
          ? Math.min(Number(serverProfile.trialEndsAt), max3DayEnds)
          : max3DayEnds;
        safeLocalStorageSet(`user_trial_ends_${cleanEmail}`, String(authoritativeEnds));
        if (!serverProfile.hasActivePaidPlan && (!serverProfile.tier || serverProfile.tier === 'basic')) {
          safeLocalStorageSet('ai_news_maker_plan_expires_at', String(authoritativeEnds));
          if (serverProfile.isTrialExpired || Date.now() >= authoritativeEnds) {
            safeLocalStorageSet(`user_trial_expired_${cleanEmail}`, 'true');
            safeLocalStorageSet('user_trial_expired', 'true');
          } else {
            safeLocalStorageRemove(`user_trial_expired_${cleanEmail}`);
            safeLocalStorageRemove('user_trial_expired');
          }
        }
      }
    }

    // =========================================================================
    // PART 4B SPECIAL RULE: Blocked Account Protection (e.g. riturajtomarorchha@gmail.com)
    // Blocked accounts must NEVER be unblocked or redirected to Signup/Onboarding!
    // =========================================================================
    if (isAccountBlocked) {
      safeLocalStorageSet(`user_blocked_${cleanEmail}`, 'true');
      const blockedUser: ReporterUser = {
        username: serverProfile?.username || generateSafeUsernameFromName(name || serverProfile?.fullName),
        name: serverProfile?.fullName || serverProfile?.name || name || 'यूज़र',
        role: serverProfile?.role || 'user',
        district: serverProfile?.district || 'डिजिटल डेस्क',
        email: cleanEmail,
        avatarUrl: picture,
        isBlocked: true,
      };
      safeLocalStorageSet('reporter_auth_session', JSON.stringify(blockedUser));
      safeLocalStorageSet(`channel_profile_locked_${cleanEmail}`, 'true');
      safeLocalStorageRemove('auth_current_step');
      window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: blockedUser }));
      setIsLoggingIn(false);
      onLoginSuccess(blockedUser);
      return;
    }

    // 1. Check known registered users dictionary
    const knownProfile = KNOWN_REGISTERED_USERS[cleanEmail];

    // 2. Check local storage for user profile & onboarding flag
    const userSpecificProfileStr = localStorage.getItem(userProfileKey);
    let parsedProfile: any = null;
    if (userSpecificProfileStr) {
      try {
        parsedProfile = JSON.parse(userSpecificProfileStr);
      } catch {
        parsedProfile = null;
      }
    }

    const isInvalidChannelPlaceholder = (val?: string) => {
      const clean = (val || '').trim();
      if (!clean) return true;
      const lower = clean.toLowerCase();
      return (
        lower === 'incomplete' ||
        lower === 'pending' ||
        lower === 'null' ||
        lower === 'undefined' ||
        clean === 'एआई न्यूज़ मेकर' ||
        lower === 'ai news maker'
      );
    };

    const isInvalidLogoPlaceholder = (url?: string) => {
      const clean = (url || '').trim();
      if (!clean) return true;
      return clean === '/assets/ai_news_maker_logo.png' || clean.endsWith('/ai_news_maker_logo.png');
    };

    const checkStrictCompletedProfile = (prof: any) => {
      if (!prof) return false;
      const isReporter = prof.accountType === 'reporter';
      const fullName = (prof.fullName || prof.name || '').trim();
      const chName = (prof.channelNameHi || prof.channelName || fullName || '').trim();
      const chLogo = (prof.channelLogoUrl || prof.channelLogoPngUrl || '').trim();
      const mob = String(prof.whatsappNumber || prof.mobileNumber || prof.mobile || '').replace(/\D/g, '').slice(-10);
      const isWaVerified =
        prof.whatsappVerified === true ||
        Boolean(prof.whatsappVerifiedAt) ||
        prof.isProfileComplete === true;
      const hasLocation = Boolean(prof.district || prof.state || prof.location || prof.defaultLocation);

      if (isReporter) {
        return Boolean(fullName || chName) && hasLocation && mob.length === 10 && isWaVerified;
      }

      return (
        !isInvalidChannelPlaceholder(chName) &&
        !isInvalidLogoPlaceholder(chLogo) &&
        mob.length === 10 &&
        isWaVerified
      );
    };

    // An existing completed user is either an Admin/SuperAdmin, a server-verified completed user, a known static verified profile, or a user who completed Channel Name + Logo + WhatsApp OTP verification
    const isExistingUser = Boolean(
      (isAdmin && !cleanEmail.includes('reporter')) ||
      serverLoginSaysComplete ||
      checkStrictCompletedProfile(serverProfile) ||
      checkStrictCompletedProfile(parsedProfile) ||
      Boolean(knownProfile)
    );

    if (isExistingUser) {
      // EXISTING user: direct Home
      // Strictly preserve custom logos in Firebase Storage / uploads - NEVER overwrite with default placeholder
      const candidateLogo =
        serverProfile?.channelLogoUrl ||
        serverProfile?.channelLogoPngUrl ||
        parsedProfile?.channelLogoUrl ||
        parsedProfile?.channelLogoPngUrl ||
        knownProfile?.channelLogoUrl ||
        '';

      const existingLogo = candidateLogo || (isAdmin ? '/assets/breaking_news_wala_logo.png' : '');

      const isBreakingNewsWala = cleanEmail === 'breakingnewswala.com@gmail.com';
      const isAiNewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';

      // Username must be independent of email address
      const recoveredUsername =
        serverProfile?.username ||
        parsedProfile?.username ||
        knownProfile?.username ||
        (isBreakingNewsWala
          ? 'breakingnewswala'
          : (isAiNewsAdmin
              ? 'AI News Maker'
              : generateSafeUsernameFromName(name || serverProfile?.fullName || parsedProfile?.fullName, serverProfile?.channelNameEn)));

      const effectiveDist = (serverProfile?.district && serverProfile.district.trim() !== 'सेंट्रल डेस्क / भोपाल')
        ? serverProfile.district.trim()
        : (parsedProfile?.district || knownProfile?.district || (isBreakingNewsWala ? 'भोपाल' : (isAiNewsAdmin ? 'हेडक्वार्टर सेंट्रल डेस्क' : 'डिजिटल डेस्क')));
      const effectiveState = (serverProfile?.state || parsedProfile?.state || inferStateFromDistrict(effectiveDist) || '').trim();
      const effectiveDefaultLoc = (serverProfile?.defaultLocation || parsedProfile?.defaultLocation || `${effectiveDist}${effectiveState ? `, ${effectiveState}` : ''}`).trim();
      const effectiveAccType: 'channel' | 'reporter' = (serverProfile?.accountType || parsedProfile?.accountType || 'channel') === 'reporter' ? 'reporter' : 'channel';

      const finalProfile: ChannelProfile = {
        fullName: serverProfile?.fullName || (isBreakingNewsWala ? 'मुख्य संपादक' : (isAiNewsAdmin ? 'सुपर एडमिन (Super Admin)' : (name || (isAdmin ? 'एडमिन' : 'संपादक')))),
        district: effectiveDist,
        state: effectiveState,
        location: effectiveDefaultLoc,
        defaultLocation: effectiveDefaultLoc,
        accountType: effectiveAccType,
        channelNameHi: serverProfile?.channelNameHi || (isBreakingNewsWala ? 'ब्रेकिंग न्यूज़ वाला' : (isAiNewsAdmin ? 'एआई न्यूज़ मेकर' : (parsedProfile?.channelNameHi || knownProfile?.channelNameHi || 'एआई न्यूज़ मेकर'))),
        channelNameEn: serverProfile?.channelNameEn || (isBreakingNewsWala ? 'BREAKING NEWS WALA' : (isAiNewsAdmin ? 'AI News Maker' : (parsedProfile?.channelNameEn || knownProfile?.channelNameEn || 'AI News Maker'))),
        channelLogoUrl: existingLogo || (isBreakingNewsWala ? '/assets/breaking_news_wala_logo.png' : (isAiNewsAdmin ? '/assets/ai_news_maker_logo.png' : '')),
        channelLogoPngUrl: (existingLogo && !existingLogo.includes('.gif')) ? existingLogo : (serverProfile?.channelLogoPngUrl || ''),
        channelLogoGifUrl: serverProfile?.channelLogoGifUrl || (existingLogo && existingLogo.includes('.gif') ? existingLogo : ''),
        channelLogoType: serverProfile?.channelLogoType || parsedProfile?.channelLogoType || knownProfile?.channelLogoType || 'png',
        socialIcons: {
          youtube: true,
          facebook: true,
          instagram: true,
          twitter: Boolean(serverProfile?.socialIcons?.twitter ?? serverProfile?.socialIcons?.x ?? parsedProfile?.socialIcons?.twitter ?? parsedProfile?.socialIcons?.x ?? false),
          x: Boolean(serverProfile?.socialIcons?.x ?? serverProfile?.socialIcons?.twitter ?? parsedProfile?.socialIcons?.x ?? parsedProfile?.socialIcons?.twitter ?? false),
          linkedin: Boolean(serverProfile?.socialIcons?.linkedin ?? parsedProfile?.socialIcons?.linkedin ?? false),
          whatsapp: true,
          telegram: false,
        },
        username: recoveredUsername,
        mobileNumber: serverProfile?.mobileNumber || parsedProfile?.mobileNumber || knownProfile?.mobileNumber || primaryMobileNumber || '',
        whatsappNumber: serverProfile?.whatsappNumber || serverProfile?.mobileNumber || parsedProfile?.whatsappNumber || parsedProfile?.mobileNumber || knownProfile?.mobileNumber || primaryMobileNumber || '',
        whatsappDisplayNumber: serverProfile?.whatsappDisplayNumber || parsedProfile?.whatsappDisplayNumber || (isSuper ? '9669802408' : (serverProfile?.whatsappNumber || '')),
        whatsappVerified: true,
        whatsappVerifiedAt: serverProfile?.whatsappVerifiedAt || parsedProfile?.whatsappVerifiedAt || Date.now(),
        showMobileNumber: true,
        websiteUrl: serverProfile?.websiteUrl || (isBreakingNewsWala ? 'breakingnewswala.com' : (isAiNewsAdmin ? 'ainewsmaker.online' : (parsedProfile?.websiteUrl || knownProfile?.websiteUrl || ''))),
        whatsappMarketingConsent: serverProfile?.whatsappMarketingConsent ?? parsedProfile?.whatsappMarketingConsent ?? false,
        whatsappMarketingConsentAt: serverProfile?.whatsappMarketingConsentAt ?? parsedProfile?.whatsappMarketingConsentAt ?? null,
        whatsappMarketingConsentPhone: serverProfile?.whatsappMarketingConsentPhone ?? parsedProfile?.whatsappMarketingConsentPhone ?? null,
        isProfileComplete: true,
      };

      const googleUser: ReporterUser = {
        username: finalProfile.username || '',
        name: finalProfile.fullName || name || 'यूज़र',
        role: isSuper ? 'superadmin' : (isAdmin ? 'admin' : (serverProfile?.role || 'user')),
        district: finalProfile.district || 'डिजिटल डेस्क',
        state: finalProfile.state,
        defaultLocation: finalProfile.defaultLocation,
        accountType: finalProfile.accountType,
        email: cleanEmail,
        avatarUrl: picture, // Avatar photo only, NEVER channel logo
      };

      if (isAdmin) {
        setAdminSystemMode('admin');
      } else {
        safeLocalStorageSet(`channel_profile_locked_${cleanEmail}`, 'true');
        safeLocalStorageRemove('is_channel_profile_locked');
        finalProfile.isLocked = true;
      }

      safeLocalStorageSet('reporter_auth_session', JSON.stringify(googleUser));
      safeLocalStorageSet('user_channel_profile', JSON.stringify(finalProfile));
      safeLocalStorageSet(`user_profile_${cleanEmail}`, JSON.stringify(finalProfile));
      safeLocalStorageSet(`onboarding_completed_${cleanEmail}`, 'true');
      safeLocalStorageSet('is_onboarding_completed', 'true');
      safeLocalStorageRemove('auth_current_step');
      
      const candidateTok = idToken ||
        (safeLocalStorageGet('google_id_token') && !isTokenExpired(safeLocalStorageGet('google_id_token') || '')
          ? safeLocalStorageGet('google_id_token')
          : '') ||
        safeLocalStorageGet('google_access_token') ||
        getAuthToken();
      const candIsAccess = Boolean(candidateTok && candidateTok.startsWith('ya29.'));

      if (candidateTok && (candIsAccess || !isTokenExpired(candidateTok)) && !getAuthToken()) {
        try {
          const loginRes = await fetch(getApiUrl('/api/auth/login'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${candidateTok}`,
            },
            body: JSON.stringify({
              identifier: cleanEmail,
              firebaseToken: candIsAccess ? undefined : candidateTok,
              idToken: candIsAccess ? undefined : candidateTok,
              accessToken: candIsAccess ? candidateTok : undefined,
              profileData: {
                email: cleanEmail,
                name: googleUser.name,
                username: finalProfile.username,
                district: finalProfile.district,
                whatsappDisplayNumber: (finalProfile as any).whatsappDisplayNumber,
                whatsappNumber: finalProfile.whatsappNumber,
                socialIcons: finalProfile.socialIcons,
              },
            }),
          });
          if (loginRes.ok) {
            const d = await loginRes.json();
            if (d && d.token) {
              setAuthToken(d.token);
              safeLocalStorageSet('reporter_auth_token', d.token);
              safeLocalStorageSet('auth_token', d.token);
            }
          }
        } catch (ex) {
          console.warn('[AUTH] Session token exchange note:', ex);
        }
      }
      ensureAuthToken().catch(() => {});

      const preservedTier = isAdmin ? 'ultra' : (serverProfile?.tier || parsedProfile?.tier || 'basic');
      const preservedTrialStart = Number(serverProfile?.trialStartedAt || serverProfile?.createdAt || parsedProfile?.trialStartedAt || parsedProfile?.createdAt || 0) || undefined;
      const preservedTrialEnds = Number(serverProfile?.trialEndsAt || parsedProfile?.trialEndsAt || 0) || (preservedTrialStart ? preservedTrialStart + 3 * 24 * 60 * 60 * 1000 : undefined);
      const preservedIsExpired = Boolean(
        !isAdmin &&
        preservedTier === 'basic' &&
        !serverProfile?.hasActivePaidPlan &&
        (serverProfile?.isTrialExpired || (preservedTrialEnds && Date.now() >= preservedTrialEnds))
      );

      (finalProfile as any).createdAt = serverProfile?.createdAt || parsedProfile?.createdAt || preservedTrialStart;
      (finalProfile as any).trialStartedAt = preservedTrialStart;
      (finalProfile as any).trialEndsAt = preservedTrialEnds;
      (finalProfile as any).isTrialExpired = preservedIsExpired;
      (finalProfile as any).hasActivePaidPlan = Boolean(isAdmin || preservedTier !== 'basic' || serverProfile?.hasActivePaidPlan);
      (finalProfile as any).tier = preservedTier;
      safeLocalStorageSet('user_channel_profile', JSON.stringify(finalProfile));
      safeLocalStorageSet(`user_profile_${cleanEmail}`, JSON.stringify(finalProfile));

      registerOrUpdateUser({
        email: cleanEmail,
        username: finalProfile.username,
        name: googleUser.name,
        mobile: finalProfile.mobileNumber,
        channelName: finalProfile.channelNameHi,
        channelLogoUrl: finalProfile.channelLogoUrl,
        tier: preservedTier as any,
        role: googleUser.role,
        isLocked: !isAdmin,
        isProfileComplete: true,
        createdAt: (finalProfile as any).createdAt,
        trialStartedAt: preservedTrialStart,
        trialEndsAt: preservedTrialEnds,
        expiresAt: serverProfile?.expiresAt || preservedTrialEnds,
        isTrialExpired: preservedIsExpired,
        hasActivePaidPlan: (finalProfile as any).hasActivePaidPlan,
      });

      fetchAuthoritativeSubscription(cleanEmail).catch(() => {});

      // Background sync to server to preserve login state and profile across restarts
      try {
        fetch(getApiUrl('/api/users/sync'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: cleanEmail,
            email: cleanEmail,
            username: finalProfile.username,
            name: googleUser.name,
            fullName: googleUser.name,
            mobile: finalProfile.mobileNumber,
            channelName: finalProfile.channelNameHi,
            channelLogoUrl: finalProfile.channelLogoUrl,
            tier: preservedTier,
            role: googleUser.role,
            isProfileComplete: true,
          }),
        }).catch(() => {});
      } catch {}

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('channel_profile_updated', { detail: finalProfile }));
      }

      onCompleteDetails(finalProfile, googleUser);
      setIsLoggingIn(false);
      return;
    }

    // Only activate 3-day trial if this user has no prior trial timeline on server or local storage
    activateFreeTrial(cleanEmail);

    // NEW Google user or incomplete profile: Register immediately in Users Manager & Send to Step 2
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        Notification.requestPermission().catch(() => {});
      } catch {}
    }

    let draftData: any = null;
    try {
      const draftStr = localStorage.getItem(`onboarding_draft_${cleanEmail}`);
      if (draftStr) draftData = JSON.parse(draftStr);
    } catch {}

    const safeNewUsername = draftData?.username || generateSafeUsernameFromName(name, draftData?.channelNameEn);

    const pendingUser: ReporterUser = {
      username: safeNewUsername,
      name: draftData?.fullName || name || 'संपादक',
      role: 'user',
      district: draftData?.district || '',
      email: cleanEmail,
      avatarUrl: picture, // Google avatar is NOT channel logo
    };

    setTempRegisteredUser(pendingUser);
    setIsGoogleLoggedIn(true);

    // Persist pending session so page refresh or tab re-opening stays smoothly in Step 2
    safeLocalStorageSet('reporter_auth_session', JSON.stringify(pendingUser));
    safeLocalStorageSet('auth_current_step', '2');
    safeLocalStorageRemove(`onboarding_completed_${cleanEmail}`);
    safeLocalStorageRemove('is_onboarding_completed');

    // Register immediately with profileIncomplete: true and isLocked: false so user can edit!
    registerOrUpdateUser({
      email: cleanEmail,
      username: pendingUser.username,
      name: pendingUser.name,
      mobile: draftData?.mobileNumber || '',
      channelName: draftData?.channelNameHi || '',
      channelLogoUrl: draftData?.channelLogoUrl || '',
      tier: 'basic',
      role: 'user',
      isLocked: false,
      profileIncomplete: true,
      isProfileComplete: false,
    });

    try {
      fetch(getApiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: cleanEmail,
          email: cleanEmail,
          username: pendingUser.username,
          name: pendingUser.name,
          fullName: pendingUser.name,
          mobile: draftData?.mobileNumber || '',
          channelName: draftData?.channelNameHi || 'सेटअप अधूरा (Incomplete)',
          channelLogoUrl: draftData?.channelLogoUrl || '',
          tier: 'basic',
          role: 'user',
          profileIncomplete: true,
        }),
      }).catch(() => {});
    } catch {}

    setDetailFullName(draftData?.fullName || name || '');
    setReportingDistrict(draftData?.district || '');
    setDetailChannelNameHi(draftData?.channelNameHi || '');
    setDetailChannelNameEn(draftData?.channelNameEn || '');
    setUsername(draftData?.username || '');
    setIsUsernameCustomized(Boolean(draftData?.username));

    const existingVerifiedMobile = subscription.primaryMobile || (serverProfile as any)?.whatsappNumber || (serverProfile as any)?.mobileNumber || draftData?.mobileNumber || '';
    if (existingVerifiedMobile && (subscription.isMobileLocked || (serverProfile as any)?.whatsappVerified)) {
      const clean10 = existingVerifiedMobile.replace(/\D/g, '').slice(-10);
      setPrimaryMobileNumber(clean10);
      setVerifiedWhatsappNumber(clean10);
      setIsWhatsappVerified(true);
    } else {
      setPrimaryMobileNumber(draftData?.mobileNumber || '');
    }

    if ((serverProfile as any)?.whatsappMarketingConsent !== undefined) {
      setWhatsappMarketingConsent(Boolean((serverProfile as any).whatsappMarketingConsent));
    } else if (draftData?.whatsappMarketingConsent !== undefined) {
      setWhatsappMarketingConsent(Boolean(draftData.whatsappMarketingConsent));
    }

    setGraphicContactNumber(draftData?.graphicContactNumber || '');
    setDetailChannelLogoUrl(draftData?.channelLogoUrl || '');
    setDetailChannelLogoGifUrl(draftData?.channelLogoGifUrl || '');
    setDetailChannelLogoType(draftData?.channelLogoType || 'png');
    setWebsiteUrl(draftData?.websiteUrl || '');
    setAcceptedTerms(Boolean(draftData?.acceptedTerms));

    // Ensure Firebase/Google ID or Access token is exchanged so subsequent /api/user-profile POSTs on Step 2 are authenticated
    const newCandidateTok = idToken ||
      (safeLocalStorageGet('google_id_token') && !isTokenExpired(safeLocalStorageGet('google_id_token') || '')
        ? safeLocalStorageGet('google_id_token')
        : '') ||
      safeLocalStorageGet('google_access_token') ||
      getAuthToken();
    const newCandIsAccess = Boolean(newCandidateTok && newCandidateTok.startsWith('ya29.'));
    if (newCandidateTok && (newCandIsAccess || !isTokenExpired(newCandidateTok)) && !getAuthToken()) {
      try {
        const loginRes = await fetch(getApiUrl('/api/auth/login'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${newCandidateTok}`,
          },
          body: JSON.stringify({
            identifier: cleanEmail,
            firebaseToken: newCandIsAccess ? undefined : newCandidateTok,
            idToken: newCandIsAccess ? undefined : newCandidateTok,
            accessToken: newCandIsAccess ? newCandidateTok : undefined,
            profileData: {
              email: cleanEmail,
              name: pendingUser.name,
              username: pendingUser.username,
            },
          }),
        });
        if (loginRes.ok) {
          const d = await loginRes.json();
          if (d && d.token) {
            setAuthToken(d.token);
            safeLocalStorageSet('reporter_auth_token', d.token);
            safeLocalStorageSet('auth_token', d.token);
          }
        }
      } catch {}
    }

    if (onPendingUserAuth) {
      try {
        onPendingUserAuth(pendingUser);
      } catch {}
    }
    setCurrentStep(2);
    setSetupWizardStep(1);
    setIsLoggingIn(false);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {}
  };

  // Expose handleGoogleUserSuccess & onAndroidGoogleSignInError via stable refs for AndroidBridge and Google redirect resume
  const handleGoogleSuccessRef = useRef(handleGoogleUserSuccess);
  handleGoogleSuccessRef.current = handleGoogleUserSuccess;

  React.useEffect(() => {
    (window as any).handleGoogleUserSuccess = (email: string, name?: string, picture?: string, idToken?: string) => {
      return handleGoogleSuccessRef.current(email, name, picture, idToken);
    };
    (window as any).onAndroidGoogleSignInError = (msg?: string) => {
      googleSignInLockRef.current = false;
      setIsLoggingIn(false);
      if (msg) setLoginErrorMsg(msg);
    };

    let handledRedirectResume = false;
    const isRedirectPending = (() => {
      try {
        const sVal = Number(sessionStorage.getItem('google_login_redirect_pending') || '0');
        const lVal = Number(localStorage.getItem('google_login_redirect_pending') || '0');
        const newest = Math.max(sVal, lVal);
        return newest > 0 && Date.now() - newest < 10 * 60 * 1000;
      } catch {
        return false;
      }
    })();

    const resumeWithFirebaseUser = async (fbUser: any, fromRedirectResult = false) => {
      if (!fbUser?.email || handledRedirectResume) return;
      if (safeLocalStorageGet('user_explicitly_logged_out') === 'true' && !isRedirectPending && !fromRedirectResult) {
        return;
      }
      handledRedirectResume = true;
      safeLocalStorageRemove('user_explicitly_logged_out');
      safeLocalStorageRemove('show_auth_welcome_screen');
      setIsLoggingIn(true);
      try {
        sessionStorage.removeItem('google_login_redirect_pending');
        localStorage.removeItem('google_login_redirect_pending');
      } catch {}
      let idTok = '';
      try {
        idTok = (await fbUser.getIdToken()) || '';
        if (idTok) safeLocalStorageSet('firebase_id_token', idTok);
      } catch {}
      await handleGoogleSuccessRef.current(
        fbUser.email,
        fbUser.displayName || undefined,
        fbUser.photoURL || undefined,
        idTok
      );
    };

    // Check for First-Party Google OAuth2 Implicit Redirect hash (#access_token=...&state=welcome_oauth)
    try {
      const hashStr = window.location.hash || '';
      if (hashStr.includes('access_token=') && hashStr.includes('state=welcome_oauth')) {
        const params = new URLSearchParams(hashStr.replace(/^#/, ''));
        const accTok = params.get('access_token');
        if (accTok) {
          handledRedirectResume = true;
          setIsLoggingIn(true);
          safeLocalStorageSet('google_access_token', accTok);
          safeLocalStorageRemove('user_explicitly_logged_out');
          safeLocalStorageRemove('show_auth_welcome_screen');
          try {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          } catch {}
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accTok}` },
          })
            .then((r) => r.json())
            .then((u) => {
              if (u?.email) {
                handleGoogleSuccessRef.current(u.email, u.name, u.picture, accTok);
              } else {
                setIsLoggingIn(false);
              }
            })
            .catch(() => setIsLoggingIn(false));
        }
      }
    } catch {}

    // Check for completed mobile Firebase redirect sign-in result on mount
    getRedirectResult(auth)
      .then(async (redirectResult) => {
        if (redirectResult?.user?.email) {
          await resumeWithFirebaseUser(redirectResult.user, true);
        } else if (isRedirectPending && auth.currentUser?.email) {
          // Chrome Mobile storage partitioning may return null from getRedirectResult while auth.currentUser is hydrated
          await resumeWithFirebaseUser(auth.currentUser, true);
        }
      })
      .catch((err) => {
        console.warn('Firebase redirect result note:', err);
        if (isRedirectPending && auth.currentUser?.email) {
          resumeWithFirebaseUser(auth.currentUser, true);
        }
      });

    // Also observe delayed auth hydration when returning from Chrome Mobile OAuth redirect
    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser?.email && isRedirectPending && !handledRedirectResume) {
        resumeWithFirebaseUser(fbUser, true);
      }
    });

    return () => {
      unsubAuth();
      delete (window as any).handleGoogleUserSuccess;
      delete (window as any).onAndroidGoogleSignInError;
    };
  }, []);

  // Direct Master Admin 1-Click Login (bypasses external popup blocker & origin_mismatch)
  const handleDirectMasterAdminLogin = async () => {
    setIsLoggingIn(true);
    setLoginErrorMsg('');
    try {
      localStorage.setItem('user_channel_rules_agreed', 'true');
      setChannelRulesAgreed(true);
      await handleGoogleUserSuccess('breakingnewswala.com@gmail.com', 'ब्रेकिंग न्यूज़ वाला');
    } catch (err: any) {
      console.warn('Master admin direct login err:', err);
      setIsLoggingIn(false);
      setLoginErrorMsg('मास्टर एडमिन लॉगिन में त्रुटि। कृपया पुनः प्रयास करें।');
    }
  };

  // Direct Email Fast Login (allows entering verified reporter/admin email directly)
  const handleDirectEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customLoginEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@') || !clean.includes('.')) {
      setLoginErrorMsg('कृपया एक मान्य ईमेल आईडी दर्ज करें (उदा. yourname@gmail.com)');
      return;
    }
    setIsLoggingIn(true);
    setLoginErrorMsg('');
    try {
      localStorage.setItem('user_channel_rules_agreed', 'true');
      setChannelRulesAgreed(true);
      await handleGoogleUserSuccess(clean);
    } catch (err: any) {
      console.warn('Direct email login err:', err);
      setIsLoggingIn(false);
      setLoginErrorMsg('लॉगिन में त्रुटि। कृपया पुनः प्रयास करें।');
    }
  };

  // Helper to get or initialize GIS OAuth2 tokenClient on demand
  const getOrInitGoogleTokenClient = () => {
    if (googleTokenClientRef.current) return googleTokenClientRef.current;
    if (typeof window === 'undefined') return null;
    const gAccounts = (window as any).google?.accounts;
    if (!gAccounts?.oauth2) return null;
    const oAuthClientId =
      (FIREBASE_CONFIG as any)?.oAuthClientId ||
      '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';
    try {
      googleTokenClientRef.current = gAccounts.oauth2.initTokenClient({
        client_id: oAuthClientId,
        scope: 'email profile openid',
        callback: async (tokenResponse: any) => {
          if (!channelRulesAgreedRef.current) {
            googleSignInLockRef.current = false;
            setIsLoggingIn(false);
            setLoginErrorMsg('कृपया पहले चैनल दिशा-निर्देशों की सहमति के चेकबॉक्स को टिक करें।');
            return;
          }
          if (tokenResponse?.access_token) {
            try {
              setIsLoggingIn(true);
              safeLocalStorageSet('google_access_token', tokenResponse.access_token);
              const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
              });
              const userData = await res.json();
              if (userData?.email) {
                await handleGoogleSuccessRef.current(
                  userData.email,
                  userData.name,
                  userData.picture,
                  tokenResponse.access_token
                );
                googleSignInLockRef.current = false;
                return;
              }
            } catch (fetchErr) {
              console.warn('Google userinfo fetch error, trying backend verification:', fetchErr);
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
                    await handleGoogleSuccessRef.current(
                      srvData.user.email,
                      srvData.user.name,
                      srvData.user.photoUrl || srvData.user.avatar,
                      tokenResponse.access_token
                    );
                    googleSignInLockRef.current = false;
                    return;
                  }
                }
              } catch {}
            }
          }
          googleSignInLockRef.current = false;
          setIsLoggingIn(false);
        },
        error_callback: (error: any) => {
          console.warn('Google OAuth2 popup status:', error);
          googleSignInLockRef.current = false;
          if (error?.type === 'popup_closed') {
            setIsLoggingIn(false);
            return;
          }
          if (error?.type === 'popup_failed_to_open') {
            setIsPopupBlocked(true);
            setLoginErrorMsg(
              'ब्राउज़र पॉप-अप अवरोधक सक्रिय है। कृपया नीचे दिए गए "Google से लॉगिन करें" बटन पर टैप करें या Chrome में पॉप-अप की अनुमति दें।'
            );
          } else {
            setIsPopupBlocked(true);
            setLoginErrorMsg('Google से लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।');
          }
          setIsLoggingIn(false);
        },
      });
      return googleTokenClientRef.current;
    } catch (err) {
      console.warn('On-demand GIS initTokenClient error:', err);
      return null;
    }
  };

  // Dedicated synchronous Popup fallback (runs inside its own fresh user click gesture)
  const handleFirebasePopupFallback = async () => {
    if (!channelRulesAgreed) {
      setLoginErrorMsg('कृपया पहले चैनल दिशा-निर्देशों की सहमति के चेकबॉक्स को टिक करें।');
      return;
    }
    safeLocalStorageRemove('user_explicitly_logged_out');
    safeLocalStorageRemove('show_auth_welcome_screen');
    setIsLoggingIn(true);
    setLoginErrorMsg('');

    const gisClient = getOrInitGoogleTokenClient();
    const forceAccountPrompt = (() => {
      try {
        if (sessionStorage.getItem('force_google_account_select') === '1') {
          sessionStorage.removeItem('force_google_account_select');
          return 'select_account consent';
        }
      } catch {}
      return 'select_account';
    })();
    if (gisClient) {
      try {
        gisClient.requestAccessToken({ prompt: forceAccountPrompt });
        return;
      } catch (gisErr) {
        console.warn('GIS fallback trigger error:', gisErr);
      }
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      if (userCredential?.user?.email) {
        let idToken = '';
        try {
          idToken = (await userCredential.user.getIdToken()) || '';
          if (idToken) safeLocalStorageSet('firebase_id_token', idToken);
        } catch {}
        await handleGoogleUserSuccess(
          userCredential.user.email,
          userCredential.user.displayName || undefined,
          userCredential.user.photoURL || undefined,
          idToken
        );
        return;
      }
      setIsLoggingIn(false);
    } catch (firebaseErr: any) {
      console.warn('Firebase popup fallback notice:', firebaseErr);
      setIsLoggingIn(false);
      if (firebaseErr?.code === 'auth/popup-closed-by-user' || firebaseErr?.code === 'auth/cancelled-popup-request') {
        return;
      }
      setIsPopupBlocked(true);
      setLoginErrorMsg(
        'Google पॉप-अप खुल नहीं सका। कृपया नीचे दिए गए आधिकारिक "Continue with Google" बटन पर टैप करें।'
      );
    }
  };

  // Real Google Sign-In Trigger (Single Clean Popup / Native Picker — Works on Desktop & Mobile Chrome)
  const handleGoogleSignIn = async () => {
    if (!channelRulesAgreedRef.current) {
      setLoginErrorMsg('कृपया पहले चैनल दिशा-निर्देशों की सहमति के चेकबॉक्स को टिक करें।');
      return;
    }
    if (googleSignInLockRef.current || isLoggingIn) {
      return;
    }
    safeLocalStorageRemove('user_explicitly_logged_out');
    safeLocalStorageRemove('show_auth_welcome_screen');
    try {
      localStorage.setItem('user_channel_rules_agreed', 'true');
      (window as any).google?.accounts?.id?.cancel?.();
    } catch {}
    googleSignInLockRef.current = true;
    setIsLoggingIn(true);
    setIsPopupBlocked(false);
    setLoginErrorMsg('');

    // 1. Android Bridge (Inside Android App WebView -> Native Credential Manager)
    if (typeof window !== 'undefined' && (window as any).AndroidBridge?.signInWithGoogle) {
      try {
        (window as any).AndroidBridge.signInWithGoogle();
        return;
      } catch (err) {
        console.warn('AndroidBridge.signInWithGoogle err:', err);
      }
    }

    // 2. UNIVERSAL DESKTOP & MOBILE WEB PRIMARY PATH:
    //    Invoke Google Identity Services OAuth2 Token Client SYNCHRONOUSLY inside click gesture.
    //    Bypasses Firebase IdentityToolkit App Check 401 on custom domains (ainewsmaker.online).
    const gisClient = getOrInitGoogleTokenClient();
    const forceAccountPrompt = (() => {
      try {
        if (sessionStorage.getItem('force_google_account_select') === '1') {
          sessionStorage.removeItem('force_google_account_select');
          return 'select_account consent';
        }
      } catch {}
      return 'select_account';
    })();
    if (gisClient) {
      try {
        gisClient.requestAccessToken({ prompt: forceAccountPrompt });
        return;
      } catch (syncGisErr) {
        console.warn('Synchronous GIS tokenClient trigger notice:', syncGisErr);
      }
    } else if (typeof document !== 'undefined') {
      // Dynamically ensure GSI client script is loaded if it hadn't finished loading yet
      try {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
          if (existing) {
            let tries = 0;
            const t = setInterval(() => {
              tries++;
              if ((window as any).google?.accounts?.oauth2) {
                clearInterval(t);
                resolve();
              } else if (tries > 20) {
                clearInterval(t);
                reject(new Error('GSI script timeout'));
              }
            }, 150);
          } else {
            const s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.async = true;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('GSI script load error'));
            document.head.appendChild(s);
          }
        });
        const lateClient = getOrInitGoogleTokenClient();
        if (lateClient) {
          lateClient.requestAccessToken({ prompt: 'select_account' });
          return;
        }
      } catch (loadErr) {
        console.warn('Dynamic GSI load fallback to Firebase popup:', loadErr);
      }
    }

    // 3. Fallback: Firebase Auth signInWithPopup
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
        await handleGoogleUserSuccess(
          userCredential.user.email,
          userCredential.user.displayName || undefined,
          userCredential.user.photoURL || undefined,
          idToken
        );
        return;
      }
      googleSignInLockRef.current = false;
      setIsLoggingIn(false);
    } catch (firebaseErr: any) {
      console.warn('Firebase signInWithPopup notice:', firebaseErr);
      googleSignInLockRef.current = false;
      setIsLoggingIn(false);
      if (firebaseErr?.code === 'auth/popup-closed-by-user' || firebaseErr?.code === 'auth/cancelled-popup-request') {
        return;
      }
      if (firebaseErr?.code === 'auth/popup-blocked' || firebaseErr?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          const oAuthClientId =
            (FIREBASE_CONFIG as any)?.oAuthClientId ||
            '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';
          const redirectUri = encodeURIComponent(`${window.location.origin}/`);
          const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(oAuthClientId)}&redirect_uri=${redirectUri}&response_type=token&scope=${encodeURIComponent('email profile openid')}&prompt=select_account&state=welcome_oauth`;
          safeLocalStorageRemove('user_explicitly_logged_out');
          window.location.assign(oauthUrl);
          return;
        } catch (redirErr) {
          console.warn('First-party OAuth redirect fallback notice:', redirErr);
        }
        setIsPopupBlocked(true);
        setLoginErrorMsg('आपके ब्राउज़र ने Google लॉगिन पॉप-अप को ब्लॉक कर दिया है। कृपया पॉप-अप की अनुमति दें और पुनः टैप करें।');
        return;
      }
      setLoginErrorMsg('Google से लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।');
    }
  };

  // File Upload: Directly takes full-size image first without auto-cropping
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isGif = file.type.includes('gif') || file.name.toLowerCase().endsWith('.gif');
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Accept full size image directly and open Zoom & Cropper for non-GIF logos
        setDetailChannelLogoUrl(result);
        setCropperRawImage(result);
        setDetailChannelLogoType(isGif ? 'gif' : 'png');
        if (!isGif) {
          setIsCropperOpen(true);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // 1-Click Transparent PNG Generator (removes white background directly without cropping)
  const handleDirectRemoveWhiteBg = () => {
    if (!detailChannelLogoUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 240 && g > 240 && b > 240) {
          data[i + 3] = 0;
        } else if (r > 225 && g > 225 && b > 225) {
          const diff = Math.min(255 - r, 255 - g, 255 - b);
          data[i + 3] = Math.max(0, Math.min(255, diff * 8));
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const pngUrl = canvas.toDataURL('image/png', 1.0);
      setDetailChannelLogoUrl(pngUrl);
      setDetailChannelLogoType('png');
    };
    img.src = detailChannelLogoUrl;
  };

  // Channel Name Linguistic Input Handlers (allow Android Gboard Hindi transliteration composition while typing)
  const handleChannelNameHiChange = (val: string) => {
    if (/[a-zA-Z]/.test(val)) {
      setScriptWarningHi('⚠️ कृपया स्पेस दबाकर हिन्दी (देवनागरी) में बदलें — फ़ाइनल सेव में केवल हिन्दी मान्य होगी।');
    } else {
      setScriptWarningHi('');
    }
    setDetailChannelNameHi(val);
  };

  const handleChannelNameEnChange = (val: string) => {
    if (/[\u0900-\u097F]/.test(val)) {
      setScriptWarningEn('⚠️ English field only accepts English (A-Z) letters. देवनागरी मान्य नहीं है।');
    } else {
      setScriptWarningEn('');
    }
    setDetailChannelNameEn(val.replace(/[\u0900-\u097F]/g, ''));
  };

  // Step 2 Save Validation: Validates all details and opens the Confirmation Modal
  const handleCompleteSetupSubmit = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;
    setStep2ErrorMsg('');

    const isReporterAcc = accountType === 'reporter';
    const finalUser = (username || '').replace(/^@+/, '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const finalWeb = websiteUrl.trim();
    const finalHi = isReporterAcc
      ? (detailChannelNameHi.trim() || detailFullName.trim() || 'डिजिटल रिपोर्टर')
      : detailChannelNameHi.trim();
    const finalEn = isReporterAcc
      ? (detailChannelNameEn.trim() || detailFullName.trim() || 'Digital Reporter')
      : detailChannelNameEn.trim();

    // Check account uniqueness & restricted channels list for channel mode
    if (!isReporterAcc) {
      const uniqCheck = checkAccountUniqueness({
        username: finalUser,
        websiteUrl: finalWeb,
        channelName: finalHi,
        currentEmail: currentUser?.email,
      });
      if (!uniqCheck.valid) {
        setStep2ErrorMsg(uniqCheck.error || 'यह यूज़रनेम, वेबसाइट या चैनल नाम उपयोग नहीं किया जा सकता!');
        return;
      }
    }

    // Step 1 Validations
    if (!detailFullName || !detailFullName.trim()) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ कृपया अपना पूरा नाम दर्ज करें।');
      return;
    }

    if (!reportingState || !reportingState.trim()) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ कृपया अपना राज्य / केंद्र शासित प्रदेश (State) चुनें।');
      return;
    }

    if (!reportingDistrict || !reportingDistrict.trim()) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ कृपया अपना ज़िला / ब्यूरो क्षेत्र चुनें।');
      return;
    }

    if (!detailCityName || !detailCityName.trim()) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ कृपया अपने शहर का नाम लिखें।');
      return;
    }

    if (isReporterAcc && (!reporterDesignation || !reporterDesignation.trim())) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ कृपया अपना पद / पत्रकारिता परिचय दर्ज करें।');
      return;
    }

    // WhatsApp verification check
    const cleanDigits = (primaryMobileNumber || subscription.primaryMobile || verifiedWhatsappNumber || '').replace(/\D/g, '').slice(-10);
    if (!subscription.isMobileLocked) {
      if (!cleanDigits || cleanDigits.length !== 10) {
        setSetupWizardStep(1);
        setStep2ErrorMsg('⚠️ कृपया आगे बढ़ने के लिए अपना वैध 10-अंकों का WhatsApp नंबर दर्ज करें।');
        return;
      }
      if (!isWhatsappVerified || cleanDigits !== verifiedWhatsappNumber) {
        setSetupWizardStep(1);
        setStep2ErrorMsg('⚠️ आगे बढ़ने के लिए WhatsApp OTP द्वारा अपना मोबाइल नंबर सत्यापित करना अनिवार्य है।');
        return;
      }
    }

    // Mandatory Checkbox: WhatsApp Notifications Consent (Step 1)
    if (!whatsappMarketingConsent) {
      setSetupWizardStep(1);
      setStep2ErrorMsg('⚠️ आगे बढ़ने के लिए WhatsApp पर समाचार अपडेट्स व सूचनाएं प्राप्त करने की सहमति देना अनिवार्य है।');
      return;
    }

    // Mandatory Checkbox: 3-Day Free Trial & Terms Acceptance (Step 2)
    if (!acceptedTerms) {
      setSetupWizardStep(2);
      setStep2ErrorMsg('⚠️ आगे बढ़ने के लिए 3-दिवसीय VIP DESK फ्री ट्रायल व नियम-शर्तें (Terms) स्वीकार करना अनिवार्य है।');
      return;
    }

    // Step 2 Validations (Channel Name in Hindi & English, Logo)
    if (!isReporterAcc) {
      // Check Channel Name Hi (Mandatory for Channel)
      if (!detailChannelNameHi || !detailChannelNameHi.trim() || detailChannelNameHi.trim() === 'सेटअप अधूरा (Incomplete)' || detailChannelNameHi.trim() === 'एआई न्यूज़ मेकर') {
        setSetupWizardStep(2);
        setStep2ErrorMsg('⚠️ कृपया अपने न्यूज़ चैनल का वास्तविक नाम (हिन्दी में) दर्ज करें।');
        return;
      }

      if (!/[\u0900-\u097F]/.test(detailChannelNameHi)) {
        setSetupWizardStep(2);
        setStep2ErrorMsg('⚠️ हिन्दी फ़ील्ड में केवल देवनागरी (हिन्दी) शब्द ही स्वीकार होंगे।');
        return;
      }

      // Check Channel Name En (Mandatory for Channel)
      if (!detailChannelNameEn || !detailChannelNameEn.trim() || detailChannelNameEn.trim() === 'AI News Maker') {
        setSetupWizardStep(2);
        setStep2ErrorMsg('⚠️ कृपया अपने न्यूज़ चैनल का नाम (English में) दर्ज करें।');
        return;
      }

      if (!/[a-zA-Z]/.test(detailChannelNameEn)) {
        setSetupWizardStep(2);
        setStep2ErrorMsg('⚠️ English फ़ील्ड में केवल English (A-Z) शब्द ही स्वीकार होंगे।');
        return;
      }

      // Check Channel Logo (Mandatory for Channel)
      if (!detailChannelLogoUrl || !detailChannelLogoUrl.trim()) {
        setSetupWizardStep(2);
        setStep2ErrorMsg('⚠️ चैनल लोगो अपलोड करना अनिवार्य है। कृपया "लोगो चुनें" पर क्लिक करके अपने चैनल का लोगो अपलोड करें।');
        return;
      }
    }

    // Check Username (Mandatory)
    const fallbackUsername = (username || '').trim() || (detailFullName || '').toLowerCase().replace(/[^a-z0-9]/g, '') || (currentUser?.email ? currentUser.email.split('@')[0] : 'reporter');
    const cleanSavedUsername = fallbackUsername.replace(/^@+/, '').trim();
    if (!cleanSavedUsername) {
      setSetupWizardStep(2);
      setStep2ErrorMsg('⚠️ यूज़रनेम दर्ज करना अनिवार्य है (उदा. yourchannel)।');
      return;
    }

    // All validations passed -> Open the Confirmation Modal!
    setShowChannelNameConfirmModal(true);
  };

  // Called when user confirms channel name accuracy in the modal
  const handleConfirmChannelNameAndSave = async () => {
    setShowChannelNameConfirmModal(false);
    await proceedFinalSetupSubmit();
  };

  // Executes actual profile creation & trial initialization
  const proceedFinalSetupSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const isReporterAcc = accountType === 'reporter';
      const cleanDigits = (primaryMobileNumber || subscription.primaryMobile || '').replace(/\D/g, '').slice(-10);
      const fallbackUsername =
        (username || '').trim() ||
        (detailFullName || '').toLowerCase().replace(/[^a-z0-9]/g, '') ||
        (currentUser?.email ? currentUser.email.split('@')[0] : 'reporter');
      const cleanSavedUsername = fallbackUsername.replace(/^@+/, '').trim() || 'reporter';
      const finalHi = isReporterAcc
        ? (detailChannelNameHi.trim() || detailFullName.trim() || 'डिजिटल रिपोर्टर')
        : detailChannelNameHi.trim();
      const finalEn = isReporterAcc
        ? (detailChannelNameEn.trim() || detailFullName.trim() || 'Digital Reporter')
        : detailChannelNameEn.trim();

      if (primaryMobileNumber.trim()) {
        const userEmail = (currentUser?.email || tempRegisteredUser?.email || '').toLowerCase().trim();
        savePrimaryMobileNumber(primaryMobileNumber.trim(), userEmail);
      }
      const activeEmail = (currentUser?.email || tempRegisteredUser?.email || "").toLowerCase().trim();
      activateFreeTrial(activeEmail || undefined);
      const isSuper = isUserSuperAdmin(activeEmail);
      const isAdm = isSuper || (currentUser?.role === "admin") || (tempRegisteredUser?.role === "admin");

      // Lock channel details and logo for normal users (One-Time Setup Rule)
      if (!isAdm && activeEmail) {
        safeLocalStorageSet(`channel_profile_locked_${activeEmail}`, "true");
        safeLocalStorageRemove("is_channel_profile_locked");
      }

      const finalContact = graphicContactNumber.trim() || primaryMobileNumber.trim();
      const finalWhatsapp = graphicContactNumber.trim() || primaryMobileNumber.trim();

      // Compress channel logo if base64 to prevent localStorage QuotaExceededError
      let processedLogo = detailChannelLogoUrl || "";
      if (processedLogo && processedLogo.startsWith('data:image/')) {
        try {
          processedLogo = await compressImageBase64(processedLogo, 300, 300, 0.85);
          try {
            const upRes = await fetch(getApiUrl('/api/upload-logo'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ imageBase64: processedLogo, email: activeEmail }),
            });
            if (upRes.ok) {
              const upData = await upRes.json();
              if (upData?.url) {
                processedLogo = upData.url;
              }
            }
          } catch {}
        } catch (compErr) {
          console.warn('Logo compression error:', compErr);
        }
      }

      const finalLogo = isReporterAcc
        ? (processedLogo || detailChannelLogoUrl || currentUser?.avatarUrl || tempRegisteredUser?.avatarUrl || '')
        : (processedLogo || "");

      const defaultLocation = `${reportingDistrict}${reportingState ? `, ${reportingState}` : ''}`;

      const finalProfile: ChannelProfile = {
        fullName: detailFullName.trim() || currentUser?.name || tempRegisteredUser?.name || "संवाददाता",
        channelNameHi: finalHi,
        channelNameEn: finalEn,
        channelLogoUrl: finalLogo,
        channelLogoPngUrl: finalLogo,
        channelLogoGifUrl: detailChannelLogoGifUrl || undefined,
        channelLogoType: detailChannelLogoType,
        socialIcons,
        username: cleanSavedUsername,
        mobileNumber: cleanDigits,
        whatsappNumber: cleanDigits,
        whatsappDisplayNumber: graphicContactNumber.trim() || cleanDigits,
        whatsappVerified: true,
        whatsappVerifiedAt: Date.now(),
        whatsappVerificationMethod: 'whatsapp_otp',
        showMobileNumber,
        websiteUrl: websiteUrl.trim(),
        state: reportingState,
        district: reportingDistrict,
        city: detailCityName.trim(),
        designation: reporterDesignation.trim(),
        location: defaultLocation,
        defaultLocation: defaultLocation,
        accountType: accountType,
        whatsappMarketingConsent: Boolean(whatsappMarketingConsent),
        whatsappMarketingConsentAt: whatsappMarketingConsent ? new Date().toISOString() : null,
        whatsappMarketingConsentSource: 'signup_step2',
        whatsappMarketingConsentPhone: cleanDigits,
        whatsappMarketingConsentUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        isLocked: !isAdm,
        isProfileComplete: true,
      };

      const updatedUser: ReporterUser = {
        username: finalProfile.username,
        name: finalProfile.fullName || currentUser?.name || tempRegisteredUser?.name || "संवाददाता",
        role: isSuper ? "superadmin" : (isAdm ? "admin" : (isReporterAcc ? "reporter" : "user")),
        district: reportingDistrict || currentUser?.district || "सेंट्रल डेस्क",
        city: detailCityName.trim(),
        designation: reporterDesignation.trim(),
        state: reportingState,
        defaultLocation: defaultLocation,
        accountType: accountType,
        email: activeEmail || "user@ainewsmaker.online",
        avatarUrl: currentUser?.avatarUrl || tempRegisteredUser?.avatarUrl,
        mobile: cleanDigits,
        mobileNumber: cleanDigits,
        whatsappNumber: cleanDigits,
        whatsappVerified: true,
      };

      safeLocalStorageSet("user_channel_profile", JSON.stringify(finalProfile));
      safeLocalStorageSet("reporter_auth_session", JSON.stringify(updatedUser));
      safeLocalStorageSet("is_onboarding_completed", "true");
      safeLocalStorageRemove("auth_current_step");

      if (updatedUser.email) {
        const cleanEmail = updatedUser.email.toLowerCase().trim();
        safeLocalStorageSet(`user_profile_${cleanEmail}`, JSON.stringify(finalProfile));
        safeLocalStorageSet(`terms_accepted_${cleanEmail}`, "true");
        safeLocalStorageSet(`onboarding_completed_${cleanEmail}`, "true");
        safeLocalStorageRemove(`onboarding_draft_${cleanEmail}`);

        // Sync permanently to backend /api/user-profile and /api/users/sync
        try {
          const payload = {
            userId: cleanEmail,
            email: cleanEmail,
            username: finalProfile.username,
            fullName: finalProfile.fullName,
            role: updatedUser.role,
            state: reportingState,
            district: updatedUser.district,
            city: detailCityName.trim(),
            designation: reporterDesignation.trim(),
            location: defaultLocation,
            defaultLocation: defaultLocation,
            accountType: accountType,
            channelName: finalProfile.channelNameHi,
            channelNameHi: finalProfile.channelNameHi,
            channelNameEn: finalProfile.channelNameEn,
            channelLogoUrl: finalProfile.channelLogoUrl,
            channelLogoPngUrl: finalProfile.channelLogoPngUrl,
            channelLogoGifUrl: finalProfile.channelLogoGifUrl,
            channelLogoType: finalProfile.channelLogoType,
            mobile: finalProfile.mobileNumber,
            mobileNumber: finalProfile.mobileNumber,
            whatsappNumber: finalProfile.whatsappNumber,
            whatsappDisplayNumber: finalProfile.whatsappDisplayNumber || finalProfile.whatsappNumber,
            whatsappVerified: true,
            whatsappVerifiedAt: Date.now(),
            showMobileNumber: finalProfile.showMobileNumber,
            websiteUrl: finalProfile.websiteUrl,
            socialIcons: finalProfile.socialIcons,
            whatsappMarketingConsent: Boolean(whatsappMarketingConsent),
            whatsappMarketingConsentAt: whatsappMarketingConsent ? new Date().toISOString() : null,
            whatsappMarketingConsentSource: 'signup_step2',
            whatsappMarketingConsentPhone: cleanDigits,
            whatsappMarketingConsentUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
            tier: isAdm ? 'ultra' : 'basic',
            profileIncomplete: false,
            isProfileComplete: true,
            isProfileLocked: true,
            profileStatus: 'active',
          };
          const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
          let bearerTok = getAuthToken();
          if (!bearerTok || isTokenExpired(bearerTok)) {
            bearerTok = (safeLocalStorageGet('firebase_id_token') || safeLocalStorageGet('google_id_token') || (await ensureAuthToken().catch(() => ''))) || '';
          }
          if (bearerTok) {
            reqHeaders['Authorization'] = `Bearer ${bearerTok}`;
          }
          await Promise.allSettled([
            fetch(getApiUrl('/api/user-profile'), {
              method: 'POST',
              headers: reqHeaders,
              body: JSON.stringify(payload),
            }),
            fetch(getApiUrl('/api/users/sync'), {
              method: 'POST',
              headers: reqHeaders,
              body: JSON.stringify(payload),
            }),
            fetch(getApiUrl('/api/whatsapp/onboarding/welcome'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                phone: finalProfile.whatsappNumber || cleanDigits,
                email: cleanEmail,
                name: finalProfile.fullName,
              }),
            }),
          ]);
        } catch (syncErr) {
          console.warn('Backend sync warning:', syncErr);
        }
      }

      // Register or update in Admin directory with profileIncomplete: false
      registerOrUpdateUser({
        email: updatedUser.email || activeEmail || "user@ainewsmaker.online",
        name: updatedUser.name || "संवाददाता",
        username: finalProfile.username,
        mobile: finalProfile.mobileNumber,
        channelName: finalProfile.channelNameHi,
        channelLogoUrl: finalProfile.channelLogoUrl,
        tier: isAdm ? "ultra" : "basic",
        role: updatedUser.role,
        isLocked: !isAdm,
        profileIncomplete: false,
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('channel_profile_updated', { detail: finalProfile }));
      }

      try {
        onCompleteDetails(finalProfile, updatedUser);
      } catch (cbErr) {
        console.error('Error in onCompleteDetails callback:', cbErr);
      }
    } catch (err: any) {
      console.error('Error completing setup:', err);
      setStep2ErrorMsg(err?.message || 'प्रोफ़ाइल सहेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col justify-center items-center px-3 sm:px-6 py-6 relative overflow-x-hidden font-sans">
      {/* Background Gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(220,38,38,0.25),rgba(255,255,255,0))] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_120%,rgba(245,158,11,0.18),rgba(255,255,255,0))] pointer-events-none" />

      {/* Low-Opacity News Studio / Editorial Showcase Background */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden opacity-[0.06] flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 border border-amber-400/50 rounded-2xl px-4 py-3 bg-slate-900/60">
            <img src="/assets/ai_news_maker_logo.png" alt="" className="w-10 h-10 rounded-xl object-cover" />
            <div className="text-left">
              <div className="text-sm font-black tracking-wider text-white">AI NEWS MAKER STUDIO</div>
              <div className="text-[11px] font-bold text-amber-300">2 मिनट में ब्रेकिंग न्यूज़ ग्राफ़िक व वीडियो</div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3 border border-red-400/50 rounded-2xl px-4 py-3 bg-slate-900/60">
            <Tv className="w-8 h-8 text-red-400" />
            <div className="text-left">
              <div className="text-sm font-black text-white">LIVE NEWSROOM &amp; REELS</div>
              <div className="text-[11px] font-bold text-slate-300">9:16 • 4:5 • 1:1 • 16:9 ऑटो एक्सपोर्ट</div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-auto">
          <div className="border border-slate-500/40 rounded-2xl p-4 bg-slate-900/50 text-left space-y-1">
            <div className="text-xs font-black text-amber-300">📸 ग्राफ़िक न्यूज़ कार्ड्स</div>
            <div className="text-[10px] text-slate-300">ब्रेकिंग • बयानबाज़ी • सुविचार • स्पेशल फ्रेम</div>
          </div>
          <div className="border border-slate-500/40 rounded-2xl p-4 bg-slate-900/50 text-left space-y-1">
            <div className="text-xs font-black text-red-300">🎬 वीडियो व रील्स स्टूडियो</div>
            <div className="text-[10px] text-slate-300">रिपोर्टर वीडियो • टिकर • लोकेशन बैज</div>
          </div>
          <div className="border border-slate-500/40 rounded-2xl p-4 bg-slate-900/50 text-left space-y-1">
            <div className="text-xs font-black text-purple-300">📰 WhatsApp ई-पेपर</div>
            <div className="text-[10px] text-slate-300">2-कॉलम अखबार कटिंग • RNI व कस्टम मास्टहेड</div>
          </div>
          <div className="border border-slate-500/40 rounded-2xl p-4 bg-slate-900/50 text-left space-y-1">
            <div className="text-xs font-black text-emerald-300">🎙️ रिपोर्टर व चैनल डेस्क</div>
            <div className="text-[10px] text-slate-300">कस्टम लोगो • वॉटरमार्क • ऑटो कैप्शन</div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-6">
          <div className="border border-slate-500/40 rounded-2xl px-4 py-2.5 text-xs font-black text-slate-200">
            ⚡ AI हेडलाइन + ऑटो हिंदी ट्रांसलेशन
          </div>
          <div className="hidden md:block border border-slate-500/40 rounded-2xl px-4 py-2.5 text-xs font-black text-slate-200">
            🌐 भारत के 5,000+ डिजिटल न्यूज़ चैनलों व पत्रकारों की पसंद
          </div>
        </div>
      </div>

      {/* Main Centered Container */}
      <main className={`relative z-10 w-full flex flex-col items-center text-center my-auto ${currentStep === 2 ? 'max-w-7xl px-1 sm:px-2' : 'max-w-2xl sm:max-w-3xl'}`}>
        {/* ============================================================== */}
        {/* STEP 1: MULTI-TIER LOGIN / SIGN UP SCREEN (Google, Admin, Reporter) */}
        {/* ============================================================== */}
        {currentStep === 1 && (
          <div className="w-full max-w-2xl sm:max-w-3xl animate-in fade-in zoom-in-95 duration-200">
            {/* Centered Luminous App Logo */}
            <div className="relative mb-3 group inline-block">
              <div className="absolute -inset-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-red-600 rounded-full blur-md opacity-80 group-hover:opacity-100 transition duration-500" />
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white border-2 border-amber-400 flex items-center justify-center shadow-2xl p-0.5 overflow-hidden mx-auto">
                <img
                  src="/assets/ai_news_maker_logo.png"
                  alt="AI NEWS MAKER Logo"
                  className="w-full h-full object-cover rounded-full"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            </div>

            {/* App Title */}
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mb-1">
              AI NEWS MAKER
            </h1>

            {/* Center Tagline */}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500/20 via-red-500/20 to-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-xs tracking-wide mb-2.5 shadow-inner">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>स्मार्ट डिजिटल न्यूज़ स्टूडियो — लॉगिन व सेटअप</span>
            </div>

            {/* Main Headline (मुख्य शीर्षक) */}
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-amber-300 mb-1.5 leading-tight">
              खबर देखने से खबर बनाने तक, सिर्फ 2 मिनट में
            </h2>

            {/* Subtitle (उपशीर्षक) */}
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto mb-3 leading-relaxed font-normal">
              ग्राफिक हो या वीडियो, सिर्फ 7 आसान चरणों में अपनी न्यूज़ तैयार करें
            </p>


            {/* 4-Step Flow Stepper */}
            <div className="w-full mb-4 bg-slate-900/90 border border-slate-800 rounded-2xl p-2 sm:p-2.5 shadow-xl backdrop-blur-md">
              <div className="grid grid-cols-4 gap-1 sm:gap-2">
                {[
                  { step: 1, label: 'ग्राफिक्स', sub: 'फीचर 1-4' },
                  { step: 2, label: 'AI व वीडियो', sub: 'फीचर 5-8' },
                  { step: 3, label: 'स्मार्ट टूल्स', sub: 'फीचर 9-12' },
                  { step: 4, label: 'लॉगिन', sub: 'सहमति व प्रवेश' },
                ].map((item) => {
                  const isActive = homeStep === item.step;
                  const isCompleted = homeStep > item.step;
                  const isAccessible = item.step <= maxUnlockedHomeStep || isCompleted;

                  return (
                    <button
                      key={item.step}
                      type="button"
                      disabled={!isAccessible}
                      onClick={() => {
                        if (isAccessible) {
                          setHomeStep(item.step as 1 | 2 | 3 | 4);
                        }
                      }}
                      className={`py-2 px-1 sm:px-2 rounded-xl text-center transition-all duration-200 flex flex-col items-center justify-center relative min-w-0 ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-500/25 via-red-500/20 to-amber-500/25 border-2 border-amber-400 text-amber-300 shadow-md shadow-amber-500/15 ring-2 ring-amber-400/20'
                          : isCompleted
                          ? 'bg-slate-850 border border-emerald-500/40 text-emerald-300 hover:bg-slate-800 cursor-pointer'
                          : isAccessible
                          ? 'bg-slate-950/70 border border-slate-800 text-slate-400 hover:text-white cursor-pointer'
                          : 'bg-slate-950/30 border border-slate-850/60 text-slate-600 cursor-not-allowed opacity-50'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 mb-0.5 max-w-full">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-black shrink-0 ${
                            isActive
                              ? 'bg-amber-400 text-slate-950'
                              : isCompleted
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isCompleted ? '✓' : item.step}
                        </span>
                        <span className="text-[10px] sm:text-xs font-extrabold leading-tight truncate max-w-full">
                          {item.label}
                        </span>
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium truncate block max-w-full">
                        {item.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stepper Views: Steps 1, 2, 3 (Feature Cards) vs Step 4 (Notice & Login) */}
            {homeStep < 4 ? (
              <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 sm:p-5 mb-4 shadow-xl text-left">
                {/* Section Header with Step Title */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 flex-wrap gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs sm:text-sm font-black text-amber-300 tracking-wide leading-snug">
                      {homeStep === 1
                        ? 'चरण 1: ग्राफिक्स व 50+ रेडी न्यूज़ फ्रेम्स'
                        : homeStep === 2
                        ? 'चरण 2: AI हेडलाइंस, वॉइसओवर व वीडियो'
                        : 'चरण 3: स्मार्ट टूल्स, अलर्ट्स व न्यूज़रूम'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400 bg-slate-950/80 px-2.5 py-0.5 rounded-full border border-slate-800 shrink-0">
                    चरण {homeStep} / 3 • 4 मुख्य फीचर्स
                  </span>
                </div>

                {/* Feature Cards Grid (4 per step) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {HOME_FEATURE_CARDS.filter((c) => c.step === homeStep).map((feat) => {
                    const IconC = feat.icon;
                    return (
                      <div
                        key={feat.id}
                        className={`p-3 sm:p-4 rounded-xl bg-gradient-to-b from-slate-950/90 to-slate-900/90 border ${feat.borderColor} hover:border-amber-400/50 transition-all duration-200 shadow-md flex flex-col justify-between text-left relative overflow-hidden group`}
                      >
                        <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl from-amber-500/5 to-transparent rounded-bl-full pointer-events-none group-hover:from-amber-500/10 transition-colors" />

                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl ${feat.bgColor} flex items-center justify-center shrink-0 border border-white/10`}
                              >
                                <IconC className={`w-4 h-4 ${feat.color}`} />
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10px] font-black text-slate-400 tracking-wider block">
                                  फीचर #{feat.id}
                                </span>
                                <h3 className="text-xs sm:text-sm font-extrabold text-white group-hover:text-amber-300 transition-colors leading-snug">
                                  {feat.name}
                                </h3>
                              </div>
                            </div>
                            {feat.badge && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                  feat.badge === 'जल्द आ रहा है'
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                                    : feat.badge === '7 आसान चरण'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50 shadow-sm shadow-amber-500/20'
                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                }`}
                              >
                                {feat.badge}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed font-normal mt-1">
                            {feat.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Navigation Row */}
                <div className="flex items-center justify-between gap-2.5 mt-4 pt-3.5 border-t border-slate-800/80">
                  {homeStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => setHomeStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
                      className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700 active:scale-95"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>पिछला</span>
                    </button>
                  ) : (
                    <div className="text-[11px] text-slate-400 font-medium">
                      चरण {homeStep} / 3 • 4 फीचर्स
                    </div>
                  )}

                  <div className="hidden sm:block text-xs text-slate-400 font-medium">
                    {homeStep === 1 && 'चरण 1: ग्राफिक्स व फ्रेम्स'}
                    {homeStep === 2 && 'चरण 2: AI हेडलाइंस व वीडियो'}
                    {homeStep === 3 && 'चरण 3: स्मार्ट टूल्स व न्यूज़रूम'}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextStep = (homeStep + 1) as 1 | 2 | 3 | 4;
                      setHomeStep(nextStep);
                      setMaxUnlockedHomeStep((prev) => Math.max(prev, nextStep));
                    }}
                    className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all shadow-lg shadow-amber-500/20 active:scale-95 cursor-pointer ml-auto"
                  >
                    <span>
                      {homeStep === 3
                        ? 'आगे बढ़ें (नियम व लॉगिन)'
                        : 'अगले 4 फीचर्स देखें'}
                    </span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            ) : (
              /* STEP 4: RULES NOTICE, MANDATORY AGREEMENT CHECKBOX & GOOGLE LOGIN */
              <div className="w-full bg-slate-900/95 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl text-left space-y-3.5 sm:space-y-4 animate-in fade-in zoom-in-95 duration-200">
                {/* Step Header */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-800 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs sm:text-sm font-black text-amber-300 tracking-wide truncate">
                      अंतिम चरण: नियम सहमति व लॉगिन
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHomeStep(3)}
                    className="text-[11px] font-bold text-slate-300 hover:text-amber-300 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>फीचर्स देखें</span>
                  </button>
                </div>

                {loginErrorMsg && (
                  <div className="p-3 bg-red-950/80 border border-red-500/80 rounded-xl text-red-200 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                    <span className="leading-relaxed">{loginErrorMsg}</span>
                  </div>
                )}

                {/* Mandatory Guidelines Notice */}
                <div className="p-3.5 sm:p-4 bg-amber-500/10 border-2 border-amber-500/50 rounded-2xl text-amber-200 text-left flex items-start gap-3 shadow-lg">
                  <ShieldAlert className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm leading-relaxed space-y-1">
                    <strong className="text-amber-300 block font-black text-xs sm:text-sm">
                      कृपया किसी अन्य चैनल का लोगो या नाम का उपयोग न करें
                    </strong>
                    <p className="text-slate-300 text-[11px] sm:text-xs leading-relaxed">
                      राष्ट्रीय व बड़े समाचार चैनलों (जैसे आज तक, एबीपी, एनडीटीवी, ज़ी न्यूज़ आदि) के नाम, वेबसाइट व लोगो प्रतिबंधित हैं। केवल अपने अधिकृत चैनल का उपयोग करें।
                    </p>
                  </div>
                </div>

                {/* Compulsory Agreement Checkbox (Tick Mark) */}
                <div
                  onClick={handleToggleRulesAgreement}
                  className={`p-3.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 flex items-start gap-3 select-none text-left ${
                    channelRulesAgreed
                      ? 'bg-emerald-950/40 border-emerald-500/70 shadow-md shadow-emerald-950/40'
                      : 'bg-slate-950/80 border-slate-700 hover:border-amber-400/60'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                      channelRulesAgreed
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                        : 'border-slate-500 bg-slate-900'
                    }`}
                  >
                    {channelRulesAgreed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                  <div className="space-y-0.5 text-left">
                    <p
                      className={`text-xs sm:text-sm font-bold leading-snug ${
                        channelRulesAgreed ? 'text-emerald-300' : 'text-slate-200'
                      }`}
                    >
                      हाँ, मैं इस बात से सहमत हूँ कि मैं केवल अपने अधिकृत चैनल की ही जानकारी, नाम व लोगो का उपयोग करूँगा।
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      मैं किसी अन्य समाचार चैनल के नाम, लोगो या कॉपीराइट सामग्री का उपयोग नहीं करूँगा।
                    </p>
                  </div>
                </div>

                {/* Google / Gmail Sign In (Single Button — Shown Only After Ticking Rules Agreement) */}
                <div className="space-y-2.5 pt-1">
                  {channelRulesAgreed ? (
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isLoggingIn}
                      className="w-full min-h-[56px] py-3 px-4 font-black text-sm rounded-2xl shadow-2xl flex items-center justify-center gap-3 transition-all duration-200 bg-white hover:bg-slate-100 text-slate-900 border-2 border-amber-400 ring-4 ring-amber-400/25 hover:ring-amber-400/50 cursor-pointer transform active:scale-98 animate-in fade-in zoom-in-95"
                    >
                      {isLoggingIn ? (
                        <Loader2 className="w-5 h-5 text-slate-900 animate-spin shrink-0" />
                      ) : (
                        <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                      )}
                      <div className="flex flex-col items-start text-left leading-tight min-w-0">
                        <span className="text-sm sm:text-base font-black text-slate-900">
                          Google / Gmail से लॉगिन करें
                        </span>
                        <span className="text-[11px] font-bold leading-snug text-amber-700">
                          {isLoggingIn
                            ? 'Google से कनेक्ट हो रहा है...'
                            : 'सुरक्षित Google अकाउंट चयन • नया खाता स्वतः बनेगा'}
                        </span>
                      </div>
                    </button>
                  ) : (
                    <div className="w-full p-3.5 rounded-2xl bg-slate-950/70 border border-dashed border-amber-500/40 text-center space-y-1">
                      <p className="text-xs font-bold text-amber-300">
                        ✓ पहले ऊपर सहमति चेकबॉक्स पर टिक करें
                      </p>
                      <p className="text-[11px] text-slate-400">
                        सहमति देने के तुरंत बाद Google लॉगिन बटन सक्रिय होकर दिखेगा।
                      </p>
                    </div>
                  )}

                  {channelRulesAgreed && isPopupBlocked && (
                    <div className="p-3.5 bg-amber-500/15 border-2 border-amber-500/60 rounded-xl space-y-2.5 text-left animate-in fade-in">
                      <div className="flex items-center gap-2 text-amber-300 font-bold text-xs sm:text-sm">
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Google लॉगिन पॉप-अप विकल्प</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        यदि ब्राउज़र पॉप-अप ब्लॉक हो, तो नीचे दिए गए वैकल्पिक पॉप-अप बटन पर टैप करके लॉगिन पूरा करें।
                      </p>
                      <button
                        type="button"
                        onClick={handleFirebasePopupFallback}
                        disabled={isLoggingIn}
                        className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer"
                      >
                        वैकल्पिक Google पॉप-अप से लॉगिन करें
                      </button>
                    </div>
                  )}
                </div>

                {/* Back to Features link (Single Clean Arrow) */}
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => setHomeStep(3)}
                    className="text-xs text-slate-400 hover:text-amber-300 transition-colors inline-flex items-center gap-1.5 font-bold cursor-pointer py-1 px-3 rounded-lg hover:bg-slate-800/50"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>12 मुख्य फीचर्स दोबारा देखें</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* STEP 2: CHANNEL & REPORTER DETAILS SETUP SCREEN                */}
        {/* ============================================================== */}
        {currentStep === 2 && (
          <div className="w-full max-w-7xl text-left animate-in fade-in slide-in-from-bottom-3 duration-300">
            {/* Desktop 2-Column Responsive Layout for Balanced No-Scroll Formula */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Column: AI News Maker Brand Panel & 3-Day VIP Trial Overview */}
              <div className="hidden lg:flex lg:col-span-4 flex-col justify-between bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-amber-500/40 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
                <div className="space-y-3 relative z-10">
                  {/* Glowing Full-Size Logo & Brand Title */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-14 rounded-2xl bg-white border-2 border-amber-400 p-0.5 overflow-hidden shrink-0 shadow-lg shadow-amber-500/20">
                        <img
                          src="/assets/ai_news_maker_logo.png"
                          alt="Logo"
                          className="w-full h-full object-contain rounded-xl"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base xl:text-lg font-black text-white tracking-wide whitespace-nowrap">
                          AI NEWS MAKER
                        </h2>
                        <span className="text-[11px] text-amber-400 font-bold block whitespace-nowrap">
                          स्मार्ट डिजिटल न्यूज़ स्टूडियो
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleBackToHome}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-slate-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
                      title="होम पेज पर वापस जाएं"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>होम</span>
                    </button>
                  </div>

                  {/* Google Verified Account Chip */}
                  <div className="p-2.5 bg-slate-950/90 rounded-2xl border border-emerald-500/40 space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400">सत्यापित खाता:</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                          Verified
                        </span>
                        <button
                          type="button"
                          onClick={handleSwitchGoogleEmail}
                          className="text-[9px] text-amber-300 hover:text-amber-200 font-bold bg-amber-500/15 hover:bg-amber-500/25 px-2 py-0.5 rounded-full border border-amber-500/40 cursor-pointer transition"
                          title="दूसरा Google ईमेल चुनें"
                        >
                          ईमेल बदलें
                        </button>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-white truncate block">
                      {(currentUser?.email || tempRegisteredUser?.email || '').toLowerCase() || 'authenticated@gmail.com'}
                    </span>
                  </div>

                  {/* 3-Day Free Trial (VIP DESK Features - ₹6,499 Value) Card */}
                  <div className="p-3 bg-gradient-to-br from-amber-500/15 to-yellow-600/15 border border-amber-500/50 rounded-2xl space-y-1.5 shadow-inner">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                        <Crown className="w-4 h-4 text-amber-400" />
                        <span>3-Day Free Trial</span>
                      </span>
                      <span className="px-2 py-0.5 bg-amber-400 text-slate-950 text-[9px] font-black rounded-md whitespace-nowrap">
                        VIP DESK सक्रिय
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      3 दिन तक <strong className="text-amber-300">VIP DESK सब्सक्रिप्शन (₹6,499/माह मूल्य)</strong> का निःशुल्क लाभ:
                    </p>
                    <ul className="text-[10.5px] text-slate-300 space-y-1 pt-0.5">
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>99 दैनिक कार्ड + 30 वीडियो/दिन व VIP DESK फ्रेम्स</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>4K Ultra HD एक्सपोर्ट (100% वॉटरमार्क रहित)</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>कस्टम फ़ॉन्ट अपलोड व कलर कस्टमाइज़ेशन</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>सोशल मीडिया स्टोरी (9:16) व रील्स एक्सपोर्टर</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Google SEO ऑटो-इंडेक्सिंग व शेयर कार्ड्स</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>सुरक्षित क्लाउड स्टोरेज व 24x7 VIP सपोर्ट</span>
                      </li>
                    </ul>
                  </div>

                  {/* Dedicated Helpdesk & Security Guarantee Card */}
                  <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        <span>आधिकारिक सुरक्षा व सहायता:</span>
                      </span>
                      <span className="text-[9px] text-amber-400 font-mono font-bold">
                        24x7 Support
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-tight">
                      हेल्पलाइन: <span className="font-mono text-emerald-400 font-bold">+91 9907530001</span>
                    </p>
                    <p className="text-[10px] text-slate-300 leading-tight truncate">
                      ईमेल: <span className="font-mono text-sky-400 font-bold">support.ainewsmaker@gmail.com</span>
                    </p>
                    <p className="text-[9.5px] text-slate-400 leading-tight">
                      भारत सरकार के IT नियमों और प्रेस काउंसिल दिशानिर्देशों के अनुरूप एन्क्रिप्टेड डेटा सुरक्षा।
                    </p>
                  </div>

                  {/* Step 2 Specific Linguistic Notice Note */}
                  {setupWizardStep === 2 && (
                    <div className="p-2.5 bg-amber-500/10 border border-amber-500/50 rounded-2xl space-y-1">
                      <span className="text-[10.5px] font-black text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>स्थायी चैनल नाम:</span>
                      </span>
                      <p className="text-[9.5px] text-slate-300 leading-snug">
                        चैनल का नाम सावधानीपूर्वक लिखें। बाद में सुधार हेतु 24-48 घंटे का समय लग सकता है।
                      </p>
                    </div>
                  )}

                  {/* Important Channel Protection Guidance */}
                  <div className="p-2.5 bg-red-950/40 border border-red-500/40 rounded-2xl space-y-1">
                    <span className="text-[10.5px] font-black text-red-300 flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3 text-red-400 shrink-0" />
                      <span>ब्रांड सुरक्षा नियम:</span>
                    </span>
                    <p className="text-[9.5px] text-slate-300 leading-snug">
                      केवल अपने अधिकृत चैनल का उपयोग करें। राष्ट्रीय समाचार चैनलों के नाम/लोगो कॉपीराइट के तहत प्रतिबंधित हैं।
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-center relative z-10">
                  <span className="text-[10px] text-slate-400 font-medium">
                    100% सुरक्षित • 5,000+ पत्रकारों का भरोसा
                  </span>
                </div>
              </div>

              {/* Right Column: Setup Wizard Form */}
              <div className="lg:col-span-8 flex flex-col justify-between space-y-3">
                {/* Header Plate (Mobile & Compact View) */}
                <div className="lg:hidden bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-amber-500/40 rounded-2xl p-3 shadow-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-red-600 flex items-center justify-center text-slate-950 text-base shadow shrink-0">
                      🎨
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
                        <span className="truncate">चैनल व रिपोर्टर विवरण सेटअप</span>
                        <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 text-[9px] font-black rounded-full uppercase shrink-0">
                          Verified
                        </span>
                      </h2>
                      <p className="text-[10px] text-slate-300 truncate">
                        अपनी चैनल ब्रांडिंग और संपर्क विवरण दर्ज करें
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleBackToHome}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-slate-100 flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition"
                    title="होम पेज पर वापस जाएं"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>होम</span>
                  </button>
                </div>

                {/* Mobile-Only Horizontal Scrollable Benefit Cards (Swipeable Carousel) */}
                <div className="lg:hidden flex overflow-x-auto gap-2.5 pb-1 pt-0.5 scrollbar-none snap-x -mx-1 px-1">
                  {/* Card 1: 3-Day VIP DESK Trial */}
                  <div className="min-w-[248px] max-w-[270px] p-2.5 bg-gradient-to-br from-amber-500/15 via-slate-900 to-yellow-600/15 border border-amber-500/50 rounded-2xl shrink-0 snap-start space-y-1 shadow-md">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-black text-amber-300 flex items-center gap-1">
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>3-Day Free Trial</span>
                      </span>
                      <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 text-[9px] font-black rounded whitespace-nowrap">
                        VIP DESK सक्रिय
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-tight">
                      ₹6,499/माह मूल्य का <strong className="text-amber-300">VIP DESK सब्सक्रिप्शन</strong> 3 दिन मुफ़्त (99 कार्ड, 4K एक्सपोर्ट, सभी VIP फ्रेम्स)।
                    </p>
                  </div>

                  {/* Card 2: AI Tools & Features */}
                  <div className="min-w-[240px] max-w-[260px] p-2.5 bg-slate-900 border border-slate-700 rounded-2xl shrink-0 snap-start space-y-1 shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-300 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span>AI स्मार्ट टूल्स</span>
                      </span>
                      <span className="text-[9px] text-emerald-400 font-mono">1-क्लिक</span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-tight">
                      AI हेडलाइन जनरेटर, ऑटो-कैप्शन व एक क्लिक में सोशल कार्ड शेयरिंग।
                    </p>
                  </div>

                  {/* Card 3: 24x7 Support */}
                  <div className="min-w-[240px] max-w-[260px] p-2.5 bg-slate-900 border border-slate-700 rounded-2xl shrink-0 snap-start space-y-1 shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-sky-300 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                        <span>सुरक्षा व सहायता</span>
                      </span>
                      <span className="text-[9px] text-amber-400 font-mono">24x7</span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-tight">
                      हेल्पलाइन: <span className="text-emerald-400 font-mono font-bold">+91 9907530001</span> • <span className="text-sky-400 font-mono font-bold">support.ainewsmaker@gmail.com</span>
                    </p>
                  </div>
                </div>

                {/* 2-Step Progress Indicator (Mobile Balanced) */}
                <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-2 sm:p-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setStep2ErrorMsg('');
                        setSetupWizardStep(1);
                      }}
                      className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-2 rounded-xl transition cursor-pointer min-w-0 ${
                        setupWizardStep === 1
                          ? 'bg-amber-400/15 border border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                          : 'bg-slate-950/60 border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                        setupWizardStep === 1
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500 text-white'
                      }`}>
                        {setupWizardStep > 1 ? '✓' : '1'}
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold font-['Noto_Sans_Devanagari'] truncate">
                        प्रोफ़ाइल व संपर्क
                      </span>
                    </button>

                    <div className="hidden sm:block w-6 h-0.5 bg-slate-700" />

                    <div className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-2 rounded-xl transition min-w-0 ${
                      setupWizardStep === 2
                        ? 'bg-amber-400/15 border border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                        : 'bg-slate-950/40 border border-slate-800/80 text-slate-400'
                    }`}>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                        setupWizardStep === 2
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        2
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold font-['Noto_Sans_Devanagari'] truncate">
                        चैनल व ब्रांडिंग
                      </span>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block text-[10px] font-black font-mono text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-lg border border-amber-400/30 shrink-0">
                    {setupWizardStep === 1 ? 'चरण 1 / 2' : 'चरण 2 / 2'}
                  </span>
                </div>

                {/* Form Container */}
                <form
                  onSubmit={handleCompleteSetupSubmit}
                  className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 sm:p-5 shadow-2xl space-y-3 pb-24 sm:pb-5 relative z-10 touch-manipulation"
                >
              {setupWizardStep === 1 ? (
                <div className="space-y-3.5 animate-in fade-in duration-200">
                  {/* ACCOUNT TYPE SELECTION: CHANNEL vs REPORTER */}
              <div className="p-3 sm:p-3.5 bg-slate-950/90 border border-amber-500/40 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>खाता प्रकार चुनें *</span>
                  </label>
                  <span className="text-[10px] text-amber-400 font-bold bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/40">
                    {accountType === 'channel' ? '📺 चैनल मोड' : '🎙️ रिपोर्टर मोड'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setAccountType('channel')}
                    className={`p-3 rounded-xl border-2 flex items-start gap-2.5 transition-all text-left cursor-pointer ${
                      accountType === 'channel'
                        ? 'bg-amber-500/15 border-amber-400 ring-2 ring-amber-400/20 text-white shadow-lg'
                        : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${accountType === 'channel' ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'}`}>
                      <Tv className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-xs sm:text-sm text-white leading-tight whitespace-nowrap truncate">
                        समाचार चैनल के रूप में
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2">
                        अपने न्यूज़ चैनल, डिजिटल पोर्टल या मीडिया संस्थान की पहचान के साथ खाता बनाएँ।
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccountType('reporter')}
                    className={`p-3 rounded-xl border-2 flex items-start gap-2.5 transition-all text-left cursor-pointer ${
                      accountType === 'reporter'
                        ? 'bg-amber-500/15 border-amber-400 ring-2 ring-amber-400/20 text-white shadow-lg'
                        : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${accountType === 'reporter' ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'}`}>
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-xs sm:text-sm text-white leading-tight whitespace-nowrap truncate">
                        पत्रकार / रिपोर्टर के रूप में
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2">
                        अपनी व्यक्तिगत पत्रकार पहचान के साथ समाचार एवं रिपोर्टिंग संबंधी कार्यों के लिए खाता बनाएँ।
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* SECTION A: REPORTER PROFILE WITH LOCKED PRIMARY MOBILE NUMBER */}
              <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3">
                <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-4 h-4" />
                  <span>A. पत्रकार / संपादक विवरण व संपर्क नंबर</span>
                </h3>

                {/* Google Authenticated Primary Email (Read-Only with Switch Option) */}
                <div className="p-3 bg-slate-900/90 rounded-xl border border-blue-500/40 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] text-slate-400 block">सत्यापित ईमेल (Google Primary Email):</span>
                      <span className="text-xs font-mono font-bold text-white truncate block">
                        {(currentUser?.email || tempRegisteredUser?.email || '').toLowerCase() || 'authenticated@gmail.com'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      Verified
                    </span>
                    <button
                      type="button"
                      onClick={handleSwitchGoogleEmail}
                      className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 text-[10px] font-black rounded-lg cursor-pointer transition active:scale-95"
                      title="गलत ईमेल चुन लिया है? दूसरा Google अकाउंट चुनें"
                    >
                      ईमेल बदलें
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        1. पूरा नाम *
                      </label>
                      <input
                        type="text"
                        required
                        value={detailFullName}
                        onChange={(e) => setDetailFullName(e.target.value)}
                        placeholder="यहाँ पत्रकार / संपादक का नाम दर्ज करें"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500/80 placeholder:font-normal"
                      />
                    </div>

                    {accountType === 'reporter' ? (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          पद / पत्रकारिता परिचय *
                        </label>
                        <input
                          type="text"
                          required
                          value={reporterDesignation}
                          onChange={(e) => setReporterDesignation(e.target.value)}
                          placeholder="उदा. ब्यूरो चीफ, विशेष संवाददाता, स्वतंत्र पत्रकार"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500/80 placeholder:font-normal"
                        />
                      </div>
                    ) : (
                      <div className="hidden sm:block" />
                    )}
                  </div>

                  {/* Module 2: State, District, and City in ONE 3-Column Line (No-Scroll Fit) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        2. राज्य / प्रदेश *
                      </label>
                      <select
                        value={reportingState}
                        onChange={(e) => {
                          const newState = e.target.value;
                          setReportingState(newState);
                          setReportingDistrict('');
                        }}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden cursor-pointer"
                      >
                        <option value="">-- राज्य चुनें --</option>
                        {getAllIndianStates().map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        3. ज़िला / ब्यूरो *
                      </label>
                      <select
                        value={reportingDistrict}
                        onChange={(e) => setReportingDistrict(e.target.value)}
                        disabled={!reportingState}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden disabled:opacity-50 cursor-pointer"
                      >
                        {!reportingState && <option value="">पहले राज्य चुनें</option>}
                        {reportingState && (
                          <>
                            <option value="">-- ज़िला चुनें --</option>
                            {getDistrictsForState(reportingState).map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                            {reportingDistrict && !getDistrictsForState(reportingState).includes(reportingDistrict) && (
                              <option value={reportingDistrict}>{reportingDistrict} (कस्टम)</option>
                            )}
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        4. शहर का नाम *
                      </label>
                      <input
                        type="text"
                        required
                        value={detailCityName}
                        onChange={(e) => setDetailCityName(e.target.value)}
                        placeholder="शहर का नाम लिखें"
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500/80 placeholder:font-normal"
                      />
                    </div>
                  </div>
                </div>

                {/* Primary Mobile Number with Mandatory Warning & Single-Line WhatsApp Verification */}
                <div className="pt-1 space-y-1.5">
                  {/* Compact Mandatory Warning Alert */}
                  <div className="p-2 bg-red-950/60 border border-red-500/60 rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <p className="text-[11px] text-red-200 leading-tight">
                      <strong>महत्वपूर्ण सूचना:</strong> WhatsApp Number ही आपका स्थायी प्राइमरी नंबर होगा। खाता सुरक्षा व लॉगिन सत्यापन हेतु सही 10-अंकों का नंबर दर्ज करें।
                    </p>
                  </div>

                  {subscription.isMobileLocked || (isWhatsappVerified && verifiedWhatsappNumber && primaryMobileNumber.replace(/\D/g, '').slice(-10) === verifiedWhatsappNumber) ? (
                    <div className="p-2.5 bg-emerald-950/70 rounded-xl border border-emerald-500/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-emerald-300 shrink-0">WhatsApp (प्राइमरी):</span>
                        <span className="text-xs font-mono font-black text-white truncate">+91 {verifiedWhatsappNumber || subscription.primaryMobile || primaryMobileNumber}</span>
                      </div>
                      <span className="text-[10px] text-emerald-300 font-bold bg-emerald-900/90 px-2 py-0.5 rounded-full border border-emerald-600 flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        सत्यापित / Locked
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-700 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <label className="text-xs font-bold text-slate-300 flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                          <span>5. WhatsApp नंबर (प्राइमरी नंबर) *</span>
                        </label>
                        <span className="text-[10px] text-amber-400 font-bold">
                          🔒 OTP सत्यापन अनिवार्य
                        </span>
                      </div>
                      
                      {/* Number Input with Country Code and Send OTP button (Responsive Mobile Stack) */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <div className="px-2.5 py-2.5 min-h-[42px] flex items-center bg-slate-950 border border-slate-700 rounded-xl text-slate-300 text-xs font-mono font-bold shrink-0">
                            +91
                          </div>
                          <div className="relative flex-1 min-w-0">
                            <Phone className="absolute left-2.5 top-3.5 w-3.5 h-3.5 text-slate-500" />
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              required
                              value={primaryMobileNumber}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                                setPrimaryMobileNumber(val);
                                if (!graphicContactNumber) {
                                  setGraphicContactNumber(val);
                                }
                                if (isWhatsappVerified && val !== verifiedWhatsappNumber) {
                                  setIsWhatsappVerified(false);
                                }
                              }}
                              placeholder="10-अंकों का WhatsApp नंबर"
                              className="w-full min-h-[42px] pl-8 pr-2.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs sm:text-sm font-mono text-white placeholder:text-slate-500/80 focus:border-amber-400 focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleSendWhatsAppOtp}
                          disabled={isSendingOtp || otpCooldown > 0 || primaryMobileNumber.replace(/\D/g, '').length !== 10}
                          className={`w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                            isSendingOtp || otpCooldown > 0 || primaryMobileNumber.replace(/\D/g, '').length !== 10
                              ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                              : 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white shadow-md active:scale-95 cursor-pointer'
                          }`}
                        >
                          {isSendingOtp ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>भेज रहे हैं...</span>
                            </>
                          ) : otpCooldown > 0 ? (
                            <span>पुनः भेजें ({otpCooldown}s)</span>
                          ) : (
                            <span>OTP भेजें</span>
                          )}
                        </button>
                      </div>

                      {/* OTP Input & Verification Row (Responsive Mobile Stack) */}
                      {otpSent && !isWhatsappVerified && (
                        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={whatsappOtp}
                            onChange={(e) => setWhatsappOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="6-अंकों का OTP"
                            className="w-full sm:flex-1 min-w-0 min-h-[44px] px-3 py-2.5 bg-slate-950 border border-emerald-500/60 rounded-xl text-sm font-mono font-bold tracking-widest text-center text-white focus:border-emerald-400 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyWhatsAppOtp}
                            disabled={isVerifyingOtp || whatsappOtp.trim().length !== 6}
                            className={`w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 rounded-xl text-xs font-black shrink-0 transition-all flex items-center gap-1.5 ${
                              isVerifyingOtp || whatsappOtp.trim().length !== 6
                                ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-md font-bold active:scale-95 cursor-pointer'
                            }`}
                          >
                            {isVerifyingOtp ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>सत्यापित हो रहा है...</span>
                              </>
                            ) : (
                              <span>OTP सत्यापित करें</span>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Feedback messages */}
                      {otpStatusMsg && (
                        <div
                          className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                            otpStatusMsg.type === 'success'
                              ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                              : 'bg-red-950/70 border border-red-500/50 text-red-300'
                          }`}
                        >
                          {otpStatusMsg.type === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                          )}
                          <span>{otpStatusMsg.text}</span>
                        </div>
                      )}

                      <p className="text-[10px] text-slate-400">
                        * आधिकारिक WhatsApp Business खाते से आपके नंबर पर 6-अंकों का वेरिफिकेशन कोड भेजा जाएगा।
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION B: MANDATORY WHATSAPP NOTIFICATIONS CONSENT (Step 1) */}
              <div className="p-3 bg-slate-950/90 rounded-xl border border-emerald-500/40 space-y-1.5">
                <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                  <span className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>WhatsApp सहमति (Mandatory) *</span>
                  </span>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/40">
                    अनिवार्य
                  </span>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    required
                    checked={whatsappMarketingConsent}
                    onChange={(e) => setWhatsappMarketingConsent(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-emerald-500 rounded cursor-pointer shrink-0"
                  />
                  <div className="text-xs text-slate-200 leading-snug">
                    <span className="font-bold text-white">
                      हाँ, मैं AI NEWS MAKER से WhatsApp पर महत्वपूर्ण समाचार अलर्ट्स, तकनीकी अपडेट्स व सूचनाएं प्राप्त करने की सहमति देता/देती हूँ। *
                    </span>
                  </div>
                </label>
              </div>

                  {/* Step 1 Error Message (if any) */}
                  {step2ErrorMsg && (
                    <div className="p-3 bg-red-950/80 border border-red-500/80 rounded-xl text-xs text-red-200 text-left flex items-start gap-2 shadow-lg animate-in fade-in">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{step2ErrorMsg}</span>
                    </div>
                  )}

                  {/* Step 1 Next Button */}
                  <div className="pt-2 sticky bottom-0 bg-slate-900/95 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStep2ErrorMsg('');
                        if (!detailFullName.trim()) {
                          setStep2ErrorMsg('⚠️ कृपया अपना पूरा नाम दर्ज करें।');
                          return;
                        }
                        if (!reportingState.trim()) {
                          setStep2ErrorMsg('⚠️ कृपया अपना राज्य / केंद्र शासित प्रदेश (State) चुनें।');
                          return;
                        }
                        if (!reportingDistrict.trim()) {
                          setStep2ErrorMsg('⚠️ कृपया अपना ज़िला / ब्यूरो क्षेत्र चुनें।');
                          return;
                        }
                        if (!detailCityName.trim()) {
                          setStep2ErrorMsg('⚠️ कृपया अपने शहर का नाम लिखें।');
                          return;
                        }
                        if (accountType === 'reporter' && (!reporterDesignation || !reporterDesignation.trim())) {
                          setStep2ErrorMsg('⚠️ कृपया अपना पद / पत्रकारिता परिचय दर्ज करें।');
                          return;
                        }
                        const cleanDigits = (primaryMobileNumber || subscription.primaryMobile || verifiedWhatsappNumber || '').replace(/\D/g, '').slice(-10);
                        if (!subscription.isMobileLocked && (!cleanDigits || cleanDigits.length !== 10)) {
                          setStep2ErrorMsg('⚠️ कृपया आगे बढ़ने के लिए अपना वैध 10-अंकों का WhatsApp नंबर दर्ज करें।');
                          return;
                        }
                        if (!subscription.isMobileLocked && (!isWhatsappVerified || cleanDigits !== verifiedWhatsappNumber)) {
                          setStep2ErrorMsg('⚠️ आगे बढ़ने के लिए WhatsApp OTP द्वारा अपना मोबाइल नंबर सत्यापित करना अनिवार्य है।');
                          return;
                        }
                        if (!whatsappMarketingConsent) {
                          setStep2ErrorMsg('⚠️ आगे बढ़ने के लिए WhatsApp पर समाचार अपडेट्स व सूचनाएं प्राप्त करने की सहमति देना अनिवार्य है।');
                          return;
                        }
                        setSetupWizardStep(2);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full py-3.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-sm sm:text-base rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all transform active:scale-98 cursor-pointer animate-button-shine"
                    >
                      <span>आगे बढ़ें (चरण 2: चैनल नाम व ब्रांडिंग) →</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 animate-in fade-in duration-200">
                  {/* SECTION A: CHANNEL NAME (HINDI & ENGLISH) - MOVED TO STEP 2 WITH STRICT LINGUISTIC VALIDATION */}
                  <div className="p-3 sm:p-3.5 bg-slate-950/80 rounded-xl border border-amber-500/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Tv className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          {accountType === 'channel'
                            ? 'A. चैनल नाम (हिन्दी व English में) *'
                            : 'A. न्यूज़ संस्था / चैनल संबद्धता (वैकल्पिक)'}
                        </span>
                      </h3>
                      <span className="text-[10px] text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/40 font-bold shrink-0">
                        भाषाई शुद्धता अनिवार्य
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          {accountType === 'channel' ? '1. चैनल नाम (हिन्दी में) *' : '1. न्यूज़ संस्था / चैनल (हिन्दी में - वैकल्पिक)'}
                        </label>
                        <input
                          type="text"
                          inputMode="text"
                          autoComplete="organization"
                          required={accountType === 'channel'}
                          value={detailChannelNameHi}
                          onChange={(e) => handleChannelNameHiChange(e.target.value)}
                          placeholder={accountType === 'channel' ? 'यहाँ अपने चैनल का नाम हिन्दी में लिखें (उदा. सच तक न्यूज़)' : 'यदि किसी न्यूज़ चैनल से जुड़े हैं (वैकल्पिक)'}
                          className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500/80 font-['Noto_Sans_Devanagari'] font-bold relative z-10 touch-manipulation"
                        />
                        {scriptWarningHi && (
                          <p className="text-[11px] text-red-400 font-bold mt-1 flex items-center gap-1 animate-in fade-in">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{scriptWarningHi}</span>
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          {accountType === 'channel' ? '2. Channel Name (English में) *' : '2. न्यूज़ संस्था / चैनल (English में - वैकल्पिक)'}
                        </label>
                        <input
                          type="text"
                          inputMode="text"
                          autoComplete="organization"
                          required={accountType === 'channel'}
                          value={detailChannelNameEn}
                          onChange={(e) => handleChannelNameEnChange(e.target.value)}
                          placeholder={accountType === 'channel' ? 'यहाँ अपने चैनल का नाम English में लिखें (उदा. Sach Tak News)' : 'चैनल / संस्था का नाम English में (वैकल्पिक)'}
                          className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500/80 font-mono font-bold relative z-10 touch-manipulation"
                        />
                        {scriptWarningEn && (
                          <p className="text-[11px] text-red-400 font-bold mt-1 flex items-center gap-1 animate-in fade-in">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{scriptWarningEn}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Special User Instruction Note Box */}
                    <div className="p-3 bg-amber-500/10 border border-amber-500/40 rounded-xl flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-200/90 leading-relaxed">
                        <strong>महत्वपूर्ण निर्देश:</strong> कृपया चैनल का नाम सही लिखें, मात्रा और स्पेलिंग सही लिखें। यह बाद में आसानी से चेंज नहीं होगी। हिन्दी फ़ील्ड में केवल देवनागरी (हिन्दी) शब्द ही स्वीकार होंगे तथा English फ़ील्ड में केवल English (A-Z) शब्द ही स्वीकार होंगे।
                      </p>
                    </div>

                    {/* Quick Presets */}
                    {accountType === 'channel' && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[11px] text-slate-400 font-medium">त्वरित प्रीसेट्स:</span>
                        {[
                          { hi: 'एआई न्यूज़ मेकर', en: 'AI News Maker' },
                          { hi: 'ब्रेकिंग न्यूज़', en: 'Breaking News' },
                          { hi: 'लाइव 24', en: 'Live 24' },
                          { hi: 'सच तक न्यूज़', en: 'Sach Tak News' },
                        ].map((preset) => (
                          <button
                            key={preset.en}
                            type="button"
                            onClick={() => {
                              setDetailChannelNameHi(preset.hi);
                              setDetailChannelNameEn(preset.en);
                              setScriptWarningHi('');
                              setScriptWarningEn('');
                            }}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-[11px] text-slate-300 hover:text-white transition cursor-pointer"
                          >
                            {preset.hi}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* SECTION B: CHANNEL LOGO (PNG/JPEG & OPTIONAL ANIMATED GIF) */}
              <div className="p-3 sm:p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span>
                      {accountType === 'channel'
                        ? 'B. चैनल लोगो (PNG / JPEG अनिवार्य) *'
                        : 'B. प्रोफ़ाइल फोटो / लोगो (वैकल्पिक)'}
                    </span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">
                    {accountType === 'channel' ? 'PNG / GIF अनिवार्य' : 'वैकल्पिक'}
                  </span>
                </div>

                {/* 1. Main PNG / Full Size Logo */}
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-200">
                      {accountType === 'channel' ? '1. मुख्य लोगो (PNG / JPEG) *' : '1. प्रोफ़ाइल फोटो या लोगो (वैकल्पिक)'}
                    </span>
                    <span className="text-[10px] text-amber-400 font-medium">
                      {accountType === 'channel' ? 'कार्ड व हेडर पर प्रयुक्त (अनिवार्य)' : 'कार्ड व हेडर पर प्रयुक्त (वैकल्पिक)'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {/* Logo Preview Box */}
                    <div
                      className="w-24 h-24 rounded-2xl bg-slate-900 border-2 border-dashed border-amber-400/60 flex items-center justify-center relative overflow-hidden shrink-0 shadow-inner p-1.5"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                      }}
                    >
                      {detailChannelLogoUrl ? (
                        <img
                          src={detailChannelLogoUrl}
                          alt="Channel Logo Preview"
                          className="max-w-full max-h-full object-contain drop-shadow"
                        />
                      ) : (
                        <div className="text-center p-1">
                          <Tv className="w-6 h-6 text-slate-600 mx-auto" />
                          <span className="text-[9px] text-slate-500 font-bold block mt-1">कोई लोगो नहीं</span>
                        </div>
                      )}
                    </div>

                    {/* Logo Controls (Mobile Balanced Grid) */}
                    <div className="flex-1 w-full space-y-2">
                      <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap">
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleFileUpload}
                          accept="image/*"
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full sm:w-auto justify-center min-h-[42px] px-3.5 py-2 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition"
                        >
                          <Upload className="w-4 h-4 text-slate-950 shrink-0" />
                          <span>लोगो चुनें</span>
                        </button>

                        {detailChannelLogoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setCropperRawImage(detailChannelLogoUrl);
                              setIsCropperOpen(true);
                            }}
                            className="w-full sm:w-auto justify-center min-h-[42px] px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Crop className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>ज़ूम / क्रॉप करें</span>
                          </button>
                        )}

                        {detailChannelLogoUrl && (
                          <button
                            type="button"
                            onClick={handleDirectRemoveWhiteBg}
                            className="w-full sm:w-auto justify-center min-h-[42px] px-3 py-2 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-600 text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                            title="सफेद बैकग्राउंड हटाकर पारदर्शी PNG बनाएं"
                          >
                            <Wand2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>PNG पारदर्शी बनाएं</span>
                          </button>
                        )}

                        {detailChannelLogoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setDetailChannelLogoUrl('');
                              setDetailChannelLogoGifUrl('');
                            }}
                            className="w-full sm:w-auto justify-center min-h-[42px] px-3 py-2 bg-red-950/60 hover:bg-red-900/60 border border-red-700/60 text-red-300 text-xs font-bold rounded-xl transition cursor-pointer"
                          >
                            लोगो हटाएं
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        💡 फुल साइज़ लोगो सीधे लोड होता है — यदि लोगो के चारों तरफ बॉर्डर या ट्रांसपेरेंट बैकग्राउंड है तो वह कटेगा नहीं।
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Optional Animated GIF Logo */}
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <span>🎬</span>
                      <span>2. एनीमेटेड GIF लोगो (वैकल्पिक / Optional)</span>
                    </span>
                    <span className="text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 font-bold shrink-0">
                      वैकल्पिक (Optional)
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {/* GIF Preview */}
                    <div
                      className="w-20 h-20 rounded-2xl bg-slate-900 border-2 border-dashed border-sky-400/60 flex items-center justify-center relative overflow-hidden shrink-0 shadow-inner p-1.5"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                      }}
                    >
                      {detailChannelLogoGifUrl ? (
                        <img
                          src={detailChannelLogoGifUrl}
                          alt="GIF Logo Preview"
                          className="max-w-full max-h-full object-contain drop-shadow"
                        />
                      ) : (
                        <div className="text-center p-1">
                          <span className="text-xl block">🎞️</span>
                          <span className="text-[9px] text-slate-500 font-bold block mt-0.5">GIF नहीं है</span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 w-full space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-wrap">
                        <input
                          type="file"
                          ref={gifFileInputRef}
                          onChange={handleGifUpload}
                          accept="image/gif"
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => gifFileInputRef.current?.click()}
                          className="w-full sm:w-auto justify-center min-h-[42px] px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition"
                        >
                          <Upload className="w-4 h-4 text-slate-950 shrink-0" />
                          <span>GIF लोगो अपलोड करें</span>
                        </button>

                        {detailChannelLogoGifUrl && (
                          <button
                            type="button"
                            onClick={() => setDetailChannelLogoGifUrl('')}
                            className="w-full sm:w-auto justify-center min-h-[42px] px-3 py-2 bg-red-950/60 hover:bg-red-900/60 border border-red-700/60 text-red-300 text-xs font-bold rounded-xl transition cursor-pointer"
                          >
                            GIF हटाएं
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        💡 यदि आपके पास चैनल का घूमता हुआ या चमकीला GIF लोगो है, तो यहाँ अपलोड कर सकते हैं। यह ऐच्छिक है।
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION D: SOCIAL MEDIA ICONS SELECTION */}
              <div className="p-3 sm:p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>D. सोशल मीडिया आइकन्स (कार्ड पर दिखाने के लिए चुनें)</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 shrink-0">ऑन / ऑफ टॉगल</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {[
                    { key: 'youtube', label: 'YouTube', color: 'text-red-500' },
                    { key: 'facebook', label: 'Facebook', color: 'text-blue-500' },
                    { key: 'instagram', label: 'Instagram', color: 'text-pink-500' },
                    { key: 'twitter', label: 'X / Twitter', color: 'text-slate-200' },
                    { key: 'linkedin', label: 'LinkedIn', color: 'text-sky-400' },
                  ].map((soc) => {
                    const isChecked = (socialIcons as any)[soc.key];
                    return (
                      <button
                        key={soc.key}
                        type="button"
                        onClick={() => {
                          setSocialIcons((prev) => ({
                            ...prev,
                            [soc.key]: !isChecked,
                          }));
                        }}
                        className={`flex items-center gap-2 p-2.5 min-h-[44px] rounded-xl border cursor-pointer transition select-none touch-manipulation relative z-10 ${
                          isChecked
                            ? 'bg-slate-900 border-amber-400/80 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          readOnly
                          checked={isChecked}
                          className="accent-amber-400 rounded w-4 h-4 shrink-0 pointer-events-none"
                        />
                        <span className={`text-xs font-bold truncate ${isChecked ? soc.color : ''}`}>
                          {soc.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION E: USERNAME, GRAPHIC CONTACT NUMBER & VISIBILITY TICKMARK */}
              <div className="p-3 sm:p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3">
                <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <AtSign className="w-4 h-4 shrink-0" />
                  <span>E. यूज़रनेम, ग्राफ़िक संपर्क नंबर व वेबसाइट</span>
                </h3>

                {/* Username */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-xs font-bold text-slate-300">
                      6. फाइनल यूज़रनेम (चैनल सोशल हैंडल)
                    </label>
                    <span className="text-[10px] text-slate-400">कार्ड फुटर पर @ हैंडल दिखेगा</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-amber-400 font-bold text-sm">@</span>
                    <input
                      type="text"
                      inputMode="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      required
                      readOnly={Boolean((currentUser as any)?.setupCompleted && initialProfile?.username)}
                      value={username}
                      onChange={(e) => {
                        if (!(currentUser as any)?.setupCompleted || !initialProfile?.username) {
                          setIsUsernameCustomized(true);
                          setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''));
                        }
                      }}
                      placeholder="यहाँ अपना सोशल मीडिया यूज़रनेम दर्ज करें (उदा. yourchannel)"
                      className={`w-full pl-8 pr-3 py-2.5 border rounded-xl text-xs sm:text-sm font-mono placeholder:text-slate-500/80 placeholder:font-normal relative z-10 touch-manipulation ${
                        (currentUser as any)?.setupCompleted && initialProfile?.username
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300 cursor-not-allowed'
                          : 'bg-slate-900 border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                      }`}
                    />
                  </div>
                </div>

                {/* Graphic Display Number with Visibility Checkbox */}
                <div className="pt-1 space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    7. ग्राफ़िक / कार्ड पर संपर्क नंबर (Graphic Contact Number)
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      value={graphicContactNumber}
                      onChange={(e) => setGraphicContactNumber(e.target.value)}
                      placeholder="यहाँ अपना व्हाट्सएप्प / संपर्क नंबर दर्ज करें (उदा. 9876543210)"
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden font-mono placeholder:text-slate-500/80 placeholder:font-normal"
                    />
                  </div>

                  {/* Tickmark for visibility on graphic */}
                  <label className="flex items-center gap-2 cursor-pointer pt-1 select-none">
                    <input
                      type="checkbox"
                      checked={showMobileNumber}
                      onChange={(e) => setShowMobileNumber(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 rounded"
                    />
                    <span className="text-xs text-slate-200 font-bold">
                      ग्राफ़िक / कार्ड में नंबर विजिबल (दिखाएं) रखें (Show Number on Graphic)
                    </span>
                  </label>
                </div>

                {/* Website URL */}
                <div className="pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-xs font-bold text-slate-300 flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>8. वेबसाइट एड्रेस (बिना https:// या www के)</span>
                    </label>
                    <span className="text-[10px] text-slate-400">उदा. yourchannel.com</span>
                  </div>
                  <input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={websiteUrl}
                    onChange={(e) => handleWebsiteChange(e.target.value)}
                    placeholder="यहाँ अपना वेबसाइट एड्रेस दर्ज करें (उदा. yourchannel.com)"
                    className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden font-mono placeholder:text-slate-500/80 placeholder:font-normal relative z-10 touch-manipulation"
                  />
                </div>
              </div>

              {/* SECTION F: MANDATORY 3-DAY VIP DESK FREE TRIAL & TERMS ACCEPTANCE CHECKBOX (Step 2) */}
              <div className="p-3 sm:p-3.5 bg-slate-950/90 rounded-xl border border-amber-500/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-slate-800">
                  <span className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>3-दिवसीय VIP DESK फ्री ट्रायल व सेवा नियम *</span>
                  </span>
                  <span className="text-[10px] text-amber-400 font-bold bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/40 shrink-0">
                    अनिवार्य
                  </span>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-amber-400 rounded cursor-pointer shrink-0"
                  />
                  <div className="text-xs text-slate-200 leading-snug">
                    <span className="font-bold text-white">
                      मुझे 3-दिवसीय फ्री ट्रायल (VIP DESK सब्सक्रिप्शन ₹6,499/माह मूल्य) स्वीकार है एवं मैंने{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModalTab('terms')}
                        className="text-amber-400 underline hover:text-amber-300 font-bold cursor-pointer"
                      >
                        नियम व शर्तें (Terms & Conditions)
                      </button>{' '}
                      और{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModalTab('privacy')}
                        className="text-amber-400 underline hover:text-amber-300 font-bold cursor-pointer"
                      >
                        गोपनीयता नीति (Privacy Policy)
                      </button>{' '}
                      को ध्यानपूर्वक पढ़ लिया है और मैं इनसे सहमत हूँ। *
                    </span>
                  </div>
                </label>
              </div>

              {/* Step 2 Error Message (Uniqueness & Validation) */}
              {step2ErrorMsg && (
                <div className="p-3 bg-red-950/80 border border-red-500/80 rounded-xl text-xs text-red-200 text-left flex items-start gap-2 shadow-lg animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{step2ErrorMsg}</span>
                </div>
              )}

              {/* Step 2 Action Submit Buttons */}
              <div className="pt-2 static sm:sticky sm:bottom-0 bg-slate-900/95 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 z-20">
                <button
                  type="button"
                  onClick={() => {
                    setStep2ErrorMsg('');
                    setSetupWizardStep(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[44px] py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm rounded-xl border border-slate-700 transition cursor-pointer shrink-0 flex items-center justify-center"
                >
                  ← पिछला चरण
                </button>
                <button
                  type="button"
                  onClick={handleCompleteSetupSubmit}
                  disabled={isSubmitting}
                  className="flex-1 min-h-[46px] py-3 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs sm:text-base rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all transform active:scale-98 cursor-pointer disabled:opacity-60 animate-button-shine"
                >
                  <Sparkles className={`w-4 h-4 text-slate-950 shrink-0 ${isSubmitting ? 'animate-spin' : ''}`} />
                  <span>{isSubmitting ? 'सहेजा जा रहा है...' : '✓ सेव करें एवं होम फ़ीड शुरू करें →'}</span>
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Channel Name Confirmation Modal (पुष्टि पॉपअप) */}
        {showChannelNameConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-slate-900 border-2 border-amber-500/70 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 text-left relative">
              {/* Modal Top Header */}
              <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    चैनल नाम शुद्धता व वर्तनी सत्यापन
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    कृपया अपने चैनल के नाम की स्पेलिंग व भाषा की एक बार पुनः जांच कर लें
                  </p>
                </div>
              </div>

              {/* Display Names */}
              <div className="space-y-2">
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">
                    1. चैनल नाम (हिन्दी में / Devanagari):
                  </span>
                  <span className="text-base sm:text-lg font-black text-amber-300 font-['Noto_Sans_Devanagari']">
                    {detailChannelNameHi || '—'}
                  </span>
                </div>

                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">
                    2. Channel Name (English में / Latin A-Z):
                  </span>
                  <span className="text-base sm:text-lg font-black text-cyan-300 font-mono">
                    {detailChannelNameEn || '—'}
                  </span>
                </div>
              </div>

              {/* Exact User Wording Warning Notice */}
              <div className="p-3.5 bg-amber-500/10 border-2 border-amber-500/50 rounded-2xl flex items-start gap-2.5 shadow-sm">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200 leading-relaxed">
                  <strong>पुष्टि करें:</strong> हाँ, मैंने अपने चैनल का नाम पूर्णतः सही एवं शुद्ध हिन्दी/English में लिखा है, सही शब्दों व वर्तनी के साथ लिखा है, कोई भाषाई त्रुटि नहीं है। मुझे ज्ञात है कि यदि कोई त्रुटि होती है तो इसके सुधार के लिए एडमिन से अनुमति लेनी होगी जिसमें <strong>24 से 48 घंटे का समय</strong> लग सकता है।
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowChannelNameConfirmModal(false)}
                  className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs sm:text-sm rounded-xl border border-slate-700 transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>✕</span>
                  <span>संशोधन करें (Edit)</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmChannelNameAndSave}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-xl transition cursor-pointer flex items-center justify-center gap-2 active:scale-98 disabled:opacity-60 animate-button-shine"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                  ) : (
                    <span>✓ हाँ, पूर्णतः सही है (आगे बढ़ें)</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Manual Logo Cropper Modal */}
      <LogoCropperModal
        isOpen={isCropperOpen}
        imageSrc={cropperRawImage}
        onClose={() => setIsCropperOpen(false)}
        onApplyCroppedPng={(pngDataUrl) => {
          setDetailChannelLogoUrl(pngDataUrl);
          setDetailChannelLogoType('png');
        }}
      />

      {/* Google Authenticator 2FA OTP Modal for Admin Google Login */}
      {googleTotpPending && (
        <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-slate-900 border border-emerald-500/40 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className="text-base font-black text-emerald-300">🔐 Google Authenticator 2FA सत्यापन</div>
              <p className="text-xs text-slate-300">
                {googleTotpPending.message || 'मास्टर एडमिन लॉगिन के लिए Google Authenticator ऐप से 6-अंकों का OTP दर्ज करें।'}
              </p>
              <p className="text-[11px] text-amber-300 font-mono">{googleTotpPending.email}</p>
            </div>
            {googleTotpPending.error && (
              <div className="p-2.5 bg-red-950/80 border border-red-700/80 rounded-xl text-xs text-red-200 text-center">
                {googleTotpPending.error}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (googleTotpInput.trim().length !== 6 || isLoggingIn) return;
                setIsLoggingIn(true);
                handleGoogleUserSuccess(
                  googleTotpPending.email,
                  googleTotpPending.name,
                  googleTotpPending.picture,
                  googleTotpPending.idToken,
                  googleTotpInput.trim()
                );
              }}
              className="space-y-3"
            >
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                required
                value={googleTotpInput}
                onChange={(e) => setGoogleTotpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full text-center tracking-[0.45em] font-mono text-2xl font-black py-3 rounded-xl bg-slate-950 border border-emerald-500/40 text-white focus:outline-none focus:border-emerald-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGoogleTotpPending(null);
                    setGoogleTotpInput('');
                    setIsLoggingIn(false);
                  }}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={googleTotpInput.trim().length !== 6 || isLoggingIn}
                  className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs rounded-xl cursor-pointer"
                >
                  {isLoggingIn ? 'सत्यापन...' : 'सत्यापित करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Requirement 1: In-Page Terms & Privacy Modal Popup (Preserves all entered form inputs) */}
      {legalModalTab && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                <span>
                  {legalModalTab === 'terms'
                    ? 'नियम व शर्तें (Terms & Conditions)'
                    : 'गोपनीयता नीति (Privacy Policy)'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setLegalModalTab(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <HelpAndPoliciesView isCompact={true} />
            </div>
            <div className="p-3 border-t border-slate-800 bg-slate-950 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModalTab(null)}
                className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl cursor-pointer shadow transition active:scale-95"
              >
                वापस जाएं (बंद करें)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
