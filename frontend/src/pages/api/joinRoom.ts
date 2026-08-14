import type { APIRoute } from 'astro';
import { db, rooms, roomParticipants } from '../../db';
import { eq } from 'drizzle-orm';

export const prerender = false;

export async function POST({ request }: APIRoute): Promise<Response> {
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

    // Vérifier que la room n'est pas pleine
    const participants = await db
      .select()
      .from(roomParticipants)
      .where(eq(roomParticipants.roomId, room.id));

    if (participants.length >= room.maxPlayers) {
      return new Response(
        JSON.stringify({ error: 'Room is full' }),
        { status: 400 }
      );
    }

    // Vérifier si l'utilisateur est déjà dans la room
    const existingParticipant = await db
      .select()
      .from(roomParticipants)
      .where(
        eq(roomParticipants.roomId, room.id) &&
        eq(roomParticipants.userName, userName)
      );

    if (existingParticipant.length > 0) {
      return new Response(
        JSON.stringify({ 
          error: 'You are already in this room',
          room: { ...room, url: `/game/${room.id}` }
        }),
        { status: 400 }
      );
    }

    // Ajouter le participant
    const newParticipant = await db.insert(roomParticipants).values({
      roomId: room.id,
      userId: crypto.randomUUID(),
      userName,
      isHost: participants.length === 0, // Premier participant = host
    }).returning();

    return new Response(
      JSON.stringify({
        success: true,
        room: { ...room, url: `/game/${room.id}` },
        participantCount: participants.length + 1,
        isHost: participants.length === 0,
        participantId: newParticipant[0].id,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error joining room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to join room' }),
      { status: 500 }
    );
  }
}
