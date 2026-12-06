# 参考资料

## 固定依赖

- Three.js r187（MIT）：https://github.com/mrdoob/three.js/releases/tag/r187
- Three.js LineSegments2：https://threejs.org/docs/#examples/en/lines/LineSegments2
- Three.js OutlinePass 示例：https://threejs.org/examples/webgl_postprocessing_outline.html
- Holotope.js 0.0.28（MIT）：https://github.com/nikilp/holotope.js
- Holotope 文档：https://nikilp.github.io/holotope.js/docs/

## 4D 几何与交互参考

以下项目只用于理解拓扑、参数化或交互组织；本项目未复制其源码。

- `tsherif/tesseract-explorer`（MIT）：https://github.com/tsherif/tesseract-explorer
- `mhollingshead/ncube`（MIT）：https://github.com/mhollingshead/ncube
- `ocramz/nd-phisijs`：https://github.com/ocramz/nd-phisijs — package.json 声明 MIT，仓库未检测到 LICENSE 文件，仅参考 N 维刚体架构。
- `beaumayns/box4d`：https://github.com/beaumayns/box4d — 未检测到许可证，仅参考碰撞/切片思路。

## 论文与技术资料

- Marc ten Bosch, *N-Dimensional Rigid Body Dynamics*, ACM Transactions on Graphics 39(4), 2020.
- Matthias Müller, Miles Macklin, Nuttapong Chentanez, Tae-Yong Kim, *XPBD: Position-Based Simulation of Compliant Constrained Dynamics*, MIG 2016.
- Miles Macklin, Matthias Müller, Nuttapong Chentanez, Tae-Yong Kim, *Small Steps in Physics Simulation*, MIG 2019.
- Andrew J. Hanson, *Visualizing Quaternions*, Morgan Kaufmann, 2006.
- Okabe & Ito, *Color Universal Design*：https://jfly.uni-koeln.de/color/
- Three.js `EffectComposer`、`RenderPass`、`ShaderPass`、`OutputPass`、`WebGLRenderTarget.samples` 文档。
- MDN WebGL2 / `DepthTexture` 相关资料。

## 实现归属

数学公式由上述公开理论导出；代码、着色器与 UI 在本新项目中实现。未从许可证不明的仓库复制代码，未使用任何旧截图作为参考或 golden。