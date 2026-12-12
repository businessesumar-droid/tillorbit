# START HERE — TillOrbit setup for Umar

Do these steps once, in order. About 30–40 minutes.
Never paste passwords or keys into any chat (not to Claude, not to anyone).

---

## Step 1 — Get the Mac ready to work all night (5 min)
1. Plug the MacBook into the charger. Keep the **lid open** (a closed lid makes the Mac sleep).
2. Open **System Settings → Battery → Options** and turn ON **"Prevent automatic sleeping on power adapter when the display is off"** (the exact words can be a little different on your macOS).
3. Extra safety: open the **Terminal** app, type `caffeinate -dis` and press Enter. Leave that Terminal window open. (It keeps the Mac awake. To stop it later, press Control + C.)

## Step 2 — Install the tools (10 min)
1. **Node.js:** go to nodejs.org, download the **LTS** version, install it. In Terminal, type `node -v` → you should see a version number.
2. **Git:** in Terminal type `git --version`. If the Mac asks to install "Command Line Tools", click Install.
3. **Claude Code:** in Terminal type `claude update` (you already have Claude Code).
4. **Claude app on your iPhone:** install or update the Claude app, and log in with the same account.

## Step 3 — Accounts (10 min)
1. **Supabase:** go to supabase.com, sign up with a BBP email, create a new project named **tillorbit-dev**. Choose the region closest to Pakistan that is in the list. Save the database password in your password manager.
2. **GitHub:** in your GitHub organization for BBP, create a new **private** repository named **tillorbit**. Leave it empty (no README).
3. **Vercel:** nothing to do now. We connect it at the Boss Fight.

## Step 4 — Put the starter kit on the Mac (5 min)
1. In Finder, create the folder **Projects** inside your home folder (if it is not there).
2. Unzip **TillOrbit-Starter-Kit.zip** and move the folder so it is: `Projects/tillorbit`
3. In the `tillorbit` folder, make a copy of `.env.example` and name it `.env.local`.
   (Files starting with a dot are hidden. In Finder press **Command + Shift + .** to see them.)
4. Open `.env.local` with TextEdit and fill it yourself:
   - In Supabase → your project → **Project Settings → API** (or "API Keys"): copy the **Project URL**, the **anon / publishable key**, and the **service_role / secret key** into the matching lines.
   - `CRON_SECRET`: type any long random text (30+ letters and numbers).
   - Save and close. **Do not share this file.**

## Step 5 — Start Claude Code with phone control (2 min)
1. In Terminal type:
   ```
   cd ~/Projects/tillorbit
   claude --remote-control
   ```
2. Claude Code asks if you trust this folder → choose **Yes**.
3. Copy everything from `FIRST-MESSAGE.md` and paste it into Claude Code. Press Enter.
4. On your iPhone: open the Claude app → **Code** → open the running session. Now you can watch and approve from the phone.

## Step 6 — While it works
- Do not close the Terminal windows. Do not let the Mac sleep.
- When Claude Code needs you, it asks in the session. Check the phone app. (We will test tonight if the phone gives a push notification for each approval. If not, we add one.)
- If your plan's usage limit is reached, work pauses. After the reset, open the session and type: `continue`.
- Only approve things you understand. If unsure, type: `explain this in simple English first`.

## Things only you can do (Claude Code will ask at the right time)
- Run `npx supabase login` once (it opens a browser login).
- Connect the GitHub repository (it opens a browser login).
- Later (Level 6): create the Shopify custom app in Shopify's Dev Dashboard. Claude Code will write click-by-click steps for you.
