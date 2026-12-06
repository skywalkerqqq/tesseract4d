import { describe, expect, it } from 'vitest';
import { createTesseract, distance4 } from '../../src/math/tesseract';

const tesseract = createTesseract(2);

function includesAll(container: readonly number[], subset: readonly number[]): boolean {
  return subset.every((index) => container.includes(index));
}

describe('tesseract topology', () => {
  it('has exactly 16 vertices, 32 edges, 24 square faces and 8 cubic cells', () => {
    expect(tesseract.vertices).toHaveLength(16);
    expect(tesseract.edges).toHaveLength(32);
    expect(tesseract.faces).toHaveLength(24);
    expect(tesseract.cells).toHaveLength(8);
    expect(16 - 32 + 24 - 8).toBe(0);
  });

  it('uses the canonical bit layout and exact edge lengths', () => {
    for (let vertex = 0; vertex < 16; vertex += 1) {
      for (let axis = 0; axis < 4; axis += 1) {
        expect(tesseract.positions[vertex * 4 + axis]).toBe((vertex & (1 << axis)) ? 1 : -1);
      }
    }
    for (const [a, b] of tesseract.edges) expect(distance4(tesseract.positions, a, b)).toBe(2);
  });

  it('has square faces and cubic cells with the expected local counts', () => {
    for (const face of tesseract.faces) {
      for (let side = 0; side < 4; side += 1) {
        const a = face[side];
        const b = face[(side + 1) % 4];
        if (a === undefined || b === undefined) throw new Error('Invalid face');
        expect(distance4(tesseract.positions, a, b)).toBeCloseTo(2, 12);
      }
      expect(distance4(tesseract.positions, face[0], face[2])).toBeCloseTo(2 * Math.SQRT2, 12);
    }
    for (const cell of tesseract.cells) {
      expect(tesseract.edges.filter((edge) => includesAll(cell, edge))).toHaveLength(12);
      expect(tesseract.faces.filter((face) => includesAll(cell, face))).toHaveLength(6);
    }
  });

  it('satisfies every incidence invariant with stable ordering', () => {
    for (let vertex = 0; vertex < 16; vertex += 1) {
      expect(tesseract.edges.filter((edge) => edge.includes(vertex))).toHaveLength(4);
      expect(tesseract.faces.filter((face) => face.includes(vertex))).toHaveLength(6);
      expect(tesseract.cells.filter((cell) => cell.includes(vertex))).toHaveLength(4);
    }
    tesseract.edges.forEach((edge, edgeId) => {
      expect(tesseract.edgeFaces[edgeId]).toHaveLength(3);
      expect(tesseract.edgeCells[edgeId]).toHaveLength(3);
      expect(includesAll(edge, edge)).toBe(true);
    });
    tesseract.faces.forEach((_, faceId) => {
      const cells = tesseract.faceCells[faceId];
      expect(cells).toHaveLength(2);
      expect(cells?.[0]).toBeLessThan(cells?.[1] ?? 0);
    });
  });
});