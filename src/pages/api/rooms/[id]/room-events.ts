import type { APIContext } from 'astro';
import { GET as getRoom } from '../[id]';
import { subscribeToRoom } from '../../../../utils/gameEvents';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  const initial = await getRoom(context);
  if (!initial.ok) return initial;
  const data = await initial.json();
  if (!data.current) return Response.json({ error: 'Participant access required' }, { status: 403 });

  const roomId = context.params.id ?? '';
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let loading = false;
      let pending = false;
      let unsubscribe = () => {};
      const cleanup = (close = true) => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        context.request.signal.removeEventListener('abort', onAbort);
        if (close) controller.close();
      };
      const onAbort = () => cleanup();
      stop = () => cleanup(false);
      const send = (event: string) => {
        if (!closed) controller.enqueue(encoder.encode(`event: ${event}\ndata: {}\n\n`));
      };
      const refresh = async () => {
        if (closed) return;
        if (loading) { pending = true; return; }
        loading = true;
        try {
          const response = await getRoom(context);
          if (response.status === 404) {
            send('deleted');
            cleanup();
          } else if (!response.ok) {
            send('unavailable');
            cleanup();
          } else if (!(await response.json()).current) {
            send('removed');
            cleanup();
          } else {
            send('room');
          }
        } catch (error) {
          console.error('Error streaming room:', error);
          send('unavailable');
          cleanup();
        } finally {
          loading = false;
          if (pending && !closed) { pending = false; void refresh(); }
        }
      };
      const heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(': heartbeat\n\n'));
      }, 15000);
      unsubscribe = subscribeToRoom(roomId, () => void refresh());
      if (context.request.signal.aborted) { cleanup(); return; }
      context.request.signal.addEventListener('abort', onAbort, { once: true });
      controller.enqueue(encoder.encode('retry: 1000\n\n'));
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
