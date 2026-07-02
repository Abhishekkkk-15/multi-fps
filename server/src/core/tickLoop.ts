const OVERRUN_WARN_THROTTLE_MS = 1000; // avoid log spam under sustained overload

/**
 * Self-correcting fixed-rate loop. Using a plain `setInterval` accumulates
 * drift because Node doesn't guarantee exact timer firing -- this measures
 * actual elapsed time each step and shortens/lengthens the next delay to
 * compensate, keeping the long-run average at `tickRateHz`.
 *
 * Also measures how long `onTick` itself takes and warns (rate-limited)
 * if it exceeds the tick budget -- ongoing overload detection, useful well
 * beyond the 8-player load testing this was added for (M9).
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
  let lastOverrunWarnAt = 0;

  function step(): void {
    const start = Date.now();
    onTick(dt, tick);
    tick += 1;

    const duration = Date.now() - start;
    if (duration > intervalMs && start - lastOverrunWarnAt > OVERRUN_WARN_THROTTLE_MS) {
      lastOverrunWarnAt = start;
      console.warn(`[tick] overrun: took ${duration}ms, budget is ${intervalMs.toFixed(1)}ms`);
    }

    const drift = Date.now() - expected;
    expected += intervalMs;
    timer = setTimeout(step, Math.max(0, intervalMs - drift));
  }

  timer = setTimeout(step, intervalMs);
  return () => clearTimeout(timer);
}
