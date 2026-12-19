import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants } from '../../../../db';
import { advanceRound } from '../../../../utils/game';
import { getIdentity } from '../../../../utils/identity';
import { notifyGame, notifyRoom } from '../../../../utils/gameEvents';

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      const result = await advanceRound(tx, roomId);
      return result === 'ok'
        ? Response.json({ success: true })
        : Response.json({ error: 'Invalid room stage' }, { status: 409 });
    });
    if (response.ok) {
      notifyGame(roomId);
      notifyRoom(roomId);
    }
    return response;
  } catch (error) {
    console.error('Error advancing round:', error);
    return Response.json({ error: 'Failed to advance round' }, { status: 500 });
  }
}
