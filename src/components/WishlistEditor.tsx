import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { apiFetch, ApiUnauthorizedError } from '../lib/client/api';
import type { WishlistItem } from '../lib/types';

interface Props {
  sessionId: string;
  getToken: () => Promise<string | null>;
  initial?: WishlistItem[];
  onSaved?: () => void;
  onUnauthorized?: () => void;
}

function emptyItem(): WishlistItem {
  return { text: '', url: '' };
}

// Aceptamos "www.tienda.com/regalo" (sin esquema) y lo completamos con https://.
function normalizeLink(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
}

function validHttps(url: string): boolean {
  if (!url) return true;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function WishlistEditor({ sessionId, getToken, initial, onSaved, onUnauthorized }: Props) {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<WishlistItem[]>(
    initial?.length ? initial.map((item) => ({ ...item })) : [emptyItem()],
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update(index: number, field: 'text' | 'url', value: string) {
    setItems((previous) => previous.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  async function save() {
    setError(null);
    setMessage(null);
    const cleaned = items
      .map((item) => ({ text: item.text.trim(), url: normalizeLink(item.url ?? '') }))
      .filter((item) => item.text.length > 0);

    if (cleaned.some((item) => item.text.length > 120)) {
      setError('Cada ítem puede tener hasta 120 caracteres.');
      return;
    }
    if (cleaned.some((item) => !validHttps(item.url))) {
      setError('El link tiene que ser una URL válida con https://. Si no tenés link, dejalo vacío.');
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/sessions/${sessionId}/wishlist`, {
        method: 'PUT',
        token,
        body: {
          items: cleaned.map((item) => (item.url ? { text: item.text, url: item.url } : { text: item.text })),
        },
      });
      setMessage('¡Listo! Tu lista ya está guardada 🎉');
      onSaved?.();
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        onUnauthorized?.();
        return;
      }
      setError(err instanceof Error ? err.message : 'No se pudo guardar tu lista.');
    } finally {
      setSaving(false);
    }
  }

  const hasItems = items.some((item) => item.text.trim().length > 0);

  return (
    <section className="card-festive rounded-3xl p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-lg font-black text-red-700">🎁 Mi lista de deseos</h3>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
          {items.filter((item) => item.text.trim()).length}/5 ítems
        </span>
      </div>

      <p className="mb-3 text-xs font-bold text-amber-800/70">
        Describí cada regalo; el link es opcional. Si no tenés link, dejalo vacío.
      </p>

      {!hasItems && (
        <p className="mb-4 rounded-2xl bg-yellow-100 px-4 py-3 text-sm font-bold text-yellow-900">
          ¡Ayudá a tu amigo invisible a acertar! 🎁 Cargá hasta 5 cosas que te gustaría recibir.
        </p>
      )}

      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item, index) => (
            <motion.div
              key={index}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: 30 }}
              className="rounded-2xl border-2 border-orange-100 bg-white/80 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-amber-800" htmlFor={`wish-text-${index}`}>
                  Regalo #{index + 1}
                </label>
                <button
                  type="button"
                  onClick={() => setItems((previous) => previous.filter((_, i) => i !== index))}
                  className="rounded-lg px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                  aria-label={`Borrar regalo ${index + 1}`}
                >
                  ✕ Quitar
                </button>
              </div>
              <input
                id={`wish-text-${index}`}
                value={item.text}
                onChange={(event) => update(index, 'text', event.target.value)}
                maxLength={120}
                placeholder="Ej: una bufanda roja"
                className="w-full rounded-xl border-2 border-orange-200 px-3 py-2 text-sm outline-none focus:border-red-400"
              />
              <input
                value={item.url ?? ''}
                onChange={(event) => update(index, 'url', event.target.value)}
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                maxLength={500}
                placeholder="Link opcional (ej: www.tiendita.com/regalo)"
                aria-label={`Link opcional para el regalo ${index + 1}`}
                className="mt-2 w-full rounded-xl border-2 border-orange-200 px-3 py-2 text-xs outline-none focus:border-red-400"
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          disabled={items.length >= 5}
          onClick={() => setItems((previous) => [...previous, emptyItem()])}
          className="rounded-2xl border-2 border-dashed border-orange-400 px-4 py-3 text-sm font-extrabold text-orange-700 transition hover:bg-orange-50 disabled:opacity-40"
        >
          + Agregar otro ítem
        </button>
        <motion.button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          whileHover={reduced ? undefined : { scale: 1.02 }}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          className="btn-festive flex-1 rounded-2xl px-5 py-3 text-sm font-extrabold text-white"
        >
          {saving ? 'Guardando...' : 'Guardar mi lista 💾'}
        </motion.button>
      </div>

      {message && <p className="mt-3 text-sm font-bold text-green-700">{message}</p>}
      {error && (
        <p className="mt-3 text-sm font-bold text-red-700" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
