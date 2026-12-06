import type { App } from '../app/App';
import { element } from './dom';

export class Legend {
  private readonly root: HTMLElement;
  private readonly distance: HTMLElement;

  public constructor(parent: HTMLElement) {
    this.root = element('aside', 'depth-legend');
    this.root.setAttribute('aria-label', '四维深度图例');
    const title = element('strong', undefined, '四维深度');
    const near = element('span', 'legend-near', '● 近端 w=+R');
    const gradient = element('div', 'legend-gradient');
    gradient.setAttribute('aria-hidden', 'true');
    const far = element('span', 'legend-far', '远端 w=−R ●');
    this.distance = element('span', 'legend-distance', '视点 w=+d · d=6');
    const note = element(
      'small',
      undefined,
      'w 越大越近；视点不是物体表面。颜色 + 线宽 + 辉光冗余编码。',
    );
    this.root.append(title, near, gradient, far, this.distance, note);
    parent.append(this.root);
  }

  public update(app: App): void {
    this.distance.textContent = `视点 w=+d · d=${app.state.viewDistance.toFixed(1)} · R=2`;
  }

  public dispose(): void { this.root.remove(); }
}