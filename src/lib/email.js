import { Resend } from 'resend';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000';
const FROM     = process.env.EMAIL_FROM ?? 'onboarding@resend.dev';

function getResend() {
  if (!process.env.RESEND_API_KEY) return null;
  return new Resend(process.env.RESEND_API_KEY);
}

const DEFAULT_FOOTER = 'myRankee · Tu comunidad de videojuegos · Si no creaste esta cuenta, ignora este mensaje.';

/*
 * Every email is rendered twice from the same content: HTML and a plain-text part (an HTML-only message
 * scores worse with spam filters, and some clients/users read text). Content strings support two tiny
 * marks: **bold** and [label](url).
 *
 * Colours: dark like the site, but readable — text at least 4.5:1 on the #0A0A0A background (body #D4D4D8,
 * secondary #A1A1AA, links #C084FC) and white on the #9333EA button. `color-scheme: dark` tells mail apps
 * the message is already dark so they don't invert it.
 */
const C = {
  bg: '#0A0A0A',
  heading: '#FFFFFF',
  text: '#D4D4D8',
  muted: '#A1A1AA',
  link: '#C084FC',
  button: '#9333EA',
  rule: '#27272A',
  accent: '#A855F7',
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineHtml(value) {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, `<strong style="color:${C.heading};">$1</strong>`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, `<a href="$2" style="color:${C.link};text-decoration:underline;">$1</a>`);
}

function inlineText(value) {
  return String(value)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)');
}

/**
 * { subject, heading, paragraphs[], button?: {label, url}, notes[], footer } → { html, text }.
 * With a button, the link is also written out at the end ("Si el botón no funciona…").
 */
export function renderEmail({ subject, heading, paragraphs = [], button = null, notes = [], footer = DEFAULT_FOOTER }) {
  const lines = [
    '<!DOCTYPE html>',
    '<html lang="es">',
    '<head>',
    '<meta charset="utf-8"/>',
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
    '<meta name="color-scheme" content="dark"/>',
    '<meta name="supported-color-schemes" content="dark"/>',
    `<title>${escapeHtml(subject)}</title>`,
    '</head>',
    `<body bgcolor="${C.bg}" style="margin:0;padding:0;background:${C.bg};font-family:Arial,Helvetica,sans-serif;color:${C.text};">`,
    '<div style="max-width:540px;margin:0 auto;padding:40px 24px;">',
    `<p style="margin:0 0 4px;font-size:26px;font-weight:900;letter-spacing:-0.5px;color:${C.heading};">myRankee</p>`,
    `<div style="height:3px;width:40px;background:${C.accent};margin-bottom:32px;border-radius:2px;"></div>`,
    `<h1 style="font-size:21px;font-weight:700;line-height:1.3;margin:0 0 14px;color:${C.heading};">${escapeHtml(heading)}</h1>`,
    ...paragraphs.map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 16px;color:${C.text};">${inlineHtml(p)}</p>`),
  ];
  if (button) {
    lines.push(
      '<p style="margin:24px 0 28px;">' +
        `<a href="${escapeHtml(button.url)}" style="display:inline-block;background:${C.button};color:#FFFFFF;text-decoration:none;padding:14px 30px;border-radius:8px;font-weight:700;font-size:15px;">${escapeHtml(button.label)}</a>` +
        '</p>'
    );
  }
  lines.push(...notes.map((n) => `<p style="font-size:13px;line-height:1.6;margin:0 0 8px;color:${C.muted};">${inlineHtml(n)}</p>`));
  if (button) {
    lines.push(
      `<p style="font-size:13px;line-height:1.6;margin:0;color:${C.muted};">Si el botón no funciona, copia este enlace en tu navegador:<br/>` +
        `<a href="${escapeHtml(button.url)}" style="color:${C.link};word-break:break-all;">${escapeHtml(button.url)}</a></p>`
    );
  }
  lines.push(
    `<hr style="border:none;border-top:1px solid ${C.rule};margin:32px 0 18px;"/>`,
    `<p style="font-size:12px;line-height:1.6;color:${C.muted};margin:0;text-align:center;">${escapeHtml(footer)}</p>`,
    '</div>',
    '</body>',
    '</html>'
  );

  const text = [
    'myRankee',
    '',
    heading,
    '',
    ...paragraphs.flatMap((p) => [inlineText(p), '']),
    ...(button ? [`${button.label}:`, button.url, ''] : []),
    ...notes.map(inlineText),
    ...(notes.length ? [''] : []),
    '--',
    footer,
  ].join('\n');

  return { html: lines.join('\n'), text };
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
async function send({ kind, to, ...content }) {
  const { subject } = content;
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
    const { html, text } = renderEmail(content);
    result = await resend.emails.send({ from: FROM, to, subject, html, text });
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
  return send({
    kind:       'verify',
    to:         email,
    subject:    'Verifica tu cuenta de myRankee',
    heading:    'Verifica tu cuenta',
    paragraphs: [
      `Hola **@${username}**, gracias por unirte a myRankee.`,
      'Pulsa el botón para activar tu cuenta.',
    ],
    button: { label: 'Verificar email', url: `${BASE_URL}/verify-email?token=${token}` },
    notes:  ['El enlace caduca en 24 horas.'],
  });
}

export async function sendPasswordResetEmail(email, token, username) {
  return send({
    kind:       'reset',
    to:         email,
    subject:    'Recupera tu contraseña en myRankee',
    heading:    'Recupera tu contraseña',
    paragraphs: [
      `Hola **@${username}**, hemos recibido una solicitud para restablecer la contraseña de tu cuenta.`,
    ],
    button: { label: 'Cambiar contraseña', url: `${BASE_URL}/reset-password?token=${token}` },
    notes:  ['El enlace caduca en 1 hora. Si no has pedido este cambio, ignora este mensaje: tu contraseña no cambia.'],
  });
}

const ACCOUNT_FOOTER = 'myRankee · Tu comunidad de videojuegos · Has recibido este mensaje por un cambio en tu cuenta.';

/** "dani.vega@gmail.com" → "d***@gmail.com" (logs, and the notice sent to the old address). */
export function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

/** Link to confirm a new email address, sent to the NEW address. */
export async function sendEmailChangeVerification(newEmail, token, username) {
  return send({
    kind:       'change',
    to:         newEmail,
    subject:    'Confirma tu nuevo email en myRankee',
    heading:    'Confirma tu nuevo email',
    paragraphs: [
      `Hola **@${username}**, has pedido usar esta dirección como el email de tu cuenta de myRankee.`,
      'Pulsa el botón para confirmar el cambio. Hasta entonces, tu cuenta sigue usando tu email anterior.',
    ],
    button: { label: 'Confirmar nuevo email', url: `${BASE_URL}/verify-email-change?token=${token}` },
    notes:  ['El enlace caduca en 24 horas. Si no has pedido este cambio, ignora este mensaje.'],
    footer: ACCOUNT_FOOTER,
  });
}

/** Heads-up to the CURRENT address that someone asked to move the account to another email. */
export async function sendEmailChangeNotice(oldEmail, newEmail, username) {
  return send({
    kind:       'change-notice',
    to:         oldEmail,
    subject:    'Se ha solicitado cambiar el email de tu cuenta de myRankee',
    heading:    'Solicitud de cambio de email',
    paragraphs: [
      `Hola **@${username}**, se ha solicitado cambiar el email de tu cuenta de myRankee a **${maskEmail(newEmail)}**.`,
      'El cambio solo se hará si se confirma desde el enlace que hemos enviado a esa dirección.',
      `**Si no has sido tú**, cambia tu contraseña cuanto antes desde [Ajustes](${BASE_URL}/settings) (o con «¿Olvidaste tu contraseña?» al iniciar sesión).`,
    ],
    footer: ACCOUNT_FOOTER,
  });
}
