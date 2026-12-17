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

  it("pluralizes catalog result counts in both locales", () => {
    expect(messages.en.catalog.results(0)).toBe("0 products");
    expect(messages.en.catalog.results(1)).toBe("1 product");
    expect(messages.en.catalog.results(24)).toBe("24 products");
    expect(messages["pt-BR"].catalog.results(1)).toBe("1 produto");
    expect(messages["pt-BR"].catalog.results(24)).toBe("24 produtos");
    expect(messages.en.catalog.showing(9, 16, 24)).toBe("Showing 9–16 of 24 products");
    expect(messages["pt-BR"].catalog.showing(9, 16, 24)).toBe("Mostrando 9–16 de 24 produtos");
  });

  it("names the header cart link with its count, in both locales", () => {
    expect(messages.en.header.cartLinkLabel(0)).toBe("Cart, empty");
    expect(messages.en.header.cartLinkLabel(1)).toBe("Cart, 1 item");
    expect(messages.en.header.cartLinkLabel(3)).toBe("Cart, 3 items");
    expect(messages["pt-BR"].header.cartLinkLabel(0)).toBe("Carrinho, vazio");
    expect(messages["pt-BR"].header.cartLinkLabel(1)).toBe("Carrinho, 1 item");
    expect(messages["pt-BR"].header.cartLinkLabel(3)).toBe("Carrinho, 3 itens");
  });

  it("names each unavailable cart state and the summary action, in both locales", () => {
    expect(messages.en.cart.outOfStockBadge).toBe("Out of stock");
    expect(messages.en.cart.insufficientBadge(3)).toBe("Only 3 in stock");
    expect(messages.en.cart.unavailable).toBe("Unavailable");
    expect(messages["pt-BR"].cart.outOfStockBadge).toBe("Sem estoque");
    expect(messages["pt-BR"].cart.insufficientBadge(3)).toBe("Só 3 em estoque");
    expect(messages["pt-BR"].cart.unavailable).toBe("Indisponível");
    expect(messages.en.cart.unavailableWarning(1)).toContain("Remove it or lower its quantity");
    expect(messages.en.cart.unavailableWarning(2)).toContain(
      "Remove them or lower their quantities",
    );
    expect(messages["pt-BR"].cart.unavailableWarning(1)).toContain(
      "Remova-o ou diminua a quantidade",
    );
    expect(messages["pt-BR"].cart.unavailableWarning(2)).toContain(
      "Remova-os ou diminua as quantidades",
    );
  });

  it("greets the signed-in user by first name, in both locales", () => {
    expect(messages.en.header.greeting("Matheus")).toBe("Hi, Matheus");
    expect(messages["pt-BR"].header.greeting("Matheus")).toBe("Olá, Matheus");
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
