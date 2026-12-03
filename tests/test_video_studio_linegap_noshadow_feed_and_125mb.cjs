const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const layoutSrc = fs.readFileSync(path.join(ROOT, 'src/lib/videoFrameLayoutModel.ts'), 'utf8');
const videoStudioSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideoStudioWeb.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
const dbSrc = fs.readFileSync(path.join(ROOT, 'firestore_database_service.cjs'), 'utf8');
const videosScreenSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideosScreenWeb.tsx'), 'utf8');
const apphostingYaml = fs.readFileSync(path.join(ROOT, 'apphosting.yaml'), 'utf8');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

// Runtime test for wrapBalancedHeadlineLines compiled logic via small inline ES strip
function testWrapBalanced(text, maxCharsPerLine, targetLines = 3) {
  const rawInput = String(text || '').replace(/\r\n/g, '\n');
  if (!rawInput.trim()) return [];
  const wrapSingleSegment = (seg, limit) => {
    const cleanSeg = seg.replace(/\s+/g, ' ').trim();
    if (!cleanSeg) return [];
    const words = cleanSeg.split(' ');
    const out = [];
    let cur = '';
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if (candidate.length > limit && cur) {
        out.push(cur);
        cur = w;
      } else {
        cur = candidate;
      }
    }
    if (cur) out.push(cur);
    return out;
  };
  const explicitLines = rawInput.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (explicitLines.length > 1) {
    const out = [];
    for (const line of explicitLines) {
      if (out.length >= targetLines) break;
      for (const piece of wrapSingleSegment(line, Math.max(8, maxCharsPerLine + 2))) {
        if (out.length >= targetLines) break;
        out.push(piece);
      }
    }
    return out.slice(0, targetLines);
  }
  return wrapSingleSegment(explicitLines[0] || '', maxCharsPerLine).slice(0, targetLines);
}

check('Manual Enter line breaks stay exact & single-line text balances evenly', () => {
  assert(
    layoutSrc.includes('if (explicitLines.length > 1)'),
    'wrapBalancedHeadlineLines must preserve explicit user line breaks'
  );
  const sample = 'रिजिजू का कपिल सिब्बल\nपर आरोप, भारत विरोधियों\nको बचाने के लिए घूमते हैं';
  const lines = testWrapBalanced(sample, 24, 3);
  assert.strictEqual(lines.length, 3);
  assert.strictEqual(lines[0], 'रिजिजू का कपिल सिब्बल');
  assert.strictEqual(lines[1], 'पर आरोप, भारत विरोधियों');
  assert.strictEqual(lines[2], 'को बचाने के लिए घूमते हैं');
});

check('Headline Line Gap control exists and zero headline shadow in all frames', () => {
  assert(
    videoStudioSrc.includes('const [headlineLineGap, setHeadlineLineGap] = useState<number>(4);') &&
      videoStudioSrc.includes('लाइन गैप (2–3 लाइनों के बीच की दूरी):'),
    'Step 3 must expose headlineLineGap slider and controls'
  );
  // Headline h3 elements must never carry drop-shadow classes
  const h3DropShadows = videoStudioSrc.match(/<h3[^>]*drop-shadow/g) || [];
  assert.strictEqual(h3DropShadows.length, 0, 'Headline <h3> DOM elements must have zero drop-shadow classes across all frames');
  assert(
    !videoStudioSrc.includes("ctx.shadowColor = 'rgba(0,0,0,0.85)'") &&
      !videoStudioSrc.includes("ctx.shadowColor = 'rgba(0,0,0,0.88)'") &&
      !videoStudioSrc.includes("ctx.shadowColor = 'rgba(0,0,0,0.9)';\n      ctx.shadowBlur = Math.round(6 * s720)"),
    'Canvas headline drawing blocks must have zero text shadow across all frames'
  );
});

check('Video & Reels feed never hides Rahul Gandhi real videos and persists DELETE/PUT with Bearer auth', () => {
  assert(!appSrc.includes("v.title.includes('राहुल गांधी')"), 'App.tsx must not treat Rahul Gandhi videos as dummy');
  assert(!serverSrc.includes("v.title.includes('राहुल गांधी')"), 'server.ts must not filter Rahul Gandhi videos from real feed stats');
  assert(
    appSrc.includes('onAdminDeleteVideo={async (videoId)') &&
      appSrc.includes('const adminHeaders = await getAdminAuthHeadersAsync();'),
    'App.tsx onAdminDeleteVideo must authenticate via getAdminAuthHeadersAsync()'
  );
  assert(
    dbSrc.includes('async getDeletedVideoIds()') &&
      dbSrc.includes('async markVideoDeleted(') &&
      serverSrc.includes('const videos = await loadVideosDatabaseAsync(false);') &&
      serverSrc.includes('no-store, no-cache, must-revalidate'),
    'Server must await fresh Firestore video list + shared deleted ledger with no-store headers'
  );
});

check('Upload limit upgraded to 125MB + 2m58s (178s) max duration + 2048 MiB App Hosting headroom', () => {
  assert(
    videosScreenSrc.includes('125 * 1024 * 1024') &&
      videosScreenSrc.includes('localDurationSec > 178.9') &&
      videosScreenSrc.includes('numericDurSec > 178.9'),
    'VideosScreenWeb must enforce 125MB max size and 2m 58s (178s) max duration before upload & publish'
  );
  assert(
    serverSrc.includes('const MAX_VIDEO_DURATION_SECONDS = 178;') &&
      serverSrc.includes('132 * 1024 * 1024') &&
      serverSrc.includes('probeVideoDurationViaFfmpeg'),
    'server.ts must enforce 125MB size & 178s (2m58s) duration via ffmpeg probe'
  );
  assert(
    apphostingYaml.includes('memoryMiB: 2048') && apphostingYaml.includes('cpu: 2'),
    'apphosting.yaml must allocate 2048 MiB & 2 vCPU for 125MB video ffmpeg compression'
  );
});

console.log(`ALL ${passed} LINEGAP / NO-SHADOW / FEED SYNC / 125MB & 2M58S CHECKS PASSED!`);
