import { APP_NAME } from '@multi-fps/shared';
import { Game } from './core/Game';

// M1 is client-only, no networking (see docs/MILESTONES.md). The WS
// connection proven out in M0 (network/connection.ts) gets wired back in
// during M3.
console.log(`[${APP_NAME}] client starting`);

const container = document.getElementById('app');
if (!container) {
  throw new Error('#app container not found');
}

new Game(container);
