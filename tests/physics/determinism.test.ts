import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/app/Config';
import { FixedStepClock } from '../../src/physics/fixedStep';
import { FrameTesseract } from '../../src/physics/FrameTesseract';
import { RigidTesseract } from '../../src/physics/RigidTesseract';

describe('deterministic fixed-step simulation', () => {
  it('repeats 1000 rigid steps bit-for-bit', () => {
    const a = new RigidTesseract();
    const b = new RigidTesseract();
    for (let step = 0; step < 1000; step += 1) {
      a.step(FIXED_DT);
      b.step(FIXED_DT);
    }
    a.poseAt(1);
    b.poseAt(1);
    expect(Array.from(a.positions4())).toEqual(Array.from(b.positions4()));
    expect(Array.from(a.body.angularMomentumWorld.coeffs))
      .toEqual(Array.from(b.body.angularMomentumWorld.coeffs));
  });

  it('repeats 1000 constrained steps bit-for-bit including a force probe', () => {
    const a = new FrameTesseract();
    const b = new FrameTesseract();
    a.forceProbe(9, 'Z', 4, 0.2);
    b.forceProbe(9, 'Z', 4, 0.2);
    for (let step = 0; step < 1000; step += 1) {
      a.step(FIXED_DT);
      b.step(FIXED_DT);
    }
    expect(Array.from(a.positions4())).toEqual(Array.from(b.positions4()));
    expect(a.diagnostics()).toEqual(b.diagnostics());
  });

  it('counts exactly 7200 steps over 60 deterministic seconds without wall-clock drift', () => {
    const clock = new FixedStepClock();
    let calls = 0;
    clock.stepN(7200, (dt) => {
      expect(dt).toBe(FIXED_DT);
      calls += 1;
    });
    expect(calls).toBe(7200);
    expect(clock.steps).toBe(7200);
    expect(clock.steps * FIXED_DT).toBeCloseTo(60, 12);
  });

  it('bounds render catch-up and reports interpolation alpha', () => {
    const clock = new FixedStepClock();
    let calls = 0;
    const result = clock.advance(10, () => { calls += 1; });
    expect(calls).toBe(5);
    expect(result.steps).toBe(5);
    expect(result.alpha).toBeGreaterThanOrEqual(0);
    expect(result.alpha).toBeLessThan(1);
    expect(result.droppedTime).toBeGreaterThan(0);
  });
});