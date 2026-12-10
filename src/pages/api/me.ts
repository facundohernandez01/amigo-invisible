import { ApiError, handle, json } from '../../lib/server/api';
import { lastVerifyError, requireUser } from '../../lib/server/auth';

export const prerender = false;

// Endpoint liviano de validación de sesión: lo llama useAuth al iniciar.
// En desarrollo devuelve el código de fallo (nunca el token) para diagnosticar.
export const GET = ({ request }: { request: Request }) =>
  handle(async () => {
    try {
      const user = await requireUser(request);
      return json({ ok: true, uid: user.uid });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const debug = import.meta.env.PROD ? undefined : lastVerifyError;
      return json(
        { error: error instanceof ApiError ? error.message : 'Error inesperado.', debug },
        status,
      );
    }
  });
