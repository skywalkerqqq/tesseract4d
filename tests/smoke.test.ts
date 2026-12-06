import { describe, expect, it } from 'vitest';
import { CONFIG, DEFAULT_ANGULAR_VELOCITY, FIXED_DT } from '../src/app/Config';
import { PALETTE } from '../src/math/palette';

describe('Phase 0 scaffold', () => {
  it('locks the deterministic simulation constants', () => {
    expect(FIXED_DT).toBe(1 / 120);
    expect(CONFIG.maxSteps).toBe(5);
    expect(CONFIG.edgeLength).toBe(2);
    expect(CONFIG.viewDistance).toBe(6);
    expect(DEFAULT_ANGULAR_VELOCITY).toEqual([0, 0, 0.3, 0.18, 0, 0]);
  });

  it('defines the paper and ink palette', () => {
    expect(PALETTE.paper).toBe('#F4EFE6');
    expect(PALETTE.ink).toBe('#1B1B1F');
  });
});