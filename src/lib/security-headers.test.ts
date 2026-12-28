/**
 * @file security-headers.test.ts
 * @description Unit tests for the admin's response security headers and CSP.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/security
 */

import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, originOf, securityHeaders } from "./security-headers";

const API = "https://api.example.com/";
const SUPABASE = "https://project.example.co";

function headerMap(options: Parameters<typeof securityHeaders>[0]): Map<string, string> {
  return new Map(securityHeaders(options).map(({ key, value }) => [key, value]));
}

function directive(policy: string, name: string): string | undefined {
  const match = policy.split("; ").find((entry) => entry.startsWith(`${name} `));
  return match?.slice(name.length + 1);
}

describe("originOf", () => {
  it("keeps only the origin of a configured URL", () => {
    expect(originOf("https://api.example.com/v1/")).toBe("https://api.example.com");
    expect(originOf("http://127.0.0.1:8000")).toBe("http://127.0.0.1:8000");
  });

  it("drops unset, invalid and non-HTTP values", () => {
    expect(originOf(undefined)).toBeNull();
    expect(originOf("")).toBeNull();
    expect(originOf("not a url")).toBeNull();
    expect(originOf("javascript:alert(1)")).toBeNull();
  });
});

describe("securityHeaders", () => {
  it("always sends the baseline headers and asks not to be indexed", () => {
    for (const production of [true, false]) {
      const headers = headerMap({ production, apiUrl: API, supabaseUrl: SUPABASE });
      expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
      expect(headers.get("Permissions-Policy")).toContain("camera=()");
      expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
      expect(headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    }
  });

  it("adds the CSP and framing protection only in production", () => {
    const production = headerMap({ production: true, apiUrl: API, supabaseUrl: SUPABASE });
    expect(production.get("X-Frame-Options")).toBe("DENY");
    expect(production.has("Content-Security-Policy")).toBe(true);

    const development = headerMap({ production: false, apiUrl: API, supabaseUrl: SUPABASE });
    expect(development.has("X-Frame-Options")).toBe(false);
    expect(development.has("Content-Security-Policy")).toBe(false);
  });

  it("lets the browser call only this origin, the API and Supabase", () => {
    const policy = headerMap({ production: true, apiUrl: API, supabaseUrl: SUPABASE }).get(
      "Content-Security-Policy",
    )!;
    expect(directive(policy, "connect-src")).toBe(
      "'self' https://api.example.com https://project.example.co",
    );
  });

  it("narrows connect-src when an origin is not configured", () => {
    const policy = headerMap({ production: true }).get("Content-Security-Policy")!;
    expect(directive(policy, "connect-src")).toBe("'self'");
  });
});

describe("contentSecurityPolicy", () => {
  const policy = contentSecurityPolicy([API.slice(0, -1), API.slice(0, -1)]);

  it("lists each origin once", () => {
    expect(directive(policy, "connect-src")).toBe("'self' https://api.example.com");
  });

  it("blocks framing, plugins, base-tag hijacking, foreign form targets and eval", () => {
    expect(directive(policy, "frame-ancestors")).toBe("'none'");
    expect(directive(policy, "object-src")).toBe("'none'");
    expect(directive(policy, "base-uri")).toBe("'self'");
    expect(directive(policy, "form-action")).toBe("'self'");
    expect(policy).not.toContain("unsafe-eval");
  });
});
