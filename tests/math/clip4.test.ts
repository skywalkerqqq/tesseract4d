import { describe, expect, it } from 'vitest';
import { clipPolygon4, clipSegment4, isPointVisible4 } from '../../src/math/clip4';
import type { Vec4 } from '../../src/math/projection';

describe('4D hyperplane clipping', () => {
  it('keeps inside segments and rejects segments wholly beyond the view', () => {
    const a: Vec4 = [0, 0, 0, -1];
    const b: Vec4 = [1, 2, 3, 1];
    const kept = clipSegment4(a, b, 6);
    expect(kept).toEqual({ a, b, aClipped: false, bClipped: false });
    expect(clipSegment4([0, 0, 0, 6], [1, 1, 1, 8], 6)).toBeNull();
  });

  it('computes the exact segment intersection in either direction', () => {
    const clipped = clipSegment4([0, 0, 0, 0], [2, 0, 0, 12], 6, 0);
    expect(clipped?.b).toEqual([1, 0, 0, 6]);
    expect(clipped?.bClipped).toBe(true);
    const reverse = clipSegment4([2, 0, 0, 12], [0, 0, 0, 0], 6, 0);
    expect(reverse?.a).toEqual([1, 0, 0, 6]);
    expect(reverse?.aClipped).toBe(true);
  });

  it('clips quads with Sutherland-Hodgman to at most five finite vertices', () => {
    const polygon: Vec4[] = [
      [-1, -1, 0, -1], [1, -1, 0, 7], [1, 1, 0, 7], [-1, 1, 0, -1],
    ];
    const clipped = clipPolygon4(polygon, 6);
    expect(clipped.length).toBeGreaterThanOrEqual(3);
    expect(clipped.length).toBeLessThanOrEqual(5);
    for (const point of clipped) {
      expect(point.every(Number.isFinite)).toBe(true);
      expect(point[3]).toBeLessThanOrEqual(6 + 1e-12);
    }
    expect(clipPolygon4(polygon.map((p) => [p[0], p[1], p[2], 9] as Vec4), 6)).toEqual([]);
    expect(clipPolygon4([], 6)).toEqual([]);
  });

  it('handles boundary and point visibility without NaN', () => {
    expect(isPointVisible4([0, 0, 0, 5], 6)).toBe(true);
    expect(isPointVisible4([0, 0, 0, 6], 6)).toBe(false);
    const onPlane = clipPolygon4([
      [0, 0, 0, 5.999], [1, 0, 0, 5.999], [0, 1, 0, 5.999],
    ], 6);
    expect(onPlane).toHaveLength(3);
    expect(onPlane.flat().every(Number.isFinite)).toBe(true);
  });
});