import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

/** Cookie that carries the opaque session token. */
export const SESSION_COOKIE_NAME = "qa_portfolio_session";

/**
 * Session lifetimes (approved product rule, documented interpretation):
 * - Login without "remember me" (and registration): the cookie is a browser
 *   session cookie (no Max-Age, so closing the browser drops it), while the
 *   server-side session expires after 7 days at the latest.
 * - Login with `rememberMe: true`: persistent cookie with Max-Age of 30 days,
 *   matching the server-side session expiry of 30 days.
 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REMEMBER_ME_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Password reset tokens are single-use and valid for one hour. */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

/** 5 consecutive failed logins lock further attempts for 15 minutes. */
export const MAX_FAILED_LOGINS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export type UserRole = "customer" | "admin";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  /**
   * Authorization role. Registration always creates a customer — there
   * is no self-promotion path; admin accounts exist only when seeded
   * through the test API (never in production) in this demo.
   */
  role: UserRole;
}

interface UserRecord extends PublicUser {
  passwordHash: string;
  /**
   * Bumped when a password reset starts and again when it completes. A login
   * captures it before the async password verify and re-checks it after:
   * if a reset intervened, the login was verified against credentials that
   * are being (or have been) replaced and must not create a session that
   * outlives the reset's session invalidation.
   */
  authVersion: number;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface ResetTokenRecord {
  userId: string;
  expiresAt: number;
}

interface LoginAttemptRecord {
  /** Confirmed failed logins since the last success or lock expiry. */
  failures: number;
  /**
   * Attempts admitted and still verifying their password. They count toward
   * the failure limit from the moment they are admitted (see login()), so a
   * parallel burst cannot slip past the lockout check before any of its
   * failures is recorded.
   */
  inFlight: number;
  lockedUntil: number | undefined;
  lastAttemptAt: number;
}

export type LoginResult =
  | { status: "ok"; user: PublicUser; sessionToken: string }
  | { status: "invalid" }
  | { status: "locked"; retryAfterSeconds: number };

export type CreateUserResult =
  | { status: "created"; user: PublicUser }
  | { status: "duplicate" }
  /**
   * The namespace was reset while the password hash was in flight. The
   * registration belongs to the cleared state and must not survive it, so
   * the caller answers a retryable error instead of creating the account
   * in the fresh namespace.
   */
  | { status: "aborted" };

/** Emails are unique and looked up trimmed and lowercased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    role: user.role,
  };
}

/**
 * Password hashing with Node's built-in scrypt — no extra dependency.
 * Parameters: N=32768 (2^15), r=8, p=1, 64-byte derived key, 16-byte random
 * salt per password. That is above Node's defaults and costs roughly 100ms
 * per hash on current hardware, which is the point: offline guessing gets
 * expensive while a single login stays unnoticeable.
 * Stored format: scrypt$N$r$p$salt$hash (salt/hash base64url).
 */
const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, keyLength: 64, saltLength: 16 } as const;
const SCRYPT_MAXMEM = 128 * 1024 * 1024;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SCRYPT_PARAMS.saltLength);
  const derived = await scryptAsync(password, salt, SCRYPT_PARAMS.keyLength, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    maxmem: SCRYPT_MAXMEM,
  });
  return [
    "scrypt",
    SCRYPT_PARAMS.N,
    SCRYPT_PARAMS.r,
    SCRYPT_PARAMS.p,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");
}

/**
 * Verifies a password against a stored hash. Never throws: a malformed or
 * absurd stored record (corrupted data, hostile parameters) is simply not
 * a match, instead of turning login into a 500 or a memory DoS.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, rawN, rawR, rawP, rawSalt, rawHash] = parts;
  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  // Refuse absurd parameters instead of letting a corrupted record DoS login.
  if (
    !Number.isInteger(N) ||
    N < 1024 ||
    N > 262144 ||
    (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 32 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 16 ||
    !rawSalt ||
    !rawHash
  ) {
    return false;
  }
  const salt = Buffer.from(rawSalt, "base64url");
  const expected = Buffer.from(rawHash, "base64url");
  // Real records have a 16-byte salt and a 64-byte key; anything far outside
  // that is not a record this API wrote. Bounding the key length also stops
  // a giant stored hash from making scrypt derive an absurd key.
  if (salt.length < 8 || salt.length > 64 || expected.length < 16 || expected.length > 128) {
    return false;
  }
  try {
    const derived = await scryptAsync(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    // Parameter combinations inside the ranges above can still exceed
    // maxmem (for example N=262144, r=32); scrypt refuses those, and the
    // refusal means "no match", never an exception to the caller.
    return false;
  }
}

/**
 * A real scrypt hash of a random throwaway password (same parameters as
 * hashPassword), verified when a login email does not exist. Without it,
 * "unknown email" would answer measurably faster than "wrong password" and
 * leak which emails are registered. It is precomputed and embedded rather
 * than hashed lazily on first use, so the very first unknown-email login
 * does not pay double scrypt cost and stand out by timing either. The
 * throwaway password was random and discarded; this hash protects nothing.
 */
const DUMMY_PASSWORD_HASH =
  "scrypt$32768$8$1$whp4OTp9z0vMZU8vFWgXWA$0Ug_mQ4bNfMAdChYtj-m2sKCT-yGGrkrhOJ9W1LY0kXpy8lV6Q42lWZ_T6IqQT-LT9rgYcrGn12dNfAIw9bwvw";

/** Session/reset tokens are stored only as SHA-256 hashes. */
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export interface SessionCookieOptions {
  /** Persistent cookie lifetime; omit for a browser-session cookie. */
  maxAgeSeconds?: number;
  secure: boolean;
}

export function serializeSessionCookie(token: string, options: SessionCookieOptions): string {
  const parts = [`${SESSION_COOKIE_NAME}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (options.maxAgeSeconds !== undefined) parts.push(`Max-Age=${options.maxAgeSeconds}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

export function serializeClearedSessionCookie(secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function parseSessionCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  for (const pair of cookieHeader.split(";")) {
    const separator = pair.indexOf("=");
    if (separator === -1) continue;
    if (pair.slice(0, separator).trim() === SESSION_COOKIE_NAME) {
      const value = pair.slice(separator + 1).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

/** Cap on tracked login-attempt entries per namespace; see eviction policy. */
export const DEFAULT_MAX_LOGIN_ATTEMPTS = 10_000;

export interface AuthStoreOptions {
  /**
   * Overrides the login-attempts cap. Internal knob so tests can exercise
   * the eviction policy without spraying 10,000 emails; production uses
   * the default.
   */
  maxLoginAttempts?: number;
}

/**
 * In-memory auth state for one test-run namespace: users, sessions, password
 * reset tokens and failed-login counters. Same lifetime model as the catalog
 * store — state resets when the process restarts; a database is a later slice.
 */
export class AuthStore {
  /**
   * Bumped by clear(). Async operations capture it before their await and
   * re-check it after: work that started before a namespace reset belongs
   * to the cleared state and must not write into the fresh one.
   */
  private generation = 0;
  private readonly usersById = new Map<string, UserRecord>();
  private readonly userIdByEmail = new Map<string, string>();
  /**
   * Emails with a registration hash in flight, reserved synchronously. The
   * value is an identity token so a registration finishing after a clear()
   * cannot release a newer registration's reservation for the same email.
   */
  private readonly pendingEmails = new Map<string, object>();
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly resetTokens = new Map<string, ResetTokenRecord>();
  /**
   * Plain reset tokens, kept ONLY when the test API is enabled so E2E tests
   * can fetch the token. Email delivery does not exist yet, so outside the
   * test API the token is not delivered anywhere in this slice. The test
   * API is force-disabled in production, so production only stores the hash.
   */
  private readonly testResetTokens = new Map<string, { token: string; expiresAt: number }>();
  /**
   * Failed logins keyed by normalized email — including emails with no
   * account. Locking only real accounts would let anyone enumerate registered
   * emails by failing 5 logins and watching for the 429.
   */
  private readonly loginAttempts = new Map<string, LoginAttemptRecord>();
  private readonly maxLoginAttempts: number;

  constructor(
    private readonly exposeTestResetTokens: boolean,
    options: AuthStoreOptions = {},
  ) {
    const maxLoginAttempts = options.maxLoginAttempts ?? DEFAULT_MAX_LOGIN_ATTEMPTS;
    if (!Number.isInteger(maxLoginAttempts) || maxLoginAttempts < 1) {
      throw new RangeError("maxLoginAttempts must be a positive integer.");
    }
    this.maxLoginAttempts = maxLoginAttempts;
  }

  async createUser(
    name: string,
    email: string,
    password: string,
    now: number,
    role: UserRole = "customer",
  ): Promise<CreateUserResult> {
    const normalized = normalizeEmail(email);
    // Reserve before the async hash so two concurrent registrations with the
    // same email cannot both pass the duplicate check.
    if (this.userIdByEmail.has(normalized) || this.pendingEmails.has(normalized)) {
      return { status: "duplicate" };
    }
    const generation = this.generation;
    const reservation = {};
    this.pendingEmails.set(normalized, reservation);
    try {
      const passwordHash = await hashPassword(password);
      // A namespace reset during the hash clears the pending reservation
      // along with everything else; this registration must not reappear in
      // the fresh state.
      if (generation !== this.generation) {
        return { status: "aborted" };
      }
      const user: UserRecord = {
        id: `usr_${randomUUID()}`,
        name: name.trim(),
        email: normalized,
        createdAt: new Date(now).toISOString(),
        role,
        passwordHash,
        authVersion: 0,
      };
      this.usersById.set(user.id, user);
      this.userIdByEmail.set(normalized, user.id);
      // A fresh account must not inherit a lockout an attacker built up
      // against the email before it was registered.
      this.loginAttempts.delete(normalized);
      return { status: "created", user: toPublicUser(user) };
    } finally {
      if (this.pendingEmails.get(normalized) === reservation) {
        this.pendingEmails.delete(normalized);
      }
    }
  }

  /**
   * Creates a session for an existing user. Returns undefined when the user
   * no longer exists (purged or namespace reset), so a caller racing a
   * reset can never mint a session for a ghost account.
   */
  createSession(userId: string, ttlMs: number, now: number): string | undefined {
    if (!this.usersById.has(userId)) return undefined;
    this.pruneExpired(now);
    const token = newToken();
    this.sessions.set(hashToken(token), { userId, expiresAt: now + ttlMs });
    return token;
  }

  async login(
    email: string,
    password: string,
    rememberMe: boolean,
    now: number,
  ): Promise<LoginResult> {
    const normalized = normalizeEmail(email);
    // Reserve the attempt synchronously, before the async scrypt verify.
    // Checking the lock first and recording the failure only after the
    // verify would let a parallel burst pass the check together: 20
    // simultaneous wrong passwords would all be verified and answered 401,
    // none of them ever seeing the lock. Counting in-flight attempts toward
    // the limit caps a burst at MAX_FAILED_LOGINS verifications; the rest
    // are refused with 429 up front, correct password included.
    const reservation = this.reserveLoginAttempt(normalized, now);
    if (reservation.status === "locked") {
      return reservation;
    }
    const attempt = reservation.attempt;

    const generation = this.generation;
    const userId = this.userIdByEmail.get(normalized);
    const user = userId ? this.usersById.get(userId) : undefined;
    const capturedHash = user?.passwordHash;
    const capturedVersion = user?.authVersion;
    // Always pay the scrypt cost, account or not (see DUMMY_PASSWORD_HASH).
    const passwordOk = await verifyPassword(
      password,
      user ? user.passwordHash : DUMMY_PASSWORD_HASH,
    );

    // The verify was against the credentials captured above. If a password
    // reset, a purge or a namespace reset intervened, those credentials are
    // stale: creating a session now would let it survive the reset's
    // session invalidation (or resurrect a cleared account). Refuse with
    // the same generic invalid answer, without counting a failure against
    // credentials the attempt never really tested.
    const stillCurrent =
      generation === this.generation &&
      (user === undefined ||
        (this.usersById.get(user.id) === user &&
          user.passwordHash === capturedHash &&
          user.authVersion === capturedVersion));
    if (!stillCurrent) {
      this.settleLoginAttempt(normalized, attempt, "released", now);
      return { status: "invalid" };
    }

    if (!user || !passwordOk) {
      this.settleLoginAttempt(normalized, attempt, "failure", now);
      return { status: "invalid" };
    }

    // Success hands the reservation back and clears the failure counter.
    // No await between the currency check above and session creation, so
    // the session cannot slip past a concurrent invalidation.
    this.settleLoginAttempt(normalized, attempt, "success", now);
    const sessionToken = this.createSession(
      user.id,
      rememberMe ? REMEMBER_ME_TTL_MS : SESSION_TTL_MS,
      now,
    );
    if (sessionToken === undefined) return { status: "invalid" };
    return { status: "ok", user: toPublicUser(user), sessionToken };
  }

  /**
   * Admits one login attempt for the email, or refuses it as locked.
   * Admission is synchronous: confirmed failures plus in-flight attempts
   * must stay below MAX_FAILED_LOGINS, so at most that many attempts are
   * ever verified before the lock engages.
   */
  private reserveLoginAttempt(
    normalizedEmail: string,
    now: number,
  ):
    | { status: "admitted"; attempt: LoginAttemptRecord }
    | Extract<LoginResult, { status: "locked" }> {
    let attempt = this.loginAttempts.get(normalizedEmail);
    if (attempt?.lockedUntil !== undefined && attempt.lockedUntil <= now) {
      // Lock expired: the slate is clean again.
      this.loginAttempts.delete(normalizedEmail);
      attempt = undefined;
    }
    if (attempt?.lockedUntil !== undefined) {
      // Even the correct password is refused while locked.
      return {
        status: "locked",
        retryAfterSeconds: Math.max(1, Math.ceil((attempt.lockedUntil - now) / 1000)),
      };
    }
    if (attempt && attempt.failures + attempt.inFlight >= MAX_FAILED_LOGINS) {
      // Not locked yet — the attempts ahead of this one are still being
      // verified and may succeed, in which case there is no lock at all.
      // Refuse for now with a short Retry-After; a retry after they settle
      // gets either admission or the real lock window.
      return { status: "locked", retryAfterSeconds: 1 };
    }
    if (!attempt) {
      attempt = { failures: 0, inFlight: 0, lockedUntil: undefined, lastAttemptAt: now };
      this.loginAttempts.set(normalizedEmail, attempt);
    } else {
      // Refresh recency so the cap evicts the stalest entries first.
      this.loginAttempts.delete(normalizedEmail);
      this.loginAttempts.set(normalizedEmail, attempt);
    }
    attempt.inFlight += 1;
    attempt.lastAttemptAt = now;
    this.evictLoginAttempts(now);
    return { status: "admitted", attempt };
  }

  /**
   * Settles a reserved attempt once its password check finishes. A failure
   * turns the reservation into a confirmed failure (engaging the lock at
   * the limit); a success returns the reservation and resets the counter,
   * while other in-flight attempts keep theirs. If the record was replaced
   * meanwhile (namespace reset, registration, password reset), the stale
   * reservation settles into nothing instead of polluting the new state.
   */
  private settleLoginAttempt(
    normalizedEmail: string,
    attempt: LoginAttemptRecord,
    outcome: "failure" | "success" | "released",
    now: number,
  ): void {
    if (this.loginAttempts.get(normalizedEmail) !== attempt) return;
    attempt.inFlight = Math.max(0, attempt.inFlight - 1);
    if (outcome === "failure") {
      attempt.failures += 1;
      attempt.lastAttemptAt = now;
      if (attempt.failures >= MAX_FAILED_LOGINS) {
        attempt.lockedUntil = now + LOGIN_LOCK_MS;
      }
      // Refresh recency so the cap evicts the stalest entries first.
      this.loginAttempts.delete(normalizedEmail);
      this.loginAttempts.set(normalizedEmail, attempt);
    } else if (outcome === "success") {
      attempt.failures = 0;
      attempt.lockedUntil = undefined;
    }
    if (attempt.failures === 0 && attempt.inFlight === 0) {
      this.loginAttempts.delete(normalizedEmail);
    }
    this.evictLoginAttempts(now);
  }

  /**
   * Bounds the attempts map so spraying random emails cannot grow it
   * without limit. Eviction order, oldest first within each group:
   * entries that are neither locked nor in flight go first (an expired
   * lock counts as unlocked); locked entries are skipped while any
   * unlocked entry exists, so spraying cannot evict a victim's lockout
   * and reopen password guessing. Only when every settled entry is
   * locked is the oldest locked entry evicted — the cap is a hard memory
   * bound, and that entry is the closest to expiring anyway. Entries with
   * attempts in flight are never evicted (their reservations must settle
   * into the record); if all entries are in flight the map may exceed the
   * cap until they settle, when eviction runs again.
   */
  private evictLoginAttempts(now: number): void {
    while (this.loginAttempts.size > this.maxLoginAttempts) {
      let victim: string | undefined;
      let oldestLocked: string | undefined;
      for (const [email, attempt] of this.loginAttempts) {
        if (attempt.inFlight > 0) continue;
        if (attempt.lockedUntil !== undefined && attempt.lockedUntil > now) {
          oldestLocked ??= email;
          continue;
        }
        victim = email;
        break;
      }
      victim ??= oldestLocked;
      if (victim === undefined) break;
      this.loginAttempts.delete(victim);
    }
  }

  userForSession(token: string, now: number): PublicUser | undefined {
    const key = hashToken(token);
    const session = this.sessions.get(key);
    if (!session) return undefined;
    if (session.expiresAt <= now) {
      this.sessions.delete(key);
      return undefined;
    }
    const user = this.usersById.get(session.userId);
    return user ? toPublicUser(user) : undefined;
  }

  /**
   * Profile rename for the session user only. The caller validates the
   * name with the same schema as registration; trimming here keeps the
   * stored value canonical even if another caller forgets.
   */
  updateName(userId: string, name: string): PublicUser | undefined {
    const user = this.usersById.get(userId);
    if (!user) return undefined;
    user.name = name.trim();
    return toPublicUser(user);
  }

  logout(token: string | undefined): void {
    if (token) this.sessions.delete(hashToken(token));
  }

  /**
   * Creates a reset token when the account exists. Callers always answer with
   * the same generic message either way; unknown emails still pay a token
   * generation + hash so the two paths stay hard to tell apart by timing.
   */
  requestPasswordReset(email: string, now: number): void {
    this.pruneExpired(now);
    const normalized = normalizeEmail(email);
    const token = newToken();
    const tokenHash = hashToken(token);
    const userId = this.userIdByEmail.get(normalized);
    if (!userId) return;

    // A new request invalidates every earlier token for the account.
    for (const [hash, record] of this.resetTokens) {
      if (record.userId === userId) this.resetTokens.delete(hash);
    }
    const expiresAt = now + PASSWORD_RESET_TTL_MS;
    this.resetTokens.set(tokenHash, { userId, expiresAt });
    if (this.exposeTestResetTokens) {
      this.testResetTokens.set(normalized, { token, expiresAt });
    }
  }

  /** Test-API only: the reset token (no email delivery exists yet). */
  testResetToken(email: string, now: number): { token: string; expiresAt: string } | undefined {
    if (!this.exposeTestResetTokens) return undefined;
    const normalized = normalizeEmail(email);
    const entry = this.testResetTokens.get(normalized);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.testResetTokens.delete(normalized);
      return undefined;
    }
    return { token: entry.token, expiresAt: new Date(entry.expiresAt).toISOString() };
  }

  async resetPassword(token: string, newPassword: string, now: number): Promise<boolean> {
    const key = hashToken(token);
    const record = this.resetTokens.get(key);
    if (!record) return false;
    // Consume synchronously, before the async hash, so the same token cannot
    // be redeemed twice by concurrent requests. Expired tokens die here too.
    this.resetTokens.delete(key);
    if (record.expiresAt <= now) return false;
    const user = this.usersById.get(record.userId);
    if (!user) return false;

    // Bump the auth version before the async hash: a login verifying the
    // old password right now must fail its post-verify currency check
    // instead of creating a session after this reset invalidates them all.
    // The completion bump below covers logins that start during the hash.
    const generation = this.generation;
    user.authVersion += 1;
    const expectedVersion = user.authVersion;
    const newHash = await hashPassword(newPassword);
    // A namespace reset, a purge or a newer reset during the hash supersedes
    // this one; applying it would resurrect cleared state or overwrite the
    // newer password.
    if (
      generation !== this.generation ||
      this.usersById.get(user.id) !== user ||
      user.authVersion !== expectedVersion
    ) {
      return false;
    }
    user.passwordHash = newHash;
    user.authVersion += 1;
    // Only drop the test token if it is still this reset's token; a newer
    // forgot-password request may have replaced it during the hash.
    const testToken = this.testResetTokens.get(user.email);
    if (testToken && hashToken(testToken.token) === key) {
      this.testResetTokens.delete(user.email);
    }
    this.loginAttempts.delete(user.email);
    // Changing the password signs out every existing session.
    for (const [hash, session] of this.sessions) {
      if (session.userId === user.id) this.sessions.delete(hash);
    }
    return true;
  }

  /** Purge by ID: removes exactly that user, their sessions and tokens. */
  purgeUser(userId: string): boolean {
    const user = this.usersById.get(userId);
    if (!user) return false;
    this.usersById.delete(userId);
    this.userIdByEmail.delete(user.email);
    this.loginAttempts.delete(user.email);
    this.testResetTokens.delete(user.email);
    for (const [hash, session] of this.sessions) {
      if (session.userId === userId) this.sessions.delete(hash);
    }
    for (const [hash, record] of this.resetTokens) {
      if (record.userId === userId) this.resetTokens.delete(hash);
    }
    return true;
  }

  /**
   * Namespace reset: back to a predictable, empty auth state. Bumping the
   * generation invalidates every async operation still in flight from
   * before the reset, so none of them can write into the fresh state.
   */
  clear(): void {
    this.generation += 1;
    this.usersById.clear();
    this.userIdByEmail.clear();
    this.pendingEmails.clear();
    this.sessions.clear();
    this.resetTokens.clear();
    this.testResetTokens.clear();
    this.loginAttempts.clear();
  }

  private pruneExpired(now: number): void {
    for (const [hash, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(hash);
    }
    for (const [hash, record] of this.resetTokens) {
      if (record.expiresAt <= now) this.resetTokens.delete(hash);
    }
    for (const [email, entry] of this.testResetTokens) {
      if (entry.expiresAt <= now) this.testResetTokens.delete(email);
    }
  }
}

/**
 * Isolated auth state per test-run namespace, mirroring CatalogNamespaces:
 * capped, least-recently-used namespace evicted first.
 */
export class AuthNamespaces {
  private readonly stores = new Map<string, AuthStore>();

  constructor(
    private readonly exposeTestResetTokens: boolean,
    private readonly maxNamespaces = 128,
    private readonly storeOptions: AuthStoreOptions = {},
  ) {}

  get(testRunId: string): AuthStore {
    const existing = this.stores.get(testRunId);
    if (existing) {
      this.stores.delete(testRunId);
      this.stores.set(testRunId, existing);
      return existing;
    }
    const store = new AuthStore(this.exposeTestResetTokens, this.storeOptions);
    this.stores.set(testRunId, store);
    while (this.stores.size > this.maxNamespaces) {
      const oldest = this.stores.keys().next().value;
      if (oldest === undefined) break;
      this.stores.delete(oldest);
    }
    return store;
  }
}
