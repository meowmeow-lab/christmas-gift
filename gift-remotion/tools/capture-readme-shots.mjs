// 重新生成 README 用的三张截图（都来自 demo/index.html，不含任何真实礼物内容）。
//   node tools/capture-readme-shots.mjs [demo/index.html 的 file:// 地址]
// 需要本机装有 Chrome / Edge；路径不对时用环境变量 CHROME 指定可执行文件。
import {writeFile, mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtempSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const URL_ = process.argv[2] || pathToFileURL(join(here, '..', 'demo', 'index.html')).href;
const OUT = join(here, '..', '..', 'docs', 'screenshots');
const PORT = 9337;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chromePath = process.env.CHROME || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => existsSync(p));
if (!chromePath) { console.error('找不到 Chrome / Edge，请设置环境变量 CHROME'); process.exit(1); }

const profile = mkdtempSync(join(tmpdir(), 'cdp-shots-'));
const chrome = spawn(chromePath, [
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
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id: i, method, params})); });
const evalJs = async (expr) => (await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true})).result?.value;
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', {format: 'png'});
  await writeFile(join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('✓', name);
};

await mkdir(OUT, {recursive: true});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 900, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL_ + '?gift=0'});
await sleep(6000);
await evalJs(`state.fixedDraw = 1; veilTarget = 1; revealTarget = 1; snowTarget = 1;
  document.getElementById('panel').style.display = 'none';
  document.getElementById('prompt').style.display = 'none';
  document.getElementById('topbar').style.display = 'none'; 1`);
await sleep(4000);
await shot('tree.png');

await evalJs(`goStage('letter')`);
await sleep(14000);          // 等动画播完（示例信件 4 行，比真实信件长）
await shot('letter.png');

await evalJs(`letter.close()`);
await sleep(9000);
await shot('films.png');

ws.close();
chrome.kill();
process.exit(0);
