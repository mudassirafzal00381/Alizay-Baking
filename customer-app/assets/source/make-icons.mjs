// Draws the app icon, the start picture and the small notification icon from one drawing of the
// cake in the bakery's logo. Run in the project folder: node customer-app/assets/source/make-icons.mjs
import path from 'node:path';
import { chromium } from 'playwright';

const assets = path.resolve(import.meta.dirname, '..');
const flower = (x, y, r, color) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="${-r * 0.72}" r="${r * 0.62}" fill="${color}" transform="rotate(${a})"/>`).join('')}<circle r="${r * 0.42}" fill="#fed387"/></g>`;
const leaf = (x, y, turn, color) => `<path d="M0 0 C 14 -20 14 -44 0 -62 C -14 -44 -14 -20 0 0Z" transform="translate(${x} ${y}) rotate(${turn})" fill="${color}"/>`;

const cake = `
  <path d="M430 760 h164 l26 78 q6 22 -18 22 h-180 q-24 0 -18 -22z" fill="#2f86bf"/>
  <rect x="212" y="706" width="600" height="62" rx="31" fill="#3a9ad9"/>
  <path d="M268 706 v-176 q0 -40 40 -40 h408 q40 0 40 40 v176z" fill="#fed387"/>
  <path d="M250 522 q0 -52 52 -52 h420 q52 0 52 52 v44 q0 26 -25 26 t-25 -26 v-6 q0 -20 -21 -20 t-21 20 v58 q0 28 -27 28 t-27 -28 v-52 q0 -20 -21 -20 t-21 20 v22 q0 26 -26 26 t-26 -26 v-22 q0 -20 -21 -20 t-21 20 v70 q0 28 -27 28 t-27 -28 v-70 q0 -20 -21 -20 t-21 20 v16 q0 26 -24 26 t-24 -26 v-20 q0 -20 -24 -20 t-24 20 v10 q0 26 -25 26 t-25 -26 z" fill="#db7093"/>
  <path d="M356 472 v-88 q0 -36 36 -36 h240 q36 0 36 36 v88z" fill="#fee3ae"/>
  <path d="M340 384 q0 -48 48 -48 h248 q48 0 48 48 v18 q0 22 -22 22 t-22 -22 q0 -16 -18 -16 t-18 16 v22 q0 24 -24 24 t-24 -24 v-20 q0 -16 -18 -16 t-18 16 v4 q0 20 -20 20 t-20 -20 q0 -18 -18 -18 t-18 18 v26 q0 24 -23 24 t-23 -24 v-28 q0 -16 -16 -16 t-16 16 q-1 18 -14 18 t-12 -22z" fill="#e58aa8"/>
  ${leaf(408, 330, -62, '#6fae8f')}${leaf(612, 330, 62, '#6fae8f')}${leaf(458, 268, -30, '#3a9ad9')}${leaf(566, 268, 30, '#3a9ad9')}
  ${flower(436, 306, 42, '#3a9ad9')}${flower(588, 306, 42, '#b98bd0')}${flower(512, 268, 62, '#db7093')}`;
const line = 'fill="none" stroke="#fff" stroke-width="46" stroke-linejoin="round" stroke-linecap="round"';
const outline = `<path ${line} d="M212 770 h600 M286 760 v-190 q0 -44 44 -44 h364 q44 0 44 44 v190 M382 520 v-90 q0 -40 40 -40 h180 q40 0 40 40 v90 M286 640 q56 60 113 0 t113 0 t113 0 t113 0"/><circle cx="512" cy="270" r="52" fill="#fff"/>`;

const pictures = [
  // Android cuts a circle or a square out of the middle, so the drawing stays small there
  { file: 'icon.png', size: 1024, background: '#fdeef3', scale: 1.06, drawing: cake },
  { file: 'adaptive-icon.png', size: 1024, scale: 0.84, drawing: cake },
  { file: 'splash-icon.png', size: 1024, scale: 0.95, drawing: cake },
  { file: 'favicon.png', size: 48, scale: 1.25, drawing: cake },
  { file: 'notification-icon.png', size: 96, scale: 1.25, drawing: outline },
];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
for (const { file, size, background, scale, drawing } of pictures) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0;background:${background || 'transparent'}}svg{display:block}</style><svg width="${size}" height="${size}" viewBox="0 0 1024 1024"><g transform="translate(512 512) scale(${scale}) translate(-512 -534)">${drawing}</g></svg>`);
  await page.screenshot({ path: path.join(assets, file), omitBackground: !background });
}
// For the store pages: Google wants the icon in 512 and a wide picture of 1024 x 500, without see-through parts
const store = path.resolve(assets, '../../store/graphics');
const svg = (width, height, view, inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${view}">${inside}</svg>`;
const wide = `<div style="width:1024px;height:500px;display:flex;align-items:center;gap:36px;padding:0 72px;box-sizing:border-box;background:#fdeef3;font-family:'Segoe UI',Arial,sans-serif">
  <div style="flex:1"><div style="font-size:76px;font-weight:700;line-height:1.05;color:#8c3553">Alizay<br>Baking</div><div style="font-size:32px;margin-top:20px;color:#5b3340">Cakes made for your day</div></div>
  ${svg(430, 430, '170 170 684 720', cake)}</div>`;
for (const [file, width, height, html] of [
  ['play-icon-512.png', 512, 512, `<div style="background:#fdeef3">${svg(512, 512, '0 0 1024 1024', `<g transform="translate(512 512) scale(1.06) translate(-512 -534)">${cake}</g>`)}</div>`],
  ['play-feature-1024x500.png', 1024, 500, wide],
]) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${html}`);
  await page.screenshot({ path: path.join(store, file) });
}
await browser.close();
