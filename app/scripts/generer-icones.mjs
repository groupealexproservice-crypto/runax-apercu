// Produit les icônes PNG de l'application (PWA, iOS) à partir de web/img/icone.svg.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const svg = readFileSync(path.join(web, 'img', 'icone.svg'), 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const t of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${t}" height="${t}" `)}</body>`);
  await p.screenshot({ path: path.join(web, 'img', `icone-${t}.png`), omitBackground: false });
  await p.close();
}
await b.close();
console.log('Icônes 180, 192 et 512 px écrites dans web/img');
