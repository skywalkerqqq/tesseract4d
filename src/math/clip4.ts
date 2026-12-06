import type { Vec4 } from './projection';

export interface ClippedSegment4 {
  readonly a: Vec4;
  readonly b: Vec4;
  readonly aClipped: boolean;
  readonly bClipped: boolean;
}

function signedDistance(point: Vec4, viewDistance: number, epsilon: number): number {
  return viewDistance - epsilon - point[3];
}

function interpolate4(a: Vec4, b: Vec4, t: number): Vec4 {
  return [
    a[0] + t * (b[0] - a[0]),
    a[1] + t * (b[1] - a[1]),
    a[2] + t * (b[2] - a[2]),
    a[3] + t * (b[3] - a[3]),
  ];
}

/** Clips a segment against f(p)=(d-epsilon)-w >= 0 in four dimensions. */
export function clipSegment4(
  a: Vec4,
  b: Vec4,
  viewDistance = 6,
  epsilon = 1e-3,
): ClippedSegment4 | null {
  const fa = signedDistance(a, viewDistance, epsilon);
  const fb = signedDistance(b, viewDistance, epsilon);
  const aInside = fa >= 0;
  const bInside = fb >= 0;
  if (!aInside && !bInside) return null;
  if (aInside && bInside) return { a, b, aClipped: false, bClipped: false };

  const denominator = fa - fb;
  if (!Number.isFinite(denominator) || Math.abs(denominator) < Number.EPSILON) return null;
  const t = fa / denominator;
  if (!Number.isFinite(t)) return null;
  const intersection = interpolate4(a, b, t);
  return aInside
    ? { a, b: intersection, aClipped: false, bClipped: true }
    : { a: intersection, b, aClipped: true, bClipped: false };
}

/** Sutherland–Hodgman clipping of a 4D polygon against w <= d-epsilon. */
export function clipPolygon4(
  polygon: readonly Vec4[],
  viewDistance = 6,
  epsilon = 1e-3,
): Vec4[] {
  if (polygon.length === 0) return [];
  const output: Vec4[] = [];
  let previous = polygon[polygon.length - 1];
  if (!previous) return [];
  let previousDistance = signedDistance(previous, viewDistance, epsilon);

  for (const current of polygon) {
    const currentDistance = signedDistance(current, viewDistance, epsilon);
    const previousInside = previousDistance >= 0;
    const currentInside = currentDistance >= 0;
    if (currentInside !== previousInside) {
      const denominator = previousDistance - currentDistance;
      if (Math.abs(denominator) >= Number.EPSILON) {
        const t = previousDistance / denominator;
        const intersection = interpolate4(previous, current, t);
        if (intersection.every(Number.isFinite)) output.push(intersection);
      }
    }
    if (currentInside) output.push(current);
    previous = current;
    previousDistance = currentDistance;
  }
  return output;
}

export function isPointVisible4(point: Vec4, viewDistance = 6, epsilon = 1e-3): boolean {
  return signedDistance(point, viewDistance, epsilon) >= 0;
}