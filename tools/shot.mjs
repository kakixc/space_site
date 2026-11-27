/**
 * Minimal Chrome DevTools Protocol driver: real page loads, real waits,
 * scroll + click, full-page screenshots. No dependencies (Node 22 WebSocket).
 *
 * node tools/shot.mjs            # runs all shots defined below
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, '.shots');
const FILE_URL = 'file:///' + join(ROOT, 'index.html').replace(/\\/g, '/');
const PORT = 9333;

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + join(OUT, 'profile'),
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--allow-file-access-from-files',
    '--window-size=1440,900',
    'about:blank',
  ],
  { stdio: 'ignore', detached: false }
);

let ws;
let msgId = 0;
const pending = new Map();

function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error('timeout ' + method));
      }
    }, 20000);
  });
}

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.onopen = resolve;
          ws.onerror = reject;
        });
        ws.onmessage = (ev) => {
          const msg = JSON.parse(ev.data);
          if (msg.id && pending.has(msg.id)) {
            const { resolve, reject } = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) reject(new Error(JSON.stringify(msg.error)));
            else resolve(msg.result);
          }
        };
        return;
      }
    } catch {
      /* retrying */
    }
    await sleep(250);
  }
  throw new Error('could not attach to chrome');
}

const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails));
  return r.result.value;
};

async function shot(name, { width = 1440, height = 900, hash = '', full = false, steps = [], wait = 900 } = {}) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 700,
  });
  await send('Page.navigate', { url: FILE_URL + '?n=' + Date.now() + hash });
  await sleep(wait);
  for (const step of steps) {
    if (step.scrollTo) {
      await evaluate(`document.querySelector('${step.scrollTo}')?.scrollIntoView({behavior:'instant',block:'start'});`);
      await sleep(step.wait ?? 700);
    }
    if (step.scrollY !== undefined) {
      await evaluate(`window.scrollTo({top:${step.scrollY},behavior:'instant'});`);
      await sleep(step.wait ?? 700);
    }
    if (step.click) {
      await evaluate(`document.querySelector('${step.click}')?.click();`);
      await sleep(step.wait ?? 900);
    }
    if (step.pointer) {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: step.pointer[0],
        y: step.pointer[1],
        pointerType: 'mouse',
      });
      await sleep(step.wait ?? 700);
    }
    if (step.eval) {
      await evaluate(step.eval);
      await sleep(step.wait ?? 500);
    }
  }
  const params = { format: 'png' };
  if (full) {
    const m = await send('Page.getLayoutMetrics');
    const h = Math.ceil(m.cssContentSize.height);
    params.clip = { x: 0, y: 0, width, height: h, scale: 1 };
    params.captureBeyondViewport = true;
  }
  const { data } = await send('Page.captureScreenshot', params);
  await writeFile(join(OUT, name + '.png'), Buffer.from(data, 'base64'));
  console.log('shot', name, full ? 'full' : `${width}x${height}`, hash || '');
}

const errors = [];
async function collectErrors() {
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.exception?.description ?? 'exception');
    }
  });
}

const SHOTS = [
  { name: '01-gate', hash: '', steps: [{ wait: 1600 }], wait: 1200 },
  {
    name: '02-gate-hover',
    hash: '',
    wait: 1200,
    steps: [
      { pointer: [1080, 420], wait: 900 },
      { pointer: [1180, 380], wait: 900 },
    ],
  },
  {
    name: '02b-enter-transition',
    hash: '',
    wait: 1300,
    steps: [{ click: '#enter', wait: 420 }],
  },
  { name: '03-hero', hash: '#orbits', wait: 1500, steps: [{ pointer: [900, 500], wait: 1200 }] },
  {
    name: '03b-modal',
    hash: '#orbits',
    wait: 1600,
    steps: [
      { eval: `document.dispatchEvent(new CustomEvent('orrery:select',{detail:'saturn',bubbles:true}))`, wait: 1100 },
    ],
  },
  { name: '03c-flyby', hash: '#flyby', wait: 1600, steps: [{ eval: `(()=>{const s=document.querySelector('#flyby');const r=s.getBoundingClientRect();window.scrollTo({top:window.scrollY+r.top+(s.offsetHeight-innerHeight)*0.30,behavior:'instant'})})()`, wait: 900 }] },
  { name: '03d-numbers', hash: '#numbers', wait: 1600 },
  { name: '04-planets', hash: '#planets', wait: 1500 },
  { name: '05-light-start', hash: '#light', wait: 1600 },
  {
    name: '06-light-mid',
    hash: '#light',
    wait: 1600,
    steps: [
      {
        eval: `(()=>{const s=document.querySelector('#light');const r=s.getBoundingClientRect();window.scrollTo({top:window.scrollY + r.top + (s.offsetHeight-innerHeight)*0.42, behavior:'instant'});})()`,
        wait: 900,
      },
    ],
  },
  { name: '07-compare', hash: '#compare', wait: 1600 },
  { name: '08-you', hash: '#you', wait: 1600 },
  { name: '09-missions', hash: '#missions', wait: 1500 },
  { name: '10-footer', hash: '#missions', wait: 1200, steps: [{ scrollY: 999999, wait: 900 }] },
  // мобильные
  { name: '11-m-gate', width: 390, height: 844, hash: '', wait: 1500 },
  { name: '11b-m-menu', width: 390, height: 844, hash: '#orbits', wait: 1500, steps: [{ click: '#burger', wait: 900 }] },
  { name: '12-m-hero', width: 390, height: 844, hash: '#orbits', wait: 1600 },
  { name: '13-m-planets', width: 390, height: 844, hash: '#planets', wait: 1500 },
  { name: '14-m-light', width: 390, height: 844, hash: '#light', wait: 1600 },
  { name: '15-m-you', width: 390, height: 844, hash: '#you', wait: 1500 },
  { name: '16-m-compare', width: 390, height: 844, hash: '#compare', wait: 1500 },
  { name: '18-tab-hero', width: 1024, height: 768, hash: '#orbits', wait: 1600 },
  { name: '19-tab-planets', width: 768, height: 1024, hash: '#planets', wait: 1500 },
  { name: '20-tab-you', width: 768, height: 1024, hash: '#you', wait: 1500 },
  // 2K
  { name: '21-2k-gate', width: 2560, height: 1440, hash: '', wait: 1700 },
  { name: '22-2k-hero', width: 2560, height: 1440, hash: '#orbits', wait: 1800, steps: [{ pointer: [1500, 700], wait: 1400 }] },
  { name: '23-2k-planets', width: 2560, height: 1440, hash: '#planets', wait: 1700 },
  { name: '24-2k-light', width: 2560, height: 1440, hash: '#light', wait: 1700 },
  { name: '25-2k-you', width: 2560, height: 1440, hash: '#you', wait: 1700 },
  { name: '26-2k-compare', width: 2560, height: 1440, hash: '#compare', wait: 1700 },
  // полная страница
  { name: '17-full', width: 1440, height: 1000, hash: '', full: true, wait: 1800 },
];

try {
  await mkdir(OUT, { recursive: true });
  await connect();
  await collectErrors();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  const only = process.argv.slice(2);
  const list = only.length ? SHOTS.filter((s) => only.some((o) => s.name.includes(o))) : SHOTS;
  for (const s of list) {
    try {
      await shot(s.name, s);
    } catch (err) {
      console.error('FAILED', s.name, err.message);
    }
  }
  if (errors.length) console.log('JS errors:', errors.slice(0, 5));
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
