import { describe, expect, it } from 'vitest';
import { buildFrameConstraints, matrixRank, rigidityMatrix, rigidityRank } from '../../src/math/rigidity';
import { createTesseract } from '../../src/math/tesseract';

const tesseract = createTesseract();

describe('4D frame rigidity', () => {
  it('builds the deterministic default set of 32 edges plus 24 face diagonals', () => {
    const constraints = buildFrameConstraints(tesseract);
    expect(constraints).toHaveLength(56);
    expect(constraints.slice(0, 32).every((constraint) => constraint.kind === 'edge')).toBe(true);
    expect(constraints.slice(32).every((constraint) => constraint.kind === 'faceDiagonal')).toBe(true);
    expect(constraints[32]?.sourceIndex).toBe(0);
    expect(constraints[55]?.sourceIndex).toBe(23);
  });

  it('has rank 32 for edges alone, which is not rigid', () => {
    const constraints = buildFrameConstraints(tesseract, 'edges');
    expect(constraints).toHaveLength(32);
    expect(rigidityRank(tesseract, constraints)).toBe(32);
  });

  it('has rank 54 and nullity 10 for the default 56 constraints', () => {
    const constraints = buildFrameConstraints(tesseract);
    const matrix = rigidityMatrix(tesseract.positions, constraints);
    expect(matrix).toHaveLength(56 * 64);
    expect(matrixRank(matrix, 56, 64)).toBe(54);
    expect(64 - matrixRank(matrix, 56, 64)).toBe(10);
  });

  it('remains rank 54 with redundant diagonals', () => {
    const both = buildFrameConstraints(tesseract, 'bothFaceDiagonals');
    expect(both).toHaveLength(80);
    expect(rigidityRank(tesseract, both)).toBe(54);
    const withCellDiagonals = buildFrameConstraints(tesseract, 'cellDiagonals');
    expect(withCellDiagonals).toHaveLength(88);
    expect(rigidityRank(tesseract, withCellDiagonals)).toBe(54);
  });
});