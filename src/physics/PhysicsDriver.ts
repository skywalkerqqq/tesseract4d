import type { Rotor4, VecN } from '@holotope/core';

export interface Pose4 {
  position: VecN;
  rotation: Rotor4;
}

export interface PhysicsDiagnostics {
  steps: number;
  maxAbsConstraintValue: number;
  maxAbsCompliantResidual: number;
}

/** Authoritative simulation boundary. Renderers receive packed snapshots only. */
export interface PhysicsDriver {
  readonly kind: 'rigid' | 'frame';
  step(dt: number): void;
  poseAt(alpha: number): Pose4;
  positions4(): Float64Array;
  diagnostics(): PhysicsDiagnostics;
  reset(): void;
  dispose(): void;
}