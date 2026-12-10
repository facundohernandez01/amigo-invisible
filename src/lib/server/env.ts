// En `astro dev`, las variables de `.env` se cargan en `import.meta.env` (Vite);
// en Vercel llegan por `process.env` en runtime. Leemos ambas para que el mismo
// código funcione en los dos entornos.
// SEGURIDAD: este módulo es solo para el servidor; nunca importarlo en React.
export function serverEnv(key: string): string | undefined {
  const fromProcess =
    typeof process !== 'undefined' && process.env ? process.env[key] : undefined;
  if (fromProcess) return fromProcess;
  return (import.meta.env as Record<string, string | undefined>)[key];
}

export function requireServerEnv(key: string): string {
  const value = serverEnv(key);
  if (!value) throw new Error(`ConfigurationError: falta ${key}`);
  return value;
}
