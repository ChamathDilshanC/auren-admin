/**
 * @file client.test.ts
 * @description Tests the admin API client: authentication header, request shapes, the error
 * envelope, auth-error hooks, network failures, error descriptions, the published rates and the
 * order, stock and drop calls.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/api
 */

import { describe, expect, it, vi } from "vitest";

import { ApiError, createAdminApi, describeError } from "./client";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function setup(response: Response | Error, token: string | null = "token-123") {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const onAuthError = vi.fn();
  const api = createAdminApi({
    baseUrl: () => "http://api.test",
    getToken: async () => token,
    onAuthError,
    fetch: fetchMock,
  });
  const call = () => {
    const [url, init] = fetchMock.mock.calls[0];
    return { url: String(url), init: init as RequestInit, headers: (init as RequestInit).headers as Record<string, string> };
  };
  return { api, fetchMock, onAuthError, call };
}

describe("createAdminApi", () => {
  it("sends the access token as a Bearer token", async () => {
    const { api, call } = setup(json(200, []));
    await expect(api.listLooks()).resolves.toEqual([]);
    expect(call().url).toBe("http://api.test/v1/admin/looks");
    expect(call().headers.authorization).toBe("Bearer token-123");
    expect(call().init.method).toBe("GET");
  });

  it("sends JSON bodies for writes and encodes path segments", async () => {
    const { api, call } = setup(json(200, { id: "a/b" }));
    await api.updateProduct("a/b", { hotspot_x: 0.25 });
    expect(call().url).toBe("http://api.test/v1/admin/products/a%2Fb");
    expect(call().init.method).toBe("PATCH");
    expect(call().headers["content-type"]).toBe("application/json");
    expect(call().init.body).toBe(JSON.stringify({ hotspot_x: 0.25 }));
  });

  it("posts the reorder ids in the documented body", async () => {
    const { api, call } = setup(json(200, []));
    await api.reorderLooks(["l2", "l1"]);
    expect(call().init.body).toBe(JSON.stringify({ ids: ["l2", "l1"] }));
  });

  it("uploads files as multipart form data in the `file` field", async () => {
    const { api, call } = setup(json(201, { url: "http://cdn/x.png", path: "x.png", content_type: "image/png", size: 3 }));
    const file = new File([new Uint8Array([1, 2, 3])], "look.png", { type: "image/png" });
    await api.uploadImage(file);
    const body = call().init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get("file") as File).name).toBe("look.png");
    expect(call().headers["content-type"]).toBeUndefined();
  });

  it("reads the published rates from the public catalog", async () => {
    const lkr = { code: "LKR", symbol: "Rs", rate: 332.95, decimals: 2, sort_order: 0, is_active: true };
    const usd = { code: "USD", symbol: "$", rate: 1, decimals: 2, sort_order: 1, is_active: true };
    const { api, call } = setup(
      json(200, { looks: [], currencies: [lkr, usd], exchange_rates: { source: "live", as_of: "2026-12-27" } }),
    );
    await expect(api.publishedRates()).resolves.toEqual({
      exchange_rates: { source: "live", as_of: "2026-12-27" },
      rates: { LKR: 332.95, USD: 1 },
    });
    expect(call().url).toBe("http://api.test/v1/catalog");
  });

  it("treats a catalog without exchange_rates as stored rates", async () => {
    const { api } = setup(json(200, { looks: [], currencies: [] }));
    await expect(api.publishedRates()).resolves.toEqual({ exchange_rates: { source: "stored", as_of: null }, rates: {} });
  });

  it("sends only the order filters that are set", async () => {
    const { api, call } = setup(json(200, { items: [], total: 0 }));
    await api.listOrders({ search: "a&b@x.lk", limit: 20, offset: 40 });
    expect(call().url).toBe("http://api.test/v1/admin/orders?limit=20&offset=40&search=a%26b%40x.lk");
  });

  it("asks for days in the admin's time zone", async () => {
    const offset = vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-330);
    const { api, call } = setup(json(200, []));
    await api.stockActivity(30);
    expect(call().url).toBe("http://api.test/v1/admin/stock/activity?days=30&utc_offset_minutes=330");
    offset.mockRestore();
  });

  it("receives stock and replaces drops at their own paths", async () => {
    const receipt = { lines: [{ size: "42", quantity: 3 }], unit_cost_usd: 90, note: "" };
    const stock = setup(json(201, {}));
    await stock.api.receiveStock("p1", receipt);
    expect(stock.call().url).toBe("http://api.test/v1/admin/stock/p1/receipts");
    expect(stock.call().init.body).toBe(JSON.stringify(receipt));
    const drops = setup(json(200, {}));
    await drops.api.replaceDrop("d1", {} as never);
    expect(drops.call()).toMatchObject({ url: "http://api.test/v1/admin/drops/d1", init: { method: "PUT" } });
  });

  it("returns undefined for 204 responses", async () => {
    const { api } = setup(new Response(null, { status: 204 }));
    await expect(api.deleteLook("l1")).resolves.toBeUndefined();
  });

  it("turns the error envelope into an ApiError", async () => {
    const { api } = setup(json(409, { error: { code: "conflict", message: "Slug already in use" } }));
    const error = await api.createLook({} as never).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "conflict", message: "Slug already in use" });
  });

  it("falls back to a generic error for non-JSON failures", async () => {
    const { api } = setup(new Response("<html>bad gateway</html>", { status: 502 }));
    await expect(api.getSettings()).rejects.toMatchObject({ status: 502, code: "http_error" });
  });

  it.each([401, 403] as const)("reports %i to the auth-error hook", async (status) => {
    const { api, onAuthError } = setup(json(status, { error: { code: "forbidden", message: "Admin role required" } }));
    await expect(api.me()).rejects.toMatchObject({ status });
    expect(onAuthError).toHaveBeenCalledWith(status);
  });

  it("does not call the API without a session", async () => {
    const { api, fetchMock, onAuthError } = setup(json(200, {}), null);
    await expect(api.me()).rejects.toMatchObject({ status: 401, code: "unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onAuthError).toHaveBeenCalledWith(401);
  });

  it("reports an unreachable API", async () => {
    const { api } = setup(new TypeError("Failed to fetch"));
    await expect(api.listCurrencies()).rejects.toMatchObject({ status: 0, code: "network_error" });
  });
});

describe("describeError", () => {
  it("names the first invalid field of a validation error", () => {
    const error = new ApiError(422, "validation_error", "Request validation failed", [
      { loc: ["body", "price_usd"], msg: "Input should be greater than or equal to 0", type: "greater_than_equal" },
    ]);
    expect(describeError(error)).toBe("price_usd: Input should be greater than or equal to 0");
  });

  it("uses the API message, then any error message, then a generic text", () => {
    expect(describeError(new ApiError(404, "not_found", "Look not found"))).toBe("Look not found");
    expect(describeError(new Error("boom"))).toBe("boom");
    expect(describeError("weird")).toBe("Something went wrong.");
  });
});
