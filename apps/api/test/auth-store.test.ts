import { describe, expect, it } from "vitest";
import { AuthStore, hashPassword, verifyPassword } from "../src/auth.js";

/**
 * Store-level race tests. Calling an async store method runs it
 * synchronously up to its first await (the scrypt hash/verify), so starting
 * one operation and then immediately performing the concurrent one
 * reproduces the interleavings deterministically, without sleeps.
 */
const NOW = Date.parse("2026-12-16T12:00:00.000Z");
const EMAIL = "matheus@example.com";
const PASSWORD = "correct-horse-8";

async function storeWithUser() {
  const store = new AuthStore(true);
  await store.createUser("Matheus QA", EMAIL, PASSWORD, NOW);
  return store;
}

function resetToken(store: AuthStore): string {
  store.requestPasswordReset(EMAIL, NOW);
  const entry = store.testResetToken(EMAIL, NOW);
  expect(entry).toBeDefined();
  return (entry as { token: string }).token;
}

describe("AuthStore concurrency and eviction", () => {
  it("a login in flight during a password reset cannot keep a session", async () => {
    const store = await storeWithUser();
    const token = resetToken(store);

    // Reset starts first (hashing the new password), then a login with the
    // old password starts verifying while the reset is still in flight.
    const reset = store.resetPassword(token, "new-password-9", NOW);
    const login = store.login(EMAIL, PASSWORD, false, NOW);
    const [resetOk, loginResult] = await Promise.all([reset, login]);

    expect(resetOk).toBe(true);
    // Either the login was refused, or it finished before the reset and the
    // reset invalidated its session. It must never survive the reset.
    if (loginResult.status === "ok") {
      expect(store.userForSession(loginResult.sessionToken, NOW)).toBeUndefined();
    } else {
      expect(loginResult.status).toBe("invalid");
    }

    expect((await store.login(EMAIL, PASSWORD, false, NOW)).status).toBe("invalid");
    expect((await store.login(EMAIL, "new-password-9", false, NOW)).status).toBe("ok");
  });

  it("a registration in flight during a namespace reset does not survive it", async () => {
    const store = new AuthStore(true);

    // Registration starts hashing, then the namespace is cleared.
    const registration = store.createUser("Matheus QA", EMAIL, PASSWORD, NOW);
    store.clear();
    const result = await registration;

    // The account must not reappear in the fresh state.
    expect((await store.login(EMAIL, PASSWORD, false, NOW)).status).toBe("invalid");
    expect(result.status).toBe("aborted");

    // The email is free again and a fresh registration works.
    const retry = await store.createUser("Matheus QA", EMAIL, PASSWORD, NOW);
    expect(retry.status).toBe("created");
    expect((await store.login(EMAIL, PASSWORD, false, NOW)).status).toBe("ok");
  });

  it("a password reset in flight during a namespace reset does not apply", async () => {
    const store = await storeWithUser();
    const token = resetToken(store);

    const reset = store.resetPassword(token, "new-password-9", NOW);
    store.clear();

    expect(await reset).toBe(false);
    expect((await store.login(EMAIL, "new-password-9", false, NOW)).status).toBe("invalid");
    expect((await store.login(EMAIL, PASSWORD, false, NOW)).status).toBe("invalid");
  });

  it("a login in flight during a namespace reset creates no session", async () => {
    const store = await storeWithUser();

    const login = store.login(EMAIL, PASSWORD, false, NOW);
    store.clear();
    const result = await login;

    expect(result.status).toBe("invalid");
    // The stale attempt also leaves no failure counter behind: registering
    // the same email in the fresh state starts clean.
    const retry = await store.createUser("Matheus QA", EMAIL, PASSWORD, NOW);
    expect(retry.status).toBe("created");
    expect((await store.login(EMAIL, PASSWORD, false, NOW)).status).toBe("ok");
  });

  it("a newer password reset supersedes one still in flight", async () => {
    const store = await storeWithUser();
    const firstToken = resetToken(store);

    const firstReset = store.resetPassword(firstToken, "first-new-password", NOW);
    // While the first reset hashes, a new token is requested and redeemed.
    const secondToken = resetToken(store);
    const secondReset = store.resetPassword(secondToken, "second-new-password", NOW);
    const [firstOk, secondOk] = await Promise.all([firstReset, secondReset]);

    expect(firstOk).toBe(false);
    expect(secondOk).toBe(true);
    expect((await store.login(EMAIL, "first-new-password", false, NOW)).status).toBe("invalid");
    expect((await store.login(EMAIL, "second-new-password", false, NOW)).status).toBe("ok");
  });

  it("attempts eviction skips locked entries while unlocked ones exist", async () => {
    // Small internal cap so the policy is exercised without 10,000 emails.
    const store = new AuthStore(true, { maxLoginAttempts: 3 });
    const wrong = (email: string) => store.login(email, "wrong-password", false, NOW);

    // Lock the victim first, making it the oldest entry in the map.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await wrong("victim@example.com")).status).toBe("invalid");
    }
    expect((await wrong("victim@example.com")).status).toBe("locked");

    // Spray other emails past the cap. Each insertion must evict the
    // oldest unlocked spray entry, never the victim's lockout.
    for (const email of ["a@example.com", "b@example.com", "c@example.com", "d@example.com"]) {
      expect((await wrong(email)).status).toBe("invalid");
    }

    expect((await wrong("victim@example.com")).status).toBe("locked");
    // The oldest spray entries were the ones evicted: "a" starts over.
    expect((await wrong("a@example.com")).status).toBe("invalid");
  });

  it("attempts eviction falls back to the oldest locked entry at the cap", async () => {
    const store = new AuthStore(true, { maxLoginAttempts: 2 });
    const lockOut = async (email: string) => {
      const results = await Promise.all(
        Array.from({ length: 5 }, () => store.login(email, "wrong-password", false, NOW)),
      );
      expect(results.every((result) => result.status === "invalid")).toBe(true);
    };

    await lockOut("first@example.com");
    await lockOut("second@example.com");
    // Every settled entry is locked, so admitting a third email evicts the
    // oldest locked entry instead of growing past the cap.
    await lockOut("third@example.com");

    expect((await store.login("second@example.com", "wrong-password", false, NOW)).status).toBe(
      "locked",
    );
    expect((await store.login("third@example.com", "wrong-password", false, NOW)).status).toBe(
      "locked",
    );
    expect((await store.login("first@example.com", "wrong-password", false, NOW)).status).toBe(
      "invalid",
    );
  });

  it("a login in flight while the user is purged creates no session", async () => {
    const store = await storeWithUser();
    const signedIn = await store.login(EMAIL, PASSWORD, false, NOW);
    expect(signedIn.status).toBe("ok");
    const userId = signedIn.status === "ok" ? signedIn.user.id : "";
    const sessionToken = signedIn.status === "ok" ? signedIn.sessionToken : "";

    const login = store.login(EMAIL, PASSWORD, false, NOW);
    expect(store.purgeUser(userId)).toBe(true);

    expect((await login).status).toBe("invalid");
    expect(store.userForSession(sessionToken, NOW)).toBeUndefined();
  });
});

describe("verifyPassword", () => {
  it("accepts the right password and rejects a wrong one", async () => {
    const stored = await hashPassword(PASSWORD);
    await expect(verifyPassword(PASSWORD, stored)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", stored)).resolves.toBe(false);
  });

  it("never throws on malformed or absurd stored records", async () => {
    const salt = "A".repeat(22); // 16 bytes base64url
    const hash = "A".repeat(86); // 64 bytes base64url
    const absurd = [
      "",
      "not-a-hash",
      "scrypt$32768$8$1",
      `bcrypt$32768$8$1$${salt}$${hash}`,
      `scrypt$1000$8$1$${salt}$${hash}`, // N not a power of two
      `scrypt$999999999$8$1$${salt}$${hash}`, // N far beyond the cap
      `scrypt$32768$999$1$${salt}$${hash}`,
      `scrypt$32768$8$999$${salt}$${hash}`,
      `scrypt$32768$8$1$$${hash}`, // empty salt
      `scrypt$32768$8$1$${salt}$`, // empty hash
      `scrypt$32768$8$1$QQ$${hash}`, // 1-byte salt
      `scrypt$32768$8$1$${salt}$${"A".repeat(20_000)}`, // giant derived key
      // Each parameter is inside its individual range, but together they
      // exceed scrypt's maxmem; that refusal must become false, not throw.
      `scrypt$262144$32$16$${salt}$${hash}`,
      `scrypt$262144$8$1$${salt}$${hash}`,
    ];
    for (const stored of absurd) {
      await expect(verifyPassword(PASSWORD, stored), stored).resolves.toBe(false);
    }
  });
});
