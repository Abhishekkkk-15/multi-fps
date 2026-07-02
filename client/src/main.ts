import { APP_NAME } from '@multi-fps/shared';
import { Game } from './core/Game';

console.log(`[${APP_NAME}] client starting`);

const container = document.getElementById('app');
if (!container) {
  throw new Error('#app container not found');
}

const SERVER_URL = 'ws://localhost:3001';
new Game(container, SERVER_URL);
