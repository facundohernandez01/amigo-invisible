import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { apiFetch, ApiUnauthorizedError } from '../lib/client/api';
import { burst } from '../lib/client/confetti';

interface Props {
  sessionId: string;
  getToken: () => Promise<string | null>;
  names: string[];
  onUnauthorized?: () => void;
}

export default function DrawPanel({ sessionId, getToken, names, onUnauthorized }: Props) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'done'>('idle');
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, []);

  async function startDraw() {
    setError(null);
    setPhase('spinning');

    if (!reduced) {
      timer.current = window.setInterval(() => setIndex((value) => value + 1), 90);
      await new Promise((resolve) => window.setTimeout(resolve, 1900));
      if (timer.current !== null) window.clearInterval(timer.current);
      timer.current = null;
    }

    try {
      const token = await getToken();
      await apiFetch(`/api/sessions/${sessionId}/draw`, { method: 'POST', token, body: {} });
      if (!mounted.current) return;
      setPhase('done');
      burst(Boolean(reduced), 'grand');
    } catch (err) {
      if (!mounted.current) return;
      if (err instanceof ApiUnauthorizedError) {
        setPhase('idle');
        onUnauthorized?.();
        return;
      }
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'No se pudo sortear. Probá de nuevo.');
    }
  }

  const spinningName = names.length ? names[index % names.length] : '🎁';

  return (
    <section className="card-festive overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="mb-4 text-center">
        <span className="badge-pulse inline-block rounded-full bg-red-600 px-4 py-1 text-xs font-black uppercase tracking-widest text-white">
          Panel del administrador
        </span>
        <h3 className="mt-3 text-2xl font-black text-red-700">¡Ya están todos! 🎉</h3>
        <p className="mt-1 text-sm text-amber-900/80">Toca el botón y dejá que la tómbola decida.</p>
      </div>

      <AnimatePresence mode="wait">
        {phase === 'idle' && (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.button
              type="button"
              onClick={() => void startDraw()}
              whileHover={reduced ? undefined : { scale: 1.03, y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.95 }}
              className="btn-festive w-full rounded-2xl px-6 py-5 text-lg font-black text-white"
            >
              🎰 ¡Iniciar sorteo!
            </motion.button>
          </motion.div>
        )}

        {phase === 'spinning' && (
          <motion.div key="spinning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
            <div className="mx-auto mb-3 h-2 w-full overflow-hidden rounded-full bg-orange-100">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-red-500 via-orange-400 to-yellow-400"
                initial={{ width: '5%' }}
                animate={{ width: '100%' }}
                transition={{ duration: reduced ? 0.2 : 1.9, ease: 'easeInOut' }}
              />
            </div>
            <p className="text-sm font-black uppercase tracking-widest text-amber-800">Girando la tómbola...</p>
            <motion.p
              key={spinningName}
              initial={reduced ? false : { scale: 0.8, rotate: -4 }}
              animate={{ scale: 1, rotate: 0 }}
              className="festive-text mt-2 truncate text-3xl font-black"
            >
              {spinningName}
            </motion.p>
          </motion.div>
        )}

        {phase === 'done' && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
            <p className="text-4xl">🎊</p>
            <p className="mt-2 text-lg font-black text-green-700">¡Sorteo realizado!</p>
            <p className="mt-1 text-sm text-amber-900/80">Ya avisamos a todos por mail. Cada uno puede ver su regalo en su pantalla.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <p className="mt-4 text-center text-sm font-bold text-red-700" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
