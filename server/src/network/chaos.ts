import type { WebSocket } from 'ws';

export interface ChaosConfig {
  delayMs: number; // fixed base delay added to every send
  jitterMs: number; // additional random delay, uniform in [0, jitterMs)
  lossRate: number; // probability (0..1) a message is dropped entirely
}

const DISABLED: ChaosConfig = { delayMs: 0, jitterMs: 0, lossRate: 0 };

/**
 * Reads simulated network degradation from env vars, off by default (zero
 * behavior/perf change in normal operation). This is the debug flag
 * docs/MILESTONES.md's M9 entry calls for as the alternative to browser
 * devtools throttling -- useful here since there's no browser available to
 * throttle in this environment, and it also lets prediction/interpolation
 * be exercised against real, reproducible bad-network conditions in tests.
 */
export function loadChaosConfig(env: NodeJS.ProcessEnv = process.env): ChaosConfig {
  const delayMs = Number(env.SIM_LATENCY_MS ?? 0);
  const jitterMs = Number(env.SIM_JITTER_MS ?? 0);
  const lossRate = Number(env.SIM_LOSS_RATE ?? 0);
  if (delayMs === 0 && jitterMs === 0 && lossRate === 0) return DISABLED;
  return { delayMs, jitterMs, lossRate };
}

interface DelayedMessage {
  data: string;
  deliverAt: number;
}

const queues = new WeakMap<WebSocket, DelayedMessage[]>();
const activeTimers = new WeakMap<WebSocket, NodeJS.Timeout>();

function scheduleNext(socket: WebSocket, queue: DelayedMessage[]): void {
  if (queue.length === 0) {
    activeTimers.delete(socket);
    return;
  }

  const nextMessage = queue[0];
  if (!nextMessage) return;

  const now = Date.now();
  const waitMs = nextMessage.deliverAt - now;

  if (waitMs <= 0) {
    // Deliver all messages that are ready
    const currentTime = Date.now();
    while (queue.length > 0 && (queue[0]?.deliverAt ?? Infinity) <= currentTime) {
      const msg = queue.shift();
      if (msg && socket.readyState === socket.OPEN) {
        socket.send(msg.data);
      }
    }
    scheduleNext(socket, queue);
  } else {
    const timer = setTimeout(() => {
      const currentTime = Date.now();
      while (queue.length > 0 && (queue[0]?.deliverAt ?? Infinity) <= currentTime) {
        const msg = queue.shift();
        if (msg && socket.readyState === socket.OPEN) {
          socket.send(msg.data);
        }
      }
      scheduleNext(socket, queue);
    }, waitMs);
    activeTimers.set(socket, timer);
  }
}

/**
 * Sends `data` on `socket`, respecting `config`'s simulated delay/jitter,
 * and loss too if `applyLoss` (default true). Applies to server->client
 * sends only, per the milestone's own scope.
 *
 * `applyLoss` should be false for one-shot lifecycle messages (welcome,
 * playerJoined, playerLeft, disconnected) -- those have no natural
 * recovery if silently dropped (e.g. a lost `welcome` means the client
 * never learns its own player ID), and real packet loss over TCP doesn't
 * actually make application data vanish anyway; it shows up as
 * retransmission delay, which `delayMs`/`jitterMs` already model. Loss is
 * only realistic to simulate for redundant, self-healing messages like
 * snapshots, where the next one arriving supersedes whatever was missed.
 */
export function chaosSend(socket: WebSocket, data: string, config: ChaosConfig, applyLoss = true): void {
  if (config === DISABLED) {
    if (socket.readyState === socket.OPEN) socket.send(data);
    return;
  }

  if (applyLoss && config.lossRate > 0 && Math.random() < config.lossRate) return; // dropped

  const now = Date.now();
  const delay = config.delayMs + (config.jitterMs > 0 ? Math.random() * config.jitterMs : 0);

  let queue = queues.get(socket);
  if (!queue) {
    queue = [];
    queues.set(socket, queue);
    socket.on('close', () => {
      const timer = activeTimers.get(socket);
      if (timer) {
        clearTimeout(timer);
        activeTimers.delete(socket);
      }
      queues.delete(socket);
    });
  }

  const lastMessage = queue.at(-1);
  const minDeliverAt = lastMessage ? lastMessage.deliverAt : 0;
  const deliverAt = Math.max(now + delay, minDeliverAt);

  queue.push({ data, deliverAt });

  if (!activeTimers.has(socket)) {
    scheduleNext(socket, queue);
  }
}

