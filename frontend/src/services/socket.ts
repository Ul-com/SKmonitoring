import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function connectSocket(accessToken: string): Socket {
  socket?.disconnect();
  socket = io(import.meta.env.VITE_WS_URL ?? 'http://localhost:3000', {
    auth: { token: accessToken },
    transports: ['websocket'],
  });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
