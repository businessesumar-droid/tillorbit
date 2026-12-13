# PostEx integration — SPEC (Level 8, task 8.5)

Researched December 2026. PostEx does not publish an open API reference page —
merchants get a PDF ("PostEx Merchant/COD API Integration Guide", ~v4.1.9.1)
after signing up. This spec is reconstructed from two independent open-source
clients that both implement the same endpoints/fields, quoting the same guide
(`faizan45640/PostEx-MCP-Server`, `softechies/pk-courier-sdk`) — high
confidence where they agree, explicitly flagged where something could not be
independently confirmed.

**Known gap, needs Umar:** TillOrbit has no PostEx merchant account or API
token yet, and there is no evidence PostEx offers a sandbox environment —
both open-source clients only target production. Real booking cannot be
tested until a real Bounzar PostEx merchant account + token exists. See
"What's needed from Umar" at the end.

## 1. Auth, base URL

- Header `token: <merchantToken>` on every call (a static string, not
  `Authorization: Bearer`).
- Base URL: `https://api.postex.pk/services/integration/api/` for every
  endpoint except shipper-advice, which uses the singular
  `https://api.postex.pk/service/integration/api/` (an inconsistency in
  PostEx's own API, confirmed by both independent clients — not a typo here).
- No sandbox base URL found. Assume production-only until confirmed
  otherwise with PostEx support.

## 2. Every response is wrapped the same way

```json
{ "statusCode": "200", "statusMessage": "SUCCESSFULLY OPERATED", "dist": { } }
```

`statusCode` is a **string**, and must be checked explicitly — PostEx can
return HTTP 200 with a business-logic failure inside `dist`/`statusMessage`.
Never treat `fetch()` not throwing as success.

## 3. Book a shipment (SPEC §8.2: triggered when an order moves to Ready for pickup)

`POST order/v3/create-order`

| Field | Notes |
|---|---|
| `cityName` | PostEx uses city **names**, not IDs — must match their operational-city list (`order/v2/get-operational-city`). |
| `customerName`, `customerPhone` (`03xxxxxxxxx`), `deliveryAddress` | From `online_orders`. |
| `invoicePayment` | COD amount (0 if prepaid). |
| `items` | Piece count — sum of `online_order_lines.qty`. |
| `orderRefNumber` | Our own reference — use the TillOrbit order id, so a retried booking call is detectable/idempotent on PostEx's side. |
| `orderType` | `"Normal"` for a fresh shipment. |
| `invoiceDivision` | 1 unless splitting into multiple parcels. |

Success: `statusCode === "200"` **and** `dist.trackingNumber` present (the
AWB number) — both checked, since the open-source clients treat a missing
`trackingNumber` as a failure even with `statusCode === "200"`.

## 4. Track a shipment

- One order: `GET order/v1/track-order/{trackingNumber}`.
- Bulk: `POST order/v1/track-bulk-order` with `{ "trackingNumber": [...] }`
  in the body — both source clients flag that PostEx's own docs say GET
  here despite the endpoint needing a body; treat as a known PostEx quirk,
  not a mistake in TillOrbit's client.
- Response includes `transactionStatus`/`orderStatus` and a
  `transactionStatusHistory` array.
- **No webhook/push mechanism was found for PostEx** in either source —
  assume poll-only. TillOrbit must run its own scheduled polling job (same
  pattern as the Shopify push_stock retry runner: a secure `/api/postex/*`
  endpoint, pg_cron + pg_net), not wait for PostEx to call us.
- Observed status text values (not a confirmed exhaustive enum — the real
  enum lives behind `GET order/v1/get-order-status`, needs a real token to
  read): `Unbooked`, `Booked`, `Picked By PostEx`, `PostEx WareHouse`,
  `En-Route to PostEx warehouse`, `Out For Delivery`, `Attempted`,
  `Delivered`, `Out For Return`, `Returned`, `Cancelled`, `Expired`,
  `Delivery Under Review`.

Mapping to TillOrbit's online_order_status (SPEC §8.1), best-effort pending
real-account confirmation:

| PostEx status | TillOrbit status |
|---|---|
| `Picked By PostEx`, `PostEx WareHouse`, `En-Route to PostEx warehouse`, `Out For Delivery` | `with_courier` |
| `Delivered` | `delivered` |
| `Out For Return`, `Returned` | `returned` |
| `Attempted`, `Delivery Under Review` | stay `with_courier`, surface in notes |
| `Cancelled`, `Expired` | do not auto-cancel our order — flag for a human (SPEC §8.2 never moves status backwards automatically) |

## 5. Cancel a booking

`PUT order/v1/cancel-order`, body `{ "trackingNumber": "<awb>" }`. May return
a bare HTTP status with no JSON body on success — check status code, not a
parsed body.

## 6. Other endpoints likely needed later

- `GET order/v2/get-operational-city` — validate/pick a city before booking.
- `GET order/v1/get-merchant-address` / `POST order/v2/create-merchant-address`
  — the pickup address PostEx collects from (needed once, during setup).
- `PUT service/integration/api/order/v2/save-shipper-advice` — retry/return
  instruction after a failed delivery attempt (`statusId`: 1 = Return
  Requested, 2 = Retry Attempt).
- `GET order/v1/payment-status/{trackingNumber}` — COD settlement status.

## 7. Rate limits

Not documented anywhere found. Build defensively: retry with backoff on
5xx/429 (same backoff pattern as the Shopify push_stock runner), and use
`orderRefNumber` as an idempotency key so a retried booking call can't create
two AWBs for one order.

## What's needed from Umar before this can go live

1. Sign up for a PostEx merchant account at postex.pk (business + bank
   details; PostEx verifies and sets up a pickup address).
2. Get an API token from the merchant dashboard (`merchant.postex.pk`) or
   from PostEx support/integration contact.
3. Confirm with PostEx support whether a sandbox/test token exists — if not,
   initial testing has to be against production with a small real order.
4. Give Claude the token to store in Supabase Vault (same pattern as the
   Shopify client secret) — never in `.env.local` as plain text, never
   pasted into chat.

Until then, the PostEx client code (`src/lib/postex.ts`) is built and unit
tested against the documented contract above (mocked `fetch`, like
`src/lib/shopify.ts`), but has never made a real call to PostEx's API.
