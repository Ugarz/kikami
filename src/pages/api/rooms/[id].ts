import type { APIContext } from 'astro';
import { categories, db, rooms, roomParticipants } from '../../../db';
import { eq } from 'drizzle-orm';

export const prerender = false;

// GET: Récupérer une room avec ses participants
export async function GET({ params }: APIContext): Promise<Response> {
  try {
    const roomId = params.id as string;

    // Récupérer la room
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

    // Récupérer les participants
    const participants = await db
      .select()
      .from(roomParticipants)
      .where(eq(roomParticipants.roomId, roomId))
      .orderBy(roomParticipants.joinedAt);

    const roomCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.roomId, roomId));

    return new Response(
      JSON.stringify({
        room,
        participants,
        categories: roomCategories,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch room' }),
      { status: 500 }
    );
  }
}

// DELETE: Supprimer une room (et tous ses participants via cascade)
export async function DELETE({ params }: APIContext): Promise<Response> {
  try {
    const roomId = params.id as string;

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

    // Supprimer la room (les participants seront supprimés automatiquement via ON DELETE CASCADE)
    await db.delete(rooms).where(eq(rooms.id, roomId));

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Room deleted successfully',
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to delete room' }),
      { status: 500 }
    );
  }
}

// PATCH: Modifier une room (nom uniquement pour l'instant)
export async function PATCH({ params, request }: APIContext): Promise<Response> {
  try {
    const roomId = params.id as string;
    const body = await request.json();
    const newName = body.name as string;

    if (!newName) {
      return new Response(
        JSON.stringify({ error: 'Room name is required' }),
        { status: 400 }
      );
    }

    // Vérifier que la room existe
    const [existingRoom] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId));

    if (!existingRoom) {
      return new Response(
        JSON.stringify({ error: 'Room not found' }),
        { status: 404 }
      );
    }

    // Mettre à jour le nom
    await db
      .update(rooms)
      .set({ name: newName })
      .where(eq(rooms.id, roomId));

    const [updatedRoom] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId));

    return new Response(
      JSON.stringify({
        success: true,
        room: updatedRoom,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error updating room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to update room' }),
      { status: 500 }
    );
  }
}
