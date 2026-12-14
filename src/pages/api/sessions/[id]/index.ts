import { Timestamp } from 'firebase-admin/firestore';
import { ApiError, appUrl, handle, json } from '../../../../lib/server/api';
import { optionalUser, requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { notifyParticipantDraw } from '../../../../lib/server/mailer';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
import { assignParticipants } from '../../../../lib/server/draw';
import { getPublicSession } from '../../../../lib/server/sessions';
import { parseBody, sessionIdSchema, updateSessionSchema } from '../../../../lib/server/validation';

export const prerender = false;

export const GET = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const id = sessionIdSchema.parse(params.id ?? '');
    const user = await optionalUser(request);
    const session = await getPublicSession(id, user);
    return json(session);
  });

export const PATCH = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const user = await requireUser(request);
    const id = sessionIdSchema.parse(params.id ?? '');
    await enforceRateLimit('update', `${user.uid}:${id}`, 30);

    const input = updateSessionSchema.parse(await parseBody(request));
    const sessionRef = db().doc(`sessions/${id}`);

    const result = await db().runTransaction(async (tx) => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists) throw new ApiError(404, 'No encontramos esa sesión.');
      const session = snap.data()!;

      if (session.adminUid !== user.uid) {
        throw new ApiError(403, 'Solo el administrador puede editar la sesión.');
      }
      if (session.status === 'drawn') {
        throw new ApiError(409, 'No se puede editar la sesión después del sorteo.');
      }

      const current = Number(session.participantCount ?? 0);
      const update: Record<string, unknown> = {};
      if (input.suggestedAmount !== undefined) update.suggestedAmount = input.suggestedAmount;

      let drawnParticipants: Array<{ displayName: string; email: string; hasWishlist: boolean }> = [];
      let sessionName = String(session.name ?? 'Amigo Invisible');

      if (input.maxParticipants !== undefined) {
        if (input.maxParticipants < current) {
          throw new ApiError(400, `Ya hay ${current} participantes anotados. Elegí un número mayor o igual.`);
        }
        update.maxParticipants = input.maxParticipants;

        if (current === input.maxParticipants) {
          const docs = (await tx.get(sessionRef.collection('participants'))).docs;
          if (docs.length !== current) {
            throw new ApiError(409, 'No pudimos verificar todos los participantes. Actualizá e intentá nuevamente.');
          }
          assignParticipants(
            tx,
            sessionRef,
            docs.map((doc) => ({
              uid: doc.id,
              displayName: String(doc.data()?.displayName ?? 'Participante'),
            })),
          );
          update.status = 'drawn';
          update.drawnAt = Timestamp.now();
          drawnParticipants = docs.map((doc) => ({
            displayName: String(doc.data()?.displayName ?? 'Participante'),
            email: String(doc.data()?.email ?? ''),
            hasWishlist: Array.isArray(doc.data()?.wishlist) && doc.data()?.wishlist.length > 0,
          }));
        } else {
          update.status = 'open';
        }
      }

      tx.update(sessionRef, update);
      return { update, drawnParticipants, sessionName };
    });

    if (result.drawnParticipants.length) {
      await Promise.allSettled(
        result.drawnParticipants.map(async (participant) => {
          if (!participant.email) return;
          await notifyParticipantDraw({
            to: participant.email,
            displayName: participant.displayName,
            sessionName: result.sessionName,
            url: `${appUrl(request)}/s/${id}`,
            hasWishlist: participant.hasWishlist,
          });
        }),
      );
    }

    return json({ ok: true, ...result.update });
  });
