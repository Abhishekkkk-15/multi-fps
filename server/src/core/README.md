# server/src/core

The authoritative fixed-tick game loop (20-30 Hz), world/match state container,
and the per-tick pipeline: consume queued inputs -> simulate -> resolve combat ->
build and broadcast snapshots.
