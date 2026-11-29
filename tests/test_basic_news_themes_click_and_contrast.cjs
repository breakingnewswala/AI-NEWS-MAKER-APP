const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');

console.log('🧪 Running Basic News Themes (1-22) Clickability, Sequential Numbering & Light/Dark Contrast Verification...');

const rootDir = path.resolve(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function sha256(relPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(rootDir, relPath))).digest('hex');
}

function getHexLuminance(hexColor) {
  const clean = String(hexColor || '').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return 0.5;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

// 1. Verify all 22 Basic News Themes exist sequentially (थीम 1 .. थीम 22)
const themesSrc = read('src/lib/basicNewsThemes.ts');
const expectedLightIds = new Set(['graphic_004', 'graphic_010', 'graphic_014', 'graphic_016', 'graphic_020']);

for (let i = 1; i <= 22; i++) {
  const id = `graphic_${String(i).padStart(3, '0')}`;
  const blockRegex = new RegExp(`id:\\s*'${id}'[\\s\\S]*?footerTextColor:\\s*'#[0-9A-Fa-f]{6}'`, 'm');
  const match = themesSrc.match(blockRegex);
  assert(match, `Missing theme block for ${id} in basicNewsThemes.ts`);
  const block = match[0];

  // Sequential numbering check: थीम 1: ... through थीम 22: ...
  assert(
    block.includes(`name: 'थीम ${i}:`),
    `${id} must be sequentially named starting with 'थीम ${i}:' in basicNewsThemes.ts`
  );
  assert(block.includes(`badge: 'BASIC'`), `${id} must have badge: 'BASIC'`);
  assert(block.includes(`requiredTier: 'basic'`), `${id} must have requiredTier: 'basic'`);
  assert(block.includes(`planCategory: 'BASIC'`), `${id} must have planCategory: 'BASIC'`);

  const textColorMatch = block.match(/headlineTextColor:\s*'(#[0-9A-Fa-f]{6})'/);
  const highlightColorMatch = block.match(/headlineHighlightColor:\s*'(#[0-9A-Fa-f]{6})'/);
  assert(textColorMatch, `${id} must define headlineTextColor`);
  assert(highlightColorMatch, `${id} must define headlineHighlightColor`);

  const textColor = textColorMatch[1];
  const highlightColor = highlightColorMatch[1];
  const textLum = getHexLuminance(textColor);
  const highlightLum = getHexLuminance(highlightColor);
  const isLight = expectedLightIds.has(id);

  if (isLight) {
    assert(block.includes('isLightPlate: true'), `Light theme ${id} must set isLightPlate: true`);
    assert(textLum < 0.1, `Light theme ${id} must use dark headline text color (got ${textColor}, lum=${textLum.toFixed(3)})`);
    assert(highlightLum < 0.25, `Light theme ${id} must use high-contrast dark highlight color (got ${highlightColor}, lum=${highlightLum.toFixed(3)})`);
  } else {
    assert(!block.includes('isLightPlate: true'), `Dark theme ${id} must NOT set isLightPlate: true`);
    assert(textColor.toUpperCase() === '#FFFFFF', `Dark theme ${id} must use white headline text (#FFFFFF), got ${textColor}`);
    assert(highlightLum > 0.42, `Dark theme ${id} must use bright highlight color (got ${highlightColor}, lum=${highlightLum.toFixed(3)})`);
  }
}
console.log('  ✅ All 22 themes (थीम 1 .. थीम 22) verified for sequential numbering, BASIC eligibility, and light/dark contrast.');

// 2. Verify graphicTemplatesRegistry.ts registers all 22 themes as BASIC / Regular Frame / coinPrice: 0 / active
const registrySrc = read('src/lib/graphicTemplatesRegistry.ts');
assert(
  registrySrc.includes('BASIC_NEWS_THEMES.map((theme) => ['),
  'graphicTemplatesRegistry.ts must build DEFAULT_TEMPLATE_PLAN_CONFIGS from all 22 BASIC_NEWS_THEMES'
);
assert(
  registrySrc.includes('function normalizeBasicThemeConfigs'),
  'graphicTemplatesRegistry.ts must normalize stale legacy cached names for graphic_001..022'
);
assert(
  registrySrc.includes("if (templateId === 'graphic_001' || isBasicNewsTheme(templateId)) return true;"),
  'isTemplateAvailableForUserPlan must return true for all 22 Basic News Themes'
);
console.log('  ✅ graphicTemplatesRegistry.ts verified.');

// 3. Verify CardEditor.tsx imports getBasicNewsTheme & isBasicNewsTheme and handles clicks properly
const editorSrc = read('src/components/CardEditor.tsx');
assert(
  editorSrc.includes("import { getBasicNewsTheme, isBasicNewsTheme } from '../lib/basicNewsThemes';"),
  'CardEditor.tsx must import getBasicNewsTheme and isBasicNewsTheme so clicking templates does not throw ReferenceError'
);
const clickGuardMatches = editorSrc.match(/!isBasicNewsTheme\(f\.id\)/g) || [];
assert(
  clickGuardMatches.length >= 2,
  'CardEditor.tsx must guard rawMatch lookup with !isBasicNewsTheme(f.id) in both category grid and favorites click handlers'
);
assert(
  editorSrc.includes('const basicTheme = getBasicNewsTheme(f.id);'),
  'CardEditor.tsx must resolve getBasicNewsTheme(f.id) on template click'
);
console.log('  ✅ CardEditor.tsx template click handlers and imports verified.');

// 4. Verify CardPreview.tsx and CanvasExporter.ts contrast & layout parity for all 22 Basic themes
const previewSrc = read('src/components/CardPreview.tsx');
assert(
  previewSrc.includes("templateId: (!card.frameDesign || isBasicNewsTheme(card.frameDesign)) ? 'graphic_001' : card.frameDesign,"),
  'CardPreview.tsx must use graphic_001 canonical layout for all 22 Basic News Themes to match CanvasExporter'
);
assert(
  previewSrc.includes('const isLightTemplate = isBasicTheme') &&
  previewSrc.includes('? Boolean(basicTheme.isLightPlate)'),
  'CardPreview.tsx must determine isLightTemplate from basicTheme.isLightPlate for Basic News Themes (not legacy isGraphic2)'
);
assert(
  previewSrc.includes("!isBasicNewsTheme(card.frameDesign) && card.frameDesign === 'graphic_004'"),
  'CardPreview.tsx must not apply legacy graphic_004 split-photo layout to Basic News Theme 4'
);

const exporterSrc = read('src/lib/CanvasExporter.ts');
assert(
  exporterSrc.includes('function getHexLuminance(hex?: string): number'),
  'CanvasExporter.ts must define getHexLuminance for contrast enforcement'
);
assert(
  exporterSrc.includes("const defaultTextColor = activeBasicTheme.isLightPlate ? '#0B132B' : (activeBasicTheme.headlineTextColor || '#FFFFFF');"),
  'CanvasExporter.ts drawGraphic001Canvas must use dark #0B132B text on light plates and light text on dark plates'
);
console.log('  ✅ CardPreview.tsx and CanvasExporter.ts light/dark contrast & layout rules verified.');

// 5. Verify server.ts and news_template_configs.json sequential Theme 1..22 defaults
const serverSrc = read('server.ts');
assert(
  serverSrc.includes('["graphic_001", "थीम 1: प्राइम क्लासिक रेड (Prime Classic Red)"]') &&
  serverSrc.includes('["graphic_002", "थीम 2: भारत 24 नेवी ब्लू (Bharat 24 Navy)"]') &&
  serverSrc.includes('["graphic_003", "थीम 3: रॉयल गोल्ड इम्पैक्ट (Royal Gold Impact)"]') &&
  serverSrc.includes('["graphic_004", "थीम 4: क्लीन ब्रॉडकास्ट व्हाइट (Clean Broadcast White)"]') &&
  serverSrc.includes('["graphic_022", "थीम 22: नेवी और गोल्ड प्रीमियम (Navy & Gold Premium)"]'),
  'server.ts must define sequential Theme 1..22 defaults in DEFAULT_BASIC_THEME_ENTRIES'
);

const tplJson = JSON.parse(read('news_template_configs.json'));
assert.strictEqual(
  tplJson.graphic_001?.customName,
  'थीम 1: प्राइम क्लासिक रेड (Prime Classic Red)',
  'news_template_configs.json graphic_001 must be named थीम 1: प्राइम क्लासिक रेड (Prime Classic Red)'
);
console.log('  ✅ server.ts and news_template_configs.json verified.');

// 6. Verify 100% SHA256 mirror parity with web_studio/
const mirroredFiles = [
  'src/lib/basicNewsThemes.ts',
  'src/lib/graphicTemplatesRegistry.ts',
  'src/components/CardEditor.tsx',
  'src/components/CardPreview.tsx',
  'src/lib/CanvasExporter.ts',
  'src/components/AdminTemplatePlanManager.tsx',
  'server.ts',
  'news_template_configs.json',
];

for (const file of mirroredFiles) {
  const rootHash = sha256(file);
  const studioHash = sha256(path.join('web_studio', file));
  assert.strictEqual(
    rootHash,
    studioHash,
    `Mirror parity mismatch between ${file} and web_studio/${file}`
  );
}
console.log('  ✅ 100% SHA256 mirror parity between root and web_studio/ verified.');
console.log('🎉 All Basic News Themes (1-22) checks passed!');
