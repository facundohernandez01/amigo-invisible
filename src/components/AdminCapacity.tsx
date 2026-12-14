import { useState } from 'react';
import { apiFetch, ApiUnauthorizedError } from '../lib/client/api';

interface Props {
  sessionId: string;
  getToken: () => Promise<string | null>;
  maxParticipants: number;
  participantCount: number;
  onUpdated?: () => void;
  onUnauthorized?: () => void;
}

export default function AdminCapacity({
  sessionId,
  getToken,
  maxParticipants,
  participantCount,
  onUpdated,
  onUnauthorized,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(maxParticipants));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setValue(String(maxParticipants));
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setError(null);
  }

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError(null);
    const next = Number(value);
    if (!Number.isInteger(next) || next < 4 || next > 100 || next % 2 !== 0) {
      setError('Elegí un número par entre 4 y 100.');
      return;
    }
    if (next < participantCount) {
      setError(`Ya hay ${participantCount} anotados: no puede ser menor a eso.`);
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/sessions/${sessionId}`, {
        method: 'PATCH',
        token,
        body: { maxParticipants: next },
      });
      setEditing(false);
      onUpdated?.();
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        onUnauthorized?.();
        return;
      }
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la capacidad.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border-2 border-amber-200 bg-white/80 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wide text-amber-800">⚙️ Administración</h3>
          <p className="text-sm font-bold text-amber-900">
            Cupo par: {participantCount} de {maxParticipants} participantes
          </p>
        </div>

        {editing ? (
          <form onSubmit={(event) => void save(event)} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={Math.max(4, participantCount + (participantCount % 2))}
              max={100}
              step={2}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-label="Cantidad máxima de participantes"
              className="w-24 rounded-xl border-2 border-orange-200 px-3 py-2 text-sm font-bold outline-none focus:border-red-400"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-green-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={saving}
              className="rounded-xl px-3 py-2 text-sm font-bold text-amber-800 underline decoration-dotted disabled:opacity-50"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={startEditing}
            className="rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-800 transition hover:bg-amber-100"
          >
            ✏️ Editar capacidad
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 text-sm font-bold text-red-700" role="alert">
          {error}
        </p>
      )}

      <p className="mt-2 text-xs text-amber-800/70">
        El cupo incluye al admin y debe ser par. Al completarse, el sorteo se realiza automáticamente.
      </p>
    </section>
  );
}
