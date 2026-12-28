/**
 * @file product-code.test.ts
 * @description Tests the suggested product code: a look reuses its own code, and a look's first
 * product gets the look's initials with the next number in the store.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { describe, expect, it } from "vitest";

import { codeNumber, codePrefix, suggestProductCode } from "@/lib/product-code";

/** The seed catalog's codes: one per look, shared by its products. */
const SEED_CODES = ["AK 07", "AK 07", "VR 03", "VR 03", "VR 03", "MT 11", "MT 11", "LA 05", "LA 05", "LA 05", "NH 09", "NH 09"];

describe("codePrefix", () => {
  it("takes the first letter of each collaboration name", () => {
    expect(codePrefix("Asker", "KODA")).toBe("AK");
    expect(codePrefix("AUREN DENIM EDIT", "AUREN")).toBe("AA");
  });

  it("strips accents and skips leading non-letters", () => {
    expect(codePrefix("Éclat", "  02 nord")).toBe("EN");
    expect(codePrefix("", "東京")).toBe("XX");
  });
});

describe("codeNumber", () => {
  it("reads the trailing number", () => {
    expect(codeNumber("AK 07")).toBe(7);
    expect(codeNumber("MT11 ")).toBe(11);
    expect(codeNumber("Special")).toBeNull();
  });
});

describe("suggestProductCode", () => {
  it("reuses the look's code so its products match", () => {
    expect(suggestProductCode({ primary: "Asker", partner: "KODA", lookCodes: [" AK 07 ", "AK 08"], storeCodes: SEED_CODES })).toBe("AK 07");
  });

  it("gives a look's first product the next number in the store", () => {
    expect(suggestProductCode({ primary: "AUREN DENIM EDIT", partner: "AUREN", lookCodes: [], storeCodes: SEED_CODES })).toBe("AA 12");
  });

  it("starts at 01 in an empty store and ignores codes without a number", () => {
    expect(suggestProductCode({ primary: "Nord", partner: "HALE", lookCodes: ["  "], storeCodes: ["Special"] })).toBe("NH 01");
  });

  it("does not truncate numbers past two digits", () => {
    expect(suggestProductCode({ primary: "Nord", partner: "HALE", lookCodes: [], storeCodes: ["ZZ 99"] })).toBe("NH 100");
  });
});
