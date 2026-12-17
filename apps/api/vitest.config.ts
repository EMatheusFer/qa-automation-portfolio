import { defineConfig } from "vitest/config";

/**
 * The API suite pays production password-hashing cost on purpose:
 * scrypt runs at N=32768 (see src/auth.ts), roughly 0.1–0.5s per hash
 * or verify depending on the machine. Lockout/counter flows chain
 * 9–15 sequential operations, and even cart/admin/order tests seed
 * and sign in users, so Vitest's default 5s test timeout sits below
 * the legitimate cost of the behavior under test — on a loaded
 * machine the lockout test alone takes ~4.5s isolated and the suite
 * flakes under parallel workers. 15s budgets the real scrypt work
 * with headroom while still failing a genuine hang. Lowering the
 * scrypt cost for tests was rejected: the suite must keep proving
 * the parameters production actually runs.
 */
export default defineConfig({
  test: {
    testTimeout: 15_000,
  },
});
