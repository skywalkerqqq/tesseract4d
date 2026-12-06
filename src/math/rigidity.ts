import type { TesseractTopology } from './tesseract';
import { distance4 } from './tesseract';

export interface DistanceConstraint4 {
  readonly a: number;
  readonly b: number;
  readonly restLength: number;
  readonly kind: 'edge' | 'faceDiagonal' | 'cellDiagonal';
  readonly sourceIndex: number;
}

function required(value: number | undefined): number {
  if (value === undefined) throw new Error('Invalid constraint index');
  return value;
}

export function buildFrameConstraints(
  topology: TesseractTopology,
  include: 'edges' | 'faces' | 'bothFaceDiagonals' | 'cellDiagonals' = 'faces',
): DistanceConstraint4[] {
  const constraints: DistanceConstraint4[] = topology.edges.map(([a, b], sourceIndex) => ({
    a, b, restLength: distance4(topology.positions, a, b), kind: 'edge', sourceIndex,
  }));
  if (include === 'edges') return constraints;

  for (const [faceIndex, face] of topology.faces.entries()) {
    const a = required(face[0]);
    const b = required(face[2]);
    constraints.push({
      a, b, restLength: distance4(topology.positions, a, b),
      kind: 'faceDiagonal', sourceIndex: faceIndex,
    });
    if (include === 'bothFaceDiagonals' || include === 'cellDiagonals') {
      const c = required(face[1]);
      const d = required(face[3]);
      constraints.push({
        a: c, b: d, restLength: distance4(topology.positions, c, d),
        kind: 'faceDiagonal', sourceIndex: faceIndex,
      });
    }
  }
  if (include === 'cellDiagonals') {
    for (const [cellIndex, cell] of topology.cells.entries()) {
      const a = required(cell[0]);
      const b = required(cell[7]);
      constraints.push({
        a, b, restLength: distance4(topology.positions, a, b),
        kind: 'cellDiagonal', sourceIndex: cellIndex,
      });
    }
  }
  return constraints;
}

export function frameConstraintIndices(constraints: readonly DistanceConstraint4[]): Uint32Array {
  const result = new Uint32Array(constraints.length * 2);
  constraints.forEach((constraint, index) => {
    result[index * 2] = constraint.a;
    result[index * 2 + 1] = constraint.b;
  });
  return result;
}

/** Rows are distance-constraint Jacobians; columns are packed 4D velocities. */
export function rigidityMatrix(
  positions: ArrayLike<number>,
  constraints: readonly DistanceConstraint4[],
): Float64Array {
  const matrix = new Float64Array(constraints.length * 64);
  constraints.forEach((constraint, row) => {
    const length = distance4(positions, constraint.a, constraint.b);
    if (length <= 1e-15) throw new Error('Degenerate distance constraint');
    for (let axis = 0; axis < 4; axis += 1) {
      const n = ((positions[constraint.a * 4 + axis] ?? 0)
        - (positions[constraint.b * 4 + axis] ?? 0)) / length;
      matrix[row * 64 + constraint.a * 4 + axis] = n;
      matrix[row * 64 + constraint.b * 4 + axis] = -n;
    }
  });
  return matrix;
}

/** Gaussian elimination with partial pivoting and scale-aware tolerance. */
export function matrixRank(
  source: ArrayLike<number>,
  rows: number,
  columns: number,
  relativeTolerance = 1e-9,
): number {
  if (source.length !== rows * columns) throw new RangeError('Matrix shape mismatch');
  const matrix = Float64Array.from(source);
  let maxAbs = 0;
  for (const value of matrix) maxAbs = Math.max(maxAbs, Math.abs(value));
  if (maxAbs === 0) return 0;
  const tolerance = relativeTolerance * maxAbs;
  let rank = 0;

  for (let column = 0; column < columns && rank < rows; column += 1) {
    let pivot = rank;
    for (let row = rank + 1; row < rows; row += 1) {
      if (Math.abs(matrix[row * columns + column] ?? 0)
        > Math.abs(matrix[pivot * columns + column] ?? 0)) pivot = row;
    }
    if (Math.abs(matrix[pivot * columns + column] ?? 0) <= tolerance) continue;
    if (pivot !== rank) {
      for (let c = column; c < columns; c += 1) {
        const a = rank * columns + c;
        const b = pivot * columns + c;
        const temporary = matrix[a] ?? 0;
        matrix[a] = matrix[b] ?? 0;
        matrix[b] = temporary;
      }
    }
    const pivotValue = matrix[rank * columns + column] ?? 0;
    for (let row = rank + 1; row < rows; row += 1) {
      const factor = (matrix[row * columns + column] ?? 0) / pivotValue;
      if (factor === 0) continue;
      matrix[row * columns + column] = 0;
      for (let c = column + 1; c < columns; c += 1) {
        matrix[row * columns + c] = (matrix[row * columns + c] ?? 0)
          - factor * (matrix[rank * columns + c] ?? 0);
      }
    }
    rank += 1;
  }
  return rank;
}

export function rigidityRank(
  topology: TesseractTopology,
  constraints: readonly DistanceConstraint4[],
): number {
  return matrixRank(rigidityMatrix(topology.positions, constraints), constraints.length, 64);
}