import { CellComplex, Rotor4, VecN } from '@holotope/core';
import {
  XpbdExponentialVelocityDampingN,
  XpbdWorldN,
  compileXpbdDistanceNetworkN,
} from '@holotope/physics';
import type { XpbdDistanceNetworkN } from '@holotope/physics';
import {
  DEFAULT_SOLVER_ITERATIONS,
  TESSERACT_MASS,
} from '../app/Config';
import { buildFrameConstraints, frameConstraintIndices } from '../math/rigidity';
import { createTesseract } from '../math/tesseract';
import type { PhysicsDiagnostics, PhysicsDriver, Pose4 } from './PhysicsDriver';

export type ProbeAxis = 'X' | 'Y' | 'Z' | 'W';
const AXES: Readonly<Record<ProbeAxis, number>> = { X: 0, Y: 1, Z: 2, W: 3 };

export class FrameTesseract implements PhysicsDriver {
  public readonly kind = 'frame' as const;
  public readonly network: XpbdDistanceNetworkN;
  private readonly world: XpbdWorldN;
  private damping: XpbdExponentialVelocityDampingN;
  private dampingRate = 0.5;
  private readonly packedPositions = new Float64Array(64);
  private readonly pose: Pose4 = { position: new VecN(4), rotation: Rotor4.identity() };
  private readonly force = new Float64Array(4);
  private readonly oppositeForce = new Float64Array(4);
  private stepCount = 0;
  private maxConstraint = 0;
  private maxResidual = 0;
  private probeRemaining = 0;
  private probeDuration = 0;
  private probeVertex = 0;
  private probeAxis: ProbeAxis = 'X';
  private probeForce = 0;
  private probeFreeDrift = false;

  public constructor() {
    const topology = createTesseract();
    const constraints = buildFrameConstraints(topology);
    const source = new CellComplex(4, topology.positions.slice(), [{
      key: 'frame',
      dim: 1,
      verticesPerCell: 2,
      kind: 'cuboid',
      indices: frameConstraintIndices(constraints),
    }]);
    const edgeGroup = source.groups[0];
    if (!edgeGroup) throw new Error('Missing frame group');
    this.world = new XpbdWorldN({
      dimension: 4,
      gravity: [0, 0, 0, 0],
      solverIterations: DEFAULT_SOLVER_ITERATIONS,
    });
    this.network = compileXpbdDistanceNetworkN({
      id: 'tesseract-frame',
      source,
      edgeGroup,
      inverseMass: 16 / TESSERACT_MASS,
      compliance: 0,
    });
    this.network.addToWorld(this.world);
    this.damping = this.createDamping(this.dampingRate);
    this.world.addVelocityResponse(this.damping);
    this.packPositions();
  }

  private createDamping(rate: number): XpbdExponentialVelocityDampingN {
    return new XpbdExponentialVelocityDampingN({
      id: 'frame-damping', particles: this.network.particles, rate,
    });
  }

  public step(dt: number): void {
    this.force.fill(0);
    this.oppositeForce.fill(0);
    if (this.probeRemaining > 0 && dt > 0) {
      const activeTime = Math.min(dt, this.probeRemaining);
      const scale = activeTime / dt;
      const axis = AXES[this.probeAxis];
      this.force[axis] = this.probeForce * scale;
      this.oppositeForce[axis] = -this.probeForce * scale;
      const particle = this.network.particles[this.probeVertex];
      const antipode = this.network.particles[this.probeVertex ^ 0b1111];
      if (!particle || !antipode) throw new Error('Invalid force probe vertex');
      particle.applyForce(this.force);
      if (!this.probeFreeDrift) antipode.applyForce(this.oppositeForce);
      this.probeRemaining = Math.max(0, this.probeRemaining - dt);
      this.probeDuration = Math.max(0, this.probeDuration - dt);
    }
    const result = this.world.step(dt, 1);
    this.maxConstraint = result.maxAbsConstraintValue;
    this.maxResidual = result.maxAbsCompliantResidual;
    this.stepCount += 1;
    this.packPositions();
  }

  private packPositions(): void {
    this.network.particles.forEach((particle, index) => {
      this.packedPositions.set(particle.position.data, index * 4);
    });
  }

  public poseAt(_alpha: number): Pose4 { return this.pose; }
  public positions4(): Float64Array { return this.packedPositions; }

  /** Paired antipodal forces have zero net force by default. */
  public forceProbe(
    vertex: number,
    axis: ProbeAxis,
    force: number,
    duration = 0.2,
    freeDrift = false,
  ): void {
    if (!Number.isInteger(vertex) || vertex < 0 || vertex > 15) {
      throw new RangeError('vertex must be in [0, 15]');
    }
    if (!Number.isFinite(force) || !Number.isFinite(duration) || duration <= 0) {
      throw new RangeError('Probe requires finite force and positive duration');
    }
    this.probeVertex = vertex;
    this.probeAxis = axis;
    this.probeForce = force;
    this.probeRemaining = duration;
    this.probeDuration = duration;
    this.probeFreeDrift = freeDrift;
  }

  public setDampingRate(rate: number): void {
    if (!Number.isFinite(rate) || rate < 0 || rate > 2) throw new RangeError('damping must be in [0, 2]');
    this.world.removeVelocityResponse(this.damping);
    this.dampingRate = rate;
    this.damping = this.createDamping(rate);
    this.world.addVelocityResponse(this.damping);
  }

  public centerOfMassDisplacement(): number {
    const center = [0, 0, 0, 0];
    for (const particle of this.network.particles) {
      for (let axis = 0; axis < 4; axis += 1) center[axis] = (center[axis] ?? 0) + (particle.position.data[axis] ?? 0);
    }
    let squared = 0;
    for (const value of center) squared += (value / 16) ** 2;
    return Math.sqrt(squared);
  }

  public diagnostics(): PhysicsDiagnostics {
    return {
      steps: this.stepCount,
      maxAbsConstraintValue: this.maxConstraint,
      maxAbsCompliantResidual: this.maxResidual,
    };
  }

  public reset(): void {
    const initial = createTesseract().positions;
    this.network.particles.forEach((particle, index) => {
      particle.position.data.set(initial.slice(index * 4, index * 4 + 4));
      particle.velocity.data.fill(0);
      particle.force.data.fill(0);
    });
    this.probeRemaining = 0;
    this.stepCount = 0;
    this.maxConstraint = 0;
    this.maxResidual = 0;
    this.packPositions();
  }

  public dispose(): void {
    this.world.removeVelocityResponse(this.damping);
    for (const constraint of this.network.constraints) this.world.removeConstraint(constraint);
    for (const particle of this.network.particles) this.world.removeParticle(particle);
  }

  public get activeProbeDuration(): number { return this.probeDuration; }
}