// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PostExApiError,
  bookPostExOrder,
  cancelPostExOrder,
  mapPostExStatus,
  trackPostExOrder,
} from "./postex";

function envelope(dist: unknown, statusCode = "200", statusMessage = "SUCCESSFULLY OPERATED") {
  return { ok: true, status: 200, json: async () => ({ statusCode, statusMessage, dist }) } as Response;
}

describe("bookPostExOrder", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("sends the token header (not Authorization: Bearer) and returns the tracking number", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(envelope({ trackingNumber: "AWB123" }));

    const result = await bookPostExOrder("merchant-token", {
      cityName: "Karachi",
      customerName: "Ali Khan",
      customerPhone: "03001234567",
      deliveryAddress: "House 1, Street 2",
      invoicePayment: 2000,
      items: 1,
      orderRefNumber: "order-id-1",
    });

    expect(result).toEqual({ trackingNumber: "AWB123" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.postex.pk/services/integration/api/order/v3/create-order");
    expect(init!.headers).toMatchObject({ token: "merchant-token" });
    expect(init!.headers).not.toHaveProperty("Authorization");
  });

  it("throws when statusCode isn't \"200\", even though the HTTP response was 200 OK", async () => {
    vi.mocked(fetch).mockResolvedValue(
      envelope({ trackingNumber: "AWB123" }, "400", "Invalid city name"),
    );
    await expect(
      bookPostExOrder("token", {
        cityName: "Nowhereistan",
        customerName: "Ali",
        customerPhone: "03001234567",
        deliveryAddress: "x",
        invoicePayment: 0,
        items: 1,
        orderRefNumber: "order-id-2",
      }),
    ).rejects.toThrow(PostExApiError);
  });

  it("throws when statusCode is \"200\" but no trackingNumber comes back", async () => {
    vi.mocked(fetch).mockResolvedValue(envelope({}));
    await expect(
      bookPostExOrder("token", {
        cityName: "Karachi",
        customerName: "Ali",
        customerPhone: "03001234567",
        deliveryAddress: "x",
        invoicePayment: 0,
        items: 1,
        orderRefNumber: "order-id-3",
      }),
    ).rejects.toThrow(/tracking number/);
  });
});

describe("trackPostExOrder", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("parses status and history from the response envelope", async () => {
    vi.mocked(fetch).mockResolvedValue(
      envelope({
        trackingNumber: "AWB123",
        transactionStatus: "Out For Delivery",
        transactionStatusHistory: [
          { transactionStatusMessage: "Booked", modifiedDatetime: "2026-12-01T10:00:00Z" },
          { transactionStatusMessage: "Out For Delivery", modifiedDatetime: "2026-12-02T09:00:00Z" },
        ],
      }),
    );

    const result = await trackPostExOrder("token", "AWB123");
    expect(result.status).toBe("Out For Delivery");
    expect(result.history).toHaveLength(2);
    expect(result.history[1]).toEqual({ message: "Out For Delivery", at: "2026-12-02T09:00:00Z" });
  });
});

describe("cancelPostExOrder", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("checks only the HTTP status, since PostEx may return no JSON body on success", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, status: 200 } as Response);
    await expect(cancelPostExOrder("token", "AWB123")).resolves.toBeUndefined();
  });

  it("throws on a non-ok HTTP status", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 404 } as Response);
    await expect(cancelPostExOrder("token", "AWB123")).rejects.toThrow(PostExApiError);
  });
});

describe("mapPostExStatus", () => {
  it("maps delivery-in-progress statuses to with_courier", () => {
    for (const s of ["Picked By PostEx", "PostEx WareHouse", "Out For Delivery", "Attempted"]) {
      expect(mapPostExStatus(s)).toBe("with_courier");
    }
  });

  it("maps Delivered to delivered", () => {
    expect(mapPostExStatus("Delivered")).toBe("delivered");
  });

  it("maps return statuses to returned", () => {
    expect(mapPostExStatus("Out For Return")).toBe("returned");
    expect(mapPostExStatus("Returned")).toBe("returned");
  });

  it("maps Cancelled/Expired to null (never auto-applied, SPEC §8.2)", () => {
    expect(mapPostExStatus("Cancelled")).toBeNull();
    expect(mapPostExStatus("Expired")).toBeNull();
  });
});
