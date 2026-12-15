import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { categories, db, roomParticipants, rooms, trackSubmissions } from '../../../../db';
import { validateName } from '../../../../db/validators';
import { getIdentity } from '../../../../utils/identity';

export const prerender = false;

export async function PUT(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const input = body as Record<string, unknown>;
    const categoryId = typeof input.categoryId === 'string' ? input.categoryId : '';
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    const artist = typeof input.artist === 'string' ? input.artist.trim() : '';
    if (!categoryId || !validateName(title).valid || !validateName(artist).valid) {
      return Response.json({ error: 'A title and artist are required (maximum 100 characters)' }, { status: 400 });
    }
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    return await db.transaction(async (tx) => {
      const [participant] = clientId ? await tx.select().from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
      if (!participant) return Response.json({ error: 'Participant access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      if (room.status !== 'SUBMISSION') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      const [category] = await tx.select({ id: categories.id }).from(categories)
        .where(and(eq(categories.id, categoryId), eq(categories.roomId, roomId)));
      if (!category) return Response.json({ error: 'Category not found' }, { status: 404 });
      await tx.insert(trackSubmissions).values({ participantId: participant.id, categoryId, title, artist })
        .onConflictDoUpdate({
          target: [trackSubmissions.participantId, trackSubmissions.categoryId],
          set: { title, artist },
        });
      await tx.update(roomParticipants).set({ isReady: false }).where(eq(roomParticipants.id, participant.id));
      return Response.json({ success: true });
    });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error saving submission:', error);
    return Response.json({ error: 'Failed to save track' }, { status: 500 });
  }
}
