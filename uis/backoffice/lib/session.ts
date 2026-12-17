/** Nombre de la cookie `httpOnly` que guarda el JWT. */
export const SESSION_COOKIE = "session";

/**
 * Lee el claim `exp` (segundos desde 1970) del payload de un JWT.
 * NO verifica la firma: solo sirve para comprobaciones optimistas.
 *
 * @param token JWT completo (`cabecera.payload.firma`).
 * @returns El `exp` en segundos, o `null` si el token no se puede leer.
 */
export function getTokenExpiry(token: string): number | null {
  try {
    const parts = token.split(".");
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Indica si un token ya no sirve: no se puede leer o vence en menos de 10 s.
 *
 * El margen evita que el `proxy` deje pasar un token que caduca justo antes
 * de llegar a la API.
 *
 * @param token JWT completo.
 * @returns `true` si el token no se puede leer o ya venció.
 */
export function isTokenExpired(token: string): boolean {
  const exp = getTokenExpiry(token);
  if (exp === null) return true;
  return exp * 1000 <= Date.now() + 10_000;
}
