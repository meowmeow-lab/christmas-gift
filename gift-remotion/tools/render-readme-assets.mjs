// 渲染 README 用的首图与流程图（纯 HTML/CSS/SVG → 无头 Chrome 截图，不依赖 Pillow）。
//   node tools/render-readme-assets.mjs
// 产物：<仓库根>/assets/readme/banner.png（1200×600）、flow.png（1200 宽，高度随步骤数自适应）
// 需要本机装有 Chrome / Edge；路径不对时用环境变量 CHROME 指定可执行文件。
import {writeFile, mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtempSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', '..', 'assets', 'readme');
const PORT = 9341;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chromePath = process.env.CHROME || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => existsSync(p));
if (!chromePath) { console.error('找不到 Chrome / Edge，请设置环境变量 CHROME'); process.exit(1); }

/* ── 公共样式：极光夜空 ── */
const BASE = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#050a14;font-family:"Segoe UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;color:#eaf2ff;-webkit-font-smoothing:antialiased}
body{position:relative;overflow:hidden}
.aurora{position:absolute;inset:0;overflow:hidden}
.aurora i{position:absolute;display:block;border-radius:50%;filter:blur(70px);opacity:.55}
.a1{width:900px;height:340px;left:-160px;top:-120px;background:linear-gradient(90deg,#1fd1a5,#2a7bff)}
.a2{width:760px;height:300px;right:-180px;top:40px;background:linear-gradient(90deg,#7a5cff,#18c6c0)}
.a3{width:1100px;height:260px;left:120px;bottom:-150px;background:linear-gradient(90deg,#0d3b66,#1b8f7a)}
.stars{position:absolute;inset:0;opacity:.8}
.vig{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 45%,rgba(5,10,20,0) 40%,rgba(5,10,20,.82) 100%)}
`;

/* 粒子树：脚本生成 SVG 圆点，形状是三层锥形 + 螺旋丝带 + 树顶星 */
const TREE_SCRIPT = `
function rnd(seed){let s=seed;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const svg=document.getElementById('tree');
const r=rnd(20261225);
const add=(cx,cy,rad,fill,op)=>{const c=document.createElementNS(NS,'circle');c.setAttribute('cx',cx.toFixed(1));c.setAttribute('cy',cy.toFixed(1));c.setAttribute('r',rad.toFixed(2));c.setAttribute('fill',fill);c.setAttribute('opacity',op.toFixed(2));svg.appendChild(c)};
const PAL=['#7ef0d0','#59d8ff','#ffe7a3','#ff9fc4','#b9a2ff','#ffffff'];
for(let i=0;i<1500;i++){
  const t=Math.pow(r(),0.82);                 // 0 = 树顶，1 = 树底
  const y=70+t*330;
  const half=10+t*118;
  const x=180+(r()*2-1)*half;
  const edge=Math.abs(x-180)/half;            // 越靠边越亮，模拟体积光
  const col=PAL[Math.floor(r()*PAL.length)];
  add(x,y,0.7+r()*1.9,col,0.18+0.72*(0.35+0.65*edge)*r());
}
for(let i=0;i<9;i++){const t=i/8;const y=92+t*292;const x=180+Math.sin(t*Math.PI*3.1)* (14+t*104);add(x,y,2.6,'#ffd76a',0.95);add(x,y,7,'#ffd76a',0.16)}
for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;add(180+Math.cos(a)*15,52+Math.sin(a)*15,2.4,'#fff3c4',0.95);add(180+Math.cos(a)*15,52+Math.sin(a)*15,7,'#ffd76a',0.2)}
add(180,52,6,'#ffffff',1);
`;

/* ── 首图 1200×600 ── */
const banner = `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1200px;height:600px}
.wrap{position:relative;z-index:2;display:flex;align-items:center;height:100%;padding:0 76px}
.left{flex:1;padding-right:24px}
.eyebrow{display:inline-block;padding:6px 14px;border:1px solid rgba(255,255,255,.22);border-radius:999px;font-size:15px;letter-spacing:.14em;color:#bfe9ff;background:rgba(255,255,255,.05)}
h1{margin:22px 0 0;font-size:82px;line-height:1.02;font-weight:800;letter-spacing:-.02em;font-family:Georgia,"Times New Roman","Songti SC",serif;
  background:linear-gradient(92deg,#ffffff 0%,#bff3e4 46%,#ffd98a 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{margin-top:20px;font-size:25px;line-height:1.5;color:#cfe0f7;max-width:600px}
.chips{margin-top:30px;display:flex;flex-wrap:wrap;gap:10px;max-width:620px}
.chip{padding:8px 15px;border-radius:10px;font-size:16px;color:#dceaff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14)}
.right{width:360px;display:flex;justify-content:center}
#tree{width:360px;height:470px;overflow:visible}
.foot{position:absolute;z-index:2;left:76px;bottom:34px;font-size:15px;color:rgba(214,230,255,.62);letter-spacing:.06em}
</style></head><body>
<div class="aurora"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
<div class="vig"></div>
<svg class="stars" width="1200" height="600" id="st"></svg>
<div class="wrap">
  <div class="left">
    <span class="eyebrow">OPEN SOURCE · MIT</span>
    <h1>Christmas<br>Gift</h1>
    <p class="sub">用隔空手势种出一棵粒子圣诞树，读一封信，把照片挂上去 —— 打包成一个可以直接发给对方的 HTML 文件。</p>
    <div class="chips">
      <span class="chip">three.js 粒子树</span>
      <span class="chip">MediaPipe 手势</span>
      <span class="chip">Remotion 信封</span>
      <span class="chip">单文件 · 离线可用</span>
    </div>
  </div>
  <div class="right"><svg id="tree" viewBox="0 0 360 470"></svg></div>
</div>
<div class="foot">node build.mjs → dist/christmas-gift.html</div>
<script>
const NS='http://www.w3.org/2000/svg';
const st=document.getElementById('st');
let s=7;const rr=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
for(let i=0;i<160;i++){const c=document.createElementNS(NS,'circle');c.setAttribute('cx',(rr()*1200).toFixed(1));c.setAttribute('cy',(rr()*600).toFixed(1));c.setAttribute('r',(0.5+rr()*1.4).toFixed(2));c.setAttribute('fill','#fff');c.setAttribute('opacity',(0.15+rr()*0.6).toFixed(2));st.appendChild(c)}
${TREE_SCRIPT}
</script></body></html>`;

/* ── 流程图：6 步 ── */
const steps = [
  ['doc', '写内容', 'gift.json 填称呼与信正文，<br>assets/ 放 photo1…6.jpg'],
  ['bolt', '构建', 'node build.mjs<br>把树、手势模型、信封全部内联'],
  ['play', '发出去', 'dist/christmas-gift.html<br>单个文件，双击即可打开'],
  ['puzzle', '手势开场', '伸手掌 → 握拳绘树<br>主题巡礼 → 比心'],
  ['check', '自动开信', 'Remotion 实时渲染信封<br>读完 9 秒后自动收起'],
  ['branch', '照片挂树', '显影成 35mm 胶片<br>挂在树上，随手可翻'],
];
const ICON = {
  doc: '<path d="M6 3h8l5 5v13H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 3v5h5M9 13h7M9 17h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  play: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>',
  puzzle: '<path d="M4 20 15 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="m15.5 3 .9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor"/><path d="m20 13 .5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="currentColor"/>',
  check: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m7.5 12.3 3.2 3.2 6-6.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  branch: '<rect x="4" y="3" width="16" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="7" width="8" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 6.5h.01M6 12h.01M6 17.5h.01M18 6.5h.01M18 12h.01M18 17.5h.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};
const flow = `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
body{width:1200px;padding:44px 48px 48px;background:#070d1a}
.aurora i{opacity:.32}
h2{position:relative;z-index:2;font-size:26px;font-weight:700;letter-spacing:.02em}
h2 span{margin-left:12px;font-size:16px;font-weight:400;color:rgba(207,224,247,.7)}
.grid{position:relative;z-index:2;margin-top:28px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.card{position:relative;padding:22px 22px 20px;border-radius:16px;background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.14)}
.card b{display:block;font-size:19px;margin:14px 0 8px}
.card p{font-size:15px;line-height:1.65;color:#c6d8f2}
.ico{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#0a1220;background:linear-gradient(135deg,#7ef0d0,#ffd76a)}
.ico svg{width:26px;height:26px}
.no{position:absolute;top:18px;right:20px;font-size:34px;font-weight:800;color:rgba(255,255,255,.13);font-family:Georgia,serif}
.arrow{position:absolute;right:-16px;top:50%;transform:translateY(-50%);z-index:3;width:20px;height:20px;color:#ffd76a}
</style></head><body>
<div class="aurora"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
<div class="vig"></div>
<h2>从一份内容到一个礼物文件<span>6 步，全程本地完成</span></h2>
<div class="grid">
${steps.map(([ic, t, d], i) => `<div class="card"><span class="no">${i + 1}</span><div class="ico"><svg viewBox="0 0 24 24">${ICON[ic]}</svg></div><b>${t}</b><p>${d}</p>${
  i % 3 !== 2 ? '<svg class="arrow" viewBox="0 0 24 24"><path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''
}</div>`).join('\n')}
</div></body></html>`;

const profile = mkdtempSync(join(tmpdir(), 'readme-assets-'));
const chrome = spawn(chromePath, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run',
  '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank',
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

await mkdir(OUT, {recursive: true});
await send('Runtime.enable');
await send('Page.enable');

const shoot = async (html, name, width) => {
  await send('Emulation.setDeviceMetricsOverride', {width, height: 200, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url: 'data:text/html;charset=utf-8,' + encodeURIComponent(html)});
  await sleep(900);
  const h = Math.ceil(await evalJs('document.documentElement.scrollHeight'));
  const r = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip: {x: 0, y: 0, width, height: h, scale: 1}});
  await writeFile(join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log(`✓ ${name} ${width}×${h}`);
};

await shoot(banner, 'banner.png', 1200);
await shoot(flow, 'flow.png', 1200);

ws.close();
chrome.kill();
process.exit(0);
