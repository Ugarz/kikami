import type { APIRoute } from 'astro';
import { db, rooms, roomParticipants } from '../../../../db';
import { eq } from 'drizzle-orm';

export const prerender = false;

// POST: Rejoindre une room par son ID (pour les liens directs)
export async function POST({ params, request }: APIRoute): Promise<Response> {
  try {
    const roomId = params.id as string;
    const body = await request.json();
    const userName = body.userName as string;

    if (!userName) {
      return new Response(
        JSON.stringify({ error: 'Username is required' }),
        { status: 400 }
      );
    }

    // Vérifier que la room existe
    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId));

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
      .where(eq(roomParticipants.roomId, roomId));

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
        eq(roomParticipants.roomId, roomId) &&
        eq(roomParticipants.userName, userName)
      );

    if (existingParticipant.length > 0) {
      return new Response(
        JSON.stringify({
          error: 'You are already in this room',
          room: { ...room, url: `/game/${room.id}` },
          participantId: existingParticipant[0].id,
          isHost: existingParticipant[0].isHost,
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
        participantId: newParticipant[0].id,
        isHost: newParticipant[0].isHost,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error joining room by ID:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to join room' }),
      { status: 500 }
    );
  }
}
