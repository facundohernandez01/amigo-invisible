import { ZodError } from 'zod';
import { serverEnv } from './env';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return json({ error: error.message }, error.status);
  }
  if (error instanceof ZodError) {
    // Devolvemos solo el primer problema para no filtrar la estructura interna.
    return json({ error: error.issues[0]?.message ?? 'Datos inválidos.' }, 400);
  }
  // No logueamos el objeto completo: podría contener datos sensibles del request.
  console.error('[api] error inesperado:', error instanceof Error ? error.message : 'desconocido');
  return json({ error: 'Ups, algo salió mal. Probá de nuevo en un momento.' }, 500);
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    return errorResponse(error);
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim().slice(0, 64);
  return (request.headers.get('x-real-ip') ?? 'unknown').slice(0, 64);
}

export function appUrl(request: Request): string {
  const configured = serverEnv('APP_URL');
  const base = configured?.replace(/\/$/, '') || new URL(request.url).origin;
  return base.replace(/\/$/, '');
}
