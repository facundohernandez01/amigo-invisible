import { randomBytes } from 'node:crypto';
import type { AuthUser } from './auth';
import type { PublicSession, SessionStatus, WishlistItem } from '../types';
import { ApiError } from './api';
import { db } from './firebase-admin';
import { sessionIdSchema } from './validation';

// 128 bits de entropía -> 22 caracteres base64url. No adivinable.
export function newSessionId(): string {
  return randomBytes(16).toString('base64url');
}

// El usuario ya fue verificado por el endpoint (o es null en la página pública).
export async function getPublicSession(
  idInput: string,
  user: AuthUser | null = null,
): Promise<PublicSession> {
  const id = sessionIdSchema.parse(idInput);
  const snap = await db().doc(`sessions/${id}`).get();
  if (!snap.exists) throw new ApiError(404, 'No encontramos esa sesión. Revisá el link.');

  const data = snap.data()!;
  const participantsSnap = await db().collection(`sessions/${id}/participants`).orderBy('joinedAt').get();
  const mine = user ? participantsSnap.docs.find((doc) => doc.id === user.uid) : undefined;
  const max = Number(data.maxParticipants ?? 0);
  const count = Number(data.participantCount ?? participantsSnap.size);
  const status = String(data.status ?? 'open') as SessionStatus;
  const myWishlist = mine?.data()?.wishlist as WishlistItem[] | undefined;

  return {
    id,
    name: String(data.name ?? 'Amigo Invisible'),
    maxParticipants: max,
    participantCount: count,
    spotsLeft: Math.max(0, max - count),
    suggestedAmount: Number(data.suggestedAmount ?? 0),
    currency: String(data.currency ?? 'ARS'),
    eventDate: typeof data.eventDate === 'string' ? data.eventDate : null,
    status,
    // Solo nombres: NUNCA emails ni wishlists de terceros.
    joinedNames: participantsSnap.docs.map((doc) => String(doc.data()?.displayName ?? 'Participante')),
    isAdmin: Boolean(user && user.uid === data.adminUid),
    isParticipant: Boolean(mine),
    hasWishlist: Array.isArray(myWishlist) && myWishlist.length > 0,
    myWishlist: mine && Array.isArray(myWishlist) ? myWishlist : undefined,
  };
}
