import type { Projection4DMode } from '../math/projection';

export type SimulationMode = 'rigid' | 'frame';

export interface AppState {
  mode: SimulationMode;
  projection: Projection4DMode;
  paused: boolean;
  cellsVisible: boolean;
  viewDistance: number;
  faceAlpha: number;
  damping: number;
  diagnosticsVisible: boolean;
  freeDrift: boolean;
}

export function createInitialState(reducedMotion: boolean, testMode: boolean): AppState {
  return {
    mode: 'rigid',
    projection: 'persp',
    paused: reducedMotion || testMode,
    cellsVisible: false,
    viewDistance: 6,
    faceAlpha: 0.16,
    damping: 0.5,
    diagnosticsVisible: false,
    freeDrift: false,
  };
}