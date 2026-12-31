// A slow device gets an easier picture instead of a jerky one. Both worlds ask this after every frame.
const SLOW = 0.036, // seconds a frame: below 28 a second
  FRAMES = 50;
/** Says when to step down: once half the output px, once larger art px. `soft` is the step reached; it stays for this visit. */
export function pace() {
  const keep = (v?: number) => {
    try {
      if (v) sessionStorage.setItem("devsphere-soft", String(v));
      return +(sessionStorage.getItem("devsphere-soft") ?? 0);
    } catch {
      return 0; // storage is blocked: found out again on the next page
    }
  };
  let n = -FRAMES, // the first second is loading, and does not count
    sum = 0;
  const P = {
    soft: keep(),
    /** `dt` in seconds. True when the picture must be made smaller now. */
    slow(dt: number): boolean {
      if (P.soft > 1 || dt > 0.4) return false; // the tab was away
      if (n++ < 0) return false;
      sum += dt;
      if (n < FRAMES) return false;
      const late = sum / n > SLOW;
      sum = 0;
      n = late ? -20 : 0;
      if (late) keep(++P.soft);
      return late;
    },
  };
  return P;
}
