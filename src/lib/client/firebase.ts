import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';

// SEGURIDAD: esta configuración es PÚBLICA por diseño. Firebase no la considera
// secreta: cualquier visitante puede verla en el bundle. Lo que protege los
// datos es firestore.rules (read/write if false) + verifyIdToken en el servidor.
// La cuenta de servicio y la App Password NUNCA se importan acá.
const firebaseConfig = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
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
