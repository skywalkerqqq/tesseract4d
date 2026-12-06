import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/app/Config';
import { createTesseract, distance4 } from '../../src/math/tesseract';
import { FrameTesseract } from '../../src/physics/FrameTesseract';

describe('XPBD tesseract frame', () => {
  it('owns 56 hard distance constraints with per-particle inverse mass 16/m', () => {
    const frame = new FrameTesseract();
    expect(frame.network.constraints).toHaveLength(56);
    expect(frame.network.particles).toHaveLength(16);
    expect(frame.network.constraints.every((constraint) => constraint.compliance === 0)).toBe(true);
    expect(frame.network.particles.every((particle) => particle.inverseMass === 16)).toBe(true);
  });

  it('recovers all edge and face-diagonal lengths with bounded residual', () => {
    const frame = new FrameTesseract();
    frame.forceProbe(3, 'X', 8, 0.2);
    for (let step = 0; step < 1200; step += 1) frame.step(FIXED_DT);
    let maxRelativeError = 0;
    for (const edge of frame.network.edges) {
      const [a, b] = edge.sourceVertexIndices;
      const pa = frame.network.particles[a]?.position.data;
      const pb = frame.network.particles[b]?.position.data;
      if (!pa || !pb) throw new Error('Missing particle');
      const packed = new Float64Array(8);
      packed.set(pa, 0);
      packed.set(pb, 4);
      const length = distance4(packed, 0, 1);
      maxRelativeError = Math.max(maxRelativeError, Math.abs(length - edge.restLength) / edge.restLength);
    }
    expect(maxRelativeError).toBeLessThan(1e-6);
    expect(frame.diagnostics().maxAbsConstraintValue).toBeLessThan(1e-5);
    expect(frame.diagnostics().maxAbsCompliantResidual).toBeLessThan(1e-5);
    expect(Array.from(frame.positions4()).every(Number.isFinite)).toBe(true);
  });

  it('keeps the center of mass fixed for an antipodal force pair', () => {
    const frame = new FrameTesseract();
    frame.forceProbe(5, 'W', 12, 0.2);
    for (let step = 0; step < 240; step += 1) frame.step(FIXED_DT);
    expect(frame.centerOfMassDisplacement()).toBeLessThan(1e-9 * 2);
  });

  it('allows center-of-mass drift only with the explicit free-drift option', () => {
    const frame = new FrameTesseract();
    frame.forceProbe(5, 'W', 12, 0.2, true);
    for (let step = 0; step < 240; step += 1) frame.step(FIXED_DT);
    expect(frame.centerOfMassDisplacement()).toBeGreaterThan(1e-6);
  });

  it('resets particles, velocities and residuals to the authored state', () => {
    const frame = new FrameTesseract();
    const initial = createTesseract().positions;
    frame.forceProbe(0, 'Y', 3);
    for (let step = 0; step < 30; step += 1) frame.step(FIXED_DT);
    frame.reset();
    expect(Array.from(frame.positions4())).toEqual(Array.from(initial));
    expect(frame.network.particles.every((particle) => particle.velocity.length() === 0)).toBe(true);
    expect(frame.diagnostics().maxAbsConstraintValue).toBe(0);
  });
});