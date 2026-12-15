export function authCookieForRequest(cookie: string, requestUrl: string) {
  const url = new URL(requestUrl);
  let value = cookie.replace(/;\s*Domain=[^;]*/gi, "");
  if (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    value = value.replace(/;\s*Secure\b/gi, "").replace(/;\s*SameSite=None/gi, "; SameSite=Lax");
  } else if (!/;\s*Secure\b/i.test(value)) {
    value += "; Secure";
  }
  return value;
}
