import type { APIContext } from 'astro';
import { eq } from 'drizzle-orm';
import { categories, customCategories, db, roomParticipants, rooms } from '../../db';
import { PLAYER_MAX, PLAYER_MIN, ROOM_CODE_LENGTH, TIME_LIMIT_DEFAULT, TIME_LIMIT_MAX, TIME_LIMIT_MIN } from '../../db/types';
import { validateName, validateNewRoom } from '../../db/validators';
import { categoryKey, DEFAULT_CATEGORY_DEFS, isAllowedInMode, normalizeCategories, parseMode } from '../../utils/categories';
import { getIdentity, setLastRoom } from '../../utils/identity';

export const prerender = false;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: ROOM_CODE_LENGTH }, () =>
    chars.charAt(Math.floor(Math.random() * chars.length))
  ).join('');
}

export async function POST(context: APIContext): Promise<Response> {
  const { request } = context;
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }
    throw error;
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const userName = typeof input.userName === 'string' ? input.userName.trim().toLowerCase() : '';
  const maxPlayers = input.maxPlayers;
  const mode = parseMode(input.mode);
  const timeLimit = input.timeLimit ?? TIME_LIMIT_DEFAULT;
  const selectedCategories = normalizeCategories(input.categories);

  if (!validateName(name).valid || !validateName(userName).valid) {
    return Response.json({ error: 'Room name and host nickname are required (maximum 100 characters)' }, { status: 400 });
  }
  if (typeof maxPlayers !== 'number' || !Number.isInteger(maxPlayers) || maxPlayers < PLAYER_MIN || maxPlayers > PLAYER_MAX) {
    return Response.json({ error: `Number of players must be between ${PLAYER_MIN} and ${PLAYER_MAX}` }, { status: 400 });
  }
  if (!mode) {
    return Response.json({ error: 'Invalid room mode' }, { status: 400 });
  }
  if (typeof timeLimit !== 'number' || !Number.isInteger(timeLimit) || timeLimit < TIME_LIMIT_MIN || timeLimit > TIME_LIMIT_MAX) {
    return Response.json({ error: `Round duration must be between ${TIME_LIMIT_MIN} and ${TIME_LIMIT_MAX} seconds` }, { status: 400 });
  }
  if (!selectedCategories) {
    return Response.json({ error: 'Select at least one valid category (maximum 50 characters each)' }, { status: 400 });
  }

  const defaults = new Map(DEFAULT_CATEGORY_DEFS.map((category) => [categoryKey(category.label), category]));
  const knownCustom = new Map((await db.select().from(customCategories)).map((category) => [category.key, category]));
  const blocked = selectedCategories.some((label) => {
    const known = defaults.get(categoryKey(label)) ?? knownCustom.get(categoryKey(label));
    return known ? !isAllowedInMode(known.audience, mode) : false;
  });
  if (blocked) {
    return Response.json({ error: 'Some categories are not available in this mode' }, { status: 400 });
  }

  try {
    let code: string;
    let existingRoom;
    do {
      code = generateRoomCode();
      [existingRoom] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.code, code));
    } while (existingRoom);

    const validation = validateNewRoom({ code, name, maxPlayers });
    if (!validation.valid) {
      return Response.json({ error: Object.values(validation.errors) }, { status: 400 });
    }

    const clientId = await getIdentity(context, true);
    if (!clientId) throw new Error('Failed to establish identity');
    const result = await db.transaction(async (tx) => {
      const [room] = await tx.insert(rooms).values({ ...validation.data, timeLimit, mode }).returning();
      const labels: string[] = [];
      for (const label of selectedCategories) {
        const key = categoryKey(label);
        const defaultLabel = defaults.get(key)?.label;
        if (defaultLabel) {
          labels.push(defaultLabel);
        } else {
          await tx.insert(customCategories).values({ key, label, audience: mode }).onConflictDoNothing();
          const [saved] = await tx.select().from(customCategories).where(eq(customCategories.key, key));
          if (!saved) throw new Error('Failed to save category');
          labels.push(saved.label);
        }
      }
      for (const label of labels) {
        await tx.insert(categories).values({ roomId: room.id, label });
      }
      const [participant] = await tx.insert(roomParticipants).values({
        roomId: room.id,
        clientId,
        userId: crypto.randomUUID(),
        userName,
        isHost: true,
      }).returning();
      return { room, participant };
    });

    setLastRoom(context, result.room.id);
    return Response.json({
      success: true,
      room: { id: result.room.id, code: result.room.code, url: `/room/${result.room.code}` },
      participantId: result.participant.id,
      userName: result.participant.userName,
      isHost: true,
    }, {
      status: 201,
    });
  } catch (error) {
    console.error('Error creating room:', error);
    return Response.json({ error: 'Failed to create room' }, { status: 500 });
  }
}
