import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../../../db';
import { getIdentity } from '../../../utils/identity';
import { loadRound } from '../../../utils/game';
import { MediaError, musicProvider } from '../../../utils/itunes';
import { previewDuration } from '../../../utils/media';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.url.searchParams.get('roomId') ?? '';
    const clientId = await getIdentity(context);
    const [host] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
    if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
    const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    if (room?.status !== 'PLAYING' || !room.roundStartedAt) {
      return Response.json({ error: 'Invalid room stage' }, { status: 409 });
    }
    const round = await loadRound(db, room);
    if (!round || round.revealed) return Response.json({ error: 'Round closed' }, { status: 409 });
    if (round.submission.provider !== 'itunes' || !round.submission.providerTrackId) {
      return Response.json({ error: 'No preview for this older selection' }, { status: 404 });
    }
    const durationSeconds = previewDuration(round.submission.previewSeconds);
    const deadline = Math.min(room.roundStartedAt + durationSeconds * 1000,
      room.roundStartedAt + room.timeLimit * 1000);
    if (Date.now() >= deadline) return Response.json({ error: 'Preview time elapsed' }, { status: 409 });
    const { previewUrl } = await musicProvider().resolvePlayback(round.submission.providerTrackId);
    const [currentRoom] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    if (!currentRoom || currentRoom.status !== 'PLAYING' || currentRoom.currentRound !== room.currentRound
      || (await loadRound(db, currentRoom))?.revealed !== false || Date.now() >= deadline) {
      return Response.json({ error: 'Preview time elapsed' }, { status: 409 });
    }
    return Response.json({ previewUrl, durationSeconds, remainingMs: Math.max(0, deadline - Date.now()), round: room.currentRound + 1 },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error resolving preview:', error);
    return Response.json({ error: error instanceof MediaError ? error.message : 'Failed to resolve preview' },
      { status: error instanceof MediaError ? error.status : 500 });
  }
}
