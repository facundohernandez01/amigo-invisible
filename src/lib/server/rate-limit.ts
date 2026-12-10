import { Timestamp } from 'firebase-admin/firestore';
import { ApiError } from './api';
import { db } from './firebase-admin';

// Rate limit basado en Firestore (no en memoria): funciona aunque Vercel levante
// varias instancias de la misma Serverless Function.
// Para producción se recomienda configurar una política TTL de Firestore sobre
// el campo `expiresAt` de la colección `rateLimits`.
export async function enforceRateLimit(
  action: 'create' | 'join' | 'wishlist' | 'draw' | 'update',
  identity: string,
  limit: number,
  windowMs = 60_000,
): Promise<void> {
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const safeIdentity = identity.replace(/[^A-Za-z0-9_:-]/g, '_').slice(0, 80);
  const ref = db().collection('rateLimits').doc(`${action}:${safeIdentity}:${bucket}`);

  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data()?.count ?? 0) : 0;
    if (count >= limit) {
      throw new ApiError(429, 'Demasiados intentos seguidos. Esperá un minuto y probá de nuevo.');
    }
    tx.set(ref, {
      count: count + 1,
      action,
      expiresAt: Timestamp.fromMillis(now + windowMs),
    });
  });
}
