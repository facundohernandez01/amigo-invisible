import { useCallback, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { getGoogleProvider, getWebAuth } from './firebase';

// getRedirectResult CONSUME el evento de redirect: solo se puede llamar una vez.
// Lo arrancamos apenas carga el módulo en el navegador (antes de que React monte)
// y cacheamos la promesa: StrictMode y HMR re-ejecutan effects, pero la promesa
// es siempre la misma y conserva el resultado.
// El error NO se descarta: se devuelve junto al resultado para poder mostrarlo
// (antes un .catch(() => null) lo convertía en "sin resultado" y terminaba en
// el mensaje genérico de redirección fallida).
type RedirectOutcome = { result: UserCredential | null; error: unknown };
let redirectResultPromise: Promise<RedirectOutcome> | null = null;
function consumeRedirectResult(): Promise<RedirectOutcome> {
  if (!redirectResultPromise) {
    redirectResultPromise = getRedirectResult(getWebAuth()).then(
      (result) => ({ result, error: null }),
      (error: unknown) => ({ result: null, error }),
    );
  }
  return redirectResultPromise;
}
if (typeof window !== 'undefined') void consumeRedirectResult();

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [redirectFailed, setRedirectFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    // Secuencial: primero el resultado del redirect, DESPUÉS el listener.
    // Si van en paralelo, el listener emite `null` al inicio y pisa al usuario
    // que trajo el redirect (y con HMR/StrictMode el evento se pierde).
    void (async () => {
      try {
        const pendingRedirect = sessionStorage.getItem('auth:redirect-pending') === '1';
        const { result, error: redirectError } = await consumeRedirectResult();
        console.debug('[auth] redirect result:', result?.user?.email ?? 'ninguno', redirectError ?? '');
        if (redirectError) throw redirectError;
        // currentUser cubre el caso en que Firebase ya restauró la sesión
        // aunque el evento de redirect no haya llegado: no hay nada que reintentar.
        const restored = result?.user ?? getWebAuth().currentUser;
        if (restored) {
          setUser(restored);
          setLoading(false);
          setSessionError(null);
          setRedirectFailed(false);
        } else if (pendingRedirect) {
          // Volvimos del redirect de Google pero Firebase no pudo recuperar el evento
          // (habitual cuando el navegador bloquea storage de terceros). Ofrecemos
          // reintentar con ventana emergente: el próximo click usa popup.
          setRedirectFailed(true);
          setError('No pudimos completar el ingreso por redirección. Tocá "Entrar con Google" otra vez para probar con una ventana.');
        }
        sessionStorage.removeItem('auth:redirect-pending');
      } catch (err: unknown) {
        sessionStorage.removeItem('auth:redirect-pending');
        if (active) {
          const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
          setError(
            code === 'auth/unauthorized-domain' || (err instanceof Error && err.message.includes('unauthorized-domain'))
              ? 'Este dominio no está autorizado en Firebase (Auth → Dominios autorizados).'
              : 'No pudimos completar el ingreso con Google. Probá otra vez.',
          );
        }
      }
      if (!active) return;

      unsubscribe = onAuthStateChanged(getWebAuth(), async (next) => {
      console.debug('[auth] onAuthStateChanged:', next?.email ?? 'ninguno');
      setUser(next);
      setLoading(false);
      if (!next) return;
      // Si al final hay usuario, cualquier aviso de redirect fallido sobra.
      setRedirectFailed(false);
      setError(null);

      try {
        // Un usuario cacheado de otro proyecto puede tener un token que el
        // Admin SDK rechaza. Si pasa, lo cerramos PERO dejamos un mensaje
        // visible para que se entienda por qué vuelve a pedir el login.
        const token = await next.getIdToken();
        const response = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 && active) {
          const data = (await response.json().catch(() => null)) as {
            debug?: { code?: string; message?: string; iss?: string; aud?: string };
          } | null;
          const detail = data?.debug?.code
            ? ` (${data.debug.code}${data.debug.message ? ` · ${data.debug.message}` : ''}${data.debug.aud ? ` · aud=${data.debug.aud}` : ''})`
            : '';
          // NO cerramos sesión automáticamente: el usuario queda en la pantalla
          // con un aviso claro y decide cuándo volver a entrar.
          setSessionError(`Tu sesión no es válida para este servidor${detail}. Tocá "Volver a entrar".`);
        }
      } catch {
        // Sin red no hacemos nada: el usuario sigue logueado en Firebase Web.
      }
      });
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setError(null);
    setSessionError(null);
    try {
      // Redirect como flujo principal: es el que mejor funciona en celulares.
      if (redirectFailed) {
        // Si el redirect volvió sin resultado, reintentamos con ventana.
        await signInWithPopup(getWebAuth(), getGoogleProvider());
        setRedirectFailed(false);
        setSigningIn(false);
        return;
      }
      sessionStorage.setItem('auth:redirect-pending', '1');
      await signInWithRedirect(getWebAuth(), getGoogleProvider());
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      setSigningIn(false);
      setError(
        code === 'auth/unauthorized-domain'
          ? 'Este dominio no está autorizado en Firebase (Auth → Dominios autorizados).'
          : code === 'auth/popup-closed-by-user'
            ? 'Cerraste la ventana de Google. Probá de nuevo cuando quieras.'
            : 'No pudimos iniciar sesión con Google. Probá otra vez.',
      );
    }
  }, [redirectFailed]);

  const signOut = useCallback(async () => {
    setSessionError(null);
    await firebaseSignOut(getWebAuth());
  }, []);

  // Cada request usa un ID token fresco: expira en 1 hora.
  const getToken = useCallback(async (): Promise<string | null> => {
    const current = getWebAuth().currentUser;
    return current ? await current.getIdToken() : null;
  }, []);

  return { user, loading, error, sessionError, signingIn, signIn, signOut, getToken };
}
