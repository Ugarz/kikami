import type { APIContext } from 'astro';
import { db, rooms, roomParticipants } from '../../db';
import { and, eq } from 'drizzle-orm';
import { getOrCreateClientId, getClientIdCookie } from '../../utils/clientId';

export const prerender = false;

export async function POST({ request }: APIContext): Promise<Response> {
  try {
    const body = await request.json();
    const roomCode = body.roomCode as string;
    const userName = body.userName as string;

    if (!roomCode || !userName) {
      return new Response(
        JSON.stringify({ error: 'Room code and username are required' }),
        { status: 400 }
      );
    }

    // Normaliser le pseudo en lowercase
    const normalizedUserName = userName.toLowerCase();
    
    // Récupérer ou créer l'ID client
    const [clientId, needsSetCookie] = getOrCreateClientId(request);

    // Vérifier que la room existe
    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, roomCode.toUpperCase()));

    if (!room) {
      return new Response(
        JSON.stringify({ error: 'Room not found' }),
        { status: 404 }
      );
    }

    const participants = await db
      .select()
      .from(roomParticipants)
      .where(eq(roomParticipants.roomId, room.id));

    // Vérifier si CE CLIENT est déjà dans la room
    try {
      const [existingByClient] = await db
        .select()
        .from(roomParticipants)
        .where(and(
          eq(roomParticipants.roomId, room.id),
          eq(roomParticipants.clientId, clientId)
        ))
        .limit(1);

      if (existingByClient) {
        return new Response(
          JSON.stringify({
            error: 'You are already in this room',
            room: { ...room, url: `/game/${room.id}` },
            participantId: existingByClient.id,
            isHost: existingByClient.isHost,
            userName: existingByClient.userName,
            clientId,
          }),
          { status: 400 }
        );
      }
    } catch (dbError) {
      if (dbError instanceof Error && (
        dbError.message.includes('UNIQUE constraint failed') ||
        dbError.message.includes('client_room_unique')
      )) {
        const [existingByClient] = await db
          .select()
          .from(roomParticipants)
          .where(and(
            eq(roomParticipants.roomId, room.id),
            eq(roomParticipants.clientId, clientId)
          ));
        
        return new Response(
          JSON.stringify({
            error: 'You are already in this room',
            room: { ...room, url: `/game/${room.id}` },
            participantId: existingByClient.id,
            isHost: existingByClient.isHost,
            userName: existingByClient.userName,
            clientId,
          }),
          { status: 400 }
        );
      }
      throw dbError;
    }

    if (room.maxPlayers && participants.length >= room.maxPlayers) {
      return new Response(
        JSON.stringify({ error: 'Room is full' }),
        { status: 400 }
      );
    }

    // Vérifier si un participant avec ce PSEUDO existe déjà
    try {
      const [existingByName] = await db
        .select()
        .from(roomParticipants)
        .where(and(
          eq(roomParticipants.roomId, room.id),
          eq(roomParticipants.userName, normalizedUserName)
        ))
        .limit(1);

      if (existingByName) {
        return new Response(
          JSON.stringify({
            error: 'Username already taken in this room',
          }),
          { status: 400 }
        );
      }
    } catch (dbError) {
      if (dbError instanceof Error && (
        dbError.message.includes('UNIQUE constraint failed') ||
        dbError.message.includes('username_room_unique')
      )) {
        return new Response(
          JSON.stringify({
            error: 'Username already taken in this room',
          }),
          { status: 400 }
        );
      }
      throw dbError;
    }

    // Ajouter le participant
    const newParticipant = await db.insert(roomParticipants).values({
      roomId: room.id,
      clientId,
      userId: crypto.randomUUID(),
      userName: normalizedUserName,
      isHost: participants.length === 0, // Premier participant = host
    }).returning();

    // Préparer la réponse avec le cookie si nécessaire
    const headers = needsSetCookie
      ? { 'Set-Cookie': getClientIdCookie(clientId) }
      : undefined;

    return new Response(
      JSON.stringify({
        success: true,
        room: { ...room, url: `/game/${room.id}` },
        participantCount: participants.length + 1,
        isHost: participants.length === 0,
        participantId: newParticipant[0].id,
        userName: newParticipant[0].userName,
        clientId,
      }),
      {
        status: 200,
        headers,
      }
    );
  } catch (error) {
    console.error('Error joining room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to join room' }),
      { status: 500 }
    );
  }
}
