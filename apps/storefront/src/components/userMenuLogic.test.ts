import { describe, expect, it } from "vitest";
import { firstName, nextMenuIndex, userInitials } from "./userMenuLogic";

describe("firstName", () => {
  it("takes the first word for the greeting", () => {
    expect(firstName("Matheus Ferreira")).toBe("Matheus");
    expect(firstName("  Ana   Maria Silva ")).toBe("Ana");
    expect(firstName("Madonna")).toBe("Madonna");
    expect(firstName("   ")).toBe("");
  });
});

describe("userInitials", () => {
  it("uses first and last name parts, uppercased", () => {
    expect(userInitials("Matheus Ferreira", "m@example.com")).toBe("MF");
    expect(userInitials("ana maria silva", "a@example.com")).toBe("AS");
    expect(userInitials("  joão   ávila ", "j@example.com")).toBe("JÁ");
  });

  it("uses one letter for a single-part name", () => {
    expect(userInitials("Madonna", "m@example.com")).toBe("M");
  });

  it("falls back to the email, then to a placeholder", () => {
    expect(userInitials("", "ana@example.com")).toBe("A");
    expect(userInitials("   ", "")).toBe("?");
  });
});

describe("nextMenuIndex", () => {
  it("moves with wrap-around on arrow keys", () => {
    expect(nextMenuIndex(0, "ArrowDown", 4)).toBe(1);
    expect(nextMenuIndex(3, "ArrowDown", 4)).toBe(0);
    expect(nextMenuIndex(0, "ArrowUp", 4)).toBe(3);
    expect(nextMenuIndex(2, "ArrowUp", 4)).toBe(1);
  });

  it("enters from either end when nothing is focused yet", () => {
    expect(nextMenuIndex(-1, "ArrowDown", 4)).toBe(0);
    expect(nextMenuIndex(-1, "ArrowUp", 4)).toBe(3);
  });

  it("jumps with Home and End", () => {
    expect(nextMenuIndex(2, "Home", 4)).toBe(0);
    expect(nextMenuIndex(1, "End", 4)).toBe(3);
  });

  it("ignores non-navigation keys and empty menus", () => {
    expect(nextMenuIndex(1, "Tab", 4)).toBeNull();
    expect(nextMenuIndex(1, "Escape", 4)).toBeNull();
    expect(nextMenuIndex(1, "Enter", 4)).toBeNull();
    expect(nextMenuIndex(0, "ArrowDown", 0)).toBeNull();
  });
});
