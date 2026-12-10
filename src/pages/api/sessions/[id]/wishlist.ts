import { Timestamp } from 'firebase-admin/firestore';
import { ApiError, handle, json } from '../../../../lib/server/api';
import { requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
import { parseBody, sessionIdSchema, wishlistSchema } from '../../../../lib/server/validation';

export const prerender = false;

export const PUT = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const user = await requireUser(request);
    const id = sessionIdSchema.parse(params.id ?? '');
    await enforceRateLimit('wishlist', `${user.uid}:${id}`, 20);

    const input = wishlistSchema.parse(await parseBody(request));
    const sessionRef = db().doc(`sessions/${id}`);
    if (!(await sessionRef.get()).exists) throw new ApiError(404, 'No encontramos esa sesión.');

    const participantRef = sessionRef.collection('participants').doc(user.uid);
    if (!(await participantRef.get()).exists) {
      throw new ApiError(403, 'Primero tenés que unirte al grupo para cargar tu lista.');
    }

    // Firestore rechaza `undefined`: guardamos solo los campos que existen.
    const items = input.items.map((item) =>
      item.url ? { text: item.text, url: item.url } : { text: item.text },
    );

    // Se puede editar antes y después del sorteo: el regalador lo ve en tiempo real.
    await participantRef.update({ wishlist: items, wishlistUpdatedAt: Timestamp.now() });
    return json({ ok: true });
  });
