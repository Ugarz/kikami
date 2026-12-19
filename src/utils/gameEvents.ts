const listeners = new Map<string, Set<() => void>>();

export function subscribeToGame(roomId: string, listener: () => void): () => void {
  const roomListeners = listeners.get(roomId) ?? new Set();
  roomListeners.add(listener);
  listeners.set(roomId, roomListeners);
  return () => {
    roomListeners.delete(listener);
    if (!roomListeners.size) listeners.delete(roomId);
  };
}

export function notifyGame(roomId: string): void {
  for (const listener of listeners.get(roomId) ?? []) listener();
}

const roomListeners = new Map<string, Set<() => void>>();

export function subscribeToRoom(roomId: string, listener: () => void): () => void {
  const subscribers = roomListeners.get(roomId) ?? new Set();
  subscribers.add(listener);
  roomListeners.set(roomId, subscribers);
  return () => {
    subscribers.delete(listener);
    if (!subscribers.size) roomListeners.delete(roomId);
  };
}

export function notifyRoom(roomId: string): void {
  for (const listener of roomListeners.get(roomId) ?? []) listener();
}
