import { Rotor4 } from '@holotope/core';
import type { App } from '../app/App';
import { DEFAULT_ANGULAR_VELOCITY } from '../app/Config';
import { PLANE_NAMES, fromPlaneAngles, logBivector } from '../math/rotor';
import type { GeneratorAngles, PlaneName } from '../math/rotor';
import type { ProbeAxis } from '../physics/FrameTesseract';
import { PRESETS } from './presets';
import { button, element, labeledControl, setPressed } from './dom';

export class ControlPanel {
  private readonly app: App;
  public readonly accessoryHost = element('div', 'accessory-host');
  private readonly root = element('section', 'ui-layer unified-console');
  private readonly body = element('div', 'console-body');
  private readonly collapseButton: HTMLButtonElement;
  private readonly diagnosticsButton: HTMLButtonElement;
  private readonly accessorySection = element('details', 'console-section accessory-section');
  private collapsed = false;
  private readonly rigidButton: HTMLButtonElement;
  private readonly frameButton: HTMLButtonElement;
  private readonly perspButton: HTMLButtonElement;
  private readonly orthoButton: HTMLButtonElement;
  private readonly pauseButton: HTMLButtonElement;
  private readonly wireButton: HTMLButtonElement;
  private readonly cellsButton: HTMLButtonElement;
  private readonly rigidControls = element('div', 'mode-controls');
  private readonly frameControls = element('div', 'mode-controls');
  private readonly generatorPanel = element('section', 'generator-panel section-content');
  private readonly generatorOutputs: HTMLOutputElement[] = [];
  private readonly principal = element('output', 'principal mono');
  private readonly isoclinic = element('span', 'isoclinic-badge', '等倾旋转');
  private readonly omegaInputs: HTMLInputElement[] = [];
  private readonly distanceInput: HTMLInputElement;
  private readonly distanceValue = element('output', 'mono');
  private readonly alphaInput: HTMLInputElement;
  private readonly alphaLabel: HTMLLabelElement;
  private readonly freeDriftInput = element('input');
  private dampingInput: HTMLInputElement | undefined;

  public constructor(app: App, parent: HTMLElement) {
    this.app = app;
    this.root.setAttribute('data-testid', 'unified-console');
    this.root.setAttribute('aria-label', '四维超立方体统一控制台');
    this.body.id = 'unified-console-body';

    const header = element('header', 'console-header');
    const title = element('div', 'title-block');
    title.append(
      element('h1', undefined, '四维超立方体'),
      element('p', undefined, '深空观测 · 四维物理'),
    );
    this.collapseButton = button(
      '收起',
      () => this.setCollapsed(!this.collapsed),
      '收起控制台',
    );
    this.collapseButton.className = 'collapse-button';
    this.collapseButton.setAttribute('aria-controls', this.body.id);
    header.append(title, this.collapseButton);
    this.root.append(header);

    this.rigidButton = button('刚体', () => app.setMode('rigid'));
    this.frameButton = button('约束网', () => app.setMode('frame'));
    this.perspButton = button('透视', () => app.setProjection('persp'));
    this.orthoButton = button('正交', () => app.setProjection('ortho'));
    this.pauseButton = button('暂停', () => app.togglePause());
    const stepButton = button('单步', () => app.stepOnce());
    const resetButton = button('重置', () => app.reset());

    const primary = element('section', 'primary-section');
    primary.setAttribute('aria-label', '常用控制');
    const modeGroup = element('div', 'primary-group');
    modeGroup.append(element('span', 'control-label', '模拟'), this.rigidButton, this.frameButton);
    const projectionGroup = element('div', 'primary-group');
    projectionGroup.append(
      element('span', 'control-label', '投影'),
      this.perspButton,
      this.orthoButton,
    );
    const transport = element('div', 'transport-controls');
    transport.append(this.pauseButton, stepButton, resetButton);
    primary.append(modeGroup, projectionGroup, transport);
    this.body.append(primary);

    const view = element('details', 'console-section view-section');
    view.open = true;
    view.append(element('summary', undefined, '视图'));
    const viewContent = element('div', 'section-content');
    const surfaceGroup = element('div', 'control-group surface-group');
    this.wireButton = button('线网', () => app.setCellsVisible(false));
    this.cellsButton = button('胞面', () => app.setCellsVisible(true));
    surfaceGroup.append(
      element('span', 'control-label', '表面'),
      this.wireButton,
      this.cellsButton,
    );
    viewContent.append(surfaceGroup);

    this.distanceInput = this.range(4, 12, 0.1, app.state.viewDistance, () => {
      app.setViewDistance(Number(this.distanceInput.value));
    });
    this.distanceInput.setAttribute('aria-label', '四维投影距离');
    const distanceRow = element('div', 'control-row');
    distanceRow.append(labeledControl('投影距离', this.distanceInput), this.distanceValue);
    viewContent.append(distanceRow);

    this.alphaInput = this.range(0.04, 0.24, 0.01, app.state.faceAlpha, () => {
      app.setFaceAlpha(Number(this.alphaInput.value));
    });
    this.alphaInput.setAttribute('aria-label', '近端面透明度');
    this.alphaLabel = labeledControl('胞面透明度', this.alphaInput);
    const alphaRow = element('div', 'control-row');
    alphaRow.append(this.alphaLabel);
    viewContent.append(alphaRow);

    const pad = element('div', 'control-group pad');
    pad.append(element('span', 'control-label', '四维旋转'));
    const padGrid = element('div', 'pad-grid');
    padGrid.append(
      button('XW +', () => app.rotate4D('XW', 0.12)),
      button('XW −', () => app.rotate4D('XW', -0.12)),
      button('YW +', () => app.rotate4D('YW', 0.12)),
      button('YW −', () => app.rotate4D('YW', -0.12)),
    );
    pad.append(padGrid);
    viewContent.append(pad);
    view.append(viewContent);
    this.body.append(view);

    const presetSection = element('details', 'console-section advanced presets-section');
    presetSection.append(element('summary', undefined, '姿态预设'));
    const presets = element('div', 'section-content presets');
    for (const preset of PRESETS) {
      const presetButton = button(
        `${preset.shortcut} · ${preset.label}`,
        () => app.applyPreset(preset.name),
        preset.detail,
      );
      presetButton.title = preset.detail;
      presets.append(presetButton);
    }
    presetSection.append(presets);
    this.body.append(presetSection);

    this.generatorPanel.append(element('span', 'control-label', '六个旋转平面的对数分量'));
    for (const plane of PLANE_NAMES) {
      const label = element('span', 'generator');
      label.append(element('span', undefined, plane));
      const output = element('output', 'mono', '0.00°');
      output.setAttribute('aria-label', `${plane} 生成元分量`);
      this.generatorOutputs.push(output);
      label.append(output);
      this.generatorPanel.append(label);
    }
    const invariants = element('div', 'invariants');
    invariants.append(element('span', 'control-label', '主角度'), this.principal, this.isoclinic);
    this.generatorPanel.append(invariants);
    const generatorSection = element('details', 'console-section advanced generator-section');
    generatorSection.append(element('summary', undefined, '生成元与主角度'), this.generatorPanel);

    this.rigidControls.append(
      generatorSection,
      this.buildOmegaControls(),
      this.buildKickControls(),
      this.buildPoseControls(),
    );
    this.frameControls.append(this.buildProbeControls());
    this.body.append(this.rigidControls, this.frameControls);

    this.accessorySection.append(element('summary', undefined, '图例与诊断'));
    const accessoryContent = element('div', 'section-content accessory-content');
    this.diagnosticsButton = button('显示诊断', () => app.toggleDiagnostics());
    this.diagnosticsButton.setAttribute('aria-pressed', 'false');
    accessoryContent.append(this.diagnosticsButton, this.accessoryHost);
    this.accessorySection.append(accessoryContent);
    this.body.append(this.accessorySection);

    this.root.append(this.body);
    parent.append(this.root);
    this.setCollapsed(window.matchMedia('(max-width: 640px)').matches);
    this.update();
  }

  private setCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.body.hidden = collapsed;
    this.root.classList.toggle('is-collapsed', collapsed);
    this.root.setAttribute('data-collapsed', String(collapsed));
    this.collapseButton.textContent = collapsed ? '展开' : '收起';
    this.collapseButton.setAttribute('aria-label', collapsed ? '展开控制台' : '收起控制台');
    this.collapseButton.setAttribute('aria-expanded', String(!collapsed));
  }

  private range(
    min: number,
    max: number,
    step: number,
    value: number,
    onInput: () => void,
  ): HTMLInputElement {
    const input = element('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('input', onInput);
    return input;
  }

  private number(value: number, step: number, aria: string): HTMLInputElement {
    const input = element('input');
    input.type = 'number';
    input.step = String(step);
    input.value = String(value);
    input.setAttribute('aria-label', aria);
    input.addEventListener('change', () => {
      if (!Number.isFinite(input.valueAsNumber)) input.value = '0';
    });
    return input;
  }

  private buildOmegaControls(): HTMLElement {
    const details = element('details', 'console-section advanced');
    details.append(element('summary', undefined, '角速度生成元'));
    const content = element('div', 'section-content');
    const grid = element('div', 'input-grid');
    PLANE_NAMES.forEach((plane, index) => {
      const input = this.number(
        DEFAULT_ANGULAR_VELOCITY[index] ?? 0,
        0.01,
        `角速度 ω_${plane}`,
      );
      this.omegaInputs.push(input);
      grid.append(labeledControl(`ω ${plane}`, input));
    });
    const apply = button('设置角速度', () => {
      this.app.setAngularVelocity(this.omegaInputs.map((input) => input.valueAsNumber || 0));
    });
    content.append(grid, apply, element('small', 'warning', '直接设置速度，不施加力矩。'));
    details.append(content);
    return details;
  }

  private buildKickControls(): HTMLElement {
    const details = element('details', 'console-section advanced');
    details.append(element('summary', undefined, '力矩冲击 · 0.1 秒'));
    const content = element('div', 'section-content');
    const plane = element('select');
    plane.setAttribute('aria-label', '冲击平面');
    for (const name of PLANE_NAMES) plane.append(new Option(name, name));
    plane.value = 'XW';
    const torque = this.number(1, 0.1, '冲击力矩');
    const controls = element('div', 'inline-controls');
    controls.append(labeledControl('平面', plane), labeledControl('力矩 τ', torque));
    content.append(controls, button('施加力矩', () => {
      this.app.kick(plane.value as PlaneName, torque.valueAsNumber || 0);
    }));
    details.append(content);
    return details;
  }

  private buildPoseControls(): HTMLElement {
    const details = element('details', 'console-section advanced');
    details.append(element('summary', undefined, '设置姿态与清零'));
    const content = element('div', 'section-content');
    const inputs: HTMLInputElement[] = [];
    const grid = element('div', 'input-grid');
    for (const plane of PLANE_NAMES) {
      const input = this.number(0, 1, `${plane} 初始生成元角度`);
      inputs.push(input);
      grid.append(labeledControl(`${plane} °`, input));
    }
    content.append(grid, button('瞬移姿态并清零角动量', () => {
      const angles: GeneratorAngles = {};
      PLANE_NAMES.forEach((plane, index) => {
        angles[plane] = (inputs[index]?.valueAsNumber || 0) * Math.PI / 180;
      });
      this.app.setPose(fromPlaneAngles(angles));
    }), element('small', 'warning', '显式瞬移；清零角动量并丢弃插值历史。'));
    details.append(content);
    return details;
  }

  private buildProbeControls(): HTMLElement {
    const details = element('details', 'console-section advanced probe-section');
    details.append(element('summary', undefined, '力探针 · 0.2 秒'));
    const content = element('div', 'section-content');
    const vertex = element('select');
    vertex.setAttribute('aria-label', '力探针顶点');
    for (let index = 0; index < 16; index += 1) {
      vertex.append(new Option(String(index), String(index)));
    }
    const axis = element('select');
    axis.setAttribute('aria-label', '力探针轴');
    for (const name of ['X', 'Y', 'Z', 'W']) axis.append(new Option(name, name));
    const force = this.number(8, 0.5, '力探针力大小');
    const free = this.freeDriftInput;
    free.type = 'checkbox';
    free.setAttribute('aria-label', '允许质心自由漂移');
    free.addEventListener('change', () => this.app.setFreeDrift(free.checked));
    const controls = element('div', 'inline-controls');
    controls.append(
      labeledControl('顶点', vertex),
      labeledControl('坐标轴', axis),
      labeledControl('力 F', force),
    );
    content.append(
      controls,
      labeledControl('自由漂移', free),
      button('施加成对 ±F', () => {
        this.app.forceProbe(
          Number(vertex.value),
          axis.value as ProbeAxis,
          force.valueAsNumber || 0,
        );
      }),
      element('small', undefined, '在对跖顶点施加反向力，净力为零。'),
    );
    const dampingInput = this.range(0, 2, 0.1, 0.5, () => {
      this.app.setDamping(Number(dampingInput.value));
    });
    this.dampingInput = dampingInput;
    dampingInput.setAttribute('aria-label', '约束网阻尼');
    content.append(labeledControl('阻尼 /秒', dampingInput));
    details.append(content);
    return details;
  }

  public update(): void {
    const state = this.app.state;
    setPressed(this.rigidButton, state.mode === 'rigid');
    setPressed(this.frameButton, state.mode === 'frame');
    setPressed(this.perspButton, state.projection === 'persp');
    setPressed(this.orthoButton, state.projection === 'ortho');
    setPressed(this.wireButton, !state.cellsVisible);
    setPressed(this.cellsButton, state.cellsVisible);
    this.pauseButton.textContent = state.paused ? '继续' : '暂停';
    this.pauseButton.setAttribute('aria-label', state.paused ? '继续' : '暂停');
    this.pauseButton.setAttribute('aria-pressed', String(state.paused));
    this.diagnosticsButton.textContent = state.diagnosticsVisible ? '隐藏诊断' : '显示诊断';
    this.diagnosticsButton.setAttribute('aria-pressed', String(state.diagnosticsVisible));
    if (state.diagnosticsVisible) this.accessorySection.open = true;
    this.rigidControls.hidden = state.mode !== 'rigid';
    this.frameControls.hidden = state.mode !== 'frame';
    this.generatorPanel.hidden = state.mode !== 'rigid';
    this.alphaLabel.hidden = !state.cellsVisible;
    this.distanceValue.textContent = Number(state.viewDistance).toFixed(1);
    if (document.activeElement !== this.distanceInput) {
      this.distanceInput.value = String(state.viewDistance);
    }
    if (document.activeElement !== this.alphaInput) this.alphaInput.value = String(state.faceAlpha);

    try {
      const logarithm = logBivector(this.app.rigid.body.rotation);
      PLANE_NAMES.forEach((_plane, index) => {
        const output = this.generatorOutputs[index];
        if (output) {
          const degrees = (logarithm.coeffs[index] ?? 0) * 180 / Math.PI;
          output.textContent = `${degrees}`.slice(0, 7) + '°';
        }
      });
    } catch {
      for (const output of this.generatorOutputs) output.textContent = '对数枝界';
    }
    const angles = Rotor4.principalAnglesBetween(
      this.app.rigid.body.rotation,
      Rotor4.identity(),
    );
    const firstAngle = (angles[0] * 180 / Math.PI).toFixed(3);
    const secondAngle = (angles[1] * 180 / Math.PI).toFixed(3);
    this.principal.textContent = `θ₁ ${firstAngle}° · θ₂ ${secondAngle}°`;
    this.isoclinic.hidden = !(
      angles[0] > 1e-6 && Math.abs(angles[0] - angles[1]) < 1e-6
    );
  }

  public syncControls(): void {
    this.freeDriftInput.checked = this.app.state.freeDrift;
    if (this.dampingInput) this.dampingInput.value = String(this.app.state.damping);
    this.omegaInputs.forEach((input, index) => {
      input.value = String(DEFAULT_ANGULAR_VELOCITY[index] ?? 0);
    });
  }

  public dispose(): void { this.root.remove(); }
}