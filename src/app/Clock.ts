export class Clock {
  private lastMilliseconds: number | undefined;

  public tick(nowMilliseconds: number): number {
    if (this.lastMilliseconds === undefined) {
      this.lastMilliseconds = nowMilliseconds;
      return 0;
    }
    const elapsed = (nowMilliseconds - this.lastMilliseconds) / 1000;
    this.lastMilliseconds = nowMilliseconds;
    return Math.max(0, elapsed);
  }

  public reset(): void { this.lastMilliseconds = undefined; }
}