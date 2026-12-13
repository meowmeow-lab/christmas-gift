// 打包 Remotion 组件，并内联进宿主 HTML，产出仍然是一个可直接双击打开的单文件。
//
//   node build.mjs           用 gift.json + assets/ 里的真实内容构建 → dist/christmas-gift.html
//   node build.mjs --demo    用 gift.example.json + assets.example/ 构建 → demo/index.html（可提交到仓库的演示版）
//
// 两个内容目录都不存在时自动回退到示例内容，所以刚 clone 下来也能直接构建。
import {build} from 'esbuild';
import {readFile, readdir, writeFile, mkdir, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, 'host.html');
const DEMO = process.argv.includes('--demo');
const exists = (p) => access(p).then(() => true, () => false);

/* 礼物内容 + 照片：真实内容优先，缺了就用示例 */
const giftPath = !DEMO && (await exists(path.join(here, 'gift.json'))) ? 'gift.json' : 'gift.example.json';
const assetDir = !DEMO && (await exists(path.join(here, 'assets'))) ? 'assets' : 'assets.example';
const out = DEMO ? path.join(here, 'demo', 'index.html') : path.join(here, 'dist', 'christmas-gift.html');

const res = await build({
  entryPoints: [path.join(here, 'src/main.tsx')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  jsx: 'automatic',
  define: {'process.env.NODE_ENV': '"production"'},
  write: false,
  legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const gift = JSON.parse(await readFile(path.join(here, giftPath), 'utf8'));
const files = (await readdir(path.join(here, assetDir)))
  .filter((f) => /^photo\d+\.jpg$/.test(f))
  .sort((a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10));
gift.photos = await Promise.all(
  files.map(async (f) => 'data:image/jpeg;base64,' + (await readFile(path.join(here, assetDir, f))).toString('base64'))
);
const giftJson = JSON.stringify(gift).replaceAll('<', '\\u003c');

let html = await readFile(src, 'utf8');
const giftMarker = /(<script type="application\/json" id="gift">)[\s\S]*?(<\/script>)/;
if (!giftMarker.test(html)) throw new Error('宿主 HTML 里找不到 gift JSON');
html = html.replace(giftMarker, (_, a, b) => a + giftJson + b);

const marker = /<script id="gift-remotion">[\s\S]*?<\/script>/;
if (!marker.test(html)) throw new Error('宿主 HTML 里找不到 <script id="gift-remotion"> 占位');
html = html.replace(marker, () => `<script id="gift-remotion">${js}</script>`);

/* 手势模型：把 vendor/mediapipe 下的四个文件以 base64 内联，页面因此离线可用（缺文件则留空，运行时回退 CDN） */
const mpDir = path.join(here, 'vendor', 'mediapipe');
const mpFiles = { 'mp-bundle': 'vision_bundle.mjs', 'mp-loader': 'vision_wasm_internal.js', 'mp-wasm': 'vision_wasm_internal.wasm', 'mp-model': 'hand_landmarker.task' };
let mpBytes = 0;
for (const [id, file] of Object.entries(mpFiles)) {
  const re = new RegExp(`(<script type="text/plain" id="${id}">)[\\s\\S]*?(<\\/script>)`);
  if (!re.test(html)) throw new Error(`宿主 HTML 里找不到 #${id} 占位`);
  let b64 = '';
  try {
    const buf = await readFile(path.join(mpDir, file));
    mpBytes += buf.length;
    b64 = buf.toString('base64');
  } catch {
    console.warn(`⚠ 缺少 vendor/mediapipe/${file}，手势模型将回退到 CDN（需要联网）`);
  }
  html = html.replace(re, (_, a, b) => a + b64 + b);
}

/* 内联 BGM（从对应素材目录读取 bgm.mp3 / bgm2.mp3；演示版 --demo 不包含私人音频），单文件离线可用 */
const inlineAssets = [
  { id: 'gift-bgm', file: path.join(here, assetDir, 'bgm.mp3'), label: 'BGM 1' },
  { id: 'gift-bgm2', file: path.join(here, assetDir, 'bgm2.mp3'), label: 'BGM 2' },
];
let extraBytes = 0;
for (const item of inlineAssets) {
  const re = new RegExp(`(<script type="text/plain" id="${item.id}">)[\\s\\S]*?(<\\/script>)`);
  if (!re.test(html)) throw new Error(`宿主 HTML 里找不到 #${item.id} 占位`);
  let b64 = '';
  for (const cand of [item.file, item.fallback].filter(Boolean)) {
    try {
      const buf = await readFile(cand);
      extraBytes += buf.length;
      b64 = buf.toString('base64');
      break;
    } catch {}
  }
  html = html.replace(re, (_, a, b) => a + b64 + b);
}

await mkdir(path.dirname(out), {recursive: true});
await writeFile(out, html, 'utf8');
console.log(
  `内容 ${giftPath} + ${assetDir}（${files.length} 张照片） · bundle ${(js.length / 1024).toFixed(0)} KB · 音频+材质 ${(extraBytes / 1048576).toFixed(1)} MB · 手势模型 ${(mpBytes / 1048576).toFixed(1)} MB → ${path.relative(here, out)} ${(html.length / 1048576).toFixed(1)} MB`
);
