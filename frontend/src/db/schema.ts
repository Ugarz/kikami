import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const usersTable = sqliteTable("users_table", {
  id: int().primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  age: int().notNull(),
  email: text().notNull().unique(),
});

export const trackCache = sqliteTable('track_cache', {
  id: text('id').primaryKey(), // UUID ou ISRC si disponible
  queryHash: text('query_hash').notNull().unique(), // ex: MD5("bohemian rhapsody queen")
  isrc: text('isrc'),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  coverUrl: text('cover_url'),
  previewUrl: text('preview_url'),
  provider: text('provider').notNull(), // 'itunes' | 'sonovault' | 'musicbrainz'
  createdAt: int('created_at', { mode: 'timestamp' }).notNull()
});