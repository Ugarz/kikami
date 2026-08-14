import { DB_FILE_NAME } from "astro:env/server";
import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";

// ============================================
// VALIDATION
// ============================================
if (!DB_FILE_NAME) {
  throw new Error(
    "❌ DB_FILE_NAME must be defined in astro:env/server. " +
      "Expected format: file:/path/to/database.sqlite"
  );
}

// ============================================
// INITIALISATION
// ============================================
// Client libSQL pour SQLite local
const client = createClient({
  url: DB_FILE_NAME,
});

// Initialisation de Drizzle ORM
// Pour libSQL v1.0, utiliser la syntaxe avec client dans la config
export const db = drizzle({ client });

// ============================================
// UTILITAIRES
// ============================================
/**
 * Vérifie que la connexion à la base de données fonctionne.
 * Utile pour le debugging ou les health checks.
 */
export async function checkDbConnection(): Promise<boolean> {
  try {
    await client.execute("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

// ============================================
// EXPORTS
// ============================================
// Ré-exportation des tables, types et indexes
export * from "./schema";
export * from "./types";
export * from "./validators";

// Exporter le client pour un accès direct si nécessaire
export { client };

