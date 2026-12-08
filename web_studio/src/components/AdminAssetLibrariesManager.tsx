import React, { useState, useEffect } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Check,
  Trash2,
  Edit2,
  Plus,
  Eye,
  Power,
  ShieldCheck,
  Search,
  Sparkles,
  MapPin,
  MessageSquare,
  Palette,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Users,
  Filter,
  FolderKanban,
  X,
} from 'lucide-react';

const INDIAN_POLITICAL_PARTIES: string[] = [
  'भारतीय जनता पार्टी (BJP)',
  'भारतीय राष्ट्रीय कांग्रेस (INC)',
  'समाजवादी पार्टी (SP)',
  'आम आदमी पार्टी (AAP)',
  'जनता दल (यूनाइटेड) (JD(U))',
  'राष्ट्रीय जनता दल (RJD)',
  'बहुजन समाज पार्टी (BSP)',
  'तृणमूल कांग्रेस (TMC)',
  'शिवसेना (Shiv Sena)',
  'राष्ट्रवादी कांग्रेस पार्टी (NCP)',
  'द्रमुक (DMK)',
  'अन्नाद्रमुक (AIADMK)',
  'बीजू जनता दल (BJD)',
  'वाईएसआर कांग्रेस (YSRCP)',
  'तेलुगु देशम पार्टी (TDP)',
  'भारत राष्ट्र समिति (BRS)',
  'शिरोमणि अकाली दल (SAD)',
  'झारखंड मुक्ति मोर्चा (JMM)',
  'लोक जनशक्ति पार्टी (LJP)',
  'निर्दलीय / अन्य',
];

const INDIAN_STATES_LIST: string[] = [
  'मध्य प्रदेश',
  'उत्तर प्रदेश',
  'बिहार',
  'झारखंड',
  'पंजाब',
  'राजस्थान',
  'महाराष्ट्र',
  'गुजरात',
  'दिल्ली',
  'हरियाणा',
  'उत्तराखंड',
  'छत्तीसगढ़',
  'पश्चिम बंगाल',
  'तमिलनाडु',
  'कर्नाटक',
  'केरल',
  'आंध्र प्रदेश',
  'तेलंगाना',
  'ओडिशा',
  'असम',
  'हिमाचल प्रदेश',
  'जम्मू और कश्मीर',
  'गोवा',
  'त्रिपुरा',
  'मणिपुर',
  'मेघालय',
  'नागालैंड',
  'अरुणाचल प्रदेश',
  'मिजोरम',
  'सिक्किम',
  'चंडीगढ़',
  'पुडुचेरी',
];

const CELEBRITY_CATEGORIES: string[] = [
  'बॉलीवुड',
  'साउथ सिनेमा',
  'क्रिकेट व खेल',
  'संगीत व गायक',
  'टीवी / ओटीटी',
  'सामाजिक व अन्य',
];

interface PersonCategoryProfile {
  id: string;
  type: 'leader_cutout' | 'celebrity_cutout';
  name: string;
  alias?: string;
  party?: string;
  state?: string;
}
import { AssetLibraryItem, DynamicPlanTier } from '../types/dynamicFrame';
import {
  fetchAssetLibraries,
  saveAssetLibraryItem,
  updateAssetLibraryItem,
  deleteAssetLibraryItem,
} from '../lib/dynamicFramesManager';
import { getAuthToken, ensureAuthToken, getAdminAuthHeadersAsync } from '../lib/apiConfig';
import {
  CUSTOM_FOOTER_SOCIAL_PLATFORMS,
  getCustomFooterSocialSvgDataUrl,
  resolveCustomFooterIconTone,
} from '../lib/customFooterSvgIcons';

interface AdminAssetLibrariesManagerProps {
  onSelectAsset?: (asset: AssetLibraryItem) => void;
}

export const AdminAssetLibrariesManager: React.FC<AdminAssetLibrariesManagerProps> = ({
  onSelectAsset,
}) => {
  const [activeTab, setActiveTab] = useState<'location_badge' | 'callout_png' | 'suvichar_background' | 'suvichar_callout' | 'custom_footer' | 'leader_cutout' | 'celebrity_cutout'>('location_badge');
  const [editingBgTagItemId, setEditingBgTagItemId] = useState<string | null>(null);
  const [items, setItems] = useState<AssetLibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Custom Footer Designer State
  const [footerBgColor, setFooterBgColor] = useState<string>('#FACC15');
  const [footerTextColor, setFooterTextColor] = useState<string>('#000000');
  const [footerHeightPct, setFooterHeightPct] = useState<number>(8);
  const [footerElements, setFooterElements] = useState({
    showWebsite: true,
    showPhone: true,
    showSocialIcons: true,
    showChannelName: false,
    customText: '',
  });
  const [footerAlignment, setFooterAlignment] = useState<'left' | 'center' | 'right'>('center');
  const [footerChannelNameAlign, setFooterChannelNameAlign] = useState<'left' | 'center' | 'right'>('left');
  const [footerWebsiteAlign, setFooterWebsiteAlign] = useState<'left' | 'center' | 'right'>('center');
  const [footerSocialIconsAlign, setFooterSocialIconsAlign] = useState<'left' | 'center' | 'right'>('right');
  const [footerPhoneAlign, setFooterPhoneAlign] = useState<'left' | 'center' | 'right'>('right');
  const [footerIconSize, setFooterIconSize] = useState<number>(20);
  const [footerIconStyle, setFooterIconStyle] = useState<'auto' | 'color' | 'white' | 'black'>('auto');
  const [footerElementSpacing, setFooterElementSpacing] = useState<number>(12);
  const [footerPaddingX, setFooterPaddingX] = useState<number>(16);
  const [footerSeparator, setFooterSeparator] = useState<string>('|');
  const [footerSeparatorStyle, setFooterSeparatorStyle] = useState<'solid' | 'dotted' | 'dashed' | 'none'>('solid');
  const [footerSeparatorThickness, setFooterSeparatorThickness] = useState<number>(2);
  const [footerSeparatorColor, setFooterSeparatorColor] = useState<string>('#CBD5E1');
  const [footerSeparatorHeight, setFooterSeparatorHeight] = useState<number>(60);
  const [footerSeparatorSpacing, setFooterSeparatorSpacing] = useState<number>(12);
  const [editingFooterId, setEditingFooterId] = useState<string | null>(null);
  const [footerAllowedPlans, setFooterAllowedPlans] = useState<DynamicPlanTier[]>(['PRO', 'VIP DESK']);

  // New Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [newParty, setNewParty] = useState('');
  const [newState, setNewState] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [partyFilter, setPartyFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [personCategories, setPersonCategories] = useState<PersonCategoryProfile[]>(() => {
    try {
      const raw = localStorage.getItem('admin_person_categories_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [catNameInput, setCatNameInput] = useState('');
  const [catAliasInput, setCatAliasInput] = useState('');
  const [catPartyInput, setCatPartyInput] = useState('');
  const [catStateInput, setCatStateInput] = useState('');
  const [connectedPersonModal, setConnectedPersonModal] = useState<{
    personName: string;
    type: 'leader_cutout' | 'celebrity_cutout';
  } | null>(null);
  const [editModalName, setEditModalName] = useState('');
  const [editModalAlias, setEditModalAlias] = useState('');
  const [editModalParty, setEditModalParty] = useState('');
  const [editModalState, setEditModalState] = useState('');
  const [isSavingPersonMeta, setIsSavingPersonMeta] = useState(false);
  const [newTargetModes, setNewTargetModes] = useState<string[]>(['bayanbazi', 'suvichar']);
  const [newBgTheme, setNewBgTheme] = useState<'dark' | 'light'>('dark');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newFileData, setNewFileData] = useState<string>('');
  const [newFileName, setNewFileName] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Rename modal/inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Preview Modal
  const [previewItem, setPreviewItem] = useState<AssetLibraryItem | null>(null);

  // Visual Text Marking Editor for Location Badges (Part 5)
  const [textMarkingItem, setTextMarkingItem] = useState<AssetLibraryItem | null>(null);
  const [markedRegion, setMarkedRegion] = useState<{ x: number; y: number; width: number; height: number }>({
    x: 25,
    y: 15,
    width: 68,
    height: 70,
  });
  const [markedTypography, setMarkedTypography] = useState<{
    fontFamily: string;
    fontSize: number;
    fontWeight: string;
    textColor: string;
    textAlign: 'left' | 'center' | 'right';
  }>({
    fontFamily: 'Noto Sans Devanagari',
    fontSize: 16,
    fontWeight: 'bold',
    textColor: '#FFFFFF',
    textAlign: 'center',
  });
  const [markedSlice, setMarkedSlice] = useState<{ leftWidthPct: number; rightWidthPct: number }>({
    leftWidthPct: 28,
    rightWidthPct: 15,
  });
  const [sampleLocationText, setSampleLocationText] = useState<string>('भोपाल');
  const [isSavingMarking, setIsSavingMarking] = useState(false);

  // Auto-Crop state for Background uploads (4:5, 1:1, 4:3)
  const [cropModalSrc, setCropModalSrc] = useState<string>('');
  const [cropAspect, setCropAspect] = useState<'4:5' | '1:1' | '4:3' | 'original'>('4:5');
  const [cropPanX, setCropPanX] = useState<number>(50);
  const [cropPanY, setCropPanY] = useState<number>(50);

  const applyBackgroundCrop = () => {
    if (!cropModalSrc) return;
    if (cropAspect === 'original') {
      setNewFileData(cropModalSrc);
      setCropModalSrc('');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const targetRatio = cropAspect === '4:5' ? 4 / 5 : cropAspect === '1:1' ? 1 : 4 / 3;
      const srcRatio = img.width / img.height;
      let sw = img.width;
      let sh = img.height;
      let sx = 0;
      let sy = 0;
      if (srcRatio > targetRatio) {
        sw = Math.round(img.height * targetRatio);
        sx = Math.round(((img.width - sw) * cropPanX) / 100);
      } else {
        sh = Math.round(img.width / targetRatio);
        sy = Math.round(((img.height - sh) * cropPanY) / 100);
      }
      const outW = cropAspect === '4:3' ? 1440 : 1080;
      const outH = cropAspect === '4:5' ? 1350 : 1080;
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        setNewFileData(canvas.toDataURL('image/jpeg', 0.92));
      } else {
        setNewFileData(cropModalSrc);
      }
      setCropModalSrc('');
    };
    img.onerror = () => {
      setNewFileData(cropModalSrc);
      setCropModalSrc('');
    };
    img.src = cropModalSrc;
  };

  const openTextMarkingEditor = (item: AssetLibraryItem) => {
    setTextMarkingItem(item);
    if (item.sliceConfig) {
      setMarkedSlice({
        leftWidthPct: Math.round((item.sliceConfig.leftWidthPct ?? 0.28) * 100),
        rightWidthPct: Math.round((item.sliceConfig.rightWidthPct ?? 0.15) * 100),
      });
    } else {
      setMarkedSlice({ leftWidthPct: 28, rightWidthPct: 15 });
    }
    if (item.textRegion) {
      setMarkedRegion({
        x: item.textRegion.x ?? 25,
        y: item.textRegion.y ?? 15,
        width: item.textRegion.width ?? 68,
        height: item.textRegion.height ?? 70,
      });
    } else {
      setMarkedRegion({ x: 25, y: 15, width: 68, height: 70 });
    }
    if (item.typographyConfig) {
      setMarkedTypography({
        fontFamily: item.typographyConfig.fontFamily || 'Noto Sans Devanagari',
        fontSize: item.typographyConfig.fontSize || 16,
        fontWeight: String(item.typographyConfig.fontWeight || 'bold'),
        textColor: item.typographyConfig.textColor || '#FFFFFF',
        textAlign: item.typographyConfig.textAlign || 'center',
      });
    } else {
      setMarkedTypography({
        fontFamily: 'Noto Sans Devanagari',
        fontSize: 16,
        fontWeight: 'bold',
        textColor: '#FFFFFF',
        textAlign: 'center',
      });
    }
  };

  const handleSaveTextRegion = async () => {
    if (!textMarkingItem) return;
    setIsSavingMarking(true);
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      if (!token) {
        try {
          const adminHeaders = await getAdminAuthHeadersAsync();
          const authHeader = adminHeaders?.Authorization || '';
          if (authHeader.startsWith('Bearer ')) {
            token = authHeader.slice(7).trim();
          }
        } catch {}
      }
      if (!token) {
        showToast('⚠️ व्यवस्थापक प्रमाणीकरण आवश्यक है। कृपया पुनः लॉगिन करें।');
        setIsSavingMarking(false);
        return;
      }
      const updates = {
        textRegion: {
          x: Math.max(0, Math.min(100, markedRegion.x)),
          y: Math.max(0, Math.min(100, markedRegion.y)),
          width: Math.max(5, Math.min(100, markedRegion.width)),
          height: Math.max(5, Math.min(100, markedRegion.height)),
        },
        typographyConfig: markedTypography,
        sliceConfig: {
          leftWidthPct: Number((markedSlice.leftWidthPct / 100).toFixed(2)),
          rightWidthPct: Number((markedSlice.rightWidthPct / 100).toFixed(2)),
          centerMinPct: Number((Math.max(0.1, (100 - markedSlice.leftWidthPct - markedSlice.rightWidthPct) / 100)).toFixed(2)),
        },
      };

      const res = await updateAssetLibraryItem(textMarkingItem.id, updates, token || undefined);
      if (res.success && res.item) {
        setItems((prev) => prev.map((it) => (it.id === textMarkingItem.id ? res.item! : it)));
        setTextMarkingItem(null);
        showToast('✅ लोकेशन टेक्स्ट क्षेत्र व टाइपोग्राफी सफलतापूर्वक सुरक्षित हुई!');
      } else {
        showToast(res.error || '❌ टेक्स्ट क्षेत्र सुरक्षित करने में समस्या आई');
      }
    } catch (err: any) {
      showToast('❌ नेटवर्क त्रुटि: ' + (err.message || 'त्रुटि'));
    } finally {
      setIsSavingMarking(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadItems = async () => {
    setIsLoading(true);
    try {
      const data = await fetchAssetLibraries(activeTab);
      setItems(data || []);
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
    setSearchQuery('');
    setCategoryFilter('all');
    setIsUploading(false);
  }, [activeTab]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('कृपया केवल इमेज फाइल (PNG/JPG) अपलोड करें।');
      return;
    }

    if (activeTab === 'location_badge' || activeTab === 'callout_png') {
      if (!file.type.includes('png')) {
        setUploadError('लोकेशन बैज और कॉलआउट के लिए ट्रांसपेरेंट PNG फाइल अनुशंसित है।');
      }
    }

    setNewFileName(file.name);
    if (!newName.trim()) {
      setNewName(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
    }
    setUploadError('');

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (activeTab === 'suvichar_background' && result) {
        setCropAspect('4:5');
        setCropPanX(50);
        setCropPanY(50);
        setCropModalSrc(result);
      } else {
        setNewFileData(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDuplicateFooter = async (item: AssetLibraryItem) => {
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      const dupItem: Partial<AssetLibraryItem> = {
        name: `${item.name} (कॉपी)`,
        type: 'custom_footer',
        category: item.category || 'custom',
        enabled: true,
        allowedPlans: ['PRO', 'VIP DESK'],
        footerConfig: item.footerConfig ? { ...item.footerConfig } : undefined,
      };
      const res = await saveAssetLibraryItem(dupItem, token || undefined);
      if (res.success && res.item) {
        setItems((prev) => [res.item!, ...prev]);
        showToast('कस्टम फ़ुटर सफलतापूर्वक डुप्लीकेट किया गया!');
      }
    } catch (err: any) {
      setUploadError(`डुप्लीकेशन विफल: ${err.message || 'त्रुटि'}`);
    }
  };

  const handleEditFooter = (item: AssetLibraryItem) => {
    setActiveTab('custom_footer');
    setIsUploading(true);
    setEditingFooterId(item.id);
    setNewName(item.name);
    if (item.footerConfig) {
      const fc = item.footerConfig;
      if (fc.footerBgColor) setFooterBgColor(fc.footerBgColor);
      if (fc.footerTextColor) setFooterTextColor(fc.footerTextColor);
      if (fc.footerHeightPct) setFooterHeightPct(fc.footerHeightPct);
      if (fc.elements) setFooterElements(fc.elements);
      if (fc.alignment) setFooterAlignment(fc.alignment);
      if (fc.channelNameAlign) setFooterChannelNameAlign(fc.channelNameAlign);
      if (fc.websiteAlign) setFooterWebsiteAlign(fc.websiteAlign);
      if (fc.socialIconsAlign) setFooterSocialIconsAlign(fc.socialIconsAlign);
      if (fc.phoneAlign) setFooterPhoneAlign(fc.phoneAlign);
      if (fc.iconSize) setFooterIconSize(fc.iconSize);
      setFooterIconStyle((fc.footerIconStyle as any) || 'auto');
      if (fc.elementSpacing) setFooterElementSpacing(fc.elementSpacing);
      if (fc.paddingX) setFooterPaddingX(fc.paddingX);
      if (fc.separator) setFooterSeparator(fc.separator);
      if (fc.separatorStyle) setFooterSeparatorStyle(fc.separatorStyle);
      if (fc.separatorThickness) setFooterSeparatorThickness(fc.separatorThickness);
      if (fc.separatorColor) setFooterSeparatorColor(fc.separatorColor);
      if (fc.separatorHeight) setFooterSeparatorHeight(fc.separatorHeight);
      if (fc.separatorSpacing) setFooterSeparatorSpacing(fc.separatorSpacing);
    }
  };

  const handleCreateAsset = async () => {
    if (!newName.trim()) {
      setUploadError('कृपया एसेट का नाम दर्ज करें।');
      return;
    }
    if (activeTab !== 'custom_footer' && !newFileData) {
      setUploadError('कृपया इमेज फाइल चुनें।');
      return;
    }

    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) {
        token = getAuthToken();
      }
      if (!token) {
        setUploadError('प्रमाणीकरण आवश्यक है: व्यवस्थापक एंडपॉइंट्स के लिए मान्य ऑथेंटिकेशन टोकन आवश्यक है। कृपया पुनः लॉगिन करें।');
        return;
      }
      const payload: Partial<AssetLibraryItem> = activeTab === 'custom_footer'
        ? {
            name: newName.trim(),
            type: 'custom_footer',
            category: 'general',
            url: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='1080' height='100'><rect width='100%' height='100%' fill='${encodeURIComponent(footerBgColor)}'/><text x='50%' y='60%' fill='${encodeURIComponent(footerTextColor)}' font-family='sans-serif' font-weight='bold' font-size='24' text-anchor='middle'>${encodeURIComponent(newName.trim())}</text></svg>`,
            enabled: true,
            footerConfig: {
              footerBgColor,
              footerTextColor,
              footerHeightPct,
              elements: footerElements,
              alignment: footerAlignment,
              channelNameAlign: footerChannelNameAlign,
              websiteAlign: footerWebsiteAlign,
              socialIconsAlign: footerSocialIconsAlign,
              phoneAlign: footerPhoneAlign,
              iconSize: footerIconSize,
              footerIconStyle,
              elementSpacing: footerElementSpacing,
              paddingX: footerPaddingX,
              separator: footerSeparator,
              separatorStyle: footerSeparatorStyle,
              separatorThickness: footerSeparatorThickness,
              separatorColor: footerSeparatorColor,
              separatorHeight: footerSeparatorHeight,
              separatorSpacing: footerSeparatorSpacing,
              allowedPlans: ['PRO', 'VIP DESK'],
            },
          }
        : {
            name: newName.trim(),
            type: activeTab,
            category: newCategory,
            description: newDesignation.trim() || undefined,
            ...((activeTab === 'leader_cutout' || activeTab === 'celebrity_cutout')
              ? {
                  ...(newDesignation.trim() ? { designation: newDesignation.trim() } : {}),
                  ...(newAlias.trim() ? { alias: newAlias.trim() } : {}),
                  ...(newParty.trim() ? { party: newParty.trim() } : {}),
                  ...(newState.trim() ? { state: newState.trim() } : {}),
                }
              : {}),
            targetModes: activeTab === 'suvichar_background' ? newTargetModes : undefined,
            ...(activeTab === 'suvichar_background' ? { theme: newBgTheme, bgTheme: newBgTheme } : {}),
            url: newFileData,
            enabled: true,
          };

      let res;
      if (editingFooterId) {
        res = await updateAssetLibraryItem(editingFooterId, payload, token || undefined);
        if (res.success && res.item) {
          setItems((prev) => prev.map((it) => (it.id === editingFooterId ? res.item! : it)));
          setIsUploading(false);
          setEditingFooterId(null);
          setNewName('');
          setNewFileData('');
          setNewFileName('');
          showToast('✅ कस्टम फ़ुटर सफलतापूर्वक अपडेट हुआ!');
          return;
        }
      } else {
        res = await saveAssetLibraryItem(payload, token || undefined);
      }

      if (res.success && res.item) {
        setItems((prev) => [res.item!, ...prev]);
        setIsUploading(false);
        setNewName('');
        setNewFileData('');
        setNewFileName('');
        showToast('✅ एसेट सफलतापूर्वक लाइब्रेरी में जोड़ा गया!');
      } else {
        setUploadError(res.error || 'एसेट अपलोड में विफल');
      }
    } catch {
      setUploadError('सर्वर से कनेक्ट करने में त्रुटि');
    }
  };

  const handleToggleEnable = async (item: AssetLibraryItem) => {
    const newStatus = !item.enabled;
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, enabled: newStatus } : it))
    );
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      await updateAssetLibraryItem(item.id, { enabled: newStatus }, token || undefined);
      showToast(newStatus ? '✅ एसेट सक्रिय किया गया' : '⚠️ एसेट निष्क्रिय किया गया');
    } catch {
      showToast('⚠️ स्थिति अपडेट करने में त्रुटि');
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editingName.trim()) return;
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, name: editingName.trim() } : it))
    );
    setEditingId(null);
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      await updateAssetLibraryItem(id, { name: editingName.trim() }, token || undefined);
      showToast('✅ नाम अपडेट किया गया!');
    } catch {
      showToast('⚠️ नाम अपडेट विफल');
    }
  };

  const handleDeleteItem = async (item: AssetLibraryItem) => {
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      const res = await deleteAssetLibraryItem(item.id, token || undefined);
      if (res.success) {
        setConfirmDeleteId(null);
        setItems((prev) => prev.filter((it) => it.id !== item.id));
        showToast('🗑️ एसेट हटा दिया गया!');
      } else {
        showToast(`❌ ${res.error || 'एसेट हटाने में विफल'}`);
      }
    } catch {
      showToast('❌ सर्वर से संपर्क करने में त्रुटि');
    }
  };

  const filteredItems = items.filter((it) => {
    if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
    if ((activeTab === 'leader_cutout' || activeTab === 'celebrity_cutout')) {
      if (partyFilter !== 'all' && (it.party || '') !== partyFilter) return false;
      if (stateFilter !== 'all' && (it.state || '') !== stateFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        it.name.toLowerCase().includes(q) ||
        Boolean(it.category && it.category.toLowerCase().includes(q)) ||
        Boolean(it.alias && it.alias.toLowerCase().includes(q)) ||
        Boolean(it.designation && it.designation.toLowerCase().includes(q)) ||
        Boolean(it.party && it.party.toLowerCase().includes(q)) ||
        Boolean(it.state && it.state.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const savePersonCategoriesToStorage = (next: PersonCategoryProfile[]) => {
    setPersonCategories(next);
    try {
      localStorage.setItem('admin_person_categories_v1', JSON.stringify(next));
    } catch {}
  };

  const openConnectedPersonEditor = (personName: string, type: 'leader_cutout' | 'celebrity_cutout') => {
    const linked = items.filter((it) => it.type === type && (it.category || it.name) === personName);
    const first = linked[0];
    const savedProfile = personCategories.find((p) => p.type === type && p.name === personName);
    setEditModalName(personName);
    setEditModalAlias(first?.alias || savedProfile?.alias || first?.designation || '');
    setEditModalParty(first?.party || savedProfile?.party || '');
    setEditModalState(first?.state || savedProfile?.state || '');
    setConnectedPersonModal({ personName, type });
  };

  const handleSaveConnectedPersonProfile = async () => {
    if (!connectedPersonModal || !editModalName.trim()) return;
    setIsSavingPersonMeta(true);
    try {
      let token = await ensureAuthToken().catch(() => '');
      if (!token) token = getAuthToken();
      if (!token) {
        const hdrs = await getAdminAuthHeadersAsync().catch(() => ({} as Record<string, string>));
        if (hdrs?.Authorization?.startsWith('Bearer ')) token = hdrs.Authorization.slice(7).trim();
      }
      const nextName = editModalName.trim();
      const linked = items.filter(
        (it) => it.type === connectedPersonModal.type && (it.category || it.name) === connectedPersonModal.personName
      );
      for (const it of linked) {
        await updateAssetLibraryItem(
          it.id,
          {
            category: nextName,
            alias: editModalAlias.trim() || undefined,
            designation: editModalAlias.trim() || it.designation || undefined,
            party: editModalParty.trim() || undefined,
            state: editModalState.trim() || undefined,
          } as any,
          token || undefined
        );
      }
      setItems((prev) =>
        prev.map((it) =>
          it.type === connectedPersonModal.type && (it.category || it.name) === connectedPersonModal.personName
            ? {
                ...it,
                category: nextName,
                alias: editModalAlias.trim() || undefined,
                designation: editModalAlias.trim() || it.designation,
                party: editModalParty.trim() || undefined,
                state: editModalState.trim() || undefined,
              }
            : it
        )
      );
      const nextCats = personCategories.filter(
        (p) => !(p.type === connectedPersonModal.type && p.name === connectedPersonModal.personName)
      );
      nextCats.unshift({
        id: `${connectedPersonModal.type}_${Date.now()}`,
        type: connectedPersonModal.type,
        name: nextName,
        alias: editModalAlias.trim() || undefined,
        party: editModalParty.trim() || undefined,
        state: editModalState.trim() || undefined,
      });
      savePersonCategoriesToStorage(nextCats);
      setConnectedPersonModal({ ...connectedPersonModal, personName: nextName });
      showToast('✅ प्रोफ़ाइल व कनेक्टेड फ़ोटो विवरण सुरक्षित हो गया!');
    } finally {
      setIsSavingPersonMeta(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3 bg-emerald-950/80 border border-emerald-500/50 rounded-xl text-xs font-bold text-emerald-200 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Library Tab Selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span>सेंट्रल एसेट लाइब्रेरीज़</span>
            </h4>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              री-यूज़ेबल ग्राफिक्स
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
            लोकेशन बैज, फुल स्टोरी कॉलआउट और सुविचार बैकग्राउंड्स को एक ही स्थान से अपलोड, सक्षम/अक्षम और प्रबंधित करें।
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsUploading(!isUploading);
            setUploadError('');
          }}
          className="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ नया {activeTab === 'location_badge' ? 'लोकेशन बैज' : activeTab === 'callout_png' ? 'कॉलआउट PNG' : activeTab === 'suvichar_callout' ? 'सुविचार कॉलआउट' : activeTab === 'custom_footer' ? 'कस्टम फ़ुटर' : activeTab === 'leader_cutout' ? 'लीडर PNG' : activeTab === 'celebrity_cutout' ? 'सेलिब्रिटी PNG' : 'बैकग्राउंड'} जोड़ें</span>
        </button>
      </div>

      {/* 7 Tabs (2 Clean Rows on Desktop with Full Readable Labels) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('location_badge')}
          className={`px-3 py-2.5 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-2 ${
            activeTab === 'location_badge'
              ? 'bg-rose-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>1. लोकेशन लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'location_badge').length || (activeTab === 'location_badge' ? items.length : 4)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('callout_png')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'callout_png'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <MessageSquare className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            <span>2. कॉलआउट लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'callout_png').length || (activeTab === 'callout_png' ? items.length : 3)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('suvichar_background')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'suvichar_background'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Palette className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>3. बैकग्राउंड लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'suvichar_background').length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('custom_footer')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'custom_footer'
              ? 'bg-amber-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Palette className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>4. फुटर लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'custom_footer').length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('leader_cutout')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'leader_cutout'
              ? 'bg-sky-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>5. लीडर लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'leader_cutout').length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('celebrity_cutout')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'celebrity_cutout'
              ? 'bg-pink-600 text-white shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-pink-300 shrink-0" />
            <span>6. सेलिब्रिटी लाइब्रेरी</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 shrink-0">
            {items.filter((it) => it.type === 'celebrity_cutout').length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('suvichar_callout')}
          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-between gap-1.5 ${
            activeTab === 'suvichar_callout'
              ? 'bg-amber-500 text-slate-950 shadow-md'
              : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">7. सुविचार कॉलआउट</span>
          </span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/40 text-white shrink-0">
            {items.filter((it) => it.type === 'suvichar_callout').length}
          </span>
        </button>
      </div>

      {/* Upload Drawer / Card */}
      {isUploading && (
        <div className="p-4 bg-slate-950/80 border border-amber-500/40 rounded-xl space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h5 className="font-bold text-xs text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Upload className="w-4 h-4" />
              <span>{activeTab === 'custom_footer' ? 'नया कस्टम फ़ुटर डिज़ाइन करें' : `नया ${activeTab === 'location_badge' ? 'लोकेशन बैज' : activeTab === 'callout_png' ? 'कॉलआउट' : 'बैकग्राउंड'} अपलोड करें`}</span>
            </h5>
            <button
              type="button"
              onClick={() => setIsUploading(false)}
              className="text-slate-400 hover:text-white text-xs"
            >
              रद्द करें ✕
            </button>
          </div>

          {activeTab === 'custom_footer' ? (
            /* Custom Footer Designer Form (No Photo Upload as per Phase 17) */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">फ़ुटर का नाम *</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="उदा. क्लासिक गोल्ड ब्रांड फ़ुटर"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">अलाइनमेंट (Alignment)</label>
                  <div className="flex gap-2">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => setFooterAlignment(align)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold capitalize transition ${
                          footerAlignment === align
                            ? 'bg-amber-500 text-slate-950 shadow'
                            : 'bg-slate-900 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {align === 'left' ? 'बायें (Left)' : align === 'center' ? 'मध्य (Center)' : 'दायें (Right)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">बैकग्राउंड रंग (BG Color)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={footerBgColor}
                      onChange={(e) => setFooterBgColor(e.target.value)}
                      className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={footerBgColor}
                      onChange={(e) => setFooterBgColor(e.target.value)}
                      className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div className="flex gap-1 mt-1.5">
                    {['#FACC15', '#DC2626', '#000000', '#1E293B', '#FFFFFF', '#16A34A', '#2563EB'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFooterBgColor(c)}
                        className="w-4 h-4 rounded-full border border-slate-600 shrink-0"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">टेक्स्ट रंग (Text Color)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={footerTextColor}
                      onChange={(e) => setFooterTextColor(e.target.value)}
                      className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={footerTextColor}
                      onChange={(e) => setFooterTextColor(e.target.value)}
                      className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div className="flex gap-1 mt-1.5">
                    {['#000000', '#FFFFFF', '#FACC15', '#EF4444', '#38BDF8'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFooterTextColor(c)}
                        className="w-4 h-4 rounded-full border border-slate-600 shrink-0"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1 font-bold">
                    <span className="text-slate-300">फ़ुटर ऊंचाई (% Height):</span>
                    <span className="text-amber-400">{footerHeightPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="14"
                    step="0.5"
                    value={footerHeightPct}
                    onChange={(e) => setFooterHeightPct(Number(e.target.value))}
                    className="w-full accent-amber-500 mt-2"
                  />
                  <div className="mt-2.5">
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">
                      आइकन रंग मोड (SVG Icon Theme):
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {([
                        { id: 'auto', label: 'ऑटो' },
                        { id: 'color', label: 'कलर' },
                        { id: 'white', label: 'सफ़ेद' },
                        { id: 'black', label: 'काला' },
                      ] as const).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setFooterIconStyle(t.id)}
                          className={`py-1 px-1.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                            footerIconStyle === t.id
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Elements Toggles */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1.5">शामिल किए जाने वाले एलीमेंट्स:</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-800 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={footerElements.showChannelName}
                      onChange={(e) => setFooterElements({ ...footerElements, showChannelName: e.target.checked })}
                      className="rounded accent-amber-500"
                    />
                    <span className="text-xs text-slate-200">चैनल का नाम (Name)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-800 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={footerElements.showWebsite}
                      onChange={(e) => setFooterElements({ ...footerElements, showWebsite: e.target.checked })}
                      className="rounded accent-amber-500"
                    />
                    <span className="text-xs text-slate-200">वेबसाइट URL</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-800 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={footerElements.showPhone}
                      onChange={(e) => setFooterElements({ ...footerElements, showPhone: e.target.checked })}
                      className="rounded accent-amber-500"
                    />
                    <span className="text-xs text-slate-200">फ़ोन / व्हाट्सएप नंबर</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 bg-slate-900/60 border border-slate-800 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={footerElements.showSocialIcons}
                      onChange={(e) => setFooterElements({ ...footerElements, showSocialIcons: e.target.checked })}
                      className="rounded accent-amber-500"
                    />
                    <span className="text-xs text-slate-200">सोशल मीडिया आइकन्स</span>
                  </label>
                </div>
              </div>

              {/* Independent Alignments (Left / Center / Right for each element) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">चैनल नाम स्थिति:</label>
                  <select
                    value={footerChannelNameAlign}
                    onChange={(e: any) => setFooterChannelNameAlign(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option value="left">बाईं ओर (Left)</option>
                    <option value="center">मध्य (Center)</option>
                    <option value="right">दाईं ओर (Right)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">वेबसाइट URL स्थिति:</label>
                  <select
                    value={footerWebsiteAlign}
                    onChange={(e: any) => setFooterWebsiteAlign(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option value="center">मध्य (Center)</option>
                    <option value="left">बाईं ओर (Left)</option>
                    <option value="right">दाईं ओर (Right)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">सोशल आइकन्स स्थिति:</label>
                  <select
                    value={footerSocialIconsAlign}
                    onChange={(e: any) => setFooterSocialIconsAlign(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option value="left">बाईं ओर (Left)</option>
                    <option value="center">मध्य (Center)</option>
                    <option value="right">दाईं ओर (Right)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">फ़ोन / व्हाट्सएप स्थिति:</label>
                  <select
                    value={footerPhoneAlign}
                    onChange={(e: any) => setFooterPhoneAlign(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    <option value="right">दाईं ओर (Right)</option>
                    <option value="center">मध्य (Center)</option>
                    <option value="left">बाईं ओर (Left)</option>
                  </select>
                </div>
              </div>

              {/* Size, Spacing & Padding Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-2.5 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                  <div className="flex justify-between text-[11px] font-bold mb-1">
                    <span className="text-slate-300">आइकन साइज़:</span>
                    <span className="text-amber-400">{footerIconSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="14"
                    max="36"
                    value={footerIconSize}
                    onChange={(e) => setFooterIconSize(Number(e.target.value))}
                    className="w-full accent-amber-500 mt-1"
                  />
                </div>
                <div className="p-2.5 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                  <div className="flex justify-between text-[11px] font-bold mb-1">
                    <span className="text-slate-300">एलीमेंट स्पेसिंग:</span>
                    <span className="text-amber-400">{footerElementSpacing}px</span>
                  </div>
                  <input
                    type="range"
                    min="4"
                    max="32"
                    value={footerElementSpacing}
                    onChange={(e) => setFooterElementSpacing(Number(e.target.value))}
                    className="w-full accent-amber-500 mt-1"
                  />
                </div>
                <div className="p-2.5 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                  <div className="flex justify-between text-[11px] font-bold mb-1">
                    <span className="text-slate-300">साइड पैडिंग:</span>
                    <span className="text-amber-400">{footerPaddingX}px</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="48"
                    value={footerPaddingX}
                    onChange={(e) => setFooterPaddingX(Number(e.target.value))}
                    className="w-full accent-amber-500 mt-1"
                  />
                </div>
              </div>

              {/* Separator and Partition Line Controls (Part 13) */}
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
                <h5 className="text-[11px] font-bold text-amber-400">विभाजक / पार्टीशन लाइन सेटिंग्स (Separator & Partition):</h5>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">सेपरेटर प्रकार:</label>
                    <select
                      value={footerSeparator}
                      onChange={(e) => setFooterSeparator(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                    >
                      <option value="|">| (पाइप / Pipe)</option>
                      <option value="•">• (बुलेट / Bullet)</option>
                      <option value="—">— (डैश / Dash)</option>
                      <option value="/">/ (स्लैश / Slash)</option>
                      <option value="line">लाइन (Partition Line)</option>
                      <option value="none">कोई नहीं (None)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">लाइन स्टाइल:</label>
                    <select
                      value={footerSeparatorStyle}
                      onChange={(e: any) => setFooterSeparatorStyle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                    >
                      <option value="solid">सॉलिड (Solid)</option>
                      <option value="dotted">डॉटेड (Dotted)</option>
                      <option value="dashed">डैशड (Dashed)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">सेपरेटर रंग:</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={footerSeparatorColor}
                        onChange={(e) => setFooterSeparatorColor(e.target.value)}
                        className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={footerSeparatorColor}
                        onChange={(e) => setFooterSeparatorColor(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">मोटाई (Thickness): {footerSeparatorThickness}px</label>
                    <input
                      type="range"
                      min="1"
                      max="6"
                      value={footerSeparatorThickness}
                      onChange={(e) => setFooterSeparatorThickness(Number(e.target.value))}
                      className="w-full accent-amber-500 mt-1"
                    />
                  </div>
                </div>
              </div>
              {/* Plan Permissions */}
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">अनुमत पैकेज प्लांस:</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {(['BASIC', 'ADVANCED', 'PRO', 'VIP DESK'] as DynamicPlanTier[]).map((tier) => {
                    const isChecked = footerAllowedPlans.includes(tier);
                    return (
                      <label key={tier} className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer bg-slate-900/80 px-2 py-1 rounded border border-slate-700">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFooterAllowedPlans([...footerAllowedPlans, tier]);
                            } else {
                              setFooterAllowedPlans(footerAllowedPlans.filter((p) => p !== tier));
                            }
                          }}
                          className="accent-amber-500 rounded"
                        />
                        <span>{tier}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Live Preview Bar (Reflecting Left / Center / Right Independent Element Placements) */}
              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-bold text-slate-300 block">लाइव पूर्वावलोकन (Live Preview):</label>
                {(() => {
                  const leftEls: React.ReactNode[] = [];
                  const centerEls: React.ReactNode[] = [];
                  const rightEls: React.ReactNode[] = [];

                  if (footerElements.showChannelName) {
                    const el = <span key="ch" className="shrink-0 font-black">AI NEWS MAKER</span>;
                    if (footerChannelNameAlign === 'left') leftEls.push(el);
                    else if (footerChannelNameAlign === 'right') rightEls.push(el);
                    else centerEls.push(el);
                  }

                  const previewIconTone = resolveCustomFooterIconTone(footerBgColor, footerIconStyle);
                  if (footerElements.showSocialIcons) {
                    const el = (
                      <div key="soc" className="flex items-center gap-1.5 shrink-0">
                        {(['facebook', 'instagram', 'x', 'youtube', 'linkedin'] as const).map((plat) => (
                          <img
                            key={plat}
                            src={getCustomFooterSocialSvgDataUrl(plat, previewIconTone, footerBgColor)}
                            alt={plat}
                            className="w-4 h-4 object-contain shrink-0"
                          />
                        ))}
                      </div>
                    );
                    if (footerSocialIconsAlign === 'left') leftEls.push(el);
                    else if (footerSocialIconsAlign === 'right') rightEls.push(el);
                    else centerEls.push(el);
                  }

                  if (footerElements.showWebsite) {
                    const el = (
                      <span key="web" className="inline-flex items-center gap-1 shrink-0 font-bold font-mono">
                        <img
                          src={getCustomFooterSocialSvgDataUrl('website', previewIconTone, footerBgColor)}
                          alt="website"
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                        <span>ainewsmaker.online</span>
                      </span>
                    );
                    if (footerWebsiteAlign === 'left') leftEls.push(el);
                    else if (footerWebsiteAlign === 'right') rightEls.push(el);
                    else centerEls.push(el);
                  }

                  if (footerElements.showPhone) {
                    const el = (
                      <span key="phone" className="inline-flex items-center gap-1 shrink-0 font-bold font-mono">
                        <img
                          src={getCustomFooterSocialSvgDataUrl('whatsapp', previewIconTone, footerBgColor)}
                          alt="whatsapp"
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                        <span>+91 99075-30001</span>
                      </span>
                    );
                    if (footerPhoneAlign === 'left') leftEls.push(el);
                    else if (footerPhoneAlign === 'right') rightEls.push(el);
                    else centerEls.push(el);
                  }

                  return (
                    <div
                      className="w-full rounded-xl p-3 flex items-center justify-between text-xs font-bold shadow-inner overflow-hidden transition-all"
                      style={{
                        backgroundColor: footerBgColor,
                        color: footerTextColor,
                        paddingLeft: `${footerPaddingX}px`,
                        paddingRight: `${footerPaddingX}px`,
                      }}
                    >
                      <div className="flex items-center min-w-0" style={{ gap: `${footerElementSpacing}px` }}>
                        {leftEls}
                      </div>
                      <div className="flex items-center min-w-0 justify-center" style={{ gap: `${footerElementSpacing}px` }}>
                        {centerEls}
                      </div>
                      <div className="flex items-center min-w-0 justify-end" style={{ gap: `${footerElementSpacing}px` }}>
                        {rightEls}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* Image Upload for Badges, Callouts, Backgrounds */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">एसेट का नाम *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="उदा. क्लासिक रेड लोकेशन स्ट्रिप"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>

              {(activeTab === 'leader_cutout' || activeTab === 'celebrity_cutout') && (
                <div className="space-y-2 sm:col-span-2 p-3 rounded-xl bg-slate-900/70 border border-sky-500/30">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-sky-300 block mb-1">
                        {activeTab === 'leader_cutout' ? 'नेता का नाम / कैटेगरी * (उदा. शिवराज सिंह चौहान)' : 'सेलिब्रिटी का नाम / कैटेगरी * (उदा. सलमान खान)'}
                      </label>
                      <input
                        type="text"
                        value={newCategory === 'general' ? '' : newCategory}
                        onChange={(e) => setNewCategory(e.target.value || 'general')}
                        placeholder={activeTab === 'leader_cutout' ? 'उदा. शिवराज सिंह चौहान' : 'उदा. सलमान खान'}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-amber-300 block mb-1">
                        {activeTab === 'leader_cutout' ? 'उपनाम / पद (Alias / Designation — वैकल्पिक)' : 'उपनाम / पहचान (Alias — वैकल्पिक)'}
                      </label>
                      <input
                        type="text"
                        value={newAlias}
                        onChange={(e) => {
                          setNewAlias(e.target.value);
                          setNewDesignation(e.target.value);
                        }}
                        placeholder={activeTab === 'leader_cutout' ? 'उदा. मामाजी / केंद्रीय कृषि मंत्री' : 'उदा. भाईजान / बॉलीवुड अभिनेता'}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-emerald-300 block mb-1">
                        {activeTab === 'leader_cutout' ? 'राजनीतिक पार्टी (वैकल्पिक):' : 'श्रेणी / फ़ील्ड (वैकल्पिक):'}
                      </label>
                      <select
                        value={newParty}
                        onChange={(e) => setNewParty(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="">{activeTab === 'leader_cutout' ? '-- पार्टी चुनें (वैकल्पिक) --' : '-- श्रेणी चुनें (वैकल्पिक) --'}</option>
                        {(activeTab === 'leader_cutout' ? INDIAN_POLITICAL_PARTIES : CELEBRITY_CATEGORIES).map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-purple-300 block mb-1">
                        राज्य / प्रदेश (वैकल्पिक):
                      </label>
                      <select
                        value={newState}
                        onChange={(e) => setNewState(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="">-- राज्य चुनें (वैकल्पिक) --</option>
                        {INDIAN_STATES_LIST.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {Array.from(new Set([
                    ...personCategories.filter((p) => p.type === activeTab).map((p) => p.name),
                    ...items.filter((it) => it.type === activeTab && it.category && it.category !== 'general').map((it) => it.category!),
                  ])).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-400 font-bold">मौजूदा नाम चुनें:</span>
                      {Array.from(new Set([
                        ...personCategories.filter((p) => p.type === activeTab).map((p) => p.name),
                        ...items.filter((it) => it.type === activeTab && it.category && it.category !== 'general').map((it) => it.category!),
                      ])).map((person) => (
                        <button
                          key={person}
                          type="button"
                          onClick={() => {
                            setNewCategory(person);
                            const saved = personCategories.find((p) => p.type === activeTab && p.name === person);
                            const existing = items.find((it) => it.type === activeTab && it.category === person);
                            if (saved?.alias || existing?.alias || existing?.designation) {
                              const a = saved?.alias || existing?.alias || existing?.designation || '';
                              setNewAlias(a);
                              setNewDesignation(a);
                            }
                            if (saved?.party || existing?.party) setNewParty(saved?.party || existing?.party || '');
                            if (saved?.state || existing?.state) setNewState(saved?.state || existing?.state || '');
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                            newCategory === person ? 'bg-sky-500 text-slate-950 border-sky-400' : 'bg-slate-950 text-slate-300 border-slate-700'
                          }`}
                        >
                          {person}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'suvichar_background' && (
                <div className="space-y-2 sm:col-span-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">श्रेणी (Category)</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                    >
                      <option value="morning">प्रातः वंदना (Morning)</option>
                      <option value="spiritual">आध्यात्मिक (Spiritual)</option>
                      <option value="motivation">प्रेरणादायक (Motivation)</option>
                      <option value="music">म्यूज़िक (Music)</option>
                      <option value="bayanbazi">बयानबाज़ी (Statement)</option>
                      <option value="general">सामान्य / एडिटोरियल (General)</option>
                    </select>
                  </div>
                  <div className="p-2.5 bg-slate-900/80 border border-amber-500/30 rounded-xl space-y-1.5">
                    <span className="text-[11px] font-bold text-amber-300 block">
                      बैकग्राउंड रंग प्रकार (ऑटो टेक्स्ट कॉन्ट्रास्ट नियम):
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewBgTheme('dark')}
                        className={`py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition ${
                          newBgTheme === 'dark'
                            ? 'bg-slate-800 border-amber-400 text-white ring-1 ring-amber-400'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                        }`}
                      >
                        🌙 डार्क BG (White टेक्स्ट + Yellow हाइलाइट)
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewBgTheme('light')}
                        className={`py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition ${
                          newBgTheme === 'light'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 ring-1 ring-amber-400'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                        }`}
                      >
                        ☀️ लाइट BG (Black टेक्स्ट + Red हाइलाइट)
                      </button>
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-900/80 border border-emerald-500/30 rounded-xl space-y-1.5">
                    <span className="text-[11px] font-bold text-emerald-300 block">
                      यह बैकग्राउंड किन फ्रेम्स / मोड्स पर काम करेगा (Multi Tick-Mark):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'suvichar', label: 'सुविचार' },
                        { id: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग' },
                        { id: 'special_breaking', label: 'स्पेशल ब्रेकिंग' },
                        { id: 'package_frame', label: 'पैकेज फ्रेम' },
                        { id: 'bayanbazi', label: 'बयानबाजी' },
                        { id: 'news', label: 'रेगुलर न्यूज़' },
                        { id: 'health', label: 'हेल्थ' },
                        { id: 'bollywood', label: 'एंटरटेनमेंट' },
                      ].map((mode) => {
                        const checked = newTargetModes.includes(mode.id);
                        return (
                          <label
                            key={mode.id}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                              checked
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                : 'bg-slate-950 border-slate-700 text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setNewTargetModes((prev) => Array.from(new Set([...prev, mode.id])));
                                } else {
                                  setNewTargetModes((prev) => prev.filter((m) => m !== mode.id));
                                }
                              }}
                              className="w-3.5 h-3.5 accent-emerald-500"
                            />
                            <span>{mode.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="sm:col-span-2">
                <div className="border-2 border-dashed border-slate-700 hover:border-amber-500/60 rounded-xl p-4 text-center cursor-pointer relative bg-slate-900/40">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs font-bold text-white block">
                    {newFileName ? `चयनित: ${newFileName}` : 'PNG / JPG इमेज चुनें या ड्रैग करें'}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    {activeTab === 'location_badge' || activeTab === 'callout_png'
                      ? 'पारदर्शी (Transparent) PNG सर्वोत्तम परिणाम देती है'
                      : 'उच्च गुणवत्ता HD इमेज (1080x1350 या 1080x1920)'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab !== 'custom_footer' && newFileData && (
            <div className="flex items-center gap-3 p-2 bg-slate-900 rounded-lg">
              <div className="w-16 h-16 rounded bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center p-1">
                <img src={newFileData} alt="Preview" className="w-full h-full object-contain" />
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                <Check className="w-4 h-4" /> इमेज तैयार है
              </div>
            </div>
          )}

          {uploadError && (
            <div className="p-2.5 bg-red-950/60 border border-red-500/40 rounded-lg text-xs text-red-300">
              {uploadError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsUploading(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="button"
              onClick={handleCreateAsset}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer shadow"
            >
              लाइब्रेरी में जोड़ें
            </button>
          </div>
        </div>
      )}

      {/* Leader & Celebrity Inline Category Manager + Filter Bar */}
      {(activeTab === 'leader_cutout' || activeTab === 'celebrity_cutout') && (
        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-black text-white">
                {activeTab === 'leader_cutout'
                  ? 'नेता कैटेगरी व डेटाबेस मैनेजर (नाम • उपनाम • पार्टी • राज्य)'
                  : 'सेलिब्रिटी कैटेगरी मैनेजर (नाम • उपनाम • श्रेणी • राज्य)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCategoryManager((v) => !v)}
              className="px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-black cursor-pointer"
            >
              {showCategoryManager ? 'कैटेगरी मैनेजर बंद करें' : '+ नई कैटेगरी / प्रोफ़ाइल जोड़ें'}
            </button>
          </div>

          {showCategoryManager && (
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input
                  type="text"
                  value={catNameInput}
                  onChange={(e) => setCatNameInput(e.target.value)}
                  placeholder={activeTab === 'leader_cutout' ? 'नेता का नाम *' : 'सेलिब्रिटी का नाम *'}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
                <input
                  type="text"
                  value={catAliasInput}
                  onChange={(e) => setCatAliasInput(e.target.value)}
                  placeholder="उपनाम (Alias — वैकल्पिक)"
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
                <select
                  value={catPartyInput}
                  onChange={(e) => setCatPartyInput(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="">{activeTab === 'leader_cutout' ? 'पार्टी (वैकल्पिक)' : 'श्रेणी (वैकल्पिक)'}</option>
                  {(activeTab === 'leader_cutout' ? INDIAN_POLITICAL_PARTIES : CELEBRITY_CATEGORIES).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select
                  value={catStateInput}
                  onChange={(e) => setCatStateInput(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="">राज्य (वैकल्पिक)</option>
                  {INDIAN_STATES_LIST.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!catNameInput.trim()) return;
                    const profile: PersonCategoryProfile = {
                      id: `${activeTab}_${Date.now()}`,
                      type: activeTab,
                      name: catNameInput.trim(),
                      alias: catAliasInput.trim() || undefined,
                      party: catPartyInput || undefined,
                      state: catStateInput || undefined,
                    };
                    savePersonCategoriesToStorage([profile, ...personCategories]);
                    setNewCategory(profile.name);
                    setNewAlias(profile.alias || '');
                    setNewDesignation(profile.alias || '');
                    setNewParty(profile.party || '');
                    setNewState(profile.state || '');
                    setCatNameInput('');
                    setCatAliasInput('');
                    setCatPartyInput('');
                    setCatStateInput('');
                    showToast(`✅ "${profile.name}" कैटेगरी जोड़ी गई!`);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                >
                  कैटेगरी सेव करें
                </button>
              </div>
            </div>
          )}

          {/* Party / State / Person Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={partyFilter}
              onChange={(e) => setPartyFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200"
            >
              <option value="all">{activeTab === 'leader_cutout' ? '🏛️ सभी पार्टियाँ' : '🎬 सभी श्रेणियाँ'}</option>
              {(activeTab === 'leader_cutout' ? INDIAN_POLITICAL_PARTIES : CELEBRITY_CATEGORIES).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200"
            >
              <option value="all">📍 सभी राज्य</option>
              {INDIAN_STATES_LIST.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            {Array.from(new Set([
              ...personCategories.filter((p) => p.type === activeTab).map((p) => p.name),
              ...items.filter((it) => it.type === activeTab && it.category && it.category !== 'general').map((it) => it.category!),
            ])).map((personName) => (
              <button
                key={personName}
                type="button"
                onClick={() => openConnectedPersonEditor(personName, activeTab)}
                className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[10.5px] font-bold cursor-pointer flex items-center gap-1"
                title="कनेक्टेड फ़ोटो व प्रोफ़ाइल देखें"
              >
                <Users className="w-3 h-3" />
                <span>{personName}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <span className="text-xs font-bold text-slate-400 whitespace-nowrap">कुल एसेट्स ({filteredItems.length})</span>
          {activeTab === 'suvichar_background' && (
            <div className="flex items-center gap-1 flex-wrap">
              {['all', 'morning', 'spiritual', 'motivation', 'music', 'bayanbazi', 'general'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategoryFilter(c)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                    categoryFilter === c
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {c === 'all' ? 'सभी' : c === 'morning' ? 'प्रातः' : c === 'spiritual' ? 'आध्यात्मिक' : c === 'motivation' ? 'प्रेरणा' : c === 'music' ? 'म्यूज़िक' : c === 'bayanbazi' ? 'बयानबाजी' : 'सामान्य'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="नाम या श्रेणी खोजें..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Asset Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
        {filteredItems.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <div
              key={item.id}
              className={`bg-slate-950/80 border rounded-xl p-3 flex flex-col justify-between gap-2.5 transition-all group ${
                item.enabled ? 'border-slate-800 hover:border-amber-500/50' : 'border-slate-800/40 opacity-60'
              }`}
            >
              <div>
                {/* Visual Preview Box */}
                <div
                  onClick={() => setPreviewItem(item)}
                  className="w-full h-24 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden flex items-center justify-center p-2 relative cursor-pointer group-hover:border-amber-500/40 transition"
                  title="बड़ा प्रीव्यू देखें"
                >
                  {item.type === 'custom_footer' ? (() => {
                    const cardBg = item.footerConfig?.footerBgColor || '#FACC15';
                    const cardIconTone = resolveCustomFooterIconTone(cardBg, item.footerConfig?.footerIconStyle);
                    return (
                      <div
                        className="w-full h-14 rounded-lg px-3 py-2 flex flex-col justify-center text-[10px] font-bold shadow-md border border-black/15 overflow-hidden relative"
                        style={{
                          backgroundColor: cardBg,
                          color: item.footerConfig?.footerTextColor || '#000000',
                        }}
                      >
                        <div className="flex items-center justify-between w-full truncate gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.footerConfig?.elements?.showSocialIcons !== false && (
                              <div className="flex items-center gap-1 shrink-0">
                                {(['facebook', 'instagram', 'x', 'youtube', 'linkedin'] as const).map((plat) => (
                                  <img
                                    key={plat}
                                    src={getCustomFooterSocialSvgDataUrl(plat, cardIconTone, cardBg)}
                                    alt={plat}
                                    className="w-3.5 h-3.5 object-contain shrink-0"
                                  />
                                ))}
                              </div>
                            )}
                            <span className="truncate font-black text-[11px]">
                              {item.footerConfig?.elements?.showChannelName !== false ? 'AI NEWS' : '@ainewsmaker'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[9px] shrink-0 font-medium">
                            {item.footerConfig?.elements?.showWebsite !== false && (
                              <span className="hidden sm:inline-flex items-center gap-1 opacity-95">
                                <img
                                  src={getCustomFooterSocialSvgDataUrl('website', cardIconTone, cardBg)}
                                  alt="website"
                                  className="w-3 h-3 object-contain shrink-0"
                                />
                                <span>ainewsmaker.online</span>
                              </span>
                            )}
                            {item.footerConfig?.elements?.showPhone !== false && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/15 font-mono text-[9px] font-bold">
                                <img
                                  src={getCustomFooterSocialSvgDataUrl('whatsapp', cardIconTone, cardBg)}
                                  alt="whatsapp"
                                  className="w-3 h-3 object-contain shrink-0"
                                />
                                <span>+91 99075-30001</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })() : item.url ? (
                    <img
                      src={item.url}
                      alt={item.name}
                      className={`w-full h-full ${activeTab === 'suvichar_background' ? 'object-cover' : 'object-contain'}`}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-700" />
                  )}
                  <span className="absolute top-1 right-1 p-1 rounded bg-slate-950/80 text-slate-300 opacity-0 group-hover:opacity-100 transition">
                    <Eye className="w-3 h-3" />
                  </span>
                </div>

                {/* Name / Rename Input */}
                <div className="mt-2">
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="w-full bg-slate-900 border border-amber-500 rounded px-1.5 py-0.5 text-[11px] text-white font-bold"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(item.id)}
                        className="p-1 bg-amber-500 text-slate-950 rounded cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1">
                      <h5 className="text-[11px] font-bold text-white truncate" title={item.name}>
                        {item.name}
                      </h5>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingName(item.name);
                        }}
                        className="text-slate-500 hover:text-slate-300 p-0.5 cursor-pointer shrink-0"
                        title="नाम बदलें"
                      >
                        <Edit2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                  {item.category && (
                    <span className="text-[9px] font-bold text-slate-400 capitalize block mt-0.5 truncate">
                      • {item.category}{item.alias ? ` (${item.alias})` : ''}
                    </span>
                  )}
                  {(item.party || item.state) && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.party && (
                        <span className="px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/30 text-[8.5px] font-bold text-sky-300 truncate max-w-full">
                          {item.party}
                        </span>
                      )}
                      {item.state && (
                        <span className="px-1.5 py-0.2 rounded bg-purple-500/15 border border-purple-500/30 text-[8.5px] font-bold text-purple-300 truncate">
                          {item.state}
                        </span>
                      )}
                    </div>
                  )}
                  {(item.type === 'leader_cutout' || item.type === 'celebrity_cutout') && (
                    <button
                      type="button"
                      onClick={() => openConnectedPersonEditor(item.category || item.name, item.type as any)}
                      className="mt-1.5 w-full py-1 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[9.5px] font-black cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Users className="w-3 h-3" />
                      <span>कनेक्टेड फ़ोटो / एडिट</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons with balanced sizing */}
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                {item.type === 'custom_footer' ? (
                  <>
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleEnable(item)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          item.enabled
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                        title={item.enabled ? 'सक्रिय है' : 'निष्क्रिय है'}
                      >
                        <Power className="w-3 h-3" />
                        <span>{item.enabled ? 'सक्रिय' : 'बंद'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded transition cursor-pointer"
                        title="हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditFooter(item)}
                        className="flex-1 py-1 px-2 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center justify-center gap-1 border border-amber-500/40"
                        title="फ़ुटर सेटिंग्स एडिट करें"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>एडिट</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateFooter(item)}
                        className="flex-1 py-1 px-2 bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center justify-center gap-1 border border-indigo-500/40"
                        title="फ़ुटर कॉपी करें"
                      >
                        <Copy className="w-3 h-3" />
                        <span>कॉपी</span>
                      </button>
                      {onSelectAsset && (
                        <button
                          type="button"
                          onClick={() => onSelectAsset(item)}
                          className="py-1 px-2.5 bg-amber-500 text-slate-950 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          title="चुनें"
                        >
                          चुनें
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleToggleEnable(item)}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-1 ${
                        item.enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                      title={item.enabled ? 'सक्रिय है' : 'निष्क्रिय है'}
                    >
                      <Power className="w-2.5 h-2.5" />
                      <span>{item.enabled ? 'सक्रिय' : 'बंद'}</span>
                    </button>

                    <div className="flex items-center gap-1 flex-wrap">
                      {item.type === 'suvichar_background' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              const currentTheme = (item as any).bgTheme || item.theme || 'dark';
                              const nextTheme: 'light' | 'dark' = currentTheme === 'light' ? 'dark' : 'light';
                              setItems((prev) =>
                                prev.map((it) => (it.id === item.id ? { ...it, theme: nextTheme, bgTheme: nextTheme } : it))
                              );
                              let token = await ensureAuthToken().catch(() => '');
                              if (!token) token = getAuthToken();
                              await updateAssetLibraryItem(
                                item.id,
                                { theme: nextTheme, bgTheme: nextTheme } as any,
                                token || undefined
                              ).catch(() => {});
                              showToast(nextTheme === 'light' ? '☀️ लाइट BG के रूप में सेव किया गया' : '🌙 डार्क BG के रूप में सेव किया गया');
                            }}
                            className={`px-2 py-0.5 rounded text-[9px] font-bold transition cursor-pointer ${
                              ((item as any).bgTheme || item.theme) === 'light'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-200 border border-slate-600'
                            }`}
                            title="लाइट / डार्क बैकग्राउंड टैग बदलें"
                          >
                            {((item as any).bgTheme || item.theme) === 'light' ? '☀️ लाइट' : '🌙 डार्क'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingBgTagItemId(editingBgTagItemId === item.id ? null : item.id)}
                            className="px-2 py-0.5 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 rounded text-[9px] font-bold transition cursor-pointer"
                            title="कैटेगरी मार्किंग (Tick-Mark)"
                          >
                            ✓ श्रेणी टैग
                          </button>
                        </>
                      )}
                      {item.type === 'location_badge' && (
                        <button
                          type="button"
                          onClick={() => openTextMarkingEditor(item)}
                          className="px-2 py-0.5 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-1"
                          title="विजुअल टेक्स्ट क्षेत्र मार्क करें"
                        >
                          <MapPin className="w-2.5 h-2.5" />
                          <span>टेक्स्ट मार्क</span>
                        </button>
                      )}
                      {onSelectAsset && (
                        <button
                          type="button"
                          onClick={() => onSelectAsset(item)}
                          className="p-1 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 rounded text-[9px] font-bold transition cursor-pointer"
                          title="चुनें"
                        >
                          चुनें
                        </button>
                      )}
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="px-1.5 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[9px] font-black cursor-pointer"
                          >
                            पक्का हटाएं
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1 py-0.5 bg-slate-800 text-slate-300 rounded text-[9px] cursor-pointer"
                          >
                            रद्द
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded transition cursor-pointer"
                          title="हटाएं"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {item.type === 'suvichar_background' && editingBgTagItemId === item.id && (
                  <div className="mt-2 p-2 bg-slate-950 border border-emerald-500/40 rounded-lg space-y-1.5">
                    <span className="text-[9px] font-bold text-emerald-300 block">बैकग्राउंड श्रेणी चुनें (टिक करें):</span>
                    <div className="flex flex-wrap gap-1">
                      {[
                        { id: 'suvichar', label: 'सुविचार' },
                        { id: 'text_breaking', label: 'टेक्स्ट ब्रेकिंग' },
                        { id: 'special_breaking', label: 'स्पेशल ब्रेकिंग' },
                        { id: 'package_frame', label: 'पैकेज फ्रेम' },
                        { id: 'bayanbazi', label: 'बयानबाजी' },
                        { id: 'news', label: 'रेगुलर' },
                      ].map((m) => {
                        const curModes = Array.isArray(item.targetModes) ? item.targetModes : [];
                        const isChecked = curModes.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={async () => {
                              const nextModes = isChecked
                                ? curModes.filter((x) => x !== m.id)
                                : [...curModes, m.id];
                              setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, targetModes: nextModes } : it)));
                              await updateAssetLibraryItem(item.id, { targetModes: nextModes }, token || undefined).catch(() => {});
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                              isChecked
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            {isChecked ? '✓ ' : ''}{m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div className="p-8 text-center bg-slate-950/40 rounded-xl border border-slate-800 text-slate-400 text-xs space-y-2">
          <ImageIcon className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-bold text-slate-200 text-sm">
            {activeTab === 'location_badge'
              ? 'अभी कोई Location Badge उपलब्ध नहीं है। नया PNG अपलोड करें।'
              : activeTab === 'callout_png'
              ? 'अभी कोई Story Callout उपलब्ध नहीं है। नया PNG अपलोड करें।'
              : activeTab === 'suvichar_callout'
              ? 'अभी कोई सुविचार कॉलआउट उपलब्ध नहीं है। नया PNG अपलोड करें।'
              : 'कोई एसेट नहीं मिला'}
          </p>
          <p className="text-[11px] text-slate-500">ऊपर दिए गए "+ नया जोड़ें" बटन से पारदर्शी PNG अपलोड करें।</p>
        </div>
      )}

      {/* Connected Leader / Celebrity Profile & Photos Drawer Modal */}
      {connectedPersonModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                <div>
                  <h4 className="text-sm font-black text-white">
                    {connectedPersonModal.personName} — प्रोफ़ाइल व कनेक्टेड फ़ोटो लिस्ट
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    नाम, उपनाम, {connectedPersonModal.type === 'leader_cutout' ? 'पार्टी' : 'श्रेणी'}, राज्य व सभी जुड़ी PNG फ़ोटो प्रबंधित करें
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConnectedPersonModal(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">नाम *</label>
                <input
                  type="text"
                  value={editModalName}
                  onChange={(e) => setEditModalName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">उपनाम (Alias)</label>
                <input
                  type="text"
                  value={editModalAlias}
                  onChange={(e) => setEditModalAlias(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  {connectedPersonModal.type === 'leader_cutout' ? 'पार्टी (वैकल्पिक)' : 'श्रेणी (वैकल्पिक)'}
                </label>
                <select
                  value={editModalParty}
                  onChange={(e) => setEditModalParty(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                >
                  <option value="">-- चुनें --</option>
                  {(connectedPersonModal.type === 'leader_cutout' ? INDIAN_POLITICAL_PARTIES : CELEBRITY_CATEGORIES).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">राज्य (वैकल्पिक)</label>
                <select
                  value={editModalState}
                  onChange={(e) => setEditModalState(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                >
                  <option value="">-- चुनें --</option>
                  {INDIAN_STATES_LIST.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={isSavingPersonMeta}
                onClick={handleSaveConnectedPersonProfile}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {isSavingPersonMeta ? 'सेव हो रहा...' : 'प्रोफ़ाइल व सभी कनेक्टेड फ़ोटो अपडेट करें'}
              </button>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <h5 className="text-xs font-black text-amber-300 mb-2">
                कनेक्टेड फ़ोटो ({items.filter((it) => it.type === connectedPersonModal.type && (it.category || it.name) === connectedPersonModal.personName).length})
              </h5>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {items
                  .filter((it) => it.type === connectedPersonModal.type && (it.category || it.name) === connectedPersonModal.personName)
                  .map((linkedItem) => (
                    <div key={linkedItem.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                      <img src={linkedItem.url} alt={linkedItem.name} className="w-full h-24 object-contain rounded bg-slate-900" />
                      <div className="text-[10.5px] font-bold text-white truncate">{linkedItem.name}</div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleEnable(linkedItem)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                            linkedItem.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {linkedItem.enabled ? 'सक्रिय' : 'बंद'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(linkedItem)}
                          className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                          title="हटाएँ"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visual Text Marking Editor Modal for Location Badges (Part 5) */}
      {textMarkingItem && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-5 shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">लोकेशन बैज विजुअल टेक्स्ट-मार्किंग</h4>
                  <p className="text-[11px] text-slate-400">{textMarkingItem.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTextMarkingItem(null)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800 cursor-pointer"
              >
                बंद करें ✕
              </button>
            </div>

            {/* Visual Canvas Area with transparency preservation */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 block">
                1. बैज पर टेक्स्ट क्षेत्र का दृश्य पूर्वावलोकन (Live Text Positioning Area):
              </label>
              <div className="relative w-full h-56 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex items-center justify-center p-4">
                {/* Checkerboard transparency background */}
                <div
                  className="absolute inset-0 opacity-15"
                  style={{
                    backgroundImage: `linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #334155 75%), linear-gradient(-45deg, transparent 75%, #334155 75%)`,
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  }}
                />

                {/* Badge Image Container */}
                <div className="relative max-h-full max-w-full flex items-center justify-center">
                  <img
                    src={textMarkingItem.url}
                    alt={textMarkingItem.name}
                    className="max-h-48 max-w-full object-contain pointer-events-none select-none"
                  />

                  {/* Normalized Visual Overlay Bounding Box */}
                  <div
                    className="absolute border-2 border-dashed border-amber-400 bg-amber-500/20 rounded flex items-center justify-center shadow-lg transition-all"
                    style={{
                      left: `${markedRegion.x}%`,
                      top: `${markedRegion.y}%`,
                      width: `${markedRegion.width}%`,
                      height: `${markedRegion.height}%`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: `"${markedTypography.fontFamily}", sans-serif`,
                        fontSize: `${markedTypography.fontSize}px`,
                        fontWeight: markedTypography.fontWeight === '900' ? 900 : markedTypography.fontWeight === 'bold' ? 700 : 400,
                        color: markedTypography.textColor,
                        textAlign: markedTypography.textAlign,
                      }}
                      className="truncate px-1 select-none pointer-events-none drop-shadow"
                    >
                      {sampleLocationText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sample Location Buttons */}
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <span className="text-[11px] font-bold text-slate-400">टेस्ट लोकेशन नाम:</span>
                {(['भोपाल', 'जबलपुर', 'छिंदवाड़ा', 'ओरछा', 'निवाड़ी'] as const).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setSampleLocationText(loc)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                      sampleLocationText === loc
                        ? 'bg-rose-500 text-white shadow'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            {/* Geometry Coordinates (x, y, width, height in %) */}
            <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
              <span className="text-xs font-bold text-amber-300 block">2. टेक्स्ट बॉक्स स्थिति व आकार (Normalized Percentages):</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">X स्थिति (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={markedRegion.x}
                    onChange={(e) => setMarkedRegion({ ...markedRegion, x: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Y स्थिति (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={markedRegion.y}
                    onChange={(e) => setMarkedRegion({ ...markedRegion, y: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">चौड़ाई / Width (%)</label>
                  <input
                    type="number"
                    min="5"
                    max="100"
                    value={markedRegion.width}
                    onChange={(e) => setMarkedRegion({ ...markedRegion, width: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">ऊंचाई / Height (%)</label>
                  <input
                    type="number"
                    min="5"
                    max="100"
                    value={markedRegion.height}
                    onChange={(e) => setMarkedRegion({ ...markedRegion, height: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Typography Configuration */}
            <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
              <span className="text-xs font-bold text-amber-300 block">3. टाइपोग्राफी सेटिंग्स (Font & Color):</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">फॉन्ट फैमिली</label>
                  <select
                    value={markedTypography.fontFamily}
                    onChange={(e) => setMarkedTypography({ ...markedTypography, fontFamily: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="Noto Sans Devanagari">Noto Sans Devanagari</option>
                    <option value="Baloo 2">Baloo 2</option>
                    <option value="Hind">Hind</option>
                    <option value="Mukta">Mukta</option>
                    <option value="Poppins">Poppins</option>
                    <option value="Rajdhani">Rajdhani</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">फॉन्ट साइज़ (px)</label>
                  <input
                    type="number"
                    min="10"
                    max="60"
                    value={markedTypography.fontSize}
                    onChange={(e) => setMarkedTypography({ ...markedTypography, fontSize: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">फॉन्ट वेट</label>
                  <select
                    value={markedTypography.fontWeight}
                    onChange={(e) => setMarkedTypography({ ...markedTypography, fontWeight: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="normal">सामान्य (Normal)</option>
                    <option value="bold">बोल्ड (Bold)</option>
                    <option value="900">ब्लैक (900 Heavy)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">टेक्स्ट रंग (Color)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={markedTypography.textColor}
                      onChange={(e) => setMarkedTypography({ ...markedTypography, textColor: e.target.value })}
                      className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={markedTypography.textColor}
                      onChange={(e) => setMarkedTypography({ ...markedTypography, textColor: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 4. AI 3-Slice Horizontal Stretching Markers */}
            <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-amber-300 block">
                  4. AI स्मार्ट 3-स्लाइस स्ट्रेच मार्कर्स (Per-Asset Stretch Proportions):
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMarkedSlice({ leftWidthPct: 28, rightWidthPct: 15 });
                    setMarkedRegion({ x: 30, y: 15, width: 55, height: 70 });
                    showToast('✨ AI ने इस बैज के लिए 28% पिन और 15% कैप क्षेत्र सुझाया!');
                  }}
                  className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>AI ऑटो-डिटेक्ट स्लाइस</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">बायां फिक्स्ड हिस्सा (Left Pin & Divider):</span>
                    <span className="font-bold text-amber-400">{markedSlice.leftWidthPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="50"
                    value={markedSlice.leftWidthPct}
                    onChange={(e) => setMarkedSlice({ ...markedSlice, leftWidthPct: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">दायां फिक्स्ड हिस्सा (Right Cap Curve):</span>
                    <span className="font-bold text-amber-400">{markedSlice.rightWidthPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="35"
                    value={markedSlice.rightWidthPct}
                    onChange={(e) => setMarkedSlice({ ...markedSlice, rightWidthPct: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800 text-[10px] text-slate-300 flex items-center justify-between">
                <span>बीच का स्ट्रेचेबल टेक्स्ट ज़ोन (Center Stretch Area):</span>
                <span className="font-bold text-emerald-400">
                  {Math.max(10, 100 - markedSlice.leftWidthPct - markedSlice.rightWidthPct)}% (लचीला विस्तार)
                </span>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setTextMarkingItem(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={isSavingMarking}
                onClick={handleSaveTextRegion}
                className="px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-lg cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isSavingMarking ? 'सुरक्षित हो रहा है...' : 'सुरक्षित करें (Save Text Region)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-400" />
                <span>{previewItem.name}</span>
              </h4>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="w-full max-h-80 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex items-center justify-center p-4">
              {previewItem.type === 'custom_footer' ? (() => {
                const modalBg = previewItem.footerConfig?.footerBgColor || '#FACC15';
                const modalIconTone = resolveCustomFooterIconTone(modalBg, previewItem.footerConfig?.footerIconStyle);
                return (
                  <div
                    className="w-full py-4 px-5 rounded-xl flex items-center justify-between text-sm font-bold shadow-lg"
                    style={{
                      backgroundColor: modalBg,
                      color: previewItem.footerConfig?.footerTextColor || '#000000',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {previewItem.footerConfig?.elements?.showSocialIcons !== false && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(['facebook', 'instagram', 'x', 'youtube', 'linkedin'] as const).map((plat) => (
                            <img
                              key={plat}
                              src={getCustomFooterSocialSvgDataUrl(plat, modalIconTone, modalBg)}
                              alt={plat}
                              className="w-4 h-4 object-contain shrink-0"
                            />
                          ))}
                        </div>
                      )}
                      {previewItem.footerConfig?.elements?.showChannelName && (
                        <span>AI NEWS MAKER</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {previewItem.footerConfig?.elements?.showWebsite !== false && (
                        <span className="inline-flex items-center gap-1.5">
                          <img
                            src={getCustomFooterSocialSvgDataUrl('website', modalIconTone, modalBg)}
                            alt="website"
                            className="w-4 h-4 object-contain shrink-0"
                          />
                          <span>ainewsmaker.online</span>
                        </span>
                      )}
                      {previewItem.footerConfig?.elements?.showPhone !== false && (
                        <span className="inline-flex items-center gap-1.5">
                          <img
                            src={getCustomFooterSocialSvgDataUrl('whatsapp', modalIconTone, modalBg)}
                            alt="whatsapp"
                            className="w-4 h-4 object-contain shrink-0"
                          />
                          <span>+91 99075-30001</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <img
                  src={previewItem.url}
                  alt={previewItem.name}
                  className="max-w-full max-h-72 object-contain rounded"
                />
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>प्रकार: <strong className="text-white">{previewItem.type}</strong></span>
              <span>स्थिति: <strong className={previewItem.enabled ? 'text-emerald-400' : 'text-slate-500'}>{previewItem.enabled ? 'सक्रिय' : 'निष्क्रिय'}</strong></span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Crop Modal for Background Upload (4:5, 1:1, 4:3) */}
      {cropModalSrc && (
        <div className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/50 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h5 className="text-sm font-black text-white">✂️ बैकग्राउंड क्रॉप करें (Auto-Crop)</h5>
              <button type="button" onClick={() => setCropModalSrc('')} className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer">✕</button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['4:5', '1:1', '4:3', 'original'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCropAspect(r)}
                  className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer transition ${
                    cropAspect === r
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {r === 'original' ? 'मूल' : r}
                </button>
              ))}
            </div>
            <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-center overflow-hidden">
              <div
                className={`overflow-hidden rounded-lg border-2 border-emerald-400/70 bg-black ${
                  cropAspect === '4:5' ? 'w-44 aspect-[4/5]' : cropAspect === '1:1' ? 'w-48 aspect-square' : cropAspect === '4:3' ? 'w-56 aspect-[4/3]' : 'max-h-56'
                }`}
              >
                <img
                  src={cropModalSrc}
                  alt="Crop Preview"
                  className="w-full h-full object-cover"
                  style={{ objectPosition: `${cropPanX}% ${cropPanY}%` }}
                />
              </div>
            </div>
            {cropAspect !== 'original' && (
              <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-300">
                <div>
                  <span className="block mb-1 font-bold">बाएँ-दाएँ पोज़िशन ({cropPanX}%)</span>
                  <input type="range" min="0" max="100" value={cropPanX} onChange={(e) => setCropPanX(Number(e.target.value))} className="w-full accent-emerald-500" />
                </div>
                <div>
                  <span className="block mb-1 font-bold">ऊपर-नीचे पोज़िशन ({cropPanY}%)</span>
                  <input type="range" min="0" max="100" value={cropPanY} onChange={(e) => setCropPanY(Number(e.target.value))} className="w-full accent-emerald-500" />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button type="button" onClick={() => setCropModalSrc('')} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer">
                रद्द करें
              </button>
              <button type="button" onClick={applyBackgroundCrop} className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer shadow">
                ✓ क्रॉप लागू करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
