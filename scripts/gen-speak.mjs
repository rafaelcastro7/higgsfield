// Quick test: generate a speak asset and poll to completion
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';
const AVATAR_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Auth
const authResp = await fetch(`${BASE}/api/auth/guest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'loop-test' }),
});
const { token } = await authResp.json();
console.log('Token:', token.slice(0, 20) + '...');

// Generate
const genResp = await fetch(`${BASE}/api/generate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({
    kind: 'speak',
    prompt: 'Welcome to Higgsfield. Your AI creative studio for professional video, image, and audio content.',
    initImage: AVATAR_PNG,
  }),
});
const { jobId } = await genResp.json();
console.log('Job:', jobId);

// Poll
for (let i = 0; i < 30; i++) {
  await sleep(3000);
  const r = await fetch(`${BASE}/api/jobs/${jobId}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json();
  console.log(`[${i+1}] status=${j.status} mime=${j.mime || '-'} engine=${j.engine || '-'}`);
  if (j.error) console.log('  error:', j.error);
  if (j.status === 'done') {
    if (j.base64) {
      const buf = Buffer.from(j.base64, 'base64');
      const ext = j.mime?.includes('mp4') ? 'mp4' : j.mime?.includes('mp3') ? 'mp3' : 'bin';
      const outPath = `/tmp/speak-result.${ext}`;
      writeFileSync(outPath, buf);
      console.log(`✓ Written ${buf.length} bytes (${(buf.length/1024).toFixed(1)} KB) -> ${outPath}`);
    }
    break;
  }
  if (j.status === 'error') break;
}
