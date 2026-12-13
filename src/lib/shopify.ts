import "server-only";

export const SHOPIFY_API_VERSION = "2026-10";

export class ShopifyApiError extends Error {
  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

/**
 * Client credentials grant (Dev Dashboard custom apps, confirmed against
 * shopify.dev Dec 2026 — see docs/DECISIONS.md). No refresh token is
 * issued; tokens last ~24h, so callers should just request a fresh one
 * each time rather than caching across requests.
 */
export async function getShopifyAccessToken(
  shopDomain: string,
  clientId: string,
  clientSecret: string,
): Promise<{ accessToken: string; scope: string; expiresIn: number }> {
  const response = await fetch(
    `https://${shopDomain}/admin/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
    },
  );

  if (!response.ok) {
    throw new ShopifyApiError(
      `Could not get an access token (HTTP ${response.status}).`,
      await response.text().catch(() => undefined),
    );
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    scope: data.scope,
    expiresIn: data.expires_in,
  };
}

export async function shopifyGraphQL<T>(
  shopDomain: string,
  accessToken: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(
    `https://${shopDomain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({ query, variables }),
    },
  );

  if (!response.ok) {
    throw new ShopifyApiError(
      `Shopify GraphQL request failed (HTTP ${response.status}).`,
      await response.text().catch(() => undefined),
    );
  }

  const body = await response.json();
  if (body.errors) {
    throw new ShopifyApiError("Shopify GraphQL returned errors.", body.errors);
  }
  return body.data as T;
}

/** Test query used by Settings → Shopify "Test connection" (SPEC §7.1). */
export async function testShopifyConnection(
  shopDomain: string,
  accessToken: string,
): Promise<{
  shopName: string;
  locations: { id: string; name: string }[];
}> {
  const data = await shopifyGraphQL<{
    shop: { name: string };
    locations: { nodes: { id: string; name: string }[] };
  }>(
    shopDomain,
    accessToken,
    `query TestConnection {
      shop { name }
      locations(first: 50) { nodes { id name } }
    }`,
  );
  return {
    shopName: data.shop.name,
    locations: data.locations.nodes,
  };
}

const WEBHOOK_TOPICS = [
  "ORDERS_CREATE",
  "ORDERS_UPDATED",
  "ORDERS_CANCELLED",
  "PRODUCTS_UPDATE",
  "APP_UNINSTALLED",
] as const;

/** Registers all the webhooks TillOrbit needs (SPEC §7.1). */
export async function registerShopifyWebhooks(
  shopDomain: string,
  accessToken: string,
  callbackUrl: string,
): Promise<{ topic: string; error?: string }[]> {
  const results: { topic: string; error?: string }[] = [];

  for (const topic of WEBHOOK_TOPICS) {
    try {
      const data = await shopifyGraphQL<{
        webhookSubscriptionCreate: {
          webhookSubscription: { id: string } | null;
          userErrors: { message: string }[];
        };
      }>(
        shopDomain,
        accessToken,
        `mutation RegisterWebhook($topic: WebhookSubscriptionTopic!, $url: URL!) {
          webhookSubscriptionCreate(
            topic: $topic
            webhookSubscription: { callbackUrl: $url, format: JSON }
          ) {
            webhookSubscription { id }
            userErrors { message }
          }
        }`,
        { topic, url: callbackUrl },
      );

      const userErrors = data.webhookSubscriptionCreate.userErrors;
      results.push({
        topic,
        error: userErrors.length > 0 ? userErrors.map((e) => e.message).join("; ") : undefined,
      });
    } catch (err) {
      results.push({
        topic,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return results;
}

/**
 * Sets a variant's available inventory to an absolute quantity
 * (SPEC §7.2 — TillOrbit is the stock master; negative on_hand pushes
 * as 0). As of API version 2026-04+ (confirmed still true in 2026-10),
 * changeFromQuantity is mandatory per quantity (pass null to skip the
 * compare-and-swap check) and the mutation call must carry an
 * @idempotent directive with a required key.
 */
export async function pushShopifyInventory(
  shopDomain: string,
  accessToken: string,
  inventoryItemId: string,
  locationId: string,
  quantity: number,
  idempotencyKey: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const data = await shopifyGraphQL<{
      inventorySetQuantities: {
        userErrors: { message: string }[];
      };
    }>(
      shopDomain,
      accessToken,
      `mutation SetQuantity($input: InventorySetQuantitiesInput!, $idempotencyKey: String!) {
        inventorySetQuantities(input: $input) @idempotent(key: $idempotencyKey) {
          userErrors { message }
        }
      }`,
      {
        input: {
          name: "available",
          reason: "correction",
          quantities: [
            {
              inventoryItemId,
              locationId,
              quantity: Math.max(quantity, 0),
              changeFromQuantity: null,
            },
          ],
        },
        idempotencyKey,
      },
    );

    const userErrors = data.inventorySetQuantities.userErrors;
    if (userErrors.length > 0) {
      return { success: false, error: userErrors.map((e) => e.message).join("; ") };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/** All products/variants, for the Import and link flow (SPEC §7.3). */
export async function listShopifyProducts(
  shopDomain: string,
  accessToken: string,
): Promise<
  {
    productId: string;
    productTitle: string;
    variants: {
      variantId: string;
      inventoryItemId: string;
      sku: string | null;
      title: string;
    }[];
  }[]
> {
  const products: Awaited<ReturnType<typeof listShopifyProducts>> = [];
  let cursor: string | null = null;

  for (;;) {
    const data: {
      products: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: {
          id: string;
          title: string;
          variants: {
            nodes: {
              id: string;
              sku: string | null;
              title: string;
              inventoryItem: { id: string };
            }[];
          };
        }[];
      };
    } = await shopifyGraphQL(
      shopDomain,
      accessToken,
      `query ListProducts($cursor: String) {
        products(first: 50, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            title
            variants(first: 100) {
              nodes { id sku title inventoryItem { id } }
            }
          }
        }
      }`,
      { cursor },
    );

    for (const p of data.products.nodes) {
      products.push({
        productId: p.id,
        productTitle: p.title,
        variants: p.variants.nodes.map((v) => ({
          variantId: v.id,
          inventoryItemId: v.inventoryItem.id,
          sku: v.sku,
          title: v.title,
        })),
      });
    }

    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
  }

  return products;
}

export { verifyShopifyWebhookHmac } from "./shopify-hmac";
