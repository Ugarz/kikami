import type { APIContext } from 'astro';
import { GET as getGame } from './game';
import { subscribeToGame } from '../../../../utils/gameEvents';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  const initial = await getGame(context);
  if (!initial.ok) return initial;
  const first: unknown = await initial.json();
  const roomId = context.params.id ?? '';
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let loading = false;
      let pending = false;
      let previous = '';
      let unsubscribe = () => {};
      let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
      const cleanup = (close = true) => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        clearTimeout(deadlineTimer);
        unsubscribe();
        context.request.signal.removeEventListener('abort', onAbort);
        if (close) controller.close();
      };
      const onAbort = () => cleanup();
      stop = () => cleanup(false);
      const send = (data: unknown) => {
        if (closed) return;
        clearTimeout(deadlineTimer);
        if (typeof data === 'object' && data !== null && 'phase' in data
          && data.phase === 'answering' && 'remainingMs' in data
          && typeof data.remainingMs === 'number') {
          deadlineTimer = setTimeout(() => void refresh(), Math.max(0, data.remainingMs) + 50);
        }
        const comparison = typeof data === 'object' && data !== null
          ? JSON.stringify({ ...data, remainingMs: undefined }) : JSON.stringify(data);
        if (comparison === previous) return;
        previous = comparison;
        controller.enqueue(encoder.encode(`event: game\ndata: ${JSON.stringify(data)}\n\n`));
      };
      const refresh = async () => {
        if (closed) return;
        if (loading) { pending = true; return; }
        loading = true;
        try {
          const response = await getGame(context);
          if (!response.ok) {
            if (!closed) controller.enqueue(encoder.encode('event: unavailable\ndata: {}\n\n'));
            cleanup();
            return;
          }
          send(await response.json());
        } catch (error) {
          console.error('Error streaming game:', error);
          if (!closed) controller.enqueue(encoder.encode('event: unavailable\ndata: {}\n\n'));
          cleanup();
        } finally {
          loading = false;
          if (pending && !closed) { pending = false; void refresh(); }
        }
      };
      const heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(': heartbeat\n\n'));
      }, 15000);
      unsubscribe = subscribeToGame(roomId, () => void refresh());
      if (context.request.signal.aborted) { cleanup(); return; }
      context.request.signal.addEventListener('abort', onAbort, { once: true });
      controller.enqueue(encoder.encode('retry: 1000\n\n'));
      send(first);
      void refresh();
    },
    cancel() { stop(); },
  });
  return new Response(stream, { headers: {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  } });
}
