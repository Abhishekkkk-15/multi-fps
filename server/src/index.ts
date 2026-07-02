import { APP_NAME } from '@multi-fps/shared';
import { createRoom } from './network/room.js';

const PORT = Number(process.env.PORT ?? 3001);

console.log(`[${APP_NAME}] server starting`);
createRoom(PORT);
