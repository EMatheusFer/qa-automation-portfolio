import { describe, expect, it } from "vitest";
import {
  firstInvalidAddressField,
  firstInvalidField,
  formatCardExpiry,
  formatCardNumber,
  isStateRequired,
  isValidCardNumber,
  parseCardExpiry,
  toAddressPayload,
  toCheckoutPayload,
  validateAddress,
  validateCheckout,
  validateCheckoutField,
  type CheckoutValues,
} from "./validation";

const NOW = new Date("2026-12-16T12:00:00.000Z");

const VALID: CheckoutValues = {
  fullName: "Matheus Ferreira",
  email: "matheus@example.com",
  addressLine: "Rua das Flores, 123",
  addressLine2: "",
  city: "Teresópolis",
  state: "RJ",
  postalCode: "25960-000",
  country: "BR",
  cardNumber: "4242 4242 4242 4242",
  cardExpiry: "12/30",
  cardCvc: "123",
};

describe("checkout validation", () => {
  it("accepts a complete valid checkout", () => {
    expect(validateCheckout(VALID, NOW)).toEqual({});
  });

  it("reports every empty field as required, in field order", () => {
    const empty = Object.fromEntries(
      Object.keys(VALID).map((key) => [key, ""]),
    ) as unknown as CheckoutValues;
    const errors = validateCheckout(empty, NOW);
    expect(Object.keys(errors)).toHaveLength(10);
    expect(firstInvalidField(errors)).toBe("fullName");
  });

  it("validates email and postal code per field", () => {
    const errors = validateCheckout({ ...VALID, email: "not-an-email", postalCode: "!!" }, NOW);
    expect(errors.email).toBe("emailInvalid");
    expect(errors.postalCode).toBe("postalCodeInvalid");
  });

  it("validates the card number with Luhn", () => {
    expect(isValidCardNumber("4242 4242 4242 4242")).toBe(true);
    expect(isValidCardNumber("4242-4242-4242-4242")).toBe(true);
    expect(isValidCardNumber("4242 4242 4242 4241")).toBe(false);
    expect(isValidCardNumber("1234")).toBe(false);
    expect(validateCheckout({ ...VALID, cardNumber: "4242 4242 4242 4241" }, NOW).cardNumber).toBe(
      "cardNumberInvalid",
    );
  });

  it("validates expiry format and rejects expired cards", () => {
    expect(parseCardExpiry("12/30")).toEqual({ expiryMonth: 12, expiryYear: 2030 });
    expect(parseCardExpiry("13/30")).toBeUndefined();
    expect(parseCardExpiry("2030-12")).toBeUndefined();
    expect(validateCheckout({ ...VALID, cardExpiry: "11/26" }, NOW).cardExpiry).toBe("cardExpired");
    // Valid through the end of the expiry month.
    expect(validateCheckout({ ...VALID, cardExpiry: "12/26" }, NOW).cardExpiry).toBeUndefined();
    expect(validateCheckout({ ...VALID, cardExpiry: "12-30" }, NOW).cardExpiry).toBe(
      "cardExpiryInvalid",
    );
  });

  it("validates the CVC", () => {
    expect(validateCheckout({ ...VALID, cardCvc: "12" }, NOW).cardCvc).toBe("cardCvcInvalid");
    expect(validateCheckout({ ...VALID, cardCvc: "1234" }, NOW).cardCvc).toBeUndefined();
  });

  it("builds a payload with last-4 only — never the full card number", () => {
    const payload = toCheckoutPayload(VALID);
    expect(payload.payment).toEqual({
      method: "card",
      last4: "4242",
      expiryMonth: 12,
      expiryYear: 2030,
    });
    expect(JSON.stringify(payload)).not.toContain("4242424242424242");
    expect(payload.shippingAddress.country).toBe("BR");
    expect(payload.shippingAddress).not.toHaveProperty("addressLine2");
  });

  it("formats card number in groups of four and expiry as MM/YY while typing", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("4242-42")).toBe("4242 42");
    expect(formatCardExpiry("1")).toBe("1");
    expect(formatCardExpiry("12")).toBe("12/");
    expect(formatCardExpiry("123")).toBe("12/3");
    expect(formatCardExpiry("1230")).toBe("12/30");
    expect(formatCardExpiry("3")).toBe("03/");
    expect(formatCardExpiry("12/30")).toBe("12/30");
  });

  it("makes state optional only where it is not part of the postal address", () => {
    expect(isStateRequired("US")).toBe(true);
    expect(isStateRequired("BR")).toBe(true);
    expect(isStateRequired("PT")).toBe(false);
    expect(isStateRequired("GB")).toBe(false);
    const pt = { ...VALID, country: "PT", state: "" };
    expect(validateCheckout(pt, NOW)).toEqual({});
    expect(validateCheckout({ ...VALID, country: "US", state: "" }, NOW).state).toBe("required");
  });

  it("keeps the optional address line out of errors and into the payload when filled", () => {
    expect(validateCheckoutField(VALID, "addressLine2", NOW)).toBeUndefined();
    const payload = toCheckoutPayload({ ...VALID, addressLine2: "  Apto 42 " });
    expect(payload.shippingAddress.addressLine2).toBe("Apto 42");
  });

  it("shares one address rule set between checkout and the saved address", () => {
    const address = {
      fullName: VALID.fullName,
      addressLine: VALID.addressLine,
      addressLine2: "",
      city: VALID.city,
      state: "",
      postalCode: VALID.postalCode,
      country: "BR",
    };
    expect(validateAddress(address)).toEqual({ state: "required" });
    expect(firstInvalidAddressField(validateAddress(address))).toBe("state");
    for (const country of ["PT", "ES", "DE", "GB"]) {
      expect(validateAddress({ ...address, country })).toEqual({});
    }
    for (const country of ["US", "BR", "CA", "AU"]) {
      expect(validateAddress({ ...address, country }).state).toBe("required");
    }
    expect(validateAddress({ ...address, state: "RJ", country: "FR" }).country).toBe(
      "countryInvalid",
    );
    expect(validateAddress({ ...address, state: "RJ", fullName: "x".repeat(101) }).fullName).toBe(
      "tooLong",
    );
    expect(toAddressPayload({ ...address, state: " RJ ", country: "br" })).toEqual({
      fullName: VALID.fullName,
      addressLine: VALID.addressLine,
      city: VALID.city,
      state: "RJ",
      postalCode: VALID.postalCode,
      country: "BR",
    });
  });

  it("validates a single field in context for blur validation", () => {
    expect(validateCheckoutField({ ...VALID, email: "nope" }, "email", NOW)).toBe("emailInvalid");
    expect(validateCheckoutField(VALID, "email", NOW)).toBeUndefined();
  });
});
