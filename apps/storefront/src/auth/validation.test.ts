import { describe, expect, it } from "vitest";
import {
  validateEmail,
  validateLoginPassword,
  validateName,
  validateNewPassword,
} from "./validation";

describe("auth form validation", () => {
  it("requires a name of at most 100 characters", () => {
    expect(validateName("")).toBe("nameRequired");
    expect(validateName("   ")).toBe("nameRequired");
    expect(validateName("Matheus")).toBeUndefined();
    expect(validateName("a".repeat(101))).toBe("nameTooLong");
  });

  it("requires a plausible email", () => {
    expect(validateEmail("")).toBe("emailRequired");
    expect(validateEmail("not-an-email")).toBe("emailInvalid");
    expect(validateEmail("matheus@example")).toBe("emailInvalid");
    expect(validateEmail("matheus @example.com")).toBe("emailInvalid");
    expect(validateEmail(" matheus@example.com ")).toBeUndefined();
    // Shapes the API's zod rule rejects must fail here, on the field,
    // not as a generic server error after submit.
    for (const email of [
      "a@b.c",
      "a..b@c.com",
      ".a@c.com",
      "a@c..com",
      "a@-example.com",
      "a@exam_ple.com",
      "a@example.c0m",
    ]) {
      expect(validateEmail(email), email).toBe("emailInvalid");
    }
    for (const email of [
      "a@b.co",
      "a+b@example.com",
      "first.last@empresa.com.br",
      "a@sub.example.com",
    ]) {
      expect(validateEmail(email), email).toBeUndefined();
    }
  });

  it("new passwords need 8-128 characters and nothing else", () => {
    expect(validateNewPassword("")).toBe("passwordRequired");
    expect(validateNewPassword("short")).toBe("passwordTooShort");
    expect(validateNewPassword("alllowercase")).toBeUndefined();
    expect(validateNewPassword("a".repeat(129))).toBe("passwordTooLong");
  });

  it("login passwords are only required, never policy-checked or trimmed", () => {
    expect(validateLoginPassword("")).toBe("passwordRequired");
    expect(validateLoginPassword("short")).toBeUndefined();
    expect(validateLoginPassword("  spaces count  ")).toBeUndefined();
    expect(validateLoginPassword("a".repeat(129))).toBe("passwordTooLong");
  });
});
