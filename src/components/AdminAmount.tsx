import { useState } from 'react';
import { apiFetch, ApiUnauthorizedError } from '../lib/client/api';
import { formatAmount } from '../lib/client/format';

interface Props {
  sessionId: string;
  getToken: () => Promise<string | null>;
  amount: number;
  currency: string;
  onUpdated?: () => void;
  onUnauthorized?: () => void;
}

export default function AdminAmount({ sessionId, getToken, amount, currency, onUpdated, onUnauthorized }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(open: boolean) {
    setValue(String(amount));
    setError(null);
    setEditing(open);
  }

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError(null);
    const next = Number(value);
    if (!Number.isFinite(next) || next <= 0 || next > 1_000_000_000) {
      setError('Ingresá un importe válido mayor a 0.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/sessions/${sessionId}`, {
        method: 'PATCH',
        token: await getToken(),
        body: { suggestedAmount: next },
      });
      setEditing(false);
      onUpdated?.();
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        onUnauthorized?.();
        return;
      }
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el importe.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border-2 border-amber-200 bg-white/80 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-bold text-amber-900">Importe del regalo: {formatAmount(amount, currency)}</p>

        {editing ? (
          <form onSubmit={(event) => void save(event)} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min="0.01"
              max={1_000_000_000}
              step="0.01"
              required
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-label={`Importe del regalo en ${currency}`}
              className="w-36 rounded-xl border-2 border-orange-200 px-3 py-2 text-sm font-bold outline-none focus:border-red-400"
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
              onClick={() => toggle(false)}
              disabled={saving}
              className="rounded-xl px-3 py-2 text-sm font-bold text-amber-800 underline decoration-dotted disabled:opacity-50"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => toggle(true)}
            className="rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-800 transition hover:bg-amber-100"
          >
            ✏️ Editar importe
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 text-sm font-bold text-red-700" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
