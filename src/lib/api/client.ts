/**
 * @file client.ts
 * @description Typed client for the AUREN admin API. Every request carries the signed-in
 * user's Supabase access token as a Bearer token, has a bounded timeout, and turns the API's
 * error envelope (`{"error": {"code", "message", "details"}}`) into an {@link ApiError}.
 * It also reads the rates of the public catalog, so the currencies screen can show what the
 * storefront uses.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/api
 */

import type {
  AdminMe,
  Currency,
  CurrencyPatch,
  Drop,
  DropInput,
  Look,
  LookInput,
  LookPatch,
  OrderDetail,
  OrderPage,
  OrderQuery,
  OrderStatusChange,
  Product,
  ProductInput,
  ProductPatch,
  ProductStockDetail,
  PublishedRates,
  SalesStats,
  SizeGuide,
  StockActivityDay,
  StockOverview,
  StockReceipt,
  StockWriteOff,
  StoreSettings,
  StoreSettingsPatch,
  UploadResult,
  ValidationDetail,
} from "./types";

/** Upper bound for one API call; uploads of large images stay well within it locally. */
export const REQUEST_TIMEOUT_MS = 20_000;

/** A failed API call. `status` is 0 when the API could not be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Options for {@link createAdminApi}. */
export interface AdminApiOptions {
  /** API base URL; resolved per request so configuration errors surface at call time. */
  baseUrl: () => string;
  /** Returns the current access token, or null when signed out. */
  getToken: () => Promise<string | null>;
  /** Called for 401 (session missing/expired) and 403 (not an admin) before the error is thrown. */
  onAuthError?: (status: 401 | 403) => void;
  /** Injected for tests. */
  fetch?: typeof fetch;
}

/** The admin API surface used by the panel. */
export interface AdminApi {
  me(): Promise<AdminMe>;
  listLooks(): Promise<Look[]>;
  getLook(id: string): Promise<Look>;
  createLook(body: LookInput): Promise<Look>;
  updateLook(id: string, patch: LookPatch): Promise<Look>;
  deleteLook(id: string): Promise<void>;
  reorderLooks(ids: string[]): Promise<Look[]>;
  createProduct(lookId: string, body: ProductInput): Promise<Product>;
  updateProduct(id: string, patch: ProductPatch): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  listCurrencies(): Promise<Currency[]>;
  updateCurrency(code: string, patch: CurrencyPatch): Promise<Currency>;
  /** Rates the storefront uses now (live or stored), from the public `GET /v1/catalog`. */
  publishedRates(): Promise<PublishedRates>;
  getSettings(): Promise<StoreSettings>;
  updateSettings(patch: StoreSettingsPatch): Promise<StoreSettings>;
  uploadImage(file: File): Promise<UploadResult>;
  /** Sizes per category and the footwear chart. */
  sizeGuide(): Promise<SizeGuide>;
  listOrders(query: OrderQuery): Promise<OrderPage>;
  getOrder(id: string): Promise<OrderDetail>;
  changeOrderStatus(id: string, body: OrderStatusChange): Promise<OrderDetail>;
  /** Sales of the last `days` calendar days in the browser's time zone. */
  salesStats(days: number): Promise<SalesStats>;
  stock(): Promise<StockOverview>;
  /** Units in and out of the last `days` calendar days in the browser's time zone. */
  stockActivity(days: number): Promise<StockActivityDay[]>;
  productStock(productId: string): Promise<ProductStockDetail>;
  receiveStock(productId: string, body: StockReceipt): Promise<ProductStockDetail>;
  writeOffStock(productId: string, body: StockWriteOff): Promise<ProductStockDetail>;
  listDrops(): Promise<Drop[]>;
  createDrop(body: DropInput): Promise<Drop>;
  replaceDrop(id: string, body: DropInput): Promise<Drop>;
  deleteDrop(id: string): Promise<void>;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  json?: unknown;
  form?: FormData;
}

/** Query for the per-day endpoints, so days break at the admin's midnight, not at UTC's. */
function dayQuery(days: number): string {
  // getTimezoneOffset() counts minutes behind UTC; the API expects minutes ahead.
  const offset = -new Date().getTimezoneOffset();
  return new URLSearchParams({ days: String(days), utc_offset_minutes: String(offset) }).toString();
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    const error = (body as { error?: { code?: unknown; message?: unknown; details?: unknown } }).error;
    if (error && typeof error.code === "string" && typeof error.message === "string") {
      return new ApiError(response.status, error.code, error.message, error.details);
    }
  } catch {
    // A non-JSON body (proxy page, empty response) falls through to the generic error.
  }
  return new ApiError(response.status, "http_error", `The API responded with HTTP ${response.status}`);
}

/**
 * Creates the admin API client.
 * @param options - Base URL, token source, auth-error hook and optional fetch.
 * @returns The API surface.
 * @example
 * const api = createAdminApi({ baseUrl: () => "http://localhost:8000", getToken });
 * const looks = await api.listLooks();
 */
export function createAdminApi(options: AdminApiOptions): AdminApi {
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));

  async function request<T>(path: string, { method = "GET", json, form }: RequestOptions = {}): Promise<T> {
    const token = await options.getToken();
    if (!token) {
      options.onAuthError?.(401);
      throw new ApiError(401, "unauthorized", "Your session has ended. Sign in again.");
    }
    const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${token}` };
    let body: BodyInit | undefined;
    if (json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(json);
    } else if (form) {
      body = form; // the browser sets the multipart boundary
    }

    let response: Response;
    try {
      response = await doFetch(new URL(path, options.baseUrl()), {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === "TimeoutError";
      throw new ApiError(
        0,
        timedOut ? "timeout" : "network_error",
        timedOut ? "The API did not respond in time." : "Could not reach the API. Is it running?",
      );
    }

    if (response.status === 401 || response.status === 403) {
      const error = await parseError(response);
      options.onAuthError?.(response.status);
      throw error;
    }
    if (!response.ok) throw await parseError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  const id = (value: string) => encodeURIComponent(value);

  return {
    me: () => request("/v1/admin/me"),
    listLooks: () => request("/v1/admin/looks"),
    getLook: (lookId) => request(`/v1/admin/looks/${id(lookId)}`),
    createLook: (body) => request("/v1/admin/looks", { method: "POST", json: body }),
    updateLook: (lookId, patch) => request(`/v1/admin/looks/${id(lookId)}`, { method: "PATCH", json: patch }),
    deleteLook: (lookId) => request(`/v1/admin/looks/${id(lookId)}`, { method: "DELETE" }),
    reorderLooks: (ids) => request("/v1/admin/looks/reorder", { method: "POST", json: { ids } }),
    createProduct: (lookId, body) =>
      request(`/v1/admin/looks/${id(lookId)}/products`, { method: "POST", json: body }),
    updateProduct: (productId, patch) =>
      request(`/v1/admin/products/${id(productId)}`, { method: "PATCH", json: patch }),
    deleteProduct: (productId) => request(`/v1/admin/products/${id(productId)}`, { method: "DELETE" }),
    listCurrencies: () => request("/v1/admin/currencies"),
    updateCurrency: (code, patch) =>
      request(`/v1/admin/currencies/${id(code)}`, { method: "PUT", json: patch }),
    publishedRates: async () => {
      const catalog = await request<{ currencies: Currency[]; exchange_rates?: PublishedRates["exchange_rates"] }>(
        "/v1/catalog",
      );
      return {
        exchange_rates: catalog.exchange_rates ?? { source: "stored", as_of: null },
        rates: Object.fromEntries(catalog.currencies.map((currency) => [currency.code, currency.rate])),
      };
    },
    getSettings: () => request("/v1/admin/settings"),
    updateSettings: (patch) => request("/v1/admin/settings", { method: "PATCH", json: patch }),
    uploadImage: (file) => {
      const form = new FormData();
      form.append("file", file);
      return request("/v1/admin/uploads", { method: "POST", form });
    },
    sizeGuide: () => request("/v1/size-guide"),
    listOrders: ({ status, search, limit, offset }) => {
      const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (status) query.set("status", status);
      if (search) query.set("search", search);
      return request(`/v1/admin/orders?${query}`);
    },
    getOrder: (orderId) => request(`/v1/admin/orders/${id(orderId)}`),
    changeOrderStatus: (orderId, body) =>
      request(`/v1/admin/orders/${id(orderId)}/status`, { method: "POST", json: body }),
    salesStats: (days) => request(`/v1/admin/orders/stats?${dayQuery(days)}`),
    stock: () => request("/v1/admin/stock"),
    stockActivity: (days) => request(`/v1/admin/stock/activity?${dayQuery(days)}`),
    productStock: (productId) => request(`/v1/admin/stock/${id(productId)}`),
    receiveStock: (productId, body) =>
      request(`/v1/admin/stock/${id(productId)}/receipts`, { method: "POST", json: body }),
    writeOffStock: (productId, body) =>
      request(`/v1/admin/stock/${id(productId)}/write-offs`, { method: "POST", json: body }),
    listDrops: () => request("/v1/admin/drops"),
    createDrop: (body) => request("/v1/admin/drops", { method: "POST", json: body }),
    replaceDrop: (dropId, body) => request(`/v1/admin/drops/${id(dropId)}`, { method: "PUT", json: body }),
    deleteDrop: (dropId) => request(`/v1/admin/drops/${id(dropId)}`, { method: "DELETE" }),
  };
}

/**
 * Turns any thrown value into a message for a toast. Validation errors name the first field.
 * @param error - The caught value.
 * @returns Human-readable text.
 */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "validation_error" && Array.isArray(error.details) && error.details.length > 0) {
      const first = error.details[0] as ValidationDetail;
      const field = first.loc?.filter((part) => part !== "body").join(".");
      return field ? `${field}: ${first.msg}` : first.msg;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
