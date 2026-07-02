import { APP_NAME } from '@multi-fps/shared';
import { createWsServer } from './network/wsServer.js';

const PORT = Number(process.env.PORT ?? 3001);

console.log(`[${APP_NAME}] server starting`);
createWsServer(PORT);
