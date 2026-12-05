import React, { useState, useEffect, useMemo } from 'react';
import {
  Film,
  Sparkles,
  Lock,
  Crown,
  Search,
  Check,
  Eye,
  ToggleLeft,
  ToggleRight,
  Coins,
  Plus,
  Layers,
  Save,
  Tv,
  Smartphone,
  Square,
  RectangleHorizontal,
  Edit2,
  X,
  ExternalLink,
  MapPin,
  CheckCircle2,
  Play,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  VideoFrameDefinition,
  VIDEO_FRAME_DEFINITIONS,
  REMOVED_BUILTIN_VIDEO_FRAME_IDS,
} from '../lib/videoTemplatesRegistry';
import { DynamicFrameTemplate } from '../types/dynamicFrame';
import {
  fetchDynamicFramesFromApi,
  getLocalDynamicFrames,
  saveDynamicFrameToApi,
  deleteDynamicFrameFromApi,
  getDeletedDynamicFrameIds,
  recordDeletedDynamicFrameId,
} from '../lib/dynamicFramesManager';
import { getApiUrl, getAuthToken } from '../lib/apiConfig';
import { getUserFeatureEntitlements, getAdminSelectedUserEmail, setAdminSelectedUserEmail, isUserMasterAdmin } from '../lib/userPlanManager';

interface AdminVideoTemplateControlProps {
  onOpenStudioWithVideoFrame?: (frameId: string) => void;
  onEditFrame?: (frame: DynamicFrameTemplate) => void;
}

export const AdminVideoTemplateControl: React.FC<AdminVideoTemplateControlProps> = ({
  onOpenStudioWithVideoFrame,
  onEditFrame,
}) => {
  const [activeCategoryTab, setActiveCategoryTab] = useState<'published' | 'test_frames'>('published');
  const [testFrameModeFilter, setTestFrameModeFilter] = useState<'all' | 'quick_video' | 'studio_mode'>('all');
  const [selectedRatio, setSelectedRatio] = useState<'all' | '9:16' | '1:1' | '4:5' | '4:3'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dynamicVideoFrames, setDynamicVideoFrames] = useState<DynamicFrameTemplate[]>([]);
  const [configs, setConfigs] = useState<Record<string, any>>({});
  const [successToast, setSuccessToast] = useState<{ id: string; msg: string } | null>(null);
  const [selectedFrameIds, setSelectedFrameIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [localTombstonesVersion, setLocalTombstonesVersion] = useState(0);

  useEffect(() => {
    fetch(getApiUrl('/api/admin/video-frames/tombstones'))
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.tombstones)) {
          data.tombstones.forEach((id: string) => recordDeletedDynamicFrameId(id));
          setLocalTombstonesVersion((v) => v + 1);
        }
      })
      .catch(() => {});
  }, []);

  const isMasterAdmin = useMemo(() => {
    try {
      const sess =
        localStorage.getItem('reporter_auth_session') ||
        localStorage.getItem('ai_news_user') ||
        localStorage.getItem('reporter_current_user');
      if (sess) {
        const u = JSON.parse(sess);
        if (isUserMasterAdmin(u)) return true;
      }
    } catch {}
    return Boolean((window as any).isMasterAdminLoggedIn);
  }, []);

  useEffect(() => {
    if (!isMasterAdmin && activeCategoryTab === 'test_frames') {
      setActiveCategoryTab('published');
    }
  }, [isMasterAdmin, activeCategoryTab]);
  
  // Full Preview Modal State
  const [previewFrame, setPreviewFrame] = useState<{
    id: string;
    name: string;
    aspectRatio: string;
    videoRect: { x: number; y: number; width: number; height: number };
    footerPosition: 'bottom' | 'top';
    locationBadgeUrl?: string;
    watermarkText?: string;
    watermarkLogoUrl?: string;
    headlineMaxLines: number;
    category: string;
    allowedPlans: string[];
    coinPrice: number;
    isActive: boolean;
    version: number;
    isTestFrame?: boolean;
    approvalStatus?: string;
    rawDynamicFrame?: DynamicFrameTemplate;
  } | null>(null);

  const handleApproveAndPublish = async (frameId: string, assignedPlan?: string) => {
    try {
      const existing = dynamicVideoFrames.find((f) => f.id === frameId);
      if (!existing) {
        showToast(frameId, '⚠️ फ्रेम नहीं मिला');
        return;
      }
      const rawPlan = assignedPlan || configs[frameId]?.selectedTier || existing.allowedPlans?.[0] || 'BASIC';
      const selectedPlan = (rawPlan === 'ADVANCE' ? 'ADVANCED' : rawPlan) as any;
      const targetCat =
        (existing as any).targetCategory && (existing as any).targetCategory !== 'TEST_FRAMES'
          ? (existing as any).targetCategory
          : existing.designCategory && existing.designCategory !== 'TEST_FRAMES'
            ? existing.designCategory
            : 'Regular Frame';
      const updated: DynamicFrameTemplate = {
        ...existing,
        isTestFrame: false,
        approvalStatus: 'APPROVED',
        publicationStatus: 'published',
        designCategory: targetCat,
        allowedPlans: [selectedPlan],
        approvedAt: Date.now(),
        updatedAt: Date.now(),
      };
      const token = getAuthToken();
      const res = await saveDynamicFrameToApi(updated, token || undefined);
      if (res.success) {
        await handleSaveFrameConfig(frameId, { tierEligibility: selectedPlan, isActive: true });
        showToast(frameId, `✅ वीडियो फ्रेम स्वीकृत कर '${selectedPlan}' प्लान में प्रकाशित किया गया!`);
        refreshFrames();
        window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
        if (previewFrame && previewFrame.id === frameId) {
          setPreviewFrame(null);
        }
      } else {
        showToast(frameId, `❌ प्रकाशन विफल: ${res.error || 'अज्ञात त्रुटि'}`);
      }
    } catch (err: any) {
      showToast(frameId, `❌ त्रुटि: ${err?.message || 'अज्ञात'}`);
    }
  };

  const handleRejectFrame = async (frameId: string) => {
    try {
      const existing = dynamicVideoFrames.find((f) => f.id === frameId);
      if (!existing) return;
      const updated: DynamicFrameTemplate = {
        ...existing,
        approvalStatus: 'REJECTED',
        isTestFrame: true,
        publicationStatus: 'draft',
        updatedAt: Date.now(),
      };
      const token = getAuthToken();
      const res = await saveDynamicFrameToApi(updated, token || undefined);
      if (res.success) {
        showToast(frameId, '⚠️ वीडियो फ्रेम अस्वीकृत कर दिया गया');
        refreshFrames();
        window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
      }
    } catch (err: any) {
      showToast(frameId, `❌ त्रुटि: ${err?.message || 'अज्ञात'}`);
    }
  };

  const handleDeleteFrame = async (frameId: string, frameName?: string) => {
    if (!window.confirm(`क्या आप वाकई इस वीडियो फ्रेम "${frameName || frameId}" को हटाना चाहते हैं?`)) return;
    try {
      recordDeletedDynamicFrameId(frameId);
      if (frameName) recordDeletedDynamicFrameId(frameName);
      const token = getAuthToken();
      await fetch(getApiUrl('/api/admin/video-frames/bulk-delete'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ frameIds: [frameId] }),
      }).catch(() => {});
      await deleteDynamicFrameFromApi(frameId, token || undefined);
      showToast(frameId, '🗑️ वीडियो फ्रेम हटाया गया');
      setSelectedFrameIds((prev) => {
        const next = new Set(prev);
        next.delete(frameId);
        return next;
      });
      setLocalTombstonesVersion((v) => v + 1);
      refreshFrames();
      window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
      if (previewFrame && previewFrame.id === frameId) {
        setPreviewFrame(null);
      }
    } catch (err: any) {
      showToast(frameId, `❌ त्रुटि: ${err?.message || 'अज्ञात'}`);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedFrameIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      const ids = Array.from(selectedFrameIds);
      ids.forEach((id) => recordDeletedDynamicFrameId(id));
      const token = getAuthToken();
      await fetch(getApiUrl('/api/admin/video-frames/bulk-delete'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ frameIds: ids }),
      });
      for (const id of ids) {
        await deleteDynamicFrameFromApi(id, token || undefined).catch(() => {});
      }
      showToast('bulk', `🗑️ ${ids.length} चयनित फ्रेम हटा दिए गए`);
      setSelectedFrameIds(new Set());
      setShowBulkDeleteModal(false);
      setLocalTombstonesVersion((v) => v + 1);
      refreshFrames();
      window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
    } catch (err: any) {
      alert(`त्रुटि: ${err?.message || 'अज्ञात त्रुटि'}`);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const refreshFrames = () => {
    // 1. Fetch configs
    fetch(getApiUrl('/api/template-configs'))
      .then((res) => res.json())
      .then((data) => {
        if (data && data.configs) {
          setConfigs(data.configs);
        }
      })
      .catch(() => {});

    // 2. Fetch published video frames
    fetchDynamicFramesFromApi({ frameType: 'video' })
      .then((frames) => {
        const videoOnly = (frames || []).filter(
          (f) => f.frameMode === 'video' || f.frameType === 'video'
        );
        setDynamicVideoFrames(videoOnly);
      })
      .catch(() => {
        const locals = getLocalDynamicFrames().filter(
          (f) => f.frameMode === 'video' || f.frameType === 'video'
        );
        setDynamicVideoFrames(locals);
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

  const handleSaveFrameConfig = async (frameId: string, updates: Partial<any>) => {
    const currentCfg = configs[frameId] || {};
    const newCfg = {
      ...currentCfg,
      templateId: frameId,
      selectedTier: updates.tierEligibility || currentCfg.selectedTier || 'BASIC',
      coinPrice: updates.coinPrice !== undefined ? updates.coinPrice : currentCfg.coinPrice || 0,
      isActive: updates.isActive !== undefined ? updates.isActive : currentCfg.isActive !== false,
      customName: updates.nameHi || currentCfg.customName,
    };

    setConfigs((prev) => ({ ...prev, [frameId]: newCfg }));

    try {
      const res = await fetch(getApiUrl('/api/admin/save-template-config'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCfg),
      });
      if (res.ok) {
        showToast(frameId, '✅ वीडियो फ्रेम कॉन्फ़िगरेशन सुरक्षित!');
      } else {
        showToast(frameId, '⚠️ स्थानीय रूप से सुरक्षित');
      }
    } catch {
      showToast(frameId, '⚠️ ऑफ़लाइन सुरक्षित');
    }
  };

  // Canonical Video Frames List: Published Dynamic Video Frames + Video Frame Definitions
  const allVideoItems = useMemo(() => {
    const tombstones = getDeletedDynamicFrameIds();
    // 1. Dynamic video frames (both published and test frames)
    const dynamicItems = dynamicVideoFrames
      .filter((df) => !tombstones.has(df.id) && !tombstones.has(df.name))
      .map((df) => {
      const cfg = configs[df.id] || {};
      const ratio = df.aspectRatio || '9:16';
      const isTest = Boolean(
        df.isTestFrame ||
        df.approvalStatus === 'PENDING_TEST' ||
        df.approvalStatus === 'IN_TESTING' ||
        df.designCategory === 'TEST_FRAMES' ||
        df.publicationStatus === 'draft' ||
        df.id.startsWith('df_test_') ||
        df.id === 'df_1794938610435_g8pec'
      );
      const vRect = df.videoConfig?.videoRect || {
        x: 0,
        y: df.videoConfig?.footerPosition === 'top' ? 20 : 12,
        width: 100,
        height: ratio === '4:5' ? 76 : 76,
      };

      return {
        id: df.id,
        name: df.name,
        nameHi: df.name,
        description: df.description || `AI जनरेटेड ${ratio} वीडियो फ्रेम`,
        aspectRatio: ratio as '9:16' | '1:1' | '4:5' | '4:3',
        category: df.designCategory || 'Video Frames',
        previewUrl: df.previewImageUrl || df.sampleReferenceUrl || '',
        version: df.version || 1,
        allowedPlans: (cfg.selectedTier ? [cfg.selectedTier] : df.allowedPlans || ['BASIC']) as string[],
        coinPrice: cfg.coinPrice !== undefined ? cfg.coinPrice : 0,
        isActive: cfg.isActive !== undefined ? cfg.isActive : df.publicationStatus === 'published',
        videoRect: vRect,
        videoTargetMode: df.videoTargetMode || 'quick_video',
        footerPosition: df.videoConfig?.footerPosition || 'bottom',
        locationBadgeUrl: df.videoConfig?.locationBadgeUrl,
        watermarkText: df.videoConfig?.watermarkTextEnabled ? df.videoConfig.watermarkText : undefined,
        watermarkLogoUrl: df.videoConfig?.watermarkLogoEnabled ? df.videoConfig.watermarkLogoUrl : undefined,
        headlineMaxLines: df.videoConfig?.headlineLineCount || 3,
        isTestFrame: isTest,
        approvalStatus: df.approvalStatus || (isTest ? 'PENDING_TEST' : 'APPROVED'),
        rawDynamicFrame: df,
      };
    });

    // 2. Built-in video frame definitions (if not overridden & not tombstoned)
    const dynamicIds = new Set(dynamicItems.map((d) => d.id));
    const staticItems = VIDEO_FRAME_DEFINITIONS
      .filter((def) => !REMOVED_BUILTIN_VIDEO_FRAME_IDS.has(def.id) && !dynamicIds.has(def.id) && !tombstones.has(def.id) && !tombstones.has(def.name))
      .map((def) => {
        const cfg = configs[def.id] || {};
        const vWin = def.videoWindow || { top: 0.15, bottom: 0.9, left: 0, right: 1 };
        return {
          id: def.id,
          name: def.name,
          nameHi: cfg.customName || def.nameHi,
          description: def.description,
          aspectRatio: def.canvasRatio as '9:16' | '1:1' | '4:5' | '4:3',
          category: `Video Frame (${def.canvasRatio})`,
          previewUrl: '',
          version: 1,
          allowedPlans: cfg.selectedTier ? [cfg.selectedTier] : [def.tierEligibility || 'BASIC'],
          coinPrice: cfg.coinPrice !== undefined ? cfg.coinPrice : def.coinPrice || 0,
          isActive: cfg.isActive !== undefined ? cfg.isActive : def.isActive,
          videoRect: {
            x: vWin.left * 100,
            y: vWin.top * 100,
            width: (vWin.right - vWin.left) * 100,
            height: (vWin.bottom - vWin.top) * 100,
          },
          videoTargetMode: 'studio_mode' as const,
          footerPosition: (def.footer?.style === 'none' ? 'bottom' : 'bottom') as 'bottom' | 'top',
          locationBadgeUrl: undefined,
          watermarkText: 'AI NEWS MAKER',
          watermarkLogoUrl: undefined,
          headlineMaxLines: def.headline?.maxLines || 2,
          isTestFrame: false,
          approvalStatus: 'APPROVED' as const,
          rawDynamicFrame: undefined,
        };
      });

    return [...dynamicItems, ...staticItems];
  }, [dynamicVideoFrames, configs, localTombstonesVersion]);

  const publishedFrames = useMemo(() => {
    const tombstones = getDeletedDynamicFrameIds();
    return allVideoItems.filter(
      (f) => !f.isTestFrame &&
             f.approvalStatus !== 'PENDING_TEST' &&
             f.approvalStatus !== 'REJECTED' &&
             !f.id.startsWith('df_test_') &&
             f.id !== 'df_1794938610435_g8pec' &&
             !tombstones.has(f.id) &&
             !tombstones.has(f.name)
    );
  }, [allVideoItems, localTombstonesVersion]);

  const testVideoFrames = useMemo(() => {
    return allVideoItems.filter(
      (f) => f.isTestFrame ||
             f.approvalStatus === 'PENDING_TEST' ||
             f.approvalStatus === 'REJECTED' ||
             f.id.startsWith('df_test_') ||
             f.id === 'df_1794938610435_g8pec'
    );
  }, [allVideoItems]);

  const quickVideoTestFrames = useMemo(() => {
    return testVideoFrames.filter((f) => f.videoTargetMode === 'quick_video');
  }, [testVideoFrames]);

  const studioModeTestFrames = useMemo(() => {
    return testVideoFrames.filter((f) => f.videoTargetMode === 'studio_mode');
  }, [testVideoFrames]);

  const currentCategoryFrames = useMemo(() => {
    if (activeCategoryTab === 'published') return publishedFrames;
    if (testFrameModeFilter === 'quick_video') return quickVideoTestFrames;
    if (testFrameModeFilter === 'studio_mode') return studioModeTestFrames;
    return testVideoFrames;
  }, [activeCategoryTab, publishedFrames, testFrameModeFilter, quickVideoTestFrames, studioModeTestFrames, testVideoFrames]);

  // Filter video frames strictly by aspect ratio and search query
  const filteredFrames = useMemo(() => {
    return currentCategoryFrames.filter((f) => {
      if (selectedRatio !== 'all' && f.aspectRatio !== selectedRatio) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          f.name.toLowerCase().includes(q) ||
          f.nameHi.toLowerCase().includes(q) ||
          f.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [currentCategoryFrames, selectedRatio, searchQuery]);

  const count9_16 = currentCategoryFrames.filter((f) => f.aspectRatio === '9:16').length;
  const count1_1 = currentCategoryFrames.filter((f) => f.aspectRatio === '1:1').length;
  const count4_5 = currentCategoryFrames.filter((f) => f.aspectRatio === '4:5').length;
  const count4_3 = currentCategoryFrames.filter((f) => f.aspectRatio === '4:3').length;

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

      {/* 0. Top Category Tabs: Published vs Test Frames */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveCategoryTab('published')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition flex items-center gap-2 ${
              activeCategoryTab === 'published'
                ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white shadow-lg shadow-red-950/50'
                : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Film className="w-4 h-4 text-amber-300" />
            <span>📹 प्रकाशित वीडियो फ्रेम्स ({publishedFrames.length})</span>
          </button>

          {isMasterAdmin && (
            <button
              type="button"
              onClick={() => setActiveCategoryTab('test_frames')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition flex items-center gap-2 ${
                activeCategoryTab === 'test_frames'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black shadow-lg shadow-amber-950/50'
                  : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>🧪 टेस्ट वीडियो फ्रेम्स ({testVideoFrames.length})</span>
              {testVideoFrames.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white ml-1">
                  {testVideoFrames.length} लंबित
                </span>
              )}
            </button>
          )}
        </div>

        {isMasterAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (selectedFrameIds.size === 0) {
                  const idsToSelect = new Set<string>();
                  filteredFrames.forEach((it) => idsToSelect.add(it.id));
                  setSelectedFrameIds(idsToSelect);
                } else {
                  setShowBulkDeleteModal(true);
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-md ${
                selectedFrameIds.size > 0
                  ? 'bg-red-600 hover:bg-red-700 text-white ring-2 ring-red-400'
                  : 'bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-700/60'
              }`}
              title="चयनित डमी फ्रेम हटाएँ"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-300" />
              <span>चयनित डमी फ्रेम हटाएँ {selectedFrameIds.size > 0 ? `(${selectedFrameIds.size})` : ''}</span>
            </button>
            {selectedFrameIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedFrameIds(new Set())}
                className="px-2.5 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 border border-slate-700 cursor-pointer"
              >
                चयन रद्द
              </button>
            )}
          </div>
        )}
      </div>

      {/* Test Frames Mode Selector (Quick Video vs Studio Mode) */}
      {isMasterAdmin && activeCategoryTab === 'test_frames' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => setTestFrameModeFilter(testFrameModeFilter === 'quick_video' ? 'all' : 'quick_video')}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
              testFrameModeFilter === 'quick_video'
                ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-red-500/10 border-amber-400 text-white shadow-xl ring-1 ring-amber-400/50'
                : 'bg-slate-900/80 hover:bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-black text-sm text-white flex items-center gap-2">
                  <span>⚡ Quick Video Test Frames</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono font-black bg-amber-500 text-slate-950">
                    {quickVideoTestFrames.length}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">क्विक वीडियो मोड के लिए समर्पित टेस्ट फ्रेम</div>
              </div>
            </div>
            <div className="text-xs font-bold text-amber-400">
              {testFrameModeFilter === 'quick_video' ? '✓ चयनित' : 'देखें →'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTestFrameModeFilter(testFrameModeFilter === 'studio_mode' ? 'all' : 'studio_mode')}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
              testFrameModeFilter === 'studio_mode'
                ? 'bg-gradient-to-r from-purple-500/20 via-indigo-500/20 to-blue-500/10 border-purple-400 text-white shadow-xl ring-1 ring-purple-400/50'
                : 'bg-slate-900/80 hover:bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center shrink-0">
                <Film className="w-5 h-5" />
              </div>
              <div>
                <div className="font-black text-sm text-white flex items-center gap-2">
                  <span>🎬 Studio Mode Test Frames</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono font-black bg-purple-500 text-white">
                    {studioModeTestFrames.length}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">स्टूडियो मोड टाइमलाइन के लिए समर्पित टेस्ट फ्रेम</div>
              </div>
            </div>
            <div className="text-xs font-bold text-purple-400">
              {testFrameModeFilter === 'studio_mode' ? '✓ चयनित' : 'देखें →'}
            </div>
          </button>
        </div>
      )}

      {/* Aspect Ratio Filter Tabs & Search Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl shadow-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedRatio('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === 'all'
                ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>सभी ({currentCategoryFrames.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRatio('9:16')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === '9:16'
                ? 'bg-red-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-amber-400" />
            <span>9:16 रील्स ({count9_16})</span>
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
            <Square className="w-3.5 h-3.5 text-amber-300" />
            <span>1:1 स्क्वायर ({count1_1})</span>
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
            <RectangleHorizontal className="w-3.5 h-3.5 text-purple-300" />
            <span>4:5 पोर्ट्रेट ({count4_5})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRatio('4:3')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
              selectedRatio === '4:3'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Tv className="w-3.5 h-3.5 text-blue-300" />
            <span>4:3 टीवी ({count4_3})</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="वीडियो फ्रेम खोजें..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Video Frames Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredFrames.map((frame) => {
          return (
            <div
              key={frame.id}
              className={`bg-slate-900/90 border rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all shadow-md group ${
                frame.isTestFrame
                  ? 'border-amber-500/40 bg-gradient-to-b from-slate-900 to-amber-950/20'
                  : frame.isActive
                  ? 'border-slate-800 hover:border-amber-500/50'
                  : 'border-slate-800/40 opacity-70'
              }`}
            >
              <div>
                {/* Header Badge Row */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isMasterAdmin && (
                      <input
                        type="checkbox"
                        checked={selectedFrameIds.has(frame.id)}
                        onChange={(e) => {
                          e.stopPropagation();
                          setSelectedFrameIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(frame.id)) next.delete(frame.id);
                            else next.add(frame.id);
                            return next;
                          });
                        }}
                        className="w-4 h-4 rounded text-red-600 bg-slate-950 border-slate-700 cursor-pointer accent-red-600 shrink-0"
                        title="हटाने के लिए चुनें"
                      />
                    )}
                    <span className="font-mono text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 truncate max-w-[115px]">
                      {frame.id}
                    </span>
                    {!frame.isTestFrame && (
                      <button
                        type="button"
                        onClick={() => setPreviewFrame(frame)}
                        className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-white rounded-md text-[10px] font-bold border border-slate-700 flex items-center gap-1 cursor-pointer shrink-0 transition"
                        title="वीडियो फ्रेम प्रीव्यू देखें"
                      >
                        <Eye className="w-3 h-3 text-amber-400" />
                        <span>प्रीव्यू</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 text-[9.5px] font-black rounded bg-red-500/20 text-red-300 border border-red-500/30">
                      {frame.aspectRatio} वीडियो
                    </span>
                    <span className="px-2 py-0.5 text-[9.5px] font-bold bg-slate-800 text-slate-300 rounded">
                      v{frame.version}
                    </span>
                  </div>
                </div>

                {/* Test frame status badge if applicable */}
                {frame.isTestFrame && (
                  <div className="px-2 py-1 bg-amber-500/15 border border-amber-500/30 rounded-lg text-[10px] font-bold text-amber-300 flex items-center justify-between mb-2">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>टेस्ट वीडियो फ्रेम</span>
                    </span>
                    <span className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200">
                      {frame.approvalStatus === 'APPROVED' ? 'स्वीकृत' : frame.approvalStatus === 'REJECTED' ? 'अस्वीकृत' : 'परीक्षण लंबित'}
                    </span>
                  </div>
                )}

                {/* Video Window Preview Box */}
                <div
                  onClick={() => setPreviewFrame(frame)}
                  className="w-full h-36 rounded-xl bg-slate-950 border border-slate-800/80 overflow-hidden flex flex-col items-center justify-center relative mb-3 group-hover:border-amber-500/30 transition cursor-pointer p-2"
                  title="क्लिक करके वीडियो फ्रेम प्रीव्यू देखें"
                >
                  {/* Visual Video Slot Representation */}
                  <div
                    className="border-2 border-dashed border-amber-500/60 rounded bg-slate-900/80 flex items-center justify-center relative"
                    style={{
                      width: `${frame.videoRect.width * 0.85}%`,
                      height: `${frame.videoRect.height * 0.85}%`,
                    }}
                  >
                    <Play className="w-5 h-5 text-amber-400/80" />
                    <span className="absolute bottom-1 text-[8px] font-bold text-slate-400">मुख्य वीडियो क्षेत्र</span>
                  </div>

                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-slate-950/80 backdrop-blur-xs text-[9px] font-bold text-amber-300 border border-amber-500/30">
                    🎥 {frame.aspectRatio}
                  </span>
                  <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-slate-950/80 backdrop-blur-xs text-[9px] font-bold text-emerald-300 border border-emerald-500/30">
                    {frame.allowedPlans.join(', ')}
                  </span>
                </div>

                {/* Name & Inline Video Category Switcher */}
                <h5 className="text-sm font-bold text-white line-clamp-1">{frame.nameHi || frame.name}</h5>
                <div className="mt-1.5">
                  <select
                    value={(frame as any).designCategory || 'Regular Frame'}
                    onChange={async (e) => {
                      const nextCat = e.target.value;
                      const df = dynamicVideoFrames.find((d) => d.id === frame.id);
                      if (df) {
                        const token = await getAuthToken();
                        const updated: DynamicFrameTemplate = {
                          ...df,
                          designCategory: nextCat as any,
                          targetCategory: nextCat as any,
                          updatedAt: Date.now(),
                        };
                        await saveDynamicFrameToApi(updated, token || undefined);
                        setDynamicVideoFrames((prev) => prev.map((d) => (d.id === frame.id ? updated : d)));
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-bold cursor-pointer"
                    title="वीडियो फ्रेम की श्रेणी बदलें"
                  >
                    {['Regular Frame', 'Clean Frame', 'Three Line Frame', 'Two Line Frame', 'Double Video', 'Viral Frame'].map((c) => (
                      <option key={c} value={c}>
                        📂 {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Controls: Tier & Coins */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                      {frame.isTestFrame ? 'मेंबरशिप प्लान आवंटन:' : 'टियर एक्सेस:'}
                    </label>
                    <select
                      value={frame.allowedPlans[0] || 'BASIC'}
                      onChange={(e) => handleSaveFrameConfig(frame.id, { tierEligibility: e.target.value })}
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
                      value={frame.coinPrice}
                      onChange={(e) => handleSaveFrameConfig(frame.id, { coinPrice: Number(e.target.value) })}
                      placeholder="0"
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-white font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Actions Row */}
              {frame.isTestFrame ? (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApproveAndPublish(frame.id, frame.allowedPlans[0])}
                      className="py-1.5 px-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-[11px] font-black transition flex items-center justify-center gap-1 cursor-pointer shadow-md whitespace-nowrap"
                      title="इस फ्रेम को स्वीकृत कर पब्लिश करें"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                      <span>स्वीकृत करें</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRejectFrame(frame.id)}
                      className="py-1.5 px-2 bg-amber-950/60 hover:bg-amber-900 border border-amber-600/40 text-amber-200 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      title="अस्वीकार करें"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>अस्वीकार करें</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 flex-nowrap">
                    <button
                      type="button"
                      onClick={() => setPreviewFrame(frame)}
                      className="flex-1 min-w-0 py-1 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>प्रीव्यू</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (onEditFrame && frame.rawDynamicFrame) {
                          onEditFrame(frame.rawDynamicFrame);
                        }
                      }}
                      className="flex-1 min-w-0 py-1 px-2 bg-amber-600/30 hover:bg-amber-600 text-amber-200 hover:text-white rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 border border-amber-500/40 cursor-pointer whitespace-nowrap"
                    >
                      <Edit2 className="w-3 h-3 shrink-0" />
                      <span>एडिट</span>
                    </button>

                    {onOpenStudioWithVideoFrame && (
                      <button
                        type="button"
                        onClick={() => onOpenStudioWithVideoFrame(frame.id)}
                        className="py-1 px-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                        title="वीडियो स्टूडियो में खोलें / रिडायरेक्ट"
                      >
                        <ExternalLink className="w-3 h-3 text-sky-400 shrink-0" />
                        <span>खोलें</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteFrame(frame.id)}
                      className="p-1.5 bg-red-950/60 hover:bg-red-900 border border-red-600/40 text-red-300 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer shrink-0"
                      title="डिलीट करें"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800 flex-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSaveFrameConfig(frame.id, { isActive: !frame.isActive })}
                    className={`flex-1 min-w-0 px-2 py-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                      frame.isActive
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {frame.isActive ? <ToggleRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <ToggleLeft className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    <span>{frame.isActive ? 'सक्रिय' : 'बंद'}</span>
                  </button>

                  {isMasterAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFrame(frame.id, frame.nameHi || frame.name)}
                      className="p-1.5 bg-red-950/60 hover:bg-red-900 border border-red-600/40 text-red-300 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer shrink-0"
                      title="डिलीट करें"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (onEditFrame && frame.rawDynamicFrame) {
                        onEditFrame(frame.rawDynamicFrame);
                      } else if (onEditFrame) {
                        // Virtual dynamic frame in video mode
                        onEditFrame({
                          id: frame.id,
                          name: frame.nameHi || frame.name,
                          aspectRatio: frame.aspectRatio,
                          frameMode: 'video',
                          frameType: 'video',
                          canvasWidth: frame.aspectRatio === '4:3' ? 1440 : 1080,
                          canvasHeight: frame.aspectRatio === '4:5' ? 1350 : frame.aspectRatio === '9:16' ? 1920 : 1080,
                          designCategory: 'Special Frames',
                          allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
                          publicationStatus: 'published',
                          createdBy: 'breakingnewswala.com@gmail.com',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                          version: frame.version,
                          headerConfig: { showLogo: true, logoPosition: 'top_left', logoRect: { x: 5, y: 3.5, width: 22, height: 9 }, showLocation: true, locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 } },
                          footerConfig: { footerHeightRatio: 0.08, enforcePermanentFooter: true, footerBgColor: '#FFFFFF', footerTextColor: '#000000' },
                          photoSlots: [],
                          textSlots: [{ id: '1', name: 'हेडलाइन', role: 'headline', rect: { x: 7, y: 64, width: 86, height: 26 }, fontFamily: 'Noto Sans Devanagari', fontSize: 70, textColor: '#FFFFFF', alignment: 'center', maxLines: frame.headlineMaxLines, backgroundColor: 'transparent' }],
                          videoConfig: { displayMode: 'fit', videoRect: frame.videoRect, footerPosition: frame.footerPosition },
                          layers: [],
                        });
                      }
                    }}
                    className="flex-1 min-w-0 py-1 px-2 bg-amber-600/30 hover:bg-amber-600 text-amber-200 hover:text-white rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 border border-amber-500/40 cursor-pointer whitespace-nowrap"
                  >
                    <Edit2 className="w-3 h-3 shrink-0" />
                    <span>एडिट</span>
                  </button>

                  {onOpenStudioWithVideoFrame && (
                    <button
                      type="button"
                      onClick={() => onOpenStudioWithVideoFrame(frame.id)}
                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg border border-slate-700 transition cursor-pointer shrink-0"
                      title="वीडियो स्टूडियो में खोलें"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredFrames.length === 0 && (
        <div className="p-8 text-center bg-slate-950/50 rounded-2xl border border-slate-800 text-slate-400 text-xs space-y-2">
          <Film className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-bold text-slate-300">
            {activeCategoryTab === 'test_frames'
              ? 'कोई टेस्ट वीडियो फ्रेम लंबित नहीं है'
              : 'कोई वीडियो फ्रेम नहीं मिला'}
          </p>
          <p className="text-[11px] text-slate-500">
            {activeCategoryTab === 'test_frames'
              ? 'AI Frame Generator (Video Mode) से नया वीडियो फ्रेम तैयार करने पर वह यहां परीक्षण हेतु प्रदर्शित होगा।'
              : 'D. AI Frame Generator से नया वीडियो फ्रेम तैयार करें।'}
          </p>
        </div>
      )}

      {/* FULL-SIZE VIDEO FRAME PREVIEW MODAL */}
      {previewFrame && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-red-950 via-slate-900 to-amber-950 border-b border-amber-500/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-red-600 text-white shadow-md">
                  <Film className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-white">{previewFrame.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                    <span className="font-mono text-amber-300">{previewFrame.id}</span>
                    <span>•</span>
                    <span className="font-bold text-red-400">{previewFrame.aspectRatio} वीडियो</span>
                    <span>•</span>
                    <span className="text-emerald-400">संस्करण v{previewFrame.version}</span>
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

            {/* Modal Body: Two Columns */}
            <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Visual Video Canvas Rendering */}
              <div className="flex flex-col items-center justify-center">
                <div
                  className="relative rounded-2xl overflow-hidden border-4 border-amber-500/50 shadow-2xl bg-slate-950"
                  style={{
                    width: previewFrame.aspectRatio === '4:5' ? '280px' : previewFrame.aspectRatio === '9:16' ? '240px' : previewFrame.aspectRatio === '1:1' ? '260px' : '300px',
                    height: previewFrame.aspectRatio === '4:5' ? '350px' : previewFrame.aspectRatio === '9:16' ? '426px' : previewFrame.aspectRatio === '1:1' ? '260px' : '225px',
                  }}
                >
                  {(() => {
                    const df = previewFrame.rawDynamicFrame;
                    const vc = df?.videoConfig;
                    const vRect = vc?.videoRect || previewFrame.videoRect || { x: 0, y: 12, width: 100, height: 76 };
                    const logoRect = vc?.logoRect || df?.headerConfig?.logoRect || { x: 5, y: 3.5, width: 18, height: 7 };
                    const locRect = vc?.locationRect || vc?.locationBadgeRect || df?.headerConfig?.locationRect || { x: 5, y: 12, width: 28, height: 4.5 };
                    const headRect = vc?.headlineRect || df?.textSlots?.[0]?.rect || { x: 7, y: 63, width: 86, height: 22 };
                    const footRect = vc?.footerRect || (previewFrame.footerPosition === 'top' ? { x: 0, y: 0, width: 100, height: 8 } : previewFrame.footerPosition === 'header' ? { x: 0, y: 8, width: 100, height: 8 } : { x: 0, y: 92, width: 100, height: 8 });
                    const footerBg = df?.footerConfig?.primaryFooterColor || df?.footerConfig?.footerBgColor || '#FFFFFF';
                    const footerText = df?.footerConfig?.footerTextColor || '#0B132B';
                    const showLogo = df?.headerConfig?.showLogo !== false;
                    const showLoc = df?.headerConfig?.showLocation !== false;
                    const headColor = df?.textSlots?.[0]?.textColor || '#FFFFFF';

                    return (
                      <>
                        {/* Actual Video Visibility Area */}
                        <div
                          className="absolute bg-slate-900 border border-amber-500/40 overflow-hidden flex items-center justify-center z-5"
                          style={{
                            left: `${vRect.x}%`,
                            top: `${vRect.y}%`,
                            width: `${vRect.width}%`,
                            height: `${vRect.height}%`,
                          }}
                        >
                          <div className="text-center p-2">
                            <Play className="w-7 h-7 text-amber-400/70 mx-auto mb-1 animate-pulse" />
                            <span className="text-[10px] font-bold text-slate-300 block">मुख्य वीडियो विज़िबिलिटी क्षेत्र</span>
                            <span className="text-[8px] text-slate-400">({vc?.videoWindowAspectRatio || previewFrame.aspectRatio} विंडो)</span>
                          </div>
                        </div>

                        {/* Saved PNG Artwork Layer */}
                        {df?.primaryBackgroundAsset && (
                          <img
                            src={df.primaryBackgroundAsset}
                            alt={previewFrame.nameHi}
                            className="absolute inset-0 w-full h-full object-contain pointer-events-none z-10"
                          />
                        )}

                        {/* Channel Logo at exact saved coordinates */}
                        {showLogo && (
                          <div
                            className="absolute flex items-center justify-center bg-slate-900/85 border border-white/25 rounded px-1 text-[7px] font-black text-white z-20 overflow-hidden"
                            style={{
                              left: `${logoRect.x}%`,
                              top: `${logoRect.y}%`,
                              width: `${logoRect.width}%`,
                              height: `${logoRect.height}%`,
                            }}
                          >
                            {vc?.logoUrl ? (
                              <img src={vc.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                            ) : (
                              <span className="truncate">चैनल लोगो</span>
                            )}
                          </div>
                        )}

                        {/* Location Badge at exact saved coordinates */}
                        {showLoc && (
                          <div
                            className="absolute flex items-center justify-center z-20"
                            style={{
                              left: `${locRect.x}%`,
                              top: `${locRect.y}%`,
                              minWidth: `${Math.max(16, locRect.width)}%`,
                              height: `${Math.max(3.6, locRect.height)}%`,
                            }}
                          >
                            <div className="w-full h-full bg-red-600 rounded-full px-1.5 flex items-center justify-center gap-0.5 text-[7px] font-bold text-white shadow">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">नई दिल्ली</span>
                            </div>
                          </div>
                        )}

                        {/* Headline Area at exact saved coordinates */}
                        <div
                          className="absolute flex items-center justify-center px-1.5 z-25 pointer-events-none"
                          style={{
                            left: `${headRect.x}%`,
                            top: `${headRect.y}%`,
                            width: `${headRect.width}%`,
                            height: `${headRect.height}%`,
                          }}
                        >
                          <div
                            className="w-full font-bold text-[10px] leading-tight text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] line-clamp-3"
                            style={{ color: headColor }}
                          >
                            देश भर में मानसून का असर: कई राज्यों में भारी बारिश का अलर्ट जारी
                          </div>
                        </div>

                        {/* Footer at exact saved coordinates */}
                        <div
                          className="absolute px-2 flex items-center justify-between text-[7px] font-bold z-30 border-t border-black/15"
                          style={{
                            left: `${footRect.x}%`,
                            top: `${footRect.y}%`,
                            width: `${footRect.width}%`,
                            height: `${footRect.height}%`,
                            backgroundColor: footerBg,
                            color: footerText,
                          }}
                        >
                          <span>@breakingnewswala</span>
                          <span>वीडियो न्यूज़ नेटवर्क</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <span className="text-[11px] text-slate-400 mt-2 font-bold">वास्तविक वीडियो फ्रेम लेआउट</span>
              </div>

              {/* Specifications & Edit Actions */}
              <div className="space-y-4 text-xs">
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5">
                  <h5 className="font-bold text-sm text-amber-300">वीडियो फ्रेम विनिर्देश (Video Manifest)</h5>
                  <div className="space-y-1.5 text-slate-300 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">अनुपात (Aspect Ratio):</span>
                      <strong className="text-white">{previewFrame.aspectRatio}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">फुटर स्थिति (Footer Position):</span>
                      <strong className="text-amber-300">{previewFrame.footerPosition === 'top' ? 'शीर्ष (Top / Header)' : 'नीचे (Bottom)'}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">हेडलाइन अधिकतम पंक्तियाँ:</span>
                      <strong className="text-white">{previewFrame.headlineMaxLines} पंक्तियाँ</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">अनुमत प्लान्स:</span>
                      <strong className="text-emerald-300">{previewFrame.allowedPlans.join(', ')}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">वॉटरमार्क स्थिति:</span>
                      <strong className="text-white">
                        {previewFrame.watermarkText ? `सक्रिय ("${previewFrame.watermarkText}")` : 'अक्षम'}
                      </strong>
                    </div>
                  </div>
                </div>

                {previewFrame.isTestFrame ? (
                  <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl text-xs text-amber-200 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>🧪 टेस्ट वीडियो फ्रेम (स्थिति: {previewFrame.approvalStatus === 'APPROVED' ? 'स्वीकृत' : previewFrame.approvalStatus === 'REJECTED' ? 'अस्वीकृत' : 'परीक्षण लंबित'})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApproveAndPublish(previewFrame.id, previewFrame.allowedPlans[0])}
                      className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-lg text-xs cursor-pointer shadow-md flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>स्वीकृत व लाइव करें</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-red-950/30 border border-red-500/30 rounded-xl text-xs text-red-200">
                    ℹ️ यह वीडियो फ्रेम पब्लिश हो चुका है। एडिट करने पर सुरक्षित वर्शनिंग के साथ नया वर्शन तैयार होगा।
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewFrame;
                      setPreviewFrame(null);
                      if (onEditFrame && target.rawDynamicFrame) {
                        onEditFrame(target.rawDynamicFrame);
                      } else if (onEditFrame) {
                        onEditFrame({
                          id: target.id,
                          name: target.name,
                          aspectRatio: target.aspectRatio as any,
                          frameMode: 'video',
                          frameType: 'video',
                          canvasWidth: target.aspectRatio === '4:3' ? 1440 : 1080,
                          canvasHeight: target.aspectRatio === '4:5' ? 1350 : target.aspectRatio === '9:16' ? 1920 : 1080,
                          designCategory: 'Special Frames',
                          allowedPlans: ['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'],
                          publicationStatus: 'published',
                          createdBy: 'breakingnewswala.com@gmail.com',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                          version: target.version,
                          headerConfig: { showLogo: true, logoPosition: 'top_left', logoRect: { x: 5, y: 3.5, width: 22, height: 9 }, showLocation: true, locationRect: { x: 5, y: 13.5, width: 28, height: 4.5 } },
                          footerConfig: { footerHeightRatio: 0.08, enforcePermanentFooter: true, footerBgColor: '#FFFFFF', footerTextColor: '#000000' },
                          photoSlots: [],
                          textSlots: [{ id: '1', name: 'हेडलाइन', role: 'headline', rect: { x: 7, y: 64, width: 86, height: 26 }, fontFamily: 'Noto Sans Devanagari', fontSize: 70, textColor: '#FFFFFF', alignment: 'center', maxLines: target.headlineMaxLines, backgroundColor: 'transparent' }],
                          videoConfig: { displayMode: 'fit', videoRect: target.videoRect, footerPosition: target.footerPosition },
                          layers: [],
                        });
                      }
                    }}
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Edit2 className="w-4 h-4" />
                    <span>✏️ इस वीडियो फ्रेम को एडिट करें</span>
                  </button>

                  {onOpenStudioWithVideoFrame && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenStudioWithVideoFrame(previewFrame.id);
                        setPreviewFrame(null);
                      }}
                      className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4 text-amber-400" />
                      <span>स्टूडियो में खोलें</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Module 2: Master Admin Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-600/50 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-red-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-red-500" />
                <span>डमी वीडियो फ्रेम हटाने की पुष्टि ({selectedFrameIds.size})</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              क्या आप वाकई निम्नलिखित <strong>{selectedFrameIds.size}</strong> चयनित वीडियो फ्रेम्स को कैटलॉग से स्थायी रूप से हटाना चाहते हैं? यह क्रिया स्थायी है और सर्वर टॉम्बस्टोन में दर्ज हो जाएगी।
            </p>

            <div className="max-h-48 overflow-y-auto space-y-1.5 bg-slate-950 p-3 rounded-xl border border-slate-800">
              {Array.from(selectedFrameIds).map((id) => {
                const item = allVideoItems.find((f) => f.id === id);
                return (
                  <div key={id} className="flex items-center justify-between text-xs py-1 border-b border-slate-900/60 last:border-b-0">
                    <span className="font-bold text-white truncate max-w-[220px]">
                      {item?.nameHi || item?.name || id}
                    </span>
                    <span className="font-mono text-[10px] text-amber-400 bg-slate-900 px-1.5 py-0.5 rounded">
                      {id}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(false)}
                disabled={isBulkDeleting}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleBulkDeleteConfirm}
                disabled={isBulkDeleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg shadow-red-950/50 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isBulkDeleting ? 'हटाया जा रहा है...' : 'पुष्टि करें एवं हटाएं'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
