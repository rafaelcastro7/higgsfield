// Test if edge-tts is accessible from Node.js spawn
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

const OUT = '/tmp/edge-test.mp3';

function run(cmd, args) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { env: process.env });
    let err = '';
    p.stderr.on('data', d => err += d);
    p.stdout.on('data', d => process.stdout.write(d));
    p.on('error', e => rej(e));
    p.on('close', code => code === 0 ? res() : rej(new Error(`${cmd} exit ${code}: ${err.slice(-300)}`)));
  });
}

console.log('PATH:', process.env.PATH?.split(':').slice(0, 5).join(', '), '...');

try {
  await run('edge-tts', ['--voice', 'en-US-JennyNeural', '--text', 'Test audio from Node.js spawn.', '--write-media', OUT]);
  const size = statSync(OUT).size;
  console.log(`✓ EdgeTTS via spawn: ${size} bytes at ${OUT}`);
} catch (e) {
  console.log('✗ EdgeTTS spawn failed:', e.message);

  // Try with full path
  const candidates = [
    '/usr/local/bin/edge-tts',
    process.env.HOME + '/.local/bin/edge-tts',
    process.env.APPDATA?.replace(/\\/g, '/') + '/../Local/Programs/Python/Python3*/Scripts/edge-tts',
  ];
  console.log('Checking common paths...');
  for (const p of candidates) {
    console.log(p, '->', existsSync(p) ? 'EXISTS' : 'missing');
  }
}
