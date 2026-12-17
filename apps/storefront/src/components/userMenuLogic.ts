/**
 * Pure logic behind the header user menu, kept out of the component so
 * the avatar/greeting rules and the menu keyboard model are unit
 * testable without a DOM (the storefront test suite runs in Node).
 */

/** First word of the display name, for the header greeting. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

function firstLetter(word: string): string {
  // Spread iterates code points, so accented/astral first letters survive.
  return [...word][0]?.toLocaleUpperCase() ?? "";
}

/**
 * Avatar initials with no external photo: first letter of the first and
 * last name parts ("Matheus Ferreira" -> "MF", "Ana Maria Silva" ->
 * "AS"). A single-part name yields one letter; a blank name falls back
 * to the email's first letter, and only a user with neither gets "?".
 */
export function userInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return firstLetter(email.trim()) || "?";
  if (parts.length === 1) return firstLetter(parts[0] as string);
  return firstLetter(parts[0] as string) + firstLetter(parts[parts.length - 1] as string);
}

/**
 * APG menu keyboard model: ArrowDown/ArrowUp move with wrap-around,
 * Home/End jump to the ends. Returns the index to focus, or null when
 * the key is not menu navigation (Tab, Escape and activation keys keep
 * their native/component handling).
 */
export function nextMenuIndex(current: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowUp":
      return current < 0 ? count - 1 : (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
