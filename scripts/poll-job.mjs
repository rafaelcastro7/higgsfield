// Usage: node poll-job.mjs <jobId> <token>
import { setTimeout as sleep } from 'node:timers/promises';

const [,, jobId, token] = process.argv;
if (!jobId || !token) { console.error('Usage: node poll-job.mjs <jobId> <token>'); process.exit(1); }

for (let i = 0; i < 30; i++) {
  await sleep(3000);
  const r = await fetch(`http://localhost:8787/api/jobs/${jobId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const j = await r.json();
  console.log(`[${i+1}] status=${j.status} mime=${j.mime||'-'} engine=${j.engine||'-'} err=${j.error||'-'}`);
  if (j.status === 'done' || j.status === 'error') {
    if (j.base64) {
      const bytes = Buffer.from(j.base64, 'base64');
      console.log(`base64 decoded: ${bytes.length} bytes (${(bytes.length/1024).toFixed(1)} KB)`);
      // Write to temp file
      import('node:fs').then(fs => fs.writeFileSync('/tmp/speak-out.' + (j.mime?.split('/')[1]||'bin'), bytes));
      console.log('Written to /tmp/speak-out.*');
    }
    break;
  }
}
