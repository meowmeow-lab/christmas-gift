// 调试用：打开页面（默认 ?gift=0 自由模式），等待后截图并打印控制台错误
import {writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const PORT = 9333;
const URL_ = process.argv[2];
const OUT = process.argv[3] || 'shot.png';
const WAIT = Number(process.argv[4] || 9000);
const PRE = process.argv[5] || '';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--headless=new',
  '--no-first-run',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--window-size=1200,760',
  'about:blank',
], {stdio: 'ignore', detached: false});

let targets = [];
for (let i = 0; i < 60; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(300);
}
const page = targets.find((t) => t.type === 'page');
if (!page) { console.log('no page target'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));

let id = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 700));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 500));
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level))
    logs.push('LOG ' + m.params.entry.text.slice(0, 500));
};
const send = (method, params = {}) =>
  new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id: i, method, params})); });
const evalJs = async (expr) => (await send('Runtime.evaluate', {expression: expr, returnByValue: true})).result?.value;

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 760, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_});
await sleep(WAIT);

console.log('state:', await evalJs(`JSON.stringify({
  stage: document.body.dataset.stage,
  gift: document.body.classList.contains('gift'),
  veil: document.querySelector('#veil')?.style.opacity,
  films: document.querySelectorAll('#film-layer [data-film]').length,
})`));

if (PRE) { await evalJs(PRE); await sleep(2500); }
if (process.env.DEBUG_EXPR) console.log('debug:', await evalJs(process.env.DEBUG_EXPR));

const shot = await send('Page.captureScreenshot', {format: 'png'});
await writeFile(OUT, Buffer.from(shot.data, 'base64'));
console.log('logs:', logs.length ? [...new Set(logs)].join('\n') : '(none)');
ws.close();
chrome.kill();
process.exit(0);
