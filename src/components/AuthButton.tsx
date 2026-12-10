import { motion, useReducedMotion } from 'framer-motion';

interface Props {
  signIn: () => Promise<void>;
  loading?: boolean;
  error?: string | null;
  label?: string;
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.75 24c0-1.6.28-3.15.78-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.82l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function AuthButton({ signIn, loading, error, label = 'Ingresar con Google' }: Props) {
  const reduced = useReducedMotion();
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <motion.button
        type="button"
        onClick={() => void signIn()}
        disabled={loading}
        whileHover={reduced ? undefined : { scale: 1.03, y: -2 }}
        whileTap={reduced ? undefined : { scale: 0.96 }}
        className="btn-festive flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl px-6 py-3 text-base font-extrabold text-white"
      >
        {loading ? <span className="spinner" aria-hidden="true" /> : <GoogleLogo />}
        {label}
      </motion.button>
      {error && (
        <p className="text-center text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
