/**
 * Which addresses we accept for accounts (registration and email change).
 *
 * Disposable / temporary inboxes are rejected with a clear message instead of "sending" to them. A domain
 * matches itself and its subdomains (`x.mailinator.com`). mail-tester.com is deliberately NOT here: it's
 * used to test deliverability (each test address is single-use and shows the message content).
 */
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'throwam.com', 'yopmail.com',
  'sharklasers.com', 'guerrillamailblock.com', 'grr.la', 'guerrillamail.info',
  'spam4.me', 'trashmail.com', 'trashmail.me', 'trashmail.net', 'dispostable.com',
  'maildrop.cc', 'discard.email', 'fakeinbox.com', 'mailnull.com', 'spamgourmet.com',
  'trashmail.at', 'trashmail.io', 'trashmail.org', 'tempinbox.com', 'getairmail.com',
]);

export const DISPOSABLE_EMAIL_ERROR = 'No se permiten correos temporales o desechables.';

export function isDisposableEmail(email) {
  const domain = String(email).split('@')[1]?.toLowerCase().trim();
  if (!domain) return false;
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    if (DISPOSABLE_DOMAINS.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}
