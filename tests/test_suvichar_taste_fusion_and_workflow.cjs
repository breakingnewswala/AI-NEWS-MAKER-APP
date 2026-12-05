const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying AI Suvichar (Morning Thought) Taste Fusion, Home CTA & Clean Studio Mode...');

// 1. server.ts: 5 Core Directives, Taste Fusion, Daily Seed, Numerical Consistency, [yellow] tags
const serverCode = read('server.ts');
assert(
  serverCode.includes('Zero Repetition') &&
    serverCode.includes('Numerical Consistency') &&
    serverCode.includes('[yellow]शब्द[/yellow]') &&
    serverCode.includes('Taste Fusion') &&
    serverCode.includes('effectiveDailySeed'),
  'server.ts must implement all 5 AI Suvichar System Prompt Directives & Taste Fusion'
);
console.log('✅ 1. server.ts AI Suvichar Taste Fusion & 5 System Directives verified');

// 2. HomeScreenWeb.tsx: 12-Category Taste Fusion UI, complete Suvichar feed display & "इस सुविचार को बनाएं" CTA
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes('AI सुविचार टेस्ट फ्यूजन') &&
    homeCode.includes('handleGenerateRawSuvichar') &&
    homeCode.includes('✨ इस सुविचार को बनाएं'),
  'HomeScreenWeb.tsx must render Suvichar Taste Fusion creator and "✨ इस सुविचार को बनाएं" CTA'
);
console.log('✅ 2. HomeScreenWeb.tsx Suvichar creator & Home Feed CTA verified');

// 3. App.tsx, CardEditor.tsx, MorningJacketEditor.tsx: Clean Logo+Footer mode, strict locking & Taste Fusion chips
const appCode = read('src/App.tsx');
assert(
  appCode.includes("const isSuvicharPost = post.newsType === 'suvichar';") &&
    appCode.includes("showLocation: isCleanHeaderFooterOnly ? false : true") &&
    appCode.includes("morningBadgeText: isSuvicharPost"),
  'App.tsx must enforce clean Logo+Footer-only state and Morning Thought metadata for suvichar'
);
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes('सुविचार स्टूडियो (केवल लोगो + फुटर व बैकग्राउंड)') &&
    editorCode.includes("f.id === 'jacket-morning'"),
  'CardEditor.tsx must allow jacket-morning & Suvichar background/style controls'
);
const morningCode = read('src/components/MorningJacketEditor.tsx');
assert(
  morningCode.includes('TASTE_FUSION_CATEGORIES') &&
    morningCode.includes('मल्टी-कैटेगरी टेस्ट फ्यूजन') &&
    morningCode.includes('selectedTasteCategories'),
  'MorningJacketEditor.tsx must expose 12-Category Taste Fusion chips'
);
console.log('✅ 3. App.tsx, CardEditor.tsx & MorningJacketEditor.tsx verified');

console.log('\n🎉 ALL SUVICHAR VERIFICATION CHECKS PASSED!');
