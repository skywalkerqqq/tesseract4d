import type { App } from '../app/App';
import { buildFrameConstraints, rigidityRank } from '../math/rigidity';
import { createTesseract } from '../math/tesseract';
import { element } from './dom';

const LABELS: Readonly<Record<string, string>> = {
  fps: '帧率',
  steps: '物理步数',
  accumulator: '时间累积器',
  residual: '约束残差',
  rank: '刚性秩',
  render: '渲染负载',
  angles: '主角度',
  depth: '深度范围',
  mode: '当前模式',
  quality: '画质',
};

export class Diagnostics {
  private readonly root = element('aside', 'diagnostics');
  private readonly rows = new Map<string, HTMLElement>();
  private readonly rank = rigidityRank(
    createTesseract(),
    buildFrameConstraints(createTesseract()),
  );
  private lastUpdate = 0;

  public constructor(parent: HTMLElement) {
    this.root.setAttribute('aria-label', '诊断面板');
    this.root.hidden = true;
    this.root.append(element('strong', undefined, '运行诊断 / D'));
    const list = element('dl');
    this.root.append(list);
    for (const key of Object.keys(LABELS)) {
      const term = element('dt', undefined, LABELS[key]);
      const value = element('dd', 'mono', '—');
      this.rows.set(key, value);
      list.append(term, value);
    }
    parent.append(this.root);
  }

  private set(key: string, value: string): void {
    const row = this.rows.get(key);
    if (row) row.textContent = value;
  }

  public update(app: App): void {
    const now = performance.now();
    if (now - this.lastUpdate < 100) return;
    this.lastUpdate = now;
    this.root.hidden = !app.state.diagnosticsVisible;
    if (this.root.hidden) return;
    const diagnostics = app.diagnostics();
    const angles = app.principalAngles();
    const mode = app.state.mode === 'rigid' ? '刚体' : '约束网';
    const projection = app.state.projection === 'persp' ? '透视' : '正交';
    this.set('fps', `中位 ${diagnostics.fpsMedian.toFixed(1)} / 百分之九十五分位 ${diagnostics.fpsP95.toFixed(1)}`);
    this.set('steps', `当前帧 ${diagnostics.frameSteps} 步`);
    this.set('accumulator', diagnostics.accumulator.toExponential(3));
    this.set('residual', `${diagnostics.constraintValue.toExponential(2)} / ${diagnostics.compliantResidual.toExponential(2)}`);
    this.set('rank', `${this.rank} · 零空间 ${64 - this.rank}`);
    this.set('render', `${diagnostics.drawCalls} 次绘制 · ${diagnostics.triangles} 个三角形`);
    this.set('angles', `${(angles[0] * 180 / Math.PI).toFixed(3)}° / ${(angles[1] * 180 / Math.PI).toFixed(3)}°`);
    this.set('depth', `w ${diagnostics.nearnessMin.toFixed(3)} … ${diagnostics.nearnessMax.toFixed(3)}`);
    this.set('mode', `${mode} · ${projection} · 距离 ${app.state.viewDistance}`);
    this.set('quality', `等级 ${diagnostics.qualityLevel}`);
  }

  public dispose(): void { this.root.remove(); }
}