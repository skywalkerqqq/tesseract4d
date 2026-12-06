import { describe, expect, it } from 'vitest';
import {
  ProjectionClipError,
  homogeneousMatrix4,
  nearnessFromW,
  projectHomogeneous4,
  projectPoint4,
  projectPositions4,
} from '../../src/math/projection';

describe('4D projection', () => {
  it('implements orthographic projection by exactly discarding w', () => {
    expect(projectPoint4([1, -2, 3, 99], 'ortho')).toEqual([1, -2, 3]);
  });

  it('implements perspective with the separate d/(d-w) formula', () => {
    expect(projectPoint4([1, 2, 3, 2], 'persp', 6)).toEqual([1.5, 3, 4.5]);
    expect(projectPoint4([1, 2, 3, -2], 'persp', 6)).toEqual([0.75, 1.5, 2.25]);
    expect(projectPoint4([1, 2, 3, 0], 'persp', 6)).toEqual([1, 2, 3]);
  });

  it('matches its 4x5 homogeneous matrix and approaches orthographic for large d', () => {
    const point = [0.4, -0.2, 0.7, 1.1] as const;
    const direct = projectPoint4(point, 'persp', 8);
    const homogeneous = projectHomogeneous4(point, 8);
    direct.forEach((value, axis) => expect(homogeneous[axis]).toBeCloseTo(value, 12));
    expect(homogeneousMatrix4(6)).toHaveLength(20);
    const distant = projectPoint4(point, 'persp', 1e9);
    distant.forEach((value, axis) => expect(value).toBeCloseTo(point[axis] ?? 0, 8));
  });

  it('accepts the clipping boundary and rejects points beyond the safe hyperplane', () => {
    expect(projectPoint4([0, 0, 0, 5.999], 'persp', 6)).toEqual([0, 0, 0]);
    expect(() => projectPoint4([0, 0, 0, 6], 'persp', 6)).toThrow(ProjectionClipError);
    expect(() => projectPoint4([0, 0, 0, 5.9991], 'persp', 6)).toThrow(ProjectionClipError);
    expect(() => projectPositions4([0, 1, 2], 'persp')).toThrow(RangeError);
  });

  it('projects packed buffers and uses fixed-radius depth cues', () => {
    expect(Array.from(projectPositions4([1, 2, 3, 2, 1, 2, 3, -2], 'persp', 6)))
      .toEqual([1.5, 3, 4.5, 0.75, 1.5, 2.25]);
    expect(nearnessFromW(2)).toBe(1);
    expect(nearnessFromW(-2)).toBe(0);
    expect(nearnessFromW(0)).toBe(0.5);
  });
});