const CLIENT_COOKIE_NAME = 'kikami_client_id';
const CLIENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

/**
 * Récupère ou crée un clientId à partir des cookies de la requête
 * Retourne un tuple: [clientId, needsSetCookie]
 * Si needsSetCookie est true, il faut appeler getClientIdCookie dans la réponse
 */
export function getOrCreateClientId(request: Request): [string, boolean] {
  const cookieHeader = request.headers.get('Cookie');
  const cookies = parseCookies(cookieHeader || '');
  
  let clientId = cookies[CLIENT_COOKIE_NAME];
  let needsSetCookie = false;
  
  if (!clientId) {
    clientId = crypto.randomUUID();
    needsSetCookie = true;
  }
  
  return [clientId, needsSetCookie];
}

/**
 * Génère le header Set-Cookie pour le clientId
 */
export function getClientIdCookie(clientId: string): string {
  return `${CLIENT_COOKIE_NAME}=${clientId}; Path=/; Max-Age=${CLIENT_COOKIE_MAX_AGE}; SameSite=Lax; HttpOnly`;
}

/**
 * Parse une chaîne de cookies en objet
 */
function parseCookies(cookieString: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieString) return cookies;
  
  cookieString.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    const name = parts[0]?.trim();
    const value = parts.slice(1).join('=').trim();
    if (name) {
      cookies[name] = value;
    }
  });
  return cookies;
}
