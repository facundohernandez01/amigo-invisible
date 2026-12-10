import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import LottieIcon from './LottieIcon';
import { apiFetch, ApiUnauthorizedError } from '../lib/client/api';
import { burst } from '../lib/client/confetti';
import { formatAmount, formatDate } from '../lib/client/format';
import type { MyAssignment, MyAssignmentResponse, WishlistItem } from '../lib/types';

interface Props {
  sessionId: string;
  userUid: string;
  getToken: () => Promise<string | null>;
  onUnauthorized?: () => void;
}

function SafeLink({ url, children }: { url: string; children: React.ReactNode }) {
  let domain = '';
  try {
    domain = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    domain = 'link externo';
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 hover:bg-orange-100"
    >
      🔗 Ver en {domain} <span aria-hidden="true">↗</span>
      {children}
    </a>
  );
}

export default function Reveal({ sessionId, userUid, getToken, onUnauthorized }: Props) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  const [assignment, setAssignment] = useState<MyAssignment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const cachedAssignment = useRef(false);
  const storageKey = `amigo-invisible:assignment:${sessionId}:${userUid}`;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // La asignación queda asociada a la sesión y al usuario para no mezclar
    // resultados si se cambia de cuenta en el mismo navegador.
    try {
      const cached = window.localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached) as MyAssignment;
        if (parsed && typeof parsed.receiverName === 'string') {
          cachedAssignment.current = true;
          setAssignment(parsed);
          setPhase('open');
        } else {
          window.localStorage.removeItem(storageKey);
        }
      }
    } catch {
      // Si el almacenamiento está bloqueado o el dato no es válido,
      // el resultado se recupera normalmente desde el servidor.
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // No-op: localStorage puede estar deshabilitado.
      }
    }
    void loadRef.current(false);
  }, [storageKey]);

  async function load(dramatic: boolean) {
    setError(null);
    if (dramatic) {
      setPhase('opening');
      burst(Boolean(reduced), 'grand');
      await new Promise((resolve) => window.setTimeout(resolve, reduced ? 0 : 650));
    }
    try {
      const token = await getToken();
      const data = await apiFetch<MyAssignmentResponse>(`/api/sessions/${sessionId}/my-assignment`, { token });
      if (!mounted.current) return;
      if (!data.drawn || !data.assignment) {
        setError('El sorteo todavía no terminó. Probá en un momento.');
        setPhase('closed');
        return;
      }
      setAssignment(data.assignment);
      setPhase('open');
      cachedAssignment.current = true;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(data.assignment));
      } catch {
        // La app sigue funcionando aunque el navegador no permita guardar.
      }
    } catch (err) {
      if (!mounted.current) return;
      if (err instanceof ApiUnauthorizedError) {
        onUnauthorized?.();
        return;
      }
      if (!cachedAssignment.current) setPhase('closed');
      setError(err instanceof Error ? err.message : 'No pudimos traer tu resultado.');
    }
  }

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (phase !== 'open') return;
    // La wishlist se re-lee sola: si el amigo la edita después del sorteo,
    // el regalador ve los cambios sin recargar la página.
    const id = window.setInterval(() => void loadRef.current(false), 12_000);
    return () => window.clearInterval(id);
  }, [phase]);

  const items: WishlistItem[] = assignment?.receiverWishlist ?? [];
  const date = formatDate(assignment?.eventDate ?? null);

  return (
    <section className="card-festive relative overflow-hidden rounded-[2rem] p-5 text-center sm:p-8">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-yellow-300/30 blur-2xl" />
      <span className="badge-pulse relative inline-block rounded-full bg-green-600 px-4 py-1 text-xs font-black uppercase tracking-widest text-white">
        🎉 ¡Ya se sorteó!
      </span>

      <AnimatePresence mode="wait">
        {phase !== 'open' && (
          <motion.div
            key="gift"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { scale: 1.4, opacity: 0, rotate: 8 }}
            className="relative mx-auto w-full max-w-sm py-2"
          >
            <motion.div
              animate={reduced || phase === 'opening' ? {} : { rotate: [-5, 5, -5], y: [0, -8, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <LottieIcon src="/lottie/gift.json" emoji="🎁" className="mx-auto h-40 w-40" />
            </motion.div>
            <h2 className="festive-text mt-2 text-3xl font-black sm:text-4xl">¡Ya tenés tu agasajado asignado!</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-amber-900/80">
              Ni el mail ni el panel del admin lo saben. Solo vos podés abrir este sobre.
            </p>
            <motion.button
              type="button"
              onClick={() => void load(true)}
              disabled={phase === 'opening'}
              whileHover={reduced ? undefined : { scale: 1.04, y: -3 }}
              whileTap={reduced ? undefined : { scale: 0.95 }}
              className="btn-festive mt-6 w-full rounded-2xl px-6 py-4 text-lg font-black text-white"
            >
              {phase === 'opening' ? 'Abriendo... 🎊' : 'Ver quién me tocó 🎁'}
            </motion.button>
          </motion.div>
        )}

        {phase === 'open' && assignment && (
          <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
            <p className="text-sm font-bold uppercase tracking-widest text-amber-800">Tu amigo invisible es...</p>
            <motion.h2
              initial={reduced ? false : { scale: 0.6, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              className="festive-text mt-1 break-words text-5xl font-black sm:text-6xl"
            >
              {assignment.receiverName}
            </motion.h2>

            <div className="mx-auto mt-5 flex max-w-md flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-red-600 px-5 py-2 text-lg font-black text-white shadow-lg">
                💸 Presupuesto: {formatAmount(assignment.suggestedAmount, assignment.currency)}
              </span>
              {date && (
                <span className="rounded-full bg-green-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg">
                  📅 {date}
                </span>
              )}
            </div>

            <div className="mt-8 text-left">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-lg font-black text-red-700">Lo que le gusta a {assignment.receiverName}</h3>
                <button
                  type="button"
                  onClick={() => void load(false)}
                  className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800 hover:bg-amber-200"
                >
                  🔄 Actualizar
                </button>
              </div>

              {items.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/70 px-5 py-8 text-center">
                  <span className="text-4xl">🤔</span>
                  <p className="mt-2 text-sm font-bold text-amber-900">
                    Tu amigo todavía no cargó su lista, ¡volvé más tarde!
                  </p>
                </div>
              ) : (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: {},
                    show: { transition: { staggerChildren: reduced ? 0 : 0.12 } },
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  {items.map((item, index) => (
                    <motion.article
                      key={`${index}-${item.text}`}
                      variants={{
                        hidden: reduced ? { opacity: 1 } : { opacity: 0, y: 24, rotate: -2 },
                        show: { opacity: 1, y: 0, rotate: 0 },
                      }}
                      className="rounded-2xl border-2 border-yellow-200 bg-white/90 p-4 shadow-md"
                    >
                      <span className="mb-2 inline-block rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-black text-red-700">
                        #{index + 1}
                      </span>
                      <p className="break-words text-sm font-bold text-stone-800">{item.text}</p>
                      {item.url?.startsWith('https://') && <SafeLink url={item.url}> </SafeLink>}
                    </motion.article>
                  ))}
                </motion.div>
              )}
              <p className="mt-4 text-center text-xs text-amber-800/70">
                La lista se actualiza sola cada unos segundos. También podés tocar Actualizar.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <p className="mt-4 text-sm font-bold text-red-700" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
