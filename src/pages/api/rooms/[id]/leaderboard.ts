import type { APIContext } from 'astro';
import { and, eq, inArray } from 'drizzle-orm';
import { db, roomParticipants, roundAnswers, rooms } from '../../../../db';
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
      .from(roomParticipants).where(eq(roomParticipants.roomId, roomId));
    const answers = await db.select({ participantId: roundAnswers.participantId, points: roundAnswers.points })
      .from(roundAnswers).where(inArray(roundAnswers.participantId, participants.map((p) => p.id)));
    const scores = participants.map((p) => {
      const own = answers.filter((answer) => answer.participantId === p.id);
      return {
        participantId: p.id, userName: p.userName,
        points: own.reduce((sum, answer) => sum + answer.points, 0), answered: own.length,
      };
    }).sort((a, b) => b.points - a.points || a.userName.localeCompare(b.userName));
    const top = scores[0]?.points ?? 0;
    return Response.json({
      scores: scores.map((score, index) => ({
        ...score, rank: scores.findIndex((other) => other.points === score.points) + 1, position: index + 1,
      })),
      winners: top > 0 ? scores.filter((score) => score.points === top).map((score) => score.userName) : [],
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    return Response.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}
