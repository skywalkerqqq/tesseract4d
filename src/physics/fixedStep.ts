import { FIXED_DT, MAX_STEPS } from '../app/Config';

export interface FixedStepResult {
  readonly steps: number;
  readonly alpha: number;
  readonly droppedTime: number;
}

/** Accumulator with bounded catch-up; simulation dt never follows render frames. */
export class FixedStepClock {
  private accumulator = 0;
  private totalSteps = 0;

  public advance(
    elapsedSeconds: number,
    step: (dt: number) => void,
    fixedDt = FIXED_DT,
    maxSteps = MAX_STEPS,
  ): FixedStepResult {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new RangeError('elapsedSeconds must be finite and non-negative');
    }
    const elapsed = Math.min(elapsedSeconds, 0.1);
    this.accumulator += elapsed;
    let steps = 0;
    while (this.accumulator >= fixedDt && steps < maxSteps) {
      step(fixedDt);
      this.accumulator -= fixedDt;
      steps += 1;
    }
    let droppedTime = 0;
    if (steps === maxSteps && this.accumulator >= fixedDt) {
      droppedTime = this.accumulator - (this.accumulator % fixedDt);
      this.accumulator %= fixedDt;
    }
    this.totalSteps += steps;
    return { steps, alpha: this.accumulator / fixedDt, droppedTime };
  }

  /** Exact deterministic path used by tests; no wall clock involvement. */
  public stepN(count: number, step: (dt: number) => void, fixedDt = FIXED_DT): void {
    if (!Number.isInteger(count) || count < 0) throw new RangeError('count must be a non-negative integer');
    for (let index = 0; index < count; index += 1) {
      step(fixedDt);
      this.totalSteps += 1;
    }
  }

  public get accumulatedSeconds(): number { return this.accumulator; }
  public get steps(): number { return this.totalSteps; }

  public reset(): void {
    this.accumulator = 0;
    this.totalSteps = 0;
  }
}