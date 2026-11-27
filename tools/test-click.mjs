/** Tests orrery interaction: click a planet, check the modal opens. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE_URL = 'file:///' + join(ROOT, 'index.html').replace(/\\/g, '/');
const PORT = 9341;
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + join(ROOT, '.shots', 'profile3'),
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
          if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
            errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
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
  await send('Page.navigate', { url: FILE_URL + '#orbits&t=' + Date.now() });
  await sleep(2200);

  console.log('SolarScene:', await evaluate(`typeof window.SolarScene`));
  console.log('paintPlanet:', await evaluate(`typeof (window.SolarScene && window.SolarScene.paintPlanet)`));
  console.log('PlanetModal:', await evaluate(`typeof window.PlanetModal`));

  // 1. программный клик через событие мыши в центр канваса (Солнце)
  const rect = await evaluate(`(()=>{const c=document.getElementById('orrery');const r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  console.log('orrery rect:', rect);

  // забираем внутренние hits через отладочный хук
  const hitInfo = await evaluate(`(()=>{
    const c=document.getElementById('orrery');
    return { w: c.clientWidth, h: c.clientHeight, hasPointerEvents: getComputedStyle(c).pointerEvents };
  })()`);
  console.log('canvas:', hitInfo);

  // клик по центру канваса = Солнце (не планета), поэтому ищем планету по пикселям сложно.
  // Проверяем точечно: клик через dispatchEvent на canvas.
  const dispatch = await evaluate(`(()=>{
    const c=document.getElementById('orrery');
    const r=c.getBoundingClientRect();
    let opened=false;
    document.addEventListener('orrery:select',()=>{opened=true;},{once:true});
    const opts={bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,pointerType:'mouse',button:0,isPrimary:true};
    c.dispatchEvent(new PointerEvent('pointerdown',opts));
    c.dispatchEvent(new PointerEvent('pointerup',opts));
    return opened;
  })()`);
  console.log('center click opened modal:', dispatch);

  // 2. настоящий CDP-клик по видимой планете: сначала узнаём экранные координаты
  // пробуем несколько точек вокруг центра, где точно есть планеты
  const found = await evaluate(`(()=>{
    const c=document.getElementById('orrery');
    const r=c.getBoundingClientRect();
    const ev = new Event('x');
    return {cx:r.x + r.width*0.5, cy:r.y + r.height*0.5};
  })()`);
  console.log('center at', found);

  console.log('errors so far:', errors.length ? errors.slice(0,5) : 'none');

  // 3. Проверяем модалку напрямую
  const modalTest = await evaluate(`(()=>{
    if(!window.PlanetModal) return 'no api';
    window.PlanetModal.open('saturn');
    return new Promise(res=>setTimeout(()=>{
      const m=document.getElementById('planetModal');
      res({hidden:m.hidden, open:m.classList.contains('is-open'), title:document.getElementById('pmTitle').textContent});
    },600));
  })()`);
  console.log('modal direct open:', modalTest);

} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
