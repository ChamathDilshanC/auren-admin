# auren-admin

[![Latest release](https://img.shields.io/github/v/release/ChamathDilshanC/auren-admin?label=release&color=0d0d0d)](https://github.com/ChamathDilshanC/auren-admin/releases/latest)

The AUREN **admin panel**. It controls every look, garment, hotspot, price, currency and
store setting that the lookbook storefront shows, and it runs the shop behind it: orders,
stock and timed drops. Admins sign in with Supabase Auth. Every change goes through the AUREN
API with the admin's access token. The API then refreshes the storefront, so the change shows on
its next page load (or within its time-based refresh if that call is not configured or fails).

Part of the [AUREN platform](https://github.com/ChamathDilshanC/auren), mounted at
`apps/admin`. The parent repository holds the requirements (`docs/PRD.md`),
the architecture (`docs/ARCHITECTURE.md`), the design system (`docs/DESIGN_SYSTEM.md`) and
the API contract (`docs/API_SPEC.md`).

## Capabilities

| Capability | PRD | Status |
|---|---|---|
| Email/password sign-in; signed-out users go to `/login?next=…`; non-admins see "Not authorised" | FR-030 | Implemented · Verified (browser, Vitest) |
| Dashboard: 30 days of sales, orders to pack, sizes running out; looks, products and average price; quick links; looks in storefront order | FR-031 | Implemented · Verified (browser) |
| Looks list: thumbnail, collab, season, product count, publish toggle, move up/down, create dialog, delete confirmation | FR-032 | Implemented · Verified (browser) |
| Look editor: details form, image by upload or URL (natural size measured, subject box detected from the image), subject box redetected on request or drawn on the image with numeric fine-tuning, unsaved-changes bar | FR-033 | Implemented · Verified (browser) |
| Products: hotspot placed by clicking or dragging on the image (or on the whole look inside the product dialog, with the quick-view region outlined), tag side, swatches, sizes, crop zoom with live quick-view and bag previews, ordering, delete confirmation | FR-034 | Implemented · Verified (browser) |
| Size toggles for a look's size range and a product's sizes; a new product's code and sizes suggested from its look and the store | FR-033, FR-034 | Implemented · Verified (browser, Vitest) |
| Currencies: symbol, rate against USD (USD fixed), decimals, sort order, active flag, live "$1,240 shows as" example | FR-035 | Implemented · Verified (browser) |
| Currencies: "Default" badge, the default kept active, and the daily live rate (with its date) under each stored rate while live rates are on | FR-035 | Implemented · Verified (Vitest); browser check pending |
| Settings: store name, free-shipping threshold, flat shipping fee, shipping note | FR-036 | Implemented · Verified (browser) |
| Settings: default currency (active currencies only) and the live-exchange-rates switch | FR-036 | Implemented · Verified (Vitest; default currency also in the browser) |
| Amounts in the store's default currency (LKR), with a picker to show them in another active currency, remembered in this browser | FR-038 | Implemented · Verified (browser, Vitest) |
| Toasts for every save; suiss/ui confirmation dialogs for deletes; inline validation that mirrors the API rules | FR-037 | Implemented · Verified (browser, Vitest) |
| Product category that decides the sizes on offer: letters, EU shoe sizes with UK, US and foot length on hover, or "One size" | FR-034 | Implemented · Verified (browser, Vitest) |
| Orders: sales figures and charts for 7, 30 or 90 days; list with status filter, search and paging; order detail with cost, profit, history, next status and cancel | FR-040 | Implemented · Verified (browser, Vitest) |
| Stock: levels per size, low and sold-out markers, receive and write-off dialogs, first-in first-out queue, movement history, charts | FR-041 | Implemented · Verified (browser, Vitest) |
| Drops: create, edit and delete timed releases with a window, a limit per order and a product list | FR-042 | Implemented · Verified (browser, Vitest) |
| Security headers on every route; `noindex`; CSP limited to this origin, the API and Supabase in production builds | — | Implemented · Verified (Vitest, `pnpm start` + browser) |

## Stack

Next.js 16 (App Router, Cache Components, `proxy.ts`, Turbopack) · React 19 · TypeScript
(`strict`) · Tailwind CSS v4 · [suiss/ui](https://suiss.app/ui) components on Base UI,
vendored in `src/components/ui/`, its chart on [Recharts](https://recharts.org) ·
`@supabase/ssr` and `@supabase/supabase-js` (pinned) ·
`lucide-react` icons · Vitest + jsdom.

## Prerequisites

- Node.js ≥ 22 (`@supabase/supabase-js` requires it; developed on 24) and pnpm 10
  (`corepack enable`).
- A Supabase project, or the local stack from the parent repository (`supabase start` at
  the parent root; API on port 55421).
- The AUREN API (`services/api`) on port 8000, running on the Supabase backend.
- An admin account: a Supabase Auth user with `app_metadata.role = "admin"`. Create or
  promote one with the parent's `scripts/create-admin-user.mjs` (usage in its header).
  Sign-up is disabled, so there is no self-service registration.

## Setup and run

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local   # then fill in the values (see below)
pnpm dev                     # http://localhost:3001
```

Sign in at `/login` with the admin account. The storefront (`apps/storefront`, port 3000)
shows published changes on its next page load if the API's refresh call is configured
(`STOREFRONT_REVALIDATE_*`), and after its time-based refresh otherwise.

## Environment

Every variable is public (`NEXT_PUBLIC_*`) and ends up in the browser bundle. **Never put
the service-role or secret key here.** Only the API holds it.

| Variable | Purpose | Example |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (Auth) | `http://127.0.0.1:55421` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (or legacy anon) key | from `supabase status` |
| `NEXT_PUBLIC_API_URL` | AUREN API base URL; its `CORS_ORIGINS` must include this app's origin | `http://localhost:8000` |
| `NEXT_PUBLIC_STOREFRONT_URL` | Target of the "View storefront" links | `http://localhost:3000` |

`pnpm build` succeeds without these variables. The pages read them only at runtime in the
browser and the proxy. A **production** build, however, writes the origins of
`NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL` into its Content-Security-Policy, so
set both before `pnpm build` (Vercel does this from the project's environment variables).
A build without them allows browser requests to this origin only, and sign-in and every
API call fail.

## Security headers

`next.config.ts` sends the headers built in `src/lib/security-headers.ts` with every route:

| Header | Value | When |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Always |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Always |
| `Permissions-Policy` | camera, microphone, geolocation and topics off | Always |
| `Cross-Origin-Opener-Policy` | `same-origin` | Always |
| `X-Robots-Tag` | `noindex, nofollow` (the admin is private) | Always |
| `X-Frame-Options` | `DENY` | Production builds |
| `Content-Security-Policy` | see below | Production builds |

The policy is `default-src 'self'`, with:

- `connect-src 'self'` plus the API and Supabase origins;
- `img-src 'self' data: blob: https:` (look images on any HTTPS host, `blob:` upload previews);
- `font-src 'self'` (fonts self-hosted by `next/font`);
- `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`.

Scripts and styles allow `'unsafe-inline'` because Partial Prerendering serves static shells
whose inline bootstrap cannot carry a per-request nonce (Next.js CSP guide, "Without
Nonces"). `eval` is never allowed. Development (`pnpm dev`) skips the CSP and
`X-Frame-Options`, so hot reload and same-origin iframe previews keep working.
Strict-Transport-Security comes from the host (Vercel).

## Scripts and quality gates

| Command | What it does |
|---|---|
| `pnpm dev` | Development server on port 3001 |
| `pnpm build` / `pnpm start` | Production build and server (port 3001) |
| `pnpm lint` | ESLint (`eslint-config-next`) |
| `pnpm typecheck` | `next typegen` route types, then `tsc --noEmit` |
| `pnpm test` | Vitest unit and component tests (`src/**/*.test.ts`) |

CI (`.github/workflows/ci.yml`) runs lint, type check, tests and build on every pull
request and on `main`.

## Architecture

```mermaid
flowchart LR
  B["Admin browser"] -->|"signInWithPassword"| SA["Supabase Auth"]
  B -->|"Bearer access token"| API["AUREN API /v1/admin/*"]
  P["proxy.ts (getClaims)"] -->|"refresh session cookies"| SA
  API -->|"service role"| DB[("Supabase Postgres + Storage")]
  SF["Storefront"] -->|"GET /v1/catalog"| API
```

- **Auth.** `src/proxy.ts` refreshes the session cookie on every request and makes the
  *optimistic* routing decision from the verified claims (`getClaims`): signed-out users
  go to `/login`, non-admins to `/not-authorised`. The admin role is read only from
  `app_metadata.role`, never from user-editable metadata. The API enforces the real check
  on every call by verifying the JWT and its role.
- **Data.** Pages are client components that call the API through
  `createAdminApi` (`src/lib/api/client.ts`). The client attaches the access token,
  applies a 20 s timeout, parses the API error envelope into `ApiError`, and redirects on
  401 (to `/login`) and 403 (to `/not-authorised`). Nothing is cached in the admin, so
  every screen shows the current database state.
- **Validation.** `src/lib/validation.ts` mirrors the API's rules (lengths, patterns,
  ranges, money with two decimals, box ordering) for immediate inline errors. A field's
  error clears as soon as it is edited. The API re-validates everything; client checks
  are not a security control.
- **Crops.** `src/lib/crop.ts` is a copy of the storefront's crop math, so the editor
  previews exactly the thumbnails the storefront will cut. Keep the two in step.
  `cropRegion` turns the same numbers into the frame outlined on the whole look.
- **Subject detection.** `src/lib/subject.ts` (pure, tested) finds the model's bounds in an
  image's pixels. `detectImageSubject` in `src/lib/image.ts` decodes an uploaded file
  directly, or loads a URL with CORS, draws it at most 640 px on its long side, and passes
  the pixels on. Nothing is uploaded or stored besides the four box fractions.
- **Sizes.** `src/lib/sizes.ts` (pure, tested) turns a look's stored range ("S-M-L-XL") and a
  product's list into toggles: the standard letter sizes XS–XXL plus any stored label outside
  them, which is kept so editing never drops a size. Pressed sizes are stored smallest first.
  `SizeToggles` renders them with the vendored suiss/ui toggle group.
  A product's choices come from its category through the API's `GET /v1/size-guide`, so the
  sizes are defined once, in the API. Changing the category keeps the sizes both share and
  otherwise starts with a usual set (letters mean nothing for shoes).
- **Charts.** `src/components/admin/charts.tsx` builds every chart on the vendored suiss/ui
  chart. Each card can switch to a table of the same numbers, so no value depends on colour or
  hovering. Days break at midnight in the admin's time zone. While another period loads, the
  previous one stays on screen, dimmed.
- **Orders, stock and drops.** The rules live in the API; `src/lib/orders.ts`, `stock.ts` and
  `drops.ts` (pure, tested) hold wording, levels, totals and form validation. A status change
  sends the status on screen, so if someone else moved the order first the API refuses it and
  the page reloads the order.
- **Product codes.** `src/lib/product-code.ts` (pure, tested) suggests a new product's code.
  A code names a look's collection and is shared by its products ("AK 07"), so a new product
  takes its look's code. A look's first product gets the initials of the two collaboration
  names and the number after the highest one in the store ("AA 12"). The editor reads the
  store's codes from `GET /v1/admin/looks`. The field stays editable.

### Layout

| Path | Responsibility |
|---|---|
| `src/app/login`, `src/app/not-authorised` | Public auth screens |
| `src/app/(admin)/` | Signed-in routes inside the app shell: `/`, `/orders`, `/orders/[id]`, `/stock`, `/stock/[id]`, `/drops`, `/looks`, `/looks/[id]`, `/currencies`, `/settings` |
| `src/proxy.ts`, `src/lib/supabase/` | Session refresh and route protection; browser Supabase client |
| `src/lib/auth/routes.ts` | Pure redirect rules (`redirectFor`, `safeNextPath`, `accessFromClaims`) |
| `src/lib/api/` | API types, client, error handling, `useAdminApi` hook |
| `src/lib/*.ts` | Pure helpers: validation, sizes, orders, stock, drops, geometry, subject detection, ordering, formatting, display currency (`money.ts`), stats, crop math; image checks and decoding; small hooks (`use-resource`, `use-debounced`, `use-now`, `use-stored-value`) |
| `src/lib/security-headers.ts` | Response headers and CSP used by `next.config.ts` |
| `src/components/admin/` | Admin screens and widgets (charts, orders, stock, drops, look canvas, product dialog, hotspot picker, crop preview, tables) |
| `src/components/ui/` | Vendored suiss/ui components (treated as third-party; no file headers) |

## Using the look editor

- **Hotspots mode.** Select a product in the list, then click the image to move its
  hotspot, or drag any dot. A hotspot is saved immediately ("Hotspot saved").
- **Subject box.** The storefront sizes the model by this box and stands its feet on its
  bottom edge, so it must hug the model from the top of the head to the soles. Choosing a
  new image (upload or URL) sets it from the image: a transparent cut-out is read from its
  alpha channel, an opaque photo from its difference to the plain background along the
  edges. **Detect from image** in the Details tab does the same for a look whose image is
  already saved. If the subject cannot be found (a busy background, or a URL whose host does
  not allow CORS reads), draw it in **Subject box** mode: drag across the model, from the
  top of the head to the soles and shoulder to shoulder. Fine-tune the fractions in the
  Details tab, then **Save look**.
  An unsaved-changes bar appears under the image, and the browser asks before a reload or
  tab close would discard unsaved details. In-app links do not ask, so save or reset first.
- **Sizes.** Click a size box to turn it on or off (arrow keys move between boxes, Space or
  Enter toggles). A look's range is shown on the storefront as "Size: S-M-L-XL". A new
  product starts with its look's sizes.
- **Products.** A new product's code is filled in: its look's code, or for a look's first
  product the collaboration initials and the next number in the store. Add or edit a product
  in the dialog. It shows the whole look: click or drag
  on it (or use the arrow keys) to place the hotspot. A dashed blue frame marks the part of
  the look the quick view shows. The quick-view and bag thumbnails are close-ups cut from the
  look around the hotspot, and update live as you change the crop zoom or hotspot. From
  1280 px the dialog has three columns (details · swatches and copy · hotspot), so it needs no scrolling
  on screens 720 px tall or more. The ↑ ↓ buttons set the tag order.
- New looks are created **hidden**. Publish them from the looks list or the Details tab
  once they have products. The **New look** form opens empty every time; if a look cannot be
  created, what you typed stays.

## Running the shop

- **Start tracking stock.** A product can always be ordered until you receive its first
  delivery (**Stock → Receive**). From then on it sells what is on hand, and sizes without units
  show as sold out, so enter every size you have in that first delivery.
- **First in, first out.** Each delivery joins the queue with its unit cost. Orders and
  write-offs take the oldest units first. Give an older delivery its real arrival time, and it
  takes its place in the queue. A size counts as low at 3 units or fewer.
- **Orders.** New → packed → shipped → delivered; a pickup goes from ready to collected.
  Cancelling returns the units to the lots they came from and cannot be undone. Customers are not
  notified: the store sends no email.
- **Profit** covers only lines whose cost is known, that is, units sold while the product's
  stock was tracked. The figure says how much revenue it covers.
- **Drops.** Products in a drop stay visible, but can be ordered only while it is open. A
  product belongs to one drop at a time. Deleting a drop puts its products on sale at once;
  unpublish a product to keep it off sale.

## Accessibility and responsive behaviour

- Every control is reachable by keyboard and has a visible focus ring. Icon-only buttons
  carry labels that name the item ("Move Asker × KODA up", "Delete Asker × KODA").
- Dialogs trap focus and return it to their trigger when they close. Deletes use an alert
  dialog that names the item.
- Invalid fields are marked `aria-invalid`, and their messages are announced (`role="alert"`).
- Muted text uses `#6f6f6f` (instead of the storefront's `#8b8b8b`) for AA contrast on
  the light admin surfaces.
- Order status, low stock and sold-out sizes always carry an icon and a word, never colour alone.
- The sidebar becomes a top bar below 768 px, with a nav row that scrolls sideways and brings
  the current page into view. Below 640 px the nav drops its icons, and the
  looks table drops the order number and edit button (the look name opens the editor) so
  rows fit. The currencies grid scrolls sideways inside its card on phones.
- Reduced motion collapses dialog and toast animations.

## Browser verification

Verified on 2026-12-25 in Chrome against the local Supabase stack and the API on its
Supabase backend. Every test change was reverted afterwards.

- Wrong password: inline "Invalid login credentials". Correct sign-in: redirect to `?next`.
  Sign out: back to `/login`.
- A non-admin account: redirected to `/not-authorised` (also when opening `/looks`
  directly). The API answered 403 to its token.
- Hotspot click and drag saved and persisted in `GET /v1/catalog`. The product dialog
  blocked an out-of-range hotspot, then saved the restored values.
- Subject box drawn and reset. A duplicate slug showed the API's 409 inline on the slug
  field.
- Publish toggle: the hidden look left the public catalog, and the storefront dropped it
  after its 30 s revalidation. Reorder persisted.

Verified on 2026-12-28 in Chrome against the local Supabase stack, with a 1060 × 1484
transparent cut-out whose model runs from the top edge to the bottom edge:

- Uploading it in **New look** set the subject box to 0.3107 / 0.0031 → 0.7440 / 0.9938,
  which matches the image's opaque pixels. **Detect from image** restored the same box after
  it was reset to the old default (0.2 / 0.04 → 0.8 / 0.96), reading the stored image over
  CORS. Production Supabase Storage sends `Access-Control-Allow-Origin: *`.
- Product dialog, measured in same-origin iframes: no vertical scrolling at 1920 × 937,
  1536 × 730, 1440 × 789 and 1280 × 720; 56 px at 1366 × 657; no horizontal overflow at any
  size down to 390 px. A click on the look and Shift + → moved the hotspot, and the product
  saved with it.
- Size toggles (later the same day): pressed sizes fill with ink and hover keeps them
  readable. Turning XL off and XS on showed "Size: XS-S-M-L"; arrow keys and Space toggled
  XXL. With every size off, **Create look** showed "Choose at least one size" and marked each
  box. A new product on Asker × KODA was given "AK 07" and the look's S–XL; on a new
  "Test Code × AUREN" look (S–XXL) it was given "TA 12" and S–XXL. The product dialog still
  needed no scrolling at 1920 × 937, 1536 × 730, 1440 × 789 and 1280 × 720 (56 px at
  1366 × 657), with no horizontal overflow at 390 and 900 px. The test look was deleted.
- Created a look (fields validated, slug derived), added and deleted a product, deleted
  the look. Image upload stored a PNG in Storage and measured it (400 × 500).
- Currencies (invalid rate blocked, live example, save) and settings (required name,
  save) round-tripped through the API.
- Layout at 390, 900, 1100 and ~2300 px wide (narrow widths in a same-origin iframe): no
  page-level horizontal overflow.

The **New look** form reset was verified on 2026-12-29 in Chrome with `pnpm dev`, against the
local Supabase stack: a look was created with an uploaded image and a hand-written slug, then
**Looks → New look** opened an empty form that suggested the slug again. The test look was deleted.

Orders, stock, drops and categories were verified on 2026-12-28 in Chrome against the local
Supabase stack, with sample data that was removed afterwards:

- Receiving 5 units of size 42 raised the level, the value and the queue, and the older lot was
  marked "Sells next". The empty form named what was missing. A write-off needed its reason.
- An order was packed with a note and then cancelled. Its unit went back to its lot, and the
  revenue and order figures dropped by that order. Search by email found the customer's orders.
- Footwear offered EU 36–47. Switching to Accessories chose "One size", which the letters turned
  off and back on; switching to Tops chose S–XL.
- Chart tooltips and table views showed the same numbers. No page scrolled sideways at 390 and
  820 px.

On 2026-12-28 a production build (`pnpm build && pnpm start`) was checked with the security
headers on:

- all seven headers were present on `/login`;
- the login page rendered with no CSP violation;
- from the page, a request to the configured API origin was allowed;
- a request to the Supabase origin was not blocked by the CSP (it then failed only because
  the local stack was off);
- a request to an unlisted origin was blocked with a `connect-src` violation.

Signed-in screens were not re-run in that build, because the local Supabase stack was off.

The **display currency** was verified on 2026-12-29 in Chrome with `pnpm dev`, against the local
Supabase stack: the dashboard, orders, an order, a look's products and settings opened in LKR;
switching to EUR and USD changed the figures, charts and tables at once; the choice survived a
reload; and saving another default currency in Settings moved the picker with it. There was no
horizontal overflow at 360, 390 and 820 px.

The live-rates switch is covered by unit tests (validation, the published-rates client call and
formatting). It has not been checked in a browser with a live feed (**Open Question** until that
run).

### Currency of the amounts shown

- Prices, costs and totals are stored and entered in USD. The admin **shows** them in the store's
  default currency (LKR). **Show amounts in** (sidebar; top bar on phones) picks another active
  currency and remembers it in this browser. Picking the default again follows the store's
  setting. Fields that take USD say what the amount comes to.
- The rate is the one the storefront uses now (live, or the stored one), and is shown under the
  picker. An order keeps its own rate: in the currency the shopper paid in, it shows exactly what
  they saw. Sales figures use today's rate, so they can differ slightly from the sum of the orders.
- If the currencies cannot be loaded, amounts are shown in USD.

### Currencies and live rates

- **Settings → Default currency** picks what a first-time storefront visitor sees. Only
  active currencies can be chosen, mirroring the API (`422` otherwise).
- **Settings → Live exchange rates** makes the API convert the public catalog with the daily
  market rate (free, keyless feed, cached for an hour) wherever the feed has one. The rates
  on the Currencies page stay the fallback.
- **Currencies** marks the default with a badge and keeps it active (the API refuses to
  deactivate it with `422`). With live rates on, each row shows the rate the storefront uses
  now, read from the public `GET /v1/catalog`, and the example column uses the stored rate.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Every page redirects to `/login` | `NEXT_PUBLIC_SUPABASE_URL` / `…PUBLISHABLE_KEY` missing or wrong; restart `pnpm dev` after editing `.env.local` |
| Signed in but sent to "Not authorised" | The user lacks `app_metadata.role = "admin"`; run `scripts/create-admin-user.mjs`, then sign in again (the role is read from a fresh token) |
| "Could not reach the API" toasts | The API is down, `NEXT_PUBLIC_API_URL` is wrong, or the API's `CORS_ORIGINS` lacks `http://localhost:3001` |
| An upload is rejected | Only PNG, WebP and JPEG up to 10 MB are accepted; the admin checks first, and the API answers 415 or 413 |
| Storefront still shows old data | Reload once more: the time-based refresh serves the old copy while it fetches the new one. For changes on the next load, set the API's `STOREFRONT_REVALIDATE_*` and the storefront's `REVALIDATE_SECRET` (parent `docs/DEPLOYMENT.md`) |
| Orders, Stock or Drops cannot load, or a look says it cannot load the size guide | The API is older than this admin, or the database lacks the 20261228 migrations. Apply the migrations, then deploy the API, then the admin |
| A product sells out although there is stock | Its first delivery left sizes empty. Receive the missing sizes |
| "Live …" rates do not appear on the Currencies page | Live rates are off in Settings, the API could not reach the rate feed (it then serves the stored rates), or the currency is inactive or missing from the feed |
| Saving the default currency or the live-rates switch fails after an upgrade (other settings save) | The database lacks the `default_currency` / `live_exchange_rates` columns. Apply the parent migration first. The form sends only changed fields, so other settings keep saving |
| Production build: sign-in or API calls fail with `connect-src` CSP errors in the console | The API or Supabase URL was missing or different at build time. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SUPABASE_URL`, then rebuild/redeploy |

## Contributing

Follow the parent policy ([`AGENTS.md`](AGENTS.md) here and in the parent repository):
a branch per task, all four gates green, docs in the same PR, a merge commit with the
branch preserved, then a submodule pointer bump in the parent.
