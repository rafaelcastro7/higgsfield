import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';
const AVATAR_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const { token } = await (await fetch(`${BASE}/api/auth/guest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'loop-test' }),
})).json();

const { jobId } = await (await fetch(`${BASE}/api/generate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({
    kind: 'speak',
    prompt: 'Welcome to Higgsfield. Your AI creative studio for professional content.',
    initImage: AVATAR_PNG,
  }),
})).json();
console.log('Job:', jobId);

await sleep(4000);
const r = await fetch(`${BASE}/api/jobs/${jobId}`, { headers: { Authorization: `Bearer ${token}` } });
const j = await r.json();
console.log('Full response:', JSON.stringify(j, null, 2).slice(0, 1000));
