// Ride prototype state screenshots (gate, not a device test). Needs `vite preview --port 4174` running.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4174/ride.html';
mkdirSync('docs/screens', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h] of [[390, 844], [844, 390]]) {
  const tag = `${w}x${h}`;
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true });
  const set = (js) => p.evaluate(`(() => { const b = window.__ride.bike; ${js} })()`);
  const shot = (n) => p.screenshot({ path: `docs/screens/ride-${n}-${tag}.png` });
  await p.goto(`${base}?s=120&gyro=1`);
  await p.waitForTimeout(1500);
  await shot('hint');
  await p.evaluate(() => localStorage.setItem('ride.hintSeen', '1'));
  await p.reload();
  await p.waitForTimeout(1200);
  await shot('seated');
  await p.mouse.move(w * 0.8, h * 0.7);
  await p.mouse.down();
  await p.waitForTimeout(600);
  await shot('standing');
  await p.mouse.up();
  await set('b.lean = 0.35; b.leanRate = 1.2; b.leanReq = 0;');
  await p.waitForTimeout(60);
  await shot('warning');
  await p.evaluate('window.__ride.reset()');
  await p.waitForTimeout(400);
  await set('b.wobble = 0.7; b.vf = 15;');
  await p.waitForTimeout(80);
  await shot('wobble');
  for (const c of ['slip', 'tipped', 'wobble', 'edge']) {
    await p.evaluate('window.__ride.reset()');
    await p.waitForTimeout(300);
    await set(`b.status = '${c === 'edge' ? 'fell' : 'crashed'}'; b.cause = '${c}';`);
    await p.waitForTimeout(500);
    await shot(`crash-${c}`);
  }
  await p.close();
}
await b.close();
