/**
 * M0 placeholder: opens a raw WebSocket and logs lifecycle events so we can
 * prove client <-> server transport works end to end. No typed protocol yet
 * (that's Milestone 3) — the server currently just echoes whatever it gets.
 */
export function connectToServer(url: string): WebSocket {
  const socket = new WebSocket(url);

  socket.addEventListener('open', () => {
    console.log(`[ws] connected to ${url}`);
    socket.send('hello from client');
  });

  socket.addEventListener('message', (event) => {
    console.log('[ws] message from server:', event.data);
  });

  socket.addEventListener('close', () => {
    console.log('[ws] connection closed');
  });

  socket.addEventListener('error', (event) => {
    console.error('[ws] connection error', event);
  });

  return socket;
}
