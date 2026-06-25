import { expect, test, type Page } from '@playwright/test';

// When E2E_LIVE=1, use the already-running real stack. Default isolated mode
// uses placeholder generation and verifies all studio kinds without GPU.
const LIVE = process.env.E2E_LIVE === '1';
const GEN_TIMEOUT = LIVE ? 600_000 : 45_000;
const GEN_TEST_TIMEOUT = LIVE ? 1_800_000 : 120_000;

const PNG_FIXTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lzZsNwAAAABJRU5ErkJggg==',
  'base64'
);

type StudioKind = 'image' | 'video' | 'speak' | 'music' | 'edit' | 'enhance' | 'threed' | 'vision';

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function openCreate(page: Page, tab: string) {
  await page.goto(`/create?tab=${tab}`);
  await expect(page.getByText(/credits/i).first()).toBeVisible();
}

async function uploadImage(page: Page) {
  await page.locator('input[type="file"]').setInputFiles({
    name: 'fixture.png',
    mimeType: 'image/png',
    buffer: PNG_FIXTURE,
  });
  await expect(page.locator('img[alt="upload"]')).toBeVisible();
}

async function generate(page: Page, kind: StudioKind, prompt: string) {
  await openCreate(page, kind);

  if (kind === 'speak' || kind === 'edit' || kind === 'enhance' || kind === 'vision') {
    await uploadImage(page);
  }

  await page.locator('textarea').fill(prompt);

  // Disable Ollama prompt-enhancement so E2E stays deterministic and fast.
  const promptEnhancer = page.getByRole('button', { name: /Enhance prompt with local AI/i });
  if (await promptEnhancer.count()) {
    const active = await promptEnhancer.first().evaluate((el) => el.className.includes('bg-brand/10'));
    if (active) await promptEnhancer.first().click();
  }

  const button = page.getByRole('button', { name: /Generate/i });
  await expect(button).toBeEnabled();
  await button.click();

  await expect(page.locator('[data-testid="media-result"]')).toBeVisible({
    timeout: GEN_TIMEOUT,
  });
}

test('main routes render without browser errors', async ({ page }) => {
  const errors = collectConsoleErrors(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Turn ideas, images, and prompts into/i })).toBeVisible();

  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: /Created by the community/i })).toBeVisible();
  await expect(page.locator('img, video').first()).toBeVisible();

  await page.goto('/library');
  await expect(page.getByRole('heading', { name: /Your Library/i })).toBeVisible();

  expect(errors).toEqual([]);
});

test('explore gallery renders media and opens a lightbox on click', async ({ page }) => {
  const errors = collectConsoleErrors(page);

  await page.goto('/explore');
  const firstTile = page.locator('.columns-2 > div').first();
  await expect(firstTile).toBeVisible();

  const broken = await page.evaluate(() =>
    [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length
  );
  expect(broken).toBe(0);

  await firstTile.click();
  await expect(page.getByRole('button', { name: /Save/i })).toBeVisible();

  expect(errors).toEqual([]);
});

test('create page normalizes invalid tabs and guards required inputs', async ({ page }) => {
  const errors = collectConsoleErrors(page);

  await openCreate(page, 'not-a-real-tab');
  await expect(page).toHaveURL(/tab=image/);
  await expect(page.getByText('Unexpected Application Error')).toHaveCount(0);

  await openCreate(page, 'vision');
  await uploadImage(page);

  const visionButton = page.getByRole('button', { name: /Generate/i });
  await expect(visionButton).toBeDisabled();

  await page.getByRole('button', { name: 'Describe Scene' }).click();
  await expect(visionButton).toBeEnabled();

  await openCreate(page, 'enhance');
  const enhanceButton = page.getByRole('button', { name: /Generate/i });
  await expect(enhanceButton).toBeDisabled();
  await uploadImage(page);
  await expect(enhanceButton).toBeEnabled();

  const expectedTabs = ['Image', 'Video', 'Voice', 'Music', 'Edit', 'Enhance', '3D', 'Vision'];
  for (const label of expectedTabs) {
    await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test('generates assets for every studio mode', async ({ page }) => {
  test.setTimeout(GEN_TEST_TIMEOUT);

  const errors = collectConsoleErrors(page);

  const allCases: Array<[StudioKind, string]> = [
    ['image', 'e2e cinematic portrait'],
    ['video', 'e2e dolly shot at sunrise'],
    ['speak', 'e2e avatar says hello'],
    ['music', 'e2e warm jazz cue'],
    ['edit', 'e2e neon city background'],
    ['enhance', 'e2e upscale reference'],
    ['threed', 'e2e futuristic helmet mesh'],
    ['vision', 'e2e describe composition'],
  ];

  const cases = LIVE
    ? allCases.filter(([k]) => k === 'image' || k === 'edit' || k === 'enhance')
    : allCases;

  for (const [kind, prompt] of cases) {
    await generate(page, kind, prompt);
  }

  await page.goto('/library');
  for (const [, prompt] of cases) {
    await expect(page.locator(`img[alt="${prompt}"]`).first()).toBeVisible();
  }

  expect(errors).toEqual([]);
});
