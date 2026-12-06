export type Vec4 = readonly [number, number, number, number];
export type Vec3 = readonly [number, number, number];
export type Projection4DMode = 'ortho' | 'persp';

export class ProjectionClipError extends Error {
  public constructor(w: number, viewDistance: number, epsilon: number) {
    super(`4D point must be clipped before projection: w=${w}, limit=${viewDistance - epsilon}`);
    this.name = 'ProjectionClipError';
  }
}

/** Orthographic projection discards w; perspective uses d/(d-w). Never mixed. */
export function projectPoint4(
  point: Vec4,
  mode: Projection4DMode,
  viewDistance = 6,
  epsilon = 1e-3,
): Vec3 {
  if (!Number.isFinite(viewDistance) || viewDistance <= epsilon) {
    throw new RangeError('viewDistance must be finite and greater than epsilon');
  }
  const [x, y, z, w] = point;
  if (mode === 'ortho') return [x, y, z];
  if (w > viewDistance - epsilon) throw new ProjectionClipError(w, viewDistance, epsilon);
  const scale = viewDistance / (viewDistance - w);
  return [x * scale, y * scale, z * scale];
}

/** Row-major 4×5 homogeneous matrix acting on [x,y,z,w,1]. */
export function homogeneousMatrix4(viewDistance = 6): Float64Array {
  if (!Number.isFinite(viewDistance) || viewDistance <= 0) {
    throw new RangeError('viewDistance must be finite and positive');
  }
  const matrix = new Float64Array(20);
  matrix[0] = 1;
  matrix[6] = 1;
  matrix[12] = 1;
  matrix[18] = -1 / viewDistance;
  matrix[19] = 1;
  return matrix;
}

export function projectHomogeneous4(point: Vec4, viewDistance = 6): Vec3 {
  const matrix = homogeneousMatrix4(viewDistance);
  const [x, y, z, w] = point;
  const output = [0, 0, 0, 0];
  for (let row = 0; row < 4; row += 1) {
    const values = [x, y, z, w, 1];
    for (let column = 0; column < 5; column += 1) {
      output[row] = (output[row] ?? 0)
        + (matrix[row * 5 + column] ?? 0) * (values[column] ?? 0);
    }
  }
  const q = output[3] ?? 0;
  if (q <= 0) throw new ProjectionClipError(w, viewDistance, 0);
  return [(output[0] ?? 0) / q, (output[1] ?? 0) / q, (output[2] ?? 0) / q];
}

export function projectPositions4(
  positions: ArrayLike<number>,
  mode: Projection4DMode,
  viewDistance = 6,
  epsilon = 1e-3,
): Float64Array {
  if (positions.length % 4 !== 0) throw new RangeError('Expected packed 4D positions');
  const result = new Float64Array(positions.length / 4 * 3);
  for (let offset = 0; offset < positions.length; offset += 4) {
    const point: Vec4 = [
      positions[offset] ?? 0,
      positions[offset + 1] ?? 0,
      positions[offset + 2] ?? 0,
      positions[offset + 3] ?? 0,
    ];
    const projected = projectPoint4(point, mode, viewDistance, epsilon);
    result.set(projected, offset / 4 * 3);
  }
  return result;
}

export function nearnessFromW(w: number, radius = 2): number {
  return Math.min(1, Math.max(0, (w + radius) / (2 * radius)));
}