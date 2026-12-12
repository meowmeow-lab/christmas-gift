// 调试用：验证"自动开信 → 播完 → 自动收起 → 挂着照片的圣诞树"，以及重开/刷新都不重播
import {writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const PORT = 9335;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'letter.png';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'cdp-letter2-'));
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=1200,760', 'about:blank',
], {stdio: 'ignore'});

let targets = [];
for (let i = 0; i < 60; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {}
  await sleep(300);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));

let id = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id: i, method, params})); });
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true});
  return r.result?.value ?? r.exceptionDetails?.text;
};
const state = () => evalJs(`JSON.stringify({
  stage: document.body.dataset.stage,
  letterOpen: letter.open, albumOpen: album.open,
  frame: envCtl ? envCtl.frame() : null,
  hint: document.getElementById('letter-hint').hidden ? '(hidden)' : document.getElementById('letter-hint').textContent,
  chipHidden: document.getElementById('letter-chip').hidden,
  films: document.querySelectorAll('#film-layer [data-film]').length,
})`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 760, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(3000);
await evalJs(`veilTarget = 1; revealTarget = 1; snowTarget = 1; state.fixedDraw = 1; goStage('letter')`);
await sleep(1500);
console.log('① 自动开信    :', await state());
await sleep(12000);
console.log('② 动画播完    :', await state());
await sleep(10500);
console.log('③ 自动收起后  :', await state());
await sleep(4000);
console.log('④ 照片挂上树  :', await state());
console.log('   胶片元素:', await evalJs(`JSON.stringify([...document.querySelectorAll('#film-layer [data-film]')].slice(0,2).map(el => ({
  t: el.style.transform.slice(0, 90), o: el.style.opacity,
  rect: (r => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)])(el.getBoundingClientRect()),
  appear: ornaments.map(o => +o.appear.toFixed(2)).slice(0, 6),
  layer: getComputedStyle(document.getElementById('film-layer')).display,
})))`));
console.log('   胶片内部:', await evalJs(`(() => {
  const el = document.querySelector('#film-layer [data-film]');
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const top = document.elementFromPoint(cx, cy);
  const chain = [];
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    chain.push(n.id || n.tagName + ':' + (cs.display + '/' + cs.visibility + '/' + cs.opacity + '/z' + cs.zIndex));
  }
  return JSON.stringify({center: [Math.round(cx), Math.round(cy)], top: top ? (top.id || top.tagName) : null, chain});
})()`));

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('   画布状态:', await evalJs(`JSON.stringify({
  veil: document.getElementById('veil').style.opacity,
  lost: renderer.getContext().isContextLost(),
  reveal: +U.uReveal.value.toFixed(2),
})`));

await evalJs(`document.getElementById('letter-chip').click()`);
await sleep(12000);
console.log('⑤ 点小信封重读:', await state());

await send('Page.navigate', {url: URL_});
await sleep(3000);
await evalJs(`goStage('letter')`);
await sleep(1500);
console.log('⑥ 刷新后开信  :', await state());

console.log('logs:', logs.length ? [...new Set(logs)].join('\n') : '(none)');
ws.close();
chrome.kill();
process.exit(0);
