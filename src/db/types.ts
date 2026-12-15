// ============================================
// TYPES PARTAGÉS POUR LE SCHÉMA DE BASE DE DONNÉES
// ============================================

// Room Status
export type RoomStatus = "CREATION" | "SUBMISSION" | "PLAYING" | "FINISHED";

// Room mode: kids rooms only get categories suitable for all ages
export type RoomMode = "adult" | "kids";
export const ROOM_MODES: readonly RoomMode[] = ["adult", "kids"];

// Music Providers
export type TrackProvider = "spotify" | "deezer" | "itunes" | "sonovault" | "musicbrainz";

// ============================================
// CONSTANTES DE VALIDATION
// ============================================

// Room code length (ex: "KIKA")
export const ROOM_CODE_LENGTH = 4;

// Longueur standard d'un ISRC (International Standard Recording Code)
export const ISRC_LENGTH = 12;

// Longueur maximale pour un hash de requête (SHA256 = 64 chars)
export const QUERY_HASH_MAX_LENGTH = 64;

// Nombre minimum et maximum de joueurs par room
export const PLAYER_MIN = 2;
export const PLAYER_MAX = 20;

// Longueur maximale pour les noms et labels
export const NAME_MAX_LENGTH = 100;
export const LABEL_MAX_LENGTH = 80;

// Longueur maximale pour les URLs
export const URL_MAX_LENGTH = 512;

// Durée d'un tour (secondes)
export const TIME_LIMIT_MIN = 30;
export const TIME_LIMIT_DEFAULT = 120;
export const TIME_LIMIT_MAX = 300;
