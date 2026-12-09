// AI News Maker App - User Tier & Plan Management
import { getApiUrl, ensureAuthToken, getAuthToken, getAuthHeaders, getAdminAuthHeaders } from './apiConfig';

export type UserPlanTier = 'basic' | 'advanced' | 'professional' | 'ultra';

export type PlanKeyName = 'BASIC' | 'ADVANCE' | 'PRO' | 'VIP DESK' | 'TRIAL';
export const MASTER_ADMIN_EMAIL = 'breakingnewswala.com@gmail.com';
export const REGULAR_ADMIN_EMAIL = 'admin.ainewsmaker@gmail.com';
export const SUPER_ADMIN_EMAILS = [MASTER_ADMIN_EMAIL];
export const ALL_ADMIN_EMAILS = [MASTER_ADMIN_EMAIL, REGULAR_ADMIN_EMAIL];
export const UNAUTHORIZED_ADMIN_EMAILS = ['editor.bnwtv@gmail.com'];

export function isUserMasterAdmin(userOrEmail?: any): boolean {
  if (!userOrEmail) return false;
  let email = '';
  if (typeof userOrEmail === 'string') {
    email = userOrEmail.replace(/\s+/g, '').toLowerCase().trim();
  } else {
    email = (userOrEmail.email || '').replace(/\s+/g, '').toLowerCase().trim();
  }
  if (UNAUTHORIZED_ADMIN_EMAILS.includes(email)) return false;
  return email === MASTER_ADMIN_EMAIL;
}

export function isUserRegularAdmin(userOrEmail?: any): boolean {
  if (!userOrEmail) return false;
  let email = '';
  if (typeof userOrEmail === 'string') {
    email = userOrEmail.replace(/\s+/g, '').toLowerCase().trim();
  } else {
    email = (userOrEmail.email || '').replace(/\s+/g, '').toLowerCase().trim();
  }
  if (UNAUTHORIZED_ADMIN_EMAILS.includes(email)) return false;
  return email === REGULAR_ADMIN_EMAIL;
}

export function isUserSuperAdmin(userOrEmail?: any): boolean {
  return isUserMasterAdmin(userOrEmail);
}

export function isEffectiveSuperAdmin(user?: any): boolean {
  if (!user) {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('ai_news_user') || localStorage.getItem('user_profile') || localStorage.getItem('reporter_auth_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          return isUserMasterAdmin(parsed);
        }
      } catch {}
    }
    return false;
  }
  return isUserMasterAdmin(user);
}


export interface UserSubscriptionInfo {
  tier: UserPlanTier;
  planName: PlanKeyName;
  trialStartedAt: number;
  trialEndsAt: number;
  isTrialActive: boolean;
  isProTrial?: boolean;
  daysRemaining: number;
  planKey?: PlanKeyName;
  hoursRemaining?: number;
  minutesRemaining?: number;
  hasActivePaidPlan?: boolean;
  isPlanExpired?: boolean;
  isTrialExpired?: boolean;
  isBlocked?: boolean;
  blockedAt?: number | null;
  blockedBy?: string | null;
  blockedReason?: string | null;
  isLocked?: boolean;
  primaryMobile?: string;
  isMobileLocked: boolean;
  activatedAt?: number;
  expiresAt?: number;
  activatedViaPromoCode?: string;
}

export interface PlanFeatureDetail {
  id: UserPlanTier;
  planKey: PlanKeyName;
  nameHi: string;
  nameEn: string;
  regularPriceDisplay?: string;
  regularPriceNum?: number;
  discountPercent?: number;
  priceDisplay: string;
  priceNum: number;
  durationDays: number;
  validityLabel: string;
  period: string;
  badge?: string;
  tagline: string;
  hasWatermark: boolean;
  features: string[];
  graphicExportResolution: '720p' | '1080p' | '4K';
  maxGraphicsPerDay: number; // 99999 for unlimited
  dailyDownloadLimit?: number;
  hasVideoStudio: boolean;
  hasAiTools: boolean;
  hasVipDeskFrames: boolean;
  isActive: boolean;
  popular?: boolean;
}

export const PLAN_KEY_MAP: Record<UserPlanTier, PlanKeyName> = {
  basic: 'BASIC',
  advanced: 'ADVANCE',
  professional: 'PRO',
  ultra: 'VIP DESK',
};

export const DEFAULT_PLAN_DETAILS: PlanFeatureDetail[] = [
  {
    id: 'basic',
    planKey: 'BASIC',
    nameHi: 'BASIC',
    nameEn: 'BASIC',
    regularPriceNum: 2999,
    regularPriceDisplay: '₹2,999',
    priceDisplay: '₹999',
    priceNum: 999,
    discountPercent: 67,
    durationDays: 30,
    validityLabel: '30 दिन (लॉन्चिंग ऑफर)',
    period: 'प्रति माह',
    badge: 'प्रारंभिक / बेसिक',
    tagline: 'बेसिक डिजिटल न्यूज़ कार्ड क्रिएटर — 10 कार्ड प्रतिदिन',
    hasWatermark: false,
    graphicExportResolution: '720p',
    maxGraphicsPerDay: 10,
    hasVideoStudio: false,
    hasAiTools: false,
    hasVipDeskFrames: false,
    isActive: true,
    features: [
      '✅ 10 ग्राफिक डाउनलोड प्रतिदिन',
      '✅ केवल Hind फ़ॉन्ट उपलब्ध',
      '✅ 1 फोटो अपलोड व लेआउट',
      '✅ स्टैंडर्ड सफ़ेद फुटर बैकग्राउंड व काला टेक्स्ट',
      '⚠️ ग्राफिक पर मास्टर ब्रांडिंग अनिवार्य',
      '⚠️ इंटरनेट फोटो सर्च व मल्टी-फोटो ग्रिड अनुपलब्ध',
    ],
  },
  {
    id: 'advanced',
    planKey: 'ADVANCE',
    nameHi: 'ADVANCE',
    nameEn: 'ADVANCE',
    regularPriceNum: 4999,
    regularPriceDisplay: '₹4,999',
    priceDisplay: '₹2,499',
    priceNum: 2499,
    discountPercent: 50,
    durationDays: 30,
    validityLabel: '30 दिन (लॉन्चिंग ऑफर)',
    period: 'प्रति माह',
    badge: 'सबसे लोकप्रिय',
    popular: true,
    tagline: 'फुल एचडी डिजिटल न्यूज़ कार्ड क्रिएटर — 25 कार्ड प्रतिदिन',
    hasWatermark: false,
    graphicExportResolution: '1080p',
    maxGraphicsPerDay: 25,
    hasVideoStudio: false,
    hasAiTools: true,
    hasVipDeskFrames: false,
    isActive: true,
    features: [
      '⚡ 25 ग्राफिक डाउनलोड प्रतिदिन',
      '✨ 5 प्रमुख देवनागरी फ़ॉन्ट्स (Hind, खंड, साहित्य, बालू, अनेक)',
      '🎨 5 लाइट हाइलाइट कलर्स व 5 फुटर बैकग्राउंड शेड्स',
      '📷 2-फोटो लेआउट सपोर्ट व प्रतीकात्मक फोटो टैग',
      '🌐 वेबसाइट डिस्प्ले ऑफ करने की सुविधा (WhatsApp अनिवार्य)',
    ],
  },
  {
    id: 'professional',
    planKey: 'PRO',
    nameHi: 'PRO',
    nameEn: 'PRO',
    regularPriceNum: 6999,
    regularPriceDisplay: '₹6,999',
    priceDisplay: '₹4,199',
    priceNum: 4199,
    discountPercent: 40,
    durationDays: 30,
    validityLabel: '30 दिन (लॉन्चिंग ऑफर)',
    period: 'प्रति माह',
    badge: 'पत्रकार व चैनल चॉइस',
    tagline: 'फुल ग्राफिक + वीडियो डिज़ाइन स्टूडियो — 50 कार्ड प्रतिदिन',
    hasWatermark: false,
    graphicExportResolution: '1080p',
    maxGraphicsPerDay: 50,
    hasVideoStudio: true,
    hasAiTools: true,
    hasVipDeskFrames: false,
    isActive: true,
    features: [
      '⚡ 50 ग्राफिक डाउनलोड प्रतिदिन',
      '🎨 पूर्ण स्टैंडर्ड फ़ॉन्ट कलेक्शन व प्राइमरी कलर हाइलाइट',
      '🔍 इंटरनेट इमेज सर्च व सभी मल्टी-ग्रिड फोटो लेआउट्स',
      '🔤 प्रीमियम टेक्स्ट स्टाइलिंग व सभी फुटर कलर्स',
      '👑 कस्टम फ्रेम होने पर मास्टर ब्रांडिंग OFF करने की सुविधा',
    ],
  },
  {
    id: 'ultra',
    planKey: 'VIP DESK',
    nameHi: 'VIP DESK',
    nameEn: 'VIP DESK',
    regularPriceNum: 9999,
    regularPriceDisplay: '₹9,999',
    priceDisplay: '₹6,499',
    priceNum: 6499,
    discountPercent: 35,
    durationDays: 30,
    validityLabel: '30 दिन (लॉन्चिंग ऑफर)',
    period: 'प्रति माह',
    badge: 'वीआईपी पावर',
    tagline: 'मल्टी-रिपोर्टर नेटवर्क, 4K एक्सपोर्ट व 99 दैनिक डाउनलोड्स',
    hasWatermark: false,
    graphicExportResolution: '4K',
    maxGraphicsPerDay: 99,
    hasVideoStudio: true,
    hasAiTools: true,
    hasVipDeskFrames: true,
    isActive: true,
    features: [
      '👑 99 दैनिक ग्राफिक डाउनलोड्स (99 Cards / Day)',
      '🔤 कस्टम फ़ॉन्ट अपलोड (.ttf / .woff2) सुविधा',
      '🎨 कस्टम हाइलाइट व फुटर बैकग्राउंड कलर पिकर',
      '📱 प्रति-ग्राफिक WhatsApp नंबर ओवरराइड इनपुट',
      '⭐ VIP DESK विशेष प्रीमियम फ्रेम्स व 24x7 वीआईपी सपोर्ट',
    ],
  },
];

export const PLAN_DETAILS: PlanFeatureDetail[] = DEFAULT_PLAN_DETAILS;

// Storage keys
const STORAGE_KEY_TIER = 'ai_news_maker_user_tier';
const STORAGE_KEY_TRIAL_START = 'ai_news_maker_trial_start';
const STORAGE_KEY_PRIMARY_MOBILE = 'user_primary_mobile';
const STORAGE_KEY_PLANS_CONFIG = 'ai_news_maker_plans_catalog_v2';
const STORAGE_KEY_PROMO_CODES = 'ai_news_maker_promo_codes_v2';
const STORAGE_KEY_ASSIGNED_USERS = 'ai_news_maker_plan_users_v2';
const STORAGE_KEY_ADMIN_VIEW_MODE = 'ai_news_maker_admin_system_mode'; // 'admin' | 'test'
const STORAGE_KEY_ADMIN_TEST_PLAN = 'ai_news_maker_admin_test_plan_tier'; // 'basic' | 'advanced' | 'professional' | 'ultra'

// ==========================================
// 1. PLANS CATALOG MANAGEMENT (FOR ADMIN)
// ==========================================
export function sanitizePlanFeatureText(ft: string): string {
  if (typeof ft !== 'string') return '';
  return ft
    .replace(/99999|असीमित\s*\(Unlimited\)/gi, '99')
    .replace(/(?:\s*\(99\s*Cards\s*\/\s*Day\))+(\s*\(99\s*Cards\s*\/\s*Day\))?/gi, ' (99 Cards / Day)')
    .replace(/(\(\d+\s*Cards\s*\/\s*Day\))(?:\s*\1)+/gi, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export async function syncPlansCatalogFromBackend(): Promise<PlanFeatureDetail[]> {
  if (typeof window === 'undefined') return sortPlansByCanonicalOrder(DEFAULT_PLAN_DETAILS);
  try {
    const res = await fetch(getApiUrl('/api/plans'));
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.plans) && data.plans.length >= 1) {
        const merged = mergeMissingCanonicalPlans(data.plans);
        const ordered = sortPlansByCanonicalOrder(merged);
        localStorage.setItem(STORAGE_KEY_PLANS_CONFIG, JSON.stringify(ordered));
        window.dispatchEvent(new CustomEvent('ai_news_plans_updated'));
        return ordered;
      }
    }
  } catch (err) {
    console.warn('syncPlansCatalogFromBackend notice:', err);
  }
  return getPlansCatalog();
}

export interface UserDailyDownloadStatus {
  success: boolean;
  plan: string;
  maxAllowed: number;
  dailyQuota: number;
  downloadsToday: number;
  remainingToday: number;
  remainingDownloads: number;
  isExhausted: boolean;
  unlimited: boolean;
  dateStr: string;
  graphicPacks?: {
    activeCount: number;
    creditsRemaining: number;
    nearestExpiry: number | null;
    packs: any[];
  };
}

export function sanitizeDailyDownloadStatus(
  status: UserDailyDownloadStatus | null,
  email?: string
): UserDailyDownloadStatus | null {
  if (!status || typeof status !== 'object') return status;
  const cleanEmail = (email || '').toLowerCase().trim();
  let isAdminUser = isUserMasterAdmin(cleanEmail) || isUserRegularAdmin(cleanEmail);
  if (!isAdminUser && typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('app_current_user') || localStorage.getItem('reporter_auth_session');
      if (raw) {
        const u = JSON.parse(raw);
        if (isEffectiveAdmin(u)) isAdminUser = true;
      }
    } catch {}
  }
  if (isAdminUser || status.role === 'admin' || status.plan === 'admin') {
    return status;
  }
  const sub = getUserSubscription(cleanEmail || undefined);
  const tierFallbackMax =
    (sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive)
      ? 99
      : (sub.planKey === 'PRO' || sub.tier === 'professional')
        ? 50
        : sub.planKey === 'ADVANCE'
          ? 25
          : 10;

  const sanitizeCount = (n: any) => {
    const num = Number(n);
    if (!Number.isFinite(num) || num >= 999) return tierFallbackMax;
    return num;
  };

  return {
    ...status,
    unlimited: false,
    maxAllowed: sanitizeCount(status.maxAllowed),
    dailyQuota: sanitizeCount(status.dailyQuota),
    remainingToday: sanitizeCount(status.remainingToday),
    remainingDownloads: sanitizeCount(status.remainingDownloads),
  };
}

let cachedDownloadStatus: UserDailyDownloadStatus | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('ai_news_download_status_updated', (e: any) => {
    if (e?.detail && (e.detail.success || e.detail.allowed)) {
      cachedDownloadStatus = sanitizeDailyDownloadStatus(e.detail);
    }
  });
}

export async function fetchUserDailyDownloadStatus(email?: string): Promise<UserDailyDownloadStatus> {
  const cleanEmail = (email || '').toLowerCase().trim();
  try {
    const res = await fetch(getApiUrl(`/api/user-download-status?email=${encodeURIComponent(cleanEmail)}`));
    if (res.ok) {
      const rawData = await res.json();
      const data = sanitizeDailyDownloadStatus(rawData, cleanEmail);
      if (data && (data.success || data.allowed)) {
        cachedDownloadStatus = data;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ai_news_download_status_updated', { detail: data }));
          if (cleanEmail) {
            try {
              localStorage.setItem(`daily_quota_${cleanEmail}`, JSON.stringify(data));
            } catch {}
          }
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('Failed fetching download status:', err);
  }

  const sub = getUserSubscription(cleanEmail);
  const max = (sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive)
    ? 99
    : (sub.planKey === 'PRO' || sub.tier === 'professional')
      ? 50
      : sub.planKey === 'ADVANCE'
        ? 25
        : 10;
  const fallbackStatus: UserDailyDownloadStatus = {
    success: true,
    plan: sub.tier,
    maxAllowed: max,
    dailyQuota: max,
    downloadsToday: 0,
    remainingToday: (!sub.hasActivePaidPlan && sub.isTrialExpired) ? 0 : max,
    remainingDownloads: (!sub.hasActivePaidPlan && sub.isTrialExpired) ? 0 : max,
    isExhausted: !sub.hasActivePaidPlan && sub.isTrialExpired,
    unlimited: false,
    dateStr: new Date().toISOString().slice(0, 10),
  };
  cachedDownloadStatus = fallbackStatus;
  return fallbackStatus;
}

export function getCachedUserDailyDownloadStatus(): UserDailyDownloadStatus | null {
  if (typeof window !== 'undefined') {
    try {
      const uRaw = localStorage.getItem('app_current_user');
      const u = uRaw ? JSON.parse(uRaw) : null;
      const email = (u?.email || '').toLowerCase().trim();
      if (!cachedDownloadStatus && email) {
        const stored = localStorage.getItem(`daily_quota_${email}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed.remainingToday === 'number') {
            cachedDownloadStatus = parsed;
          }
        }
      }
      if (cachedDownloadStatus) {
        cachedDownloadStatus = sanitizeDailyDownloadStatus(cachedDownloadStatus, email);
      }
    } catch {}
  }
  return cachedDownloadStatus;
}

export interface UserDailyVideoStatus {
  success: boolean;
  unlimited: boolean;
  limit: number;
  displayLimit: string;
  isUnlimitedDisplay: boolean;
  usedToday: number;
  remainingToday: number;
  isExhausted: boolean;
}

let cachedVideoStatus: UserDailyVideoStatus | null = null;

export function getCachedUserDailyVideoStatus(): UserDailyVideoStatus | null {
  return cachedVideoStatus;
}

export async function fetchUserDailyVideoStatus(email?: string, userId?: string): Promise<UserDailyVideoStatus> {
  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanUserId = (userId || '').trim();
  try {
    const res = await fetch(getApiUrl(`/api/user/video-creation-quota?email=${encodeURIComponent(cleanEmail)}&userId=${encodeURIComponent(cleanUserId)}`));
    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        cachedVideoStatus = data;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ai_news_video_quota_updated', { detail: data }));
          if (cleanEmail) {
            try { localStorage.setItem(`daily_video_quota_${cleanEmail}`, JSON.stringify(data)); } catch {}
          }
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('Failed fetching video quota status:', err);
  }

  const sub = getUserSubscription(cleanEmail);
  const isVip = sub.planKey === 'VIP DESK' || sub.tier === 'ultra' || sub.isTrialActive;
  const defaultLimit = isVip ? 30 : (sub.tier === 'professional' || sub.planKey === 'PRO') ? 15 : (sub.tier === 'advanced' || sub.planKey === 'ADVANCE') ? 7 : 3;
  const fallback: UserDailyVideoStatus = {
    success: true,
    unlimited: false,
    limit: defaultLimit,
    displayLimit: String(defaultLimit),
    isUnlimitedDisplay: false,
    usedToday: 0,
    remainingToday: defaultLimit,
    isExhausted: false,
  };
  cachedVideoStatus = fallback;
  return fallback;
}

export function parseDateToTimestamp(val: unknown): number | null {
  if (!val) return null;
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return null;
    if (val < 10000000000) return val * 1000; // convert Unix seconds to ms
    return val;
  }
  if (val instanceof Date) {
    const t = val.getTime();
    return isNaN(t) || t <= 0 ? null : t;
  }
  if (typeof val === 'string') {
    const str = val.trim();
    if (!str) return null;
    if (/^\d+$/.test(str)) {
      const num = parseInt(str, 10);
      if (isNaN(num) || num <= 0) return null;
      if (num < 10000000000) return num * 1000;
      return num;
    }
    // Handle DD/MM/YYYY or DD-MM-YYYY (Indian format: e.g. 01/12/2026, 01-12-2026, 1/12/2026)
    const ddmmyyyy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(.*)$/);
    if (ddmmyyyy) {
      const day = parseInt(ddmmyyyy[1], 10);
      const month = parseInt(ddmmyyyy[2], 10) - 1;
      const year = parseInt(ddmmyyyy[3], 10);
      const timeStr = ddmmyyyy[4]?.trim();
      let hours = 23, minutes = 59, seconds = 59;
      if (timeStr) {
        const timeMatch = timeStr.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
        if (timeMatch) {
          hours = parseInt(timeMatch[1], 10);
          minutes = parseInt(timeMatch[2], 10);
          seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
        }
      }
      const d = new Date(year, month, day, hours, minutes, seconds);
      const t = d.getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    const parsed = Date.parse(str);
    if (!isNaN(parsed) && parsed > 0) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split('-').map(Number);
        return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
      }
      return parsed;
    }
  }
  return null;
}

if (typeof window !== 'undefined') {
  syncPlansCatalogFromBackend().catch(() => {});
  window.addEventListener('focus', () => {
    syncPlansCatalogFromBackend().catch(() => {});
  });
}

export function isVipDeskPlan(planOrTier: { id?: string; planKey?: string; tier?: string; nameHi?: string; nameEn?: string } | string | null | undefined): boolean {
  if (!planOrTier) return false;
  if (typeof planOrTier === 'string') {
    const clean = planOrTier.toLowerCase().trim();
    return clean === 'ultra' || clean === 'vip' || clean === 'vip_desk' || clean === 'vip-desk' || clean === 'vip desk' || clean === 'vip_dash' || clean === 'vip-dash' || clean === 'vip dash' || clean === 'enterprise';
  }
  const idClean = (planOrTier.id || '').toLowerCase().trim();
  const keyClean = (planOrTier.planKey || '').toLowerCase().trim();
  const tierClean = (planOrTier.tier || '').toLowerCase().trim();
  const nameHiClean = (planOrTier.nameHi || '').toLowerCase().trim();
  const nameEnClean = (planOrTier.nameEn || '').toLowerCase().trim();
  return [idClean, keyClean, tierClean, nameHiClean, nameEnClean].some((v) =>
    v === 'ultra' || v === 'vip' || v === 'vip_desk' || v === 'vip-desk' || v === 'vip desk' || v === 'vip_dash' || v === 'vip-dash' || v === 'vip dash' || v === 'enterprise' || v.includes('vip desk')
  );
}

export const CANONICAL_PLAN_ORDER_MAP: Record<string, number> = {
  basic: 1,
  advanced: 2,
  advance: 2,
  professional: 3,
  pro: 3,
  ultra: 4,
  vip: 4,
  vip_desk: 4,
  'vip desk': 4,
  'vip-desk': 4,
  vip_dash: 4,
  enterprise: 4,
};

function mergeMissingCanonicalPlans(rawPlans: PlanFeatureDetail[]): PlanFeatureDetail[] {
  const result: PlanFeatureDetail[] = [];
  const seenCanonIds = new Set<string>();
  const toCanonId = (p: PlanFeatureDetail): string => {
    const idL = (p.id || '').toLowerCase().trim();
    const keyL = (p.planKey || '').toLowerCase().trim();
    if (isVipDeskPlan(p)) return 'ultra';
    if (idL === 'pro' || idL === 'professional' || keyL === 'pro') return 'professional';
    if (idL === 'advance' || idL === 'advanced' || keyL === 'advance' || keyL === 'advanced') return 'advanced';
    if (idL === 'basic' || keyL === 'basic') return 'basic';
    return idL || keyL;
  };
  for (const p of rawPlans) {
    if (!p) continue;
    const canon = toCanonId(p);
    if (!canon || seenCanonIds.has(canon)) continue;
    seenCanonIds.add(canon);
    // Normalize legacy 99999 / unlimited placeholder cards and deduplicate repeated (99 Cards / Day) on all plans
    const normalizedPlan = { ...p };
    if (Array.isArray(normalizedPlan.features)) {
      normalizedPlan.features = normalizedPlan.features.map((ft: string) =>
        typeof ft === 'string' ? sanitizePlanFeatureText(ft) : ft
      );
    }
    if (canon === 'ultra') {
      const rawMax = Number(normalizedPlan.maxGraphicsPerDay ?? normalizedPlan.dailyDownloadLimit ?? 99);
      if (!Number.isFinite(rawMax) || rawMax >= 999) {
        normalizedPlan.maxGraphicsPerDay = 99;
        normalizedPlan.dailyDownloadLimit = 99;
      }
      normalizedPlan.tagline = (normalizedPlan.tagline || '').replace(/99999|असीमित डाउनलोड्स/g, '99 कार्ड्स प्रतिदिन');
    }
    result.push(normalizedPlan);
  }
  for (const def of DEFAULT_PLAN_DETAILS) {
    if (!seenCanonIds.has(def.id)) {
      result.push(def);
    }
  }
  return result;
}

export function sortPlansByCanonicalOrder<T extends { id?: string; planKey?: string }>(plans: T[]): T[] {
  return [...plans].sort((a, b) => {
    const keyA = (a.id || a.planKey || '').toLowerCase().trim();
    const keyB = (b.id || b.planKey || '').toLowerCase().trim();
    const orderA = CANONICAL_PLAN_ORDER_MAP[keyA] || CANONICAL_PLAN_ORDER_MAP[(a.planKey || '').toLowerCase().trim()] || 99;
    const orderB = CANONICAL_PLAN_ORDER_MAP[keyB] || CANONICAL_PLAN_ORDER_MAP[(b.planKey || '').toLowerCase().trim()] || 99;
    return orderA - orderB;
  });
}

export function getPlansCatalog(): PlanFeatureDetail[] {
  if (typeof window === 'undefined') return sortPlansByCanonicalOrder(DEFAULT_PLAN_DETAILS);
  try {
    const saved = localStorage.getItem(STORAGE_KEY_PLANS_CONFIG);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length >= 1) {
        const sanitized = sortPlansByCanonicalOrder(mergeMissingCanonicalPlans(parsed));
        const sanitizedJson = JSON.stringify(sanitized);
        if (sanitizedJson !== saved) {
          localStorage.setItem(STORAGE_KEY_PLANS_CONFIG, sanitizedJson);
        }
        return sanitized;
      }
    }
  } catch (e) {
    console.warn('Error reading plans catalog:', e);
  }
  return sortPlansByCanonicalOrder(DEFAULT_PLAN_DETAILS);
}

export function savePlansCatalog(plans: PlanFeatureDetail[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = sortPlansByCanonicalOrder(mergeMissingCanonicalPlans(plans));
    localStorage.setItem(STORAGE_KEY_PLANS_CONFIG, JSON.stringify(cleaned));
    window.dispatchEvent(new CustomEvent('ai_news_plans_updated'));

    // Authoritative backend sync
    fetch(getApiUrl('/api/admin/plans'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plans: cleaned }),
    }).catch((e) => console.warn('Failed to sync plans to backend:', e));
  } catch (e) {
    console.warn('Error saving plans catalog:', e);
  }
}

export function getPlanDetail(tier: UserPlanTier): PlanFeatureDetail {
  const catalog = getPlansCatalog();
  return catalog.find((p) => p.id === tier) || DEFAULT_PLAN_DETAILS[0];
}

// ==========================================
// 2. PROMO CODE SYSTEM (SINGLE-USE & PLAN-SPECIFIC)
// ==========================================
export interface PromoCodeItem {
  id: string;
  code: string;
  planId: UserPlanTier;
  planName: PlanKeyName;
  usageType: 'one_time' | 'unlimited';
  status: 'unused' | 'used' | 'expired' | 'disabled';
  usedByEmail?: string;
  usedByMobile?: string;
  usedAt?: number;
  createdAt: number;
  expiresAt?: number;
  durationDays: number;
  isActive: boolean;
  notes?: string;
}

// Default initial promo codes (Cleared to 0 as required by Master Production Reset)
const INITIAL_PROMO_CODES: PromoCodeItem[] = [];

export function getPromoCodes(): PromoCodeItem[] {
  if (typeof window === 'undefined') return INITIAL_PROMO_CODES;
  try {
    // Background sync with authoritative backend database
    if (!(window as any).__promoCodesFetching) {
      (window as any).__promoCodesFetching = true;
      fetch(getApiUrl('/api/promo-codes'))
        .then((r) => r.ok ? r.json() : null)
        .then((data) => {
          (window as any).__promoCodesFetching = false;
          if (data && Array.isArray(data.promoCodes)) {
            const serverCodes = data.promoCodes;
            localStorage.setItem(STORAGE_KEY_PROMO_CODES, JSON.stringify(serverCodes));
            window.dispatchEvent(new CustomEvent('ai_news_promo_codes_changed'));
          }
        })
        .catch(() => { (window as any).__promoCodesFetching = false; });
    }

    const saved = localStorage.getItem(STORAGE_KEY_PROMO_CODES);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Error reading promo codes:', e);
  }
  return INITIAL_PROMO_CODES;
}

export function savePromoCodes(codes: PromoCodeItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_PROMO_CODES, JSON.stringify(codes));
    window.dispatchEvent(new CustomEvent('ai_news_promo_codes_changed'));
  } catch (e) {
    console.warn('Error saving promo codes:', e);
  }
}

export function createPromoCode(params: {
  code: string;
  planId: UserPlanTier;
  usageType?: 'one_time' | 'unlimited';
  durationDays?: number;
  expiresAt?: number;
  notes?: string;
}): { success: boolean; message: string; promoCode?: PromoCodeItem } {
  const cleanCode = params.code.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleanCode || cleanCode.length < 3) {
    return { success: false, message: 'प्रोमो कोड कम से कम 3 अक्षरों का होना चाहिए।' };
  }

  const existingCodes = getPromoCodes();
  if (existingCodes.some((c) => c.code === cleanCode)) {
    return { success: false, message: `प्रोमो कोड "${cleanCode}" पहले से मौजूद है!` };
  }

  const planDetail = getPlanDetail(params.planId);
  const newPromo: PromoCodeItem = {
    id: `promo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    code: cleanCode,
    planId: params.planId,
    planName: planDetail.planKey,
    usageType: params.usageType || 'one_time',
    status: 'unused',
    createdAt: Date.now(),
    expiresAt: params.expiresAt,
    durationDays: params.durationDays || planDetail.durationDays || 30,
    isActive: true,
    notes: params.notes,
  };

  const updated = [newPromo, ...existingCodes];
  savePromoCodes(updated);

  // Sync to authoritative backend
  try {
    fetch(getApiUrl('/api/admin/promo-codes'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': 'master-admin',
        'x-user-role': 'admin',
        'x-admin-email': 'breakingnewswala.com@gmail.com',
      },
      body: JSON.stringify({
        code: cleanCode,
        planId: params.planId,
        durationDays: newPromo.durationDays,
        usageType: newPromo.usageType,
        notes: params.notes,
      }),
    }).catch(() => {});
  } catch {}

  return { success: true, message: `प्रोमो कोड "${cleanCode}" सफलतापूर्वक बनाया गया!`, promoCode: newPromo };
}

export function deletePromoCode(promoId: string): boolean {
  const existing = getPromoCodes();
  const target = existing.find((c) => c.id === promoId || c.code === promoId);
  const filtered = existing.filter((c) => c.id !== promoId && c.code !== promoId);
  savePromoCodes(filtered);

  // Sync deletion to authoritative backend so deleted dummy/old promo codes do not return on reload
  try {
    const deleteKey = encodeURIComponent(target?.id || promoId);
    fetch(getApiUrl(`/api/admin/promo-codes/${deleteKey}`), {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': 'master-admin',
        'x-user-role': 'admin',
        'x-admin-email': 'breakingnewswala.com@gmail.com',
      },
    }).catch(() => {});
    if (target?.code && target.code !== target.id) {
      fetch(getApiUrl(`/api/admin/promo-codes/${encodeURIComponent(target.code)}`), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'master-admin',
          'x-user-role': 'admin',
          'x-admin-email': 'breakingnewswala.com@gmail.com',
        },
      }).catch(() => {});
    }
  } catch {}
  return true;
}

export function togglePromoCodeStatus(promoId: string): boolean {
  const existing = getPromoCodes();
  const updated = existing.map((c) => {
    if (c.id === promoId) {
      const newActive = !c.isActive;
      return {
        ...c,
        isActive: newActive,
        status: !newActive ? ('disabled' as const) : c.usedAt ? ('used' as const) : ('unused' as const),
      };
    }
    return c;
  });
  savePromoCodes(updated);
  return true;
}

export interface RedeemResult {
  success: boolean;
  message: string;
  activatedPlan?: UserPlanTier;
  planName?: PlanKeyName;
}

/**
 * Validates and redeems a promo code for the user:
 * 1. Code exists?
 * 2. Active?
 * 3. Already used? -> "This promo code has already been used."
 * 4. Expired?
 * 5. Activates selected plan and immediately marks code as USED.
 */
export function redeemPromoCode(codeStr: string, userInfo?: any): RedeemResult {
  const cleanCode = codeStr.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleanCode) {
    return { success: false, message: 'कृपया प्रोमो कोड दर्ज करें।' };
  }

  const promoCodes = getPromoCodes();
  const targetIndex = promoCodes.findIndex((c) => c.code === cleanCode);

  if (targetIndex === -1) {
    return { success: false, message: 'अमान्य प्रोमो कोड! यह कोड सिस्टम में मौजूद नहीं है।' };
  }

  const targetCode = promoCodes[targetIndex];

  if (!targetCode.isActive || targetCode.status === 'disabled') {
    return { success: false, message: 'यह प्रोमो कोड वर्तमान में निष्क्रिय (Disabled) है।' };
  }

  if (targetCode.status === 'used' || targetCode.usedAt) {
    return {
      success: false,
      message: 'This promo code has already been used. (यह प्रोमो कोड पहले ही उपयोग किया जा चुका है!)',
    };
  }

  if (targetCode.expiresAt && targetCode.expiresAt < Date.now()) {
    return { success: false, message: 'यह प्रोमो कोड समाप्त (Expired) हो चुका है।' };
  }

  // Activate the linked Plan for the user!
  const userIdentifier = userInfo?.email || userInfo?.username || userInfo?.mobile || 'User';
  const duration = targetCode.durationDays || 30;
  const now = Date.now();
  const expiryTime = now + duration * 24 * 60 * 60 * 1000;

  // Update User Subscription in LocalStorage
  setUserPlanTier(targetCode.planId);
  if (typeof window !== 'undefined') {
    localStorage.setItem('ai_news_maker_plan_activated_at', now.toString());
    localStorage.setItem('ai_news_maker_plan_expires_at', expiryTime.toString());
    localStorage.setItem('ai_news_maker_plan_promo_used', cleanCode);
    localStorage.removeItem('user_trial_expired');
  }

  // Mark promo code as USED
  const updatedPromo: PromoCodeItem = {
    ...targetCode,
    status: 'used',
    usedByEmail: userIdentifier,
    usedAt: now,
  };

  promoCodes[targetIndex] = updatedPromo;
  savePromoCodes([...promoCodes]);

  // Record in Plan Users list
  recordUserPlanAssignment({
    userId: userInfo?.id || `user-${Date.now()}`,
    email: userIdentifier,
    mobile: userInfo?.mobileNumber || '',
    channelName: userInfo?.channelNameHi || userInfo?.channelNameEn || '',
    tier: targetCode.planId,
    planName: targetCode.planName,
    activatedAt: now,
    expiresAt: expiryTime,
    activatedVia: cleanCode,
  });

  // Authoritative Backend Persistence: Permanently update database record
  try {
    fetch(getApiUrl('/api/promo-codes/redeem'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cleanCode,
        userEmail: userInfo?.email || userIdentifier,
        userId: userInfo?.userId || userInfo?.id,
        username: userInfo?.username,
      }),
    }).catch(() => {});

    // Also directly update authoritative cloud user account
    if (userIdentifier && userIdentifier !== 'User') {
      adminUpdateCloudUser(userIdentifier, {
        tier: targetCode.planId,
        planName: targetCode.planName,
        activatedAt: now,
        expiresAt: expiryTime,
        trialEndsAt: expiryTime,
        isTrialExpired: false,
        activatedVia: `Promo:${cleanCode}`,
      }).catch(() => {});
    }
  } catch {}

  // Dispatch global event for instant UI update across all components
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('ai_news_user_plan_updated', {
        detail: {
          tier: targetCode.planId,
          planName: targetCode.planName,
          code: cleanCode,
        },
      })
    );
  }

  return {
    success: true,
    message: `Promo Code Applied Successfully! Your ${targetCode.planName} Plan is now active. (${targetCode.planName} प्लान सफलतापूर्वक एक्टिवेट हो गया है)`,
    activatedPlan: targetCode.planId,
    planName: targetCode.planName,
  };
}

// ==========================================
// 3. PLAN USERS TRACKING & MANUAL ASSIGNMENT
// ==========================================
export interface PlanUserRecord {
  userId: string;
  email: string;
  name?: string;
  fullName?: string;
  username?: string;
  role?: 'superadmin' | 'admin' | 'reporter' | 'user';
  mobile?: string;
  mobileNumber?: string;
  accountType?: 'channel' | 'reporter';
  defaultLocation?: string;
  district?: string;
  city?: string;
  state?: string;
  designation?: string;
  channelName?: string;
  channelNameHi?: string;
  channelNameEn?: string;
  channelLogoPngUrl?: string;
  tier: UserPlanTier;
  planName: PlanKeyName;
  activatedAt?: number;
  expiresAt?: number;
  activatedVia?: string;
  isLocked?: boolean;
  isProfileLocked?: boolean;
  websiteUrl?: string;
  channelLogoUrl?: string;
  assignedHeaderUrl?: string;
  assignedFooterUrl?: string;
  assignedSingleFrameUrl?: string;
  assignedSingleFrameAspectRatio?: '4:5' | '1:1' | '9:16';
  assignedCustomActive?: boolean;
  socialIcons?: Record<string, boolean>;
  isBlocked?: boolean;
  blockedAt?: number | null;
  blockedBy?: string | null;
  blockedReason?: string | null;
  unblockedAt?: number | null;
  unblockedBy?: string | null;
  createdAt?: number;
  trialStartedAt?: number;
  trialEndsAt?: number;
  isTrialActive?: boolean;
  isTrialExpired?: boolean;
  daysRemaining?: number;
  hoursRemaining?: number;
  minutesRemaining?: number;
  hasActivePaidPlan?: boolean;
}

export const DEFAULT_GUARANTEED_PLAN_USERS: PlanUserRecord[] = [
  {
    userId: 'usr_627265616b69',
    email: 'breakingnewswala.com@gmail.com',
    name: 'मुख्य संपादक',
    fullName: 'मास्टर एडमिन (Master Admin)',
    username: 'breakingnewswala',
    role: 'superadmin',
    tier: 'ultra',
    planName: 'VIP DESK',
    channelName: 'ब्रेकिंग न्यूज़ वाला',
    channelNameHi: 'ब्रेकिंग न्यूज़ वाला',
    channelNameEn: 'BREAKING NEWS WALA',
    channelLogoUrl: '/assets/breaking_news_wala_logo.png',
    channelLogoPngUrl: '/assets/breaking_news_wala_logo.png',
    mobile: '9669802408',
    mobileNumber: '9669802408',
    district: 'भोपाल',
    websiteUrl: 'breakingnewswala.com',
    isBlocked: false,
    isProfileLocked: true,
    isLocked: true,
    createdAt: 1791792137805,
    trialStartedAt: 1791792137805,
    trialEndsAt: 2107057518060,
    expiresAt: 2107057518060,
    activatedVia: 'Master Admin Preset',
    hasActivePaidPlan: true,
  },
  {
    userId: 'user-1791697518060',
    email: 'admin.ainewsmaker@gmail.com',
    name: 'एडमिन (Admin)',
    fullName: 'एडमिन (Admin)',
    username: 'AI News Maker',
    role: 'admin',
    tier: 'ultra',
    planName: 'VIP DESK',
    channelName: 'एआई न्यूज़ मेकर',
    channelNameHi: 'एआई न्यूज़ मेकर',
    channelNameEn: 'AI News Maker',
    channelLogoUrl: '/assets/ai_news_maker_logo.png',
    channelLogoPngUrl: '/assets/ai_news_maker_logo.png',
    mobile: '9669802408',
    mobileNumber: '9669802408',
    district: 'हेडक्वार्टर सेंट्रल डेस्क',
    websiteUrl: 'ainewsmaker.online',
    isBlocked: false,
    isProfileLocked: true,
    isLocked: true,
    createdAt: 1791697518060,
    trialStartedAt: 1791697518060,
    trialEndsAt: 2107057518060,
    expiresAt: 2107057518060,
    activatedVia: 'Admin Preset',
    hasActivePaidPlan: true,
  },
  {
    userId: 'usr_anmolsandesh_103',
    email: 'digital.anmolsandesh@gmail.com',
    name: 'Anmol Sandesh',
    fullName: 'Anmol Sandesh',
    username: 'anmolsandesh',
    role: 'reporter',
    tier: 'basic',
    planName: 'BASIC',
    channelName: 'Anmol Sandesh',
    mobile: '9826001122',
    mobileNumber: '9826001122',
    isBlocked: false,
    isLocked: false,
  },
];

export const DUMMY_TEST_USER_EMAILS = new Set([
  'testverifier@ainewsmaker.online',
  'test_user@ainewsmaker.online',
  'test_verified_editor@ainewsmaker.online',
  'reporter.test@ainewsmaker.online',
]);

export function isDummyTestUserAccount(emailOrKey?: string): boolean {
  if (!emailOrKey) return false;
  const lower = emailOrKey.toLowerCase().trim();
  if (DUMMY_TEST_USER_EMAILS.has(lower)) return true;
  if (lower.endsWith('@ainewsmaker.online') && (lower.startsWith('test') || lower.startsWith('reporter.test'))) {
    return true;
  }
  return false;
}

export function getPlanUsers(): PlanUserRecord[] {
  if (typeof window === 'undefined') return DEFAULT_GUARANTEED_PLAN_USERS;
  let parsed: PlanUserRecord[] = [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ASSIGNED_USERS);
    if (saved) {
      const data = JSON.parse(saved);
      if (Array.isArray(data)) parsed = data;
    }
  } catch (e) {
    console.warn('Error reading plan users:', e);
  }

  const map = new Map<string, PlanUserRecord>();
  DEFAULT_GUARANTEED_PLAN_USERS.forEach((u) => {
    if (!isDummyTestUserAccount(u.email)) {
      map.set(u.email.toLowerCase().trim(), u);
    }
  });
  parsed.forEach((u) => {
    if (u && u.email) {
      const key = u.email.toLowerCase().trim();
      if (
        isDummyTestUserAccount(key) ||
        isDummyTestUserAccount(u.userId) ||
        key.includes('@test') ||
        key.includes('user_block_') ||
        key.includes('user_to_be_blocked') ||
        String(u.userId || '').includes('usr_block_')
      ) {
        return;
      }
      const existing = map.get(key);
      map.set(key, { ...existing, ...u });
    }
  });

  const merged = Array.from(map.values()).sort((a, b) => {
    const timeA = Number(a.createdAt) || Number(a.trialStartedAt) || 0;
    const timeB = Number(b.createdAt) || Number(b.trialStartedAt) || 0;
    return timeB - timeA;
  });
  return merged;
}

export function recordUserPlanAssignment(record: PlanUserRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getPlanUsers();
    const filtered = existing.filter((u) => u.email !== record.email);
    const updated = [record, ...filtered];
    localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(updated));
    
    // Auto-sync to Google Sheet in real time
    import('./googleSheetsUserSync').then(({ syncUsersToGoogleSheet }) => {
      syncUsersToGoogleSheet(updated).catch(() => {});
    }).catch(() => {});
  } catch (e) {
    console.warn('Error saving plan user:', e);
  }
}

export function assignPlanToUserManually(
  userEmail: string,
  tier: UserPlanTier,
  durationDays: number = 30,
  activatedVia: string = 'Admin Manual Assignment'
): void {
  const planDetail = getPlanDetail(tier);
  const now = Date.now();
  const expiresAt = now + durationDays * 24 * 60 * 60 * 1000;
  recordUserPlanAssignment({
    userId: `user-${Date.now()}`,
    email: userEmail.trim(),
    tier,
    planName: planDetail.planKey,
    activatedAt: now,
    expiresAt,
    activatedVia,
  });

  // Authoritatively persist upgrade to Backend Database (Part 7)
  try {
    const headers = getAdminAuthHeaders();
    fetch(getApiUrl('/api/admin/update-user'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId: userEmail.trim(),
        updates: {
          email: userEmail.trim(),
          tier,
          planName: planDetail.planKey,
          expiresAt,
          activatedAt: now,
          activatedVia,
          isTrialExpired: false,
          hasActivePaidPlan: true,
        },
      }),
    }).catch((err) => console.warn('Could not sync user upgrade to backend:', err));
  } catch {}
}

export function adminUpdateUserRecord(
  email: string,
  updates: Partial<PlanUserRecord> & { isLocked?: boolean; removeSubscription?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    const users = getPlanUsers();
    const cleanEmail = email.toLowerCase().trim();
    const idx = users.findIndex((u) => (u.email && u.email.toLowerCase() === cleanEmail) || (u.userId && u.userId.toLowerCase() === cleanEmail));
    if (idx >= 0) {
      const current = users[idx];
      const isRemoving = Boolean(updates.removeSubscription);
      const newTier = isRemoving ? 'basic' : (updates.tier || current.tier);
      const planDetail = getPlanDetail(newTier);
      const effectivePlanName = isRemoving ? 'BASIC' : (newTier === 'advanced' ? 'ADVANCE' : (newTier === 'ultra' ? 'VIP DESK' : (newTier === 'professional' ? 'PRO' : planDetail.planKey)));
      users[idx] = {
        ...current,
        ...updates,
        tier: newTier,
        planName: effectivePlanName,
        hasActivePaidPlan: isRemoving ? false : (newTier !== 'basic'),
        isTrialExpired: isRemoving ? true : (newTier !== 'basic' ? false : current.isTrialExpired),
        expiresAt: isRemoving ? (Date.now() - 1000) : (updates.expiresAt || current.expiresAt),
      };

      // Also update in-memory DEFAULT_GUARANTEED_PLAN_USERS entry if present
      const defUser = DEFAULT_GUARANTEED_PLAN_USERS.find(u => u.email.toLowerCase().trim() === cleanEmail || u.userId.toLowerCase().trim() === cleanEmail);
      if (defUser) {
        Object.assign(defUser, users[idx]);
      }

      // Authoritatively persist update to Backend Database (Part 7)
      try {
        const headers = getAdminAuthHeaders();
        fetch(getApiUrl('/api/admin/update-user'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            userId: users[idx].userId || cleanEmail,
            updates: {
              ...updates,
              email: users[idx].email || cleanEmail,
              tier: newTier,
              planName: effectivePlanName,
              removeSubscription: isRemoving,
              isTrialExpired: isRemoving ? true : false,
            },
          }),
        }).catch((err) => console.warn('Could not sync user update to backend:', err));
      } catch {}
      if (updates.isLocked !== undefined) {
        users[idx].isProfileLocked = updates.isLocked;
        if (updates.isLocked) {
          localStorage.setItem(`channel_profile_locked_${cleanEmail}`, 'true');
        } else {
          localStorage.removeItem(`channel_profile_locked_${cleanEmail}`);
          let unlocked: string[] = [];
          try {
            const raw = localStorage.getItem('unlocked_channel_profiles');
            if (raw) unlocked = JSON.parse(raw);
          } catch {}
          if (!unlocked.includes(cleanEmail)) {
            unlocked.push(cleanEmail);
            localStorage.setItem('unlocked_channel_profiles', JSON.stringify(unlocked));
          }
        }
      }
      localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(users));
      window.dispatchEvent(new Event('ai_news_plan_users_changed'));
    }
  } catch (e) {
    console.warn('Error in adminUpdateUserRecord:', e);
  }
}

export function assignCustomHeaderFooterToUser(
  userEmail: string,
  data: {
    active: boolean;
    headerUrl?: string;
    footerUrl?: string;
    customHeaderPng?: string;
    customFooterPng?: string;
    singleFrameUrl?: string;
    singleFrameAspectRatio?: '4:5' | '1:1' | '9:16';
    singleFrame4_5Url?: string;
    singleFrame1_1Url?: string;
    singleFrame9_16Url?: string;
  }
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const cleanEmail = userEmail.toLowerCase().trim();
    if (!cleanEmail) return false;
    const headerUrl = data.headerUrl ?? data.customHeaderPng ?? '';
    const footerUrl = data.footerUrl ?? data.customFooterPng ?? '';
    const ratio: '4:5' | '1:1' | '9:16' = data.singleFrameAspectRatio || '4:5';
    const singleFrameUrl = data.singleFrameUrl || '';
    const normalizedPayload: CustomHeaderFooterAssignment = {
      active: data.active,
      headerUrl,
      footerUrl,
      customHeaderPng: headerUrl,
      customFooterPng: footerUrl,
      singleFrameUrl,
      singleFrameAspectRatio: ratio,
      singleFrame4_5Url: data.singleFrame4_5Url ?? (ratio === '4:5' ? singleFrameUrl : undefined),
      singleFrame1_1Url: data.singleFrame1_1Url ?? (ratio === '1:1' ? singleFrameUrl : undefined),
      singleFrame9_16Url: data.singleFrame9_16Url ?? (ratio === '9:16' ? singleFrameUrl : undefined),
    };
    localStorage.setItem(`user_custom_hf_${cleanEmail}`, JSON.stringify(normalizedPayload));

    // Also update local user profile record so user sees it immediately
    try {
      const profKey = `user_profile_${cleanEmail}`;
      const existingProfRaw = localStorage.getItem(profKey);
      const profObj = existingProfRaw ? JSON.parse(existingProfRaw) : {};
      profObj.customHeaderPng = headerUrl;
      profObj.customFooterPng = footerUrl;
      profObj.customSingleFramePng = singleFrameUrl;
      profObj.customSingleFrameAspectRatio = ratio;
      profObj.assignedCustomActive = data.active;
      localStorage.setItem(profKey, JSON.stringify(profObj));
    } catch {}

    // If a single PNG custom frame was assigned, also add/sync it into the user's custom frames library
    if (singleFrameUrl && data.active) {
      import('./customFramesManager').then(({ saveCustomFrame }) => {
        saveCustomFrame({
          userId: cleanEmail,
          name: `असाइन किया गया ${ratio} कस्टम फ्रेम`,
          assetUrl: singleFrameUrl,
          aspectRatio: ratio,
          frameType: ratio === '1:1' ? 'full_1_1' : ratio === '9:16' ? 'full_9_16' : 'full_4_5',
        });
      }).catch(() => {});
    }

    // Update PlanUserRecord and sync to backend
    adminUpdateUserRecord(cleanEmail, {
      assignedHeaderUrl: headerUrl,
      assignedFooterUrl: footerUrl,
      assignedSingleFrameUrl: singleFrameUrl,
      assignedSingleFrameAspectRatio: ratio,
      assignedCustomActive: data.active,
    });

    window.dispatchEvent(new CustomEvent('custom_header_footer_assigned', { detail: { email: cleanEmail, data: normalizedPayload } }));
    return true;
  } catch (e) {
    console.warn('Error in assignCustomHeaderFooterToUser:', e);
    return false;
  }
}

// ==========================================
// 4. USER SUBSCRIPTION RETRIEVAL
// ==========================================
export const TRIAL_DURATION_DAYS = 3;
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;

export function getUserSubscription(targetEmail?: string): UserSubscriptionInfo {
  if (typeof window === 'undefined') {
    const isScripterSupport = (targetEmail || '').toLowerCase().trim() === 'support.scripter@gmail.com';
    return {
      tier: 'ultra',
      planName: isScripterSupport ? 'TRIAL' : 'VIP DESK',
      trialStartedAt: Date.now(),
      trialEndsAt: isScripterSupport ? new Date(2026, 11, 1, 23, 59, 59, 999).getTime() : Date.now() + TRIAL_DURATION_MS,
      isTrialActive: true,
      isTrialExpired: false,
      isPlanExpired: false,
      daysRemaining: TRIAL_DURATION_DAYS,
      isMobileLocked: false,
      isBlocked: false,
    };
  }

  // Resolve current active user email
  const activeEmail = (targetEmail || (() => {
    try {
      const sess = localStorage.getItem('reporter_auth_session');
      if (sess) {
        const u = JSON.parse(sess);
        if (u?.email) return u.email;
      }
    } catch {}
    try {
      const prof = localStorage.getItem('user_channel_profile');
      if (prof) {
        const p = JSON.parse(prof);
        if (p?.email) return p.email;
      }
    } catch {}
    try {
      const savedEmail = localStorage.getItem('reporter_email') || localStorage.getItem('user_email');
      if (savedEmail) return savedEmail;
    } catch {}
    return '';
  })()).toLowerCase().trim();

  const planUsers = getPlanUsers();
  const matchedUser = planUsers.find(u =>
    (activeEmail && u.email && u.email.toLowerCase().trim() === activeEmail) ||
    (activeEmail && u.email && u.email.toLowerCase().replace(/\s+/g, '') === activeEmail.replace(/\s+/g, ''))
  );

  // Check user profile data in localStorage if matchedUser is undefined or has missing dates
  let userProfileData: any = null;
  if (typeof window !== 'undefined' && activeEmail) {
    try {
      const pStr = localStorage.getItem(`user_profile_${activeEmail}`);
      if (pStr) userProfileData = JSON.parse(pStr);
    } catch {}
    if (!userProfileData) {
      try {
        const chanStr = localStorage.getItem('user_channel_profile');
        if (chanStr) {
          const chan = JSON.parse(chanStr);
          if (chan?.email && (chan.email.toLowerCase().trim() === activeEmail || !activeEmail)) {
            userProfileData = chan;
          }
        }
      } catch {}
    }
  }

  const isScripterSupport = activeEmail === 'support.scripter@gmail.com';
  // Target expiry for support.scripter@gmail.com is 1 December 2026 (or later)
  const scripterTargetExpiry = new Date(2026, 11, 1, 23, 59, 59, 999).getTime();

  const isBlocked = Boolean(
    matchedUser?.isBlocked ||
    (activeEmail && localStorage.getItem(`user_blocked_${activeEmail}`) === 'true')
  );

  let storedTier = (matchedUser?.tier || userProfileData?.tier || localStorage.getItem(STORAGE_KEY_TIER) as UserPlanTier) || 'basic';
  const now = Date.now();

  let startTime = parseDateToTimestamp(matchedUser?.trialStartedAt) ||
    parseDateToTimestamp(userProfileData?.trialStartedAt) ||
    (() => {
      const userTrialKey = activeEmail ? `user_trial_start_${activeEmail.toLowerCase().trim()}` : null;
      const userStartStr = userTrialKey ? localStorage.getItem(userTrialKey) : null;
      const parsedUserStart = parseDateToTimestamp(userStartStr);
      if (parsedUserStart && parsedUserStart > 0) {
        return parsedUserStart;
      }
      const profileCreated = parseDateToTimestamp(userProfileData?.createdAt) || parseDateToTimestamp(matchedUser?.createdAt);
      if (profileCreated && profileCreated > 0) {
        if (typeof window !== 'undefined' && userTrialKey) {
          localStorage.setItem(userTrialKey, String(profileCreated));
        }
        return profileCreated;
      }
      const startStr = localStorage.getItem(STORAGE_KEY_TRIAL_START);
      const parsed = parseDateToTimestamp(startStr);
      // Only fall back to global start key if not in past compared to user creation, or no active user
      const computed = (parsed && parsed > 0 && (!activeEmail || parsed > now - 8 * 86400000)) ? parsed : now;
      if (typeof window !== 'undefined') {
        if (userTrialKey) localStorage.setItem(userTrialKey, String(computed));
        localStorage.setItem(STORAGE_KEY_TRIAL_START, String(computed));
      }
      return computed;
    })();

  const promoUsed = localStorage.getItem('ai_news_maker_plan_promo_used') || matchedUser?.activatedViaPromoCode || userProfileData?.activatedViaPromoCode || undefined;
  const isUpgradedPlan =
    (storedTier && storedTier !== 'basic') ||
    (matchedUser?.tier && matchedUser.tier !== 'basic') ||
    Boolean(promoUsed) ||
    Boolean(matchedUser?.hasActivePaidPlan) ||
    Boolean(matchedUser?.planName && matchedUser.planName !== 'BASIC' && matchedUser.planName !== 'TRIAL');

  const planDetail = getPlanDetail(storedTier);
  let expiresAt = (isUpgradedPlan && matchedUser?.expiresAt && parseDateToTimestamp(matchedUser.expiresAt))
    ? parseDateToTimestamp(matchedUser.expiresAt)!
    : (parseDateToTimestamp(matchedUser?.trialEndsAt) ||
       (isUpgradedPlan ? parseDateToTimestamp(userProfileData?.expiresAt) : null) ||
       parseDateToTimestamp(userProfileData?.trialEndsAt) ||
       (() => {
        const userExpiryKey = activeEmail ? `user_trial_ends_${activeEmail.toLowerCase().trim()}` : null;
        const userExpStr = userExpiryKey ? localStorage.getItem(userExpiryKey) : null;
        const parsedUserExp = parseDateToTimestamp(userExpStr);
        if (parsedUserExp && parsedUserExp > 0) {
          if (isScripterSupport && parsedUserExp <= now) {
            if (typeof window !== 'undefined' && userExpiryKey) {
              localStorage.setItem(userExpiryKey, String(scripterTargetExpiry));
            }
            return scripterTargetExpiry;
          }
          return parsedUserExp;
        }
        if (isScripterSupport) {
          if (typeof window !== 'undefined' && userExpiryKey) {
            localStorage.setItem(userExpiryKey, String(scripterTargetExpiry));
          }
          return scripterTargetExpiry;
        }
        const expiresAtStr = localStorage.getItem('ai_news_maker_plan_expires_at');
        const parsed = parseDateToTimestamp(expiresAtStr);
        const isGlobalExpired = parsed ? parsed <= now : true;
        const isTrialOnly = !isUpgradedPlan;
        const maxTrialEnd = startTime + TRIAL_DURATION_MS;
        let computed: number;
        if (parsed && !isGlobalExpired && !isTrialOnly && parsed <= startTime + (planDetail.durationDays || 30) * 24 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000) {
          computed = parsed;
        } else if (parsed && isTrialOnly && parsed <= maxTrialEnd + 60 * 60 * 1000 && parsed >= startTime) {
          computed = parsed;
        } else {
          // Strict 3-day trial duration for non-upgraded trial users (do NOT use 30-day catalog basic duration)
          const days = isTrialOnly ? TRIAL_DURATION_DAYS : (planDetail.durationDays || TRIAL_DURATION_DAYS);
          const targetDate = new Date(startTime + days * 24 * 60 * 60 * 1000);
          if (!isTrialOnly) {
            targetDate.setHours(23, 59, 59, 999);
          }
          computed = targetDate.getTime();
        }
        if (typeof window !== 'undefined') {
          if (userExpiryKey) localStorage.setItem(userExpiryKey, String(computed));
          if (!isGlobalExpired) {
            localStorage.setItem('ai_news_maker_plan_expires_at', String(computed));
          }
        }
        return computed;
      })());

  if (isScripterSupport && (!expiresAt || expiresAt <= now)) {
    expiresAt = scripterTargetExpiry;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('user_trial_ends_support.scripter@gmail.com', String(scripterTargetExpiry));
      } catch {}
    }
  }

  // Priority Rule: Admin Upgrade > Paid Membership > Trial > Expired
  if (isUpgradedPlan) {
    if (!expiresAt || expiresAt <= now) {
      expiresAt = now + 365 * 24 * 60 * 60 * 1000;
    }
    const msRemaining = Math.max(0, expiresAt - now);
    const daysRemaining = Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000)));
    const hoursRemaining = Math.floor((msRemaining % (24 * 3600 * 1000)) / (3600 * 1000));
    const minutesRemaining = Math.floor((msRemaining % (3600 * 1000)) / (60 * 1000));

    const effectiveTier: UserPlanTier = (matchedUser?.tier && matchedUser.tier !== 'basic') ? matchedUser.tier : (storedTier !== 'basic' ? storedTier : 'pro');
    const effectivePlanName: PlanKeyName = effectiveTier === 'ultra'
      ? 'VIP DESK'
      : (PLAN_KEY_MAP[effectiveTier] || matchedUser?.planName || 'PRO');

    // Clean up any residual test phone numbers that might leak globally
    if (typeof window !== 'undefined') {
      const legacy = localStorage.getItem(STORAGE_KEY_PRIMARY_MOBILE);
      if (legacy === '9876543211' || legacy === '9876543210') {
        localStorage.removeItem(STORAGE_KEY_PRIMARY_MOBILE);
      }
    }
    const userScopedMobile = activeEmail ? localStorage.getItem(`user_primary_mobile_${activeEmail.toLowerCase().trim()}`) : null;
    const primaryMobile = matchedUser?.mobile || userScopedMobile || '';
    const isMobileLocked = Boolean(primaryMobile.trim());

    return {
      tier: effectiveTier,
      planName: effectivePlanName,
      trialStartedAt: startTime,
      trialEndsAt: expiresAt,
      isTrialActive: false,
      isTrialExpired: false,
      isPlanExpired: false,
      daysRemaining,
      hoursRemaining,
      minutesRemaining,
      hasActivePaidPlan: true,
      isBlocked,
      blockedAt: matchedUser?.blockedAt,
      blockedBy: matchedUser?.blockedBy,
      blockedReason: (matchedUser as any)?.blockedReason || (activeEmail ? localStorage.getItem(`user_blocked_reason_${activeEmail}`) : null) || 'व्यवस्थापक नीति उल्लंघन अथवा अनधिकृत गतिविधि के कारण आपका खाता ब्लॉक किया गया है।',
      primaryMobile: primaryMobile.trim() || undefined,
      isMobileLocked,
      expiresAt,
      activatedViaPromoCode: promoUsed,
    };
  }

  const maxAllowedTrialEnd = startTime + TRIAL_DURATION_MS;
  const effectiveTrialEnd = expiresAt > maxAllowedTrialEnd ? maxAllowedTrialEnd : expiresAt;
  const msRemaining = Math.max(0, effectiveTrialEnd - now);
  const explicitlyExpired = Boolean(
    matchedUser?.isTrialExpired === true ||
    userProfileData?.isTrialExpired === true ||
    (activeEmail && localStorage.getItem(`user_trial_expired_${activeEmail}`) === 'true')
  );
  const isExpired = explicitlyExpired || msRemaining <= 0;
  const daysRemaining = isExpired ? 0 : Math.min(TRIAL_DURATION_DAYS, Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000))));
  const hoursRemaining = isExpired ? 0 : Math.floor((msRemaining % (24 * 3600 * 1000)) / (3600 * 1000));
  const minutesRemaining = isExpired ? 0 : Math.floor((msRemaining % (3600 * 1000)) / (60 * 1000));

  const hasPaidPlan = false;
  const isTrialActive = !isExpired;

  // Trial users enjoy full VIP DESK capabilities during the 3-day trial period, while label is strictly TRIAL
  const effectiveTier: UserPlanTier = isTrialActive ? 'ultra' : 'basic';
  const effectivePlanName: PlanKeyName = isTrialActive ? 'TRIAL' : 'BASIC';

  const userScopedMobile = activeEmail ? localStorage.getItem(`user_primary_mobile_${activeEmail.toLowerCase().trim()}`) : null;
  const primaryMobile = matchedUser?.mobile || userScopedMobile || '';
  const isMobileLocked = Boolean(primaryMobile.trim());

  return {
    tier: effectiveTier,
    planName: effectivePlanName,
    trialStartedAt: startTime,
    trialEndsAt: effectiveTrialEnd,
    isTrialActive,
    isProTrial: false,
    isTrialExpired: isExpired,
    isPlanExpired: isExpired,
    daysRemaining,
    hoursRemaining,
    minutesRemaining,
    hasActivePaidPlan: false,
    isBlocked,
    blockedAt: matchedUser?.blockedAt,
    blockedBy: matchedUser?.blockedBy,
    blockedReason: (matchedUser as any)?.blockedReason || (activeEmail ? localStorage.getItem(`user_blocked_reason_${activeEmail}`) : null) || 'व्यवस्थापक नीति उल्लंघन अथवा अनधिकृत गतिविधि के कारण आपका खाता ब्लॉक किया गया है।',
    primaryMobile: primaryMobile.trim() || undefined,
    isMobileLocked,
    expiresAt: effectiveTrialEnd,
    activatedViaPromoCode: promoUsed,
  };
}

export function setUserPlanTier(newTier: UserPlanTier, durationDays?: number): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_TIER, newTier);
    const plan = getPlanDetail(newTier);
    const days = durationDays || plan.durationDays || (newTier === 'ultra' ? 365 : newTier === 'professional' ? 90 : newTier === 'advanced' ? 30 : TRIAL_DURATION_DAYS);
    const expiresAt = Date.now() + days * 24 * 60 * 60 * 1000;
    localStorage.setItem('ai_news_maker_plan_expires_at', expiresAt.toString());

    // Sync to backend if active user exists
    const activeEmail = (
      localStorage.getItem('ai_news_active_user_email') ||
      localStorage.getItem('user_email') ||
      ''
    ).toLowerCase().trim();

    if (activeEmail) {
      const planName = newTier === 'ultra' ? 'VIP DESK' : (PLAN_KEY_MAP[newTier] || 'BASIC');
      adminUpdateCloudUser(activeEmail, {
        tier: newTier,
        planName,
        expiresAt,
        trialEndsAt: expiresAt,
      }).catch(() => {});
    }

    window.dispatchEvent(new CustomEvent('ai_news_user_plan_updated', { detail: { tier: newTier, expiresAt } }));
  }
}


// ==========================================
// 5. MODES SYSTEM (SEPARATED ARCHITECTURE)
// Mode != Plan != Promo Code
// MODES:
// - USER MODE (Normal user experience)
// - ADMIN MODE (Complete admin control panel)
// - TEST MODE (Admin only - preview experience of BASIC, ADVANCE, PRO, VIP DESK)
// ==========================================
export type AdminSystemMode = 'admin' | 'test';

export function getAdminSystemMode(): AdminSystemMode {
  if (typeof window === 'undefined') return 'admin';
  const mode = localStorage.getItem(STORAGE_KEY_ADMIN_VIEW_MODE);
  return mode === 'test' ? 'test' : 'admin';
}

export function setAdminSystemMode(mode: AdminSystemMode): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_ADMIN_VIEW_MODE, mode);
    window.dispatchEvent(new CustomEvent('ai_news_admin_view_mode_changed', { detail: mode }));
  }
}

// Backward compatibility aliases
export function getAdminViewAsMode(): 'admin' | 'user' {
  return getAdminSystemMode() === 'test' ? 'user' : 'admin';
}

export function setAdminViewAsMode(mode: 'admin' | 'user'): void {
  setAdminSystemMode(mode === 'user' ? 'test' : 'admin');
}

export function getAdminTestMode(): boolean {
  return getAdminSystemMode() === 'test';
}

export function setAdminTestMode(enabled: boolean): void {
  setAdminSystemMode(enabled ? 'test' : 'admin');
}

// Test Plan Selector (which plan Admin wants to preview in Test Mode)
export function getAdminTestPlanTier(): UserPlanTier {
  if (typeof window === 'undefined') return 'basic';
  const tier = (localStorage.getItem(STORAGE_KEY_ADMIN_TEST_PLAN) as UserPlanTier) || 'basic';
  return ['basic', 'advanced', 'professional', 'ultra'].includes(tier) ? tier : 'basic';
}

export function setAdminTestPlanTier(tier: UserPlanTier): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_ADMIN_TEST_PLAN, tier);
    window.dispatchEvent(new CustomEvent('ai_news_admin_test_plan_changed', { detail: tier }));
  }
}

/**
 * Returns the effective tier that governs feature permissions and UI behavior:
 * - If Admin is in TEST MODE: returns the selected test plan (BASIC, ADVANCE, PRO, VIP DESK).
 * - Otherwise: returns the user's actual subscription tier.
 */
export function getEffectiveUserTier(currentUser?: any): UserPlanTier {
  const isAdmin = isUserAdmin(currentUser);
  if (isAdmin && getAdminSystemMode() === 'test') {
    return getAdminTestPlanTier();
  }
  return getUserSubscription().tier;
}

export function isUserAdmin(user: any): boolean {
  if (!user) return false;
  let email = '';
  if (typeof user === 'string') {
    email = user.replace(/\s+/g, '').toLowerCase().trim();
  } else {
    email = (user.email || user.username || '').replace(/\s+/g, '').toLowerCase().trim();
  }
  if (UNAUTHORIZED_ADMIN_EMAILS.includes(email)) return false;
  if (email === MASTER_ADMIN_EMAIL || email === REGULAR_ADMIN_EMAIL) return true;
  if (typeof user === 'object' && user !== null) {
    const role = (user.role || user.userRole || '').toString().toLowerCase().trim();
    if (role === 'admin' || role === 'superadmin' || user.isAdmin === true) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true only if the user is an authenticated Admin AND currently in ADMIN MODE.
 * If in TEST MODE, this returns false so the admin experiences the exact constraints of the tested plan.
 */
export function isEffectiveAdmin(user: any): boolean {
  if (!isUserAdmin(user)) return false;
  return getAdminSystemMode() === 'admin';
}

// Watermark check: Watermarks are permanently eliminated across all tiers (Master Branding enforced instead)
export function shouldShowAppWatermark(_currentUser?: any): boolean {
  return false;
}

export const TIER_LEVELS: Record<UserPlanTier, number> = {
  basic: 1,
  advanced: 2,
  professional: 3,
  ultra: 4,
};

export function isTierSufficient(userTier: UserPlanTier, requiredTier?: UserPlanTier): boolean {
  if (!requiredTier || requiredTier === 'basic') return true;
  const userLevel = TIER_LEVELS[userTier] || 1;
  const reqLevel = TIER_LEVELS[requiredTier] || 1;
  return userLevel >= reqLevel;
}

export function canAccessTemplateManager(currentUser?: any): boolean {
  if (isUserAdmin(currentUser)) return true;
  const sub = getUserSubscription();
  return isTierSufficient(sub.tier, 'professional');
}

// Lock Primary Mobile Number (Permanent, non-editable)
export function savePrimaryMobileNumber(phone: string, email?: string): boolean {
  if (typeof window === 'undefined') return false;
  const clean = phone.trim().replace(/[^0-9]/g, '');
  if (clean.length >= 10) {
    if (email && email.trim()) {
      localStorage.setItem(`user_primary_mobile_${email.toLowerCase().trim()}`, clean);
    }
    localStorage.setItem(STORAGE_KEY_PRIMARY_MOBILE, clean);
    return true;
  }
  return false;
}

// Activate 3-Day Free Trial (Strict One-Time Rule: NEVER restarts or overwrites an existing user's trial timeline)
export function activateFreeTrial(targetEmail?: string): UserSubscriptionInfo {
  if (typeof window !== 'undefined') {
    const cleanEmail = (targetEmail || '').toLowerCase().trim();
    const userTrialStartKey = cleanEmail ? `user_trial_start_${cleanEmail}` : null;
    const userTrialEndsKey = cleanEmail ? `user_trial_ends_${cleanEmail}` : null;
    const userExpiredKey = cleanEmail ? `user_trial_expired_${cleanEmail}` : null;

    const existingUserStart = userTrialStartKey ? localStorage.getItem(userTrialStartKey) : null;
    const existingUserEnds = userTrialEndsKey ? localStorage.getItem(userTrialEndsKey) : null;
    const isAlreadyExpired = userExpiredKey ? localStorage.getItem(userExpiredKey) === 'true' : false;
    const matched = cleanEmail ? getPlanUsers().find(u => u.email && u.email.toLowerCase().trim() === cleanEmail) : null;

    if (
      isAlreadyExpired ||
      matched?.isTrialExpired ||
      matched?.trialStartedAt ||
      matched?.createdAt ||
      (existingUserStart && Number(existingUserStart) > 0) ||
      (existingUserEnds && Number(existingUserEnds) > 0)
    ) {
      return getUserSubscription(cleanEmail || undefined);
    }

    const existingStart = localStorage.getItem(STORAGE_KEY_TRIAL_START);
    const existingExpiry = localStorage.getItem('ai_news_maker_plan_expires_at');
    if (!existingStart || !existingExpiry) {
      const now = Date.now();
      const expiry = now + TRIAL_DURATION_MS;
      localStorage.setItem(STORAGE_KEY_TIER, 'ultra');
      localStorage.setItem('ai_news_maker_is_trial', 'true');
      localStorage.setItem(STORAGE_KEY_TRIAL_START, now.toString());
      localStorage.setItem('ai_news_maker_plan_expires_at', expiry.toString());
      if (userTrialStartKey) localStorage.setItem(userTrialStartKey, now.toString());
      if (userTrialEndsKey) localStorage.setItem(userTrialEndsKey, expiry.toString());
    }
  }
  return getUserSubscription(targetEmail);
}

export interface CustomHeaderFooterAssignment {
  active: boolean;
  headerUrl?: string;
  footerUrl?: string;
  customHeaderPng?: string;
  customFooterPng?: string;
  singleFrameUrl?: string;
  singleFrameAspectRatio?: '4:5' | '1:1' | '9:16';
  singleFrame4_5Url?: string;
  singleFrame1_1Url?: string;
  singleFrame9_16Url?: string;
}

export interface UserFeatureEntitlementSummary {
  userName: string;
  userEmail: string;
  accountType: 'Channel' | 'Reporter' | 'Admin' | 'Master Admin';
  tier: UserPlanTier;
  planName: PlanKeyName;
  activeFeatures: string[];
  specialPermissions: string[];
  restrictedFeatures: string[];
  footerEntitlement: string;
  videoAccess: string;
  studioAccess: string;
  customFooterAccess: boolean;
}

export function getUserFeatureEntitlements(user: any): UserFeatureEntitlementSummary {
  const email = (typeof user === 'string' ? user : user?.email || '').toLowerCase().trim();
  const isMaster = isUserMasterAdmin(email);
  const isAdmin = isUserAdmin(typeof user === 'object' && user ? user : { email });
  const matchedUser = email ? getPlanUsers().find((u) => (u.email || '').toLowerCase().trim() === email) : null;
  const sub = email ? getUserSubscription(email) : null;
  const tier: UserPlanTier = (user?.tier || matchedUser?.tier || sub?.tier || 'basic').toLowerCase() as UserPlanTier;
  const planName = PLAN_KEY_MAP[tier] || 'BASIC';

  const userName = isMaster
    ? 'मुख्य संपादक'
    : (user?.name || user?.fullName || user?.username || matchedUser?.name || matchedUser?.fullName || email.split('@')[0] || 'यूज़र');

  const accountType: 'Channel' | 'Reporter' | 'Admin' | 'Master Admin' = isMaster
    ? 'Master Admin'
    : isAdmin
    ? 'Admin'
    : (user?.channelName || matchedUser?.channelName)
    ? 'Channel'
    : 'Reporter';

  const isProOrVip = isMaster || isAdmin || tier === 'professional' || tier === 'ultra';
  const isVip = isMaster || isAdmin || tier === 'ultra';
  const isAdvOrHigher = isProOrVip || tier === 'advanced';

  const activeFeatures: string[] = [
    'फोटो न्यूज़ स्टूडियो',
    'सामान्य फुटर ब्रांडिंग',
    '1 फोटो लेआउट',
  ];
  if (tier === 'basic' && !isAdmin && !isMaster) {
    activeFeatures.push('केवल Hind फ़ॉन्ट');
  }
  if (isAdvOrHigher) {
    activeFeatures.push('2-फोटो लेआउट', '5 प्रमुख देवनागरी फ़ॉन्ट्स', 'AI टूल्स');
  }
  if (isProOrVip) {
    activeFeatures.push('वीडियो क्विक मोड', 'वीडियो स्टूडियो मोड', 'सभी फ़ॉन्ट कलेक्शन', 'सभी मल्टी-ग्रिड फोटो लेआउट्स');
  }
  if (isVip) {
    activeFeatures.push('4K एक्सपोर्ट रेजोल्यूशन', 'कस्टम फ़ॉन्ट अपलोड (.ttf/.woff2)');
  }

  const specialPermissions: string[] = [];
  if (isProOrVip) {
    specialPermissions.push('कस्टम फुटर लाइब्रेरी', 'प्रो वीडियो फ्रेम', 'मास्टर ब्रांडिंग नियंत्रण');
  }
  if (isVip) {
    specialPermissions.push('VIP DESK विशेष प्रीमियम फ्रेम्स', '24x7 वीआईपी सपोर्ट');
  }
  if (user?.assignedCustomActive || user?.customFooterUrl || user?.customFooterAssigned) {
    specialPermissions.push('कस्टम असाइन्ड हेडर/फुटर');
  }

  const restrictedFeatures: string[] = [];
  if (tier === 'basic' && !isAdmin && !isMaster) {
    restrictedFeatures.push('कस्टम फुटर लाइब्रेरी', 'वीडियो स्टूडियो', 'मल्टी-फोटो ग्रिड', 'प्रीमियम फ़ॉन्ट्स');
  } else if (tier === 'advanced' && !isAdmin && !isMaster) {
    restrictedFeatures.push('कस्टम फुटर लाइब्रेरी', 'वीडियो स्टूडियो', 'कस्टम फ़ॉन्ट अपलोड');
  } else if (tier === 'professional' && !isAdmin && !isMaster) {
    restrictedFeatures.push('4K एक्सपोर्ट', 'कस्टम फ़ॉन्ट अपलोड');
  }

  return {
    userName,
    userEmail: email,
    accountType,
    tier,
    planName,
    activeFeatures,
    specialPermissions,
    restrictedFeatures,
    footerEntitlement: isProOrVip ? 'स्टैंडर्ड ब्रांडिंग + कस्टम फुटर लाइब्रेरी' : 'केवल सामान्य फुटर ब्रांडिंग (डिफ़ॉल्ट)',
    videoAccess: isProOrVip ? 'क्विक वीडियो मोड + स्टूडियो मोड (अनलिमिटेड)' : 'अनुपलब्ध (प्रो/वीआईपी आवश्यक)',
    studioAccess: 'पूर्ण फोटो न्यूज़ स्टूडियो',
    customFooterAccess: isProOrVip,
  };
}

export function getAdminSelectedUserEmail(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('ai_news_admin_selected_user_email') || '';
}

export function setAdminSelectedUserEmail(email: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('ai_news_admin_selected_user_email', email);
  window.dispatchEvent(new CustomEvent('admin_selected_user_changed', { detail: { email } }));
}

export function getAssignedCustomHeaderFooter(userEmail?: string): CustomHeaderFooterAssignment | null {
  if (typeof window === 'undefined') return null;
  try {
    const email = userEmail || (() => {
      try {
        const saved = localStorage.getItem('reporter_auth_session');
        if (saved) {
          const user = JSON.parse(saved);
          return user?.email || '';
        }
      } catch {}
      return '';
    })();

    if (email) {
      const cleanEmail = email.toLowerCase().trim();
      const saved = localStorage.getItem(`user_custom_hf_${cleanEmail}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
      const matchedUser = getPlanUsers().find((u) => (u.email || '').toLowerCase().trim() === cleanEmail);
      if (matchedUser && (matchedUser.assignedHeaderUrl || matchedUser.assignedFooterUrl || matchedUser.assignedSingleFrameUrl)) {
        return {
          active: matchedUser.assignedCustomActive !== false,
          headerUrl: matchedUser.assignedHeaderUrl || '',
          footerUrl: matchedUser.assignedFooterUrl || '',
          customHeaderPng: matchedUser.assignedHeaderUrl || '',
          customFooterPng: matchedUser.assignedFooterUrl || '',
          singleFrameUrl: matchedUser.assignedSingleFrameUrl || '',
          singleFrameAspectRatio: matchedUser.assignedSingleFrameAspectRatio || '4:5',
        };
      }
    }

    const globalSaved = localStorage.getItem('global_custom_header_footer');
    if (globalSaved) {
      const parsedGlobal = JSON.parse(globalSaved);
      if (parsedGlobal && typeof parsedGlobal === 'object') {
        return parsedGlobal;
      }
    }
  } catch {}
  return null;
}

// Channel Profile Lock Check
export function isChannelProfileLocked(user?: any): boolean {
  if (typeof window === 'undefined') return false;
  if (!user) return false;
  if (isEffectiveAdmin(user)) return false;
  try {
    const userEmail = (user.email || '').toLowerCase().trim();
    if (!userEmail) return false;

    // Check if user is in unlocked list
    const unlockedListRaw = localStorage.getItem('unlocked_channel_profiles');
    if (unlockedListRaw) {
      const unlockedList = JSON.parse(unlockedListRaw);
      if (Array.isArray(unlockedList) && unlockedList.includes(userEmail)) {
        return false;
      }
    }

    const explicitLock = localStorage.getItem(`channel_profile_locked_${userEmail}`);
    if (explicitLock === 'false') return false;
    if (explicitLock === 'true' && user?.isProfileComplete) return true;

    // Never lock if profile is incomplete or has default/placeholder channel names
    if (!user?.channelNameHi || user.channelNameHi === 'सेटअप अधूरा (Incomplete)' || user.channelNameHi === 'एआई न्यूज़ मेकर') {
      return false;
    }

    if (user?.isProfileLocked && user?.isProfileComplete) return true;

    const savedProfile = localStorage.getItem(`user_profile_${userEmail}`) || localStorage.getItem('user_channel_profile');
    if (savedProfile) {
      const profile = JSON.parse(savedProfile);
      if (profile && profile.isProfileComplete && profile.channelLogoUrl && profile.channelNameHi && profile.channelNameHi !== 'सेटअप अधूरा (Incomplete)' && profile.channelNameHi !== 'एआई न्यूज़ मेकर') {
        return true;
      }
    }
  } catch {}
  return false;
}

// Account Uniqueness Validation
export interface AccountUniquenessInput {
  username?: string;
  websiteUrl?: string;
  channelName?: string;
  currentEmail?: string;
}

export function checkAccountUniqueness(input: {
  channelName?: string;
  username?: string;
  websiteUrl?: string;
  currentEmail?: string;
  mobileNumber?: string;
}): { valid: boolean; error?: string } {
  let cleanEmail = (input.currentEmail || '').trim().toLowerCase();
  if (!cleanEmail && typeof window !== 'undefined') {
    try {
      const sess = localStorage.getItem('reporter_auth_session') || localStorage.getItem('ai_news_user');
      if (sess) {
        const u = JSON.parse(sess);
        cleanEmail = (u.email || '').trim().toLowerCase();
      }
    } catch {}
  }

  const cleanChannel = (input.channelName || '').trim().toLowerCase();
  const cleanUsername = (input.username || '').trim().toLowerCase().replace(/^@/, '');
  const cleanMobile = (input.mobileNumber || '').replace(/[^0-9]/g, '').slice(-10);

  const isPrivileged =
    cleanEmail === 'admin.ainewsmaker@gmail.com' ||
    cleanEmail === 'admin@breakingnewswala.com' ||
    cleanEmail === 'breakingnewswala.com@gmail.com' ||
    cleanEmail.includes('admin') ||
    cleanEmail.includes('superadmin') ||
    cleanEmail.includes('breakingnews');

  const reservedNames = ['admin', 'official', 'breakingnewswala', 'ainewsmaker', 'superadmin'];
  if (!isPrivileged && (reservedNames.includes(cleanChannel) || reservedNames.includes(cleanUsername))) {
    return { valid: false, error: 'यह नाम सिस्टम द्वारा आरक्षित है।' };
  }

  try {
    const users = getPlanUsers();
    for (const u of users) {
      const uEmail = (u.email || '').toLowerCase().trim();
      const isSameUser = (cleanEmail && uEmail && (uEmail === cleanEmail || cleanEmail.replace(/\s+/g, '') === uEmail.replace(/\s+/g, ''))) ||
        (isPrivileged && (uEmail.includes('admin') || uEmail.includes('breakingnews') || u.userId === 'usr_627265616b69' || u.id === 'usr_627265616b69'));
      if (isSameUser) {
        continue;
      }
      if (cleanUsername && u.username && u.username.toLowerCase().replace(/^@/, '') === cleanUsername) {
        return { valid: false, error: 'यह यूज़रनेम किसी अन्य सदस्य द्वारा पहले से पंजीकृत है।' };
      }
      if (cleanChannel && u.channelName && u.channelName.toLowerCase() === cleanChannel) {
        return { valid: false, error: 'यह चैनल नाम किसी अन्य सदस्य द्वारा पहले से पंजीकृत है।' };
      }
      if (cleanMobile && cleanMobile.length === 10 && u.mobile) {
        const um = u.mobile.replace(/[^0-9]/g, '').slice(-10);
        if (um === cleanMobile) {
          return { valid: false, error: 'यह मोबाइल नंबर किसी अन्य सदस्य द्वारा पहले से पंजीकृत है।' };
        }
      }
    }
  } catch {}

  return { valid: true };
}

// Register or Update User
export function registerOrUpdateUser(userData: {
  name: string;
  fullName?: string;
  email: string;
  channelName?: string;
  channelNameHi?: string;
  channelNameEn?: string;
  channelLogoUrl?: string;
  channelLogoPngUrl?: string;
  channelLogoGifUrl?: string;
  channelLogoType?: 'png' | 'gif';
  mobile?: string;
  mobileNumber?: string;
  accountType?: 'channel' | 'reporter';
  defaultLocation?: string;
  websiteUrl?: string;
  district?: string;
  state?: string;
  socialIcons?: any;
  isLocked?: boolean;
  username?: string;
  tier?: UserPlanTier;
  planName?: PlanKeyName | string;
  role?: 'superadmin' | 'admin' | 'reporter' | 'user' | string;
  userId?: string;
  uid?: string;
  profileIncomplete?: boolean;
  isProfileComplete?: boolean;
  createdAt?: number;
  trialStartedAt?: number;
  trialEndsAt?: number;
  expiresAt?: number;
  activatedAt?: number;
  activatedVia?: string;
  isTrialExpired?: boolean;
  hasActivePaidPlan?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const users = getPlanUsers();
    const cleanEmail = userData.email.toLowerCase().trim();
    const isSuper = isUserSuperAdmin(cleanEmail);
    const assignedRole = (isSuper ? 'superadmin' : (userData.role || 'user')) as any;
    const idx = users.findIndex((u) => u.email.toLowerCase() === cleanEmail);
    const effectiveName = userData.fullName || userData.name;
    const effectiveMobile = userData.mobile || userData.mobileNumber || '';
    const effectiveChannelName = userData.channelName || userData.channelNameHi || '';

    let updatedRecord: PlanUserRecord;
    const rawUser = userData.username ? userData.username.replace(/^@+/, '').trim() : '';
    const cleanUsername = rawUser
      ? rawUser
      : (effectiveName ? effectiveName.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20) : `user_${Date.now().toString().slice(-4)}`);

    const storedStartRaw = localStorage.getItem(`user_trial_start_${cleanEmail}`);
    const storedEndsRaw = localStorage.getItem(`user_trial_ends_${cleanEmail}`);
    const storedStart = storedStartRaw ? Number(storedStartRaw) : 0;
    const storedEnds = storedEndsRaw ? Number(storedEndsRaw) : 0;

    if (idx >= 0) {
      const existing = users[idx];
      const preservedTrialStart =
        existing.trialStartedAt ||
        userData.trialStartedAt ||
        existing.createdAt ||
        userData.createdAt ||
        (storedStart > 0 ? storedStart : undefined);
      const maxTrialEnds = preservedTrialStart ? preservedTrialStart + TRIAL_DURATION_MS : undefined;
      const rawEnds =
        existing.trialEndsAt ||
        userData.trialEndsAt ||
        (storedEnds > 0 ? storedEnds : undefined) ||
        maxTrialEnds;
      const preservedTrialEnds = (rawEnds && maxTrialEnds) ? Math.min(rawEnds, maxTrialEnds) : rawEnds;
      const effectiveTier = isSuper
        ? 'ultra'
        : ((existing.tier && existing.tier !== 'basic') ? existing.tier : (userData.tier || existing.tier || 'basic'));
      const isPaid = Boolean(
        isSuper ||
        effectiveTier !== 'basic' ||
        existing.hasActivePaidPlan ||
        userData.hasActivePaidPlan
      );
      const isExpiredTrial = !isPaid && Boolean(
        existing.isTrialExpired ||
        userData.isTrialExpired ||
        (preservedTrialEnds && Date.now() >= preservedTrialEnds)
      );

      updatedRecord = {
        ...existing,
        email: cleanEmail,
        name: effectiveName || existing.name,
        username: rawUser || existing.username || cleanUsername,
        role: existing.role || assignedRole,
        tier: effectiveTier,
        planName: isSuper ? 'VIP DESK' : ((userData.planName as PlanKeyName) || existing.planName || 'BASIC'),
        channelName: effectiveChannelName || existing.channelName,
        channelLogoUrl: userData.channelLogoUrl !== undefined ? userData.channelLogoUrl : existing.channelLogoUrl,
        mobile: effectiveMobile || existing.mobile,
        accountType: userData.accountType || existing.accountType,
        defaultLocation: userData.defaultLocation || existing.defaultLocation,
        district: userData.district || existing.district,
        isProfileLocked: userData.isLocked !== undefined ? userData.isLocked : existing.isProfileLocked,
        createdAt: existing.createdAt || userData.createdAt || preservedTrialStart,
        trialStartedAt: preservedTrialStart,
        trialEndsAt: preservedTrialEnds,
        isTrialExpired: isExpiredTrial,
        hasActivePaidPlan: isPaid,
        expiresAt: isPaid ? (userData.expiresAt || existing.expiresAt) : preservedTrialEnds,
      };
      users[idx] = updatedRecord;
    } else {
      const now = Date.now();
      const initialTrialStart =
        userData.trialStartedAt ||
        userData.createdAt ||
        (storedStart > 0 ? storedStart : now);
      const maxInitialEnds = initialTrialStart + TRIAL_DURATION_MS;
      const rawInitialEnds =
        userData.trialEndsAt ||
        (storedEnds > 0 ? storedEnds : maxInitialEnds);
      const initialTrialEnds = Math.min(rawInitialEnds, maxInitialEnds);
      const effectiveTier = isSuper ? 'ultra' : (userData.tier || 'basic');
      const isPaid = Boolean(isSuper || effectiveTier !== 'basic' || userData.hasActivePaidPlan);
      const isExpiredTrial = !isPaid && Boolean(userData.isTrialExpired || now >= initialTrialEnds);

      updatedRecord = {
        userId: userData.userId || userData.uid || `user-${now}`,
        email: cleanEmail,
        name: effectiveName,
        username: cleanUsername,
        role: assignedRole,
        tier: effectiveTier,
        planName: isSuper ? 'VIP DESK' : ((userData.planName as PlanKeyName) || 'BASIC'),
        channelName: effectiveChannelName,
        channelLogoUrl: userData.channelLogoUrl || '',
        mobile: effectiveMobile,
        accountType: userData.accountType || 'channel',
        defaultLocation: userData.defaultLocation || (userData.district ? `${userData.district}${userData.state ? `, ${userData.state}` : ''}` : ''),
        district: userData.district || '',
        isProfileLocked: userData.isLocked !== undefined ? userData.isLocked : true,
        createdAt: userData.createdAt || initialTrialStart,
        trialStartedAt: initialTrialStart,
        trialEndsAt: initialTrialEnds,
        isTrialExpired: isExpiredTrial,
        hasActivePaidPlan: isPaid,
        activatedAt: userData.activatedAt || initialTrialStart,
        expiresAt: isSuper
          ? now + 3650 * 24 * 60 * 60 * 1000
          : (isPaid ? (userData.expiresAt || now + 30 * 24 * 60 * 60 * 1000) : initialTrialEnds),
        activatedVia: isSuper ? 'Super Admin Preset' : (userData.activatedVia || 'Profile Registration'),
      };
      users.push(updatedRecord);
    }
    localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(users));
    window.dispatchEvent(new Event('ai_news_plan_users_changed'));

    // Full Payload for Authoritative Backend Sync
    const syncPayload = {
      ...updatedRecord,
      fullName: effectiveName,
      username: updatedRecord.username,
      channelNameHi: effectiveChannelName,
      channelNameEn: userData.channelNameEn || '',
      channelLogoPngUrl: userData.channelLogoPngUrl || (userData.channelLogoType !== 'gif' ? userData.channelLogoUrl : ''),
      channelLogoGifUrl: userData.channelLogoGifUrl || (userData.channelLogoType === 'gif' ? userData.channelLogoUrl : ''),
      channelLogoType: userData.channelLogoType || 'png',
      websiteUrl: userData.websiteUrl || '',
      accountType: updatedRecord.accountType || 'channel',
      defaultLocation: updatedRecord.defaultLocation || '',
      district: userData.district || '',
      state: userData.state || '',
      socialIcons: userData.socialIcons,
    };

    fetch(getApiUrl('/api/users/sync'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(syncPayload),
    }).then(async (res) => {
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.users) && json.users.length > 0) {
          const current = getPlanUsers();
          const map = new Map<string, PlanUserRecord>();
          DEFAULT_GUARANTEED_PLAN_USERS.forEach((u) => map.set(u.email.toLowerCase().trim(), u));
          current.forEach((u) => map.set(u.email.toLowerCase().trim(), u));
          json.users.forEach((u: PlanUserRecord) => {
            if (u && u.email) {
              const key = u.email.toLowerCase().trim();
              map.set(key, { ...map.get(key), ...u });
            }
          });
          const merged = Array.from(map.values()).sort((a, b) => {
            const timeA = Number(a.createdAt) || Number(a.trialStartedAt) || 0;
            const timeB = Number(b.createdAt) || Number(b.trialStartedAt) || 0;
            return timeB - timeA;
          });
          localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(merged));
          window.dispatchEvent(new Event('ai_news_plan_users_changed'));
        }
      }
    }).catch(() => {});

    // Only authorized admins call admin registration endpoint; normal users sync via /api/user-profile
    if (isSuper || cleanEmail === 'admin.ainewsmaker@gmail.com') {
      fetch(getApiUrl('/api/admin/register-user'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRecord),
      }).catch(() => {});
    }

    // Sync profile document as well
    fetch(getApiUrl('/api/user-profile'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(syncPayload),
    }).catch(() => {});

    import('./googleSheetsUserSync').then(({ syncUsersToGoogleSheet }) => {
      syncUsersToGoogleSheet(users).catch(() => {});
    }).catch(() => {});
  } catch (e) {
    console.warn('Error in registerOrUpdateUser:', e);
  }
}

// Logo Change Requests Management
export interface LogoChangeRequest {
  id: string;
  userEmail: string;
  userName?: string;
  username?: string;
  channelName: string;
  currentLogoUrl?: string;
  newLogoUrl?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  requestType?: 'logo' | 'gif';
  adminNotes?: string;
  cropConfig?: any;
}

export function getLogoChangeRequests(): LogoChangeRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem('logo_change_requests');
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

export async function fetchLogoChangeRequests(userEmail?: string): Promise<LogoChangeRequest[]> {
  try {
    const url = userEmail
      ? getApiUrl(`/api/logo-change-requests?email=${encodeURIComponent(userEmail.trim())}`)
      : getApiUrl('/api/logo-change-requests');
    const res = await fetch(url, {
      cache: 'no-cache',
      headers: !userEmail ? getAdminAuthHeaders() : getAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.requests)) {
        if (typeof window !== 'undefined') {
          // If admin (fetching all), update localStorage
          if (!userEmail) {
            localStorage.setItem('logo_change_requests', JSON.stringify(data.requests));
          } else {
            // Merge into local cache
            const existing = getLogoChangeRequests();
            const merged = [...data.requests, ...existing.filter((e) => !data.requests.some((r: any) => r.id === e.id))];
            localStorage.setItem('logo_change_requests', JSON.stringify(merged));
          }
          setTimeout(() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('ai_news_logo_requests_updated'));
            }
          }, 0);
        }
        return data.requests;
      }
    }
  } catch (err) {
    console.warn('fetchLogoChangeRequests error:', err);
  }
  return getLogoChangeRequests();
}

export async function submitLogoChangeRequest(
  userEmail: string,
  channelName: string,
  currentLogoUrl: string | undefined,
  reason: string,
  newLogoUrl?: string,
  userName?: string,
  username?: string,
  requestType: 'logo' | 'gif' = 'logo',
  cropConfig?: any
): Promise<LogoChangeRequest> {
  const cleanEmail = userEmail.toLowerCase().trim();
  const reqs = getLogoChangeRequests();
  const newReq: LogoChangeRequest = {
    id: `req_${Date.now()}`,
    userEmail: cleanEmail,
    userName,
    username,
    channelName,
    currentLogoUrl,
    newLogoUrl,
    reason: reason.trim(),
    status: 'pending',
    createdAt: Date.now(),
    requestType,
    cropConfig,
  };

  // Immediate optimistic update to local cache
  const updatedReqs = [newReq, ...reqs.filter((r) => r.id !== newReq.id)];
  if (typeof window !== 'undefined') {
    localStorage.setItem('logo_change_requests', JSON.stringify(updatedReqs));
    window.dispatchEvent(new Event('ai_news_logo_requests_updated'));
  }

  // Authoritative Backend API Sync
  try {
    const res = await fetch(getApiUrl('/api/logo-change-requests'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userEmail: cleanEmail,
        channelName,
        currentLogoUrl,
        reason: reason.trim(),
        newLogoUrl,
        userName,
        username,
        requestType,
        cropConfig,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.request) {
        const serverReq = data.request;
        const finalReqs = [serverReq, ...updatedReqs.filter((r) => r.id !== newReq.id && r.id !== serverReq.id)];
        if (typeof window !== 'undefined') {
          localStorage.setItem('logo_change_requests', JSON.stringify(finalReqs));
          window.dispatchEvent(new Event('ai_news_logo_requests_updated'));
        }
        return serverReq;
      }
    } else {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP error ${res.status}`);
    }
  } catch (err: any) {
    console.warn('submitLogoChangeRequest server sync notice:', err.message);
  }

  return newReq;
}

export function getUserLogoChangeRequestStatus(userEmail: string, requestType: 'logo' | 'gif' = 'logo'): 'none' | 'pending' | 'approved' | 'rejected' {
  if (!userEmail) return 'none';
  const reqs = getLogoChangeRequests();
  const clean = userEmail.toLowerCase().trim();
  const userReq = reqs.find((r) => r.userEmail === clean && (r.requestType || 'logo') === requestType);
  return userReq ? userReq.status : 'none';
}

export function approveLogoChangeRequest(requestId: string): void {
  const reqs = getLogoChangeRequests();
  const req = reqs.find((r) => r.id === requestId);
  if (req) {
    req.status = 'approved';
    if (typeof window !== 'undefined') {
      let updatedSessionProfile: any = undefined;
      localStorage.setItem('logo_change_requests', JSON.stringify(reqs));

      const cleanEmail = req.userEmail.toLowerCase().trim();
      localStorage.removeItem(`channel_profile_locked_${cleanEmail}`);
      localStorage.removeItem('is_channel_profile_locked');

      let unlocked: string[] = [];
      try {
        const raw = localStorage.getItem('unlocked_channel_profiles');
        if (raw) unlocked = JSON.parse(raw);
      } catch {}
      if (!unlocked.includes(cleanEmail)) {
        unlocked.push(cleanEmail);
        localStorage.setItem('unlocked_channel_profiles', JSON.stringify(unlocked));
      }

      // When admin approves, sync approved logo or GIF
      if (req.newLogoUrl) {
        try {
          const userProfKey = `user_profile_${cleanEmail}`;
          let prof: any = {};
          const existingRaw = localStorage.getItem(userProfKey);
          if (existingRaw) prof = JSON.parse(existingRaw);

          if (req.requestType === 'gif') {
            prof.channelLogoGifUrl = req.newLogoUrl;
            prof.channelLogoType = 'gif';
          } else {
            prof.channelLogoUrl = req.newLogoUrl;
            prof.channelLogoPngUrl = req.newLogoUrl;
            prof.channelLogoType = 'png';
          }
          localStorage.setItem(userProfKey, JSON.stringify(prof));

          // Also update active session profile if it matches the current user
          const activeProfRaw = localStorage.getItem('user_channel_profile');
          if (activeProfRaw) {
            const activeProf = JSON.parse(activeProfRaw);
            if (req.requestType === 'gif') {
              activeProf.channelLogoGifUrl = req.newLogoUrl;
              activeProf.channelLogoType = 'gif';
            } else {
              activeProf.channelLogoUrl = req.newLogoUrl;
              activeProf.channelLogoPngUrl = req.newLogoUrl;
              activeProf.channelLogoType = 'png';
            }
            localStorage.setItem('user_channel_profile', JSON.stringify(activeProf));
            updatedSessionProfile = activeProf;
          }
        } catch (e) {
          console.warn('Error applying approved logo/gif:', e);
        }
      }

      try {
        const users = getPlanUsers();
        const u = users.find((x) => x.email.toLowerCase() === cleanEmail);
        if (u) {
          u.isProfileLocked = false;
          localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(users));
        }
      } catch {}

      // Call authoritative backend API
      try {
        fetch(getApiUrl(`/api/logo-change-requests/${encodeURIComponent(requestId)}/approve`), {
          method: 'POST',
          headers: getAdminAuthHeaders(),
        }).catch((err) => console.warn('Backend approveLogoChangeRequest notice:', err));
      } catch {}

      window.dispatchEvent(new CustomEvent('channel_profile_updated', { detail: updatedSessionProfile }));
      window.dispatchEvent(new Event('ai_news_logo_requests_updated'));
      window.dispatchEvent(new Event('ai_news_channel_profile_unlocked'));
      window.dispatchEvent(new Event('ai_news_plan_users_changed'));
    }
  }
}

// Cloud Users Sync & Admin Operations
let syncInFlight: Promise<PlanUserRecord[]> | null = null;

export async function syncCloudUsers(): Promise<PlanUserRecord[]> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const headers: Record<string, string> = {};
      try {
        const stored = localStorage.getItem('ai_news_user') || localStorage.getItem('user_profile') || localStorage.getItem('reporter_auth_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.email) headers['x-user-email'] = parsed.email;
          if (parsed?.role) headers['x-user-role'] = parsed.role;
          if (parsed?.token) headers['authorization'] = `Bearer ${parsed.token}`;
        }
        const directToken = localStorage.getItem('auth_token') || localStorage.getItem('token');
        if (directToken && !headers['authorization']) {
          headers['authorization'] = `Bearer ${directToken}`;
        }
      } catch {}

      const res = await fetch(getApiUrl('/api/admin/users'), { headers });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.users)) {
          const map = new Map<string, PlanUserRecord>();
          DEFAULT_GUARANTEED_PLAN_USERS.forEach((u) => {
            if (!isDummyTestUserAccount(u.email)) {
              map.set(u.email.toLowerCase().trim(), u);
            }
          });
          data.users.forEach((u: PlanUserRecord) => {
            if (u && u.email) {
              const key = u.email.toLowerCase().trim();
              if (isDummyTestUserAccount(key) || isDummyTestUserAccount(u.userId)) return;
              const existing = map.get(key);
              map.set(key, { ...existing, ...u });
            }
          });
          const merged = Array.from(map.values()).sort((a, b) => {
            const timeA = Number(a.createdAt) || Number(a.trialStartedAt) || 0;
            const timeB = Number(b.createdAt) || Number(b.trialStartedAt) || 0;
            return timeB - timeA;
          });
          localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(merged));
          setTimeout(() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('ai_news_plan_users_changed'));
            }
          }, 0);
          return merged;
        }
      }
    } catch (err) {
      console.warn('syncCloudUsers error:', err);
    } finally {
      syncInFlight = null;
    }
    return getPlanUsers();
  })();

  return syncInFlight;
}

export async function blockUserAuthoritative(
  userEmailOrId: string,
  blockedBy?: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(getApiUrl('/api/admin/block-user'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userEmail: userEmailOrId,
        userId: userEmailOrId,
        blockedBy: blockedBy || 'Admin',
        reason: reason || 'नियमों के उल्लंघन के कारण खाता ब्लॉक किया गया',
      }),
    });
    const json = await res.json();
    if (json.success) {
      try {
        const cleanEmail = (userEmailOrId || '').toLowerCase().trim();
        localStorage.setItem(`user_blocked_${cleanEmail}`, 'true');
      } catch {}
      await syncCloudUsers();
      window.dispatchEvent(new Event('ai_news_plan_users_changed'));
      return { success: true };
    }
    return { success: false, error: json.error || 'उपयोगकर्ता को ब्लॉक करने में त्रुटि' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function unblockUserAuthoritative(
  userEmailOrId: string,
  unblockedBy?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(getApiUrl('/api/admin/unblock-user'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userEmail: userEmailOrId,
        userId: userEmailOrId,
        unblockedBy: unblockedBy || 'Admin',
      }),
    });
    const json = await res.json();
    if (json.success) {
      try {
        const cleanEmail = (userEmailOrId || '').toLowerCase().trim();
        localStorage.removeItem(`user_blocked_${cleanEmail}`);
      } catch {}
      await syncCloudUsers();
      window.dispatchEvent(new Event('ai_news_plan_users_changed'));
      return { success: true };
    }
    return { success: false, error: json.error || 'उपयोगकर्ता को अनब्लॉक करने में त्रुटि' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function adminUpdateCloudUser(
  userId: string,
  updates: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(getApiUrl('/api/admin/update-user'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ userId, updates }),
    });
    if (res.ok) {
      const json = await res.json();
      adminUpdateUserRecord(userId, updates);
      await syncCloudUsers();
      return json;
    } else {
      const json = await res.json().catch(() => ({}));
      return { success: false, error: json.error || 'अपडेट विफल रहा' };
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'नेटवर्क त्रुटि' };
  }
}

export async function adminRemoveUserSubscription(userEmailOrId: string, userId?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const id = userId || userEmailOrId;
    const updates = {
      tier: 'basic' as UserPlanTier,
      planName: 'BASIC',
      removeSubscription: true,
      hasActivePaidPlan: false,
      isTrialExpired: true,
      expiresAt: Date.now() - 1000,
    };
    adminUpdateUserRecord(userEmailOrId, updates);
    if (userId && userId !== userEmailOrId) {
      adminUpdateUserRecord(userId, updates);
    }
    const res = await adminUpdateCloudUser(id, updates);
    return res;
  } catch (err: any) {
    return { success: false, error: err?.message || 'सब्सक्रिप्शन हटाने में त्रुटि' };
  }
}

export async function adminDeleteCloudUser(userEmailOrId: string, userId?: string): Promise<{ success: boolean; error?: string }> {
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(getApiUrl('/api/admin/delete-user'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userEmail: userEmailOrId,
        userId: userId || userEmailOrId,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      try {
        const cleanEmail = (userEmailOrId || '').toLowerCase().trim();
        localStorage.removeItem(`user_blocked_${cleanEmail}`);
        adminDeleteUserRecord(cleanEmail);
      } catch {}
      await syncCloudUsers();
      return json;
    }
  } catch {}
  return { success: true };
}

export function rejectLogoChangeRequest(requestId: string): void {
  const reqs = getLogoChangeRequests();
  const req = reqs.find((r) => r.id === requestId);
  if (req) {
    req.status = 'rejected';
    if (typeof window !== 'undefined') {
      localStorage.setItem('logo_change_requests', JSON.stringify(reqs));
      window.dispatchEvent(new Event('ai_news_logo_requests_updated'));
    }
    try {
      fetch(getApiUrl(`/api/logo-change-requests/${encodeURIComponent(requestId)}/reject`), {
        method: 'POST',
        headers: getAdminAuthHeaders(),
      }).catch((err) => console.warn('Backend rejectLogoChangeRequest notice:', err));
    } catch {}
  }
}

export function adminDeleteUserRecord(emailOrUserId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const users = getPlanUsers();
    const clean = emailOrUserId.toLowerCase().trim();
    const filtered = users.filter(
      (u) => u.email?.toLowerCase().trim() !== clean && u.userId?.toLowerCase().trim() !== clean
    );
    localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(filtered));
    try {
      localStorage.removeItem(`user_profile_${clean}`);
    } catch {}
    window.dispatchEvent(new Event('ai_news_plan_users_changed'));
    return true;
  } catch (e) {
    console.warn('Error deleting user record:', e);
    return false;
  }
}

export async function fetchAuthoritativeSubscription(email?: string): Promise<UserSubscriptionInfo> {
  const current = getUserSubscription(email);
  if (!email) return current;
  try {
    const cleanEmail = email.toLowerCase().trim();
    const qs = new URLSearchParams({ email: cleanEmail });
    if (current.trialStartedAt) qs.set('createdAt', String(current.trialStartedAt));
    if (current.trialEndsAt) qs.set('trialEndsAt', String(current.trialEndsAt));
    const res = await fetch(getApiUrl(`/api/user-subscription?${qs.toString()}`));
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data.subscription) {
        const sub = data.subscription;
        if (sub.isBlocked) {
          localStorage.setItem(`user_blocked_${cleanEmail}`, 'true');
          window.dispatchEvent(new CustomEvent('user_account_blocked', { detail: sub }));
        } else {
          localStorage.removeItem(`user_blocked_${cleanEmail}`);
        }

        // Preserve local expired trial if server returned a synthetic !isAuthoritativeMatch active fallback
        if (
          data.isAuthoritativeMatch === false &&
          !sub.hasActivePaidPlan &&
          sub.tier === 'basic' &&
          !current.hasActivePaidPlan &&
          current.isTrialExpired
        ) {
          return current;
        }

        // Persist authoritative trial timestamps and expiration status for the current email
        if (sub.trialStartedAt) {
          try {
            localStorage.setItem(`user_trial_start_${cleanEmail}`, String(sub.trialStartedAt));
            localStorage.setItem(STORAGE_KEY_TRIAL_START, String(sub.trialStartedAt));
          } catch {}
        }
        if (sub.trialEndsAt) {
          try {
            localStorage.setItem(`user_trial_ends_${cleanEmail}`, String(sub.trialEndsAt));
            if (!sub.hasActivePaidPlan) {
              localStorage.setItem('ai_news_maker_plan_expires_at', String(sub.trialEndsAt));
            }
          } catch {}
        }
        try {
          if (sub.isTrialExpired && !sub.hasActivePaidPlan) {
            localStorage.setItem(`user_trial_expired_${cleanEmail}`, 'true');
            localStorage.setItem('user_trial_expired', 'true');
          } else {
            localStorage.removeItem(`user_trial_expired_${cleanEmail}`);
            localStorage.removeItem('user_trial_expired');
          }
        } catch {}

        // Also sync authoritative trial/plan timestamps into user_profile_${cleanEmail} and STORAGE_KEY_ASSIGNED_USERS
        try {
          const profKey = `user_profile_${cleanEmail}`;
          const profRaw = localStorage.getItem(profKey);
          if (profRaw) {
            const profObj = JSON.parse(profRaw);
            if (sub.trialStartedAt) profObj.trialStartedAt = sub.trialStartedAt;
            if (sub.trialEndsAt) profObj.trialEndsAt = sub.trialEndsAt;
            profObj.isTrialExpired = Boolean(sub.isTrialExpired);
            profObj.hasActivePaidPlan = Boolean(sub.hasActivePaidPlan);
            if (sub.expiresAt) profObj.expiresAt = sub.expiresAt;
            localStorage.setItem(profKey, JSON.stringify(profObj));
          }
        } catch {}

        // Authoritative synchronization with local state
        if (sub.tier && sub.tier !== 'basic' && sub.hasActivePaidPlan) {
          localStorage.setItem(STORAGE_KEY_TIER, sub.tier);
          const exp = sub.expiresAt && sub.expiresAt > Date.now() ? sub.expiresAt : (Date.now() + 365 * 86400000);
          localStorage.setItem('ai_news_maker_plan_expires_at', exp.toString());

          try {
            const raw = localStorage.getItem(STORAGE_KEY_ASSIGNED_USERS);
            const users: PlanUserRecord[] = raw ? JSON.parse(raw) : [];
            const idx = users.findIndex(u => u.email && u.email.toLowerCase().trim() === cleanEmail);
            if (idx >= 0) {
              users[idx].tier = sub.tier;
              users[idx].planName = sub.planName;
              users[idx].expiresAt = exp;
              users[idx].hasActivePaidPlan = true;
              users[idx].isTrialExpired = false;
              if (sub.trialStartedAt) users[idx].trialStartedAt = sub.trialStartedAt;
              if (sub.trialEndsAt) users[idx].trialEndsAt = sub.trialEndsAt;
            } else {
              users.push({
                userId: `user-${cleanEmail}`,
                email: cleanEmail,
                tier: sub.tier,
                planName: sub.planName,
                expiresAt: exp,
                hasActivePaidPlan: true,
                isTrialExpired: false,
                trialStartedAt: sub.trialStartedAt,
                trialEndsAt: sub.trialEndsAt,
              });
            }
            localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(users));
          } catch {}

          window.dispatchEvent(new CustomEvent('ai_news_user_plan_updated', { detail: sub }));
        } else if (!sub.hasActivePaidPlan) {
          try {
            localStorage.setItem(STORAGE_KEY_TIER, 'basic');
            const raw = localStorage.getItem(STORAGE_KEY_ASSIGNED_USERS);
            const users: PlanUserRecord[] = raw ? JSON.parse(raw) : [];
            const idx = users.findIndex(u => u.email && u.email.toLowerCase().trim() === cleanEmail);
            if (idx >= 0) {
              users[idx].tier = 'basic';
              users[idx].planName = 'BASIC';
              users[idx].hasActivePaidPlan = false;
              users[idx].isTrialExpired = Boolean(sub.isTrialExpired);
              if (sub.trialStartedAt) users[idx].trialStartedAt = sub.trialStartedAt;
              if (sub.trialEndsAt) {
                users[idx].trialEndsAt = sub.trialEndsAt;
                users[idx].expiresAt = sub.trialEndsAt;
              }
              localStorage.setItem(STORAGE_KEY_ASSIGNED_USERS, JSON.stringify(users));
            }
          } catch {}
          window.dispatchEvent(new CustomEvent('ai_news_user_plan_updated', { detail: sub }));
        }

        return sub;
      }
    }
  } catch {}
  return current;
}

export function isUserActionAllowed(
  user?: any | null,
  subscription?: UserSubscriptionInfo | null
): { allowed: boolean; reason?: string } {
  if (!user) return { allowed: true };
  if (isUserAdmin(user) || isUserSuperAdmin(user.email || '')) {
    return { allowed: true };
  }
  const sub = subscription || getUserSubscription(user?.email);
  if (sub.isBlocked) {
    return { allowed: false, reason: 'आपका खाता व्यवस्थापक (Admin) द्वारा ब्लॉक कर दिया गया है। सहायता डेस्क से संपर्क करें।' };
  }
  if (!sub.hasActivePaidPlan && sub.tier === 'basic' && (sub.isTrialExpired || (sub.daysRemaining !== undefined && sub.daysRemaining <= 0))) {
    return { allowed: false, reason: 'आपका 3-दिवसीय VIP DESK फ्री ट्रायल समाप्त हो चुका है। कृपया आगे उपयोग के लिए प्लान चुनें।' };
  }
  if (
    sub.isPlanExpired ||
    (!sub.hasActivePaidPlan && !sub.isTrialActive && (sub.isTrialExpired || (sub.daysRemaining !== undefined && sub.daysRemaining <= 0)))
  ) {
    return { allowed: false, reason: 'आपका प्लान समाप्त (Expired) हो चुका है। सेवाएं जारी रखने के लिए कृपया पैकेज रिचार्ज करें।' };
  }
  if (sub.isLocked) {
    return { allowed: false, reason: 'आपका खाता लॉक है।' };
  }
  return { allowed: true };
}
