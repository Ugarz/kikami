import type { APIContext } from 'astro';
import { and, eq, inArray } from 'drizzle-orm';
import { categories, db, rooms, roomParticipants, trackSubmissions } from '../../../db';
import { validateName } from '../../../db/validators';
import { getIdentity } from '../../../utils/identity';
import { MAX_PREVIEW_SECONDS } from '../../../utils/media';
import { notifyGame, notifyRoom } from '../../../utils/gameEvents';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
    if (!room) return Response.json({ error: 'Room not found' }, { status: 404 });

    const participants = await db.select({
      id: roomParticipants.id, userName: roomParticipants.userName,
      isHost: roomParticipants.isHost, isReady: roomParticipants.isReady, joinedAt: roomParticipants.joinedAt,
    }).from(roomParticipants).where(eq(roomParticipants.roomId, roomId)).orderBy(roomParticipants.joinedAt);
    const roomCategories = await db.select().from(categories).where(eq(categories.roomId, roomId));
    const [current] = clientId
      ? await db.select({ id: roomParticipants.id, userName: roomParticipants.userName, isHost: roomParticipants.isHost,
        resumeToken: roomParticipants.resumeToken })
        .from(roomParticipants).where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId)))
      : [];
    if (current && !current.resumeToken) {
      current.resumeToken = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
      await db.update(roomParticipants).set({ resumeToken: current.resumeToken }).where(eq(roomParticipants.id, current.id));
    }
    const progressRows = participants.length
      ? await db.select({ participantId: trackSubmissions.participantId, categoryId: trackSubmissions.categoryId,
        provider: trackSubmissions.provider, providerTrackId: trackSubmissions.providerTrackId })
        .from(trackSubmissions).where(inArray(trackSubmissions.participantId, participants.map((p) => p.id)))
      : [];
    const validCategories = new Set(roomCategories.map((category) => category.id));
    const progress = participants.map((participant) => ({
      participantId: participant.id,
      completed: progressRows.filter((submission) => submission.participantId === participant.id
        && validCategories.has(submission.categoryId) && submission.provider === 'itunes' && submission.providerTrackId).length,
    }));
    const submissions = current && room.status === 'SUBMISSION'
      ? await db.select({
        categoryId: trackSubmissions.categoryId, title: trackSubmissions.title, artist: trackSubmissions.artist,
        provider: trackSubmissions.provider, providerTrackId: trackSubmissions.providerTrackId,
        artworkUrl: trackSubmissions.artworkUrl,
      }).from(trackSubmissions).where(eq(trackSubmissions.participantId, current.id))
      : [];
    return Response.json({
      room: { id: room.id, code: room.code, name: room.name, maxPlayers: room.maxPlayers, status: room.status, mode: room.mode },
      participants: participants.map((participant) => ({
        ...participant,
        isReady: room.status === 'SUBMISSION'
          ? participant.isReady && progress.find((entry) => entry.participantId === participant.id)?.completed === roomCategories.length
          : participant.isReady,
      })), categories: roomCategories, current: current ?? null,
      submissions: submissions.map((submission) => ({ ...submission, previewSeconds: MAX_PREVIEW_SECONDS })), progress,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching room:', error);
    return Response.json({ error: 'Failed to fetch room' }, { status: 500 });
  }
}

export async function DELETE(context: APIContext): Promise<Response> {
  try {
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      await tx.delete(rooms).where(eq(rooms.id, roomId));
      return Response.json({ success: true });
    });
    if (response.ok) {
      notifyRoom(roomId);
      notifyGame(roomId);
    }
    return response;
  } catch (error) {
    console.error('Error deleting room:', error);
    return Response.json({ error: 'Failed to delete room' }, { status: 500 });
  }
}

export async function PATCH(context: APIContext): Promise<Response> {
  try {
    const body: unknown = await context.request.json();
    const name = body && typeof body === 'object' && 'name' in body && typeof body.name === 'string'
      ? body.name.trim() : '';
    if (!validateName(name).valid) return Response.json({ error: 'Room name is required' }, { status: 400 });
    const roomId = context.params.id ?? '';
    const clientId = await getIdentity(context);
    const response = await db.transaction(async (tx) => {
      const [host] = clientId ? await tx.select({ id: roomParticipants.id }).from(roomParticipants)
        .where(and(eq(roomParticipants.roomId, roomId), eq(roomParticipants.clientId, clientId), eq(roomParticipants.isHost, true))) : [];
      if (!host) return Response.json({ error: 'Host access required' }, { status: 403 });
      const [room] = await tx.update(rooms).set({ name }).where(eq(rooms.id, roomId)).returning();
      return Response.json({ success: true, room: { id: room.id, name: room.name } });
    });
    if (response.ok) notifyRoom(roomId);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    console.error('Error updating room:', error);
    return Response.json({ error: 'Failed to update room' }, { status: 500 });
  }
}
