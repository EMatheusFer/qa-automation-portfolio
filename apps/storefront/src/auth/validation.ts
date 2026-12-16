/**
 * Client-side form validation for the auth screens.
 *
 * Rules mirror the API contract (name 1-100, email shape, new password
 * 8-128 with no symbol rules) so the common mistakes are caught next to
 * the field, while the API stays the authority — server answers such as
 * the duplicate-email 409 are mapped back onto the field by the views.
 * Validators return a message key, never copy, so EN/PT-BR stays in the
 * i18n dictionary.
 */

import { AuthApiError } from "./authApi";
import type { Messages } from "../i18n/messages";

export type ValidationErrorKey =
  | "nameRequired"
  | "nameTooLong"
  | "emailRequired"
  | "emailInvalid"
  | "passwordRequired"
  | "passwordTooShort"
  | "passwordTooLong";

/**
 * Dot-atom local part and dotted domain with a 2+ letter TLD, mirroring
 * the API's zod email rule: "a@b.c", "a..b@c.com", ".a@c.com" and
 * "a@c..com" are refused here, next to the field, instead of passing
 * the client and dying as a generic server error.
 */
const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9][A-Za-z0-9-]*)*\.[A-Za-z]{2,}$/;

export function validateName(name: string): ValidationErrorKey | undefined {
  const trimmed = name.trim();
  if (!trimmed) return "nameRequired";
  if (trimmed.length > 100) return "nameTooLong";
  return undefined;
}

export function validateEmail(email: string): ValidationErrorKey | undefined {
  const trimmed = email.trim();
  if (!trimmed) return "emailRequired";
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) return "emailInvalid";
  return undefined;
}

/** New passwords (register / reset): minimum 8, maximum 128, no other rules. */
export function validateNewPassword(password: string): ValidationErrorKey | undefined {
  if (!password) return "passwordRequired";
  if (password.length < 8) return "passwordTooShort";
  if (password.length > 128) return "passwordTooLong";
  return undefined;
}

/**
 * Login passwords are required and capped at the API's 128 characters:
 * a short guess is a wrong credential answered by the API's generic
 * 401, not a client-side hint about the minimum-length policy, while an
 * over-long input is a field error here instead of a generic server
 * validation failure. Passwords are never trimmed.
 */
export function validateLoginPassword(password: string): ValidationErrorKey | undefined {
  if (!password) return "passwordRequired";
  if (password.length > 128) return "passwordTooLong";
  return undefined;
}

/**
 * Maps a server VALIDATION_ERROR that names a field to a localized
 * message for that field, so a rule the client did not mirror still
 * lands next to the input instead of as a generic form error. Returns
 * undefined for any other error (the view shows its form-level copy).
 */
export function serverValidationFieldError(
  error: unknown,
  copy: Messages,
  passwordKey: ValidationErrorKey = "passwordTooShort",
): { field: "name" | "email" | "password"; message: string } | undefined {
  if (!(error instanceof AuthApiError) || error.code !== "VALIDATION_ERROR") return undefined;
  switch (error.field) {
    case "name":
      return { field: "name", message: copy.validation.nameRequired };
    case "email":
      return { field: "email", message: copy.validation.emailInvalid };
    case "password":
      return { field: "password", message: copy.validation[passwordKey] };
    default:
      return undefined;
  }
}
