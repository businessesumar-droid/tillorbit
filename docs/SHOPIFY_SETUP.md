# Shopify setup — steps for Umar (or Habib)

Do this when you're ready to connect the real Bounzar Shopify store. It takes about 15 minutes.
Do this on the computer that is already logged into the Bounzar Shopify account.

## Step 1 — Create the app in Shopify's Dev Dashboard

1. Go to **https://dev.shopify.com/dashboard** and log in with the Bounzar Shopify account.
2. Click **Apps** in the left menu, then **Create app**.
3. Give it a name, for example `TillOrbit`.
4. Choose **Build with code** is not needed — just create a basic app (no template download needed; we only need credentials).

## Step 2 — Get the Client ID and Client secret

1. Open the app you just created → **Configuration** (or **Settings**).
2. Find **Client ID** and **Client secret**. Copy both somewhere safe for a moment (TextEdit).
   - **Never paste these into any chat**, including this one.

## Step 3 — Set the app's access scopes

1. Still in the app settings, find **Access scopes** (sometimes called **Admin API scopes**).
2. Turn ON exactly these six:
   - `read_products`
   - `write_products`
   - `read_inventory`
   - `write_inventory`
   - `read_orders`
   - `read_locations`
3. Save.

## Step 4 — Install the app on the Bounzar store

1. In the app's page, find **Install app** (sometimes under **Distribution** or **Overview**).
2. Make sure the target is the real Bounzar store (`xxxxx.myshopify.com`).
3. Click Install, approve the scopes.

## Step 5 — Put the values into TillOrbit yourself

When Claude builds the **Settings → Shopify** screen in the app (Level 6), it will ask you for:
- Shop domain (e.g. `bounzar.myshopify.com`)
- Client ID
- Client secret

You will type these directly into the TillOrbit website yourself, in your own browser, logged in as the store owner. Claude will never ask you to paste them into this chat. The app saves the secret safely (Supabase Vault) and never shows it again after that.

## Things to know
- The connection uses something called a "client credentials grant" — this just means the app proves who it is using the Client ID + secret, without you (Umar) needing to click "Allow" each time, the way some other apps work.
- TillOrbit is the "boss" of stock numbers. Once connected, Shopify will show whatever TillOrbit says the stock is — not the other way around.
- If you ever want to disconnect, go to the Dev Dashboard → the app → **Uninstall**, and tell Claude so it can mark the connection as disconnected in TillOrbit too.
