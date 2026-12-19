import type { APIContext } from 'astro';
import { and, eq } from 'drizzle-orm';
import { categories, db, roomParticipants, rooms, trackSubmissions } from '../../../../db';
import { validateName } from '../../../../db/validators';
import { getIdentity } from '../../../../utils/identity';
import { MediaError, musicProvider } from '../../../../utils/itunes';
import { MAX_PREVIEW_SECONDS } from '../../../../utils/media';
import { notifyRoom } from '../../../../utils/gameEvents';

export const prerender = false;

export async function PUT(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const input = body as Record<string, unknown>;
    const categoryId = typeof input.categoryId === 'string' ? input.categoryId : '';
    const trackId = typeof input.providerTrackId === 'string' ? input.providerTrackId : '';
    if (!categoryId || input.provider !== 'itunes' || !/^[1-9]\d{0,19}$/.test(trackId)) {
      return Response.json({ error: 'Select a valid music track' }, { status: 400 });
    }
    if ('previewSeconds' in input && input.previewSeconds !== MAX_PREVIEW_SECONDS) {
      return Response.json({ error: 'Preview duration must be 30 seconds' }, { status: 400 });
    }
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const [existingParticipant] = clientId ? await db.select({ id: roomParticipants.id }).from(roomParticipants)
      .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
    if (!existingParticipant) return Response.json({ error: 'Participant access required' }, { status: 403 });
    const [existingRoom] = await db.select({ status: rooms.status }).from(rooms).where(eq(rooms.id, roomId));
    if (existingRoom?.status !== 'SUBMISSION') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
    const [existingCategory] = await db.select({ id: categories.id }).from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.roomId, roomId)));
    if (!existingCategory) return Response.json({ error: 'Category not found' }, { status: 404 });
    const { track } = await musicProvider().resolvePlayback(trackId);
    if (!validateName(track.title).valid || !validateName(track.artist).valid) {
      return Response.json({ error: 'Track title or artist is too long' }, { status: 400 });
    }
    const selection = {
      title: track.title, artist: track.artist, provider: track.provider, providerTrackId: track.id,
      artworkUrl: track.artworkUrl, previewSeconds: MAX_PREVIEW_SECONDS,
    };
    const response = await db.transaction(async (tx) => {
      const [participant] = clientId ? await tx.select().from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId))) : [];
      if (!participant) return Response.json({ error: 'Participant access required' }, { status: 403 });
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
      if (room.status !== 'SUBMISSION') return Response.json({ error: 'Invalid room stage' }, { status: 409 });
      const [category] = await tx.select({ id: categories.id }).from(categories)
        .where(and(eq(categories.id, categoryId), eq(categories.roomId, roomId)));
      if (!category) return Response.json({ error: 'Category not found' }, { status: 404 });
      await tx.insert(trackSubmissions).values({ participantId: participant.id, categoryId, ...selection })
        .onConflictDoUpdate({
          target: [trackSubmissions.participantId, trackSubmissions.categoryId],
          set: selection,
        });
      await tx.update(roomParticipants).set({ isReady: false }).where(eq(roomParticipants.id, participant.id));
      return Response.json({ success: true });
    });
    if (response.ok) notifyRoom(roomId);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error saving submission:', error);
    return Response.json({ error: error instanceof MediaError ? error.message : 'Failed to save track' },
      { status: error instanceof MediaError ? error.status : 500 });
  }
}
