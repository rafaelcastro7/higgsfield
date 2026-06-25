// Screenshot OUR clone (localhost:5173) for side-by-side comparison with the
// real Higgsfield reference shots. Outputs to reference/clone-shots/.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../../reference/clone-shots');
mkdirSync(OUT, { recursive: true });

const BASE = 'http://localhost:5173';
const ROUTES = [
  ['home', '/'],
  ['explore', '/explore'],
  ['create-image', '/create?tab=image'],
  ['create-video', '/create?tab=video'],
  ['pricing', '/pricing'],
  ['library', '/library'],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const [name, path] of ROUTES) {
  try {
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: true });
    console.log('shot', name);
  } catch (e) {
    console.log('FAIL', name, String(e).slice(0, 80));
  }
}
await browser.close();
console.log('CLONE_SHOTS_DONE');
