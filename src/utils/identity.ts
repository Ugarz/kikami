import type { APIContext } from 'astro';
import { eq } from 'drizzle-orm';
import { db, roomParticipants } from '../db';

const SESSION_COOKIE = 'kikami_session';
const LEGACY_COOKIE = 'kikami_client_id';
const LAST_ROOM_COOKIE = 'kikami_last_room';
const maxAge = 60 * 60 * 24 * 365;

export async function getIdentity(context: APIContext, create = false): Promise<string | null> {
  const { cookies, request } = context;
  const current = cookies.get(SESSION_COOKIE)?.value;
  if (current) return current;

  const legacy = cookies.get(LEGACY_COOKIE)?.value;
  if (!legacy && !create) return null;

  const clientId = crypto.randomUUID();
  if (legacy) {
    await db.update(roomParticipants).set({ clientId }).where(eq(roomParticipants.clientId, legacy));
    cookies.delete(LEGACY_COOKIE, { path: '/' });
  }
  cookies.set(SESSION_COOKIE, clientId, {
    httpOnly: true, sameSite: 'lax', secure: new URL(request.url).protocol === 'https:',
    path: '/', maxAge,
  });
  return clientId;
}

export function setLastRoom(context: APIContext, roomId: string): void {
  context.cookies.set(LAST_ROOM_COOKIE, roomId, {
    httpOnly: true, sameSite: 'lax', secure: new URL(context.request.url).protocol === 'https:',
    path: '/', maxAge,
  });
}

export function getLastRoom(context: APIContext): string | undefined {
  return context.cookies.get(LAST_ROOM_COOKIE)?.value;
}

export function restoreIdentity(context: APIContext, clientId: string): void {
  context.cookies.set(SESSION_COOKIE, clientId, {
    httpOnly: true, sameSite: 'lax', secure: new URL(context.request.url).protocol === 'https:',
    path: '/', maxAge,
  });
}
