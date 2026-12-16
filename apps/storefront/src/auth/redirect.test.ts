import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it("keeps internal paths with query and hash", () => {
    expect(safeRedirectPath("/account")).toBe("/account");
    expect(safeRedirectPath("/")).toBe("/");
    expect(safeRedirectPath("/account?tab=orders#latest")).toBe("/account?tab=orders#latest");
  });

  it("refuses open-redirect attempts", () => {
    const attempts = [
      "https://evil.example.com",
      "http://evil.example.com/account",
      "//evil.example.com",
      "/\\evil.example.com",
      "\\\\evil.example.com",
      "javascript:alert(1)",
      "/%2f%2fevil.example.com",
      "/%5cevil.example.com",
      "account",
      "",
      " /account",
      "/acc ount",
    ];
    for (const attempt of attempts) {
      expect(safeRedirectPath(attempt), attempt).toBe("/");
    }
  });

  it("refuses dot-segment bypasses that normalize to a protocol-relative URL", () => {
    // Regression: raw-string checks passed these, but the URL parser
    // resolves the dot segments and the returned pathname was
    // "//evil.com" — an open redirect.
    const attempts = [
      "/..//evil.com",
      "/%2e%2e//evil.com",
      "/a/../..//evil.com",
      "/account/..//evil.com",
      "/./..//evil.com",
      "/..;/..//evil.com",
    ];
    for (const attempt of attempts) {
      expect(safeRedirectPath(attempt), attempt).toBe("/");
    }
    // Dot segments that stay inside the store still work.
    expect(safeRedirectPath("/a/../account")).toBe("/account");
    expect(safeRedirectPath("/./account")).toBe("/account");
  });

  it("refuses auth pages as targets so login cannot bounce to itself", () => {
    expect(safeRedirectPath("/login")).toBe("/");
    expect(safeRedirectPath("/login?redirect=/account")).toBe("/");
    expect(safeRedirectPath("/register")).toBe("/");
    expect(safeRedirectPath("/forgot-password")).toBe("/");
    expect(safeRedirectPath("/reset-password?token=abc")).toBe("/");
    // Spelling variants the router would still match to the auth pages.
    expect(safeRedirectPath("/login/")).toBe("/");
    expect(safeRedirectPath("/register//")).toBe("/");
    expect(safeRedirectPath("/LOGIN")).toBe("/");
    expect(safeRedirectPath("/Forgot-Password/")).toBe("/");
  });

  it("falls back for non-string query values", () => {
    expect(safeRedirectPath(undefined)).toBe("/");
    expect(safeRedirectPath(null)).toBe("/");
    expect(safeRedirectPath(["/account"])).toBe("/");
    expect(safeRedirectPath(undefined, "/account")).toBe("/account");
  });
});
