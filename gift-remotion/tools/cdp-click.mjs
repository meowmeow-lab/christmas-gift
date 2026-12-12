// 调试用：用 CDP 打开页面，真实点击后截图并打印状态
import {writeFile} from 'node:fs/promises';

const PORT = 9333;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'cdp.png';
const CLICK = process.argv[4] || '40,40';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets = [];
for (let i = 0; i < 40; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(250);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));

let id = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m.result);
    pending.delete(m.id);
  }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 600));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({id: i, method, params}));
  });
const evalJs = async (expr) => (await send('Runtime.evaluate', {expression: expr, returnByValue: true})).result?.value;

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 760, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(12000);

const state = () =>
  evalJs(`JSON.stringify({
    open: [...document.querySelectorAll('dialog[open]')].map(d=>d.id),
    stage: document.body.dataset.stage,
    gift: document.body.classList.contains('gift'),
    envW: document.querySelector('#env-stage')?.clientWidth,
    envH: document.querySelector('#env-stage')?.clientHeight,
    envKids: document.querySelector('#env-stage')?.children.length,
    paper: !!document.querySelector('#env-stage article'),
    films: document.querySelectorAll('#film-layer [data-film]').length,
    veil: document.querySelector('#veil')?.style.opacity,
  })`);

console.log('before click:', await state());

const [cx, cy] = CLICK.split(',').map(Number);
await send('Input.dispatchMouseEvent', {type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1});
await send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1});
await sleep(2500);
console.log('after click:', await state());

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('logs:', logs.length ? logs.join('\n') : '(none)');
ws.close();
process.exit(0);
