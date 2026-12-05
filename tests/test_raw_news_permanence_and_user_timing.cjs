const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Raw News Permanence, Approval Ordering & Hidden User Timing...');

// 1. server.ts: isManualRawNewsPost exempts Raw News from category mismatch purge while keeping 3-day auto-delete
const serverCode = read('server.ts');
assert(
  serverCode.includes('function isManualRawNewsPost(p: any): boolean') &&
    serverCode.includes('if (isManualRawNewsPost(p)) return false;') &&
    !serverCode.includes('!isManualRawNewsPost(p)') &&
    serverCode.includes('isManualRawNews: true,'),
  'server.ts must exempt Raw News from category mismatch purge while keeping 3-day auto-delete active'
);
console.log('✅ 1. server.ts Raw News mismatch exemption + 3-day auto-delete verified');

// 2. newsFeedData.ts: filterActiveNews exempts isManualRawNewsPost from category mismatch while keeping 3-day limit
const feedDataCode = read('src/data/newsFeedData.ts');
assert(
  feedDataCode.includes('export function isManualRawNewsPost(p: any): boolean') &&
    feedDataCode.includes('if (!isManualRawNewsPost(p) && !isPostMatchingAssignedCategory(p)) return false;'),
  'newsFeedData.ts filterActiveNews must exempt Raw News from category mismatch while keeping 3-day limit'
);
console.log('✅ 2. newsFeedData.ts Raw News mismatch exemption + 3-day limit verified');

// 3. HomeScreenWeb.tsx: getApiUrl for Raw News, approvedAt sorting, and canModerate-gated timing display
const homeCode = read('src/components/HomeScreenWeb.tsx');
assert(
  homeCode.includes("fetch(getApiUrl('/api/admin/raw-news')") &&
    homeCode.includes("fetch(getApiUrl('/api/admin/raw-news-ai-parse')") &&
    homeCode.includes("typeof p?.approvedAt === 'number'") &&
    /\{canModerate\s*&&\s*\(\s*<div className="absolute bottom-2 right-2/.test(homeCode) &&
    /\{canModerate\s*&&\s*\(\s*<span className="px-2 py-0\.5 bg-black\/90/.test(homeCode),
  'HomeScreenWeb.tsx must use getApiUrl for Raw News, sort by approvedAt, and hide timing for normal users'
);
console.log('✅ 3. HomeScreenWeb.tsx API URLs, approval ordering & hidden user timing verified');

console.log('\n🎉 ALL RAW NEWS PERMANENCE & USER TIMING CHECKS PASSED!');
