# 验收记录

更新日期：2026-12-06。所有证据均来自新项目的可执行测试与新截图，未使用旧 golden。当前视觉为用户要求的深空宇宙主题。

## 自动化结果

- Vitest：10 个测试文件、39 项测试通过。
- 全浏览器 Playwright：24 项通过、6 项按规则跳过。
- Chromium：交互、Reset、暂停 GPU、Resize 相机、ARIA、reduced motion、移动抽屉、Wire/Cells golden 与性能采样通过。
- Firefox / WebKit：各 7 项非 golden smoke 通过；golden 和性能采样按规范仅 Chromium。
- 新 golden：`tests/visual/golden/wire.png`、`tests/visual/golden/cells.png`。
- 宇宙主题截图：`artifacts/cosmic-wire.png`、`artifacts/cosmic-cells.png`。

## 验收矩阵

| ID | 状态 | 证据 / 容差 |
|---|---|---|
| A01–A04 | 通过 | 拓扑计数、关联、Euler、棱长与正方形；精确或 `1e-12` |
| A05–A07 | 通过 | Rotor 正交、组合/逆、主角度与等倾 |
| A08–A10 | 通过 | 正交、透视、齐次矩阵与 4D 裁剪；新增 Ortho 漂移集成回归 |
| A11 | 通过 | 秩 32 / 54 / 54 / 54；默认零空间 10 |
| A12–A15 | 通过 | `I=5/3`；10 秒 `|L|`/动能守恒；力矩响应 |
| A16–A17b | 通过 | 56 约束恢复、残差与对跖探针质心 |
| A18–A19 | 通过 | 1000 步逐位确定；60 秒 7200 步 |
| A20–A21 | 视觉通过 | 新 golden 中近端粗实线、远端细虚线；宇宙主题使用星光青/金与蓝紫，仍保留线宽/虚线编码 |
| A22 | 部分验证 | 面按质心 `w`+`faceId` 稳定排序；已检查连续运行，未建立自动闪烁度量 |
| A23 | **未完全达标** | 宇宙主题在 Intel UHD 1920×1080 的真实动画中位 33.00 fps，见 waiver |
| A24 | 通过 | Wire 约 11 calls / 5090 tris；Cells 约 13 calls / 5186 tris，低于 60 / 10000 |
| A25 | 通过 | 宇宙主题 Chromium 新 golden，像素差阈值 `<0.2%` |
| A26 | 通过 | reduced motion、键盘、ARIA、移动抽屉 Playwright |
| A27 | 通过 | Chromium / Firefox / WebKit 全部测试统一收集页面与控制台错误 |
| A28 | 通过 | 生产构建后检查无 `__TESSERACT__` 与 `installTestHooks` |
| A29 | 通过 | `LICENSES.md` 与 `NOTICE` |
| A30 | 通过 | 新目录从零实现，无旧源码或旧图引用 |

## 本轮审计缺陷与回归

| 问题 | 修复 | 回归证据 |
|---|---|---|
| Ortho 错用透视裁剪面 | 仅 Persp 执行 `d−ε` 裁剪 | `tests/render/projectionIntegrity.test.ts`，不同 `d` 下 Ortho 图元完全一致 |
| Reset 后 Free drift/阻尼/角速度显示过期 | `ControlPanel.syncControls()` 仅 reset 时同步编辑字段 | Playwright Reset 场景 |
| 暂停仍持续 GPU 绘制 | dirty/on-demand 渲染，OrbitControls change 标脏 | Playwright 渲染计数在暂停 350 ms 内保持不变 |
| Resize 重置 orbit/pan | 保留 controls.target 和相机相对方向，仅按 aspect 调整距离 | Playwright 方向点积约 1、target 完全一致 |
| Cells→Reset 残留 normal pass | Reset 同步关闭 outlines | 统一状态入口 |
| Frame 测试钩子质心恒零 | 从 16 粒子实际位置计算质心 | 类型与跨浏览器回归 |

## 性能方法

`tests/visual/performance.spec.ts` 在 1920×1080、DPR1 下先恢复动画，再执行 300 帧预热 + 300 帧测量，输出后端、median/p95、draw calls 与 triangles。软件 SwiftShader 数据只作为软件后端证据，不能替代硬件 Gate。

有头 Chromium / Intel UHD / D3D11，宇宙主题真实动画：

| 视口 | 中位帧时间 | 中位 FPS | p95 帧时间 | Draw / Triangles |
|---|---:|---:|---:|---:|
| 1920×1080 | 30.3 ms | 33.00 | 36.3 ms | 11 / 5090 |

## 已知限制

A23 高分辨率目标在当前 Intel UHD 测试机上未满足，不作“全部性能达标”声明。自适应质量在非测试模式下降低 DPR、关闭颗粒并降低后处理分辨率；物理 dt 不变。暂停时不再重复 GPU 绘制，降低静态页面能耗。