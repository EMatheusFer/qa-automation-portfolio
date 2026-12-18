import { ref, type Ref } from "vue";
import { authApi, type AuthApi, type AuthUser } from "./authApi";

/**
 * Session state for the storefront shell.
 *
 * A module singleton (no Pinia: one small state object does not justify
 * a store library yet) fed by `GET /api/auth/me` on load. Statuses:
 * - `loading`: first check in flight; the header shows a placeholder
 *   instead of flashing "Sign in" at a signed-in user.
 * - `authenticated` / `anonymous`: the API answered (200 / 401).
 * - `unavailable`: the API did not answer. The UI must not pretend the
 *   visitor is signed out — the header shows a distinct unavailable
 *   state with a retry, protected pages offer a retry and the auth
 *   screens surface the honest connection error.
 *
 * Freshness: the router guard re-checks (`refresh`) whenever a
 * protected or guest-only page is entered, and the shell re-checks when
 * the tab regains focus, so an expired session or a sign-out in another
 * tab cannot leave stale user data on screen indefinitely.
 */

export type SessionStatus = "loading" | "authenticated" | "anonymous" | "unavailable";

export interface SessionStore {
  status: Ref<SessionStatus>;
  user: Ref<AuthUser | null>;
  /** First session check; concurrent callers share one request. */
  init: () => Promise<void>;
  /**
   * Re-check with the API, keeping the current status while in flight
   * (no loading flicker on every guarded navigation or tab focus).
   */
  refresh: () => Promise<void>;
  /** Record a user the API just signed in (login/register response). */
  signIn: (user: AuthUser) => void;
  /**
   * Record the user returned by a profile update, so the header and
   * account menu show the new name without a reload. Ignored when it
   * is not the signed-in user (a stale response must never resurrect
   * or replace another session).
   */
  updateUser: (user: AuthUser) => void;
  /**
   * Sign out through the API. On failure the local state is kept and the
   * error rethrown: clearing the header while the server session is
   * still alive would be a lie the next reload exposes.
   */
  signOut: () => Promise<void>;
  /** Forget the local user without an API call (password reset kills sessions). */
  clearLocal: () => void;
}

export function createSessionStore(api: AuthApi = authApi): SessionStore {
  const status = ref<SessionStatus>("loading");
  const user = ref<AuthUser | null>(null);
  let initPromise: Promise<void> | undefined;
  // Bumped by every local state change so a slow `me()` answer cannot
  // overwrite a login/logout that happened while it was in flight.
  let generation = 0;

  async function check(): Promise<void> {
    const startedAt = generation;
    try {
      const current = await api.me();
      if (startedAt !== generation) return;
      user.value = current;
      status.value = current ? "authenticated" : "anonymous";
    } catch {
      if (startedAt !== generation) return;
      user.value = null;
      status.value = "unavailable";
    }
  }

  function init(): Promise<void> {
    initPromise ??= check();
    return initPromise;
  }

  async function refresh(): Promise<void> {
    await check();
  }

  function signIn(nextUser: AuthUser): void {
    generation += 1;
    user.value = nextUser;
    status.value = "authenticated";
  }

  function updateUser(nextUser: AuthUser): void {
    if (status.value !== "authenticated" || user.value?.id !== nextUser.id) return;
    generation += 1;
    user.value = nextUser;
  }

  async function signOut(): Promise<void> {
    await api.logout();
    generation += 1;
    user.value = null;
    status.value = "anonymous";
  }

  function clearLocal(): void {
    generation += 1;
    user.value = null;
    status.value = "anonymous";
  }

  return { status, user, init, refresh, signIn, updateUser, signOut, clearLocal };
}

const session = createSessionStore();

export function useSession(): SessionStore {
  return session;
}
