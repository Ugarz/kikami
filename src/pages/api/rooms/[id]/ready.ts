import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { categories, db, roomParticipants, rooms, trackSubmissions } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';
import { notifyRoom } from '../../../../utils/gameEvents';

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    const ready = body && typeof body === 'object' && 'ready' in body ? body.ready : null;
    if (typeof ready !== 'boolean') return Response.json({ error: 'Invalid request body' }, { status: 400 });
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [me] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
      if (!me) return Response.json({ error: 'Participant access required' }, { status: 403 });
      const [room] = await tx.select({ status: rooms.status }).from(rooms).where(eq(rooms.id, roomId));
      if (room?.status !== 'SUBMISSION') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      if (ready) {
        const roomCategories = await tx.select({ id: categories.id }).from(categories).where(eq(categories.roomId, roomId));
        const mine = await tx.select({ categoryId: trackSubmissions.categoryId, provider: trackSubmissions.provider,
          providerTrackId: trackSubmissions.providerTrackId }).from(trackSubmissions)
          .where(eq(trackSubmissions.participantId, me.id));
        const done = new Set(mine.filter((s) => s.provider === 'itunes' && s.providerTrackId).map((s) => s.categoryId));
        if (!roomCategories.length || !roomCategories.every((c) => done.has(c.id))) {
          return Response.json({ error: 'All players must complete every category' }, { status: 409 });
        }
      }
      await tx.update(roomParticipants).set({ isReady: ready }).where(eq(roomParticipants.id, me.id));
      return Response.json({ success: true });
    });
    if (response.ok) notifyRoom(roomId);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error updating readiness:', error);
    return Response.json({ error: 'Failed to update readiness' }, { status: 500 });
  }
}
