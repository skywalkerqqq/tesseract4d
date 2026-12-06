import { BivectorN, Rotor4 } from '@holotope/core';

export const PLANE_NAMES = ['XY', 'XZ', 'XW', 'YZ', 'YW', 'ZW'] as const;
export type PlaneName = (typeof PLANE_NAMES)[number];
export type GeneratorAngles = Partial<Record<PlaneName, number>>;

export const PLANE_AXES: Readonly<Record<PlaneName, readonly [number, number]>> = Object.freeze({
  XY: [0, 1],
  XZ: [0, 2],
  XW: [0, 3],
  YZ: [1, 2],
  YW: [1, 3],
  ZW: [2, 3],
});

export function bivectorFromPlanes(angles: GeneratorAngles): BivectorN {
  const coefficients = PLANE_NAMES.map((name) => angles[name] ?? 0);
  return new BivectorN(4, coefficients);
}

/** Composes coordinate-plane generators; angles are radians, not principal angles. */
export function fromPlaneAngles(angles: GeneratorAngles): Rotor4 {
  return Rotor4.fromBivector(bivectorFromPlanes(angles));
}

export function principalAnglesDeg(rotation: Rotor4): readonly [number, number] {
  const angles = Rotor4.principalAnglesBetween(rotation, Rotor4.identity());
  return [angles[0] * 180 / Math.PI, angles[1] * 180 / Math.PI];
}

export function isIsoclinic(rotation: Rotor4, tolerance = 1e-9): boolean {
  const [major, minor] = Rotor4.principalAnglesBetween(rotation, Rotor4.identity());
  return major > tolerance && Math.abs(major - minor) <= tolerance;
}

export function logBivector(rotation: Rotor4): BivectorN {
  return rotation.log();
}

/** Deterministic PRNG for presets and simulations; callers must provide a seed. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export type PresetName = 'simple' | 'double' | 'isoclinic' | 'random';

export function createPresetRotor(name: PresetName, seed = 0x4d344e50): Rotor4 {
  const radians = Math.PI / 180;
  switch (name) {
    case 'simple': return fromPlaneAngles({ XW: 35 * radians });
    case 'double': return fromPlaneAngles({ XW: 30 * radians, YZ: 18 * radians });
    case 'isoclinic': return fromPlaneAngles({ XW: 30 * radians, YZ: 30 * radians });
    case 'random': return Rotor4.random(mulberry32(seed));
  }
}