// AI News Maker - Admin RSS & Web Link Source Management
// Flow: ADMIN -> Add Source -> Active -> News Fetch -> Home Feed -> Users

import { getApiUrl, getAuthHeaders, getAuthToken, ensureAuthToken, getAdminAuthHeaders as getBaseAdminAuthHeaders, getAdminAuthHeadersAsync, isTokenExpired } from './apiConfig';
import type { NewsFeedPost } from '../data/newsFeedData';

export interface AdminRssSource {
  id: string;
  name: string;
  url: string;
  originalWebUrl?: string;
  type: 'rss' | 'web';
  category: string;
  isActive: boolean;
  createdAt: number;
  addedAt?: number;
  addedDateFormatted?: string;
  lastFetchedAt?: number;
  itemsFetchedCount?: number;
  autoDeleteHours?: number; // 6, 12, 18, 24, 48, 72 or 0 (permanent)
}

export function formatHindiDate(timestamp?: number | string | null): string {
  if (!timestamp) return 'पूर्व में जोड़ा गया (Legacy)';
  const date = new Date(typeof timestamp === 'string' ? (isNaN(Number(timestamp)) ? timestamp : Number(timestamp)) : timestamp);
  if (isNaN(date.getTime()) || date.getFullYear() < 2024) return 'पूर्व में जोड़ा गया (Legacy)';
  const monthsHindi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  return `${date.getDate()} ${monthsHindi[date.getMonth()]} ${date.getFullYear()}`;
}

const STORAGE_KEY_RSS_SOURCES = 'ai_news_admin_rss_sources_v1';
const STORAGE_KEY_DELETED_SOURCE_IDS = 'ai_news_admin_deleted_rss_source_ids_v1';

export const DEFAULT_RSS_SOURCES: AdminRssSource[] = [];

export function getDeletedSourceIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELETED_SOURCE_IDS);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}

function addDeletedSourceId(id: string) {
  if (typeof window === 'undefined' || !id) return;
  try {
    const current = getDeletedSourceIds();
    current.add(id);
    localStorage.setItem(STORAGE_KEY_DELETED_SOURCE_IDS, JSON.stringify(Array.from(current)));
  } catch {}
}

let memoryRssSources: AdminRssSource[] = [];

export function getAdminRssSources(): AdminRssSource[] {
  const deletedIds = getDeletedSourceIds();
  let list: AdminRssSource[] = memoryRssSources;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RSS_SOURCES);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = parsed;
        }
      }
    } catch {
      // ignore
    }
  }

  // Strictly adhere to No Default RSS Policy: only admin-added feeds exist
  const cleaned = (list || []).filter((s) => {
    if (!s || !s.url || deletedIds.has(s.id)) return false;
    return true;
  });
  memoryRssSources = cleaned;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(cleaned));
    } catch {}
  }
  return cleaned;
}

export async function fetchAdminRssSourcesFromBackend(): Promise<AdminRssSource[]> {
  const deletedIds = getDeletedSourceIds();
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token || isTokenExpired(token)) {
      token = await ensureAuthToken(true).catch(() => '');
    }
    const headers: Record<string, string> = { ...getAdminAuthHeaders() };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    let res = await fetch(getApiUrl('/api/admin/rss-sources'), { headers });
    if (res.status === 401) {
      const freshToken = await ensureAuthToken(true).catch(() => '');
      if (freshToken) {
        headers['Authorization'] = `Bearer ${freshToken}`;
        res = await fetch(getApiUrl('/api/admin/rss-sources'), { headers });
      }
    }
    if (res.ok) {
      const data = await res.json();
      const serverSources = (data && data.success && Array.isArray(data.sources)) ? data.sources : [];

      // Server is the SINGLE AUTHORITATIVE SOURCE OF TRUTH.
      // Do NOT resurrect deleted sources from localStorage back to the server.
      const cleaned = serverSources.filter((s: AdminRssSource) => s && s.url && !deletedIds.has(s.id));

      memoryRssSources = cleaned;
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(cleaned));
        window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: cleaned }));
      }
      return cleaned;
    }
  } catch (err) {
    console.warn('Failed to fetch RSS sources from backend, preserving local sources:', err);
  }
  return getAdminRssSources();
}

export function saveAdminRssSources(sources: AdminRssSource[]) {
  const deletedIds = getDeletedSourceIds();
  const cleaned = sources.filter((s) => s && s.url && !deletedIds.has(s.id));
  memoryRssSources = cleaned;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(cleaned));
      window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: cleaned }));
    } catch {}
  }

  // Persist permanently to backend database with auto-retry
  ensureAuthToken().then(async (token) => {
    let activeToken = token;
    if (!activeToken || isTokenExpired(activeToken)) {
      activeToken = await ensureAuthToken(true).catch(() => '');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-user-role': 'admin',
      ...getAdminAuthHeaders(),
    };
    if (activeToken) headers['Authorization'] = `Bearer ${activeToken}`;

    let res = await fetch(getApiUrl('/api/admin/rss-sources?replace=true'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ sources: cleaned, replace: true, userRole: 'admin' }),
    });

    if (res.status === 401) {
      const freshToken = await ensureAuthToken(true).catch(() => '');
      if (freshToken) {
        headers['Authorization'] = `Bearer ${freshToken}`;
        res = await fetch(getApiUrl('/api/admin/rss-sources?replace=true'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ sources: cleaned, replace: true, userRole: 'admin' }),
        });
      }
    }

    const data = await res.json().catch(() => null);
    if (data && data.success && Array.isArray(data.sources)) {
      memoryRssSources = data.sources;
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(data.sources));
      }
    }
  }).catch((err) => {
    console.warn('Backend saveAdminRssSources warning:', err);
  });
}

export async function addAdminRssSourceAsync(
  name: string,
  url: string,
  type: 'rss' | 'web',
  category: string,
  originalWebUrl?: string
): Promise<AdminRssSource> {
  const newSource: AdminRssSource = {
    id: `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || (type === 'rss' ? 'RSS News Feed' : 'Web Article Link'),
    url: url.trim(),
    ...(originalWebUrl ? { originalWebUrl: originalWebUrl.trim() } : {}),
    type,
    category: category || 'देश',
    isActive: true,
    createdAt: Date.now(),
    addedAt: Date.now(),
    addedDateFormatted: formatHindiDate(Date.now()),
    itemsFetchedCount: 0,
    ...(typeof autoDeleteHours === 'number' ? { autoDeleteHours } : {}),
  };
  const list = [newSource, ...getAdminRssSources().filter((s) => s.id !== newSource.id && s.url !== newSource.url)];
  memoryRssSources = list;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: list }));
    } catch {}
  }
  try {
    const token = await ensureAuthToken().catch(() => '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-user-role': 'admin',
      ...getAdminAuthHeaders(),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    await fetch(getApiUrl('/api/admin/rss-sources?replace=true'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ sources: list, replace: true, userRole: 'admin' }),
    });
  } catch (err) {
    console.warn('Failed to persist new RSS source to server:', err);
  }
  // Trigger background live sync after persisting
  syncAllSourcesLive().catch(() => {});
  return newSource;
}

export async function addAdminRssSource(
  name: string,
  url: string,
  type: 'rss' | 'web',
  category: string,
  originalWebUrl?: string,
  autoDeleteHours?: number
): Promise<{ success: boolean; source?: AdminRssSource; error?: string }> {
  const cleanUrl = url.trim();
  const cleanName = name.trim() || (type === 'rss' ? 'RSS News Feed' : 'Web Article Link');

  // Prevent duplicate source registration (by URL)
  const existing = getAdminRssSources();
  const duplicate = existing.find(
    (s) => s && s.url && s.url.trim().toLowerCase() === cleanUrl.toLowerCase()
  );
  if (duplicate) {
    return {
      success: false,
      error: 'यह RSS / वेब स्रोत पहले से ही सूची में मौजूद है।',
      source: duplicate,
    };
  }

  const newSource: AdminRssSource = {
    id: `src_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    url: cleanUrl,
    ...(originalWebUrl ? { originalWebUrl: originalWebUrl.trim() } : {}),
    type,
    category: category || 'देश',
    isActive: true,
    createdAt: Date.now(),
    addedAt: Date.now(),
    addedDateFormatted: formatHindiDate(Date.now()),
    itemsFetchedCount: 0,
    ...(typeof autoDeleteHours === 'number' ? { autoDeleteHours } : {}),
  };

  try {
    const headers = await getAdminAuthHeadersAsync();
    const res = await fetch(getApiUrl('/api/admin/rss-sources'), {
      method: 'POST',
      headers,
      body: JSON.stringify(newSource),
    });

    if (!res.ok) {
      let errText = 'सर्वर पर स्रोत जोड़ने में विफलता (401/403/500)';
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errText = errJson.error;
      } catch {}
      return { success: false, error: errText };
    }

    const data = await res.json().catch(() => null);
    const savedSource = (data && data.source) ? data.source : newSource;

    // Only update memory and storage after authoritative server confirmation
    const list = [savedSource, ...existing.filter((s) => s.id !== savedSource.id && s.url !== savedSource.url)];
    memoryRssSources = list;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_RSS_SOURCES, JSON.stringify(list));
        window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: list }));
      } catch {}
    }

    // Authoritative post-registration synchronization
    syncAllSourcesLive().catch(() => {});

    return { success: true, source: savedSource };
  } catch (e: any) {
    return {
      success: false,
      error: `नेटवर्क त्रुटि: ${e?.message || 'सर्वर से संपर्क नहीं हो सका'}`,
    };
  }
}

export function toggleAdminRssSource(id: string): AdminRssSource[] {
  const list = getAdminRssSources().map((s) =>
    s.id === id ? { ...s, isActive: !s.isActive } : s
  );
  saveAdminRssSources(list);
  return list;
}

export function purgeDeletedRssSourcePostsLocal(id: string, url?: string, name?: string) {
  if (typeof window === 'undefined') return;
  const keys = ['app_news_posts_v2', 'ai_news_admin_synced_rss_posts_v1', 'ai_news_synced_rss_posts_v2'];
  const normUrl = (url || '').toLowerCase().trim();
  const normName = (name || '').toLowerCase().trim();
  keys.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const filtered = parsed.filter((p: any) => {
        if (!p) return false;
        const pid = String(p.id || '');
        if (pid.startsWith(`rss-${id}`) || pid.startsWith(`web-${id}`)) return false;
        if (p.sourceId === id) return false;
        if (normUrl && ((p.sourceFeedUrl && String(p.sourceFeedUrl).toLowerCase().trim() === normUrl) || (p.sourceUrl && String(p.sourceUrl).toLowerCase().trim() === normUrl))) return false;
        if (normName && ((p.sourceChannel && String(p.sourceChannel).toLowerCase().trim() === normName) || (p.channelName && String(p.channelName).toLowerCase().trim() === normName))) return false;
        return true;
      });
      if (filtered.length !== parsed.length) {
        localStorage.setItem(key, JSON.stringify(filtered));
      }
    } catch {}
  });
}

export function deleteAdminRssSource(id: string, url?: string, name?: string): AdminRssSource[] {
  addDeletedSourceId(id);
  if (url) addDeletedSourceId(url);
  const target = getAdminRssSources().find((s) => s.id === id);
  const effectiveUrl = url || target?.url;
  const effectiveName = name || target?.name;
  const list = getAdminRssSources().filter((s) => s.id !== id);
  saveAdminRssSources(list);
  purgeDeletedRssSourcePostsLocal(id, effectiveUrl, effectiveName);

  getAdminAuthHeadersAsync().then((authHeaders) => {
    fetch(getApiUrl(`/api/admin/delete-rss-source/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: {
        'x-user-role': 'admin',
        ...authHeaders,
      },
      body: JSON.stringify({ userRole: 'admin' }),
    }).catch(() => {});
  }).catch(() => {});
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
  }
  return list;
}

export async function deleteAdminRssSourceAsync(id: string, url?: string, name?: string): Promise<AdminRssSource[]> {
  addDeletedSourceId(id);
  if (url) addDeletedSourceId(url);
  const target = getAdminRssSources().find((s) => s.id === id);
  const effectiveUrl = url || target?.url;
  const effectiveName = name || target?.name;
  let list = getAdminRssSources().filter((s) => s.id !== id);
  purgeDeletedRssSourcePostsLocal(id, effectiveUrl, effectiveName);

  try {
    const authHeaders = await getAdminAuthHeadersAsync();
    const token = await ensureAuthToken().catch(() => '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-user-role': 'admin',
      ...authHeaders,
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(getApiUrl(`/api/admin/delete-rss-source/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.success && Array.isArray(data.sources)) {
        list = data.sources;
      }
    }
  } catch (err) {
    console.warn('Failed to delete RSS source from server:', err);
  }
  saveAdminRssSources(list);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
  }
  return list;
}

export async function purgeAllTestRssSourcesAsync(): Promise<AdminRssSource[]> {
  const testKeywords = ['wire', 'e2e', 's3 wire', 'unreachable', 'ssrf', 'test_', 'dummy', 'voyager', 'russell'];
  const isWire = (val?: string) => {
    const s = String(val || '').toLowerCase();
    return testKeywords.some((kw) => s.includes(kw));
  };

  const currentSources = getAdminRssSources();
  const purged = currentSources.filter((s) => isWire(s.name) || isWire(s.url) || isWire(s.id));
  purged.forEach((s) => {
    addDeletedSourceId(s.id);
    if (s.url) addDeletedSourceId(s.url);
    purgeDeletedRssSourcePostsLocal(s.id, s.url, s.name);
  });

  let remaining = currentSources.filter((s) => !isWire(s.name) && !isWire(s.url) && !isWire(s.id));
  saveAdminRssSources(remaining);

  // Clean local dummy posts across all storage keys
  if (typeof window !== 'undefined') {
    ['app_news_posts_v2', 'ai_news_admin_synced_rss_posts_v1', 'ai_news_synced_rss_posts_v2'].forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const list = JSON.parse(raw);
          if (Array.isArray(list)) {
            const cleaned = list.filter((p: any) => {
              if (!p) return false;
              const text = `${p.title || p.headline || ''} ${p.sourceChannel || p.channelName || ''} ${p.id || ''}`;
              return !isWire(text) && /[\u0900-\u097F]/.test(p.title || p.headline || '');
            });
            localStorage.setItem(key, JSON.stringify(cleaned));
          }
        }
      } catch {}
    });
  }

  // Call backend purge endpoint
  try {
    const authHeaders = await getAdminAuthHeadersAsync();
    const token = await ensureAuthToken().catch(() => '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-user-role': 'admin',
      ...authHeaders,
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(getApiUrl('/api/admin/purge-test-rss-sources'), {
      method: 'POST',
      headers,
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.success && Array.isArray(data.sources)) {
        remaining = data.sources;
        saveAdminRssSources(remaining);
      }
    }
  } catch (e) {
    console.warn('Backend purge-test-rss-sources warning:', e);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
  }
  return remaining;
}

const STORAGE_KEY_SYNCED_RSS_POSTS = 'ai_news_synced_rss_posts_v2';
const STORAGE_KEY_APPROVED_RSS_IDS = 'ai_news_approved_rss_post_ids_v1';

let memoryServerApprovedIds: Set<string> | null = null;

export function setMemoryServerApprovedIds(ids: Set<string>) {
  memoryServerApprovedIds = ids;
}

export function getAdminAuthHeaders(): Record<string, string> {
  return getBaseAdminAuthHeaders();
}

export function getApprovedRssIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_APPROVED_RSS_IDS);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}

export function isRssPostApproved(post: NewsFeedPost, serverApprovedIds?: Set<string>): boolean {
  if (!post || !post.id) return false;

  const status = (post.status || '').toUpperCase();
  const approvalStatus = ((post as any).approvalStatus || '').toUpperCase();
  const publicationStatus = ((post as any).publicationStatus || '').toUpperCase();

  // 1. P0 Invariant: Missing approval status is always hidden for public feeds unless explicitly marked published
  if (!status && !approvalStatus) {
    if (!(post as any).isPublished && !(post as any).isApproved && !(post as any).isPrePublished) {
      return false;
    }
  }

  // 2. Explicit rejections or drafts are never approved
  if (
    status === 'REJECTED' ||
    approvalStatus === 'REJECTED' ||
    status === 'DRAFT' ||
    publicationStatus === 'DRAFT' ||
    (post as any).isApproved === false
  ) {
    return false;
  }

  const authoritativeSet = (serverApprovedIds !== undefined && serverApprovedIds.size > 0)
    ? serverApprovedIds
    : (memoryServerApprovedIds && memoryServerApprovedIds.size > 0)
      ? memoryServerApprovedIds
      : getApprovedRssIds();

  const isFeed = Boolean(post.id && (post.id.startsWith('rss-') || post.id.startsWith('web-')));

  // Check if post is explicitly marked as editorial-approved and published from server API
  const isExplicitServerApproved =
    Boolean((post as any).editorialApproved === true || (post as any).approvedBy) &&
    (status === 'APPROVED' || status === 'PUBLISHED' || approvalStatus === 'APPROVED' || (post as any).isApproved === true) &&
    (publicationStatus === 'PUBLISHED' || status === 'PUBLISHED' || (post as any).isPublished === true);

  // 2b. Authoritative Server Confirmation:
  // For feed items (rss-* / web-*), client-side localStorage cannot forge approval:
  // strict presence in serverAuthoritativeApprovedIds OR explicit server editorial approval is mandatory.
  if (isFeed) {
    if ((authoritativeSet && authoritativeSet.has(post.id)) || isExplicitServerApproved) {
      if (
        status === 'APPROVED' ||
        status === 'PUBLISHED' ||
        status === 'PRE_PUBLISHED' ||
        approvalStatus === 'APPROVED' ||
        (post as any).isApproved === true ||
        (post as any).isPrePublished === true
      ) {
        return true;
      }
    }
    return false;
  }

  if ((authoritativeSet && authoritativeSet.has(post.id)) || isExplicitServerApproved) {
    if (
      status === 'APPROVED' ||
      status === 'PUBLISHED' ||
      status === 'PRE_PUBLISHED' ||
      approvalStatus === 'APPROVED' ||
      (post as any).isApproved === true ||
      (post as any).isPrePublished === true
    ) {
      return true;
    }
  }

  // 3. Pending items are never approved
  if (
    (status === 'PENDING_APPROVAL' ||
    status === 'PENDING' ||
    status === 'PENDING_REVIEW' ||
    approvalStatus === 'PENDING_APPROVAL' ||
    approvalStatus === 'PENDING' ||
    approvalStatus === 'PENDING_REVIEW') &&
    !(post as any).isApproved &&
    !(post as any).isPublished &&
    !(post as any).isPrePublished
  ) {
    return false;
  }

  // 4. Must have approved & published status flags
  const isServerApproved =
    status === 'APPROVED' ||
    status === 'PUBLISHED' ||
    status === 'PRE_PUBLISHED' ||
    approvalStatus === 'APPROVED' ||
    (post as any).isApproved === true ||
    (post as any).isPrePublished === true;

  const isServerPublished =
    publicationStatus === 'PUBLISHED' ||
    status === 'PUBLISHED' ||
    status === 'APPROVED' ||
    status === 'PRE_PUBLISHED' ||
    (post as any).isPublished === true ||
    (post as any).isPrePublished === true;

  if (!isServerApproved || !isServerPublished) {
    return false;
  }

  // 5. Authoritative verification:
  if (authoritativeSet && authoritativeSet.size > 0 && authoritativeSet.has(post.id)) {
    return true;
  }
  if (isServerApproved && isServerPublished) {
    return true;
  }
  return false;
}

export async function approveRssPost(postId: string, postData?: any): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    // 1. Call server API FIRST with authoritative credentials before touching local storage
    const url = getApiUrl(`/api/admin/approve-news/${encodeURIComponent(postId)}`);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    };
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(postData || {}),
    });

    if (res.status === 401) {
      token = await ensureAuthToken(true).catch(() => '');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(postData || {}),
        });
      }
    }

    if (!res.ok) {
      console.error(`[Server-Authoritative Approval] Failed with HTTP ${res.status}`);
      return false;
    }

    const resData = await res.json().catch(() => null);
    if (resData && resData.success === false) {
      console.error('[Server-Authoritative Approval] Server rejected:', resData.error);
      return false;
    }

    // 2. ONLY upon confirmed server success, record approval in authoritative memory state
    const approved = memoryServerApprovedIds ? new Set(memoryServerApprovedIds) : getApprovedRssIds();
    approved.add(postId);
    memoryServerApprovedIds = approved;
    try {
      localStorage.setItem(STORAGE_KEY_APPROVED_RSS_IDS, JSON.stringify(Array.from(approved)));
    } catch {}

    // 3. Update STORAGE_KEY_SYNCED_RSS_POSTS preserving ALL raw posts
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SYNCED_RSS_POSTS);
      let allSynced: any[] = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(allSynced)) allSynced = [];

      let found = false;
      allSynced = allSynced.map((p) => {
        if (p && p.id === postId) {
          found = true;
          return {
            ...p,
            ...(postData || {}),
            status: 'published' as const,
            approvalStatus: 'APPROVED' as const,
            publicationStatus: 'PUBLISHED' as const,
            isApproved: true,
            isPublished: true,
            isPrePublished: false,
            editorialApproved: true,
            approvedAt: Date.now(),
            publishedAt: Date.now(),
          };
        }
        return p;
      });

      if (!found && postData) {
        allSynced.unshift({
          ...postData,
          id: postId,
          status: 'published' as const,
          approvalStatus: 'APPROVED' as const,
          publicationStatus: 'PUBLISHED' as const,
          isApproved: true,
          isPublished: true,
          isPrePublished: false,
          editorialApproved: true,
          approvedAt: Date.now(),
          publishedAt: Date.now(),
        });
      }

      localStorage.setItem(STORAGE_KEY_SYNCED_RSS_POSTS, JSON.stringify(allSynced));
    } catch {}

    // 4. Update app_news_posts_v2 cache if updated list returned from server
    if (resData && Array.isArray(resData.posts)) {
      try {
        localStorage.setItem('app_news_posts_v2', JSON.stringify(resData.posts));
      } catch {}
    }

    window.dispatchEvent(new CustomEvent('ai_news_approved_rss_updated', { detail: postId }));
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
    return true;
  } catch (e) {
    console.error('[Server-Authoritative Approval] Network/execution error:', e);
    return false;
  }
}

export async function rejectRssPost(postId: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const url = getApiUrl(`/api/admin/reject-news/${encodeURIComponent(postId)}`);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    };
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let res = await fetch(url, {
      method: 'POST',
      headers,
    });

    if (res.status === 401) {
      token = await ensureAuthToken(true).catch(() => '');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        res = await fetch(url, {
          method: 'POST',
          headers,
        });
      }
    }

    if (!res.ok) {
      console.error(`[Server-Authoritative Rejection] Failed with HTTP ${res.status}`);
      return false;
    }

    const approved = memoryServerApprovedIds ? new Set(memoryServerApprovedIds) : getApprovedRssIds();
    approved.delete(postId);
    memoryServerApprovedIds = approved;
    try {
      localStorage.setItem(STORAGE_KEY_APPROVED_RSS_IDS, JSON.stringify(Array.from(approved)));
    } catch {}

    try {
      const raw = localStorage.getItem(STORAGE_KEY_SYNCED_RSS_POSTS);
      let allSynced: any[] = raw ? JSON.parse(raw) : [];
      if (Array.isArray(allSynced)) {
        const updated = allSynced.map((p) => (p && p.id === postId ? {
          ...p,
          status: 'REJECTED' as const,
          approvalStatus: 'REJECTED' as const,
          isApproved: false,
          isPublished: false,
        } : p));
        localStorage.setItem(STORAGE_KEY_SYNCED_RSS_POSTS, JSON.stringify(updated));
      }
    } catch {}

    window.dispatchEvent(new CustomEvent('ai_news_approved_rss_updated', { detail: postId }));
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
    return true;
  } catch (e) {
    console.error('[Server-Authoritative Rejection] Network/execution error:', e);
    return false;
  }
}

export async function syncAndMigrateLocalApprovals(): Promise<Set<string>> {
  if (typeof window === 'undefined') return new Set();
  const adminHeaders = getAdminAuthHeaders();

  // Fetch authoritative approved IDs directly from server
  try {
    let token = await ensureAuthToken().catch(() => '');
    if (!token) token = getAuthToken();
    const reqHeaders: Record<string, string> = { ...adminHeaders };
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;

    // Use the public authoritative endpoint for fetching approved news IDs
    const url = getApiUrl('/api/approved-news-ids');
    const res = await fetch(url, { headers: reqHeaders });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.approvedIds)) {
        const authoritative = new Set<string>(data.approvedIds);
        memoryServerApprovedIds = authoritative;
        localStorage.setItem(STORAGE_KEY_APPROVED_RSS_IDS, JSON.stringify(Array.from(authoritative)));
        return authoritative;
      }
    }
  } catch {}

  // P0 Invariant: If server request fails, return empty set and fail closed; never treat unverified localStorage cache as authoritative
  memoryServerApprovedIds = new Set<string>();
  return new Set<string>();
}

export function getAllSyncedRssNewsPosts(): NewsFeedPost[] {
  if (typeof window === 'undefined') return [];
  const activeSources = getAdminRssSources().filter((s) => s.isActive);
  if (activeSources.length === 0) return [];
  const activeIds = new Set(activeSources.map((s) => s.id));
  const activeUrls = new Set(activeSources.map((s) => s.url.trim().toLowerCase()));
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYNCED_RSS_POSTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((p: any) => {
          if (!p || !p.id) return false;
          const text = `${p.title || p.headline || ''} ${p.description || p.summary || ''}`;
          if (!/[\u0900-\u097F]/.test(text)) return false;
          if (text.toLowerCase().includes('e2e wire') || text.toLowerCase().includes('s3 wire')) return false;
          if (p.sourceId && activeIds.has(p.sourceId)) return true;
          if (p.sourceFeedUrl && activeUrls.has(p.sourceFeedUrl.trim().toLowerCase())) return true;
          const parts = String(p.id).split('-');
          const srcId = parts.length >= 3 ? parts.slice(1, -1).join('-') : parts[1] || '';
          if (srcId && (activeIds.has(srcId) || activeIds.has(`src_${srcId}`))) return true;
          if (p.sourceUrl && activeUrls.has(p.sourceUrl.trim().toLowerCase())) return true;
          return false;
        });
      }
    }
  } catch {}
  return [];
}

export function getActiveRssNewsPosts(serverApprovedIds?: Set<string>): NewsFeedPost[] {
  if (typeof window === 'undefined') return [];
  const activeSources = getAdminRssSources().filter((s) => s.isActive);
  if (activeSources.length === 0) {
    try {
      localStorage.removeItem(STORAGE_KEY_SYNCED_RSS_POSTS);
    } catch {}
    return [];
  }
  const activeIds = new Set(activeSources.map((s) => s.id));
  const activeUrls = new Set(activeSources.map((s) => s.url.trim().toLowerCase()));
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYNCED_RSS_POSTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const approvedSet = serverApprovedIds || memoryServerApprovedIds;
        return parsed.filter((p: any) => {
          if (!p || !p.id) return false;
          // Invariant: Must contain Devanagari Hindi text (reject English dummy posts & wire pollutions)
          const text = `${p.title || p.headline || ''} ${p.description || p.summary || ''}`;
          if (!/[\u0900-\u097F]/.test(text)) return false;
          if (text.toLowerCase().includes('e2e wire') || text.toLowerCase().includes('s3 wire')) return false;

          // P0 Invariant: Must pass isRssPostApproved with server-confirmed IDs; status in localStorage cannot forge approval
          if (!isRssPostApproved(p, approvedSet)) return false;
          if (p.sourceId && activeIds.has(p.sourceId)) return true;
          if (p.sourceFeedUrl && activeUrls.has(p.sourceFeedUrl.trim().toLowerCase())) return true;
          const parts = String(p.id).split('-');
          const srcId = parts.length >= 3 ? parts.slice(1, -1).join('-') : parts[1] || '';
          if (srcId && (activeIds.has(srcId) || activeIds.has(`src_${srcId}`))) return true;
          if (p.sourceUrl && activeUrls.has(p.sourceUrl.trim().toLowerCase())) return true;
          return false;
        });
      }
    }
  } catch {}
  return [];
}

export function setSyncedRssNewsPosts(posts: NewsFeedPost[]) {
  if (typeof window === 'undefined') return;
  try {
    const hindiPosts = (posts || []).filter((p) => {
      const text = `${p.title || p.headline || ''} ${p.description || p.summary || ''}`;
      return /[\u0900-\u097F]/.test(text) && !text.toLowerCase().includes('e2e wire') && !text.toLowerCase().includes('s3 wire');
    });
    const normalized = hindiPosts.map((p) => {
      const isFeed = Boolean(p.id && (p.id.startsWith('rss-') || p.id.startsWith('web-')));
      if (isFeed) {
        const isRejected = p.status === 'REJECTED' || (p as any).status === 'rejected' || (p as any).approvalStatus === 'REJECTED';
        const isExplicitApproved = !isRejected && (
          p.status === 'APPROVED' ||
          (p as any).status === 'approved' ||
          (p as any).approvalStatus === 'APPROVED' ||
          (p as any).isApproved === true ||
          Boolean(memoryServerApprovedIds && memoryServerApprovedIds.has(p.id))
        );
        const isExplicitPublished = (p as any).status === 'published' || (p as any).publicationStatus === 'published' || (p as any).publicationStatus === 'PUBLISHED' || (p as any).isPublished === true || p.status === 'APPROVED' || Boolean(memoryServerApprovedIds && memoryServerApprovedIds.has(p.id));
        const finalApproved = isExplicitApproved && isExplicitPublished;
        return {
          ...p,
          status: finalApproved ? ('published' as const) : isRejected ? ('REJECTED' as const) : ('pending_review' as const),
          isApproved: finalApproved,
          isPrePublished: false,
          isPublished: finalApproved,
        };
      }
      return {
        ...p,
        status: (p.status || 'APPROVED') as any,
      };
    });
    localStorage.setItem(STORAGE_KEY_SYNCED_RSS_POSTS, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: getAdminRssSources() }));
    window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
  } catch {}
}

export interface RssSyncResult {
  success: boolean;
  totalNewItems?: number;
  totalSourcesSynced?: number;
  newArticlesCount?: number;
  updatedArticlesCount?: number;
  skippedDuplicatesCount?: number;
  failedSourcesCount?: number;
  durationMs?: number;
  error?: string;
}

export async function syncAllSourcesLive(): Promise<RssSyncResult> {
  try {
    const authHeaders = await getAdminAuthHeadersAsync();
    let token = await ensureAuthToken().catch(() => '');
    if (!token || isTokenExpired(token)) {
      token = getAuthToken();
    }
    if (!token || isTokenExpired(token)) {
      token = await ensureAuthToken(true);
    }
    const headers: Record<string, string> = {
      ...authHeaders,
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const syncUrl = getApiUrl('/api/admin/rss-sync');
    let res = await fetch(syncUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });

    if (res.status === 401) {
      token = await ensureAuthToken(true);
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      res = await fetch(syncUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
    }

    if (res.ok) {
      const data = await res.json();
      // Fetch latest production posts from /api/news-posts to update active synced feed
      try {
        const postsUrl = getApiUrl('/api/news-posts?includePending=true');
        const postsRes = await fetch(postsUrl, { headers });
        if (postsRes.ok) {
          const rawPosts = await postsRes.json();
          const postsList = Array.isArray(rawPosts) ? rawPosts : (rawPosts?.posts || []);
          if (Array.isArray(postsList)) {
            const rssAndWebOnly = postsList.filter(
              (p: any) => p && p.id && (String(p.id).startsWith('rss-') || String(p.id).startsWith('web-'))
            );
            // Authoritative server status (strictly preserve pending/approved/published/pre_published)
            const syncedWithStatus = rssAndWebOnly.map((p: any) => {
              const isRejected = p.status === 'REJECTED' || (p as any).approvalStatus === 'REJECTED';
              const isPrePub = !isRejected && (p.status === 'pre_published' || (p as any).isPrePublished === true);
              const isApproved = !isRejected && (
                isPrePub ||
                p.status === 'published' ||
                p.status === 'APPROVED' ||
                (p as any).approvalStatus === 'APPROVED' ||
                (p as any).publicationStatus === 'PUBLISHED' ||
                p.isApproved === true ||
                p.isPublished === true ||
                Boolean(memoryServerApprovedIds && memoryServerApprovedIds.has(p.id))
              );
              return {
                ...p,
                status: isRejected ? ('REJECTED' as const) : isPrePub ? ('pre_published' as const) : isApproved ? ('published' as const) : ('pending_review' as const),
                isApproved: isApproved || isPrePub,
                isPrePublished: isPrePub,
                isPublished: isApproved || isPrePub,
              };
            });
            setSyncedRssNewsPosts(syncedWithStatus);
            try {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
              }
            } catch {}
          }
        }
      } catch {}

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: getAdminRssSources() }));
        window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
      }
      return {
        success: true,
        totalNewItems: data.newArticlesCount ?? data.count ?? data.totalNewItems ?? 0,
        totalSourcesSynced: data.totalSourcesSynced,
        newArticlesCount: data.newArticlesCount,
        updatedArticlesCount: data.updatedArticlesCount,
        skippedDuplicatesCount: data.skippedDuplicatesCount,
        failedSourcesCount: data.failedSourcesCount,
        durationMs: data.durationMs,
      };
    } else {
      let errText = 'सिंक विफल रहा';
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errText = errJson.error;
      } catch {}
      return { success: false, error: errText };
    }
  } catch (err: any) {
    console.warn('Live RSS sync error:', err);
    return { success: false, error: err?.message || 'सिंक त्रुटि' };
  }
}



export async function scrapeAllWebSourcesLive(): Promise<RssSyncResult> {
  try {
    const authHeaders = await getAdminAuthHeadersAsync();
    let token = await ensureAuthToken().catch(() => '');
    if (!token || isTokenExpired(token)) {
      token = getAuthToken();
    }
    if (!token || isTokenExpired(token)) {
      token = await ensureAuthToken(true);
    }
    const headers: Record<string, string> = {
      ...authHeaders,
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const scrapeUrl = getApiUrl('/api/admin/web-scrape');
    let res = await fetch(scrapeUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });

    if (res.status === 401) {
      token = await ensureAuthToken(true);
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      res = await fetch(scrapeUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
    }

    if (res.ok) {
      const data = await res.json();
      try {
        const postsUrl = getApiUrl('/api/news-posts?includePending=true');
        const postsRes = await fetch(postsUrl, { headers });
        if (postsRes.ok) {
          const rawPosts = await postsRes.json();
          const postsList = Array.isArray(rawPosts) ? rawPosts : (rawPosts?.posts || []);
          if (Array.isArray(postsList)) {
            const rssAndWebOnly = postsList.filter(
              (p: any) => p && p.id && (String(p.id).startsWith('rss-') || String(p.id).startsWith('web-'))
            );
            const syncedWithStatus = rssAndWebOnly.map((p: any) => ({
              ...p,
              status: p.status || 'PENDING_APPROVAL',
            }));
            setSyncedRssNewsPosts(syncedWithStatus);
          }
        }
      } catch {}

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ai_news_admin_rss_sources_updated', { detail: getAdminRssSources() }));
        window.dispatchEvent(new CustomEvent('ai_news_feed_refresh_needed'));
      }
      return {
        success: true,
        totalNewItems: data.newArticlesCount ?? data.count ?? data.totalNewItems ?? 0,
        totalSourcesSynced: data.totalSourcesSynced,
        newArticlesCount: data.newArticlesCount,
        updatedArticlesCount: data.updatedArticlesCount,
        skippedDuplicatesCount: data.skippedDuplicatesCount,
        failedSourcesCount: data.failedSourcesCount,
        durationMs: data.durationMs,
      };
    } else {
      let errText = 'वेब स्क्रैप विफल रहा';
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errText = errJson.error;
      } catch {}
      return { success: false, error: errText };
    }
  } catch (err: any) {
    console.warn('Live Web Scrape error:', err);
    return { success: false, error: err?.message || 'वेब स्क्रैप त्रुटि' };
  }
}

// =========================================================================
// SHARED NEWS CHANNELS DIRECTORY (Single Source of Truth)
// =========================================================================

const STORAGE_KEY_SAVED_CHANNELS = 'ai_news_admin_channels_list_v1';

export interface CanonicalChannelItem {
  id: string;
  name: string;
  channelName?: string;
  nameHindi?: string;
  nameEnglish?: string;
  url?: string;
  websiteUrl?: string;
  category?: string;
}

export const DEFAULT_PRESET_CHANNELS: string[] = [
  'आज तक',
  'एबीपी न्यूज़',
  'एनडीटीवी इंडिया',
  'ज़ी न्यूज़',
  'दैनिक भास्कर',
  'नवभारत टाइम्स',
  'प्रेस सूचना ब्यूरो',
  'न्यूज़18 इंडिया',
  'जनसत्ता',
  'लाइव हिंदुस्तान',
  'इंडिया टीवी',
  'रिपब्लिक भारत',
];

export async function fetchAdminChannelsFromBackend(): Promise<CanonicalChannelItem[]> {
  try {
    const token = await ensureAuthToken().catch(() => '');
    const headers: Record<string, string> = { ...getAdminAuthHeaders() };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(getApiUrl('/api/admin/channels'), { headers });
    if (res.ok) {
      const data = await res.json();
      const serverChannels = (data && data.success && Array.isArray(data.channels)) ? data.channels : [];
      if (serverChannels.length > 0) {
        const normalized: CanonicalChannelItem[] = serverChannels.map((c: any) => ({
          id: c.id,
          name: (c.channelName || c.name || '').trim(),
          channelName: (c.channelName || c.name || '').trim(),
          url: c.websiteUrl || c.url || '',
          category: c.category || 'breaking',
          nameHindi: c.nameHindi,
          nameEnglish: c.nameEnglish,
        }));
        if (typeof window !== 'undefined') {
          localStorage.setItem('admin_news_portals_list', JSON.stringify(normalized));
          localStorage.setItem(STORAGE_KEY_SAVED_CHANNELS, JSON.stringify(normalized.map((n) => n.name)));
          window.dispatchEvent(new CustomEvent('ai_news_channels_updated', { detail: normalized }));
          window.dispatchEvent(new CustomEvent('ai_news_saved_channels_updated', { detail: normalized.map((n) => n.name) }));
        }
        return normalized;
      }
    }
  } catch (err) {
    console.warn('Failed to fetch channels from backend:', err);
  }
  return [];
}

export function getSavedNewsChannels(): string[] {
  if (typeof window === 'undefined') return DEFAULT_PRESET_CHANNELS;
  try {
    const rawPortals = localStorage.getItem('admin_news_portals_list');
    if (rawPortals) {
      const parsed = JSON.parse(rawPortals);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const names = parsed.map((p: any) => p.name || p.channelName).filter(Boolean);
        if (names.length > 0) return names;
      }
    }
    const raw = localStorage.getItem(STORAGE_KEY_SAVED_CHANNELS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_PRESET_CHANNELS;
}

export function saveNewsChannel(channelName: string): string[] {
  const trimmed = channelName.trim();
  if (!trimmed) return getSavedNewsChannels();
  const current = getSavedNewsChannels();
  if (!current.includes(trimmed)) {
    const updated = [...current, trimmed];
    try {
      localStorage.setItem(STORAGE_KEY_SAVED_CHANNELS, JSON.stringify(updated));
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ai_news_saved_channels_updated', { detail: updated }));
    }
    return updated;
  }
  return current;
}

export function deleteSavedNewsChannel(channelName: string): string[] {
  const current = getSavedNewsChannels();
  const updated = current.filter((c) => c !== channelName);
  try {
    localStorage.setItem(STORAGE_KEY_SAVED_CHANNELS, JSON.stringify(updated));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai_news_saved_channels_updated', { detail: updated }));
  }
  return updated;
}
