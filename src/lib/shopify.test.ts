// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ShopifyApiError,
  getShopifyAccessToken,
  listShopifyProducts,
  pushShopifyInventory,
  registerShopifyWebhooks,
  shopifyGraphQL,
  testShopifyConnection,
  updateShopifyVariantSku,
} from "./shopify";

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe("getShopifyAccessToken", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("posts a client_credentials grant to the shop's oauth endpoint", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ access_token: "shpat_abc", scope: "read_products", expires_in: 86399 }),
    );

    const result = await getShopifyAccessToken("bounzar.myshopify.com", "cid", "secret");

    expect(result).toEqual({ accessToken: "shpat_abc", scope: "read_products", expiresIn: 86399 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://bounzar.myshopify.com/admin/oauth/access_token");
    expect(init.method).toBe("POST");
    const body = init.body as URLSearchParams;
    expect(body.get("grant_type")).toBe("client_credentials");
    expect(body.get("client_id")).toBe("cid");
    expect(body.get("client_secret")).toBe("secret");
  });

  it("throws ShopifyApiError on a non-ok response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "invalid_client" }, false, 401));
    await expect(
      getShopifyAccessToken("bounzar.myshopify.com", "cid", "wrong"),
    ).rejects.toBeInstanceOf(ShopifyApiError);
  });
});

describe("shopifyGraphQL", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends the access token header and current API version in the URL", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { shop: { name: "Bounzar" } } }));
    await shopifyGraphQL("bounzar.myshopify.com", "token123", "query { shop { name } }");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://bounzar.myshopify.com/admin/api/2026-10/graphql.json");
    expect(init.headers["X-Shopify-Access-Token"]).toBe("token123");
  });

  it("throws ShopifyApiError when the response body has GraphQL errors", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ errors: [{ message: "bad query" }] }));
    await expect(
      shopifyGraphQL("bounzar.myshopify.com", "token", "query {}"),
    ).rejects.toBeInstanceOf(ShopifyApiError);
  });
});

describe("testShopifyConnection", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("returns the shop name and locations", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        data: {
          shop: { name: "Bounzar" },
          locations: { nodes: [{ id: "gid://shopify/Location/1", name: "Main" }] },
        },
      }),
    );

    const result = await testShopifyConnection("bounzar.myshopify.com", "token");
    expect(result.shopName).toBe("Bounzar");
    expect(result.locations).toEqual([{ id: "gid://shopify/Location/1", name: "Main" }]);
  });
});

describe("pushShopifyInventory", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("clamps a negative on_hand to 0 before sending (SPEC edge case 25)", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      jsonResponse({ data: { inventorySetQuantities: { userErrors: [] } } }),
    );

    await pushShopifyInventory(
      "bounzar.myshopify.com",
      "token",
      "gid://shopify/InventoryItem/1",
      "gid://shopify/Location/1",
      -5,
      "job-123",
    );

    const [, init] = fetchMock.mock.calls[0]!;
    const sentBody = JSON.parse(init!.body as string);
    expect(sentBody.variables.input.quantities[0].quantity).toBe(0);
    expect(sentBody.variables.idempotencyKey).toBe("job-123");
    expect(sentBody.variables.input.quantities[0].changeFromQuantity).toBeNull();
  });

  it("returns success:false with the message when Shopify reports userErrors", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        data: { inventorySetQuantities: { userErrors: [{ message: "Inventory item not found" }] } },
      }),
    );

    const result = await pushShopifyInventory(
      "bounzar.myshopify.com",
      "token",
      "gid://shopify/InventoryItem/404",
      "gid://shopify/Location/1",
      5,
      "job-456",
    );
    expect(result).toEqual({ success: false, error: "Inventory item not found" });
  });

  it("returns success:false (not a thrown exception) on a network failure", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("fetch failed: ENOTFOUND"));
    const result = await pushShopifyInventory(
      "unreachable.myshopify.com",
      "token",
      "id",
      "loc",
      1,
      "job-789",
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain("ENOTFOUND");
  });
});

describe("updateShopifyVariantSku", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("sends the new SKU as InventoryItemInput.sku", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      jsonResponse({ data: { inventoryItemUpdate: { userErrors: [] } } }),
    );

    const result = await updateShopifyVariantSku(
      "bounzar.myshopify.com",
      "token",
      "gid://shopify/InventoryItem/1",
      "BZR000001",
    );

    expect(result).toEqual({ success: true });
    const [, init] = fetchMock.mock.calls[0]!;
    const sentBody = JSON.parse(init!.body as string);
    expect(sentBody.variables.input).toEqual({ sku: "BZR000001" });
  });
});

describe("registerShopifyWebhooks", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("registers all 5 required topics and reports per-topic errors without aborting the rest", async () => {
    const fetchMock = vi.mocked(fetch);
    let call = 0;
    fetchMock.mockImplementation(async () => {
      call += 1;
      // Make the 2nd topic (ORDERS_UPDATED) fail with a userError, rest succeed.
      if (call === 2) {
        return jsonResponse({
          data: {
            webhookSubscriptionCreate: {
              webhookSubscription: null,
              userErrors: [{ message: "Address for this topic has already been taken" }],
            },
          },
        });
      }
      return jsonResponse({
        data: {
          webhookSubscriptionCreate: {
            webhookSubscription: { id: "gid://shopify/WebhookSubscription/1" },
            userErrors: [],
          },
        },
      });
    });

    const results = await registerShopifyWebhooks(
      "bounzar.myshopify.com",
      "token",
      "https://tillorbit.example/api/shopify/webhook",
    );

    expect(results).toHaveLength(5);
    expect(results.map((r) => r.topic)).toEqual([
      "ORDERS_CREATE",
      "ORDERS_UPDATED",
      "ORDERS_CANCELLED",
      "PRODUCTS_UPDATE",
      "APP_UNINSTALLED",
    ]);
    expect(results[1].error).toContain("already been taken");
    expect(results[0].error).toBeUndefined();
    expect(results[2].error).toBeUndefined();
  });
});

describe("listShopifyProducts", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("follows pagination across multiple pages", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            products: {
              pageInfo: { hasNextPage: true, endCursor: "cursor-1" },
              nodes: [
                {
                  id: "gid://shopify/Product/1",
                  title: "Street Low",
                  variants: {
                    nodes: [
                      {
                        id: "gid://shopify/ProductVariant/1",
                        sku: "ABC123",
                        title: "Black / 42",
                        selectedOptions: [
                          { name: "Color", value: "Black" },
                          { name: "Size", value: "42" },
                        ],
                        inventoryItem: {
                          id: "gid://shopify/InventoryItem/1",
                          inventoryLevel: { quantities: [{ name: "available", quantity: 7 }] },
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            products: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  id: "gid://shopify/Product/2",
                  title: "Mystery Shoe",
                  variants: {
                    nodes: [
                      {
                        id: "gid://shopify/ProductVariant/2",
                        sku: null,
                        title: "Default Title",
                        selectedOptions: [],
                        inventoryItem: { id: "gid://shopify/InventoryItem/2", inventoryLevel: null },
                      },
                    ],
                  },
                },
              ],
            },
          },
        }),
      );

    const products = await listShopifyProducts(
      "bounzar.myshopify.com",
      "token",
      "gid://shopify/Location/1",
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(products).toHaveLength(2);
    expect(products[0].variants[0]).toMatchObject({
      color: "Black",
      size: "42",
      availableQuantity: 7,
      sku: "ABC123",
    });
    // No selectedOptions and no inventoryLevel -> sensible fallbacks, not a crash.
    expect(products[1].variants[0]).toMatchObject({
      color: "Default Title",
      size: "—",
      availableQuantity: 0,
      sku: null,
    });
  });
});
