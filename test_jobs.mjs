async function run() {
  console.log("1. Authenticating as guest...");
  const authRes = await fetch('http://localhost:8787/api/auth/guest', { method: 'POST' });
  const { token } = await authRes.json();
  
  const kinds = ['image', 'video', 'music', 'threed'];
  for (const kind of kinds) {
    console.log(`\n--- Testing ${kind.toUpperCase()} ---`);
    const body = { kind, prompt: `A beautiful minimalist test for ${kind}, cinematic lighting, highly detailed` };
    const res = await fetch('http://localhost:8787/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(body)
    });
    
    if (!res.ok) {
      console.error(`Failed to start ${kind}:`, await res.text());
      continue;
    }
    
    const { jobId } = await res.json();
    console.log(`Started job: ${jobId}`);
    
    // Poll
    while (true) {
      const pollRes = await fetch(`http://localhost:8787/api/jobs/${jobId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const job = await pollRes.json();
      if (job.status === 'completed') {
        console.log(`[SUCCESS] ${kind} completed! Asset URL:`, job.asset?.url);
        break;
      }
      if (job.status === 'failed') {
        console.error(`[FAILED] ${kind} failed! Error:`, job.error);
        break;
      }
      console.log(`...status: ${job.status}`);
      await new Promise(r => setTimeout(r, 4000));
    }
    console.log(`Waiting 10s for VRAM to cool down before next test...`);
    await new Promise(r => setTimeout(r, 10000));
  }
}

run();
