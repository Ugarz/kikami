import type { APIContext } from 'astro';
import { db, rooms } from '../../db';
import { validateNewRoom } from '../../db/validators';
import { ROOM_CODE_LENGTH } from '../../db/types';
import { eq } from 'drizzle-orm';

export const prerender = false;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function POST({ request }: APIContext): Promise<Response> {
  try {
    const body = await request.json();
    const name = body.name as string;
    const maxPlayers = Number(body.maxPlayers);
    // const timeLimit = Number(body.timeLimit);

    if (!name) {
      return new Response(
        JSON.stringify({ error: 'Room name is required' }),
        { status: 400 }
      );
    }

    // Générer un code unique
    let code: string;
    let existingRoom;
    do {
      code = generateRoomCode();
      const result = await db.select().from(rooms).where(eq(rooms.code, code));
      existingRoom = result[0];
    } while (existingRoom);

    // Valider
    const validation = validateNewRoom({ code, name, maxPlayers });
    if (!validation.valid) {
      return new Response(
        JSON.stringify({ error: validation.errors }),
        { status: 400 }
      );
    }

    // Insérer
    const [newRoom] = await db
      .insert(rooms)
      .values(validation.data)
      .returning();

    return new Response(
      JSON.stringify({
        success: true,
        room: { ...newRoom, url: `/game/${newRoom.id}` },
      }),
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating room:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to create room' }),
      { status: 500 }
    );
  }
}