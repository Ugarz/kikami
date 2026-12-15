export interface Pair {
  categoryId: string;
  ownerId: string;
}

// Tracks not yet revealed (current round included) that the given player could still be asked to guess.
export function remainingPairs(
  all: { id: string; categoryId: string; participantId: string }[],
  order: string[],
  currentRound: number,
  playerId: string,
): Pair[] {
  const pending = new Set(order.slice(currentRound));
  return all
    .filter((track) => pending.has(track.id) && track.participantId !== playerId)
    .map((track) => ({ categoryId: track.categoryId, ownerId: track.participantId }));
}

export function isValidGuess(pairs: Pair[], categoryId: string | null, ownerId: string | null): boolean {
  return pairs.some((pair) => (!categoryId || pair.categoryId === categoryId) && (!ownerId || pair.ownerId === ownerId))
    && (!categoryId || pairs.some((pair) => pair.categoryId === categoryId))
    && (!ownerId || pairs.some((pair) => pair.ownerId === ownerId));
}
