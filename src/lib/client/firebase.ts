import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';

// SEGURIDAD: esta configuración es PÚBLICA por diseño. Firebase no la considera
// secreta: cualquier visitante puede verla en el bundle. Lo que protege los
// datos es firestore.rules (read/write if false) + verifyIdToken en el servidor.
// La cuenta de servicio y la App Password NUNCA se importan acá.
// authDomain = el MISMO dominio de la app. signInWithRedirect necesita leer el
// resultado del login desde el dominio de auth; si ese dominio es
// <proyecto>.firebaseapp.com, el navegador lo trata como storage de terceros y
// Chrome/Safari/Firefox lo bloquean → getRedirectResult vuelve vacío.
// vercel.json hace de proxy de /__/auth/* hacia firebaseapp.com, así el handler
// queda en nuestro dominio (primera parte). En localhost no hay proxy, por eso
// ahí se usa el authDomain de las variables de entorno.
function resolveAuthDomain(): string {
  const fromEnv = import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN ?? '';
  if (typeof window === 'undefined') return fromEnv;
  const { hostname, host } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  return isLocal ? fromEnv : host;
}

const firebaseConfig = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: resolveAuthDomain(),
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID ?? '',
};

let cachedAuth: Auth | null = null;

// Inicialización lazy: solo se llama desde el navegador (useEffect / eventos).
// Así el SSR de Astro nunca intenta crear una instancia de Auth en Node.
export function getWebAuth(): Auth {
  if (!cachedAuth) {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export function getGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}
