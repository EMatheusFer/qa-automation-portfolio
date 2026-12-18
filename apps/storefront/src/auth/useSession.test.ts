import { describe, expect, it, vi } from "vitest";
import { AuthApiError, type AuthApi, type AuthUser } from "./authApi";
import { createSessionStore } from "./useSession";

const USER: AuthUser = {
  id: "user_1",
  name: "Matheus",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

function fakeApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    register: vi.fn(async () => USER),
    login: vi.fn(async () => USER),
    logout: vi.fn(async () => undefined),
    me: vi.fn(async () => null),
    forgotPassword: vi.fn(async () => undefined),
    resetPassword: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe("session store", () => {
  it("starts loading and resolves to anonymous for a visitor", async () => {
    const store = createSessionStore(fakeApi());
    expect(store.status.value).toBe("loading");
    await store.init();
    expect(store.status.value).toBe("anonymous");
    expect(store.user.value).toBeNull();
  });

  it("resolves to authenticated when the API knows the session", async () => {
    const store = createSessionStore(fakeApi({ me: vi.fn(async () => USER) }));
    await store.init();
    expect(store.status.value).toBe("authenticated");
    expect(store.user.value).toEqual(USER);
  });

  it("reports unavailable instead of pretending the visitor is signed out", async () => {
    const store = createSessionStore(
      fakeApi({
        me: vi.fn(async () => {
          throw new AuthApiError(0, "NETWORK_ERROR", "down");
        }),
      }),
    );
    await store.init();
    expect(store.status.value).toBe("unavailable");
    expect(store.user.value).toBeNull();
  });

  it("shares one me() request between concurrent init callers", async () => {
    const me = vi.fn(async () => USER);
    const store = createSessionStore(fakeApi({ me }));
    await Promise.all([store.init(), store.init(), store.init()]);
    expect(me).toHaveBeenCalledTimes(1);
  });

  it("a slow me() answer cannot overwrite a login that happened meanwhile", async () => {
    let resolveMe: (user: AuthUser | null) => void = () => undefined;
    const me = vi.fn(
      () =>
        new Promise<AuthUser | null>((resolve) => {
          resolveMe = resolve;
        }),
    );
    const store = createSessionStore(fakeApi({ me }));
    const init = store.init();
    store.signIn(USER);
    resolveMe(null);
    await init;
    expect(store.status.value).toBe("authenticated");
    expect(store.user.value).toEqual(USER);
  });

  it("keeps the local session when logout cannot reach the API", async () => {
    const store = createSessionStore(
      fakeApi({
        logout: vi.fn(async () => {
          throw new AuthApiError(0, "NETWORK_ERROR", "down");
        }),
      }),
    );
    store.signIn(USER);
    await expect(store.signOut()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(store.status.value).toBe("authenticated");
    expect(store.user.value).toEqual(USER);
  });

  it("refresh recovers from unavailable and reflects expiry", async () => {
    let answer: AuthUser | null = null;
    let down = true;
    const store = createSessionStore(
      fakeApi({
        me: vi.fn(async () => {
          if (down) throw new AuthApiError(0, "NETWORK_ERROR", "down");
          return answer;
        }),
      }),
    );
    await store.init();
    expect(store.status.value).toBe("unavailable");

    down = false;
    answer = USER;
    await store.refresh();
    expect(store.status.value).toBe("authenticated");
    expect(store.user.value).toEqual(USER);

    // Session expired or signed out in another tab: refresh must not
    // keep showing the in-memory user.
    answer = null;
    await store.refresh();
    expect(store.status.value).toBe("anonymous");
    expect(store.user.value).toBeNull();
  });

  it("refresh keeps the current status while in flight (no flicker)", async () => {
    let resolveMe: (user: AuthUser | null) => void = () => undefined;
    const store = createSessionStore(
      fakeApi({
        me: vi.fn(
          () =>
            new Promise<AuthUser | null>((resolve) => {
              resolveMe = resolve;
            }),
        ),
      }),
    );
    store.signIn(USER);
    const refreshing = store.refresh();
    expect(store.status.value).toBe("authenticated");
    resolveMe(USER);
    await refreshing;
    expect(store.status.value).toBe("authenticated");
  });

  it("updateUser renames the signed-in user in place and ignores other users", async () => {
    let resolveMe: (user: AuthUser | null) => void = () => undefined;
    const store = createSessionStore(
      fakeApi({
        me: vi.fn(
          () =>
            new Promise<AuthUser | null>((resolve) => {
              resolveMe = resolve;
            }),
        ),
      }),
    );
    store.signIn(USER);
    const refreshing = store.refresh();
    store.updateUser({ ...USER, name: "Matheus QA Lead" });
    expect(store.user.value?.name).toBe("Matheus QA Lead");
    // A stale me() answer from before the rename cannot revert it.
    resolveMe(USER);
    await refreshing;
    expect(store.user.value?.name).toBe("Matheus QA Lead");

    store.updateUser({ ...USER, id: "user_2", name: "Someone Else" });
    expect(store.user.value?.name).toBe("Matheus QA Lead");
    store.clearLocal();
    store.updateUser({ ...USER, name: "Ghost" });
    expect(store.user.value).toBeNull();
  });

  it("signs out and clears local state on success", async () => {
    const store = createSessionStore(fakeApi());
    store.signIn(USER);
    await store.signOut();
    expect(store.status.value).toBe("anonymous");
    expect(store.user.value).toBeNull();
  });
});
