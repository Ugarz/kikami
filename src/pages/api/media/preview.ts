import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../../../db';
import { getIdentity } from '../../../utils/identity';
import { loadRound } from '../../../utils/game';
import { MediaError, musicProvider } from '../../../utils/itunes';
import { MAX_PREVIEW_SECONDS } from '../../../utils/media';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.url.searchParams.get('roomId') ?? '';
    const clientId = await getIdentity(context);
    const [host] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
    if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
    const expectedRound = Number(context.url.searchParams.get('round'));
    if (!Number.isSafeInteger(expectedRound) || expectedRound < 1) {
      return Response.json({ error: 'Invalid round' }, { status: 400 });
    }
    const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    if (room?.status !== 'PLAYING' || !room.roundStartedAt) {
      return Response.json({ error: 'Invalid room stage' }, { status: 409 });
    }
    if (room.currentRound + 1 !== expectedRound) return Response.json({ error: 'Round closed' }, { status: 409 });
    const round = await loadRound(db, room);
    if (!round || round.revealed) return Response.json({ error: 'Round closed' }, { status: 409 });
    if (round.submission.provider !== 'itunes' || !round.submission.providerTrackId) {
      return Response.json({ error: 'No preview for this older selection' }, { status: 404 });
    }
    const durationSeconds = MAX_PREVIEW_SECONDS;
    const { previewUrl } = await musicProvider().resolvePlayback(round.submission.providerTrackId);
    const [currentRoom] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    const currentRound = currentRoom && currentRoom.status === 'PLAYING'
      && currentRoom.currentRound === room.currentRound ? await loadRound(db, currentRoom) : null;
    if (!currentRoom || currentRoom.status !== 'PLAYING' || currentRoom.currentRound !== room.currentRound
      || currentRoom.roundStartedAt !== room.roundStartedAt
      || !currentRound || currentRound.revealed) {
      return Response.json({ error: 'Round closed' }, { status: 409 });
    }
    const now = Date.now();
    const roundRemainingMs = Math.max(0, room.roundStartedAt + currentRoom.timeLimit * 1000 - now);
    if (!roundRemainingMs) return Response.json({ error: 'Round closed' }, { status: 409 });
    const initialRemainingMs = Math.max(0, Math.min(roundRemainingMs, room.roundStartedAt + durationSeconds * 1000 - now));
    return Response.json({ previewUrl, durationSeconds, roundRemainingMs, initialRemainingMs, round: expectedRound },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error resolving preview:', error);
    return Response.json({ error: error instanceof MediaError ? error.message : 'Failed to resolve preview' },
      { status: error instanceof MediaError ? error.status : 500 });
  }
}
