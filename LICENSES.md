# 依赖许可证

本项目运行时和构建依赖均通过 npm 固定版本安装；完整许可证文本保留在各依赖的 `node_modules/<package>/LICENSE`（或包内等价文件）中。

## 运行时

| 包 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| `three` | 0.187.0 | MIT | WebGL2 渲染与后处理 |
| `@holotope/core` | 0.0.28 | MIT | N 维数学、拓扑与 Rotor4 |
| `@holotope/three` | 0.0.28 | MIT | DragRotation4D 适配器 |
| `@holotope/physics` | 0.0.28 | MIT | 4D 刚体与 XPBD |

## 开发/测试

| 包 | 许可证 |
|---|---|
| `@types/three` 0.187.0 | MIT |
| TypeScript 7.0.2 | Apache-2.0 |
| Vite 8.4.1 | MIT |
| Vitest 5.1.2 | MIT |
| Playwright 1.65.2 | Apache-2.0 |

## MIT 许可证模板

上述 MIT 包各自的版权年份与持有人以其包内许可证为准：

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Apache-2.0 依赖的完整许可证与 NOTICE（如有）以其发行包为准。未修改任何依赖源码。