import { Smartphone, Download, Coins, Award, Clock } from 'lucide-react';
import { AdminDevTestingCenter } from './AdminDevTestingCenter';
import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  PlusCircle,
  Sliders,
  FolderTree,
  Upload,
  Check,
  Trash2,
  Tv,
  Key,
  Globe,
  Radio,
  Sparkles,
  LogOut,
  Save,
  Bot,
  Eye,
  EyeOff,
  Zap,
  Lock,
  Phone,
  Crown,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Star,
  ExternalLink,
  Rss,
  Link2,
  RefreshCw,
  Ticket,
  Package,
  AlertCircle,
  ChevronDown,
  Film,
  Layers,
  Mail,
  MapPin,
  Image as ImageIcon,
  Loader2,
  CreditCard,
  X,
} from 'lucide-react';
import { getAllIndianStates, getDistrictsForState, inferStateFromDistrict } from '../data/indianStatesDistricts';
import { ReporterUser } from './LoginModal';
import { NewsFeedPost } from '../data/newsFeedData';
import { getApiUrl, getAuthHeaders, getAuthToken, ensureAuthToken, isTokenExpired } from '../lib/apiConfig';
import { showAppNotification, showAppSuccess, showAppError, showAppWarning, showAppConfirm } from '../lib/notificationService';
import { APP_SUPPORT_CONFIG } from '../lib/supportConfig';
import { CashfreePaymentModal } from './CashfreePaymentModal';
import { COIN_PACKAGES, CoinPackage } from './CoinRechargeModal';
import { AdvancedLogoCropEditor, CropConfig } from './AdvancedLogoCropEditor';
import {
  getUserSubscription,
  fetchAuthoritativeSubscription,
  setUserPlanTier,
  savePrimaryMobileNumber,
  isUserAdmin,
  isEffectiveAdmin,
  isUserSuperAdmin,
  getAdminSystemMode,
  setAdminSystemMode,
  setAdminTestMode,
  getAdminTestPlanTier,
  setAdminTestPlanTier,
  activateFreeTrial,
  redeemPromoCode,
  RedeemResult,
  PLAN_DETAILS,
  PlanFeatureDetail,
  getPlansCatalog,
  sortPlansByCanonicalOrder,
  isVipDeskPlan,
  PLAN_KEY_MAP,
  UserPlanTier,
  UserSubscriptionInfo,
  AdminSystemMode,
  isChannelProfileLocked,
  registerOrUpdateUser,
  getPlanUsers,
  submitLogoChangeRequest,
  getUserLogoChangeRequestStatus,
  getLogoChangeRequests,
  fetchLogoChangeRequests,
  canAccessTemplateManager,
  fetchUserDailyDownloadStatus,
  getCachedUserDailyDownloadStatus,
  UserDailyDownloadStatus,
  checkAccountUniqueness,
} from '../lib/userPlanManager';
import { ChannelProfile } from '../types';
import { getDailyVideoLimitForPlan } from '../lib/aiCoreRules';
import { AdminTemplatePlanManager } from './AdminTemplatePlanManager';
import { UserTemplateManager } from './UserTemplateManager';
const AdminPlansAndPackagesManager = React.lazy(() => import('./AdminPlansAndPackagesManager').then((m) => ({ default: m.AdminPlansAndPackagesManager })));
import { HelpAndPoliciesView } from './HelpAndPoliciesView';
import {
  getCustomFrames,
  saveCustomFrame,
  deleteCustomFrame,
  setActiveCustomFrameId,
  getActiveCustomFrameId,
  CustomFrameItem,
} from '../lib/customFramesManager';
import {
  getAdminRssSources,
  addAdminRssSource,
  toggleAdminRssSource,
  deleteAdminRssSource,
  deleteAdminRssSourceAsync,
  syncAllSourcesLive,
} from '../lib/rssSourceManager';

export const DEFAULT_SOCIAL_ICONS = {
  youtube: true,
  facebook: true,
  instagram: true,
  twitter: true,
  x: true,
  linkedin: true,
};

export const DEFAULT_SOCIAL_LINKS = {
  youtube: '',
  facebook: '',
  instagram: '',
  twitter: '',
  linkedin: '',
  website: '',
};

export const DEFAULT_PROFILE: ChannelProfile = {
  accountType: 'channel',
  fullName: '',
  channelNameHi: '',
  channelNameEn: '',
  channelLogoUrl: '',
  channelLogoType: 'png',
  socialIcons: DEFAULT_SOCIAL_ICONS,
  socialLinks: DEFAULT_SOCIAL_LINKS,
  username: '',
  mobileNumber: '',
  whatsappNumber: '',
  whatsappDisplayNumber: '',
  showMobileNumber: true,
  websiteUrl: '',
  defaultLocation: '',
  city: '',
};

interface ProfileScreenWebProps {
  currentUser: ReporterUser | null;
  onLogout: () => void;
  onAddNewPost: (post: Omit<NewsFeedPost, 'id' | 'timestamp'>) => void;
  onOpenStudio: (templateId?: string) => void;
  onOpenOnboarding?: () => void;
  onNavigateToGenerator?: () => void;
  categories?: { id: string; name: string }[];
  onAddCategory?: (name: string) => void;
  onDeleteCategory?: (id: string) => void;
}

export const ProfileScreenWeb: React.FC<ProfileScreenWebProps> = ({
  currentUser,
  onLogout,
  onAddNewPost,
  onOpenStudio,
  onOpenOnboarding,
  categories = [],
  onAddCategory = () => {},
  onDeleteCategory = () => {},
}) => {
  // Admin check & Channel Profile Lock check with robust fallback for Android WebView
  const effectiveUser = currentUser || (() => {
    try {
      const saved = localStorage.getItem('reporter_auth_session');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: 'यूज़र', email: '', role: 'user',
      district: 'डिजिटल डेस्क'
    };
  })();
  const isRealAdmin = isUserAdmin(effectiveUser) || isUserAdmin(currentUser);
  const isAdmin = isEffectiveAdmin(effectiveUser) || isRealAdmin;
  const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
  const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
  const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
  const isAuthoritativeAdmin = isUserSuperAdmin(cleanEmail) || isBnwAdmin || isAinewsAdmin;
  const defaultAdminLogo = isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : (isAinewsAdmin ? '/assets/ai_news_maker_logo.png' : '');

  // Channel Profile State (Directly synced to Graphic Studio footer)
  const [channelProfile, setChannelProfile] = useState<ChannelProfile>(() => {
    try {
      const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
      const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
      const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
      const defaultAdminLogo = isAinewsAdmin ? '/assets/ai_news_maker_logo.png' : (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : '');

      if (cleanEmail) {
        const specific = localStorage.getItem(`user_profile_${cleanEmail}`);
        if (specific) {
          const parsed = JSON.parse(specific);
          const rawLogo = parsed.channelLogoPngUrl || parsed.channelLogoUrl || '';
          const safeLogo = (!isAinewsAdmin && rawLogo.includes('ai_news_maker_logo.png')) ? '' : (rawLogo || defaultAdminLogo);
          return {
            ...DEFAULT_PROFILE,
            ...parsed,
            channelLogoUrl: safeLogo,
            channelLogoPngUrl: safeLogo,
            channelNameHi: parsed.channelNameHi || (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : '')),
            channelNameEn: parsed.channelNameEn || (isAinewsAdmin ? 'AI News Maker' : (isBnwAdmin ? 'BREAKING NEWS WALA' : '')),
            socialIcons: parsed.socialIcons ? {
              youtube: parsed.socialIcons.youtube !== undefined ? Boolean(parsed.socialIcons.youtube) : true,
              facebook: parsed.socialIcons.facebook !== undefined ? Boolean(parsed.socialIcons.facebook) : true,
              instagram: parsed.socialIcons.instagram !== undefined ? Boolean(parsed.socialIcons.instagram) : true,
              twitter: Boolean(parsed.socialIcons.twitter ?? parsed.socialIcons.x ?? true),
              x: Boolean(parsed.socialIcons.x ?? parsed.socialIcons.twitter ?? true),
              linkedin: Boolean(parsed.socialIcons.linkedin),
            } : DEFAULT_SOCIAL_ICONS,
          };
        }
      }
      const saved = localStorage.getItem('user_channel_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        const parsedEmail = (parsed.email || '').toLowerCase().trim();
        // Strict user isolation: never hydrate another user's or admin's channel profile
        const isMatchingUser = !cleanEmail || !parsedEmail || parsedEmail === cleanEmail;
        if (isMatchingUser) {
          const rawLogo = parsed.channelLogoPngUrl || parsed.channelLogoUrl || '';
          const safeLogo = (!isAinewsAdmin && rawLogo.includes('ai_news_maker_logo.png')) ? '' : (rawLogo || defaultAdminLogo);
          return {
            ...DEFAULT_PROFILE,
            ...parsed,
            channelLogoUrl: safeLogo,
            channelLogoPngUrl: safeLogo,
            channelNameHi: parsed.channelNameHi || (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : '')),
            channelNameEn: parsed.channelNameEn || (isAinewsAdmin ? 'AI News Maker' : (isBnwAdmin ? 'BREAKING NEWS WALA' : '')),
            socialIcons: parsed.socialIcons ? {
              youtube: parsed.socialIcons.youtube !== undefined ? Boolean(parsed.socialIcons.youtube) : true,
              facebook: parsed.socialIcons.facebook !== undefined ? Boolean(parsed.socialIcons.facebook) : true,
              instagram: parsed.socialIcons.instagram !== undefined ? Boolean(parsed.socialIcons.instagram) : true,
              twitter: Boolean(parsed.socialIcons.twitter ?? parsed.socialIcons.x ?? true),
              x: Boolean(parsed.socialIcons.x ?? parsed.socialIcons.twitter ?? true),
              linkedin: Boolean(parsed.socialIcons.linkedin),
            } : DEFAULT_SOCIAL_ICONS,
          };
        }
      }
    } catch {}
    const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
    const isSupportAdmin = cleanEmail === 'support.ainewsmaker@gmail.com';
    const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
    const defaultAdminLogo = (isAinewsAdmin || isSupportAdmin) ? '/assets/ai_news_maker_logo.png' : (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : '');

    return {
      ...DEFAULT_PROFILE,
      fullName: currentUser?.name || (isAinewsAdmin ? 'सुपर एडमिन (Super Admin)' : (isBnwAdmin ? 'मुख्य संपादक' : '')),
      channelNameHi: isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : (localStorage.getItem('app_channel_name') || '')),
      channelNameEn: isAinewsAdmin ? 'AI News Maker' : (isBnwAdmin ? 'BREAKING NEWS WALA' : (localStorage.getItem('app_channel_name_en') || '')),
      channelLogoUrl: defaultAdminLogo,
      channelLogoPngUrl: defaultAdminLogo,
      username: String(currentUser?.username || (isAinewsAdmin ? 'ainewsmaker' : (isBnwAdmin ? 'breakingnewswala' : ''))).replace(/\s+/g, '').replace(/[^a-zA-Z0-9._@-]/g, ''),
    };
  });

  // Enterprise Strict Admin Session Verification:
  // Guarantees an active, non-expired cryptographic auth token exists when viewing Admin Control Room
  useEffect(() => {
    if (isAdmin) {
      const token = getAuthToken();
      if (!token || isTokenExpired(token)) {
        ensureAuthToken().catch(() => {});
      }
    }
  }, [isAdmin]);

  // Fetch Cloud Saved User Profile on Mount or User Change
  useEffect(() => {
    const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    if (!cleanEmail) return;
    const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
    const isSupportAdmin = cleanEmail === 'support.ainewsmaker@gmail.com';
    const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
    const defaultAdminLogo = (isAinewsAdmin || isSupportAdmin) ? '/assets/ai_news_maker_logo.png' : (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : '');

    fetch(getApiUrl(`/api/user-profile?email=${encodeURIComponent(cleanEmail)}`), {
      headers: getAuthHeaders(),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && data.profile) {
          const cloudP = data.profile;
          const rawDist = (cloudP.district || cloudP.location || '').trim();
          const cleanDist = (rawDist === 'सेंट्रल डेस्क / भोपाल' || rawDist === 'हेडक्वार्टर सेंट्रल डेस्क') ? 'भोपाल' : ((isBnwAdmin || isAinewsAdmin) ? (rawDist || 'भोपाल') : rawDist);
          if (cleanDist) setReporterDistrict(cleanDist);

          const rawState = (cloudP.state || '').trim();
          const cleanState = (rawState && !rawState.includes('à¤') && !rawState.includes('Ã')) ? rawState : ((isBnwAdmin || isAinewsAdmin) ? 'मध्य प्रदेश' : rawState);
          if (cleanState) {
            setReporterState(cleanState);
          } else {
            const inf = inferStateFromDistrict(cleanDist);
            setReporterState(inf || ((isBnwAdmin || isAinewsAdmin) ? 'मध्य प्रदेश' : ''));
          }
          setChannelProfile((prev) => {
            const rawCandidate = cloudP.channelLogoUrl || cloudP.channelLogoPngUrl || prev.channelLogoUrl || prev.channelLogoPngUrl || '';
            const resolvedLogo = (!(isAinewsAdmin || isSupportAdmin) && rawCandidate.includes('ai_news_maker_logo.png')) ? '' : (rawCandidate || defaultAdminLogo);
            const merged = {
              ...prev,
              fullName: cloudP.fullName || cloudP.name || prev.fullName,
              channelNameHi: (cloudP.channelNameHi && !cloudP.channelNameHi.includes('à¤')) ? cloudP.channelNameHi : (cloudP.channelName || prev.channelNameHi || (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : ''))),
              channelNameEn: cloudP.channelNameEn || prev.channelNameEn || (isAinewsAdmin ? 'AI News Maker' : (isBnwAdmin ? 'BREAKING NEWS WALA' : '')),
              channelLogoUrl: resolvedLogo,
              channelLogoPngUrl: resolvedLogo,
              channelLogoGifUrl: cloudP.channelLogoGifUrl || prev.channelLogoGifUrl || '',
              channelLogoType: cloudP.channelLogoType || prev.channelLogoType || 'png',
              username: String(cloudP.username || prev.username || '').replace(/\s+/g, '').replace(/[^a-zA-Z0-9._@-]/g, ''),
              mobileNumber: cloudP.mobileNumber || cloudP.mobile || prev.mobileNumber,
              whatsappNumber: cloudP.whatsappNumber || cloudP.mobileNumber || prev.whatsappNumber || prev.mobileNumber || '',
              whatsappDisplayNumber: cloudP.whatsappDisplayNumber || prev.whatsappDisplayNumber || cloudP.whatsappNumber || prev.whatsappNumber || '',
              websiteUrl: cloudP.websiteUrl || prev.websiteUrl,
              district: (() => {
                const rawDist = (cloudP.district || cloudP.location || prev.district || '').trim();
                const cd = (rawDist === 'सेंट्रल डेस्क / भोपाल' || (isBnwAdmin && rawDist === 'हेडक्वार्टर सेंट्रल डेस्क')) ? 'भोपाल' : rawDist;
                return (cd.includes('à¤') || cd.includes('Ã')) ? 'भोपाल' : cd;
              })(),
              location: (() => {
                const rawLoc = (cloudP.location || cloudP.district || prev.location || '').trim();
                const cl = (rawLoc === 'सेंट्रल डेस्क / भोपाल' || (isBnwAdmin && rawLoc === 'हेडक्वार्टर सेंट्रल डेस्क')) ? 'भोपाल' : rawLoc;
                return (cl.includes('à¤') || cl.includes('Ã')) ? 'भोपाल' : cl;
              })(),
              state: cleanState || prev.state || '',
              city: (() => {
                const c = (cloudP.city || prev.city || '').trim();
                return (c.includes('à¤') || c.includes('Ã')) ? 'भोपाल' : c;
              })(),
              address: cloudP.address || prev.address || '',
              pincode: cloudP.pincode || prev.pincode || '',
              socialIcons: (cloudP.socialIcons && Object.keys(cloudP.socialIcons).length > 0)
                ? {
                    youtube: cloudP.socialIcons.youtube !== undefined ? Boolean(cloudP.socialIcons.youtube) : (prev.socialIcons?.youtube ?? true),
                    facebook: cloudP.socialIcons.facebook !== undefined ? Boolean(cloudP.socialIcons.facebook) : (prev.socialIcons?.facebook ?? true),
                    instagram: cloudP.socialIcons.instagram !== undefined ? Boolean(cloudP.socialIcons.instagram) : (prev.socialIcons?.instagram ?? true),
                    twitter: Boolean(cloudP.socialIcons.twitter ?? cloudP.socialIcons.x ?? prev.socialIcons?.twitter ?? true),
                    x: Boolean(cloudP.socialIcons.x ?? cloudP.socialIcons.twitter ?? prev.socialIcons?.x ?? true),
                    linkedin: Boolean(cloudP.socialIcons.linkedin ?? prev.socialIcons?.linkedin ?? false),
                  }
                : (prev.socialIcons || DEFAULT_SOCIAL_ICONS),
              socialLinks: { ...DEFAULT_SOCIAL_LINKS, ...(cloudP.socialLinks || prev.socialLinks || {}) },
              customHeaderPng: cloudP.customHeaderPng !== undefined ? cloudP.customHeaderPng : (prev.customHeaderPng || ''),
              customFooterPng: cloudP.customFooterPng !== undefined ? cloudP.customFooterPng : (prev.customFooterPng || ''),
              whatsappMarketingConsent: cloudP.whatsappMarketingConsent !== undefined ? Boolean(cloudP.whatsappMarketingConsent) : prev.whatsappMarketingConsent,
              whatsappMarketingConsentAt: cloudP.whatsappMarketingConsentAt || prev.whatsappMarketingConsentAt,
            };
            try {
              localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(merged));
              localStorage.setItem('user_channel_profile', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      })
      .catch(() => {});

    // Authoritative Cloud Subscription Fetch
    fetchAuthoritativeSubscription(cleanEmail).then((sub) => {
      setSubscription(sub);
    });

    const handlePlanUpdate = () => {
      setSubscription(getUserSubscription(cleanEmail));
    };
    window.addEventListener('ai_news_user_plan_updated', handlePlanUpdate);
    return () => window.removeEventListener('ai_news_user_plan_updated', handlePlanUpdate);
  }, [currentUser?.email]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const [isLockedForUserState, setIsLockedForUserState] = useState(() => !isAdmin && isChannelProfileLocked(currentUser));
  const isLockedForUser = isLockedForUserState;
  const isLogoLocked = isLockedForUserState || (!isAdmin && Boolean(channelProfile.channelLogoUrl || channelProfile.channelLogoPngUrl));
  const isGifLocked = !isAdmin && Boolean(channelProfile.channelLogoGifUrl);
  const [isLogoReqModalOpen, setIsLogoReqModalOpen] = useState(false);
  const [logoReqType, setLogoReqType] = useState<'logo' | 'gif'>('logo');
  const [isSubmittingLogoReq, setIsSubmittingLogoReq] = useState(false);
  const [logoReqReason, setLogoReqReason] = useState("नया आधिकारिक चैनल लोगो अपडेट करना है");
  const [newRequestedLogoUrl, setNewRequestedLogoUrl] = useState<string>('');
  const [rawUploadedLogoUrl, setRawUploadedLogoUrl] = useState<string>('');
  const [logoCropConfig, setLogoCropConfig] = useState<CropConfig | null>(null);
  const [showCropEditor, setShowCropEditor] = useState<boolean>(false);
  const [logoReqStatus, setLogoReqStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>(() =>
    getUserLogoChangeRequestStatus(currentUser?.email || '', 'logo')
  );
  const [gifReqStatus, setGifReqStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>(() =>
    getUserLogoChangeRequestStatus(currentUser?.email || '', 'gif')
  );

  // Master Admin Social Links (LinkedIn, X/Twitter, etc.) State (Task 3)
  const [selectedSocialPlatform, setSelectedSocialPlatform] = useState<'linkedin' | 'twitter' | 'youtube' | 'facebook' | 'instagram'>('linkedin');
  const [socialLinkInput, setSocialLinkInput] = useState<string>('');
  const [socialLinkSuccessMsg, setSocialLinkSuccessMsg] = useState<string>('');
  const [socialLinkErrorMsg, setSocialLinkErrorMsg] = useState<string>('');

  // WhatsApp Account Linking State (Task 1)
  const [mobileSelectedPlanTab, setMobileSelectedPlanTab] = useState<'all' | 'basic' | 'advanced' | 'professional' | 'vip_desk'>('all');
  const [waLinkStatus, setWaLinkStatus] = useState<{ isLinked: boolean; linkedWhatsAppWaId: string; whatsappVerifiedAt?: number }>({ isLinked: false, linkedWhatsAppWaId: '' });
  const [waLinkLoading, setWaLinkLoading] = useState<boolean>(false);
  const [waGeneratedCode, setWaGeneratedCode] = useState<string>('');
  const [waCodeExpiresIn, setWaCodeExpiresIn] = useState<number>(0);
  const [waOfficialNumber, setWaOfficialNumber] = useState<string>('+91 99075 30001');
  const [waLinkMsg, setWaLinkMsg] = useState<string>('');

  // Fetch WhatsApp Link status on mount / email change
  useEffect(() => {
    if (!cleanEmail) return;
    fetch(getApiUrl('/api/whatsapp/link/status'), {
      headers: { ...getAuthHeaders() }
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          setWaLinkStatus({
            isLinked: Boolean(data.isLinked),
            linkedWhatsAppWaId: data.linkedWhatsAppWaId || '',
            whatsappVerifiedAt: data.whatsappVerifiedAt
          });
        }
      })
      .catch(() => {});
  }, [cleanEmail]);

  // Keep socialLinkInput in sync when selected platform or profile updates
  useEffect(() => {
    const curVal = channelProfile?.socialLinks?.[selectedSocialPlatform] || '';
    setSocialLinkInput(curVal);
    setSocialLinkErrorMsg('');
  }, [selectedSocialPlatform, channelProfile?.socialLinks]);

  // Handle saving individual Social Media Links (LinkedIn, X/Twitter, etc.)
  const handleSaveSocialLink = async (platform: 'linkedin' | 'twitter' | 'youtube' | 'facebook' | 'instagram') => {
    let rawUrl = socialLinkInput.trim();
    if (rawUrl) {
      if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
        if (rawUrl.startsWith('@')) {
          if (platform === 'twitter') rawUrl = `https://x.com/${rawUrl.slice(1)}`;
          else if (platform === 'linkedin') rawUrl = `https://linkedin.com/in/${rawUrl.slice(1)}`;
          else if (platform === 'instagram') rawUrl = `https://instagram.com/${rawUrl.slice(1)}`;
          else if (platform === 'youtube') rawUrl = `https://youtube.com/@${rawUrl.slice(1)}`;
          else if (platform === 'facebook') rawUrl = `https://facebook.com/${rawUrl.slice(1)}`;
        } else {
          rawUrl = `https://${rawUrl}`;
        }
      }
    }

    const updatedLinks = {
      ...DEFAULT_SOCIAL_LINKS,
      ...(channelProfile.socialLinks || {}),
      [platform]: rawUrl,
    };

    const updatedIcons = {
      ...(channelProfile.socialIcons || DEFAULT_SOCIAL_ICONS),
      [platform]: Boolean(rawUrl),
    };

    const updatedProfileData = {
      ...channelProfile,
      socialLinks: updatedLinks,
      socialIcons: updatedIcons,
    };

    setChannelProfile(updatedProfileData);

    try {
      const res = await fetch(getApiUrl('/api/user-profile'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          ...(isAuthoritativeAdmin ? {
            'x-admin-key': 'master-admin',
            'x-user-role': isUserSuperAdmin(cleanEmail) ? 'superadmin' : 'admin',
            'x-admin-email': cleanEmail,
          } : {
            'x-user-role': 'reporter',
            'x-user-email': cleanEmail,
          }),
        },
        body: JSON.stringify({
          ...updatedProfileData,
          email: cleanEmail,
          userId: effectiveUser?.userId || currentUser?.userId || cleanEmail,
        }),
      });

      if (res.ok) {
        const platLabel = platform === 'twitter' ? 'X (Twitter)' : platform === 'linkedin' ? 'LinkedIn' : platform;
        setSocialLinkSuccessMsg(`✅ ${platLabel} लिंक सफलतापूर्वक सुरक्षित हो गया!`);
        setTimeout(() => setSocialLinkSuccessMsg(''), 4000);
        try {
          localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updatedProfileData));
          localStorage.setItem('user_channel_profile', JSON.stringify(updatedProfileData));
        } catch {}
      } else {
        const errJson = await res.json().catch(() => ({}));
        setSocialLinkErrorMsg(errJson.error || 'सोशल लिंक सेव करने में विफलता आई');
      }
    } catch (err: any) {
      setSocialLinkErrorMsg(err.message || 'नेटवर्क त्रुटि आई');
    }
  };

  // Handle WhatsApp Link Code Generation
  const handleGenerateWaLinkCode = async () => {
    setWaLinkLoading(true);
    setWaLinkMsg('');
    try {
      const res = await fetch(getApiUrl('/api/whatsapp/link/generate-code'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });
      const data = await res.json();
      if (data && data.success) {
        setWaGeneratedCode(data.code);
        setWaCodeExpiresIn(data.expiresInSeconds || 600);
        if (data.officialWhatsAppNumber) setWaOfficialNumber(data.officialWhatsAppNumber);
        setWaLinkMsg('✅ 6-अंकों का लिंकिंग कोड तैयार है! कृपया इसे आधिकारिक WhatsApp पर भेजें।');
      } else {
        showAppError(data.error || 'कोड जनरेट करने में समस्या आई', 'लिंकिंग विफल');
      }
    } catch (err: any) {
      showAppError('लिंकिंग कोड जनरेट करने में विफलता: ' + err.message, 'त्रुटि');
    } finally {
      setWaLinkLoading(false);
    }
  };

  // Handle WhatsApp Unlink
  const handleUnlinkWhatsApp = async () => {
    showAppConfirm({
      title: 'WhatsApp अनलिंक करें',
      message: 'क्या आप वाकई अपने AI NEWS MAKER अकाउंट से यह WhatsApp नंबर अनलिंक करना चाहते हैं?',
      confirmText: 'हाँ, अनलिंक करें',
      cancelText: 'रद्द करें',
      isDestructive: true,
      onConfirm: async () => {
        setWaLinkLoading(true);
        try {
          const res = await fetch(getApiUrl('/api/whatsapp/link/unlink'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...getAuthHeaders(),
            },
          });
          const data = await res.json();
          if (data && data.success) {
            setWaLinkStatus({ isLinked: false, linkedWhatsAppWaId: '' });
            setWaGeneratedCode('');
            showAppSuccess('WhatsApp अकाउंट सफलतापूर्वक अनलिंक कर दिया गया है।', 'अनलिंक सफल');
          } else {
            showAppError(data.error || 'अनलिंक करने में समस्या आई', 'त्रुटि');
          }
        } catch (err: any) {
          showAppError('त्रुटि: ' + err.message, 'त्रुटि');
        } finally {
          setWaLinkLoading(false);
        }
      },
    });
  };

  // Manual Username Creation state & handler (Google Email != Username)
  const [isUsernameEditing, setIsUsernameEditing] = useState(false);
  const [manualUsernameInput, setManualUsernameInput] = useState('');
  const [usernameError, setUsernameError] = useState('');

  const handleSaveManualUsername = () => {
    const clean = manualUsernameInput.trim().replace(/^@/, '').toLowerCase();
    if (!clean) {
      setUsernameError('कृपया एक वैध यूज़रनेम दर्ज करें।');
      return;
    }
    if (clean.length < 3 || clean.length > 20) {
      setUsernameError('यूज़रनेम 3 से 20 अक्षरों के बीच होना चाहिए।');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(clean)) {
      setUsernameError('केवल अंग्रेजी अक्षर, अंक और _ (underscore) मान्य हैं।');
      return;
    }

    // Check availability against all registered users
    const users = getPlanUsers();
    const existing = users.find(u => u.username?.toLowerCase() === clean && u.email.toLowerCase() !== (currentUser?.email || '').toLowerCase());
    if (existing) {
      setUsernameError(`'${clean}' यूज़रनेम पहले से किसी अन्य यूज़र द्वारा उपयोग में है। कृपया दूसरा यूज़रनेम चुनें।`);
      return;
    }

    const formattedUsername = `@${clean}`;
    const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();

    setChannelProfile(prev => {
      const updated = { ...prev, username: formattedUsername };
      try {
        localStorage.setItem('user_channel_profile', JSON.stringify(updated));
        localStorage.setItem('user_profile_data', JSON.stringify(updated));
        if (cleanEmail) {
          localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updated));
        }
      } catch {}

      // Immediate server persistence across page refresh
      try {
        fetch(getApiUrl('/api/user-profile'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...updated,
            email: cleanEmail,
            username: clean,
          }),
        }).catch(() => {});

        if (cleanEmail && (isAdmin || isUserSuperAdmin(cleanEmail))) {
          fetch(getApiUrl('/api/admin/update-user'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({
              userId: cleanEmail,
              updates: {
                username: clean,
              },
            }),
          }).catch(() => {});
        }
      } catch {}

      try {
        registerOrUpdateUser({
          email: cleanEmail || 'admin.ainewsmaker@gmail.com',
          name: updated.fullName || 'मुख्य संपादक',
          username: clean,
          isLocked: !isAdmin,
        });
      } catch {}

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('channel_profile_updated', {
            detail: {
              ...updated,
              username: clean,
            },
          })
        );
      }
      return updated;
    });

    try {
      const sessStr = localStorage.getItem('reporter_auth_session');
      if (sessStr) {
        const sess = JSON.parse(sessStr);
        sess.username = clean;
        localStorage.setItem('reporter_auth_session', JSON.stringify(sess));
      }
    } catch {}

    setIsUsernameEditing(false);
    setUsernameError('');
    showAppSuccess(`आपका मनपसंद यूज़रनेम '${formattedUsername}' सफलतापूर्वक सेट हो गया!`, 'यूज़रनेम अपडेट');
  };

  const handleNewRequestedLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (logoReqType === 'gif') {
      if (!file.type.includes('gif') && !file.name.toLowerCase().endsWith('.gif')) {
        showAppWarning('कृपया केवल मान्य एनिमेटेड GIF फ़ाइल (.gif) चुनें।', 'अमान्य फ़ाइल');
        return;
      }
    }

    if (file.size > 15 * 1024 * 1024) {
      showAppWarning('फ़ाइल का आकार 15MB से अधिक नहीं होना चाहिए।', 'फ़ाइल सीमा');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = ev.target?.result as string;
      if (res) {
        setRawUploadedLogoUrl(res);
        setNewRequestedLogoUrl(res);
        if (logoReqType !== 'gif') {
          setShowCropEditor(true);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    let isMounted = true;
    const handleLogoUpdates = () => {
      setTimeout(() => {
        if (!isMounted) return;
        setIsLockedForUserState(!isAdmin && isChannelProfileLocked(currentUser));
        setLogoReqStatus(getUserLogoChangeRequestStatus(currentUser?.email || '', 'logo'));
        setGifReqStatus(getUserLogoChangeRequestStatus(currentUser?.email || '', 'gif'));
      }, 0);
    };

    if (currentUser?.email) {
      fetchLogoChangeRequests(currentUser.email).then(() => handleLogoUpdates()).catch(() => {});
    }

    window.addEventListener('ai_news_logo_requests_updated', handleLogoUpdates);
    window.addEventListener('ai_news_channel_profile_unlocked', handleLogoUpdates);
    window.addEventListener('ai_news_plan_users_changed', handleLogoUpdates);
    return () => {
      isMounted = false;
      window.removeEventListener('ai_news_logo_requests_updated', handleLogoUpdates);
      window.removeEventListener('ai_news_channel_profile_unlocked', handleLogoUpdates);
      window.removeEventListener('ai_news_plan_users_changed', handleLogoUpdates);
    };
  }, [currentUser?.email, isAdmin]);

  // User Rewards Wallet state
  const [walletData, setWalletData] = useState<{
    coinBalance: number;
    pendingCoins: number;
    totalEarnedCoins: number;
  }>({ coinBalance: 0, pendingCoins: 0, totalEarnedCoins: 0 });
  const [walletClaims, setWalletClaims] = useState<any[]>([]);
  const [eligibleDownloads, setEligibleDownloads] = useState<any[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<any[]>([]);
  const [selectedEligibleDownload, setSelectedEligibleDownload] = useState<any | null>(null);
  const [claimScreenshotBase64, setClaimScreenshotBase64] = useState<string>('');
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);
  const [claimSubmitSuccess, setClaimSubmitSuccess] = useState<string>('');
  const [claimSubmitError, setClaimSubmitError] = useState<string>('');
  const [walletRechargeProcessingId, setWalletRechargeProcessingId] = useState<string | null>(null);
  const [walletRechargeFeedback, setWalletRechargeFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [activeCoinPack, setActiveCoinPack] = useState<CoinPackage | null>(null);

  const handleExecuteWalletRecharge = (pack: CoinPackage) => {
    const sub = getUserSubscription(cleanEmail);
    const isExpired = !isAdmin && Boolean(
      sub?.isPlanExpired ||
      sub?.isTrialExpired ||
      (typeof sub?.daysRemaining === 'number' && sub.daysRemaining <= 0)
    );
    if (isExpired) {
      setWalletRechargeFeedback({
        type: 'error',
        text: '⚠️ आपका सब्सक्रिप्शन समाप्त हो चुका है। नया कॉइन पैक रिचार्ज करने के लिए पहले कृपया पैकेज रिन्यू करें। आप अपने मौजूदा कॉइन्स का उपयोग कर सकते हैं।',
      });
      return;
    }
    setActiveCoinPack(pack);
    setWalletRechargeFeedback(null);
    const coinPlan: PlanFeatureDetail = {
      id: pack.id as any,
      planKey: `COIN_PACK_${pack.id.toUpperCase()}` as any,
      nameHi: `${pack.nameHi} (${pack.coins.toLocaleString('en-IN')} कॉइन्स)`,
      nameEn: `${pack.name} (${pack.coins} Coins)`,
      priceDisplay: `₹${pack.price}`,
      priceNum: pack.price,
      durationDays: 365,
      validityLabel: 'लाइफटाइम कॉइन्स',
      period: 'इन्स्टैंट वॉलेट क्रेडिट',
      tagline: `₹${pack.price} में ${pack.coins.toLocaleString('en-IN')} कॉइन्स तुरंत प्राप्त करें`,
      hasWatermark: false,
      features: [
        `${pack.coins.toLocaleString('en-IN')} कॉइन्स सीधे वॉलेट में`,
        'दैनिक डाउनलोड सीमा समाप्त होने पर उपयोग योग्य',
        'अतिरिक्त फ्रेम व ग्राफिक एक्सपोर्ट सुविधा',
      ],
      graphicExportResolution: '1080p',
      maxGraphicsPerDay: 99,
      hasVideoStudio: true,
      hasAiTools: true,
      hasVipDeskFrames: true,
      isActive: true,
    };
    setCashfreeModalPlan(coinPlan);
  };

  const fetchUserWallet = () => {
    const email = (currentUser?.email || channelProfile?.email || '').toLowerCase().trim();
    const uid = currentUser?.userId || currentUser?.uid || '';
    if (!email && !uid) return;
    fetch(`/api/user/wallet?email=${encodeURIComponent(email)}&userId=${encodeURIComponent(uid)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          if (data.wallet) {
            setWalletData(data.wallet);
            if (typeof window !== 'undefined' && data.wallet.coinBalance !== undefined) {
              window.dispatchEvent(new CustomEvent('wallet_balance_updated', { detail: { balance: data.wallet.coinBalance } }));
            }
          }
          if (Array.isArray(data.claims)) setWalletClaims(data.claims);
          if (Array.isArray(data.eligibleDownloads)) setEligibleDownloads(data.eligibleDownloads);
          if (Array.isArray(data.transactions)) setWalletTransactions(data.transactions);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchUserWallet();
    const handleWalletUpdated = () => {
      fetchUserWallet();
    };
    window.addEventListener('wallet_balance_updated', handleWalletUpdated);
    window.addEventListener('ai_news_wallet_updated', handleWalletUpdated);
    return () => {
      window.removeEventListener('wallet_balance_updated', handleWalletUpdated);
      window.removeEventListener('ai_news_wallet_updated', handleWalletUpdated);
    };
  }, [currentUser?.email]);

  const handleScreenshotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setClaimSubmitError('स्क्रीनशॉट फ़ाइल 10MB से कम होनी चाहिए');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      setClaimScreenshotBase64((evt.target?.result as string) || '');
      setClaimSubmitError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitRewardClaim = async () => {
    if (!selectedEligibleDownload) {
      setClaimSubmitError('कृपया पहले वह बोनस समाचार चुनें जिसका आपने ग्राफिक डाउनलोड किया था');
      return;
    }
    if (!claimScreenshotBase64) {
      setClaimSubmitError('कृपया अपने सोशल मीडिया पोस्ट (Instagram, Facebook या WhatsApp) का स्क्रीनशॉट अपलोड करें');
      return;
    }
    setIsSubmittingClaim(true);
    setClaimSubmitError('');
    setClaimSubmitSuccess('');
    try {
      // 1. Upload screenshot
      const upRes = await fetch('/api/rewards/upload-screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: claimScreenshotBase64,
          mimeType: 'image/jpeg',
        }),
      });
      const upData = await upRes.json();
      if (!upData.success || !upData.url) {
        throw new Error(upData.error || 'स्क्रीनशॉट अपलोड विफल रहा');
      }

      // 2. Submit Claim
      const email = (currentUser?.email || channelProfile?.email || '').toLowerCase().trim();
      const uid = currentUser?.userId || currentUser?.uid || email;
      const claimRes = await fetch('/api/rewards/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: uid,
          userEmail: email,
          userName: channelProfile.fullName || currentUser?.name || 'यूज़र',
          username: channelProfile.username || currentUser?.username || 'reporter',
          newsItemId: selectedEligibleDownload.newsItemId,
          newsTitle: selectedEligibleDownload.newsTitle,
          rewardCoins: selectedEligibleDownload.rewardCoins || 5,
          graphicDownloadedAt: selectedEligibleDownload.downloadedAt,
          screenshotUrl: upData.url,
        }),
      });
      const claimData = await claimRes.json();
      if (!claimData.success) {
        throw new Error(claimData.error || 'क्लेम सबमिट नहीं हो सका');
      }

      setClaimSubmitSuccess(`🎉 आपका क्लेम सफलतापूर्वक सबमिट हो गया! एडमिन सत्यापन के बाद ${selectedEligibleDownload.rewardCoins || 5} कॉइन्स आपके वॉलेट में जुड़ जाएंगे।`);
      setClaimScreenshotBase64('');
      setSelectedEligibleDownload(null);
      fetchUserWallet();
    } catch (err: any) {
      setClaimSubmitError(err.message || 'क्लेम सबमिशन में त्रुटि');
    } finally {
      setIsSubmittingClaim(false);
    }
  };

  // Tabs: 'profile', 'membership', 'rewards_wallet', 'sub_users', 'templates_manager', 'policies' - initially closed per requirement
  const [normalUserTab, setNormalUserTab] = useState<'profile' | 'membership' | 'rewards_wallet' | 'sub_users' | 'templates_manager' | 'policies' | ''>('');

  // Sub-Users management state (Section 10)
  const [subUsersList, setSubUsersList] = useState<any[]>([]);
  const [subUsersMaxLimit, setSubUsersMaxLimit] = useState(0);
  const [subUserParentEmail, setSubUserParentEmail] = useState<string | null>(null);
  const [subUserEmailInput, setSubUserEmailInput] = useState('');
  const [subUserNameInput, setSubUserNameInput] = useState('');
  const [isInvitingSubUser, setIsInvitingSubUser] = useState(false);
  const [subUserError, setSubUserError] = useState('');
  const [subUserSuccess, setSubUserSuccess] = useState('');

  const fetchSubUsers = () => {
    const email = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    if (!email) return;
    fetch(getApiUrl(`/api/user/sub-users?email=${encodeURIComponent(email)}`))
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setSubUsersList(data.subUsers || []);
          setSubUsersMaxLimit(data.allowedLimit ?? data.maxSubUsers ?? 0);
          setSubUserParentEmail(data.parentPrimaryEmail || null);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchSubUsers();
  }, [currentUser?.email]);

  const handleInviteSubUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const primaryEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    const subEmail = subUserEmailInput.trim().toLowerCase();
    if (!subEmail || !subEmail.includes('@')) {
      setSubUserError('कृपया एक मान्य ईमेल पता दर्ज करें।');
      return;
    }
    setIsInvitingSubUser(true);
    setSubUserError('');
    setSubUserSuccess('');
    try {
      const res = await fetch(getApiUrl('/api/user/sub-users/invite'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryEmail,
          subUserEmail: subEmail,
          subUserName: subUserNameInput.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'सब-यूज़र जोड़ने में विफल');
      }
      setSubUserSuccess(data.message || 'सब-यूज़र सफलतापूर्वक जोड़ा गया!');
      setSubUserEmailInput('');
      setSubUserNameInput('');
      fetchSubUsers();
    } catch (err: any) {
      setSubUserError(err.message || 'त्रुटि हुई');
    } finally {
      setIsInvitingSubUser(false);
    }
  };

  const handleDeleteSubUser = (subId: string) => {
    showAppConfirm({
      title: 'सब-यूज़र हटाएं',
      message: 'क्या आप वाकई इस सब-यूज़र को हटाना चाहते हैं?',
      confirmText: 'हाँ, हटाएं',
      cancelText: 'रद्द करें',
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(getApiUrl(`/api/user/sub-users/${encodeURIComponent(subId)}`), {
            method: 'DELETE',
          });
          const data = await res.json();
          if (data.success) {
            showAppSuccess('सब-यूज़र हटा दिया गया', 'हटाया गया');
            fetchSubUsers();
          } else {
            showAppError(data.error || 'सब-यूज़र हटाने में विफल', 'त्रुटि');
          }
        } catch (err: any) {
          showAppError(err.message || 'हटाने में त्रुटि', 'त्रुटि');
        }
      },
    });
  };

  const [activeTab, setActiveTab] = useState<'profile' | 'plans_packages' | 'templates' | 'dashboard'>(() => {
    if (isAdmin && typeof window !== 'undefined') {
      const h = window.location.hash.toLowerCase();
      if (h.includes('plan') || h.includes('package') || h.includes('promo')) {
        return 'plans_packages';
      }
      if (h.includes('template')) {
        return 'templates';
      }
      if (h.includes('dashboard') || h.includes('rss') || h.includes('feed')) {
        return 'dashboard';
      }
    }
    return 'profile';
  });

  const [dailyQuotaStatus, setDailyQuotaStatus] = useState<UserDailyDownloadStatus | null>(() => getCachedUserDailyDownloadStatus());

  useEffect(() => {
    fetchUserDailyDownloadStatus(currentUser?.email).then(setDailyQuotaStatus).catch(() => {});
    const handleQuota = (e: any) => {
      if (e?.detail) setDailyQuotaStatus(e.detail);
    };
    window.addEventListener('ai_news_download_status_updated', handleQuota);
    return () => window.removeEventListener('ai_news_download_status_updated', handleQuota);
  }, [currentUser?.email]);

  useEffect(() => {
    if (!isAdmin) {
      if (activeTab !== 'profile') setActiveTab('profile');
      return;
    }
    const handleOpenRss = () => setActiveTab('dashboard');
    const handleOpenTemplates = () => setActiveTab('templates');
    const handleOpenPlans = () => setActiveTab('plans_packages');
    const handleOpenTemplateManagerCustom = () => setNormalUserTab('templates_manager');

    window.addEventListener('open_rss_dashboard', handleOpenRss);
    window.addEventListener('open_template_manager', handleOpenTemplates);
    window.addEventListener('open_plans_packages', handleOpenPlans);
    window.addEventListener('ai_news_open_template_manager', handleOpenTemplateManagerCustom);
    const handleHash = () => {
      const h = window.location.hash.toLowerCase();
      if (h.includes('plan') || h.includes('package') || h.includes('promo')) {
        setActiveTab('plans_packages');
      } else if (h.includes('template')) {
        setActiveTab('templates');
        setNormalUserTab('templates_manager');
      } else if (h.includes('dashboard') || h.includes('rss') || h.includes('feed')) {
        setActiveTab('dashboard');
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => {
      window.removeEventListener('open_rss_dashboard', handleOpenRss);
      window.removeEventListener('open_template_manager', handleOpenTemplates);
      window.removeEventListener('open_plans_packages', handleOpenPlans);
      window.removeEventListener('ai_news_open_template_manager', handleOpenTemplateManagerCustom);
      window.removeEventListener('hashchange', handleHash);
    };
  }, [isAdmin]);

  // Subscription & User Tier State
  const [subscription, setSubscription] = useState<UserSubscriptionInfo>(() => getUserSubscription(currentUser?.email || (typeof window !== 'undefined' ? localStorage.getItem('reporter_email') || localStorage.getItem('user_email') || '' : '')));

  // Part 10: VIP & Pro VIP Dashboard Permission Check - Restricted from Trial, Basic & Advanced
  const isVipOrProDashboardUser =
    isAdmin ||
    subscription.tier === 'ultra' ||
    subscription.tier === 'professional' ||
    subscription.planKey === 'VIP DESK' ||
    subscription.planKey === 'PRO' ||
    Boolean(currentUser?.tier && (currentUser.tier === 'ultra' || currentUser.tier === 'professional'));
  const [mobileInput, setMobileInput] = useState<string>('');
  const [mobileError, setMobileError] = useState<string>('');
  const [planSuccessMsg, setPlanSuccessMsg] = useState<string>('');
  const [cashfreeModalPlan, setCashfreeModalPlan] = useState<any>(null);
  const [userPayments, setUserPayments] = useState<any[]>([]);
  const [isLoadingUserPayments, setIsLoadingUserPayments] = useState(false);

  // Change WhatsApp Primary Number Modal State
  const [isChangeNumberOpen, setIsChangeNumberOpen] = useState(false);
  const [newWhatsappNumber, setNewWhatsappNumber] = useState('');
  const [changeNumberOtp, setChangeNumberOtp] = useState('');
  const [changeNumberVerificationId, setChangeNumberVerificationId] = useState('');
  const [isSendingChangeOtp, setIsSendingChangeOtp] = useState(false);
  const [isVerifyingChangeOtp, setIsVerifyingChangeOtp] = useState(false);
  const [changeOtpSent, setChangeOtpSent] = useState(false);
  const [changeOtpCooldown, setChangeOtpCooldown] = useState(0);
  const [changeOtpStatusMsg, setChangeOtpStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (changeOtpCooldown <= 0) return;
    const timer = setInterval(() => {
      setChangeOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [changeOtpCooldown]);

  const handleSendChangeNumberOtp = async () => {
    setChangeOtpStatusMsg(null);
    const cleanDigits = newWhatsappNumber.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length !== 10) {
      setChangeOtpStatusMsg({ type: 'error', text: 'कृपया नया वैध 10-अंकों का WhatsApp नंबर दर्ज करें।' });
      return;
    }
    const currentClean = (channelProfile.whatsappNumber || channelProfile.mobileNumber || subscription.primaryMobile || '').replace(/\D/g, '').slice(-10);
    if (cleanDigits === currentClean) {
      setChangeOtpStatusMsg({ type: 'error', text: 'यह नंबर पहले से ही आपका प्राइमरी नंबर है।' });
      return;
    }
    setIsSendingChangeOtp(true);
    try {
      const activeEmail = (currentUser?.email || '').toLowerCase().trim();
      const res = await fetch(getApiUrl('/api/auth/send-whatsapp-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanDigits,
          countryCode: '+91',
          purpose: 'change_number',
          email: activeEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setChangeNumberVerificationId(data.verificationId);
        setChangeOtpSent(true);
        setChangeOtpCooldown(data.cooldownSeconds || 60);
        setChangeOtpStatusMsg({ type: 'success', text: '✅ नए नंबर पर 6-अंकों का WhatsApp OTP भेज दिया गया है।' });
      } else {
        const errorText = data.error || 'WhatsApp OTP भेजने में विफल।';
        setChangeOtpStatusMsg({ type: 'error', text: `⚠️ ${errorText}` });
      }
    } catch (err: any) {
      setChangeOtpStatusMsg({ type: 'error', text: `⚠️ कनेक्शन त्रुटि: ${err.message || 'OTP भेजा नहीं जा सका।'}` });
    } finally {
      setIsSendingChangeOtp(false);
    }
  };

  const handleVerifyChangeNumberOtp = async () => {
    setChangeOtpStatusMsg(null);
    const cleanDigits = newWhatsappNumber.replace(/\D/g, '').slice(-10);
    const cleanOtp = changeNumberOtp.trim();
    if (!changeNumberVerificationId) {
      setChangeOtpStatusMsg({ type: 'error', text: 'कृपया पहले OTP भेजें।' });
      return;
    }
    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      setChangeOtpStatusMsg({ type: 'error', text: 'कृपया 6-अंकों का सही OTP दर्ज करें।' });
      return;
    }
    setIsVerifyingChangeOtp(true);
    try {
      const activeEmail = (currentUser?.email || '').toLowerCase().trim();
      const res = await fetch(getApiUrl('/api/auth/verify-whatsapp-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationId: changeNumberVerificationId,
          phone: cleanDigits,
          otp: cleanOtp,
          email: activeEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        savePrimaryMobileNumber(cleanDigits);
        setChannelProfile((prev) => ({
          ...prev,
          whatsappNumber: cleanDigits,
          mobileNumber: cleanDigits,
          whatsappVerified: true,
        }));
        setSubscription(getUserSubscription());
        setChangeOtpStatusMsg({ type: 'success', text: '🎉 बधाई! आपका नया प्राइमरी WhatsApp नंबर सफलतापूर्वक अपडेट हो गया है।' });
        setTimeout(() => {
          setIsChangeNumberOpen(false);
          setNewWhatsappNumber('');
          setChangeNumberOtp('');
          setChangeOtpSent(false);
          setChangeOtpStatusMsg(null);
        }, 2000);
      } else {
        const errorText = data.error || 'अमान्य OTP।';
        setChangeOtpStatusMsg({ type: 'error', text: `⚠️ ${errorText}` });
      }
    } catch (err: any) {
      setChangeOtpStatusMsg({ type: 'error', text: `⚠️ सत्यापन त्रुटि: ${err.message || 'OTP सत्यापित नहीं हो सका।'}` });
    } finally {
      setIsVerifyingChangeOtp(false);
    }
  };

  useEffect(() => {
    const email = (currentUser?.email || '').trim().toLowerCase();
    if (!email) return;
    setIsLoadingUserPayments(true);
    fetch(`/api/user-payments?email=${encodeURIComponent(email)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d && Array.isArray(d.payments)) {
          setUserPayments(d.payments);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingUserPayments(false));
  }, [currentUser?.email]);

  // User Promo Code Redemption State
  const [userPromoInput, setUserPromoInput] = useState<string>('');
  const [isRedeemingPromo, setIsRedeemingPromo] = useState<boolean>(false);
  const [promoRedeemResult, setPromoRedeemResult] = useState<RedeemResult | null>(null);

  // Admin Mode & Test Mode state
  const [adminSystemMode, setAdminSystemModeState] = useState<AdminSystemMode>(() => getAdminSystemMode());
  const [testPlanTier, setTestPlanTierState] = useState<UserPlanTier>(() => getAdminTestPlanTier());
  const [testModeMsg, setTestModeMsg] = useState<string>('');
  const testModeEnabled = adminSystemMode === 'test';
  const setTestModeEnabled = (enabled: boolean) => handleSwitchAdminMode(enabled ? 'test' : 'admin');

  // Switch Admin Mode: Admin Mode vs Test Mode
  const handleSwitchAdminMode = (newMode: AdminSystemMode) => {
    setAdminSystemMode(newMode);
    setAdminSystemModeState(newMode);
    setTestModeMsg(
      newMode === 'test'
        ? `🧪 टेस्ट मोड सक्रिय: अब आप "${PLAN_KEY_MAP[testPlanTier]}" प्लान का वास्तविक यूज़र अनुभव देख रहे हैं।`
        : '⚡ एडमिन मोड सक्रिय: सभी एडमिन कंट्रोल्स अनलॉक हैं।'
    );
    setTimeout(() => setTestModeMsg(''), 4500);
  };

  // Select which plan to preview in Test Mode
  const handleSelectTestPlan = (plan: UserPlanTier) => {
    setAdminTestPlanTier(plan);
    setTestPlanTierState(plan);
    setTestModeMsg(`🧪 अब आप "${PLAN_KEY_MAP[plan]}" प्लान का यूज़र अनुभव टेस्ट कर रहे हैं।`);
    setTimeout(() => setTestModeMsg(''), 4500);
  };

  // Handle Promo Code Redeem
  const handleRedeemPromoCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPromoInput.trim()) return;
    setIsRedeemingPromo(true);
    setPromoRedeemResult(null);

    setTimeout(() => {
      const res = redeemPromoCode(userPromoInput, currentUser);
      setPromoRedeemResult(res);
      setIsRedeemingPromo(false);

      if (res.success) {
        setSubscription(getUserSubscription());
        setPlanSuccessMsg(`🎉 ${res.message}`);
        setUserPromoInput('');
        setTimeout(() => setPlanSuccessMsg(''), 8000);
      }
    }, 250);
  };

  // Form State for Add Feed / News (inside Dashboard tab)
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSummary, setNewSummary] = useState<string>('');
  const [newChannel, setNewChannel] = useState<string>('दैनिक भास्कर (Dainik Bhaskar)');
  const [newCategory, setNewCategory] = useState<string>('breaking');
  const [newImageUrl, setNewImageUrl] = useState<string>('');
  const [isBreaking, setIsBreaking] = useState<boolean>(true);
  const [isExclusive, setIsExclusive] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);

  // RSS & Web Link Feed Sources (Channel -> Category -> URL)
  interface RssFeedSource {
    id: string;
    channelName: string;
    category: string;
    categoryName: string;
    url: string;
    isActive: boolean;
    lastSync: string;
  }

  const [rssSources, setRssSources] = useState<RssFeedSource[]>(() => {
    const sources = getAdminRssSources();
    return sources.map((s) => ({
      id: s.id,
      channelName: s.name,
      category: s.category || 'breaking',
      categoryName: s.category || 'ब्रेकिंग न्यूज़',
      url: s.url,
      isActive: s.isActive,
      lastSync: s.lastFetchedAt ? `${Math.round((Date.now() - s.lastFetchedAt) / 60000)} मिनट पूर्व` : 'सक्रिय',
    }));
  });

  const [rssChannelInput, setRssChannelInput] = useState<string>('');
  const [rssCategoryInput, setRssCategoryInput] = useState<string>('breaking');
  const [rssUrlInput, setRssUrlInput] = useState<string>('');
  const [rssSuccessMsg, setRssSuccessMsg] = useState<string>('');

  const handleAddRssSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rssChannelInput.trim() || !rssUrlInput.trim()) return;

    const catObj = (categories || []).find((c) => c.id === rssCategoryInput);
    const urlLower = rssUrlInput.trim().toLowerCase();
    const isWebType = !urlLower.includes('.xml') && !urlLower.includes('rss') && !urlLower.includes('feed');

    // Add source to system manager & await server confirmation
    const addRes = await addAdminRssSource(
      rssChannelInput.trim(),
      rssUrlInput.trim(),
      isWebType ? 'web' : 'rss',
      catObj?.name || 'देश'
    );

    if (!addRes.success) {
      showToast(`❌ ${addRes.error || 'RSS स्रोत जोड़ने में विफलता'}`);
      return;
    }

    setRssChannelInput('');
    setRssUrlInput('');
    setRssSuccessMsg('नया RSS / वेब लिंक स्रोत सफलतापूर्वक जोड़ा गया और होम फ़ीड में लाइव सिंक हो गया!');
    setTimeout(() => setRssSuccessMsg(''), 4000);
  };

  const handleToggleRssSource = (id: string) => {
    toggleAdminRssSource(id);
    syncAllSourcesLive();
  };

  const handleDeleteRssSource = async (id: string) => {
    const updated = await deleteAdminRssSourceAsync(id);
    setRssSources(updated);
    setRssSuccessMsg('RSS स्रोत सफलतापूर्वक हटा दिया गया है!');
    setTimeout(() => setRssSuccessMsg(''), 3000);
  };

  const handleSyncRssSource = (source: any) => {
    setRssSuccessMsg(`${source.channelName || source.name || 'स्रोत'} का लाइव सिंक प्रारंभ हो रहा है...`);
    syncAllSourcesLive().then((res) => {
      window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
      setRssSuccessMsg(`✅ ${source.channelName || source.name || 'स्रोत'} का लाइव सिंक पूर्ण हो गया! (${res.totalNewItems || 0} ताज़ा समाचार फ़ीड में जुड़े)`);
      setTimeout(() => setRssSuccessMsg(''), 4000);
    });
  };

  const [reporterDistrict, setReporterDistrict] = useState<string>(() => {
    const raw = (currentUser?.district || channelProfile.district || channelProfile.location || '').trim();
    return (raw && raw !== 'सेंट्रल डेस्क / भोपाल' && raw !== 'हेडक्वार्टर सेंट्रल डेस्क') ? raw : ((isBnwAdmin || isAinewsAdmin) ? 'भोपाल' : raw);
  });
  const [reporterState, setReporterState] = useState<string>(() => {
    const rawState = (channelProfile.state || currentUser?.state || '').trim();
    if (rawState) return rawState;
    const rawDist = (currentUser?.district || channelProfile.district || channelProfile.location || '').trim();
    return inferStateFromDistrict(rawDist) || ((isBnwAdmin || isAinewsAdmin) ? 'मध्य प्रदेश' : '');
  });
  const [saveSettingsSuccess, setSaveSettingsSuccess] = useState<boolean>(false);
  const [isSavingBranding, setIsSavingBranding] = useState<boolean>(false);

  // Sync profile when updated externally (e.g. from ChannelOnboardingModal)
  useEffect(() => {
    const handleProfileSync = () => {
      const saved = localStorage.getItem('user_channel_profile');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const parsedEmail = (parsed.email || '').toLowerCase().trim();
          if (cleanEmail && parsedEmail && parsedEmail !== cleanEmail) return;
          const normalized: ChannelProfile = {
            ...DEFAULT_PROFILE,
            ...parsed,
            socialIcons: parsed.socialIcons ? {
              youtube: parsed.socialIcons.youtube !== undefined ? Boolean(parsed.socialIcons.youtube) : true,
              facebook: parsed.socialIcons.facebook !== undefined ? Boolean(parsed.socialIcons.facebook) : true,
              instagram: parsed.socialIcons.instagram !== undefined ? Boolean(parsed.socialIcons.instagram) : true,
              twitter: Boolean(parsed.socialIcons.twitter ?? parsed.socialIcons.x ?? true),
              x: Boolean(parsed.socialIcons.x ?? parsed.socialIcons.twitter ?? true),
              linkedin: Boolean(parsed.socialIcons.linkedin),
            } : DEFAULT_SOCIAL_ICONS,
            socialLinks: { ...DEFAULT_SOCIAL_LINKS, ...(parsed.socialLinks || {}) },
          };
          setChannelProfile(normalized);
          if (parsed.customHeaderPng !== undefined) setCustomHeaderPng(parsed.customHeaderPng);
          if (parsed.customFooterPng !== undefined) setCustomFooterPng(parsed.customFooterPng);
          if (parsed.state) setReporterState(parsed.state);
          if (parsed.district || parsed.location) {
            const rawDist = (parsed.district || parsed.location || '').trim();
            const cleanDist = (rawDist === 'सेंट्रल डेस्क / भोपाल') ? 'भोपाल' : rawDist;
            setReporterDistrict(cleanDist);
            if (!parsed.state) {
              const inf = inferStateFromDistrict(cleanDist);
              if (inf) setReporterState(inf);
            }
          }
        } catch {}
      }
    };
    window.addEventListener('channel_profile_updated', handleProfileSync);
    window.addEventListener('storage', handleProfileSync);
    return () => {
      window.removeEventListener('channel_profile_updated', handleProfileSync);
      window.removeEventListener('storage', handleProfileSync);
    };
  }, []);

  // Sync RSS sources list in real time when updated by admin
  useEffect(() => {
    const syncRss = () => {
      const sources = getAdminRssSources();
      const mapped = sources.map((s) => ({
        id: s.id,
        channelName: s.name,
        category: s.category || 'breaking',
        categoryName: s.category || 'ब्रेकिंग न्यूज़',
        url: s.url,
        isActive: s.isActive,
        lastSync: s.lastFetchedAt ? `${Math.round((Date.now() - s.lastFetchedAt) / 60000)} मिनट पूर्व` : 'सक्रिय',
      }));
      setRssSources(mapped);
    };
    syncRss();
    window.addEventListener('ai_news_admin_rss_sources_updated', syncRss);
    return () => window.removeEventListener('ai_news_admin_rss_sources_updated', syncRss);
  }, []);

  // 4:5 Custom Frames State for PRO & VIP DESK
  const [customFramesList, setCustomFramesList] = useState<CustomFrameItem[]>(() =>
    getCustomFrames(currentUser?.email)
  );
  const [activeFrameId, setActiveFrameId] = useState<string | null>(() => getActiveCustomFrameId());
  const [newFrameName, setNewFrameName] = useState<string>('');
  const [newFrameAsset, setNewFrameAsset] = useState<string>('');
  const [frameUploadError, setFrameUploadError] = useState<string>('');

  useEffect(() => {
    const handleFramesUpdate = () => {
      setCustomFramesList(getCustomFrames(currentUser?.email));
      setActiveFrameId(getActiveCustomFrameId());
    };
    window.addEventListener('ai_news_custom_frames_updated', handleFramesUpdate);
    return () => window.removeEventListener('ai_news_custom_frames_updated', handleFramesUpdate);
  }, [currentUser?.email]);

  const handleCustomFrameFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setFrameUploadError('कृपया वैध इमेज (PNG/JPG) फ़ाइल चुनें');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setNewFrameAsset(reader.result);
          setFrameUploadError('');
          if (!newFrameName) {
            setNewFrameName(file.name.replace(/\.[^/.]+$/, ''));
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveCustomFrameItem = () => {
    if (!newFrameAsset) {
      setFrameUploadError('कृपया 4:5 कस्टम फ्रेम फ़ाइल चुनें');
      return;
    }
    const saved = saveCustomFrame({
      userId: currentUser?.email || 'user',
      name: newFrameName.trim() || 'कस्टम 4:5 फ्रेम',
      assetUrl: newFrameAsset,
    });
    setCustomFramesList(getCustomFrames(currentUser?.email));
    setActiveFrameId(saved.id);
    setNewFrameName('');
    setNewFrameAsset('');
    setFrameUploadError('');
    showToast('✨ 4:5 कस्टम फ्रेम सफलतापूर्वक सहेजा गया!');
  };

  // Custom Header & Custom Footer PNG states (PRO & VIP DESK exclusive)
  const [customHeaderPng, setCustomHeaderPng] = useState<string>(() => {
    try {
      const confStr = localStorage.getItem('profile_header_footer_json');
      if (confStr) {
        const c = JSON.parse(confStr);
        return c.customHeaderPng || c.templates?.graphic_001?.customHeaderPng || '';
      }
    } catch {}
    return (channelProfile as any).customHeaderPng || '';
  });

  const [customFooterPng, setCustomFooterPng] = useState<string>(() => {
    try {
      const confStr = localStorage.getItem('profile_header_footer_json');
      if (confStr) {
        const c = JSON.parse(confStr);
        return c.customFooterPng || c.templates?.graphic_001?.customFooterPng || '';
      }
    } catch {}
    return (channelProfile as any).customFooterPng || '';
  });

  // Header PNG file upload handler
  const handleCustomHeaderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const result = uploadEvent.target?.result as string;
      if (result) setCustomHeaderPng(result);
    };
    reader.readAsDataURL(file);
  };

  // Footer PNG file upload handler
  const handleCustomFooterUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const result = uploadEvent.target?.result as string;
      if (result) setCustomFooterPng(result);
    };
    reader.readAsDataURL(file);
  };

  // Modal state for JPG to Transparent PNG conversion
  const [isJpgModalOpen, setIsJpgModalOpen] = useState(false);
  const [jpgRawImage, setJpgRawImage] = useState('');
  const [jpgConvertedPng, setJpgConvertedPng] = useState('');
  const [jpgProcessing, setJpgProcessing] = useState(false);
  const [logoResetSuccess, setLogoResetSuccess] = useState('');
  const [gifUploadLoading, setGifUploadLoading] = useState(false);
  const [gifUploadError, setGifUploadError] = useState('');
  const [pngUploadLoading, setPngUploadLoading] = useState(false);

  // 1. PNG Primary Channel Logo Upload Handler
  const handlePngLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPngUploadLoading(true);
    const reader = new FileReader();
    reader.onload = async (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        let finalUrl = dataUrl;
        try {
          await ensureAuthToken().catch(() => {});
          const res = await fetch(getApiUrl('/api/upload-logo'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({
              dataUrl,
              logoType: 'png',
              username: channelProfile.username || currentUser?.username || 'admin',
            }),
          });
          const data = await res.json();
          if (data.success && data.logoUrl) {
            finalUrl = data.logoUrl;
          }
        } catch (err) {
          console.warn('PNG upload sync warning:', err);
        }
        const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
        setChannelProfile((prev) => {
          const updated = {
            ...prev,
            channelLogoPngUrl: finalUrl,
            channelLogoUrl: finalUrl,
            channelLogoType: 'png' as const,
          };
          try {
            localStorage.setItem('user_channel_profile', JSON.stringify(updated));
            localStorage.setItem('user_profile_data', JSON.stringify(updated));
            if (cleanEmail) {
              localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updated));
            }
          } catch {}

          // Immediate server persistence across page refresh
          try {
            fetch(getApiUrl('/api/user-profile'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...updated,
                email: cleanEmail,
                channelLogoUrl: finalUrl,
                channelLogoPngUrl: finalUrl,
              }),
            }).catch(() => {});

            if (cleanEmail && (isAdmin || isUserSuperAdmin(cleanEmail))) {
              fetch(getApiUrl('/api/admin/update-user'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                body: JSON.stringify({
                  userId: cleanEmail,
                  updates: {
                    channelLogoUrl: finalUrl,
                    channelLogoPngUrl: finalUrl,
                  },
                }),
              }).catch(() => {});
            }
          } catch {}

          try {
            registerOrUpdateUser({
              email: cleanEmail || 'admin.ainewsmaker@gmail.com',
              name: updated.fullName || 'मुख्य संपादक',
              channelName: updated.channelNameHi,
              channelLogoUrl: finalUrl,
              username: updated.username,
              isLocked: !isAdmin,
            });
          } catch {}

          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('channel_profile_updated', {
                detail: {
                  ...updated,
                  channelLogoUrl: finalUrl,
                  channelLogoPngUrl: finalUrl,
                },
              })
            );
          }
          return updated;
        });
        setPngUploadLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // 2. GIF Channel Logo Upload Handler (Strictly for Pro, VIP Desk & Master Admin; compressed & persisted)
  const handleGifLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGifUploadError('');
    const subTierStr = String(subscription?.tier || '').toLowerCase();
    const subPlanStr = String((subscription as any)?.planName || (subscription as any)?.planKey || '').toLowerCase();
    const userTierStr = String((currentUser as any)?.tier || (currentUser as any)?.planName || '').toLowerCase();
    const isProOrVipOrAdmin =
      isAdmin ||
      isUserMasterAdmin(currentUser) ||
      ['pro', 'professional', 'vip', 'vip desk', 'ultra'].some(
        (t) => subTierStr.includes(t) || subPlanStr.includes(t) || userTierStr.includes(t)
      );
    if (!isProOrVipOrAdmin) {
      const msg = '🔒 एनिमेटेड GIF लोगो केवल Pro, VIP Desk और Master Admin के लिए उपलब्ध है।';
      setGifUploadError(msg);
      showAppWarning(msg, 'प्लान अपग्रेड आवश्यक');
      return;
    }
    if (!file.type.includes('gif') && !file.name.toLowerCase().endsWith('.gif')) {
      const msg = 'कृपया केवल मान्य GIF फाइल (.gif) अपलोड करें';
      setGifUploadError(msg);
      showAppWarning(msg, 'अमान्य फाइल');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      const msg = 'GIF फ़ाइल का आकार 100MB से अधिक नहीं हो सकता।';
      setGifUploadError(msg);
      showAppWarning(msg, 'फ़ाइल आकार सीमा');
      return;
    }
    setGifUploadLoading(true);
    const reader = new FileReader();
    reader.onload = async (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        let finalUrl = dataUrl;
        const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
        const cleanUserId = currentUser?.userId || cleanEmail;
        try {
          await ensureAuthToken().catch(() => {});
          const res = await fetch(getApiUrl('/api/upload-logo'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({
              dataUrl,
              logoType: 'gif',
              fileName: file.name,
              username: channelProfile.username || currentUser?.username || 'admin',
              email: cleanEmail,
              userId: cleanUserId,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success && data.logoUrl) {
            finalUrl = data.logoUrl;
          } else if (!res.ok) {
            setGifUploadError(data.error || 'GIF लोगो सर्वर पर सेव नहीं हो सका।');
            setGifUploadLoading(false);
            return;
          }
        } catch (err) {
          console.warn('GIF upload server sync warning:', err);
          setGifUploadError('GIF अपलोड करते समय नेटवर्क त्रुटि आई।');
          setGifUploadLoading(false);
          return;
        }
        setChannelProfile((prev) => {
          const existingPng = prev.channelLogoPngUrl || (prev.channelLogoUrl?.endsWith('.gif') ? '' : prev.channelLogoUrl) || defaultAdminLogo;
          const updated = {
            ...prev,
            channelLogoGifUrl: finalUrl,
            // Crucial: Primary Logo stays PNG for graphics; Video Studio uses GIF primary with PNG switch!
            channelLogoUrl: existingPng,
            channelLogoPngUrl: existingPng,
          };
          try {
            localStorage.setItem('user_channel_profile', JSON.stringify(updated));
            localStorage.setItem('user_profile_data', JSON.stringify(updated));
            if (cleanEmail) {
              localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updated));
            }
          } catch {}

          // Immediate server persistence across page refresh
          try {
            fetch(getApiUrl('/api/user-profile'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
              body: JSON.stringify({
                ...updated,
                email: cleanEmail,
                channelLogoGifUrl: finalUrl,
              }),
            }).catch(() => {});
          } catch {}

          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('channel_profile_updated', {
                detail: {
                  ...updated,
                  channelLogoGifUrl: finalUrl,
                },
              })
            );
          }
          return updated;
        });
        setGifUploadLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // 2b. Remove GIF Logo (Immediately fallbacks Video Feed to PNG Primary Logo)
  const handleRemoveGifLogo = async () => {
    const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    setChannelProfile((prev) => {
      const existingPng = prev.channelLogoPngUrl || (prev.channelLogoUrl?.endsWith('.gif') ? '' : prev.channelLogoUrl) || defaultAdminLogo;
      const updated = {
        ...prev,
        channelLogoGifUrl: undefined,
        channelLogoType: 'png' as const,
        channelLogoUrl: existingPng,
        channelLogoPngUrl: existingPng,
      };
      try {
        localStorage.setItem('user_channel_profile', JSON.stringify(updated));
        localStorage.setItem('user_profile_data', JSON.stringify(updated));
        if (cleanEmail) {
          localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updated));
        }
      } catch {}

      try {
        fetch(getApiUrl('/api/user-profile'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...updated,
            email: cleanEmail,
            channelLogoGifUrl: '',
          }),
        }).catch(() => {});
      } catch {}

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('channel_profile_updated', {
            detail: {
              ...updated,
              channelLogoGifUrl: undefined,
            },
          })
        );
      }
      return updated;
    });
    try {
      await fetch(getApiUrl('/api/remove-gif-logo'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: channelProfile.username || currentUser?.username || 'admin',
        }),
      });
    } catch {}
  };

  // 3. Admin: JPG to Transparent PNG Converter
  const handleJpgFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const raw = event.target?.result as string;
      if (raw) {
        setJpgRawImage(raw);
        processJpgToTransparentPng(raw);
      }
    };
    reader.readAsDataURL(file);
  };

  const processJpgToTransparentPng = (srcUrl: string) => {
    setJpgProcessing(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = srcUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 512;
      canvas.height = img.naturalHeight || 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setJpgProcessing(false);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;

      // Sample 4 corner pixels to detect background color
      const corners = [
        [0, 0],
        [canvas.width - 1, 0],
        [0, canvas.height - 1],
        [canvas.width - 1, canvas.height - 1],
      ];
      let bgR = 255, bgG = 255, bgB = 255;
      for (const [cx, cy] of corners) {
        const idx = (cy * canvas.width + cx) * 4;
        bgR = d[idx];
        bgG = d[idx + 1];
        bgB = d[idx + 2];
      }

      // Smooth background removal with threshold
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const dist = Math.sqrt(Math.pow(r - bgR, 2) + Math.pow(g - bgG, 2) + Math.pow(b - bgB, 2));
        if (dist < 40) {
          d[i + 3] = 0; // Fully transparent
        } else if (dist < 75) {
          const alpha = ((dist - 40) / 35) * 255;
          d[i + 3] = Math.round(alpha);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const pngUrl = canvas.toDataURL('image/png', 1.0);
      setJpgConvertedPng(pngUrl);
      setJpgProcessing(false);
    };
    img.onerror = () => {
      setJpgProcessing(false);
    };
  };

  const handleConfirmSaveConvertedPng = () => {
    if (!jpgConvertedPng) return;
    setChannelProfile((prev) => ({
      ...prev,
      channelLogoPngUrl: jpgConvertedPng,
      channelLogoUrl: jpgConvertedPng,
      channelLogoType: 'png',
    }));
    setIsJpgModalOpen(false);
  };

  // 4. Admin: Per-user Logo Upload Reset
  const handleAdminResetLogo = () => {
    showAppConfirm({
      title: 'लोगो रीसेट करें',
      message: 'क्या आप चैनल लोगो को डिफ़ॉल्ट पर रीसेट करना चाहते हैं?',
      confirmText: 'हाँ, रीसेट करें',
      cancelText: 'रद्द करें',
      isDestructive: true,
      onConfirm: async () => {
        const defaultLogo = defaultAdminLogo;
        setChannelProfile((prev) => ({
          ...prev,
          channelLogoUrl: defaultLogo,
          channelLogoPngUrl: undefined,
          channelLogoGifUrl: undefined,
          channelLogoType: 'png',
        }));
        if (isAdmin || isUserSuperAdmin(cleanEmail)) {
          try {
            await fetch(getApiUrl('/api/admin/reset-user-logo'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
              body: JSON.stringify({ targetUsername: channelProfile.username || currentUser?.username || 'admin' }),
            });
          } catch {}
        }
        setLogoResetSuccess('लोगो सफलतापूर्वक रीसेट कर दिया गया!');
        setTimeout(() => setLogoResetSuccess(''), 3000);
      },
    });
  };

  // Legacy Logo file upload handler
  const handleLogoUpload = handlePngLogoUpload;

  // 1-Click Transparent PNG Generator (Removes solid/white background)
  const handleMakeLogoTransparent = () => {
    if (!channelProfile.channelLogoUrl) return;
    processJpgToTransparentPng(channelProfile.channelLogoUrl);
    setIsJpgModalOpen(true);
  };

  const handleSaveChannelBranding = async () => {
    setIsSavingBranding(true);
    try {
      const cleanEmail = (effectiveUser?.email || currentUser?.email || '').toLowerCase().trim();
      const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
      const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
      const isSupportAdmin = cleanEmail === 'support.ainewsmaker@gmail.com';
      const defaultAdminLogo = isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : ((isAinewsAdmin || isSupportAdmin) ? '/assets/ai_news_maker_logo.png' : '');

      // Check account uniqueness and restricted brands
      const uniqCheck = checkAccountUniqueness({
        username: channelProfile.username,
        websiteUrl: channelProfile.websiteUrl,
        channelName: channelProfile.channelNameHi,
        currentEmail: cleanEmail,
      });
      if (!uniqCheck.valid) {
        showAppWarning(uniqCheck.error || 'यह यूज़रनेम, वेबसाइट या चैनल नाम उपयोग नहीं किया जा सकता!', 'अमान्य विवरण');
        setIsSavingBranding(false);
        return;
      }

      const isProOrVipUser = subscription.tier === 'professional' || subscription.tier === 'ultra' || isAdmin;
      const effectiveHeaderPng = isProOrVipUser ? customHeaderPng : '';
      const effectiveFooterPng = isProOrVipUser ? customFooterPng : '';

      const userPngCandidate = channelProfile.channelLogoPngUrl || (channelProfile.channelLogoUrl?.endsWith('.gif') ? '' : channelProfile.channelLogoUrl) || '';
      const safeUserLogo = (!isAinewsAdmin && userPngCandidate.includes('ai_news_maker_logo.png')) ? '' : userPngCandidate;

      const primaryPngLogo = safeUserLogo || defaultAdminLogo || (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : isAinewsAdmin ? '/assets/ai_news_maker_logo.png' : '');
      const finalPhone = (channelProfile.whatsappNumber || channelProfile.mobileNumber || '').trim();

      const rawDistrict = (reporterDistrict || channelProfile.district || channelProfile.location || '').trim();
      const candidateDist = (rawDistrict === 'सेंट्रल डेस्क / भोपाल' || rawDistrict === 'हेडक्वार्टर सेंट्रल डेस्क') ? 'भोपाल' : (rawDistrict || ((isBnwAdmin || isAinewsAdmin) ? 'भोपाल' : ''));
      const finalDistrict = (candidateDist.includes('à¤') || candidateDist.includes('Ã')) ? 'भोपाल' : candidateDist;
      
      const candidateState = reporterState || channelProfile.state || ((isBnwAdmin || isAinewsAdmin) ? 'मध्य प्रदेश' : '');
      const finalState = (candidateState.includes('à¤') || candidateState.includes('Ã')) ? 'मध्य प्रदेश' : candidateState;
      
      const candidateCity = (channelProfile.city || ((isBnwAdmin || isAinewsAdmin) ? 'भोपाल' : '')).trim();
      const finalCity = (candidateCity.includes('à¤') || candidateCity.includes('Ã')) ? 'भोपाल' : candidateCity;

      const finalChannelHi = (channelProfile.channelNameHi && !channelProfile.channelNameHi.includes('à¤') && !channelProfile.channelNameHi.includes('Ã'))
        ? channelProfile.channelNameHi
        : (isAinewsAdmin ? 'एआई न्यूज़ मेकर' : (isBnwAdmin ? 'ब्रेकिंग न्यूज़ वाला' : (channelProfile.channelNameHi || '')));
      const finalChannelEn = (channelProfile.channelNameEn && !channelProfile.channelNameEn.includes('Ã'))
        ? channelProfile.channelNameEn
        : (isAinewsAdmin ? 'AI News Maker' : (isBnwAdmin ? 'BREAKING NEWS WALA' : (channelProfile.channelNameEn || '')));

      const finalWhatsappDisplay = (channelProfile.whatsappDisplayNumber !== undefined && channelProfile.whatsappDisplayNumber.trim())
        ? channelProfile.whatsappDisplayNumber.trim()
        : finalPhone;

      const syncedIcons = channelProfile.socialIcons ? {
        youtube: channelProfile.socialIcons.youtube !== undefined ? Boolean(channelProfile.socialIcons.youtube) : true,
        facebook: channelProfile.socialIcons.facebook !== undefined ? Boolean(channelProfile.socialIcons.facebook) : true,
        instagram: channelProfile.socialIcons.instagram !== undefined ? Boolean(channelProfile.socialIcons.instagram) : true,
        twitter: Boolean(channelProfile.socialIcons.twitter ?? channelProfile.socialIcons.x ?? true),
        x: Boolean(channelProfile.socialIcons.x ?? channelProfile.socialIcons.twitter ?? true),
        linkedin: Boolean(channelProfile.socialIcons.linkedin),
      } : DEFAULT_SOCIAL_ICONS;

      const defaultLoc = finalDistrict ? `${finalDistrict}${finalState ? `, ${finalState}` : ''}` : (channelProfile.defaultLocation || finalDistrict);
      const updatedProfile = {
        ...channelProfile,
        channelNameHi: finalChannelHi,
        channelNameEn: finalChannelEn,
        accountType: channelProfile.accountType || 'channel',
        state: finalState,
        district: finalDistrict,
        city: finalCity,
        location: finalDistrict,
        defaultLocation: defaultLoc,
        whatsappNumber: finalPhone,
        whatsappDisplayNumber: finalWhatsappDisplay,
        mobileNumber: finalPhone || channelProfile.mobileNumber,
        showWebsite: channelProfile.showWebsite !== false,
        showMobileNumber: channelProfile.showMobileNumber !== false,
        channelLogoUrl: channelProfile.channelLogoType === 'gif' && channelProfile.channelLogoGifUrl ? channelProfile.channelLogoGifUrl : primaryPngLogo,
        channelLogoPngUrl: primaryPngLogo,
        channelLogoGifUrl: channelProfile.channelLogoGifUrl || undefined,
        channelLogoType: channelProfile.channelLogoType || (channelProfile.channelLogoGifUrl ? 'gif' : 'png'),
        customHeaderPng: effectiveHeaderPng,
        customFooterPng: effectiveFooterPng,
        socialIcons: syncedIcons,
        socialLinks: channelProfile.socialLinks || DEFAULT_SOCIAL_LINKS,
      };

      localStorage.setItem('user_channel_profile', JSON.stringify(updatedProfile));
      localStorage.setItem('app_channel_name', channelProfile.channelNameHi);
      localStorage.setItem('app_channel_name_en', channelProfile.channelNameEn);
      localStorage.setItem('user_profile_data', JSON.stringify(updatedProfile));

      if (cleanEmail) {
        localStorage.setItem(`user_profile_${cleanEmail}`, JSON.stringify(updatedProfile));
      }

      // Save into centralized profile_header_footer_json (Always PNG Primary Logo for Graphics)
      const headerFooterConfig = {
        applyToAll: true,
        customHeaderPng: effectiveHeaderPng,
        customFooterPng: effectiveFooterPng,
        templates: {
          graphic_001: {
            templateId: 'graphic_001',
            brandName: channelProfile.channelNameHi,
            brandTagline: channelProfile.channelNameEn,
            customLogoUrl: primaryPngLogo,
            customHeaderPng: effectiveHeaderPng,
            customFooterPng: effectiveFooterPng,
            socialHandle: channelProfile.username ? (channelProfile.username.startsWith('@') ? channelProfile.username : `@${channelProfile.username}`) : '',
            whatsappNumber: finalPhone,
            showWebsite: channelProfile.showWebsite !== false,
            showMobileNumber: channelProfile.showMobileNumber !== false,
            isConfigured: true,
          },
        },
      };
      localStorage.setItem('profile_header_footer_json', JSON.stringify(headerFooterConfig));

      // For non-admin users, lock profile status user-specifically
      if (!isAdmin && cleanEmail) {
        localStorage.setItem(`channel_profile_locked_${cleanEmail}`, 'true');
        localStorage.removeItem('is_channel_profile_locked');
      }

      // Register or sync user profile record in system database
      registerOrUpdateUser({
        name: channelProfile.fullName || currentUser?.name || 'संपादक',
        email: cleanEmail || 'user@ainewsmaker.online',
        channelName: channelProfile.channelNameHi,
        channelLogoUrl: primaryPngLogo,
        mobile: finalPhone || channelProfile.mobileNumber,
        username: String(channelProfile.username || '').replace(/\s+/g, '').replace(/[^a-zA-Z0-9._@-]/g, ''),
        district: finalDistrict,
        city: (channelProfile.city || '').trim(),
        designation: (channelProfile.designation || '').trim(),
        state: reporterState,
        accountType: channelProfile.accountType || 'channel',
        defaultLocation: defaultLoc,
        isLocked: !isAdmin,
      });

      // Sync to backend cloud server API so cloud domain retains updated branding & logo across refreshes
      try {
        const serverPayload = {
          ...updatedProfile,
          accountType: channelProfile.accountType || 'channel',
          defaultLocation: defaultLoc,
          userId: effectiveUser?.userId || currentUser?.userId || currentUser?.uid || cleanEmail,
          uid: effectiveUser?.userId || currentUser?.userId || currentUser?.uid || cleanEmail,
          email: cleanEmail,
          fullName: channelProfile.fullName || currentUser?.name || 'संपादक',
          username: String(channelProfile.username || '').replace(/\s+/g, '').replace(/[^a-zA-Z0-9._@-]/g, ''),
          websiteUrl: channelProfile.websiteUrl,
          whatsappNumber: finalPhone,
          whatsappDisplayNumber: finalWhatsappDisplay,
          mobileNumber: finalPhone || channelProfile.mobileNumber,
          showWebsite: channelProfile.showWebsite !== false,
          showMobileNumber: channelProfile.showMobileNumber !== false,
          channelNameHi: channelProfile.channelNameHi,
          channelNameEn: channelProfile.channelNameEn,
          channelLogoUrl: channelProfile.channelLogoType === 'gif' && channelProfile.channelLogoGifUrl ? channelProfile.channelLogoGifUrl : primaryPngLogo,
          channelLogoPngUrl: primaryPngLogo,
          channelLogoGifUrl: channelProfile.channelLogoGifUrl || undefined,
          channelLogoType: channelProfile.channelLogoType || (channelProfile.channelLogoGifUrl ? 'gif' : 'png'),
          district: finalDistrict,
          city: (channelProfile.city || '').trim(),
          designation: (channelProfile.designation || '').trim(),
          location: finalDistrict,
          state: reporterState || channelProfile.state || '',
          address: channelProfile.address || '',
          pincode: channelProfile.pincode || '',
          socialIcons: syncedIcons,
          socialLinks: channelProfile.socialLinks || DEFAULT_SOCIAL_LINKS,
          whatsappMarketingConsent: Boolean(channelProfile.whatsappMarketingConsent),
          whatsappMarketingConsentAt: channelProfile.whatsappMarketingConsent ? (channelProfile.whatsappMarketingConsentAt || new Date().toISOString()) : null,
          whatsappMarketingConsentSource: 'profile_settings',
          whatsappMarketingConsentPhone: finalPhone,
          whatsappMarketingConsentUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        };
        let token = await ensureAuthToken().catch(() => '');
        if (!token) token = getAuthToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          ...(isAuthoritativeAdmin ? {
            'x-admin-key': 'master-admin',
            'x-user-role': isUserSuperAdmin(cleanEmail) ? 'superadmin' : 'admin',
            'x-admin-email': cleanEmail,
          } : {
            'x-user-role': 'reporter',
            'x-user-email': cleanEmail,
          }),
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(getApiUrl('/api/user-profile'), {
          method: 'POST',
          headers,
          body: JSON.stringify(serverPayload),
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || 'सर्वर पर प्रोफाइल सहेजने में समस्या आई');
        }
        const data = await res.json();
        if (data && data.profile) {
          const savedProf = data.profile;
          setChannelProfile((p) => ({
            ...p,
            ...savedProf,
            username: String(savedProf.username || p.username || '').replace(/\s+/g, '').replace(/[^a-zA-Z0-9._@-]/g, ''),
            district: savedProf.district || savedProf.location || p.district,
            city: savedProf.city || p.city || '',
            location: savedProf.location || savedProf.district || p.location,
            socialIcons: savedProf.socialIcons || p.socialIcons,
            socialLinks: savedProf.socialLinks || p.socialLinks,
          }));
          if (savedProf.state) {
            setReporterState(savedProf.state);
          } else if (savedProf.district) {
            const inf = inferStateFromDistrict(savedProf.district);
            if (inf) setReporterState(inf);
          }
          if (savedProf.district || savedProf.location) {
            const rawDist = (savedProf.district || savedProf.location || '').trim();
            const cleanDist = (rawDist === 'सेंट्रल डेस्क / भोपाल' || (isBnwAdmin && rawDist === 'हेडक्वार्टर सेंट्रल डेस्क')) ? 'भोपाल' : rawDist;
            setReporterDistrict(cleanDist);
          }
        }
      } catch (err: any) {
        console.error('Cloud server sync error:', err);
        showAppError(`प्रोफाइल सहेजने में विफल: ${err.message || 'सर्वर पर सहेजने में समस्या आई'}`, 'त्रुटि');
        return;
      }

      // Dispatch update event for active studio card
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('channel_profile_updated', {
            detail: {
              ...updatedProfile,
              accountType: channelProfile.accountType || 'channel',
              defaultLocation: defaultLoc,
              channelLogoUrl: primaryPngLogo,
              channelLogoPngUrl: primaryPngLogo,
              channelLogoGifUrl: channelProfile.channelLogoGifUrl || undefined,
              customHeaderPng: effectiveHeaderPng,
              customFooterPng: effectiveFooterPng,
            },
          })
        );
      }

      setSaveSettingsSuccess(true);
      showAppSuccess('ब्रांडिंग व प्रोफाइल सफलतापूर्वक सुरक्षित हो गई!', 'प्रोफाइल अपडेट');
      setTimeout(() => setSaveSettingsSuccess(false), 3000);
    } finally {
      setIsSavingBranding(false);
    }
  };

  // New Category input (inside Dashboard tab)
  const [newCategoryName, setNewCategoryName] = useState<string>('');

  // Refresh subscription when tab loads
  useEffect(() => {
    setSubscription(getUserSubscription());
  }, [activeTab]);

  // Handle saving Primary Mobile Number permanently
  const handleSavePrimaryMobile = (e: React.FormEvent) => {
    e.preventDefault();
    setMobileError('');
    const cleanNumber = mobileInput.trim().replace(/[^0-9]/g, '');
    if (cleanNumber.length !== 10) {
      setMobileError('कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें (उदा. 9876543210)');
      return;
    }
    const success = savePrimaryMobileNumber(cleanNumber);
    if (success) {
      setSubscription(getUserSubscription());
      setMobileInput('');
      showAppSuccess('आपका प्राइमरी मोबाइल नंबर स्थायी रूप से सुरक्षित कर लिया गया है। अब इसे बदला नहीं जा सकेगा।', 'मोबाइल नंबर सुरक्षित');
    } else {
      setMobileError('प्राइमरी मोबाइल नंबर पहले से लॉक है अथवा अमान्य है।');
    }
  };

  // Handle Plan Upgrade & Payment Gateway Checkout
  const handleUpgradePlan = async (tier: UserPlanTier) => {
    const tierRankMap: Record<string, number> = {
      basic: 1, starter: 1, advanced: 2, advance: 2, professional: 3, pro: 3, ultra: 4, vip: 4, 'vip desk': 4, enterprise: 4,
    };
    const curRank = tierRankMap[(subscription.tier || 'basic').toLowerCase()] || 1;
    const tgtRank = tierRankMap[(tier || '').toLowerCase()] || 1;

    if (tgtRank < curRank) {
      showAppWarning('डाउनग्रेड संभव नहीं है। आप केवल उच्चतर प्लान में अपग्रेड कर सकते हैं।', 'योजना परिवर्तन');
      return;
    }

    if (tier === 'basic') {
      if (curRank > 1) {
        showAppWarning('डाउनग्रेड संभव नहीं है। आप केवल उच्चतर प्लान में अपग्रेड कर सकते हैं।', 'योजना परिवर्तन');
        return;
      }
      setUserPlanTier('basic');
      const updated = getUserSubscription();
      setSubscription(updated);
      setPlanSuccessMsg('बेसिक प्लान सक्रिय किया गया।');
      setTimeout(() => setPlanSuccessMsg(''), 4000);
      return;
    }
    const catalog = sortPlansByCanonicalOrder(getPlansCatalog());
    const planDetail = catalog.find((p) => p.id === tier) || PLAN_DETAILS.find((p) => p.id === tier) || null;
    if (planDetail) {
      setCashfreeModalPlan(planDetail);
    } else {
      setUserPlanTier(tier);
      const updated = getUserSubscription();
      setSubscription(updated);
      setPlanSuccessMsg(`🎉 बधाई! आपका प्लान सफलतापूर्वक सक्रिय हो गया है।`);
      setTimeout(() => setPlanSuccessMsg(''), 6000);
    }
  };

  // Toggle Admin Test Mode
  const handleToggleTestMode = () => {
    const newState = !testModeEnabled;
    setTestModeEnabled(newState);
    setAdminTestMode(newState);
    setTestModeMsg(newState ? '🧪 एडमिन टेस्ट मोड सक्रिय (Test Sandbox Enabled)' : '🔴 लाइव प्रोडक्शन मोड सक्रिय');
    setTimeout(() => setTestModeMsg(''), 4000);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    onAddNewPost({
      title: newTitle.trim(),
      summary: newSummary.trim() || newTitle.trim(),
      sourceChannel: newChannel,
      sourceUrl: 'https://ainewsmaker.online',
      category: newCategory,
      categoryName: (categories || []).find((c) => c.id === newCategory)?.name || 'ताज़ा खबर',
      publishedTime: 'अभी-अभी',
      imageUrl: newImageUrl.trim() || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&auto=format&fit=crop',
      breaking: isBreaking,
      isExclusive: isExclusive,
    });

    setSubmitSuccess(true);
    setNewTitle('');
    setNewSummary('');
    setNewImageUrl('');
    setTimeout(() => setSubmitSuccess(false), 3000);
  };



  // Get active tier badge details
  const activePlanDetail = PLAN_DETAILS.find((p) => p.id === subscription.tier) || PLAN_DETAILS[0];

  const renderMembershipUpgradeSection = () => (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* SECTION 2: 4-TIER PLANS & UPGRADE (Basic, Advanced, Professional, Ultra) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
              <div className="border-b border-slate-800 pb-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-gradient-to-br from-amber-500 to-red-600 rounded-lg text-slate-950">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        <span>मेंबरशिप प्लान व अपग्रेड</span>
                        <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 text-[10px] font-black rounded">
                          4 यूज़र स्तर
                        </span>
                      </h3>
                      <p className="text-xs text-slate-400">
                        नए अकाउंट में 3 दिन का VIP DESK फ्री ट्रायल (₹6,499 मूल्य) — नियमित सदस्यता से 99 कार्ड्स व 4K क्वालिटी पाएँ
                      </p>
                    </div>
                  </div>

                  {/* Active Plan Pill */}
                  <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-2">
                    <span>वर्तमान प्लान:</span>
                    <span className="text-amber-400 font-black">
                      {subscription.isTrialActive || subscription.isProTrial ? 'ट्रायल पीरियड (3-Day VIP DESK Trial)' : activePlanDetail.nameHi}
                    </span>
                  </div>
                </div>
              </div>

              {/* Master Branding / Plan Status Alert Banner (User Only) */}
              {!isAdmin && (
                subscription.isTrialActive || subscription.isProTrial ? (
                  <div className="p-4 bg-amber-500/10 border-2 border-amber-500/50 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                        <Sparkles className="w-5 h-5 text-amber-400" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-amber-300 uppercase">
                          ट्रायल पीरियड (3-Day Free Trial — VIP DESK) — {subscription.daysRemaining} दिन शेष
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                          आप वर्तमान में <strong className="text-white">3-दिवसीय फ्री ट्रायल पीरियड</strong> पर हैं। आपको इन 3 दिनों के लिए <strong className="text-amber-300">VIP DESK सब्सक्रिप्शन (₹6,499/माह मूल्य)</strong> की सभी प्रीमियम सुविधाएँ (99 कार्ड/दिन, 30 वीडियो/दिन, 4K Ultra HD, कस्टम फ़ॉन्ट अपलोड, बिना किसी वॉटरमार्क, सभी VIP फ्रेम्स) बिल्कुल निःशुल्क दी जा रही हैं। 3 दिन बाद सेवा जारी रखने के लिए नीचे दिए गए पैकेज परचेस करें।
                        </div>
                      </div>
                    </div>
                  </div>
                ) : subscription.tier === 'basic' ? (
                  <div className="p-4 bg-amber-950/60 border border-amber-600/70 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-amber-300 uppercase">
                          {subscription.isTrialExpired ? '3-दिन VIP DESK फ्री ट्रायल समाप्त' : `बेसिक यूजर: 3 दिन VIP DESK ट्रायल सक्रिय (${subscription.daysRemaining} दिन शेष)`}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">
                          बेसिक प्लान में आपके द्वारा बनाए गए सभी ग्राफिक पर <b>मास्टर ब्रांडिंग अनिवार्य</b> रहेगी। 1080p Full HD व अधिक डाउनलोड सीमा के लिए कृपया नीचे दिए गए किसी भी प्लान में अपग्रेड करें।
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleUpgradePlan('advanced')}
                      className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl shrink-0 shadow-lg cursor-pointer transition"
                    >
                      प्लान अपग्रेड करें
                    </button>
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-950/60 border border-emerald-600/70 rounded-2xl flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-black text-emerald-300 uppercase">
                        ✅ प्रीमियम सक्रिय ({activePlanDetail.nameHi})
                      </div>
                      <div className="text-xs text-emerald-100/90 mt-0.5">
                        आपके सभी कार्ड्स और वीडियो <b>अल्ट्रा-शार्प क्वालिटी</b> में रेंडर हो रहे हैं।
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Mobile 1-2-3-4 Tab Selector (Optimal UX on small screens) */}
              <div className="md:hidden flex items-center justify-between gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl mb-3">
                {[
                  { id: 'all', label: 'सभी (1-4)' },
                  { id: 'basic', label: '1. बेसिक' },
                  { id: 'advanced', label: '2. एडवांस' },
                  { id: 'professional', label: '3. प्रो' },
                  { id: 'vip_desk', label: '4. वीआईपी' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileSelectedPlanTab(tab.id as any)}
                    className={`flex-1 py-1.5 px-1 text-[11px] font-black rounded-lg transition-all text-center cursor-pointer ${
                      mobileSelectedPlanTab === tab.id
                        ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* 4 Plan Cards Grid - 2x2 on Desktop, Filterable on Mobile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                {sortPlansByCanonicalOrder(getPlansCatalog())
                  .filter((plan) => {
                    if (mobileSelectedPlanTab === 'all') return true;
                    if (mobileSelectedPlanTab === 'vip_desk') return isVipDeskPlan(plan);
                    return plan.id === mobileSelectedPlanTab;
                  })
                  .map((plan) => {
                  const isVipPlan = isVipDeskPlan(plan);
                  const isTrialUser = Boolean(subscription.isTrialActive || subscription.isProTrial);
                  const isCurrent = isTrialUser ? plan.id === 'professional' : (subscription.tier === plan.id);
                  const regPrice = plan.id === 'basic' ? 2999 : plan.id === 'advanced' ? 4999 : plan.id === 'professional' ? 6999 : 9999;
                  const discountPct = plan.discountPercent || (plan.id === 'basic' ? 67 : plan.id === 'advanced' ? 50 : plan.id === 'professional' ? 40 : 35);
                  const regPriceDisplay = plan.regularPriceDisplay || `₹${regPrice.toLocaleString('en-IN')}`;
                  const rawDailyCards = plan.maxGraphicsPerDay ?? plan.dailyDownloadLimit ?? (isVipPlan ? 99 : plan.id === 'professional' ? 50 : plan.id === 'advanced' ? 25 : 10);
                  const dailyCards = isVipPlan && rawDailyCards >= 999 ? 99 : rawDailyCards;
                  const dailyVideoInfo = getDailyVideoLimitForPlan(plan.id);
                  
                  return (
                    <div
                      key={plan.id}
                      className={`relative rounded-2xl p-4 sm:p-5 border flex flex-col justify-between transition-all duration-300 ${
                        isCurrent
                          ? 'bg-gradient-to-b from-slate-900 to-slate-950 border-amber-400 shadow-xl shadow-amber-500/10 ring-2 ring-amber-400/50'
                          : isVipPlan
                          ? 'bg-gradient-to-b from-amber-950/20 via-slate-950 to-slate-950 border-amber-500/50 hover:border-amber-400 shadow-lg shadow-amber-500/5'
                          : plan.popular
                          ? 'bg-gradient-to-b from-blue-950/20 via-slate-950 to-slate-950 border-blue-500/60 hover:border-blue-400 shadow-lg shadow-blue-500/5'
                          : 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-1 mb-2.5">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                          isCurrent
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : plan.popular
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                            : isVipPlan
                            ? 'bg-gradient-to-r from-amber-500 to-red-600 text-slate-950 font-black shadow-sm'
                            : 'bg-slate-800 text-slate-300'
                        }`}>
                          {isCurrent ? (isTrialUser ? 'सक्रिय प्लान (PRO - ट्रायल पीरियड)' : 'सक्रिय प्लान (Active)') : plan.badge}
                        </span>

                        {plan.id === 'basic' ? (
                          <span className="text-[9.5px] text-amber-400 font-bold bg-amber-950/70 px-2 py-0.5 rounded-md border border-amber-800/80">
                            मास्टर ब्रांडिंग
                          </span>
                        ) : (
                          <span className="text-[9.5px] text-emerald-400 font-bold bg-emerald-950/70 px-2 py-0.5 rounded-md border border-emerald-800/80 flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                            <span>{isVipPlan ? '4K अल्ट्रा एचडी' : 'फुल एचडी 1080p'}</span>
                          </span>
                        )}
                      </div>

                      {/* Plan Name & Pricing */}
                      <div>
                        <h4 className="text-base font-black text-white flex items-center gap-1.5">
                          {isVipPlan ? (
                            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span>{plan.nameHi}</span>
                        </h4>

                        <div className="mt-2.5 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs text-slate-500 line-through font-bold">
                              {regPriceDisplay}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-gradient-to-r from-red-600 to-amber-600 text-white shadow-xs animate-pulse">
                              🔥 Launching Offer ({discountPct}% OFF)
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-amber-400 font-mono">{plan.priceDisplay}</span>
                            <span className="text-xs text-slate-400">/ {plan.period || 'माह'}</span>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400 mt-2 min-h-[30px] leading-tight">
                          {plan.tagline}
                        </p>

                        {/* Detailed Key Specs (Matching Admin Manager) */}
                        <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between text-slate-400">
                            <span>मास्टर ब्रांडिंग:</span>
                            <span className={plan.id === 'basic' ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>
                              {plan.id === 'basic' ? 'अनिवार्य' : '✅ कस्टम लोगो व नाम'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-400">
                            <span>एक्सपोर्ट क्वालिटी:</span>
                            <span className="text-white font-bold">{plan.graphicExportResolution || (plan.id === 'basic' ? '720p HD' : plan.id === 'advanced' ? '1080p Full HD' : isVipPlan ? '4K Ultra HD' : '1080p Full HD')}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-400">
                            <span>दैनिक कार्ड सीमा:</span>
                            <span className="text-amber-300 font-mono font-bold">{dailyCards} कार्ड्स/दिन</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-400">
                            <span>दैनिक वीडियो सीमा:</span>
                            <span className="text-sky-300 font-mono font-bold">{dailyVideoInfo.displayLabel}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-400">
                            <span>वीडियो व रील एक्सेस:</span>
                            <span className={plan.id === 'basic' ? 'text-slate-400 font-bold' : 'text-emerald-400 font-bold'}>
                              {plan.id === 'basic' ? 'ट्रायल केवल' : '✅ फुल एक्सेस'}
                            </span>
                          </div>
                        </div>

                        {/* Feature Checklist */}
                        <div className="space-y-1.5 pt-2.5 border-t border-slate-800/80 my-2.5 text-[11px] text-slate-300">
                          {plan.features.map((feat, idx) => (
                            <div key={idx} className="flex items-start gap-1.5 leading-snug">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>
                                {String(feat || '')
                                  .replace(/(?:\s*\(99\s*Cards\s*\/\s*Day\))+(\s*\(99\s*Cards\s*\/\s*Day\))?/gi, ' (99 Cards / Day)')
                                  .replace(/(\(\d+\s*Cards\s*\/\s*Day\))(?:\s*\1)+/gi, '$1')
                                  .trim()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Plan Action Button */}
                      <div className="pt-2">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('plans_packages')}
                            className="w-full py-2 bg-slate-950 hover:bg-slate-800 text-amber-300 font-bold text-xs rounded-xl border border-amber-500/40 flex items-center justify-center gap-1.5 cursor-pointer transition"
                            title="एडमिन मोड: प्लान सेटिंग्स प्रबंधित करें"
                          >
                            <Sliders className="w-3.5 h-3.5 text-amber-400" />
                            <span>⚙️ प्लान सेटिंग्स (Admin Managed)</span>
                          </button>
                        ) : isCurrent && !isTrialUser ? (
                          subscription.isPlanExpired || subscription.isTrialExpired ? (
                            <button
                              type="button"
                              onClick={() => handleUpgradePlan(plan.id)}
                              className="w-full py-2.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>पुनः सक्रिय करें (Reactivate Plan)</span>
                            </button>
                          ) : (
                            <div className="w-full py-2.5 bg-slate-800 text-amber-300 text-center font-black text-xs rounded-xl border border-amber-400/40">
                              ✓ वर्तमान सक्रिय प्लान
                            </div>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUpgradePlan(plan.id)}
                            className={`w-full py-2.5 font-black text-xs rounded-xl shadow-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                              plan.id === 'basic'
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                : plan.id === 'advanced'
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white'
                                : plan.id === 'professional'
                                ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white'
                                : 'bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-slate-950 font-black'
                            }`}
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>🚀 अभी अपग्रेड करें ({plan.priceDisplay})</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PROMO CODE REDEMPTION BOX (USER ONLY - HIDDEN IN ADMIN MODE) */}
            {!isAdmin && (
              <div className="bg-gradient-to-r from-amber-500/15 via-slate-900 to-amber-500/15 border-2 border-amber-500/60 rounded-2xl p-5 shadow-2xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black shadow-md shrink-0">
                      <Ticket className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white flex items-center gap-2">
                        <span>🎁 प्रोमो कोड रिडीम करें</span>
                      </h3>
                      <p className="text-xs text-slate-300">
                        यदि आपने ऑफ़लाइन/UPI पेमेंट किया है या आपके पास प्रोमो कोड है, तो यहाँ दर्ज करके तुरंत अपना प्लान एक्टिवेट करें।
                      </p>
                    </div>
                  </div>
                </div>

                {/* Input Form */}
                <form onSubmit={handleRedeemPromoCode} className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <input
                    type="text"
                    value={userPromoInput}
                    onChange={(e) => setUserPromoInput(e.target.value.toUpperCase())}
                    placeholder="यहाँ प्रोमो कोड दर्ज करें"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm font-mono font-black text-amber-300 uppercase tracking-widest focus:outline-hidden focus:border-amber-500 shadow-inner"
                  />
                  <button
                    type="submit"
                    disabled={isRedeemingPromo || !userPromoInput.trim()}
                    className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isRedeemingPromo ? 'सत्यापित हो रहा है...' : 'प्रोमो कोड लागू करें'}</span>
                  </button>
                </form>

                {promoRedeemResult && (
                  <div
                    className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in ${
                      promoRedeemResult.success
                        ? 'bg-emerald-950/90 border border-emerald-500 text-emerald-300'
                        : 'bg-red-950/90 border border-red-500 text-red-300'
                    }`}
                  >
                    {promoRedeemResult.success ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    )}
                    <span>{promoRedeemResult.message}</span>
                  </div>
                )}
              </div>
            )}

              {/* User Payment History Section */}
              <div className="mt-8 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-amber-400" />
                    <h4 className="text-sm sm:text-base font-black text-white">
                      भुगतान इतिहास (Payment History)
                    </h4>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">
                    कुल लेनदेन: {userPayments.length}
                  </span>
                </div>

                {isLoadingUserPayments ? (
                  <div className="text-center py-6 text-xs text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>भुगतान रिकॉर्ड लोड हो रहे हैं...</span>
                  </div>
                ) : userPayments.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 space-y-1">
                    <p>अभी तक कोई ऑनलाइन भुगतान रिकॉर्ड नहीं मिला।</p>
                    <p className="text-[11px] text-slate-500">Cashfree PG के माध्यम से किए गए सभी प्लान भुगतान यहाँ रसीद सहित दिखेंगे।</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                          <th className="py-2 px-3">दिनांक</th>
                          <th className="py-2 px-3">प्लान</th>
                          <th className="py-2 px-3">राशि</th>
                          <th className="py-2 px-3">ऑर्डर ID</th>
                          <th className="py-2 px-3">स्थिति</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {userPayments.map((p, idx) => {
                          const dateStr = p.createdAt
                            ? new Date(p.createdAt).toLocaleDateString('hi-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
                            : 'हाल ही में';
                          const isPaid = p.orderStatus === 'PAID';
                          return (
                            <tr key={p.orderId || idx} className="hover:bg-slate-800/40 transition">
                              <td className="py-2.5 px-3 text-slate-300">{dateStr}</td>
                              <td className="py-2.5 px-3 font-bold text-amber-300 font-sans">{p.planName || p.planKey || 'ADVANCE'}</td>
                              <td className="py-2.5 px-3 font-bold text-white">₹{p.orderAmount || 0}</td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-400 truncate max-w-[140px]">{p.orderId}</td>
                              <td className="py-2.5 px-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase font-sans ${
                                  isPaid
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                                    : p.orderStatus === 'ACTIVE' || p.orderStatus === 'PENDING'
                                    ? 'bg-amber-950 text-amber-300 border border-amber-500/50'
                                    : 'bg-rose-950 text-rose-300 border border-rose-500/50'
                                }`}>
                                  {isPaid ? 'सफल (PAID)' : (p.orderStatus || 'PENDING')}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
  );

  const [devModeState, setDevModeState] = useState<{
    enabled: boolean;
    durationMinutes: 15 | 30 | 60 | 90;
    endsAt: number;
    remainingMs: number;
    subscriberCount: number;
  }>({
    enabled: false,
    durationMinutes: 30,
    endsAt: 0,
    remainingMs: 0,
    subscriberCount: 0,
  });
  const [devModeLoading, setDevModeLoading] = useState(false);
  const [showDevTimerModal, setShowDevTimerModal] = useState(false);
  const [devModeTick, setDevModeTick] = useState(Date.now());

  useEffect(() => {
    const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
    if (!isUserSuperAdmin(cleanEmail)) return;
    let active = true;
    const syncDevState = () => {
      fetch(getApiUrl('/api/development-mode'), { cache: 'no-cache' })
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.success && d.developmentMode) {
            setDevModeState({
              enabled: Boolean(d.developmentMode.enabled),
              durationMinutes: d.developmentMode.durationMinutes || 30,
              endsAt: d.developmentMode.endsAt || 0,
              remainingMs: d.developmentMode.remainingMs || 0,
              subscriberCount: d.developmentMode.subscriberCount || 0,
            });
          }
        })
        .catch(() => {});
    };
    syncDevState();
    const poll = setInterval(syncDevState, 5000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [currentUser?.email, effectiveUser?.email]);

  useEffect(() => {
    if (!devModeState.enabled) return;
    const t = setInterval(() => setDevModeTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [devModeState.enabled]);

  const handleToggleDevMode = async (nextEnabled: boolean, durationOverride?: 15 | 30 | 60 | 90) => {
    setDevModeLoading(true);
    try {
      const token = (await ensureAuthToken().catch(() => '')) || getAuthToken();
      const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
      const targetDuration = durationOverride || devModeState.durationMinutes || 30;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...(cleanEmail ? { 'x-admin-email': cleanEmail } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      const res = await fetch(getApiUrl('/api/admin/development-mode'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ enabled: nextEnabled, durationMinutes: targetDuration }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.developmentMode) {
        setDevModeState({
          enabled: Boolean(data.developmentMode.enabled),
          durationMinutes: data.developmentMode.durationMinutes || targetDuration,
          endsAt: data.developmentMode.endsAt || 0,
          remainingMs: data.developmentMode.remainingMs || 0,
          subscriberCount: data.developmentMode.subscriberCount || 0,
        });
        window.dispatchEvent(new CustomEvent('ai_news_dev_mode_updated', { detail: data.developmentMode }));
        showAppSuccess(
          data.developmentMode.enabled
            ? `डेवलपमेंट मोड ${targetDuration} मिनट के लिए सक्रिय हो गया! एडमिन और मास्टर एडमिन अकाउंट खुले रहेंगे।`
            : 'डेवलपमेंट मोड बंद कर दिया गया — ऐप व वेबसाइट अब सभी यूज़र्स के लिए लाइव हैं!',
          'डेवलपमेंट मोड'
        );
      } else {
        showAppError(
          data?.error || `डेवलपमेंट मोड अपडेट नहीं हो सका (HTTP ${res.status})। कृपया पुनः लॉगिन करके प्रयास करें।`,
          'डेवलपमेंट मोड त्रुटि'
        );
      }
    } catch (err: any) {
      showAppError(err?.message || 'डेवलपमेंट मोड अपडेट करते समय नेटवर्क त्रुटि आई।', 'डेवलपमेंट मोड त्रुटि');
    } finally {
      setDevModeLoading(false);
    }
  };

  const renderDevelopmentModeContent = () => (
    <div className="space-y-4 animate-in fade-in duration-200">
      {isUserSuperAdmin((currentUser?.email || effectiveUser?.email || '').toLowerCase().trim()) && (
        <div className={`rounded-2xl p-5 border-2 shadow-xl space-y-4 ${
          devModeState.enabled
            ? 'bg-gradient-to-br from-rose-950/70 via-slate-900 to-amber-950/40 border-rose-500/70'
            : 'bg-slate-900 border-amber-500/40'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-xl ${devModeState.enabled ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-500/20 text-amber-400'}`}>
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <span>डेवलपमेंट मोड</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    devModeState.enabled ? 'bg-rose-600 text-white' : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                  }`}>
                    {devModeState.enabled ? '🚧 सक्रिय' : '✅ लाइव मोड'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  ऑन करने पर वेब, मोबाइल और Android ऐप पर सभी व्यूअर्स को रिवर्स टाइमर व नोटिफाई स्क्रीन दिखेगी; एडमिन व मास्टर एडमिन अकाउंट खुले रहेंगे।
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={devModeLoading}
              onClick={() => handleToggleDevMode(!devModeState.enabled)}
              className={`px-4 py-2 rounded-xl text-xs font-black shadow-lg transition cursor-pointer shrink-0 ${
                devModeState.enabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white'
              }`}
            >
              {devModeLoading ? 'अपडेट हो रहा है...' : (devModeState.enabled ? '✅ लाइव करें (बंद करें)' : '🚧 डेवलपमेंट मोड ऑन करें')}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={devModeLoading}
              onClick={() => setShowDevTimerModal(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-xs font-black text-amber-300 flex items-center gap-2 cursor-pointer transition active:scale-95 disabled:opacity-50"
            >
              <span>⏱️ टाइमर अवधि चुनें:</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black">
                {devModeState.durationMinutes} मिनट
              </span>
            </button>

            {showDevTimerModal && (
              <div
                onClick={() => setShowDevTimerModal(false)}
                className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h4 className="text-sm font-black text-white">⏱️ टाइमर अवधि चुनें</h4>
                    <button
                      type="button"
                      onClick={() => setShowDevTimerModal(false)}
                      className="text-slate-400 hover:text-white text-sm font-bold px-1.5 py-0.5 rounded cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {([15, 30, 60, 90] as const).map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        disabled={devModeLoading}
                        onClick={() => {
                          setDevModeState((p) => ({ ...p, durationMinutes: mins }));
                          if (devModeState.enabled) {
                            handleToggleDevMode(true, mins);
                          }
                          setShowDevTimerModal(false);
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer ${
                          devModeState.durationMinutes === mins
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-500/50'
                        }`}
                      >
                        {mins} मिनट
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {devModeState.enabled && devModeState.endsAt > devModeTick && (() => {
              const secs = Math.max(0, Math.floor((devModeState.endsAt - devModeTick) / 1000));
              const mm = String(Math.floor(secs / 60)).padStart(2, '0');
              const ss = String(secs % 60).padStart(2, '0');
              return (
                <div className="flex items-center gap-3 bg-slate-950/90 border border-rose-500/40 px-3 py-1.5 rounded-xl">
                  <span className="text-[11px] font-bold text-rose-300">रिवर्स टाइमर: <strong className="font-mono text-white text-sm">{mm}:{ss}</strong></span>
                  <span className="text-[10px] text-amber-300 font-bold">🔔 {devModeState.subscriberCount} नोटिफाई अनुरोध</span>
                </div>
              );
            })()}
          </div>

          {/* Master Admin Only: ₹1 Payment Gateway Live Check + WhatsApp Demo & Fallback Alert */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
              <span>💳 मास्टर एडमिन ₹1 पेमेंट गेटवे टेस्ट व WhatsApp डेमो</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch(getApiUrl('/api/cashfree/create-order'), {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeaders(),
                        'x-admin-email': currentUser?.email || 'breakingnewswala.com@gmail.com',
                      },
                      body: JSON.stringify({
                        planId: 'MASTER_ADMIN_GATEWAY_TEST_1',
                        planKey: 'MASTER_ADMIN_GATEWAY_TEST_1',
                        customerEmail: currentUser?.email || 'breakingnewswala.com@gmail.com',
                        customerPhone: channelProfile.mobileNumber || '9669802408',
                        customerName: channelProfile.fullName || 'Master Admin',
                      }),
                    });
                    const data = await res.json();
                    if (res.ok && data.paymentSessionId) {
                      alert(`✅ Cashfree ₹1 गेटवे टेस्ट सफल!\nऑर्डर ID: ${data.orderId}\nलाइव गेटवे: ${data.isLiveGateway ? 'सक्रिय (PRODUCTION)' : 'मॉक'}\nSession ID: ${data.paymentSessionId.slice(0, 24)}...`);
                    } else {
                      alert(`⚠️ गेटवे टेस्ट त्रुटि: ${data.error || 'अज्ञात त्रुटि'}`);
                    }
                  } catch (e: any) {
                    alert(`नेटवर्क त्रुटि: ${e?.message}`);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer transition active:scale-95"
              >
                ₹1 Cashfree गेटवे टेस्ट करें
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch(getApiUrl('/api/admin/whatsapp/payment-demo'), {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeaders(),
                        'x-admin-email': currentUser?.email || 'breakingnewswala.com@gmail.com',
                      },
                      body: JSON.stringify({ phone: channelProfile.mobileNumber || '9669802408' }),
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                      alert(`✅ WhatsApp पर ₹1 पेमेंट गेटवे डेमो भेज दिया गया! (${data.deliveryMethod})`);
                    } else {
                      alert(`⚠️ डेमो भेजने में त्रुटि: ${data.error || 'अज्ञात त्रुटि'}`);
                    }
                  } catch (e: any) {
                    alert(`नेटवर्क त्रुटि: ${e?.message}`);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black cursor-pointer transition active:scale-95"
              >
                📲 WhatsApp पेमेंट डेमो भेजें
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch(getApiUrl('/api/admin/whatsapp/fallback-test'), {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeaders(),
                        'x-admin-email': currentUser?.email || 'breakingnewswala.com@gmail.com',
                      },
                      body: JSON.stringify({ phone: channelProfile.mobileNumber || '9669802408' }),
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                      alert(`✅ API-डाउन फ़ॉलबैक टेस्ट अलर्ट WhatsApp पर भेज दिया गया! (${data.channelUsed})`);
                    } else {
                      alert(`⚠️ फ़ॉलबैक टेस्ट त्रुटि: ${data.error || 'अज्ञात त्रुटि'}`);
                    }
                  } catch (e: any) {
                    alert(`नेटवर्क त्रुटि: ${e?.message}`);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-[11px] font-black cursor-pointer transition active:scale-95"
              >
                🚨 API-डाउन फ़ॉलबैक टेस्ट
              </button>
            </div>
          </div>
          {isUserSuperAdmin((currentUser?.email || effectiveUser?.email || '').toLowerCase().trim()) && <AdminDevTestingCenter />}
        </div>
      )}
    </div>
  );

  const renderProfileOnlyContent = () => (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* SECTION: CHANNEL & LOGO BRANDING */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 transition-colors">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-slate-800 rounded-lg text-amber-400">
                    <Sliders className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      चैनल व लोगो विवरण
                    </h3>
                    <p className="text-xs text-slate-400">
                      यह विवरण सीधे ग्राफिक डिजाइनिंग स्टूडियो के फुटर और कार्ड्स में सिंक होगा
                    </p>
                  </div>
                </div>
              </div>

              {/* Logo Preview & Dual Upload Section (PNG & GIF) */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <span>🏷️</span>
                    <span>चैनल लोगो (PNG व GIF दोनों वास्तविक अपलोड विकल्प)</span>
                  </label>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                    सक्रिय: {channelProfile.channelLogoType === 'gif' ? '🎬 GIF लोगो' : '📦 PNG लोगो'}
                  </span>
                </div>

                {logoResetSuccess && (
                  <div className="p-2 bg-emerald-950/80 border border-emerald-500/80 rounded-lg text-emerald-200 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{logoResetSuccess}</span>
                  </div>
                )}

                {/* If user profile is locked, show locked display card. Otherwise, show upload options */}
                {/* PNG & GIF Logo Management Cards */}
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* CARD 1: PNG CHANNEL LOGO (प्राइमरी लोगो) */}
                    <div className="p-3.5 rounded-xl border transition-all bg-amber-500/10 border-amber-400/80 shadow-md ring-1 ring-amber-400/40">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                          <span>📦</span>
                          <span>पीएनजी चैनल लोगो (प्राइमरी लोगो)</span>
                        </span>
                        {isLogoLocked ? (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold border border-emerald-700">
                            🔒 One-Time Locked
                          </span>
                        ) : (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400 text-black font-extrabold">
                            सभी ग्राफिक्स में
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl bg-slate-950 border border-slate-700 p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                          {(() => {
                            const candidate = channelProfile.channelLogoPngUrl || (channelProfile.channelLogoUrl?.endsWith('.gif') ? '' : channelProfile.channelLogoUrl) || '';
                            const safeLogo = (!isAinewsAdmin && candidate.includes('ai_news_maker_logo.png')) ? '' : (candidate || defaultAdminLogo);
                            return safeLogo ? (
                              <img
                                src={safeLogo}
                                alt="PNG Logo"
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-slate-500 text-[8px] text-center p-0.5">
                                <Upload className="w-4 h-4 mb-0.5 text-slate-600" />
                                <span>लोगो नहीं है</span>
                              </div>
                            );
                          })()}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {isLogoLocked ? (
                            <div>
                              <p className="text-[10px] text-slate-300 font-semibold mb-1">
                                {channelProfile.channelNameHi || 'आपका चैनल'}
                              </p>
                              {logoReqStatus === 'pending' ? (
                                <div className="px-2.5 py-1 bg-amber-500/20 border border-amber-400/60 text-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                                  <span>अनुरोध एडमिन के पास लंबित है</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLogoReqType('logo');
                                    setLogoReqReason('नया आधिकारिक चैनल लोगो अपडेट करना है');
                                    setNewRequestedLogoUrl('');
                                    setIsLogoReqModalOpen(true);
                                  }}
                                  className="px-3 py-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 text-slate-950 font-black text-[11px] rounded-lg shadow cursor-pointer transition flex items-center gap-1.5 active:scale-95"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                                  <span>लोगो बदलने हेतु अनुरोध</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <>
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 text-xs font-bold rounded-lg cursor-pointer transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{pngUploadLoading ? 'अपलोड हो रहा है...' : 'PNG लोगो अपलोड'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/jpg,image/webp"
                                  onChange={handlePngLogoUpload}
                                  className="hidden"
                                />
                              </label>
                              <p className="text-[10px] text-slate-400">
                                सामान्य ग्राफिक्स, ई-पेपर व पोस्टर्स का प्राइमरी लोगो
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: GIF CHANNEL LOGO (केवल वीडियो फीड - प्रथम बार सीधा अपलोड, बाद में अनुरोध) */}
                    <div className={`p-3.5 rounded-xl border transition-all ${
                      channelProfile.channelLogoGifUrl
                        ? 'bg-red-500/10 border-red-500/80 shadow-md ring-1 ring-red-500/40'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-red-300 flex items-center gap-1">
                          <span>🎬</span>
                          <span>जीआईएफ चैनल लोगो (केवल वीडियो फ़ीड)</span>
                        </span>
                        {channelProfile.channelLogoGifUrl ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">
                            सक्रिय GIF ✓
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                            PNG फॉलबैक
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl bg-slate-950 border border-slate-700 p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                          {channelProfile.channelLogoGifUrl ? (
                            <img
                              src={channelProfile.channelLogoGifUrl}
                              alt="GIF Logo"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Film className="w-6 h-6 text-slate-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {/* Part B: First-time direct upload without admin request; subsequent replacements require admin change request */}
                          {!channelProfile.channelLogoGifUrl ? (
                            <>
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-400/40 text-xs font-bold rounded-lg cursor-pointer transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{gifUploadLoading ? 'अपलोड हो रहा है...' : 'GIF लोगो अपलोड (प्रथम बार सीधा अपलोड)'}</span>
                                <input
                                  type="file"
                                  accept="image/gif,.gif"
                                  onChange={handleGifLogoUpload}
                                  className="hidden"
                                />
                              </label>
                              <p className="text-[10px] text-slate-400">
                                नए यूज़र पहली बार सीधे एनिमेटेड GIF अपलोड कर सकते हैं
                              </p>
                            </>
                          ) : (
                            <div>
                              <p className="text-[10px] text-emerald-400 font-medium mb-1">
                                ✅ वीडियो फीड में एनिमेटेड GIF सक्रिय
                              </p>
                              {gifReqStatus === 'pending' ? (
                                <div className="px-2.5 py-1 bg-amber-500/20 border border-amber-400/60 text-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                                  <span>GIF बदलने का अनुरोध लंबित है</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLogoReqType('gif');
                                    setLogoReqReason('नया आधिकारिक चैनल GIF अपडेट करना है');
                                    setNewRequestedLogoUrl('');
                                    setIsLogoReqModalOpen(true);
                                  }}
                                  className="px-3 py-1.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 text-white font-black text-[11px] rounded-lg shadow cursor-pointer transition flex items-center gap-1.5 active:scale-95"
                                >
                                  <Film className="w-3.5 h-3.5 shrink-0" />
                                  <span>GIF बदलने के लिए अनुरोध करें</span>
                                </button>
                              )}
                              <p className="text-[10px] text-slate-400 mt-1">
                                स्वीकृति तक वर्तमान GIF सक्रिय रहेगा
                              </p>
                            </div>
                          )}

                          {gifUploadError && (
                            <p className="text-[10px] text-red-400 font-bold">{gifUploadError}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Channel Branding Action Bar */}
                  {(!isLogoLocked || isAdmin) && (
                    <div className="pt-3 pb-1 border-t border-slate-800 flex items-center justify-between flex-wrap gap-2.5 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                      <div className="text-xs text-slate-300 flex items-center gap-2 font-medium">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>
                          {channelProfile.channelLogoGifUrl
                            ? '📦 सामान्य ग्राफिक्स: PNG लोगो | 🎬 वीडियो फीड: GIF लोगो'
                            : '📦 सभी ग्राफिक्स व वीडियो फीड: PNG प्राइमरी लोगो'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveChannelBranding}
                        className="px-5 py-2.5 bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-xl flex items-center gap-2 cursor-pointer transition active:scale-95 border border-amber-300 ring-2 ring-amber-400/20"
                      >
                        <Save className="w-4 h-4 text-slate-950 shrink-0" />
                        <span>
                          {saveSettingsSuccess
                            ? '✅ लोगो सुरक्षित! स्टूडियो में लागू हो गया'
                            : '💾 चैनल लोगो सेव करें'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Admin / Utility Tools */}
                  {(!isLogoLocked || isAdmin) && (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setIsJpgModalOpen(true)}
                        className="px-3 py-1.5 bg-purple-950/80 hover:bg-purple-900 border border-purple-700 text-purple-200 text-xs font-bold rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                        title="JPG लोगो से बैकग्राउंड हटाकर पारदर्शी PNG बनाएं"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                        <span>JPG को PNG में बदलें</span>
                      </button>
                    </div>
                  )}
                </div>

              {/* लोगो / GIF बदलने हेतु एडमिन से अनुरोध Modal for Normal Users */}
              {isLogoReqModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
                  <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl sm:max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl ${logoReqType === 'gif' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                          {logoReqType === 'gif' ? <Film className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                        </div>
                        <div>
                          <h3 className="text-white font-bold text-base">
                            {logoReqType === 'gif' ? 'GIF बदलने हेतु एडमिन से अनुरोध' : 'लोगो बदलने हेतु एडमिन से अनुरोध'}
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            {logoReqType === 'gif'
                              ? 'नया एनिमेटेड GIF (.gif) अपलोड करें और एडमिन स्वीकृति हेतु अनुरोध सबमिट करें'
                              : 'नया लोगो अपलोड करें और एडमिन स्वीकृति हेतु अनुरोध सबमिट करें'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsLogoReqModalOpen(false)}
                        className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="space-y-4">
                      {/* Section 1: Current Asset (वर्तमान चैनल लोगो / GIF) */}
                      <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                            <span>{logoReqType === 'gif' ? '1. वर्तमान चैनल GIF (Current GIF):' : '1. वर्तमान चैनल लोगो (Current Logo):'}</span>
                          </span>
                          <span className="text-[11px] text-amber-400/90 font-medium">
                            {channelProfile.channelNameHi || 'वर्तमान चैनल'}
                          </span>
                        </div>
                        <div className="w-full h-24 bg-slate-900 rounded-lg border border-slate-800 p-2 flex items-center justify-center overflow-hidden">
                          {(() => {
                            const candidate = logoReqType === 'gif'
                              ? (channelProfile.channelLogoGifUrl || '')
                              : (channelProfile.channelLogoPngUrl || (channelProfile.channelLogoUrl?.endsWith('.gif') ? '' : channelProfile.channelLogoUrl) || '');
                            const safeLogo = (!isAinewsAdmin && candidate.includes('ai_news_maker_logo.png')) ? '' : (candidate || defaultAdminLogo);
                            return safeLogo ? (
                              <div className="relative flex items-center justify-center w-full h-full">
                                <img
                                  src={safeLogo}
                                  alt="Current Asset"
                                  className="max-h-20 max-w-full object-contain"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    const fb = e.currentTarget.parentElement?.querySelector('.current-asset-fallback');
                                    if (fb) fb.classList.remove('hidden');
                                  }}
                                />
                                <div className="current-asset-fallback hidden text-center text-slate-500 text-xs">
                                  <span>लोगो लोड नहीं हुआ या सेट नहीं है</span>
                                </div>
                              </div>
                            ) : (
                              <div className="text-center text-slate-500 text-xs">
                                <span>कोई लोगो सेट नहीं है</span>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Section 2: New Asset Upload & Crop (नया लोगो / GIF) */}
                      <div className={`p-3.5 bg-slate-950 rounded-xl border space-y-3 ${logoReqType === 'gif' ? 'border-red-500/40' : 'border-amber-500/40'}`}>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold flex items-center gap-1.5 ${logoReqType === 'gif' ? 'text-red-300' : 'text-amber-300'}`}>
                            <Upload className="w-3.5 h-3.5" />
                            <span>{logoReqType === 'gif' ? '2. नया GIF फ़ाइल (max 15MB):' : '2. नया लोगो फ़ाइल (PNG, JPG, WebP - New Logo Upload):'}</span>
                          </span>
                          {newRequestedLogoUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setNewRequestedLogoUrl('');
                                setRawUploadedLogoUrl('');
                                setLogoCropConfig(null);
                                setShowCropEditor(false);
                              }}
                              className="text-xs text-red-400 hover:underline cursor-pointer"
                            >
                              हटाएं
                            </button>
                          )}
                        </div>

                        {/* Full-Width Visual Advanced Crop Editor */}
                        {logoReqType !== 'gif' && rawUploadedLogoUrl && showCropEditor ? (
                          <div className="w-full bg-slate-900 border border-purple-500/40 rounded-xl p-3 sm:p-4">
                            <div className="mb-2 flex items-center justify-between text-xs text-purple-300 font-bold border-b border-purple-900/50 pb-2">
                              <span>फुल-स्क्रीन लोगो क्रॉप व ट्रांसपेरेंट एडिटर</span>
                              <button
                                type="button"
                                onClick={() => setShowCropEditor(false)}
                                className="text-slate-400 hover:text-white"
                              >
                                ✕ बंद करें
                              </button>
                            </div>
                            <AdvancedLogoCropEditor
                              imageSrc={rawUploadedLogoUrl}
                              initialCrop={logoCropConfig || undefined}
                              onApplyCrop={(croppedPng, config) => {
                                setNewRequestedLogoUrl(croppedPng);
                                setLogoCropConfig(config);
                                setShowCropEditor(false);
                              }}
                              onCancel={() => setShowCropEditor(false)}
                            />
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="w-full min-h-[110px] bg-slate-900 rounded-lg border border-slate-800 p-2 flex flex-col items-center justify-center overflow-hidden relative">
                              {newRequestedLogoUrl ? (
                                <div className="flex flex-col items-center gap-2">
                                  <img
                                    src={newRequestedLogoUrl}
                                    alt="New Asset Preview"
                                    className="max-h-24 max-w-full object-contain"
                                  />
                                  {logoCropConfig && (
                                    <span className="px-2 py-0.5 rounded bg-black/80 text-[9px] font-mono text-emerald-300 border border-emerald-500/30">
                                      ✓ PNG Cropped ({logoCropConfig.width}×{logoCropConfig.height})
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="text-center text-slate-500 space-y-1 py-3">
                                  {logoReqType === 'gif' ? <Film className="w-7 h-7 mx-auto opacity-60 text-red-400" /> : <ImageIcon className="w-7 h-7 mx-auto opacity-60 text-amber-400" />}
                                  <span className="text-xs block font-medium">
                                    {logoReqType === 'gif' ? 'GIF फ़ाइल चुनें (अधिकतम 15MB)' : 'लोगो फ़ाइल चुनें (PNG, JPG, WebP)'}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <label className={`flex-1 py-2 px-3 border text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-2 transition ${
                                logoReqType === 'gif'
                                  ? 'bg-red-500/20 hover:bg-red-500/30 border-red-500/40 text-red-300'
                                  : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/40 text-amber-300'
                              }`}>
                                <Upload className="w-3.5 h-3.5" />
                                <span>{newRequestedLogoUrl ? (logoReqType === 'gif' ? 'GIF बदलें' : 'लोगो बदलें') : (logoReqType === 'gif' ? '📁 नया GIF चुनें' : '📁 नया लोगो चुनें')}</span>
                                <input
                                  type="file"
                                  accept={logoReqType === 'gif' ? 'image/gif,.gif' : 'image/png,image/jpeg,image/webp,image/*'}
                                  onChange={handleNewRequestedLogoUpload}
                                  className="hidden"
                                />
                              </label>

                              {logoReqType !== 'gif' && rawUploadedLogoUrl && (
                                <button
                                  type="button"
                                  onClick={() => setShowCropEditor(true)}
                                  className="py-2 px-3.5 bg-purple-950/80 hover:bg-purple-900 border border-purple-700 text-purple-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                                  title="क्रॉप व पारदर्शी PNG एडजस्ट करें"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                                  <span>क्रॉप व PNG एडजस्ट करें</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Request Status Info if active */}
                      {((logoReqType === 'gif' ? gifReqStatus : logoReqStatus) !== 'none') && (
                        <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold ${
                          (logoReqType === 'gif' ? gifReqStatus : logoReqStatus) === 'pending'
                            ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                            : (logoReqType === 'gif' ? gifReqStatus : logoReqStatus) === 'approved'
                            ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                            : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
                        }`}>
                          <span>वर्तमान स्थिति (Request Status):</span>
                          <span>
                            {(logoReqType === 'gif' ? gifReqStatus : logoReqStatus) === 'pending'
                              ? '⏳ लंबित (Admin Review Underway)'
                              : (logoReqType === 'gif' ? gifReqStatus : logoReqStatus) === 'approved'
                              ? '✅ स्वीकृत (Approved)'
                              : '❌ अस्वीकृत (Rejected)'}
                          </span>
                        </div>
                      )}

                      {/* Reason Textarea */}
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">
                          {logoReqType === 'gif' ? 'GIF बदलने का कारण (Reason for GIF Change) *' : 'लोगो बदलने का कारण (Reason for Logo Change) *'}
                        </label>
                        <textarea
                          rows={2}
                          value={logoReqReason}
                          onChange={(e) => setLogoReqReason(e.target.value)}
                          placeholder={logoReqType === 'gif' ? 'यहाँ GIF बदलने का आधिकारिक कारण लिखें...' : 'यहाँ लोगो बदलने का आधिकारिक कारण लिखें...'}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden placeholder:text-slate-500"
                        />
                      </div>

                      {/* Support Email Display - Phone number removed per Section 3 */}
                      <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-1 text-xs text-slate-300">
                        <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>आधिकारिक सहायता व सत्यापन डेस्क (Support Info):</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-300 pt-0.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <a
                            href={`mailto:${APP_SUPPORT_CONFIG.supportEmail}`}
                            className="text-amber-300 hover:underline font-mono"
                          >
                            {APP_SUPPORT_CONFIG.supportEmail}
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                      {/* Compact Red Cross Cancel/Close Button per Section 3 */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsLogoReqModalOpen(false);
                          setShowCropEditor(false);
                        }}
                        disabled={isSubmittingLogoReq}
                        className="p-2.5 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/50 rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center justify-center shrink-0"
                        title="रद्द करें / Cancel"
                        aria-label="Cancel"
                      >
                        <X className="w-4 h-4 stroke-[3]" />
                      </button>
                      {/* Submit Request Button (Exact English Label per Section 3) */}
                      <button
                        type="button"
                        disabled={isSubmittingLogoReq || !newRequestedLogoUrl || !logoReqReason.trim()}
                        onClick={async () => {
                          if (!newRequestedLogoUrl) {
                            showAppWarning(logoReqType === 'gif' ? 'कृपया नया GIF अपलोड करें।' : 'कृपया नया लोगो अपलोड करें।', 'फ़ाइल अनिवार्य');
                            return;
                          }
                          if (!logoReqReason.trim()) {
                            showAppWarning('कृपया अनुरोध का कारण दर्ज करें।', 'कारण अनिवार्य');
                            return;
                          }
                          try {
                            setIsSubmittingLogoReq(true);
                            const currentUrl = logoReqType === 'gif'
                              ? channelProfile.channelLogoGifUrl
                              : (channelProfile.channelLogoPngUrl || channelProfile.channelLogoUrl);
                            await submitLogoChangeRequest(
                              currentUser?.email || '',
                              channelProfile.channelNameHi || '',
                              currentUrl,
                              logoReqReason.trim(),
                              newRequestedLogoUrl,
                              currentUser?.name || channelProfile.fullName || 'यूज़र',
                              channelProfile.username || currentUser?.username || '',
                              logoReqType,
                              logoCropConfig || undefined
                            );
                            if (logoReqType === 'gif') {
                              setGifReqStatus('pending');
                            } else {
                              setLogoReqStatus('pending');
                            }
                            setIsLogoReqModalOpen(false);
                            setShowCropEditor(false);
                            showAppSuccess(
                              logoReqType === 'gif'
                                ? 'आपका GIF बदलने का अनुरोध एडमिन को सफलतापूर्वक भेज दिया गया है। एडमिन द्वारा समीक्षा के बाद स्वीकृत होते ही आपका नया GIF स्वतः सक्रिय हो जाएगा।'
                                : 'आपका नया लोगो बदलने का अनुरोध सफलतापूर्वक भेज दिया गया है। एडमिन द्वारा समीक्षा और अनुमोदन के बाद यह स्वतः लागू हो जाएगा।',
                              'अनुरोध प्रेषित'
                            );
                          } catch (err: any) {
                            console.error('Logo request error:', err);
                            showAppError(`अनुरोध सबमिट करने में विफल: ${err.message || 'नेटवर्क समस्या'}`, 'त्रुटि');
                          } finally {
                            setIsSubmittingLogoReq(false);
                          }
                        }}
                        className="px-5 py-2.5 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition active:scale-95"
                      >
                        <Check className="w-4 h-4 text-slate-950 stroke-[3]" />
                        <span>अनुरोध भेजें</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* JPG to Transparent PNG Modal */}
              {isJpgModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
                  <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-purple-400" />
                        <h3 className="text-white font-bold text-base font-['Baloo_2']">
                          JPG को पारदर्शी PNG में बदलें
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsJpgModalOpen(false)}
                        className="text-slate-400 hover:text-white p-1 rounded-lg"
                      >
                        ✕
                      </button>
                    </div>

                    <p className="text-xs text-slate-300">
                      किसी भी JPG इमेज से सॉलिड बैकग्राउंड हटाकर वास्तविक पारदर्शी (Transparent) PNG में कनवर्ट करें:
                    </p>

                    <div>
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl border border-slate-700 cursor-pointer">
                        <Upload className="w-4 h-4 text-purple-400" />
                        <span>JPG फ़ाइल चुनें</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg"
                          onChange={handleJpgFileSelect}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Side-by-Side Comparison Preview */}
                    {(jpgRawImage || jpgConvertedPng) && (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="space-y-1">
                          <span className="text-[11px] text-slate-400 font-bold block">1. मूल JPG इमेज:</span>
                          <div className="w-full h-36 bg-black rounded-xl border border-slate-800 p-2 flex items-center justify-center overflow-hidden">
                            {jpgRawImage && <img src={jpgRawImage} alt="Raw JPG" className="max-w-full max-h-full object-contain" />}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[11px] text-emerald-400 font-bold block">2. पारदर्शी PNG प्रिव्यू:</span>
                          <div
                            className="w-full h-36 rounded-xl border border-emerald-500/60 p-2 flex items-center justify-center overflow-hidden"
                            style={{
                              backgroundImage: 'radial-gradient(#334155 1px, transparent 1px)',
                              backgroundSize: '12px 12px',
                              backgroundColor: '#0F172A',
                            }}
                          >
                            {jpgProcessing ? (
                              <span className="text-xs text-purple-300 font-bold animate-pulse">कनवर्ट हो रहा है...</span>
                            ) : jpgConvertedPng ? (
                              <img src={jpgConvertedPng} alt="Transparent PNG" className="max-w-full max-h-full object-contain" />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => setIsJpgModalOpen(false)}
                        className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl"
                      >
                        रद्द करें
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmSaveConvertedPng}
                        disabled={!jpgConvertedPng || jpgProcessing}
                        className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow disabled:opacity-40"
                      >
                        ✓ सत्यापित करें व PNG सेव करें
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Reporter Full Name & Designation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    पूरा नाम (Full Name) *
                  </label>
                  <input
                    type="text"
                    value={channelProfile.fullName || ''}
                    readOnly={isLockedForUser}
                    onChange={(e) =>
                      !isLockedForUser &&
                      setChannelProfile((p) => ({ ...p, fullName: e.target.value }))
                    }
                    placeholder="उदा. राहुल शर्मा"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
                      isLockedForUser
                        ? 'bg-slate-900/60 border border-slate-800 text-slate-300 cursor-not-allowed select-none'
                        : 'bg-slate-950 border border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    पत्रकारिता पद (Designation)
                  </label>
                  <input
                    type="text"
                    value={channelProfile.designation || ''}
                    readOnly={isLockedForUser}
                    onChange={(e) =>
                      !isLockedForUser &&
                      setChannelProfile((p) => ({ ...p, designation: e.target.value }))
                    }
                    placeholder="उदा. मुख्य संपादक, ब्यूरो प्रमुख, संवाददाता"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
                      isLockedForUser
                        ? 'bg-slate-900/60 border border-slate-800 text-slate-300 cursor-not-allowed select-none'
                        : 'bg-slate-950 border border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                    }`}
                  />
                </div>
              </div>

              {/* Channel Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                    <span>चैनल का नाम (हिन्दी में) *</span>
                    {isLockedForUser && (
                      <span className="text-amber-400 text-[10px] font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>स्थायी लॉक</span>
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={channelProfile.channelNameHi}
                    readOnly={isLockedForUser}
                    onChange={(e) => {
                      if (isLockedForUser) return;
                      const raw = e.target.value;
                      // Do not fire toast or strip characters mid-IME composition (e.g. Android Desh Keyboard);
                      // only update value smoothly and validate gently on blur/save.
                      setChannelProfile((p) => ({ ...p, channelNameHi: raw }));
                    }}
                    onBlur={() => {
                      if (isLockedForUser) return;
                      const cleaned = (channelProfile.channelNameHi || '').replace(/[a-zA-Z]/g, '').trim();
                      if (cleaned !== (channelProfile.channelNameHi || '').trim()) {
                        setChannelProfile((p) => ({ ...p, channelNameHi: cleaned }));
                        (window as any).showAppToast?.('⚠️ हिन्दी चैनल नाम में केवल देवनागरी (हिन्दी) अक्षर मान्य हैं।');
                      }
                    }}
                    placeholder="उदा. ब्रेकिंग न्यूज़ वाला"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
                      isLockedForUser
                        ? 'bg-slate-900/60 border border-slate-800 text-slate-300 cursor-not-allowed select-none'
                        : 'bg-slate-950 border border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                    }`}
                  />
                  {!isLockedForUser && (
                    <p className="text-[10px] text-amber-300/80 mt-1">
                      * केवल हिन्दी (देवनागरी) में लिखें (English अक्षर मान्य नहीं)।
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                    <span>चैनल का नाम (English में) *</span>
                    {isLockedForUser && (
                      <span className="text-amber-400 text-[10px] font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>स्थायी लॉक</span>
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={channelProfile.channelNameEn}
                    readOnly={isLockedForUser}
                    onChange={(e) => {
                      if (isLockedForUser) return;
                      const raw = e.target.value;
                      const filtered = raw.replace(/[\u0900-\u097F]/g, '');
                      if (/[\u0900-\u097F]/.test(raw)) {
                        (window as any).showAppToast?.('⚠️ English चैनल नाम बॉक्स में केवल English (A-Z) अक्षर ही लिखें।');
                      }
                      setChannelProfile((p) => ({ ...p, channelNameEn: filtered }));
                    }}
                    placeholder="AI News Maker"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
                      isLockedForUser
                        ? 'bg-slate-900/60 border border-slate-800 text-slate-300 cursor-not-allowed select-none'
                        : 'bg-slate-950 border border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                    }`}
                  />
                  {!isLockedForUser && (
                    <p className="text-[10px] text-slate-400 mt-1">
                      * केवल English (A-Z) में लिखें (हिन्दी अक्षर मान्य नहीं)।
                    </p>
                  )}
                </div>
              </div>

              {/* Registered Email Address (Gmail / Login ID) */}
              <div className="pt-1">
                <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                  <span>पंजीकृत ईमेल आईडी (Gmail / Login Email)</span>
                  <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>सत्यापित खाता</span>
                  </span>
                </label>
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs sm:text-sm font-mono text-amber-300 select-all">
                  <Globe className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">{currentUser?.email || effectiveUser?.email || 'Google Login Email'}</span>
                </div>
              </div>

              {/* State, District, City & Username (Cascading Dropdowns) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>राज्य / यूटी (State) *</span>
                  </label>
                  <select
                    value={reporterState}
                    onChange={(e) => {
                      const newState = e.target.value;
                      setReporterState(newState);
                      setReporterDistrict('');
                      setChannelProfile((p) => ({
                        ...p,
                        state: newState,
                        district: '',
                        city: '',
                        location: '',
                        defaultLocation: '',
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden cursor-pointer"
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
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>ज़िला / क्षेत्र (District) *</span>
                  </label>
                  <select
                    value={reporterDistrict}
                    onChange={(e) => {
                      const val = e.target.value;
                      setReporterDistrict(val);
                      setChannelProfile((p) => ({
                        ...p,
                        district: val,
                        location: val,
                      }));
                    }}
                    disabled={!reporterState}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden disabled:opacity-50 cursor-pointer"
                  >
                    {!reporterState && <option value="">पहले राज्य चुनें</option>}
                    {reporterState && (
                      <>
                        <option value="">-- ज़िला चुनें --</option>
                        {getDistrictsForState(reporterState).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                        {reporterDistrict && !getDistrictsForState(reporterState).includes(reporterDistrict) && (
                          <option value={reporterDistrict}>{reporterDistrict} (मौजूदा)</option>
                        )}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>शहर / कस्बा / तहसील</span>
                  </label>
                  <input
                    type="text"
                    value={channelProfile.city || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setChannelProfile((p) => ({
                        ...p,
                        city: val,
                      }));
                    }}
                    placeholder="उदा. भोपाल, जबलपुर या तहसील"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                    <span>सोशल यूज़रनेम</span>
                    {isLockedForUser && (
                      <span className="text-amber-400 text-[10px] font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>स्थायी लॉक</span>
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={channelProfile.username}
                    readOnly={isLockedForUser}
                    onChange={(e) =>
                      !isLockedForUser &&
                      setChannelProfile((p) => ({
                        ...p,
                        username: e.target.value.replace(/\s+/g, '').replace(/[^a-zA-Z0-9._]/g, ''),
                      }))
                    }
                    placeholder="ainewsmaker"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono ${
                      isLockedForUser
                        ? 'bg-slate-900/60 border border-slate-800 text-slate-300 cursor-not-allowed select-none'
                        : 'bg-slate-950 border border-slate-700 text-white focus:border-amber-400 focus:outline-hidden'
                    }`}
                  />
                </div>
              </div>

              {/* 1. Permanent Verified Identity Number (Locked) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>प्राथमिक मोबाइल नंबर (स्थायी सत्यापित पहचान)</span>
                  </label>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800 flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-emerald-400" />
                    <span>स्थायी रूप से लॉक (Locked)</span>
                  </span>
                </div>
                <div className="relative">
                  <Phone className="absolute left-3 top-2.5 w-4 h-4 text-emerald-400" />
                  <input
                    type="text"
                    readOnly
                    value={channelProfile.whatsappNumber || channelProfile.mobileNumber || subscription.primaryMobile || ''}
                    placeholder="+91 98765 43210"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-emerald-400 text-xs sm:text-sm cursor-not-allowed font-mono font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  * यह आपका स्थायी OTP-सत्यापित WhatsApp पहचान नंबर है। यह प्रोफ़ाइल से सुरक्षित और लॉक है।
                </p>
              </div>

              {/* 2. Compact Row: Website Address & WhatsApp Display Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    🌐 वेबसाइट का पता
                  </label>
                  <input
                    type="text"
                    value={channelProfile.websiteUrl}
                    onChange={(e) =>
                      setChannelProfile((p) => ({ ...p, websiteUrl: e.target.value }))
                    }
                    placeholder="ainewsmaker.online"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-amber-400 focus:outline-hidden font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    💬 व्हाट्सएप नंबर (फ़ुटर डिस्प्ले)
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4 h-4 text-emerald-400" />
                    <input
                      type="text"
                      value={channelProfile.whatsappDisplayNumber !== undefined ? channelProfile.whatsappDisplayNumber : (channelProfile.whatsappNumber || channelProfile.mobileNumber || '')}
                      onChange={(e) =>
                        setChannelProfile((p) => ({
                          ...p,
                          whatsappDisplayNumber: e.target.value,
                        }))
                      }
                      placeholder="उदा. 9876543210"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:border-emerald-400 focus:outline-hidden font-mono"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    * ग्राफिक्स व वीडियो के फुटर में प्रदर्शित होने वाला नंबर। इसे स्वतंत्र रूप से बदल सकते हैं।
                  </p>
                </div>
              </div>

              {/* WhatsApp Marketing & Promotional Consent Setting */}
              <div className="p-3.5 bg-slate-900/60 rounded-xl border border-emerald-900/40 space-y-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(channelProfile.whatsappMarketingConsent)}
                    onChange={(e) =>
                      setChannelProfile((p) => ({
                        ...p,
                        whatsappMarketingConsent: e.target.checked,
                        whatsappMarketingConsentAt: e.target.checked ? new Date().toISOString() : null,
                        whatsappMarketingConsentSource: 'profile_settings',
                      }))
                    }
                    className="w-4 h-4 mt-0.5 accent-emerald-500 rounded cursor-pointer shrink-0"
                  />
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-bold text-white block">
                      हाँ, मैं AI NEWS MAKER से WhatsApp पर समाचार अपडेट, मार्केटिंग और प्रमोशनल सामग्री प्राप्त करना चाहता/चाहती हूँ।
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      यह वैकल्पिक है। आप इसे किसी भी समय अपनी प्रोफ़ाइल सेटिंग से बदल सकते हैं। इससे आपका खाता या सेवा प्रभावित नहीं होगी।
                    </span>
                  </div>
                </label>
              </div>

              {/* Social Media Icons Toggles */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-slate-300">
                    फुटर में प्रदर्शित सोशल मीडिया आइकन्स
                  </label>
                  <span className="text-[10px] text-amber-300/80 font-medium">
                    * सभी 5 सोशल आइकन्स स्वतंत्र रूप से ऑन/ऑफ करें
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'youtube', label: 'YouTube' },
                    { id: 'facebook', label: 'Facebook' },
                    { id: 'instagram', label: 'Instagram' },
                    { id: 'twitter', label: 'X (Twitter)' },
                    { id: 'linkedin', label: 'LinkedIn' },
                  ].map((soc) => {
                    const currentIcons = channelProfile?.socialIcons || DEFAULT_SOCIAL_ICONS;
                    const isChecked = (soc.id === 'twitter' || soc.id === 'x')
                      ? Boolean((currentIcons as any)['twitter'] ?? (currentIcons as any)['x'] ?? true)
                      : ((currentIcons as any)[soc.id] !== undefined ? Boolean((currentIcons as any)[soc.id]) : (soc.id === 'linkedin' ? false : true));
                    return (
                      <button
                        key={soc.id}
                        type="button"
                        onClick={() => {
                          setChannelProfile((p) => {
                            const base = p || DEFAULT_PROFILE;
                            const cur = base.socialIcons || DEFAULT_SOCIAL_ICONS;
                            const nextVal = !isChecked;
                            const newIcons = {
                              ...cur,
                              [soc.id]: nextVal,
                            };
                            if (soc.id === 'twitter' || soc.id === 'x') {
                              newIcons.twitter = nextVal;
                              newIcons.x = nextVal;
                            }
                            return {
                              ...base,
                              socialIcons: newIcons,
                            };
                          });
                        }}
                        className={`p-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
                          isChecked
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300 cursor-pointer'
                            : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300 cursor-pointer'
                        }`}
                        title={`${soc.label} आइकन फुटर में ${isChecked ? 'सक्रिय है' : 'निष्क्रिय है'}`}
                      >
                        {isChecked && <Check className="w-3 h-3" />}
                        <span>{soc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>



              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={handleSaveChannelBranding}
                  disabled={isSavingBranding}
                  className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg flex items-center gap-2 cursor-pointer transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSavingBranding
                      ? '⏳ सहेजा जा रहा है...'
                      : saveSettingsSuccess
                      ? '✅ ब्रांडिंग सुरक्षित हो गई!'
                      : 'ब्रांडिंग सेव करें'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
  );

  return (
    <div className="min-h-screen bg-[#070D1E] text-white pb-28 w-full max-w-full overflow-x-clip transition-colors">
      {/* Top Header */}
      <div className="bg-[#0B132B] border-b border-slate-800 text-white px-3.5 sm:px-6 py-3 sm:py-4 shadow-sm sticky top-14 z-30 transition-colors">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 sm:p-2.5 bg-gradient-to-br from-amber-500 to-red-600 rounded-xl text-slate-950 font-black shadow-lg shrink-0">
              <Sliders className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 text-left">
              <h1 className="text-sm sm:text-xl font-black text-white flex items-center gap-1.5 sm:gap-2 truncate">
                <span className="truncate">{isAdmin ? 'एडमिन कंट्रोल रूम' : 'मेरी प्रोफाइल व सेटिंग्स'}</span>
                {testModeEnabled && isAdmin && (
                  <span className="px-1.5 py-0.5 bg-purple-900/80 border border-purple-500 text-purple-200 text-[9px] sm:text-[10px] font-black rounded-full uppercase flex items-center gap-0.5 shrink-0">
                    <FlaskConical className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-400" />
                    टेस्ट
                  </span>
                )}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate hidden sm:block">
                {isAdmin
                  ? 'एडमिन डैशबोर्ड, प्लान्स व पैकेज मैनेजर, टेम्पलेट कंट्रोल व RSS फीड्स'
                  : subscription.hasActivePaidPlan || subscription.tier !== 'basic'
                  ? `प्रोफाइल विवरण, ${subscription.planName} सक्रिय प्लान व चैनल सेटिंग्स`
                  : 'प्रोफाइल विवरण, 3-Day VIP DESK Trial (₹6,499 मूल्य) व प्रोमो कोड रिडीम'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Logout button */}
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900/80 border border-red-800 text-red-300 hover:text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              title="सुरक्षित रूप से लॉगआउट करें"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>लॉगआउट</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* User Identity & Active Plan Header Card */}
        {(() => {
          const formatTrialExpiryDate = (timestamp?: number): string => {
            const cleanEmail = (currentUser?.email || channelProfile?.email || effectiveUser?.email || '').toLowerCase().trim();
            const storedEnd = cleanEmail ? localStorage.getItem(`user_trial_ends_${cleanEmail}`) : (typeof window !== 'undefined' ? localStorage.getItem('ai_news_maker_plan_expires_at') : null);
            const storedStart = cleanEmail ? localStorage.getItem(`user_trial_start_${cleanEmail}`) : (typeof window !== 'undefined' ? localStorage.getItem('ai_news_maker_trial_start') : null);

            let targetMs = timestamp && !isNaN(timestamp) && timestamp > 0 ? timestamp : 0;
            if (!targetMs && storedEnd && !isNaN(Number(storedEnd)) && Number(storedEnd) > 0) {
              targetMs = Number(storedEnd);
            }
            if (!targetMs && (subscription.trialEndsAt || subscription.expiresAt)) {
              targetMs = Number(subscription.trialEndsAt || subscription.expiresAt);
            }
            if (!targetMs && channelProfile?.trialEndsAt) {
              targetMs = Number(channelProfile.trialEndsAt);
            }
            if (!targetMs) {
              let startMs = 0;
              if (storedStart && !isNaN(Number(storedStart)) && Number(storedStart) > 0) {
                startMs = Number(storedStart);
              } else if (subscription.trialStartedAt) {
                startMs = Number(subscription.trialStartedAt);
              } else if (channelProfile?.trialStartedAt) {
                startMs = Number(channelProfile.trialStartedAt);
              } else if ((channelProfile as any)?.createdAt) {
                startMs = Number((channelProfile as any).createdAt);
              } else if (currentUser?.createdAt) {
                startMs = Number(currentUser.createdAt);
              } else {
                startMs = Date.now();
              }
              const validStart = startMs;
              targetMs = validStart + 7 * 86400000;
            }
            if (cleanEmail && typeof window !== 'undefined') {
              if (!localStorage.getItem(`user_trial_ends_${cleanEmail}`)) {
                localStorage.setItem(`user_trial_ends_${cleanEmail}`, String(targetMs));
              }
            }
            try {
              const d = new Date(targetMs);
              return (
                d.toLocaleDateString('hi-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                }) +
                ', ' +
                d.toLocaleTimeString('hi-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
              );
            } catch {
              const d = new Date(targetMs);
              return d.toLocaleDateString('hi-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            }
          };
          const displayUserName = currentUser?.name || channelProfile.fullName || 'यूज़र';
          const rawUsername = channelProfile.username || currentUser?.username || '';
          const displayUsername = rawUsername ? (rawUsername.startsWith('@') ? rawUsername : `@${rawUsername}`) : '';
          const displayLocation = reporterDistrict || channelProfile.location || currentUser?.district || '';
          const cleanEmail = (currentUser?.email || effectiveUser?.email || '').toLowerCase().trim();
          const isAinewsAdmin = cleanEmail === 'admin.ainewsmaker@gmail.com';
          const isBnwAdmin = cleanEmail === 'breakingnewswala.com@gmail.com';
          const displayEmail = currentUser?.email || (effectiveUser?.email && !effectiveUser.email.includes('editor@ainewsmaker') ? effectiveUser.email : (cleanEmail && !cleanEmail.includes('editor@ainewsmaker') ? cleanEmail : ''));
          const effectiveAvatarLogo =
            channelProfile.channelLogoPngUrl ||
            (channelProfile.channelLogoUrl?.endsWith('.gif') ? '' : channelProfile.channelLogoUrl) ||
            (currentUser as any)?.photoURL ||
            currentUser?.avatarUrl ||
            (effectiveUser as any)?.photoURL ||
            (isAinewsAdmin ? '/assets/ai_news_maker_logo.png' : (isBnwAdmin ? '/assets/breaking_news_wala_logo.png' : ''));

          return (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left w-full sm:w-auto">
                {/* User Avatar / Channel Logo (Hidden on Mobile per Part 5) */}
                <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-red-600 p-1 items-center justify-center text-slate-950 font-black shadow-lg overflow-hidden shrink-0">
                  {effectiveAvatarLogo ? (
                    <img
                      src={effectiveAvatarLogo}
                      alt={displayUserName}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  ) : (
                    <span className="text-2xl">{isAdmin ? '👑' : '📰'}</span>
                  )}
                </div>

                <div className="space-y-1.5 flex flex-col items-center sm:items-start">
                  {/* User Name & Admin Identity Icon */}
                  <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">{displayUserName}</h2>
                    {isAdmin && (
                      <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-300 border border-amber-300 flex items-center justify-center text-slate-950 font-black text-sm shadow-md" title="व्यवस्थापक">
                        👑
                      </span>
                    )}
                    {/* Active Plan Tier Badge */}
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1 border shadow-xs ${
                      subscription.isTrialActive || subscription.isProTrial
                        ? 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                        : subscription.tier === 'professional'
                        ? 'bg-purple-950/80 border-purple-500/60 text-purple-300'
                        : subscription.tier === 'basic'
                        ? 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                        : subscription.tier === 'advanced'
                        ? 'bg-blue-950/80 border-blue-500/60 text-blue-300'
                        : 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                    }`}>
                      <Crown className="w-3 h-3" />
                      <span>{subscription.isTrialActive || subscription.isProTrial ? 'ट्रायल पीरियड (3-Day VIP DESK)' : (subscription.isTrialExpired ? 'ट्रायल समाप्त' : activePlanDetail.nameHi)}</span>
                    </span>
                  </div>

                  {/* Clean Email Display (No boxed container/border) */}
                  {displayEmail && (
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 pt-0.5">
                      <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span className="text-slate-700 dark:text-slate-200 font-mono">{displayEmail}</span>
                      <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800 font-bold ml-1">
                        सत्यापित ID
                      </span>
                    </div>
                  )}

                  {/* Primary WhatsApp Status - Strictly Verified & Locked (Matching Email Style) */}
                  {(() => {
                    const rawDigits = String(channelProfile.whatsappNumber || channelProfile.mobileNumber || subscription.primaryMobile || '').replace(/\D/g, '').slice(-10);
                    if (!rawDigits || rawDigits.length !== 10) return null;
                    const isVerified = Boolean(
                      channelProfile.whatsappVerified ||
                      (channelProfile as any).isPhoneVerified ||
                      waLinkStatus.isLinked ||
                      subscription.whatsappVerified ||
                      subscription.isMobileLocked ||
                      (rawDigits === '9669802408' && (Boolean(currentUser?.email?.includes('breakingnewswala')) || Boolean(currentUser?.email?.includes('admin'))))
                    );
                    return (
                      <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
                        <Phone className={`w-3.5 h-3.5 ${isVerified ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500'} shrink-0`} />
                        <span className="text-slate-700 dark:text-slate-200 font-mono font-bold">
                          +91 {rawDigits}
                        </span>
                        {isVerified ? (
                          <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800 font-bold ml-1 flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                            सत्यापित / Locked
                          </span>
                        ) : (
                          <span className="text-[10px] text-amber-400 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-800 font-bold ml-1 flex items-center gap-1">
                            अपुष्ट (Unverified)
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* 3-DAY FREE TRIAL (VIP DESK) / ACTIVE PLAN BOX (Replaced Right Side Mobile Badge) */}
              <div className="flex items-center justify-center sm:justify-end gap-2.5 w-full sm:w-auto mt-2 sm:mt-0">
                <div className="w-full sm:w-72 bg-slate-950 border-2 border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-col gap-2.5 relative overflow-hidden transition-colors">
                  <div className="absolute -right-6 -top-6 w-20 h-20 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />

                  {/* Header & Status Badge */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div className="flex items-start gap-1.5 font-black text-white">
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-xs sm:text-sm font-black text-amber-300">
                          {subscription.isTrialActive || subscription.isProTrial
                            ? 'ट्रायल (VIP DESK)'
                            : subscription.isTrialExpired
                            ? 'ट्रायल समाप्त'
                            : subscription.hasActivePaidPlan || subscription.tier !== 'basic'
                            ? `${subscription.planName} प्लान`
                            : 'ट्रायल (VIP DESK)'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {subscription.isTrialActive || subscription.isProTrial
                            ? '3-Day Free Trial (₹6,499 Value)'
                            : subscription.isTrialExpired
                            ? '3-Day Free Trial (Expired)'
                            : subscription.hasActivePaidPlan || subscription.tier !== 'basic'
                            ? 'Active Paid Plan'
                            : '3-Day Free Trial (₹6,499 Value)'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!isAdmin && !subscription.hasActivePaidPlan && subscription.isTrialExpired ? (
                        <span className="px-2 py-0.5 bg-red-950/90 border border-red-700 text-red-400 text-[10px] font-black rounded-full flex items-center gap-1 shadow-xs">
                          <Lock className="w-2.5 h-2.5" />
                          <span>समाप्त</span>
                        </span>
                      ) : subscription.hasActivePaidPlan || (subscription.tier !== 'basic' && !subscription.isTrialActive) ? (
                        <span className="px-2 py-0.5 bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black rounded-full shadow-xs">
                          सक्रिय
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-emerald-950/90 border border-emerald-700 text-emerald-400 text-[10px] font-black rounded-full flex items-center gap-1 shadow-xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>सक्रिय</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Expiry Date */}
                  <div className="text-xs flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">समाप्ति तिथि:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-right">
                      {formatTrialExpiryDate(subscription.trialEndsAt || subscription.expiresAt)}
                    </span>
                  </div>

                  {/* Remaining Time */}
                  <div className="text-xs flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">बचा हुआ समय:</span>
                    <span
                      className={`font-mono font-black text-right ${
                        !isAdmin && !subscription.hasActivePaidPlan && subscription.isTrialExpired
                          ? 'text-red-400'
                          : subscription.hasActivePaidPlan || (subscription.tier !== 'basic' && !subscription.isTrialActive)
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {!isAdmin && !subscription.hasActivePaidPlan && subscription.isTrialExpired
                        ? 'ट्रायल समाप्त (लॉक)'
                        : subscription.hasActivePaidPlan || (subscription.tier !== 'basic' && !subscription.isTrialActive)
                        ? `${subscription.daysRemaining} दिन शेष`
                        : `${subscription.daysRemaining} दिन ${subscription.hoursRemaining ?? 0} घंटे ${subscription.minutesRemaining ?? 0} मिनट`}
                    </span>
                  </div>

                  {/* Daily Graphic Quota & Remaining Today - Only for regular non-admin users */}
                  {!isAdmin && (
                    <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                      <div className="text-xs flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">दैनिक डाउनलोड सीमा:</span>
                        <span className="font-mono font-bold text-amber-300 text-right">
                          {dailyQuotaStatus?.unlimited
                            ? 'असीमित (Admin)'
                            : `${dailyQuotaStatus?.dailyQuota ?? ((subscription.planKey === 'VIP DESK' || subscription.tier === 'ultra' || subscription.isTrialActive) ? 99 : subscription.planKey === 'PRO' ? 50 : subscription.planKey === 'ADVANCE' ? 25 : 10)} ग्राफिक / दिन`}
                        </span>
                      </div>

                      <div className="text-xs flex items-center justify-between gap-2">
                        <span className="text-slate-400">आज के शेष ग्राफिक:</span>
                        <span className={`font-mono font-black text-right text-xs sm:text-sm ${!subscription.hasActivePaidPlan && subscription.isTrialExpired ? 'text-red-400' : 'text-emerald-400'}`}>
                          {dailyQuotaStatus?.unlimited
                            ? 'असीमित डाउनलोड'
                            : !subscription.hasActivePaidPlan && subscription.isTrialExpired
                            ? '0 ग्राफिक (ट्रायल समाप्त)'
                            : `${dailyQuotaStatus?.remainingToday ?? ((subscription.planKey === 'VIP DESK' || subscription.tier === 'ultra' || subscription.isTrialActive) ? 99 : subscription.planKey === 'PRO' ? 50 : subscription.planKey === 'ADVANCE' ? 25 : 10)} ग्राफिक बाकी`}
                        </span>
                      </div>

                      <div className="text-[10px] text-slate-500 flex items-center justify-between gap-2">
                        <span>कोटा रीसेट समय:</span>
                        <span className="font-mono text-slate-400">रात 12:00 AM (IST)</span>
                      </div>
                    </div>
                  )}

                  {/* Strict Warning + Upgrade CTA if expired without paid plan */}
                  {!isAdmin && !subscription.hasActivePaidPlan && subscription.isTrialExpired && (
                    <div className="mt-2 p-2.5 text-[11px] text-red-200 bg-red-950/60 border border-red-600/70 rounded-xl space-y-2 leading-snug">
                      <div>
                        🔒 <strong>आपका ट्रायल समाप्त हो चुका है।</strong> सेवाएं व डाउनलोड जारी रखने के लिए कृपया पैकेज चुनें।
                      </div>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent('open_package_purchase_modal'))}
                        className="w-full py-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs rounded-lg shadow cursor-pointer"
                      >
                        ⚡ पैकेज चुनें व सब्सक्राइब करें
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Global Plan Success Notice */}
        {planSuccessMsg && (
          <div className="p-4 bg-emerald-950/90 border border-emerald-500 text-emerald-200 rounded-2xl flex items-center gap-3 shadow-xl animate-in fade-in">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div className="text-sm font-bold">{planSuccessMsg}</div>
          </div>
        )}


        {/* ADMIN vs NORMAL USER RENDER */}
        {isAdmin ? (
          <React.Suspense fallback={<div className="p-8 text-center text-slate-400">एडमिन प्लान मैनेजर लोड हो रहा है...</div>}>
            <AdminPlansAndPackagesManager
              currentUser={currentUser}
              onPlanChanged={() => setTimeout(() => setSubscription(getUserSubscription()), 0)}
              onOpenStudio={onOpenStudio}
              renderProfileContent={renderProfileOnlyContent}
              renderDevelopmentModeContent={renderDevelopmentModeContent}
              devModeEnabled={devModeState.enabled}
              categories={categories}
              onAddCategory={onAddCategory}
              onDeleteCategory={onDeleteCategory}
            />
          </React.Suspense>
        ) : (
          <div className="space-y-3.5">
            {/* OPTION 1: प्रोफाइल व चैनल विवरण */}
            <div className={`rounded-2xl border transition-all overflow-hidden shadow-sm ${normalUserTab === 'profile' ? 'border-amber-400 bg-slate-900/95 ring-2 ring-amber-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setNormalUserTab(normalUserTab === 'profile' ? '' : 'profile')}
                className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'profile' ? 'bg-slate-800/80 border-b border-slate-800/80' : 'hover:bg-slate-800/60'}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-slate-950 font-black text-sm shrink-0 shadow-md">
                    <User className="w-5 h-5 text-slate-950" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm sm:text-base font-black text-white block truncate">
                      प्रोफाइल व चैनल विवरण
                    </span>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      चैनल लोगो, नाम, प्राइमरी नंबर, सोशल लिंक्स व ब्रांडिंग विवरण
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'profile' ? 'rotate-180 text-amber-400' : ''}`} />
              </button>
              {normalUserTab === 'profile' && (
                <div className="p-3 sm:p-5 border-t border-slate-800/80 bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200">
                  {renderProfileOnlyContent()}
                </div>
              )}
            </div>

            {/* OPTION 2: मेंबरशिप प्लान व अपग्रेड */}
            <div className={`rounded-2xl border transition-all overflow-hidden shadow-sm ${normalUserTab === 'membership' ? 'border-amber-400 bg-slate-900/95 ring-2 ring-amber-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setNormalUserTab(normalUserTab === 'membership' ? '' : 'membership')}
                className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'membership' ? 'bg-slate-800/80 border-b border-slate-800/80' : 'hover:bg-slate-800/60'}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 font-black text-sm shrink-0 shadow-md">
                    <Crown className="w-5 h-5 text-slate-950" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm sm:text-base font-black text-white block truncate">
                      मेंबरशिप प्लान व अपग्रेड
                    </span>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      वर्तमान प्लान, 3-डे VIP DESK ट्रायल, प्रोमो कोड व अपग्रेड
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-1 bg-slate-950 text-amber-300 text-xs font-mono font-bold rounded-lg border border-slate-800">
                    {subscription.isTrialActive || subscription.isProTrial ? 'ट्रायल (3-Day VIP DESK)' : (subscription.isTrialExpired ? 'ट्रायल समाप्त' : activePlanDetail.nameHi)}
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'membership' ? 'rotate-180 text-amber-400' : ''}`} />
                </div>
              </button>
              {normalUserTab === 'membership' && (
                <div className="p-3 sm:p-5 border-t border-slate-800/80 bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200">
                  {renderMembershipUpgradeSection()}
                </div>
              )}
            </div>

            {/* OPTION 3: रिवॉर्ड्स व पॉइंट्स वॉलेट (Rewards & Points Wallet - Non-Admin Users Only) */}
            {!isAdmin && (
            <div className={`rounded-2xl border transition-all overflow-hidden shadow-sm ${normalUserTab === 'rewards_wallet' ? 'border-amber-400 bg-slate-900/95 ring-2 ring-amber-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setNormalUserTab(normalUserTab === 'rewards_wallet' ? '' : 'rewards_wallet')}
                className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'rewards_wallet' ? 'bg-slate-800/80 border-b border-slate-800/80' : 'hover:bg-slate-800/60'}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center text-slate-950 font-black text-sm shrink-0 shadow-md">
                    <Coins className="w-5 h-5 text-slate-950" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-white flex items-center gap-1.5 truncate">
                        <Coins className="w-4 h-4 text-amber-400 shrink-0 inline" />
                        <span>रिवॉर्ड्स व पॉइंट्स वॉलेट</span>
                      </span>
                      <span className="px-2 py-0.5 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-[10px] font-black rounded uppercase">
                        Rewards Wallet
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      बोनस न्यूज़ शेयर करें, स्क्रीनशॉट अपलोड करें और कॉइन्स कमाएं
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-1 bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-mono font-bold rounded-lg border border-amber-500/40 flex items-center gap-1 shadow-xs">
                    <span>🪙</span>
                    <span>{walletData?.coinBalance ?? 0} कॉइन</span>
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'rewards_wallet' ? 'rotate-180 text-amber-500 dark:text-amber-400' : ''}`} />
                </div>
              </button>
              {normalUserTab === 'rewards_wallet' && (
                <div className="p-3 sm:p-5 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200 space-y-6">
                  {/* 1. THREE COIN BALANCE CARDS */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Card 1: Available Coins */}
                    <div className="bg-gradient-to-br from-amber-950/80 via-slate-900 to-slate-900 border-2 border-amber-500/60 rounded-2xl p-4 shadow-xl flex items-center justify-between relative overflow-hidden">
                      <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />
                      <div>
                        <div className="text-xs text-amber-300 font-bold flex items-center gap-1.5">
                          <Coins className="w-4 h-4 text-amber-400" />
                          <span>उपलब्ध कॉइन बैलेंस</span>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 mt-1">
                          {walletData?.coinBalance ?? 0}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">रिडीमेबल वॉलेट बैलेंस</p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0 text-xl">
                        🪙
                      </div>
                    </div>

                    {/* Card 2: Pending Coins */}
                    <div className="bg-gradient-to-br from-yellow-950/60 via-slate-900 to-slate-900 border border-yellow-700/60 rounded-2xl p-4 shadow-xl flex items-center justify-between relative overflow-hidden">
                      <div>
                        <div className="text-xs text-yellow-300 font-bold flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-yellow-400" />
                          <span>समीक्षाधीन कॉइन्स</span>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black font-mono text-yellow-300 mt-1">
                          {walletData?.pendingCoins ?? 0}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">एडमिन अप्रूवल की प्रतीक्षा में</p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-300 shrink-0 text-xl">
                        ⏳
                      </div>
                    </div>

                    {/* Card 3: Total Earned */}
                    <div className="bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-700/60 rounded-2xl p-4 shadow-xl flex items-center justify-between relative overflow-hidden">
                      <div>
                        <div className="text-xs text-emerald-300 font-bold flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-emerald-400" />
                          <span>कुल अर्जित रिवॉर्ड</span>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-300 mt-1">
                          {walletData?.totalEarnedCoins ?? 0}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">अब तक कमाए गए कुल कॉइन्स</p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0 text-xl">
                        🏆
                      </div>
                    </div>
                  </div>

                  {/* DIRECT 1-CLICK COIN RECHARGE PACKS (User Request: All 3 Options with Easy Direct Click) */}
                  <div className="bg-slate-900 border-2 border-amber-500/50 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                          <Coins className="w-5 h-5 text-amber-400" />
                          <span>कॉइन रिचार्ज पैक चुनें (Instant Coin Recharge Packs)</span>
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          दैनिक लिमिट समाप्त होने पर भी बिना रुके तुरंत ग्राफिक्स एक्सपोर्ट करने हेतु कॉइन्स रिचार्ज करें
                        </p>
                      </div>
                      <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-bold shrink-0">
                        ⚡ इंस्टैंट क्रेडिट (Cashfree PG)
                      </span>
                    </div>

                    {walletRechargeFeedback && (
                      <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                        walletRechargeFeedback.type === 'success'
                          ? 'bg-emerald-950/80 border border-emerald-600 text-emerald-300'
                          : 'bg-red-950/80 border border-red-600 text-red-300'
                      }`}>
                        {walletRechargeFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
                        <span>{walletRechargeFeedback.text}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {COIN_PACKAGES.map((pkg) => {
                        const isProcessing = walletRechargeProcessingId === pkg.id;
                        return (
                          <div
                            key={pkg.id}
                            className={`rounded-2xl p-4 flex flex-col justify-between gap-3 transition relative overflow-hidden shadow-lg ${
                              pkg.popular
                                ? 'bg-gradient-to-b from-slate-900 via-amber-950/40 to-slate-900 border-2 border-amber-400 ring-2 ring-amber-400/20'
                                : pkg.bestValue
                                ? 'bg-gradient-to-b from-slate-900 via-purple-950/30 to-slate-900 border-2 border-purple-500/80'
                                : 'bg-slate-950/80 border border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {pkg.badge && (
                              <div className="absolute top-2.5 right-2.5">
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-xs ${pkg.badgeColor || 'bg-amber-400 text-slate-950 border-amber-300'}`}>
                                  {pkg.badge}
                                </span>
                              </div>
                            )}

                            <div className="space-y-1.5 pt-1">
                              <div className="text-xs font-black text-slate-400 uppercase tracking-wide">
                                {pkg.nameHi}
                              </div>
                              <div className="flex items-baseline gap-2">
                                <span className="text-2xl sm:text-3xl font-black text-amber-300 font-mono">
                                  {pkg.coins.toLocaleString('en-IN')}
                                </span>
                                <span className="text-xs font-bold text-amber-400/80">कॉइन</span>
                              </div>
                              <div className="text-base sm:text-lg font-black text-white font-mono">
                                ₹{pkg.price}
                                <span className="text-xs text-slate-400 font-sans ml-1 font-normal">मात्र</span>
                              </div>
                              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                                {pkg.description}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleExecuteWalletRecharge(pkg)}
                              disabled={isProcessing}
                              className={`w-full py-2.5 px-3 rounded-xl font-black text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50 ${
                                pkg.popular
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:from-amber-300'
                                  : pkg.bestValue
                                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:from-purple-500'
                                  : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                              }`}
                            >
                              {isProcessing ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>रिचार्ज हो रहा है...</span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3.5 h-3.5 text-current shrink-0" />
                                  <span>तुरंत रिचार्ज करें (₹{pkg.price})</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. HOW IT WORKS GUIDE */}
                  <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-700/80 rounded-2xl p-4 shadow-md space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>बोनस न्यूज़ शेयर करके कॉइन्स कैसे कमाएं? (How to Earn)</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
                      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[11px] font-mono font-bold">1</span>
                          <span>बोनस न्यूज़ डाउनलोड करें</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          होम स्क्रीन पर <strong>⭐ बोनस न्यूज़</strong> टैग वाले समाचार का न्यूज़ ग्राफिक बनाएं व डाउनलोड करें।
                        </p>
                      </div>
                      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[11px] font-mono font-bold">2</span>
                          <span>सोशल मीडिया पर पोस्ट करें</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          डाउनलोड किए गए ग्राफिक को अपने <strong>Instagram Story/Post, Facebook या WhatsApp Status</strong> पर शेयर करें।
                        </p>
                      </div>
                      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[11px] font-mono font-bold">3</span>
                          <span>स्क्रीनशॉट अपलोड कर क्लेम करें</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          अपने पोस्ट का स्क्रीनशॉट यहाँ अपलोड करें। एडमिन अप्रूवल के बाद तुरंत वॉलेट में कॉइन्स क्रेडिट हो जाएंगे!
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 3. HOW TO CLAIM DIRECTLY */}
                  <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/40 border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-lg">
                    <div className="space-y-1.5 text-left">
                      <h4 className="text-sm font-black text-white flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-400" />
                        <span>बोनस रिवॉर्ड क्लेम करने की प्रक्रिया</span>
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
                        होम फीड पर उपलब्ध बोनस खबरों का ग्राफिक डाउनलोड करें और सीधे उसे अपने सोशल मीडिया पर शेयर करें। उसके पश्चात उस ग्राफिक कार्ड में ‘बोनस क्लेम’ पर क्लिक करके वहाँ स्क्रीनशॉट शेयर करें और अपना बोनस क्लेम करें।
                      </p>
                    </div>
                  </div>

                  {/* 4. SUBMITTED CLAIMS STATUS HISTORY */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-400" />
                        <span>सबमिट किए गए क्लेम का विवरण (क्लेम इतिहास)</span>
                      </h4>
                      <button
                        type="button"
                        onClick={fetchUserWallet}
                        className="text-[11px] text-amber-400 hover:underline flex items-center gap-1 cursor-pointer font-bold"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>रिफ्रेश</span>
                      </button>
                    </div>

                    {walletClaims.length === 0 ? (
                      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-center text-xs text-slate-400">
                        आपने अभी तक कोई क्लेम सबमिट नहीं किया है।
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                        {walletClaims.map((claim) => {
                          const urls = (Array.isArray((claim as any).screenshotUrls) && (claim as any).screenshotUrls.length > 0)
                            ? (claim as any).screenshotUrls
                            : (claim.screenshotUrl ? [claim.screenshotUrl] : []);
                          return (
                            <div
                              key={claim.id}
                              className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                {urls.length > 0 ? (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {urls.map((sUrl: string, sIdx: number) => (
                                      <a
                                        key={sIdx}
                                        href={sUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="relative group block"
                                        title={`स्क्रीनशॉट #${sIdx + 1} देखें`}
                                      >
                                        <img
                                          src={sUrl}
                                          alt={`Proof ${sIdx + 1}`}
                                          className="w-12 h-12 object-cover rounded-lg border border-slate-700 group-hover:border-amber-400 transition"
                                        />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg transition">
                                          <ExternalLink className="w-3.5 h-3.5 text-white" />
                                        </div>
                                      </a>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 text-slate-500">
                                    <ImageIcon className="w-5 h-5" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs sm:text-sm font-bold text-white truncate max-w-xs">
                                      {claim.postTitle || 'बोनस समाचार'}
                                    </span>
                                    <span className="text-[11px] font-mono font-black text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800/80">
                                      🪙 +{claim.rewardCoins} कॉइन्स
                                    </span>
                                  </div>
                                  <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                    <span>सबमिट: {new Date(claim.createdAt).toLocaleDateString('hi-IN')}</span>
                                    {claim.reviewedAt && (
                                      <span>• समीक्षा: {new Date(claim.reviewedAt).toLocaleDateString('hi-IN')}</span>
                                    )}
                                  </div>
                                  {claim.status === 'rejected' && claim.rejectionReason && (
                                    <div className="text-[11px] text-red-300 bg-red-950/50 border border-red-900/60 rounded px-2 py-0.5 mt-1">
                                      कारण: {claim.rejectionReason}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="shrink-0 self-end sm:self-center">
                                {claim.status === 'pending' && (
                                  <span className="px-2.5 py-1 bg-yellow-950/80 border border-yellow-700 text-yellow-300 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs">
                                    <Clock className="w-3 h-3 text-yellow-400" />
                                    <span>समीक्षाधीन (प्रतीक्षारत)</span>
                                  </span>
                                )}
                                {claim.status === 'approved' && (
                                  <span className="px-2.5 py-1 bg-emerald-950/80 border border-emerald-700 text-emerald-300 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                    <span>स्वीकृत (+{claim.rewardCoins} कॉइन्स जुड़े)</span>
                                  </span>
                                )}
                                {claim.status === 'rejected' && (
                                  <span className="px-2.5 py-1 bg-red-950/80 border border-red-700 text-red-300 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs">
                                    <AlertCircle className="w-3 h-3 text-red-400" />
                                    <span>अस्वीकृत</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 5. WALLET TRANSACTIONS LOG (30-day Retention with Auto-Delete Notice) */}
                  {(() => {
                    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
                    const validTxs = walletTransactions.filter((tx) => {
                      const time = tx.createdAt ? (typeof tx.createdAt === 'number' ? tx.createdAt : new Date(tx.createdAt).getTime()) : Date.now();
                      return !isNaN(time) && time >= thirtyDaysAgo;
                    });

                    return (
                      <div className="space-y-3 border-t border-slate-800/80 pt-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                            <Coins className="w-4 h-4 text-amber-400" />
                            <span>वॉलेट लेन-देन विवरण (Transaction Log)</span>
                          </h4>
                          <span className="text-[10px] text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-full font-bold">
                            30 दिन रिकॉर्ड
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          (पिछले 30 दिनों का लेन-देन विवरण • 30 दिन पुराने रिकॉर्ड्स स्वतः मेमोरी से डिलीट हो जाते हैं)
                        </p>

                        {validTxs.length === 0 ? (
                          <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-xl text-center text-xs text-slate-400">
                            पिछले 30 दिनों में कोई लेन-देन दर्ज नहीं हुआ है।
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {validTxs.map((tx) => {
                              const isCredit = tx.transactionType === 'credit' || tx.type === 'credit';
                              const amt = Math.abs(tx.coinAmount || tx.amount || 0);
                              return (
                                <div
                                  key={tx.id}
                                  className="p-2.5 bg-slate-900/60 border border-slate-800/80 rounded-xl flex items-center justify-between text-xs"
                                >
                                  <div className="min-w-0 pr-2">
                                    <div className="font-bold text-white truncate">{tx.description}</div>
                                    <div className="text-[10px] text-slate-400 mt-0.5">
                                      {new Date(tx.createdAt).toLocaleString('hi-IN')}
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div
                                      className={`font-mono font-black ${
                                        isCredit ? 'text-emerald-400' : 'text-red-400'
                                      }`}
                                    >
                                      {isCredit ? `+${amt}` : `-${amt}`} कॉइन्स
                                    </div>
                                    {tx.balanceAfter !== undefined && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        बैलेंस: {tx.balanceAfter}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
            )}

            {/* OPTION: सब-यूज़र प्रबंधन (Sub-Users Management - VIP & Pro Only per Part 10) */}
            {isVipOrProDashboardUser && (
            <div className={`rounded-2xl border transition-all overflow-hidden shadow-sm ${normalUserTab === 'sub_users' ? 'border-cyan-400 bg-slate-900/95 ring-2 ring-cyan-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
              <button
                type="button"
                onClick={() => {
                  const nextTab = normalUserTab === 'sub_users' ? '' : 'sub_users';
                  setNormalUserTab(nextTab);
                  if (nextTab === 'sub_users') {
                    fetchSubUsers();
                  }
                }}
                className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'sub_users' ? 'bg-slate-800/80 border-b border-slate-800/80' : 'hover:bg-slate-800/60'}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md">
                    <span>👥</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-white block truncate">
                        सब-यूज़र प्रबंधन (Sub-Users Management)
                      </span>
                      <span className="px-2 py-0.5 bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 text-[10px] font-black rounded uppercase">
                        PRO (1) & VIP DESK (3)
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      अपने न्यूज़ चैनल / डेस्क के लिए अधिकृत सब-रिपोर्टर ईमेल जोड़ें व प्रबंधित करें
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {subUsersList.length > 0 && (
                    <span className="px-2.5 py-1 bg-slate-950 text-cyan-300 text-xs font-mono font-bold rounded-lg border border-slate-800">
                      {subUsersList.length} सक्रिय
                    </span>
                  )}
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'sub_users' ? 'rotate-180 text-cyan-400' : ''}`} />
                </div>
              </button>
              {normalUserTab === 'sub_users' && (
                <div className="p-4 sm:p-6 border-t border-slate-800/80 bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200 space-y-5">
                  {/* Parent account notice if current user is a linked sub-user */}
                  {subUserParentEmail && (
                    <div className="p-3 bg-blue-950/60 border border-blue-800 rounded-xl text-xs text-blue-200 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>आप <strong>{subUserParentEmail}</strong> के अधिकृत सब-यूज़र (Sub-User) के रूप में जुड़े हुए हैं।</span>
                    </div>
                  )}

                  {/* Tier status bar */}
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">वर्तमान प्लान स्थिति</div>
                      <div className="text-sm font-bold text-white flex items-center gap-2 mt-0.5">
                        <span>{subscription?.planName || 'Basic Plan'}</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                          अनुमति सीमा: {subUsersMaxLimit} सब-यूज़र
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-400">
                      सक्रिय सब-यूज़र: <span className="font-mono font-bold text-cyan-400">{subUsersList.length}</span> / {subUsersMaxLimit}
                    </div>
                  </div>

                  {subUsersMaxLimit <= 0 && !isAdmin ? (
                    /* Basic / Advanced locked message */
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-950/40 via-slate-900 to-amber-950/20 border border-amber-600/40 space-y-3">
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
                        <div>
                          <h4 className="text-sm font-black text-white">सब-यूज़र सुविधा आपके प्लान में सम्मिलित नहीं है</h4>
                          <p className="text-xs text-slate-300 mt-0.5">
                            Basic और Advanced प्लान्स में सब-यूज़र जोड़ने की अनुमति नहीं है।
                          </p>
                        </div>
                      </div>
                      <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <div className="font-semibold text-amber-300">सब-यूज़र लाभ:</div>
                        <ul className="list-disc pl-5 space-y-1 text-slate-400">
                          <li><span className="text-white font-bold">प्रो प्लान:</span> 1 सब-यूज़र (1 अतिरिक्त रिपोर्टर लॉगिन)</li>
                          <li><span className="text-white font-bold">VIP डेस्क:</span> 3 सब-यूज़र (3 अतिरिक्त रिपोर्टर लॉगिन)</li>
                          <li>सब-यूज़र आपके चैनल प्रोफ़ाइल और ब्रांडिंग के साथ सीधे काम कर सकते हैं।</li>
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNormalUserTab('membership');
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow cursor-pointer transition flex items-center gap-2"
                      >
                        <Crown className="w-4 h-4" />
                        <span>प्लान अपग्रेड करें (Upgrade Plan)</span>
                      </button>
                    </div>
                  ) : (
                    /* Pro / VIP / Admin management interface */
                    <div className="space-y-5">
                      {/* Add sub-user form */}
                      {subUsersList.length < subUsersMaxLimit ? (
                        <form onSubmit={handleInviteSubUser} className="p-4 rounded-xl bg-slate-900 border border-cyan-900/40 space-y-3">
                          <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                            <PlusCircle className="w-4 h-4 text-cyan-400" />
                            <span>नया सब-यूज़र जोड़ें</span>
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                                सब-यूज़र का ईमेल (Google Email) *
                              </label>
                              <input
                                type="email"
                                required
                                value={subUserEmailInput}
                                onChange={(e) => setSubUserEmailInput(e.target.value)}
                                placeholder="reporter@example.com"
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-xl text-xs text-white outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                                रिपोर्टर / सब-यूज़र का नाम (वैकल्पिक)
                              </label>
                              <input
                                type="text"
                                value={subUserNameInput}
                                onChange={(e) => setSubUserNameInput(e.target.value)}
                                placeholder="रिपोर्टर नाम"
                                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-xl text-xs text-white outline-none"
                              />
                            </div>
                          </div>
                          {subUserError && (
                            <div className="p-2.5 bg-red-950/60 border border-red-800 text-red-300 text-xs rounded-lg flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                              <span>{subUserError}</span>
                            </div>
                          )}
                          {subUserSuccess && (
                            <div className="p-2.5 bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs rounded-lg flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                              <span>{subUserSuccess}</span>
                            </div>
                          )}
                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              disabled={isInvitingSubUser}
                              className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition flex items-center gap-2"
                            >
                              {isInvitingSubUser ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5" />}
                              <span>सब-यूज़र जोड़ें</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="p-3 bg-cyan-950/30 border border-cyan-800/40 rounded-xl text-xs text-cyan-300 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>आपने अपनी अधिकतम सीमा ({subUsersMaxLimit} सब-यूज़र) पूरी कर ली है। नया सब-यूज़र जोड़ने के लिए पहले किसी मौजूदा सब-यूज़र को हटाएं या VIP Desk में अपग्रेड करें।</span>
                        </div>
                      )}

                      {/* Sub-users list */}
                      <div className="space-y-2">
                        <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-cyan-400" />
                          <span>संबद्ध सब-यूज़र सूची ({subUsersList.length})</span>
                        </h4>
                        {subUsersList.length === 0 ? (
                          <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-xl text-center text-xs text-slate-400">
                            अभी तक कोई सब-यूज़र नहीं जोड़ा गया है। ऊपर दिए गए फॉर्म से सब-यूज़र का ईमेल दर्ज करें।
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
                            {subUsersList.map((sub, idx) => (
                              <div key={sub.id || idx} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                  <div className="font-bold text-white flex items-center gap-2">
                                    <span className="truncate">{sub.subUserEmail}</span>
                                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800">
                                      सक्रिय (Active)
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3">
                                    {sub.subUserName && <span>नाम: {sub.subUserName}</span>}
                                    <span>जोड़ा गया: {new Date(sub.createdAt).toLocaleDateString('hi-IN')}</span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSubUser(sub.id)}
                                  className="p-2 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition cursor-pointer"
                                  title="सब-यूज़र हटाएं"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* OPTION FOR PRO / VIP / ADMIN: टेम्प्लेट व कस्टम फ्रेम्स मैनेजर */}
            {canAccessTemplateManager(currentUser) && (
              <div className={`rounded-2xl border transition-all overflow-hidden shadow-lg ${normalUserTab === 'templates_manager' ? 'border-purple-400 bg-slate-900/95 ring-2 ring-purple-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
                <button
                  type="button"
                  onClick={() => setNormalUserTab(normalUserTab === 'templates_manager' ? '' : 'templates_manager')}
                  className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'templates_manager' ? 'bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 border-b border-purple-800/80' : 'hover:bg-slate-850'}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md">
                      <span>🎨</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-white block truncate">
                          टेम्प्लेट व कस्टम फ्रेम्स मैनेजर
                        </span>
                        <span className="px-2 py-0.5 bg-gradient-to-r from-purple-500 to-amber-500 text-slate-950 text-[10px] font-black rounded uppercase">
                          PRO & VIP DESK
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        कस्टम 4:5 फ्रेम्स व टेम्प्लेट्स देखें, नए बनाएं या डिलीट करें
                      </p>
                    </div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'templates_manager' ? 'rotate-180 text-purple-400' : ''}`} />
                </button>
                {normalUserTab === 'templates_manager' && (
                  <div className="p-3 sm:p-5 border-t border-slate-800/80 bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200">
                    <UserTemplateManager
                      currentUser={currentUser}
                      isAdmin={isAdmin}
                      onOpenStudioWithTemplate={onOpenStudio}
                    />
                  </div>
                )}
              </div>
            )}

            {/* OPTION 4: सहायता एवं नीतियाँ */}
            <div className={`rounded-2xl border transition-all overflow-hidden shadow-sm ${normalUserTab === 'policies' ? 'border-amber-400 bg-slate-900/95 ring-2 ring-amber-400/20' : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setNormalUserTab(normalUserTab === 'policies' ? '' : 'policies')}
                className={`w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${normalUserTab === 'policies' ? 'bg-slate-850 border-b border-slate-800/80' : 'hover:bg-slate-850'}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md">
                    <ShieldCheck className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm sm:text-base font-black text-white block truncate">
                      सहायता एवं नीतियाँ
                    </span>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      प्राइवेसी पॉलिसी, नियम एवं शर्तें, पेमेंट्स व प्लान्स नीतियाँ
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-1 bg-slate-950 text-amber-300 text-xs font-mono font-bold rounded-lg border border-slate-800">
                    3 नीतियां
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${normalUserTab === 'policies' ? 'rotate-180 text-amber-400' : ''}`} />
                </div>
              </button>
              {normalUserTab === 'policies' && (
                <div className="p-3 sm:p-5 border-t border-slate-800/80 bg-slate-950/70 animate-in fade-in slide-in-from-top-2 duration-200">
                  <HelpAndPoliciesView />
                </div>
              )}
            </div>

            {/* OPTION 5: लॉगआउट */}
            <div className="rounded-2xl border border-red-900/60 bg-red-950/20 overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={onLogout}
                className="w-full p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 hover:bg-red-950/40"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md">
                    <LogOut className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm sm:text-base font-black text-red-200 block truncate">
                      लॉगआउट
                    </span>
                    <p className="text-xs text-red-400/80 truncate mt-0.5">
                      सुरक्षित रूप से अपने खाते से बाहर निकलें
                    </p>
                  </div>
                </div>
                <LogOut className="w-5 h-5 text-red-400 shrink-0" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cashfree Payment Gateway Checkout Modal */}
      <CashfreePaymentModal
        isOpen={Boolean(cashfreeModalPlan)}
        plan={cashfreeModalPlan}
        currentUser={currentUser || effectiveUser}
        onClose={() => {
          setCashfreeModalPlan(null);
          setActiveCoinPack(null);
        }}
        onSuccess={(planId) => {
          setCashfreeModalPlan(null);
          const isCoinPlan = ['starter', 'supersaver', 'megapro'].includes(String(planId).toLowerCase());
          if (isCoinPlan) {
            const pack = activeCoinPack || COIN_PACKAGES.find((p) => p.id === planId);
            setWalletRechargeFeedback({
              type: 'success',
              text: `🎉 बधाई हो! ₹${pack?.price || ''} में ${pack?.coins?.toLocaleString('en-IN') || ''} कॉइन्स आपके वॉलेट में तुरंत जुड़ गए!`,
            });
            fetchUserWallet();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
            }
            setActiveCoinPack(null);
          } else {
            setUserPlanTier(planId as any);
            const userEmail = (currentUser?.email || effectiveUser?.email || channelProfile?.email || '').toLowerCase().trim();
            const updatedSub = getUserSubscription(userEmail);
            setSubscription(updatedSub);
            setPlanSuccessMsg(`🎉 ${planId.toUpperCase()} प्लान सफलतापूर्वक सक्रिय हो गया है!`);
            setTimeout(() => setPlanSuccessMsg(''), 6000);
          }
        }}
      />

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 border border-amber-500/50 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

