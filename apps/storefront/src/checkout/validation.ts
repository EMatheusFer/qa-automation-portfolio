/**
 * Pure checkout validation, field by field, so every error can sit next
 * to its field in text (WCAG 2.2 AA) and the rules are unit-testable
 * without mounting the form. The API re-validates everything it
 * receives; the full card number is validated here (Luhn + expiry) and
 * never sent — only last-4 and expiry leave the browser.
 */

/** Postal address shared by checkout and the saved account address. */
export interface AddressValues {
  fullName: string;
  addressLine: string;
  /** Optional apartment/suite line; empty string when unused. */
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type AddressField = keyof AddressValues;

export const ADDRESS_FIELDS: AddressField[] = [
  "fullName",
  "addressLine",
  "addressLine2",
  "city",
  "state",
  "postalCode",
  "country",
];

/** The eight countries offered at checkout and for a saved address. */
export const ADDRESS_COUNTRIES = ["US", "BR", "PT", "ES", "DE", "GB", "CA", "AU"] as const;

export interface CheckoutValues extends AddressValues {
  email: string;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
}

export type CheckoutField = keyof CheckoutValues;
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export const CHECKOUT_FIELDS: CheckoutField[] = [
  "fullName",
  "email",
  "addressLine",
  "addressLine2",
  "city",
  "state",
  "postalCode",
  "country",
  "cardNumber",
  "cardExpiry",
  "cardCvc",
];

/** Error keys into messages.checkout.errors, one per failure kind. */
export type CheckoutErrorKey =
  | "required"
  | "tooLong"
  | "emailInvalid"
  | "postalCodeInvalid"
  | "countryInvalid"
  | "cardNumberInvalid"
  | "cardExpiryInvalid"
  | "cardExpired"
  | "cardCvcInvalid";

export type CheckoutErrorKeys = Partial<Record<CheckoutField, CheckoutErrorKey>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Luhn check over the digits of a card number (spaces/dashes ignored). */
export function isValidCardNumber(value: string): boolean {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Parses MM/YY (or MM/YYYY); undefined when malformed. */
export function parseCardExpiry(
  value: string,
): { expiryMonth: number; expiryYear: number } | undefined {
  const match = /^(\d{2})\/(\d{2}|\d{4})$/.exec(value.trim());
  if (!match) return undefined;
  const expiryMonth = Number(match[1]);
  const rawYear = Number(match[2]);
  const expiryYear = rawYear < 100 ? 2000 + rawYear : rawYear;
  if (expiryMonth < 1 || expiryMonth > 12) return undefined;
  return { expiryMonth, expiryYear };
}

export function isExpired(expiryMonth: number, expiryYear: number, now: Date): boolean {
  // A card is valid through the end of its expiry month.
  return Date.UTC(expiryYear, expiryMonth, 1) <= now.getTime();
}

/**
 * Countries in the checkout list where a state/province is not part of
 * a normal postal address, so the field is optional there (it stays
 * required for US/BR/CA/AU, where carriers expect it).
 */
export const STATE_OPTIONAL_COUNTRIES = new Set(["PT", "ES", "DE", "GB"]);

export function isStateRequired(country: string): boolean {
  return !STATE_OPTIONAL_COUNTRIES.has(country.toUpperCase());
}

/** Groups card digits in fours while typing: "424242" -> "4242 42". */
export function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Formats expiry as MM/YY while typing, accepting continuous digits:
 * "1" -> "1", "12" -> "12/", "123" -> "12/3", "1230" -> "12/30".
 * A first digit above 1 gets a leading zero ("3" -> "03/"), the way
 * card fields commonly help instead of rejecting.
 */
export function formatCardExpiry(value: string): string {
  let digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length <= 2) return digits.length === 2 ? `${digits}/` : digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export type AddressErrorKeys = Partial<Record<AddressField, CheckoutErrorKey>>;

const ADDRESS_MAX_LENGTHS: Record<AddressField, number> = {
  fullName: 100,
  addressLine: 200,
  addressLine2: 200,
  city: 100,
  state: 100,
  postalCode: 20,
  country: 2,
};

/**
 * The one address rule set, used by checkout and the saved-address
 * form and mirrored by the API schema: required after trim, the same
 * maximum lengths, state required only for US/BR/CA/AU, the same
 * postal-code shape and the same eight-country list.
 */
export function validateAddress(values: AddressValues): AddressErrorKeys {
  const errors: AddressErrorKeys = {};
  const required = (field: AddressField) => {
    if (!values[field].trim()) errors[field] = "required";
  };
  required("fullName");
  required("addressLine");
  required("city");
  if (isStateRequired(values.country)) required("state");
  required("country");

  for (const field of ADDRESS_FIELDS) {
    if (!errors[field] && values[field].trim().length > ADDRESS_MAX_LENGTHS[field]) {
      errors[field] = "tooLong";
    }
  }

  if (!values.postalCode.trim()) errors.postalCode = "required";
  else if (!/^[A-Za-z0-9][A-Za-z0-9 -]{2,19}$/.test(values.postalCode.trim())) {
    errors.postalCode = "postalCodeInvalid";
  }
  if (
    values.country.trim() &&
    !(ADDRESS_COUNTRIES as readonly string[]).includes(values.country.trim().toUpperCase())
  ) {
    errors.country = "countryInvalid";
  }
  return errors;
}

export function validateAddressField(
  values: AddressValues,
  field: AddressField,
): CheckoutErrorKey | undefined {
  return validateAddress(values)[field];
}

export function firstInvalidAddressField(errors: AddressErrorKeys): AddressField | undefined {
  return ADDRESS_FIELDS.find((field) => errors[field] !== undefined);
}

/** Canonical saved-address payload: trimmed, empty line 2 omitted. */
export function toAddressPayload(values: AddressValues) {
  return {
    fullName: values.fullName.trim(),
    addressLine: values.addressLine.trim(),
    ...(values.addressLine2.trim() ? { addressLine2: values.addressLine2.trim() } : {}),
    city: values.city.trim(),
    state: values.state.trim(),
    postalCode: values.postalCode.trim(),
    country: values.country.trim().toUpperCase(),
  };
}

export function validateCheckout(
  values: CheckoutValues,
  now: Date = new Date(),
): CheckoutErrorKeys {
  const errors: CheckoutErrorKeys = { ...validateAddress(values) };

  if (!values.email.trim()) errors.email = "required";
  else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = "emailInvalid";

  if (!values.cardNumber.trim()) errors.cardNumber = "required";
  else if (!isValidCardNumber(values.cardNumber)) errors.cardNumber = "cardNumberInvalid";

  if (!values.cardExpiry.trim()) errors.cardExpiry = "required";
  else {
    const expiry = parseCardExpiry(values.cardExpiry);
    if (!expiry) errors.cardExpiry = "cardExpiryInvalid";
    else if (isExpired(expiry.expiryMonth, expiry.expiryYear, now)) {
      errors.cardExpiry = "cardExpired";
    }
  }

  if (!values.cardCvc.trim()) errors.cardCvc = "required";
  else if (!/^\d{3,4}$/.test(values.cardCvc.trim())) errors.cardCvc = "cardCvcInvalid";

  return errors;
}

/** Validates one field in context (blur validation, error clearing). */
export function validateCheckoutField(
  values: CheckoutValues,
  field: CheckoutField,
  now: Date = new Date(),
): CheckoutErrorKey | undefined {
  return validateCheckout(values, now)[field];
}

export function firstInvalidField(errors: CheckoutErrorKeys): CheckoutField | undefined {
  return CHECKOUT_FIELDS.find((field) => errors[field] !== undefined);
}

/** What the API receives: address + last-4/expiry, never the full number. */
export function toCheckoutPayload(values: CheckoutValues) {
  const expiry = parseCardExpiry(values.cardExpiry) ?? { expiryMonth: 0, expiryYear: 0 };
  const digits = values.cardNumber.replace(/[\s-]/g, "");
  return {
    shippingAddress: {
      ...toAddressPayload(values),
      email: values.email.trim(),
    },
    payment: {
      method: "card" as const,
      last4: digits.slice(-4),
      expiryMonth: expiry.expiryMonth,
      expiryYear: expiry.expiryYear,
    },
  };
}
