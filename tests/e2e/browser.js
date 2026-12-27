// What every crawler needs: a browser page that writes down what goes wrong, and clicking.
import fs from 'node:fs';
import os from 'node:os';

// Every tab needs about 400 MB; without enough memory the browser crashes
export const WORKERS = Math.max(1, Math.min(6, os.cpus().length, Math.floor(os.freemem() / 4e8)));

export const problems = new Map(); // text -> places
export const report = (place, text) => {
  if (!problems.has(text)) {
    problems.set(text, new Set());
    console.log(`found: ${text.slice(0, 160)} (${place})`); // at once, so that a stopped run still tells something
  }
  problems.get(text).add(place);
};

// Messages of the browser version only; phones have these features
const BROWSER_ONLY = [/`useNativeDriver` is not supported/, /Share is not supported in this browser/];
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date|Something went wrong/;

// One browser page that writes down everything that goes wrong
export const openTab = async (browser, base, user, viewport, { allow = [], known = [] } = {}) => {
  const context = await browser.newContext({ viewport, timezoneId: 'Asia/Karachi' });
  const page = await context.newPage();
  const tab = { page, place: '' };
  await context.addInitScript((uid) => {
    if (!sessionStorage.getItem('crawl:ready')) {
      sessionStorage.setItem('crawl:ready', '1');
      if (uid) sessionStorage.setItem('crawl:user', uid);
    }
    window.__opened = [];
    window.open = (url) => { window.__opened.push(String(url)); return null; };
  }, user);
  // Pictures and fonts from other websites are replaced; nothing leaves this computer
  await context.route((url) => url.origin !== base && !allow.includes(url.port), (route) => (
    ['http:', 'https:'].includes(new URL(route.request().url()).protocol)
      ? route.fulfill({ status: 200, contentType: route.request().resourceType() === 'image' ? 'image/svg+xml' : 'text/css', body: route.request().resourceType() === 'image' ? '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' : '' })
      : route.continue()));
  page.on('dialog', (dialog) => dialog.accept().catch(() => {}));
  page.on('pageerror', (error) => report(tab.place, `CRASH ${error.message}`));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && ![...BROWSER_ONLY, ...known].some((text) => text.test(message.text()))) report(tab.place, `CONSOLE ${message.type()}: ${message.text().slice(0, 400)}`);
  });
  page.on('response', (response) => { if (response.status() >= 400 && !known.some((text) => text.test(response.url()))) report(tab.place, `HTTP ${response.status()} ${response.url()}`); });
  tab.check = async () => {
    const { text, broken } = await page.evaluate(async () => {
      // A tiny picture in a list of sizes also has the width 0, so such a picture is loaded once more on its own
      const works = (src) => new Promise((resolve) => { const img = new Image(); img.onload = () => resolve(img.naturalWidth > 0); img.onerror = () => resolve(false); img.src = src; });
      const suspects = [...document.images].filter((img) => img.complete && !img.naturalWidth && img.getAttribute('src'));
      const results = await Promise.all(suspects.map((img) => works(img.currentSrc || img.src)));
      return { text: document.body.innerText, broken: suspects.filter((_, i) => !results[i]).map((img) => img.src.slice(0, 80)) };
    });
    const bad = text.split('\n').find((line) => BAD_TEXT.test(line));
    if (bad) report(tab.place, `TEXT "${bad.slice(0, 120)}"`);
    if (!text.trim()) report(tab.place, 'EMPTY PAGE');
    broken.forEach((src) => report(tab.place, `BROKEN PICTURE ${src}`));
  };
  return tab;
};

// Works through a list of jobs with several tabs at the same time
export const runJobs = async (tabs, jobs, run) => {
  const queue = [...jobs];
  await Promise.all(tabs.map(async (tab) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      tab.place = job.place;
      try {
        await run(tab, job).catch((error) => {
          // A busy computer can be too slow once. A page that really hangs does it again.
          if (!/Timeout|interrupted by another navigation/.test(error.message)) throw error;
          console.log(`slow, opened again: ${job.place}`);
          return run(tab, job);
        });
      } catch (error) {
        report(job.place, `CRAWLER ${error.message.split('\n')[0]}`);
      }
    }
  }));
};

// Makes all letters larger, like the setting of the phone, and finds text that is cut off or
// runs out of its button. Shortened text with "…" and lists that scroll sideways are fine.
export const checkText = async (tab, scale) => {
  const cut = await tab.page.evaluate((times) => {
    const texts = [...document.querySelectorAll('#root *')].filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && [...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim()));
    if (times !== 1) {
      const sizes = texts.map((el) => { const { fontSize, lineHeight } = getComputedStyle(el); return [parseFloat(fontSize), parseFloat(lineHeight)]; });
      texts.forEach((el, i) => { el.style.fontSize = `${sizes[i][0] * times}px`; if (sizes[i][1]) el.style.lineHeight = `${sizes[i][1] * times}px`; });
    }
    const found = [];
    for (const el of texts) {
      const own = getComputedStyle(el);
      if (own.textOverflow === 'ellipsis' || own.webkitLineClamp !== 'none') continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      const say = (why) => found.push(`${why}: "${el.innerText.trim().slice(0, 40)}"`);
      for (let up = el.parentElement, sideways = false; up && up.id !== 'root'; up = up.parentElement) {
        const style = getComputedStyle(up);
        const around = up.getBoundingClientRect();
        if (/auto|scroll/.test(style.overflowX) && up.scrollWidth > up.clientWidth + 1) sideways = true;
        if (/auto|scroll/.test(style.overflowY)) { if (!sideways && box.right > around.right + 2) say('cut at the side'); break; }
        const visibleBox = style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.borderTopWidth !== '0px' || style.overflowY === 'hidden';
        if (visibleBox && around.height > 0 && (box.bottom > around.bottom + 3 || box.top < around.top - 3)) { say('higher than its box'); break; }
        if (visibleBox && !sideways && (box.right > around.right + 3 || box.left < around.left - 3)) { say('wider than its box'); break; }
      }
    }
    return [...new Set(found)];
  }, scale);
  cut.forEach((text) => report(tab.place, `TEXT ${text} (small phone${scale === 1 ? '' : ', large letters'})`));
};

export const settle = (page) => page.waitForTimeout(150);
const CLICKABLE = 'button:not([disabled]), a[href], [role="button"], [tabindex="0"]:not(svg)';

const label = (element) => (element.innerText || element.title || element.getAttribute('aria-label') || element.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
// The visible things to click; `labelSource` is the function above as text
export const listClickable = (page, scope = '') => page.evaluate(({ selector, scope: area, labelSource }) => {
  const name = new Function(`return (${labelSource})`)();
  const all = [...document.querySelectorAll(selector)];
  return all.map((element, index) => ({ element, index }))
    .filter(({ element }) => (!area || element.closest(area)) && element.checkVisibility() && element.getBoundingClientRect().width > 0)
    .map(({ element, index }) => ({ index, label: name(element) }));
}, { selector: CLICKABLE, scope, labelSource: label.toString() });

export const clickAt = async (page, { index, label: wanted }) => {
  // Lists can take a moment to load, and longer on a busy computer
  await page.waitForFunction(({ selector, text, labelSource }) => {
    const name = new Function(`return (${labelSource})`)();
    return [...document.querySelectorAll(selector)].some((element) => name(element) === text);
  }, { selector: CLICKABLE, text: wanted, labelSource: label.toString() }, { timeout: 15000 });
  await page.evaluate(({ selector, i, text, labelSource }) => {
    const name = new Function(`return (${labelSource})`)();
    const all = [...document.querySelectorAll(selector)];
    // something above it may have loaded sooner or later than last time
    const element = all[i] && name(all[i]) === text ? all[i] : all.find((other) => other.checkVisibility() && name(other) === text);
    if (!element) throw new Error('This button is not always there');
    element.scrollIntoView({ block: 'center' });
    element.click();
  }, { selector: CLICKABLE, i: index, text: wanted, labelSource: label.toString() });
  await settle(page);
};

export const printProblems = () => {
  for (const [text, places] of problems) console.log(`\n✗ ${text}\n    ${[...places].slice(0, 5).join('\n    ')}${places.size > 5 ? `\n    … and ${places.size - 5} more` : ''}`);
};

// What a person with weak eyes or a screen reader would miss: buttons and fields without a name,
// pictures without a text, and letters that are hard to read on their background (WCAG 2.2 AA:
// 4.5 to 1, large letters 3 to 1). Text on pictures and colour gradients is not measured, and neither
// is white on the bakery's own pink: 3.1 to 1, a decision of the owner (docs/TESTING.md).
export const checkAccess = async (tab, { colours = true } = {}) => {
  const found = await tab.page.evaluate((measure) => {
    const seen = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 0;
    const short = (el) => (el.innerText || el.outerHTML).trim().replace(/\s+/g, ' ').slice(0, 60);
    const named = (el) => /[\p{L}\p{N}]/u.test(el.innerText || '') || ['aria-label', 'title', 'aria-labelledby'].some((key) => el.getAttribute(key)?.trim()) || el.querySelector('img[alt]:not([alt=""]), [aria-label], [title]');
    const all = (selector) => [...document.querySelectorAll(selector)].filter(seen);
    const list = [
      ...all('button, a[href], [role=button], [tabindex="0"]:not(svg):not([role=tabpanel])').filter((el) => !named(el)).map((el) => `NO NAME ${el.outerHTML.replace(/ (class|style)="[^"]*"/g, '').slice(0, 90)}`),
      ...all('input:not([type=hidden]), select, textarea').filter((el) => !el.labels?.length && !['aria-label', 'aria-labelledby', 'title', 'placeholder'].some((key) => el.getAttribute(key)?.trim())).map((el) => `NO LABEL ${el.outerHTML.replace(/ (class|style)="[^"]*"/g, '').slice(0, 90)}`),
      ...all('img:not([alt]):not([aria-hidden=true])').map((el) => `PICTURE WITHOUT TEXT ${el.src.slice(0, 60)}`),
    ];
    const rgb = (text) => { const [r, g, b, a = 1] = text.match(/[\d.]+/g).map(Number); return { r, g, b, a }; };
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const light = ({ r, g, b }) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    for (const el of measure ? all('body *') : []) {
      const words = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data).join('').trim();
      if (!/[\p{L}\p{N}]/u.test(words) || el.closest(':disabled, [aria-disabled=true]')) continue;
      const own = getComputedStyle(el);
      const layers = [];
      let clear = true;
      for (let up = el; up; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (style.opacity !== '1' || style.backgroundImage !== 'none') { clear = false; break; }
        const colour = rgb(style.backgroundColor);
        if (colour.a > 0) layers.push(colour);
        if (colour.a === 1) break;
        if (['absolute', 'fixed'].includes(style.position) && colour.a < 1 && up !== el) { clear = false; break; }
      }
      if (!clear || !/^rgba?\(/.test(own.color)) continue;
      const back = layers.reverse().reduce((under, top) => over(top, under), { r: 255, g: 255, b: 255, a: 1 });
      if ([back.r, back.g, back.b].join() === '219,112,147' && own.color === 'rgb(255, 255, 255)') continue;
      const [a, b] = [light(over(rgb(own.color), back)), light(back)];
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(own.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(own.fontWeight) >= 700);
      if (contrast < (large ? 3 : 4.5) - 0.05) list.push(`HARD TO READ ${contrast.toFixed(1)} (${own.color} on rgb(${[back.r, back.g, back.b].map(Math.round).join(', ')}), ${Math.round(size)}px) "${short(el)}"`);
    }
    return [...new Set(list)];
  }, colours);
  if (process.env.TEXTS) fs.appendFileSync(process.env.TEXTS, `${await tab.page.evaluate(() => document.body.innerText)}\n`);
  found.forEach((text) => report(tab.place, text));
};
