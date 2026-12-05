const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Bollywood + Entertainment Conditional Routing & Strict Locking...');

// 1. App.tsx: Detects both Raw News bollywood AND Home Feed entertainment/मनोरंजन/बॉलीवुड
const appCode = read('src/App.tsx');
assert(
  appCode.includes('const isEntertainmentOrBollywoodFeed = Boolean(') &&
    appCode.includes("rawCatStr.includes('entertainment')") &&
    appCode.includes("rawCatStr.includes('मनोरंजन')") &&
    appCode.includes("const effectiveNewsType = isEntertainmentOrBollywoodFeed ? 'bollywood' : post.newsType;") &&
    appCode.includes("const matchedDedicatedFrame = findDedicatedDynamicFrame(effectiveNewsType);"),
  'App.tsx must route both Raw News bollywood and Home Feed entertainment/मनोरंजन posts to Bollywood frames'
);
console.log('✅ 1. App.tsx Bollywood + Entertainment conditional routing verified');

// 2. CardEditor.tsx: Strict locking & renamed label
const editorCode = read('src/components/CardEditor.tsx');
assert(
  editorCode.includes("'Bollywood': 'बॉलीवुड + एंटरटेनमेंट'") &&
    editorCode.includes("card.newsType === 'bollywood' && !(rawDfForLock?.newsFrameCategory === 'bollywood' || normCatForLock === 'Bollywood')"),
  'CardEditor.tsx must label Bollywood + एंटरटेनमेंट and strictly lock non-Bollywood frames'
);
console.log('✅ 2. CardEditor.tsx strict locking & label verified');

// 3. HomeScreenWeb.tsx, AdminTemplatePlanManager.tsx, AdminAssetLibrariesManager.tsx, server.ts
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes("{ id: 'bollywood', label: 'बॉलीवुड + एंटरटेनमेंट' }"),
  'HomeScreenWeb.tsx must label bollywood mode as बॉलीवुड + एंटरटेनमेंट'
);
const planMgrCode = read('src/components/AdminTemplatePlanManager.tsx');
assert(
  planMgrCode.includes("'Bollywood': 'बॉलीवुड + एंटरटेनमेंट (Bollywood)'"),
  'AdminTemplatePlanManager.tsx must label Bollywood as बॉलीवुड + एंटरटेनमेंट (Bollywood)'
);
const serverCode = read('server.ts');
assert(
  serverCode.includes('const isBollywood = payload.newsType === "bollywood";') &&
    serverCode.includes('बॉलीवुड + एंटरटेनमेंट'),
  'server.ts must persist Bollywood + Entertainment posts under entertainment category'
);
console.log('✅ 3. UI labels & server.ts persistence verified');

console.log('\n🎉 ALL BOLLYWOOD + ENTERTAINMENT VERIFICATION CHECKS PASSED!');
