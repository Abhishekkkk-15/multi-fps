# client/src/input

Keyboard (WASD, space, shift, R), mouse look (pointer lock + delta capture), and
mouse click (fire) handling. Converts raw DOM events into per-tick `InputCommand`
objects (shared type) that drive both local prediction and the packet sent to the server.
