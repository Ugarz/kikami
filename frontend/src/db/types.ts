// ============================================
// TYPES PARTAGÉS POUR LE SCHÉMA DE BASE DE DONNÉES
// ============================================

// Statuts possibles pour un lobby
export type LobbyStatus = "LOBBY" | "SUBMISSION" | "PLAYING" | "FINISHED";

// Fournisseurs de tracks supportés
export type TrackProvider = "spotify" | "itunes" | "sonovault" | "musicbrainz";

// ============================================
// CONSTANTES DE VALIDATION
// ============================================

// Longueur du code de lobby (ex: "KIKA")
export const LOBBY_CODE_LENGTH = 4;

// Longueur standard d'un ISRC (International Standard Recording Code)
export const ISRC_LENGTH = 12;

// Longueur maximale pour un hash de requête (SHA256 = 64 chars)
export const QUERY_HASH_MAX_LENGTH = 64;

// Nombre minimum et maximum de joueurs par lobby
export const PLAYER_MIN = 2;
export const PLAYER_MAX = 20;

// Longueur maximale pour les noms et labels
export const NAME_MAX_LENGTH = 100;
export const LABEL_MAX_LENGTH = 50;

// Longueur maximale pour les URLs
export const URL_MAX_LENGTH = 512;
