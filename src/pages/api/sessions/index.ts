import { Timestamp } from 'firebase-admin/firestore';
import { appUrl, handle, json } from '../../../lib/server/api';
import { requireUser } from '../../../lib/server/auth';
import { db } from '../../../lib/server/firebase-admin';
import { enforceRateLimit } from '../../../lib/server/rate-limit';
import { newSessionId } from '../../../lib/server/sessions';
import { createSessionSchema, parseBody } from '../../../lib/server/validation';

export const prerender = false;

export const POST = ({ request }: { request: Request }) =>
  handle(async () => {
    const user = await requireUser(request);
    await enforceRateLimit('create', user.uid, 10);

    const input = createSessionSchema.parse(await parseBody(request));
    const id = newSessionId();
    const now = Timestamp.now();

    const sessionRef = db().collection('sessions').doc(id);
    const adminRef = sessionRef.collection('participants').doc(user.uid);

    // Batch: se crea la sesión y se anota al admin como participante #1.
    // El adminCUENTA dentro del máximo, por eso participantCount arranca en 1.
    await db()
      .batch()
      .set(sessionRef, {
        name: input.name,
        adminUid: user.uid,
        maxParticipants: input.maxParticipants,
        suggestedAmount: input.suggestedAmount,
        currency: input.currency,
        eventDate: input.eventDate ?? null,
        status: 'open',
        participantCount: 1,
        adminNotified: false,
        createdAt: now,
      })
      .set(adminRef, {
        displayName: input.adminName ?? user.name ?? 'Administrador',
        email: user.email ?? '',
        joinedAt: now,
        wishlist: [],
        wishlistUpdatedAt: null,
      })
      .commit();

    // El ID tiene 128 bits de entropía: no se puede enumerar ni adivinar.
    return json({ id, url: `${appUrl(request)}/s/${id}` }, 201);
  });
