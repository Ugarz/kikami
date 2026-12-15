import type { APIContext } from 'astro';
import { and, eq, inArray } from 'drizzle-orm';
import { categories, db, roomParticipants, roundAnswers, rooms, trackSubmissions } from '../../../../db';
import { getIdentity } from '../../../../utils/identity';
import { textMatches } from '../../../../utils/scoring';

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
      id: trackSubmissions.id, categoryId: trackSubmissions.categoryId, participantId: trackSubmissions.participantId,
      title: trackSubmissions.title, artist: trackSubmissions.artist,
    }).from(trackSubmissions).where(inArray(trackSubmissions.participantId, participants.map((p) => p.id))) : [];
    const answers = tracks.length ? await db.select().from(roundAnswers)
      .where(inArray(roundAnswers.submissionId, tracks.map((track) => track.id))) : [];
    const names = new Map(participants.map((p) => [p.id, p.userName]));
    const labels = new Map(roomCategories.map((category) => [category.id, category.label]));
    return Response.json({
      participants: participants.map((p) => p.userName),
      tracks: tracks.map((track) => ({
        id: track.id,
        categoryId: track.categoryId,
        category: labels.get(track.categoryId) ?? '',
        title: track.title,
        artist: track.artist,
        owner: names.get(track.participantId) ?? '',
        answers: participants.filter((p) => p.id !== track.participantId).map((p) => {
          const answer = answers.find((a) => a.submissionId === track.id && a.participantId === p.id);
          return {
            player: p.userName,
            answered: Boolean(answer),
            title: answer?.title ?? '',
            artist: answer?.artist ?? '',
            category: answer?.categoryId ? labels.get(answer.categoryId) ?? '' : '',
            owner: answer?.ownerId ? names.get(answer.ownerId) ?? '' : '',
            correct: {
              title: Boolean(answer) && textMatches(answer!.title, track.title),
              artist: Boolean(answer) && textMatches(answer!.artist, track.artist),
              category: answer?.categoryId === track.categoryId,
              owner: answer?.ownerId === track.participantId,
            },
            points: answer?.points ?? 0,
          };
        }),
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching report:', error);
    return Response.json({ error: 'Failed to fetch report' }, { status: 500 });
  }
}
