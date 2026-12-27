// public/favicon.svg から PWA 用の PNG アイコンを作る（Playwright の Chromium を使う）
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const pub = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
const svg = readFileSync(resolve(pub, 'favicon.svg'), 'utf8');
// maskable とホーム画面用は、角を丸めず全面を塗る
const full = svg.replace('rx="112"', 'rx="0"');

const targets = [
  { file: 'icon-192.png', size: 192, source: svg, transparent: true },
  { file: 'icon-512.png', size: 512, source: svg, transparent: true },
  { file: 'icon-maskable-512.png', size: 512, source: full, pad: 0.1 },
  { file: 'apple-touch-icon.png', size: 180, source: full },
];

const browser = await chromium.launch();
for (const t of targets) {
  const page = await browser.newPage({ viewport: { width: t.size, height: t.size } });
  const inner = Math.round(t.size * (1 - 2 * (t.pad ?? 0)));
  await page.setContent(
    `<body style="margin:0;width:${t.size}px;height:${t.size}px;display:flex;align-items:center;justify-content:center;background:${t.transparent ? 'transparent' : '#ff7a3d'}">
       <div style="width:${inner}px;height:${inner}px">${t.source}</div>
     </body>`,
  );
  await page.screenshot({ path: resolve(pub, t.file), omitBackground: !!t.transparent });
  await page.close();
  console.log('made', t.file);
}
await browser.close();
