import type { APIContext } from 'astro';
import { eq } from 'drizzle-orm';
import { db, roomParticipants, rooms } from '../../db';
import { restoreIdentity, setLastRoom } from '../../utils/identity';

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
  const token = context.params.token ?? '';
  const [row] = token ? await db.select({ clientId: roomParticipants.clientId, code: rooms.code, roomId: rooms.id })
    .from(roomParticipants).innerJoin(rooms, eq(rooms.id, roomParticipants.roomId))
    .where(eq(roomParticipants.resumeToken, token)) : [];
  if (!row) return context.redirect('/join', 302);
  restoreIdentity(context, row.clientId);
  setLastRoom(context, row.roomId);
  return context.redirect(`/room/${row.code}`, 302);
}
