import { CellComplex, createHypercube } from '@holotope/core';

export type EdgeIndices = readonly [number, number];
export type FaceIndices = readonly [number, number, number, number];
export type CellIndices = readonly [
  number, number, number, number, number, number, number, number,
];

export interface TesseractTopology {
  readonly complex: CellComplex;
  readonly positions: Float64Array;
  readonly vertices: readonly Float64Array[];
  readonly edges: readonly EdgeIndices[];
  readonly faces: readonly FaceIndices[];
  readonly cells: readonly CellIndices[];
  readonly faceCells: readonly (readonly [number, number])[];
  readonly edgeFaces: readonly (readonly number[])[];
  readonly edgeCells: readonly (readonly number[])[];
}

function required<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`Invalid tesseract topology: ${label}`);
  return value;
}

function tupleOf<T extends number>(indices: Uint32Array, start: number, count: T): number[] {
  const result: number[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    result.push(required(indices[start + offset], `index ${start + offset}`));
  }
  return result;
}

function vertexMask(indices: readonly number[]): number {
  let mask = 0;
  for (const index of indices) mask |= 1 << index;
  return mask;
}

function containsAll(container: readonly number[], contained: readonly number[]): boolean {
  const containerMask = vertexMask(container);
  const containedMask = vertexMask(contained);
  return (containerMask & containedMask) === containedMask;
}

function assertTopology(
  positions: Float64Array,
  edges: readonly EdgeIndices[],
  faces: readonly FaceIndices[],
  cells: readonly CellIndices[],
): void {
  if (positions.length !== 64 || edges.length !== 32 || faces.length !== 24 || cells.length !== 8) {
    throw new Error('Tesseract invariant failed: expected 16/32/24/8');
  }
  if (positions.length - 64 + 16 - 32 + 24 - 8 !== 0) {
    throw new Error('Tesseract Euler characteristic must be zero');
  }
}

/** Builds the canonical bit-indexed tesseract and all stable incidence maps. */
export function createTesseract(size = 2): TesseractTopology {
  const complex = createHypercube({ dim: 4, size, maxCellDimension: 3 });
  const edgeGroup = required(complex.cellsOfDim(1)[0], 'edge group');
  const faceGroup = required(complex.cellsOfDim(2)[0], 'face group');
  const cellGroup = required(complex.cellsOfDim(3)[0], 'cell group');

  const positions = complex.positions.slice();
  const vertices: Float64Array[] = [];
  for (let index = 0; index < complex.vertexCount; index += 1) {
    vertices.push(complex.getPosition(index));
  }
  const edges = Array.from(
    { length: complex.cellCount(1) },
    (_, index) => tupleOf(edgeGroup.indices, index * 2, 2) as unknown as EdgeIndices,
  );
  const faces = Array.from(
    { length: complex.cellCount(2) },
    (_, index) => tupleOf(faceGroup.indices, index * 4, 4) as unknown as FaceIndices,
  );
  const cells = Array.from(
    { length: complex.cellCount(3) },
    (_, index) => tupleOf(cellGroup.indices, index * 8, 8) as unknown as CellIndices,
  );
  assertTopology(positions, edges, faces, cells);

  const faceCells = faces.map((face, faceId) => {
    const incident: number[] = [];
    cells.forEach((cell, cellId) => {
      if (containsAll(cell, face)) incident.push(cellId);
    });
    if (incident.length !== 2) throw new Error(`Face ${faceId} must have two cells`);
    return [required(incident[0], 'face cell A'), required(incident[1], 'face cell B')] as const;
  });

  const edgeFaces = edges.map((edge) => {
    const incident: number[] = [];
    faces.forEach((face, faceId) => {
      if (containsAll(face, edge)) incident.push(faceId);
    });
    return incident;
  });
  const edgeCells = edges.map((edge) => {
    const incident: number[] = [];
    cells.forEach((cell, cellId) => {
      if (containsAll(cell, edge)) incident.push(cellId);
    });
    return incident;
  });

  return { complex, positions, vertices, edges, faces, cells, faceCells, edgeFaces, edgeCells };
}

export function distance4(positions: ArrayLike<number>, a: number, b: number): number {
  let squared = 0;
  for (let axis = 0; axis < 4; axis += 1) {
    const delta = required(positions[a * 4 + axis], 'position A')
      - required(positions[b * 4 + axis], 'position B');
    squared += delta * delta;
  }
  return Math.sqrt(squared);
}