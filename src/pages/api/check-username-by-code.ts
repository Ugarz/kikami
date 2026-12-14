import type { APIContext } from 'astro';
import { db, rooms, roomParticipants } from '../../db';
import { eq } from 'drizzle-orm';

export const prerender = false;

export async function GET({ request }: APIContext): Promise<Response> {
  try {
    const url = new URL(request.url);
    const roomCode = url.searchParams.get('roomCode');
    const userName = url.searchParams.get('username');

    if (!roomCode || !userName) {
      return new Response(
        JSON.stringify({ error: 'Room code and username are required' }),
        { status: 400 }
      );
    }

    // Trouver la room par son code
    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, roomCode.toUpperCase()));

    if (!room) {
      return new Response(
        JSON.stringify({ 
          isSimilar: false,
          similarUsernames: [],
          message: null,
        }),
        { status: 200 }
      );
    }

    // Récupérer tous les participants de la room
    const participants = await db
      .select({ userName: roomParticipants.userName })
      .from(roomParticipants)
      .where(eq(roomParticipants.roomId, room.id));

    // Normaliser le username à vérifier
    const normalizedNewUsername = userName.toLowerCase();

    // Vérifier la similarité avec chaque pseudo existant
    const similarUsernames: string[] = [];
    for (const p of participants) {
      const normalizedExisting = p.userName.toLowerCase();
      
      // Éviter de comparer avec soi-même
      if (normalizedExisting === normalizedNewUsername) continue;
      
      // Calculer la similarité
      const similarity = calculateSimilarity(normalizedNewUsername, normalizedExisting);
      
      if (similarity >= 0.8) { // Seuil à 80%
        similarUsernames.push(p.userName);
      }
    }

    return new Response(
      JSON.stringify({
        isSimilar: similarUsernames.length > 0,
        similarUsernames,
        message: similarUsernames.length > 0 
          ? `Ce pseudo ressemble à: ${similarUsernames.join(', ')}`
          : null,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error checking username similarity by code:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to check username' }),
      { status: 500 }
    );
  }
}

/**
 * Calcule la similarité entre deux chaînes (0 à 1)
 * Utilise la distance de Levenshtein normalisée
 */
function calculateSimilarity(str1: string, str2: string): number {
  const maxLength = Math.max(str1.length, str2.length);
  if (maxLength === 0) return 1;
  
  const distance = levenshteinDistance(str1, str2);
  return 1 - (distance / maxLength);
}

/**
 * Distance de Levenshtein (nombre minimal d'opérations pour passer de str1 à str2)
 */
function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => 
    Array.from({ length: n + 1 }, () => 0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // suppression
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return dp[m][n];
}
