// Centralized Dynamic Category Manager for AI News Maker
// Single Source of Truth for Home Feed, Video Feed, RSS Dashboard, and Web Links Dashboard
import { getApiUrl, getAuthHeaders } from './apiConfig';
import { STATE_CATEGORY_PRESETS, resolveDistrictsForState, stripCategoryDecorations } from './indiaStatesDistricts';

export interface CategoryItem {
  id: string;
  name: string;
  isActive: boolean;
  order?: number;
  subCategories?: string[];
}

const BASE_NON_STATE_CATEGORIES: CategoryItem[] = [
  { id: 'breaking', name: '⚡ ब्रेकिंग न्यूज़', isActive: true, order: 1 },
  { id: 'politics', name: '🏛️ राजनीति व चुनाव', isActive: true, order: 2 },
  { id: 'national', name: '🇮🇳 देश / राष्ट्रीय', isActive: true, order: 4 },
  { id: 'tech', name: '💻 टेक्नोलॉजी', isActive: true, order: 37 },
  { id: 'business', name: '📈 कारोबार व व्यापार', isActive: true, order: 38 },
  { id: 'sports', name: '🏏 खेल', isActive: true, order: 39 },
  { id: 'entertainment', name: '🎬 मनोरंजन', isActive: true, order: 40, subCategories: ['बॉलीवुड', 'हॉलीवुड', 'टीवी व ओटीटी', 'संगीत'] },
  { id: 'crime', name: '🚨 क्राइम / अपराध', isActive: true, order: 41 },
  { id: 'accident', name: '🚨 हादसा व दुर्घटना', isActive: true, order: 42 },
  { id: 'agriculture', name: '🌾 खेती-किसानी', isActive: true, order: 43 },
  { id: 'health', name: '🏥 स्वास्थ्य', isActive: true, order: 44 },
  { id: 'special', name: '📑 विशेष रिपोर्ट', isActive: true, order: 45 },
];

export const DEFAULT_PRESET_CATEGORIES: CategoryItem[] = [
  ...BASE_NON_STATE_CATEGORIES,
  ...STATE_CATEGORY_PRESETS.map((s) => ({
    id: s.id,
    name: s.name,
    isActive: true,
    order: s.order,
    subCategories: resolveDistrictsForState(s.name),
  })),
].sort((a, b) => (a.order || 999) - (b.order || 999));

export function mergeWithDefaultCategories(existing: CategoryItem[]): CategoryItem[] {
  const list = Array.isArray(existing) ? existing.map((c) => ({ ...c })) : [];
  const byId = new Set(list.map((c) => c.id));
  const byCleanName = new Set(list.map((c) => stripCategoryDecorations(c.name).toLowerCase()));

  // Ensure existing categories preserve or receive default subCategories if they match a state
  for (const cat of list) {
    if (!Array.isArray(cat.subCategories) || cat.subCategories.length === 0) {
      const dists = resolveDistrictsForState(cat.name || cat.id);
      if (dists.length > 0) {
        cat.subCategories = dists;
      } else {
        const presetMatch = DEFAULT_PRESET_CATEGORIES.find((p) => p.id === cat.id);
        if (presetMatch?.subCategories?.length) {
          cat.subCategories = [...presetMatch.subCategories];
        }
      }
    }
  }

  for (const preset of DEFAULT_PRESET_CATEGORIES) {
    const cleanPreset = stripCategoryDecorations(preset.name).toLowerCase();
    if (!byId.has(preset.id) && !byCleanName.has(cleanPreset)) {
      list.push({ ...preset, order: preset.order ?? list.length + 1 });
      byId.add(preset.id);
      byCleanName.add(cleanPreset);
    }
  }
  return list;
}

const STORAGE_KEY_CATEGORIES_V2 = 'ai_news_unified_categories_v2';
const STORAGE_KEY_LEGACY_LIST = 'ai_news_unified_categories_list';

function slugify(name: string): string {
  const clean = name.trim().toLowerCase().replace(/[^a-zA-Z0-9\u0900-\u097F]/g, '-').replace(/-+/g, '-');
  return clean || `cat-${Date.now()}`;
}

export async function syncCategoriesFromBackend(): Promise<CategoryItem[]> {
  if (typeof window === 'undefined') return DEFAULT_PRESET_CATEGORIES;
  try {
    const res = await fetch(getApiUrl('/api/categories'));
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        const merged = mergeWithDefaultCategories(data.categories);
        localStorage.setItem(STORAGE_KEY_CATEGORIES_V2, JSON.stringify(merged));
        const names = merged.filter((c: any) => c.isActive !== false).map((c: any) => c.name);
        localStorage.setItem(STORAGE_KEY_LEGACY_LIST, JSON.stringify(names));
        window.dispatchEvent(new CustomEvent('ai_news_categories_updated', { detail: merged }));
        return merged;
      }
    }
  } catch (err) {
    console.warn('syncCategoriesFromBackend notice:', err);
  }
  return getAllCategories();
}

// Auto-trigger background sync on startup and window focus
if (typeof window !== 'undefined') {
  syncCategoriesFromBackend().catch(() => {});
  window.addEventListener('focus', () => {
    syncCategoriesFromBackend().catch(() => {});
  });
}

export function getAllCategories(): CategoryItem[] {
  if (typeof window === 'undefined') return DEFAULT_PRESET_CATEGORIES;
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_CATEGORIES_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return mergeWithDefaultCategories(parsed);
      }
    }

    // Check legacy string list migration
    const legacy = localStorage.getItem(STORAGE_KEY_LEGACY_LIST);
    if (legacy) {
      const parsedLegacy: string[] = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        const migrated: CategoryItem[] = parsedLegacy.map((name, idx) => ({
          id: slugify(name),
          name: name.trim(),
          isActive: true,
          order: idx + 1,
        }));
        saveAllCategories(migrated);
        return migrated;
      }
    }
  } catch (err) {
    console.warn('Failed to load categories from storage', err);
  }
  return DEFAULT_PRESET_CATEGORIES;
}

export function getActiveCategories(): CategoryItem[] {
  return getAllCategories().filter((c) => c.isActive !== false);
}

export function saveAllCategories(categories: CategoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES_V2, JSON.stringify(categories));
    // Keep legacy string list in sync
    const names = categories.filter((c) => c.isActive !== false).map((c) => c.name);
    localStorage.setItem(STORAGE_KEY_LEGACY_LIST, JSON.stringify(names));
    localStorage.setItem('ai_news_rss_categories_list', JSON.stringify(names));
    localStorage.setItem('ai_news_web_categories_list', JSON.stringify(names));

    window.dispatchEvent(new CustomEvent('ai_news_categories_updated', { detail: categories }));

    // Authoritative backend persistence with admin auth headers
    let adminEmail = '';
    try {
      const savedUser = localStorage.getItem('ai_news_reporter_user');
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);
        adminEmail = parsedUser?.email || '';
      }
    } catch {}
    fetch(getApiUrl('/api/categories'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...(adminEmail ? { 'x-admin-email': adminEmail, 'x-user-email': adminEmail, 'x-user-role': 'admin', 'x-admin-key': 'master-admin' } : {}),
      },
      body: JSON.stringify({ categories }),
    }).catch((e) => console.warn('Failed to sync categories to backend:', e));
  } catch (err) {
    console.error('Failed to save categories', err);
  }
}

export function addCategory(name: string): CategoryItem {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Category name cannot be empty');

  const categories = getAllCategories();
  const existing = categories.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  if (existing) {
    if (!existing.isActive) {
      existing.isActive = true;
      saveAllCategories(categories);
    }
    return existing;
  }

  const newCat: CategoryItem = {
    id: slugify(trimmed),
    name: trimmed,
    isActive: true,
    order: categories.length + 1,
  };

  const updated = [...categories, newCat];
  saveAllCategories(updated);
  return newCat;
}

export function updateCategoryName(id: string, newName: string): CategoryItem | null {
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('Category name cannot be empty');

  const categories = getAllCategories();
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  categories[idx].name = trimmed;
  saveAllCategories(categories);
  return categories[idx];
}

export function toggleCategoryStatus(id: string): CategoryItem | null {
  const categories = getAllCategories();
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  categories[idx].isActive = !categories[idx].isActive;
  saveAllCategories(categories);
  return categories[idx];
}

export function deleteCategoryItem(id: string): boolean {
  const categories = getAllCategories();
  if (categories.length <= 1) return false;

  const updated = categories.filter((c) => c.id !== id);
  saveAllCategories(updated);
  return true;
}

export function moveCategoryOrder(id: string, direction: 'up' | 'down'): CategoryItem[] {
  const categories = [...getAllCategories()];
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) return categories;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= categories.length) return categories;
  const temp = categories[idx];
  categories[idx] = categories[targetIdx];
  categories[targetIdx] = temp;
  const reindexed = categories.map((c, i) => ({ ...c, order: i + 1 }));
  saveAllCategories(reindexed);
  return reindexed;
}

export function getSubCategoriesForCategory(catIdOrName: string): string[] {
  const cleanTarget = stripCategoryDecorations(catIdOrName).toLowerCase();
  if (!cleanTarget) return [];
  const all = getAllCategories();
  const found = all.find(
    (c) =>
      c.id === catIdOrName ||
      c.name === catIdOrName ||
      stripCategoryDecorations(c.name).toLowerCase() === cleanTarget
  );
  if (found && Array.isArray(found.subCategories) && found.subCategories.length > 0) {
    return found.subCategories;
  }
  return resolveDistrictsForState(catIdOrName);
}

export function addSubCategory(catIdOrName: string, subName: string): CategoryItem[] {
  const trimmed = subName.trim();
  if (!trimmed) throw new Error('Sub-category name cannot be empty');
  const categories = getAllCategories();
  const cleanTarget = stripCategoryDecorations(catIdOrName).toLowerCase();
  const idx = categories.findIndex(
    (c) => c.id === catIdOrName || c.name === catIdOrName || stripCategoryDecorations(c.name).toLowerCase() === cleanTarget
  );
  if (idx === -1) return categories;
  const existingSubs = Array.isArray(categories[idx].subCategories) ? [...categories[idx].subCategories!] : [];
  if (!existingSubs.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
    existingSubs.push(trimmed);
  }
  categories[idx] = { ...categories[idx], subCategories: existingSubs };
  saveAllCategories(categories);
  return categories;
}

export function updateSubCategoryName(catIdOrName: string, oldName: string, newName: string): CategoryItem[] {
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('Sub-category name cannot be empty');
  const categories = getAllCategories();
  const cleanTarget = stripCategoryDecorations(catIdOrName).toLowerCase();
  const idx = categories.findIndex(
    (c) => c.id === catIdOrName || c.name === catIdOrName || stripCategoryDecorations(c.name).toLowerCase() === cleanTarget
  );
  if (idx === -1) return categories;
  const existingSubs = Array.isArray(categories[idx].subCategories) ? [...categories[idx].subCategories!] : [];
  categories[idx] = {
    ...categories[idx],
    subCategories: existingSubs.map((s) => (s === oldName ? trimmed : s)),
  };
  saveAllCategories(categories);
  return categories;
}

export function deleteSubCategory(catIdOrName: string, subName: string): CategoryItem[] {
  const categories = getAllCategories();
  const cleanTarget = stripCategoryDecorations(catIdOrName).toLowerCase();
  const idx = categories.findIndex(
    (c) => c.id === catIdOrName || c.name === catIdOrName || stripCategoryDecorations(c.name).toLowerCase() === cleanTarget
  );
  if (idx === -1) return categories;
  const existingSubs = Array.isArray(categories[idx].subCategories) ? [...categories[idx].subCategories!] : [];
  categories[idx] = {
    ...categories[idx],
    subCategories: existingSubs.filter((s) => s !== subName),
  };
  saveAllCategories(categories);
  return categories;
}
