const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const videoStudioSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideoStudioWeb.tsx'), 'utf8');
const layoutModelSrc = fs.readFileSync(path.join(ROOT, 'src/lib/videoFrameLayoutModel.ts'), 'utf8');
const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
const videosScreenSrc = fs.readFileSync(path.join(ROOT, 'src/components/VideosScreenWeb.tsx'), 'utf8');
const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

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

check('Dynamic Frame primaryBackgroundAsset & getCachedImage route through CORS-safe proxy helper', () => {
  assert(
    videoStudioSrc.includes('function resolveCorsSafeImageSrc(rawUrl: string)'),
    'resolveCorsSafeImageSrc helper must exist'
  );
  assert(
    videoStudioSrc.includes('const safeUrl = resolveCorsSafeImageSrc(url);') &&
      videoStudioSrc.includes('dynamicImageCache.set(url, img)'),
    'getCachedImage must resolve external URLs via resolveCorsSafeImageSrc'
  );
  assert(
    videoStudioSrc.includes('src={toCorsSafeImageUrl(rawDf.primaryBackgroundAsset)}'),
    'Dynamic frame DOM preview primaryBackgroundAsset must route through toCorsSafeImageUrl'
  );
  assert(
    videoStudioSrc.includes('setTimeout(() => done(img.complete && img.naturalWidth > 0 ? img : null), 8000);'),
    'preloadCorsSafeImage must wait 8000ms for proxied frame overlays'
  );
});

check('Strict layer order & overlayCanvas caching work for Dynamic Video Frames', () => {
  assert(
    videoStudioSrc.includes("const drawVideoLayer = drawMode !== 'overlay-only';") &&
      videoStudioSrc.includes("const drawOverlayLayer = drawMode !== 'video-only';"),
    'drawAuthoritativeDynamicVideoFrame must support drawMode video-only / overlay-only separation'
  );
  assert(
    videoStudioSrc.includes("if (!drawVideoLayer) {\n    ctx.clearRect(0, 0, width, height);"),
    'overlay-only pass must stay transparent so cached overlay does not cover live video'
  );
  assert(
    !videoStudioSrc.includes('if (activeDynamicFrame?.rawDynamicFrame || !overlayCtx)'),
    'Dynamic Video Frames must NOT bypass overlayCanvas static layer caching'
  );
  assert(
    videoStudioSrc.includes('const cacheTag = `${expHeadlineText}::${headlineWordSpacing}`;'),
    'overlayCanvas cache tag must include headlineWordSpacing'
  );
});

check('Mobile Chrome codec priority, bitrate, timeout & direct native download anchor', () => {
  assert(
    videoStudioSrc.includes("isMobileExportDevice && !isIosDevice") &&
      videoStudioSrc.includes("'video/webm;codecs=vp8,opus'"),
    'Android/non-iOS mobile browsers must prefer reliable single-pass VP8+Opus WebM first'
  );
  assert(
    videoStudioSrc.includes('href={completedDownloadUrl}') &&
      videoStudioSrc.includes('download={completedDownloadFilename'),
    'Completed export must render native <a download> anchor so Mobile Chrome downloads reliably'
  );
  assert(
    serverSrc.includes('setTimeout(() => controller.abort(), 90000);'),
    '/api/proxy-video timeout must be 90000ms'
  );
});

check('Server Admin Video Auto-Compressor (ffmpeg-static) & UI feedback', () => {
  assert(
    Boolean(pkgJson.dependencies && pkgJson.dependencies['ffmpeg-static']),
    'ffmpeg-static must be listed in package.json production dependencies'
  );
  assert(
    serverSrc.includes('async function compressUploadedVideoBuffer(') &&
      serverSrc.includes('async function persistAndCompressAdminVideo(') &&
      serverSrc.includes('-movflags') &&
      serverSrc.includes('+faststart'),
    'server.ts must auto-compress uploaded Admin videos via ffmpeg fast-start H.264/AAC'
  );
  assert(
    videosScreenSrc.includes('ऑटो-कंप्रेसर द्वारा वीडियो कंप्रेस व ऑप्टिमाइज़ हो रहा है') &&
      videosScreenSrc.includes('compressionSummary'),
    'VideosScreenWeb.tsx must display auto-compression status and size savings'
  );
});

check('Headline default word spacing & 50%/50% split Step 3 controls for Web & Mobile', () => {
  assert(
    layoutModelSrc.includes('wordGapPx: number = 4') &&
      layoutModelSrc.includes('const extraWordGap = Math.max(0, Number.isFinite(wordGapPx) ? wordGapPx : 0);') &&
      layoutModelSrc.includes("const spaceW = ctx.measureText(' ').width + extraWordGap;"),
    'drawHighlightedHeadlineLine must support wordGapPx default +4 and apply it uniformly'
  );
  assert(
    videoStudioSrc.includes('const [headlineWordSpacing, setHeadlineWordSpacing] = useState<number>(4);'),
    'VideoStudioWeb must initialize headlineWordSpacing cleanly to 4'
  );
  assert(
    videoStudioSrc.includes('grid grid-cols-2 gap-2 sm:gap-2.5') &&
      videoStudioSrc.includes('हेडलाइन साइज़:') &&
      videoStudioSrc.includes('शब्द गैप (Gap):'),
    'Step 3 must place Headline Size (50%) and Word Spacing Gap (50%) side-by-side on Web & Mobile'
  );
});

console.log(`ALL ${passed} DYNAMIC FRAME / MOBILE EXPORT / COMPRESSOR / SPACING CHECKS PASSED!`);
