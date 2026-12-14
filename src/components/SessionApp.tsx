import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import AdminAmount from "./AdminAmount";
import AdminCapacity from "./AdminCapacity";
import AuthButton from "./AuthButton";
import DrawPanel from "./DrawPanel";
import LottieIcon from "./LottieIcon";
import Reveal from "./Reveal";
import ShareBox from "./ShareBox";
import WishlistEditor from "./WishlistEditor";
import { apiFetch, ApiUnauthorizedError } from "../lib/client/api";
import { burst } from "../lib/client/confetti";
import { formatAmount, formatDate } from "../lib/client/format";
import { useAuth } from "../lib/client/useAuth";
import type { PublicSession } from "../lib/types";

interface Props {
  initial: PublicSession;
}

export default function SessionApp({ initial }: Props) {
  const {
    user,
    loading,
    signingIn,
    error: authError,
    sessionError,
    signIn,
    signOut,
    getToken,
  } = useAuth();
  const reduced = useReducedMotion();
  const [session, setSession] = useState<PublicSession>(initial);
  const [checking, setChecking] = useState(true);
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previousStatus = useRef(initial.status);

  const refresh = useCallback(async () => {
    const token = await getToken();
    const data = await apiFetch<PublicSession>(`/api/sessions/${initial.id}`, {
      token,
    });
    setSession(data);
    setChecking(false);
    return data;
  }, [getToken, initial.id]);

  useEffect(() => {
    if (loading) return;
    // Siempre refrescamos: el id token está en memoria del navegador y NO viaja
    // en la request del documento, así el SSR no sabe si el visitante es admin.
    refresh().catch(() => setChecking(false));
  }, [loading, refresh, user?.uid]);

  useEffect(() => {
    if (loading || session.status === "drawn") return;
    const interval = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [loading, session.status, refresh]);

  useEffect(() => {
    if (user && !session.isParticipant && !joinName)
      setJoinName(user.displayName ?? "");
  }, [user, session.isParticipant, joinName]);

  useEffect(() => {
    if (previousStatus.current === "open" && session.status === "full") {
      burst(Boolean(reduced), "grand");
    }
    if (previousStatus.current !== "drawn" && session.status === "drawn") {
      burst(Boolean(reduced), "grand");
    }
    previousStatus.current = session.status;
  }, [session.status, reduced]);

  async function join(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError(null);
    setJoining(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/sessions/${session.id}/join`, {
        method: "POST",
        token,
        body: { displayName: joinName.trim() },
      });
      burst(Boolean(reduced));
      await refresh();
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        await signOut();
        setError("Tu sesión venció. Volvé a entrar con Google.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "No pudimos anotarte. Probá de nuevo.",
        );
      }
    } finally {
      setJoining(false);
    }
  }

  async function forceReauth() {
    await signOut();
    setError("Tu sesión venció. Volvé a entrar con Google.");
  }

  const date = formatDate(session.eventDate);
  const progress = Math.min(
    100,
    Math.round(
      (session.participantCount / Math.max(1, session.maxParticipants)) * 100,
    ),
  );
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/s/${session.id}`
      : `/s/${session.id}`;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-3 pb-16 pt-5 sm:px-5">
      <header className="card-festive relative overflow-hidden rounded-[2rem] p-5 text-center sm:p-7">
        <div className="pointer-events-none absolute -left-8 -top-10 h-36 w-36 rounded-full bg-yellow-300/40 blur-2xl" />
        <span className="badge-pulse relative inline-block rounded-full bg-red-600 px-4 py-1 text-[11px] font-black uppercase tracking-widest text-white">
          🎁 Amigo Invisible
        </span>
        <h1 className="festive-text relative mt-3 text-3xl font-black leading-tight sm:text-4xl">
          {session.name}
        </h1>

        <div className="relative mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2 text-base font-black text-white shadow-lg">
            💸 {formatAmount(session.suggestedAmount, session.currency)}
          </span>
          {date && (
            <span className="rounded-full bg-green-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg">
              📅 {date}
            </span>
          )}
        </div>

        <div className="relative mx-auto mt-6 max-w-md">
          <div className="mb-2 flex items-center justify-between text-sm font-black text-amber-900">
            <span>
              {session.participantCount} de {session.maxParticipants}{" "}
              participantes
            </span>
            <span>
              {session.spotsLeft > 0
                ? `${session.spotsLeft} lugares libres`
                : "¡Completo! 🎉"}
            </span>
          </div>
          <div className="h-4 w-full overflow-hidden rounded-full border-2 border-orange-200 bg-orange-100">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-red-500 via-orange-400 to-yellow-400"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: reduced ? 0 : 0.7, ease: "easeOut" }}
            />
          </div>
        </div>

        {session.status === "drawn" && (
          <p className="relative mt-3 text-sm font-black text-green-700">
            ✅ Sorteo realizado
          </p>
        )}
      </header>

      {checking && (
        <div className="flex justify-center py-4">
          <span className="spinner" />
        </div>
      )}

      {user && sessionError && (
        <div className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-bold text-red-700">
          {sessionError}
          <button
            type="button"
            onClick={() => void forceReauth()}
            className="ml-2 underline"
          >
            Volver a entrar
          </button>
        </div>
      )}

      {user && session.isAdmin && session.status !== "drawn" && (
        <AdminCapacity
          sessionId={session.id}
          getToken={getToken}
          maxParticipants={session.maxParticipants}
          participantCount={session.participantCount}
          onUpdated={() => void refresh()}
          onUnauthorized={() => void forceReauth()}
        />
      )}

      {user && session.isAdmin && session.status !== "drawn" && (
        <AdminAmount
          sessionId={session.id}
          getToken={getToken}
          amount={session.suggestedAmount}
          currency={session.currency}
          onUpdated={() => void refresh()}
          onUnauthorized={() => void forceReauth()}
        />
      )}

      {!loading && !user && (
        <section className="card-festive rounded-3xl p-5 text-center sm:p-7">
          <LottieIcon
            src="/lottie/gift.json"
            emoji="🎁"
            className="mx-auto h-28 w-28"
          />
          <h2 className="mt-2 text-2xl font-black text-red-700">
            ¡Sumate al grupo!
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-amber-900/80">
            Ingresá con Google para anotarte y, si querés, cargar tu lista de
            deseos. Tu mail nunca se muestra a los demás.
          </p>
          <div className="mx-auto mt-5 max-w-sm">
            <AuthButton
              signIn={signIn}
              loading={signingIn}
              error={authError ?? sessionError ?? error}
              label="Entrar con Google 🎁"
            />
          </div>
        </section>
      )}

      {!loading && user && !session.isParticipant && (
        <section className="card-festive rounded-3xl p-5 sm:p-7">
          {session.status === "open" ? (
            <form onSubmit={(event) => void join(event)} className="space-y-4">
              <h2 className="text-xl font-black text-red-700">
                ¡Te faltaba uno! 👋
              </h2>
              <p className="text-sm text-amber-900/80">
                Quedan {session.spotsLeft} lugares. Escribí el nombre con el que
                te van a conocer.
              </p>
              <div>
                <label
                  htmlFor="join-name"
                  className="mb-1 block text-sm font-extrabold text-amber-900"
                >
                  Tu nombre
                </label>
                <input
                  id="join-name"
                  required
                  minLength={2}
                  maxLength={60}
                  value={joinName}
                  onChange={(event) => setJoinName(event.target.value)}
                  className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
                />
              </div>
              {error && (
                <p className="text-sm font-bold text-red-700" role="alert">
                  {error}
                </p>
              )}
              <motion.button
                type="submit"
                disabled={joining}
                whileHover={reduced ? undefined : { scale: 1.02 }}
                whileTap={reduced ? undefined : { scale: 0.97 }}
                className="btn-festive w-full rounded-2xl px-6 py-4 text-lg font-black text-white"
              >
                {joining ? "Anotando..." : "🎁 ¡Me anoto!"}
              </motion.button>
            </form>
          ) : (
            <div className="text-center">
              <span className="text-4xl">😅</span>
              <h2 className="mt-2 text-xl font-black text-red-700">
                {session.status === "drawn"
                  ? "El sorteo ya se hizo"
                  : "El grupo está completo"}
              </h2>
              <p className="mt-2 text-sm text-amber-900/80">
                No quedan lugares. Pedile al administrador que te invite a otro
                grupo.
              </p>
            </div>
          )}
        </section>
      )}

      {!loading && user && session.isParticipant && (
        <>
          {session.status === "drawn" ? (
            <Reveal
              sessionId={session.id}
              userUid={user.uid}
              getToken={getToken}
              onUnauthorized={() => void forceReauth()}
            />
          ) : (
            <section className="card-festive rounded-3xl p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <LottieIcon
                  src="/lottie/star.json"
                  emoji="✨"
                  className="h-16 w-16 shrink-0"
                />
                <div>
                  <h2 className="text-xl font-black text-red-700">
                    ¡Ya estás adentro!
                  </h2>
                  <p className="text-sm text-amber-900/80">
                    Esperamos a que se complete el grupo para sortear.
                  </p>
                </div>
              </div>

              <h3 className="mt-5 text-sm font-black uppercase tracking-wide text-amber-800">
                Participantes anotados: {session.joinedNames.length}
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <AnimatePresence initial={false}>
                  {session.joinedNames.map((name, index) => (
                    <motion.span
                      key={`${name}-${index}`}
                      initial={reduced ? false : { opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-full border-2 border-green-200 bg-green-50 px-3 py-1 text-sm font-bold text-green-800"
                    >
                      {name === (user.displayName ?? "")
                        ? `🌟 ${name} (vos)`
                        : `🎅 ${name}`}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )}

          <WishlistEditor
            sessionId={session.id}
            getToken={getToken}
            initial={session.myWishlist}
            onSaved={() => void refresh()}
            onUnauthorized={() => void forceReauth()}
          />

          {session.isAdmin && session.status === "full" && (
            <DrawPanel
              sessionId={session.id}
              getToken={getToken}
              names={session.joinedNames}
              onUnauthorized={() => void forceReauth()}
            />
          )}

          {session.isAdmin && (
            <>
              {session.status === "open" && (
                <p className="rounded-2xl bg-white/70 px-4 py-3 text-center text-sm font-bold text-amber-900">
                  Al completarse el cupo, el sorteo se ejecutará automáticamente. 👀
                </p>
              )}
              <ShareBox url={shareUrl} eventName={session.name} />
            </>
          )}
        </>
      )}

      {user && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl px-4 py-2 text-xs font-bold text-amber-800 underline decoration-dotted"
          >
            Cerrar sesión / cambiar cuenta ({user.email ?? user.displayName})
          </button>
        </div>
      )}
    </div>
  );
}
