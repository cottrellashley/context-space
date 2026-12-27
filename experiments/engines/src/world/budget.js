// Keeps the picture within what this computer can draw. Only one thing gives way: how fine the picture is. Nothing in the world is
// left out, and nothing waits.
const STEP = 0.84, LEAST = 0.55;
export class Budget {
  constructor(U, { most = 2, start = 1.25 } = {}) { this.U = U; this.most = most; this.now = Math.min(start, most); this.chip = 8; this.pace = 16.7; this.calm = 0; this.rough = 0; this.failed = 0; this.k = 0; this.fixed = false; }
  /** Called once for each picture, right after it was given to the chip. Says whether the picture has to be made finer or coarser. */
  step(ms) {
    if (this.k++ % 6 === 0) { const t = performance.now(); this.U.light.renderer.backend.device.queue.onSubmittedWorkDone().then(() => { this.chip += (Math.min(200, performance.now() - t) - this.chip) * 0.25; }); }
    this.pace += (Math.min(200, ms) - this.pace) * 0.06; if (this.fixed) return false;
    const heavy = this.chip > 14.5 && this.pace > 18.5, light = this.chip < 7.5 && this.pace < 18.2; this.rough = heavy ? this.rough + ms : 0; this.calm = light ? this.calm + ms : 0;
    if (this.rough > 450 && this.now > LEAST) { this.failed = this.now; this.when = performance.now(); return this.to(this.now * (this.pace > 32 ? STEP * STEP : STEP)); }
    if (this.calm > 3500 && this.now < this.most && (this.now / STEP < this.failed * 0.99 || performance.now() - (this.when ?? -1e9) > 60000)) return this.to(this.now / STEP);
    return false;
  }
  to(v) { this.now = Math.min(this.most, Math.max(LEAST, v)); this.rough = this.calm = 0; this.chip = 9; this.pace = 16.7; return true; }
}
