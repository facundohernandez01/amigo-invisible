# 🎁 Amigo Invisible — Astro + Firebase + Vercel

App web completa, mobile-first y lista para producción para organizar un Amigo Invisible.
El administrador crea el grupo, define el presupuesto sugerido y comparte un link privado.
Cada participante se anota con Google, carga (opcionalmente) su lista de deseos y, después del sorteo, descubre a quién le regala con una revelación animada.

---

## 1. Stack

| Capa | Tecnología |
| --- | --- |
| Framework | Astro 5 (`output: "server"`), endpoints API como Serverless Functions |
| Adapter | `@astrojs/vercel` |
| Islas UI | React 19 + Tailwind CSS 4 |
| Auth | Firebase Authentication (Google) |
| Datos | Cloud Firestore vía **Firebase Admin SDK** (solo servidor) |
| Emails | Nodemailer + Gmail SMTP con App Password (solo servidor) |
| Animaciones | canvas-confetti, Lottie (`lottie-react`), Framer Motion |
| Validación | Zod |

> ⚠️ La configuración web de Firebase (`PUBLIC_FIREBASE_*`) **no es secreta**: Firebase la diseñó para viajar al navegador. La seguridad real está en `firestore.rules` (todo denegado al cliente) y en la verificación del ID token dentro de cada función. La cuenta de servicio y la App Password **nunca** llevan prefijo `PUBLIC_` y **nunca** se importan desde React.

---

## 2. Estructura de carpetas

```
amigo-invisible/
├── astro.config.mjs               # Astro server + Vercel + React + Tailwind
├── tsconfig.json
├── package.json
├── .env.example                   # Todas las variables con descripción
├── .gitignore
├── firestore.rules                # deny all desde el cliente
├── public/
│   └── lottie/
│       ├── gift.json              # Animación del regalo
│       └── star.json              # Animación de estrellas
├── src/
│   ├── env.d.ts                   # Tipado de PUBLIC_*
│   ├── styles/
│   │   └── global.css             # Tailwind + paleta + reduced motion
│   ├── lib/
│   │   ├── types.ts               # Tipos compartidos (serializables)
│   │   ├── client/
│   │   │   ├── firebase.ts        # Firebase Web (config pública)
│   │   │   ├── useAuth.ts         # Google Auth + ID token fresco
│   │   │   ├── api.ts             # fetch con Bearer token
│   │   │   ├── confetti.ts        # Explosiones (respeta reduced motion)
│   │   │   └── format.ts          # Moneda y fechas es-AR
│   │   └── server/
│   │       ├── firebase-admin.ts  # Admin SDK singleton, inicialización lazy
│   │       ├── api.ts             # ApiError, JSON, IP, APP_URL
│   │       ├── auth.ts            # verifyIdToken / requireUser
│   │       ├── validation.ts      # Esquemas Zod (incluye links https)
│   │       ├── rate-limit.ts      # Rate limit con Firestore (multi-instancia)
│   │       ├── sessions.ts        # ID de 128 bits, lectura pública
│   │       ├── email-templates.ts # HTML escapado + responsive
│   │       └── mailer.ts          # Nodemailer, fallos no rompen el flujo
│   ├── components/
│   │   ├── AuthButton.tsx
│   │   ├── LottieIcon.tsx
│   │   ├── ShareBox.tsx           # Copiar / WhatsApp / mail
│   │   ├── CreateSessionForm.tsx
│   │   ├── WishlistEditor.tsx
│   │   ├── DrawPanel.tsx          # Tómbola antes de confirmar
│   │   ├── Reveal.tsx             # Confeti + tarjetas escalonadas
│   │   └── SessionApp.tsx         # Orquestador de la sala
│   └── pages/
│       ├── index.astro            # Landing + crear sesión
│       ├── 404.astro
│       ├── s/[id].astro           # Sala de la sesión (SSR)
│       └── api/sessions/
│           ├── index.ts           # POST crear sesión
│           └── [id]/
│               ├── index.ts       # GET datos públicos
│               ├── join.ts        # POST unirse (transacción + mail admin)
│               ├── wishlist.ts    # PUT lista de deseos
│               ├── draw.ts        # POST sorteo (admin, transacción + mails)
│               └── my-assignment.ts # GET resultado propio
```

### Modelo de datos (Firestore)

```
sessions/{sessionId}
  name, adminUid, maxParticipants, suggestedAmount, currency,
  eventDate, status(open|full|drawn), adminNotified,
  participantCount, createdAt, drawnAt?

sessions/{sessionId}/participants/{uid}
  displayName, email, joinedAt, wishlist[{text,url?}], wishlistUpdatedAt

sessions/{sessionId}/assignments/{giverUid}
  receiverUid, receiverName, drawnAt

rateLimits/{action:identity:bucket}
  count, action, expiresAt   (configurar TTL sobre expiresAt)
```

`participantCount` se mantiene **dentro de la transacción de unión**: es lo que garantiza que nunca se superen los cupos aunque haya uniones simultáneas.

---

## 3. Guía de deploy paso a paso

### Paso 1 — Crear el proyecto en Firebase

1. Entrá a <https://console.firebase.google.com/> y tocá **Agregar proyecto**.
2. Poné un nombre (ej. `amigo-invisible`) y desactivá Google Analytics si no lo querés.
3. En **Compilación → Firestore Database**, tocá **Crear base de datos**. Elegí modo **Producción** y la región más cercana (ej. `southamerica-east1`).
4. En **Compilación → Authentication → Proveedores**, habilitá **Google** y guardá con un correo de soporte.
5. En **Authentication → Configuración → Dominios autorizados**, agregá:
   - `localhost` (para desarrollo)
   - `tu-proyecto.vercel.app`
   - tu dominio personalizado, si usás uno.
6. En **Configuración del proyecto → Tus apps**, creá una app web (ícono `</>`). Copiá el objeto `firebaseConfig`.

### Paso 2 — Aplicar las reglas de Firestore

Las reglas `allow read, write: if false;` garantizan que **ningún navegador** pueda tocar la base de datos. Todo pasa por las funciones con Admin SDK.

Si tenés Firebase CLI instalado:

```bash
npm i -g firebase-tools
firebase login
firebase use --add            # elegí el proyecto
firebase deploy --only firestore:rules
```

También podés pegar el contenido de `firestore.rules` en la consola web de Firestore → pestaña **Reglas** y publicar.

### Paso 3 — Generar la cuenta de servicio (base64)

1. En Firebase: **Configuración del proyecto → Cuentas de servicio**.
2. Tocá **Generar nueva clave privada** → **Generar clave** → se descarga un `.json`.
3. Guardalo **fuera del repo** (por ejemplo `~/Downloads/service-account.json`). Nunca lo commitees.
4. Convertilo a una sola línea base64:

```bash
# Linux
base64 -w 0 service-account.json

# macOS
base64 < service-account.json | tr -d '\n'
```

5. Copiá todo el output (incluye el `=` final) para la variable `FIREBASE_SERVICE_ACCOUNT_BASE64`.

### Paso 4 — App Password de Gmail

1. Entrá a <https://myaccount.google.com/security> y activá la **verificación en 2 pasos**.
2. Andá a <https://myaccount.google.com/apppasswords>.
3. Elegí **Correo** y **Otro dispositivo**, escribí `Amigo Invisible`, tocá **Generar**.
4. Copiá la contraseña de 16 caracteres (sin espacios) para `GMAIL_APP_PASSWORD`.
5. `GMAIL_USER` es la misma cuenta de Gmail (ej. `micuenta@gmail.com`).

> Nota: Gmail limita los envíos diarios (~500). Para volúmenes grandes se puede migrar el `mailer.ts` a Resend/SendGrid cambiando solo ese archivo.

### Paso 5 — Variables de entorno

Copiá `.env.example` a `.env` para desarrollar en local:

```bash
cp .env.example .env
# completá todos los valores
```

| Variable | Dónde | Descripción |
| --- | --- | --- |
| `PUBLIC_FIREBASE_API_KEY` | Cliente | API key web de Firebase (pública por diseño) |
| `PUBLIC_FIREBASE_AUTH_DOMAIN` | Cliente | `proyecto.firebaseapp.com` |
| `PUBLIC_FIREBASE_PROJECT_ID` | Cliente | ID del proyecto |
| `PUBLIC_FIREBASE_STORAGE_BUCKET` | Cliente | Bucket de Storage |
| `PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Cliente | Sender ID |
| `PUBLIC_FIREBASE_APP_ID` | Cliente | App ID |
| `PUBLIC_FIREBASE_MEASUREMENT_ID` | Cliente | Opcional, Analytics |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | **Servidor** | JSON de la cuenta de servicio en base64 |
| `GMAIL_USER` | **Servidor** | Gmail que envía |
| `GMAIL_APP_PASSWORD` | **Servidor** | App Password (nunca la contraseña normal) |
| `APP_URL` | Servidor | URL base sin barra final, ej. `https://amigo-invisible.vercel.app` |

### Paso 6 — Desplegar en Vercel

**Opción A — CLI:**

```bash
npm i -g vercel
vercel login
vercel link
vercel env add PUBLIC_FIREBASE_API_KEY
vercel env add PUBLIC_FIREBASE_AUTH_DOMAIN
vercel env add PUBLIC_FIREBASE_PROJECT_ID
vercel env add PUBLIC_FIREBASE_STORAGE_BUCKET
vercel env add PUBLIC_FIREBASE_MESSAGING_SENDER_ID
vercel env add PUBLIC_FIREBASE_APP_ID
vercel env add PUBLIC_FIREBASE_MEASUREMENT_ID
vercel env add FIREBASE_SERVICE_ACCOUNT_BASE64
vercel env add GMAIL_USER
vercel env add GMAIL_APP_PASSWORD
vercel env add APP_URL production   # ej. https://tu-dominio.vercel.app
vercel --prod
```

Para las variables largas podés usar `vercel env add <nombre> production < archivo.txt`.

**Opción B — Dashboard:**

1. <https://vercel.com/new> → Importá el repositorio.
2. Framework detectado: **Astro**. Framework Settings: Build Command `npm run build`, Output Directory `dist`.
3. En **Environment Variables** pegá todas las variables de la tabla (Production, Preview y Development).
4. Tocá **Deploy**.
5. Copiá la URL final y ponela en `APP_URL` (si todavía no la tenés, deployás una vez, la copiás, actualizás la variable y volvés a deployar).
6. Agregá ese dominio a **Firebase → Authentication → Dominios autorizados**.

> Vercel ejecuta las funciones con Node 22. El proyecto declara `engines.node = 22.x`.

### Paso 7 — TTL del rate limit (recomendado)

En Firestore → **Índices y reglas / TTL**, creá una política TTL sobre la colección `rateLimits`, campo `expiresAt`. Así los contadores viejos se borran solos.

---

## 4. Desarrollo local

```bash
npm install
cp .env.example .env    # completar valores (APP_URL=http://localhost:4321)
npm run dev             # http://localhost:4321
npm run check           # typecheck
npm run build           # build de producción
```

Si querés probar las Serverless Functions exactamente como en Vercel:

```bash
npm i -g vercel
vercel dev              # usa las variables de Vercel + las del .env local
```

> Para probar emails en local necesitás SMTP real (Gmail App Password). Si las variables no están, el mail se saltea con un warning y el flujo principal sigue funcionando.

---

## 5. Endpoints

| Método | Ruta | Auth | Qué hace |
| --- | --- | --- | --- |
| POST | `/api/sessions` | Sí | Crea sesión + participante admin. Devuelve `{id, url}` |
| GET | `/api/sessions/:id` | Opcional | Datos públicos + flags del usuario. **Sin emails ni wishlists ajenas** |
| POST | `/api/sessions/:id/join` | Sí | Transacción de cupo + mail idempotente al admin |
| PUT | `/api/sessions/:id/wishlist` | Sí | Guarda la wishlist del uid autenticado |
| POST | `/api/sessions/:id/draw` | Sí (solo admin) | Fisher-Yates con `crypto.randomInt`, un ciclo, mails |
| GET | `/api/sessions/:id/my-assignment` | Sí | Solo la asignación propia y la wishlist de su amigo |

---

## 6. Seguridad implementada

- Cero secretos en el bundle: Admin SDK, Nodemailer y App Password se importan **solo** desde `src/lib/server/**` y `src/pages/api/**`.
- Admin SDK con patrón singleton e inicialización lazy (`globalThis`), compatible con warm starts de Vercel.
- `firestore.rules`: `allow read, write: if false;` para todo.
- Todos los endpoints verifican `Authorization: Bearer <idToken>` con `verifyIdToken`.
- IDs de sesión con 128 bits de entropía (`randomBytes(16).toString('base64url')`).
- Validación Zod de todos los inputs: nombres 2–60, cupos 3–100, importe positivo, máximo 5 ítems, textos ≤120, links solo `https://` validados con `new URL()`.
- La wishlist ajena nunca aparece en el endpoint público; el admin solo ve la suya.
- Los mails escapan todo contenido dinámico (`escapeHtml`). Los links se renderizan con `target="_blank"`, `rel="noopener noreferrer nofollow"` y dominio visible.
- Rate limiting con Firestore en `create`, `join`, `wishlist` y `draw` (funciona con varias instancias).
- Uniones y sorteo dentro de transacciones; el aviso al admin es idempotente con `adminNotified`.
- Errores de email se loguean sin romper el flujo principal; los logs no imprimen secretos.
- `prefers-reduced-motion` desactiva confeti, Lottie y animaciones.

---

## 7. Problemas comunes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `auth/unauthorized-domain` | Dominio no autorizado | Agregarlo en Firebase → Auth → Dominios autorizados |
| `ConfigurationError: falta FIREBASE_SERVICE_ACCOUNT_BASE64` | Variable no cargada | Configurarla en Vercel y redeployar |
| `Invalid JWT` / 401 | Token vencido o revo | Cerrar sesión y volver a ingresar |
| Los mails no llegan | App Password mal copiado o Gmail bloqueó | Generar una nueva App Password; revisar logs de la función |
| `PERMISSION_DENIED` desde el navegador | Reglas mal publicadas | Verificar `firestore.rules` en la consola |
| Confeti/animaciones no aparecen | `prefers-reduced-motion` activo | Es el comportamiento esperado |
| `EMFILE: too many open files` en `astro dev` | Se agotó el límite de instancias inotify del usuario (apps del escritorio + dev servers) | Ya está activado `usePolling` en `astro.config.mjs`. Para una solución definitiva y más eficiente, subí el límite: `sudo sysctl fs.inotify.max_user_instances=1024` (persistilo en `/etc/sysctl.d/99-inotify.conf`). Cerrá dev servers viejos antes de levantar uno nuevo |
