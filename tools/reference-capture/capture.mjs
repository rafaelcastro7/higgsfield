// Reference-capture for the higgsfield.ai clone.
// Logs into Rafael's OWN account (authorized) and captures UI screenshots,
// MHTML offline bundles, and reconstructed HTML files with local assets.
//
// Usage:
//   node capture.mjs              -> login (manual fallback for OTP/captcha) + capture
//   node capture.mjs --capture-only  -> skip login attempt, reuse persistent session
//

import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, basename } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REF_DIR = resolve(__dirname, '../../reference');
const SHOTS = resolve(REF_DIR, 'shots');
const HTML = resolve(REF_DIR, 'html');
const ASSETS_DIR = resolve(REF_DIR, 'assets');

mkdirSync(SHOTS, { recursive: true });
mkdirSync(HTML, { recursive: true });
mkdirSync(ASSETS_DIR, { recursive: true });

const captureOnly = process.argv.includes('--capture-only');

let creds = { email: '', password: '' };
try {
  creds = JSON.parse(readFileSync(resolve(REF_DIR, '.secret.json'), 'utf8'));
} catch {
  console.log('[warn] no .secret.json — will rely on manual login in the window');
}

const BASE = 'https://higgsfield.ai';

const ROUTES = [
  ['home', '/'],
  ['soul', '/soul'],
  ['soul-intro', '/soul-intro'],
  ['pricing', '/pricing'],
  ['create', '/create'],
  ['generate', '/generate'],
  ['image', '/image'],
  ['video', '/video'],
  ['speak', '/speak'],
  ['lipsync', '/lipsync'],
  ['canvas', '/canvas'],
  ['community', '/community'],
  ['explore', '/explore'],
  ['library', '/library'],
  ['profile', '/profile'],
  ['presets', '/presets'],
  ['supercomputer', '/supercomputer'],
  ['mcp', '/mcp'],
  ['marketing-studio_product', '/marketing-studio/product'],
  ['ai-influencer-studio', '/ai-influencer-studio'],
  ['apps', '/apps'],
  ['nano-banana-pro', '/nano-banana-pro'],
  ['marketing-studio', '/marketing-studio'],
  ['viral-presets', '/viral-presets'],
  ['gpt-image-2-community', '/gpt-image-2-community'],
  ['canvas-intro', '/canvas-intro'],
  ['marketing-studio-community', '/marketing-studio-community'],
  ['seedance-2-community', '/seedance-2-community'],
  ['original-series', '/original-series'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function isLoggedIn(page) {
  try {
    const signin = await page.$('text=/^(sign in|log in|sign up|get started)$/i');
    if (!signin) return true;
    const avatar = await page.$('[class*="avatar" i], img[alt*="avatar" i]');
    return !!avatar;
  } catch {
    return false;
  }
}

async function tryLogin(page) {
  console.log('[login] navigating to home...');
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3000);

  if (await isLoggedIn(page)) {
    console.log('[login] already logged in (persistent session). Skipping.');
    return true;
  }

  const loginTriggers = [
    'text=/^(log in|sign in)$/i',
    'a[href*="login" i]',
    'a[href*="signin" i]',
    'button:has-text("Sign in")',
    'button:has-text("Log in")',
  ];
  for (const sel of loginTriggers) {
    const el = await page.$(sel);
    if (el) {
      console.log('[login] clicking auth trigger:', sel);
      await el.click().catch(() => {});
      await sleep(2500);
      break;
    }
  }

  try {
    const emailInput = await page.$('input[type="email" i], input[name*="email" i], input[placeholder*="email" i]');
    if (emailInput && creds.email) {
      await emailInput.fill(creds.email);
      console.log('[login] filled email');
      const cont = await page.$('button:has-text("Continue"), button[type="submit"]');
      const pwInput = await page.$('input[type="password" i]');
      if (!pwInput && cont) { await cont.click().catch(() => {}); await sleep(2000); }
      const pw = await page.$('input[type="password" i]');
      if (pw && creds.password) {
        await pw.fill(creds.password);
        console.log('[login] filled password');
        const submit = await page.$('button[type="submit"], button:has-text("Log in"), button:has-text("Sign in"), button:has-text("Continue")');
        if (submit) await submit.click().catch(() => {});
      }
    }
  } catch (e) {
    console.log('[login] form fill error:', e.message);
  }

  console.log('\n  >>> If a captcha / OTP / Google login appears, complete it IN THE BROWSER WINDOW now. <<<\n');
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    if (await isLoggedIn(page)) {
      console.log('[login] success.');
      return true;
    }
    await sleep(4000);
  }
  return false;
}

async function discoverLinks(page) {
  try {
    const hrefs = await page.$$eval('a[href^="/"]', (as) =>
      Array.from(new Set(as.map((a) => a.getAttribute('href')))).filter(Boolean)
    );
    return hrefs
      .filter((h) => h && h.length < 40 && !h.includes('?') && h.split('/').length <= 3)
      .slice(0, 40);
  } catch {
    return [];
  }
}

async function downloadAsset(page, url) {
  try {
    // Sanitize filename to avoid filesystem issues
    let cleanPathname = new URL(url).pathname;
    if (cleanPathname === '/' || cleanPathname === '') {
      cleanPathname = '/index.html';
    }
    const cleanBasename = basename(cleanPathname);
    const filename = cleanBasename.replace(/[^a-zA-Z0-9\._-]/g, '_');
    if (!filename) return null;

    const dest = resolve(ASSETS_DIR, filename);
    if (existsSync(dest)) return filename; // skip if cached

    console.log(`  [asset] downloading: ${filename}`);
    const response = await page.context().request.get(url);
    if (response.status() === 200) {
      const buffer = await response.body();
      writeFileSync(dest, buffer);
      return filename;
    }
  } catch (e) {
    // Silently ignore asset download failures (e.g. tracking scripts, CDN errors)
  }
  return null;
}

async function capture(page, name, path) {
  const url = path.startsWith('http') ? path : BASE + path;
  try {
    console.log('[cloning]', name, '->', url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await sleep(3000);

    // Scroll to lazy-load images and styles
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 100));
      }
      window.scrollTo(0, 0);
    });
    await sleep(1500);

    const safe = name.replace(/[^a-z0-9_-]/gi, '_');

    // 1. Capture PNG Screenshot
    await page.screenshot({ path: resolve(SHOTS, safe + '.png'), fullPage: true }).catch(async () => {
      await page.screenshot({ path: resolve(SHOTS, safe + '.png') });
    });

    // 2. Capture MHTML (perfect single-file snapshot)
    try {
      const client = await page.context().newCDPSession(page);
      await client.send('Page.enable');
      const { data } = await client.send('Page.captureSnapshot', { format: 'mhtml' });
      writeFileSync(resolve(HTML, safe + '.mhtml'), data, 'utf8');
      await client.detach();
    } catch (e) {
      console.log(`  [warn] CDP MHTML snapshot failed for ${name}:`, e.message);
    }

    // 3. Extract stylesheets and images for clean local HTML reference
    const resources = await page.evaluate(() => {
      const list = [];
      document.querySelectorAll('link[rel="stylesheet"]').forEach((el) => {
        const href = el.getAttribute('href');
        if (href && !href.startsWith('data:')) {
          list.push({ type: 'css', url: el.href, attributeValue: href });
        }
      });
      document.querySelectorAll('img').forEach((el) => {
        const src = el.getAttribute('src');
        if (src && !src.startsWith('data:')) {
          list.push({ type: 'img', url: el.src, attributeValue: src });
        }
      });
      return list;
    });

    // 4. Download each resource and rewrite in the page DOM
    for (const res of resources) {
      const localName = await downloadAsset(page, res.url);
      if (localName) {
        await page.evaluate(({ type, oldValue, newValue }) => {
          if (type === 'css') {
            const el = document.querySelector(`link[rel="stylesheet"][href="${oldValue}"]`);
            if (el) el.setAttribute('href', newValue);
          } else {
            const el = document.querySelector(`img[src="${oldValue}"]`);
            if (el) el.setAttribute('src', newValue);
          }
        }, { type: res.type, oldValue: res.attributeValue, newValue: '../assets/' + localName });
      }
    }

    // 5. Save the final rewritten HTML structure
    const html = await page.content();
    writeFileSync(resolve(HTML, safe + '.html'), html, 'utf8');

  } catch (e) {
    console.log('[cloning failed]', name, e.message);
  }
}

(async () => {
  const ctx = await chromium.launchPersistentContext(resolve(__dirname, '.userdata'), {
    headless: false,
    viewport: { width: 1536, height: 864 },
    locale: 'en-US',
    args: ['--disable-blink-features=AutomationControlled'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage());

  let ok = true;
  if (!captureOnly) ok = await tryLogin(page);
  else {
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await sleep(2500);
  }

  // Auto-discover links and merge with ROUTES
  const discovered = await discoverLinks(page);
  const seen = new Set(ROUTES.map((r) => r[1]));
  for (const d of discovered) {
    if (!seen.has(d)) {
      ROUTES.push([d.replace(/\//g, '_').replace(/^_/, '') || 'root', d]);
      seen.add(d);
    }
  }

  console.log(`[capture] Starting clone of ${ROUTES.length} routes (active session: ${ok})`);
  for (const [name, path] of ROUTES) {
    await capture(page, name, path);
  }

  console.log('\n[done] Clone complete! Saved:');
  console.log(`  - PNG Screenshots: ${SHOTS}`);
  console.log(`  - MHTML Offline Snapshots: ${HTML}/*.mhtml`);
  console.log(`  - HTML Files: ${HTML}/*.html`);
  console.log(`  - Downloaded Assets: ${ASSETS_DIR}`);
  await sleep(2000);
  await ctx.close();
  process.exit(0);
})();
