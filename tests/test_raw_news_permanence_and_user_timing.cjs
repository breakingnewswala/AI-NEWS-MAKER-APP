const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('🧪 Verifying Raw News Permanence, Approval Ordering & Hidden User Timing...');

// 1. server.ts: isManualRawNewsPost exempts Raw News from 3-day auto-delete & category mismatch purge
const serverCode = read('server.ts');
assert(
  serverCode.includes('function isManualRawNewsPost(p: any): boolean') &&
    serverCode.includes('if (isManualRawNewsPost(p)) return false;') &&
    serverCode.includes('!isManualRawNewsPost(p)') &&
    serverCode.includes('if (isManualRawNewsPost(p)) return true;') &&
    serverCode.includes('isManualRawNews: true,'),
  'server.ts must permanently preserve Admin Raw News posts without 3-day auto-delete or mismatch purge'
);
console.log('✅ 1. server.ts Raw News permanence verified');

// 2. newsFeedData.ts: filterActiveNews exempts isManualRawNewsPost
const feedDataCode = read('src/data/newsFeedData.ts');
assert(
  feedDataCode.includes('export function isManualRawNewsPost(p: any): boolean') &&
    feedDataCode.includes('if (isManualRawNewsPost(p)) return true;'),
  'newsFeedData.ts filterActiveNews must preserve Raw News posts'
);
console.log('✅ 2. newsFeedData.ts Raw News permanence verified');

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
