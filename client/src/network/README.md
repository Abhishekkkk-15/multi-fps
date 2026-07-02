# client/src/network

WebSocket client, message encode/decode (shared protocol), client-side prediction
(local player moves instantly, replayed against server reconciliation), and snapshot
interpolation buffer for rendering remote players slightly in the past between two
known-good server snapshots.
