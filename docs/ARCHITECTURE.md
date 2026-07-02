# Multi-FPS — Architecture Document

Browser-based multiplayer FPS. Three.js + TypeScript client, Node.js + `ws`
server, server-authoritative simulation, client-side prediction with
reconciliation, snapshot interpolation for remote entities. Target: 8
concurrent players, 20-30 Hz server tick.

## 1. Goals & Non-Goals

**Goals**
- Responsive local movement (no input lag) despite network latency.
- Server is the single source of truth — clients cannot cheat position, health, or hits.
- Smooth rendering of remote players despite discrete, lossy, jittery network updates.
- Small enough scope to actually ship as a prototype: 1 arena, 1 weapon, 8 players, FFA scoreboard.

**Non-goals (explicitly out of scope for the prototype)**
- Multiple weapons/pickups, multiple maps, teams, voice chat.
- Lag compensation / hit-registration rewind (favor-the-shooter). Rifle hits are
  resolved against the server's *current* tick state, not a rewound history. This is
  a known simplification — documented in §6.4 — and can be added later without a
  protocol rewrite.
- Anti-cheat beyond "server owns truth." No obfuscation, no VM detection.
- Persistence (accounts, stats across sessions). Everything is in-memory per match.

## 2. Tech Stack & Rationale

| Layer | Choice | Why |
|---|---|---|
| Rendering | Three.js | Mature WebGL abstraction, first-person camera + raycasting built in |
| Language | TypeScript (client, server, shared) | One language, one set of shared types/interfaces for the wire protocol — no schema drift |
| Server runtime | Node.js | Same language as client; `ws` is a lean, well-understood WebSocket library; no need for a heavier engine (Colyseus etc.) at this scope |
| Transport | WebSockets (`ws`) | Ordered, reliable, works everywhere without extra infra. WebRTC/UDP would reduce latency and enable unreliable-unordered snapshots, but adds real complexity (signaling, NAT traversal) that isn't justified for an 8-player prototype. Documented as a future upgrade path (§9). |
| Build | Vite | Fast dev server + HMR for the client; trivial TS + workspace setup |
| Monorepo layout | npm workspaces (`client/`, `server/`, `shared/`) | `shared/` compiles into both without publishing a package |

## 3. High-Level Architecture

```
┌─────────────────────────────┐        WebSocket        ┌──────────────────────────────┐
│            CLIENT           │   (JSON messages, see    │            SERVER            │
│                              │    §5 Protocol)          │                               │
│  Input ──> Predict locally  │ ───── InputCommand ─────>│  Input queue (per player)    │
│  Render (rAF) <── Reconcile │                           │  Fixed tick loop 20-30Hz     │
│  Remote players <── Interp  │ <──── WorldSnapshot ──────│  Movement + collision        │
│                              │                           │  Hitscan + damage             │
│  Three.js scene / camera    │                           │  Respawn / score              │
└─────────────────────────────┘                           └──────────────────────────────┘
```

- **Client** renders every frame via `requestAnimationFrame`; simulates its own
  player immediately on input (prediction); renders other players by
  interpolating between buffered server snapshots (never extrapolating blindly).
- **Server** is the only place gameplay rules execute. It runs a fixed-rate
  loop independent of any client's frame rate or network speed, consumes
  queued inputs, simulates the world, and broadcasts the result.
- **Shared** package holds the protocol types and the movement/physics math
  used by *both* the client predictor and the server simulator, so they agree
  on what "moving forward for 50ms" means.

## 4. Project Structure

```
multi-fps/
├── client/
│   ├── public/
│   └── src/
│       ├── core/       # Game bootstrap, render loop, Game class
│       ├── scene/      # Three.js scene: map, avatars, weapon view-model, fx
│       ├── input/      # Keyboard/mouse -> InputCommand
│       ├── network/    # WS client, prediction, reconciliation, interpolation
│       └── ui/         # HUD, scoreboard, menus (DOM overlay)
├── server/
│   └── src/
│       ├── core/       # Tick loop, match/world state
│       ├── network/    # WS server, message dispatch, room of <=8 players
│       └── game/       # Movement sim, hitscan, health/respawn, scoring
├── shared/
│   └── src/
│       ├── protocol/   # Message types, InputCommand, WorldSnapshot, constants
│       ├── math/       # Vector math, movement/collision resolution (deterministic)
│       └── types/      # PlayerState, WeaponConfig, MapDefinition
└── docs/
    ├── ARCHITECTURE.md  # this file
    └── MILESTONES.md
```

Each side (`client`, `server`) depends on `shared`; `shared` depends on
nothing. This is enforced by the workspace `package.json`s (added in
Milestone 1) — `shared` never imports Three.js or `ws`.

## 5. Networking Protocol

### 5.1 Transport & framing
- Single WebSocket connection per player, JSON text frames for the
  prototype. (Binary/bit-packed framing is a documented future optimization,
  §9 — JSON keeps Milestones 3-5 debuggable and fast to build.)
- Every message is `{ t: MessageType, ...payload }` — a discriminated union
  defined once in `shared/src/protocol`, so client and server decode with the
  same TypeScript type and can't drift.

### 5.2 Message types

**Client → Server**
| Type | Payload | Frequency |
|---|---|---|
| `Join` | `{ name }` | once, on connect |
| `Input` | `{ seq, tick, moveX, moveZ, yaw, pitch, jump, sprint, fire }` | every client render frame (see §6.1) |

**Server → Client**
| Type | Payload | Frequency |
|---|---|---|
| `Welcome` | `{ playerId, tickRate, mapId, players[] }` | once, on join accept |
| `Snapshot` | `{ tick, lastProcessedInputSeq (per-recipient), players: [{id, pos, yaw, pitch, health, score, ...}], events: [HitEvent, DeathEvent, ...] }` | every server tick (20-30Hz) |
| `PlayerJoined` / `PlayerLeft` | `{ playerId, name }` | on roster change |
| `Disconnected` | `{ reason }` | on kick/error |

### 5.3 Input messages
- Each `InputCommand` carries a client-generated monotonically increasing
  `seq` number and the *intent* for that frame (movement axes, look angles,
  jump/sprint/fire booleans) — never a raw position. The server never trusts
  a position from the client.
- Client sends inputs as fast as it renders (or throttled to server tick
  rate — decided in Milestone 3); server buffers them per-connection and
  consumes exactly the inputs needed each tick, in order. Out-of-order or
  duplicate `seq`s are dropped.

### 5.4 Snapshots
- Each `Snapshot` contains the full authoritative state of all players
  (position, orientation, health, score) at that server tick, plus a small
  `events` list for discrete things that shouldn't be inferred from state
  diffing (a hit landing, a death, a respawn) — these drive one-shot client
  effects (hit markers, damage flash) that must fire exactly once.
- `lastProcessedInputSeq` is echoed back **per recipient** so each client
  knows which of its own predicted inputs have been confirmed by the server
  (see reconciliation, §6.2).
- Full-state snapshots (not deltas) are used for the prototype — at 8
  players this is a small payload (~1-2 KB) even as JSON at 30 Hz. Delta
  compression is a §9 future optimization if bandwidth becomes a problem.

### 5.5 Connection lifecycle
1. Client opens WS, sends `Join`.
2. Server assigns `playerId`, spawns the player server-side, replies
   `Welcome` with current roster + map + tick rate, and broadcasts
   `PlayerJoined` to everyone else.
3. Client enters the normal input/snapshot loop.
4. On disconnect (close/error/timeout), server removes the player and
   broadcasts `PlayerLeft`.
5. Room is capped at 8 players; join attempts beyond that are rejected with
   `Disconnected{reason: "full"}`.

## 6. Game Loop Design

### 6.1 Client loop (render-rate, decoupled from simulation rate)
- Driven by `requestAnimationFrame` (variable rate, ~60+ Hz typically).
- Each frame:
  1. Sample input devices → build an `InputCommand` (with incrementing `seq`).
  2. **Predict**: immediately apply that command to the local player's state
     using the *shared* movement function — the player moves with zero
     perceived input latency.
  3. Send the `InputCommand` to the server and push it onto a local
     "pending inputs" buffer (needed for reconciliation, §6.2).
  4. Advance remote-player interpolation (§6.3) and render the Three.js scene.
- The render loop never blocks on the network; it always has *something* to
  draw (predicted local state, interpolated remote state) even under jitter.

### 6.2 Server loop (fixed tick, authoritative)
- A fixed-interval loop (`setInterval`, or a self-correcting `setTimeout`
  chain to avoid drift) at a configurable **20-30 Hz** (default 30).
- Each tick:
  1. For every connected player, dequeue and apply the input(s) received
     since the last tick (using the same shared movement function the
     client used to predict) → this advances authoritative position.
  2. Resolve combat: process any `fire` inputs as an instant hitscan
     raycast against current player hitboxes + map geometry (§6.4).
  3. Apply health/death/respawn rules.
  4. Build a `WorldSnapshot` of the resulting state and broadcast it to all
     players (each with their own `lastProcessedInputSeq`).
- Tick rate is decoupled from render rate on both ends: the server doesn't
  care how fast any client renders, and clients don't need to render at the
  tick rate — they interpolate between whatever snapshots arrive.

### 6.3 Decoupling summary
| | Rate | Driven by |
|---|---|---|
| Client render/predict | ~60+ Hz, variable | `requestAnimationFrame` |
| Client → Server input | matches render, or throttled | input sampling |
| Server simulate/broadcast | fixed 20-30 Hz | server timer |
| Client remote-player rendering | render rate, values interpolated | snapshot buffer |

### 6.4 Hit detection (prototype simplification)
Rifle fire is resolved server-side, at the tick the `fire` input is
processed, as a raycast from the shooter's *current authoritative* eye
position/orientation against other players' current hitboxes. This means a
fast-moving target can, at high latency, dodge a shot that looked like a hit
on the shooter's (slightly stale) screen. True lag compensation (rewinding
other players to the shooter's perceived time) is a well-understood
follow-up and is called out explicitly in §9 rather than built into v1, to
keep the server sim simple and easy to reason about first.

## 7. Synchronization Strategy

This is the core of what makes it feel responsive despite a real network.

### 7.1 Client-side prediction (local player)
- The local player's movement is applied instantly on input, client-side,
  using the exact same movement/physics function that the server uses
  (from `shared/src/math`). This is what removes felt input latency.

### 7.2 Server reconciliation
- The client keeps a buffer of `InputCommand`s it has predicted but that the
  server hasn't yet confirmed.
- Each incoming `Snapshot` includes `lastProcessedInputSeq` — the client:
  1. Discards all buffered inputs with `seq <= lastProcessedInputSeq`.
  2. Sets its local player's state to the server's authoritative state for
     that player from the snapshot.
  3. **Replays** the remaining (not-yet-acknowledged) buffered inputs on top
     of that authoritative state, using the same shared movement function.
- Net effect: if the server's result matches what the client predicted,
  there's no visible correction. If it diverges (packet loss, collision the
  client didn't predict correctly, etc.), the player snaps to corrected
  state and *then* replays only the genuinely-unacknowledged inputs — so the
  correction is minimal and doesn't re-introduce latency.

### 7.3 Snapshot interpolation (remote players)
- The client never renders a remote player at the "latest" received
  snapshot directly — that would be jerky under jitter/loss and would
  require extrapolation guesses when a packet is late.
- Instead, the client buffers incoming snapshots and renders remote players
  at a small fixed delay behind "now" (e.g. ~100ms, roughly 2-3 snapshot
  intervals at 30Hz), interpolating position/orientation between the two
  buffered snapshots that straddle that render time. This trades a small,
  constant, deliberate visual latency for smoothness — the standard
  approach (Source/Quake-style) for remote-entity rendering.

### 7.4 Authority summary
- **Server owns**: position, health, hits/damage, death/respawn, score, who is in the match.
- **Client owns**: nothing authoritative. It only owns *predicted, provisional* local state that is always subject to server correction, and purely cosmetic state (view-model animation, camera shake, muzzle flash timing).

## 8. Core Data Shapes (illustrative — finalized in `shared/src/protocol` and `shared/src/types` during Milestone 3)

```ts
interface InputCommand {
  seq: number;
  moveX: number;   // -1..1 strafe
  moveZ: number;   // -1..1 forward/back
  yaw: number;      // look angle, radians
  pitch: number;
  jump: boolean;
  sprint: boolean;
  fire: boolean;
}

interface PlayerState {
  id: string;
  name: string;
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  velocity: { x: number; y: number; z: number };
  health: number;      // 0-100
  score: number;
  alive: boolean;
}

interface WorldSnapshot {
  tick: number;
  lastProcessedInputSeq: number; // per-recipient
  players: PlayerState[];
  events: GameEvent[];           // HitEvent | DeathEvent | RespawnEvent
}
```

## 9. Explicit Future Upgrade Paths (not built now)
- Binary/bit-packed snapshot encoding instead of JSON, once payload size or parse cost matters.
- Delta-compressed snapshots (only send changed fields) at higher player counts.
- Lag-compensated ("favor the shooter") hit detection via a short server-side history buffer of past player positions.
- WebRTC/unreliable transport for movement, keeping WebSockets for reliable events.
- Interest management / area-of-interest culling beyond 8 players.

## 10. Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Prediction/server divergence causing visible rubber-banding | Shared movement code, small deterministic collision shapes, reconciliation always replays only unacked inputs |
| Clock/tick drift on server (`setInterval` drift) | Self-correcting loop measuring actual elapsed time, not assuming fixed intervals |
| Cheating via forged position | Server never accepts position from client — only intent |
| 8-player broadcast cost | Full-state JSON snapshot at 8 players/30Hz is small (~KB/s); revisit only if profiling shows a problem |
