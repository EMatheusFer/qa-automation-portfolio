import { describe, expect, it } from "vitest";
import { formatWaitTime, messages, type Locale } from "./messages";

describe("messages", () => {
  it("has no empty copy in either locale", () => {
    for (const locale of Object.keys(messages) as Locale[]) {
      for (const section of Object.values(messages[locale])) {
        for (const value of Object.values(section)) {
          if (typeof value === "string") expect(value.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never claims a reset email was sent", () => {
    expect(messages.en.forgotPassword.sent).not.toMatch(/sent|check your inbox/i);
    expect(messages["pt-BR"].forgotPassword.sent).not.toMatch(/enviamos|verifique seu e-mail/i);
  });

  it("formats the lockout wait rounding up, in both locales", () => {
    expect(formatWaitTime("en", 1)).toBe("1 second");
    expect(formatWaitTime("en", 45)).toBe("45 seconds");
    expect(formatWaitTime("en", 61)).toBe("2 minutes");
    expect(formatWaitTime("en", 900)).toBe("15 minutes");
    expect(formatWaitTime("en", undefined)).toBe("1 minute");
    expect(formatWaitTime("pt-BR", 900)).toBe("15 minutos");
    expect(formatWaitTime("pt-BR", 30)).toBe("30 segundos");
  });
});
