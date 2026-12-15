import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  check
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/_relations";
import type { RoomMode, RoomStatus, TrackProvider } from "./types";

// ============================================
// 1. TABLES
// ============================================
export const rooms = sqliteTable("rooms", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  maxPlayers: integer("max_players").default(6),
  timeLimit: integer("time_limit").notNull().default(120),
  currentRound: integer("current_round").notNull().default(-1),
  roundStartedAt: integer("round_started_at"),
  roundClosed: integer("round_closed", { mode: "boolean" }).notNull().default(false),
  roundOrder: text("round_order"),
  isAsync: integer("is_async", { mode: "boolean" }).default(false),
  status: text("status").$type<RoomStatus>().default("CREATION"),
  mode: text("mode").$type<RoomMode>().notNull().default("adult"),
  createdAt: integer("created_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`
  ),
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  roomId: text("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  label: text("label").notNull(),
}, (table) => ({
  roomSlugUnique: uniqueIndex("category_room_slug_unique").on(table.roomId, table.slug),
}));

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

export const roomParticipants = sqliteTable("room_participants", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  roomId: text("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull(),
  userId: text("user_id").notNull(),
  userName: text("user_name").notNull(),
  isHost: integer("is_host", { mode: "boolean" }).default(false),
  isReady: integer("is_ready", { mode: "boolean" }).notNull().default(false),
  resumeToken: text("resume_token").$defaultFn(() => `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "")),
  joinedAt: integer("joined_at", { mode: "timestamp" }).default(
    sql`(strftime('%s', 'now'))`
  ),
}, (table) => ({
  clientRoomUnique: uniqueIndex("client_room_unique").on(table.roomId, table.clientId),
  usernameRoomUnique: uniqueIndex("username_room_unique").on(table.roomId, table.userName),
}));

export const trackSubmissions = sqliteTable("track_submissions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  participantId: text("participant_id").notNull()
    .references(() => roomParticipants.id, { onDelete: "cascade" }),
  categoryId: text("category_id").notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  provider: text("provider").$type<"itunes">(),
  providerTrackId: text("provider_track_id"),
  artworkUrl: text("artwork_url"),
  previewSeconds: integer("preview_seconds").notNull().default(30),
}, (table) => ({
  participantCategoryUnique: uniqueIndex("submission_participant_category_unique")
    .on(table.participantId, table.categoryId),
  previewDurationCheck: check("submission_preview_seconds_check", sql`${table.previewSeconds} BETWEEN 10 AND 30`),
}));

export const roundAnswers = sqliteTable("round_answers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  submissionId: text("submission_id").notNull()
    .references(() => trackSubmissions.id, { onDelete: "cascade" }),
  participantId: text("participant_id").notNull()
    .references(() => roomParticipants.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  categoryId: text("category_id"),
  ownerId: text("owner_id"),
  points: integer("points").notNull().default(0),
}, (table) => ({
  answerUnique: uniqueIndex("round_answer_unique").on(table.submissionId, table.participantId),
}));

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
  participants: many(roomParticipants),
}));

export const categoriesRelations = relations(categories, ({ one }) => ({
  room: one(rooms, {
    fields: [categories.roomId],
    references: [rooms.id],
  }),
}));

export const roomParticipantsRelations = relations(roomParticipants, ({ one }) => ({
  room: one(rooms, {
    fields: [roomParticipants.roomId],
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

export type RoomParticipant = typeof roomParticipants.$inferSelect;
export type NewRoomParticipant = typeof roomParticipants.$inferInsert;

// Export du schéma pour Drizzle ORM
export const schema = {
  rooms,
  categories,
  trackCache,
  roomParticipants,
  trackSubmissions,
  roundAnswers,
};