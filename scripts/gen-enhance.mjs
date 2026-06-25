// Test: generate an image, then enhance it with ESRGAN-4x, compare dimensions
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync, readFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';

const { token } = await (await fetch(`${BASE}/api/auth/guest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'loop-test' }),
})).json();
console.log('Auth ok');

async function generate(body, label) {
  const { jobId } = await (await fetch(`${BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })).json();
  console.log(`${label} job: ${jobId}`);

  for (let i = 0; i < 120; i++) {
    await sleep(5000);
    const j = await (await fetch(`${BASE}/api/jobs/${jobId}`, { headers: { Authorization: `Bearer ${token}` } })).json();
    const elapsed = (i + 1) * 5;
    console.log(`  [${elapsed}s] ${j.status} model=${j.asset?.model || '-'} err=${j.error || '-'}`);
    if (j.status === 'done') return j.asset;
    if (j.status === 'error') throw new Error(j.error);
  }
  throw new Error('timeout');
}

// Step 1: Generate a small image
console.log('\n=== Step 1: Generate image ===');
const imgAsset = await generate({
  kind: 'image',
  prompt: 'portrait of a young woman, sharp details, studio lighting, clean background',
}, 'Image');

console.log(`Image: ${imgAsset.url} (${imgAsset.width}×${imgAsset.height})`);

// Fetch the image and base64 encode it
const imgResp = await fetch(`${BASE}${imgAsset.url}`);
const imgBuf = Buffer.from(await imgResp.arrayBuffer());
writeFileSync('e:/Documents/PROYECTOS/higgsfield/scripts/test-before.png', imgBuf);
console.log(`Saved original: ${imgBuf.length} bytes`);
const imgB64 = imgBuf.toString('base64');

// Step 2: Enhance it
console.log('\n=== Step 2: Enhance with ESRGAN-4x ===');
const enhancedAsset = await generate({
  kind: 'enhance',
  enhanceMode: 'upscale-4x',
  initImage: imgB64,
}, 'Enhance');

console.log(`Enhanced: ${enhancedAsset.url} (${enhancedAsset.width}×${enhancedAsset.height})`);

// Fetch and save
const outResp = await fetch(`${BASE}${enhancedAsset.url}`);
const outBuf = Buffer.from(await outResp.arrayBuffer());
writeFileSync('e:/Documents/PROYECTOS/higgsfield/scripts/test-after.png', outBuf);

console.log(`\n=== Summary ===`);
console.log(`Before: ${imgBuf.length} bytes  ${imgAsset.width}×${imgAsset.height}`);
console.log(`After:  ${outBuf.length} bytes  ${enhancedAsset.width}×${enhancedAsset.height}`);
const ratio = (enhancedAsset.width / imgAsset.width).toFixed(1);
console.log(`Scale factor: ${ratio}×`);
