/**
 * @file drops.test.ts
 * @description Tests a drop's state and timing, and the drop form.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/drops
 */

import { describe, expect, it } from "vitest";

import { dropState, dropTiming, dropToForm, formatDuration, toLocalInput, validateDropForm } from "./drops";

const drop = { starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T12:00:00Z" };
const at = (time: string) => Date.parse(`2026-12-28T${time}:00Z`);

describe("dropState", () => {
  it("opens at the start and is over at the end", () => {
    expect(dropState(drop, at("09:59"))).toBe("scheduled");
    expect(dropState(drop, at("10:00"))).toBe("live");
    expect(dropState(drop, at("12:00"))).toBe("ended");
    expect(dropState({ ...drop, ends_at: null }, at("23:00"))).toBe("live");
  });
});

describe("timing", () => {
  it("shows the two largest units", () => {
    const hour = 3_600_000;
    expect(formatDuration(52 * hour)).toBe("2 d 4 h");
    expect(formatDuration(3 * hour + 5 * 60_000)).toBe("3 h 5 min");
    expect(formatDuration(24 * hour)).toBe("1 d");
    expect(formatDuration(1000)).toBe("under a minute");
  });

  it("says what happens next", () => {
    expect(dropTiming(drop, at("09:00"))).toBe("Opens in 1 h");
    expect(dropTiming(drop, at("11:30"))).toBe("Ends in 30 min");
    expect(dropTiming({ ...drop, ends_at: null }, at("11:30"))).toBe("Open until you end it");
    expect(dropTiming(drop, at("13:00"))).toBe("Over");
  });
});

describe("validateDropForm", () => {
  const form = {
    name: " Winter Drop ",
    note: "",
    starts_at: "2026-12-30T19:00",
    ends_at: "",
    max_per_order: "2",
    product_ids: ["p1"],
  };

  it("sends local times as UTC and an empty end as null", () => {
    expect(validateDropForm(form)).toEqual({
      ok: true,
      value: {
        name: "Winter Drop",
        note: "",
        starts_at: new Date("2026-12-30T19:00").toISOString(),
        ends_at: null,
        max_per_order: 2,
        product_ids: ["p1"],
      },
    });
  });

  it("treats an empty limit as no limit", () => {
    const result = validateDropForm({ ...form, max_per_order: "" });
    expect(result.ok && result.value.max_per_order).toBeNull();
  });

  it("explains what is missing or wrong", () => {
    const result = validateDropForm({ ...form, name: "", starts_at: "", max_per_order: "11", product_ids: [] });
    expect(!result.ok && result.errors).toMatchObject({
      name: "Name is required",
      starts_at: "Choose when the drop opens",
      max_per_order: "Enter a whole number from 1 to 10",
      product_ids: "Choose at least one product",
    });
    const backwards = validateDropForm({ ...form, ends_at: "2026-12-30T18:00" });
    expect(!backwards.ok && backwards.errors.ends_at).toBe("The end must be after the start");
  });

  it("round-trips a stored drop", () => {
    const stored = {
      id: "d1",
      name: "Winter Drop",
      note: "Fifty pairs",
      starts_at: "2026-12-30T13:30:00.000Z",
      ends_at: "2026-12-31T13:30:00.000Z",
      max_per_order: null,
      product_ids: ["p1", "p2"],
    };
    const result = validateDropForm(dropToForm(stored));
    expect(result.ok && { id: "d1", ...result.value }).toEqual(stored);
    expect(toLocalInput(stored.starts_at)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
