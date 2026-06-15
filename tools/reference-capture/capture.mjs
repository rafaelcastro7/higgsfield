// Reference-capture for the higgsfield.ai clone.
// Logs into Rafael's OWN account (authorized) and captures UI screenshots + HTML
// structure for faithful replication. NOT for bulk content/model extraction.
//
// Usage:
//   node capture.mjs              -> login (manual fallback for OTP/captcha) + capture
//   node capture.mjs --capture-only  -> skip login attempt, reuse persistent session
//
// Security: reads creds from ../../reference/.secret.json. Delete that file after.

import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REF_DIR = resolve(__dirname, '../../reference');
const SHOTS = resolve(REF_DIR, 'shots');
const HTML = resolve(REF_DIR, 'html');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(HTML, { recursive: true });

const captureOnly = process.argv.includes('--capture-only');

let creds = { email: '', password: '' };
try {
  creds = JSON.parse(readFileSync(resolve(REF_DIR, '.secret.json'), 'utf8'));
} catch {
  console.log('[warn] no .secret.json — will rely on manual login in the window');
}

const BASE = 'https://higgsfield.ai';

// Known + guessed routes. The script also auto-discovers links from the home page.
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
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function isLoggedIn(page) {
  // Heuristic: logged-in pages usually lack a visible "Sign in"/"Log in" CTA
  // and expose credit balance / avatar. Be permissive.
  try {
    const signin = await page.$(
      'text=/^(sign in|log in|sign up|get started)$/i'
    );
    if (!signin) return true;
    // also check for an avatar/account button
    const avatar = await page.$('[class*="avatar" i], img[alt*="avatar" i]');
    return !!avatar;
  } catch {
    return false;
  }
}

async function tryLogin(page) {
  console.log('[login] navigating to home...');
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3000); // let Cloudflare settle

  if (await isLoggedIn(page)) {
    console.log('[login] already logged in (persistent session). Skipping.');
    return true;
  }

  // Open the auth UI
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

  // Try to fill email/password if a form is present
  try {
    const emailInput = await page.$('input[type="email" i], input[name*="email" i], input[placeholder*="email" i]');
    if (emailInput && creds.email) {
      await emailInput.fill(creds.email);
      console.log('[login] filled email');
      // Some flows reveal password after "continue"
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
    } else {
      console.log('[login] no email field found (maybe OAuth-only / Cloudflare). Manual login needed.');
    }
  } catch (e) {
    console.log('[login] form fill error:', e.message);
  }

  // Wait for manual completion (OTP / captcha / Google OAuth) up to 5 min
  console.log('\n  >>> If a captcha / OTP / Google login appears, complete it IN THE BROWSER WINDOW now. <<<\n');
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    if (await isLoggedIn(page)) {
      console.log('[login] success.');
      return true;
    }
    await sleep(4000);
  }
  console.log('[login] timed out waiting for login. You can re-run with --capture-only after logging in manually.');
  return false;
}

async function discoverLinks(page) {
  try {
    const hrefs = await page.$$eval('a[href^="/"]', (as) =>
      Array.from(new Set(as.map((a) => a.getAttribute('href')))).filter(Boolean)
    );
    // keep short, top-level-ish routes
    return hrefs
      .filter((h) => h && h.length < 40 && !h.includes('?') && h.split('/').length <= 3)
      .slice(0, 40);
  } catch {
    return [];
  }
}

async function capture(page, name, path) {
  const url = path.startsWith('http') ? path : BASE + path;
  try {
    console.log('[shot]', name, '->', url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await sleep(2500);
    // scroll to trigger lazy media
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await sleep(1200);
    const safe = name.replace(/[^a-z0-9_-]/gi, '_');
    await page.screenshot({ path: resolve(SHOTS, safe + '.png'), fullPage: true }).catch(async () => {
      // fullPage can fail on huge pages; fallback to viewport
      await page.screenshot({ path: resolve(SHOTS, safe + '.png') });
    });
    const html = await page.content();
    writeFileSync(resolve(HTML, safe + '.html'), html, 'utf8');
  } catch (e) {
    console.log('[shot] failed', name, e.message);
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

  // discover + merge routes
  const discovered = await discoverLinks(page);
  const seen = new Set(ROUTES.map((r) => r[1]));
  for (const d of discovered) if (!seen.has(d)) { ROUTES.push([d.replace(/\//g, '_').replace(/^_/, '') || 'root', d]); seen.add(d); }

  console.log(`[capture] ${ROUTES.length} routes to grab (logged in: ${ok})`);
  for (const [name, path] of ROUTES) {
    await capture(page, name, path);
  }

  console.log('\n[done] screenshots in reference/shots, html in reference/html');
  console.log('Close the browser window or wait 10s...');
  await sleep(10000);
  await ctx.close();
  process.exit(0);
})();
