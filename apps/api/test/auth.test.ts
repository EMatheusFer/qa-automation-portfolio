import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

type App = Awaited<ReturnType<typeof buildApp>>;
type InjectResponse = Awaited<ReturnType<App["inject"]>>;

const PASSWORD = "correct-horse-8";
const DAY_MS = 24 * 60 * 60 * 1000;

function setCookie(response: InjectResponse): string {
  const header = response.headers["set-cookie"];
  expect(typeof header).toBe("string");
  return header as string;
}

/** The `name=value` pair a browser would send back on the next request. */
function cookiePair(response: InjectResponse): string {
  return setCookie(response).split(";")[0] as string;
}

function expectNoSecrets(response: InjectResponse, secrets: string[] = [PASSWORD]) {
  for (const secret of secrets) {
    expect(response.body).not.toContain(secret);
  }
  expect(response.body).not.toContain("passwordHash");
  expect(response.body).not.toContain("scrypt$");
}

async function register(
  app: App,
  overrides: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return app.inject({
    method: "POST",
    url: "/api/auth/register",
    headers,
    payload: { name: "Matheus QA", email: "matheus@example.com", password: PASSWORD, ...overrides },
  });
}

async function login(
  app: App,
  overrides: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return app.inject({
    method: "POST",
    url: "/api/auth/login",
    headers,
    payload: { email: "matheus@example.com", password: PASSWORD, ...overrides },
  });
}

describe("auth API", () => {
  let app: App | undefined;
  let nowMs = Date.parse("2026-12-16T12:00:00.000Z");

  /** App with the test API on and a clock the test advances by hand. */
  async function buildTestApp() {
    nowMs = Date.parse("2026-12-16T12:00:00.000Z");
    app = await buildApp({ enableTestApi: true, now: () => nowMs });
    return app;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("registers an active account and signs the user in immediately", async () => {
    const api = await buildTestApp();

    const response = await register(api, {
      name: "  Matheus QA  ",
      email: "  Matheus@Example.COM ",
    });
    expect(response.statusCode).toBe(201);
    const user = response.json().data.user;
    expect(user).toMatchObject({ name: "Matheus QA", email: "matheus@example.com" });
    expect(user.id).toMatch(/^usr_/);
    expect(user.createdAt).toBe("2026-12-16T12:00:00.000Z");
    expectNoSecrets(response);

    const cookie = setCookie(response);
    expect(cookie).toContain("qa_portfolio_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).not.toContain("Secure");
    // No remember-me on registration: browser-session cookie, no Max-Age.
    expect(cookie).not.toContain("Max-Age");

    const me = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookiePair(response) },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().data.user.id).toBe(user.id);
    expectNoSecrets(me);

    const anonymous = await api.inject({ method: "GET", url: "/api/auth/me" });
    expect(anonymous.statusCode).toBe(401);
    expect(anonymous.json().error.code).toBe("UNAUTHORIZED");

    const garbage = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: "qa_portfolio_session=not-a-real-token" },
    });
    expect(garbage.statusCode).toBe(401);
    expect(setCookie(garbage)).toContain("Max-Age=0");
  });

  it("validates registration field by field", async () => {
    const api = await buildTestApp();
    const cases: Array<{ payload: Record<string, unknown>; field: string }> = [
      { payload: { email: "a@example.com", password: PASSWORD }, field: "name" },
      { payload: { name: "   ", email: "a@example.com", password: PASSWORD }, field: "name" },
      { payload: { name: "A", password: PASSWORD }, field: "email" },
      { payload: { name: "A", email: "not-an-email", password: PASSWORD }, field: "email" },
      { payload: { name: "A", email: "a@example.com" }, field: "password" },
      // Minimum is 8 characters; 7 is refused, with no symbol/uppercase rules.
      { payload: { name: "A", email: "a@example.com", password: "1234567" }, field: "password" },
      {
        payload: { name: "A", email: "a@example.com", password: PASSWORD, admin: true },
        field: "admin",
      },
    ];

    for (const { payload, field } of cases) {
      const response = await api.inject({
        method: "POST",
        url: "/api/auth/register",
        payload,
      });
      expect(response.statusCode, JSON.stringify(payload)).toBe(400);
      expect(response.json().error.code).toBe("VALIDATION_ERROR");
      expect(response.json().error.message).toContain(`"${field}"`);
      expectNoSecrets(response);
    }

    // Exactly 8 plain characters is a valid password.
    const ok = await register(api, { password: "12345678" });
    expect(ok.statusCode).toBe(201);
  });

  it("rejects duplicate emails regardless of case and spacing", async () => {
    const api = await buildTestApp();
    expect((await register(api)).statusCode).toBe(201);

    const duplicate = await register(api, { email: "  MATHEUS@example.com " });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe("EMAIL_ALREADY_REGISTERED");
    expectNoSecrets(duplicate);

    // Login normalizes the same way.
    const loggedIn = await login(api, { email: " Matheus@EXAMPLE.com" });
    expect(loggedIn.statusCode).toBe(200);
  });

  it("lets only one of two concurrent registrations with the same email win", async () => {
    const api = await buildTestApp();

    const [first, second] = await Promise.all([register(api), register(api)]);
    expect([first.statusCode, second.statusCode].sort()).toEqual([201, 409]);
  });

  it("logs in, and answers wrong password and unknown email identically", async () => {
    const api = await buildTestApp();
    await register(api);

    const wrongPassword = await login(api, { password: "wrong-password" });
    expect(wrongPassword.statusCode).toBe(401);
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();

    const unknownEmail = await login(api, { email: "nobody@example.com" });
    expect(unknownEmail.statusCode).toBe(401);
    expect(unknownEmail.json()).toEqual(wrongPassword.json());
    expect(wrongPassword.json().error).toEqual({
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    });

    // A too-short guess is a wrong credential (401), not a validation hint.
    const shortGuess = await login(api, { password: "short" });
    expect(shortGuess.statusCode).toBe(401);
    expect(shortGuess.json()).toEqual(wrongPassword.json());

    const ok = await login(api);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.user.email).toBe("matheus@example.com");
    expectNoSecrets(ok);
    expect(setCookie(ok)).not.toContain("Max-Age");
  });

  it("rememberMe makes a persistent 30-day cookie; without it, a session cookie", async () => {
    const api = await buildTestApp();
    await register(api);

    const sessionOnly = await login(api, { rememberMe: false });
    expect(setCookie(sessionOnly)).not.toContain("Max-Age");

    const remembered = await login(api, { rememberMe: true });
    expect(setCookie(remembered)).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
    expect(setCookie(remembered)).toContain("HttpOnly");
  });

  it("logout invalidates the server session and clears the cookie", async () => {
    const api = await buildTestApp();
    const registered = await register(api);
    const cookie = cookiePair(registered);

    const logout = await api.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie },
    });
    expect(logout.statusCode).toBe(204);
    expect(setCookie(logout)).toContain("qa_portfolio_session=;");
    expect(setCookie(logout)).toContain("Max-Age=0");
    expect(setCookie(logout)).toContain("HttpOnly");

    // The old cookie is dead server-side, not just cleared in the browser.
    const me = await api.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(401);

    // Logging out without a session is still a clean 204.
    const anonymous = await api.inject({ method: "POST", url: "/api/auth/logout" });
    expect(anonymous.statusCode).toBe(204);
  });

  it("logs out with an empty JSON body instead of failing and keeping the session", async () => {
    const api = await buildTestApp();
    const cookie = cookiePair(await register(api));

    // Common client pattern: Content-Type application/json, no body.
    // This used to 400 in the JSON parser before the handler ran, so
    // the "logout" silently left the session alive.
    const logout = await api.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie, "content-type": "application/json" },
      payload: "",
    });
    expect(logout.statusCode).toBe(204);
    const me = await api.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(401);

    // Idempotent: repeating it (also whitespace-only) stays a clean 204.
    const again = await api.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie, "content-type": "application/json; charset=utf-8" },
      payload: "  ",
    });
    expect(again.statusCode).toBe(204);
  });

  it("treats an empty JSON body as no body, but malformed JSON stays an honest 400", async () => {
    const api = await buildTestApp();
    // A route that needs fields answers its normal validation error,
    // naming the field — not a parser error.
    const empty = await api.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "content-type": "application/json" },
      payload: "",
    });
    expect(empty.statusCode).toBe(400);
    expect(empty.json().error.code).toBe("VALIDATION_ERROR");

    const malformed = await api.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json().error.code).toBe("BAD_REQUEST");
  });

  it("rejects a whitespace-only password and marks private responses no-store", async () => {
    const api = await buildTestApp();
    const weak = await register(api, { password: "        " });
    expect(weak.statusCode).toBe(400);
    expect(weak.json().error.code).toBe("VALIDATION_ERROR");

    const cookie = cookiePair(await register(api));
    const me = await api.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.headers["cache-control"]).toBe("no-store");
    expect(me.headers["x-content-type-options"]).toBe("nosniff");

    // The public catalog stays cacheable (but still nosniff).
    const catalog = await api.inject({ method: "GET", url: "/api/products" });
    expect(catalog.headers["cache-control"]).toBeUndefined();
    expect(catalog.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("expires sessions by the injected clock: 7 days, or 30 with rememberMe", async () => {
    const api = await buildTestApp();
    const registered = await register(api);
    const sessionCookie = cookiePair(registered);
    const rememberedCookie = cookiePair(await login(api, { rememberMe: true }));

    const me = (cookie: string) =>
      api.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });

    nowMs += 7 * DAY_MS - 1000;
    expect((await me(sessionCookie)).statusCode).toBe(200);

    nowMs += 2000; // 7 days + 1s after registration
    expect((await me(sessionCookie)).statusCode).toBe(401);
    expect((await me(rememberedCookie)).statusCode).toBe(200);

    nowMs += 23 * DAY_MS; // 30 days + 1s after login
    expect((await me(rememberedCookie)).statusCode).toBe(401);
  });

  it("a correct login before the limit resets the failure counter", async () => {
    const api = await buildTestApp();
    await register(api);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await login(api, { password: "wrong-password" })).statusCode).toBe(401);
    }
    expect((await login(api)).statusCode).toBe(200);

    // Counter was reset: another 4 failures still do not lock the account.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await login(api, { password: "wrong-password" })).statusCode).toBe(401);
    }
    expect((await login(api)).statusCode).toBe(200);
  });

  it("locks login for 15 minutes after 5 consecutive failures", async () => {
    const api = await buildTestApp();
    await register(api);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await login(api, { password: "wrong-password" })).statusCode).toBe(401);
    }

    // Even the correct password is refused while locked.
    const locked = await login(api);
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe("TOO_MANY_ATTEMPTS");
    const retryAfter = Number(locked.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(15 * 60);
    expect((await login(api, { password: "wrong-password" })).statusCode).toBe(429);

    nowMs += 15 * 60 * 1000 - 1000;
    expect((await login(api)).statusCode).toBe(429);

    nowMs += 1000; // lock window over
    expect((await login(api)).statusCode).toBe(200);

    // And the counter starts clean after the lock.
    expect((await login(api, { password: "wrong-password" })).statusCode).toBe(401);
    expect((await login(api)).statusCode).toBe(200);
  });

  it("lockout holds against a parallel burst of wrong passwords", async () => {
    const api = await buildTestApp();
    await register(api);

    // All 20 attempts start before any password check can finish. At most
    // 5 may be verified and answered 401; the excess is refused with 429
    // and a Retry-After instead of slipping past the lock check together.
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => login(api, { password: "wrong-password" })),
    );
    const statuses = responses.map((response) => response.statusCode);
    expect(statuses.filter((status) => status === 401)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(15);
    for (const response of responses) {
      if (response.statusCode === 429) {
        expect(response.json().error.code).toBe("TOO_MANY_ATTEMPTS");
        expect(Number(response.headers["retry-after"])).toBeGreaterThanOrEqual(1);
      }
    }

    // The lock is real afterwards: even the correct password gets 429 with
    // the remaining lock window as Retry-After.
    const locked = await login(api);
    expect(locked.statusCode).toBe(429);
    expect(Number(locked.headers["retry-after"])).toBeGreaterThan(60);
    expect(Number(locked.headers["retry-after"])).toBeLessThanOrEqual(15 * 60);
  });

  it("locks unknown emails the same way, so lockout cannot enumerate accounts", async () => {
    const api = await buildTestApp();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await login(api, { email: "ghost@example.com" });
      expect(response.statusCode).toBe(401);
    }
    const locked = await login(api, { email: "ghost@example.com" });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("resets the password end to end and invalidates existing sessions", async () => {
    const api = await buildTestApp();
    const registered = await register(api);
    const oldCookie = cookiePair(registered);

    const forgot = await api.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "matheus@example.com" },
    });
    expect(forgot.statusCode).toBe(200);
    // Generic anti-enumeration answer that does not claim an email was
    // sent: email delivery does not exist yet in this slice.
    expect(forgot.json().data.message).toBe(
      "If an account exists for this email, a password reset token has been created.",
    );
    expect(forgot.body).not.toContain("sent");
    expect(forgot.body).not.toContain("link");

    // The token is retrieved through the test API — currently the only
    // delivery channel, until email delivery exists.
    const delivered = await api.inject({
      method: "POST",
      url: "/api/test/password-reset-token",
      payload: { email: " Matheus@Example.com " },
    });
    expect(delivered.statusCode).toBe(200);
    const { token, expiresAt } = delivered.json().data;
    expect(typeof token).toBe("string");
    expect(forgot.body).not.toContain(token);
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(Date.parse(expiresAt) - nowMs).toBe(60 * 60 * 1000);

    const wrongToken = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token: "not-the-token", password: "new-password-9" },
    });
    expect(wrongToken.statusCode).toBe(400);
    expect(wrongToken.json().error.code).toBe("INVALID_RESET_TOKEN");

    const reset = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: "new-password-9" },
    });
    expect(reset.statusCode).toBe(200);
    expectNoSecrets(reset, [PASSWORD, "new-password-9", token]);

    // Single use: the same token cannot be redeemed again.
    const reused = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: "another-password-1" },
    });
    expect(reused.statusCode).toBe(400);

    // Sessions from before the reset are invalidated.
    const me = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: oldCookie },
    });
    expect(me.statusCode).toBe(401);

    // Old password fails, new password works.
    expect((await login(api)).statusCode).toBe(401);
    expect((await login(api, { password: "new-password-9" })).statusCode).toBe(200);
  });

  it("forgot-password is generic for unknown emails and tokens expire in 1 hour", async () => {
    const api = await buildTestApp();
    await register(api);

    const known = await api.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "matheus@example.com" },
    });
    const unknown = await api.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "nobody@example.com" },
    });
    expect(unknown.statusCode).toBe(known.statusCode);
    expect(unknown.json()).toEqual(known.json());

    const noToken = await api.inject({
      method: "POST",
      url: "/api/test/password-reset-token",
      payload: { email: "nobody@example.com" },
    });
    expect(noToken.statusCode).toBe(404);

    const firstToken = (
      await api.inject({
        method: "POST",
        url: "/api/test/password-reset-token",
        payload: { email: "matheus@example.com" },
      })
    ).json().data.token;

    // A second request replaces the first token.
    await api.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "matheus@example.com" },
    });
    const secondToken = (
      await api.inject({
        method: "POST",
        url: "/api/test/password-reset-token",
        payload: { email: "matheus@example.com" },
      })
    ).json().data.token;
    expect(secondToken).not.toBe(firstToken);

    const stale = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token: firstToken, password: "new-password-9" },
    });
    expect(stale.statusCode).toBe(400);

    nowMs += 60 * 60 * 1000 + 1000; // past the 1-hour validity
    const expired = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token: secondToken, password: "new-password-9" },
    });
    expect(expired.statusCode).toBe(400);
    expect(expired.json().error.code).toBe("INVALID_RESET_TOKEN");

    // Password never changed.
    expect((await login(api)).statusCode).toBe(200);
  });

  it("validates forgot/reset bodies", async () => {
    const api = await buildTestApp();

    const badEmail = await api.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "not-an-email" },
    });
    expect(badEmail.statusCode).toBe(400);
    expect(badEmail.json().error.message).toContain('"email"');

    const shortPassword = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token: "some-token", password: "1234567" },
    });
    expect(shortPassword.statusCode).toBe(400);
    expect(shortPassword.json().error.message).toContain('"password"');

    const missingToken = await api.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { password: "new-password-9" },
    });
    expect(missingToken.statusCode).toBe(400);
    expect(missingToken.json().error.message).toContain('"token"');
  });

  it("seeds and purges users by ID through the test API", async () => {
    const api = await buildTestApp();

    const seeded = await api.inject({
      method: "POST",
      url: "/api/test/users",
      payload: { name: "Seed User", email: "seed@example.com", password: PASSWORD },
    });
    expect(seeded.statusCode).toBe(201);
    expect(seeded.headers["set-cookie"]).toBeUndefined(); // seed does not sign in
    expectNoSecrets(seeded);
    const seedId = seeded.json().data.user.id;

    const duplicateSeed = await api.inject({
      method: "POST",
      url: "/api/test/users",
      payload: { name: "Seed User", email: "SEED@example.com", password: PASSWORD },
    });
    expect(duplicateSeed.statusCode).toBe(409);

    const other = await api.inject({
      method: "POST",
      url: "/api/test/users",
      payload: { name: "Other User", email: "other@example.com", password: PASSWORD },
    });
    const otherId = other.json().data.user.id;
    const otherLogin = await login(api, { email: "other@example.com" });
    expect(otherLogin.statusCode).toBe(200);
    const otherCookie = cookiePair(otherLogin);

    // Purge removes exactly the named user.
    const purge = await api.inject({ method: "DELETE", url: `/api/test/users/${seedId}` });
    expect(purge.statusCode).toBe(204);
    expect((await login(api, { email: "seed@example.com" })).statusCode).toBe(401);
    expect((await login(api, { email: "other@example.com" })).statusCode).toBe(200);

    // Idempotent: purging again (or an unknown id) is still 204.
    expect(
      (await api.inject({ method: "DELETE", url: `/api/test/users/${seedId}` })).statusCode,
    ).toBe(204);

    // Purging a signed-in user kills their sessions too.
    await api.inject({ method: "DELETE", url: `/api/test/users/${otherId}` });
    const me = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: otherCookie },
    });
    expect(me.statusCode).toBe(401);
  });

  it("isolates users and sessions between test-run namespaces", async () => {
    const api = await buildTestApp();
    const workerA = { "x-test-run-id": "worker-a" };
    const workerB = { "x-test-run-id": "worker-b" };

    const registeredA = await register(api, {}, workerA);
    expect(registeredA.statusCode).toBe(201);
    const cookieA = cookiePair(registeredA);

    // Same credentials do not exist in worker B, and can register there.
    expect((await login(api, {}, workerB)).statusCode).toBe(401);
    const registeredB = await register(api, {}, workerB);
    expect(registeredB.statusCode).toBe(201);
    expect(registeredB.json().data.user.id).not.toBe(registeredA.json().data.user.id);

    // Worker A's session means nothing in worker B's namespace.
    const meInB = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { ...workerB, cookie: cookieA },
    });
    expect(meInB.statusCode).toBe(401);
    const meInA = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { ...workerA, cookie: cookieA },
    });
    expect(meInA.statusCode).toBe(200);

    // Resetting worker A clears its auth state and leaves worker B alone.
    await api.inject({ method: "POST", url: "/api/test/reset", headers: workerA, payload: {} });
    expect((await login(api, {}, workerA)).statusCode).toBe(401);
    expect((await login(api, {}, workerB)).statusCode).toBe(200);

    // Invalid namespace header on an auth route is a 400, like the catalog.
    const invalid = await login(api, {}, { "x-test-run-id": "../evil namespace!" });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe("INVALID_TEST_RUN_ID");
  });

  it("never exposes test auth endpoints without the test API", async () => {
    app = await buildApp({ enableTestApi: false });

    // Public auth still works in the default namespace.
    expect((await register(app)).statusCode).toBe(201);
    await app.inject({
      method: "POST",
      url: "/api/auth/password/forgot",
      payload: { email: "matheus@example.com" },
    });

    const token = await app.inject({
      method: "POST",
      url: "/api/test/password-reset-token",
      payload: { email: "matheus@example.com" },
    });
    expect(token.statusCode).toBe(404);

    const seed = await app.inject({
      method: "POST",
      url: "/api/test/users",
      payload: { name: "Seed", email: "seed@example.com", password: PASSWORD },
    });
    expect(seed.statusCode).toBe(404);

    const purge = await app.inject({ method: "DELETE", url: "/api/test/users/usr_whatever" });
    expect(purge.statusCode).toBe(404);
  });

  it("ignores x-test-run-id on auth routes when the test API is disabled", async () => {
    app = await buildApp({ enableTestApi: false });

    const registered = await register(app, {}, { "x-test-run-id": "worker-a" });
    expect(registered.statusCode).toBe(201);
    expect(registered.headers["x-test-run-id"]).toBeUndefined();

    // The account landed in the default namespace: login without the header,
    // and even with a malformed one, finds it.
    expect((await login(app)).statusCode).toBe(200);
    const malformed = await login(app, {}, { "x-test-run-id": "../evil namespace!" });
    expect(malformed.statusCode).toBe(200);
    expect(malformed.headers["x-test-run-id"]).toBeUndefined();
  });

  it("in production: Secure cookie, no test endpoints even when opted in", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      app = await buildApp({ enableTestApi: true });

      const registered = await register(app);
      expect(registered.statusCode).toBe(201);
      expect(setCookie(registered)).toContain("Secure");
      expect(setCookie(registered)).toContain("HttpOnly");

      await app.inject({
        method: "POST",
        url: "/api/auth/password/forgot",
        payload: { email: "matheus@example.com" },
      });
      const token = await app.inject({
        method: "POST",
        url: "/api/test/password-reset-token",
        payload: { email: "matheus@example.com" },
      });
      expect(token.statusCode).toBe(404);
      const seed = await app.inject({
        method: "POST",
        url: "/api/test/users",
        payload: { name: "Seed", email: "seed@example.com", password: PASSWORD },
      });
      expect(seed.statusCode).toBe(404);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it("allows credentialed CORS only for allowlisted origins", async () => {
    const api = await buildTestApp();

    const allowed = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { origin: "http://localhost:5173" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
    // The login screen reads the lockout wait from Retry-After, which the
    // browser only reveals cross-origin when CORS exposes it.
    expect(allowed.headers["access-control-expose-headers"]).toContain("retry-after");

    const denied = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { origin: "https://evil.example.com" },
    });
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    // Safe methods are not refused outright; CORS alone governs them.
    expect(denied.statusCode).toBe(401);
  });

  it("rejects state-changing requests from non-allowlisted origins", async () => {
    const api = await buildTestApp();
    const evil = { origin: "https://evil.example.com" };
    const allowed = { origin: "http://localhost:5173" };

    // Registration from a foreign origin is refused and creates nothing:
    // the same email can still register afterwards.
    const blockedRegister = await register(api, {}, evil);
    expect(blockedRegister.statusCode).toBe(403);
    expect(blockedRegister.json().error.code).toBe("FORBIDDEN_ORIGIN");
    const registered = await register(api);
    expect(registered.statusCode).toBe(201);
    const cookie = cookiePair(registered);

    // Even valid credentials do not log in from a foreign origin.
    const blockedLogin = await login(api, {}, evil);
    expect(blockedLogin.statusCode).toBe(403);
    expect(blockedLogin.headers["set-cookie"]).toBeUndefined();

    // A foreign-origin logout must not kill the session.
    const blockedLogout = await api.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { ...evil, cookie },
    });
    expect(blockedLogout.statusCode).toBe(403);
    const me = await api.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(200);

    // Test-API state changes are covered too.
    const blockedPurge = await api.inject({
      method: "DELETE",
      url: "/api/test/purge",
      headers: evil,
    });
    expect(blockedPurge.statusCode).toBe(403);

    // Allowlisted origins and requests without Origin (curl, test runners)
    // keep working.
    expect((await login(api, {}, allowed)).statusCode).toBe(200);
    expect((await login(api)).statusCode).toBe(200);
  });

  it("echoes only identifier-like unknown field names in validation errors", async () => {
    const api = await buildTestApp();
    const base = { name: "A", email: "a@example.com", password: PASSWORD };

    // Identifier-like unknown fields are named, as before.
    const named = await api.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { ...base, admin2: true },
    });
    expect(named.statusCode).toBe(400);
    expect(named.json().error.message).toContain('"admin2"');

    // Anything else is not reflected back: markup, punctuation, a leading
    // underscore or an overlong name all get the generic message.
    for (const field of ['"><svg onload=alert(1)>', "evil-field!", "_admin", "a".repeat(65)]) {
      const response = await api.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: { ...base, [field]: true },
      });
      expect(response.statusCode, field).toBe(400);
      expect(response.json().error.code).toBe("VALIDATION_ERROR");
      expect(response.json().error.message).toBe("Invalid request body.");
      expect(response.body).not.toContain(field);
    }
  });
});
