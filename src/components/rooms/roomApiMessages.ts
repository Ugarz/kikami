import { PLAYER_MAX, PLAYER_MIN, TIME_LIMIT_MAX, TIME_LIMIT_MIN } from '../../db/types';

const roomApiMessages: Record<string, string> = {
  'Invalid request body': 'La requête est invalide.',
  'Room name and host nickname are required (maximum 100 characters)': 'Le nom du salon et le pseudo sont obligatoires (100 caractères maximum).',
  [`Number of players must be between ${PLAYER_MIN} and ${PLAYER_MAX}`]: `Le nombre de joueurs doit être compris entre ${PLAYER_MIN} et ${PLAYER_MAX}.`,
  [`Round duration must be between ${TIME_LIMIT_MIN} and ${TIME_LIMIT_MAX} seconds`]: `La durée d’un tour doit être comprise entre ${TIME_LIMIT_MIN} et ${TIME_LIMIT_MAX} secondes.`,
  'All players must be ready': 'Tous les joueurs doivent être prêts.',
  'Failed to update readiness': 'Impossible de mettre à jour votre statut.',
  'Invalid room mode': 'Le mode de jeu est invalide.',
  'Some categories are not available in this mode': 'Certaines catégories ne sont pas disponibles dans ce mode.',
  'Round closed': 'Ce tour est terminé.',
  'Players are still answering': 'Tous les joueurs n’ont pas encore répondu.',
  'You cannot answer your own track': 'Vous ne pouvez pas répondre à votre propre morceau.',
  'Invalid answer': 'Votre réponse est invalide (100 caractères maximum).',
  'Failed to save answer': 'Impossible d’enregistrer votre réponse.',
  'Failed to advance round': 'Impossible de passer au tour suivant.',
  'Room is closed': 'Les inscriptions à ce salon sont fermées.',
  'Host access required': 'Seul l’hôte peut effectuer cette action.',
  'Participant access required': 'Vous ne participez plus à ce salon.',
  'Invalid room stage': 'Cette action n’est plus disponible à cette étape.',
  'At least two players are required': 'Il faut au moins deux participants.',
  'All players must complete every category': 'Chaque personne doit renseigner un morceau pour chaque catégorie.',
  'A title and artist are required (maximum 100 characters)': 'Le titre et l’artiste sont obligatoires (100 caractères maximum).',
  'Failed to save track': 'Impossible d’enregistrer le morceau.',
  'Select a valid music track': 'Sélectionnez un morceau dans les résultats.',
  'Preview duration must be 30 seconds': 'La durée de l’extrait est fixée à 30 secondes.',
  'Track title or artist is too long': 'Le titre ou l’artiste dépasse 100 caractères.',
  'Music service unavailable': 'Le service musical est indisponible. Réessayez.',
  'Music service rate limit reached': 'Le service musical a atteint sa limite de requêtes. Réessayez plus tard.',
  'Invalid music service response': 'Le service musical a renvoyé une réponse invalide.',
  'Preview unavailable': 'Cet extrait n’est pas disponible.',
  'Preview time elapsed': 'Le temps de lecture de cet extrait est écoulé.',
  'No preview for this older selection': 'Aucun extrait disponible pour cet ancien morceau.',
  'Failed to change room stage': 'Impossible de changer l’étape.',
  'Select at least one valid category (maximum 80 characters each)': 'Sélectionnez au moins une catégorie valide (80 caractères maximum par catégorie).',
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
  'Participant not found': 'Ce participant est introuvable.',
  'Cannot remove the host from the room': "L'hôte ne peut pas être retiré du salon.",
};

export function getRoomApiMessage(error: unknown, fallback: string): string {
  if (Array.isArray(error)) {
    const messages = error
      .filter((item): item is string => typeof item === 'string')
      .map((item) => roomApiMessages[item] ?? item);
    return messages.length > 0 ? messages.join(' ') : fallback;
  }

  if (typeof error !== 'string') {
    return fallback;
  }

  return roomApiMessages[error] ?? error;
}

export function getAudioPlaybackMessage(errorCode: number | null, supportsAac: boolean): string {
  if (errorCode === 4 && !supportsAac) {
    return 'Ce navigateur ne prend pas en charge les extraits iTunes. Ouvrez votre lien de reprise dans Firefox ou Chrome.';
  }
  if (errorCode === 2) return 'Impossible de télécharger cet extrait. Vérifiez votre connexion Internet.';
  if (errorCode === 3) return 'Le navigateur ne peut pas décoder cet extrait.';
  if (errorCode === 4) return 'Cet extrait est indisponible ou son format n’est pas pris en charge.';
  return 'Impossible de lire cet extrait.';
}
