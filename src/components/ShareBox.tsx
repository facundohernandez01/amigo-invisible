import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface Props {
  url: string;
  eventName: string;
}

export default function ShareBox({ url, eventName }: Props) {
  const [copied, setCopied] = useState(false);
  const reduced = useReducedMotion();

  const texto = `¡Te invito a mi Amigo Invisible "${eventName}"! 🎁 Sumate acá: ${url}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(texto)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(`Invitación: ${eventName} 🎁`)}&body=${encodeURIComponent(texto)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="card-festive rounded-3xl p-5 sm:p-6">
      <h3 className="mb-1 text-lg font-black text-red-700">📣 Invitá a tu grupo</h3>
      <p className="mb-4 text-sm text-amber-900/80">Mandá este link por WhatsApp o mail. El id es privado y no se puede adivinar.</p>

      <div className="mb-4 flex items-center gap-2 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50 p-3">
        <code className="min-w-0 flex-1 break-all text-xs font-bold text-red-800 sm:text-sm">{url}</code>
        <motion.button
          type="button"
          onClick={() => void copy()}
          whileHover={reduced ? undefined : { scale: 1.05 }}
          whileTap={reduced ? undefined : { scale: 0.95 }}
          className="shrink-0 rounded-xl bg-red-600 px-4 py-2 text-sm font-extrabold text-white shadow-md"
        >
          {copied ? '¡Copiado! ✓' : 'Copiar'}
        </motion.button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 py-3 text-center text-sm font-extrabold text-white shadow-lg transition hover:bg-green-700"
        >
          💬 Compartir por WhatsApp
        </a>
        <a
          href={emailUrl}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-center text-sm font-extrabold text-white shadow-lg transition hover:bg-amber-600"
        >
          ✉️ Compartir por email
        </a>
      </div>
    </section>
  );
}
