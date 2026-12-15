import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../../../db';
import { getIdentity } from '../../../utils/identity';
import { MediaError, musicProvider } from '../../../utils/itunes';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.url.searchParams.get('roomId') ?? '';
    const query = context.url.searchParams.get('q')?.trim() ?? '';
    const limit = Number(context.url.searchParams.get('limit') ?? 10);
    if (!roomId || query.length < 2 || query.length > 200 || !Number.isInteger(limit) || limit < 1 || limit > 25) {
      return Response.json({ error: 'Invalid search parameters' }, { status: 400 });
    }
    const clientId = await getIdentity(context);
    const [participant] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
    if (!participant) return Response.json({ error: 'Participant access required' }, { status: 403 });
    const [room] = await db.select({ status: rooms.status }).from(rooms).where(eq(rooms.id, roomId));
    if (room?.status !== 'SUBMISSION') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
    const tracks = await musicProvider().search(query, limit);
    return Response.json({ tracks }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error searching media:', error);
    return Response.json({ error: error instanceof MediaError ? error.message : 'Failed to search music' },
      { status: error instanceof MediaError ? error.status : 500 });
  }
}
