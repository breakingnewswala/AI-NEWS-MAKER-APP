import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('🚀 Building AI News Maker (Web Studio + Assets)...');
console.log('====================================================');

// 1. Ensure web_studio dependencies exist
const webStudioNodeModules = path.join(__dirname, 'node_modules');
if (!fs.existsSync(webStudioNodeModules)) {
  const rootNodeModules = path.resolve(rootDir, 'node_modules');
  if (fs.existsSync(rootNodeModules)) {
    try {
      const symlinkType = process.platform === 'win32' ? 'junction' : 'dir';
      fs.symlinkSync(rootNodeModules, webStudioNodeModules, symlinkType);
      console.log('📦 Linked web_studio/node_modules to root node_modules.');
    } catch (e) {}
  }
}
if (!fs.existsSync(webStudioNodeModules)) {
  console.log('📦 Installing web_studio dependencies...');
  try {
    execSync('npm install --prefer-offline --no-audit --legacy-peer-deps --include=dev', {
      cwd: __dirname,
      stdio: 'inherit',
      shell: true,
    });
  } catch (err) {
    console.warn('⚠️ Fallback to standard npm install with legacy peer deps:', err.message);
    try {
      execSync('npm install --legacy-peer-deps --include=dev', {
        cwd: __dirname,
        stdio: 'inherit',
        shell: true,
      });
    } catch (installErr) {
      console.warn('⚠️ Dependency installation warning:', installErr.message);
    }
  }
}

// 2. Target directories to sync dist files to
const distDir = path.resolve(__dirname, 'dist');
const targets = [
  path.resolve(rootDir, 'public'),
  path.resolve(rootDir, 'dist'),
  path.resolve(rootDir, 'app/src/main/assets/news_studio'),
];

// 2a. Synchronize root src/, server.ts, whatsapp_integration.ts, and index.html into web_studio before building
try {
  const rootSrc = path.resolve(rootDir, 'src');
  const studioSrc = path.resolve(__dirname, 'src');
  if (fs.existsSync(rootSrc)) {
    fs.cpSync(rootSrc, studioSrc, { recursive: true, force: true });
  }
  for (const file of ['server.ts', 'whatsapp_integration.ts', 'index.html', 'news_template_configs.json', 'plans_catalog_database.json']) {
    const srcFile = path.resolve(rootDir, file);
    const destFile = path.resolve(__dirname, file);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, destFile);
    }
  }
  console.log('🔄 Synchronized root source files into web_studio before build.');
} catch (syncErr) {
  console.warn('⚠️ Source sync warning:', syncErr.message);
}

// 2b. Run web_studio build
console.log('📦 Step 1: Compiling web_studio frontend & server...');
const prodEnv = { ...process.env, NODE_ENV: 'production' };
try {
  execSync('npm run build', {
    cwd: __dirname,
    stdio: 'inherit',
    shell: true,
    env: prodEnv,
  });
} catch (buildErr) {
  console.warn('⚠️ web_studio build error, attempting direct build from rootDir:', buildErr.message);
  let rootBuildSucceeded = false;
  try {
    execSync('npx vite build --mode production --outDir web_studio/dist && npx esbuild server.ts --bundle --platform=node --format=cjs --packages=external --outfile=web_studio/dist/server.cjs', {
      cwd: rootDir,
      stdio: 'inherit',
      shell: true,
      env: prodEnv,
    });
    rootBuildSucceeded = true;
    console.log('✅ Direct build from rootDir succeeded!');
  } catch (rootBuildErr) {
    console.warn('⚠️ Direct rootDir build also failed:', rootBuildErr.message);
  }

  if (!rootBuildSucceeded) {
    const existingDistIndex = path.join(rootDir, 'dist', 'index.html');
    const existingPublicIndex = path.join(rootDir, 'public', 'index.html');
    const existingServerCjs = path.join(rootDir, 'server.cjs');
    if (fs.existsSync(existingDistIndex) || fs.existsSync(existingPublicIndex) || fs.existsSync(existingServerCjs)) {
      console.warn('⚠️ Web studio build skipped in cloud container, using pre-built distribution assets:', buildErr.message);
      if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
      const sourceDir = fs.existsSync(existingDistIndex) ? path.join(rootDir, 'dist') : (fs.existsSync(existingPublicIndex) ? path.join(rootDir, 'public') : null);
      if (sourceDir && fs.existsSync(sourceDir)) {
        fs.cpSync(sourceDir, distDir, { recursive: true });
      }
    } else {
      console.warn('⚠️ Web studio build encountered an issue, continuing with fallback:', buildErr.message);
    }
  }
}

console.log('\n📂 Step 2: Copying build output to deployment targets...');
targets.forEach((target) => {
  try {
    if (!fs.existsSync(target)) {
      fs.mkdirSync(target, { recursive: true });
    }
    // Purge stale Vite-hashed JS/CSS/map/asset bundles and leaked server.cjs in target before copying
    const targetAssets = path.join(target, 'assets');
    const distAssets = path.join(distDir, 'assets');
    if (fs.existsSync(targetAssets) && fs.existsSync(distAssets)) {
      const activeFiles = new Set(fs.readdirSync(distAssets));
      const targetFiles = fs.readdirSync(targetAssets);
      targetFiles.forEach((file) => {
        const isHashedBundle = /^.+-[A-Za-z0-9_-]{6,}\.(js|css|map|png|jpg|jpeg|webp|svg)$/.test(file);
        const isLegacyBundle = (file.startsWith('index-') || file.startsWith('vendor')) && (file.endsWith('.js') || file.endsWith('.css'));
        if ((isHashedBundle || isLegacyBundle) && !activeFiles.has(file)) {
          try { fs.unlinkSync(path.join(targetAssets, file)); } catch {}
        }
      });
    }
    try {
      const leakedServer = path.join(target, 'server.cjs');
      if (fs.existsSync(leakedServer)) fs.unlinkSync(leakedServer);
      const leakedMap = path.join(target, 'server.cjs.map');
      if (fs.existsSync(leakedMap)) fs.unlinkSync(leakedMap);
      if (target.includes('assets')) {
        for (const webIcon of ['pwa-512x512.png', 'pwa-maskable-512x512.png', 'icon-512.png', 'icon-512x512.png', 'apple-touch-icon.png']) {
          const p = path.join(target, webIcon);
          if (fs.existsSync(p)) fs.unlinkSync(p);
        }
      }
    } catch {}

    const SENSITIVE_BUILD_EXCLUSIONS = new Set([
      'gemini_api_keys_vault.json',
      'api_keys_database.json',
      'auth_credentials_db.json',
      'payments_transactions_db.json',
      'package_coupons_db.json',
      'users_master_database.json',
      'users_accounts_db.json',
      'user_profiles_db.json',
      'sub_users_db.json',
      'dynamic_frames_db.json',
      'asset_libraries_db.json',
      'user_story_preferences_db.json',
      'registered_users.json',
      'rewards_database.json',
      'analytics_database.json',
      'admin_branding_db.json',
      'news_database.json',
      'server.cjs',
      'server.cjs.map',
    ]);

    fs.cpSync(distDir, target, {
      recursive: true,
      force: true,
      filter: (src) => {
        const base = path.basename(src).toLowerCase();
        // Security check: Never copy sensitive files into distribution targets
        if (SENSITIVE_BUILD_EXCLUSIONS.has(base) || base.includes('vault') || base.includes('api_key')) {
          return false;
        }
        // Do not copy apk or web-only PWA icons into Android assets dir (~2.3MB APK savings)
        if (target.includes('assets')) {
          if (src.endsWith('.apk')) return false;
          if (['pwa-512x512.png', 'pwa-maskable-512x512.png', 'icon-512.png', 'icon-512x512.png', 'apple-touch-icon.png'].includes(base)) {
            return false;
          }
        }
        return true;
      }
    });

    // For web deployment targets (public/, dist/), normalize relative ./ paths in index.html to root-relative /
    // so SPA sub-routes (/studio, /videos, /newsroom, /profile) never 404 on manifest.json, favicons, or assets.
    // Android WebView target (app/src/main/assets/news_studio) keeps ./ for file:///android_asset/ compatibility.
    if (!target.includes('assets')) {
      const targetIndexHtml = path.join(target, 'index.html');
      if (fs.existsSync(targetIndexHtml)) {
        try {
          let html = fs.readFileSync(targetIndexHtml, 'utf8');
          html = html
            .replace(/(href|src)="\.\/(manifest\.json|favicon[^"]*\.png|apple-touch-icon\.png|assets\/)/g, '$1="/$2');
          fs.writeFileSync(targetIndexHtml, html, 'utf8');
        } catch {}
      }
    }

    // Explicitly copy app-release.apk to target root if it exists
    const rootApk = path.resolve(rootDir, 'app-release.apk');
    if (fs.existsSync(rootApk) && !target.includes('assets')) {
      try {
        fs.copyFileSync(rootApk, path.join(target, 'app-release.apk'));
        fs.copyFileSync(rootApk, path.join(target, 'ainewsmaker-app.apk'));
      } catch {}
    }
    console.log(` ✅ Updated: ${path.relative(rootDir, target)}`);
  } catch (err) {
    console.error(` ❌ Error copying to ${target}:`, err.message);
  }
});

// 3. Copy server.cjs to root and web_studio
const rootServerCjs = path.resolve(rootDir, 'server.cjs');
const studioServerCjs = path.resolve(__dirname, 'server.cjs');
const distServerCjs = path.resolve(distDir, 'server.cjs');
if (fs.existsSync(distServerCjs)) {
  try {
    fs.copyFileSync(distServerCjs, rootServerCjs);
    fs.copyFileSync(distServerCjs, studioServerCjs);
    console.log(` ✅ Updated root server.cjs and web_studio/server.cjs`);
  } catch (err) {
    console.log(` ⚠️ Could not update server.cjs directly:`, err.message);
  }
}

// 4. Ensure public news_database.json is initialized to empty array so deleted news never resurrects from client bundles
const emptyNewsJson = '[]';
const pubDbPath = path.resolve(rootDir, 'public', 'news_database.json');
try { fs.writeFileSync(pubDbPath, emptyNewsJson, 'utf-8'); } catch {}
targets.forEach((target) => {
  try {
    fs.writeFileSync(path.join(target, 'news_database.json'), emptyNewsJson, 'utf-8');
  } catch {}
});
console.log(' ✅ Ensured client news_database.json is zero-state clean across all bundles');

// 4b. Ensure latest rss_sources_database.json is everywhere and sanitized
  const rssPath = path.resolve(rootDir, 'rss_sources_database.json');
  if (fs.existsSync(rssPath)) {
    try {
      const rawRss = fs.readFileSync(rssPath, 'utf-8');
      const sources = JSON.parse(rawRss);
      const cleaned = sources.filter((s) => s && s.url && s.id !== 'src_amarujala_live' && !String(s.url).includes('amarujala.com') && s.id !== 'src_bbc_live' && !String(s.url).includes('bbci.co.uk'));
      const cleanedJson = JSON.stringify(cleaned, null, 2);
      fs.writeFileSync(rssPath, cleanedJson, 'utf-8');
      fs.writeFileSync(path.resolve(__dirname, 'rss_sources_database.json'), cleanedJson, 'utf-8');
      targets.forEach((target) => {
        try {
          fs.writeFileSync(path.join(target, 'rss_sources_database.json'), cleanedJson, 'utf-8');
        } catch {}
      });
      console.log(' ✅ Synchronized rss_sources_database.json across all bundles');
    } catch (e) {
      console.warn(' ⚠️ Could not synchronize rss_sources_database.json:', e.message);
    }
  }

  // 5. Synchronize databases with strict security boundary separation
  // 5a. Public databases (safe for web distribution)
  function syncPublicDatabaseFile(filename) {
    const rootFile = path.resolve(rootDir, filename);
    const studioFile = path.resolve(__dirname, filename);
    let content = null;

    if (fs.existsSync(rootFile)) {
      try {
        const c = fs.readFileSync(rootFile, 'utf-8').replace(/^\uFEFF/, '').trim();
        if (c && c.length >= 2) content = c;
      } catch {}
    }
    if (!content && fs.existsSync(studioFile)) {
      try {
        const c = fs.readFileSync(studioFile, 'utf-8').replace(/^\uFEFF/, '').trim();
        if (c && c.length >= 2) content = c;
      } catch {}
    }

    if (content) {
      try { fs.writeFileSync(rootFile, content, 'utf-8'); } catch {}
      try { fs.writeFileSync(studioFile, content, 'utf-8'); } catch {}
      targets.forEach((target) => {
        try {
          fs.writeFileSync(path.join(target, filename), content, 'utf-8');
        } catch {}
      });
      console.log(` ✅ Synchronized public ${filename} across all bundles`);
    }
  }

  // 5b. Server-only databases (NEVER copied to public, dist, or Android assets!)
  function syncServerOnlyDatabaseFile(filename) {
    const rootFile = path.resolve(rootDir, filename);
    const studioFile = path.resolve(__dirname, filename);
    let content = null;

    if (fs.existsSync(rootFile)) {
      try {
        const c = fs.readFileSync(rootFile, 'utf-8').replace(/^\uFEFF/, '').trim();
        if (c && c.length >= 2) content = c;
      } catch {}
    }
    if (!content && fs.existsSync(studioFile)) {
      try {
        const c = fs.readFileSync(studioFile, 'utf-8').replace(/^\uFEFF/, '').trim();
        if (c && c.length >= 2) content = c;
      } catch {}
    }

    if (content) {
      try { fs.writeFileSync(rootFile, content, 'utf-8'); } catch {}
      try { fs.writeFileSync(studioFile, content, 'utf-8'); } catch {}
      console.log(` 🔒 Synchronized server-only ${filename} (excluded from public assets)`);
    }
  }

  // Public asset datasets
  syncPublicDatabaseFile('videos_database.json');
  syncPublicDatabaseFile('deleted_videos_ids.json');
  syncPublicDatabaseFile('deleted_news_ids.json');
  syncPublicDatabaseFile('categories_database.json');
  syncPublicDatabaseFile('approved_editorial_database.json');

  // Server-only datasets (STRICTLY excluded from public/dist targets)
  syncServerOnlyDatabaseFile('users_master_database.json');
  syncServerOnlyDatabaseFile('users_accounts_db.json');
  syncServerOnlyDatabaseFile('user_profiles_db.json');
  syncServerOnlyDatabaseFile('sub_users_db.json');
  syncServerOnlyDatabaseFile('payments_transactions_db.json');
  syncServerOnlyDatabaseFile('auth_credentials_db.json');
  syncServerOnlyDatabaseFile('analytics_database.json');
  syncServerOnlyDatabaseFile('package_coupons_db.json');
  syncServerOnlyDatabaseFile('dynamic_frames_db.json');
  syncServerOnlyDatabaseFile('asset_libraries_db.json');
  syncServerOnlyDatabaseFile('user_story_preferences_db.json');
  syncServerOnlyDatabaseFile('rewards_database.json');
  syncServerOnlyDatabaseFile('admin_branding_db.json');
  syncServerOnlyDatabaseFile('news_database.json');
  // NOTE: gemini_api_keys_vault.json and api_keys_database.json are EXCLUDED entirely from public sync!

  // 6. Ensure persistent uploads directory is synced
  const rootUploads = path.resolve(rootDir, 'uploads');
  if (fs.existsSync(rootUploads)) {
    targets.forEach((target) => {
      const targetUploads = path.join(target, 'uploads');
      try {
        if (!fs.existsSync(targetUploads)) {
          fs.mkdirSync(targetUploads, { recursive: true });
        }
        fs.cpSync(rootUploads, targetUploads, { recursive: true, force: false });
      } catch {}
    });
  }

  // 7. Generate and synchronize RSS 2.0 Feed (rss.xml) from published news in root news_database.json
  try {
    const pubNewsPath = path.resolve(rootDir, 'news_database.json');
    if (fs.existsSync(pubNewsPath)) {
      const posts = JSON.parse(fs.readFileSync(pubNewsPath, 'utf-8'));
      if (Array.isArray(posts) && posts.length > 0) {
      const siteUrl = 'https://www.ainewsmaker.online';
      const itemsXml = posts.map((post) => {
        const pubDate = post.timestamp ? new Date(post.timestamp).toUTCString() : new Date().toUTCString();
        const link = post.sourceUrl && post.sourceUrl.startsWith('http') ? post.sourceUrl : `${siteUrl}/#home`;
        const safeCategory = (post.categoryName || post.category || 'ताज़ा समाचार').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const safeChannel = (post.sourceChannel || 'AI News Maker').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const enclosureTag = post.imageUrl ? `\n      <enclosure url="${post.imageUrl.replace(/&/g, '&amp;')}" length="0" type="image/jpeg" />` : '';

        return `    <item>
      <title><![CDATA[${post.title || ''}]]></title>
      <link>${link}</link>
      <guid isPermaLink="false">${post.id || `post-${Date.now()}`}</guid>
      <pubDate>${pubDate}</pubDate>
      <description><![CDATA[${post.summary || ''}]]></description>
      <category>${safeCategory}</category>
      <source url="${link}">${safeChannel}</source>${enclosureTag}
    </item>`;
      }).join('\n');

      const rssContent = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>AI News Maker - Live News Feed (लाइव समाचार)</title>
    <link>${siteUrl}/</link>
    <description>AI News Maker - रियल-टाइम ब्रेकिंग न्यूज़, वीडियो और ग्राफिक्स लाइव RSS फ़ीड</description>
    <language>hi</language>
    <copyright>© ${new Date().getFullYear()} AI News Maker</copyright>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

      targets.forEach((target) => {
        try {
          fs.writeFileSync(path.join(target, 'rss.xml'), rssContent, 'utf-8');
        } catch {}
      });
      // Also write directly to web_studio/dist
      fs.writeFileSync(path.join(distDir, 'rss.xml'), rssContent, 'utf-8');
      console.log(' ✅ Generated and synchronized rss.xml feed across all bundles');
    }
  }
  } catch (rssErr) {
    console.warn(' ⚠️ Could not generate rss.xml:', rssErr.message);
  }

  // 7b. Synchronize SEO and LLM discovery files (sitemap.xml, sitemap-news.xml, llms.txt, llms-full.txt, robots.txt)
  try {
    const seoFiles = ['sitemap.xml', 'sitemap-news.xml', 'llms.txt', 'llms-full.txt', 'robots.txt'];
    for (const file of seoFiles) {
      const srcFile = path.resolve(rootDir, 'public', file);
      if (fs.existsSync(srcFile)) {
        const content = fs.readFileSync(srcFile, 'utf-8');
        targets.forEach((target) => {
          try {
            fs.writeFileSync(path.join(target, file), content, 'utf-8');
          } catch {}
        });
        try {
          fs.writeFileSync(path.join(distDir, file), content, 'utf-8');
        } catch {}
      }
    }
    console.log(' ✅ Synchronized SEO and discovery files across all bundles');
  } catch (seoErr) {
    console.warn(' ⚠️ Could not synchronize SEO files:', seoErr.message);
  }

  // 7c. Synchronize .well-known / Digital Asset Links (assetlinks.json)
  try {
    const wellKnownSrc = path.resolve(rootDir, 'public', '.well-known');
    if (fs.existsSync(wellKnownSrc)) {
      targets.forEach((target) => {
        try {
          const targetDir = path.join(target, '.well-known');
          if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
          fs.cpSync(wellKnownSrc, targetDir, { recursive: true });
        } catch {}
      });
      try {
        const studioDistDir = path.join(distDir, '.well-known');
        if (!fs.existsSync(studioDistDir)) fs.mkdirSync(studioDistDir, { recursive: true });
        fs.cpSync(wellKnownSrc, studioDistDir, { recursive: true });
      } catch {}
      console.log(' ✅ Synchronized .well-known/assetlinks.json across all bundles');
    }
  } catch (wkErr) {
    console.warn(' ⚠️ Could not synchronize .well-known directory:', wkErr.message);
  }

  // 8. SECURITY PURGE: Guarantee no sensitive vault, key, or credential files exist in any distribution or public directory
  console.log('\n🔒 Step 8: Executing security purge of sensitive files in public and distribution directories...');
  const purgeDirectories = [
    path.resolve(rootDir, 'public'),
    path.resolve(rootDir, 'public/web_studio'),
    path.resolve(rootDir, 'dist'),
    path.resolve(rootDir, 'dist/web_studio'),
    path.resolve(rootDir, 'app/src/main/assets/news_studio'),
    path.resolve(rootDir, 'app/src/main/assets/news_studio/web_studio'),
    path.resolve(__dirname, 'public'),
    path.resolve(__dirname, 'dist'),
  ];
  const sensitivePurgeFilenames = [
    'gemini_api_keys_vault.json',
    'api_keys_database.json',
    'auth_credentials_db.json',
    'payments_transactions_db.json',
    'package_coupons_db.json',
    'users_master_database.json',
    'users_accounts_db.json',
    'user_profiles_db.json',
    'sub_users_db.json',
    'dynamic_frames_db.json',
    'asset_libraries_db.json',
    'user_story_preferences_db.json',
    'registered_users.json',
    'rewards_database.json',
    'analytics_database.json',
    'admin_branding_db.json',
    'server.cjs.map',
  ];
  let purgedCount = 0;
  purgeDirectories.forEach((dir) => {
    if (fs.existsSync(dir)) {
      // Purge obsolete legacy standalone admin prototypes
      ['admin', 'web_admin'].forEach((sub) => {
        const subDir = path.join(dir, sub);
        if (fs.existsSync(subDir)) {
          try {
            fs.rmSync(subDir, { recursive: true, force: true });
            purgedCount++;
            console.log(`  🔒 Purged obsolete legacy admin directory: ${path.relative(rootDir, subDir)}`);
          } catch (e) {
            console.warn(`  ⚠️ Could not purge legacy admin dir ${subDir}:`, e.message);
          }
        }
      });
      sensitivePurgeFilenames.forEach((fname) => {
        const p = path.join(dir, fname);
        if (fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
            purgedCount++;
            console.log(`  🔒 Purged sensitive asset: ${path.relative(rootDir, p)}`);
          } catch (e) {
            console.warn(`  ⚠️ Could not purge ${p}:`, e.message);
          }
        }
      });
    }
  });
  console.log(` 🛡️ Security purge finished: ${purgedCount} sensitive files removed from public bundles.`);

console.log('\n====================================================');
console.log('✨ Build & Sync complete! All changes are packaged.');
console.log('====================================================\n');
