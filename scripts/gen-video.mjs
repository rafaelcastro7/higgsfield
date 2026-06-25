import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';

const { token } = await (await fetch(`${BASE}/api/auth/guest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'loop-test' }),
})).json();

const { jobId } = await (await fetch(`${BASE}/api/generate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({
    kind: 'video',
    prompt: 'cinematic dolly shot through a misty mountain valley at golden hour, smooth camera movement',
  }),
})).json();
console.log('Video job:', jobId);
console.log('Polling (may take 2-7 min for LTX-Video on Pascal)...');

const start = Date.now();
for (let i = 0; i < 120; i++) {
  await sleep(5000);
  const r = await fetch(`${BASE}/api/jobs/${jobId}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json();
  const elapsed = Math.round((Date.now() - start) / 1000);
  console.log(`[${elapsed}s] status=${j.status} engine=${j.asset?.model || j.error || '-'}`);
  if (j.status === 'done') {
    const url = j.asset?.url;
    if (url) {
      const mediaResp = await fetch(`http://localhost:8787${url}`);
      const buf = Buffer.from(await mediaResp.arrayBuffer());
      writeFileSync('/tmp/video-result.mp4', buf);
      console.log(`✓ Video: ${buf.length} bytes (${(buf.length/1024/1024).toFixed(2)} MB) -> /tmp/video-result.mp4`);
    }
    break;
  }
  if (j.status === 'error') { console.log('ERROR:', j.error); break; }
}
