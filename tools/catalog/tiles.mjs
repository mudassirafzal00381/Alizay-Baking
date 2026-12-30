// Draws the "Photo coming soon" tile and the picture for shared links with the website's own
// fonts, the drawing and a photo of our own cake. The tile needs the drawings at the top of the
// first page, so it is left as it is when real cakes stand there. Start the website first (npm --prefix website run dev), then:
//   node tools/catalog/tiles.mjs
import fs from 'node:fs';
import { chromium } from 'playwright';

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, reducedMotion: 'reduce' });
await page.route(/\.js(\?|$)/, (route) => route.abort()); // or React puts its own page back
await page.goto('http://localhost:3200', { waitUntil: 'load', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
const draw = async (width, height, build, options) => {
  await page.setViewportSize({ width, height });
  await page.evaluate(([w, h, html]) => {
    window.cakes ||= [...document.querySelectorAll('.treats svg')].map((svg) => svg.outerHTML);
    document.body.innerHTML = `<div id="tile" style="position:fixed;inset:0;width:${w}px;height:${h}px;z-index:99;background:var(--rose-pale);color:var(--wine)">${html.replace(/CAKE(\d)/g, (_, i) => window.cakes[i])}</div><style>#tile svg{position:static;width:100%;height:100%;padding:0;mask:none;background:none}</style>`;
  }, [width, height, build]);
  await page.waitForTimeout(300);
  await page.locator('#tile').screenshot({ timeout: 10000, ...options });
};
const cake = `data:image/jpeg;base64,${fs.readFileSync(new URL('photos/roses.jpg', import.meta.url)).toString('base64')}`;
if (await page.locator('.treats svg').count() > 1) await draw(800, 800, `<div style="display:grid;justify-items:center;align-content:center;height:100%;gap:18px;text-align:center">
  <div style="width:330px;height:330px">CAKE1</div>
  <div style="font:400 58px/1.1 var(--title)">Photo coming soon</div><div style="font:400 38px/1.4 var(--icing)">Alizay Baking</div></div>`, { path: 'website/assets/photo-soon.png' });
await draw(1200, 630, `<div style="display:grid;grid-template-columns:1fr 520px;align-items:center;height:100%;padding:0 50px 0 80px">
  <div><div style="font:400 92px/1.05 var(--title)">Alizay Baking</div><div style="font:700 31px/1.4 var(--text);margin-top:18px">Cakes and bakes, made to order</div></div>
  <img src="${cake}" style="width:520px;height:520px;object-fit:cover;background:#fff;mask:var(--cookie) center / 100% 100% no-repeat"></div>`, { path: 'website/public/share.jpg', type: 'jpeg', quality: 88 });
await browser.close();
