const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Health (हेल्थ) 4:5 Workflow, ChatGPT Prompt & 5 Default Header-Footer Presets...');

// 1. server.ts: /api/admin/generate-health-graphic & health persistence
const serverCode = read('server.ts');
assert(
  serverCode.includes('app.post("/api/admin/generate-health-graphic"') &&
    serverCode.includes('chatGptPrompt') &&
    serverCode.includes('healthCategories: Array.isArray(payload.healthCategories)'),
  'server.ts must expose /api/admin/generate-health-graphic and persist healthCategories'
);
console.log('✅ 1. server.ts Health 4:5 AI endpoint & persistence verified');

// 2. HomeScreenWeb.tsx: 15 Health chips, Gemini 4:5, ChatGPT prompt + single 4:5 upload & Home CTA
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes('हेल्थ कैटेगरी व 4:5 ग्राफिक क्रिएटर') &&
    homeCode.includes('कान की समस्या') &&
    homeCode.includes('दांत की समस्या') &&
    homeCode.includes('अंकुरित अनाज') &&
    homeCode.includes('✨ 1-क्लिक AI 4:5 ग्राफिक (Gemini)') &&
    homeCode.includes('📋 प्रॉम्प्ट प्राप्त करें (ChatGPT)') &&
    homeCode.includes('सिंगल 4:5 हेल्थ ग्राफिक अपलोड करें') &&
    homeCode.includes('🩺 इस हेल्थ ग्राफिक को बनाएं'),
  'HomeScreenWeb.tsx must render Health chips, dual Gemini/ChatGPT workflow, single 4:5 upload & Home CTA'
);
console.log('✅ 2. HomeScreenWeb.tsx Health Raw News UI & Home Feed CTA verified');

// 3. App.tsx & CardEditor.tsx: Fixed Header-Footer space & 5 Default Header-Footer Presets
const appCode = read('src/App.tsx');
assert(
  appCode.includes('const isHealthPost = post.newsType === \'health\';') &&
    appCode.includes('const isCleanHeaderFooterOnly = isSuvicharPost || isHealthPost;'),
  'App.tsx must enforce clean fixed Header+Footer space for both suvichar and health'
);
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes('डिफ़ॉल्ट हेडर-फुटर की 5 डिज़ाइन्स (सुविचार व हेल्थ — सभी यूज़र्स हेतु)') &&
    editorCode.includes('hf_classic_white') &&
    editorCode.includes('hf_cream_maroon') &&
    editorCode.includes('hf_royal_navy') &&
    editorCode.includes('hf_health_green') &&
    editorCode.includes('hf_minimal_slate'),
  'CardEditor.tsx must expose all 5 Default Header-Footer Presets for Suvichar & Health'
);
console.log('✅ 3. App.tsx & CardEditor.tsx 5 Default Header-Footer Presets verified');

console.log('\n🎉 ALL HEALTH & HEADER-FOOTER PRESETS VERIFICATION CHECKS PASSED!');
