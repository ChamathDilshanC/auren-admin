/**
 * @file validation.test.ts
 * @description Tests the admin form validation against the API's rules and the payloads it
 * builds from raw inputs.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import { describe, expect, it } from "vitest";

import type { LookInput, ProductInput } from "@/lib/api/types";

import {
  clearErrors,
  currencyToForm,
  lookToForm,
  parseDecimal,
  parseSizes,
  productToForm,
  settingsPatch,
  settingsToForm,
  validateCurrencyForm,
  validateLookForm,
  validateProductForm,
  validateSettingsForm,
} from "./validation";

const look: LookInput = {
  slug: "asker-koda-aw26",
  collab_primary: "Asker",
  collab_partner: "KODA",
  season: "AW26",
  image_url: "https://images.example/look-01.webp",
  image_width: 1744,
  image_height: 2336,
  box_x0: 0.2851,
  box_y0: 0.0402,
  box_x1: 0.7149,
  box_y1: 0.9599,
  size_range: "S-M-L-XL",
  is_published: true,
};

const product: ProductInput = {
  code: "AK 07",
  title: "Tech Trench",
  category: "outerwear",
  price_usd: 1240,
  hotspot_x: 0.44,
  hotspot_y: 0.38,
  tag_side: "left",
  colour_name: "Carbon",
  swatches: ["#1a1a1a", "#3b3b3b"],
  crop_zoom: 2.6,
  description: "Storm trench.",
  composition: "100% nylon",
  fit_care: "Relaxed",
  sizes: ["S", "M", "L", "XL"],
  is_published: true,
};

describe("clearErrors", () => {
  it("drops only the edited fields", () => {
    expect(clearErrors<"slug" | "season">({ slug: "Taken", season: "Bad" }, ["slug"])).toEqual({ season: "Bad" });
  });

  it("returns the same object when no edited field had an error", () => {
    const errors = { season: "Bad" };
    expect(clearErrors<"slug" | "season">(errors, ["slug"])).toBe(errors);
  });
});

describe("parseDecimal", () => {
  it("accepts plain decimals only", () => {
    expect(parseDecimal(" 12.50 ")).toBe(12.5);
    expect(parseDecimal("0")).toBe(0);
    for (const text of ["", "-1", "1e3", "1,240", "abc", ".5"]) expect(parseDecimal(text)).toBeNull();
  });
});

describe("validateLookForm", () => {
  it("round-trips a stored look", () => {
    const result = validateLookForm(lookToForm(look));
    expect(result).toEqual({ ok: true, value: look });
  });

  it("reports pattern and range errors per field", () => {
    const result = validateLookForm({
      ...lookToForm(look),
      collab_primary: "  ",
      slug: "Asker KODA",
      season: "aw2026",
      image_url: "ftp://x",
      image_width: "0",
      box_x0: "1.2",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).filter((key) => result.errors[key as keyof typeof result.errors])).toEqual(
      expect.arrayContaining(["collab_primary", "slug", "season", "image_url", "image_width", "box_x0"]),
    );
  });

  it("requires x0 < x1 and y0 < y1", () => {
    const result = validateLookForm({ ...lookToForm(look), box_x1: "0.2851", box_y0: "0.99" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.box_x1).toMatch(/greater than the left/);
    expect(result.errors.box_y1).toMatch(/greater than the top/);
  });

  it("asks for a size when every size toggle is off", () => {
    const result = validateLookForm({ ...lookToForm(look), size_range: "" });
    expect(!result.ok && result.errors.size_range).toBe("Choose at least one size");
  });

  it("trims text and rounds fractions to 4 decimals", () => {
    const result = validateLookForm({ ...lookToForm(look), collab_primary: " Asker ", box_x0: "0.123456" });
    expect(result.ok && result.value.collab_primary).toBe("Asker");
    expect(result.ok && result.value.box_x0).toBe(0.1235);
  });
});

describe("validateProductForm", () => {
  it("round-trips a stored product", () => {
    expect(validateProductForm(productToForm(product))).toEqual({ ok: true, value: product });
  });

  it("validates price, sizes, swatches, zoom and hotspot", () => {
    const result = validateProductForm({
      ...productToForm(product),
      price: "12.345",
      sizes: " , ",
      swatches: ["#12345"],
      crop_zoom: 7,
      hotspot_x: "1.5",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toMatchObject({
      price: "Use at most 2 decimals",
      sizes: "Choose at least one size",
      swatches: "Swatches must be #rrggbb colours",
      crop_zoom: "Choose a zoom from 1 to 6",
      hotspot_x: "Enter a value from 0 to 1",
    });
  });

  it("rejects duplicate and overlong sizes and over-long copy", () => {
    const duplicate = validateProductForm({ ...productToForm(product), sizes: "M, M" });
    const long = validateProductForm({ ...productToForm(product), sizes: "EXTRALARGE", description: "x".repeat(801) });
    expect(!duplicate.ok && duplicate.errors.sizes).toBe("Sizes must be unique");
    expect(!long.ok && long.errors.sizes).toMatch(/at most 8/);
    expect(!long.ok && long.errors.description).toMatch(/at most 800/);
  });

  it("normalises swatches to lowercase", () => {
    const result = validateProductForm({ ...productToForm(product), swatches: ["#ABCDEF"] });
    expect(result.ok && result.value.swatches).toEqual(["#abcdef"]);
  });

  it("splits comma-separated sizes", () => {
    expect(parseSizes(" S,M , ,XL ")).toEqual(["S", "M", "XL"]);
  });
});

describe("validateCurrencyForm", () => {
  const jpy = { code: "JPY", symbol: "¥", rate: 151, decimals: 0, sort_order: 3, is_active: true };

  it("round-trips a stored currency", () => {
    expect(validateCurrencyForm(currencyToForm(jpy))).toEqual({
      ok: true,
      value: { symbol: "¥", rate: 151, decimals: 0, sort_order: 3, is_active: true },
    });
  });

  it("rejects a zero rate, out-of-range decimals and a long symbol", () => {
    const result = validateCurrencyForm({ ...currencyToForm(jpy), rate: "0", decimals: "5", symbol: "YENNN" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).filter((key) => result.errors[key as keyof typeof result.errors])).toEqual(
      expect.arrayContaining(["rate", "decimals", "symbol"]),
    );
  });

  it("keeps the default currency active, as the API does", () => {
    const off = { ...currencyToForm(jpy), is_active: false };
    const result = validateCurrencyForm(off, { isDefault: true });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.is_active).toMatch(/default currency/);
    expect(validateCurrencyForm(off).ok).toBe(true);
    expect(validateCurrencyForm(currencyToForm(jpy), { isDefault: true }).ok).toBe(true);
  });
});

describe("validateSettingsForm", () => {
  const settings = {
    store_name: "AUREN",
    free_shipping_threshold_usd: 500,
    shipping_fee_usd: 25,
    shipping_note: "Ships in 2 days.",
    default_currency: "LKR",
    live_exchange_rates: true,
  };
  const active = ["LKR", "USD", "EUR"];

  it("round-trips the stored settings", () => {
    expect(validateSettingsForm(settingsToForm(settings), active)).toEqual({ ok: true, value: settings });
  });

  it("keeps the live-rates switch as set", () => {
    const result = validateSettingsForm({ ...settingsToForm(settings), live_exchange_rates: false }, active);
    expect(result.ok && result.value.live_exchange_rates).toBe(false);
  });

  it("sends only the changed settings", () => {
    expect(settingsPatch({ ...settings, store_name: "AUREN LAB" }, settings)).toEqual({ store_name: "AUREN LAB" });
    expect(settingsPatch({ ...settings, live_exchange_rates: false }, settings)).toEqual({ live_exchange_rates: false });
    expect(settingsPatch(settings, settings)).toEqual({});
  });

  it("requires the default currency to be active, as the API does", () => {
    const result = validateSettingsForm({ ...settingsToForm(settings), default_currency: "JPY" }, active);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.default_currency).toBe("Choose an active currency");
  });

  it("requires a store name of at most 40 characters and valid amounts", () => {
    const result = validateSettingsForm(
      { ...settingsToForm(settings), store_name: "x".repeat(41), shipping_fee_usd: "-5" },
      active,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.store_name).toMatch(/at most 40/);
    expect(result.errors.shipping_fee_usd).toBeDefined();
  });
});
