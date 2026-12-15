import { and, eq, inArray } from 'drizzle-orm';
import { db, roomParticipants, roundAnswers, rooms, trackSubmissions } from '../db';
import type { Room } from '../db';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function parseOrder(room: Pick<Room, 'roundOrder'>): string[] {
  try {
    const order: unknown = JSON.parse(room.roundOrder ?? '[]');
    return Array.isArray(order) ? order.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function loadRound(tx: Tx | typeof db, room: Room) {
  const order = parseOrder(room);
  const submissionId = order[room.currentRound];
  if (!submissionId) return null;
  const [submission] = await tx.select().from(trackSubmissions).where(eq(trackSubmissions.id, submissionId));
  if (!submission) return null;
  const participants = await tx.select({ id: roomParticipants.id, userName: roomParticipants.userName })
    .from(roomParticipants).where(eq(roomParticipants.roomId, room.id)).orderBy(roomParticipants.joinedAt);
  const answers = await tx.select().from(roundAnswers).where(and(
    eq(roundAnswers.submissionId, submissionId),
    inArray(roundAnswers.participantId, participants.map((p) => p.id)),
  ));
  const expected = participants.filter((p) => p.id !== submission.participantId).length;
  const deadline = (room.roundStartedAt ?? 0) + room.timeLimit * 1000;
  const remainingMs = Math.max(0, deadline - Date.now());
  const revealed = remainingMs === 0 || room.roundClosed;
  return { order, submission, participants, answers, expected, remainingMs, revealed };
}

export async function advanceRound(tx: Tx, roomId: string): Promise<'ok' | 'invalid'> {
  const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
  if (room.status !== 'PLAYING') return 'invalid';
  const round = await loadRound(tx, room);
  if (!round?.revealed) return 'invalid';
  const last = room.currentRound + 1 >= round.order.length;
  await tx.update(rooms).set(last
    ? { status: 'FINISHED' }
    : { currentRound: room.currentRound + 1, roundStartedAt: Date.now(), roundClosed: false }).where(eq(rooms.id, roomId));
  return 'ok';
}
