import { randomInt } from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';
import type { QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { ApiError, appUrl, handle, json } from '../../../../lib/server/api';
import { requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { notifyParticipantDraw } from '../../../../lib/server/mailer';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
import { sessionIdSchema } from '../../../../lib/server/validation';

export const prerender = false;

export const POST = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const user = await requireUser(request);
    const id = sessionIdSchema.parse(params.id ?? '');
    await enforceRateLimit('draw', `${user.uid}:${id}`, 5);

    const sessionRef = db().doc(`sessions/${id}`);
    const participantsQuery = sessionRef.collection('participants');

    const participants = await db().runTransaction(async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) throw new ApiError(404, 'No encontramos esa sesión.');
      const session = sessionSnap.data()!;

      // SEGURIDAD: solo el creador puede sortear, y solo una vez.
      if (session.adminUid !== user.uid) {
        throw new ApiError(403, 'Solo el administrador puede iniciar el sorteo.');
      }
      if (session.status === 'drawn') throw new ApiError(409, 'El sorteo ya se hizo. 🎉');
      if (session.status !== 'full') {
        throw new ApiError(409, 'Faltan participantes para poder sortear.');
      }

      const docs = (await tx.get(participantsQuery)).docs as QueryDocumentSnapshot[];
      if (docs.length < 3) throw new ApiError(409, 'Se necesitan al menos 3 participantes.');

      // Fisher-Yates con crypto.randomInt: no sesgo y criptográficamente aleatorio.
      const shuffled = [...docs];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = randomInt(0, i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
      }

      // Un único ciclo circular: nadie se regala a sí mismo y el último le regala al primero.
      shuffled.forEach((giver, index) => {
        const receiver = shuffled[(index + 1) % shuffled.length]!;
        tx.set(sessionRef.collection('assignments').doc(giver.id), {
          receiverUid: receiver.id,
          receiverName: String(receiver.data()?.displayName ?? 'Participante'),
          drawnAt: Timestamp.now(),
        });
      });

      tx.update(sessionRef, { status: 'drawn', drawnAt: Timestamp.now() });
      return { docs, sessionName: String(session.name ?? 'Amigo Invisible') };
    });

    // Los emails NO incluyen el nombre del amigo asignado: solo invitan a entrar a la app.
    await Promise.allSettled(
      participants.docs.map(async (doc) => {
        const to = String(doc.data()?.email ?? '');
        if (!to) return;
        await notifyParticipantDraw({
          to,
          displayName: String(doc.data()?.displayName ?? 'Participante'),
          sessionName: participants.sessionName,
          url: `${appUrl(request)}/s/${id}`,
          hasWishlist: Array.isArray(doc.data()?.wishlist) && (doc.data()?.wishlist as unknown[]).length > 0,
        });
      }),
    );

    // Respuesta mínima: el admin NUNCA recibe asignaciones de otros usuarios.
    return json({ ok: true, count: participants.docs.length });
  });
