const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Core Layering, Double Video & Bayanbazi Invariants...');

// 1. Core Layering Rule: Photo/Video slots at zIndex: 1 for regular/breaking, zIndex: 14 for Bayanbazi/Package
const cardPreview = read('src/components/CardPreview.tsx');
assert(
  cardPreview.includes('style={{ zIndex: isPhotoSecondLayer ? 14 : 1 }}') && cardPreview.includes('style={{ zIndex: 12 }}'),
  'CardPreview.tsx must enforce explicit zIndex: 1 (or 14 for Bayanbazi/Package) for photo slots and zIndex: 12 for PNG artwork overlay'
);

const frameGen = read('src/components/DynamicFrameGeneratorModal.tsx');
assert(
  frameGen.includes("id: 'layer_main_video'") && frameGen.includes('zIndex: 1'),
  'DynamicFrameGeneratorModal.tsx must lock photo/video layers to zIndex: 1'
);

// 2. Double Video Format: Types, Admin Duration Match, Pro/VIP Desk Gating, Strict Frame Filtering
const dfTypes = read('src/types/dynamicFrame.ts');
assert(
  dfTypes.includes('isDoubleVideo?: boolean') && dfTypes.includes('secondaryVideoRect?: NormalizedRect'),
  'dynamicFrame.ts must define isDoubleVideo and secondaryVideoRect'
);
assert(
  dfTypes.includes("export type NewsFrameCategory = 'text_breaking' | 'image_breaking' | 'bayanbazi'"),
  'dynamicFrame.ts must define 3-mode NewsFrameCategory'
);

const videosScreen = read('src/components/VideosScreenWeb.tsx');
assert(
  videosScreen.includes('adminIsDoubleVideo') && videosScreen.includes('Math.abs(primaryDur - secDur) > 0.25'),
  'VideosScreenWeb.tsx must enforce strict equal duration validation for Double Video uploads'
);

const appTsx = read('src/App.tsx');
assert(
  appTsx.includes("vid.isDoubleVideo && !isAdminUser") && appTsx.includes("'pro', 'professional', 'vip', 'vip desk', 'ultra'"),
  'App.tsx must gate Double Video strictly to Pro and VIP Desk plans'
);

const videoStudio = read('src/components/VideoStudioWeb.tsx');
assert(
  videoStudio.includes('isCurrentDoubleVideo && !isFrameDoubleVideo') && videoStudio.includes('Two Window Frame') && videoStudio.includes('secondaryVideoRef'),
  'VideoStudioWeb.tsx must filter Double Video frames when Double Video is active, expose Two Window Frame, and sync secondaryVideoRef'
);

// 3. Bayanbazi (Statement / Quote News): Admin Raw News, Frame Generator, CardEditor & CardPreview
const homeScreen = read('src/components/HomeScreenWeb.tsx');
assert(
  homeScreen.includes("rawNewsType === 'bayanbazi'") && homeScreen.includes('rawStatements') && homeScreen.includes('rawMultiPhotos'),
  'HomeScreenWeb.tsx must support 3-mode Raw News with Bayanbazi statements, speaker name/designation, and multi-photo upload'
);

const cardEditor = read('src/components/CardEditor.tsx');
assert(
  cardEditor.includes("card.newsType === 'bayanbazi'") && cardEditor.includes('statementQuotes') && cardEditor.includes('statementBackgroundColor'),
  'CardEditor.tsx must strictly filter Bayanbazi frames and provide statement quick-pick & background switcher'
);

assert(
  cardPreview.includes('df.statementOptions?.speakerBoxRect') && cardPreview.includes('df.statementOptions?.subheadlineRect'),
  'CardPreview.tsx must render unified Speaker Name & Designation box and Subheadline'
);

// 4. Transparent SVG Footer, 60m Text Breaking Expiry, Bayanbazi Guardrails, Studio Popup Suppression
const footerSvg = read('src/lib/customFooterSvgIcons.ts');
assert(
  footerSvg.includes('customIconColor?: string'),
  'customFooterSvgIcons.ts must support uniform customIconColor for all SVG icons'
);

const footerComp = read('src/components/FooterGraphic.tsx');
assert(
  footerComp.includes('footerConfig?.footerIconColor') && footerComp.includes('isTransparentMode'),
  'FooterGraphic.tsx must support transparent mode and uniform footerIconColor'
);

assert(
  appTsx.includes("post.newsType === 'text_breaking'") && appTsx.includes('60 * 60 * 1000'),
  'App.tsx must enforce 60-minute expiry on Text Breaking news'
);
assert(
  appTsx.includes("currentTabRef.current === 'studio'") && appTsx.includes("post.newsType === 'bayanbazi' && !isAdminUser"),
  'App.tsx must suppress new-news popups in Studio and gate Bayanbazi to Pro/VIP Desk'
);
assert(
  cardEditor.includes('सर्कल फोटो (बंद)') && cardEditor.includes('फ्रेम में वॉटरमार्क बंद है') && cardEditor.includes('इस फ्रेम में लोकेशन बॉक्स बंद है'),
  'CardEditor.tsx must disable multi-photo, conditional watermark, and conditional location on Bayanbazi frames'
);

console.log('✅ All Core Layering, Double Video, and Bayanbazi checks PASSED!');
