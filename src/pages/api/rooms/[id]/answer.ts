import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { categories, db, roomParticipants, roundAnswers, rooms, trackSubmissions } from '../../../../db';
import { validateName } from '../../../../db/validators';
import { loadRound } from '../../../../utils/game';
import { isValidGuess, remainingPairs } from '../../../../utils/pairs';
import { getIdentity } from '../../../../utils/identity';
import { scoreAnswer } from '../../../../utils/scoring';

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const input = body as Record<string, unknown>;
    const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
    const title = text(input.title);
    const artist = text(input.artist);
    const categoryId = text(input.categoryId) || null;
    const ownerId = text(input.ownerId) || null;
    if ((title && !validateName(title).valid) || (artist && !validateName(artist).valid)) {
      return Response.json({ error: 'Invalid answer' }, { status: 400 });
    }
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    return await db.transaction(async (tx) => {
      const [me] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
      if (!me) return Response.json({ error: 'Participant access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      if (room?.status !== 'PLAYING') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      const round = await loadRound(tx, room);
      if (!round || round.revealed) return Response.json({ error: 'Round closed' }, { status: 409 });
      const { submission } = round;
      if (submission.participantId === me.id) {
        return Response.json({ error: 'You cannot answer your own track' }, { status: 403 });
      }
      if (round.answers.some((answer) => answer.participantId === me.id)) {
        return Response.json({ error: 'Already answered' }, { status: 409 });
      }
      const roomCategories = await tx.select({ id: categories.id }).from(categories).where(eq(categories.roomId, roomId));
      const validCategory = categoryId && roomCategories.some((c) => c.id === categoryId) ? categoryId : null;
      const validOwner = ownerId && round.participants.some((p) => p.id === ownerId) ? ownerId : null;
      const all = await tx.select({
        id: trackSubmissions.id, categoryId: trackSubmissions.categoryId, participantId: trackSubmissions.participantId,
      }).from(trackSubmissions);
      const pairs = remainingPairs(all.filter((t) => round.order.includes(t.id)), round.order, room.currentRound, me.id);
      if (!isValidGuess(pairs, validCategory, validOwner)) return Response.json({ error: 'Invalid answer' }, { status: 400 });
      const points = scoreAnswer(
        { title, artist, categoryId: validCategory, ownerId: validOwner },
        { title: submission.title, artist: submission.artist, categoryId: submission.categoryId, ownerId: submission.participantId },
      );
      await tx.insert(roundAnswers).values({
        submissionId: submission.id, participantId: me.id, title, artist,
        categoryId: validCategory, ownerId: validOwner, points,
      });
      return Response.json({ success: true });
    });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error saving answer:', error);
    return Response.json({ error: 'Failed to save answer' }, { status: 500 });
  }
}
