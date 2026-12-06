import * as THREE from 'three';
import { PROJECTION_EPSILON } from '../app/Config';
import { clipSegment4, isPointVisible4 } from '../math/clip4';
import { nearnessFromW, projectPoint4 } from '../math/projection';
import type { Projection4DMode, Vec4 } from '../math/projection';
import type { TesseractTopology } from '../math/tesseract';
import type { EnergyNetworkUniforms } from './materials/EnergyNetworkUniforms';
import {
  createEnergyNetworkUniforms,
  energyPhaseForVertex,
} from './materials/EnergyNetworkUniforms';
import fragmentShader from './shaders/flowingSilk.frag?raw';
import vertexShader from './shaders/flowingSilk.vert?raw';

const TESSERACT_EDGE_COUNT = 32;
const RIBBON_SIDE_COUNT = 2;
export const FLOWING_SILK_SEGMENT_COUNT = 32;
export const FLOWING_SILK_VERTEX_COUNT = TESSERACT_EDGE_COUNT
  * (FLOWING_SILK_SEGMENT_COUNT + 1) * RIBBON_SIDE_COUNT;
export const FLOWING_SILK_INDEX_COUNT = TESSERACT_EDGE_COUNT
  * FLOWING_SILK_SEGMENT_COUNT * 6;

function pointAt(
  positions: Float64Array,
  vertex: number,
): [number, number, number, number] {
  return [
    positions[vertex * 4] ?? 0,
    positions[vertex * 4 + 1] ?? 0,
    positions[vertex * 4 + 2] ?? 0,
    positions[vertex * 4 + 3] ?? 0,
  ];
}

/** One indexed, camera-facing ribbon per physical edge, batched into a single Mesh. */
export class VertexLayer {
  public readonly group = new THREE.Group();
  private readonly stardust: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: EnergyNetworkUniforms;
  private readonly topology: TesseractTopology;
  private readonly positions = new Float32Array(FLOWING_SILK_VERTEX_COUNT * 3);
  private readonly tangents = new Float32Array(FLOWING_SILK_VERTEX_COUNT * 3);
  private readonly nearness = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
  private readonly visible = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
  private readonly widths = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
  private readonly centers = new Float64Array(
    TESSERACT_EDGE_COUNT * (FLOWING_SILK_SEGMENT_COUNT + 1) * 3,
  );
  private readonly centerNearness = new Float64Array(
    TESSERACT_EDGE_COUNT * (FLOWING_SILK_SEGMENT_COUNT + 1),
  );
  private readonly centerValid = new Uint8Array(
    TESSERACT_EDGE_COUNT * (FLOWING_SILK_SEGMENT_COUNT + 1),
  );
  private visibleCount = 0;

  public constructor(
    topology: TesseractTopology,
    uniforms: EnergyNetworkUniforms = createEnergyNetworkUniforms(),
  ) {
    this.topology = topology;
    this.uniforms = uniforms;
    const across = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
    const along = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
    const phases = new Float32Array(FLOWING_SILK_VERTEX_COUNT);
    const indices = new Uint16Array(FLOWING_SILK_INDEX_COUNT);
    this.initializeRibbonTopology(across, along, phases, indices);

    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      'aTangent',
      new THREE.BufferAttribute(this.tangents, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      'aNearness',
      new THREE.BufferAttribute(this.nearness, 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      'aVisible',
      new THREE.BufferAttribute(this.visible, 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      'aWidth',
      new THREE.BufferAttribute(this.widths, 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1));
    this.geometry.setAttribute('aT', new THREE.BufferAttribute(along, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setDrawRange(0, indices.length);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        uPixelRatio: { value: 1 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.stardust = new THREE.Mesh(this.geometry, this.material);
    this.stardust.name = 'continuous-stardust-volume';
    this.stardust.frustumCulled = false;
    this.stardust.renderOrder = 5;
    this.stardust.layers.set(0);
    this.group.add(this.stardust);
  }

  private initializeRibbonTopology(
    across: Float32Array,
    along: Float32Array,
    phases: Float32Array,
    indices: Uint16Array,
  ): void {
    let indexCursor = 0;
    for (let edge = 0; edge < this.topology.edges.length; edge += 1) {
      const endpoints = this.topology.edges[edge];
      if (!endpoints) continue;
      const [a, b] = endpoints;
      for (let sample = 0; sample <= FLOWING_SILK_SEGMENT_COUNT; sample += 1) {
        const t = sample / FLOWING_SILK_SEGMENT_COUNT;
        const first = (edge * (FLOWING_SILK_SEGMENT_COUNT + 1) + sample) * 2;
        across[first] = -1;
        across[first + 1] = 1;
        along[first] = t;
        along[first + 1] = t;
        const phase = energyPhaseForVertex(a) * (1 - t) + energyPhaseForVertex(b) * t;
        phases[first] = phase;
        phases[first + 1] = phase;
        if (sample === FLOWING_SILK_SEGMENT_COUNT) continue;
        indices[indexCursor] = first;
        indices[indexCursor + 1] = first + 1;
        indices[indexCursor + 2] = first + 2;
        indices[indexCursor + 3] = first + 1;
        indices[indexCursor + 4] = first + 3;
        indices[indexCursor + 5] = first + 2;
        indexCursor += 6;
      }
    }
  }

  private updateVisibleVertices(
    cameraPositions: Float64Array,
    projection: Projection4DMode,
    viewDistance: number,
  ): void {
    this.visibleCount = 0;
    for (let vertex = 0; vertex < 16; vertex += 1) {
      const point = pointAt(cameraPositions, vertex);
      if (projection !== 'ortho' && !isPointVisible4(point, viewDistance, PROJECTION_EPSILON)) {
        continue;
      }
      try {
        projectPoint4(point, projection, viewDistance, PROJECTION_EPSILON);
        this.visibleCount += 1;
      } catch {
        // A clipped endpoint does not contribute to the visible physics-vertex count.
      }
    }
  }

  public update(
    cameraPositions: Float64Array,
    projection: Projection4DMode,
    viewDistance: number,
    time = 0,
  ): void {
    this.updateVisibleVertices(cameraPositions, projection, viewDistance);
    for (let edge = 0; edge < this.topology.edges.length; edge += 1) {
      const endpoints = this.topology.edges[edge];
      if (!endpoints) continue;
      const a = pointAt(cameraPositions, endpoints[0]);
      const b = pointAt(cameraPositions, endpoints[1]);
      const clipped = projection === 'persp'
        ? clipSegment4(a, b, viewDistance, PROJECTION_EPSILON)
        : { a, b };
      this.updateEdgeCenters(edge, clipped, projection, viewDistance);
      this.updateEdgeVertices(edge);
    }
    for (const name of ['position', 'aTangent', 'aNearness', 'aVisible', 'aWidth']) {
      this.geometry.getAttribute(name).needsUpdate = true;
    }
    this.uniforms.uTime.value = time;
  }

  private updateEdgeCenters(
    edge: number,
    clipped: { readonly a: Vec4; readonly b: Vec4 } | null,
    projection: Projection4DMode,
    viewDistance: number,
  ): void {
    for (let sample = 0; sample <= FLOWING_SILK_SEGMENT_COUNT; sample += 1) {
      const center = edge * (FLOWING_SILK_SEGMENT_COUNT + 1) + sample;
      const offset = center * 3;
      this.centers[offset] = 0;
      this.centers[offset + 1] = 0;
      this.centers[offset + 2] = 0;
      this.centerNearness[center] = 0;
      this.centerValid[center] = 0;
      if (!clipped) continue;
      const t = sample / FLOWING_SILK_SEGMENT_COUNT;
      const point: Vec4 = [
        clipped.a[0] + (clipped.b[0] - clipped.a[0]) * t,
        clipped.a[1] + (clipped.b[1] - clipped.a[1]) * t,
        clipped.a[2] + (clipped.b[2] - clipped.a[2]) * t,
        clipped.a[3] + (clipped.b[3] - clipped.a[3]) * t,
      ];
      try {
        const projected = projectPoint4(point, projection, viewDistance, PROJECTION_EPSILON);
        if (!projected.every(Number.isFinite)) continue;
        if (projected.some((value) => Math.abs(value) > 1e4)) continue;
        this.centers.set(projected, offset);
        this.centerNearness[center] = nearnessFromW(point[3]);
        this.centerValid[center] = 1;
      } catch {
        // The clipped ribbon collapses only at an invalid projection sample.
      }
    }
  }

  private updateEdgeVertices(edge: number): void {
    for (let sample = 0; sample <= FLOWING_SILK_SEGMENT_COUNT; sample += 1) {
      const center = edge * (FLOWING_SILK_SEGMENT_COUNT + 1) + sample;
      const previous = edge * (FLOWING_SILK_SEGMENT_COUNT + 1) + Math.max(0, sample - 1);
      const next = edge * (FLOWING_SILK_SEGMENT_COUNT + 1)
        + Math.min(FLOWING_SILK_SEGMENT_COUNT, sample + 1);
      const centerOffset = center * 3;
      const previousOffset = previous * 3;
      const nextOffset = next * 3;
      let x = (this.centers[nextOffset] ?? 0) - (this.centers[previousOffset] ?? 0);
      let y = (this.centers[nextOffset + 1] ?? 0) - (this.centers[previousOffset + 1] ?? 0);
      let z = (this.centers[nextOffset + 2] ?? 0) - (this.centers[previousOffset + 2] ?? 0);
      const length = Math.hypot(x, y, z);
      if (length > 1e-8) {
        x /= length;
        y /= length;
        z /= length;
      } else {
        x = 0;
        y = 1;
        z = 0;
      }
      const t = sample / FLOWING_SILK_SEGMENT_COUNT;
      const endWeight = Math.abs(t * 2 - 1) ** 4;
      const near = this.centerNearness[center] ?? 0;
      const width = 0.03 + 0.022 * near ** 1.4 + 0.01 * endWeight;
      for (let side = 0; side < RIBBON_SIDE_COUNT; side += 1) {
        const vertex = center * 2 + side;
        const offset = vertex * 3;
        this.positions[offset] = this.centers[centerOffset] ?? 0;
        this.positions[offset + 1] = this.centers[centerOffset + 1] ?? 0;
        this.positions[offset + 2] = this.centers[centerOffset + 2] ?? 0;
        this.tangents[offset] = x;
        this.tangents[offset + 1] = y;
        this.tangents[offset + 2] = z;
        this.nearness[vertex] = near;
        this.visible[vertex] = this.centerValid[center] ?? 0;
        this.widths[vertex] = width;
      }
    }
  }

  public setPixelRatio(ratio: number): void {
    const uniform = this.material.uniforms.uPixelRatio;
    if (uniform) uniform.value = ratio;
  }

  public get visibleVertexCount(): number { return this.visibleCount; }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.group.removeFromParent();
  }
}