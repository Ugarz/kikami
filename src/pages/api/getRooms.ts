import { db, rooms } from '../../db';
import type { ApiRoom } from '../../types/room';
import { eq } from 'drizzle-orm';

export const prerender = false;

export async function GET(): Promise<Response> {
  try {
    const allRooms = await db.select().from(rooms).where(eq(rooms.status, 'CREATION'));
    const apiRooms: ApiRoom[] = allRooms.map((room) => ({
      id: room.id,
      code: room.code,
      name: room.name,
      maxPlayers: room.maxPlayers,
      status: room.status,
      url: `/room/${room.code}`,
    }));
    return new Response(JSON.stringify(apiRooms));
  } catch (error) {
    console.error('Error fetching rooms:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch rooms' }),
      { status: 500 }
    );
  }
}