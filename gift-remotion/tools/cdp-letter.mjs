// 调试用：验证信封动画在「窗口尺寸变化 + 点击」后不会卡在空白状态
import {writeFile} from 'node:fs/promises';

const PORT = 9333;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'cdp-letter.png';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets = [];
for (let i = 0; i < 40; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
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
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 500));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    logs.push('error ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({id: i, method, params}));
  });
const evalJs = async (e) => (await send('Runtime.evaluate', {expression: e, returnByValue: true})).result?.value;
const probe = async (tag) =>
  console.log(
    tag,
    await evalJs(`(() => {
      const art = document.querySelector('#env-stage article');
      const env = document.querySelector('#env-stage > div > div');
      return JSON.stringify({
        open: [...document.querySelectorAll('dialog[open]')].map(d => d.id),
        stage: document.body.dataset.stage,
        paperOpacity: art ? getComputedStyle(art).opacity : null,
        paperTransform: art ? art.style.transform.slice(0, 60) : null,
        boxW: document.querySelector('#env-stage')?.clientWidth,
      });
    })()`)
  );

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 760, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(2600);
await probe('t=2.6s      ');

// 窗口尺寸变化：以前会把 Player 重新 render，打回第 0 帧（信封不可见 → 看起来卡住）
await send('Emulation.setDeviceMetricsOverride', {width: 1000, height: 1000, deviceScaleFactor: 1, mobile: false});
await sleep(1600);
await probe('after resize ');

await sleep(9000);
await probe('t=13s       ');

const btn = await evalJs(`(() => { const b = document.querySelector('[data-action="photos"]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
console.log('photos button at', btn);
if (btn) {
  await send('Input.dispatchMouseEvent', {type: 'mousePressed', x: btn[0], y: btn[1], button: 'left', clickCount: 1});
  await send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: btn[0], y: btn[1], button: 'left', clickCount: 1});
  await sleep(1500);
  await probe('after click ');
}

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('logs:', logs.length ? logs.join('\n') : '(none)');
ws.close();
process.exit(0);
