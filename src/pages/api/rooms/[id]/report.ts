import type { APIContext } from 'astro';
import { and, eq, inArray } from 'drizzle-orm';
import { categories, db, roomParticipants, rooms, trackSubmissions } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const [me] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
    if (!me) return Response.json({ error: 'Participant access required' }, { status: 403 });
    const [room] = await db.select({ status: rooms.status }).from(rooms).where(eq(rooms.id, roomId));
    if (room?.status !== 'FINISHED') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
    const participants = await db.select({ id: roomParticipants.id, userName: roomParticipants.userName })
      .from(roomParticipants).where(eq(roomParticipants.roomId, roomId)).orderBy(roomParticipants.joinedAt);
    const roomCategories = await db.select({ id: categories.id, label: categories.label })
      .from(categories).where(eq(categories.roomId, roomId));
    const tracks = participants.length ? await db.select({
      categoryId: trackSubmissions.categoryId, participantId: trackSubmissions.participantId,
      title: trackSubmissions.title, artist: trackSubmissions.artist,
    }).from(trackSubmissions).where(inArray(trackSubmissions.participantId, participants.map((p) => p.id))) : [];
    const names = new Map(participants.map((p) => [p.id, p.userName]));
    return Response.json({
      categories: roomCategories.map((category) => ({
        id: category.id, label: category.label,
        tracks: tracks.filter((track) => track.categoryId === category.id).map((track) => ({
          title: track.title, artist: track.artist, owner: names.get(track.participantId) ?? '',
        })),
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching report:', error);
    return Response.json({ error: 'Failed to fetch report' }, { status: 500 });
  }
}
