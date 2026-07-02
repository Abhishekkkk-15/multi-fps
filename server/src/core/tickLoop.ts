/**
 * Self-correcting fixed-rate loop. Using a plain `setInterval` accumulates
 * drift because Node doesn't guarantee exact timer firing -- this measures
 * actual elapsed time each step and shortens/lengthens the next delay to
 * compensate, keeping the long-run average at `tickRateHz`.
 */
export function startTickLoop(
  tickRateHz: number,
  onTick: (dt: number, tick: number) => void,
): () => void {
  const intervalMs = 1000 / tickRateHz;
  const dt = intervalMs / 1000;
  let tick = 0;
  let expected = Date.now() + intervalMs;
  let timer: NodeJS.Timeout;

  function step(): void {
    onTick(dt, tick);
    tick += 1;
    const drift = Date.now() - expected;
    expected += intervalMs;
    timer = setTimeout(step, Math.max(0, intervalMs - drift));
  }

  timer = setTimeout(step, intervalMs);
  return () => clearTimeout(timer);
}
