/**
 * The message to show for a failed API call: the server's own text first (field-level Zod details
 * before the generic "Datos inválidos"), else `fallback`. Never show a success message without
 * checking `res.ok` — use this for the error branch instead.
 */
export function apiErrorMessage(data, fallback) {
  const detail = Array.isArray(data?.details) ? data.details.find((d) => d?.message)?.message : null;
  if (detail) return detail;
  if (typeof data?.error === 'string' && data.error) return data.error;
  return fallback;
}

/** Reads a fetch Response's JSON body without throwing (empty/invalid bodies → {}). */
export async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}
