import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { categories, db, roomParticipants, rooms } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';
import { loadRound } from '../../../../utils/game';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const [me] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
    if (!me) return Response.json({ error: 'Participant access required' }, { status: 403 });
    const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    if (!room) return Response.json({ error: 'Room not found' }, { status: 404 });
    const headers = { 'Cache-Control': 'no-store' };
    if (room.status !== 'PLAYING') return Response.json({ status: room.status }, { headers });

    const round = await loadRound(db, room);
    if (!round) return Response.json({ error: 'Round unavailable' }, { status: 409 });
    const roomCategories = await db.select({ id: categories.id, label: categories.label })
      .from(categories).where(eq(categories.roomId, roomId));
    const { submission, answers, participants } = round;
    const base = {
      status: room.status,
      round: room.currentRound + 1,
      total: round.order.length,
      phase: round.revealed ? 'reveal' : 'answering',
      remainingMs: round.remainingMs,
      isOwner: submission.participantId === me.id,
      ownTrack: submission.participantId === me.id
        ? { title: submission.title, artist: submission.artist, categoryId: submission.categoryId }
        : null,
      myId: me.id,
      myAnswer: (({ title, artist, categoryId, ownerId }) => ({ title, artist, categoryId, ownerId }))(
        answers.find((answer) => answer.participantId === me.id) ?? { title: '', artist: '', categoryId: null, ownerId: null }),
      answered: answers.some((answer) => answer.participantId === me.id),
      answeredCount: answers.length,
      expected: round.expected,
      categories: roomCategories,
      participants,
    };
    if (!round.revealed) return Response.json(base, { headers });
    const names = new Map(participants.map((p) => [p.id, p.userName]));
    return Response.json({
      ...base,
      solution: {
        title: submission.title, artist: submission.artist,
        categoryId: submission.categoryId, ownerId: submission.participantId,
      },
      results: participants.filter((p) => p.id !== submission.participantId).map((p) => {
        const answer = answers.find((a) => a.participantId === p.id);
        return {
          participantId: p.id, userName: names.get(p.id),
          title: answer?.title ?? null, artist: answer?.artist ?? null,
          categoryId: answer?.categoryId ?? null, ownerId: answer?.ownerId ?? null,
          points: answer?.points ?? 0,
        };
      }),
      isLast: room.currentRound + 1 >= round.order.length,
    }, { headers });
  } catch (error) {
    console.error('Error fetching game:', error);
    return Response.json({ error: 'Failed to fetch game' }, { status: 500 });
  }
}
