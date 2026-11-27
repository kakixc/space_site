/** Checks whether planet canvases actually got painted. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE_URL = 'file:///' + join(ROOT, 'index.html').replace(/\\/g, '/');
const PORT = 9351;
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + join(ROOT, '.shots', 'profile4'),
  '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files',
  '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });

let ws; let id = 0; const pending = new Map(); const errors = [];
const send = (m, p = {}) => {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method: m, params: p }));
  return new Promise((res, rej) => {
    pending.set(mid, { res, rej });
    setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error('timeout ' + m)); } }, 20000);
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
          if (m.method === 'Runtime.exceptionThrown') {
            errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
          }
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
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: FILE_URL + '#planets&t=' + Date.now() });
  await sleep(2500);

  console.log('errors:', errors.length ? errors.slice(0, 3) : 'none');

  const info = await evaluate(`(()=>{
    const out = [];
    document.querySelectorAll('canvas.card__canvas').forEach((c,i)=>{
      const r = c.getBoundingClientRect();
      const ctx = c.getContext('2d');
      let nonEmpty = false;
      try {
        const d = ctx.getImageData(0,0,c.width,c.height).data;
        for (let p=3;p<d.length;p+=4){ if(d[p]>10){ nonEmpty=true; break; } }
      } catch(e){ nonEmpty = 'err:'+e.message; }
      out.push({i, key:c.dataset.key, cssW:Math.round(r.width), cssH:Math.round(r.height), bw:c.width, bh:c.height, nonEmpty});
    });
    return out;
  })()`);
  console.log(JSON.stringify(info, null, 1));

  console.log('paintPlanet type:', await evaluate(`typeof (window.SolarScene && window.SolarScene.paintPlanet)`));
  console.log('card count:', await evaluate(`document.querySelectorAll('.card__canvas').length`));

  // пробуем перерисовать вручную
  const retry = await evaluate(`(()=>{
    const c = document.querySelector('canvas.card__canvas');
    if (!window.SolarScene || !window.SolarScene.paintPlanet) return 'no fn';
    window.SolarScene.paintPlanet(c, c.dataset.key, {spin:0.6});
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0,0,c.width,c.height).data;
    let n=0; for(let p=3;p<d.length;p+=4) if(d[p]>10) n++;
    return {painted:n, w:c.width, h:c.height};
  })()`);
  console.log('manual repaint:', retry);

} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
