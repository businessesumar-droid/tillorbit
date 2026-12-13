// BUILD_PLAN.md task 8.4 — seed a demo store, for showing TillOrbit
// to other businesses later. Safe to run more than once: it deletes
// any previous "Demo Shoe Store" (short_code DEMO) and its demo
// users first, then rebuilds everything fresh.
//
// Golden rule 8 (CLAUDE.md): product names never include real brand
// names — every product/variant name below is generic on purpose.
//
// Usage: npm run seed:demo  (reads .env.local, same as the app itself)
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const SHORT_CODE = "DEMO";
const DEMO_PASSWORD = "Demo-Pass-123!";
const DEMO_USERS = [
  { email: "demo-owner@tillorbit.demo", role: "owner", name: "Demo Owner" },
  { email: "demo-manager@tillorbit.demo", role: "manager", name: "Demo Manager" },
  { email: "demo-cashier@tillorbit.demo", role: "cashier", name: "Demo Cashier" },
  { email: "demo-warehouse@tillorbit.demo", role: "warehouse", name: "Demo Warehouse" },
  { email: "demo-agent@tillorbit.demo", role: "order_agent", name: "Demo Order Agent" },
];

async function deleteExistingDemo() {
  const { data: existing } = await admin.from("stores").select("id").eq("short_code", SHORT_CODE).maybeSingle();
  if (existing) {
    await admin.from("stores").delete().eq("id", existing.id);
    console.log("Removed previous demo store.");
  }
  const { data: list } = await admin.auth.admin.listUsers();
  for (const email of DEMO_USERS.map((u) => u.email)) {
    const u = list?.users.find((x) => x.email === email);
    if (u) await admin.auth.admin.deleteUser(u.id);
  }
}

async function main() {
  await deleteExistingDemo();

  const { data: store } = await admin
    .from("stores")
    .insert({ name: "Demo Shoe Store", short_code: SHORT_CODE, address: "123 Demo Street, Karachi", phone: "021-1234567" })
    .select()
    .single();
  console.log("Created store:", store.name);

  const { data: location } = await admin
    .from("locations")
    .insert({ store_id: store.id, name: "Main", is_default: true })
    .select()
    .single();

  const users = {};
  for (const u of DEMO_USERS) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    users[u.role] = created.user.id;
    await admin.from("profiles").upsert({ user_id: created.user.id, full_name: u.name });
    await admin.from("store_members").insert({ store_id: store.id, user_id: created.user.id, role: u.role });
  }
  console.log("Created 5 demo users (password: " + DEMO_PASSWORD + ")");

  // Products — generic names only (golden rule 8), a few colors/sizes each.
  const PRODUCT_DEFS = [
    { name: "Street Low", colors: ["Black", "White"], sizes: ["40", "41", "42"], price: 4500 },
    { name: "Court Classic", colors: ["White", "Grey"], sizes: ["39", "40", "42"], price: 5200 },
    { name: "Trail Runner", colors: ["Black", "Olive"], sizes: ["41", "42", "43"], price: 6800 },
    { name: "Canvas Slip-On", colors: ["Navy"], sizes: ["38", "39", "40"], price: 3200 },
  ];

  const variants = [];
  for (const def of PRODUCT_DEFS) {
    const { data: product } = await admin
      .from("products")
      .insert({ store_id: store.id, name: def.name })
      .select()
      .single();

    for (const color of def.colors) {
      for (const size of def.sizes) {
        const { data: sku } = await admin.rpc("generate_sku", { p_store_id: store.id });
        const { data: variant } = await admin
          .from("variants")
          .insert({
            store_id: store.id,
            product_id: product.id,
            color,
            size,
            sku,
            cost_price: Math.round(def.price * 0.55),
            sale_price: def.price,
          })
          .select()
          .single();
        variants.push(variant);

        await admin.rpc("apply_stock_movement", {
          p_store_id: store.id,
          p_variant_id: variant.id,
          p_location_id: location.id,
          p_qty_change: 10,
          p_reason: "initial_import",
          p_ref_type: "import",
          p_ref_id: null,
          p_note: "Demo seed",
          p_created_by: users.owner,
          p_approved_by: null,
        });
      }
    }
  }
  console.log(`Created ${PRODUCT_DEFS.length} products, ${variants.length} variants, with starting stock.`);

  // A register session with a few sales, one of them partly returned.
  const { data: session } = await admin
    .from("register_sessions")
    .insert({ store_id: store.id, location_id: location.id, opened_by: users.cashier, opening_cash: 5000 })
    .select()
    .single();

  const sales = [];
  for (let i = 0; i < 3; i++) {
    const v = variants[i % variants.length];
    const { data: sale } = await admin.rpc("complete_sale", {
      p_store_id: store.id,
      p_location_id: location.id,
      p_session_id: session.id,
      p_cashier_id: users.cashier,
      p_customer_id: null,
      p_discount_total: 0,
      p_idempotency_key: `demo-seed-sale-${i}`,
      p_lines: [{ variant_id: v.id, qty: 1, unit_price: v.sale_price, line_discount: 0 }],
      p_payments: [{ method: "cash", amount: v.sale_price, reference: null }],
      p_approved_by: null,
    });
    sales.push(sale);
  }

  const { data: firstSaleLine } = await admin
    .from("sale_lines")
    .select("id, variant_id, unit_price")
    .eq("sale_id", sales[0].id)
    .single();
  await admin.rpc("complete_return", {
    p_store_id: store.id,
    p_original_sale_id: sales[0].id,
    p_session_id: session.id,
    p_location_id: location.id,
    p_reason: "Demo: wrong size",
    p_lines: [
      {
        sale_line_id: firstSaleLine.id,
        variant_id: firstSaleLine.variant_id,
        qty: 1,
        condition: "resellable",
        refund_amount: firstSaleLine.unit_price,
      },
    ],
    p_payments: [{ method: "cash", amount: firstSaleLine.unit_price }],
    p_created_by: users.manager,
    p_approved_by: null,
  });
  console.log("Created 3 sales (1 returned).");

  // Customers + a few online orders across different statuses.
  const { data: customerA } = await admin
    .from("customers")
    .insert({ store_id: store.id, name: "Demo Customer A", phone_normalized: "03001112222", phone_raw: "0300-1112222", city: "Karachi", address: "House 1, Demo Lane" })
    .select()
    .single();
  const { data: customerB } = await admin
    .from("customers")
    .insert({ store_id: store.id, name: "Demo Customer B", phone_normalized: "03003334444", phone_raw: "0300-3334444", city: "Lahore", address: "Flat 2, Demo Block" })
    .select()
    .single();

  const ORDER_DEFS = [
    { shopifyId: "demo-order-1", status: "pending", customer: customerA },
    { shopifyId: "demo-order-2", status: "confirmed", customer: customerA },
    { shopifyId: "demo-order-3", status: "delivered", customer: customerB },
    { shopifyId: "demo-order-4", status: "cancelled", customer: customerB },
  ];
  for (const [i, def] of ORDER_DEFS.entries()) {
    const v = variants[i % variants.length];
    const { data: order } = await admin
      .from("online_orders")
      .insert({
        store_id: store.id,
        shopify_order_id: def.shopifyId,
        order_number: `#${9100 + i}`,
        customer_id: def.customer.id,
        customer_name: def.customer.name,
        phone_raw: def.customer.phone_raw,
        phone_normalized: def.customer.phone_normalized,
        address: def.customer.address,
        city: def.customer.city,
        payment_type: i % 2 === 0 ? "cod" : "prepaid",
        subtotal: v.sale_price,
        total: v.sale_price,
        status: def.status,
      })
      .select()
      .single();
    await admin.from("online_order_lines").insert({
      store_id: store.id,
      order_id: order.id,
      variant_id: v.id,
      shopify_line_item_id: `demo-li-${i}`,
      sku: v.sku,
      title: `${v.color} / ${v.size}`,
      qty: 1,
      unit_price: v.sale_price,
    });
  }
  console.log("Created 2 customers and 4 online orders (pending/confirmed/delivered/cancelled).");

  console.log("\nDemo store ready. Log in as any of:");
  for (const u of DEMO_USERS) console.log(`  ${u.email} / ${DEMO_PASSWORD} (${u.role})`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
