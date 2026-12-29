/**
 * @file create-look-dialog.test.ts
 * @description Tests that the "New look" dialog opens empty every time: after a look was
 * created (its page stays mounted while hidden) and after a cancelled draft, while a failed
 * create keeps what was typed.
 * @author ChamathDilshanC
 * @created 2026-12-29
 * @lastModified 2026-12-29
 * @module admin/looks
 */

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateLookDialog } from "./create-look-dialog";

const { createLook, push } = vi.hoisted(() => ({ createLook: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/use-admin-api", () => ({ useAdminApi: () => ({ createLook }) }));
vi.mock("@/lib/notify", () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }));
// The real field uploads and measures a file; the dialog only needs the values it reports.
vi.mock("@/components/admin/image-field", () => ({
  ImageField: ({ value, onChange }: { value: string; onChange: (url: string, size: object) => void }) =>
    createElement("button", {
      type: "button",
      "data-testid": "image",
      "data-url": value,
      onClick: () => onChange("https://cdn.example.com/first.png", { width: 1024, height: 1536 }),
    }),
}));

let root: Root;

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll("button")].find((item) => item.textContent?.trim() === name);
  if (!found) throw new Error(`Missing button: ${name}`);
  return found;
}

async function click(target: HTMLElement) {
  await act(async () => target.click());
}

async function type(id: string, value: string) {
  const input = element<HTMLInputElement>(`#${id}`);
  await act(async () => {
    // The native setter, so React sees the change on a controlled input.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function openAndFill() {
  await click(button("New look"));
  await type("new-collab-primary", "Calder");
  await type("new-collab-partner", "VANE");
  await type("new-season", "SS27");
  await type("new-slug", "my-own-slug");
  await click(element("[data-testid=image]"));
}

function formValues() {
  const read = (id: string) => element<HTMLInputElement>(`#${id}`).value;
  return {
    primary: read("new-collab-primary"),
    partner: read("new-collab-partner"),
    season: read("new-season"),
    slug: read("new-slug"),
    image: element("[data-testid=image]").dataset.url,
  };
}

const EMPTY = { primary: "", partner: "", season: "", slug: "", image: "" };

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  document.getAnimations = () => []; // jsdom has none; the dialog overlay asks for them
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root.render(createElement(CreateLookDialog)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("CreateLookDialog", () => {
  it("opens empty after a look was created", async () => {
    createLook.mockResolvedValueOnce({ id: "look-1" });
    await openAndFill();
    await click(button("Create look"));
    expect(createLook).toHaveBeenCalledWith(expect.objectContaining({ slug: "my-own-slug" }));
    expect(push).toHaveBeenCalledWith("/looks/look-1");

    await click(button("New look"));
    expect(formValues()).toEqual(EMPTY);
    // The slug is suggested again: the hand-written one belonged to the previous look.
    await type("new-collab-primary", "Mirea");
    await type("new-collab-partner", "ONDA");
    await type("new-season", "SS27");
    expect(formValues().slug).toBe("mirea-onda-ss27");
  });

  it("opens empty after a cancelled draft", async () => {
    await openAndFill();
    await click(button("Cancel"));
    await click(button("New look"));
    expect(formValues()).toEqual(EMPTY);
  });

  it("keeps the form when the look could not be created", async () => {
    createLook.mockRejectedValueOnce(new Error("Slug already used"));
    await openAndFill();
    await click(button("Create look"));
    expect(push).not.toHaveBeenCalled();
    expect(formValues()).toEqual({
      primary: "Calder",
      partner: "VANE",
      season: "SS27",
      slug: "my-own-slug",
      image: "https://cdn.example.com/first.png",
    });
  });
});
