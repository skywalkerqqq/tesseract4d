import { Rotor4, VecN } from '@holotope/core';
import { describe, expect, it } from 'vitest';
import {
  PLANE_AXES,
  PLANE_NAMES,
  createPresetRotor,
  fromPlaneAngles,
  isIsoclinic,
  logBivector,
  principalAnglesDeg,
} from '../../src/math/rotor';

describe('SO(4) rotor adapter', () => {
  it('produces orthonormal determinant-one matrices in all six planes', () => {
    for (const name of PLANE_NAMES) {
      const axes = PLANE_AXES[name];
      const matrix = Rotor4.fromPlane(axes[0], axes[1], 0.37).toMatrix();
      expect(matrix.orthogonalityError()).toBeLessThan(1e-12);
      expect(matrix.determinant()).toBeCloseTo(1, 12);
    }
  });

  it('composes, inverts and applies rotations consistently', () => {
    const a = fromPlaneAngles({ XW: 0.3, YZ: 0.18 });
    const b = fromPlaneAngles({ XY: -0.2, ZW: 0.4 });
    const point = new VecN([0.3, -0.7, 0.2, 0.9]);
    const composed = a.multiply(b).applyToPoint(point);
    const sequential = a.applyToPoint(b.applyToPoint(point));
    expect(composed.equalsApprox(sequential, 1e-12)).toBe(true);
    expect(a.conjugate().applyToPoint(a.applyToPoint(point)).equalsApprox(point, 1e-12)).toBe(true);
    expect(a.multiply(a.conjugate()).toMatrix().orthogonalityError()).toBeLessThan(1e-12);
  });

  it('round-trips a commuting generator through exponential and logarithm', () => {
    const rotation = fromPlaneAngles({ XW: 0.3, YZ: 0.18 });
    const logarithm = logBivector(rotation);
    expect(logarithm.get(0, 3)).toBeCloseTo(0.3, 10);
    expect(logarithm.get(1, 2)).toBeCloseTo(0.18, 10);
  });

  it('reports principal angles rather than treating six generators as invariants', () => {
    expect(principalAnglesDeg(createPresetRotor('simple'))[0]).toBeCloseTo(35, 9);
    expect(principalAnglesDeg(createPresetRotor('simple'))[1]).toBeCloseTo(0, 9);
    expect(principalAnglesDeg(createPresetRotor('double'))[0]).toBeCloseTo(30, 9);
    expect(principalAnglesDeg(createPresetRotor('double'))[1]).toBeCloseTo(18, 9);
    expect(principalAnglesDeg(createPresetRotor('isoclinic'))[0]).toBeCloseTo(30, 9);
    expect(principalAnglesDeg(createPresetRotor('isoclinic'))[1]).toBeCloseTo(30, 9);
    expect(isIsoclinic(createPresetRotor('double'))).toBe(false);
    expect(isIsoclinic(createPresetRotor('isoclinic'))).toBe(true);
    expect(isIsoclinic(Rotor4.identity())).toBe(false);
  });

  it('uses a repeatable seeded Haar-uniform random preset', () => {
    const a = createPresetRotor('random', 12345);
    const b = createPresetRotor('random', 12345);
    const c = createPresetRotor('random', 54321);
    expect(Array.from(a.left)).toEqual(Array.from(b.left));
    expect(Array.from(a.right)).toEqual(Array.from(b.right));
    expect(Array.from(a.left)).not.toEqual(Array.from(c.left));
  });
});