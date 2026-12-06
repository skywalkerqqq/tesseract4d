import { BivectorN, Rotor4, VecN } from '@holotope/core';
import { PhysicsWorld4, RigidBody4 } from '@holotope/physics';
import {
  DEFAULT_ANGULAR_VELOCITY,
  TESSERACT_EDGE_LENGTH,
  TESSERACT_MASS,
} from '../app/Config';
import { PLANE_AXES } from '../math/rotor';
import type { PlaneName } from '../math/rotor';
import { createTesseract } from '../math/tesseract';
import type { PhysicsDiagnostics, PhysicsDriver, Pose4 } from './PhysicsDriver';

export const FRAME_INERTIA = 5 / 12 * TESSERACT_MASS * TESSERACT_EDGE_LENGTH ** 2;

export class RigidTesseract implements PhysicsDriver {
  public readonly kind = 'rigid' as const;
  public readonly body: RigidBody4;
  private readonly world: PhysicsWorld4;
  private readonly localPositions: Float64Array;
  private readonly transformedPositions = new Float64Array(64);
  private previousPosition: VecN;
  private currentPosition: VecN;
  private previousRotation: Rotor4;
  private currentRotation: Rotor4;
  private readonly interpolatedPose: Pose4;
  private stepCount = 0;
  private kickRemaining = 0;
  private readonly kickCoefficients = new Float64Array(6);
  private kickAngularImpulse = 0;

  public constructor() {
    const inertia = FRAME_INERTIA;
    const omega = new BivectorN(4, DEFAULT_ANGULAR_VELOCITY);
    this.body = new RigidBody4({
      mass: TESSERACT_MASS,
      inertiaDiagonal: [inertia, inertia, inertia, inertia, inertia, inertia],
      position: new VecN([0, 0, 0, 0]),
      rotation: Rotor4.identity(),
      linearVelocity: new VecN([0, 0, 0, 0]),
      angularMomentumWorld: omega.clone().scale(inertia),
      gravityScale: 0,
    });
    this.world = new PhysicsWorld4({ gravity: [0, 0, 0, 0] });
    this.world.addBody(this.body);
    this.localPositions = createTesseract().positions.slice();
    this.previousPosition = this.body.position.clone();
    this.currentPosition = this.body.position.clone();
    this.previousRotation = this.body.rotation.clone();
    this.currentRotation = this.body.rotation.clone();
    this.interpolatedPose = {
      position: this.body.position.clone(),
      rotation: this.body.rotation.clone(),
    };
  }

  public step(dt: number): void {
    if (this.kickRemaining > 0 && dt > 0) {
      const activeTime = Math.min(dt, this.kickRemaining);
      const torque = new BivectorN(4, this.kickCoefficients).scale(activeTime / dt);
      this.body.applyTorque(torque);
      let torqueSquared = 0;
      for (const value of this.kickCoefficients) torqueSquared += value * value;
      this.kickAngularImpulse += Math.sqrt(torqueSquared) * activeTime;
      this.kickRemaining = Math.max(0, this.kickRemaining - dt);
    }
    this.world.step(dt, 1);
    this.previousPosition.copy(this.currentPosition);
    this.currentPosition.copy(this.body.position);
    this.previousRotation = this.currentRotation;
    this.currentRotation = this.body.rotation.clone();
    this.stepCount += 1;
  }

  public poseAt(alpha: number): Pose4 {
    const t = Math.min(1, Math.max(0, alpha));
    for (let axis = 0; axis < 4; axis += 1) {
      this.interpolatedPose.position.data[axis] = (this.previousPosition.data[axis] ?? 0)
        * (1 - t) + (this.currentPosition.data[axis] ?? 0) * t;
    }
    this.interpolatedPose.rotation = Rotor4.slerp(this.previousRotation, this.currentRotation, t);
    return this.interpolatedPose;
  }

  public positions4(): Float64Array {
    const { position, rotation } = this.interpolatedPose;
    rotation.applyToPositions(this.localPositions, this.transformedPositions, 16);
    for (let vertex = 0; vertex < 16; vertex += 1) {
      for (let axis = 0; axis < 4; axis += 1) {
        this.transformedPositions[vertex * 4 + axis] = (this.transformedPositions[vertex * 4 + axis] ?? 0)
          + (position.data[axis] ?? 0);
      }
    }
    return this.transformedPositions;
  }

  public setAngularVelocityWorld(coefficients: ArrayLike<number>): void {
    this.body.setAngularVelocityWorld(new BivectorN(4, coefficients));
  }

  public angularVelocityWorld(): BivectorN {
    return this.body.angularVelocityWorld();
  }

  /** Applies a sustained world-frame torque, never a direct orientation edit. */
  public kick(plane: PlaneName, torque: number, duration = 0.1): void {
    const [i, j] = PLANE_AXES[plane];
    this.kickCoefficients.fill(0);
    this.kickCoefficients[BivectorN.planeIndex(4, i, j)] = torque;
    this.beginKick(duration);
  }

  public kickBivector(coefficients: ArrayLike<number>, duration = 0.1): void {
    if (coefficients.length !== 6) throw new RangeError('Expected six torque components');
    this.kickCoefficients.fill(0);
    for (let index = 0; index < 6; index += 1) {
      const value = coefficients[index] ?? 0;
      if (!Number.isFinite(value)) throw new RangeError('Torque must be finite');
      this.kickCoefficients[index] = value;
    }
    this.beginKick(duration);
  }

  private beginKick(duration: number): void {
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new RangeError('Kick requires positive duration');
    }
    this.kickRemaining = duration;
    this.kickAngularImpulse = 0;
  }

  /** Explicit paused-state teleport; interpolation and angular momentum are reset. */
  public setPose(rotation: Rotor4): void {
    this.body.rotation = rotation.clone();
    this.body.angularMomentumWorld.coeffs.fill(0);
    this.body.linearVelocity.data.fill(0);
    this.kickRemaining = 0;
    this.snap();
  }

  private snap(): void {
    this.previousPosition.copy(this.body.position);
    this.currentPosition.copy(this.body.position);
    this.previousRotation = this.body.rotation.clone();
    this.currentRotation = this.body.rotation.clone();
    this.interpolatedPose.position.copy(this.body.position);
    this.interpolatedPose.rotation = this.body.rotation.clone();
  }

  public diagnostics(): PhysicsDiagnostics {
    return { steps: this.stepCount, maxAbsConstraintValue: 0, maxAbsCompliantResidual: 0 };
  }

  public reset(): void {
    this.body.position.data.fill(0);
    this.body.rotation = Rotor4.identity();
    this.body.linearVelocity.data.fill(0);

    const omega = new BivectorN(4, DEFAULT_ANGULAR_VELOCITY).scale(FRAME_INERTIA);
    this.body.angularMomentumWorld.coeffs.set(omega.coeffs);
    this.body.clearAccumulators();
    this.kickRemaining = 0;
    this.kickAngularImpulse = 0;
    this.stepCount = 0;
    this.snap();
  }

  public dispose(): void {
    this.world.removeBody(this.body);
  }

  public get lastKickAngularImpulse(): number { return this.kickAngularImpulse; }
}