import type { APIContext } from 'astro';
import { eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../db';
import { validateName } from '../db/validators';
import { getIdentity } from './identity';
import { notifyRoom } from './gameEvents';

export async function joinRoom(context: APIContext, roomId?: string): Promise<Response> {
  let input: unknown;
  try {
    input = await context.request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Invalid request body' }, { status: 400 });
    throw error;
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const body = input as Record<string, unknown>;
  const userName = typeof body.userName === 'string' ? body.userName.trim().toLowerCase() : '';
  const code = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
  if (!validateName(userName).valid || (!roomId && !code)) {
    return Response.json({ error: roomId ? 'Username is required' : 'Room code and username are required' }, { status: 400 });
  }

  try {
    const clientId = await getIdentity(context, true);
    if (!clientId) throw new Error('Failed to establish identity');
    let joinedRoomId: string | undefined;
    const response = await db.transaction(async (tx) => {
      const [room] = await tx.select().from(rooms)
        .where(roomId ? eq(rooms.id, roomId) : eq(rooms.code, code));
      if (!room) return Response.json({ error: 'Room not found' }, { status: 404 });

      const participants = await tx.select().from(roomParticipants)
        .where(eq(roomParticipants.roomId, room.id));
      const existing = participants.find((participant) => participant.clientId === clientId);
      if (existing) {
        return Response.json({
          success: true, room: { id: room.id, code: room.code, url: `/room/${room.code}` },
          participantId: existing.id, userName: existing.userName, isHost: existing.isHost,
        });
      }
      if (room.status !== 'CREATION') {
        return Response.json({ error: 'Room is closed' }, { status: 409 });
      }
      if (room.maxPlayers !== null && participants.length >= room.maxPlayers) {
        return Response.json({ error: 'Room is full' }, { status: 409 });
      }
      if (participants.some((participant) => participant.userName === userName)) {
        return Response.json({ error: 'Username already taken in this room' }, { status: 409 });
      }
      const [participant] = await tx.insert(roomParticipants).values({
        roomId: room.id, clientId, userId: crypto.randomUUID(), userName, isHost: false,
      }).returning();
      joinedRoomId = room.id;
      return Response.json({
        success: true, room: { id: room.id, code: room.code, url: `/room/${room.code}` },
        participantId: participant.id, userName: participant.userName, isHost: false,
      });
    });
    if (response.ok && joinedRoomId) notifyRoom(joinedRoomId);
    return response;
  } catch (error) {
    console.error('Error joining room:', error);
    return Response.json({ error: 'Failed to join room' }, { status: 500 });
  }
}
