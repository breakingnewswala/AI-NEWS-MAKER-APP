import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  RefreshCw,
  Sparkles,
  Lock,
  Crown,
  Search,
  Check,
  Zap,
  Eye,
  ToggleLeft,
  ToggleRight,
  Edit2,
  Save,
  X,
  Coins,
  Plus,
  Folder,
  Layers,
  Upload,
  Image as ImageIcon,
  Layout,
  ExternalLink,
  MapPin,
  Calendar,
  Camera,
  Filter,
  Trash2,
  Youtube,
  Facebook,
  Instagram,
  Twitter,
} from 'lucide-react';
import aiNewsMakerLogo from '../assets/ai_news_maker_logo.png';
import {
  GraphicPlanCategory,
  getAllTemplateConfigs,
  getTemplateConfig,
  saveTemplateConfig,
  TemplatePlanConfig,
  DEFAULT_TEMPLATE_PLAN_CONFIGS,
  FRAME_CATEGORIES,
  FrameCategory,
  getCascadingAllowedPlans,
} from '../lib/graphicTemplatesRegistry';
import { getEffectiveFrameOptions, FrameOption } from '../lib/HeaderDesigns';
import { DynamicFrameTemplate } from '../types/dynamicFrame';
import { fetchDynamicFramesFromApi, getLocalDynamicFrames, saveDynamicFrameToApi, deleteDynamicFrameFromApi, normalizeDynamicFrame, getAssetLibraryItemById } from '../lib/dynamicFramesManager';
import { getAuthToken } from '../lib/apiConfig';
import { getUserFeatureEntitlements, getAdminSelectedUserEmail, setAdminSelectedUserEmail } from '../lib/userPlanManager';

export const CANONICAL_FRAME_CATEGORIES = [
  'TEST_FRAMES',
  'Regular Frames',
  'Package Frames',
  'Special Frames',
  'Super Breaking',
  'Text Breaking',
  'बयानबाजी',
  'Suvichar',
  'Health',
  'Bollywood',
  'Bonus Frames',
  'Custom Frames',
] as const;

export type CanonicalFrameCategory = (typeof CANONICAL_FRAME_CATEGORIES)[number];

export const CATEGORY_HINDI_MAP: Record<CanonicalFrameCategory, string> = {
  'TEST_FRAMES': 'TEST FRAMES',
  'Regular Frames': 'रेगुलर फ्रेम',
  'Package Frames': 'पैकेज फ्रेम',
  'Super Breaking': 'सुपर ब्रेकिंग',
  'Text Breaking': 'टेक्स्ट ब्रेकिंग',
  'बयानबाजी': 'बयानबाजी',
  'Suvichar': 'सुविचार (Suvichar)',
  'Health': 'हेल्थ (Health)',
  'Bollywood': 'एंटरटेनमेंट',
  'Special Frames': 'स्पेशल फ्रेम',
  'Bonus Frames': 'बोनस फ्रेम',
  'Custom Frames': 'कस्टम फ्रेम',
};

export function normalizeToCanonicalCategory(cat?: string): CanonicalFrameCategory {
  if (!cat) return 'Regular Frames';
  const c = cat.trim();
  if (c === 'TEST_FRAMES' || c === 'Test Frames' || c === 'Test Frame' || c === 'TEST FRAMES' || c === 'टेस्ट फ्रेम') return 'TEST_FRAMES';
  if (c === 'Regular Frame' || c === 'Regular Frames' || c === 'रेगुलर फ्रेम') return 'Regular Frames';
  if (c === 'Story Frame' || c === 'Story Frames' || c === 'स्टोरी फ्रेम') return 'Regular Frames';
  if (c === 'Package Frame' || c === 'Package Frames' || c === 'पैकेज फ्रेम') return 'Package Frames';
  if (c === 'Super Breaking Frame' || c === 'Super Breaking' || c === 'सुपर ब्रेकिंग') return 'Super Breaking';
  if (c === 'Text Breaking Frame' || c === 'Text Breaking' || c === 'टेक्स्ट ब्रेकिंग') return 'Text Breaking';
  if (c === 'बयानबाज़ी फ्रेम' || c === 'बयानबाजी' || c === 'बयानबाज़ी') return 'बयानबाजी';
  if (c === 'Suvichar' || c === 'सुविचार' || c === 'सुविचार (Suvichar)') return 'Suvichar';
  if (c === 'Health' || c === 'हेल्थ' || c === 'हेल्थ (Health)') return 'Health';
  if (c === 'Bollywood' || c === 'बॉलीवुड' || c === 'बॉलीवुड (Bollywood)' || c === 'एंटरटेनमेंट' || c === 'मनोरंजन') return 'Bollywood';
  if (c === 'Special Frame' || c === 'Special Frames' || c === 'स्पेशल फ्रेम') return 'Special Frames';
  if (c === 'Bonus Frame' || c === 'Bonus Frames' || c === 'बोनस फ्रेम') return 'Bonus Frames';
  if (c === 'Custom Frame' || c === 'Custom Frames' || c === 'Sample Frame' || c === 'Sample Frames' || c === 'कस्टम फ्रेम') return 'Custom Frames';
  return 'Regular Frames';
}

interface AdminTemplatePlanManagerProps {
  isAdmin: boolean;
  onOpenStudioWithTemplate?: (templateId: string) => void;
  onEditFrame?: (frame: DynamicFrameTemplate) => void;
}

export const AdminTemplatePlanManager: React.FC<AdminTemplatePlanManagerProps> = ({
  isAdmin,
  onOpenStudioWithTemplate,
  onEditFrame,
}) => {
  const [frameOptions, setFrameOptions] = useState<FrameOption[]>([]);
  const [templateConfigs, setTemplateConfigs] = useState<Record<string, TemplatePlanConfig>>(() => getAllTemplateConfigs());
  const [dynamicFramesList, setDynamicFramesList] = useState<DynamicFrameTemplate[]>(() => {
    return getLocalDynamicFrames().filter(
      (f) => f.frameMode !== 'video' && f.frameType !== 'video'
    );
  });
  
  // Filters (Graphic Template Control: 4:5 and 1:1; 9:16 moved to dedicated Story Template Control)
  const [selectedRatio, setSelectedRatio] = useState<'all' | '4:5' | '1:1'>('all');
  const [filterPlan, setFilterPlan] = useState<'all' | GraphicPlanCategory>('all');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CanonicalFrameCategory>('all');
  
  // Modals & Feedback
  const [previewFrame, setPreviewFrame] = useState<DynamicFrameTemplate | null>(null);
  const [testingFrame, setTestingFrame] = useState<DynamicFrameTemplate | null>(null);
  const [successToast, setSuccessToast] = useState<{ id: string; msg: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempCustomName, setTempCustomName] = useState<string>('');
  const [approvingFrame, setApprovingFrame] = useState<{ id: string; name: string; currentCategory: string } | null>(null);
  const [targetApproveCategory, setTargetApproveCategory] = useState<CanonicalFrameCategory>('Regular Frames');
  const [deletingFrame, setDeletingFrame] = useState<{ id: string; name: string } | null>(null);

  const refreshFrames = () => {
    setFrameOptions(getEffectiveFrameOptions());
    setTemplateConfigs(getAllTemplateConfigs());
    const locals = getLocalDynamicFrames().filter(
      (f) => f.frameMode !== 'video' && f.frameType !== 'video'
    );
    fetchDynamicFramesFromApi({ frameType: 'graphic' })
      .then((dfs) => {
        // Exclude video frames strictly
        const graphicOnly = (dfs || []).filter(
          (f) => f.frameMode !== 'video' && f.frameType !== 'video'
        );
        const map = new Map<string, DynamicFrameTemplate>();
        locals.forEach((f) => map.set(f.id, f));
        graphicOnly.forEach((f) => map.set(f.id, f));
        setDynamicFramesList(Array.from(map.values()));
      })
      .catch(() => {
        setDynamicFramesList(locals);
      });
  };

  const [selectedUserEmail, setSelectedUserEmailState] = useState<string>(() => getAdminSelectedUserEmail());
  useEffect(() => {
    const handleSelectedUserChanged = (e: any) => {
      setSelectedUserEmailState(e?.detail?.email || getAdminSelectedUserEmail());
    };
    window.addEventListener('admin_selected_user_changed', handleSelectedUserChanged);
    return () => window.removeEventListener('admin_selected_user_changed', handleSelectedUserChanged);
  }, []);

  useEffect(() => {
    refreshFrames();
    const handleUpdate = () => refreshFrames();
    window.addEventListener('template_plans_updated', handleUpdate);
    window.addEventListener('dynamic_frames_updated', handleUpdate);
    return () => {
      window.removeEventListener('template_plans_updated', handleUpdate);
      window.removeEventListener('dynamic_frames_updated', handleUpdate);
    };
  }, []);

  const showToast = (id: string, msg: string) => {
    setSuccessToast({ id, msg });
    setTimeout(() => setSuccessToast(null), 3000);
  };

  const getEffectiveConfig = (frameId: string): TemplatePlanConfig => {
    if (templateConfigs[frameId]) return templateConfigs[frameId];
    const df = dynamicFramesList.find((d) => d.id === frameId);
    if (df) {
      const normCat = normalizeToCanonicalCategory(df.designCategory);
      return {
        allowedPlans: (df.allowedPlans as GraphicPlanCategory[]) || ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
        isActive: df.publicationStatus === 'published',
        version: `v${df.version || 1}`,
        category: normCat,
        selectedTier: df.allowedPlans?.includes('BASIC')
          ? 'BASIC'
          : df.allowedPlans?.includes('ADVANCED')
          ? 'ADVANCED'
          : df.allowedPlans?.includes('PRO')
          ? 'PRO'
          : 'VIP DESK',
        coinPrice: 0,
      };
    }
    return DEFAULT_TEMPLATE_PLAN_CONFIGS[frameId] || {
      allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
      isActive: true,
      version: 'v1.0',
      category: 'Regular Frames',
      selectedTier: 'BASIC',
      coinPrice: 0,
    };
  };

  const handleToggleActive = async (frameId: string) => {
    const current = getEffectiveConfig(frameId);
    const updated: TemplatePlanConfig = {
      ...current,
      isActive: !current.isActive,
    };
    setTemplateConfigs((prev) => ({ ...prev, [frameId]: updated }));
    saveTemplateConfig(frameId, updated);
    showToast(frameId, updated.isActive ? '✅ फ्रेम सक्रिय किया गया' : '⚠️ फ्रेम निष्क्रिय किया गया');
  };

  const handleTierChange = (frameId: string, tier: string) => {
    const current = getEffectiveConfig(frameId);
    const newAllowed = getCascadingAllowedPlans(tier);
    const updated: TemplatePlanConfig = {
      ...current,
      selectedTier: tier as any,
      allowedPlans: newAllowed,
    };
    setTemplateConfigs((prev) => ({ ...prev, [frameId]: updated }));
    saveTemplateConfig(frameId, updated);
    showToast(frameId, `✅ टियर ${tier} सेट किया गया`);
  };

  const handleCoinPriceChange = (frameId: string, coinPrice: number) => {
    const current = getEffectiveConfig(frameId);
    const updated: TemplatePlanConfig = {
      ...current,
      coinPrice: Math.max(0, coinPrice),
    };
    setTemplateConfigs((prev) => ({ ...prev, [frameId]: updated }));
    saveTemplateConfig(frameId, updated);
    showToast(frameId, `✅ कॉइन मूल्य ${coinPrice} सेट किया गया`);
  };

  const handleApproveAndPublish = async (frameId: string, category: CanonicalFrameCategory) => {
    try {
      const token = getAuthToken();
      const existing = dynamicFramesList.find((f) => f.id === frameId);
      if (!existing) {
        showToast(frameId, '⚠️ फ्रेम नहीं मिला');
        return;
      }
      const isBreakingCategory =
        category === 'Super Breaking' || category === 'Text Breaking' || category === 'Breaking Frame';
      const updated: DynamicFrameTemplate = {
        ...existing,
        designCategory: category as any,
        isTestFrame: false,
        approvalStatus: 'APPROVED',
        publicationStatus: 'published',
        approvedAt: Date.now(),
        updatedAt: Date.now(),
        ...(isBreakingCategory && existing.frameMode !== 'video' && existing.frameType !== 'video'
          ? {
              ribbonConfig: {
                ...(existing.ribbonConfig || { rotation: 0 }),
                enabled: true,
                ribbonId: existing.ribbonConfig?.ribbonId || 'speed-blue-red',
                customRibbonUrl: existing.ribbonConfig?.customRibbonUrl || '/assets/breaking_news_ribbon.svg',
                rect: existing.ribbonConfig?.rect || { x: 15, y: 60, width: 70, height: 8 },
              },
              fullStoryCalloutConfig: {
                ...(existing.fullStoryCalloutConfig || {}),
                enabled: true,
                calloutAssetId: existing.fullStoryCalloutConfig?.calloutAssetId || 'callout_breaking_news_banner',
              },
            }
          : {}),
      };
      const res = await saveDynamicFrameToApi(updated, token);
      if (res.success) {
        setDynamicFramesList((prev) => prev.map((f) => (f.id === frameId ? (res.frame || updated) : f)));
        showToast(frameId, `✅ फ्रेम स्वीकृत कर '${CATEGORY_HINDI_MAP[category] || category}' श्रेणी में प्रकाशित कर दी गई!`);
        setApprovingFrame(null);
      } else {
        showToast(frameId, `❌ फ्रेम स्वीकृति विफल: ${res.error || 'अज्ञात त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(frameId, `❌ त्रुटि: ${err?.message || 'अज्ञात'}`);
    }
  };

  const handleDeleteFrame = async (frameId: string) => {
    if (frameId === 'graphic_001') {
      alert("सुरक्षित डिफ़ॉल्ट फ्रेम 'थीम 1: प्राइम क्लासिक रेड' को हटाया नहीं जा सकता।");
      setDeletingFrame(null);
      return;
    }
    try {
      const token = getAuthToken();
      const success = await deleteDynamicFrameFromApi(frameId, token || undefined);
      if (success) {
        setDynamicFramesList((prev) => prev.filter((f) => f.id !== frameId));
        showToast(frameId, '🗑️ फ्रेम सफलतापूर्वक डिलीट की गई');
      } else {
        showToast(frameId, '❌ फ्रेम डिलीट नहीं हो सका');
      }
      setDeletingFrame(null);
    } catch {
      showToast(frameId, '❌ सर्वर कनेक्शन त्रुटि');
      setDeletingFrame(null);
    }
  };

  // Convert DynamicFrameTemplate or FrameOption to a canonical display object
  const displayItems = useMemo(() => {
    // 1. Dynamic frames (authoritative source)
    const dynamicItems = dynamicFramesList.map((df) => {
      const cfg = getEffectiveConfig(df.id);
      const isTest = (df as any).isTestFrame || df.designCategory === 'TEST_FRAMES' || df.name === '11111' || df.name === '2222' || df.id === 'df_sample_11111' || df.id === 'df_sample_2222';
      const normCat = isTest ? 'TEST_FRAMES' : normalizeToCanonicalCategory(df.designCategory);
      return {
        id: df.id,
        name: df.name,
        description: df.description || `AI जनरेटेड ${df.aspectRatio} ग्राफिक फ्रेम`,
        aspectRatio: df.aspectRatio || '4:5',
        category: normCat,
        previewUrl: df.previewImageUrl || df.primaryBackgroundAsset || df.sampleReferenceUrl || '',
        version: df.version || 1,
        allowedPlans: (cfg.allowedPlans || df.allowedPlans || ['BASIC']) as GraphicPlanCategory[],
        coinPrice: cfg.coinPrice || 0,
        isActive: cfg.isActive !== false,
        isTestFrame: isTest,
        approvalStatus: df.approvalStatus || (isTest ? 'PENDING_TEST' : 'APPROVED'),
        rawDynamicFrame: df,
      };
    });

    // 2. Static frames that aren't superseded by dynamic frames
    const dynamicIds = new Set(dynamicItems.map((d) => d.id));
    const staticItems = frameOptions
      .filter((f) => !dynamicIds.has(f.id))
      .map((f) => {
        const cfg = getEffectiveConfig(f.id);
        const normCat = normalizeToCanonicalCategory(cfg.category || f.category);
        const isStory = normCat === 'Story Frames';
        return {
          id: f.id,
          name: cfg.customName || f.name,
          description: f.description || 'क्लासिक न्यूज़ ग्राफिक फ्रेम',
          aspectRatio: (isStory ? '9:16' : '4:5') as '4:5' | '9:16' | '1:1',
          category: normCat,
          previewUrl: f.previewUrl || f.assetUrl || '',
          version: 1,
          allowedPlans: cfg.allowedPlans || ['BASIC'],
          coinPrice: cfg.coinPrice || 0,
          isActive: cfg.isActive !== false,
          isTestFrame: false,
          approvalStatus: 'APPROVED' as const,
          rawDynamicFrame: undefined,
        };
      });

    // Only return graphic aspect ratios (4:5 and 1:1); 9:16 is exclusively managed in Story Template Control
    return [...dynamicItems, ...staticItems].filter((i) => i.aspectRatio !== '9:16');
  }, [dynamicFramesList, frameOptions, templateConfigs]);

  // Unified allFrames collection
  const allFrames = displayItems;

  // Filter items by Category, Ratio and Plan Eligibility
  const filteredItems = useMemo(() => {
    return displayItems.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedRatio !== 'all' && item.aspectRatio !== selectedRatio) return false;
      if (filterPlan !== 'all' && !item.allowedPlans.includes(filterPlan)) return false;
      return true;
    });
  }, [displayItems, selectedCategory, selectedRatio, filterPlan]);

  const count4_5 = displayItems.filter((i) => i.aspectRatio === '4:5').length;
  const count1_1 = displayItems.filter((i) => i.aspectRatio === '1:1').length;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: displayItems.length };
    CANONICAL_FRAME_CATEGORIES.forEach((cat) => {
      counts[cat] = displayItems.filter((it) => it.category === cat).length;
    });
    return counts;
  }, [displayItems]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast && (
        <div className="p-3 bg-emerald-950/90 border border-emerald-500/60 rounded-xl text-xs font-bold text-emerald-200 flex items-center gap-2 shadow-lg animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast.msg}</span>
        </div>
      )}

      {/* MASTER ADMIN: SELECTED USER FEATURE ENTITLEMENT SUMMARY (Module 9) */}
      {selectedUserEmail && (() => {
        const ent = getUserFeatureEntitlements({ email: selectedUserEmail });
        return (
          <div className="p-4 bg-slate-900 border border-amber-500/50 rounded-2xl shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs sm:text-sm font-black text-amber-300">
                  🎯 चयनित उपयोगकर्ता फीचर विवरण: {ent.userName} ({ent.userEmail})
                </span>
                <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-300 font-bold">
                  {ent.accountType}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdminSelectedUserEmail('');
                  setSelectedUserEmailState('');
                }}
                className="text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                title="चयन हटाएं"
              >
                ✕ बंद करें
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1">
                <div className="text-[11px] font-bold text-emerald-400">इस उपयोगकर्ता के सक्रिय फीचर:</div>
                <ul className="text-[11px] text-slate-300 space-y-0.5 list-disc list-inside">
                  {ent.activeFeatures.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1">
                <div className="text-[11px] font-bold text-amber-400">विशेष अनुमति:</div>
                {ent.specialPermissions.length > 0 ? (
                  <ul className="text-[11px] text-slate-300 space-y-0.5 list-disc list-inside">
                    {ent.specialPermissions.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-[11px] text-slate-500 italic">कोई विशेष अनुमति नहीं</div>
                )}
              </div>

              <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1">
                <div className="text-[11px] font-bold text-rose-400">सीमित / प्रतिबंधित:</div>
                {ent.restrictedFeatures.length > 0 ? (
                  <ul className="text-[11px] text-slate-400 space-y-0.5 list-disc list-inside">
                    {ent.restrictedFeatures.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-[11px] text-emerald-400">पूर्ण एक्सेस (कोई प्रतिबंध नहीं)</div>
                )}
              </div>

              <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1.5">
                <div>
                  <span className="text-[11px] font-bold text-amber-300">वर्तमान प्लान: </span>
                  <span className="font-black text-white">{ent.planName}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  <strong>फुटर अनुमति:</strong> {ent.footerEntitlement}
                </div>
                <div className="text-[10px] text-slate-400">
                  <strong>वीडियो मोड:</strong> {ent.videoAccess}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Ratio Filters & Header Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl shadow-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedRatio('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === 'all'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>सभी अनुपात ({displayItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRatio('4:5')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === '4:5'
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <span>4:5 पोर्ट्रेट ({count4_5})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRatio('1:1')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === '1:1'
                ? 'bg-amber-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <span>1:1 स्क्वायर ({count1_1})</span>
          </button>
        </div>

        {/* Actions: Refresh (Frame creation strictly initiated via AI Frame Generator in Section D) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshFrames}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition border border-slate-700 whitespace-nowrap cursor-pointer shadow-sm"
            title="टेम्पलेट्स दोबारा लोड करें / डिफ़ॉल्ट रीसेट"
          >
            <RefreshCw className="w-3.5 h-3.5 text-purple-400" />
            <span>रिफ्रेश करें</span>
          </button>
        </div>
      </div>

      {/* Category Tabs: Order (1) All, (2) Regular Frames, (3) Package Frames, (4) Super Breaking, (5) Text Breaking, (6) बयानबाजी, (7) Special Frames, (8) Bonus Frames, (9) Custom Frames, (10) TEST FRAMES (Admin Only) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl shadow-md">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            selectedCategory === 'all'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>सभी ({categoryCounts.all ?? displayItems.length})</span>
        </button>

        {CANONICAL_FRAME_CATEGORIES.map((cat) => {
          if (cat === 'TEST_FRAMES' && !isAdmin) return null;
          const isSelected = selectedCategory === cat;
          const isTestCat = cat === 'TEST_FRAMES';
          const count = categoryCounts[cat] || 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isSelected
                  ? isTestCat
                    ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400'
                    : 'bg-purple-600 text-white shadow-md'
                  : isTestCat
                  ? 'bg-amber-950/40 text-amber-300 border border-amber-600/40 hover:bg-amber-900/60'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
              }`}
            >
              {isTestCat && <span>🧪</span>}
              <span>{CATEGORY_HINDI_MAP[cat] || cat}</span>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                  isSelected
                    ? isTestCat
                      ? 'bg-black/20 text-slate-950'
                      : 'bg-black/20 text-white'
                    : 'bg-slate-900 text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sub Filters: Plan Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-slate-400 font-bold ml-1">प्लान:</span>
          <select
            value={filterPlan}
            onChange={(e) => setFilterPlan(e.target.value as any)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white font-bold"
          >
            <option value="all">सभी प्लान्स (All)</option>
            <option value="BASIC">BASIC</option>
            <option value="ADVANCED">ADVANCED</option>
            <option value="PRO">PRO</option>
            <option value="VIP DESK">VIP DESK</option>
          </select>
        </div>

        <span className="text-slate-400 text-xs">
          दिखाए जा रहे हैं: <strong className="text-white">{filteredItems.length}</strong> ग्राफिक फ्रेम्स
        </span>
      </div>

      {/* Structured Card Grid matching Section D catalog design */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item) => {
          const isStory = item.aspectRatio === '9:16';
          const isTestFrame = item.isTestFrame || item.category === 'TEST_FRAMES';
          const displayThumb =
            item.previewUrl ||
            item.rawDynamicFrame?.previewImageUrl ||
            item.rawDynamicFrame?.primaryBackgroundAsset ||
            item.rawDynamicFrame?.sampleReferenceUrl;

          return (
            <div
              key={item.id}
              className={`bg-slate-900/90 border rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all shadow-md group ${
                isTestFrame
                  ? 'border-amber-500/40 hover:border-amber-400/80 bg-slate-900/95'
                  : item.isActive
                  ? 'border-slate-800 hover:border-purple-500/50'
                  : 'border-slate-800/40 opacity-70'
              }`}
            >
              <div>
                {/* Header Badge Row */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[10px] text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20 truncate max-w-[110px]">
                    {item.id}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-black rounded ${
                        isStory
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                          : item.aspectRatio === '1:1'
                          ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                          : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      }`}
                    >
                      {isStory ? '9:16' : item.aspectRatio === '1:1' ? '1:1' : '4:5'}
                    </span>
                    {/* Header Preview Action */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const dfToPreview = item.rawDynamicFrame || {
                          id: item.id,
                          name: item.name,
                          aspectRatio: item.aspectRatio,
                          canvasWidth: 1080,
                          canvasHeight: item.aspectRatio === '9:16' ? 1920 : 1350,
                          designCategory: item.category as any,
                          allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
                          publicationStatus: 'published',
                          createdBy: 'breakingnewswala.com@gmail.com',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                          version: item.version,
                          sampleReferenceUrl: item.previewUrl,
                          previewImageUrl: item.previewUrl,
                          headerConfig: { showLogo: true, logoPosition: 'top_left', logoRect: { x: 5, y: 3.5, width: 22, height: 9 }, showLocation: true, locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 } },
                          footerConfig: { footerHeightRatio: item.aspectRatio === '9:16' ? 0.065 : 0.08, enforcePermanentFooter: true, footerBgColor: '#FFFFFF', footerTextColor: '#000000' },
                          photoSlots: [{ id: '1', name: 'फोटो', slotType: 'normal', rect: { x: 0, y: 0, width: 100, height: 62 }, required: true }],
                          textSlots: [{ id: '1', name: 'हेडलाइन', role: 'headline', rect: { x: 7, y: 64, width: 86, height: 26 }, fontFamily: 'Noto Sans Devanagari', fontSize: 70, textColor: '#FFFFFF', alignment: 'center', maxLines: 3, backgroundColor: 'transparent' }],
                          layers: [],
                        };
                        setPreviewFrame(dfToPreview);
                      }}
                      className="py-0.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded text-[10px] font-bold transition flex items-center gap-1 cursor-pointer border border-slate-700"
                      title="प्रीव्यू देखें"
                    >
                      <Eye className="w-3 h-3 text-purple-400" />
                      <span>प्रीव्यू</span>
                    </button>

                    {/* Header Test Action */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const dfToTest = item.rawDynamicFrame || {
                          id: item.id,
                          name: item.name,
                          aspectRatio: item.aspectRatio,
                          canvasWidth: 1080,
                          canvasHeight: item.aspectRatio === '9:16' ? 1920 : 1350,
                          designCategory: item.category as any,
                          allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
                          publicationStatus: 'published',
                          createdBy: 'breakingnewswala.com@gmail.com',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                          version: item.version,
                          sampleReferenceUrl: item.previewUrl,
                          previewImageUrl: item.previewUrl,
                          headerConfig: { showLogo: true, logoPosition: 'top_left', logoRect: { x: 5, y: 3.5, width: 22, height: 9 }, showLocation: true, locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 } },
                          footerConfig: { footerHeightRatio: item.aspectRatio === '9:16' ? 0.065 : 0.08, enforcePermanentFooter: true, footerBgColor: '#FFFFFF', footerTextColor: '#000000' },
                          photoSlots: [{ id: '1', name: 'फोटो', slotType: 'normal', rect: { x: 0, y: 0, width: 100, height: 62 }, required: true }],
                          textSlots: [{ id: '1', name: 'हेडलाइन', role: 'headline', rect: { x: 7, y: 64, width: 86, height: 26 }, fontFamily: 'Noto Sans Devanagari', fontSize: 70, textColor: '#FFFFFF', alignment: 'center', maxLines: 3, backgroundColor: 'transparent' }],
                          layers: [],
                        };
                        setTestingFrame(dfToTest);
                      }}
                      className="py-0.5 px-2 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 rounded text-[10px] font-bold transition flex items-center gap-1 border border-amber-500/40 cursor-pointer"
                      title="सैंपल न्यूज़ के साथ टेस्ट करें"
                    >
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>टेस्ट</span>
                    </button>

                    {/* Top Active ON/OFF Toggle */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleActive(item.id);
                      }}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                        item.isActive
                          ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-500'
                      }`}
                      title={item.isActive ? 'फ्रेम सक्रिय है (क्लिक करके निष्क्रिय करें)' : 'फ्रेम निष्क्रिय है (क्लिक करके सक्रिय करें)'}
                    >
                      <span className={`w-2 h-2 rounded-full ${item.isActive ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-slate-600'}`} />
                      <span>{item.isActive ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                </div>

                {/* Frame Preview Thumbnail with Aspect-Ratio awareness */}
                <div
                  onClick={() => {
                    if (item.rawDynamicFrame) {
                      setPreviewFrame(item.rawDynamicFrame);
                    }
                  }}
                  className={`w-full ${isStory ? 'aspect-[9/16] max-h-56' : item.aspectRatio === '1:1' ? 'aspect-square max-h-48' : 'aspect-[4/5] max-h-52'} rounded-xl bg-slate-950 border border-slate-800/80 overflow-hidden flex items-center justify-center relative mb-3 group-hover:border-purple-500/30 transition cursor-pointer`}
                  title="क्लिक करके बड़ा प्रीव्यू देखें"
                >
                  {displayThumb ? (
                    <img
                      src={displayThumb}
                      alt={item.name}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-center">
                      <Layout className="w-8 h-8 text-slate-700 mb-1" />
                      <span className="text-[10px] text-slate-500 font-bold">{item.name}</span>
                    </div>
                  )}

                  {/* Authentic Dynamic Frame Overlay on Thumbnail */}
                  {item.rawDynamicFrame && (() => {
                    const df = normalizeDynamicFrame(item.rawDynamicFrame);
                    const rawBadge = df.headerConfig?.manualLocationAsset ||
                      (df.headerConfig?.locationBadgeAssetId ? getAssetLibraryItemById(df.headerConfig.locationBadgeAssetId)?.url : undefined) ||
                      (df.locationBadgeAssetId ? getAssetLibraryItemById(df.locationBadgeAssetId)?.url : undefined);
                    const badgeAsset = (rawBadge && !rawBadge.includes('location_white_icon.png'))
                      ? rawBadge
                      : (getAssetLibraryItemById(df.locationBadgeAssetId)?.url || getAssetLibraryItemById(df.headerConfig?.locationBadgeAssetId)?.url || getAssetLibraryItemById('loc_style_classic_ribbon_pin')?.url || getAssetLibraryItemById('asset_1794132101671_u0g9s')?.url);
                    const calloutAsset = df.fullStoryCalloutConfig?.manualCalloutAsset ||
                      (df.fullStoryCalloutConfig?.calloutAssetId ? getAssetLibraryItemById(df.fullStoryCalloutConfig.calloutAssetId)?.url : undefined) ||
                      (df.calloutAssetId ? getAssetLibraryItemById(df.calloutAssetId)?.url : undefined) ||
                      (df as any).calloutAssetUrl ||
                      getAssetLibraryItemById('callout_bully_forward_story')?.url ||
                      getAssetLibraryItemById('callout_breaking_red')?.url ||
                      getAssetLibraryItemById('callout_story_details_hindi')?.url;
                    const highlightColor = df.primaryHighlightColor || df.quoteHighlightColor || df.textSlots?.[0]?.highlightColor || '#FFE600';

                    return (
                      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
                        {/* Location Badge */}
                        {df.headerConfig?.showLocation && (
                          <div
                            className="absolute z-10 flex items-center justify-center"
                            style={{
                              left: `${df.headerConfig.locationRect?.x ?? 5}%`,
                              top: `${df.headerConfig.locationRect?.y ?? 13.5}%`,
                              width: `${df.headerConfig.locationRect?.width ?? 28}%`,
                              height: `${df.headerConfig.locationRect?.height ?? 4.5}%`,
                            }}
                          >
                            {badgeAsset ? (
                              <img src={badgeAsset} alt="" className="h-full w-full object-contain pointer-events-none" />
                            ) : (
                              <div
                                className="text-[7px] font-bold px-1 py-0.2 rounded shadow-sm flex items-center gap-0.5 truncate"
                                style={{
                                  backgroundColor: df.headerConfig.locationBgColor || '#DC2626',
                                  color: df.headerConfig.locationTextColor || '#FFFFFF',
                                }}
                              >
                                <span>📍 भोपाल</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Date Stamp */}
                        {df.headerConfig?.showDate && (
                          <div
                            className="absolute z-10 flex items-center justify-center font-bold text-[6px] overflow-hidden truncate"
                            style={{
                              left: `${df.headerConfig.dateRect?.x ?? 5}%`,
                              top: `${df.headerConfig.dateRect?.y ?? 18.5}%`,
                              width: `${df.headerConfig.dateRect?.width ?? 34}%`,
                              height: `${df.headerConfig.dateRect?.height ?? 3.5}%`,
                              transform: (df.headerConfig.dateRotation ?? 270) !== 0 ? `rotate(${df.headerConfig.dateRotation ?? 270}deg)` : undefined,
                              transformOrigin: 'center center',
                              color: df.headerConfig.dateTextColor || '#CBD5E1',
                              backgroundColor: df.headerConfig.dateBgColor || 'rgba(0,0,0,0.75)',
                              borderRadius: '2px',
                            }}
                          >
                            <span className="truncate px-0.5">20 नवम्बर</span>
                          </div>
                        )}

                        {/* Headline Preview */}
                        <div
                          className="absolute text-center z-15 flex items-center justify-center"
                          style={{
                            left: `${df.textSlots?.[0]?.rect?.x ?? 4}%`,
                            top: `${df.textSlots?.[0]?.rect?.y ?? 65}%`,
                            width: `${df.textSlots?.[0]?.rect?.width ?? 92}%`,
                            height: `${df.textSlots?.[0]?.rect?.height ?? 25}%`,
                          }}
                        >
                          <div
                            className="font-bold text-[7px] leading-tight drop-shadow px-1 py-0.5 rounded truncate w-full"
                            style={{
                              color: df.textSlots?.[0]?.textColor || '#FFFFFF',
                              backgroundColor: df.textSlots?.[0]?.backgroundColor || 'transparent',
                            }}
                          >
                            <span>मुख्य समाचार </span>
                            <span style={{ color: highlightColor }}>हेडलाइन</span>
                          </div>
                        </div>

                        {/* Full Story Callout */}
                        {df.fullStoryCalloutConfig?.enabled && (
                          <div
                            className="absolute z-20 flex items-center justify-center"
                            style={{
                              left: `${df.fullStoryCalloutConfig.rect?.x ?? 10}%`,
                              top: `${df.fullStoryCalloutConfig.rect?.y ?? 86}%`,
                              width: `${df.fullStoryCalloutConfig.rect?.width ?? 80}%`,
                              height: `${df.fullStoryCalloutConfig.rect?.height ?? 3.5}%`,
                            }}
                          >
                            {calloutAsset ? (
                              <img src={calloutAsset} alt="" className="max-h-full max-w-full object-contain pointer-events-none" />
                            ) : (
                              <div
                                className="text-[6px] font-bold px-1 rounded shadow truncate"
                                style={{
                                  backgroundColor: df.fullStoryCalloutConfig.bgColor || '#F59E0B',
                                  color: df.fullStoryCalloutConfig.textColor || '#0F172A',
                                }}
                              >
                                पूरी खबर
                              </div>
                            )}
                          </div>
                        )}

                        {/* Permanent Footer */}
                        <div
                          className="absolute bottom-0 inset-x-0 border-t flex items-center justify-between px-1.5 text-[6px] font-bold z-25"
                          style={{
                            height: `${(df.footerConfig?.footerHeightRatio || 0.08) * 100}%`,
                            backgroundColor: df.footerConfig?.footerBgColor || '#FFFFFF',
                            color: df.footerConfig?.footerTextColor || '#000000',
                          }}
                        >
                          <div className="flex items-center gap-0.5">
                            <span className="text-[6px]">@ainewsmaker</span>
                          </div>
                          <span className="text-[6px]">ainewsmaker.online</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Badges on preview */}
                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-slate-950/85 backdrop-blur-xs text-[9px] font-bold text-amber-300 border border-amber-500/30 shadow-xs">
                    📂 {CATEGORY_HINDI_MAP[item.category] || item.category}
                  </span>

                  {isTestFrame && (
                    <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black border border-amber-300 shadow-md flex items-center gap-1">
                      <span>🧪</span>
                      <span>{item.approvalStatus === 'APPROVED' ? 'स्वीकृत' : item.approvalStatus === 'REJECTED' ? 'अस्वीकृत' : 'परीक्षण लंबित'}</span>
                    </span>
                  )}
                </div>

                {/* Name & Inline Category Switcher */}
                <h5 className="text-sm font-bold text-white line-clamp-1">{item.name}</h5>
                <div className="mt-1.5">
                  <select
                    value={item.category}
                    onChange={async (e) => {
                      const nextCat = e.target.value as CanonicalFrameCategory;
                      const df = dynamicFrames.find((d) => d.id === item.id);
                      if (df) {
                        const token = await getAuthToken();
                        const updated: DynamicFrameTemplate = {
                          ...df,
                          designCategory: nextCat as any,
                          targetCategory: nextCat as any,
                          updatedAt: Date.now(),
                        };
                        await saveDynamicFrameToApi(updated, token || undefined);
                        setDynamicFrames((prev) => prev.map((d) => (d.id === item.id ? updated : d)));
                      } else {
                        setTemplateConfig(item.id, { category: nextCat });
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-bold cursor-pointer"
                    title="फ्रेम की श्रेणी बदलें"
                  >
                    {CANONICAL_FRAME_CATEGORIES.filter((c) => c !== 'TEST_FRAMES').map((c) => (
                      <option key={c} value={c}>
                        📂 {CATEGORY_HINDI_MAP[c] || c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action for Test Frames: Approve and Publish */}
                {isTestFrame && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setApprovingFrame({ id: item.id, name: item.name, currentCategory: item.category });
                        setTargetApproveCategory('Regular Frames');
                      }}
                      className="w-full py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-black transition flex items-center justify-center gap-1.5 shadow-md active:scale-98 cursor-pointer"
                      title="इस टेस्ट फ्रेम को स्वीकृत कर प्रोडक्शन श्रेणी में भेजें"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                      <span>फ्रेम को स्वीकृत करें और श्रेणी चुनें</span>
                    </button>
                  </div>
                )}

                {/* Controls: Tier & Coins - Positioned cleanly below preview */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-0.5">टियर एक्सेस:</label>
                    <select
                      value={item.allowedPlans.includes('BASIC') ? 'BASIC' : item.allowedPlans.includes('ADVANCED') ? 'ADVANCED' : item.allowedPlans.includes('PRO') ? 'PRO' : 'VIP DESK'}
                      onChange={(e) => handleTierChange(item.id, e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-white font-bold"
                    >
                      <option value="BASIC">BASIC (All)</option>
                      <option value="ADVANCED">ADVANCED+</option>
                      <option value="PRO">PRO+</option>
                      <option value="VIP DESK">VIP DESK only</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-0.5">कॉइन अनलॉक:</label>
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={item.coinPrice}
                      onChange={(e) => handleCoinPriceChange(item.id, Number(e.target.value))}
                      placeholder="0"
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-white font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Actions Row: Edit, Delete, Redirect (Preview and Test moved to Header) */}
              <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const localFrames = getLocalDynamicFrames();
                    const realDf = item.rawDynamicFrame || localFrames.find((f) => f.id === item.id);
                    const dfToEdit = realDf || {
                      id: item.id,
                      name: item.name,
                      aspectRatio: item.aspectRatio,
                      canvasWidth: 1080,
                      canvasHeight: item.aspectRatio === '9:16' ? 1920 : 1350,
                      designCategory: item.category as any,
                      allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
                      publicationStatus: 'published',
                      createdBy: 'breakingnewswala.com@gmail.com',
                      createdAt: Date.now(),
                      updatedAt: Date.now(),
                      version: item.version,
                      sampleReferenceUrl: item.previewUrl,
                      previewImageUrl: item.previewUrl,
                      headerConfig: { showLogo: true, logoPosition: 'top_left', logoRect: { x: 5, y: 3.5, width: 22, height: 9 }, showLocation: true, locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 } },
                      footerConfig: { footerHeightRatio: item.aspectRatio === '9:16' ? 0.065 : 0.08, enforcePermanentFooter: true, footerBgColor: '#FFFFFF', footerTextColor: '#000000' },
                      photoSlots: [{ id: '1', name: 'फोटो', slotType: 'normal', rect: { x: 0, y: 0, width: 100, height: 62 }, required: true }],
                      textSlots: [{ id: '1', name: 'हेडलाइन', role: 'headline', rect: { x: 7, y: 64, width: 86, height: 26 }, fontFamily: 'Noto Sans Devanagari', fontSize: 70, textColor: '#FFFFFF', alignment: 'center', maxLines: 3, backgroundColor: 'transparent' }],
                      layers: [],
                    };
                    if (onEditFrame) onEditFrame(dfToEdit);
                    window.dispatchEvent(new CustomEvent('ai_news_open_dynamic_frame_editor', { detail: { frame: dfToEdit } }));
                  }}
                  className="flex-1 py-1.5 px-2.5 bg-purple-600/30 hover:bg-purple-600 text-purple-200 hover:text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 border border-purple-500/40 cursor-pointer"
                  title="एडिट करें"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>एडिट</span>
                </button>

                {/* Delete button with safety check modal */}
                {item.id !== 'graphic_001' && (
                  <button
                    type="button"
                    onClick={() => setDeletingFrame({ id: item.id, name: item.name })}
                    className="py-1.5 px-2.5 bg-rose-950/40 hover:bg-rose-900/70 text-rose-300 hover:text-rose-100 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-rose-500/30 cursor-pointer"
                    title="फ्रेम डिलीट करें"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>डिलीट</span>
                  </button>
                )}

                {onOpenStudioWithTemplate && (
                  <button
                    type="button"
                    onClick={() => onOpenStudioWithTemplate(item.id)}
                    className="py-1.5 px-3 bg-emerald-950/50 hover:bg-emerald-900/80 text-emerald-300 hover:text-white border border-emerald-600/40 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    title="स्टूडियो में उपयोग करें (रीडायरेक्ट)"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                    <span>रीडायरेक्ट</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div className="p-8 text-center bg-slate-950/50 rounded-2xl border border-slate-800 text-slate-400 text-xs space-y-2">
          <Sparkles className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-bold text-slate-300">कोई ग्राफिक फ्रेम नहीं मिला</p>
          <p className="text-[11px] text-slate-500">कृपया फिल्टर या खोज बदलें।</p>
        </div>
      )}

      {/* FULL-SIZE GRAPHIC FRAME PREVIEW MODAL */}
      {previewFrame && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 border-b border-purple-500/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-purple-600 text-white shadow-md">
                  <Layout className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-white">{previewFrame.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                    <span className="font-mono text-purple-300">{previewFrame.id}</span>
                    <span>•</span>
                    <span className="font-bold text-amber-300">{previewFrame.aspectRatio}</span>
                    <span>•</span>
                    <span className="text-emerald-400">संस्करण v{previewFrame.version || 1}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFrame(null)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Two Columns (Visual Canvas Preview & Details) */}
            <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Visual Canvas Rendering with Authentic Dynamic Frame Layers */}
              {(() => {
                const df = normalizeDynamicFrame(previewFrame);
                const isStory = df.aspectRatio === '9:16';
                const isSquare = df.aspectRatio === '1:1';
                const widthPx = isStory ? '230px' : isSquare ? '260px' : '260px';
                const heightPx = isStory ? '408px' : isSquare ? '260px' : '325px';

                const rawBadgeAsset = df.headerConfig?.manualLocationAsset ||
                  (df.headerConfig?.locationBadgeAssetId ? getAssetLibraryItemById(df.headerConfig.locationBadgeAssetId)?.url : undefined) ||
                  (df.locationBadgeAssetId ? getAssetLibraryItemById(df.locationBadgeAssetId)?.url : undefined);
                const badgeAsset = (rawBadgeAsset && !rawBadgeAsset.includes('location_white_icon.png'))
                  ? rawBadgeAsset
                  : (getAssetLibraryItemById(df.locationBadgeAssetId)?.url || getAssetLibraryItemById(df.headerConfig?.locationBadgeAssetId)?.url || getAssetLibraryItemById('loc_style_classic_ribbon_pin')?.url || getAssetLibraryItemById('asset_1794132101671_u0g9s')?.url);
                const calloutAsset = df.fullStoryCalloutConfig?.manualCalloutAsset ||
                  (df.fullStoryCalloutConfig?.calloutAssetId ? getAssetLibraryItemById(df.fullStoryCalloutConfig.calloutAssetId)?.url : undefined) ||
                  (df.calloutAssetId ? getAssetLibraryItemById(df.calloutAssetId)?.url : undefined) ||
                  (df as any).calloutAssetUrl ||
                  getAssetLibraryItemById('callout_bully_forward_story')?.url ||
                  getAssetLibraryItemById('callout_breaking_red')?.url ||
                  getAssetLibraryItemById('callout_story_details_hindi')?.url;
                const highlightColor = df.primaryHighlightColor || df.quoteHighlightColor || df.textSlots?.[0]?.highlightColor || '#FFE600';

                return (
                  <div className="flex flex-col items-center justify-center">
                    <div
                      className="relative rounded-2xl overflow-hidden border-4 border-purple-500/50 shadow-2xl bg-slate-950 select-none"
                      style={{
                        width: widthPx,
                        height: heightPx,
                        backgroundColor: df.primaryBackgroundHex || '#0F172A',
                      }}
                    >
                      {/* Photo Slot Sample Photo (Layer 0, underneath frame overlay) */}
                      {(() => {
                        const samplePhoto = df.samplePhotoUrl || df.photoSlots?.[0]?.defaultAssetUrl;
                        const hasRealPhoto = Boolean(samplePhoto && !samplePhoto.includes('placeholder_news_photo') && samplePhoto.trim().length > 0);
                        const slotRect = df.photoSlots?.[0]?.rect || { x: 0, y: 0, width: 100, height: 75 };
                        return (
                          <div
                            className="absolute z-0 overflow-hidden bg-slate-950 flex items-center justify-center"
                            style={{
                              left: `${slotRect.x ?? 0}%`,
                              top: `${slotRect.y ?? 0}%`,
                              width: `${slotRect.width ?? 100}%`,
                              height: `${slotRect.height ?? 75}%`,
                            }}
                          >
                            {hasRealPhoto ? (
                              <img
                                src={samplePhoto}
                                alt="Sample Photo"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center select-none bg-slate-950/60 backdrop-blur-xs">
                                <div className="w-11 h-11 rounded-full bg-slate-900/90 border border-slate-700 flex items-center justify-center mb-2 shadow-lg">
                                  <Camera className="w-5 h-5 text-slate-300 stroke-[1.75]" />
                                </div>
                                <span className="text-[11px] sm:text-xs font-bold text-white font-['Noto_Sans_Devanagari'] drop-shadow-md">
                                  फोटो टच करने के लिए स्टेप 4 पर जाएं
                                </span>
                                <span className="text-[9.5px] text-slate-300 font-['Noto_Sans_Devanagari'] mt-0.5 drop-shadow-sm">
                                  (यहां आपकी चुनी हुई फोटो प्रदर्शित होगी)
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Background Artwork (Layer 1, cutout allows sample photo to show through) */}
                      {(df.previewImageUrl || df.sampleReferenceUrl || df.primaryBackgroundAsset) && (
                        <img
                          src={df.primaryBackgroundAsset || df.previewImageUrl || df.sampleReferenceUrl}
                          alt="Frame Background"
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-1"
                        />
                      )}

                      {/* Logo Layer */}
                      {df.headerConfig?.showLogo !== false && (
                        <div
                          className="absolute z-10 flex items-center justify-start pointer-events-none"
                          style={{
                            left: `${df.headerConfig?.logoRect?.x ?? 5}%`,
                            top: `${df.headerConfig?.logoRect?.y ?? 3.5}%`,
                            width: `${df.headerConfig?.logoRect?.width ?? 22}%`,
                            height: `${df.headerConfig?.logoRect?.height ?? 9}%`,
                          }}
                        >
                          <img
                            src={aiNewsMakerLogo || '/assets/ai_news_maker_logo.png'}
                            alt="Logo"
                            className="max-w-full max-h-full object-contain drop-shadow"
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement;
                              if (!target.src.includes('ai_news_maker_logo.png')) {
                                target.src = '/assets/ai_news_maker_logo.png';
                              }
                            }}
                          />
                        </div>
                      )}

                      {/* Location Badge */}
                      {df.headerConfig?.showLocation !== false && (
                        <div
                          className="absolute z-15 flex items-center justify-center pointer-events-none"
                          style={{
                            left: `${df.headerConfig?.locationRect?.x ?? 5}%`,
                            top: `${df.headerConfig?.locationRect?.y ?? 13.5}%`,
                            width: `${df.headerConfig?.locationRect?.width ?? 28}%`,
                            height: `${df.headerConfig?.locationRect?.height ?? 4.5}%`,
                            transform: (df.headerConfig?.locationRotation ?? 0) !== 0 ? `rotate(${df.headerConfig?.locationRotation}deg)` : undefined,
                            transformOrigin: 'center center',
                          }}
                        >
                          {badgeAsset ? (
                            <div className="relative flex items-center justify-center h-full w-full">
                              <img
                                src={badgeAsset}
                                alt=""
                                className="h-full w-full object-contain pointer-events-none"
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                              />
                              <div
                                className="absolute inset-y-0 flex items-center justify-center overflow-hidden"
                                style={{
                                  left: `${Math.round((df.headerConfig?.sliceConfig?.leftWidthPct ?? 0.28) * 100)}%`,
                                  right: `${Math.round((df.headerConfig?.sliceConfig?.rightWidthPct ?? 0.15) * 100)}%`,
                                }}
                              >
                                <span
                                  className="truncate font-black text-[8px]"
                                  style={{
                                    color: df.headerConfig?.locationTextColor || '#FFFFFF',
                                    fontFamily: df.headerConfig?.typographyConfig?.fontFamily || 'Baloo 2',
                                  }}
                                >
                                  भोपाल
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div
                              className="rounded-full px-2 py-0.5 text-[8px] font-bold shadow flex items-center gap-0.5"
                              style={{
                                backgroundColor: df.headerConfig?.locationBgColor || '#DC2626',
                                color: df.headerConfig?.locationTextColor || '#FFFFFF',
                              }}
                            >
                              <MapPin className="w-2.5 h-2.5 text-white" />
                              <span>भोपाल</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Date Stamp */}
                      {df.headerConfig?.showDate && (
                        <div
                          className="absolute z-15 flex items-center justify-center font-bold text-[7px] pointer-events-none overflow-hidden"
                          style={{
                            left: `${df.headerConfig.dateRect?.x ?? 5}%`,
                            top: `${df.headerConfig.dateRect?.y ?? 18.5}%`,
                            width: `${df.headerConfig.dateRect?.width ?? 34}%`,
                            height: `${df.headerConfig.dateRect?.height ?? 3.5}%`,
                            transform: (df.headerConfig.dateRotation ?? 270) !== 0 ? `rotate(${df.headerConfig.dateRotation ?? 270}deg)` : undefined,
                            transformOrigin: 'center center',
                            color: df.headerConfig.dateTextColor || '#CBD5E1',
                            backgroundColor: df.headerConfig.dateBgColor || 'rgba(0,0,0,0.75)',
                            borderRadius: '3px',
                          }}
                        >
                          <span className="truncate px-1">20 नवम्बर 2026, शुक्रवार</span>
                        </div>
                      )}

                      {/* Watermark / Photo Tag */}
                      {df.watermarkConfig?.enabled && (
                        <div
                          className="absolute z-18 flex items-center justify-center font-bold text-[7px] pointer-events-none select-none"
                          style={{
                            left: `${df.watermarkConfig.rect?.x ?? 3}%`,
                            top: `${df.watermarkConfig.rect?.y ?? 35}%`,
                            transform: (df.watermarkConfig.rotation ?? 270) !== 0 ? `rotate(${df.watermarkConfig.rotation ?? 270}deg)` : undefined,
                            transformOrigin: 'center center',
                            color: df.watermarkConfig.textColor || '#FFFFFF',
                            backgroundColor: (df.watermarkConfig.watermarkStyle === 'box' || df.watermarkConfig.showBox !== false) ? (df.watermarkConfig.bgColor || 'rgba(0,0,0,0.85)') : 'transparent',
                            borderRadius: '3px',
                            padding: '1px 4px',
                          }}
                        >
                          <span className="truncate">{df.watermarkConfig.customText || df.watermarkConfig.label || 'AI GENERATED'}</span>
                        </div>
                      )}

                      {/* Headline Slot */}
                      <div
                        className="absolute text-center z-20 flex items-center justify-center"
                        style={{
                          left: `${df.textSlots?.[0]?.rect?.x ?? 4}%`,
                          top: `${df.textSlots?.[0]?.rect?.y ?? 65}%`,
                          width: `${df.textSlots?.[0]?.rect?.width ?? 92}%`,
                          height: `${df.textSlots?.[0]?.rect?.height ?? 25}%`,
                        }}
                      >
                        <div
                          className="font-black text-[9px] leading-tight px-1.5 py-1 rounded w-full line-clamp-3"
                          style={{
                            color: df.textSlots?.[0]?.textColor || df.typographyConfig?.primaryHeadline?.fontColor || '#FFFFFF',
                            fontFamily: df.typographyConfig?.primaryFontFamily || df.textSlots?.[0]?.fontFamily || 'Noto Sans Devanagari',
                            backgroundColor:
                              df.textSlots?.[0]?.backgroundColor === 'transparent' || !df.textSlots?.[0]?.backgroundColor
                                ? 'transparent'
                                : df.textSlots[0].backgroundColor,
                            border: (df.textSlots?.[0]?.borderWidth ?? 0) > 0 ? `${df.textSlots![0].borderWidth}px solid ${df.textSlots![0].borderColor || '#FACC15'}` : undefined,
                          }}
                        >
                          <span>मध्य प्रदेश में </span>
                          <span style={{ color: highlightColor }}>ऐतिहासिक फैसला</span>
                          <span>: कैबिनेट बैठक में प्रस्तावों को मिली मंजूरी</span>
                        </div>
                      </div>

                      {/* Full Story Callout */}
                      {(df.fullStoryCalloutConfig?.enabled !== false || Boolean(calloutAsset)) && (
                        <div
                          className="absolute z-25 flex items-center justify-center pointer-events-none"
                          style={{
                            left: `${df.fullStoryCalloutConfig?.rect?.x ?? 10}%`,
                            top: `${df.fullStoryCalloutConfig?.rect?.y ?? 86}%`,
                            width: `${df.fullStoryCalloutConfig?.rect?.width ?? 80}%`,
                            height: `${df.fullStoryCalloutConfig?.rect?.height ?? 3.5}%`,
                            transform: (df.fullStoryCalloutConfig?.rotation ?? 0) !== 0 ? `rotate(${df.fullStoryCalloutConfig.rotation}deg)` : undefined,
                            transformOrigin: 'center center',
                          }}
                        >
                          {calloutAsset ? (
                            <img
                              src={calloutAsset}
                              alt=""
                              className="max-h-full max-w-full object-contain pointer-events-none"
                            />
                          ) : (
                            <div
                              className="text-[7px] font-bold px-2 py-0.5 rounded shadow flex items-center gap-0.5"
                              style={{
                                backgroundColor: df.fullStoryCalloutConfig?.bgColor || '#F59E0B',
                                color: df.fullStoryCalloutConfig?.textColor || '#0F172A',
                              }}
                            >
                              <span>📢</span>
                              <span>{(df.fullStoryCalloutConfig?.text || 'पूरी खबर डिस्क्रिप्शन में पढ़ें').replace(/\s*नीचे(?=\s|$)/g, '').trim()}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Permanent Footer Bar */}
                      <div
                        className="absolute bottom-0 border-t flex items-center justify-between px-2 text-[7px] font-bold z-30"
                        style={{
                          height: `${(df.footerConfig?.footerHeightRatio || 0.08) * 100}%`,
                          width: `${df.footerConfig?.footerWidthPct || 100}%`,
                          left: `${(100 - (df.footerConfig?.footerWidthPct || 100)) / 2}%`,
                          backgroundColor: df.footerConfig?.footerBgColor || '#FFFFFF',
                          color: df.footerConfig?.footerTextColor || '#000000',
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <Youtube className="w-2.5 h-2.5 text-red-600 fill-current" />
                          <Facebook className="w-2.5 h-2.5 text-blue-600 fill-current" />
                          <Instagram className="w-2.5 h-2.5 text-pink-600" />
                          <Twitter className="w-2.5 h-2.5 text-sky-500 fill-current" />
                          <span className="font-bold text-[7px]">@ainewsmaker</span>
                        </div>
                        <span className="font-bold text-[7px]">ainewsmaker.online</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 mt-2 font-bold">वास्तविक पब्लिश्ड फ्रेम प्रीव्यू</span>
                  </div>
                );
              })()}

              {/* Specifications & Edit Actions (Part 8: 100% Hindi) */}
              <div className="space-y-4 text-xs">
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5">
                  <h5 className="font-bold text-sm text-purple-300">फ्रेम का विवरण</h5>
                  <div className="space-y-1.5 text-slate-300 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">आकार अनुपात:</span>
                      <strong className="text-white">{previewFrame.aspectRatio}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">फ्रेम का आकार:</span>
                      <strong className="text-white">{previewFrame.canvasWidth} x {previewFrame.canvasHeight}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">श्रेणी:</span>
                      <strong className="text-amber-300">{previewFrame.designCategory}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">अनुमत सदस्यता:</span>
                      <strong className="text-emerald-300">{previewFrame.allowedPlans?.join(', ')}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">फोटो के स्थान:</span>
                      <strong className="text-white">{previewFrame.photoSlots?.length || 1}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">शीर्षक की अक्षर शैली:</span>
                      <strong className="text-white">
                        {previewFrame.typographyConfig?.primaryFontFamily || previewFrame.textSlots?.[0]?.fontFamily || 'Noto Sans Devanagari'} ({previewFrame.typographyConfig?.primaryFontSize || previewFrame.textSlots?.[0]?.fontSize || 70}px)
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-purple-950/30 border border-purple-500/30 rounded-xl text-xs text-purple-200">
                  ℹ️ यह फ्रेम पब्लिश हो चुका है। एडिट करने पर सुरक्षित वर्शनिंग के साथ नया वर्शन तैयार होगा।
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewFrame;
                      setPreviewFrame(null);
                      if (onEditFrame) {
                        onEditFrame(target);
                      }
                      window.dispatchEvent(new CustomEvent('ai_news_open_dynamic_frame_editor', { detail: { frame: target } }));
                    }}
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Edit2 className="w-4 h-4" />
                    <span>✏️ इस फ्रेम को एडिट करें</span>
                  </button>

                  {onOpenStudioWithTemplate && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenStudioWithTemplate(previewFrame.id);
                        setPreviewFrame(null);
                      }}
                      className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4 text-purple-400" />
                      <span>स्टूडियो में खोलें</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Test Modal with Canonical News Sample */}
      {testingFrame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-white">🧪 टेम्पलेट टेस्ट मोड (Canonical News)</h4>
                  <div className="text-xs text-slate-400">
                    <span className="font-bold text-amber-300">{testingFrame.name}</span>
                    <span className="mx-1">•</span>
                    <span className="font-mono text-purple-300">{testingFrame.aspectRatio}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTestingFrame(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 flex flex-col items-center justify-center space-y-4">
              <div
                className="relative rounded-2xl overflow-hidden border-2 border-amber-400/60 shadow-2xl bg-slate-950"
                style={{
                  width: testingFrame.aspectRatio === '4:5' ? '300px' : testingFrame.aspectRatio === '9:16' ? '240px' : '280px',
                  height: testingFrame.aspectRatio === '4:5' ? '375px' : testingFrame.aspectRatio === '9:16' ? '426px' : '280px',
                  backgroundColor: testingFrame.primaryBackgroundHex || '#0B1329',
                }}
              >
                {/* Sample Photo */}
                <img
                  src="https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=800&q=80"
                  alt="Sample News"
                  className="w-full h-full object-cover"
                />

                {/* Overlay Artwork */}
                {(testingFrame.primaryBackgroundAsset || testingFrame.previewImageUrl || testingFrame.sampleReferenceUrl) && (
                  <img
                    src={testingFrame.primaryBackgroundAsset || testingFrame.previewImageUrl || testingFrame.sampleReferenceUrl}
                    alt="Overlay Artwork"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                )}

                {/* Channel Logo */}
                {testingFrame.headerConfig?.showLogo !== false && (
                  <div
                    className="absolute bg-slate-900/90 border border-white/20 rounded px-1.5 py-0.5 text-[8px] font-black text-white z-20 flex items-center gap-1 shadow-md"
                    style={{
                      left: `${testingFrame.headerConfig?.logoRect?.x ?? 5}%`,
                      top: `${testingFrame.headerConfig?.logoRect?.y ?? 3.5}%`,
                    }}
                  >
                    <span>चैनल लोगो</span>
                  </div>
                )}

                {/* Sample Location */}
                {testingFrame.headerConfig?.showLocation !== false && (
                  <div
                    className="absolute bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-md flex items-center gap-1 z-20"
                    style={{
                      left: `${testingFrame.headerConfig?.locationRect?.x ?? 5}%`,
                      top: `${testingFrame.headerConfig?.locationRect?.y ?? 13.5}%`,
                    }}
                  >
                    <MapPin className="w-2.5 h-2.5" />
                    <span>भोपाल (म.प्र.)</span>
                  </div>
                )}

                {/* Watermark Badge */}
                {testingFrame.watermarkConfig?.enabled !== false && (
                  <div
                    className="absolute bg-black/60 border border-white/20 text-white/90 text-[7px] font-bold px-1.5 py-0.5 rounded z-20 flex items-center gap-1 shadow"
                    style={{
                      left: `${testingFrame.watermarkConfig?.rect?.x ?? 70}%`,
                      top: `${testingFrame.watermarkConfig?.rect?.y ?? 3.5}%`,
                    }}
                  >
                    <span>AI NEWS MAKER</span>
                  </div>
                )}

                {/* Sample Headline */}
                <div
                  className="absolute text-center px-3 z-20"
                  style={{
                    bottom: `${(testingFrame.footerConfig?.footerHeightRatio || 0.08) * 100 + 4}%`,
                    left: '3%',
                    right: '3%',
                  }}
                >
                  <div
                    className="font-black text-xs px-2 py-1.5 rounded-lg shadow-lg leading-snug drop-shadow-md"
                    style={{
                      color: testingFrame.textSlots?.[0]?.textColor || testingFrame.typographyConfig?.primaryHeadline?.fontColor || '#FFFFFF',
                      fontFamily: `"${testingFrame.typographyConfig?.primaryFontFamily || testingFrame.textSlots?.[0]?.fontFamily || 'Noto Sans Devanagari'}", sans-serif`,
                      backgroundColor:
                        testingFrame.textSlots?.[0]?.backgroundColor === 'transparent' || !testingFrame.textSlots?.[0]?.backgroundColor
                          ? 'rgba(0, 0, 0, 0.45)'
                          : testingFrame.textSlots[0].backgroundColor,
                      textAlign: (testingFrame.textSlots?.[0]?.alignment as any) || 'center',
                    }}
                  >
                    विशेष जांच रिपोर्ट: मध्य प्रदेश में नए डिजिटल मीडिया स्टूडियो का शुभारंभ
                  </div>
                </div>

                {/* Full Story Callout */}
                {testingFrame.fullStoryCalloutConfig?.enabled && (
                  <div
                    className="absolute text-[8px] font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full shadow-lg z-20 flex items-center justify-center gap-1"
                    style={{
                      left: `${testingFrame.fullStoryCalloutConfig.rect?.x ?? 10}%`,
                      top: `${testingFrame.fullStoryCalloutConfig.rect?.y ?? 85}%`,
                      width: `${testingFrame.fullStoryCalloutConfig.rect?.width ?? 80}%`,
                      transform: 'translateX(0)',
                    }}
                  >
                    <span>📢</span>
                    <span>{testingFrame.fullStoryCalloutConfig.text || 'पूरी खबर डिस्क्रिप्शन में पढ़ें'}</span>
                  </div>
                )}

                {/* Sample Footer */}
                <div
                  className="absolute bottom-0 inset-x-0 flex items-center justify-between px-3 text-[9px] font-bold z-20"
                  style={{
                    height: `${(testingFrame.footerConfig?.footerHeightRatio || 0.08) * 100}%`,
                    backgroundColor: testingFrame.primaryFooterColor || testingFrame.footerConfig?.footerBgColor || '#FFFFFF',
                    color: testingFrame.footerConfig?.footerTextColor || '#000000',
                  }}
                >
                  <span>@breakingnewswala</span>
                  <span>+91 96698 02408</span>
                </div>
              </div>

              <p className="text-xs text-slate-400 text-center max-w-md">
                यह परीक्षण प्रीव्यू साबित करता है कि यह टेम्पलेट वास्तविक समाचार फोटो, हेडलाइन, लोकेशन और फुटर के साथ प्रोडक्शन-रेडी है।
              </p>
            </div>

            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setTestingFrame(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                बंद करें
              </button>
              {onOpenStudioWithTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    const id = testingFrame.id;
                    setTestingFrame(null);
                    onOpenStudioWithTemplate(id);
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl transition flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <span>स्टूडियो में खोलें</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* APPROVAL & PUBLISH TO PRODUCTION CATEGORY MODAL */}
      {approvingFrame && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h4 className="text-sm font-black text-white">फ्रेम को स्वीकृत करें और श्रेणी चुनें</h4>
              </div>
              <button
                type="button"
                onClick={() => setApprovingFrame(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-2">
              <p>
                फ्रेम: <strong className="text-white">{approvingFrame.name}</strong> (ID: <code className="font-mono text-purple-300">{approvingFrame.id}</code>)
              </p>
              <p className="text-slate-400">
                वर्तमान स्थिति: <span className="text-amber-400 font-bold">🧪 TEST FRAMES (परीक्षण लंबित)</span>
              </p>
              <p className="text-slate-400">
                कृपया वह प्रोडक्शन श्रेणी चुनें जिसमें यह फ्रेम यूज़र्स के लिए प्रकाशित होगी:
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">प्रोडक्शन श्रेणी चुनें:</label>
              <select
                value={targetApproveCategory}
                onChange={(e) => setTargetApproveCategory(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
              >
                {CANONICAL_FRAME_CATEGORIES.filter((c) => c !== 'TEST_FRAMES').map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_HINDI_MAP[cat] || cat} ({cat})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200">
              ℹ️ स्वीकृति के बाद यह फ्रेम <strong>{CATEGORY_HINDI_MAP[targetApproveCategory] || targetApproveCategory}</strong> में लाइव हो जाएगी और योग्य यूज़र्स इसका उपयोग कर सकेंगे।
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setApprovingFrame(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={() => handleApproveAndPublish(approvingFrame.id, targetApproveCategory)}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-xs font-black shadow-md hover:brightness-110 active:scale-98"
              >
                मंजूर करें व पब्लिश करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingFrame && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-rose-950/60 text-rose-400 border border-rose-500/30">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white">फ्रेम हटाने की पुष्टि</h4>
                <span className="text-[11px] text-slate-400">यह क्रिया पूर्ववत नहीं की जा सकती</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              क्या आप वाकई फ्रेम <strong className="text-white">"{deletingFrame.name}"</strong> (ID: <code className="font-mono text-purple-300">{deletingFrame.id}</code>) को सिस्टम से हमेशा के लिए हटाना चाहते हैं?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingFrame(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
              >
                नहीं, रखें
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFrame(deletingFrame.id)}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md"
              >
                हाँ, डिलीट करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
