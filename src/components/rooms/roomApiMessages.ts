const roomApiMessages: Record<string, string> = {
  'Room name is required': 'Le nom du salon est obligatoire.',
  'Room code and username are required': 'Le code du salon et le pseudo sont obligatoires.',
  'Room not found': 'Ce salon est introuvable.',
  'Room is full': 'Ce salon est complet.',
  'You are already in this room': 'Vous avez déjà rejoint ce salon.',
  'Username is required': 'Le pseudo est obligatoire.',
  'Username already taken in this room': 'Ce pseudo est déjà utilisé dans ce salon.',
  'Failed to create room': 'Impossible de créer le salon pour le moment.',
  'Failed to join room': 'Impossible de rejoindre le salon pour le moment.',
  'Failed to fetch rooms': 'Impossible de charger les salons pour le moment.',
  'Failed to fetch room': 'Impossible de charger ce salon pour le moment.',
  'Failed to delete room': 'Impossible de supprimer le salon pour le moment.',
  'Failed to update room': 'Impossible de modifier le salon pour le moment.',
  'Failed to remove participant': 'Impossible de retirer ce participant pour le moment.',
  'Cannot remove the host from the room': "L'hôte ne peut pas être retiré du salon.",
};

export function getRoomApiMessage(error: unknown, fallback: string): string {
  if (Array.isArray(error)) {
    const messages = error.filter((item): item is string => typeof item === 'string');
    return messages.length > 0 ? messages.join(' ') : fallback;
  }

  if (typeof error !== 'string') {
    return fallback;
  }

  return roomApiMessages[error] ?? error;
}
