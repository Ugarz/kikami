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
