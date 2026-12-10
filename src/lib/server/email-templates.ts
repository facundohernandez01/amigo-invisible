// Escapamos TODO contenido dinámico antes de meterlo en HTML de emails.
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const BRAND = "#e11d2e";

function layout(preheader: string, content: string): string {
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Amigo Invisible 🎁</title>
<style>
  body{margin:0;padding:0;background:#fff1e6;font-family:Arial,Helvetica,sans-serif;color:#3b1d12;}
  .wrap{max-width:600px;margin:0 auto;padding:24px 12px;}
  .card{background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(159,18,57,.18);}
  .head{background:linear-gradient(135deg,#e11d2e,#ff7a1a 55%,#ffc93c);padding:28px 24px;text-align:center;color:#fff;}
  .body{padding:26px 24px;font-size:16px;line-height:1.55;}
  .cta{display:inline-block;background:${BRAND};color:#fff !important;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:bold;box-shadow:0 6px 0 #9f1239;}
  .foot{padding:18px 24px;background:#fff7e6;font-size:12px;color:#8a5a45;text-align:center;}
  a{word-break:break-all;}
  @media(max-width:480px){.body{padding:20px 16px;font-size:15px;}.cta{width:100%;box-sizing:border-box;text-align:center;}}
</style>
</head>
<body>
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<div class="wrap">
  <div class="card">
    <div class="head">
      <div style="font-size:34px;line-height:1;">🎁 ✨ 🎁</div>
      <h1 style="margin:8px 0 0;font-size:27px;">Amigo Invisible</h1>
    </div>
    <div class="body">${content}</div>
    <div class="foot">Hecho con cariño para tu grupo · Amigo Invisible</div>
  </div>
</div>
</body>
</html>`;
}

function cta(url: string, label: string): string {
  // La URL viene de APP_URL + id generado por el servidor, igual la escapamos.
  return `<p style="text-align:center;margin:26px 0 8px;">
    <a class="cta" href="${escapeHtml(url)}">${escapeHtml(label)}</a>
  </p>
  <p style="font-size:12px;color:#8a5a45;text-align:center;">Si el botón no funciona, copiá este link:<br /><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>`;
}

export function adminCompleteTemplate(input: {
  adminName: string;
  sessionName: string;
  url: string;
  participantCount: number;
}): string {
  const content = `
    <h2 style="margin:0 0 12px;font-size:22px;color:${BRAND};">¡Tu grupo está completo! 🎉</h2>
    <p>Hola ${escapeHtml(input.adminName)},</p>
    <p>Ya se unieron <strong>${escapeHtml(input.participantCount)} participantes</strong> a <strong>${escapeHtml(input.sessionName)}</strong>. Están todos listos para el sorteo.</p>
    <p>Entrá al panel de administración y apretá <strong>¡Iniciar sorteo!</strong> cuando quieras.</p>
    ${cta(input.url, "Ir a mi panel →")}
    <p style="font-size:13px;color:#8a5a45;">Este aviso se envía una sola vez por grupo.</p>`;
  return layout("Tu grupo de Amigo Invisible está completo", content);
}

export function drawTemplate(input: {
  displayName: string;
  sessionName: string;
  url: string;
  hasWishlist: boolean;
}): string {
  const wishlistNote = input.hasWishlist
    ? "¡Tu lista ya está cargada! Podés seguir editándola cuando quieras."
    : "Aprovechá y cargá tu lista de deseos para ayudar a tu amigo a acertar 🎁";
  const content = `
    <h2 style="margin:0 0 12px;font-size:22px;color:${BRAND};">¡Ya se hizo el sorteo! 🎊</h2>
    <p>Hola ${escapeHtml(input.displayName)},</p>
    <p>En <strong>${escapeHtml(input.sessionName)}</strong> ya tenemos ganador... bueno, <strong>amigo invisible</strong> 😄.</p>
    <p>Entrá a la app para descubrir quién te tocó y ver su lista de deseos. <strong>No te lo contamos por mail</strong>, la sorpresa se abre adentro.</p>
    <p>${escapeHtml(wishlistNote)}</p>
    ${cta(input.url, "Ver mi amigo invisible →")}
    <p style="font-size:13px;color:#8a5a45;">Si no cargaste tu lista todavía, podés hacerlo desde la misma pantalla.</p>`;
  return layout("Ya se hizo el sorteo de Amigo Invisible", content);
}
