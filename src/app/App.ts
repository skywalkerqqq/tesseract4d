import { Rotor4 } from '@holotope/core';
import { DragRotation4D } from '@holotope/three';
import { FIXED_DT } from './Config';
import { Clock } from './Clock';
import { createInitialState } from './State';
import type { AppState, SimulationMode } from './State';
import type { Projection4DMode } from '../math/projection';
import type { PlaneName, PresetName } from '../math/rotor';
import { createPresetRotor } from '../math/rotor';
import type { PhysicsDriver } from '../physics/PhysicsDriver';
import { RigidTesseract } from '../physics/RigidTesseract';
import { FrameTesseract } from '../physics/FrameTesseract';
import type { ProbeAxis } from '../physics/FrameTesseract';
import { FixedStepClock } from '../physics/fixedStep';
import { Renderer, isWebGL2Available } from '../render/Renderer';
import { TesseractView } from '../render/TesseractView';
import { ControlPanel } from '../ui/ControlPanel';
import { Diagnostics } from '../ui/Diagnostics';
import { Legend } from '../ui/Legend';

export interface AppDiagnostics {
  fpsMedian: number;
  fpsP95: number;
  frameSteps: number;
  accumulator: number;
  drawCalls: number;
  triangles: number;
  qualityLevel: number;
  renderCount: number;
  cameraPosition: number[];
  cameraTarget: number[];
  constraintValue: number;
  compliantResidual: number;
  nearnessMin: number;
  nearnessMax: number;
}

export class App {
  public state: AppState;
  public readonly rigid = new RigidTesseract();
  public readonly frame = new FrameTesseract();
  public ready = false;
  private readonly root: HTMLElement;
  private readonly clock = new Clock();
  private readonly fixedStep = new FixedStepClock();
  private readonly testMode = new URLSearchParams(window.location.search).get('test') === '1';
  private readonly view = new TesseractView();
  private readonly identityRotation = Rotor4.identity();
  private readonly drag = new DragRotation4D({
    horizontalPlane: [0, 3], verticalPlane: [1, 3], modifier: 'alt',
  });
  private renderer: Renderer | undefined;
  private canvas: HTMLCanvasElement | undefined;
  private controlPanel: ControlPanel | undefined;
  private legend: Legend | undefined;
  private diagnosticsPanel: Diagnostics | undefined;
  private viewRotation = Rotor4.identity();
  private dragBaseRotation = Rotor4.identity();
  private dragBaseView = Rotor4.identity();
  private dragPointer: number | undefined;
  private frameHandle = 0;
  private resizeObserver: ResizeObserver | undefined;
  private frameSteps = 0;
  private alpha = 1;
  private visualTime = 0;
  private readonly frameTimes = new Float64Array(300);
  private frameTimeCursor = 0;
  private frameTimeCount = 0;
  private readonly listeners = new Set<() => void>();
  private needsRender = true;
  private readonly invalidate = (): void => { this.needsRender = true; };

  public constructor(root: HTMLElement) {
    this.root = root;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.state = createInitialState(reducedMotion, this.testMode);
  }

  public init(): void {
    if (!isWebGL2Available()) {
      this.root.innerHTML = '<main class="fallback"><h1>四维超立方体</h1><p>需要支持 WebGL2 的浏览器才能运行此可视化。</p></main>';
      return;
    }
    this.root.innerHTML = `
      <main class="app-shell">
        <canvas aria-label="四维超立方体星尘网络渲染画布"></canvas>
        <div class="ui-mount"></div>
        <p class="sr-only" role="status">WebGL2 可用 · 四维物理就绪</p>
      </main>`;
    const canvas = this.root.querySelector('canvas');
    const uiMount = this.root.querySelector<HTMLElement>('.ui-mount');
    if (!canvas || !uiMount) throw new Error('Application DOM creation failed');
    this.canvas = canvas;
    this.renderer = new Renderer(canvas, !this.testMode);
    this.renderer.controls.addEventListener('change', this.invalidate);
    this.renderer.setOutlinesEnabled(this.state.cellsVisible);
    this.renderer.scene.add(this.view.group);
    this.view.setCellsVisible(this.state.cellsVisible);
    this.controlPanel = new ControlPanel(this, uiMount);
    const accessoryHost = this.controlPanel.accessoryHost;
    this.legend = new Legend(accessoryHost);
    this.diagnosticsPanel = new Diagnostics(accessoryHost);

    let lastUiUpdate = -Infinity;
    this.subscribe(() => {
      const now = performance.now();
      if (now - lastUiUpdate < 100) return;
      lastUiUpdate = now;
      this.controlPanel?.update();
      this.legend?.update(this);
      this.diagnosticsPanel?.update(this);
    });
    this.setupInteractions(canvas);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.root);
    this.resize();
    this.rigid.poseAt(1);
    this.renderCurrent();
    this.ready = true;
    this.frameHandle = requestAnimationFrame(this.animate);
  }

  private get driver(): PhysicsDriver { return this.state.mode === 'rigid' ? this.rigid : this.frame; }

  private resize(): void {
    const width = Math.max(this.root.clientWidth, 1);
    const height = Math.max(this.root.clientHeight, 1);
    this.renderer?.resize(width, height);
    this.view.setSize(width, height);
    this.view.setPixelRatio(this.renderer?.statistics().pixelRatio ?? 1);
    this.invalidate();
  }

  private readonly animate = (now: number): void => {
    this.frameHandle = requestAnimationFrame(this.animate);
    const elapsed = this.clock.tick(now);
    if (!this.state.paused) {
      const result = this.fixedStep.advance(elapsed, (dt) => this.driver.step(dt));
      this.frameSteps = result.steps;
      this.alpha = result.alpha;
      this.visualTime += elapsed;
      this.needsRender = true;
    } else {
      this.frameSteps = 0;
      this.alpha = 1;
    }
    if (this.needsRender) this.renderCurrent();
    if (elapsed > 0) {
      this.frameTimes[this.frameTimeCursor] = elapsed * 1000;
      this.frameTimeCursor = (this.frameTimeCursor + 1) % this.frameTimes.length;
      this.frameTimeCount = Math.min(this.frameTimeCount + 1, this.frameTimes.length);
      this.renderer?.recordFrameTime(elapsed * 1000);
    }
    for (const listener of this.listeners) listener();
  };

  private renderCurrent(): void {

    this.driver.poseAt(this.alpha);
    const observation = this.state.mode === 'frame' ? this.viewRotation : this.identityRotation;
    this.view.update(
      this.driver,
      this.state.projection,
      this.state.viewDistance,
      observation,
      this.visualTime,
    );
    this.renderer?.render(this.visualTime);
    this.needsRender = false;
  }

  public setMode(mode: SimulationMode): void {
    this.state.mode = mode;
    this.fixedStep.reset();
    this.alpha = 1;
    this.frame.poseAt(1);
    this.rigid.poseAt(1);
    this.renderCurrent();
  }

  public setProjection(projection: Projection4DMode): void {
    this.state.projection = projection;
    this.renderCurrent();
  }

  public setPaused(paused: boolean): void {
    this.state.paused = paused;
    this.invalidate();
  }
  public pause(): void { this.setPaused(true); }
  public togglePause(): void { this.setPaused(!this.state.paused); }
  public stepOnce(): void { this.step(FIXED_DT); }

  public step(dt = FIXED_DT): void {
    this.state.paused = true;
    this.driver.step(dt);
    this.alpha = 1;
    this.renderCurrent();
  }

  public setViewDistance(distance: number): void {
    this.state.viewDistance = Math.min(12, Math.max(4, distance));
    this.renderCurrent();
  }

  public setCellsVisible(visible: boolean): void {
    this.state.cellsVisible = visible;
    this.view.setCellsVisible(visible);
    this.renderer?.setOutlinesEnabled(visible);
    this.renderCurrent();
  }

  public setFaceAlpha(alpha: number): void {
    this.state.faceAlpha = Math.min(0.24, Math.max(0.04, alpha));
    this.view.setFaceAlpha(this.state.faceAlpha);
    this.invalidate();
  }

  public setDamping(rate: number): void {
    this.frame.setDampingRate(rate);
    this.state.damping = rate;
  }

  public setAngularVelocity(coefficients: ArrayLike<number>): void {
    this.rigid.setAngularVelocityWorld(coefficients);
  }

  public setPose(rotation: Rotor4): void {
    this.state.paused = true;
    this.rigid.setPose(rotation);
    this.renderCurrent();
  }

  public applyPreset(name: PresetName): void {
    this.setMode('rigid');
    this.setPose(createPresetRotor(name));
  }

  public kick(plane: PlaneName, torque: number): void { this.rigid.kick(plane, torque, 0.1); }

  public forceProbe(vertex: number, axis: ProbeAxis, force: number): void {
    this.frame.forceProbe(vertex, axis, force, 0.2, this.state.freeDrift);
  }

  public setFreeDrift(enabled: boolean): void { this.state.freeDrift = enabled; }
  public toggleDiagnostics(): void { this.state.diagnosticsVisible = !this.state.diagnosticsVisible; }

  public rotate4D(plane: PlaneName, amount: number): void {
    const axes = { XY: [0, 1], XZ: [0, 2], XW: [0, 3], YZ: [1, 2], YW: [1, 3], ZW: [2, 3] } as const;
    const [i, j] = axes[plane];
    const rotor = Rotor4.fromPlane(i, j, amount);
    if (this.state.mode === 'frame') this.viewRotation = rotor.multiply(this.viewRotation);
    else if (this.state.paused) this.rigid.setPose(rotor.multiply(this.rigid.body.rotation));
    else this.rigid.kick(plane, amount * 20, 0.1);
    this.invalidate();
  }

  public principalAngles(): readonly [number, number] {
    const rotation = this.state.mode === 'rigid' ? this.rigid.body.rotation : this.viewRotation;
    return Rotor4.principalAnglesBetween(rotation, Rotor4.identity());
  }

  public observationRotation(): Rotor4 { return this.viewRotation; }

  public setTime(seconds: number): void {
    this.state.paused = true;
    this.visualTime = seconds;
    this.driver.reset();
    this.fixedStep.reset();
    this.fixedStep.stepN(Math.max(0, Math.round(seconds / FIXED_DT)), (dt) => this.driver.step(dt));
    this.alpha = 1;
    this.renderCurrent();
  }

  public reset(): void {
    this.rigid.reset();
    this.frame.reset();
    this.fixedStep.reset();
    this.clock.reset();
    this.visualTime = 0;
    this.viewRotation = Rotor4.identity();
    this.renderer?.resetCamera();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.state = createInitialState(reducedMotion, this.testMode);
    this.view.setCellsVisible(false);
    this.view.setFaceAlpha(0.16);
    this.renderer?.setOutlinesEnabled(false);
    this.frame.setDampingRate(0.5);
    this.controlPanel?.syncControls();
    this.renderCurrent();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public diagnostics(): AppDiagnostics {
    const values = Array.from(this.frameTimes.slice(0, this.frameTimeCount)).sort((a, b) => a - b);
    const medianMs = values[Math.floor(values.length * 0.5)] ?? 0;
    const p95Ms = values[Math.floor(values.length * 0.95)] ?? 0;
    const physics = this.driver.diagnostics();
    const stats = this.renderer?.statistics();
    const [nearnessMin, nearnessMax] = this.view.nearnessRange();
    return {
      fpsMedian: medianMs > 0 ? 1000 / medianMs : 0,
      fpsP95: p95Ms > 0 ? 1000 / p95Ms : 0,
      frameSteps: this.frameSteps,
      accumulator: this.fixedStep.accumulatedSeconds,
      drawCalls: stats?.drawCalls ?? 0,
      triangles: stats?.triangles ?? 0,
      qualityLevel: stats?.qualityLevel ?? 0,
      renderCount: stats?.renderCount ?? 0,
      cameraPosition: stats?.cameraPosition ?? [],
      cameraTarget: stats?.cameraTarget ?? [],
      constraintValue: physics.maxAbsConstraintValue,
      compliantResidual: physics.maxAbsCompliantResidual,
      nearnessMin,
      nearnessMax,
    };
  }

  private setupInteractions(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    document.addEventListener('keydown', this.onKeyDown);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!event.altKey || event.button !== 0 || !this.canvas) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.dragPointer = event.pointerId;
    this.canvas.setPointerCapture(event.pointerId);
    this.drag.reset();
    this.dragBaseRotation = this.rigid.body.rotation.clone();
    this.dragBaseView = this.viewRotation.clone();
    if (this.renderer) this.renderer.controls.enabled = false;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.dragPointer !== event.pointerId) return;
    event.preventDefault();
    const dx = event.movementX;
    const dy = event.movementY;
    if (this.state.mode === 'rigid' && !this.state.paused) {
      this.rigid.kickBivector([0, 0, dx * 0.16, 0, dy * 0.16, 0], 0.1);
      return;
    }
    this.drag.applyDrag(dx, dy);
    if (this.state.mode === 'frame') {
      this.viewRotation = this.drag.rotor.multiply(this.dragBaseView);
    } else {
      this.rigid.setPose(this.drag.rotor.multiply(this.dragBaseRotation));
    }
    this.invalidate();
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (this.dragPointer !== event.pointerId || !this.canvas) return;
    this.dragPointer = undefined;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (this.renderer) this.renderer.controls.enabled = true;
    this.drag.reset();
    this.invalidate();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, select, textarea, button')) return;
    switch (event.code) {
      case 'Space': event.preventDefault(); this.togglePause(); break;
      case 'ArrowRight': event.preventDefault(); this.stepOnce(); break;
      case 'KeyR': this.reset(); break;
      case 'Digit1': this.applyPreset('simple'); break;
      case 'Digit2': this.applyPreset('double'); break;
      case 'Digit3': this.applyPreset('isoclinic'); break;
      case 'Digit4': this.applyPreset('random'); break;
      case 'KeyW': this.setCellsVisible(false); break;
      case 'KeyC': this.setCellsVisible(true); break;
      case 'KeyO': this.setProjection(this.state.projection === 'persp' ? 'ortho' : 'persp'); break;
      case 'KeyD': this.toggleDiagnostics(); break;
    }
  };

  public dispose(): void {
    cancelAnimationFrame(this.frameHandle);
    this.resizeObserver?.disconnect();
    document.removeEventListener('keydown', this.onKeyDown);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown, true);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    }
    this.drag.dispose();
    this.renderer?.controls.removeEventListener('change', this.invalidate);
    this.listeners.clear();
    this.controlPanel?.dispose();
    this.legend?.dispose();
    this.diagnosticsPanel?.dispose();
    this.view.dispose();
    this.renderer?.dispose();
    this.rigid.dispose();
    this.frame.dispose();
    this.root.replaceChildren();
    this.ready = false;
  }
}