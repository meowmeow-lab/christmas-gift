// 调试用：用"假摄像头"启动无头 Chrome，验证摄像头授权 + 手势模型加载这条链路
import {writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const PORT = 9334;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'cam.png';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'cdp-cam-'));
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--headless=new',
  '--no-first-run',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--window-size=1200,760',
  'about:blank',
], {stdio: 'ignore'});

let targets = [];
for (let i = 0; i < 60; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(300);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));

let id = 0;
const pending = new Map();
const logs = [];
const reqs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 500));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'log'].includes(m.params.type))
    logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level))
    logs.push('LOG ' + m.params.entry.text.slice(0, 300));
  if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.url.slice(0, 120));
};
const send = (method, params = {}) =>
  new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id: i, method, params})); });
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true});
  return r.result?.value ?? r.exceptionDetails?.text;
};

await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 760, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(9000);

const t0 = Date.now();
const ok = await evalJs(`startCamera().then(r => r)`);
console.log('startCamera ->', ok, `(${Date.now() - t0} ms)`);
await sleep(6000);
console.log('state:', await evalJs(`JSON.stringify({
  camHidden: document.getElementById('cam').hidden,
  camState: document.getElementById('cam-state').textContent,
  gesture: document.getElementById('cam-gesture').textContent,
  toggle: document.getElementById('gesture-toggle').checked,
  video: [camVideo.videoWidth, camVideo.videoHeight, camVideo.readyState],
  detector: !!detector,
  toast: document.getElementById('toast')?.textContent,
})`));

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('外部请求:', reqs.filter(u => !u.startsWith('file:') && !u.startsWith('blob:') && !u.startsWith('data:')));
console.log('logs:', logs.length ? [...new Set(logs)].join('\n') : '(none)');
ws.close();
chrome.kill();
process.exit(0);
