// 调试用：验证相册缩放（滚轮 / 捏合）与信件不重播
import {writeFile} from 'node:fs/promises';

const PORT = 9337;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'cdp-album.png';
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
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC ' + (d.exception?.description || d.text).slice(0, 300));
  }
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

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 900, height: 860, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(6000);

console.log('album open:', await evalJs(`document.querySelector('#album')?.open`));
console.log('before  :', await evalJs(`document.querySelector('#photo').style.transform || '(none)'`));

// 滚轮放大三次
await evalJs(`(() => { const p = document.querySelector('#photo'); for (let i = 0; i < 3; i++) p.dispatchEvent(new WheelEvent('wheel', {deltaY: -100, bubbles: true, cancelable: true})); })()`);
console.log('wheel x3:', await evalJs(`document.querySelector('#photo').style.transform`));

// 模拟双指捏合：两个 pointer 从 100px 拉开到 200px
await evalJs(`(() => {
  const p = document.querySelector('#photo');
  const mk = (type, id, x, y) => p.dispatchEvent(new PointerEvent(type, {pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch'}));
  mk('pointerdown', 11, 400, 400); mk('pointerdown', 12, 500, 400);
  mk('pointermove', 11, 350, 400); mk('pointermove', 12, 550, 400);
  mk('pointerup', 11, 350, 400); mk('pointerup', 12, 550, 400);
})()`);
console.log('pinch   :', await evalJs(`document.querySelector('#photo').style.transform`));

// 双击复位
await evalJs(`document.querySelector('#photo').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}))`);
console.log('dblclick:', await evalJs(`document.querySelector('#photo').style.transform`));

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('logs:', logs.length ? logs.join('\n') : '(none)');
ws.close();
process.exit(0);
