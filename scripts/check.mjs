import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'lib/client.js');

let ok = true;

if (!fs.existsSync(OUT)) {
  console.error('check: FAIL — lib/client.js is missing (run pnpm run bundle:client)');
  ok = false;
} else {
  const src = fs.readFileSync(OUT, 'utf8');
  if (!src.includes('GENERATED')) {
    console.error('check: FAIL — lib/client.js lacks GENERATED header (stale or hand-edited)');
    ok = false;
  }
  if (!src.includes('dsh-session-export')) {
    console.error('check: FAIL — lib/client.js does not identify the plugin');
    ok = false;
  }
  if (src.length === 0) {
    console.error('check: FAIL — lib/client.js is empty');
    ok = false;
  }
}

if (ok) {
  console.log('check: ok — lib/client.js is current');
  process.exit(0);
} else {
  process.exit(1);
}
