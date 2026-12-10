import { ApiError, handle, json } from '../../../../lib/server/api';
import { optionalUser, requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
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

// El admin puede ajustar la capacidad después de crear la sesión, por ejemplo
// si el grupo creció o si alguien avisó que no puede sumarse.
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
        throw new ApiError(409, 'No se puede cambiar la cantidad después del sorteo.');
      }

      const current = Number(session.participantCount ?? 0);
      if (input.maxParticipants < current) {
        throw new ApiError(
          400,
          `Ya hay ${current} participantes anotados. Elegí un número mayor o igual.`,
        );
      }

      // Si baja el máximo hasta el cupo actual, el grupo queda completo; si lo
      // sube, vuelve a abrirse para nuevos invitados.
      const status = current >= input.maxParticipants ? 'full' : 'open';
      const update: Record<string, unknown> = {
        maxParticipants: input.maxParticipants,
        status,
      };
      // Al reabrir un grupo que ya había avisado "completo", permitimos que el
      // próximo llenado vuelva a mandar el mail al admin.
      if (status === 'open' && session.status === 'full') update.adminNotified = false;

      tx.update(sessionRef, update);
      return { maxParticipants: input.maxParticipants, participantCount: current, status };
    });

    return json({ ok: true, ...result });
  });
