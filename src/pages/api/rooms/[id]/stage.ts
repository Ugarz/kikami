import type { APIContext } from 'astro';
import { and, eq, inArray } from 'drizzle-orm';
import { shuffle } from '../../../../utils/game';
import { categories, db, roomParticipants, rooms, trackSubmissions } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';
import { notifyGame, notifyRoom } from '../../../../utils/gameEvents';

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    const action = body && typeof body === 'object' && 'action' in body ? body.action : null;
    if (action !== 'prepare' && action !== 'start') {
      return Response.json({ error: 'Invalid action' }, { status: 400 });
    }
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      const expected = action === 'prepare' ? 'CREATION' : 'SUBMISSION';
      if (room.status !== expected) return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      const participants = await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(eq(roomParticipants.roomId, roomId));
      if (participants.length < 2) return Response.json({ error: 'At least two players are required' }, { status: 409 });

      if (action === 'start') {
        const pending = await tx.select({ id: roomParticipants.id, isReady: roomParticipants.isReady })
          .from(roomParticipants).where(eq(roomParticipants.roomId, roomId));
        if (!pending.every((p) => p.isReady)) return Response.json({ error: 'All players must be ready' }, { status: 409 });
        const roomCategories = await tx.select({ id: categories.id }).from(categories).where(eq(categories.roomId, roomId));
        if (!roomCategories.length) return Response.json({ error: 'All players must complete every category' }, { status: 409 });
        const selections = await tx.select({
          participantId: trackSubmissions.participantId, categoryId: trackSubmissions.categoryId,
          provider: trackSubmissions.provider, providerTrackId: trackSubmissions.providerTrackId,
        }).from(trackSubmissions).where(inArray(trackSubmissions.participantId, participants.map((p) => p.id)));
        const completed = new Set(selections.filter((selection) => selection.provider === 'itunes' && selection.providerTrackId)
          .map((selection) => `${selection.participantId}:${selection.categoryId}`));
        if (!participants.every((p) => roomCategories.every((category) => completed.has(`${p.id}:${category.id}`)))) {
          return Response.json({ error: 'All players must complete every category' }, { status: 409 });
        }
        const order = shuffle((await tx.select({ id: trackSubmissions.id }).from(trackSubmissions)
          .where(inArray(trackSubmissions.participantId, participants.map((p) => p.id)))).map((s) => s.id));
        await tx.update(rooms).set({
          status: 'PLAYING', currentRound: 0, roundStartedAt: Date.now(), roundClosed: false, roundOrder: JSON.stringify(order),
        }).where(eq(rooms.id, roomId));
        return Response.json({ success: true });
      }
      await tx.update(rooms).set({ status: 'SUBMISSION' }).where(eq(rooms.id, roomId));
      return Response.json({ success: true });
    });
    if (response.ok) {
      notifyRoom(roomId);
      if (action === 'start') notifyGame(roomId);
    }
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error changing room stage:', error);
    return Response.json({ error: 'Failed to change room stage' }, { status: 500 });
  }
}
