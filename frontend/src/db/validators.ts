import {
  LOBBY_CODE_LENGTH,
  ISRC_LENGTH,
  QUERY_HASH_MAX_LENGTH,
  NAME_MAX_LENGTH,
  LABEL_MAX_LENGTH,
  URL_MAX_LENGTH,
  PLAYER_MIN,
  PLAYER_MAX,
} from "./types";

// ============================================
// VALIDATEURS POUR LES DONNÉES
// À utiliser avant les insert/update pour garantir la cohérence
// ============================================

/**
 * Valide un code de lobby : doit faire LOBBY_CODE_LENGTH caractères
 * et contenir uniquement des caractères alphanumériques.
 */
export function validateLobbyCode(code: string): { valid: boolean; error?: string } {
  if (code.length !== LOBBY_CODE_LENGTH) {
    return {
      valid: false,
      error: `Le code doit faire exactement ${LOBBY_CODE_LENGTH} caractères`,
    };
  }
  if (!/^[A-Z0-9]+$/i.test(code)) {
    return {
      valid: false,
      error: "Le code ne doit contenir que des lettres et des chiffres",
    };
  }
  return { valid: true };
}

/**
 * Valide et clamp le nombre de joueurs entre PLAYER_MIN et PLAYER_MAX.
 */
export function validateMaxPlayers(players: number | undefined | null): number {
  if (players === undefined || players === null) return 6;
  return Math.max(PLAYER_MIN, Math.min(players, PLAYER_MAX));
}

/**
 * Valide un code ISRC : doit faire ISRC_LENGTH caractères ou null.
 */
export function validateISRC(isrc: string | null): { valid: boolean; error?: string } {
  if (isrc === null) {
    return { valid: true };
  }
  if (isrc.length !== ISRC_LENGTH) {
    return {
      valid: false,
      error: `Un ISRC doit faire exactement ${ISRC_LENGTH} caractères`,
    };
  }
  return { valid: true };
}

/**
 * Valide un hash de requête : doit faire au maximum QUERY_HASH_MAX_LENGTH caractères.
 */
export function validateQueryHash(hash: string): { valid: boolean; error?: string } {
  if (hash.length > QUERY_HASH_MAX_LENGTH) {
    return {
      valid: false,
      error: `Le hash ne doit pas dépasser ${QUERY_HASH_MAX_LENGTH} caractères`,
    };
  }
  return { valid: true };
}

/**
 * Valide un nom : doit faire au maximum NAME_MAX_LENGTH caractères et ne pas être vide.
 */
export function validateName(name: string): { valid: boolean; error?: string } {
  if (!name.trim()) {
    return { valid: false, error: "Le nom ne peut pas être vide" };
  }
  if (name.length > NAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `Le nom ne doit pas dépasser ${NAME_MAX_LENGTH} caractères`,
    };
  }
  return { valid: true };
}

/**
 * Valide un label : doit faire au maximum LABEL_MAX_LENGTH caractères et ne pas être vide.
 */
export function validateLabel(label: string): { valid: boolean; error?: string } {
  if (!label.trim()) {
    return { valid: false, error: "Le label ne peut pas être vide" };
  }
  if (label.length > LABEL_MAX_LENGTH) {
    return {
      valid: false,
      error: `Le label ne doit pas dépasser ${LABEL_MAX_LENGTH} caractères`,
    };
  }
  return { valid: true };
}

/**
 * Valide une URL : doit faire au maximum URL_MAX_LENGTH caractères.
 */
export function validateUrl(url: string | null): { valid: boolean; error?: string } {
  if (url === null) {
    return { valid: true };
  }
  if (url.length > URL_MAX_LENGTH) {
    return {
      valid: false,
      error: `L'URL ne doit pas dépasser ${URL_MAX_LENGTH} caractères`,
    };
  }
  return { valid: true };
}

// ============================================
// FONCTIONS DE VALIDATION COMPLÈTES POUR LES TABLES
// ============================================

// ✅ Corriger l'import circulaire: importer les tables et extraire les types
import { lobbies, categories, trackCache } from "./schema";

type NewLobby = typeof lobbies.$inferInsert;
type NewCategory = typeof categories.$inferInsert;
type NewTrackCache = typeof trackCache.$inferInsert;

/**
 * Valide un nouvel objet Lobby avant insertion.
 */
export function validateNewLobby(input: Omit<NewLobby, "id" | "createdAt">): {
  valid: boolean;
  data: NewLobby;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // Valider le code
  const codeValidation = validateLobbyCode(input.code);
  if (!codeValidation.valid) {
    errors.code = codeValidation.error!;
  }

  // Valider le nom
  const nameValidation = validateName(input.name);
  if (!nameValidation.valid) {
    errors.name = nameValidation.error!;
  }

  // Valider maxPlayers
  if (input.maxPlayers !== undefined) {
    const clampedPlayers = validateMaxPlayers(input.maxPlayers);
    if (clampedPlayers !== input.maxPlayers) {
      errors.maxPlayers = `Doit être entre ${PLAYER_MIN} et ${PLAYER_MAX}`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, data: input as NewLobby, errors };
  }

  return {
    valid: true,
    data: {
      ...input,
      maxPlayers: input.maxPlayers !== undefined ? validateMaxPlayers(input.maxPlayers) : 6,
    } as NewLobby,
    errors: {},
  };
}

/**
 * Valide un nouvel objet Category avant insertion.
 */
export function validateNewCategory(input: Omit<NewCategory, "id">): {
  valid: boolean;
  data: NewCategory;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // Valider le label
  const labelValidation = validateLabel(input.label);
  if (!labelValidation.valid) {
    errors.label = labelValidation.error!;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, data: input as NewCategory, errors };
  }

  return { valid: true, data: input as NewCategory, errors: {} };
}

/**
 * Valide un nouvel objet TrackCache avant insertion.
 */
export function validateNewTrackCache(input: Omit<NewTrackCache, "id" | "createdAt">): {
  valid: boolean;
  data: NewTrackCache;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // Valider queryHash
  const hashValidation = validateQueryHash(input.queryHash);
  if (!hashValidation.valid) {
    errors.queryHash = hashValidation.error!;
  }

  // Valider isrc
  const isrcValidation = validateISRC(input.isrc ?? null);
  if (!isrcValidation.valid) {
    errors.isrc = isrcValidation.error!;
  }

  // Valider les URLs
  const coverUrlValidation = validateUrl(input.coverUrl ?? null);
  if (!coverUrlValidation.valid) {
    errors.coverUrl = coverUrlValidation.error!;
  }

  const previewUrlValidation = validateUrl(input.previewUrl ?? null);
  if (!previewUrlValidation.valid) {
    errors.previewUrl = previewUrlValidation.error!;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, data: input as NewTrackCache, errors };
  }

  return { valid: true, data: input as NewTrackCache, errors: {} };
}
