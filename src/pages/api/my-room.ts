import type { APIContext } from 'astro';
import { and, eq, ne } from 'drizzle-orm';
import { db, rooms, roomParticipants } from '../../db';
import { getIdentity, getLastRoom } from '../../utils/identity';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = getLastRoom(context);
    const clientId = await getIdentity(context);
    if (!roomId || !clientId) return Response.json({ room: null }, { headers: { 'Cache-Control': 'no-store' } });
    const [room] = await db.select({ code: rooms.code, name: rooms.name }).from(rooms)
      .innerJoin(roomParticipants, eq(roomParticipants.roomId, rooms.id))
      .where(and(eq(rooms.id, roomId), ne(rooms.status, 'FINISHED'),
        eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true)));
    return Response.json({ room: room ? { ...room, url: `/room/${room.code}` } : null },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error finding last room:', error);
    return Response.json({ error: 'Failed to find last room' }, { status: 500 });
  }
}
