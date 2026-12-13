// Sculta 스크립트(art/sculta/*.sculta) → 게임용 GLB(apps/client/public/models) + 미리보기 PNG(art/sculta/renders)
// 실행: npm run models
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../apps/client/public/models');
mkdirSync(out, { recursive: true });
mkdirSync(join(here, 'renders'), { recursive: true });
const cli = join(here, '../../node_modules/sculta-3d/bin/sculta.mjs');

for (const f of readdirSync(here).filter((n) => n.endsWith('.sculta'))) {
  const name = f.replace(/\.sculta$/, '');
  execFileSync(process.execPath, [cli, 'eval', '--out', join(out, `${name}.glb`), '--render', join(here, 'renders', `${name}.png`), join(here, f)], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`✓ ${name}`);
}
