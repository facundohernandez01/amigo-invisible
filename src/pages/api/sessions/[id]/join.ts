import { Timestamp } from 'firebase-admin/firestore';
import { ApiError, appUrl, handle, json } from '../../../../lib/server/api';
import { requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { notifyParticipantDraw } from '../../../../lib/server/mailer';
import { enforceRateLimit } from '../../../../lib/server/rate-limit';
import { assignParticipants } from '../../../../lib/server/draw';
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

    const result = await db().runTransaction(async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) throw new ApiError(404, 'No encontramos esa sesión.');
      const session = sessionSnap.data()!;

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
      if (max % 2 !== 0) {
        throw new ApiError(409, 'Este grupo tiene un cupo impar. Pedile al administrador que lo ajuste a un número par antes de continuar.');
      }
      if (current >= max) throw new ApiError(409, 'El grupo ya está completo. No quedan lugares.');

      const existing = (await tx.get(sessionRef.collection('participants'))).docs;
      if (existing.length !== current) {
        throw new ApiError(409, 'Estamos verificando los participantes del grupo. Actualizá e intentá nuevamente.');
      }

      const nextCount = current + 1;
      const completed = nextCount === max;
      const allParticipants = [
        ...existing.map((doc) => ({
          uid: doc.id,
          displayName: String(doc.data()?.displayName ?? 'Participante'),
        })),
        { uid: user.uid, displayName: input.displayName },
      ];

      tx.set(participantRef, {
        displayName: input.displayName,
        email: user.email ?? '',
        joinedAt: Timestamp.now(),
        wishlist: [],
        wishlistUpdatedAt: null,
      });

      if (completed) assignParticipants(tx, sessionRef, allParticipants);

      tx.update(sessionRef, {
        participantCount: nextCount,
        status: completed ? 'drawn' : 'open',
        ...(completed ? { drawnAt: Timestamp.now() } : {}),
      });

      return {
        completed,
        sessionName: String(session.name ?? 'Amigo Invisible'),
        participants: completed
          ? [
              ...existing.map((doc) => ({
                uid: doc.id,
                displayName: String(doc.data()?.displayName ?? 'Participante'),
                email: String(doc.data()?.email ?? ''),
                hasWishlist: Array.isArray(doc.data()?.wishlist) && doc.data()?.wishlist.length > 0,
              })),
              {
                uid: user.uid,
                displayName: input.displayName,
                email: user.email ?? '',
                hasWishlist: false,
              },
            ]
          : [],
      };
    });

    if (result.completed) {
      await Promise.allSettled(
        result.participants.map(async (participant) => {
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

    return json({ ok: true, completed: result.completed, drawn: result.completed, status: result.completed ? 'drawn' : 'open' });
  });
