import {
  sqliteTable,
  text,
  integer,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/_relations";
import type { LobbyStatus, TrackProvider } from "./types";

// ============================================
// 1. TABLES
// ============================================
export const lobbies = sqliteTable("lobbies", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  maxPlayers: integer("max_players").default(6),
  isAsync: integer("is_async", { mode: "boolean" }).default(false),
  status: text("status").default("LOBBY" as LobbyStatus),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`
  ),
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  lobbyId: text("lobby_id")
    .notNull()
    .references(() => lobbies.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
});

export const trackCache = sqliteTable("track_cache", {
  id: text("id").primaryKey(),
  queryHash: text("query_hash").notNull().unique(),
  isrc: text("isrc"),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  coverUrl: text("cover_url"),
  previewUrl: text("preview_url"),
  provider: text("provider").default("spotify" as TrackProvider),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`
  ),
});

// ============================================
// 2. INDEXES (gérés via drizzle-kit ou migrations)
// ============================================
// Les indexes sont créés automatiquement pour primaryKey, unique, et references
// Pour des indexes personnalisés, utilise drizzle-kit ou des migrations manuelles

// ============================================
// 3. RELATIONS
// ============================================
export const lobbiesRelations = relations(lobbies, ({ many }) => ({
  categories: many(categories),
}));

export const categoriesRelations = relations(categories, ({ one }) => ({
  lobby: one(lobbies, {
    fields: [categories.lobbyId],
    references: [lobbies.id],
  }),
}));

// ============================================
// 4. TYPES + EXPORT DU SCHÉMA
// ============================================
export type Lobby = typeof lobbies.$inferSelect;
export type NewLobby = typeof lobbies.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type TrackCache = typeof trackCache.$inferSelect;
export type NewTrackCache = typeof trackCache.$inferInsert;

// Export du schéma pour Drizzle ORM
export const schema = {
  lobbies,
  categories,
  trackCache,
};