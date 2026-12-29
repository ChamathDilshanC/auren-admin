/**
 * @file drops.ts
 * @description Timed drops: whether a drop is scheduled, live or over, how its timing reads, and
 * validation of the drop form. Times are entered in the admin's time zone and sent as UTC.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/drops
 */

import type { Drop, DropInput } from "@/lib/api/types";
import { type FieldErrors, finish, integerIn, type Validation } from "@/lib/validation";

export const DROP_NAME_MAX = 60;
export const DROP_NOTE_MAX = 300;
/** Most units of a product one order may hold; the API's limit. */
export const PER_ORDER_MAX = 10;

export type DropState = "scheduled" | "live" | "ended";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Reads a drop's state.
 * @param drop - The drop's window.
 * @param now - The current time in milliseconds.
 * @returns "scheduled" before its start, "ended" from its end on, "live" in between.
 */
export function dropState(drop: Pick<Drop, "starts_at" | "ends_at">, now: number): DropState {
  if (now < Date.parse(drop.starts_at)) return "scheduled";
  return drop.ends_at !== null && now >= Date.parse(drop.ends_at) ? "ended" : "live";
}

/**
 * Formats a waiting time with its two largest units.
 * @param milliseconds - The time left.
 * @returns For example "2 d 4 h", "3 h 5 min" or "under a minute".
 */
export function formatDuration(milliseconds: number): string {
  if (milliseconds < MINUTE) return "under a minute";
  const days = Math.floor(milliseconds / DAY);
  const hours = Math.floor((milliseconds % DAY) / HOUR);
  const minutes = Math.floor((milliseconds % HOUR) / MINUTE);
  const parts = days ? [`${days} d`, hours && `${hours} h`] : [hours && `${hours} h`, minutes && `${minutes} min`];
  return parts.filter(Boolean).join(" ");
}

/**
 * Says what happens to a drop next.
 * @param drop - The drop's window.
 * @param now - The current time in milliseconds.
 * @returns For example "Opens in 2 d 4 h", "Ends in 3 h", "Open until you end it" or "Over".
 */
export function dropTiming(drop: Pick<Drop, "starts_at" | "ends_at">, now: number): string {
  switch (dropState(drop, now)) {
    case "scheduled":
      return `Opens in ${formatDuration(Date.parse(drop.starts_at) - now)}`;
    case "live":
      return drop.ends_at ? `Ends in ${formatDuration(Date.parse(drop.ends_at) - now)}` : "Open until you end it";
    case "ended":
      return "Over";
  }
}

/** Raw inputs of the drop form. Times are `datetime-local` values. */
export interface DropForm {
  name: string;
  note: string;
  starts_at: string;
  ends_at: string;
  max_per_order: string;
  product_ids: string[];
}

/**
 * Converts a stored time into the value of a `datetime-local` input.
 * @param iso - An ISO 8601 time.
 * @returns The same moment in the browser's time zone, for example "2026-12-28T19:00".
 */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * MINUTE).toISOString().slice(0, 16);
}

/**
 * Builds form inputs from a stored drop.
 * @param drop - The drop, or null for a new one.
 * @returns Form state.
 */
export function dropToForm(drop: Drop | null): DropForm {
  return {
    name: drop?.name ?? "",
    note: drop?.note ?? "",
    starts_at: drop ? toLocalInput(drop.starts_at) : "",
    ends_at: drop?.ends_at ? toLocalInput(drop.ends_at) : "",
    max_per_order: drop?.max_per_order ? String(drop.max_per_order) : "",
    product_ids: [...(drop?.product_ids ?? [])],
  };
}

/**
 * Validates the drop form.
 * @param form - Raw inputs.
 * @returns The drop payload or field errors.
 */
export function validateDropForm(form: DropForm): Validation<DropInput, keyof DropForm> {
  const errors: FieldErrors<keyof DropForm> = {};
  const name = form.name.trim();
  if (!name) errors.name = "Name is required";
  else if (name.length > DROP_NAME_MAX) errors.name = `Name must be at most ${DROP_NAME_MAX} characters`;
  if (form.note.trim().length > DROP_NOTE_MAX) errors.note = `Must be at most ${DROP_NOTE_MAX} characters`;

  const startsAt = Date.parse(form.starts_at);
  const endsAt = form.ends_at ? Date.parse(form.ends_at) : null;
  if (Number.isNaN(startsAt)) errors.starts_at = "Choose when the drop opens";
  if (endsAt !== null && Number.isNaN(endsAt)) errors.ends_at = "Enter a date and time, or leave it empty";
  else if (endsAt !== null && endsAt <= startsAt) errors.ends_at = "The end must be after the start";

  const limit = form.max_per_order.trim() ? integerIn(form.max_per_order, 1, PER_ORDER_MAX) : { value: null };
  if ("error" in limit) errors.max_per_order = limit.error;
  if (form.product_ids.length === 0) errors.product_ids = "Choose at least one product";

  return finish(errors, () => ({
    name,
    note: form.note.trim(),
    starts_at: new Date(startsAt).toISOString(),
    ends_at: endsAt === null ? null : new Date(endsAt).toISOString(),
    max_per_order: limit.value ?? null,
    product_ids: form.product_ids,
  }));
}
