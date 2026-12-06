import type { App } from './app/App';

export interface TestHooks {
  ready: Promise<void>;
  setMode(mode: 'rigid' | 'frame'): void;
  setProjection(mode: 'ortho' | 'persp'): void;
  setTime(seconds: number): void;
  step(dt?: number): void;
  pause(): void;
  reset(): void;
  getState(): {
    rotation: number[];
    position: number[];
    angularMomentum: number[];
    principalAngles: [number, number];
    constraintResidual: number;
  };
  getDiagnostics(): {
    fps: number;
    drawCalls: number;
    triangles: number;
    physicsSteps: number;
    renderCount: number;
    cameraPosition: number[];
    cameraTarget: number[];
  };
}

declare global {
  interface Window { __TESSERACT__?: TestHooks }
}

/** Called only from a DEV-only dynamic import in main.ts. */
export function installTestHooks(app: App): void {
  const hooks: TestHooks = {
    ready: Promise.resolve(),
    setMode: (mode) => app.setMode(mode),
    setProjection: (mode) => app.setProjection(mode),
    setTime: (seconds) => app.setTime(seconds),
    step: (dt) => app.step(dt),
    pause: () => app.pause(),
    reset: () => app.reset(),
    getState: () => {
      const rotation = app.state.mode === 'rigid' ? app.rigid.body.rotation : app.observationRotation();
      const angles = app.principalAngles();
      const diagnostics = app.state.mode === 'frame' ? app.frame.diagnostics() : app.rigid.diagnostics();
      let position: number[];
      if (app.state.mode === 'rigid') {
        position = app.rigid.body.position.toArray();
      } else {
        position = [0, 0, 0, 0];
        const particles = app.frame.positions4();
        for (let index = 0; index < particles.length; index += 4) {
          for (let axis = 0; axis < 4; axis += 1) {
            position[axis] = (position[axis] ?? 0) + (particles[index + axis] ?? 0) / 16;
          }
        }
      }
      return {
        rotation: [...rotation.left, ...rotation.right],
        position,
        angularMomentum: app.state.mode === 'rigid'
          ? Array.from(app.rigid.body.angularMomentumWorld.coeffs)
          : [0, 0, 0, 0, 0, 0],
        principalAngles: [angles[0], angles[1]],
        constraintResidual: diagnostics.maxAbsConstraintValue,
      };
    },
    getDiagnostics: () => {
      const diagnostics = app.diagnostics();
      const physics = app.state.mode === 'frame' ? app.frame.diagnostics() : app.rigid.diagnostics();
      return {
        fps: diagnostics.fpsMedian,
        drawCalls: diagnostics.drawCalls,
        triangles: diagnostics.triangles,
        physicsSteps: physics.steps,
        renderCount: diagnostics.renderCount,
        cameraPosition: diagnostics.cameraPosition,
        cameraTarget: diagnostics.cameraTarget,
      };
    },
  };
  window.__TESSERACT__ = hooks;
}