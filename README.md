<p align="center"><img src="public/logo.png" width="120" alt="GLOARO BULK MSG logo"></p>

# GLOARO BULK MSG — One click. Every customer.

Bulk messaging admin panel for **WhatsApp (Meta Cloud API)**, with an SMS channel planned for Phase 2.
It runs as a single Node.js process with a SQLite file and needs no build step.

![stack](https://img.shields.io/badge/node-20%2B-339933) ![db](https://img.shields.io/badge/db-SQLite-003B57)

---

## Quick start

```bash
cp .env.example .env          # optional — sensible defaults are built in
npm install && npm run seed && npm start
```

Open **http://localhost:3000** and sign in with the admin account from `.env` (defaults: `admin@demo.com` / `admin123`).

> The server also auto-seeds on first boot if the database is empty, so `npm install && npm start` works too.
> The UI loads Tailwind, Lucide, Chart.js, Google Fonts and canvas-confetti from CDNs, so the browser needs internet access.

| Command | What it does |
|---|---|
| `npm start` | Start the server (port `PORT`, default 3000) |
| `npm run dev` | Start with auto-reload |
| `npm run seed` | **Reset** the DB with demo data: admin, 120 contacts, 2 lists, 3 templates, 2 past campaigns |

## Send modes

All sending goes through one sender interface (`src/services/sender/`) with three adapters:

| Mode | What happens | Needs |
|---|---|---|
| `mock` *(default)* | No external calls. Messages go queued → sent → delivered → read with 1–4 s delays. About 5% fail with *"Number not on WhatsApp"*, and a few contacts reply. | nothing |
| `direct` | `POST https://graph.facebook.com/{version}/{PHONE_NUMBER_ID}/messages` with a template payload. The `wamid` is stored, and per-recipient API errors are captured. | `META_PHONE_NUMBER_ID`, `META_WABA_ID`, `META_ACCESS_TOKEN` |
| `n8n` | `POST { campaignId, to, templateName, languageCode, variables }` to your n8n webhook, which must return `{ messageId }`. | `N8N_WEBHOOK_URL` |

**Switching modes:** use **Settings → Send mode**, or open the command palette (`Ctrl/⌘ + K` → "Switch to … mode").
The choice is saved in the database and overrides `SEND_MODE` in `.env`. The active mode is always shown as a badge in the top bar.

### Sending engine
- An in-process queue backed by the DB, throttled to *messages per second* (Settings or `SEND_RATE_PER_SECOND`).
- Campaigns left in the `running` state resume after a restart. A message that was mid-send during a crash is marked failed rather than resent, so nobody ever gets it twice. Use **Retry failed** to resend it.
- Opted-out contacts are skipped. Duplicates are prevented by `UNIQUE(campaign_id, phone)`.
- Transient errors (HTTP 429/5xx, network) are retried up to 3 times with exponential backoff.
- Scheduled campaigns are checked every 30 s.

## Connecting to Meta (direct mode)

1. Fill `META_PHONE_NUMBER_ID`, `META_WABA_ID` and `META_ACCESS_TOKEN` in `.env`, then restart. Use a **System User permanent token** with `whatsapp_business_messaging` and `whatsapp_business_management`.
2. Go to **Settings → Direct (Meta)**, then click **Test connection**.
3. Go to **Templates → Sync from Meta** to import your approved templates.

### Expose the webhook with ngrok
Meta must reach your server over HTTPS:
```bash
ngrok http 3000
# → https://abcd-1234.ngrok-free.app
```
In **Meta App Dashboard → WhatsApp → Configuration → Webhook**:
- **Callback URL:** `https://abcd-1234.ngrok-free.app/webhook/meta`
- **Verify token:** the value of `META_WEBHOOK_VERIFY_TOKEN` (default `demo-verify-token`). Both values are on the Settings page with copy buttons.
- Click **Verify and save**, then **subscribe to the `messages` field**.

The webhook handles **status updates** (sent / delivered / read / failed, matched by `wamid`) and **inbound messages**. Inbound messages are stored in the Inbox and run through the auto-replies. `STOP` / `UNSUBSCRIBE` opts the contact out, and `START` re-subscribes them.

## Deploy to Render
`render.yaml` is included. In Render choose **New → Blueprint**, then pick this repo.
`JWT_SECRET` is generated for you. Set `ADMIN_EMAIL` / `ADMIN_PASSWORD` when prompted, plus the Meta values if you plan to use direct mode.
The free plan's disk is ephemeral. The app auto-seeds demo data whenever it boots with an empty database.

## Project structure
```
src/
  server.js              Express app, static SPA, boot (queue + scheduler + auto-seed)
  config.js              .env loading
  db/index.js            SQLite schema (better-sqlite3, falls back to node:sqlite)
  db/seed.js             demo data (npm run seed)
  middleware/auth.js     JWT (httpOnly cookie)
  routes/                auth, dashboard, contacts, lists, templates, campaigns (+SSE), inbox, autoReplies, settings, webhook
  services/
    sender/              index (mode switch) · mock · direct · n8n
    queue.js             throttled send worker, retries, resume
    scheduler.js         scheduled campaigns (30 s)
    status.js            status transitions + campaign counters + SSE events
    inbound.js           inbound storage, STOP/START, keyword auto-replies
    meta.js              Graph API helpers (templates sync, test connection)
    phone.js             E.164 normalisation (adds DEFAULT_COUNTRY_CODE to 10-digit numbers)
public/
  index.html             design system (blue & white theme; light default, dark toggle)
  logo.png, logo-tile.png, favicon.png, favicon.ico   brand assets
  js/core.js             API, router, shell, toasts, modals, command palette
  js/pages-main.js       login, dashboard, campaigns, live view, wizard
  js/pages-more.js       contacts, templates, inbox, auto-replies, settings
```

## 5-minute demo script

1. **Login (20 s).** Point out the split-screen brand panel with the GLOARO BULK MSG logo and rotating value props. Enter the admin credentials and click **Sign in**.
2. **Dashboard (45 s).** The stat cards count up, with sparklines. Walk through the **delivery funnel** (Sent → Delivered → Read → Replied) and the 7-day chart. Note the **MOCK MODE** badge: everything works with zero credentials.
3. **Contacts (60 s).** Click **Sample CSV** to download a file, then **Upload contacts** and drag it into the drop zone. Watch the **Valid / Duplicates / Invalid** chips count up, then show the normalised preview (`98400 12345` → `+919840012345`). Import into a new list.
4. **Templates (20 s).** Show the `{{1}}` variable highlighting, and mention **Sync from Meta** for direct mode.
5. **New campaign (75 s).** Click **New campaign**:
   - *Step 1:* type a name. Point out WhatsApp glowing as active, and SMS as **Phase 2 (DLT required)**.
   - *Step 2:* pick **Customers – Chennai**.
   - *Step 3:* pick **festival_offer**. Edit `{{2}}` and watch the WhatsApp bubble in the phone mockup update live.
   - *Step 4:* show recipients, opted-out skipped, **estimated cost in ₹** and ETA. Click **Send**.
6. **Live view (60 s), the hero moment.** The progress ring fills and the counters tick. Rows slide into the message stream, and their chips change queued → sent → delivered → read. On completion you get confetti and the summary card. Click **Export CSV** and **Retry failed**.
7. **Inbox & auto-replies (30 s).** Go to Inbox → **Simulate incoming message** and send `PRICE` to see the auto-reply. Then send `STOP`; the contact becomes *Opted out* and is skipped in future campaigns.
8. **Settings (20 s).** Show the mode switcher, the credential status (masked, never displayed), the webhook URL and verify token to copy into Meta, plus rate and cost settings. Press **Ctrl + K** to show the command palette, and toggle the light theme.

## Security notes
- Secrets come only from `.env` and are never logged or returned by the API. Settings shows only *configured / missing*.
- Auth uses a JWT in an `httpOnly`, `SameSite=Lax` cookie. Change `JWT_SECRET` and the admin password before any real use.
