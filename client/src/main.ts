import { APP_NAME } from '@multi-fps/shared';
import { Game } from './core/Game';
import { connectToServer } from './network/connection';

console.log(`[${APP_NAME}] client starting`);

const container = document.getElementById('app');
if (!container) {
  throw new Error('#app container not found');
}

new Game(container);
connectToServer('ws://localhost:3001');
