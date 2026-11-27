/** Measures horizontal overflow and clipped text at several viewports. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE_URL = 'file:///' + join(ROOT, 'index.html').replace(/\\/g, '/');
const PORT = 9334;
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + join(ROOT, '.shots', 'profile2'),
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });

let ws; let id = 0; const pending = new Map();
const send = (method, params = {}) => {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res, rej) => {
    pending.set(mid, { res, rej });
    setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error('timeout ' + method)); } }, 20000);
  });
};
async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (ev) => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) {
            const { res, rej } = pending.get(m.id);
            pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
          }
        };
        return;
      }
    } catch { /* retry */ }
    await sleep(250);
  }
  throw new Error('no chrome');
}
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

const PROBE = `(() => {
  const vw = document.documentElement.clientWidth;
  const bad = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (el.hasAttribute('aria-hidden') || el.classList.contains('sky') || el.classList.contains('grain')) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.right > vw + 1 || r.left < -1) {
      let fixed = false, p = el;
      while (p) { if (getComputedStyle(p).position === 'fixed') { fixed = true; break; } p = p.parentElement; }
      const intentional = el.closest('.rail, .menu, .gate__diagram, .ring, .light__track, .sky, .grain');
      if (!intentional) {
        bad.push({
          sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0,2).join('.') : ''),
          left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), fixed
        });
      }
    }
  });
  // scroll overflow
  const docOverflow = document.documentElement.scrollWidth - vw;
  // clipped single-word headlines
  const clipped = [];
  document.querySelectorAll('h1, h2, .gate__title, .hero__title, .light__clock').forEach((el) => {
    if (el.scrollWidth > el.clientWidth + 2) clipped.push(el.className + ' ' + el.scrollWidth + '>' + el.clientWidth);
  });
  return { vw, docOverflow, bad: bad.slice(0, 14), clipped, total: bad.length };
})()`;

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  const sizes = [[1440, 900], [1024, 800], [768, 1024], [390, 844], [360, 780]];
  for (const [w, h] of sizes) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
    await send('Page.navigate', { url: FILE_URL + '?n=' + Date.now() });
    await sleep(1400);
    for (const target of ['#gate', '#orbits', '#flyby', '#numbers', '#light', '#planets', '#compare', '#you', '#missions']) {
      if (target !== '#gate') {
        await evaluate(`document.querySelector('${target}')?.scrollIntoView({behavior:'instant',block:'start'});`);
        await sleep(600);
      }
      const res = await evaluate(PROBE);
      if (res.docOverflow > 1 || res.bad.length || res.clipped.length) {
        console.log(`\n== ${w}x${h} ${target} docOverflow=${res.docOverflow} bad=${res.total} clipped=${res.clipped.length}`);
        if (res.clipped.length) console.log('  CLIPPED:', res.clipped.join(' | '));
        res.bad.forEach((b) => console.log(`  ${b.sel} l=${b.left} r=${b.right} w=${b.w}${b.fixed ? ' fixed' : ''}`));
      }
    }
  }
  console.log('\ndone');
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}