import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants, rooms, trackSubmissions } from '../../../../../db';
import { getIdentity } from '../../../../../utils/identity';
import { notifyRoom } from '../../../../../utils/gameEvents';

export const prerender = false;

export async function DELETE(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select().from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      if (room.status === 'PLAYING' || room.status === 'FINISHED') {
        return Response.json({ error: 'Room is closed' }, { status: 409 });
      }
      const [participant] = await tx.select().from(roomParticipants).where(and(
        eq(roomParticipants.id, context.params.pid ?? ''), eq(roomParticipants.roomId, roomId),
      ));
      if (!participant) return Response.json({ error: 'Participant not found' }, { status: 404 });
      if (participant.isHost) return Response.json({ error: 'Cannot remove the host from the room' }, { status: 400 });
      await tx.delete(trackSubmissions).where(eq(trackSubmissions.participantId, participant.id));
      await tx.delete(roomParticipants).where(eq(roomParticipants.id, participant.id));
      return Response.json({ success: true });
    });
    if (response.ok) notifyRoom(roomId);
    return response;
  } catch (error) {
    console.error('Error removing participant:', error);
    return Response.json({ error: 'Failed to remove participant' }, { status: 500 });
  }
}
