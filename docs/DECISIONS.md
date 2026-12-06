# 实现决策与 waiver

## D001 — Holotope API 以固定声明为准

所有 Holotope 调用按 `node_modules/@holotope/*/dist/**/*.d.ts@0.0.28` 核对。未修改 `node_modules`，未使用 patch。

## D002 — 裁剪边界与投影检查

规范投影章节要求 `w≤d−ε`，而 Phase 1 任务列表中出现 `w>=d−ε` 抛错的文字。实现采用前者：边界可投影，超出才抛 `ProjectionClipError`。否则 4D 裁剪产生的交点会被投影再次丢弃。`projection.test.ts` 明确覆盖边界 `5.999` 和外部 `5.9991`（`d=6, ε=0.001`）。

## D003 — 88 约束秩表的计数解释

规范秩表“32 棱 + 24 对角线 + 8 体对角线”与数量 88 存在算术不一致。实现将 88 行解释为 **32 棱 + 48 面对角线（每面两条）+ 8 体对角线**，并验证秩 54。默认物理网络始终为规范的 32+24=56，不受此解释影响。

## D004 — 仅 beauty 目标使用 4× MSAA

`EffectComposer` 默认克隆 4× MSAA 到 beauty 和全屏合成目标。实现保留 `renderTarget2`（RenderPass beauty）为 4× MSAA，将全屏 composite 写目标设为非 MSAA，避免无意义的二次多重采样。WebGLRenderer 默认帧缓冲仍 `antialias:true`；不是关闭规范要求的 beauty MSAA。

## D005 — 窄屏适配只改变 3D 相机

当画幅变窄时，以 `9×max(1,0.78/aspect)` 调整 3D 相机距离。4D 顶点、刚体姿态、投影公式和尺寸映射不变；不通过 Three.js 几何缩放伪装 4D。

## D006 — DEV 测试钩子隔离

`main.ts` 仅在 `import.meta.env.DEV` 为真时动态导入 `testHooks.ts`。`?test=1` 只控制初始暂停和自适应质量，不能开启钩子。生产构建以 grep 验证。

## W001 — 高分辨率性能 waiver（未解决）

- **原因**：有头 Chromium 的 Intel UHD / D3D11 测试机上，宇宙主题在 1920×1080 DPR1 的真实动画中位 33.00 fps，低于 55 fps。SwiftShader 更慢且不代表硬件。
- **风险**：集成 GPU 在高分辨率或高 DPR 下不能稳定达到目标帧率。
- **补偿**：beauty/composite MSAA 去重、Wire 跳过法线预 pass 与边缘采样、UI 10 Hz 限频、无三角函数纸纹哈希、暂停零重复 GPU 绘制；保留 DPR/纸纹/后处理分辨率自适应，draw calls 与三角形均低于预算。
- **验证**：300+300 帧实测记录于 `docs/ACCEPTANCE.md`；未通过降低物理精度、改变 dt 或伪造测试结果掩盖。

## D007 — 深空宇宙视觉覆盖原纸张主题

用户后续明确要求星空背景、时空边缘、闪烁宇宙光柱和装饰顶点。实现采用固定种子的 1800 星点、解析星云、双层棱线、32 条流动光柱与 16 个星核/星芒。该视觉变化不改变 4D 顶点变换、物理状态所有权、投影公式或确定性测试；不使用外部贴图。

## D008 — 审计缺陷修复与按需渲染

Ortho 仅丢弃 `w`，不再执行透视超平面裁剪。Reset 同步所有编辑控件与 outlines；Resize 保留相机 orbit 方向和 pan target。暂停/reduced-motion 静止状态使用 dirty 渲染，仅状态、尺寸或相机变化时绘制；恢复动画后仍使用固定物理步长。