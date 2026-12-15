import { db } from "../index";

/**
 * Migration: Ajout du champ clientId et contraintes uniques à room_participants
 * 
 * Cette migration:
 * 1. Ajoute la colonne client_id à room_participants
 * 2. Remplit client_id avec des UUID aléatoires pour les entrées existantes
 * 3. Met à jour user_name en lowercase
 * 4. Ajoute les contraintes uniques (roomId, clientId) et (roomId, userName)
 */
export async function migrateAddClientId() {
  const client = db.$client;

  try {
    console.log("🔄 Début de la migration: ajout de client_id à room_participants");

    // 1. Vérifier si la colonne client_id existe déjà
    const columns = await client.execute({
      sql: "PRAGMA table_info(room_participants)",
      args: [],
    });
    
    const hasClientId = columns.rows.some((col) => col.name === 'client_id');
    
    if (hasClientId) {
      console.log("✅ La colonne client_id existe déjà, migration déjà appliquée");
      return;
    }

    console.log("✅ La colonne client_id n'existe pas, application de la migration...");

    // 2. Ajouter la colonne client_id avec une valeur par défaut
    await client.execute(`
      ALTER TABLE room_participants ADD COLUMN client_id TEXT NOT NULL DEFAULT ''
    `);
    console.log("✅ Colonne client_id ajoutée");

    // 3. Mettre à jour les userName existants en lowercase
    await client.execute(`
      UPDATE room_participants SET user_name = LOWER(user_name)
    `);
    console.log("✅ userName mis à jour en lowercase");

    // 4. Générer des client_id uniques pour chaque ligne existante
    const participants = await client.execute({
      sql: "SELECT id FROM room_participants WHERE client_id = ''",
      args: [],
    });
    
    const rows = participants.rows;
    
    if (rows.length > 0) {
      console.log(`✅ Génération de ${rows.length} client_id...`);
      
      for (const row of rows) {
        if (typeof row.id !== "string") {
          throw new Error("Participant ID must be a string");
        }
        const clientId = crypto.randomUUID();
        await client.execute({
          sql: "UPDATE room_participants SET client_id = ? WHERE id = ?",
          args: [clientId, row.id],
        });
      }
      console.log("✅ Tous les client_id générés");
    }

    // 5. Maintenant créer une nouvelle table avec les contraintes
    // SQLite ne supporte pas ALTER TABLE ADD CONSTRAINT, donc on doit recréer la table
    
    console.log("✅ Création d'une nouvelle table avec contraintes...");
    
    await client.execute(`
      CREATE TABLE IF NOT EXISTS room_participants_new (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        room_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        is_host INTEGER DEFAULT 0,
        joined_at INTEGER DEFAULT (strftime('%s', 'now')),
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
        UNIQUE(room_id, client_id),
        UNIQUE(room_id, user_name)
      )
    `);
    console.log("✅ Nouvelle table créée avec contraintes");

    // 6. Copier les données
    await client.execute(`
      INSERT INTO room_participants_new (id, room_id, client_id, user_id, user_name, is_host, joined_at)
      SELECT id, room_id, client_id, user_id, user_name, is_host, joined_at FROM room_participants
    `);
    console.log("✅ Données copiées vers la nouvelle table");

    // 7. Supprimer l'ancienne table
    await client.execute(`DROP TABLE room_participants`);
    console.log("✅ Ancienne table supprimée");

    // 8. Renommer la nouvelle table
    await client.execute(`ALTER TABLE room_participants_new RENAME TO room_participants`);
    console.log("✅ Nouvelle table renommée");

    // 9. Recréer l'index sur room_id si nécessaire
    await client.execute(`
      CREATE INDEX IF NOT EXISTS idx_room_participants_room_id ON room_participants(room_id)
    `);
    console.log("✅ Index recréé");

    console.log("🎉 Migration terminée avec succès !");
    
  } catch (error) {
    console.error("❌ Erreur lors de la migration:", error);
    throw error;
  }
}

// Exécuter si ce fichier est lancé directement
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateAddClientId().catch(console.error);
}
