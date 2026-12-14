import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import AuthButton from "./AuthButton";
import LottieIcon from "./LottieIcon";
import ShareBox from "./ShareBox";
import { apiFetch, ApiUnauthorizedError } from "../lib/client/api";
import { burst } from "../lib/client/confetti";
import { formatAmount } from "../lib/client/format";
import { useAuth } from "../lib/client/useAuth";
import type { CreateSessionResponse } from "../lib/types";

const MONEDAS = ["ARS", "USD", "EUR", "CLP", "UYU", "MXN", "BRL"];

export default function CreateSessionForm() {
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
  const [eventName, setEventName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [maxParticipants, setMaxParticipants] = useState(6);
  const [amount, setAmount] = useState("20000");
  const [currency, setCurrency] = useState("ARS");
  const [eventDate, setEventDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateSessionResponse | null>(null);

  useEffect(() => {
    if (user && !adminName) setAdminName(user.displayName ?? "");
  }, [user, adminName]);

  async function create(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const token = await getToken();
      const numericAmount = Number(amount);
      const response = await apiFetch<CreateSessionResponse>("/api/sessions", {
        method: "POST",
        token,
        body: {
          name: eventName.trim(),
          adminName: adminName.trim() || undefined,
          maxParticipants,
          suggestedAmount: numericAmount,
          currency,
          eventDate: eventDate || null,
        },
      });
      setResult(response);
      burst(Boolean(reduced), "grand");
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        await signOut();
        setError("Tu sesión venció. Volvé a entrar con Google.");
      } else {
        setError(
          err instanceof Error ? err.message : "No se pudo crear el grupo.",
        );
      }
    } finally {
      setCreating(false);
    }
  }

  if (result) {
    return (
      <div className="space-y-5">
        <div className="text-center">
          <span className="text-5xl">🎊</span>
          <h2 className="festive-text mt-2 text-3xl font-black">
            ¡Grupo creado!
          </h2>
          <p className="mt-1 text-sm text-amber-900/80">
            Ya sos participante número 1. Mandá el link y esperá a que se sumen.
          </p>
        </div>
        <ShareBox url={result.url} eventName={eventName} />
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setEventName("");
            setEventDate("");
          }}
          className="mx-auto block rounded-xl px-4 py-2 text-sm font-bold text-red-700 underline"
        >
          Crear otro grupo
        </button>
      </div>
    );
  }

  return (
    <section className="card-festive rounded-[2rem] p-5 sm:p-8">
      <div className="mb-5 flex items-center gap-4">
        <LottieIcon
          src="/lottie/star.json"
          emoji="✨"
          className="h-20 w-20 shrink-0"
        />
        <div>
          <h2 className="text-2xl font-black text-red-700">Armá tu grupo</h2>
          <p className="text-sm text-amber-900/80">
            Solo vos definís el presupuesto sugerido.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <span className="spinner" />
        </div>
      ) : !user ? (
        <div className="space-y-3">
          <p className="text-center text-sm font-semibold text-amber-900">
            Ingresá con tu Gmail para crear el grupo. Usamos tu cuenta solo para
            identificarte como admin.
          </p>
          <AuthButton
            signIn={signIn}
            loading={signingIn}
            error={authError ?? sessionError ?? error}
            label="Entrar con Google para empezar"
          />
        </div>
      ) : (
        <form onSubmit={(event) => void create(event)} className="space-y-4">
          {sessionError && (
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
              {sessionError}
              <button
                type="button"
                onClick={() => void signOut()}
                className="ml-2 underline"
              >
                Volver a entrar
              </button>
            </div>
          )}
          <div>
            <label
              htmlFor="event-name"
              className="mb-1 block text-sm font-extrabold text-amber-900"
            >
              Nombre del evento
            </label>
            <input
              id="event-name"
              required
              minLength={3}
              maxLength={80}
              value={eventName}
              onChange={(event) => setEventName(event.target.value)}
              placeholder="Ej: Navidad en la oficina 2026"
              className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-name"
                className="mb-1 block text-sm font-extrabold text-amber-900"
              >
                Tu nombre (sos participante)
              </label>
              <input
                id="admin-name"
                required
                minLength={2}
                maxLength={60}
                value={adminName}
                onChange={(event) => setAdminName(event.target.value)}
                className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
              />
            </div>
            <div>
              <label
                htmlFor="max-participants"
                className="mb-1 block text-sm font-extrabold text-amber-900"
              >
                Cupo total (número par, incluido vos)
              </label>
              <input
                id="max-participants"
                type="number"
                required
                min={4}
                max={100}
                step={2}
                value={maxParticipants}
                onChange={(event) =>
                  setMaxParticipants(Number(event.target.value))
                }
                className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="amount"
                className="mb-1 block text-sm font-extrabold text-amber-900"
              >
                Importe sugerido
              </label>
              <input
                id="amount"
                type="number"
                required
                min="1"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
              />
            </div>
            <div>
              <label
                htmlFor="currency"
                className="mb-1 block text-sm font-extrabold text-amber-900"
              >
                Moneda
              </label>
              <select
                id="currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="w-full rounded-xl border-2 border-orange-200 bg-white px-4 py-3 outline-none focus:border-red-400"
              >
                {MONEDAS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="event-date"
              className="mb-1 block text-sm font-extrabold text-amber-900"
            >
              Fecha del intercanje{" "}
              <span className="font-normal">(opcional)</span>
            </label>
            <input
              id="event-date"
              type="date"
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              className="w-full rounded-xl border-2 border-orange-200 px-4 py-3 outline-none focus:border-red-400"
            />
          </div>

          <div className="rounded-2xl bg-yellow-100 px-4 py-3 text-sm font-bold text-yellow-900">
            Sugerencia: {formatAmount(Number(amount) || 0, currency)} · Máximo{" "}
            {maxParticipants} personas · Vos ya estás adentro �
          </div>

          {error && (
            <p className="text-sm font-bold text-red-700" role="alert">
              {error}
            </p>
          )}

          <motion.button
            type="submit"
            disabled={creating}
            whileHover={reduced ? undefined : { scale: 1.02, y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.97 }}
            className="btn-festive w-full rounded-2xl px-6 py-4 text-lg font-black text-white"
          >
            {creating ? "Creando..." : "� Crear mi grupo"}
          </motion.button>

          <button
            type="button"
            onClick={() => void signOut()}
            className="mx-auto block rounded-xl px-4 py-1 text-xs font-bold text-amber-800 underline decoration-dotted"
          >
            Cambiar cuenta ({user.email ?? user.displayName})
          </button>
        </form>
      )}
    </section>
  );
}
