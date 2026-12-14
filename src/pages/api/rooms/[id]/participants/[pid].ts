import type { APIContext } from 'astro';
import { db, roomParticipants, rooms } from '../../../../../db';
import { eq, and } from 'drizzle-orm';

export const prerender = false;

// DELETE: Retirer un participant d'une room
export async function DELETE({ params }: APIContext): Promise<Response> {
  try {
    const roomId = params.id as string;
    const participantId = params.pid as string;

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

    // Vérifier que le participant existe
    const [participant] = await db
      .select()
      .from(roomParticipants)
      .where(
        and(
          eq(roomParticipants.id, participantId),
          eq(roomParticipants.roomId, roomId)
        )
      );

    if (!participant) {
      return new Response(
        JSON.stringify({ error: 'Participant not found' }),
        { status: 404 }
      );
    }

    // Ne pas permettre de retirer l'hôte
    if (participant.isHost) {
      return new Response(
        JSON.stringify({ error: 'Cannot remove the host from the room' }),
        { status: 400 }
      );
    }

    // Supprimer le participant
    await db
      .delete(roomParticipants)
      .where(eq(roomParticipants.id, participantId));

    // Si c'était le dernier participant (à part l'hôte), ne pas supprimer la room
    const remainingParticipants = await db
      .select()
      .from(roomParticipants)
      .where(eq(roomParticipants.roomId, roomId));

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Participant removed successfully',
        remainingParticipants: remainingParticipants.length,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error removing participant:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to remove participant' }),
      { status: 500 }
    );
  }
}
