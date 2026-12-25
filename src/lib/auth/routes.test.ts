/**
 * @file routes.test.ts
 * @description Tests the proxy's routing rules: role detection, open-redirect protection and
 * the redirect matrix for signed-out, non-admin and admin visitors.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/auth
 */

import { describe, expect, it } from "vitest";

import { accessFromClaims, redirectFor, safeNextPath } from "./routes";

const signedOut = { signedIn: false, isAdmin: false };
const member = { signedIn: true, isAdmin: false };
const admin = { signedIn: true, isAdmin: true };

describe("accessFromClaims", () => {
  it("treats missing claims as signed out", () => {
    expect(accessFromClaims(null)).toEqual(signedOut);
    expect(accessFromClaims(undefined)).toEqual(signedOut);
  });

  it("grants admin only through app_metadata.role", () => {
    expect(accessFromClaims({ sub: "u1", app_metadata: { role: "admin" } })).toEqual(admin);
    expect(accessFromClaims({ sub: "u1", app_metadata: { role: "editor" } })).toEqual(member);
    expect(accessFromClaims({ sub: "u1" })).toEqual(member);
  });

  it("ignores user_metadata, which users can edit themselves", () => {
    expect(accessFromClaims({ sub: "u1", user_metadata: { role: "admin" }, role: "admin" })).toEqual(member);
  });
});

describe("safeNextPath", () => {
  it("keeps same-origin paths", () => {
    expect(safeNextPath("/looks/abc?tab=details")).toBe("/looks/abc?tab=details");
  });

  it.each([null, "", "looks", "https://evil.example", "//evil.example/x", "/\\evil.example", "/login", "/login?next=/"])(
    "falls back to the dashboard for %j",
    (value) => {
      expect(safeNextPath(value)).toBe("/");
    },
  );
});

describe("redirectFor", () => {
  it("sends signed-out visitors to sign in, remembering where they were going", () => {
    expect(redirectFor("/", "", signedOut)).toBe("/login");
    expect(redirectFor("/looks/abc", "?x=1", signedOut)).toBe(`/login?next=${encodeURIComponent("/looks/abc?x=1")}`);
    expect(redirectFor("/not-authorised", "", signedOut)).toBe(`/login?next=${encodeURIComponent("/not-authorised")}`);
  });

  it("lets signed-out visitors see the sign-in page", () => {
    expect(redirectFor("/login", "", signedOut)).toBeNull();
  });

  it("keeps non-admin accounts on the not-authorised page", () => {
    expect(redirectFor("/", "", member)).toBe("/not-authorised");
    expect(redirectFor("/settings", "", member)).toBe("/not-authorised");
    expect(redirectFor("/login", "", member)).toBe("/not-authorised");
    expect(redirectFor("/not-authorised", "", member)).toBeNull();
  });

  it("lets admins through and away from the auth pages", () => {
    expect(redirectFor("/looks", "", admin)).toBeNull();
    expect(redirectFor("/login", "", admin)).toBe("/");
    expect(redirectFor("/not-authorised", "", admin)).toBe("/");
  });
});
