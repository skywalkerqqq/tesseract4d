import { Rotor4 } from '@holotope/core';
import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/app/Config';
import { createPresetRotor, principalAnglesDeg } from '../../src/math/rotor';
import { FRAME_INERTIA, RigidTesseract } from '../../src/physics/RigidTesseract';

function norm(values: ArrayLike<number>): number {
  let squared = 0;
  for (let index = 0; index < values.length; index += 1) squared += (values[index] ?? 0) ** 2;
  return Math.sqrt(squared);
}

describe('4D rigid tesseract', () => {
  it('uses the ideal 32-rod isotropic inertia I=5/12*m*L^2', () => {
    const driver = new RigidTesseract();
    expect(FRAME_INERTIA).toBeCloseTo(5 / 3, 12);
    expect(Array.from(driver.body.inertiaDiagonal)).toEqual(Array(6).fill(FRAME_INERTIA));
    expect(driver.body.mass).toBe(1);
    expect(driver.body.kineticEnergy()).toBeCloseTo(0.102, 12);
    expect(driver.positions4()).toHaveLength(64);
  });

  it('conserves angular momentum and kinetic energy over 10 seconds', () => {
    const driver = new RigidTesseract();
    const initialMomentum = norm(driver.body.angularMomentumWorld.coeffs);
    const initialEnergy = driver.body.kineticEnergy();
    for (let step = 0; step < 1200; step += 1) driver.step(FIXED_DT);
    const finalMomentum = norm(driver.body.angularMomentumWorld.coeffs);
    const finalEnergy = driver.body.kineticEnergy();
    expect(Math.abs(finalMomentum - initialMomentum) / initialMomentum).toBeLessThan(1e-9);
    expect(Math.abs(finalEnergy - initialEnergy) / initialEnergy).toBeLessThan(1e-9);
    expect(driver.body.rotation.toMatrix().orthogonalityError()).toBeLessThan(1e-12);
    expect(driver.diagnostics().steps).toBe(1200);
  });

  it('responds to sustained torque as L(T)=L0+tau*T', () => {
    const driver = new RigidTesseract();
    driver.setAngularVelocityWorld(new Float64Array(6));
    driver.kick('ZW', 0.4, 1);
    for (let step = 0; step < 120; step += 1) driver.step(FIXED_DT);
    expect(driver.body.angularMomentumWorld.get(2, 3)).toBeCloseTo(0.4, 9);
    expect(driver.lastKickAngularImpulse).toBeCloseTo(0.4, 12);
  });

  it('interpolates on SO(4) and treats pose edits as zero-momentum teleports', () => {
    const driver = new RigidTesseract();
    const midpoint = driver.poseAt(0.5);
    expect(midpoint.rotation.toMatrix().orthogonalityError()).toBeLessThan(1e-12);
    driver.setPose(createPresetRotor('isoclinic'));
    expect(norm(driver.body.angularMomentumWorld.coeffs)).toBe(0);
    expect(principalAnglesDeg(driver.body.rotation)[0]).toBeCloseTo(30, 9);
    expect(driver.poseAt(0).rotation.toMatrix().orthogonalityError()).toBeLessThan(1e-12);
    expect(driver.poseAt(1).rotation.toMatrix().orthogonalityError()).toBeLessThan(1e-12);
  });

  it('reset restores the default state exactly', () => {
    const driver = new RigidTesseract();
    const initial = Array.from(driver.body.angularMomentumWorld.coeffs);
    driver.kick('XY', 2);
    for (let step = 0; step < 10; step += 1) driver.step(FIXED_DT);
    driver.reset();
    expect(Array.from(driver.body.angularMomentumWorld.coeffs)).toEqual(initial);
    expect(driver.body.rotation.toMatrix().orthogonalityError()).toBeLessThan(1e-12);
    expect(driver.body.rotation.conjugate().multiply(Rotor4.identity()).toMatrix().determinant()).toBeCloseTo(1, 12);
    expect(driver.diagnostics().steps).toBe(0);
  });
});