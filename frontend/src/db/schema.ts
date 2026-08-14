import {
  sqliteTable,
  text,
  integer,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/_relations";
import type { RoomStatus, TrackProvider } from "./types";

// ============================================
// 1. TABLES
// ============================================
export const rooms = sqliteTable("rooms", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  maxPlayers: integer("max_players").default(6),
  isAsync: integer("is_async", { mode: "boolean" }).default(false),
  status: text("status").default("CREATION" as RoomStatus),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`
  ),
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  roomId: text("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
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
export const roomsRelations = relations(rooms, ({ many }) => ({
  categories: many(categories),
}));

export const categoriesRelations = relations(categories, ({ one }) => ({
  room: one(rooms, {
    fields: [categories.roomId],
    references: [rooms.id],
  }),
}));

// ============================================
// 4. TYPES + EXPORT DU SCHÉMA
// ============================================
export type Room = typeof rooms.$inferSelect;
export type NewRoom = typeof rooms.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type TrackCache = typeof trackCache.$inferSelect;
export type NewTrackCache = typeof trackCache.$inferInsert;

// Export du schéma pour Drizzle ORM
export const schema = {
  rooms,
  categories,
  trackCache,
};