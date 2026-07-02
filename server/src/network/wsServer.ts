import { WebSocketServer, type WebSocket } from 'ws';

export function createWsServer(port: number): WebSocketServer {
  const wss = new WebSocketServer({ port });

  wss.on('connection', (socket: WebSocket, request) => {
    const address = request.socket.remoteAddress ?? 'unknown';
    console.log(`[ws] client connected from ${address} (${wss.clients.size} total)`);

    socket.on('message', (data) => {
      // M0: raw echo only, to prove round-trip transport works end to end.
      // Milestone 3 replaces this with typed protocol message dispatch.
      socket.send(data.toString());
    });

    socket.on('close', () => {
      console.log(`[ws] client disconnected (${wss.clients.size} remaining)`);
    });

    socket.on('error', (err) => {
      console.error('[ws] socket error', err);
    });
  });

  wss.on('listening', () => {
    console.log(`[ws] listening on ws://localhost:${port}`);
  });

  return wss;
}
