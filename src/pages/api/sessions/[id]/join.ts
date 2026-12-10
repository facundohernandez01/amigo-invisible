import { Timestamp } from 'firebase-admin/firestore';
import { ApiError, appUrl, handle, json } from '../../../../lib/server/api';
import { requireUser } from '../../../../lib/server/auth';
import { adminAuth, db } from '../../../../lib/server/firebase-admin';
import { notifyAdminComplete } from '../../../../lib/server/mailer';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
import { joinSchema, parseBody, sessionIdSchema } from '../../../../lib/server/validation';

export const prerender = false;

export const POST = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const user = await requireUser(request);
    const id = sessionIdSchema.parse(params.id ?? '');
    await enforceRateLimit('join', `${user.uid}:${id}`, 15);

    const input = joinSchema.parse(await parseBody(request));
    const sessionRef = db().doc(`sessions/${id}`);
    const participantRef = sessionRef.collection('participants').doc(user.uid);

    // Transacción: evita superar el máximo aunque 20 personas hagan click juntas.
    const result = await db().runTransaction(async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) throw new ApiError(404, 'No encontramos esa sesión.');
      const session = sessionSnap.data()!;

      // Un mismo Google UID no puede unirse dos veces.
      if ((await tx.get(participantRef)).exists) {
        throw new ApiError(409, 'Ya estás en este grupo. ¡Relax! 🎁');
      }

      const status = String(session.status);
      if (status !== 'open') {
        throw new ApiError(
          409,
          status === 'drawn'
            ? 'El sorteo ya se hizo. Preguntale al administrador si podés sumarte a otro grupo.'
            : 'El grupo ya está completo. No quedan lugares.',
        );
      }

      const max = Number(session.maxParticipants);
      const current = Number(session.participantCount ?? 0);
      if (current >= max) throw new ApiError(409, 'El grupo ya está completo. No quedan lugares.');

      const nextCount = current + 1;
      const completed = nextCount >= max;
      const shouldNotify = completed && !session.adminNotified;

      const update: Record<string, unknown> = {
        participantCount: nextCount,
        status: completed ? 'full' : 'open',
      };
      // Idempotencia del mail: la marca se escribe EN LA MISMA transacción.
      if (shouldNotify) update.adminNotified = true;

      tx.set(participantRef, {
        displayName: input.displayName,
        email: user.email ?? '',
        joinedAt: Timestamp.now(),
        wishlist: [],
        wishlistUpdatedAt: null,
      });
      tx.update(sessionRef, update);

      return {
        completed,
        shouldNotify,
        adminUid: String(session.adminUid),
        sessionName: String(session.name),
        participantCount: nextCount,
      };
    });

    if (result.shouldNotify) {
      // Si el mail falla se loguea (sendMail ya lo maneja) y no rompe el flujo.
      try {
        const admin = await adminAuth().getUser(result.adminUid);
        if (admin.email) {
          await notifyAdminComplete({
            to: admin.email,
            adminName: admin.displayName ?? 'Admin',
            sessionName: result.sessionName,
            url: `${appUrl(request)}/s/${id}`,
            participantCount: result.participantCount,
          });
        }
      } catch (error) {
        console.error('[join] no se pudo avisar al admin:', error instanceof Error ? error.message : 'desconocido');
      }
    }

    return json({ ok: true, completed: result.completed, status: result.completed ? 'full' : 'open' });
  });
