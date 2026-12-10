import nodemailer from 'nodemailer';
import { adminCompleteTemplate, drawTemplate } from './email-templates';
import { serverEnv } from './env';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    // SEGURIDAD: Gmail + App Password viven exclusivamente en variables de Vercel.
    // Nunca se envían al cliente ni se loguean.
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: serverEnv('GMAIL_USER'),
        pass: serverEnv('GMAIL_APP_PASSWORD'),
      },
      pool: true,
      maxConnections: 3,
    });
  }
  return transporter;
}

// Los asuntos son headers: sacamos saltos de línea para evitar header injection.
function safeSubject(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').slice(0, 120);
}

export async function sendMail(to: string, subject: string, html: string): Promise<void> {
  try {
    const mailUser = serverEnv('GMAIL_USER');
    if (!mailUser || !serverEnv('GMAIL_APP_PASSWORD')) {
      console.warn('[mail] SMTP no configurado; se saltea el envío.');
      return;
    }
    await getTransporter().sendMail({
      from: `"Amigo Invisible 🎁" <${mailUser}>`,
      to,
      subject: safeSubject(subject),
      html,
    });
  } catch (error) {
    // Si falla un mail, NO rompemos el flujo principal (unión / sorteo).
    console.error('[mail] no se pudo enviar:', error instanceof Error ? error.message : 'desconocido');
  }
}

export async function notifyAdminComplete(input: {
  to: string;
  adminName: string;
  sessionName: string;
  url: string;
  participantCount: number;
}): Promise<void> {
  await sendMail(
    input.to,
    `¡Tu grupo está completo! — ${input.sessionName}`,
    adminCompleteTemplate(input),
  );
}

export async function notifyParticipantDraw(input: {
  to: string;
  displayName: string;
  sessionName: string;
  url: string;
  hasWishlist: boolean;
}): Promise<void> {
  await sendMail(
    input.to,
    `¡Ya se hizo el sorteo! — ${input.sessionName}`,
    drawTemplate(input),
  );
}
