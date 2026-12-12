<p align="center">
  <img src="./assets/readme/banner.png" width="100%" alt="Christmas Gift —— 用手势种出一棵粒子圣诞树，打包成单个 HTML 礼物">
</p>

<div align="center">

[![three.js](https://img.shields.io/badge/three.js-r159-1b2b3a?style=flat-square&logo=threedotjs&logoColor=white)](./gift-remotion/host.html)
[![Remotion](https://img.shields.io/badge/Remotion-4.0.549-0b84f3?style=flat-square&logo=remotion&logoColor=white)](./gift-remotion/src)
[![MediaPipe Hands](https://img.shields.io/badge/MediaPipe-Hands-0f9d58?style=flat-square&logo=google&logoColor=white)](./gift-remotion/vendor/mediapipe)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square&logo=opensourceinitiative&logoColor=white)](./LICENSE)

</div>

---

## 1. 它是什么

一份可以发给别人的圣诞礼物：打开是一个黑屏，轻触屏幕后用隔空手势种出一棵粒子圣诞树，主题轮播完自动拆开一封信，读完把照片显影成胶片挂到树上。全程打包成**一个 HTML 文件**，对方双击就能看，不需要安装任何东西，也不需要联网。

- **单文件交付**：three.js r159、Remotion 组件、MediaPipe 手势模型（wasm 9.4 MB + 模型 7.8 MB）和照片全部在构建时内联，产物是一个 20 MB 以上的 `.html`，运行时零外部请求。
- **手势驱动，键盘兜底**：张开手掌、握拳、比耶、单指、双手比心五种手势；没有摄像头时按空格或点屏幕也能走完全流程。
- **内容可换**：称呼、信正文、照片都来自 `gift.json` 和 `assets/`，改完重新构建即可；也可以在页面里按 `E` 直接编辑并导出成品。
- **两种模式**：礼物模式全程只显示圣诞树；`?gift=0` 进入调参模式，可调主题、双色、粒子数、亮度、辉光。
- **细节做了几轮打磨**：六出枝杈的雪花纹理、丝绒质感的地面光圈、圆柱截面的螺旋丝带、粒子构成的 3D 树顶星与爱心。

## 2. 效果预览

| 粒子树 | 信封 | 照片挂树 |
|---|---|---|
| ![粒子圣诞树](./docs/screenshots/tree.png) | ![信封与信纸](./docs/screenshots/letter.png) | ![胶片挂在树上](./docs/screenshots/films.png) |

三张图都由 `gift-remotion/demo/index.html`（示例文案 + 占位渐变图）截取，不含任何真实礼物内容。

## 3. 过程 / 工作原理

![从内容到礼物文件的六个步骤](./assets/readme/flow.png)

1. **写内容**：`gift.json` 填称呼、落款和信正文，`assets/` 放 `photo1.jpg`…`photoN.jpg`。
2. **构建**：`node build.mjs` 用 esbuild 把 `src/main.tsx` 打成 IIFE bundle，连同 three.js、手势模型、照片一起内联进 `host.html`。
3. **发出去**：产物是 `dist/christmas-gift.html` 一个文件，复制或直接发给对方。
4. **手势开场**：页面按 `intro → palm → wand → drawing → tour → heart → letter → free` 推进；伸手掌过第一关，握拳开始绘树，随后六套主题轮播。
5. **自动开信**：Remotion Player 在页面里实时渲染信封动画，播完留 9 秒读信，然后自动收起。
6. **照片挂树**：每张照片显影成一条 35mm 胶片挂到树上，点开可左右翻看。

产出：

| 产物 | 说明 |
|---|---|
| `gift-remotion/dist/christmas-gift.html` | 用真实内容构建的成品，发给收礼人 |
| `gift-remotion/demo/index.html` | 用示例内容构建的演示版，已提交到仓库，双击即可看 |
| `gift-remotion/vendor/mediapipe/` | 手势模型与 wasm，构建时内联，页面因此可离线运行 |

## 4. 快速开始

### 4.1 前置条件

- Node.js 18 及以上（实测 v22.23.4，npm 10.9.9）。
- `npm install` 需要联网；构建出来的 HTML 运行时不联网。
- 浏览器需支持 WebGL 与 `showModal`（Chrome、Edge、Safari 近几年的版本都可以）。
- 只有跑 `tools/` 里的截图和验证脚本才需要本机装有 Chrome 或 Edge。

### 4.2 安装

```bash
git clone https://github.com/meowmeow-lab/christmas-gift.git
cd christmas-gift/gift-remotion
npm install
```

### 4.3 写内容

```bash
cp gift.example.json gift.json
```

改 `gift.json`，再把照片放进 `gift-remotion/assets/`：

```json
{
  "to": "你",
  "from": "我",
  "body": "第一行\n第二行\n第三行"
}
```

### 4.4 构建

```bash
node build.mjs          # 真实内容 → dist/christmas-gift.html
node build.mjs --demo   # 示例内容 → demo/index.html
```

`gift.json` 或 `assets/` 不存在时会自动回退到示例内容，所以刚 clone 下来也能直接构建。

### 4.5 验证

不想装 Node 的话，直接双击 `gift-remotion/demo/index.html`：看到黑屏提示「轻触屏幕 · 开启这份礼物」就说明正常。按 `E` 打开「准备礼物」编辑器，填好内容、选好照片，点「导出成品 HTML」下载的也是同一个单文件成品。

## 5. 工具 / 命令说明

| 命令 | 做什么 | 关键参数 |
|---|---|---|
| `node build.mjs` | 用 `gift.json` + `assets/` 构建成品 | 无 |
| `node build.mjs --demo` | 用示例内容构建演示版 | `--demo` |
| `npm run studio` | 用 Remotion Studio 单独调信封与胶片合成 | 首次运行需联网下载 `@remotion/cli` |
| `node tools/render-readme-assets.mjs` | 重新生成 `assets/readme/` 的首图与流程图 | `CHROME=` 指定浏览器路径 |
| `node tools/capture-readme-shots.mjs` | 重新生成 `docs/screenshots/` 三张截图 | 同上 |
| `node tools/cdp-camera.mjs` | 假摄像头 + 抓包，确认页面零外部请求 | 无 |
| `node tools/cdp-letter2.mjs` | 自动走一遍礼物流程并断言阶段状态 | 无 |

`tools/` 下其余 `cdp-*.mjs` 是开发期的单点验证脚本（截图、点击、相册），不参与构建。

## 6. 配置与目录

`gift.json` 字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `to` | string | 收信人称呼，缺省为「你」 |
| `from` | string | 落款，缺省为「我」 |
| `body` | string | 信正文，按换行分段；行数决定信纸高度与动画时长 |
| `photos` | string[] | 照片 data URL，由构建脚本写入，不需要手填 |
| `final` | boolean | 导出成品时置为 `true`，隐藏「准备礼物」按钮，收礼人不会误改 |

照片文件必须叫 `photoN.jpg`（构建脚本只匹配 `photo\d+\.jpg`，按数字排序）。页面内编辑器接受 JPG / PNG / WebP。

URL 参数（调试与截图用）：

| 参数 | 取值 | 作用 |
|---|---|---|
| `?gift=0` | — | 关掉礼物流程，直接进入可调参的圣诞树 |
| `?stage=` | `intro` `palm` `wand` `drawing` `tour` `heart` `letter` `free` | 直接跳到某个阶段 |
| `?theme=` | `xmas` `sakura` `gold` `ice` `starry` `rainbow` | 初始主题 |
| `?count=` | 20000–300000 | 粒子数，默认 45000 |
| `?topper=` | `star` / `heart` | 树顶造型 |
| `?pure=1` | — | 纯净模式，隐藏全部界面 |
| `?draw=` | 0–1 | 把绘树进度钉死在指定值 |
| `?dpr=` | 1–3 | 设备像素比，默认 2 |
| `?snap=1` | — | CSS 动画与胶片直接跳到终态，方便截图 |
| `?letterFrame=` | 帧号 | 信封定格到第 N 帧 |
| `?prep=1` | — | 打开后自动弹出「准备礼物」编辑器 |
| `?album=1` | — | 打开后自动弹出相册 |
| `?demo=1` | — | 用 6 张占位照片替换真实照片 |
| `?selftest=1` | — | 用合成关键点跑一遍手势分类，结果写在页面与标题里 |

手势与按键：

| 输入 | 作用 |
|---|---|
| 张开手掌 | 礼物流程第一关；平时旋转视角 |
| 握拳 | 开始绘树 |
| 比耶 | 切换树顶星 / 爱心 |
| 单指 | 旋转视角 |
| 双手比心 | 打开信封 |
| `空格` / `回车` / 点屏幕 | 礼物模式下推进到下一阶段（没有摄像头也能走完） |
| `E` | 打开「准备礼物」编辑器 |
| `D` / `T` / `H` | 调参模式下：重新绘树 / 换树顶 / 纯净模式 |

目录结构：

```text
christmas-gift/
├── README.md
├── LICENSE
├── assets/readme/            # 首图 banner.png 与流程图 flow.png
├── docs/screenshots/         # README 用的三张截图
└── gift-remotion/
    ├── host.html             # 宿主页面：粒子树、手势、礼物流程、编辑器
    ├── src/                  # Remotion 组件：Envelope.tsx 信封、FilmStrip.tsx 胶片、main.tsx 挂载
    ├── build.mjs             # 打包并内联，产出单文件 HTML
    ├── gift.example.json     # 示例文案
    ├── assets.example/       # 6 张占位渐变图
    ├── vendor/mediapipe/     # 手势模型与 wasm（构建时内联）
    ├── tools/                # 截图、渲染素材与 CDP 验证脚本
    ├── demo/index.html       # 已构建好的演示版
    └── dist/                 # 真实内容成品（不进仓库）
```

## 7. 设计取舍

- **为什么坚持单文件**：对方收到的是一个文件，不用教他装什么、点什么。代价是体积 20 MB 以上，主要来自手势模型和 wasm。
- **手势模型为什么离线化**：模型原本从 `storage.googleapis.com` 拉取，实测走代理要 19 秒，国内常常直接连不上。现在模型与 wasm 放在 `vendor/` 里内联；文件缺失时回退 CDN，并在提示里区分「摄像头没授权」「没有摄像头」「模型加载失败」。
- **加法混合下 `opacity` 无效**：粒子和光圈用加法混合，alpha 不参与 RGB，亮度只能靠缩放颜色实现，所以光圈亮度是常量 `RING_GAIN` 而不是样式里的透明度。
- **树顶用粒子而不是实体网格**：实体网格在辉光下像哑光塑料。改为 2600 个带棱面法线的粒子做兰伯特着色，并压低亮度避免重叠处糊成一团白。
- **信封只播一次**：同一页面重开信不会重播，真正会重播的是刷新页面。用 sessionStorage 记住「这封信播过了」，重开直接跳到末帧；改过内容后清除记录重新播。
- **Player 兜底要等 ref**：Remotion Player 的 imperative handle 是异步挂载的，effect 首次执行时 `ref.current` 还是 `null`，直接 `return` 会让整条播放兜底失效。改为轮询等 ref 出现再启动播放或定位到末帧。
- **礼物模式不显示界面**：送给对方时不需要主题和参数面板，所以礼物模式全程隐藏顶栏与面板，只保留按 `E` 的隐藏入口；成品导出后连这个入口也去掉。

## 8. 手动排查 / 本地开发

```bash
cd gift-remotion
npm install
node build.mjs --demo                       # 重建演示版
node tools/cdp-camera.mjs                   # 验证零外部请求与摄像头流程
node tools/cdp-letter2.mjs                  # 验证礼物流程六个阶段
```

常见现象：

- **一直黑屏**：WebGL 被禁用或显卡驱动异常，换 Chrome / Edge 打开。
- **提示「摄像头或手势模型不可用」**：提示里会写明具体原因（未授权、没有设备、被其他程序占用、在内嵌预览里打开）。按空格可以继续走流程。
- **手势识别不准**：手离摄像头太远或逆光；`?selftest=1` 可以先确认分类逻辑本身没问题。
- **照片没挂上去**：检查文件名是否为 `photoN.jpg`，或者直接用页面里的编辑器选图。
- **想调参数**：加 `?gift=0` 进入调参模式。

## 9. 常见问题

**收礼人必须有摄像头吗？** 不需要。空格、回车或点击屏幕都能推进每个阶段，只是少了隔空操作。

**运行时要联网吗？** 不需要。构建产物零外部请求，可以断网打开。

**为什么文件这么大？** 内联了 16.8 MB 的手势模型与 wasm，以及 6 张照片的 base64。

**能改成别的节日吗？** 可以。改 `gift.json` 的文案、`host.html` 里的提示语，主题用 `?theme=` 换配色即可。

**能商用吗？** 本仓库代码是 MIT，但产物里内联了 Remotion 的运行时。Remotion 采用自有许可，个人和小团队免费，较大的公司需要购买许可，以 <https://www.remotion.dev/license> 为准。

## 10. License

[MIT](./LICENSE) © 2026 meowmeow-lab

第三方组件：

| 组件 | 版本 | 许可 | 位置 |
|---|---|---|---|
| three.js | r159 | MIT | 内联在 `gift-remotion/host.html` |
| MediaPipe Tasks Vision | 0.10.14 | Apache-2.0 | `gift-remotion/vendor/mediapipe/` |
| MediaPipe Hand Landmarker 模型 | float16 v1 | Apache-2.0 | `gift-remotion/vendor/mediapipe/hand_landmarker.task` |
| Remotion / @remotion/player | 4.0.549 | Remotion License | npm 依赖，bundle 内联进产物 |
| React / React DOM | 18.3.1 | MIT | npm 依赖 |
