import * as THREE from 'three';
import { PROJECTION_EPSILON } from '../app/Config';
import { clipPolygon4 } from '../math/clip4';
import { projectPoint4 } from '../math/projection';
import type { Projection4DMode, Vec4 } from '../math/projection';
import type { TesseractTopology } from '../math/tesseract';
import { ToonFaceMaterial } from './materials/ToonFaceMaterial';

const MAX_POLYGON_VERTICES = 5;
const MAX_TRIANGLES_PER_FACE = 3;

interface FaceOrder {
  id: number;
  centroidW: number;
}

/** Twenty-four unique quads, clipped in 4D and sorted far-to-near by centroid w. */
export class FaceLayer {
  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, ToonFaceMaterial>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: ToonFaceMaterial;
  private readonly positions = new Float32Array(24 * MAX_POLYGON_VERTICES * 3);
  private readonly normals = new Float32Array(24 * MAX_POLYGON_VERTICES * 3);
  private readonly wValues = new Float32Array(24 * MAX_POLYGON_VERTICES);
  private readonly cellA = new Float32Array(24 * MAX_POLYGON_VERTICES);
  private readonly cellB = new Float32Array(24 * MAX_POLYGON_VERTICES);
  private readonly indices = new Uint16Array(24 * MAX_TRIANGLES_PER_FACE * 3);
  private readonly order: FaceOrder[];
  private readonly projected = Array.from({ length: MAX_POLYGON_VERTICES }, () => new THREE.Vector3());
  private readonly normal = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly topology: TesseractTopology;

  public constructor(topology: TesseractTopology) {
    this.topology = topology;
    this.order = topology.faces.map((_, id) => ({ id, centroidW: 0 }));
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.normals, 3));
    this.geometry.setAttribute('aW', new THREE.BufferAttribute(this.wValues, 1));
    this.geometry.setAttribute('aCellA', new THREE.BufferAttribute(this.cellA, 1));
    this.geometry.setAttribute('aCellB', new THREE.BufferAttribute(this.cellB, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(this.indices, 1));
    this.geometry.setDrawRange(0, 0);
    this.material = new ToonFaceMaterial();
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 0;
    this.mesh.layers.enable(1);
    this.mesh.visible = false;
  }

  public update(
    cameraPositions: Float64Array,
    projection: Projection4DMode,
    viewDistance: number,
  ): void {
    if (!this.mesh.visible) return;
    for (const item of this.order) {
      const face = this.topology.faces[item.id];
      let w = 0;
      if (face) for (const vertex of face) w += cameraPositions[vertex * 4 + 3] ?? 0;
      item.centroidW = w / 4;
    }
    this.order.sort((a, b) => a.centroidW - b.centroidW || a.id - b.id);

    let indexCursor = 0;
    for (const item of this.order) {
      const face = this.topology.faces[item.id];
      if (!face) continue;
      const polygon = face.map((vertex) => [
        cameraPositions[vertex * 4] ?? 0,
        cameraPositions[vertex * 4 + 1] ?? 0,
        cameraPositions[vertex * 4 + 2] ?? 0,
        cameraPositions[vertex * 4 + 3] ?? 0,
      ] as Vec4);
      const clipped = projection === 'persp'
        ? clipPolygon4(polygon, viewDistance, PROJECTION_EPSILON)
        : polygon;
      if (clipped.length < 3) continue;
      const base = item.id * MAX_POLYGON_VERTICES;
      let valid = true;
      for (let index = 0; index < clipped.length; index += 1) {
        const point = clipped[index];
        if (!point) { valid = false; break; }
        try {
          const p = projectPoint4(point, projection, viewDistance, PROJECTION_EPSILON);
          if (!p.every(Number.isFinite) || p.some((value) => Math.abs(value) > 1e4)) {
            valid = false;
            break;
          }
          this.projected[index]?.set(p[0], p[1], p[2]);
        } catch {
          valid = false;
          break;
        }
      }
      if (!valid || !this.computeNormal(clipped.length)) continue;

      const incident = this.topology.faceCells[item.id];
      for (let index = 0; index < clipped.length; index += 1) {
        const point = clipped[index];
        const projected = this.projected[index];
        if (!point || !projected) continue;
        projected.toArray(this.positions, (base + index) * 3);
        this.normal.toArray(this.normals, (base + index) * 3);
        this.wValues[base + index] = point[3];
        this.cellA[base + index] = (incident?.[0] ?? 0) / 7;
        this.cellB[base + index] = (incident?.[1] ?? 0) / 7;
      }
      for (let triangle = 1; triangle < clipped.length - 1; triangle += 1) {
        this.indices[indexCursor] = base;
        this.indices[indexCursor + 1] = base + triangle;
        this.indices[indexCursor + 2] = base + triangle + 1;
        indexCursor += 3;
      }
    }

    this.geometry.setDrawRange(0, indexCursor);
    for (const name of ['position', 'normal', 'aW', 'aCellA', 'aCellB']) {
      const attribute = this.geometry.getAttribute(name);
      attribute.needsUpdate = true;
    }
    if (this.geometry.index) this.geometry.index.needsUpdate = true;
  }

  private computeNormal(count: number): boolean {
    this.normal.set(0, 0, 0);
    for (let index = 0; index < count; index += 1) {
      const current = this.projected[index];
      const next = this.projected[(index + 1) % count];
      if (!current || !next) return false;
      this.normal.x += (current.y - next.y) * (current.z + next.z);
      this.normal.y += (current.z - next.z) * (current.x + next.x);
      this.normal.z += (current.x - next.x) * (current.y + next.y);
    }
    if (this.normal.lengthSq() < 4e-16) return false;
    this.normal.normalize();
    this.a.copy(this.normal);
    this.b.copy(this.normal).negate();
    return true;
  }

  public setVisible(visible: boolean): void { this.mesh.visible = visible; }
  public setAlpha(alpha: number): void { this.material.setNearAlpha(alpha); }
  public setTime(time: number): void { this.material.setTime(time); }
  public get triangleIndexCount(): number { return this.geometry.drawRange.count; }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}