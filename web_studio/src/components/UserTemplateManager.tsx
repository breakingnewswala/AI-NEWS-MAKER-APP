import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Check,
  Eye,
  Crown,
  Layers,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  Upload,
  Layout,
  ExternalLink,
  Search,
  CheckCircle2,
  X,
  Power,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Film,
  Smartphone,
} from 'lucide-react';
import {
  getCustomFrames,
  saveCustomFrame,
  deleteCustomFrame,
  setActiveCustomFrameId,
  getActiveCustomFrameId,
  CustomFrameItem,
} from '../lib/customFramesManager';
import {
  getUserCustomTemplates,
  saveUserCustomTemplate,
  deleteUserCustomTemplate,
  UserCustomTemplate,
} from '../lib/userTemplatesManager';
import { AdminTemplatePlanManager } from './AdminTemplatePlanManager';
import { AdminVideoTemplateControl } from './AdminVideoTemplateControl';
import { AdminStoryTemplateControl } from './AdminStoryTemplateControl';
import { EPaperTemplateControl } from './EPaperTemplateControl';
import { AdminAssetLibrariesManager } from './AdminAssetLibrariesManager';
const DynamicFrameGeneratorModal = React.lazy(() => import('./DynamicFrameGeneratorModal').then((m) => ({ default: m.DynamicFrameGeneratorModal })));
import { ErrorBoundary } from './ErrorBoundary';
import { DynamicFrameTemplate, DynamicAspectRatio } from '../types/dynamicFrame';
import {
  fetchDynamicFramesFromApi,
  deleteDynamicFrameFromApi,
  getLocalDynamicFrames,
} from '../lib/dynamicFramesManager';
import {
  getUserSubscription,
  isUserAdmin,
  isUserMasterAdmin,
  isEffectiveSuperAdmin,
  getPlanUsers,
  assignCustomHeaderFooterToUser,
  getAssignedCustomHeaderFooter,
  PlanUserRecord,
} from '../lib/userPlanManager';
import { getAuthToken } from '../lib/apiConfig';

interface UserTemplateManagerProps {
  currentUser?: any;
  isAdmin?: boolean;
  defaultTab?: 'frames' | 'templates' | 'admin' | 'custom_hf';
  onOpenStudioWithTemplate?: (templateId: string) => void;
  onClose?: () => void;
}

export const UserTemplateManager: React.FC<UserTemplateManagerProps> = ({
  currentUser,
  isAdmin = false,
  defaultTab,
  onOpenStudioWithTemplate,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'frames' | 'templates' | 'admin' | 'custom_hf'>(
    defaultTab || (isAdmin ? 'admin' : 'frames')
  );
  const [frames, setFrames] = useState<CustomFrameItem[]>([]);
  const [userTemplates, setUserTemplates] = useState<UserCustomTemplate[]>([]);
  const [activeFrameId, setActiveFrameId] = useState<string | null>(null);

  // Custom Header & Footer + Single PNG Frame Approval State (Part L & Section D)
  const [planUsers, setPlanUsers] = useState<PlanUserRecord[]>(() => (typeof window !== 'undefined' ? getPlanUsers() : []));
  const [assignUserEmail, setAssignUserEmail] = useState('');
  const [assignHeaderUrl, setAssignHeaderUrl] = useState('');
  const [assignFooterUrl, setAssignFooterUrl] = useState('');
  const [assignSingleFrameUrl, setAssignSingleFrameUrl] = useState('');
  const [assignSingleFrameRatio, setAssignSingleFrameRatio] = useState<'4:5' | '1:1' | '9:16'>('4:5');
  const [assignCustomActive, setAssignCustomActive] = useState(true);
  const [assignCustomMsg, setAssignCustomMsg] = useState('');
  const [hfSearch, setHfSearch] = useState('');
  const [previewUserHF, setPreviewUserHF] = useState<{
    user: PlanUserRecord;
    headerUrl: string;
    footerUrl: string;
    singleFrameUrl?: string;
    singleFrameAspectRatio?: '4:5' | '1:1' | '9:16';
    previewRatio?: '4:5' | '1:1' | '9:16';
    active: boolean;
  } | null>(null);

  // Admin Section Accordion States (Part 15 + Section C: Story Template Control + Section E: AI Frame Generator)
  const [isCustomLibraryExpanded, setIsCustomLibraryExpanded] = useState(false);
  const [isGraphicsExpanded, setIsGraphicsExpanded] = useState(false);
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);
  const [isStoryExpanded, setIsStoryExpanded] = useState(false);
  const [isEpaperExpanded, setIsEpaperExpanded] = useState(false);
  const [isApprovalExpanded, setIsApprovalExpanded] = useState(false);
  const [isFrameGenExpanded, setIsFrameGenExpanded] = useState(false);
  const [isGraphicGenExpanded, setIsGraphicGenExpanded] = useState(false);

  // Section D: AI Frame Generator Modal & Frame Management State
  const [isDynamicFrameModalOpen, setIsDynamicFrameModalOpen] = useState(false);
  const [selectedGeneratorMode, setSelectedGeneratorMode] = useState<'photo' | 'video' | 'epaper'>('photo');
  const [selectedEditEpaperTemplate, setSelectedEditEpaperTemplate] = useState<any | null>(null);
  const [selectedGeneratorAspect, setSelectedGeneratorAspect] = useState<DynamicAspectRatio>('4:5');
  const [selectedGeneratorFrameType, setSelectedGeneratorFrameType] = useState<'standard' | 'story' | 'statement'>('standard');
  const [selectedGeneratorCategory, setSelectedGeneratorCategory] = useState<import('../types/dynamicFrame').NewsFrameCategory | undefined>(undefined);
  const [selectedEditFrame, setSelectedEditFrame] = useState<DynamicFrameTemplate | null>(null);
  const [dynamicFramesList, setDynamicFramesList] = useState<DynamicFrameTemplate[]>(() =>
    typeof window !== 'undefined' ? getLocalDynamicFrames() : []
  );
  const [dynamicFramesLoading, setDynamicFramesLoading] = useState(false);
  const [dfRatioFilter, setDfRatioFilter] = useState<'all' | '4:5' | '9:16'>('all');
  const [dfSearch, setDfSearch] = useState('');

  // Admin & Master Admin Verification for Frame Creation and Publishing
  const isMasterAdmin = isUserMasterAdmin(currentUser) || isEffectiveSuperAdmin(currentUser);
  const canManageFrames = isMasterAdmin || isAdmin || isUserAdmin(currentUser);

  // New Frame Creation State - Dual Mode: Combo Header+Footer vs Single Frame (4:5, 1:1, 9:16)
  const [isAddingFrame, setIsAddingFrame] = useState(false);
  const [customUploadType, setCustomUploadType] = useState<'combo_hf' | 'single_frame'>('single_frame');
  const [newFrameName, setNewFrameName] = useState('');
  const [newFrameAsset, setNewFrameAsset] = useState('');
  const [newFrameAspectRatio, setNewFrameAspectRatio] = useState<'4:5' | '1:1' | '9:16'>('4:5');
  const [newFrameTargetUserEmail, setNewFrameTargetUserEmail] = useState('');
  const [newHeaderAsset, setNewHeaderAsset] = useState('');
  const [newFooterAsset, setNewFooterAsset] = useState('');
  const [frameError, setFrameError] = useState('');

  // New Template Creation State
  const [isAddingTemplate, setIsAddingTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateBase, setNewTemplateBase] = useState('graphic_001');
  const [newTemplateLines, setNewTemplateLines] = useState(3);
  const [newTemplateDesc, setNewTemplateDesc] = useState('');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const refreshDynamicFrames = async () => {
    setDynamicFramesLoading(true);
    try {
      const list = await fetchDynamicFramesFromApi();
      setDynamicFramesList(list || []);
    } catch {
      setDynamicFramesList(getLocalDynamicFrames());
    } finally {
      setDynamicFramesLoading(false);
    }
  };

  const refreshData = () => {
    const email = currentUser?.email;
    setFrames(getCustomFrames(email));
    setUserTemplates(getUserCustomTemplates(email));
    setActiveFrameId(getActiveCustomFrameId());
    refreshDynamicFrames();
  };

  useEffect(() => {
    refreshData();

    const handleFramesUpdate = () => refreshData();
    const handleTemplatesUpdate = () => refreshData();
    const handleDynamicFramesUpdate = () => refreshDynamicFrames();

    window.addEventListener('ai_news_custom_frames_updated', handleFramesUpdate);
    window.addEventListener('ai_news_user_templates_updated', handleTemplatesUpdate);
    window.addEventListener('ai_news_dynamic_frames_updated', handleDynamicFramesUpdate);
    window.addEventListener('dynamic_frames_updated', handleDynamicFramesUpdate);

    return () => {
      window.removeEventListener('ai_news_custom_frames_updated', handleFramesUpdate);
      window.removeEventListener('ai_news_user_templates_updated', handleTemplatesUpdate);
      window.removeEventListener('ai_news_dynamic_frames_updated', handleDynamicFramesUpdate);
      window.removeEventListener('dynamic_frames_updated', handleDynamicFramesUpdate);
    };
  }, [currentUser?.email]);

  useEffect(() => {
    const handleOpenFrameEditor = (e: any) => {
      const frame = e.detail?.frame;
      if (frame) {
        setSelectedEditFrame(frame);
        setSelectedGeneratorMode(frame.frameMode === 'video' ? 'video' : 'photo');
        setIsDynamicFrameModalOpen(true);
      }
    };
    window.addEventListener('ai_news_open_dynamic_frame_editor', handleOpenFrameEditor);
    return () => window.removeEventListener('ai_news_open_dynamic_frame_editor', handleOpenFrameEditor);
  }, []);

  const handleDeleteDynamicFrame = async (frame: DynamicFrameTemplate) => {
    if (!canManageFrames) {
      alert('केवल अधिकृत एडमिन ही फ्रेम डिलीट कर सकते हैं।');
      return;
    }
    if (window.confirm(`क्या आप "${frame.name}" फ्रेम को डिलीट करना चाहते हैं?`)) {
      const token = getAuthToken();
      const success = await deleteDynamicFrameFromApi(frame.id, token);
      if (success) {
        refreshDynamicFrames();
        showToast(`🗑️ "${frame.name}" फ्रेम सफलतापूर्वक हटा दिया गया`);
      } else {
        showToast('❌ फ्रेम हटाने में विफल');
      }
    }
  };

  // Frame Upload Handler
  const handleFrameFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFrameError('');
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const res = uploadEvent.target?.result as string;
      if (res) {
        setNewFrameAsset(res);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleHeaderFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFrameError('');
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const res = uploadEvent.target?.result as string;
      if (res) {
        setNewHeaderAsset(res);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFooterFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFrameError('');
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const res = uploadEvent.target?.result as string;
      if (res) {
        setNewFooterAsset(res);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveFrame = () => {
    const email = (canManageFrames && newFrameTargetUserEmail.trim())
      ? newFrameTargetUserEmail.trim().toLowerCase()
      : (currentUser?.email || 'user');
    const name = newFrameName.trim() || (customUploadType === 'combo_hf' ? 'कस्टम हेडर-फुटर कॉम्बो' : `कस्टम ${newFrameAspectRatio} फ्रेम`);

    if (customUploadType === 'combo_hf') {
      if (!newHeaderAsset && !newFooterAsset) {
        setFrameError('कृपया कम से कम हेडर या फुटर ट्रांसपेरेंट PNG चुनें');
        return;
      }
      saveCustomFrame({
        userId: email,
        name,
        assetUrl: newHeaderAsset || newFooterAsset || '',
        headerUrl: newHeaderAsset || undefined,
        footerUrl: newFooterAsset || undefined,
        frameType: 'header_footer',
        aspectRatio: '4:5',
      });
      assignCustomHeaderFooterToUser(email, {
        headerUrl: newHeaderAsset || '',
        footerUrl: newFooterAsset || '',
        active: true,
      });
      setNewFrameName('');
      setNewHeaderAsset('');
      setNewFooterAsset('');
      setNewFrameTargetUserEmail('');
      setIsAddingFrame(false);
      setPlanUsers(getPlanUsers());
      refreshData();
      showToast(`✅ "${name}" (${email}) के लिए सफलतापूर्वक सहेजा व असाइन किया गया!`);
      return;
    }

    if (!newFrameAsset) {
      setFrameError(`कृपया ${newFrameAspectRatio} ट्रांसपेरेंट PNG इमेज फाइल चुनें`);
      return;
    }

    saveCustomFrame({
      userId: email,
      name,
      assetUrl: newFrameAsset,
      aspectRatio: newFrameAspectRatio,
      frameType: newFrameAspectRatio === '1:1' ? 'full_1_1' : newFrameAspectRatio === '9:16' ? 'full_9_16' : 'full_4_5',
    });
    // Also save in user's own frame library if admin created it for another user
    if (currentUser?.email && email !== currentUser.email.toLowerCase().trim()) {
      saveCustomFrame({
        userId: currentUser.email.toLowerCase().trim(),
        name: `${name} (${email})`,
        assetUrl: newFrameAsset,
        aspectRatio: newFrameAspectRatio,
        frameType: newFrameAspectRatio === '1:1' ? 'full_1_1' : newFrameAspectRatio === '9:16' ? 'full_9_16' : 'full_4_5',
      });
    }
    assignCustomHeaderFooterToUser(email, {
      singleFrameUrl: newFrameAsset,
      singleFrameAspectRatio: newFrameAspectRatio,
      active: true,
    });
    setNewFrameName('');
    setNewFrameAsset('');
    setNewFrameTargetUserEmail('');
    setIsAddingFrame(false);
    setPlanUsers(getPlanUsers());
    refreshData();
    showToast(`✅ "${name}" (${newFrameAspectRatio}) कस्टम फ्रेम सफलतापूर्वक बनाई व असाइन की गई!`);
  };

  const handleDeleteFrame = (id: string, name: string) => {
    if (window.confirm(`क्या आप "${name}" कस्टम फ्रेम को डिलीट करना चाहते हैं?`)) {
      deleteCustomFrame(id);
      refreshData();
      showToast(`🗑️ "${name}" फ्रेम हटा दी गई`);
    }
  };

  const handleToggleActivateFrame = (id: string, name: string) => {
    const isCurrentlyActive = activeFrameId === id;
    const nextId = isCurrentlyActive ? null : id;
    setActiveCustomFrameId(nextId);
    setActiveFrameId(nextId);
    refreshData();
    showToast(isCurrentlyActive ? 'डिफ़ॉल्ट फ्रेम लागू की गई' : `✅ "${name}" फ्रेम सक्रिय की गई!`);
  };

  // Template Handlers
  const handleSaveTemplate = () => {
    const name = newTemplateName.trim() || 'कस्टम टेम्पलेट';
    saveUserCustomTemplate(
      {
        name,
        baseTemplateId: newTemplateBase,
        aspectRatio: '4:5',
        headlineMaxLines: newTemplateLines,
        description: newTemplateDesc || 'कस्टम डिज़ाइन टेम्पलेट',
        previewUrl: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=600&q=80',
      },
      currentUser?.email
    );
    setNewTemplateName('');
    setNewTemplateDesc('');
    setIsAddingTemplate(false);
    refreshData();
    showToast(`✅ नया टेम्पलेट "${name}" सफलतापूर्वक बनाया गया!`);
  };

  const handleDeleteTemplate = (id: string, name: string) => {
    if (window.confirm(`क्या आप "${name}" टेम्पलेट को डिलीट करना चाहते हैं?`)) {
      deleteUserCustomTemplate(id);
      refreshData();
      showToast(`🗑️ "${name}" टेम्पलेट हटा दिया गया`);
    }
  };

  const handleSelectUserForCustomHF = (email: string) => {
    setAssignUserEmail(email);
    if (!email) {
      setAssignHeaderUrl('');
      setAssignFooterUrl('');
      setAssignSingleFrameUrl('');
      setAssignSingleFrameRatio('4:5');
      setAssignCustomActive(true);
      return;
    }
    const current = getAssignedCustomHeaderFooter(email);
    let profileHF: any = null;
    try {
      const pStr = localStorage.getItem(`user_profile_${email.toLowerCase().trim()}`);
      if (pStr) profileHF = JSON.parse(pStr);
    } catch {}
    if (current) {
      setAssignHeaderUrl(current.headerUrl || current.customHeaderPng || profileHF?.customHeaderPng || '');
      setAssignFooterUrl(current.footerUrl || current.customFooterPng || profileHF?.customFooterPng || '');
      setAssignSingleFrameUrl(current.singleFrameUrl || profileHF?.customSingleFramePng || '');
      setAssignSingleFrameRatio(current.singleFrameAspectRatio || profileHF?.customSingleFrameAspectRatio || '4:5');
      setAssignCustomActive(current.active !== false);
    } else {
      setAssignHeaderUrl(profileHF?.customHeaderPng || '');
      setAssignFooterUrl(profileHF?.customFooterPng || '');
      setAssignSingleFrameUrl(profileHF?.customSingleFramePng || '');
      setAssignSingleFrameRatio(profileHF?.customSingleFrameAspectRatio || '4:5');
      setAssignCustomActive(true);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'header' | 'footer' | 'single_frame') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (target === 'header') setAssignHeaderUrl(dataUrl);
      else if (target === 'footer') setAssignFooterUrl(dataUrl);
      else if (target === 'single_frame') setAssignSingleFrameUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleAssignCustomHeaderFooter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignUserEmail.trim()) {
      setAssignCustomMsg('❌ कृपया सूची से यूज़र चुनें!');
      return;
    }
    const success = assignCustomHeaderFooterToUser(assignUserEmail.trim(), {
      headerUrl: assignHeaderUrl.trim(),
      footerUrl: assignFooterUrl.trim(),
      singleFrameUrl: assignSingleFrameUrl.trim(),
      singleFrameAspectRatio: assignSingleFrameRatio,
      active: assignCustomActive,
    });
    if (success) {
      setPlanUsers(getPlanUsers());
      refreshData();
      setAssignCustomMsg(`✅ ${assignUserEmail.trim()} के लिए कस्टम हेडर/फुटर व सिंगल PNG फ्रेम (${assignSingleFrameRatio}) सफलतापूर्वक असाइन व अपडेट हो गया!`);
      setTimeout(() => setAssignCustomMsg(''), 5000);
    } else {
      setAssignCustomMsg('❌ यूज़र रिकॉर्ड नहीं मिला!');
    }
  };

  const handleApproveCustomHF = (
    email: string,
    headerUrl: string,
    footerUrl: string,
    singleFrameUrl?: string,
    singleFrameAspectRatio?: '4:5' | '1:1' | '9:16'
  ) => {
    const success = assignCustomHeaderFooterToUser(email, {
      headerUrl,
      footerUrl,
      singleFrameUrl: singleFrameUrl || '',
      singleFrameAspectRatio: singleFrameAspectRatio || '4:5',
      active: true,
    });
    if (success) {
      setPlanUsers(getPlanUsers());
      refreshData();
      showToast(`✅ ${email} का कस्टम फ्रेम / हेडर-फुटर स्वीकृत (Approved) हो गया!`);
      if (previewUserHF && previewUserHF.user.email === email) {
        setPreviewUserHF({ ...previewUserHF, active: true });
      }
    }
  };

  const handleRejectCustomHF = (email: string) => {
    const success = assignCustomHeaderFooterToUser(email, {
      headerUrl: '',
      footerUrl: '',
      singleFrameUrl: '',
      active: false,
    });
    if (success) {
      setPlanUsers(getPlanUsers());
      refreshData();
      showToast(`❌ ${email} का कस्टम फ्रेम / हेडर-फुटर अस्वीकृत (Rejected) कर दिया गया`);
      if (previewUserHF && previewUserHF.user.email === email) {
        setPreviewUserHF(null);
      }
    }
  };

  const sub = getUserSubscription();
  const isVipOrPro = isAdmin || sub.tier === 'professional' || sub.tier === 'ultra';

  const renderApprovalSection = () => (
    <div className="space-y-6">
      {/* Header info card */}
      <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-500/40 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-600 text-white shadow-lg shadow-purple-600/30">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-base font-black text-white">
              कस्टम हेडर, फुटर व सिंगल PNG फ्रेम अप्रूवल व असाइनमेंट (4:5, 1:1, 9:16)
            </h4>
            <p className="text-xs text-purple-200 mt-0.5">
              PRO व VIP DESK यूज़र्स के कस्टम हेडर/फुटर एवं सिंगल PNG कस्टम फ्रेम (4:5, 1:1, 9:16) की समीक्षा करें, लाइव प्रीव्यू देखें व एक क्लिक में अप्रूव/रिजेक्ट करें।
            </p>
          </div>
        </div>
        <span className="px-3 py-1 bg-purple-900/80 text-purple-300 border border-purple-500/40 text-[11px] font-black rounded-lg shrink-0">
          4:5 • 1:1 • 9:16 SUPPORTED
        </span>
      </div>

      {/* Direct Assignment Form Card */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" />
            <h5 className="text-sm font-black text-white">यूज़र को नया कस्टम हेडर / फुटर या सिंगल PNG कस्टम फ्रेम (4:5, 1:1, 9:16) असाइन करें</h5>
          </div>
          <span className="text-xs text-slate-400 font-mono">कुल यूज़र्स: {planUsers.length}</span>
        </div>

        {assignCustomMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500 text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{assignCustomMsg}</span>
          </div>
        )}

        <form onSubmit={handleAssignCustomHeaderFooter} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. User Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center justify-between">
                <span>1. यूज़र चुनें (Select User) *</span>
              </label>
              <select
                value={assignUserEmail}
                onChange={(e) => handleSelectUserForCustomHF(e.target.value)}
                className="w-full bg-slate-950 border border-purple-500/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400 cursor-pointer font-bold"
                required
              >
                <option value="">-- यूज़र चुनें --</option>
                <optgroup label="पात्र यूज़र्स (PRO & VIP DESK)">
                  {planUsers
                    .filter((u) => u.tier === 'professional' || u.tier === 'ultra' || u.role === 'admin')
                    .map((u, idx) => (
                      <option key={`${u.email}-${idx}`} value={u.email}>
                        ⭐ {u.name ? `${u.name} (${u.email})` : u.email} — [{u.tier ? u.tier.toUpperCase() : 'PRO'}]
                      </option>
                    ))}
                </optgroup>
                <optgroup label="अन्य यूज़र्स">
                  {planUsers
                    .filter((u) => u.tier !== 'professional' && u.tier !== 'ultra' && u.role !== 'admin')
                    .map((u, idx) => (
                      <option key={`${u.email}-${idx}`} value={u.email}>
                        {u.name ? `${u.name} (${u.email})` : u.email}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>

            {/* 2. Custom Header PNG */}
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center justify-between">
                <span>2. Custom Header (PNG)</span>
                {assignHeaderUrl && (
                  <button
                    type="button"
                    onClick={() => setAssignHeaderUrl('')}
                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                  >
                    हटाएँ
                  </button>
                )}
              </label>
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={assignHeaderUrl}
                  onChange={(e) => setAssignHeaderUrl(e.target.value)}
                  placeholder="Header URL या अपलोड करें..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                />
                <div className="flex items-center gap-2">
                  <label className="flex-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700 transition">
                    <Upload className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span className="truncate">हेडर अपलोड</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleFileUpload(e, 'header')}
                      className="hidden"
                    />
                  </label>
                  {assignHeaderUrl && (
                    <div className="w-10 h-7 rounded border border-purple-500/50 overflow-hidden bg-slate-950 shrink-0">
                      <img src={assignHeaderUrl} alt="Header" className="w-full h-full object-contain" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Custom Footer PNG */}
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center justify-between">
                <span>3. Custom Footer (PNG)</span>
                {assignFooterUrl && (
                  <button
                    type="button"
                    onClick={() => setAssignFooterUrl('')}
                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                  >
                    हटाएँ
                  </button>
                )}
              </label>
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={assignFooterUrl}
                  onChange={(e) => setAssignFooterUrl(e.target.value)}
                  placeholder="Footer URL या अपलोड करें..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                />
                <div className="flex items-center gap-2">
                  <label className="flex-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700 transition">
                    <Upload className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="truncate">फुटर अपलोड</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleFileUpload(e, 'footer')}
                      className="hidden"
                    />
                  </label>
                  {assignFooterUrl && (
                    <div className="w-10 h-7 rounded border border-indigo-500/50 overflow-hidden bg-slate-950 shrink-0">
                      <img src={assignFooterUrl} alt="Footer" className="w-full h-full object-contain" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4. Single Custom Frame PNG (4:5 / 1:1 / 9:16) */}
            <div>
              <div className="flex items-center justify-between mb-1.5 gap-1">
                <label className="text-xs font-bold text-amber-300 truncate">
                  4. Single Frame (PNG)
                </label>
                <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                  {(['4:5', '1:1', '9:16'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAssignSingleFrameRatio(r)}
                      className={`px-1.5 py-0.5 text-[10px] font-black rounded cursor-pointer transition ${
                        assignSingleFrameRatio === r
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {assignSingleFrameUrl && (
                  <button
                    type="button"
                    onClick={() => setAssignSingleFrameUrl('')}
                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                  >
                    हटाएँ
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={assignSingleFrameUrl}
                  onChange={(e) => setAssignSingleFrameUrl(e.target.value)}
                  placeholder={`Single PNG (${assignSingleFrameRatio}) URL या अपलोड...`}
                  className="w-full bg-slate-950 border border-amber-500/40 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <div className="flex items-center gap-2">
                  <label className="flex-1 px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-amber-500/40 transition">
                    <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">सिंगल PNG ({assignSingleFrameRatio}) अपलोड</span>
                    <input
                      type="file"
                      accept="image/png,image/webp"
                      onChange={(e) => handleFileUpload(e, 'single_frame')}
                      className="hidden"
                    />
                  </label>
                  {assignSingleFrameUrl && (
                    <div className="w-10 h-7 rounded border border-amber-500/50 overflow-hidden bg-slate-950 shrink-0">
                      <img src={assignSingleFrameUrl} alt="Single Frame" className="w-full h-full object-contain" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-300">स्थिति:</span>
              <button
                type="button"
                onClick={() => setAssignCustomActive(!assignCustomActive)}
                className={`px-3 py-1 rounded-xl text-xs font-black border transition flex items-center gap-1.5 cursor-pointer ${
                  assignCustomActive
                    ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                <Power className={`w-3 h-3 ${assignCustomActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>{assignCustomActive ? 'Active (सक्रिय)' : 'Inactive (निष्क्रिय)'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {(assignHeaderUrl || assignFooterUrl || assignSingleFrameUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    const matched = planUsers.find((u) => u.email === assignUserEmail) || { email: assignUserEmail, name: 'यूज़र' };
                    setPreviewUserHF({
                      user: matched as any,
                      headerUrl: assignHeaderUrl,
                      footerUrl: assignFooterUrl,
                      singleFrameUrl: assignSingleFrameUrl,
                      singleFrameAspectRatio: assignSingleFrameRatio,
                      previewRatio: assignSingleFrameRatio,
                      active: assignCustomActive,
                    });
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-slate-700 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-blue-400" />
                  <span>लाइव प्रिव्यू (4:5 / 1:1 / 9:16)</span>
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-1.5 cursor-pointer transition active:scale-95"
              >
                <Check className="w-3.5 h-3.5" />
                <span>कस्टम फ्रेम / हेडर-फुटर सेव करें</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Review List & Approvals Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h5 className="text-base font-black text-white">कस्टम हेडर / फुटर व सिंगल PNG फ्रेम समीक्षा एवं अनुमोदन सूची</h5>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={hfSearch}
              onChange={(e) => setHfSearch(e.target.value)}
              placeholder="यूज़र नाम या ईमेल खोजें..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
            />
          </div>
        </div>

        {/* Table of Users with Custom HF or Single PNG Frame */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] font-black tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-3">यूज़र विवरण</th>
                <th className="p-3">प्लान टियर</th>
                <th className="p-3 text-center">हेडर इमेज</th>
                <th className="p-3 text-center">फुटर इमेज</th>
                <th className="p-3 text-center">सिंगल PNG फ्रेम (4:5/1:1/9:16)</th>
                <th className="p-3 text-center">स्थिति</th>
                <th className="p-3 text-right">कार्रवाई (Actions)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
              {(() => {
                const list = planUsers
                  .map((u) => {
                    const assigned = getAssignedCustomHeaderFooter(u.email);
                    let profileHF: any = null;
                    try {
                      const pStr = localStorage.getItem(`user_profile_${u.email.toLowerCase().trim()}`);
                      if (pStr) profileHF = JSON.parse(pStr);
                    } catch {}
                    const userCustomFrames = getCustomFrames(u.email);
                    const latestSingleFrame = userCustomFrames.find((f) => f.frameType !== 'header_footer' && f.assetUrl);
                    const headerUrl = assigned?.headerUrl || assigned?.customHeaderPng || profileHF?.customHeaderPng || '';
                    const footerUrl = assigned?.footerUrl || assigned?.customFooterPng || profileHF?.customFooterPng || '';
                    const singleFrameUrl =
                      assigned?.singleFrameUrl ||
                      profileHF?.customSingleFramePng ||
                      u.assignedSingleFrameUrl ||
                      latestSingleFrame?.assetUrl ||
                      '';
                    const singleFrameAspectRatio: '4:5' | '1:1' | '9:16' =
                      assigned?.singleFrameAspectRatio ||
                      profileHF?.customSingleFrameAspectRatio ||
                      u.assignedSingleFrameAspectRatio ||
                      (latestSingleFrame?.aspectRatio as any) ||
                      '4:5';
                    const hasHF = Boolean(headerUrl || footerUrl || singleFrameUrl);
                    const active = assigned ? assigned.active !== false && hasHF : hasHF;
                    const isPending = hasHF && !assigned;
                    return {
                      user: u,
                      headerUrl,
                      footerUrl,
                      singleFrameUrl,
                      singleFrameAspectRatio,
                      hasHF,
                      active,
                      isPending,
                    };
                  })
                  .filter((item) => {
                    if (!hfSearch.trim()) return true;
                    const q = hfSearch.toLowerCase();
                    return (
                      item.user.name?.toLowerCase().includes(q) ||
                      item.user.email.toLowerCase().includes(q) ||
                      item.user.channelName?.toLowerCase().includes(q)
                    );
                  });

                if (list.length === 0) {
                  return (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                        कोई यूज़र या कस्टम फ्रेम/हेडर-फुटर नहीं मिला।
                      </td>
                    </tr>
                  );
                }

                return list.map((item, idx) => (
                  <tr key={`${item.user.email}-${idx}`} className="hover:bg-slate-800/30 transition">
                    <td className="p-3">
                      <div className="font-bold text-white text-xs">{item.user.name || item.user.channelName || 'यूज़र'}</div>
                      <div className="text-[11px] text-slate-400 font-mono truncate max-w-[200px]">{item.user.email}</div>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 text-[10px] font-black rounded-full uppercase border ${
                        item.user.tier === 'ultra'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                          : item.user.tier === 'professional'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-400/50'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}>
                        {item.user.tier === 'ultra' ? 'VIP DESK' : item.user.tier.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {item.headerUrl ? (
                        <div
                          onClick={() => setPreviewUserHF({ ...item, previewRatio: item.singleFrameAspectRatio || '4:5' })}
                          className="w-14 h-8 mx-auto bg-slate-950 border border-slate-700 rounded-lg p-0.5 overflow-hidden flex items-center justify-center cursor-pointer hover:scale-105 transition"
                        >
                          <img src={item.headerUrl} alt="Header" className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {item.footerUrl ? (
                        <div
                          onClick={() => setPreviewUserHF({ ...item, previewRatio: item.singleFrameAspectRatio || '4:5' })}
                          className="w-14 h-8 mx-auto bg-slate-950 border border-slate-700 rounded-lg p-0.5 overflow-hidden flex items-center justify-center cursor-pointer hover:scale-105 transition"
                        >
                          <img src={item.footerUrl} alt="Footer" className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {item.singleFrameUrl ? (
                        <div
                          onClick={() => setPreviewUserHF({ ...item, previewRatio: item.singleFrameAspectRatio || '4:5' })}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-amber-500/40 bg-slate-950 cursor-pointer hover:scale-105 transition"
                          title="क्लिक करके 4:5, 1:1 व 9:16 में लाइव प्रिव्यू देखें"
                        >
                          <img src={item.singleFrameUrl} alt="Single Frame" className="w-8 h-8 object-contain rounded" />
                          <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[10px] font-black">
                            {item.singleFrameAspectRatio || '4:5'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {item.hasHF ? (
                        item.active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            सक्रिय (Approved)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                            समीक्षाधीन (Pending)
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400 text-[11px]">✕ निष्क्रिय</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.hasHF && (
                          <button
                            type="button"
                            onClick={() => setPreviewUserHF({ ...item, previewRatio: item.singleFrameAspectRatio || '4:5' })}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg border border-slate-700 flex items-center gap-1 cursor-pointer transition"
                            title="4:5, 1:1 व 9:16 फ्रेम में लाइव प्रिव्यू देखें"
                          >
                            <Eye className="w-3 h-3 text-blue-400" />
                            <span>प्रिव्यू</span>
                          </button>
                        )}
                        {item.hasHF && !item.active && (
                          <button
                            type="button"
                            onClick={() =>
                              handleApproveCustomHF(
                                item.user.email,
                                item.headerUrl,
                                item.footerUrl,
                                item.singleFrameUrl,
                                item.singleFrameAspectRatio
                              )
                            }
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black rounded-lg shadow flex items-center gap-1 cursor-pointer transition active:scale-95"
                            title="फ्रेम / हेडर-फुटर स्वीकृत करें"
                          >
                            <Check className="w-3 h-3" />
                            <span>स्वीकृत (Approve)</span>
                          </button>
                        )}
                        {item.hasHF && item.active && (
                          <button
                            type="button"
                            onClick={() => handleRejectCustomHF(item.user.email)}
                            className="px-2 py-1 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-400 text-[11px] font-bold rounded-lg border border-slate-700 cursor-pointer transition"
                            title="अस्वीकृत या निष्क्रिय करें"
                          >
                            <X className="w-3 h-3" />
                            <span>अस्वीकृत</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectUserForCustomHF(item.user.email)}
                          className="px-2 py-1 bg-purple-950/60 hover:bg-purple-900 text-purple-300 text-[11px] font-bold rounded-lg border border-purple-500/40 cursor-pointer transition"
                          title="एडिट फॉर्म में लोड करें"
                        >
                          एडिट
                        </button>
                      </div>
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Frame Live Preview Modal (Supports 4:5, 1:1, 9:16 Single PNG Frame & Header/Footer) */}
      {previewUserHF && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-purple-500/60 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-purple-400" />
                <div>
                  <h4 className="text-sm font-black text-white">
                    कस्टम फ्रेम लाइव प्रिव्यू ({previewUserHF.previewRatio || previewUserHF.singleFrameAspectRatio || '4:5'})
                  </h4>
                  <span className="text-[10px] text-slate-400 font-mono">{previewUserHF.user.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewUserHF(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Aspect Ratio Switcher in Preview Modal: 4:5, 1:1, 9:16 */}
            <div className="flex items-center justify-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
              {(['4:5', '1:1', '9:16'] as const).map((ratio) => {
                const currentRatio = previewUserHF.previewRatio || previewUserHF.singleFrameAspectRatio || '4:5';
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setPreviewUserHF({ ...previewUserHF, previewRatio: ratio })}
                    className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer transition ${
                      currentRatio === ratio
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ratio === '4:5' ? '4:5 पोर्ट्रेट' : ratio === '1:1' ? '1:1 स्क्वायर' : '9:16 स्टोरी/रील'}
                  </button>
                );
              })}
            </div>

            {/* Dynamic Aspect Ratio Card Mockup (4:5, 1:1, or 9:16) */}
            {(() => {
              const activeRatio = previewUserHF.previewRatio || previewUserHF.singleFrameAspectRatio || '4:5';
              const ratioClass =
                activeRatio === '1:1'
                  ? 'aspect-square max-w-[260px]'
                  : activeRatio === '9:16'
                  ? 'aspect-[9/16] max-w-[210px]'
                  : 'aspect-[4/5] max-w-[260px]';
              return (
                <div className={`relative ${ratioClass} w-full mx-auto rounded-xl overflow-hidden border-2 border-amber-500/40 shadow-2xl flex flex-col justify-between bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900`}>
                  {/* Top Custom Header */}
                  <div className="w-full bg-slate-950/80 border-b border-slate-800 flex items-center justify-center min-h-[40px] z-10">
                    {previewUserHF.headerUrl ? (
                      <img src={previewUserHF.headerUrl} alt="Header" className="w-full h-11 object-contain" />
                    ) : (
                      <div className="text-[10px] font-bold text-slate-500 py-2">[डिफ़ॉल्ट हेडर]</div>
                    )}
                  </div>

                  {/* Middle Sample News Content */}
                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-center text-center z-0">
                    <div className="inline-block mx-auto px-2 py-0.5 bg-red-600 text-white text-[10px] font-black rounded uppercase">
                      ब्रेकिंग न्यूज़ ({activeRatio})
                    </div>
                    <h4 className="text-xs font-black text-white leading-tight">
                      {previewUserHF.user.name || 'चैनल'} का कस्टम डिज़ाइन कार्ड प्रिव्यू
                    </h4>
                    <p className="text-[10px] text-slate-400 line-clamp-2">
                      कस्टम सिंगल PNG फ्रेम व हेडर/फुटर ग्राफ़िक्स {activeRatio} अनुपात में इस प्रकार प्रदर्शित होंगे।
                    </p>
                  </div>

                  {/* Bottom Custom Footer */}
                  <div className="w-full bg-slate-950/80 border-t border-slate-800 flex items-center justify-center min-h-[40px] z-10">
                    {previewUserHF.footerUrl ? (
                      <img src={previewUserHF.footerUrl} alt="Footer" className="w-full h-11 object-contain" />
                    ) : (
                      <div className="text-[10px] font-bold text-slate-500 py-2">[डिफ़ॉल्ट फुटर]</div>
                    )}
                  </div>

                  {/* Full Single PNG Custom Frame Overlay */}
                  {previewUserHF.singleFrameUrl && (
                    <img
                      src={previewUserHF.singleFrameUrl}
                      alt="Single Custom Frame Overlay"
                      className="absolute inset-0 w-full h-full object-fill pointer-events-none z-20"
                    />
                  )}
                </div>
              );
            })()}

            {/* Modal Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPreviewUserHF(null)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                बंद करें
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRejectCustomHF(previewUserHF.user.email)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-rose-950/80 text-rose-300 border border-slate-700 text-xs font-bold rounded-xl cursor-pointer transition"
                >
                  अस्वीकृत (Reject)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleApproveCustomHF(
                      previewUserHF.user.email,
                      previewUserHF.headerUrl,
                      previewUserHF.footerUrl,
                      previewUserHF.singleFrameUrl,
                      previewUserHF.previewRatio || previewUserHF.singleFrameAspectRatio || '4:5'
                    )
                  }
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl shadow-lg flex items-center gap-1 cursor-pointer transition active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>स्वीकृत करें (Approve)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderFrameGeneratorSection = () => {
    if (!canManageFrames) {
      return (
        <div className="p-4 bg-amber-950/40 border border-amber-500/50 rounded-xl flex items-center gap-3 text-amber-200 text-xs">
          <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            यह सेक्शन केवल अधिकृत एडमिन के लिए उपलब्ध है।
          </span>
        </div>
      );
    }

    const filteredFrames = dynamicFramesList.filter((f) => {
      if (dfRatioFilter !== 'all' && f.aspectRatio !== dfRatioFilter) return false;
      if (dfSearch.trim()) {
        const q = dfSearch.toLowerCase();
        return (
          f.name.toLowerCase().includes(q) ||
          f.designCategory.toLowerCase().includes(q) ||
          (f.description && f.description.toLowerCase().includes(q))
        );
      }
      return true;
    });

    const count4_5 = dynamicFramesList.filter((f) => f.aspectRatio === '4:5').length;
    const count9_16 = dynamicFramesList.filter((f) => f.aspectRatio === '9:16').length;

    return (
      <div className="space-y-4">
        {/* Header Action Banner */}
        <div className="bg-gradient-to-r from-pink-950/60 via-slate-900 to-rose-950/60 border border-pink-500/40 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-pink-600 to-rose-600 text-white shadow-lg shadow-pink-600/30 shrink-0">
              <Sparkles className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-base sm:text-lg font-black text-white">
                  D. AI Frame Generator & Dynamic Frame Manager
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/20 text-pink-300 border border-pink-500/40">
                  4:5 व 9:16 कैनवास
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-red-600/40 text-red-200 border border-red-500/50">
                  MASTER ADMIN
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                सैंपल ग्राफिक (PNG/JPG) अपलोड करें, Gemini AI विज़न से स्वचालित तत्व पहचानें, 4:5 व 9:16 स्लॉट्स कॉन्फ़िगर करें, और री-यूज़ेबल फ्रेम पब्लिश करें।
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedEditFrame(null);
                setSelectedGeneratorMode('photo');
                setIsDynamicFrameModalOpen(true);
              }}
              className="px-4 py-2.5 bg-gradient-to-r from-pink-600 via-rose-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg shadow-pink-600/25 flex items-center justify-center gap-2 cursor-pointer transition transform active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>A. फोटो फ्रेम जनरेटर (Photo Frame)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedEditFrame(null);
                setSelectedGeneratorMode('video');
                setIsDynamicFrameModalOpen(true);
              }}
              className="px-4 py-2.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-blue-700 hover:from-purple-600 hover:to-blue-600 text-white font-black text-xs rounded-xl shadow-lg shadow-indigo-700/25 flex items-center justify-center gap-2 cursor-pointer transition transform active:scale-95"
            >
              <Film className="w-4 h-4 text-indigo-300" />
              <span>B. वीडियो फ्रेम जनरेटर</span>
            </button>
          </div>
        </div>

        {/* Section D Reusable Central Asset Libraries (Location Badges, Callouts, Suvichar BGs) */}
        <AdminAssetLibrariesManager />
      </div>
    );
  };

  return (
    <div className={`w-full ${isAdmin ? 'space-y-6 text-slate-100' : 'bg-[#0a0f1d] border border-purple-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100'}`}>
      {/* Header - Only shown for non-admin custom template manager */}
      {!isAdmin && (
        <div className="p-4 sm:p-5 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 border-b border-purple-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-md">
              <Palette className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">
                  टेम्प्लेट व कस्टम फ्रेम्स मैनेजर
                </h3>
                <span className="px-2 py-0.5 text-[10px] bg-gradient-to-r from-amber-500 to-yellow-500 text-neutral-950 rounded-full font-black flex items-center gap-1 shadow-sm">
                  <Crown className="w-3 h-3 fill-current" />
                  {sub.planName || 'PRO / VIP'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                अपनी बनाई हुई कस्टम फ्रेम्स व टेम्पलेट्स प्रबंधित करें, नए बनाएं या लागू करें
              </p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* Toast Alert */}
      {toastMessage && (
        <div className="mx-4 mt-3 p-3 bg-purple-950/80 border border-purple-500/50 text-purple-200 text-xs rounded-xl flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* User Tabs (non-admin only) */}
      {!isAdmin && (
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-4 pt-2 gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('frames')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'frames'
                ? 'border-purple-400 text-purple-300 font-black'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            मेरे कस्टम्स ({frames.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'templates'
                ? 'border-purple-400 text-purple-300 font-black'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Layout className="w-3.5 h-3.5" />
            मेरे टेम्पलेट्स ({userTemplates.length})
          </button>
        </div>
      )}

      {/* Content */}
      <div className={isAdmin ? 'space-y-6 w-full' : 'p-4 sm:p-6 space-y-6 flex-1'}>
        {/* USER TEMPLATES & FRAMES (Part 16: non-admins only) */}
        {/* USER & ADMIN CUSTOM FRAMES LIBRARY (4:5, 1:1, 9:16) */}
        {(activeTab === 'frames' || isAdmin) && (
          <div className={isAdmin ? 'border border-purple-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl' : 'space-y-4'}>
            {isAdmin ? (
              <div
                onClick={() => setIsCustomLibraryExpanded(!isCustomLibraryExpanded)}
                className="w-full p-4 bg-gradient-to-r from-purple-950/60 via-slate-900 to-fuchsia-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-800/80 transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-600/30 border border-purple-500/50 text-purple-300 shrink-0">
                    <ImageIcon className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-black text-white">A. कस्टम फ्रेम्स लाइब्रेरी (4:5, 1:1, 9:16)</h4>
                      <span className="px-2 py-0.5 text-[10px] bg-purple-500/20 text-purple-300 font-bold rounded-full border border-purple-500/40">
                        {frames.length} फ्रेम्स
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      अपनी बनाई या अपलोड की हुई कस्टम फ्रेम्स देखें, यूज़र प्रोफाइल को असाइन करें या सीधे स्टूडियो में लागू करें
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsCustomLibraryExpanded(true);
                      setIsAddingFrame(!isAddingFrame);
                    }}
                    className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-md whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ नई कस्टम फ्रेम जोड़ें</span>
                  </button>
                  <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                    {isCustomLibraryExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-950/20 p-3.5 rounded-xl border border-purple-500/20">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-purple-400" />
                    A. कस्टम फ्रेम्स लाइब्रेरी (4:5, 1:1, 9:16)
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    अपनी बनाई या अपलोड की हुई कस्टम फ्रेम्स देखें, यूज़र प्रोफाइल को असाइन करें या सीधे स्टूडियो में लागू करें
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAddingFrame(!isAddingFrame)}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  + नई कस्टम फ्रेम जोड़ें
                </button>
              </div>
            )}

            {(!isAdmin || isCustomLibraryExpanded) && (
              <div className={isAdmin ? 'p-4 sm:p-6 border-t border-purple-500/20 bg-slate-950/40 space-y-4 animate-in fade-in' : 'space-y-4'}>

            {/* Upload New Frame Drawer - Dual Mode: Combo Header+Footer vs Single Frame (4:5, 1:1, 9:16) */}
            {isAddingFrame && (
              <div className="p-4 sm:p-5 bg-slate-900 border-2 border-purple-500/50 rounded-2xl space-y-4 animate-in fade-in shadow-2xl">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h5 className="text-sm font-black text-white flex items-center gap-2">
                      <Upload className="w-4 h-4 text-purple-400" />
                      कस्टम ग्राफिक फ्रेम अपलोड (4:5 • 1:1 • 9:16)
                    </h5>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      अपनी आवश्यकतानुसार सिंगल PNG कस्टम फ्रेम (4:5, 1:1, 9:16) या हेडर+फुटर कॉम्बो चुनें।
                    </p>
                  </div>

                  {/* Dual Mode Selector */}
                  <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                    <button
                      type="button"
                      onClick={() => { setCustomUploadType('single_frame'); setFrameError(''); }}
                      className={`px-3 py-1.5 text-xs font-black rounded-lg cursor-pointer transition flex items-center gap-1.5 ${
                        customUploadType === 'single_frame'
                          ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>🖼️ सिंगल PNG फ्रेम (4:5 / 1:1 / 9:16)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCustomUploadType('combo_hf'); setFrameError(''); }}
                      className={`px-3 py-1.5 text-xs font-black rounded-lg cursor-pointer transition flex items-center gap-1.5 ${
                        customUploadType === 'combo_hf'
                          ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>⚡ हेडर + फुटर कॉम्बो</span>
                    </button>
                  </div>
                </div>

                {frameError && (
                  <div className="p-3 bg-red-950/80 border border-red-500 text-red-200 text-xs font-bold rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{frameError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Common Frame Name */}
                  <div>
                    <label className="text-xs font-bold text-slate-200 block mb-1">
                      फ्रेम का नाम (Frame Name) *
                    </label>
                    <input
                      type="text"
                      placeholder={customUploadType === 'combo_hf' ? 'उदा. दैनिक लाइव हेडर-फुटर कॉम्बो' : `उदा. VIP ब्यूरो ${newFrameAspectRatio} मास्टर फ्रेम`}
                      value={newFrameName}
                      onChange={(e) => setNewFrameName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 text-white text-xs rounded-xl p-2.5 outline-none focus:border-purple-500 font-medium"
                    />
                  </div>

                  {/* Admin User Profile Assignment Selector */}
                  {canManageFrames && (
                    <div>
                      <label className="text-xs font-bold text-amber-300 block mb-1">
                        किस यूज़र प्रोफाइल के लिए बनाएं / असाइन करें (वैकल्पिक)
                      </label>
                      <select
                        value={newFrameTargetUserEmail}
                        onChange={(e) => setNewFrameTargetUserEmail(e.target.value)}
                        className="w-full bg-slate-950 border border-amber-500/40 text-white text-xs rounded-xl p-2.5 outline-none focus:border-amber-400 font-bold"
                      >
                        <option value="">-- मेरी अपनी एडमिन प्रोफाइल ({currentUser?.email || 'Admin'}) --</option>
                        {planUsers.map((u, idx) => (
                          <option key={`${u.email}-${idx}`} value={u.email}>
                            {u.name ? `${u.name} (${u.email})` : u.email} [{u.tier ? u.tier.toUpperCase() : 'BASIC'}]
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Mode 1: Dual Upload (Header PNG in left box, Footer PNG in right box) */}
                {customUploadType === 'combo_hf' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Header Slot */}
                    <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300">1. हेडर ट्रांसपेरेंट PNG</span>
                        {newHeaderAsset && <span className="text-[10px] text-emerald-400 font-bold">✓ सिलेक्टेड</span>}
                      </div>
                      <input
                        type="file"
                        accept="image/png,image/webp"
                        onChange={handleHeaderFileUpload}
                        className="w-full text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-700 file:text-white hover:file:bg-purple-600 cursor-pointer"
                      />
                      {newHeaderAsset ? (
                        <div className="h-14 w-full bg-slate-900 rounded-lg border border-purple-500/30 flex items-center justify-center p-1 overflow-hidden">
                          <img src={newHeaderAsset} alt="Header Preview" className="max-h-full max-w-full object-contain" />
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-500">शीर्ष बार पर पारदर्शी हेडर ग्राफिक</p>
                      )}
                    </div>

                    {/* Footer Slot */}
                    <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300">2. फुटर ट्रांसपेरेंट PNG</span>
                        {newFooterAsset && <span className="text-[10px] text-emerald-400 font-bold">✓ सिलेक्टेड</span>}
                      </div>
                      <input
                        type="file"
                        accept="image/png,image/webp"
                        onChange={handleFooterFileUpload}
                        className="w-full text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-700 file:text-white hover:file:bg-purple-600 cursor-pointer"
                      />
                      {newFooterAsset ? (
                        <div className="h-14 w-full bg-slate-900 rounded-lg border border-purple-500/30 flex items-center justify-center p-1 overflow-hidden">
                          <img src={newFooterAsset} alt="Footer Preview" className="max-h-full max-w-full object-contain" />
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-500">निचले बार पर पारदर्शी फुटर ग्राफिक</p>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Mode 2: Single PNG Frame Upload (4:5, 1:1, 9:16) */
                  <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300">
                        सिंगल ट्रांसपेरेंट मास्टर फ्रेम PNG ({newFrameAspectRatio})
                      </span>
                      <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800">
                        {(['4:5', '1:1', '9:16'] as const).map((ratio) => (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => setNewFrameAspectRatio(ratio)}
                            className={`px-2.5 py-1 rounded text-xs font-black cursor-pointer transition ${
                              newFrameAspectRatio === ratio
                                ? 'bg-amber-500 text-neutral-950 shadow'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {ratio}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/png,image/webp"
                      onChange={handleFrameFileUpload}
                      className="w-full text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-700 file:text-white hover:file:bg-purple-600 cursor-pointer"
                    />
                    {newFrameAsset ? (
                      <div className="h-28 w-24 mx-auto bg-slate-900 rounded-lg border border-purple-500/30 flex items-center justify-center p-1 overflow-hidden">
                        <img src={newFrameAsset} alt="Frame Preview" className="max-h-full max-w-full object-contain" />
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 text-center">
                        {newFrameAspectRatio === '4:5'
                          ? '1080x1350 पारदर्शी 4:5 सिंगल फ्रेम PNG'
                          : newFrameAspectRatio === '1:1'
                          ? '1080x1080 पारदर्शी 1:1 स्क्वायर सिंगल फ्रेम PNG'
                          : '1080x1920 पारदर्शी 9:16 वर्टिकल सिंगल फ्रेम PNG'}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveFrame}
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black rounded-xl shadow-lg cursor-pointer transition flex items-center justify-center gap-2"
                  >
                    <span>सेव व लाइब्रेरी में जोड़ें</span>
                    <span>✓</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsAddingFrame(false); setFrameError(''); }}
                    className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    रद्द करें
                  </button>
                </div>
              </div>
            )}

            {/* List of Custom Frames */}
            {frames.length === 0 ? (
              <div className="p-6 text-center bg-slate-900/40 border border-slate-800 rounded-xl space-y-2">
                <ImageIcon className="w-8 h-8 text-purple-400 mx-auto opacity-50" />
                <p className="text-xs text-slate-400">अभी तक कोई कस्टम फ्रेम नहीं बनाई गई है।</p>
                <button
                  type="button"
                  onClick={() => setIsAddingFrame(true)}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> + पहली कस्टम फ्रेम बनाएं
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {frames.map((cf, index) => {
                  const isActive = activeFrameId === cf.id;
                  return (
                    <div
                      key={cf.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                        isActive
                          ? 'border-purple-500 bg-purple-950/30 ring-1 ring-purple-500/50'
                          : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="w-full h-36 bg-slate-950 rounded-lg flex items-center justify-center overflow-hidden border border-slate-800 relative">
                          {cf.assetUrl ? (
                            <img src={cf.assetUrl} alt={cf.name} className="w-full h-full object-contain" />
                          ) : (
                            <ImageIcon className="w-8 h-8 text-slate-600" />
                          )}
                          <span className="absolute top-2 left-2 px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black rounded-full">
                            {cf.aspectRatio || '4:5'}
                          </span>
                          {isActive && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 bg-emerald-500 text-neutral-950 text-[10px] font-black rounded-full shadow">
                              सक्रिय
                            </span>
                          )}
                        </div>

                        <div>
                          <h5 className="text-xs font-bold text-white truncate">फ्रेम #{index + 1}: {cf.name}</h5>
                          <span className="text-[10px] text-purple-300">
                            रेशियो: {cf.aspectRatio || '4:5'} {cf.userId && cf.userId !== 'general' ? `• (${cf.userId})` : ''}
                          </span>
                        </div>
                      </div>

                      {canManageFrames && (
                        <div className="pt-2">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const targetEmail = e.target.value;
                              if (!targetEmail) return;
                              saveCustomFrame({
                                userId: targetEmail,
                                name: cf.name,
                                assetUrl: cf.assetUrl,
                                headerUrl: cf.headerUrl,
                                footerUrl: cf.footerUrl,
                                aspectRatio: cf.aspectRatio || '4:5',
                                frameType: cf.frameType || 'full_4_5',
                              });
                              assignCustomHeaderFooterToUser(targetEmail, {
                                headerUrl: cf.headerUrl || '',
                                footerUrl: cf.footerUrl || '',
                                singleFrameUrl: cf.frameType !== 'header_footer' ? cf.assetUrl : '',
                                singleFrameAspectRatio: cf.aspectRatio || '4:5',
                                active: true,
                              });
                              setPlanUsers(getPlanUsers());
                              showToast(`✅ "${cf.name}" फ्रेम ${targetEmail} की प्रोफाइल में असाइन कर दी गई!`);
                              e.target.value = '';
                            }}
                            className="w-full bg-slate-950 border border-amber-500/40 text-amber-200 text-[11px] rounded-lg px-2 py-1 outline-none cursor-pointer font-bold"
                          >
                            <option value="">+ किसी यूज़र प्रोफाइल को असाइन करें...</option>
                            {planUsers.map((u, uIdx) => (
                              <option key={`${u.email}-${uIdx}`} value={u.email}>
                                {u.name ? `${u.name} (${u.email})` : u.email}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80 mt-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActivateFrame(cf.id, cf.name)}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                            isActive
                              ? 'bg-purple-600 text-white shadow-sm'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                          }`}
                        >
                          {isActive ? '✓ सक्रिय है' : 'लागू करें'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteFrame(cf.id, cf.name)}
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg cursor-pointer transition"
                          title="फ्रेम डिलीट करें"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
            )}
          </div>
        )}

        {!isAdmin && (
          <>

        {/* ========================================================================= */}
        {/* TAB 2: MY TEMPLATES (PRO & VIP)                                           */}
        {/* ========================================================================= */}
        {activeTab === 'templates' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-950/20 p-3.5 rounded-xl border border-indigo-500/20">
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Layout className="w-4 h-4 text-indigo-400" />
                  मेरे कस्टमाइज्ड टेम्प्लेट्स
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  यहाँ आपके बनाए गए टेम्प्लेट दिखेंगे। आप उन्हें डिलीट भी कर सकते हैं और स्टूडियो में पुनः बना सकते हैं।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddingTemplate(!isAddingTemplate)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition shadow-md"
              >
                <Plus className="w-4 h-4" />
                + नया टेम्पलेट बनाएं
              </button>
            </div>

            {/* Create New Template Drawer */}
            {isAddingTemplate && (
              <div className="p-4 bg-slate-900 border border-indigo-500/40 rounded-xl space-y-3 animate-in fade-in">
                <h5 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-indigo-400" />
                  नया टेम्पलेट सेटअप करें
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                      टेम्पलेट का नाम:
                    </label>
                    <input
                      type="text"
                      placeholder="उदा. दैनिक खास न्यूज़"
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                      बेस लेआउट स्टाइल:
                    </label>
                    <select
                      value={newTemplateBase}
                      onChange={(e) => setNewTemplateBase(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 outline-none focus:border-indigo-500"
                    >
                      <option value="graphic_001">Graphic 1 (क्लीन 4:5 फोटो न्यूज़)</option>
                      <option value="graphic_002">Graphic 2 (सुपर ब्रेकिंग न्यूज़)</option>
                      <option value="graphic_003">Graphic 3 (टेक्स्ट ब्रेकिंग कार्ड)</option>
                      <option value="graphic_004">Graphic 4 (VIP डेस्क विशेष 4K)</option>
                      <option value="graphic_morning">Morning Jacket (सुविचार व एस्थेटिक)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                      हेडलाइन लाइन काउंट:
                    </label>
                    <select
                      value={newTemplateLines}
                      onChange={(e) => setNewTemplateLines(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 outline-none focus:border-indigo-500"
                    >
                      <option value={2}>2 लाइन्स हेडलाइन</option>
                      <option value={3}>3 लाइन्स हेडलाइन</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    विवरण / टैगलाइन (वैकल्पिक):
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. मुख्य प्राइम टाइम बुलेटिन हेतु"
                    value={newTemplateDesc}
                    onChange={(e) => setNewTemplateDesc(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2.5 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveTemplate}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    सेव करें
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingTemplate(false)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg cursor-pointer"
                  >
                    रद्द करें
                  </button>
                </div>
              </div>
            )}

            {/* List of User Templates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {userTemplates.map((t, index) => (
                <div
                  key={t.id}
                  className="p-3.5 bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-xl flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 text-[10px] font-bold rounded">
                        4:5 पोर्ट्रेट • {t.headlineMaxLines} Lines
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(t.createdAt).toLocaleDateString('hi-IN')}
                      </span>
                    </div>

                    <div>
                      <h5 className="text-xs font-bold text-white">फ्रेम #{index + 1}: {t.name}</h5>
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                        {t.description || 'कस्टम न्यूज़ कार्ड टेम्पलेट'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenStudioWithTemplate) {
                          onOpenStudioWithTemplate(t.baseTemplateId || 'graphic_001');
                        }
                      }}
                      className="flex-1 py-1.5 px-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[11px] font-bold cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      पुनः बनाएं (Studio)
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(t.id, t.name)}
                      className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg cursor-pointer transition"
                      title="टेम्पलेट डिलीट करें"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </>
      )}

      {/* ========================================================================= */}
      {/* ADMIN TEMPLATE MANAGER: 3 EXPAND/COLLAPSE SECTIONS (PART 15)              */}
      {/* ========================================================================= */}
      {isAdmin && (
        <div className="space-y-6 animate-in fade-in">
          {/* Phase 5: Mobile Single-Row 5 Controls (A, B, C, D, E) + Details Section Below */}
          <div className="md:hidden space-y-3">
            {isMasterAdmin && (
            <div className="grid grid-cols-5 gap-1">
              <button
                type="button"
                onClick={() => {
                  setIsGraphicsExpanded(!isGraphicsExpanded);
                  setIsVideoExpanded(false);
                  setIsStoryExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsFrameGenExpanded(false);
                }}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer ${
                  isGraphicsExpanded
                    ? 'bg-purple-600 text-white border-purple-400 font-black shadow-md'
                    : 'bg-slate-900 text-purple-300 border-purple-500/30'
                }`}
              >
                <Layout className="w-3.5 h-3.5" />
                <span className="text-[9.5px] font-bold leading-tight">B. ग्राफिक</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsVideoExpanded(!isVideoExpanded);
                  setIsGraphicsExpanded(false);
                  setIsStoryExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsFrameGenExpanded(false);
                }}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer ${
                  isVideoExpanded
                    ? 'bg-amber-600 text-white border-amber-400 font-black shadow-md'
                    : 'bg-slate-900 text-amber-300 border-amber-500/30'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span className="text-[9.5px] font-bold leading-tight">C. वीडियो</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsStoryExpanded(!isStoryExpanded);
                  setIsGraphicsExpanded(false);
                  setIsVideoExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsFrameGenExpanded(false);
                }}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer ${
                  isStoryExpanded
                    ? 'bg-pink-600 text-white border-pink-400 font-black shadow-md'
                    : 'bg-slate-900 text-pink-300 border-pink-500/30'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="text-[9.5px] font-bold leading-tight">D. स्टोरी</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsApprovalExpanded(!isApprovalExpanded);
                  setIsGraphicsExpanded(false);
                  setIsVideoExpanded(false);
                  setIsStoryExpanded(false);
                  setIsFrameGenExpanded(false);
                }}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer ${
                  isApprovalExpanded
                    ? 'bg-indigo-600 text-white border-indigo-400 font-black shadow-md'
                    : 'bg-slate-900 text-indigo-300 border-indigo-500/30'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="text-[9.5px] font-bold leading-tight">F. अप्रूवल</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFrameGenExpanded(!isFrameGenExpanded);
                  setIsGraphicsExpanded(false);
                  setIsVideoExpanded(false);
                  setIsStoryExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsGraphicGenExpanded(false);
                }}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer ${
                  isFrameGenExpanded
                    ? 'bg-emerald-600 text-white border-emerald-400 font-black shadow-md'
                    : 'bg-slate-900 text-emerald-300 border-emerald-500/30'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-[9.5px] font-bold leading-tight">G. सेंट्रल एसेट</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsEpaperExpanded(!isEpaperExpanded);
                  setIsGraphicsExpanded(false);
                  setIsVideoExpanded(false);
                  setIsStoryExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsFrameGenExpanded(false);
                  setIsGraphicGenExpanded(false);
                }}
                className={`col-span-5 p-2 rounded-xl border text-center flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer ${
                  isEpaperExpanded
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400 font-black shadow-md'
                    : 'bg-slate-900 text-purple-300 border-purple-500/30'
                }`}
              >
                <Layout className="w-3.5 h-3.5 text-purple-300" />
                <span className="text-[11px] font-black leading-tight">E. ई-पेपर टेम्पलेट कंट्रोल (साइज़ व टेस्ट मोड)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsGraphicGenExpanded(!isGraphicGenExpanded);
                  setIsGraphicsExpanded(false);
                  setIsVideoExpanded(false);
                  setIsStoryExpanded(false);
                  setIsApprovalExpanded(false);
                  setIsFrameGenExpanded(false);
                }}
                className={`col-span-5 p-2 rounded-xl border text-center flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer ${
                  isGraphicGenExpanded
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white border-amber-400 font-black shadow-md'
                    : 'bg-slate-900 text-rose-300 border-rose-500/30'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-[11px] font-black leading-tight">H. ग्राफिक फ्रेम जनरेटर (सुविचार • हेल्थ • टेक्स्ट ब्रेकिंग • बॉलीवुड • पैकेज)</span>
              </button>
            </div>
            )}
            {!isMasterAdmin && (
              <button
                type="button"
                onClick={() => setIsApprovalExpanded(!isApprovalExpanded)}
                className={`w-full p-2.5 rounded-xl border text-center flex items-center justify-center gap-2 transition shadow-xs cursor-pointer ${
                  isApprovalExpanded
                    ? 'bg-indigo-600 text-white border-indigo-400 font-black shadow-md'
                    : 'bg-slate-900 text-indigo-300 border-indigo-500/30'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span className="text-xs font-bold">रिपोर्टर कस्टम विज्ञापन अप्रूवल</span>
              </button>
            )}

            {/* Additional Details (Pro, VIP Desk, 9:16) placed in separate section below */}
            <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl space-y-1.5 text-xs text-slate-300 shadow-sm">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold border-b border-slate-800/80 pb-1.5">
                <span>एक्सेस व फॉर्मेट विवरण:</span>
                <span className="text-amber-400 font-bold">PRO & VIP DESK • AI STUDIO</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                <div className="text-purple-300">• 8 ग्राफिक श्रेणियां (4:5, 1:1)</div>
                <div className="text-amber-300">• 9:16, 1:1, 4:5 वीडियो</div>
                <div className="text-pink-300">• 9:16 सोशल मीडिया स्टोरी</div>
                <div className="text-indigo-300">• कस्टम हेडर/फुटर अप्रूवल</div>
              </div>
            </div>

            {/* Mobile Expanded Sections */}
            {isGraphicsExpanded && (
              <div className="p-3 bg-slate-950/80 border border-purple-500/40 rounded-xl animate-in fade-in">
                <AdminTemplatePlanManager
                  isAdmin={true}
                  onOpenStudioWithTemplate={onOpenStudioWithTemplate}
                  onEditFrame={(frame) => {
                    setSelectedEditFrame(frame);
                    setSelectedGeneratorMode('photo');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
            {isVideoExpanded && (
              <div className="p-3 bg-slate-950/80 border border-amber-500/40 rounded-xl animate-in fade-in">
                <AdminVideoTemplateControl onOpenStudioWithVideoFrame={onOpenStudioWithTemplate} />
              </div>
            )}
            {isStoryExpanded && (
              <div className="p-3 bg-slate-950/80 border border-pink-500/40 rounded-xl animate-in fade-in">
                <AdminStoryTemplateControl
                  onOpenStudioWithStory={onOpenStudioWithTemplate}
                  onEditFrame={(frame) => {
                    setSelectedEditFrame(frame);
                    setSelectedGeneratorMode('photo');
                    setIsDynamicFrameModalOpen(true);
                  }}
                  onNewStoryFrame={() => {
                    setSelectedEditFrame(null);
                    setSelectedGeneratorMode('photo');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
            {isApprovalExpanded && (
              <div className="p-3 bg-slate-950/80 border border-indigo-500/40 rounded-xl animate-in fade-in space-y-4">
                {renderApprovalSection()}
              </div>
            )}
            {isEpaperExpanded && (
              <div className="p-3 bg-slate-950/80 border border-purple-500/40 rounded-xl animate-in fade-in">
                <EPaperTemplateControl
                  currentUser={currentUser}
                  onEditTemplate={(tpl) => {
                    setSelectedEditFrame(null);
                    setSelectedEditEpaperTemplate(tpl);
                    setSelectedGeneratorMode('epaper');
                    setIsDynamicFrameModalOpen(true);
                  }}
                  onNewTemplate={() => {
                    setSelectedEditFrame(null);
                    setSelectedEditEpaperTemplate(null);
                    setSelectedGeneratorMode('epaper');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
            {isFrameGenExpanded && (
              <div className="p-3 bg-slate-950/80 border border-emerald-500/40 rounded-xl animate-in fade-in space-y-4">
                <AdminAssetLibrariesManager />
              </div>
            )}
            {isGraphicGenExpanded && (
              <div className="p-3 bg-slate-950/80 border border-rose-500/40 rounded-xl animate-in fade-in space-y-3">
                <div className="text-xs font-black text-amber-300">✨ ग्राफिक फ्रेम जनरेटर (4:5 विशेष फ्रेम्स):</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'suvichar' as const, label: '🌅 सुविचार फ्रेम (Suvichar)', desc: 'सेंटर सुविचार टेक्स्ट + लोगो व डिफॉल्ट फुटर' },
                    { id: 'health' as const, label: '🩺 हेल्थ फ्रेम (Health)', desc: '4:5 स्वास्थ्य टिप्स व इन्फोग्राफिक फ्रेम' },
                    { id: 'text_breaking' as const, label: '⚡ टेक्स्ट ब्रेकिंग फ्रेम', desc: '4:5 ब्रेकिंग न्यूज़ टेम्पलेट (कोर रूल)' },
                    { id: 'bollywood' as const, label: '🎬 बॉलीवुड फ्रेम (Bollywood)', desc: '4:5 मनोरंजन व बॉलीवुड विशेष फ्रेम' },
                    { id: 'package_frame' as const, label: '📦 पैकेज फ्रेम (Package Frame)', desc: '4:5 हेडर + सबहेडलाइन + PNG कटआउट' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedEditFrame(null);
                        setSelectedGeneratorMode('photo');
                        setSelectedGeneratorAspect('4:5');
                        setSelectedGeneratorFrameType('standard');
                        setSelectedGeneratorCategory(item.id);
                        setIsDynamicFrameModalOpen(true);
                      }}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-rose-500/30 hover:border-amber-400 text-left transition cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-black text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-400">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Collapsible Layout */}
          <div className="hidden md:block space-y-6">
          {/* 15.1 SECTION 1: Graphics Template Control (Master Admin Only) */}
          {isMasterAdmin && (
          <>
          <div id="admin-graphics-section" className="border border-purple-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
            <button
              type="button"
              onClick={() => setIsGraphicsExpanded(!isGraphicsExpanded)}
              className="w-full p-4 bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-600/30 border border-purple-500/50 text-purple-300">
                  <Layout className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-black text-white">B. ग्राफिक टेम्पलेट कंट्रोल</h4>
                    <span className="px-2 py-0.5 text-[10px] bg-purple-500/20 text-purple-300 font-bold rounded-full border border-purple-500/40">
                      8 श्रेणियाँ • टियर एक्सेस
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Regular, Package, Super Breaking, Text Breaking, बयानबाज़ी, Special, Bonus, Custom फ्रेम्स व प्लान एक्सेस
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageFrames && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEditFrame(null);
                      setSelectedGeneratorMode('photo');
                      setIsDynamicFrameModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-white shrink-0" />
                    <span>+ नया फोटो फ्रेम बनाएं</span>
                  </button>
                )}
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isGraphicsExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </div>
            </button>
            {isGraphicsExpanded && (
              <div className="p-4 sm:p-6 border-t border-purple-500/20 bg-slate-950/40 animate-in fade-in">
                <AdminTemplatePlanManager
                  isAdmin={true}
                  onOpenStudioWithTemplate={onOpenStudioWithTemplate}
                  onEditFrame={(frame) => {
                    setSelectedEditFrame(frame);
                    setSelectedGeneratorMode(frame.frameMode === 'video' ? 'video' : 'photo');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
          </div>

          {/* 15.2 SECTION B: Video Template Control */}
          <div id="admin-video-section" className="border border-amber-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
            <button
              type="button"
              onClick={() => setIsVideoExpanded(!isVideoExpanded)}
              className="w-full p-4 bg-gradient-to-r from-amber-950/80 via-slate-900 to-yellow-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-600/30 border border-amber-500/50 text-amber-300">
                  <Film className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-black text-white">C. वीडियो टेम्पलेट कंट्रोल</h4>
                    <span className="px-2 py-0.5 text-[10px] bg-amber-500/20 text-amber-300 font-bold rounded-full border border-amber-500/40">
                      9:16, 1:1, 4:3, 4:5 • कॉइन व टियर
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    वीडियो फ्रेम अनुपात, हेडलाइन लाइन्स (2/3), Full/Core विज़िबिलिटी व टियर पात्रता कॉन्फ़िगर करें
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageFrames && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEditFrame(null);
                      setSelectedGeneratorMode('video');
                      setIsDynamicFrameModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-white shrink-0" />
                    <span>+ नया वीडियो फ्रेम बनाएं</span>
                  </button>
                )}
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isVideoExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </div>
            </button>
            {isVideoExpanded && (
              <div className="p-4 sm:p-6 border-t border-amber-500/20 bg-slate-950/40 animate-in fade-in">
                <AdminVideoTemplateControl
                  onOpenStudioWithVideoFrame={onOpenStudioWithTemplate}
                  onEditFrame={(frame) => {
                    setSelectedEditFrame(frame);
                    setSelectedGeneratorMode('video');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
          </div>

          {/* 15.3 SECTION C: Story Template Control (स्टोरी टेम्पलेट कंट्रोल) */}
          <div id="admin-story-section" className="border border-pink-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
            <button
              type="button"
              onClick={() => setIsStoryExpanded(!isStoryExpanded)}
              className="w-full p-4 bg-gradient-to-r from-pink-950/80 via-slate-900 to-purple-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-pink-600/30 border border-pink-500/50 text-pink-300">
                  <Smartphone className="w-5 h-5 text-pink-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-black text-white">D. स्टोरी टेम्पलेट कंट्रोल</h4>
                    <span className="px-2 py-0.5 text-[10px] bg-pink-500/20 text-pink-300 font-bold rounded-full border border-pink-500/40">
                      9:16 वर्टिकल स्टोरीज़ • एडमिन
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    सोशल मीडिया (Instagram, FB, WhatsApp) 9:16 स्टोरी टेम्पलेट्स, हेडर, 50% फोटो, हेडलाइन व फुटर कंट्रोल
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageFrames && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEditFrame(null);
                      setSelectedGeneratorMode('photo');
                      setSelectedGeneratorAspect('9:16');
                      setSelectedGeneratorFrameType('story');
                      setIsDynamicFrameModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-white shrink-0" />
                    <span>+ नई 9:16 स्टोरी</span>
                  </button>
                )}
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isStoryExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </div>
            </button>
            {isStoryExpanded && (
              <div className="p-4 sm:p-6 border-t border-pink-500/20 bg-slate-950/40 animate-in fade-in">
                <AdminStoryTemplateControl
                  onOpenStudioWithStory={onOpenStudioWithTemplate}
                  onEditFrame={(frame) => {
                    setSelectedEditFrame(frame);
                    setSelectedGeneratorMode('photo');
                    setSelectedGeneratorAspect(frame.aspectRatio || '9:16');
                    setSelectedGeneratorFrameType('story');
                    setIsDynamicFrameModalOpen(true);
                  }}
                  onNewStoryFrame={() => {
                    setSelectedEditFrame(null);
                    setSelectedGeneratorMode('photo');
                    setSelectedGeneratorAspect('9:16');
                    setSelectedGeneratorFrameType('story');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
          </div>

          {/* 15.3B SECTION C2: E-Paper Template Control (ई-पेपर टेम्पलेट कंट्रोल) */}
          <div id="admin-epaper-section" className="border border-purple-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
            <button
              type="button"
              onClick={() => setIsEpaperExpanded(!isEpaperExpanded)}
              className="w-full p-4 bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-600/30 border border-purple-500/50 text-purple-300">
                  <Layout className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-black text-white">E. ई-पेपर टेम्पलेट कंट्रोल (EPaperTemplateControl)</h4>
                    <span className="px-2 py-0.5 text-[10px] bg-purple-500/20 text-purple-300 font-bold rounded-full border border-purple-500/40">
                      4:5 • 16:9 • 9:16 • 1:1 • टेस्ट मोड → फाइनल
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    साइज़ के अनुसार ई-पेपर टेम्पलेट्स, हेडर/फुटर फ्रेम्स व टेस्ट मोड अप्रूवल कंट्रोल
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageFrames && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEditFrame(null);
                      setSelectedEditEpaperTemplate(null);
                      setSelectedGeneratorMode('epaper');
                      setIsDynamicFrameModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-white shrink-0" />
                    <span>+ नया ई-पेपर फ्रेम</span>
                  </button>
                )}
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isEpaperExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </div>
            </button>
            {isEpaperExpanded && (
              <div className="p-4 sm:p-6 border-t border-purple-500/20 bg-slate-950/40 animate-in fade-in">
                <EPaperTemplateControl
                  currentUser={currentUser}
                  onEditTemplate={(tpl) => {
                    setSelectedEditFrame(null);
                    setSelectedEditEpaperTemplate(tpl);
                    setSelectedGeneratorMode('epaper');
                    setIsDynamicFrameModalOpen(true);
                  }}
                  onNewTemplate={() => {
                    setSelectedEditFrame(null);
                    setSelectedEditEpaperTemplate(null);
                    setSelectedGeneratorMode('epaper');
                    setIsDynamicFrameModalOpen(true);
                  }}
                />
              </div>
            )}
          </div>
          </>
          )}

          {/* 15.4 SECTION D: Custom Ad Reporter Approval (Visible to All Admins & Master Admin) */}
          <div id="custom-hf-approval-section" className="border border-indigo-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
            <button
              type="button"
              onClick={() => setIsApprovalExpanded(!isApprovalExpanded)}
              className="w-full p-4 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-purple-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-600/30 border border-indigo-500/50 text-indigo-300">
                  <Layers className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-black text-white">F. रिपोर्टर कस्टम विज्ञापन अप्रूवल</h4>
                    <span className="px-2 py-0.5 text-[10px] bg-indigo-500/20 text-indigo-300 font-bold rounded-full border border-indigo-500/40">
                      PRO & VIP DESK अप्रूवल • 4:5, 1:1, 9:16
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    यूज़र्स द्वारा सबमिट किए गए ग्राफिक्स व वीडियो कस्टम हेडर/फुटर एवं सिंगल PNG कस्टम फ्रेम (4:5, 1:1, 9:16) की समीक्षा व अप्रूवल
                  </p>
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                {isApprovalExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </div>
            </button>
            {isApprovalExpanded && (
              <div className="p-4 sm:p-6 border-t border-indigo-500/20 bg-slate-950/40 animate-in fade-in space-y-6">
                {renderApprovalSection()}
              </div>
            )}
          </div>

            {/* 15.5 SECTION E: Central Asset Libraries (Visible to Admins & Master Admin) */}
            {(isMasterAdmin || isAdmin) && (
            <>
            <div id="admin-asset-libraries-section" className="border border-emerald-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
              <button
                type="button"
                onClick={() => setIsFrameGenExpanded(!isFrameGenExpanded)}
                className="w-full p-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-teal-950/80 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white shadow-md">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-black text-white">G. सेंट्रल एसेट लाइब्रेरीज़</h4>
                      <span className="px-2 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-300 font-bold rounded-full border border-emerald-500/40">
                        लोकेशन बैज • स्टोरी कॉलआउट • सुविचार • कस्टम फुटर
                      </span>
                      <span className="px-2 py-0.5 text-[9px] bg-red-600/40 text-red-200 font-black rounded border border-red-500/50">
                        MASTER ADMIN
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      सभी टेम्पलेट्स हेतु लोकेशन बैज, स्टोरी कॉलआउट, सुविचार व कस्टम फुटर एसेट्स का केंद्रीय प्रबंधन
                    </p>
                  </div>
                </div>
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isFrameGenExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </button>
              {isFrameGenExpanded && (
                <div className="p-4 sm:p-6 border-t border-emerald-500/20 bg-slate-950/40 animate-in fade-in space-y-6">
                  <AdminAssetLibrariesManager />
                </div>
              )}
            </div>

            {/* 15.6 SECTION F: ग्राफिक फ्रेम जनरेटर (Suvichar, Health, Text Breaking, Bollywood, Package Frame) */}
            <div id="admin-graphic-frame-gen-section" className="border border-rose-500/30 rounded-2xl overflow-hidden bg-slate-900/60 shadow-xl">
              <button
                type="button"
                onClick={() => setIsGraphicGenExpanded(!isGraphicGenExpanded)}
                className="w-full p-4 bg-gradient-to-r from-rose-950/80 via-slate-900 to-amber-950/70 flex items-center justify-between text-left hover:bg-slate-800/80 transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-600/30 border border-rose-500/50 text-rose-300">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-black text-white">H. ग्राफिक फ्रेम जनरेटर</h4>
                      <span className="px-2 py-0.5 text-[10px] bg-rose-500/20 text-rose-300 font-bold rounded-full border border-rose-500/40">
                        सुविचार • हेल्थ • टेक्स्ट ब्रेकिंग • बॉलीवुड • पैकेज फ्रेम
                      </span>
                      <span className="px-2 py-0.5 text-[9px] bg-red-600/40 text-red-200 font-black rounded border border-red-500/50">
                        MASTER ADMIN
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      सुविचार, हेल्थ, टेक्स्ट ब्रेकिंग, बॉलीवुड एवं पैकेज फ्रेम के लिए सीधे 4:5 कस्टम फ्रेम जनरेट व पब्लिश करें
                    </p>
                  </div>
                </div>
                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                  {isGraphicGenExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </button>
              {isGraphicGenExpanded && (
                <div className="p-4 sm:p-6 border-t border-rose-500/20 bg-slate-950/40 animate-in fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {[
                      { id: 'suvichar' as const, label: '🌅 सुविचार फ्रेम', sub: 'Suvichar 4:5', desc: 'सेंटर सुविचार टेक्स्ट, लोगो व डिफॉल्ट फुटर' },
                      { id: 'health' as const, label: '🩺 हेल्थ फ्रेम', sub: 'Health 4:5', desc: 'हेल्थ ग्राफिक व टिप्स हेतु 4:5 फ्रेम' },
                      { id: 'text_breaking' as const, label: '⚡ टेक्स्ट ब्रेकिंग', sub: 'Text Breaking 4:5', desc: 'मल्टीपल हेडलाइन व ब्रेकिंग न्यूज़ कार्ड' },
                      { id: 'bollywood' as const, label: '🎬 बॉलीवुड फ्रेम', sub: 'Bollywood 4:5', desc: 'मनोरंजन व बॉलीवुड विशेष 4:5 फ्रेम' },
                      { id: 'package_frame' as const, label: '📦 पैकेज फ्रेम', sub: 'Package Frame 4:5', desc: 'हेडलाइन, सब-हेडलाइन व PNG कटआउट' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedEditFrame(null);
                          setSelectedGeneratorMode('photo');
                          setSelectedGeneratorAspect('4:5');
                          setSelectedGeneratorFrameType('standard');
                          setSelectedGeneratorCategory(item.id);
                          setIsDynamicFrameModalOpen(true);
                        }}
                        className="p-4 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-rose-500/30 hover:border-amber-400 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-md hover:shadow-xl active:scale-95"
                      >
                        <div>
                          <span className="text-sm font-black text-white block">{item.label}</span>
                          <span className="text-[10px] font-bold text-amber-400">{item.sub}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">{item.desc}</p>
                        <span className="text-[11px] font-black text-rose-300 flex items-center gap-1 pt-1">
                          <Plus className="w-3.5 h-3.5" /> फ्रेम जनरेट करें
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            </>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Master Admin Dynamic Frame Generator Wizard Modal */}
      {isDynamicFrameModalOpen && (
        <ErrorBoundary fallbackTitle="फ़ोटो फ़्रेम जनरेटर में समस्या आई">
          <React.Suspense fallback={null}>
            <DynamicFrameGeneratorModal
              isOpen={isDynamicFrameModalOpen}
              initialMode={selectedGeneratorMode}
              initialAspectRatio={selectedGeneratorAspect}
              initialFrameType={selectedGeneratorFrameType}
              initialNewsFrameCategory={selectedGeneratorCategory}
              onClose={() => {
                setIsDynamicFrameModalOpen(false);
                setSelectedEditFrame(null);
                setSelectedEditEpaperTemplate(null);
                setSelectedGeneratorAspect('4:5');
                setSelectedGeneratorFrameType('standard');
                setSelectedGeneratorCategory(undefined);
              }}
              initialFrame={selectedEditFrame}
              initialEpaperTemplate={selectedEditEpaperTemplate}
              currentUser={currentUser}
              onFramePublished={(newFrame) => {
                setIsDynamicFrameModalOpen(false);
                setSelectedEditFrame(null);
                setSelectedEditEpaperTemplate(null);
                setSelectedGeneratorAspect('4:5');
                setSelectedGeneratorFrameType('standard');
                setSelectedGeneratorCategory(undefined);
                refreshDynamicFrames();
                window.dispatchEvent(new CustomEvent('template_plans_updated'));
                window.dispatchEvent(new CustomEvent('dynamic_frames_updated'));
                showToast(`✅ नया AI फ्रेम "${newFrame.name}" सफलतापूर्वक पब्लिश किया गया!`);
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
};
