import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async ({ request }, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) {
      return Response.json({ error: 'Invalid request origin' }, { status: 403 });
    }
    if (['POST', 'PATCH', 'PUT'].includes(request.method)
      && !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return Response.json({ error: 'Expected JSON' }, { status: 415 });
    }
  }
  return next();
});
