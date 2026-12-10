import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { serverEnv } from './env';

declare global {
  // Patrón singleton: en Vercel el mismo proceso puede atender muchas requests.
  // Guardamos la app en globalThis para sobrevivir a HMR y reutilizar conexiones.
  // eslint-disable-next-line no-var
  var __amigoInvisibleAdminApp: App | undefined;
}

function getAdminApp(): App {
  if (globalThis.__amigoInvisibleAdminApp) return globalThis.__amigoInvisibleAdminApp;

  if (getApps().length) {
    globalThis.__amigoInvisibleAdminApp = getApp();
    return globalThis.__amigoInvisibleAdminApp;
  }

  // SEGURIDAD: la cuenta de servicio se lee SOLO en el servidor, desde entorno.
  // Nunca se importa este módulo desde un componente de React.
  const encoded = serverEnv('FIREBASE_SERVICE_ACCOUNT_BASE64');
  if (!encoded) {
    throw new Error('ConfigurationError: falta FIREBASE_SERVICE_ACCOUNT_BASE64');
  }

  let serviceAccount: Record<string, string>;
  try {
    serviceAccount = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  } catch {
    throw new Error('ConfigurationError: FIREBASE_SERVICE_ACCOUNT_BASE64 no es un JSON válido');
  }

  // Preflight: si el proyecto del cliente y el de la cuenta de servicio no coinciden,
  // verifyIdToken falla con 401 aunque el login de Google ande bien.
  const clientProject = serverEnv('PUBLIC_FIREBASE_PROJECT_ID');
  if (!clientProject) {
    console.warn('[config] falta PUBLIC_FIREBASE_PROJECT_ID en el entorno');
  } else if (clientProject !== serviceAccount.project_id) {
    console.warn(
      `[config] PROYECTOS DISTINTOS: cliente=${clientProject} / cuenta de servicio=${serviceAccount.project_id}`,
    );
  }

  const app = initializeApp({ credential: cert(serviceAccount) });
  globalThis.__amigoInvisibleAdminApp = app;
  return app;
}

// Inicialización LAZY: no se ejecuta al importar (evita errores durante el build).
export const adminAuth = () => getAuth(getAdminApp());
export const db = () => getFirestore(getAdminApp());
