import "server-only";

// SPEC_POSTEX.md — reconstructed from independent open-source clients,
// since PostEx's real API reference is a PDF handed to merchants after
// signup, not a public page. No real PostEx account/token exists for
// Bounzar yet (see "What's needed from Umar" in that doc), so none of
// this has made a real call to PostEx's API — it's built and unit
// tested against the documented contract, same as Shopify's client
// before 6.2 was done.

const POSTEX_BASE_URL = "https://api.postex.pk/services/integration/api/";
// Shipper-advice (not yet implemented here — see SPEC_POSTEX.md §6)
// uses the singular "/service/" instead — a real inconsistency in
// PostEx's own API per both independent source clients, not a typo.

export class PostExApiError extends Error {
  constructor(
    message: string,
    public statusCode?: string,
  ) {
    super(message);
    this.name = "PostExApiError";
  }
}

type PostExEnvelope<T> = {
  statusCode: string;
  statusMessage: string;
  dist: T;
};

async function postExRequest<T>(
  baseUrl: string,
  path: string,
  token: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      token,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new PostExApiError(`PostEx HTTP ${response.status}`);
  }

  const body = (await response.json()) as PostExEnvelope<T>;
  // A 200 HTTP response does not mean success — PostEx wraps business
  // logic failures inside this envelope (SPEC_POSTEX.md §2).
  if (body.statusCode !== "200") {
    throw new PostExApiError(body.statusMessage ?? "Unknown PostEx error", body.statusCode);
  }
  return body.dist;
}

export type BookPostExOrderInput = {
  cityName: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  /** COD amount, or 0 for prepaid. */
  invoicePayment: number;
  items: number;
  /** Our own order id — PostEx's dedup/idempotency reference. */
  orderRefNumber: string;
  orderDetail?: string;
};

export type BookPostExOrderResult = {
  trackingNumber: string;
};

/**
 * Books a shipment (SPEC §9, triggered from Ready for pickup).
 * Throws PostExApiError if statusCode isn't "200" OR if no
 * trackingNumber comes back — both source clients treat a missing AWB
 * as a failure even when statusCode says success.
 */
export async function bookPostExOrder(
  token: string,
  input: BookPostExOrderInput,
): Promise<BookPostExOrderResult> {
  const dist = await postExRequest<{ trackingNumber?: string }>(
    POSTEX_BASE_URL,
    "order/v3/create-order",
    token,
    {
      method: "POST",
      body: JSON.stringify({
        cityName: input.cityName,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryAddress: input.deliveryAddress,
        invoiceDivision: 1,
        invoicePayment: input.invoicePayment,
        items: input.items,
        orderDetail: input.orderDetail ?? "",
        orderRefNumber: input.orderRefNumber,
        orderType: "Normal",
      }),
    },
  );

  if (!dist.trackingNumber) {
    throw new PostExApiError("PostEx did not return a tracking number");
  }
  return { trackingNumber: dist.trackingNumber };
}

export type PostExTrackingResult = {
  trackingNumber: string;
  status: string;
  history: { message: string; at: string }[];
};

export async function trackPostExOrder(
  token: string,
  trackingNumber: string,
): Promise<PostExTrackingResult> {
  const dist = await postExRequest<{
    trackingNumber: string;
    transactionStatus?: string;
    orderStatus?: string;
    transactionStatusHistory?: { transactionStatusMessage: string; modifiedDatetime?: string; updatedAt?: string }[];
  }>(POSTEX_BASE_URL, `order/v1/track-order/${trackingNumber}`, token, { method: "GET" });

  return {
    trackingNumber: dist.trackingNumber,
    status: dist.transactionStatus ?? dist.orderStatus ?? "unknown",
    history: (dist.transactionStatusHistory ?? []).map((h) => ({
      message: h.transactionStatusMessage,
      at: h.modifiedDatetime ?? h.updatedAt ?? "",
    })),
  };
}

export async function cancelPostExOrder(token: string, trackingNumber: string): Promise<void> {
  const response = await fetch(`${POSTEX_BASE_URL}order/v1/cancel-order`, {
    method: "PUT",
    headers: { token, "Content-Type": "application/json" },
    body: JSON.stringify({ trackingNumber }),
  });
  // SPEC_POSTEX.md §5: may return a bare HTTP status with no JSON body
  // on success — check the status code only, don't try to parse a body.
  if (!response.ok) {
    throw new PostExApiError(`PostEx HTTP ${response.status}`);
  }
}

// SPEC_POSTEX.md §4 — best-effort mapping pending confirmation against
// a real account's GET order/v1/get-order-status enum.
const DELIVERED_STATUSES = new Set(["Delivered"]);
const RETURNED_STATUSES = new Set(["Out For Return", "Returned"]);
const WITH_COURIER_STATUSES = new Set([
  "Picked By PostEx",
  "PostEx WareHouse",
  "En-Route to PostEx warehouse",
  "Out For Delivery",
  "Attempted",
  "Delivery Under Review",
]);

export type OnlineOrderStatusFromPostEx = "with_courier" | "delivered" | "returned" | null;

/**
 * Maps a PostEx status string to the one SPEC §8.1 online_order_status
 * it corresponds to, or null if it's a status we deliberately never
 * auto-apply (e.g. Cancelled/Expired — SPEC §8.2 never moves our
 * status backwards automatically; a human decides what that means).
 */
export function mapPostExStatus(postExStatus: string): OnlineOrderStatusFromPostEx {
  if (DELIVERED_STATUSES.has(postExStatus)) return "delivered";
  if (RETURNED_STATUSES.has(postExStatus)) return "returned";
  if (WITH_COURIER_STATUSES.has(postExStatus)) return "with_courier";
  return null;
}
