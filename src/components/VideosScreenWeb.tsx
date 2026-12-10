import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  Sparkles,
  Clock,
  Eye,
  Film,
  Flame,
  Upload,
  Plus,
  PlusCircle,
  ShieldCheck,
  Calendar,
  AlertCircle,
  Edit3,
  Trash2,
  Check,
  X,
  ArrowUp,
  Image as ImageIcon,
  CheckCircle,
  AlertTriangle,
  Loader2,
  ExternalLink,
  Flag,
  ChevronDown,
  RefreshCw,
  Coins,
  Download,
  Lock,
  Layers,
  BarChart3,
  Zap,
  Search,
  FolderPlus,
  MapPin,
} from 'lucide-react';
import { VideoFeedItem, filterActiveVideos } from '../data/newsFeedData';
import { ReporterUser } from './LoginModal';
import { getAllIndianStates, getDistrictsForState } from '../data/indianStatesDistricts';
import { isEffectiveAdmin, isUserSuperAdmin, getUserSubscription, fetchUserDailyVideoStatus, getCachedUserDailyVideoStatus, isUserActionAllowed } from '../lib/userPlanManager';
import { getApiBaseUrl, getApiUrl, getAuthHeaders, getAdminAuthHeadersAsync } from '../lib/apiConfig';
import { showAppConfirm, showAppSuccess } from '../lib/notificationService';
import { FeaturePromotionCard, PromoLayoutRatio } from './FeaturePromotionCard';
import {
  DEFAULT_PRESET_CATEGORIES,
  CategoryItem,
  getAllCategories,
  addCategory,
  toggleCategoryStatus,
  deleteCategoryItem,
  moveCategoryOrder,
} from '../lib/categoryManager';

interface VideosScreenWebProps {
  videos: VideoFeedItem[];
  currentUser?: ReporterUser | null;
  onOpenStudioWithVideo: (video: VideoFeedItem) => void;
  onAdminAddVideo?: (video: VideoFeedItem) => void;
  onAdminUpdateVideo?: (video: VideoFeedItem) => void;
  onAdminDeleteVideo?: (videoId: string) => void;
  onNavigateToTab?: (tab: any, meta?: any) => void;
}

export const VideosScreenWeb: React.FC<VideosScreenWebProps> = ({
  videos,
  currentUser,
  onOpenStudioWithVideo,
  onAdminAddVideo,
  onAdminUpdateVideo,
  onAdminDeleteVideo,
  onNavigateToTab,
}) => {
  // State for Editing Video Dialog
  const [editingVideo, setEditingVideo] = useState<VideoFeedItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editRatio, setEditRatio] = useState<'9:16' | '16:9' | '1:1' | '4:5' | '4:3'>('9:16');
  const [editIsBonus, setEditIsBonus] = useState(false);
  const [editRewardCoins, setEditRewardCoins] = useState(50);
  const [editLocation, setEditLocation] = useState('');
  const [editShowLocation, setEditShowLocation] = useState(false);
  const [editHeadlines, setEditHeadlines] = useState<string[]>(['', '', '', '']);
  const [editThumbnailUrl, setEditThumbnailUrl] = useState('');
  const [editCategory, setEditCategory] = useState('विशेष रिपोर्ट');
  const [editCategories, setEditCategories] = useState<string[]>(['विशेष रिपोर्ट']);
  const [isUploadingEditThumb, setIsUploadingEditThumb] = useState(false);
  const [isGeneratingEditHeadlines, setIsGeneratingEditHeadlines] = useState(false);
  const [isCapturingEditFrame, setIsCapturingEditFrame] = useState(false);
  const [bonusTargetVideo, setBonusTargetVideo] = useState<VideoFeedItem | null>(null);
  const [bonusCoinsInput, setBonusCoinsInput] = useState<number>(50);

  // Unlocked video items via coins
  const [unlockedVideoIds, setUnlockedVideoIds] = useState<Set<string>>(() => {
    try {
      const email = currentUser?.email || 'guest';
      const saved = localStorage.getItem(`app_unlocked_video_ids_${email}`);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });

  const [isUnlockingVideoId, setIsUnlockingVideoId] = useState<string | null>(null);

  // Admin Coin Value Configuration state for video
  const [coinConfigVideo, setCoinConfigVideo] = useState<VideoFeedItem | null>(null);
  const [videoCoinCost, setVideoCoinCost] = useState<number>(50);
  const [videoCoinPlans, setVideoCoinPlans] = useState<string[]>(['Basic']);
  const [videoCoinSaving, setVideoCoinSaving] = useState<boolean>(false);

  // User Subscription & Creation limits
  const userSub = getUserSubscription(currentUser?.email);
  const isVipDesk = userSub?.tier === 'ultra' || userSub?.tier === 'vip' || userSub?.planKey === 'VIP DESK';
  const hasVideoPlan = Boolean(userSub?.hasActivePaidPlan && (userSub?.tier === 'pro' || isVipDesk));

  // Daily Video Quota Status (R4)
  const [videoQuotaStatus, setVideoQuotaStatus] = useState(() => getCachedUserDailyVideoStatus());

  useEffect(() => {
    const updateQuota = () => {
      fetchUserDailyVideoStatus(currentUser?.email, currentUser?.userId).then((st) => {
        setVideoQuotaStatus(st);
      }).catch(() => {});
    };
    updateQuota();

    const handleQuotaUpdated = (e: any) => {
      if (e.detail) setVideoQuotaStatus(e.detail);
    };
    window.addEventListener('ai_news_video_quota_updated', handleQuotaUpdated);
    window.addEventListener('focus', updateQuota);
    return () => {
      window.removeEventListener('ai_news_video_quota_updated', handleQuotaUpdated);
      window.removeEventListener('focus', updateQuota);
    };
  }, [currentUser?.email, currentUser?.userId]);

  const remainingVideoQuota = videoQuotaStatus?.remainingToday ?? ((isVipDesk || userSub?.isTrialActive) ? 30 : userSub?.tier === 'professional' ? 15 : userSub?.tier === 'advanced' ? 7 : 3);

  // Wallet Coin Balance for Authenticated Users (Real-time sync)
  const [walletCoins, setWalletCoins] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('ai_news_user_wallet_coins');
      return saved ? parseInt(saved, 10) : null;
    } catch {
      return null;
    }
  });

  const [isSyncingVideos, setIsSyncingVideos] = useState<boolean>(false);

  useEffect(() => {
    const email = (currentUser?.email || '').toLowerCase().trim();
    const userId = (currentUser?.userId || (currentUser as any)?.uid || email).trim();
    if (!email && !userId) return;

    const fetchBalance = () => {
      fetch(getApiUrl(`/api/user/wallet?email=${encodeURIComponent(email)}&userId=${encodeURIComponent(userId)}`))
        .then((res) => res.json())
        .then((data) => {
          if (data?.success && data?.wallet) {
            const bal = typeof data.wallet.coinBalance === 'number'
              ? data.wallet.coinBalance
              : (typeof data.wallet.balance === 'number' ? data.wallet.balance : 0);
            setWalletCoins(bal);
            try {
              localStorage.setItem('ai_news_user_wallet_coins', String(bal));
            } catch {}
          }
        })
        .catch(() => {});
    };

    fetchBalance();
    const handleWalletUpdated = (e: any) => {
      const b = typeof e?.detail?.coinBalance === 'number'
        ? e.detail.coinBalance
        : (typeof e?.detail?.balance === 'number' ? e.detail.balance : null);
      if (b !== null) {
        setWalletCoins(b);
      } else {
        fetchBalance();
      }
    };
    window.addEventListener('ai_news_wallet_updated', handleWalletUpdated);
    window.addEventListener('wallet_balance_updated', handleWalletUpdated);
    window.addEventListener('storage', fetchBalance);
    return () => {
      window.removeEventListener('ai_news_wallet_updated', handleWalletUpdated);
      window.removeEventListener('wallet_balance_updated', handleWalletUpdated);
      window.removeEventListener('storage', fetchBalance);
    };
  }, [currentUser?.email]);

  // Part 6: Controlled video refresh on demand or visibility change (3m interval)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isSyncingVideos) {
        handleRefreshVideos();
      }
    }, 180000);
    return () => clearInterval(interval);
  }, [isSyncingVideos]);

  const handleRefreshVideos = async () => {
    if (isSyncingVideos) return;
    setIsSyncingVideos(true);
    try {
      window.dispatchEvent(new CustomEvent('ai_video_feed_refresh_needed'));
    } catch {}
    setTimeout(() => {
      setIsSyncingVideos(false);
    }, 700);
  };

  useEffect(() => {
    if (!currentUser?.email) return;
    const fetchUnlocked = async () => {
      try {
        const uRes = await fetch(getApiUrl(`/api/wallet/unlocked-items?email=${encodeURIComponent(currentUser.email || '')}`));
          const uData = await uRes.json();
          const rawItems = uData.unlockedItems || uData.unlockedList || (Array.isArray(uData.items) ? uData.items.map((it: any) => typeof it === 'string' ? it : it.itemId) : []);
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const videoUnlocked = rawItems.filter((id: string) => typeof id === 'string' && (id.startsWith('vid') || id.includes('video') || !id.startsWith('news')));
            setUnlockedVideoIds((prev) => {
              const updated = new Set([...Array.from(prev), ...videoUnlocked]);
              try {
                localStorage.setItem(`app_unlocked_video_ids_${currentUser.email}`, JSON.stringify(Array.from(updated)));
              } catch {}
              return updated;
            });
          }
      } catch {}
    };
    fetchUnlocked();
  }, [currentUser?.email]);

  const isVideoRestricted = (vid: VideoFeedItem) => {
    if (isAdmin) return false;
    const cost = vid.coinCost || vid.coinValue || 0;
    if (cost <= 0) return false;
    if (!Array.isArray(vid.restrictedPlans) || vid.restrictedPlans.length === 0) return false;
    const sub = getUserSubscription(currentUser?.email);
    const userPlan = (sub?.tier || 'basic').toLowerCase();
    const userPlanName = (sub?.planName || 'BASIC').toLowerCase();
    const isRestricted = vid.restrictedPlans.some((p: string) => {
      const cleanP = p.toLowerCase();
      return cleanP === userPlan || cleanP === userPlanName ||
        (cleanP === 'basic' && userPlan === 'basic') ||
        (cleanP === 'advance' && (userPlan === 'advanced' || userPlan === 'advance')) ||
        (cleanP === 'pro' && (userPlan === 'professional' || userPlan === 'pro')) ||
        (cleanP === 'vip desk' && (userPlan === 'ultra' || userPlan === 'vip' || userPlan === 'vip desk'));
    });
    if (!isRestricted) return false;
    return !unlockedVideoIds.has(vid.id);
  };

  const handleUnlockVideo = async (vid: VideoFeedItem) => {
    if (!currentUser?.email) {
      alert('कृपया पहले लॉगिन करें।');
      return;
    }
    const cost = vid.coinCost || vid.coinValue || 0;
    if (cost <= 0) {
      handlePlayOrOpenVideo(vid);
      return;
    }
    showAppConfirm({
      title: 'वीडियो अनलॉक करें',
      message: `क्या आप ${cost} कॉइन खर्च करके यह वीडियो अनलॉक करना चाहते हैं?`,
      confirmText: 'हाँ, अनलॉक करें',
      cancelText: 'रद्द करें',
      onConfirm: async () => {
        setIsUnlockingVideoId(vid.id);
        try {
          const res = await fetch(getApiUrl('/api/wallet/unlock-item'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: currentUser.email,
              itemId: vid.id,
              itemType: 'video',
              coinCost: cost,
              coinValue: cost,
              title: vid.title,
              itemTitle: vid.title,
            }),
          });
          const data = await res.json();
          if (res.ok && data.success) {
            setUnlockedVideoIds((prev) => {
              const updated = new Set(prev);
              updated.add(vid.id);
              try {
                localStorage.setItem(`app_unlocked_video_ids_${currentUser.email}`, JSON.stringify(Array.from(updated)));
              } catch {}
              return updated;
            });
            window.dispatchEvent(new CustomEvent('wallet_balance_updated'));
            alert(`🎉 बधाई! ${cost} कॉइन में वीडियो अनलॉक हो गया।`);
            handlePlayOrOpenVideo(vid);
          } else {
            alert(data.error || 'अनलॉक विफल रहा। कृपया पर्याप्त कॉइन बैलेंस सुनिश्चित करें।');
          }
        } catch {
          alert('नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।');
        } finally {
          setIsUnlockingVideoId(null);
        }
      },
    });
  };

  const handleSaveVideoCoinConfig = async () => {
    if (!coinConfigVideo) return;
    const cost = Math.max(0, Math.floor(Number(videoCoinCost) || 0));
    setVideoCoinSaving(true);
    try {
      const res = await fetch(getApiUrl(`/api/admin/videos/${encodeURIComponent(coinConfigVideo.id)}/coin-value`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-email': currentUser?.email || '',
        },
        body: JSON.stringify({
          coinCost: cost,
          coinValue: cost,
          restrictedPlans: videoCoinPlans,
        }),
      });
      if (res.ok) {
        if (onAdminUpdateVideo) {
          onAdminUpdateVideo({
            ...coinConfigVideo,
            coinCost: cost,
            coinValue: cost,
            restrictedPlans: videoCoinPlans,
          });
        }
        setCoinConfigVideo(null);
      } else {
        alert('कॉइन वैल्यू सेव करने में विफल।');
      }
    } catch {
      alert('नेटवर्क त्रुटि।');
    } finally {
      setVideoCoinSaving(false);
    }
  };

  // State for Delete Confirmation Dialog
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);

  // Active playing video & error state
  const [activeVideo, setActiveVideo] = useState<VideoFeedItem | null>(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState<boolean>(false);
  const activeVideoPlayerRef = useRef<HTMLDivElement | null>(null);

  // User Video Report Modal State (Part N)
  const [reportingVideo, setReportingVideo] = useState<VideoFeedItem | null>(null);
  const [videoReportReason, setVideoReportReason] = useState<string>('वीडियो में गलती है');
  const [videoReportDetails, setVideoReportDetails] = useState<string>('');
  const [isSubmittingVideoReport, setIsSubmittingVideoReport] = useState<boolean>(false);
  const [videoReportFeedback, setVideoReportFeedback] = useState<string>('');

  const handleSubmitVideoReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingVideo || isSubmittingVideoReport) return;
    if (videoReportReason === 'अन्य समस्या' && !videoReportDetails.trim()) {
      setVideoReportFeedback('⚠️ कृपया "अन्य समस्या" के लिए विवरण दर्ज करें।');
      return;
    }
    setIsSubmittingVideoReport(true);
    try {
      const payload = {
        reportType: 'video',
        targetId: reportingVideo.id,
        targetTitle: reportingVideo.title,
        reportReason: videoReportReason,
        message: videoReportReason === 'अन्य समस्या' ? videoReportDetails.trim() : (videoReportDetails.trim() ? `${videoReportReason}: ${videoReportDetails.trim()}` : videoReportReason),
        userId: currentUser?.email || 'guest',
        userName: currentUser?.name || 'न्यूज़ दर्शक',
        userEmail: currentUser?.email || '',
      };
      const res = await fetch(getApiUrl('/api/support/requests'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setVideoReportFeedback('✅ आपकी रिपोर्ट दर्ज हो गई है। धन्यवाद!');
        setTimeout(() => {
          setReportingVideo(null);
          setVideoReportFeedback('');
          setVideoReportDetails('');
        }, 1800);
      } else {
        setVideoReportFeedback('❌ रिपोर्ट सबमिट करने में विफल। पुनः प्रयास करें।');
      }
    } catch {
      setVideoReportFeedback('❌ नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmittingVideoReport(false);
    }
  };

  // Reset video playback error when active video changes
  useEffect(() => {
    setVideoPlaybackError(false);
    if (activeVideo && activeVideoPlayerRef.current) {
      activeVideoPlayerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeVideo]);

  const startEditingVideo = (vid: VideoFeedItem) => {
    setEditingVideo(vid);
    setEditTitle(vid.title || '');
    setEditCaption(vid.caption || '');
    setEditRatio((vid.aspectRatio as any) || '9:16');
    setEditIsBonus(Boolean(vid.isBonus));
    setEditRewardCoins(vid.rewardCoins || 50);
    const existingLoc = (vid.location || '').trim();
    setEditLocation(existingLoc);
    setEditShowLocation(typeof vid.showLocation === 'boolean' ? vid.showLocation : Boolean(existingLoc));
    const existingHeadlines = Array.isArray(vid.headlineVariants) ? [...vid.headlineVariants] : [];
    while (existingHeadlines.length < 4) existingHeadlines.push('');
    setEditHeadlines(existingHeadlines.slice(0, 4));
    setEditThumbnailUrl(vid.thumbnailUrl || '');
    const initialCats = Array.isArray(vid.categories) && vid.categories.length > 0
      ? vid.categories
      : (vid.category ? [vid.category] : ['विशेष रिपोर्ट']);
    setEditCategories(initialCats);
    setEditCategory(initialCats[0] || 'विशेष रिपोर्ट');
  };

  const handleEditThumbnailFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('कृपया केवल मान्य इमेज फाइल चुनें।');
      return;
    }
    setIsUploadingEditThumb(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      if (!base64) {
        setIsUploadingEditThumb(false);
        return;
      }
      try {
        const baseUrl = getApiBaseUrl();
        const adminHeaders = await getAdminAuthHeadersAsync();
        const res = await fetch(`${baseUrl}/api/admin/videos/upload-thumbnail`, {
          method: 'POST',
          headers: {
            ...adminHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageData: base64,
            filename: file.name,
            adminEmail: currentUser?.email || 'breakingnewswala.com@gmail.com',
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.thumbnailUrl) {
            setEditThumbnailUrl(data.thumbnailUrl);
            setIsUploadingEditThumb(false);
            return;
          }
        }
      } catch {}
      setEditThumbnailUrl(base64);
      setIsUploadingEditThumb(false);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateEditHeadlines = async () => {
    if (!editCaption.trim() && !editTitle.trim()) {
      alert('कृपया पहले वीडियो कैप्शन या शीर्षक लिखें।');
      return;
    }
    setIsGeneratingEditHeadlines(true);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/api/generate-video-headlines`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          caption: editCaption.trim(),
          title: editTitle.trim(),
          ratio: editRatio,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.headlines)) {
          const filled = [...data.headlines];
          while (filled.length < 4) filled.push('');
          setEditHeadlines(filled.slice(0, 4));
        }
      } else {
        alert('हेडलाइन जनरेट करने में समस्या आई, कृपया मैन्युअली दर्ज करें।');
      }
    } catch {
      alert('AI हेडलाइन बनाने में त्रुटि।');
    } finally {
      setIsGeneratingEditHeadlines(false);
    }
  };

  const handleSaveVideoEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    const trimmedLoc = editLocation.trim();
    const cleanHeadlines = editHeadlines.map((h) => h.trim()).filter(Boolean);
    const updated: VideoFeedItem = {
      ...editingVideo,
      title: editTitle.trim() || editingVideo.title,
      caption: editCaption.trim(),
      aspectRatio: editRatio as any,
      category: editCategories[0] || editCategory || editingVideo.category,
      categories: editCategories.length > 0 ? editCategories : [editCategory || editingVideo.category],
      location: trimmedLoc,
      showLocation: trimmedLoc ? Boolean(editShowLocation) : false,
      headlineVariants: cleanHeadlines.length > 0 ? cleanHeadlines : editingVideo.headlineVariants,
      thumbnailUrl: editThumbnailUrl.trim() || editingVideo.thumbnailUrl,
      isBonus: editIsBonus,
      rewardCoins: editIsBonus ? Math.max(10, Number(editRewardCoins) || 50) : undefined,
    };
    if (onAdminUpdateVideo) {
      onAdminUpdateVideo(updated);
    }
    if (activeVideo && activeVideo.id === updated.id) {
      setActiveVideo(updated);
    }
    setEditingVideo(null);
  };

  const getAdminVideoHeaders = () => ({
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    'x-admin-key': 'master-admin',
    'x-user-role': 'admin',
    'x-admin-email': currentUser?.email || 'breakingnewswala.com@gmail.com',
    'x-user-email': currentUser?.email || 'breakingnewswala.com@gmail.com',
  });

  const handleToggleBonus = (vid: VideoFeedItem) => {
    setBonusTargetVideo(vid);
    setBonusCoinsInput(Number(vid.rewardCoins) > 0 ? Number(vid.rewardCoins) : 50);
  };

  const handleConfirmBonusAmount = (enableBonus: boolean) => {
    if (!bonusTargetVideo) return;
    const vid = bonusTargetVideo;
    const finalCoins = enableBonus ? Math.max(1, Math.min(1000, Number(bonusCoinsInput) || 50)) : undefined;
    const updated: VideoFeedItem = {
      ...vid,
      isBonus: enableBonus,
      rewardCoins: finalCoins,
    };
    if (onAdminUpdateVideo) {
      onAdminUpdateVideo(updated);
    }
    try {
      fetch(`${getApiBaseUrl()}/api/admin/videos/${vid.id}`, {
        method: 'PUT',
        headers: getAdminVideoHeaders(),
        body: JSON.stringify({ isBonus: enableBonus, rewardCoins: finalCoins }),
      }).catch(() => {});
    } catch {}
    setBonusTargetVideo(null);
    showAppSuccess(
      enableBonus
        ? `"${vid.title?.slice(0, 45) || 'वीडियो'}" अब ${finalCoins} कॉइन्स बोनस के साथ सक्रिय कर दिया गया है!`
        : `"${vid.title?.slice(0, 45) || 'वीडियो'}" के लिए बोनस मोड बंद कर दिया गया है।`,
      enableBonus ? `✨ बोनस: ${finalCoins} कॉइन्स` : '🔴 बोनस: ऑफ़ (OFF)'
    );
  };

  const handleToggleHighlight = (vid: VideoFeedItem) => {
    const nextIsHighlighted = !vid.isHighlighted;
    const nextHighlightedAt = nextIsHighlighted ? Date.now() : undefined;
    const updated: VideoFeedItem = {
      ...vid,
      isHighlighted: nextIsHighlighted,
      highlightLabel: nextIsHighlighted ? (vid.highlightLabel || 'ब्रेकिंग न्यूज़ हाईलाइट') : undefined,
      highlightedAt: nextHighlightedAt,
    };
    if (onAdminUpdateVideo) {
      onAdminUpdateVideo(updated);
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingVideoId) return;
    if (onAdminDeleteVideo) {
      onAdminDeleteVideo(deletingVideoId);
    }
    if (activeVideo && activeVideo.id === deletingVideoId) {
      setActiveVideo(null);
    }
    setDeletingVideoId(null);
  };

  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState<boolean>(false);
  const [isVideoTemplateControlOpen, setIsVideoTemplateControlOpen] = useState<boolean>(false);
  const [controlModalTab, setControlModalTab] = useState<'highlight' | 'categories'>('highlight');
  const [videoCategories, setVideoCategories] = useState<CategoryItem[]>(() => getAllCategories());
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [categoryFeedback, setCategoryFeedback] = useState<string>('');
  const [highlightSearchQuery, setHighlightSearchQuery] = useState<string>('');
  const [isVideoAnalyticsOpen, setIsVideoAnalyticsOpen] = useState<boolean>(false);
  const [videoAnalyticsData, setVideoAnalyticsData] = useState<any>(null);

  useEffect(() => {
    const refreshCats = () => setVideoCategories(getAllCategories());
    window.addEventListener('ai_news_categories_updated', refreshCats);
    return () => window.removeEventListener('ai_news_categories_updated', refreshCats);
  }, []);

  const activeVideoCategories = useMemo(
    () => videoCategories.filter((c) => c.isActive !== false),
    [videoCategories]
  );

  const handleAddVideoCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    try {
      addCategory(trimmed);
      setVideoCategories(getAllCategories());
      setNewCategoryName('');
      setCategoryFeedback(`✅ "${trimmed}" श्रेणी जोड़ दी गई है।`);
      setTimeout(() => setCategoryFeedback(''), 2500);
    } catch {
      setCategoryFeedback('❌ श्रेणी जोड़ने में समस्या आई।');
    }
  };

  const handleToggleVideoCategory = (id: string) => {
    toggleCategoryStatus(id);
    setVideoCategories(getAllCategories());
  };

  const handleMoveVideoCategory = (id: string, direction: 'up' | 'down') => {
    setVideoCategories(moveCategoryOrder(id, direction));
  };

  const handleDeleteVideoCategory = (id: string) => {
    const ok = deleteCategoryItem(id);
    if (!ok) {
      setCategoryFeedback('⚠️ कम से कम एक श्रेणी सक्रिय रहना आवश्यक है।');
      setTimeout(() => setCategoryFeedback(''), 2500);
      return;
    }
    if (selectedCategoryFilter === id) setSelectedCategoryFilter('all');
    setVideoCategories(getAllCategories());
    setCategoryFeedback('🗑️ श्रेणी हटा दी गई है।');
    setTimeout(() => setCategoryFeedback(''), 2500);
  };

  // Floating Back to Top state
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  useEffect(() => {
    const handleScroll = () => {
      if (typeof window !== 'undefined') {
        setShowBackToTop(window.scrollY > 300);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // 7-Step Admin Upload Form State
  const [adminVideoFile, setAdminVideoFile] = useState<File | null>(null);
  const [adminVideoUrl, setAdminVideoUrl] = useState('');
  const [adminSocialSourceUrl, setAdminSocialSourceUrl] = useState('');
  const [adminSourcePlatform, setAdminSourcePlatform] = useState<'x' | 'instagram' | 'facebook' | 'direct' | undefined>(undefined);
  const [isResolvingSocialUrl, setIsResolvingSocialUrl] = useState(false);
  const [socialResolveStatus, setSocialResolveStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [adminIsDoubleVideo, setAdminIsDoubleVideo] = useState(false);
  const [adminVideo1SourceRatio, setAdminVideo1SourceRatio] = useState<'16:9' | '9:16' | '4:5' | '1:1' | '4:3'>('16:9');
  const [adminVideo2SourceRatio, setAdminVideo2SourceRatio] = useState<'16:9' | '9:16' | '4:5' | '1:1' | '4:3'>('16:9');
  const [adminSecondaryVideoFile, setAdminSecondaryVideoFile] = useState<File | null>(null);
  const [adminSecondaryVideoUrl, setAdminSecondaryVideoUrl] = useState('');
  const [adminSecondaryVideoUrls, setAdminSecondaryVideoUrls] = useState<string[]>([]);
  const [adminSecondaryDuration, setAdminSecondaryDuration] = useState<number>(0);
  const [adminSecondaryLoop, setAdminSecondaryLoop] = useState<boolean>(true);
  const [isUploadingSecondaryVideo, setIsUploadingSecondaryVideo] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStageText, setUploadStageText] = useState('अपलोड हो रहा है...');
  const [compressionSummary, setCompressionSummary] = useState('');

  const [adminRatio, setAdminRatio] = useState<'9:16' | '1:1' | '4:5' | '4:3'>('9:16');
  const [adminTitle, setAdminTitle] = useState('');
  const [adminCaption, setAdminCaption] = useState('');
  const [chatGptPasteText, setChatGptPasteText] = useState('');

  const parseAndFillChatGptMatter = (inputRaw: string) => {
    if (!inputRaw.trim()) return;
    const cleanPrefix = (s: string) => s.replace(/^[\s*\-•📍🗞️📰🎬📌🔹🔸]+/, '').trim();
    const lines = inputRaw.split(/\r?\n/).map((l) => l.trim());
    const getSection = (headerRegex: RegExp, stopRegex: RegExp) => {
      const startIdx = lines.findIndex((l) => headerRegex.test(cleanPrefix(l)));
      if (startIdx === -1) return '';
      const rawHeader = cleanPrefix(lines[startIdx]);
      const inlineMatch = rawHeader.replace(headerRegex, '').replace(/^[\s:\-–—]+/, '').trim();
      const collected: string[] = [];
      if (inlineMatch && inlineMatch.length > 0 && !/^(?:\*|optional|वैकल्पिक|\()/i.test(inlineMatch)) {
        collected.push(inlineMatch);
      }
      for (let i = startIdx + 1; i < lines.length; i++) {
        const cleanedLine = cleanPrefix(lines[i]);
        if (stopRegex.test(cleanedLine)) break;
        if (lines[i]) collected.push(lines[i].replace(/^\*{1,2}|\*{1,2}$/g, '').trim());
      }
      return collected.join('\n').trim();
    };
    let titleVal = getSection(
      /^(?:\*{0,2})(?:मुख्य\s*हेडलाइन|वीडियो\s*शीर्षक|शीर्षक|Title)(?:\*{0,2})\s*[:\-–—]?/i,
      /^(?:\*{0,2})(?:वीडियो\s*कैप्शन|कैप्शन|डिस्क्रिप्शन|Caption|लोकेशन|स्थान|जिला|शहर|Location|चार\s*हेडलाइन्स|वीडियो\s*हेडलाइन्स|Headline\s*1)/i
    );
    let capVal = getSection(
      /^(?:\*{0,2})(?:वीडियो\s*कैप्शन|कैप्शन\s*(?:एवं\s*हैशटैग्स)?|डिस्क्रिप्शन|Caption)(?:\*{0,2})\s*[:\-–—]?/i,
      /^(?:\*{0,2})(?:लोकेशन(?:\s*बॉक्स)?|स्थान|जिला|शहर|Location|चार\s*हेडलाइन्स|वीडियो\s*हेडलाइन्स|Headline\s*1)/i
    );
    let locVal = getSection(
      /^(?:\*{0,2})(?:लोकेशन(?:\s*बॉक्स)?|स्थान|जिला|शहर|Location(?:\s*Box)?|City|District)(?:\*{0,2})\s*[:\-–—]?/i,
      /^(?:\*{0,2})(?:चार\s*हेडलाइन्स|वीडियो\s*हेडलाइन्स|हेडलाइन्स|Headline\s*1|हेडलाइन\s*1)/i
    );
    if (!locVal) {
      const inlineLocLine = lines.find((l) =>
        /^(?:[\s*\-•📍📌]+)?(?:\*{0,2})(?:लोकेशन(?:\s*बॉक्स)?|स्थान|जिला|शहर|Location|City|District)(?:\*{0,2})\s*[:\-–—]\s*\S+/i.test(l)
      );
      if (inlineLocLine) {
        locVal = inlineLocLine
          .replace(/^(?:[\s*\-•📍📌]+)?(?:\*{0,2})(?:लोकेशन(?:\s*बॉक्स)?|स्थान|जिला|शहर|Location|City|District)(?:\*{0,2})\s*[:\-–—]\s*/i, '')
          .replace(/\*{1,2}/g, '')
          .trim();
      }
    }
    const extractH = (n: number) => {
      const idx = lines.findIndex((l) => new RegExp(`^(?:Headline|हेडलाइन)\\s*${n}\\b`, 'i').test(cleanPrefix(l)));
      if (idx === -1) return '';
      const inlineAfterColon = cleanPrefix(lines[idx]).replace(new RegExp(`^(?:Headline|हेडलाइन)\\s*${n}\\s*[:\\-\\.]?\\s*`, 'i'), '').trim();
      if (inlineAfterColon) return inlineAfterColon.slice(0, 100);
      for (let i = idx + 1; i < lines.length; i++) {
        if (/^(?:Headline|हेडलाइन)\s*\d/i.test(cleanPrefix(lines[i]))) break;
        if (lines[i]) return lines[i].slice(0, 100);
      }
      return '';
    };
    let h1 = extractH(1);
    let h2 = extractH(2);
    let h3 = extractH(3);
    let h4 = extractH(4);

    if (!titleVal && !capVal && !h1) {
      const blocks = inputRaw
        .trim()
        .split(/\r?\n\s*\r?\n+/)
        .map((b) => b.trim())
        .filter(Boolean);
      if (blocks.length >= 1) titleVal = blocks[0].replace(/\r?\n/g, ' ').trim();
      if (blocks.length >= 2) capVal = blocks[1];
      if (blocks.length >= 3) {
        const b2Lines = blocks[2].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (blocks.length >= 4 && b2Lines.length === 1 && b2Lines[0].length <= 55 && !b2Lines[0].includes('#')) {
          locVal = b2Lines[0].replace(/^(?:लोकेशन|स्थान|Location)\s*[:\-]\s*/i, '').trim();
          const hLines = blocks.slice(3).join('\n').split(/\r?\n/).map((l) => l.replace(/^(?:\d+[\.\)]\s*|[-•]\s*)/, '').trim()).filter(Boolean);
          h1 = hLines[0] || '';
          h2 = hLines[1] || '';
          h3 = hLines[2] || '';
          h4 = hLines[3] || '';
        } else {
          const hLines = blocks.slice(2).join('\n').split(/\r?\n/).map((l) => l.replace(/^(?:\d+[\.\)]\s*|[-•]\s*)/, '').trim()).filter(Boolean);
          if (hLines.length >= 2) {
            h1 = hLines[0] || '';
            h2 = hLines[1] || '';
            h3 = hLines[2] || '';
            h4 = hLines[3] || '';
          } else if (b2Lines.length === 1 && b2Lines[0].length <= 55) {
            locVal = b2Lines[0];
          }
        }
      }
    }

    if (titleVal) setAdminTitle(titleVal.slice(0, 120));
    if (capVal) setAdminCaption(capVal);
    if (locVal) {
      setAdminLocation(locVal.slice(0, 60));
      setAdminShowLocation(true);
    }
    if (h1 || h2 || h3 || h4) {
      setAdminHeadlines((prev) => [
        (h1 || prev[0] || '').slice(0, 100),
        (h2 || prev[1] || '').slice(0, 100),
        (h3 || prev[2] || '').slice(0, 100),
        (h4 || prev[3] || '').slice(0, 100),
      ]);
    }
  };
  const [adminLocation, setAdminLocation] = useState('');
  const [adminShowLocation, setAdminShowLocation] = useState(false);
  const [adminTargetState, setAdminTargetState] = useState('');
  const [adminTargetDistrict, setAdminTargetDistrict] = useState('');
  const [adminThumbnailUrl, setAdminThumbnailUrl] = useState('');
  const [adminThumbnailPosY, setAdminThumbnailPosY] = useState<number>(50);
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);

  // Master Prompt Video Studio: 4 Headline Variants, Crop Region, and 4:5 native flag
  const [adminHeadlines, setAdminHeadlines] = useState<string[]>(['', '', '', '']);
  const [isGeneratingHeadlines, setIsGeneratingHeadlines] = useState<boolean>(false);
  const [adminCropY, setAdminCropY] = useState<number>(30); // 0% to 100%
  const [adminIsOnly4_5, setAdminIsOnly4_5] = useState<boolean>(false);
  const [adminSourceDimensions, setAdminSourceDimensions] = useState<{ width: number; height: number }>({ width: 1080, height: 1920 });

  const [adminChannel] = useState(currentUser?.channelName || 'एडमिन वायरल डेस्क');
  const [adminCategory, setAdminCategory] = useState<string>('breaking');
  const [adminCategories, setAdminCategories] = useState<string[]>(['breaking']);

  const toggleCategorySelection = (list: string[], id: string): string[] => {
    if (list.includes(id)) {
      if (list.length <= 1) return list; // keep at least 1 active category
      return list.filter((c) => c !== id);
    }
    return [...list, id];
  };

  const isSocialVideoLink = (u: string): boolean =>
    /^https?:\/\/(?:www\.|m\.|mobile\.|web\.)?(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|instagram\.com|instagr\.am|facebook\.com|fb\.watch|fb\.com)\//i.test(u.trim());

  const handleResolveAdminSocialUrl = async (rawUrlInput?: string) => {
    if (adminIsDoubleVideo) return; // Strictly Single Video Mode only
    const targetUrl = String(rawUrlInput ?? adminVideoUrl).trim();
    if (!targetUrl || !targetUrl.startsWith('http')) {
      setSocialResolveStatus({ type: 'error', text: 'कृपया वैध https:// X, Instagram, Facebook या MP4 URL दर्ज करें।' });
      return;
    }

    setIsResolvingSocialUrl(true);
    setSocialResolveStatus({ type: 'info', text: 'URL से सीधा MP4 स्ट्रीम और थंबनेल निकाला जा रहा है (0 MB स्टोरेज)...' });
    try {
      const baseUrl = getApiBaseUrl();
      const adminHeaders = await getAdminAuthHeadersAsync();
      const resp = await fetch(`${baseUrl}/api/admin/videos/resolve-social-url`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success || !data?.videoUrl) {
        throw new Error(data?.error || 'वीडियो लिंक एक्सट्रैक्ट नहीं हो सका।');
      }

      setAdminVideoUrl(data.videoUrl);
      setAdminSocialSourceUrl(data.sourceUrl || targetUrl);
      setAdminSourcePlatform(data.platform || 'direct');
      if (data.thumbnailUrl && !adminThumbnailUrl.trim()) {
        setAdminThumbnailUrl(data.thumbnailUrl);
      }
      if (data.durationSeconds && Number(data.durationSeconds) > 0) {
        setAdminDuration(Math.round(Number(data.durationSeconds)));
      }
      if (data.title && !adminTitle.trim()) {
        setAdminTitle(String(data.title).slice(0, 120));
      }

      // Probe video metadata in browser without downloading full file
      try {
        const probeVid = document.createElement('video');
        probeVid.preload = 'metadata';
        probeVid.muted = true;
        probeVid.src = data.videoUrl;
        probeVid.onloadedmetadata = () => {
          if (probeVid.duration && isFinite(probeVid.duration) && probeVid.duration > 0) {
            setAdminDuration(Math.round(probeVid.duration));
          }
          if (probeVid.videoWidth > 0 && probeVid.videoHeight > 0) {
            setAdminSourceDimensions({ width: probeVid.videoWidth, height: probeVid.videoHeight });
          }
          probeVid.src = '';
        };
      } catch {}

      const pLabel = data.platform === 'x' ? 'X (Twitter)' : data.platform === 'instagram' ? 'Instagram' : data.platform === 'facebook' ? 'Facebook' : 'Direct MP4';
      setSocialResolveStatus({
        type: 'success',
        text: `✓ ${pLabel} वीडियो तैयार है! सर्वर स्टोरेज: 0 MB (सीधे CDN स्ट्रीम)।`,
      });
    } catch (err: any) {
      setSocialResolveStatus({
        type: 'error',
        text: err?.message || 'URL से वीडियो लोड करने में त्रुटि।',
      });
    } finally {
      setIsResolvingSocialUrl(false);
    }
  };

  const formatVideoUploadTime = (ts?: number | string): string => {
    if (!ts) return '';
    const ms = typeof ts === 'number' ? ts : new Date(ts).getTime();
    if (!ms || Number.isNaN(ms) || ms <= 0) return '';
    try {
      const d = new Date(ms);
      const timeStr = d.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const nowDay = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const uploadDay = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (nowDay === uploadDay) {
        return `आज • ${timeStr}`;
      }
      const dateStr = d.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
      });
      return `${dateStr} • ${timeStr}`;
    } catch {
      return '';
    }
  };
  const [adminIsBonus, setAdminIsBonus] = useState(false);
  const [adminRewardCoins, setAdminRewardCoins] = useState(50);
  const [adminDuration, setAdminDuration] = useState<number | string>('');

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState(false);

  // Helper to generate a video thumbnail from the first frame and extract exact duration
  const generateVideoThumbnail = (fileOrUrl: File | string): Promise<{ thumbnail: string; duration: number }> => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        video.crossOrigin = 'anonymous';

        const objectUrl = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
        video.src = objectUrl;

        let capturedDuration = 0;

        video.onloadedmetadata = () => {
          capturedDuration = video.duration && isFinite(video.duration) ? video.duration : 0;
          video.currentTime = Math.min(1.0, video.duration > 1 ? 1.0 : 0.1);
        };

        video.onseeked = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 360;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const thumb = canvas.toDataURL('image/jpeg', 0.85);
              if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(objectUrl);
              resolve({ thumbnail: thumb, duration: capturedDuration });
              return;
            }
          } catch (e) {
            console.warn('Canvas frame capture fallback:', e);
          }
          if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(objectUrl);
          resolve({ thumbnail: '', duration: capturedDuration });
        };

        video.onerror = () => {
          if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(objectUrl);
          resolve({ thumbnail: '', duration: 0 });
        };
      } catch {
        resolve({ thumbnail: '', duration: 0 });
      }
    });
  };

  // Step 1: Video File Selection & Persistent Server Upload
  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/') && !file.name.match(/\.(mp4|webm|mov|m4v|mkv)$/i)) {
      alert('कृपया केवल मान्य वीडियो फाइल (MP4, WebM, MOV) का चयन करें।');
      return;
    }

    if (file.size > 125 * 1024 * 1024) {
      alert('फाइल साइज़ 125MB से अधिक है। कृपया 125MB से छोटी वीडियो का उपयोग करें।');
      return;
    }

    const probeLocalVideoDurationSeconds = (videoFile: File): Promise<number> => {
      return new Promise((resolve) => {
        try {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.muted = true;
          const objUrl = URL.createObjectURL(videoFile);
          let settled = false;
          const done = (secs: number) => {
            if (settled) return;
            settled = true;
            try { URL.revokeObjectURL(objUrl); } catch {}
            resolve(secs);
          };
          v.onloadedmetadata = () => {
            const d = v.duration && isFinite(v.duration) ? v.duration : 0;
            done(d);
          };
          v.onerror = () => done(0);
          v.src = objUrl;
          setTimeout(() => done(0), 6000);
        } catch {
          resolve(0);
        }
      });
    };

    const localDurationSec = await probeLocalVideoDurationSeconds(file);
    if (localDurationSec > 178.9) {
      const mins = Math.floor(localDurationSec / 60);
      const secs = Math.round(localDurationSec % 60);
      alert(`⛔ वीडियो की अवधि (${mins} मिनट ${secs} सेकंड) 2 मिनट 58 सेकंड से अधिक है! केवल 2 मिनट 58 सेकंड (अंडर 3 मिनट) या उससे कम अवधि के वीडियो ही अपलोड किए जा सकते हैं।`);
      e.target.value = '';
      return;
    }
    if (localDurationSec > 0) {
      setAdminDuration(localDurationSec);
    }

    setAdminVideoFile(file);
    setAdminVideoUrl('');
    setCompressionSummary('');
    setIsUploadingVideo(true);
    setUploadStageText('वीडियो अपलोड हो रहा है (ऑटो-कंप्रेसर तैयार)...');
    setUploadProgress(5);

    // Auto capture frame for thumbnail & upload it cleanly to storage so large base64 never bloats publish payload
    try {
      generateVideoThumbnail(file).then(async (res) => {
        if (res.duration > 0) {
          setAdminDuration(res.duration);
        }
        if (res.thumbnail && !adminThumbnailUrl) {
          try {
            const baseUrl = getApiBaseUrl();
            const adminHeaders = await getAdminAuthHeadersAsync();
            const tRes = await fetch(`${baseUrl}/api/admin/videos/upload-thumbnail`, {
              method: 'POST',
              headers: {
                ...adminHeaders,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                imageData: res.thumbnail,
                filename: `${file.name.replace(/\.[^.]+$/, '')}_thumb.jpg`,
                adminEmail: currentUser?.email || 'breakingnewswala.com@gmail.com',
              }),
            });
            if (tRes.ok) {
              const tJson = await tRes.json();
              if (tJson.thumbnailUrl) {
                setAdminThumbnailUrl(tJson.thumbnailUrl);
                return;
              }
            }
          } catch {}
          setAdminThumbnailUrl(res.thumbnail);
        }
      });
    } catch {}

    // Upload video via reliable Binary Chunks (<= 6MB/chunk) to avoid Cloud Run 32MB HTTP request limits & base64 +33% bloat
    try {
      const baseUrl = getApiBaseUrl();
      const adminHeaders = await getAdminAuthHeadersAsync();
      const CHUNK_SIZE = 6 * 1024 * 1024;
      const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

      const initRes = await fetch(`${baseUrl}/api/admin/videos/upload-chunk-init`, {
        method: 'POST',
        headers: {
          ...adminHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || 'video/mp4',
          totalChunks,
          fileSize: file.size,
        }),
      });
      if (!initRes.ok) {
        const initErr = await initRes.json().catch(() => ({}));
        throw new Error(initErr.error || `अपलोड प्रारंभ विफल (HTTP ${initRes.status})`);
      }
      const { uploadId } = await initRes.json();
      if (!uploadId) {
        throw new Error('अपलोड सत्र आईडी प्राप्त नहीं हुई');
      }

      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const chunkBlob = file.slice(start, end);
        const chunkBuf = await chunkBlob.arrayBuffer();
        const latestHeaders = await getAdminAuthHeadersAsync();
        const chunkHeaders: Record<string, string> = {};
        if (latestHeaders && (latestHeaders as any).Authorization) {
          chunkHeaders.Authorization = (latestHeaders as any).Authorization;
        }
        chunkHeaders['Content-Type'] = 'application/octet-stream';
        chunkHeaders['x-upload-id'] = uploadId;
        chunkHeaders['x-chunk-index'] = String(i);

        const cRes = await fetch(
          `${baseUrl}/api/admin/videos/upload-chunk?uploadId=${encodeURIComponent(uploadId)}&chunkIndex=${i}`,
          {
            method: 'POST',
            headers: chunkHeaders,
            body: chunkBuf,
          }
        );
        if (!cRes.ok) {
          const cErr = await cRes.json().catch(() => ({}));
          throw new Error(cErr.error || `वीडियो भाग ${i + 1}/${totalChunks} अपलोड विफल (HTTP ${cRes.status})`);
        }
        const pct = Math.min(88, Math.round(10 + ((i + 1) / totalChunks) * 78));
        setUploadProgress(pct);
      }

      setUploadStageText('ऑटो-कंप्रेसर द्वारा वीडियो कंप्रेस व ऑप्टिमाइज़ हो रहा है...');
      setUploadProgress(92);

      const compRes = await fetch(`${baseUrl}/api/admin/videos/upload-chunk-complete`, {
        method: 'POST',
        headers: {
          ...(await getAdminAuthHeadersAsync()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ uploadId }),
      });
      if (!compRes.ok) {
        const compErr = await compRes.json().catch(() => ({}));
        throw new Error(compErr.error || `वीडियो स्टोरेज सेव विफल (HTTP ${compRes.status})`);
      }
      const compData = await compRes.json();
      if (!compData?.videoUrl) {
        throw new Error('सर्वर से वीडियो लिंक प्राप्त नहीं हुआ');
      }
      setAdminVideoUrl(compData.videoUrl);
      if (compData.durationSeconds && compData.durationSeconds > 0 && !adminDuration) {
        setAdminDuration(compData.durationSeconds);
      }
      if (compData.compressed && compData.originalSize && compData.size) {
        const origMb = (compData.originalSize / (1024 * 1024)).toFixed(1);
        const compMb = (compData.size / (1024 * 1024)).toFixed(1);
        const savedPct = Math.max(1, Math.round((1 - compData.size / compData.originalSize) * 100));
        setCompressionSummary(`✅ ऑटो-कंप्रेस्ड MP4 तैयार (${origMb} MB → ${compMb} MB, ${savedPct}% बचत)`);
      } else {
        setCompressionSummary('✅ ऑप्टिमाइज़्ड वीडियो अपलोड पूर्ण');
      }
      setUploadProgress(100);
      setIsUploadingVideo(false);
    } catch (err: any) {
      console.error('Chunked video upload error:', err);
      setAdminVideoUrl('');
      setAdminVideoFile(null);
      setUploadProgress(0);
      setIsUploadingVideo(false);
      alert(`वीडियो अपलोड में त्रुटि: ${err?.message || 'कृपया पुनः लॉगिन करके दोबारा प्रयास करें।'}`);
    }
  };

  const handleSecondaryVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const probeDuration = (videoFile: File): Promise<number> => {
      return new Promise((resolve) => {
        try {
          const url = URL.createObjectURL(videoFile);
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.muted = true;
          v.onloadedmetadata = () => {
            const d = v.duration && isFinite(v.duration) ? v.duration : 0;
            URL.revokeObjectURL(url);
            resolve(d);
          };
          v.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(0);
          };
          v.src = url;
        } catch {
          resolve(0);
        }
      });
    };

    const secDur = await probeDuration(file);
    if (secDur > 178.9) {
      alert('⛔ वीडियो 2 की अवधि 2 मिनट 58 सेकंड से अधिक है!');
      e.target.value = '';
      return;
    }

    setAdminSecondaryDuration(secDur);
    setAdminSecondaryVideoFile(file);
    setAdminSecondaryVideoUrl('');
    setIsUploadingSecondaryVideo(true);

    try {
      const baseUrl = getApiBaseUrl();
      const adminHeaders = await getAdminAuthHeadersAsync();
      const CHUNK_SIZE = 6 * 1024 * 1024;
      const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

      const initRes = await fetch(`${baseUrl}/api/admin/videos/upload-chunk-init`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || 'video/mp4',
          totalChunks,
          fileSize: file.size,
        }),
      });
      if (!initRes.ok) throw new Error(`वीडियो 2 अपलोड प्रारंभ विफल (HTTP ${initRes.status})`);
      const { uploadId } = await initRes.json();

      for (let i = 0; i < totalChunks; i++) {
        const chunkBuf = await file.slice(i * CHUNK_SIZE, Math.min(file.size, (i + 1) * CHUNK_SIZE)).arrayBuffer();
        const latestHeaders = await getAdminAuthHeadersAsync();
        const chunkHeaders: Record<string, string> = {
          'Content-Type': 'application/octet-stream',
          'x-upload-id': uploadId,
          'x-chunk-index': String(i),
        };
        if (latestHeaders && (latestHeaders as any).Authorization) {
          chunkHeaders.Authorization = (latestHeaders as any).Authorization;
        }
        const cRes = await fetch(
          `${baseUrl}/api/admin/videos/upload-chunk?uploadId=${encodeURIComponent(uploadId)}&chunkIndex=${i}`,
          { method: 'POST', headers: chunkHeaders, body: chunkBuf }
        );
        if (!cRes.ok) throw new Error(`वीडियो 2 भाग ${i + 1} अपलोड विफल`);
      }

      const compRes = await fetch(`${baseUrl}/api/admin/videos/upload-chunk-complete`, {
        method: 'POST',
        headers: { ...(await getAdminAuthHeadersAsync()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ uploadId }),
      });
      if (!compRes.ok) throw new Error('वीडियो 2 स्टोरेज सेव विफल');
      const compData = await compRes.json();
      const uploadedUrl = compData.videoUrl;
      if (!adminSecondaryVideoUrl || adminSecondaryLoop) {
        setAdminSecondaryVideoUrl(uploadedUrl);
        setAdminSecondaryVideoUrls([uploadedUrl]);
      } else {
        setAdminSecondaryVideoUrls((prev) => {
          const next = [...prev, uploadedUrl];
          if (!adminSecondaryVideoUrl) setAdminSecondaryVideoUrl(next[0]);
          return next;
        });
      }
      if (compData.durationSeconds && compData.durationSeconds > 0) {
        setAdminSecondaryDuration(compData.durationSeconds);
      }
      setIsUploadingSecondaryVideo(false);
    } catch (err: any) {
      setAdminSecondaryVideoUrl('');
      setAdminSecondaryVideoFile(null);
      setIsUploadingSecondaryVideo(false);
      alert(`वीडियो 2 अपलोड में त्रुटि: ${err?.message || 'पुनः प्रयास करें'}`);
    }
  };

  // Step 5: Custom Thumbnail Image Upload
  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('कृपया मान्य इमेज फाइल चुनें।');
      return;
    }

    setIsUploadingThumb(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      if (!base64) {
        setIsUploadingThumb(false);
        return;
      }

      try {
        const baseUrl = getApiBaseUrl();
        const adminHeaders = await getAdminAuthHeadersAsync();
        const res = await fetch(`${baseUrl}/api/admin/videos/upload-thumbnail`, {
          method: 'POST',
          headers: {
            ...adminHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageData: base64,
            filename: file.name,
            adminEmail: currentUser?.email || 'breakingnewswala.com@gmail.com',
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.thumbnailUrl) {
            setAdminThumbnailUrl(data.thumbnailUrl);
            setIsUploadingThumb(false);
            return;
          }
        }
      } catch (err) {
        console.warn('Thumbnail server upload fallback to base64:', err);
      }

      setAdminThumbnailUrl(base64);
      setIsUploadingThumb(false);
    };

    reader.readAsDataURL(file);
  };

  // Master Prompt Step 5: AI Headline Generation for Video (4 Variants)
  const handleGenerateHeadlines = async () => {
    if (!adminCaption.trim() && !adminTitle.trim()) {
      alert('कृपया पहले वीडियो कैप्शन या शीर्षक लिखें ताकि AI हेडलाइन बना सके।');
      return;
    }
    setIsGeneratingHeadlines(true);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/api/generate-video-headlines`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          caption: adminCaption.trim(),
          title: adminTitle.trim(),
          ratio: adminRatio,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.headlines) && data.headlines.length >= 4) {
          setAdminHeadlines(data.headlines.slice(0, 4));
        } else if (Array.isArray(data.headlines)) {
          const filled = [...data.headlines];
          while (filled.length < 4) filled.push('');
          setAdminHeadlines(filled);
        }
      } else {
        alert('हेडलाइन जनरेट करने में समस्या आई, कृपया मैन्युअली दर्ज करें।');
      }
    } catch (err) {
      console.warn('AI headline generator fallback error:', err);
    } finally {
      setIsGeneratingHeadlines(false);
    }
  };

  // Step 6 & 7: Form Validation & Active Publishing
  const isFormValid = useMemo(() => {
    const baseValid =
      Boolean(adminVideoUrl.trim()) &&
      Boolean(adminRatio) &&
      Boolean(adminTitle.trim()) &&
      Boolean(adminCaption.trim());
    if (adminIsDoubleVideo) {
      return baseValid && Boolean(adminSecondaryVideoUrl.trim());
    }
    return baseValid;
  }, [adminVideoUrl, adminIsDoubleVideo, adminSecondaryVideoUrl, adminRatio, adminTitle, adminCaption]);

  const handleAdminSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) {
      alert(adminIsDoubleVideo
        ? 'कृपया डबल वीडियो के दोनों वीडियो (Video 1 व Video 2), रेशियो, शीर्षक और कैप्शन भरें।'
        : 'कृपया वीडियो, रेशियो, शीर्षक और कैप्शन सभी आवश्यक फ़ील्ड भरें।');
      return;
    }

    const numericDurSec = typeof adminDuration === 'number' ? adminDuration : Number(adminDuration || 0);
    if (numericDurSec > 178.9) {
      alert('⛔ वीडियो की अवधि 2 मिनट 58 सेकंड से अधिक है! केवल अंडर 3 मिनट (2m 58s तक) के वीडियो ही पब्लिश किए जा सकते हैं।');
      return;
    }

    setIsPublishing(true);

    const compatibleFrameIds: string[] = [];

    const trimmedAdminLocation = adminLocation.trim();
    const newVideo: VideoFeedItem & { durationSeconds?: number } = {
      id: `vid-admin-${Date.now()}`,
      title: adminTitle.trim(),
      caption: adminCaption.trim(),
      location: trimmedAdminLocation || adminTargetDistrict.trim(),
      targetState: adminTargetState.trim() || undefined,
      targetDistrict: adminTargetDistrict.trim() || undefined,
      district: adminTargetDistrict.trim() || undefined,
      showLocation: trimmedAdminLocation ? Boolean(adminShowLocation) : false,
      aspectRatio: adminRatio,
      createdAt: Date.now(),
      duration: adminDuration ? formatExactDuration(adminDuration) : '--:--',
      durationSeconds: numericDurSec > 0 ? Math.round(numericDurSec) : undefined,
      channel: adminChannel || currentUser?.channelName || 'एडमिन वायरल डेस्क',
      views: '0 देखा गया',
      videoUrl: adminVideoUrl.trim(),
      sourceUrl: !adminIsDoubleVideo && adminSocialSourceUrl ? adminSocialSourceUrl : undefined,
      sourcePlatform: !adminIsDoubleVideo && adminSourcePlatform ? adminSourcePlatform : undefined,
      isDoubleVideo: adminIsDoubleVideo,
      secondaryVideoUrl: adminIsDoubleVideo ? (adminSecondaryVideoUrl.trim() || adminSecondaryVideoUrls[0]) : undefined,
      secondaryVideoUrls: adminIsDoubleVideo
        ? (adminSecondaryVideoUrls.length > 0
            ? adminSecondaryVideoUrls
            : (adminSecondaryVideoUrl.trim() ? [adminSecondaryVideoUrl.trim()] : undefined))
        : undefined,
      secondaryLoop: adminIsDoubleVideo ? adminSecondaryLoop : undefined,
      thumbnailUrl:
        adminThumbnailUrl.trim() ||
        'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop',
      thumbnailPositionY: adminThumbnailPosY,
      category: adminCategories[0] || adminCategory,
      categories: adminCategories.length > 0 ? adminCategories : [adminCategory],
      isBonus: adminIsBonus,
      rewardCoins: adminIsBonus ? adminRewardCoins : undefined,
      headlineVariants: adminHeadlines.map((h) => h.trim()).filter(Boolean),
      cropRegion: {
        x: 0,
        y: adminCropY / 100,
        width: 1,
        height: 0.8,
        aspectRatio: '4:5',
      },
      isOnly4_5: adminIsOnly4_5,
      isFullVisibilityAvailable: !adminIsOnly4_5,
      compatibleFrameIds: compatibleFrameIds,
      sourceDimensions: adminSourceDimensions,
    };

    try {
      const baseUrl = getApiBaseUrl();
      const adminHeaders = await getAdminAuthHeadersAsync();
      const res = await fetch(`${baseUrl}/api/admin/videos/upload`, {
        method: 'POST',
        headers: {
          ...adminHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newVideo),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `वीडियो डेटाबेस में सेव करने में विफल (HTTP ${res.status})`);
      }

      const data = await res.json();
      const savedVideo = data.video || newVideo;

      if (onAdminAddVideo) {
        onAdminAddVideo(savedVideo);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ai_video_uploaded', { detail: savedVideo }));
      }

      setPublishSuccess(true);
      setIsPublishing(false);
    } catch (err: any) {
      console.error('Video publish error:', err);
      alert(`वीडियो पब्लिश करने में त्रुटि: ${err.message || 'सर्वर पर वीडियो सहेजा नहीं जा सका'}`);
      setIsPublishing(false);
      return;
    }

    setTimeout(() => {
      setAdminTitle('');
      setAdminCaption('');
      setAdminLocation('');
      setAdminShowLocation(false);
      setAdminTargetState('');
      setAdminTargetDistrict('');
      setAdminHeadlines(['', '', '', '']);
      setAdminVideoUrl('');
      setAdminSocialSourceUrl('');
      setAdminSourcePlatform(undefined);
      setSocialResolveStatus(null);
      setAdminSecondaryVideoUrl('');
      setAdminSecondaryVideoFile(null);
      setAdminSecondaryDuration(0);
      setAdminIsDoubleVideo(false);
      setAdminThumbnailUrl('');
      setAdminThumbnailPosY(50);
      setAdminVideoFile(null);
      setAdminIsBonus(false);
      setAdminIsOnly4_5(false);
      setAdminCropY(30);
      setPublishSuccess(false);
      setIsAdminPanelOpen(false);
    }, 1500);
  };

  // Filter out videos older than 3 days (72 hours) and strictly sort newest-first
  const activeVideos = useMemo(() => {
    const list = filterActiveVideos(videos);
    return [...list].sort((a, b) => {
      const timeA = typeof a.createdAt === 'number' ? a.createdAt : ((a as any).timestamp ? new Date((a as any).timestamp).getTime() : 0);
      const timeB = typeof b.createdAt === 'number' ? b.createdAt : ((b as any).timestamp ? new Date((b as any).timestamp).getTime() : 0);
      return timeB - timeA;
    });
  }, [videos]);

  const ratioOptions = [
    { id: 'all', label: 'सभी अनुपात' },
    { id: '9:16', label: '9:16 — वर्टिकल' },
    { id: '16:9', label: '16:9 — लैंडस्केप' },
    { id: '1:1', label: '1:1 — वर्गाकार' },
    { id: '4:5', label: '4:5 — पोर्ट्रेट' },
  ];

  const [selectedRatioFilter, setSelectedRatioFilter] = useState<'all' | '9:16' | '16:9' | '4:3' | '1:1' | '4:5'>('all');
  const [isBonusOnlyFilter, setIsBonusOnlyFilter] = useState<boolean>(false);
  const [isRatioDropdownOpen, setIsRatioDropdownOpen] = useState<boolean>(false);
  const [inlinePlayingId, setInlinePlayingId] = useState<string | null>(null);
  const [expandedDescIds, setExpandedDescIds] = useState<Set<string>>(new Set());
  const [extractedDurations, setExtractedDurations] = useState<Record<string, number>>({});

  // Lightweight metadata duration extraction for remote videos
  useEffect(() => {
    videos.forEach((v) => {
      if ((!v.duration || v.duration === '00:30' || v.duration === '01:30' || v.duration === '--:--') && v.videoUrl && !extractedDurations[v.id]) {
        try {
          const temp = document.createElement('video');
          temp.preload = 'metadata';
          temp.src = v.videoUrl;
          temp.onloadedmetadata = () => {
            if (temp.duration && isFinite(temp.duration) && temp.duration > 0) {
              setExtractedDurations((prev) => ({ ...prev, [v.id]: temp.duration }));
            }
          };
        } catch {}
      }
    });
  }, [videos]);

  // Exact MM:SS or HH:MM:SS video duration formatter (Part 4)
  const formatExactDuration = (dur: string | number | undefined): string => {
    if (dur === undefined || dur === null || dur === '') return '--:--';
    if (typeof dur === 'number') {
      if (isNaN(dur) || dur <= 0) return '--:--';
      const hours = Math.floor(dur / 3600);
      const mins = Math.floor((dur % 3600) / 60);
      const secs = Math.floor(dur % 60);
      if (hours > 0) {
        return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    const clean = String(dur).trim();
    if (!clean || clean === '00:00' || clean === '0:00') return '--:--';
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(clean)) {
      return clean;
    }
    const num = parseFloat(clean.replace(/[^\d.]/g, ''));
    if (!isNaN(num) && num > 0) {
      const hours = Math.floor(num / 3600);
      const mins = Math.floor((num % 3600) / 60);
      const secs = Math.floor(num % 60);
      if (hours > 0) {
        return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return clean || '--:--';
  };

  const toggleDescription = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedDescIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const highlightedVideos = useMemo(() => {
    return activeVideos
      .filter((v) => Boolean(v.isHighlighted))
      .sort((a, b) => (b.highlightedAt || b.createdAt || 0) - (a.highlightedAt || a.createdAt || 0));
  }, [activeVideos]);

  const bonusVideos = useMemo(() => {
    return activeVideos.filter((v) => {
      if (!v.isBonus) return false;
      if (selectedRatioFilter !== 'all' && v.aspectRatio !== selectedRatioFilter) {
        return false;
      }
      return true;
    });
  }, [activeVideos, selectedRatioFilter]);

  const filteredVideos = useMemo(() => {
    const selectedCatObj = videoCategories.find((c) => c.id === selectedCategoryFilter);
    const list = activeVideos.filter((v) => {
      if (isBonusOnlyFilter && !v.isBonus) {
        return false;
      }
      if (selectedRatioFilter !== 'all' && v.aspectRatio !== selectedRatioFilter) {
        return false;
      }
      if (selectedCategoryFilter !== 'all') {
        const videoCats: string[] = Array.isArray(v.categories) && v.categories.length > 0
          ? v.categories.map((c) => String(c || '').trim()).filter(Boolean)
          : [String(v.category || '').trim()].filter(Boolean);
        const targetId = selectedCategoryFilter.trim().toLowerCase();
        const targetName = (selectedCatObj?.name || '').replace(/[^\p{L}\p{N}\s/]/gu, '').trim().toLowerCase();
        const matchesAny = videoCats.some((rawCat) => {
          const vCat = rawCat.toLowerCase();
          const vCatClean = vCat.replace(/[^\p{L}\p{N}\s/]/gu, '').trim().toLowerCase();
          const catByIdOrName = videoCategories.find(
            (c) => c.id.toLowerCase() === vCat || c.name.replace(/[^\p{L}\p{N}\s/]/gu, '').trim().toLowerCase() === vCatClean
          );
          const resolvedId = catByIdOrName?.id?.toLowerCase() || '';
          const resolvedName = (catByIdOrName?.name || '').replace(/[^\p{L}\p{N}\s/]/gu, '').trim().toLowerCase();
          return (
            vCat === targetId ||
            vCatClean === targetId ||
            resolvedId === targetId ||
            (Boolean(targetName) && (vCatClean.includes(targetName) || targetName.includes(vCatClean) || (Boolean(resolvedName) && (resolvedName.includes(targetName) || targetName.includes(resolvedName)))))
          );
        });
        if (!matchesAny) {
          return false;
        }
      }
      return true;
    });

    // Requirement: Master Admin & Admin Video Feed Sorting
    // District priority first for matching users, then latest video first
    const userDist = String((currentUser as any)?.district || '').toLowerCase().trim();
    const userSt = String((currentUser as any)?.state || '').toLowerCase().trim();
    return [...list].sort((a, b) => {
      if (userDist || userSt) {
        const scoreFor = (v: any) => {
          const vd = String(v.targetDistrict || v.district || v.location || '').toLowerCase();
          const vs = String(v.targetState || '').toLowerCase();
          if (userDist && vd && (vd === userDist || vd.includes(userDist) || userDist.includes(vd))) return 2;
          if (userSt && ((vs && vs.includes(userSt)) || vd.includes(userSt))) return 1;
          return 0;
        };
        const sa = scoreFor(a);
        const sb = scoreFor(b);
        if (sa !== sb) return sb - sa;
      }
      const timeA = typeof a.createdAt === 'number' && a.createdAt > 0 ? a.createdAt : ((a as any).timestamp || 0);
      const timeB = typeof b.createdAt === 'number' && b.createdAt > 0 ? b.createdAt : ((b as any).timestamp || 0);
      if (timeB !== timeA) {
        return timeB - timeA;
      }
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  }, [activeVideos, selectedRatioFilter, isBonusOnlyFilter, selectedCategoryFilter, videoCategories]);

  // Role-based Admin check: Strictly respect isEffectiveAdmin so Test Mode cleanly simulates regular user view (Part 14)
  const isAdmin = isEffectiveAdmin(currentUser);

  const getAspectRatioClass = (ratio?: string) => {
    switch (ratio) {
      case '9:16':
        return 'aspect-[9/16]';
      case '16:9':
        return 'aspect-video';
      case '1:1':
        return 'aspect-square';
      case '4:5':
        return 'aspect-[4/5]';
      case '4:3':
        return 'aspect-[4/3]';
      default:
        return 'aspect-video';
    }
  };

  const handlePlayOrOpenVideo = (vid: VideoFeedItem) => {
    // Open centered blurred-backdrop in-screen video popup in actual aspect ratio
    setInlinePlayingId(null);
    setVideoPlaybackError(false);
    setActiveVideo(vid);
  };

  const renderVideoCard = (vid: VideoFeedItem, isHorizontal = false) => {
    const isPlaying = inlinePlayingId === vid.id;
    const ratioClass = getAspectRatioClass(vid.aspectRatio);

    return (
      <div
        key={vid.id}
        className={`bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden transition-all flex flex-col justify-between group ${
          vid.isBonus
            ? 'border-amber-500/50 hover:border-amber-400 shadow-lg shadow-amber-950/20 ring-1 ring-amber-500/30'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm hover:shadow-xl'
        } ${isHorizontal ? 'w-56 sm:w-64 shrink-0 snap-start' : 'w-full hover:shadow-xl'}`}
      >
        <div>
          {/* Card Media Container with compact max height on grid so multiple videos fit per screen */}
          <div className={`relative w-full ${ratioClass} max-h-[250px] bg-black overflow-hidden flex items-center justify-center`}>
            {isPlaying ? (
              <div className="relative w-full h-full bg-black flex items-center justify-center">
                <video
                  src={vid.videoUrl}
                  autoPlay
                  controls
                  controlsList="nodownload"
                  onContextMenu={(e) => e.preventDefault()}
                  playsInline
                  className="w-full h-full object-cover"
                  onPlay={() => {
                    try {
                      fetch('/api/analytics/track', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: vid.id, type: 'video', event: 'video_play' }),
                      }).catch(() => {});
                    } catch {}
                  }}
                  onEnded={() => {
                    try {
                      fetch('/api/analytics/track', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: vid.id, type: 'video', event: 'video_complete' }),
                      }).catch(() => {});
                    } catch {}
                  }}
                  onError={async (e) => {
                    const el = e.currentTarget;
                    if (vid.videoUrl && vid.videoUrl.startsWith('http') && !vid.videoUrl.includes('/api/proxy-video') && el.dataset.proxiedOnce !== '1') {
                      el.dataset.proxiedOnce = '1';
                      el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(vid.videoUrl)}`);
                      el.play().catch(() => {});
                      return;
                    }
                    if (vid.sourceUrl && el.dataset.refreshedOnce !== '1') {
                      el.dataset.refreshedOnce = '1';
                      try {
                        const resp = await fetch(`${getApiBaseUrl()}/api/videos/refresh-social-url`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ videoId: vid.id }),
                        });
                        const data = await resp.json();
                        if (resp.ok && data?.success && data?.videoUrl) {
                          el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(data.videoUrl)}`);
                          el.play().catch(() => {});
                          return;
                        }
                      } catch {}
                    }
                    setVideoPlaybackError(true);
                    setActiveVideo(vid);
                  }}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setInlinePlayingId(null);
                  }}
                  className="absolute top-2 right-2 p-1.5 bg-black/80 hover:bg-black text-white rounded-full z-20 text-xs font-bold cursor-pointer"
                  title="वीडियो बंद करें"
                >
                  ✕
                </button>
              </div>
            ) : (
              <div
                onClick={() => handlePlayOrOpenVideo(vid)}
                className="w-full h-full relative cursor-pointer group"
              >
                {(!vid.thumbnailUrl || vid.thumbnailUrl.includes('photo-1541872703-74c5e44368f9')) &&
                vid.videoUrl &&
                !vid.videoUrl.includes('youtube.com') &&
                !vid.videoUrl.includes('youtu.be') ? (
                  <video
                    src={vid.videoUrl.includes('#t=') ? vid.videoUrl : `${vid.videoUrl}#t=0.8`}
                    preload="metadata"
                    muted
                    playsInline
                    onLoadedData={(e) => {
                      try {
                        if (e.currentTarget.currentTime < 0.1 && isFinite(e.currentTarget.duration) && e.currentTarget.duration > 1) {
                          e.currentTarget.currentTime = 0.8;
                        }
                      } catch {}
                    }}
                    className="w-full h-full object-cover pointer-events-none group-hover:scale-105 transition-transform duration-500 opacity-95 group-hover:opacity-100"
                  />
                ) : (
                  <img
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    style={{ objectPosition: `center ${(vid as any).thumbnailPositionY ?? 50}%` }}
                    onError={(e) => {
                      if (vid.videoUrl && !vid.videoUrl.includes('youtube.com') && !vid.videoUrl.includes('youtu.be')) {
                        const parent = e.currentTarget.parentElement;
                        if (parent && !parent.querySelector('video[data-fallback-thumb="1"]')) {
                          e.currentTarget.style.display = 'none';
                          const vEl = document.createElement('video');
                          vEl.setAttribute('data-fallback-thumb', '1');
                          vEl.src = vid.videoUrl.includes('#t=') ? vid.videoUrl : `${vid.videoUrl}#t=0.8`;
                          vEl.preload = 'metadata';
                          vEl.muted = true;
                          vEl.playsInline = true;
                          vEl.className = 'w-full h-full object-cover pointer-events-none group-hover:scale-105 transition-transform duration-500';
                          parent.insertBefore(vEl, e.currentTarget);
                          return;
                        }
                      }
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                  />
                )}
                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 ml-1 fill-white" />
                  </div>
                </div>

                <div className="absolute bottom-3 right-3 px-2 py-0.5 bg-black/80 backdrop-blur-sm rounded text-[11px] font-bold text-white flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-amber-400" />
                  {(() => {
                    const isFake = !vid.duration || vid.duration === '00:30' || vid.duration === '01:30' || vid.duration === '--:--';
                    const eff = extractedDurations[vid.id]
                      ? extractedDurations[vid.id]
                      : (!isFake ? vid.duration : '--:--');
                    return formatExactDuration(eff);
                  })()}
                </div>

                <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-0.5 bg-red-600/90 backdrop-blur-sm text-white text-[10px] font-black rounded uppercase">
                    {vid.aspectRatio || 'वीडियो'}
                  </span>
                  {vid.isHighlighted && (
                    <span className="px-2 py-0.5 bg-gradient-to-r from-red-600 to-rose-500 text-white text-[10px] font-black rounded flex items-center gap-1 shadow-md border border-red-300/40">
                      <Zap className="w-2.5 h-2.5 fill-current" />
                      ब्रेकिंग हाईलाइट
                    </span>
                  )}
                  {vid.isBonus && (
                    <span className="px-2 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-black rounded flex items-center gap-1 shadow-md">
                      <Sparkles className="w-2.5 h-2.5 fill-current" />
                      बोनस
                    </span>
                  )}
                  {((vid.coinCost && vid.coinCost > 0) || (vid.coinValue && vid.coinValue > 0)) && (
                    <span className="px-2 py-0.5 bg-amber-500/90 text-slate-950 text-[10px] font-black rounded flex items-center gap-1 shadow-md">
                      <Coins className="w-2.5 h-2.5 text-slate-950 fill-current" />
                      {vid.coinCost || vid.coinValue} कॉइन्स
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="flex items-center gap-1.5 font-medium text-amber-400">
                  <Eye className="w-3.5 h-3.5" />
                  {vid.views === '1K देखा गया' ? '0 देखा गया' : (vid.views || '0 देखा गया')}
                </span>
                {isAdmin && formatVideoUploadTime(vid.createdAt || (vid as any).timestamp) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 bg-slate-800/70 px-2 py-0.5 rounded-full">
                    <Clock className="w-3 h-3 text-sky-400" />
                    {formatVideoUploadTime(vid.createdAt || (vid as any).timestamp)}
                  </span>
                )}
              </div>
              {vid.isBonus && (
                <span className="text-[10px] text-amber-300 font-bold bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-full">
                  +{vid.rewardCoins || 50} कॉइन्स
                </span>
              )}
            </div>

            <h3
              onClick={() => handlePlayOrOpenVideo(vid)}
              className="text-sm font-black text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors cursor-pointer leading-snug"
            >
              {vid.title}
            </h3>

            {/* Description with In-Card See More / Collapse (Part 5.B) */}
            {vid.caption && (
              <div className="pt-0.5">
                <p
                  className={`text-xs text-slate-600 dark:text-slate-400 leading-relaxed ${
                    expandedDescIds.has(vid.id) ? 'whitespace-pre-wrap' : 'line-clamp-2'
                  }`}
                >
                  {vid.caption}
                </p>
                {vid.caption.length > 70 && (
                  <button
                    type="button"
                    onClick={(e) => toggleDescription(vid.id, e)}
                    className="text-[11px] font-bold text-amber-500 hover:text-amber-400 mt-1 cursor-pointer flex items-center gap-1"
                  >
                    <span>{expandedDescIds.has(vid.id) ? 'कम दिखाएँ ▲' : 'और पढ़ें ▼'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Admin Editing Controls (2 Clean Rows: Row 1 Edit/Coin/Bonus, Row 2 Highlight/Delete) */}
        {isAdmin && (
          <div className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => startEditingVideo(vid)}
                className="px-1.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                title="वीडियो, कैप्शन व आस्पेक्ट रेशियो संपादित करें"
              >
                <Edit3 className="w-3 h-3 text-amber-400 shrink-0" />
                <span>एडिट</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCoinConfigVideo(vid);
                  setVideoCoinCost(vid.coinCost || vid.coinValue || 50);
                  setVideoCoinPlans(vid.restrictedPlans && vid.restrictedPlans.length > 0 ? vid.restrictedPlans : ['Basic']);
                }}
                className="px-1.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                title={`कॉइन वैल्यू (${vid.coinCost || vid.coinValue || 0}) सेट करें`}
              >
                <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                <span>कॉइन</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleBonus(vid)}
                className={`px-1.5 py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 border whitespace-nowrap ${
                  vid.isBonus
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400 shadow-sm shadow-emerald-600/30'
                    : 'bg-red-600/25 hover:bg-red-600/40 text-red-200 border-red-500/50'
                }`}
                title={vid.isBonus ? 'बोनस ऑन (क्लिक करके बंद करें)' : 'बोनस ऑफ़ (क्लिक करके चालू करें)'}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>बोनस</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleToggleHighlight(vid)}
                className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 border whitespace-nowrap ${
                  vid.isHighlighted
                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white border-red-400 shadow-sm shadow-red-600/30'
                    : 'bg-slate-100 hover:bg-red-50 dark:bg-slate-800 dark:hover:bg-red-950/50 text-slate-600 dark:text-rose-300 border-slate-200 dark:border-rose-500/30'
                }`}
                title={vid.isHighlighted ? 'हाईलाइट चालू (क्लिक करके बंद करें)' : 'ब्रेकिंग न्यूज़ वीडियो हाईलाइट करें'}
              >
                <Zap className="w-3 h-3 shrink-0" />
                <span>हाईलाइट</span>
              </button>
              <button
                type="button"
                onClick={() => setDeletingVideoId(vid.id)}
                className="px-2 py-1 bg-red-500/20 hover:bg-red-500/35 text-red-300 border border-red-500/40 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                title="वीडियो डिलीट करें"
              >
                <Trash2 className="w-3 h-3 text-red-400 shrink-0" />
                <span>डिलीट</span>
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons: Single-Line Create Video + Report Button */}
        <div className="p-3 pt-2 border-t border-slate-800/60 flex items-center gap-1.5">
          {isVideoRestricted(vid) ? (
            <button
              type="button"
              disabled={isUnlockingVideoId === vid.id}
              onClick={() => handleUnlockVideo(vid)}
              className="flex-1 py-2 px-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-[11px] rounded-xl flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap"
            >
              {isUnlockingVideoId === vid.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{vid.coinCost || vid.coinValue} कॉइन में अनलॉक करें</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!isEffectiveAdmin(currentUser) && !isUserActionAllowed(currentUser, userSub).allowed) {
                  window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                  return;
                }
                onOpenStudioWithVideo(vid);
              }}
              className="flex-1 py-2 px-2.5 bg-gradient-to-r from-red-600 via-amber-600 to-yellow-500 hover:from-red-500 hover:to-amber-500 text-slate-950 font-black text-[11px] rounded-xl flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-950 shrink-0" />
              <span>{isAdmin ? 'इस वीडियो को बनाएँ' : `इस वीडियो को बनाएँ (${remainingVideoQuota})`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setReportingVideo(vid)}
            className="py-2 px-2.5 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-400 border border-slate-700 rounded-xl transition-colors cursor-pointer active:scale-95 shrink-0"
            title="इस वीडियो की रिपोर्ट करें"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#070D1E] text-slate-100 pb-28 md:pb-32 transition-colors">
      {/* Top Header */}
      <div className="bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-4 relative z-10 backdrop-blur-md text-slate-900 dark:text-white">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-red-600 rounded-xl text-white shadow-lg shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                वीडियो एंड रील्स
              </h1>
              <p className="text-xs text-slate-400">
                एक्सक्लूसिव वीडियो रिपोर्ट्स एवं डिजिटल क्लिप्स
              </p>
            </div>
          </div>

          {/* DESKTOP CONTROLS (Hidden on mobile) */}
          <div className="hidden sm:flex items-center gap-2 flex-wrap">
            {/* Total Videos Count */}
            <span className="px-3 py-1.5 bg-red-950/80 border border-red-700/50 text-red-300 text-xs font-bold rounded-full flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-red-500" />
              {activeVideos.length} वीडियो
            </span>

            {/* Remaining Daily Video Quota Badge (Web Desktop - Hidden for Admin / Unlimited) */}
            {!isAdmin && (
              <span
                className="px-3 py-1.5 bg-red-950/80 border border-red-700/50 text-red-300 text-xs font-bold rounded-full flex items-center gap-1.5 shadow-xs select-none"
                title="आज का शेष वीडियो कोटा"
              >
                <Film className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <span className="font-mono font-black">{remainingVideoQuota}</span>
                <span>शेष वीडियो</span>
              </span>
            )}

            {/* Admin Latest Sort Indicator */}


            {/* Ratio Filter Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRatioDropdownOpen(!isRatioDropdownOpen)}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-700 hover:border-amber-400 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition"
                title="अनुपात फ़िल्टर"
              >
                <span>{ratioOptions.find((o) => o.id === selectedRatioFilter)?.label || 'सभी अनुपात'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-amber-400 transition-transform ${isRatioDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              {isRatioDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-40 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                  {ratioOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedRatioFilter(opt.id as any);
                        setIsRatioDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                        selectedRatioFilter === opt.id
                          ? 'bg-amber-400 text-slate-950 font-black'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selectedRatioFilter === opt.id && <Check className="w-3.5 h-3.5 text-slate-950" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bonus Videos Filter Button */}
            <button
              type="button"
              onClick={() => setIsBonusOnlyFilter(!isBonusOnlyFilter)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 border transition cursor-pointer active:scale-95 ${
                isBonusOnlyFilter
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-amber-300 shadow-lg font-black scale-105'
                  : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/40 hover:border-amber-400'
              }`}
              title="केवल बोनस वीडियो दिखाएं"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>बोनस वीडियो</span>
            </button>

            {/* Admin Video Control Center Button (Desktop) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsVideoTemplateControlOpen(true)}
                className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/50 font-black text-xs rounded-xl shadow flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                title="वीडियो कैटेगरी व ब्रेकिंग हाईलाइट कंट्रोल"
              >
                <Layers className="w-3.5 h-3.5 text-purple-400" />
                <span>कंट्रोल</span>
              </button>
            )}

            {/* Admin Video Upload Button */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsAdminPanelOpen(!isAdminPanelOpen)}
                className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              >
                <PlusCircle className="w-4 h-4 text-slate-950" />
                <span>वीडियो अपलोड</span>
              </button>
            )}

            {/* 3-Day Auto-Delete Tag - ADMIN ONLY */}
            {isAdmin && (
              <span className="hidden lg:inline-flex px-2.5 py-1 bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold rounded-lg items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-400" />
                3-दिन ऑटो-डिलीट: सक्रिय
              </span>
            )}
          </div>

          {/* MOBILE CONTROLS (Row 1: 3 Centered Controls, Row 2: Full-width Admin Upload) */}
          <div className="flex sm:hidden flex-col gap-2 w-full mt-1">
            {/* Mobile 3-Card Summary Row (Part 7: Video Analytics for Admin / Coins for Normal User) */}
            <div className="grid grid-cols-3 gap-2 w-full mb-1">
              {/* Card 1: Video Analytics for Admin / Coins for Normal User */}
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    fetch(getApiUrl('/api/analytics/feed-summary?type=video'))
                      .then(r => r.json())
                      .then(d => { if (d.success) setVideoAnalyticsData(d); })
                      .catch(() => {});
                    setIsVideoAnalyticsOpen(true);
                  }}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-blue-500/40 shadow-xs hover:border-blue-500/70 active:scale-95 transition-all duration-150 cursor-pointer text-center"
                  title="वीडियो एनालिटिक्स देखें"
                >
                  <div className="flex items-center gap-1 text-blue-500 dark:text-blue-400 font-black text-sm">
                    <BarChart3 className="w-4 h-4 shrink-0 text-blue-500" />
                    <span>एनालिटिक्स</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">वीडियो विश्लेषण</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onNavigateToTab) onNavigateToTab('profile');
                    window.dispatchEvent(new CustomEvent('open_rewards_wallet'));
                  }}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-xs hover:border-amber-500/60 active:scale-95 transition-all duration-150 motion-reduce:transform-none cursor-pointer text-center"
                  title="रिवॉर्ड्स वॉलेट व कॉइन बैलेंस"
                >
                  <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-black text-sm">
                    <Coins className="w-4 h-4 shrink-0 text-amber-500" />
                    <span>{typeof walletCoins === 'number' ? walletCoins : 0}</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">कॉइन बैलेंस</span>
                </button>
              )}

              {/* Card 2: Remaining Videos for normal users / Video Category & Highlight Control for Admin */}
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setIsVideoTemplateControlOpen(true)}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-purple-500/30 shadow-xs hover:border-purple-500/60 active:scale-95 transition-all duration-150 text-center cursor-pointer"
                  title="वीडियो कैटेगरी व ब्रेकिंग न्यूज़ हाईलाइट कंट्रोल"
                >
                  <div className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-black text-sm">
                    <Layers className="w-4 h-4 shrink-0 text-purple-500" />
                    <span>कंट्रोल</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">कैटेगरी व हाईलाइट</span>
                </button>
              ) : (
                <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-red-400/50 active:scale-95 transition-all duration-150 motion-reduce:transform-none select-none text-center">
                  <div className="flex items-center gap-1 text-red-500 dark:text-red-400 font-black text-sm">
                    <Film className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{remainingVideoQuota}</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">शेष वीडियो</span>
                </div>
              )}

              {/* Card 3: Refresh Button */}
              <button
                type="button"
                disabled={isSyncingVideos}
                onClick={handleRefreshVideos}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 active:scale-95 transition-all duration-150 motion-reduce:transform-none text-center cursor-pointer ${isSyncingVideos ? 'opacity-70 cursor-not-allowed' : ''}`}
                title="वीडियो फ़ीड रीफ्रेश करें"
              >
                <div className="flex items-center gap-1 text-blue-500 dark:text-blue-400 font-black text-sm">
                  <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncingVideos ? 'animate-spin text-amber-500' : ''}`} />
                  <span>{isSyncingVideos ? 'रिफ्रेश...' : 'रिफ्रेश'}</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">लाइव फ़ीड</span>
              </button>
            </div>
            {/* Row 1: Three balanced, centered controls (Theme-aware for Light & Dark mode) */}
            <div className="grid grid-cols-3 gap-1.5 w-full items-center">
              {/* 1. Video Count */}
              <div className="py-2 px-1 bg-red-50 dark:bg-red-950/80 border border-red-200 dark:border-red-700/50 text-red-700 dark:text-red-300 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 text-center truncate">
                <Flame className="w-3 h-3 text-red-500 shrink-0" />
                <span className="truncate">{activeVideos.length} वीडियो</span>
              </div>

              {/* 2. All Ratios Filter */}
              <div className="relative w-full">
                <button
                  type="button"
                  onClick={() => setIsRatioDropdownOpen(!isRatioDropdownOpen)}
                  className="w-full py-2 px-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer truncate shadow-xs"
                  title="अनुपात फ़िल्टर"
                >
                  <span className="truncate">{ratioOptions.find((o) => o.id === selectedRatioFilter)?.label || 'सभी अनुपात'}</span>
                  <ChevronDown className={`w-3 h-3 text-amber-500 dark:text-amber-400 shrink-0 transition-transform ${isRatioDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {isRatioDropdownOpen && (
                  <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-1 z-50 space-y-1">
                    {ratioOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedRatioFilter(opt.id as any);
                          setIsRatioDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-between ${
                          selectedRatioFilter === opt.id
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selectedRatioFilter === opt.id && <Check className="w-3 h-3 text-slate-950" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Bonus Video Filter */}
              <button
                type="button"
                onClick={() => setIsBonusOnlyFilter(!isBonusOnlyFilter)}
                className={`w-full py-2 px-1 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 border transition truncate cursor-pointer ${
                  isBonusOnlyFilter
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-amber-300 font-black shadow'
                    : 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-300 border-amber-500/40'
                }`}
                title="केवल बोनस वीडियो दिखाएं"
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span className="truncate">बोनस वीडियो</span>
              </button>
            </div>

            {/* Row 2: Full-width Video Upload Button (ADMIN ONLY) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsAdminPanelOpen(!isAdminPanelOpen)}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 to-yellow-400 active:from-amber-400 active:to-yellow-300 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-slate-950 shrink-0" />
                <span>＋ वीडियो अपलोड करें</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 space-y-5">
        {/* Dynamic Video Categories Horizontal Filter Bar (Sticky on Mobile & Desktop) */}
        <div className="sticky top-14 z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-2.5 bg-[#070D1E]/95 backdrop-blur-md border-b border-slate-800/80 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
              selectedCategoryFilter === 'all'
                ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-amber-400/60 shadow-md'
                : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
            }`}
          >
            सभी श्रेणियाँ ({activeVideos.length})
          </button>
          {activeVideoCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryFilter(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                selectedCategoryFilter === cat.id
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-amber-500/40 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Breaking News Video Highlight Showcase (Visible to ALL Users when Admin highlights videos) */}
        {highlightedVideos.length > 0 && (
          <section
            aria-label="ब्रेकिंग न्यूज़ वीडियो हाईलाइट"
            className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-red-950/60 via-slate-900/95 to-amber-950/35 border-2 border-red-500/50 p-3.5 sm:p-5 shadow-2xl shadow-red-950/40 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-rose-600 text-white flex items-center justify-center shadow-lg shadow-red-600/30 shrink-0">
                  <Zap className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
                      <span>ब्रेकिंग न्यूज़ वीडियो हाईलाइट</span>
                    </h2>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600/30 border border-red-400/50 text-red-200 font-black whitespace-nowrap">
                      {highlightedVideos.length} खास वीडियो
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-200/80">
                    सबसे बड़ी व ताज़ा वीडियो खबरें — एक क्लिक में अपनी न्यूज़ वीडियो बनाएँ
                  </p>
                </div>
              </div>
              {highlightedVideos.length > 1 && (
                <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                  👉 दाईं-बाईं ओर स्वाइप करें
                </span>
              )}
            </div>

            <div className={highlightedVideos.length === 1 ? 'w-full' : 'flex flex-nowrap overflow-x-auto gap-3.5 pb-1.5 snap-x snap-mandatory scroll-smooth no-scrollbar'}>
              {highlightedVideos.map((vid) => {
                const isHighlightPlaying = inlinePlayingId === vid.id;
                return (
                  <div
                    key={`highlight-${vid.id}`}
                    className={`rounded-2xl bg-slate-950/90 border border-red-500/40 hover:border-amber-400/70 overflow-hidden shadow-xl transition-all flex flex-col ${
                      highlightedVideos.length === 1 ? 'w-full sm:flex-row' : 'w-[285px] sm:w-[340px] shrink-0 snap-start'
                    }`}
                  >
                    <div
                      className={`relative bg-black overflow-hidden shrink-0 ${
                        highlightedVideos.length === 1 ? 'w-full sm:w-80 aspect-video' : 'w-full aspect-video'
                      }`}
                    >
                      {isHighlightPlaying ? (
                        <div className="relative w-full h-full bg-black">
                          <video
                            src={vid.videoUrl}
                            autoPlay
                            controls
                            controlsList="nodownload"
                            onContextMenu={(e) => e.preventDefault()}
                            playsInline
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setInlinePlayingId(null)}
                            className="absolute top-2 right-2 w-7 h-7 bg-black/80 text-white rounded-full text-xs font-bold flex items-center justify-center cursor-pointer"
                            title="वीडियो बंद करें"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div onClick={() => handlePlayOrOpenVideo(vid)} className="w-full h-full relative cursor-pointer group">
                          {(!vid.thumbnailUrl || vid.thumbnailUrl.includes('photo-1541872703-74c5e44368f9')) &&
                          vid.videoUrl &&
                          !vid.videoUrl.includes('youtube.com') &&
                          !vid.videoUrl.includes('youtu.be') ? (
                            <video
                              src={vid.videoUrl.includes('#t=') ? vid.videoUrl : `${vid.videoUrl}#t=0.8`}
                              preload="metadata"
                              muted
                              playsInline
                              onLoadedData={(e) => {
                                try {
                                  if (e.currentTarget.currentTime < 0.1 && isFinite(e.currentTarget.duration) && e.currentTarget.duration > 1) {
                                    e.currentTarget.currentTime = 0.8;
                                  }
                                } catch {}
                              }}
                              className="w-full h-full object-cover pointer-events-none group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <img
                              src={vid.thumbnailUrl}
                              alt={vid.title}
                              onError={(e) => {
                                e.currentTarget.src =
                                  'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop';
                              }}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30 flex items-center justify-center">
                            <div className="w-11 h-11 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                              <Play className="w-5 h-5 ml-0.5 fill-white" />
                            </div>
                          </div>
                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black shadow flex items-center gap-1">
                              <Zap className="w-2.5 h-2.5 fill-current" />
                              ब्रेकिंग न्यूज़
                            </span>
                            {vid.aspectRatio && (
                              <span className="px-1.5 py-0.5 rounded bg-black/75 text-amber-300 text-[10px] font-bold">
                                {vid.aspectRatio}
                              </span>
                            )}
                          </div>
                          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono font-bold flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5 text-amber-400" />
                            {formatExactDuration(extractedDurations[vid.id] || vid.duration)}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {vid.views === '1K देखा गया' ? '0 देखा गया' : (vid.views || '0 देखा गया')}
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleToggleHighlight(vid)}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-bold cursor-pointer"
                            >
                              हाईलाइट हटाएँ
                            </button>
                          )}
                        </div>
                        <h3
                          onClick={() => handlePlayOrOpenVideo(vid)}
                          className="text-sm sm:text-base font-black text-white hover:text-amber-300 transition-colors cursor-pointer line-clamp-2 leading-snug"
                        >
                          {vid.title}
                        </h3>
                        {vid.caption && (
                          <p className="text-[11.5px] text-slate-400 line-clamp-2 leading-relaxed">
                            {vid.caption}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {isVideoRestricted(vid) ? (
                          <button
                            type="button"
                            disabled={isUnlockingVideoId === vid.id}
                            onClick={() => handleUnlockVideo(vid)}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer active:scale-95"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{vid.coinCost || vid.coinValue} कॉइन में अनलॉक करें</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenStudioWithVideo(vid)}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-red-600 via-amber-500 to-yellow-400 hover:from-red-500 hover:to-yellow-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer active:scale-95 whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>तुरंत वीडियो बनाएँ</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePlayOrOpenVideo(vid)}
                          className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Play className="w-3 h-3 fill-current text-amber-400" />
                          <span>{isHighlightPlaying ? 'बंद' : 'देखें'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Bonus Videos Horizontal Scrolling Section (Part S) */}
        {!isBonusOnlyFilter && bonusVideos.length > 0 && (
          <div className="space-y-3 bg-gradient-to-r from-amber-950/30 via-slate-900/60 to-slate-950 border border-amber-500/30 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500 text-slate-950 rounded-lg">
                  <Sparkles className="w-4 h-4 fill-current" />
                </div>
                <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
                  बोनस वीडियो
                  <span className="text-[11px] px-2 py-0.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-full font-bold">
                    {bonusVideos.length} वीडियो
                  </span>
                </h3>
              </div>
              <span className="text-xs text-slate-400 hidden sm:inline">← स्लाइड करें →</span>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-amber-500/40 scrollbar-track-slate-900 snap-x">
              {bonusVideos.map((bVid) => renderVideoCard(bVid, true))}
            </div>
          </div>
        )}

        {/* 7-Step Admin Video Upload Panel */}
        {isAdmin && isAdminPanelOpen && (
          <div className="bg-slate-900 border-2 border-amber-500/70 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5 animate-in fade-in duration-200">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm sm:text-base">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                <span>एडमिन वीडियो पब्लिशिंग (7-स्टेप फॉर्म)</span>
                <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Auto-Delete 4 Days
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminPanelOpen(false)}
                className="text-xs text-slate-400 hover:text-white px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer transition"
              >
                ✕ बंद करें
              </button>
            </div>

            {/* Success Notification Banner */}
            {publishSuccess && (
              <div className="p-4 rounded-xl bg-emerald-950/90 border border-emerald-500 text-emerald-300 text-sm font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>✅ वीडियो सफलतापूर्वक प्रकाशित हो गया! फ़ीड में सबसे ऊपर लाइव हो चुका है।</span>
              </div>
            )}

            <form onSubmit={handleAdminSubmitVideo} className="space-y-5">
              {/* Single vs Double Video Mode Selector */}
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-purple-300">वीडियो मोड चुनें:</span>
                  <span className="text-[10px] text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded border border-purple-500/30 font-bold">
                    डबल वीडियो (PRO व VIP डेस्क) • समान अवधि अनिवार्य
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdminIsDoubleVideo(false)}
                    className={`p-2 rounded-lg border text-xs font-bold transition cursor-pointer ${
                      !adminIsDoubleVideo ? 'bg-amber-500/20 border-amber-400 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    सिंगल वीडियो
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminIsDoubleVideo(true)}
                    className={`p-2 rounded-lg border text-xs font-bold transition cursor-pointer ${
                      adminIsDoubleVideo ? 'bg-purple-500/20 border-purple-400 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    डबल वीडियो (1 + 2)
                  </button>
                </div>
              </div>

              {/* Step 1: Select Video File & Upload */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                        1
                      </span>
                      <span>वीडियो फाइल चयन एवं अपलोड:*</span>
                      {adminIsDoubleVideo && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-black">
                          ⭐ मेन वीडियो (Main Video with Audio • पूरी अवधि)
                        </span>
                      )}
                    </div>
                  </label>
                  {adminVideoUrl ? (
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      वीडियो तैयार है
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">अधिकतम 125MB • 2m 58s</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="p-4 border-2 border-dashed border-slate-700 hover:border-amber-400 rounded-xl bg-slate-900/60 hover:bg-slate-900 flex flex-col items-center justify-center gap-2 cursor-pointer transition text-center">
                    <Upload className="w-6 h-6 text-amber-400" />
                    <span className="text-xs font-bold text-slate-200">
                      {adminVideoFile ? adminVideoFile.name : 'डिवाइस से वीडियो फाइल चुनें'}
                    </span>
                    {adminVideoFile && (
                      <span className="text-[10px] text-slate-400">
                        ({(adminVideoFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                    )}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/*"
                      className="hidden"
                      onChange={handleVideoFileSelect}
                    />
                  </label>

                  <div className="flex flex-col justify-between p-3 bg-slate-900/40 rounded-xl border border-slate-800">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-300 block">
                          {adminIsDoubleVideo
                            ? 'या वीडियो वेब लिंक (MP4 URL) दर्ज करें:'
                            : 'या X / Instagram / Facebook / MP4 URL दर्ज करें:'}
                        </span>
                        {!adminIsDoubleVideo && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            0 MB स्टोरेज • सिंगल वीडियो
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={adminVideoUrl.startsWith('data:') ? '' : adminVideoUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAdminVideoUrl(val);
                            setSocialResolveStatus(null);
                            if (!adminIsDoubleVideo && isSocialVideoLink(val)) {
                              setAdminSocialSourceUrl(val.trim());
                            }
                          }}
                          onPaste={(e) => {
                            if (adminIsDoubleVideo) return;
                            const pasted = e.clipboardData?.getData('text')?.trim();
                            if (pasted && isSocialVideoLink(pasted)) {
                              setTimeout(() => handleResolveAdminSocialUrl(pasted), 60);
                            }
                          }}
                          placeholder={adminIsDoubleVideo ? 'https://example.com/video.mp4' : 'https://x.com/... या instagram.com/reel/... या fb.watch/...'}
                          className="flex-1 p-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden"
                        />
                        {!adminIsDoubleVideo && (
                          <button
                            type="button"
                            disabled={isResolvingSocialUrl || !adminVideoUrl.trim()}
                            onClick={() => handleResolveAdminSocialUrl()}
                            className="px-2.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-[11px] shrink-0 cursor-pointer flex items-center gap-1"
                          >
                            {isResolvingSocialUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>🔗 लोड करें</span>}
                          </button>
                        )}
                      </div>
                      {!adminIsDoubleVideo && socialResolveStatus && (
                        <p
                          className={`text-[10px] font-semibold leading-snug ${
                            socialResolveStatus.type === 'success'
                              ? 'text-emerald-400'
                              : socialResolveStatus.type === 'error'
                              ? 'text-red-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {socialResolveStatus.text}
                        </p>
                      )}
                    </div>
                    {isUploadingVideo && (
                      <div className="pt-2">
                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold mb-1">
                          <span className="flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> {uploadStageText}
                          </span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div className="bg-amber-400 h-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Video 2 Uploader (Strictly shown when Double Video is active) */}
                {adminIsDoubleVideo && (
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-purple-300">वीडियो 2 (Secondary Video):</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold">
                          🔇 ऑडियो नहीं जाएगा (Muted)
                        </span>
                      </div>
                      <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/50 border border-purple-500/40 text-[11px] font-bold text-purple-200 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={adminSecondaryLoop}
                          onChange={(e) => setAdminSecondaryLoop(e.target.checked)}
                          className="accent-purple-500 w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>🔁 लूप करें (वीडियो 1 की अवधि तक दोहराएं)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 font-bold">वीडियो 1 / वीडियो 2 रेशियो:</span>
                        <select
                          value={adminVideo1SourceRatio}
                          onChange={(e) => setAdminVideo1SourceRatio(e.target.value as any)}
                          className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-amber-300 font-bold"
                          title="वीडियो 1 का मूल रेशियो"
                        >
                          <option value="16:9">V1: 16:9</option>
                          <option value="9:16">V1: 9:16</option>
                          <option value="4:5">V1: 4:5</option>
                          <option value="1:1">V1: 1:1</option>
                          <option value="4:3">V1: 4:3</option>
                        </select>
                        <select
                          value={adminVideo2SourceRatio}
                          onChange={(e) => setAdminVideo2SourceRatio(e.target.value as any)}
                          className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-purple-300 font-bold"
                          title="वीडियो 2 का मूल रेशियो"
                        >
                          <option value="16:9">V2: 16:9</option>
                          <option value="9:16">V2: 9:16</option>
                          <option value="4:5">V2: 4:5</option>
                          <option value="1:1">V2: 1:1</option>
                          <option value="4:3">V2: 4:3</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="p-3 border-2 border-dashed border-purple-500/40 hover:border-purple-400 rounded-xl bg-slate-900/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition text-center">
                        <Upload className="w-5 h-5 text-purple-400" />
                        <span className="text-xs font-bold text-slate-200">
                          {adminSecondaryVideoFile ? adminSecondaryVideoFile.name : 'वीडियो 2 फाइल चुनें'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,video/*"
                          className="hidden"
                          onChange={handleSecondaryVideoFileSelect}
                        />
                      </label>
                      <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800 flex flex-col justify-center">
                        <span className="text-[11px] font-bold text-slate-400 block mb-1">या वीडियो 2 MP4 URL दर्ज करें:</span>
                        <input
                          type="text"
                          value={adminSecondaryVideoUrl.startsWith('data:') ? '' : adminSecondaryVideoUrl}
                          onChange={(e) => setAdminSecondaryVideoUrl(e.target.value)}
                          placeholder="https://example.com/video2.mp4"
                          className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:border-purple-400 focus:outline-hidden"
                        />
                        {isUploadingSecondaryVideo && (
                          <span className="text-[10px] text-purple-300 mt-1 flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> वीडियो 2 अपलोड हो रहा है...
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Multi-Clip Video 2 Back-to-Back Uploader (Shown when Loop is UNCHECKED) */}
                    {!adminSecondaryLoop && (
                      <div className="p-3 rounded-xl bg-purple-950/25 border border-purple-500/30 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] font-bold text-purple-200">
                            🎬 वीडियो 2 बैक-टू-बैक क्लिप्स ({adminSecondaryVideoUrls.length || (adminSecondaryVideoUrl ? 1 : 0)}/5) — बिना ऑडियो, वीडियो 1 की अवधि तक चलेंगी:
                          </span>
                          <label className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black cursor-pointer flex items-center gap-1 shadow">
                            <Plus className="w-3.5 h-3.5" />
                            <span>+ और वीडियो जोड़ें</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime,video/*"
                              className="hidden"
                              onChange={handleSecondaryVideoFileSelect}
                            />
                          </label>
                        </div>
                        {adminSecondaryVideoUrls.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {adminSecondaryVideoUrls.map((u, idx) => (
                              <div key={idx} className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-200 font-bold flex items-center gap-1.5">
                                <span>क्लिप {idx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdminSecondaryVideoUrls((prev) => {
                                      const next = prev.filter((_, i) => i !== idx);
                                      setAdminSecondaryVideoUrl(next[0] || '');
                                      return next;
                                    });
                                  }}
                                  className="text-red-400 hover:text-red-300 cursor-pointer"
                                  title="हटाएं"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                    {!isUploadingVideo && compressionSummary && (
                      <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                        {compressionSummary}
                      </div>
                    )}
                  </div>

              {/* Step 2: Select Ratio */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                    2
                  </span>
                  <span>वीडियो आस्पेक्ट रेशियो:*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {[
                    { id: '9:16', label: '9:16', desc: 'रील्स / शॉर्ट्स (Vertical)' },
                    { id: '1:1', label: '1:1', desc: 'इंस्टा / स्क्वायर (Square)' },
                    { id: '4:5', label: '4:5', desc: 'सोशल / पोर्ट्रेट (Portrait)' },
                    { id: '4:3', label: '4:3', desc: 'स्टैंडर्ड वीडियो (Landscape)' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setAdminRatio(r.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        adminRatio === r.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md scale-[1.02]'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-black">{r.label}</div>
                      <div className="text-[10px] opacity-80">{r.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* ChatGPT Single-Paste Auto-Fill Box (Single & Double Video) */}
              <div className="p-3.5 bg-emerald-950/25 rounded-xl border border-emerald-500/40 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-emerald-300">
                    📋 स्मार्ट मैटर पेस्ट करें (एक क्लिक में शीर्षक, कैप्शन, लोकेशन व 4 हेडलाइंस भरें):
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          let txt = '';
                          if ((window as any).AndroidBridge?.getClipboardText) {
                            txt = (window as any).AndroidBridge.getClipboardText();
                          }
                          if (!txt && navigator.clipboard?.readText) {
                            txt = await navigator.clipboard.readText();
                          }
                          if (txt && txt.trim()) {
                            setChatGptPasteText(txt);
                            parseAndFillChatGptMatter(txt);
                          }
                        } catch {}
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                    >
                      📋 पेस्ट करें व भरें
                    </button>
                    <button
                      type="button"
                      onClick={() => parseAndFillChatGptMatter(chatGptPasteText)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                    >
                      ✨ सभी बॉक्स भरें
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={chatGptPasteText}
                  placeholder="AI से कॉपी किया गया पूरा हिंदी टेक्स्ट यहाँ पेस्ट करें (शीर्षक, कैप्शन, लोकेशन और 4 हेडलाइंस)..."
                  onChange={(e) => {
                    const raw = e.target.value;
                    setChatGptPasteText(raw);
                    parseAndFillChatGptMatter(raw);
                  }}
                  className="w-full p-2.5 bg-slate-950 border border-emerald-500/30 rounded-xl text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-hidden"
                />
              </div>

              {/* Step 3: Video Title */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <label className="text-xs font-black text-amber-400 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                      3
                    </span>
                    <span>वीडियो शीर्षक / मुख्य हेडलाइन:*</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">
                    {adminTitle.length}/120 अक्षर
                  </span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={adminTitle}
                  onChange={(e) => setAdminTitle(e.target.value)}
                  placeholder="उदा. संसद में डिजिटल मीडिया बिल पास, पत्रकारों के लिए नए नियम लागू..."
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden"
                />
              </div>

              {/* Step 4: Video Caption & Hashtags + Location ON/OFF */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <label className="text-xs font-black text-amber-400 flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                      4
                    </span>
                    <span>वीडियो कैप्शन एवं हैशटैग्स:</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">
                    हैशटैग्स भी जोड़ें (प्रथम #यूज़रनेम व अंतिम #AINewsMaker स्वतः लगेगा)
                  </span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={adminCaption}
                  onChange={(e) => setAdminCaption(e.target.value)}
                  placeholder="इस वीडियो की पूरी पृष्ठभूमि, मुख्य तथ्य व संबंधित #हैशटैग्स लिखें (उदा. #UPPSC #BreakingNews) — कोर रूल के अनुसार प्रथम हैशटैग यूज़र का @यूज़रनेम और अंतिम हैशटैग #AINewsMaker स्वतः जुड़ेगा..."
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden resize-none"
                />

                {/* Admin Video Location + Quick Video Mode ON/OFF Toggle */}
                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <div className="sm:col-span-7 space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      <span>लोकेशन (वैकल्पिक — भरने पर ही Quick Video में दिखेगी):</span>
                    </label>
                    <input
                      type="text"
                      value={adminLocation}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAdminLocation(val);
                        setAdminShowLocation(Boolean(val.trim()));
                      }}
                      placeholder="उदा. प्रयागराज, भोपाल, नई दिल्ली... (खाली छोड़ने पर लोकेशन बंद रहेगी)"
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                  </div>
                  <div className="sm:col-span-5 flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 sm:mt-4">
                    <div className="text-[11px]">
                      <div className="font-bold text-amber-300">लोकेशन बॉक्स</div>
                      <div className="text-[10px] text-slate-400">
                        {adminLocation.trim() && adminShowLocation ? 'Quick Video में ON रहेगा' : 'Quick Video में OFF रहेगा'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!adminLocation.trim()) return;
                        setAdminShowLocation((prev) => !prev);
                      }}
                      disabled={!adminLocation.trim()}
                      className={`px-3 py-1 rounded-full text-[11px] font-black transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        adminLocation.trim() && adminShowLocation
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {adminLocation.trim() && adminShowLocation ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Optional State & District Targeting for Priority Feed & Notification */}
                <div className="pt-2 border-t border-slate-800/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-300 block mb-1">लक्षित राज्य (State — वैकल्पिक):</label>
                    <select
                      value={adminTargetState}
                      onChange={(e) => {
                        setAdminTargetState(e.target.value);
                        setAdminTargetDistrict('');
                      }}
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    >
                      <option value="">सभी राज्य (Default)</option>
                      {getAllIndianStates().map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-300 block mb-1">लक्षित ज़िला (District — अनिवार्य नहीं):</label>
                    <select
                      value={adminTargetDistrict}
                      onChange={(e) => setAdminTargetDistrict(e.target.value)}
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    >
                      <option value="">सभी ज़िले (Optional)</option>
                      {(adminTargetState ? getDistrictsForState(adminTargetState) : []).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Step 5 (NEW): Video Headlines Section (4 Variants + AI Generator) */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-850 pb-2">
                  <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                      5
                    </span>
                    <span>वीडियो हेडलाइन्स (4 Variants — सेफ ज़ोन हेतु):</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleGenerateHeadlines}
                    disabled={isGeneratingHeadlines || (!adminCaption.trim() && !adminTitle.trim())}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                      isGeneratingHeadlines || (!adminCaption.trim() && !adminTitle.trim())
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
                        : 'bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white shadow'
                    }`}
                  >
                    {isGeneratingHeadlines ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>AI हेडलाइन बना रहा है...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                        <span>AI से 4 हेडलाइन्स बनाएँ</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-slate-400">
                  ये चारों हेडलाइन्स यूज़र के स्टूडियो में तुरंत उपलब्ध होंगी। यूज़र एक-क्लिक से हेडलाइन स्विच कर सकेगा या अपनी इच्छानुसार एडिट कर सकेगा:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {[
                    { idx: 0, label: 'हेडलाइन 1', placeholder: 'उदा. संसद में डिजिटल मीडिया बिल पास, पत्रकारों के लिए नए नियम' },
                    { idx: 1, label: 'हेडलाइन 2', placeholder: 'उदा. नए प्रेस दिशानिर्देश तत्काल प्रभाव से लागू, नियमों की समीक्षा' },
                    { idx: 2, label: 'हेडलाइन 3', placeholder: 'उदा. डिजिटल संवाददाताओं के अधिकार सुरक्षित, बड़ा फैसला' },
                    { idx: 3, label: 'हेडलाइन 4', placeholder: 'उदा. मीडिया कानून में ऐतिहासिक संशोधन, सख्त दिशानिर्देश' },
                  ].map((hItem) => (
                    <div key={hItem.idx} className="space-y-1 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="flex items-center justify-between text-[10px] text-slate-300 font-bold">
                        <span className="text-amber-300">{hItem.label}</span>
                        <span className="text-slate-500">{(adminHeadlines[hItem.idx] || '').length}/100 अक्षर</span>
                      </div>
                      <input
                        type="text"
                        maxLength={100}
                        value={adminHeadlines[hItem.idx] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAdminHeadlines((prev) => {
                            const updated = [...prev];
                            while (updated.length <= hItem.idx) updated.push('');
                            updated[hItem.idx] = val;
                            return updated;
                          });
                        }}
                        placeholder={hItem.placeholder}
                        className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-hidden"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 6 (NEW): 4:5 Core Safe Region Selection for 9:16 Video */}
              {adminRatio === '9:16' && (
                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-850 pb-2">
                    <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                        6
                      </span>
                      <span>वीडियो विजिबिलिटी क्षेत्र चुनें:</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700">
                      <input
                        type="checkbox"
                        checked={adminIsOnly4_5}
                        onChange={(e) => setAdminIsOnly4_5(e.target.checked)}
                        className="w-3.5 h-3.5 accent-amber-500 rounded cursor-pointer"
                      />
                      <span className="text-[11px] text-slate-200 font-bold">केवल 4:5 वीडियो उपलब्ध है</span>
                    </label>
                  </div>

                  {adminIsOnly4_5 ? (
                    <div className="p-3 bg-amber-950/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        यह वीडियो केवल 4:5 वीडियो विंडो वाले जैकेट्स (फ्रेम 1) में खुलेगी। अनुपयुक्त फुल 9:16 रील्स टेम्पलेट्स यूज़र के लिए स्वतः बंद रहेंगे।
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-[11px] text-slate-400">
                        9:16 वर्टिकल वीडियो में से वह 4:5 क्षेत्र चुनें जो 3-लाइन हेडलाइन फ्रेम (फ्रेम 1) की मुख्य वीडियो विंडो में दिखेगा:
                      </p>

                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        {/* Interactive Visual 4:5 Crop Preview */}
                        <div className="relative w-28 h-48 bg-slate-900 rounded-xl border-2 border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                          {adminThumbnailUrl ? (
                            <img
                              src={adminThumbnailUrl}
                              alt="Crop visual"
                              className="w-full h-full object-cover opacity-60"
                            />
                          ) : (
                            <div className="text-[10px] text-slate-600 text-center px-1">9:16 वीडियो दृश्य</div>
                          )}

                          {/* 4:5 Crop Box Overlaid */}
                          <div
                            className="absolute left-0 right-0 border-2 border-amber-400 bg-amber-400/20 shadow-lg transition-all"
                            style={{
                              height: '80%', // 4:5 ratio on 9:16 canvas is approx 80% of height
                              top: `${Math.max(0, Math.min(20, (adminCropY / 100) * 20))}%`,
                            }}
                          >
                            <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/80 text-amber-300 text-[9px] font-black rounded">
                              4:5 विंडो दृश्य
                            </div>
                          </div>
                        </div>

                        {/* Controls & Presets */}
                        <div className="flex-1 space-y-3 w-full">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-400">क्विक प्रीसेट:</span>
                            {[
                              { label: 'शीर्ष', val: 5 },
                              { label: 'मध्य', val: 30 },
                              { label: 'तल', val: 80 },
                            ].map((preset) => (
                              <button
                                key={preset.val}
                                type="button"
                                onClick={() => setAdminCropY(preset.val)}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  adminCropY === preset.val
                                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>वर्टिकल अलाइनमेंट:</span>
                              <span className="text-amber-400 font-mono font-bold">{adminCropY}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={adminCropY}
                              onChange={(e) => setAdminCropY(Number(e.target.value))}
                              className="w-full accent-amber-400 cursor-pointer"
                            />
                          </div>

                          <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-bold">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>फ्रेम 1 (4:5 विंडो) व फ्रेम 2 (फुल 9:16) दोनों टेम्पलेट्स संगत हैं।</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 7: Thumbnail Selection */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                      7
                    </span>
                    <span>थंबनेल चयन (वैकल्पिक / स्वतः कैप्चर):</span>
                  </label>
                  {adminThumbnailUrl && (
                    <span className="text-[10px] text-emerald-400 font-bold">थंबनेल सक्रिय ✅</span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {adminThumbnailUrl ? (
                    <div
                      className={`rounded-xl overflow-hidden border border-slate-700 bg-black shrink-0 relative group ${
                        adminRatio === '9:16'
                          ? 'w-28 aspect-[9/16]'
                          : adminRatio === '4:5'
                          ? 'w-32 aspect-[4/5]'
                          : adminRatio === '1:1'
                          ? 'w-32 aspect-square'
                          : 'w-40 aspect-video'
                      }`}
                    >
                      <img
                        src={adminThumbnailUrl}
                        alt="Thumbnail preview"
                        className="w-full h-full object-cover transition-all"
                        style={{ objectPosition: `center ${adminThumbnailPosY}%` }}
                      />
                    </div>
                  ) : (
                    <div
                      className={`rounded-xl border border-dashed border-slate-700 bg-slate-900 flex items-center justify-center text-slate-500 shrink-0 ${
                        adminRatio === '9:16' ? 'w-28 aspect-[9/16]' : 'w-32 h-20'
                      }`}
                    >
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}

                  <div className="flex-1 space-y-2.5 w-full">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isUploadingThumb ? 'अपलोड हो रहा है...' : 'कस्टम थंबनेल फोटो अपलोड करें'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleThumbnailUpload}
                      />
                    </label>
                    <p className="text-[11px] text-slate-400">
                      यदि आप फोटो अपलोड नहीं करेंगे, तो वीडियो के प्रथम फ्रेम को स्वतः थंबनेल बना दिया जाएगा।
                    </p>
                    <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-bold">थंबनेल फोकस (ऊपर / मध्य / नीचे):</span>
                        <span className="text-amber-400 font-mono font-bold">{adminThumbnailPosY}%</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          { label: 'शीर्ष (Header)', val: 10 },
                          { label: 'मध्य (Center)', val: 50 },
                          { label: 'तल (Footer)', val: 90 },
                        ].map((pos) => (
                          <button
                            key={pos.val}
                            type="button"
                            onClick={() => setAdminThumbnailPosY(pos.val)}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${
                              adminThumbnailPosY === pos.val
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={adminThumbnailPosY}
                        onChange={(e) => setAdminThumbnailPosY(Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 7B: Video Category Multi-Selection (Multi-Category Feed Placement) */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-black text-amber-400 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400" />
                    <span>वीडियो की श्रेणियाँ (Multi-Category) चुनें: *</span>
                  </label>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    {adminCategories.length} श्रेणी चयनित
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(activeVideoCategories.length > 0 ? activeVideoCategories : DEFAULT_PRESET_CATEGORIES).map((cat) => {
                    const isSelected = adminCategories.includes(cat.id) || adminCategories.includes(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          const next = toggleCategorySelection(adminCategories, cat.id);
                          setAdminCategories(next);
                          setAdminCategory(next[0] || cat.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400">
                  आप एक से अधिक श्रेणियाँ (जैसे मध्य प्रदेश + मनोरंजन) चुन सकते हैं — वीडियो सभी चुनी हुई श्रेणियों के फ़ीड में दिखेगा।
                </p>
              </div>

              {/* Step 8: Bonus Video Toggle */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="admin-is-bonus" className="text-xs font-black text-amber-400 flex items-center gap-2 cursor-pointer">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>बोनस वीडियो के रूप में प्रकाशित करें:</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="admin-is-bonus"
                      checked={adminIsBonus}
                      onChange={(e) => setAdminIsBonus(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                    <span className="text-xs text-slate-300">{adminIsBonus ? 'हाँ' : 'नहीं'}</span>
                  </div>
                </div>
              </div>

              {/* Step 9: Active Publish Button & Live Validation Checklist */}
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="text-xs font-black text-amber-400 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black">
                    9
                  </span>
                  <span>सत्यापन चेकलिस्ट:</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  <div
                    className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                      adminVideoUrl.trim()
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/30 border-red-800/40 text-red-300'
                    }`}
                  >
                    {adminVideoUrl.trim() ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>1. वीडियो फाइल</span>
                  </div>

                  <div
                    className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                      adminRatio
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/30 border-red-800/40 text-red-300'
                    }`}
                  >
                    {adminRatio ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>2. आस्पेक्ट रेशियो</span>
                  </div>

                  <div
                    className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                      adminTitle.trim()
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/30 border-red-800/40 text-red-300'
                    }`}
                  >
                    {adminTitle.trim() ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>3. शीर्षक</span>
                  </div>

                  <div
                    className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                      adminCaption.trim()
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/30 border-red-800/40 text-red-300'
                    }`}
                  >
                    {adminCaption.trim() ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>4. कैप्शन</span>
                  </div>

                  <div
                    className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                      adminHeadlines.some((h) => Boolean(h.trim()))
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {adminHeadlines.some((h) => Boolean(h.trim())) ? <Check className="w-3.5 h-3.5" /> : <span className="w-3.5 h-3.5 text-slate-500 font-bold">•</span>}
                    <span>5. हेडलाइन्स ({adminHeadlines.filter((h) => Boolean(h.trim())).length}/4)</span>
                  </div>
                </div>

                {/* Step 7: Publish & Verify Trigger */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>यह वीडियो 4 दिन बाद स्वतः फीड से डिलीट हो जाएगा</span>
                  </div>

                  <button
                    type="submit"
                    disabled={!isFormValid || isPublishing}
                    className={`w-full sm:w-auto px-6 py-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer ${
                      isFormValid && !isPublishing
                        ? 'bg-gradient-to-r from-red-600 via-amber-600 to-yellow-500 hover:from-red-500 hover:to-yellow-400 text-slate-950 ring-2 ring-amber-400/50 active:scale-95'
                        : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                    }`}
                  >
                    {isPublishing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>वीडियो प्रकाशित हो रहा है...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-slate-950" />
                        <span>स्टेप 7: वीडियो फीड में प्रकाशित करें</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Centered In-Screen Blurred-Backdrop Video Popup Modal */}
        {activeVideo && (
          <div
            ref={activeVideoPlayerRef}
            onClick={() => setActiveVideo(null)}
            className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              {/* Top Bar (Always Visible Back / Close / Report) */}
              <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-950/90 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2.5 py-1 bg-red-600 text-white text-[11px] sm:text-xs font-black rounded-md flex items-center gap-1 shrink-0">
                    <Play className="w-3 h-3 fill-current" />
                    <span>वीडियो प्लेयर</span>
                  </span>
                  {activeVideo.aspectRatio && (
                    <span className="px-2 py-0.5 bg-slate-800 text-amber-400 text-[10px] font-bold rounded shrink-0">
                      रेशियो: {activeVideo.aspectRatio}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReportingVideo(activeVideo)}
                    className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-300 text-[11px] sm:text-xs font-bold rounded-lg cursor-pointer transition flex items-center gap-1 border border-slate-700"
                    title="इस वीडियो की रिपोर्ट करें"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-400" />
                    <span className="hidden sm:inline">रिपोर्ट करें</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(null)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-[11px] sm:text-xs font-black rounded-lg cursor-pointer transition border border-slate-700"
                  >
                    ✕ बंद करें
                  </button>
                </div>
              </div>

              {/* Body: Mobile Flex-Col (Zero Overlap) / Desktop Grid (Video Left, Details Right) */}
              <div className="flex-1 overflow-y-auto flex flex-col lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
                {/* Left / Top: Actual Aspect-Ratio Video Stage (No OS Fullscreen Takeover) */}
                <div className="bg-black flex items-center justify-center p-2 sm:p-4 relative shrink-0 overflow-hidden">
                  {videoPlaybackError ? (
                    <div className="p-6 sm:p-8 bg-red-950/60 border border-red-500/40 rounded-xl text-center space-y-3 max-w-md w-full">
                      <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
                      <h4 className="text-base font-bold text-white">वीडियो लोड करने में समस्या हुई</h4>
                      <p className="text-xs text-slate-300">
                        यह वीडियो सीधे ब्राउज़र में प्ले नहीं हो पा रहा है। वीडियो लिंक या नेटवर्क कनेक्शन की जांच करें।
                      </p>
                      <div className="flex items-center justify-center gap-2 pt-2">
                        <a
                          href={activeVideo.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl flex items-center gap-1.5 transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>नए टैब में खोलें</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setVideoPlaybackError(false)}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                        >
                          पुनः प्रयास करें
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`relative rounded-xl overflow-hidden bg-black mx-auto shadow-inner flex items-center justify-center ${
                        activeVideo.aspectRatio === '9:16'
                          ? 'aspect-[9/16] max-h-[44vh] sm:max-h-[58vh] lg:h-[68vh] lg:max-h-[68vh] w-auto max-w-full'
                          : activeVideo.aspectRatio === '4:5'
                          ? 'aspect-[4/5] max-h-[44vh] sm:max-h-[58vh] lg:h-[68vh] lg:max-h-[68vh] w-auto max-w-full'
                          : activeVideo.aspectRatio === '1:1'
                          ? 'aspect-square w-full max-w-[300px] sm:max-w-[420px] max-h-[44vh] sm:max-h-[60vh]'
                          : activeVideo.aspectRatio === '4:3'
                          ? 'aspect-[4/3] w-full max-w-[480px] max-h-[44vh] sm:max-h-[60vh]'
                          : 'aspect-video w-full max-h-[42vh] sm:max-h-[64vh]'
                      }`}
                    >
                      <video
                        src={activeVideo.videoUrl}
                        controls
                        controlsList="nodownload nofullscreen"
                        disablePictureInPicture
                        onContextMenu={(e) => e.preventDefault()}
                        autoPlay
                        preload="metadata"
                        playsInline
                        className="w-full h-full object-contain bg-black"
                        onPlay={() => {
                          try {
                            fetch('/api/analytics/track', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: activeVideo.id, type: 'video', event: 'video_play' }),
                            }).catch(() => {});
                          } catch {}
                        }}
                        onEnded={() => {
                          try {
                            fetch('/api/analytics/track', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: activeVideo.id, type: 'video', event: 'video_complete' }),
                            }).catch(() => {});
                          } catch {}
                        }}
                        onError={async (e) => {
                          const el = e.currentTarget;
                          if (activeVideo.videoUrl && activeVideo.videoUrl.startsWith('http') && !activeVideo.videoUrl.includes('/api/proxy-video') && el.dataset.proxiedOnce !== '1') {
                            el.dataset.proxiedOnce = '1';
                            el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(activeVideo.videoUrl)}`);
                            el.play().catch(() => {});
                            return;
                          }
                          if (activeVideo.sourceUrl && el.dataset.refreshedOnce !== '1') {
                            el.dataset.refreshedOnce = '1';
                            try {
                              const resp = await fetch(`${getApiBaseUrl()}/api/videos/refresh-social-url`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ videoId: activeVideo.id }),
                              });
                              const data = await resp.json();
                              if (resp.ok && data?.success && data?.videoUrl) {
                                el.src = getApiUrl(`/api/proxy-video?url=${encodeURIComponent(data.videoUrl)}`);
                                el.play().catch(() => {});
                                return;
                              }
                            } catch {}
                          }
                          setVideoPlaybackError(true);
                        }}
                        onLoadedData={() => setVideoPlaybackError(false)}
                      />
                    </div>
                  )}
                </div>

                {/* Right / Bottom: Headline, Caption, Stats & Actions */}
                <div className="p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/95 shrink-0">
                  <div className="space-y-2.5 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1 text-amber-400 font-bold">
                        <Eye className="w-3.5 h-3.5" />
                        {activeVideo.views === '1K देखा गया' ? '0 देखा गया' : (activeVideo.views || '0 देखा गया')}
                      </span>
                      <span>•</span>
                      <span>अवधि: {activeVideo.duration || '0:30'}</span>
                      {activeVideo.category && (
                        <>
                          <span>•</span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-bold">
                            {activeVideo.category}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                      {activeVideo.title}
                    </h3>

                    {activeVideo.caption && (
                      <div className="p-2.5 sm:p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11.5px] sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line max-h-24 sm:max-h-48 overflow-y-auto">
                        📌 {activeVideo.caption}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isEffectiveAdmin(currentUser) && !isUserActionAllowed(currentUser, userSub).allowed) {
                          window.dispatchEvent(new CustomEvent('open_package_purchase_modal'));
                          return;
                        }
                        const vidToOpen = activeVideo;
                        setActiveVideo(null);
                        onOpenStudioWithVideo(vidToOpen);
                      }}
                      className="w-full px-5 py-3 bg-gradient-to-r from-red-600 via-amber-600 to-yellow-500 hover:from-red-500 hover:to-amber-500 text-slate-950 font-black text-sm rounded-xl shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-slate-950" />
                      <span>{isAdmin ? 'इस वीडियो को बनाएँ' : `इस वीडियो को बनाएँ (शेष ${remainingVideoQuota})`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveVideo(null)}
                      className="w-full lg:hidden px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl cursor-pointer transition"
                    >
                      ← वापस वीडियो सूची पर जाएं
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Video Grid */}
        {filteredVideos.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <Film className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-slate-300">
              {selectedCategoryFilter !== 'all'
                ? 'इस श्रेणी में अभी कोई वीडियो उपलब्ध नहीं है'
                : selectedRatioFilter === 'all'
                  ? 'कोई वीडियो उपलब्ध नहीं है'
                  : `${selectedRatioFilter} रेशियो में कोई वीडियो नहीं मिला`}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              अन्य श्रेणी या अनुपात फ़िल्टर चुनें, या नीचे क्लिक करके सभी उपलब्ध वीडियो देखें।
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedRatioFilter('all');
                setSelectedCategoryFilter('all');
                setIsBonusOnlyFilter(false);
              }}
              className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl transition cursor-pointer"
            >
              सभी वीडियो देखें
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 items-start">
            {filteredVideos.map((vid, vidIndex) => {
              const promoConfig = (() => {
                if (vidIndex === 5) return { layoutRatio: '16:9' as PromoLayoutRatio, startFeatureIndex: 0 };
                if (vidIndex === 12) return { layoutRatio: 'carousel' as PromoLayoutRatio, startFeatureIndex: 5 };
                if (vidIndex === 19) return { layoutRatio: '4:5' as PromoLayoutRatio, startFeatureIndex: 4 };
                if (vidIndex === 26) return { layoutRatio: '1:1' as PromoLayoutRatio, startFeatureIndex: 8 };
                if (vidIndex === 33) return { layoutRatio: 'carousel' as PromoLayoutRatio, startFeatureIndex: 11 };
                if ((vidIndex + 1) % 7 === 0 && vidIndex > 33) {
                  const ratios: PromoLayoutRatio[] = ['16:9', 'carousel', '4:5', '1:1'];
                  const slot = Math.floor(vidIndex / 7);
                  return {
                    layoutRatio: ratios[slot % ratios.length],
                    startFeatureIndex: (slot * 3) % 12,
                  };
                }
                return null;
              })();

              return (
                <React.Fragment key={vid.id}>
                  {renderVideoCard(vid, false)}
                  {promoConfig && (
                    <div className="break-inside-avoid mb-6">
                      <FeaturePromotionCard
                        layoutRatio={promoConfig.layoutRatio}
                        startFeatureIndex={promoConfig.startFeatureIndex}
                        onNavigateToTab={(tab, meta) => {
                          if (onNavigateToTab) onNavigateToTab(tab, meta);
                        }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Edit Video Modal (Elaborate Web + Mobile Responsive) */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-amber-500/60 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl animate-in fade-in duration-200 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 sm:px-6 py-3.5 shrink-0">
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm sm:text-base">
                <Edit3 className="w-4 h-4" />
                <span>वीडियो विवरण, हेडलाइन व थंबनेल एडिट करें</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveVideoEdit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {/* Thumbnail Preview + Change */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>वीडियो थंबनेल (Thumbnail):</span>
                  </span>
                  {isUploadingEditThumb && <span className="text-[10px] text-amber-400">अपलोड हो रहा है...</span>}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="w-full sm:w-28 h-28 sm:h-20 rounded-xl overflow-hidden border border-slate-700 bg-black shrink-0 flex items-center justify-center">
                    {editThumbnailUrl ? (
                      <img src={editThumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] text-slate-500">कोई थंबनेल नहीं</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={editThumbnailUrl}
                      onChange={(e) => setEditThumbnailUrl(e.target.value)}
                      placeholder="थंबनेल इमेज URL पेस्ट करें..."
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span>नई इमेज अपलोड करें</span>
                        <input type="file" accept="image/*" onChange={handleEditThumbnailFileSelect} className="hidden" />
                      </label>
                      {editingVideo.videoUrl && (
                        <button
                          type="button"
                          disabled={isCapturingEditFrame}
                          onClick={async () => {
                            setIsCapturingEditFrame(true);
                            try {
                              const res = await generateVideoThumbnail(editingVideo.videoUrl);
                              if (res.thumbnail) setEditThumbnailUrl(res.thumbnail);
                            } finally {
                              setIsCapturingEditFrame(false);
                            }
                          }}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{isCapturingEditFrame ? 'कैप्चर...' : 'वीडियो से फ्रेम लें'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300">वीडियो शीर्षक:</label>
                  <span className="text-[10px] text-slate-500">{editTitle.length}/120 अक्षर</span>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-amber-400"
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-slate-300">वीडियो कैप्शन एवं हैशटैग्स:</label>
                  <span className="text-[10px] text-slate-400">प्रथम #यूज़रनेम व अंतिम #AINewsMaker स्वतः जुड़ेगा</span>
                </div>
                <textarea
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-amber-400 resize-y"
                  placeholder="कैप्शन, संदर्भ और #हैशटैग्स लिखें..."
                />
              </div>

              {/* Edit Location + ON/OFF */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div className="sm:col-span-7 space-y-1">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>वीडियो लोकेशन (वैकल्पिक):</span>
                  </label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => {
                      const v = e.target.value;
                      setEditLocation(v);
                      setEditShowLocation(Boolean(v.trim()));
                    }}
                    placeholder="उदा. प्रयागराज, लखनऊ... (खाली = लोकेशन OFF)"
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-hidden"
                  />
                </div>
                <div className="sm:col-span-5 flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 sm:mt-4">
                  <span className="text-[11px] font-bold text-amber-300">लोकेशन बॉक्स</span>
                  <button
                    type="button"
                    disabled={!editLocation.trim()}
                    onClick={() => {
                      if (!editLocation.trim()) return;
                      setEditShowLocation((prev) => !prev);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-black cursor-pointer disabled:opacity-40 ${
                      editLocation.trim() && editShowLocation
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {editLocation.trim() && editShowLocation ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* 4 Headline Variants (100 chars each) */}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold text-amber-300">स्टूडियो हेडलाइन वेरिएंट्स (अधिकतम 100 अक्षर):</label>
                  <button
                    type="button"
                    onClick={handleGenerateEditHeadlines}
                    disabled={isGeneratingEditHeadlines || (!editCaption.trim() && !editTitle.trim())}
                    className="px-3 py-1.5 bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingEditHeadlines ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-yellow-300" />}
                    <span>AI से 4 हेडलाइन्स बनाएँ</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                        <span className="text-amber-300">हेडलाइन {idx + 1}</span>
                        <span>{(editHeadlines[idx] || '').length}/100 अक्षर</span>
                      </div>
                      <input
                        type="text"
                        maxLength={100}
                        value={editHeadlines[idx] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditHeadlines((prev) => {
                            const next = [...prev];
                            while (next.length <= idx) next.push('');
                            next[idx] = val;
                            return next;
                          });
                        }}
                        placeholder={`हेडलाइन वेरिएंट ${idx + 1}...`}
                        className="w-full p-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-hidden"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio (Locked if already set once) & Full-Width Multi-Category */}
              <div className="space-y-3">
                {editingVideo?.aspectRatio ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-xs font-bold text-slate-300">आस्पेक्ट रेशियो:</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-black">
                      🔒 लॉक ({editRatio})
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">आस्पेक्ट रेशियो चुनें:</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['9:16', '16:9', '1:1', '4:5', '4:3'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setEditRatio(r)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                            editRatio === r
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-300 block">श्रेणियाँ चुनें (एक या अधिक):</label>
                    <span className="text-[10px] text-emerald-400 font-bold">{editCategories.length} चयनित</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 p-2.5 bg-slate-950 border border-slate-700 rounded-xl max-h-44 overflow-y-auto">
                    {activeVideoCategories.map((cat) => {
                      const isSel = editCategories.includes(cat.id) || editCategories.includes(cat.name);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            const next = toggleCategorySelection(
                              editCategories.map((ec) => (ec === cat.name ? cat.id : ec)),
                              cat.id
                            );
                            setEditCategories(next);
                            setEditCategory(next[0] || cat.id);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer truncate ${
                            isSel
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {isSel && <Check className="w-3 h-3 shrink-0" />}
                          <span className="truncate">{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <label htmlFor="edit-is-bonus" className="text-xs font-bold text-amber-300 flex items-center gap-2 cursor-pointer">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>बोनस वीडियो स्थिति:</span>
                </label>
                <div className="flex items-center gap-3">
                  {editIsBonus && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">कॉइन्स:</span>
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={editRewardCoins}
                        onChange={(e) => setEditRewardCoins(Number(e.target.value) || 50)}
                        className="w-20 p-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-amber-300 font-bold text-center"
                      />
                    </div>
                  )}
                  <input
                    type="checkbox"
                    id="edit-is-bonus"
                    checked={editIsBonus}
                    onChange={(e) => setEditIsBonus(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                  <span className="text-xs text-slate-300">{editIsBonus ? 'सक्रिय' : 'अक्रिय'}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800 sticky bottom-0 bg-slate-900 pb-1">
                <button
                  type="button"
                  onClick={() => setEditingVideo(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 text-slate-950 text-xs font-black rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>बदलाव सेव करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Bonus Coin Amount Modal */}
      {bonusTargetVideo && (
        <div
          onClick={() => setBonusTargetVideo(null)}
          className="fixed inset-0 z-[145] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-amber-500/60 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4 animate-in fade-in duration-150"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-black text-white">बोनस कॉइन्स अमाउंट सेट करें</h4>
              </div>
              <button
                type="button"
                onClick={() => setBonusTargetVideo(null)}
                className="text-slate-400 hover:text-white text-sm font-bold px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 line-clamp-2 font-semibold">
              {bonusTargetVideo.title}
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-amber-300">
                कितने कॉइन्स का बोनस सेट करना है?
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[10, 25, 50, 100, 200].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setBonusCoinsInput(amt)}
                    className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer transition ${
                      bonusCoinsInput === amt
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-500/50'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={1000}
                value={bonusCoinsInput}
                onChange={(e) => setBonusCoinsInput(Number(e.target.value) || 0)}
                placeholder="कस्टम कॉइन्स दर्ज करें"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl text-sm font-black text-amber-300 text-center focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
              {bonusTargetVideo.isBonus && (
                <button
                  type="button"
                  onClick={() => handleConfirmBonusAmount(false)}
                  className="px-3 py-2 bg-rose-950/70 hover:bg-rose-900 border border-rose-600/60 text-rose-200 text-xs font-bold rounded-xl cursor-pointer mr-auto"
                >
                  बोनस बंद करें
                </button>
              )}
              <button
                type="button"
                onClick={() => setBonusTargetVideo(null)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={() => handleConfirmBonusAmount(true)}
                className="px-4 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 text-slate-950 text-xs font-black rounded-xl shadow cursor-pointer"
              >
                ✅ बोनस सेट करें ({bonusCoinsInput || 50} कॉइन्स)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Delete Video Confirmation Dialog */}
      {deletingVideoId && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-red-500/60 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-3 text-red-400">
              <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white">वीडियो डिलीट करें?</h4>
                <p className="text-xs text-slate-400">क्या आप वाकई इस वीडियो को हटाना चाहते हैं?</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingVideoId(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-black rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>हाँ, डिलीट करें</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Video Report Modal (Part N) */}
      {reportingVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-black text-white">वीडियो की रिपोर्ट करें</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReportingVideo(null);
                  setVideoReportFeedback('');
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-300 bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
              <span className="font-bold text-amber-300">वीडियो शीर्षक: </span>
              {reportingVideo.title}
            </div>

            <form onSubmit={handleSubmitVideoReport} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  रिपोर्ट का कारण चुनें:
                </label>
                <div className="space-y-1.5 text-xs">
                  {[
                    'वीडियो में गलती है',
                    'हेडलाइन में गलती है',
                    'अन्य समस्या',
                  ].map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 cursor-pointer text-slate-200 border border-slate-700/60"
                    >
                      <input
                        type="radio"
                        name="videoReportReason"
                        value={option}
                        checked={videoReportReason === option}
                        onChange={(e) => setVideoReportReason(e.target.value)}
                        className="accent-rose-500"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>

              {videoReportReason === 'अन्य समस्या' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    समस्या का विवरण दर्ज करें <span className="text-rose-400">*</span>:
                  </label>
                  <textarea
                    value={videoReportDetails}
                    onChange={(e) => setVideoReportDetails(e.target.value)}
                    placeholder="कृपया समस्या का विवरण दें (अनिवार्य)..."
                    rows={3}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              )}

              {videoReportFeedback && (
                <div className={`p-2.5 rounded-xl text-xs font-bold text-center ${
                  videoReportFeedback.startsWith('✅') ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/50' : 'bg-rose-950/80 text-rose-300 border border-rose-500/50'
                }`}>
                  {videoReportFeedback}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setReportingVideo(null);
                    setVideoReportFeedback('');
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingVideoReport}
                  className="px-5 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{isSubmittingVideoReport ? 'सबमिट हो रहा है...' : 'रिपोर्ट भेजें'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Coin Value & Restricted Plans Modal for Video */}
      {coinConfigVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-black text-white">
                  वीडियो के लिए कॉइन वैल्यू सेट करें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCoinConfigVideo(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">चयनित वीडियो:</span>
              <p className="text-xs font-bold text-white line-clamp-2">{coinConfigVideo.title}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  आवश्यक कॉइन्स (Coin Value):
                </label>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={videoCoinCost}
                  onChange={(e) => setVideoCoinCost(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-amber-400 font-bold"
                  placeholder="जैसे: 50 या 100"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  0 दर्ज करने पर यह वीडियो सभी के लिए निःशुल्क रहेगा।
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">
                  किन प्लान्स के यूज़र्स से कॉइन लिए जाएँ (Restricted Plans):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Basic', 'Advance', 'Pro', 'VIP Desk'] as const).map((plan) => {
                    const isChecked = videoCoinPlans.includes(plan);
                    return (
                      <label
                        key={plan}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          isChecked
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setVideoCoinPlans((prev) => [...prev, plan]);
                            } else {
                              setVideoCoinPlans((prev) => prev.filter((p) => p !== plan));
                            }
                          }}
                          className="accent-amber-500 w-3.5 h-3.5 rounded"
                        />
                        <span>{plan}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  चयनित प्लान के यूज़र्स को वीडियो देखने/स्टूडियो में खोलने से पहले कॉइन देने होंगे।
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCoinConfigVideo(null)}
                className="py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={videoCoinSaving}
                onClick={handleSaveVideoCoinConfig}
                className="py-2 px-5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-slate-950" />
                <span>{videoCoinSaving ? 'सेव हो रहा है...' : 'सेव करें'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Video Control Center Modal: Breaking News Video Highlight + Video Category Manager */}
      {isVideoTemplateControlOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 animate-in fade-in">
          <div className="bg-[#0d1324] border-2 border-purple-500/60 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-white truncate">
                    वीडियो कंट्रोल सेंटर
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    ब्रेकिंग न्यूज़ वीडियो हाईलाइट व कैटेगरी मैनेजर
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsVideoTemplateControlOpen(false)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                ✕ बंद करें
              </button>
            </div>

            {/* 2 Balanced Tabs */}
            <div className="p-2.5 sm:p-3 bg-slate-950/70 border-b border-slate-800">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setControlModalTab('highlight')}
                  className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    controlModalTab === 'highlight'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>ब्रेकिंग हाईलाइट ({highlightedVideos.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setControlModalTab('categories')}
                  className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    controlModalTab === 'categories'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>वीडियो कैटेगरी ({videoCategories.length})</span>
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {controlModalTab === 'highlight' ? (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-2xl bg-red-950/40 border border-red-500/35 text-xs text-red-100 leading-relaxed">
                    <strong className="text-amber-300">🚨 ब्रेकिंग न्यूज़ वीडियो हाईलाइट:</strong> किसी भी बड़ी या ताज़ा खबर के वीडियो को यहाँ से हाईलाइट करें। हाईलाइट किया गया वीडियो सभी यूज़र्स को <strong>वीडियो व रील्स</strong> पेज पर सबसे ऊपर खास बैनर में दिखाई देगा।
                  </div>

                  {/* Search videos to highlight */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={highlightSearchQuery}
                      onChange={(e) => setHighlightSearchQuery(e.target.value)}
                      placeholder="वीडियो शीर्षक से खोजें..."
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 focus:border-red-500 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                  </div>

                  {activeVideos.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-slate-950/70 border border-slate-800 text-slate-400 text-xs space-y-1">
                      <Film className="w-7 h-7 mx-auto text-slate-500" />
                      <p className="font-bold text-slate-300">अभी कोई वीडियो उपलब्ध नहीं है</p>
                      <p>पहले वीडियो अपलोड करें, फिर उसे ब्रेकिंग न्यूज़ हाईलाइट में जोड़ें।</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeVideos
                        .filter((v) =>
                          !highlightSearchQuery.trim()
                            ? true
                            : `${v.title} ${v.caption || ''} ${v.category || ''}`
                                .toLowerCase()
                                .includes(highlightSearchQuery.trim().toLowerCase())
                        )
                        .map((vid) => (
                          <div
                            key={`ctrl-hl-${vid.id}`}
                            className={`p-2.5 sm:p-3 rounded-2xl border flex items-center gap-3 transition ${
                              vid.isHighlighted
                                ? 'bg-red-950/35 border-red-500/60 shadow-md'
                                : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {(!vid.thumbnailUrl || vid.thumbnailUrl.includes('photo-1541872703-74c5e44368f9')) &&
                            vid.videoUrl &&
                            !vid.videoUrl.includes('youtube.com') &&
                            !vid.videoUrl.includes('youtu.be') ? (
                              <video
                                src={vid.videoUrl.includes('#t=') ? vid.videoUrl : `${vid.videoUrl}#t=0.8`}
                                preload="metadata"
                                muted
                                playsInline
                                className="w-16 h-12 rounded-xl object-cover bg-black shrink-0 border border-slate-700 pointer-events-none"
                              />
                            ) : (
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                onError={(e) => {
                                  e.currentTarget.src =
                                    'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=400&auto=format&fit=crop';
                                }}
                                className="w-16 h-12 rounded-xl object-cover bg-black shrink-0 border border-slate-700"
                              />
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {vid.isHighlighted && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-red-600 text-white font-black whitespace-nowrap">
                                    ब्रेकिंग सक्रिय
                                  </span>
                                )}
                                <span className="text-[10px] text-amber-400 font-bold">
                                  {vid.aspectRatio || 'वीडियो'}
                                </span>
                              </div>
                              <p className="text-xs font-bold text-white line-clamp-2 leading-snug mt-0.5">
                                {vid.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleHighlight(vid)}
                              className={`px-3 py-2 rounded-xl text-[11px] font-black transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1 active:scale-95 ${
                                vid.isHighlighted
                                  ? 'bg-red-600 hover:bg-red-500 text-white shadow'
                                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              }`}
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>{vid.isHighlighted ? 'हटाएँ' : 'हाईलाइट करें'}</span>
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-500/35 text-xs text-amber-100 leading-relaxed">
                    <strong className="text-amber-300">📂 वीडियो कैटेगरी मैनेजर:</strong> नई वीडियो श्रेणी जोड़ें, चालू/बंद करें या हटाएँ। ये श्रेणियाँ तुरंत वीडियो व रील्स फ़िल्टर और अपलोड विकल्पों में दिखेंगी।
                  </div>

                  {/* Add New Video Category */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddVideoCategory();
                        }
                      }}
                      placeholder="नई श्रेणी लिखें (उदा. 🔥 वायरल क्लिप्स या 🎤 ग्राउंड रिपोर्ट)"
                      className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddVideoCategory}
                      disabled={!newCategoryName.trim()}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 active:scale-95"
                    >
                      ＋ जोड़ें
                    </button>
                  </div>

                  {categoryFeedback && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                      {categoryFeedback}
                    </div>
                  )}

                  {/* Category List */}
                  <div className="space-y-2">
                    {videoCategories.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-mono text-slate-500 w-5 text-center shrink-0">#{idx + 1}</span>
                          <span className={`w-2 h-2 rounded-full shrink-0 ${cat.isActive !== false ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                          <span className={`text-xs sm:text-sm font-bold truncate ${cat.isActive !== false ? 'text-white' : 'text-slate-500 line-through'}`}>
                            {cat.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveVideoCategory(cat.id, 'up')}
                            className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-black cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title="ऊपर ले जाएँ"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={idx === videoCategories.length - 1}
                            onClick={() => handleMoveVideoCategory(cat.id, 'down')}
                            className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-black cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title="नीचे ले जाएँ"
                          >
                            ▼
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleVideoCategory(cat.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer transition whitespace-nowrap ${
                              cat.isActive !== false
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {cat.isActive !== false ? 'सक्रिय' : 'बंद'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVideoCategory(cat.id)}
                            className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-400 border border-red-500/30 cursor-pointer transition"
                            title="श्रेणी हटाएँ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-Screen Video Analytics Modal (Part 12) */}
      {isVideoAnalyticsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border-2 border-blue-500/70 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-blue-400 font-black text-base">
                <BarChart3 className="w-5 h-5" />
                <span>लाइव वीडियो एनालिटिक्स (IST)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsVideoAnalyticsOpen(false)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                ✕ बंद करें
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                <span className="text-slate-400 font-bold">दिनांक (IST):</span>
                <span className="font-mono font-bold text-white">
                  {new Date().toLocaleDateString('hi-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block mb-1">कुल वीडियो रिपोर्ट्स</span>
                  <span className="text-xl font-black text-emerald-400 font-mono">{videos.length}</span>
                </div>
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block mb-1">बोनस वीडियो</span>
                  <span className="text-xl font-black text-amber-400 font-mono">
                    {videos.filter((v: any) => v.isBonus).length}
                  </span>
                </div>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">9:16 रील्स / शॉर्ट्स:</span>
                  <span className="font-mono font-bold text-white">{videos.filter((v: any) => v.aspectRatio === '9:16' || !v.aspectRatio).length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">16:9 लैंडस्केप वीडियो:</span>
                  <span className="font-mono font-bold text-white">{videos.filter((v: any) => v.aspectRatio === '16:9').length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">1:1 चौकोर वीडियो:</span>
                  <span className="font-mono font-bold text-white">{videos.filter((v: any) => v.aspectRatio === '1:1').length}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsVideoAnalyticsOpen(false)}
              className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl cursor-pointer"
            >
              ठीक है
            </button>
          </div>
        </div>
      )}

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-20 left-3 sm:left-auto sm:bottom-16 sm:right-5 z-40 px-3 sm:px-3.5 py-2 bg-slate-900/95 hover:bg-slate-800 text-amber-400 border border-amber-400/40 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-1.5 text-xs font-black transition-all transform hover:scale-105 cursor-pointer animate-in fade-in slide-in-from-bottom-4"
          title="शीर्ष पर वापस जाएं"
        >
          <ArrowUp className="w-4 h-4 text-amber-400" />
          <span>ऊपर जाएँ</span>
        </button>
      )}
    </div>
  );
};
