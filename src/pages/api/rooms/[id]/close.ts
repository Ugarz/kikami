import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';
import { loadRound } from '../../../../utils/game';
import { notifyGame } from '../../../../utils/gameEvents';

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      if (room?.status !== 'PLAYING') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      const round = await loadRound(tx, room);
      if (!round || round.revealed) return Response.json({ error: 'Round closed' }, { status: 409 });
      if (round.answers.length < round.expected) return Response.json({ error: 'Players are still answering' }, { status: 409 });
      await tx.update(rooms).set({ roundClosed: true }).where(eq(rooms.id, roomId));
      return Response.json({ success: true });
    });
    if (response.ok) notifyGame(roomId);
    return response;
  } catch (error) {
    console.error('Error closing round:', error);
    return Response.json({ error: 'Failed to close round' }, { status: 500 });
  }
}
