# Tesseract / R⁴ — 4D NPR

<p align="right">
  <a href="./README.md">English</a> | <b>简体中文</b>
</p>

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)
![Three.js](https://img.shields.io/badge/Three.js-0.187.0-black.svg)
![Vite](https://img.shields.io/badge/Vite-8.4.1-purple.svg)
![Tests](https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-green.svg)
![WebGL2](https://img.shields.io/badge/Render-WebGL2%20NPR-orange.svg)

浏览器端四维超立方体深空观测仪：16 顶点、32 棱、24 正方形面、8 立方胞体，由严格的 **SO(4) 刚体旋转**或 **XPBD 约束网络**驱动，经独立的 **4D→3D 投影**后以 Three.js WebGL2 NPR + 宇宙奇观风格渲染。

![cosmic-wire](artifacts/cosmic-wire.png)

## ✨ 亮点

- 🧮 **真实 4D 数学** —— 所有可见的 4D 变化均来自真实的 4D 顶点变换与投影，不使用 3D 旋转/缩放/形变伪装第四维。
- ⚙️ **物理引擎拥有状态** —— 刚体与 XPBD 模式运行在固定 `dt = 1/120 s` 的 accumulator 上，渲染器是只读消费方。
- 🎨 **NPR 三渲二视觉** —— `LineSegments2` 屏幕空间像素墨线、深度+法线描边、纸张颗粒、星域与解析星云，全部程序化生成，不加载运行时 CDN、外部字体或外部贴图。
- 🔬 **完备测试** —— 39 项 Vitest（数学、拓扑、刚体、XPBD、确定性）、Chromium golden 图像、Firefox/WebKit smoke，以及 1920×1080 性能基准。

## 🚀 运行

```bash
npm install
npm run dev
```

开发服务器默认位于 `http://127.0.0.1:5173`。需要支持 WebGL2 的浏览器。

```bash
npm run typecheck
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:perf
npm run build
npm run preview
```

- `npm test`：数学、拓扑、刚体、XPBD 与确定性 Vitest。
- `npm run test:e2e`：Chromium 交互与 golden；Firefox/WebKit smoke。
- `npm run test:perf`：1920×1080、300 帧预热 + 300 帧采样，结果作为 `performance.json` 附件输出。
- `?test=1`：初始暂停并关闭自适应质量；不会开启任何测试钩子。
- `window.__TESSERACT__` 仅由 DEV 动态导入注册，生产构建不包含该赋值。

## ⌨️ 操作

| 输入 | 行为 |
|---|---|
| 左键拖拽 / 滚轮 | 3D 相机 orbit / zoom |
| Alt + 拖拽，Rigid 运行中 | XW/YW 持续短时力矩；刚体仍拥有朝向 |
| Alt + 拖拽，Rigid 暂停 | rotor teleport，清零角动量并丢弃插值历史 |
| Alt + 拖拽，Frame | 只改变 4D 观察 rotor，不修改粒子 |
| `Space` / `→` | 暂停或继续 / 暂停时单步 |
| `R` | 重置物理、相机与 UI |
| `1`–`4` | Simple、Double、Isoclinic、seeded Random 预设 |
| `W` / `C` / `O` / `D` | Wire / Cells / 投影切换 / 诊断 |
| 触摸 4D Pad | 与对应模式的 4D 操作语义一致 |

控制条在窄屏折叠为原生 `details` 抽屉。`prefers-reduced-motion` 下初始暂停。

![cosmic-cells](artifacts/cosmic-cells.png)

## 🧱 架构边界

- `src/math/`：纯 Float64 数学，无 Three.js；拓扑、Rotor4、两种独立投影、4D 裁剪、刚性秩。
- `src/physics/`：`RigidBody4` / `XpbdWorldN` 拥有全部模拟状态；固定 `dt=1/120 s`，accumulator 最多追赶 5 步。
- `src/render/`：只读物理快照；24 唯一面、`LineSegments2` 屏幕像素墨线、16 个 instanced 顶点、深度+法线描边。
- `src/ui/`：原生 DOM；通过 `App` 公开方法操作，不直接写渲染器或粒子。
- `src/app/App.ts`：生命周期、固定步、模式分派、HMR/卸载 dispose。

## 🌌 视觉与投影说明

默认是 **4D 透视投影** `s=d/(d−w)`，不是 3D 相机透视，也不是丢弃 `w` 的 4D 正交投影。视点在 `w=+d`；物体自身最近端为 `w=+R`、最远端为 `w=−R`（`R=2`）。深度同时使用颜色、线宽、透明度和虚线编码。视觉主题为深空星图：固定种子的 1800 星点、解析星云、双层时空棱线、32 条流动光柱，以及带星核/衍射星芒的 16 个顶点。所有资源均程序化生成，暂停与 reduced-motion 状态下视觉时钟冻结，空闲时不重复绘制。

4D 投影是多对一的，3D 中允许重叠和内外胞体视觉互换。本项目不声称"无穿模"，而以透明排序、深度线索与墨线表达正确的 4D 拓扑。

## ✅ 验收与限制

详见 `docs/ACCEPTANCE.md`。当前 39 项 Vitest、Chromium golden、Firefox/WebKit smoke 均通过。宇宙主题在硬件 Intel UHD 上 1920×1080 的真实动画测得中位 33.00 fps，未达到 55 fps 目标，已在 `docs/DECISIONS.md` 记录 waiver。软件 SwiftShader 结果不与硬件结果混用。

## 📚 文档

| 文档 | 内容 |
|---|---|
| [`docs/MATH.md`](docs/MATH.md) | Tesseract 拓扑、SO(4) rotor、投影 |
| [`docs/PHYSICS.md`](docs/PHYSICS.md) | 刚体、XPBD、固定步确定性 |
| [`docs/ACCEPTANCE.md`](docs/ACCEPTANCE.md) | 验收证据与截图 |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | 架构决策与 waiver |
| [`docs/REFERENCES.md`](docs/REFERENCES.md) | 先行研究与参考来源 |
| [`LICENSES.md`](LICENSES.md) / [`NOTICE`](NOTICE) | 依赖许可证与出处声明 |

## 📄 许可证

[MIT](LICENSE) © skywalkerqqq
