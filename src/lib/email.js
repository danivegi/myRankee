import { Resend } from 'resend';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000';
const FROM     = process.env.EMAIL_FROM ?? 'onboarding@resend.dev';

function getResend() {
  if (!process.env.RESEND_API_KEY) return null;
  return new Resend(process.env.RESEND_API_KEY);
}

const DEFAULT_FOOTER = 'myRankee · Tu comunidad de videojuegos · Si no creaste esta cuenta, ignora este mensaje.';

function buildHtml(body, footer = DEFAULT_FOOTER) {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width"/></head>
<body style="margin:0;padding:0;background:#0A0A0A;font-family:Arial,Helvetica,sans-serif;color:#FFFFFF;">
  <div style="max-width:540px;margin:0 auto;padding:48px 24px;">
    <p style="margin:0 0 4px;font-size:26px;font-weight:900;letter-spacing:-0.5px;color:#FFFFFF;">myrankee</p>
    <div style="height:3px;width:40px;background:#A855F7;margin-bottom:36px;border-radius:2px;"></div>
    ${body}
    <hr style="border:none;border-top:1px solid #1A1A1A;margin:36px 0 20px;"/>
    <p style="font-size:11px;color:#3F3F46;margin:0;text-align:center;">
      ${footer}
    </p>
  </div>
</body>
</html>`;
}

/**
 * Thrown when an email could not be handed to Resend (missing API key in production, network error, or
 * Resend rejected it). Callers must await every send and, on this error, NOT tell the user it was sent.
 */
export class EmailSendError extends Error {
  constructor(kind, reason) {
    super(`email ${kind} not sent: ${reason}`);
    this.name = 'EmailSendError';
  }
}

/** Shown to the user when a send fails (the details stay in the logs). */
export const EMAIL_SEND_FAILED =
  'No hemos podido enviar el correo. Inténtalo de nuevo en unos minutos.';

/**
 * Sends one email and resolves with Resend's `{ id }`, or throws EmailSendError. Logs never contain the
 * token, the link or the full address (t***@domain).
 */
async function send({ kind, to, subject, body, footer }) {
  const masked = maskEmail(to);
  const resend = getResend();
  if (!resend) {
    if (process.env.NODE_ENV === 'production') {
      console.error(`[email:${kind}] ${masked}: RESEND_API_KEY is not set, nothing sent`);
      throw new EmailSendError(kind, 'not configured');
    }
    // Local development without a key: nothing is sent (read the token from the database if needed).
    console.log(`[email:dev] ${kind} → ${masked} (not sent: no RESEND_API_KEY)`);
    return { id: null };
  }

  let result;
  try {
    result = await resend.emails.send({ from: FROM, to, subject, html: buildHtml(body, footer) });
  } catch (e) {
    console.error(`[email:${kind}] ${masked}: request to Resend failed: ${e?.message ?? e}`);
    throw new EmailSendError(kind, 'request failed');
  }
  if (result?.error) {
    const { name, message, statusCode } = result.error;
    console.error(`[email:${kind}] ${masked}: rejected by Resend (${statusCode ?? '?'} ${name ?? ''}): ${message ?? ''}`);
    throw new EmailSendError(kind, name ?? 'rejected');
  }
  console.log(`[email:${kind}] ${masked}: sent (Resend id ${result?.data?.id ?? '?'})`);
  return { id: result?.data?.id ?? null };
}

export async function sendVerificationEmail(email, token, username) {
  const link = `${BASE_URL}/verify-email?token=${token}`;
  return send({
    kind:    'verify',
    to:      email,
    subject: 'Verifica tu cuenta de myRankee',
    body: `
      <p style="font-size:20px;font-weight:700;margin:0 0 10px;">Verifica tu cuenta</p>
      <p style="font-size:14px;color:#A1A1AA;line-height:1.7;margin:0 0 28px;">
        Hola <strong style="color:#FFFFFF;">@${username}</strong>, gracias por unirte a myRankee.<br/>
        Haz clic en el botón para activar tu cuenta.
      </p>
      <a href="${link}"
         style="display:inline-block;background:#A855F7;color:#FFFFFF;text-decoration:none;
                padding:14px 32px;border-radius:8px;font-weight:700;font-size:14px;margin-bottom:28px;">
        Verificar email
      </a>
      <p style="font-size:12px;color:#3F3F46;margin:0;">
        El enlace caduca en 24 horas.<br/>
        Si el botón no funciona, copia este enlace: <span style="color:#A855F7;">${link}</span>
      </p>`,
  });
}

export async function sendPasswordResetEmail(email, token, username) {
  const link = `${BASE_URL}/reset-password?token=${token}`;
  return send({
    kind:    'reset',
    to:      email,
    subject: 'Recupera tu contraseña en myRankee',
    body: `
      <p style="font-size:20px;font-weight:700;margin:0 0 10px;">Recupera tu contraseña</p>
      <p style="font-size:14px;color:#A1A1AA;line-height:1.7;margin:0 0 28px;">
        Hola <strong style="color:#FFFFFF;">@${username}</strong>, recibimos una solicitud para
        restablecer la contraseña de tu cuenta.
      </p>
      <a href="${link}"
         style="display:inline-block;background:#A855F7;color:#FFFFFF;text-decoration:none;
                padding:14px 32px;border-radius:8px;font-weight:700;font-size:14px;margin-bottom:28px;">
        Cambiar contraseña
      </a>
      <p style="font-size:12px;color:#3F3F46;margin:0;">
        El enlace caduca en 1 hora. Si no solicitaste este cambio, ignora este mensaje.<br/>
        Si el botón no funciona, copia este enlace: <span style="color:#A855F7;">${link}</span>
      </p>`,
  });
}

const ACCOUNT_FOOTER = 'myRankee · Tu comunidad de videojuegos · Has recibido este mensaje por un cambio en tu cuenta.';

/** "dani.vega@gmail.com" → "d***@gmail.com" (for the notice sent to the old address). */
export function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

/** Link to confirm a new email address, sent to the NEW address. */
export async function sendEmailChangeVerification(newEmail, token, username) {
  const link = `${BASE_URL}/verify-email-change?token=${token}`;
  return send({
    kind:    'change',
    to:      newEmail,
    subject: 'Confirma tu nuevo email en myRankee',
    footer:  ACCOUNT_FOOTER,
    body: `
      <p style="font-size:20px;font-weight:700;margin:0 0 10px;">Confirma tu nuevo email</p>
      <p style="font-size:14px;color:#A1A1AA;line-height:1.7;margin:0 0 28px;">
        Hola <strong style="color:#FFFFFF;">@${username}</strong>, has pedido usar esta dirección como el email
        de tu cuenta de myRankee.<br/>
        Haz clic en el botón para confirmar el cambio. Hasta entonces, tu cuenta sigue usando tu email anterior.
      </p>
      <a href="${link}"
         style="display:inline-block;background:#A855F7;color:#FFFFFF;text-decoration:none;
                padding:14px 32px;border-radius:8px;font-weight:700;font-size:14px;margin-bottom:28px;">
        Confirmar nuevo email
      </a>
      <p style="font-size:12px;color:#3F3F46;margin:0;">
        El enlace caduca en 24 horas. Si no has pedido este cambio, ignora este mensaje.<br/>
        Si el botón no funciona, copia este enlace: <span style="color:#A855F7;">${link}</span>
      </p>`,
  });
}

/** Heads-up to the CURRENT address that someone asked to move the account to another email. */
export async function sendEmailChangeNotice(oldEmail, newEmail, username) {
  return send({
    kind:    'change-notice',
    to:      oldEmail,
    subject: 'Se ha solicitado cambiar el email de tu cuenta de myRankee',
    footer:  ACCOUNT_FOOTER,
    body: `
      <p style="font-size:20px;font-weight:700;margin:0 0 10px;">Solicitud de cambio de email</p>
      <p style="font-size:14px;color:#A1A1AA;line-height:1.7;margin:0 0 20px;">
        Hola <strong style="color:#FFFFFF;">@${username}</strong>, se ha solicitado cambiar el email de tu cuenta
        de myRankee a <strong style="color:#FFFFFF;">${maskEmail(newEmail)}</strong>.<br/>
        El cambio solo se hará si se confirma desde el enlace que hemos enviado a esa dirección.
      </p>
      <p style="font-size:14px;color:#FFFFFF;line-height:1.7;margin:0 0 28px;">
        Si no has sido tú, cambia tu contraseña cuanto antes desde
        <a href="${BASE_URL}/settings" style="color:#A855F7;">Ajustes</a>
        (o con «¿Olvidaste tu contraseña?» al iniciar sesión).
      </p>`,
  });
}
