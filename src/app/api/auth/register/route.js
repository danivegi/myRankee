import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { checkPassword } from '@/lib/password';
import { logSecurityEvent } from '@/lib/security-log';
import { createDefaultNotificationPreferences } from '@/lib/notifications';
import { checkSharedRateLimit, getIp, rateLimitResponse, LIMITS } from '@/lib/rate-limit';
import { validate, userRegistrationSchema, validationErrorResponse } from '@/lib/validation';
import { verifyCaptcha } from '@/lib/captcha';
import { EMAIL_SEND_FAILED, EmailSendError, maskEmail, sendVerificationEmail } from '@/lib/email';
import { DISPOSABLE_EMAIL_ERROR, isDisposableEmail } from '@/lib/email-policy';

// Usernames nobody can register. Usernames are only set here (there's no username change), and compared
// lower-cased.
const BANNED_USERNAMES = new Set([
  // Impersonation / confusing names
  'admin','administrator','mod','moderator','support','staff',
  'system','root','superuser','null','undefined','anonymous','guest',
  'bot','spam','test','abuse','security','api','www','mail',
  // Fixed routes that would shadow a profile. /user/<username> (web, app deep links) and
  // /api/users/<username> (profile API used by web and app): a fixed route next to the dynamic segment wins,
  // so a user with one of these names could never open their own profile.
  //   /user/edit                → redirect to Ajustes (next.config.mjs)
  //   /api/users/{avatar,banner,email,password,profile,search}
  // Fixed routes with a hyphen (delete-account, export-data, notification-preferences, social-links) can't
  // clash: usernames only allow letters, digits and "_". Add new fixed routes under /user/ or /api/users/ here.
  'edit','avatar','banner','email','password','profile','search',
]);

// Case-insensitive, like login (LOWER(email) / LOWER(username)) and the unique indexes on users.
async function findTakenField(email, username) {
  const existing = await pool.query(
    'SELECT email FROM users WHERE lower(email) = lower($1) OR lower(username) = lower($2) LIMIT 1',
    [email, username]
  );
  if (!existing.rows.length) return null;
  return existing.rows[0].email?.toLowerCase() === email.toLowerCase()
    ? 'El correo electrónico'
    : 'El nombre de usuario';
}

function alreadyInUse(field) {
  return Response.json({ error: `${field} ya está en uso` }, { status: 409 });
}

export async function POST(request) {
  try {

    const ip = getIp(request);
    const rl = await checkSharedRateLimit(`auth:reg:${ip}`, LIMITS.auth.limit, LIMITS.auth.windowMs);
    if (!rl.success) {
      logSecurityEvent({ eventType: 'rate_limit_exceeded', ip, metadata: { endpoint: 'register' } });
      return rateLimitResponse(rl.retryAfter);
    }

    const body = await request.json().catch(() => ({}));
    console.log('[register] Fields received:', Object.keys(body));

    // Honeypot check — bots fill hidden fields, humans leave them blank
    if (body.website) {
      logSecurityEvent({ eventType: 'honeypot_triggered', ip, metadata: { endpoint: 'register' } });
      return Response.json({ message: 'Cuenta creada. Revisa tu correo para verificarla.' }, { status: 201 });
    }

    // Check registration attempt frequency from DB
    const windowMs = 60 * 60 * 1000; // 1 hour
    const windowStart = new Date(Date.now() - windowMs);
    const attemptsRes = await pool.query(
      `SELECT COUNT(*) FROM registration_attempts WHERE ip_address = $1 AND created_at > $2`,
      [ip, windowStart]
    );
    if (parseInt(attemptsRes.rows[0].count) >= 20) {
      logSecurityEvent({ eventType: 'registration_spam', ip });
      return Response.json({ error: 'Demasiados intentos de registro. Espera una hora.' }, { status: 429 });
    }

    const { ok, data, errors } = validate(userRegistrationSchema, body);
    if (!ok) {
      console.log('[register] Validation failed:', errors);
      return validationErrorResponse(errors);
    }

    const { nombre, apellido, username, email, password, age_confirmed, captcha_token } = data;

    // Captcha verification
    const captchaOk = await verifyCaptcha(captcha_token);
    if (!captchaOk) {
      return Response.json({ error: 'Verificación de seguridad fallida. Inténtalo de nuevo.' }, { status: 400 });
    }

    // Disposable email check (rejected up front: we never pretend to send to them)
    if (isDisposableEmail(email)) {
      return Response.json({ error: DISPOSABLE_EMAIL_ERROR }, { status: 400 });
    }

    // Banned username check
    if (BANNED_USERNAMES.has(username.toLowerCase())) {
      return Response.json({ error: 'Este nombre de usuario no está disponible.' }, { status: 400 });
    }

    const { valid, results } = checkPassword(password);
    if (!valid) {
      const missing = (results ?? []).filter((r) => !r.met).map((r) => r.label);
      return Response.json({ error: `La contraseña no cumple los requisitos: ${missing.join(', ')}` }, { status: 400 });
    }

    // Log attempt before uniqueness check to track spam
    await pool.query(
      `INSERT INTO registration_attempts (ip_address, email, successful) VALUES ($1, $2, false)`,
      [ip, email]
    ).catch(() => {});

    const taken = await findTakenField(email, username);
    if (taken) return alreadyInUse(taken);

    const password_hash = await bcrypt.hash(password, 10);

    let dbResult;
    try {
      dbResult = await pool.query(
        `INSERT INTO users (nombre, apellido, username, email, password_hash, email_verified, terms_accepted_at, age_confirmed)
         VALUES ($1, $2, $3, $4, $5, false, NOW(), $6)
         RETURNING id, username, email`,
        [nombre, apellido, username, email, password_hash, age_confirmed === true]
      );
    } catch (err) {
      // Unique indexes on lower(email) / lower(username): a simultaneous signup won the race.
      if (err.code === '23505') {
        return alreadyInUse((await findTakenField(email, username)) ?? 'El correo electrónico o el nombre de usuario');
      }
      throw err;
    }

    const user = dbResult.rows[0];

    await createDefaultNotificationPreferences(user.id).catch(() => {});

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO email_verifications (user_id, token, expires_at) VALUES ($1, $2, $3)`,
      [user.id, verificationToken, verificationExpiry]
    );
    // Awaited: on Vercel nothing runs after the response is sent, so a send that isn't awaited can be cut
    // off before it reaches Resend (that's how registrations got "revisa tu correo" and no email).
    try {
      await sendVerificationEmail(email, verificationToken, username);
    } catch (err) {
      if (!(err instanceof EmailSendError)) throw err;
      // No verification email = no usable account: undo the signup (cascades to its verification token and
      // preferences) so the same email and username can register again, and say what happened.
      await pool.query('DELETE FROM users WHERE id = $1', [user.id])
        .catch((e) => console.error('[register] could not undo the signup after a failed email:', e.message));
      console.error(`[register] verification email not sent to ${maskEmail(email)}: signup undone`);
      return Response.json(
        { error: `No hemos podido enviarte el correo de verificación, así que no se ha creado la cuenta. ${EMAIL_SEND_FAILED}` },
        { status: 502 }
      );
    }

    // Mark the latest attempt for this IP + email as successful
    // (PostgreSQL has no UPDATE … ORDER BY/LIMIT, so pick the row in a subquery)
    await pool.query(
      `UPDATE registration_attempts SET successful = true
       WHERE id = (
         SELECT id FROM registration_attempts
         WHERE ip_address = $1 AND email = $2
         ORDER BY created_at DESC
         LIMIT 1
       )`,
      [ip, email]
    ).catch((e) => console.error('[register] Could not mark registration attempt as successful:', e.message));

    logSecurityEvent({
      userId: user.id,
      eventType: 'register',
      ip,
      userAgent: request.headers.get('user-agent'),
      metadata: { email, username },
    });

    return Response.json(
      { message: 'Cuenta creada. Revisa tu correo para verificarla.', email },
      { status: 201 }
    );
  } catch (err) {
    console.error('[register] Unexpected error:', err);
    return Response.json({ error: 'Error del servidor. Inténtalo de nuevo.' }, { status: 500 });
  }
}
