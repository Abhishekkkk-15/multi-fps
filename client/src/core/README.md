# client/src/core

Engine bootstrap: Three.js renderer/scene/camera setup, the client-side fixed-timestep
game loop (requestAnimationFrame render loop + accumulator-driven simulation step),
and the top-level `Game` class that wires together scene, input, network, and UI modules.
