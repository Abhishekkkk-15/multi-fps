# Multi-FPS — Milestone Plan

Each milestone is independently runnable/demoable and builds strictly on the
previous one. We implement one at a time, after review of each.

## M0 — Tooling & Scaffolding
- npm workspaces root `package.json` wiring `client`, `server`, `shared`.
- `shared`: TS config compiling to a form both `client` (Vite) and `server`
  (ts-node/tsc) can consume.
- `client`: Vite + TypeScript + Three.js, empty scene that renders a rotating
  cube (proves the toolchain, nothing gameplay-related yet).
- `server`: Node + TypeScript, minimal `ws` echo server.
- Lint/format config (eslint + prettier), root scripts (`dev`, `build`).
- **Demo criteria**: `npm run dev` starts client + server; browser shows a 3D
  scene; server logs a WS connection when the client connects.

## M1 — Static Arena + First-Person Camera + Movement (client-only, no networking)
- Basic arena map: floor, walls, a few obstacles (box geometry + materials),
  built in `client/src/scene`, defined via a simple `MapDefinition` in `shared`.
- Pointer-lock mouse look (yaw/pitch clamped).
- WASD movement (client-only physics for now, using the `shared/src/math`
  movement function so it's reusable later).
- Simple gravity + ground collision (flat plane) so the loop shape exists.
- **Demo criteria**: single browser tab, walk around a boxy arena in first person with mouse look.

## M2 — Jumping, Sprinting, Collision Polish
- Jump (space), sprint (shift) modifying the shared movement function's
  speed/vertical-velocity parameters.
- Collision against arena walls/obstacles (not just the floor) — capsule or
  AABB vs. static geometry.
- **Demo criteria**: can't walk through walls, jump has proper arc, sprint
  visibly increases speed (and maybe FOV kick).

## M3 — Networking Foundation
- `shared/src/protocol`: message types, `InputCommand`, `WorldSnapshot`, constants (finalize §5/§8 of ARCHITECTURE.md).
- `server`: WS connection handling, room capped at 8, fixed-tick loop (§6.2) that just moves players server-side from received inputs (server becomes authoritative for position — client not yet reconciling, so expect visible latency at this stage).
- `client`: WS client, sends `InputCommand`s, renders raw (un-interpolated, un-predicted) snapshot data for all players including itself.
- **Demo criteria**: two browser tabs connected to one server, both can see each other move (with visible network latency — expected and will be fixed in M4/M5).

## M4 — Client-Side Prediction + Reconciliation
- Client predicts local player movement instantly on input (§7.1).
- Client buffers unacknowledged inputs and reconciles against
  `lastProcessedInputSeq` from snapshots (§7.2).
- **Demo criteria**: local player movement feels instant/lag-free even with
  simulated latency (test via browser devtools network throttling or an
  artificial server-side delay flag); no visible rubber-banding under normal conditions.

## M5 — Snapshot Interpolation (remote players)
- Client buffers incoming snapshots and renders remote players interpolated
  at a small fixed delay behind "now" (§7.3), instead of snapping to latest state.
- **Demo criteria**: remote players move smoothly even when server tick rate
  (30Hz) is well below render rate (60+Hz), and under simulated jitter/loss.

## M6 — Rifle Weapon
- Client: view-model weapon mesh, fire input, muzzle flash / tracer cosmetic
  effects, ammo count (cosmetic — no reload complexity yet, or simple reload
  timer, TBD at implementation time).
- Server: authoritative hitscan raycast on `fire` input against player
  hitboxes + map geometry (§6.4), damage application, `HitEvent` emitted in
  snapshot `events`.
- **Demo criteria**: shooting another player in one tab reduces their health,
  visible to both tabs; shots blocked by walls/obstacles don't register.

## M7 — Health System + Respawn
- Health tracked server-side (0-100), death at 0.
- Death: player becomes non-simulated/spectating briefly, `DeathEvent` emitted.
- Respawn: after a timer, server resets health and picks a spawn point
  (simple fixed spawn points around the arena, avoiding immediate re-death
  where reasonably possible), `RespawnEvent` emitted.
- Client: death screen, respawn countdown, damage-taken screen flash.
- **Demo criteria**: dying stops control, respawn returns you to a spawn
  point with full health after the timer.

## M8 — Scoreboard & HUD Polish
- Score increments on the shooter for each kill (server-authoritative).
- Scoreboard UI (Tab-to-show or always-visible panel): name, kills, ping (if tracked).
- HUD: health bar, ammo, crosshair, hit marker, kill feed.
- **Demo criteria**: kills visibly increment the correct player's score across all connected tabs in real time.

## M9 — 8-Player Hardening & Edge Cases
- Test with 8 concurrent connections (scripted bots or 8 real tabs);
  profile server tick time and snapshot payload size.
- Handle disconnects mid-match cleanly (no orphaned state, no crash on
  broadcasting to a closed socket).
- Handle simulated packet loss/latency/jitter (Chrome devtools network
  throttling, or a debug flag that randomly delays/drops server sends) and
  confirm prediction/interpolation still hold up.
- Fix whatever falls out of the above.
- **Demo criteria**: 8 concurrent players, stable, no crashes, no runaway state.

## M10 — Polish Pass
- Basic SFX (fire, hit, footsteps, death) if in scope.
- Visual polish (lighting, materials, simple particle/hit effects).
- Deployment notes (how to run server for a LAN/small public playtest).
- **Demo criteria**: playable end-to-end with a group of friends.

---

Each milestone will be implemented, then handed back for review/testing
before moving to the next. Scope within a milestone may be trimmed further
at implementation time if something proves bigger than expected — that will
be called out explicitly rather than silently expanding scope.
