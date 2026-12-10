import { ApiError, handle, json } from '../../../../lib/server/api';
import { requireUser } from '../../../../lib/server/auth';
import { db } from '../../../../lib/server/firebase-admin';
import { sessionIdSchema } from '../../../../lib/server/validation';
import type { MyAssignmentResponse, WishlistItem } from '../../../../lib/types';

export const prerender = false;

export const GET = ({ request, params }: { request: Request; params: { id?: string } }) =>
  handle(async () => {
    const user = await requireUser(request);
    const id = sessionIdSchema.parse(params.id ?? '');
    const sessionRef = db().doc(`sessions/${id}`);

    const sessionSnap = await sessionRef.get();
    if (!sessionSnap.exists) throw new ApiError(404, 'No encontramos esa sesión.');
    const session = sessionSnap.data()!;

    if (!(await sessionRef.collection('participants').doc(user.uid).get()).exists) {
      throw new ApiError(403, 'No sos participante de este grupo.');
    }

    if (session.status !== 'drawn') {
      return json({ drawn: false } satisfies MyAssignmentResponse);
    }

    // SEGURIDAD: leemos UNICAMENTE la asignación del uid autenticado.
    // Ningún endpoint expone el mapa completo de giver -> receiver.
    const assignmentSnap = await sessionRef.collection('assignments').doc(user.uid).get();
    if (!assignmentSnap.exists) {
      throw new ApiError(409, 'El sorteo se está terminando. Probá en un segundo.');
    }
    const assignment = assignmentSnap.data()!;
    const receiverUid = String(assignment.receiverUid);

    // Traemos SOLO la wishlist de SU amigo asignado, nunca la de otros.
    const receiverSnap = await sessionRef.collection('participants').doc(receiverUid).get();
    const wishlist = (receiverSnap.data()?.wishlist as WishlistItem[] | undefined) ?? [];

    return json({
      drawn: true,
      assignment: {
        sessionName: String(session.name ?? 'Amigo Invisible'),
        receiverName: String(assignment.receiverName ?? 'Tu amigo invisible'),
        receiverWishlist: wishlist,
        suggestedAmount: Number(session.suggestedAmount ?? 0),
        currency: String(session.currency ?? 'ARS'),
        eventDate: typeof session.eventDate === 'string' ? session.eventDate : null,
      },
    } satisfies MyAssignmentResponse);
  });
