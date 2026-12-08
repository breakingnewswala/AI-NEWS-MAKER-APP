// Custom Frames Cloud & Local Storage Manager
// Enables uploading, naming, persisting and applying 4:5 Custom Frames

export interface CustomFrame {
  id: string;
  userId?: string;
  name: string;
  assetUrl: string;
  headerUrl?: string;
  footerUrl?: string;
  frameType?: 'full_4_5' | 'full_1_1' | 'full_9_16' | 'single_frame' | 'header_footer';
  aspectRatio: '4:5' | '1:1' | '9:16';
  createdAt: number;
}

export type CustomFrameItem = CustomFrame;

const STORAGE_KEY = 'ai_news_custom_frames_v1';
const STORAGE_KEY_ACTIVE = 'ai_news_active_custom_frame_id';

export function getLocalCustomFrames(userId?: string): CustomFrame[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const filtered = list.filter(
      (f: any) =>
        f &&
        f.name !== 'My 4x5 Custom Frame' &&
        f.name !== 'माय 4:5 मास्टर फ्रेम' &&
        !f.name?.toLowerCase()?.includes('my 4x5 custom') &&
        !f.name?.toLowerCase()?.includes('मास्टर फ्रेम') &&
        !f.name?.toLowerCase()?.includes('master frame')
    );
    if (!userId) return filtered;
    const cleanId = userId.toLowerCase().trim();
    return filtered.filter((f) => !f.userId || f.userId.toLowerCase().trim() === cleanId || f.userId === 'general');
  } catch {
    return [];
  }
}

export const getCustomFrames = getLocalCustomFrames;

export async function fetchCustomFrames(userId?: string): Promise<CustomFrame[]> {
  try {
    const url = userId ? `/api/custom-frames?userId=${encodeURIComponent(userId)}` : '/api/custom-frames';
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.frames)) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.frames));
        }
        return data.frames;
      }
    }
  } catch (e) {
    console.warn('Failed to fetch custom frames from cloud:', e);
  }
  return getLocalCustomFrames(userId);
}

export async function saveCustomFrameToCloud(frame: {
  name: string;
  assetUrl: string;
  headerUrl?: string;
  footerUrl?: string;
  frameType?: 'full_4_5' | 'full_1_1' | 'full_9_16' | 'single_frame' | 'header_footer';
  aspectRatio?: '4:5' | '1:1' | '9:16';
  userId?: string;
}): Promise<CustomFrame | null> {
  const ratio: '4:5' | '1:1' | '9:16' = frame.aspectRatio || '4:5';
  const defaultFrameType =
    frame.headerUrl || frame.footerUrl
      ? 'header_footer'
      : ratio === '1:1'
      ? 'full_1_1'
      : ratio === '9:16'
      ? 'full_9_16'
      : 'full_4_5';
  const newFrame: CustomFrame = {
    id: `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: frame.name.trim() || `कस्टम ${ratio} फ्रेम`,
    assetUrl: frame.assetUrl || frame.headerUrl || frame.footerUrl || '',
    headerUrl: frame.headerUrl,
    footerUrl: frame.footerUrl,
    frameType: frame.frameType || defaultFrameType,
    userId: frame.userId || 'general',
    aspectRatio: ratio,
    createdAt: Date.now(),
  };

  const existing = getLocalCustomFrames();
  const updated = [newFrame, ...existing.filter((f) => f.id !== newFrame.id)];
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('ai_news_custom_frames_updated', { detail: newFrame }));
  }

  try {
    const res = await fetch('/api/custom-frames', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newFrame),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.frame) {
        return data.frame;
      }
    }
  } catch (e) {
    console.warn('Failed to save custom frame to backend:', e);
  }

  return newFrame;
}

export function saveCustomFrame(data: {
  userId?: string;
  name: string;
  assetUrl: string;
  headerUrl?: string;
  footerUrl?: string;
  frameType?: 'full_4_5' | 'full_1_1' | 'full_9_16' | 'single_frame' | 'header_footer';
  aspectRatio?: '4:5' | '1:1' | '9:16';
}): CustomFrameItem {
  const ratio: '4:5' | '1:1' | '9:16' = data.aspectRatio || '4:5';
  const defaultFrameType =
    data.headerUrl || data.footerUrl
      ? 'header_footer'
      : ratio === '1:1'
      ? 'full_1_1'
      : ratio === '9:16'
      ? 'full_9_16'
      : 'full_4_5';
  const frame: CustomFrameItem = {
    id: `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: data.name.trim() || `कस्टम ${ratio} फ्रेम`,
    assetUrl: data.assetUrl || data.headerUrl || data.footerUrl || '',
    headerUrl: data.headerUrl,
    footerUrl: data.footerUrl,
    frameType: data.frameType || defaultFrameType,
    userId: data.userId || 'general',
    aspectRatio: ratio,
    createdAt: Date.now(),
  };

  const existing = getLocalCustomFrames();
  const updated = [frame, ...existing.filter((f) => f.id !== frame.id)];
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    localStorage.setItem(STORAGE_KEY_ACTIVE, frame.id);
    window.dispatchEvent(new CustomEvent('ai_news_custom_frames_updated', { detail: frame }));
  }

  // Also sync to cloud asynchronously
  fetch('/api/custom-frames', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(frame),
  }).catch((e) => console.warn('Cloud frame sync background fail:', e));

  return frame;
}

export function deleteCustomFrame(id: string): void {
  deleteCustomFrameFromCloud(id);
}

export async function deleteCustomFrameFromCloud(id: string): Promise<void> {
  const existing = getLocalCustomFrames();
  const updated = existing.filter((f) => f.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    const active = localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (active === id) {
      localStorage.removeItem(STORAGE_KEY_ACTIVE);
    }
    window.dispatchEvent(new CustomEvent('ai_news_custom_frames_updated'));
  }
  try {
    await fetch(`/api/custom-frames/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch (e) {
    console.warn('Failed to delete custom frame from backend:', e);
  }
}

export function getActiveCustomFrameId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY_ACTIVE) || null;
}

export function setActiveCustomFrameId(frameId: string | null): void {
  if (typeof window === 'undefined') return;
  if (!frameId) {
    localStorage.removeItem(STORAGE_KEY_ACTIVE);
  } else {
    localStorage.setItem(STORAGE_KEY_ACTIVE, frameId);
  }
  window.dispatchEvent(new CustomEvent('ai_news_custom_frames_updated'));
}

export function getActiveCustomFrame(userEmailOrId?: string): CustomFrameItem | null {
  const activeId = getActiveCustomFrameId();
  if (!activeId) return null;
  const frames = getLocalCustomFrames(userEmailOrId);
  return frames.find((f) => f.id === activeId) || null;
}

const FRAME_CATEGORY_HINDI_MAP: Record<string, string> = {
  'My Frames': 'मेरी फ़्रेम्स',
  'Custom Frame': 'मेरी फ़्रेम्स',
  'Custom Frames': 'कस्टम फ़्रेम्स',
  'Regular Frame': 'नियमित फ़्रेम्स',
  'Regular Frames': 'नियमित फ़्रेम्स',
  'Breaking News': 'ब्रेकिंग न्यूज़',
  'Double Window': 'डबल विंडो',
  'Two Window': 'डबल विंडो',
  'Special Report': 'विशेष रिपोर्ट',
  'Suvichar': 'सुविचार',
  'Quote': 'सुविचार / कोट्स',
  'Festival': 'त्योहार / विशेष',
  'Political': 'राजनीति',
  'Sports': 'खेल',
  'Entertainment': 'मनोरंजन',
  'VIP': 'वीआईपी फ़्रेम्स',
  'PRO': 'प्रो फ़्रेम्स',
  'TEST_FRAMES': 'टेस्ट फ़्रेम्स (एडमिन)',
};

export function getFrameCategoryHindiLabel(category: string): string {
  const clean = String(category || '').trim();
  if (!clean) return 'अन्य फ़्रेम्स';
  return FRAME_CATEGORY_HINDI_MAP[clean] || clean;
}
