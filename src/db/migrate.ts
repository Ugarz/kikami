import { db } from "./index";
import { migrate } from "drizzle-orm/libsql/migrator";

/**
 * Applique les migrations pour créer les tables si elles n'existent pas.
 * À exécuter une fois au démarrage de l'application ou via un script dédié.
 */
export async function runMigrations() {
  try {
    await migrate(db, {
      migrationsFolder: "./drizzle",
    });
    console.log("✅ Migrations appliquées avec succès");
  } catch (error) {
    console.error("❌ Erreur lors des migrations :", error);
    throw error;
  }
}

/**
 * Script d'initialisation alternative pour créer les tables manuellement
 * (utile si vous ne voulez pas utiliser drizzle-kit)
 */
export async function initDatabase() {
  const client = db.$client;

  await client.execute(`
    CREATE TABLE IF NOT EXISTS lobbies (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      max_players INTEGER DEFAULT 6,
      is_async INTEGER DEFAULT 0,
      status TEXT DEFAULT 'CREATION' CHECK(status IN ('CREATION', 'SUBMISSION', 'PLAYING', 'FINISHED')),
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      room_id TEXT NOT NULL,
      label TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES lobbies(id) ON DELETE CASCADE
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS track_cache (
      id TEXT PRIMARY KEY,
      query_hash TEXT NOT NULL UNIQUE,
      isrc TEXT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      cover_url TEXT,
      preview_url TEXT,
      provider TEXT DEFAULT 'spotify',
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );
  `);

  console.log("✅ Base de données initialisée avec succès");
}

// Exécuter l'initialisation si ce fichier est lancé directement
initDatabase().catch(console.error);
