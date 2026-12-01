import { NewsDraft, NewsCardData } from '../types';
import { getApiUrl } from './cloudUrl';

const STORAGE_KEY_DRAFTS = 'ai_news_maker_saved_drafts_v1';

function getActiveDraftUserEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem('reporter_auth_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      return (parsed?.email || '').toLowerCase().trim();
    }
  } catch {}
  return '';
}

function getScopedDraftsStorageKey(email?: string): string {
  const clean = (email !== undefined ? email : getActiveDraftUserEmail()).toLowerCase().trim();
  return clean ? `${STORAGE_KEY_DRAFTS}_${clean}` : STORAGE_KEY_DRAFTS;
}

// Initial sample drafts to showcase the feature seamlessly
const DEFAULT_SAMPLE_DRAFTS: NewsDraft[] = [
  {
    id: 'draft-sample-1',
    title: 'सड़क सुरक्षा विशेष अभियान: प्रशासन सख्त',
    headline: 'शहडोल: नेशनल हाईवे पर चेकिंग अभियान तेज, ओवरलोडिंग पर भारी जुर्माना',
    category: 'प्रशासन',
    location: 'शहडोल, मप्र',
    summary: 'शहडोल जिले में यातायात नियमों के उल्लंघन पर पुलिस एवं परिवहन विभाग ने संयुक्त कार्रवाई की। नेशनल हाईवे पर चलने वाले भारी वाहनों की सघन जांच की गई।\n\nनियम तोड़ने वाले 25 से अधिक वाहनों पर चालानी कार्रवाई कर जुर्माना वसूला गया।',
    anchorScript: 'नमस्कार, मैं ब्रेकिंग न्यूज़ से। शहडोल से बड़ी खबर जहां नेशनल हाईवे पर प्रशासन ने अवैध ओवरलोडिंग और तेज रफ्तार वाहनों के खिलाफ बड़ा अभियान छेड़ दिया है। कई वाहनों पर जुर्माना लगाया गया है। आइए देखते हैं पूरी रिपोर्ट।',
    tags: ['#शहडोल', '#सड़कसुरक्षा', '#प्रशासन', '#BreakingNews', '#AINewsMaker'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600&auto=format&fit=crop&q=80',
    createdAt: Date.now() - 3600000 * 5,
    updatedAt: Date.now() - 3600000 * 5,
    cardData: {
      templateId: 'graphic_001',
      frameDesign: 'classic_breaking',
      headline: 'शहडोल: नेशनल हाईवे पर चेकिंग अभियान तेज, ओवरलोडिंग पर भारी जुर्माना',
      formattedHeadline: 'शहडोल: नेशनल हाईवे पर [yellow]चेकिंग अभियान तेज[/yellow], ओवरलोडिंग पर भारी जुर्माना',
      highlightWords: ['चेकिंग अभियान तेज'],
      location: 'शहडोल, मप्र',
      date: 'आज की ताज़ा ख़बर',
      category: 'प्रशासन',
      summary: 'शहडोल जिले में यातायात नियमों के उल्लंघन पर पुलिस एवं परिवहन विभाग ने संयुक्त कार्रवाई की।',
      photoUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600&auto=format&fit=crop&q=80',
    } as any,
  },
  {
    id: 'draft-sample-2',
    title: 'कृषि विकास योजना: किसानों को अनुदान',
    headline: 'मध्य प्रदेश: सोलर पंप योजना पर 80% तक सब्सिडी, किसानों में खुशी की लहर',
    category: 'विकास',
    location: 'भोपाल, मप्र',
    summary: 'मध्य प्रदेश सरकार ने किसानों की सिंचाई सुविधा को सुगम बनाने के लिए सोलर पंप योजना के तहत भारी अनुदान की घोषणा की है।\n\nकृषि मंत्री ने कहा कि योजना से बिजली बिल का खर्च शून्य होगा और किसानों की आय में बढ़ोतरी होगी।',
    anchorScript: 'नमस्कार, किसानों के लिए बड़ी खुशखबरी। मध्य प्रदेश में सोलर पंप लगाने पर सरकार 80% तक की भारी सब्सिडी दे रही है। योजना का लाभ लेने के लिए किसान तुरंत ऑनलाइन आवेदन कर सकते हैं।',
    tags: ['#किसान', '#सोलरपंप', '#मध्यप्रदेश', '#विकास', '#AINewsMaker'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=600&auto=format&fit=crop&q=80',
    createdAt: Date.now() - 3600000 * 24,
    updatedAt: Date.now() - 3600000 * 24,
    cardData: {
      templateId: 'graphic_002',
      frameDesign: 'modern_red',
      headline: 'मध्य प्रदेश: सोलर पंप योजना पर 80% तक सब्सिडी, किसानों में खुशी की लहर',
      formattedHeadline: 'मध्य प्रदेश: सोलर पंप योजना पर [yellow]80% सब्सिडी[/yellow], किसानों में खुशी',
      highlightWords: ['80% सब्सिडी'],
      location: 'भोपाल, मप्र',
      date: 'विशेष रिपोर्ट',
      category: 'विकास',
      summary: 'मध्य प्रदेश सरकार ने किसानों की सिंचाई सुविधा के लिए सोलर पंप योजना शुरू की।',
      photoUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=600&auto=format&fit=crop&q=80',
    } as any,
  }
];

export function getSavedDrafts(email?: string): NewsDraft[] {
  if (typeof window === 'undefined') return DEFAULT_SAMPLE_DRAFTS;
  try {
    const key = getScopedDraftsStorageKey(email);
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_SAMPLE_DRAFTS));
      return DEFAULT_SAMPLE_DRAFTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_SAMPLE_DRAFTS;
  } catch (err) {
    console.error('Error reading drafts from localStorage:', err);
    return DEFAULT_SAMPLE_DRAFTS;
  }
}

export function saveDraft(
  cardData: NewsCardData,
  extraMeta?: {
    title?: string;
    anchorScript?: string;
    tags?: string[];
    thumbnailUrl?: string;
    existingDraftId?: string;
  }
): NewsDraft {
  const drafts = getSavedDrafts();
  const now = Date.now();
  const draftId = extraMeta?.existingDraftId || `draft-${now}-${Math.random().toString(36).substring(2, 6)}`;
  
  const title = extraMeta?.title || cardData.headline || 'अनाम न्यूज़ ड्राफ्ट';
  const headline = cardData.headline || 'ताज़ा समाचार हेडलाइन';
  const category = cardData.category || 'अन्य';
  const location = cardData.location || '';
  const summary = cardData.summary || '';
  const anchorScript = extraMeta?.anchorScript || '';
  const tags = extraMeta?.tags || ['#BreakingNews', '#HindiNews', '#AINewsMaker'];
  const thumbnailUrl = extraMeta?.thumbnailUrl || cardData.photoUrl || '';

  const newDraft: NewsDraft = {
    id: draftId,
    title,
    headline,
    category,
    location,
    summary,
    anchorScript,
    tags,
    cardData: { ...cardData },
    thumbnailUrl,
    createdAt: now,
    updatedAt: now,
  };

  const existingIdx = drafts.findIndex((d) => d.id === draftId);
  let updatedDrafts: NewsDraft[];
  if (existingIdx >= 0) {
    newDraft.createdAt = drafts[existingIdx].createdAt;
    updatedDrafts = [...drafts];
    updatedDrafts[existingIdx] = newDraft;
  } else {
    updatedDrafts = [newDraft, ...drafts];
  }

  if (typeof window !== 'undefined') {
    try {
      const key = getScopedDraftsStorageKey();
      localStorage.setItem(key, JSON.stringify(updatedDrafts));
      window.dispatchEvent(new CustomEvent('ai_news_drafts_updated', { detail: updatedDrafts }));
      // Background async sync with server
      const userEmail = getActiveDraftUserEmail();
      fetch(getApiUrl('/api/drafts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userEmail ? { ...newDraft, userEmail } : newDraft),
      }).catch((e) => console.log('Draft server sync deferred:', e));
    } catch (err) {
      console.error('Error saving draft:', err);
    }
  }

  return newDraft;
}

export function saveVideoDraft(
  videoData: any,
  extraMeta?: {
    title?: string;
    existingDraftId?: string;
  }
): NewsDraft {
  const drafts = getSavedDrafts();
  const now = Date.now();
  const draftId = extraMeta?.existingDraftId || `video-draft-${now}-${Math.random().toString(36).substring(2, 6)}`;
  
  const title = extraMeta?.title || videoData.headline1 || 'वीडियो प्रोजेक्ट ड्राफ्ट';
  const headline = videoData.headline1 || videoData.videoCaption || 'ताज़ा वीडियो समाचार';
  const category = 'वीडियो';
  const location = videoData.location || '';
  const summary = videoData.videoCaption || '';
  const tags = ['#VideoNews', '#Reels', '#AINewsMaker'];
  const thumbnailUrl = videoData.channelLogoUrl || '';

  const newDraft: NewsDraft = {
    id: draftId,
    title,
    headline,
    category,
    location,
    summary,
    tags,
    draftType: 'video',
    videoData: { ...videoData },
    thumbnailUrl,
    createdAt: now,
    updatedAt: now,
  };

  const existingIdx = drafts.findIndex((d) => d.id === draftId);
  let updatedDrafts: NewsDraft[];
  if (existingIdx >= 0) {
    newDraft.createdAt = drafts[existingIdx].createdAt;
    updatedDrafts = [...drafts];
    updatedDrafts[existingIdx] = newDraft;
  } else {
    updatedDrafts = [newDraft, ...drafts];
  }

  if (typeof window !== 'undefined') {
    try {
      const key = getScopedDraftsStorageKey();
      localStorage.setItem(key, JSON.stringify(updatedDrafts));
      window.dispatchEvent(new CustomEvent('ai_news_drafts_updated', { detail: updatedDrafts }));
      const userEmail = getActiveDraftUserEmail();
      fetch(getApiUrl('/api/drafts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userEmail ? { ...newDraft, userEmail } : newDraft),
      }).catch(() => {});
    } catch (err) {
      console.error('Error saving video draft to localStorage:', err);
    }
  }

  return newDraft;
}

export function deleteDraft(id: string): void {
  const drafts = getSavedDrafts();
  const filtered = drafts.filter((d) => d.id !== id);
  if (typeof window !== 'undefined') {
    try {
      const key = getScopedDraftsStorageKey();
      localStorage.setItem(key, JSON.stringify(filtered));
      window.dispatchEvent(new CustomEvent('ai_news_drafts_updated', { detail: filtered }));
      fetch(getApiUrl(`/api/drafts/${encodeURIComponent(id)}`), { method: 'DELETE' }).catch((e) =>
        console.log('Draft server delete deferred:', e)
      );
    } catch (err) {
      console.error('Error deleting draft:', err);
    }
  }
}

export async function syncDraftsFromCloud(email?: string): Promise<NewsDraft[]> {
  const cleanEmail = (email || getActiveDraftUserEmail()).toLowerCase().trim();
  const localDrafts = getSavedDrafts(cleanEmail);
  if (typeof window === 'undefined' || !cleanEmail) return localDrafts;
  try {
    const res = await fetch(getApiUrl('/api/drafts'));
    if (!res.ok) return localDrafts;
    const data = await res.json();
    const remoteDrafts: NewsDraft[] = Array.isArray(data?.drafts)
      ? data.drafts
      : Array.isArray(data)
        ? data
        : [];

    const byId = new Map<string, NewsDraft>();
    for (const d of remoteDrafts) {
      if (d && d.id) byId.set(d.id, d);
    }
    for (const d of localDrafts) {
      if (!d || !d.id) continue;
      // Only retain local drafts not on server if user-created or sample fallback when server has none
      if (d.id.startsWith('draft-sample-') && remoteDrafts.length > 0) continue;
      const existing = byId.get(d.id);
      if (!existing || (d.updatedAt || 0) > (existing.updatedAt || 0)) {
        byId.set(d.id, d);
      }
    }

    const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const finalDrafts = merged.length > 0 ? merged : DEFAULT_SAMPLE_DRAFTS;
    localStorage.setItem(getScopedDraftsStorageKey(cleanEmail), JSON.stringify(finalDrafts));
    window.dispatchEvent(new CustomEvent('ai_news_drafts_updated', { detail: finalDrafts }));
    return finalDrafts;
  } catch (err) {
    console.warn('Drafts cloud sync skipped:', err);
    return localDrafts;
  }
}

export function getDraftById(id: string): NewsDraft | undefined {
  const drafts = getSavedDrafts();
  return drafts.find((d) => d.id === id);
}

export function getLatestVideoDraft(): any | null {
  const drafts = getSavedDrafts();
  const videoDraft = drafts.find((d) => d.draftType === 'video' && d.videoData);
  return videoDraft ? videoDraft.videoData : null;
}
