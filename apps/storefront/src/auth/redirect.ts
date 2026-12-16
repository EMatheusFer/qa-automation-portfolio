/**
 * Safe post-login redirect targets.
 *
 * The `redirect` query parameter comes from the URL, so it is attacker
 * controlled: honoring it blindly would be an open redirect ("sign in
 * and land on a phishing page"). Only internal absolute paths survive —
 * anything with a scheme, a protocol-relative `//host`, backslashes or
 * encoded slashes falls back. Auth pages are refused as targets too, so
 * a crafted link cannot bounce a signed-in user back to the login form.
 */

const AUTH_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);

export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || value.length === 0) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.includes("\\") || value.includes("://")) return fallback;
  // Encoded slashes/backslashes can be re-decoded downstream into a
  // protocol-relative URL; legitimate in-store paths do not need them.
  if (/%2f|%5c/i.test(value)) return fallback;
  // Whitespace and control characters have no place in a redirect target.
  if (/\s|\p{Cc}/u.test(value)) return fallback;

  let url: URL;
  try {
    url = new URL(value, "http://internal.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "http://internal.invalid") return fallback;

  // Re-validate the NORMALIZED pathname, not just the raw string: the
  // URL parser resolves dot segments, so "/..//evil.com",
  // "/%2e%2e//evil.com" and "/account/..//evil.com" all normalize to the
  // protocol-relative "//evil.com" even though the raw input passed
  // every check above. Returning that would be the open redirect this
  // function exists to prevent.
  const pathname = url.pathname;
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.startsWith("/\\")) {
    return fallback;
  }
  if (pathname.includes("\\") || /%2f|%5c/i.test(pathname)) return fallback;

  // Auth pages are refused however they are spelled: trailing slashes
  // ("/login/") and case ("/LOGIN", which the router also matches) must
  // not slip a signed-in user back onto a guest-only page.
  const normalizedAuthPath = pathname.replace(/\/+$/, "").toLowerCase();
  if (AUTH_PATHS.has(normalizedAuthPath)) return fallback;

  return `${pathname}${url.search}${url.hash}`;
}
