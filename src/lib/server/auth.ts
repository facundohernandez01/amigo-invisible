import { adminAuth } from './firebase-admin';
import { ApiError } from './api';
import { serverEnv } from './env';

export interface AuthUser {
  uid: string;
  name?: string;
  email?: string;
}

// Diagnóstico temporal en desarrollo: nunca expone el token ni datos personales.
export interface VerifyDebug {
  code: string;
  message?: string;
  iss?: string;
  aud?: string;
}
export let lastVerifyError: VerifyDebug | null = null;

// SEGURIDAD: TODOS los endpoints (salvo el GET público de sesión) llaman a
// requireUser. verifyIdToken valida firma, expiración, iss y aud con Admin SDK.
export async function verifyToken(token: string): Promise<AuthUser | null> {
  lastVerifyError = null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return {
      uid: decoded.uid,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      email: typeof decoded.email === 'string' ? decoded.email : undefined,
    };
  } catch (error) {
    // Nunca logueamos el token ni datos personales. Solo el código y los
    // claims de audiencia/emisor (no secretos) para detectar proyecto distinto.
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'desconocido';
    let claims: { iss?: string; aud?: string } = {};
    try {
      claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'));
    } catch {
      // Token no legible: no hay claims para mostrar.
    }
    const message = error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200);
    lastVerifyError = { code, message, iss: claims.iss, aud: claims.aud };
    console.warn('[auth] verifyIdToken falló:', code, 'proyecto esperado:', serverEnv('PUBLIC_FIREBASE_PROJECT_ID'));
    console.warn('[auth] mensaje:', message);
    console.warn('[auth] token iss:', claims.iss, 'aud:', claims.aud);
    return null;
  }
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

export async function requireUser(request: Request): Promise<AuthUser> {
  const token = bearerToken(request);
  if (!token) throw new ApiError(401, 'Iniciá sesión con Google para continuar.');
  const user = await verifyToken(token);
  if (!user) throw new ApiError(401, 'Tu sesión venció. Ingresá de nuevo con Google.');
  return user;
}

// Para el endpoint público: si hay token se usa para calcular flags del usuario,
// si no hay token (o es inválido) se devuelve la información pública igualmente.
export async function optionalUser(request: Request): Promise<AuthUser | null> {
  const token = bearerToken(request);
  return token ? verifyToken(token) : null;
}
