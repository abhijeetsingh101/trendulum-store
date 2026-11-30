# Order admin panel – setup (about 5 minutes)

Your orders are stored in a **Google Sheet in your own Google account**. You manage them at
**`https://<your-site>/admin.html`** (Trendulum: https://trendulum-store-voqn.vercel.app/admin.html).

You only do this once.

## 1. Create the order sheet
1. Open **https://sheets.new** (signed in to the Google account that should receive orders).
2. Name it **Trendulum Orders**.

## 2. Add the order script
1. In the sheet, click **Extensions → Apps Script**.
2. Delete everything in the editor and paste the whole contents of **`apps-script/Code.gs`** from this folder.
3. At the top, change `ADMIN_PASSWORD = 'change-me-please'` to **your own secret password** (8+ characters). This is what you'll type to log in to the admin panel.
4. Click **Save** (💾).

## 3. Run setup once
1. In the toolbar, choose the function **setup** and click **Run ▶**.
2. Google asks for permission → **Review permissions** → pick your account → **Advanced → Go to project (unsafe)** → **Allow**.
   (It says "unsafe" only because it's your own private script, not a published app.)
3. Your sheet now has an **Orders** tab and a **Subscribers** tab.

## 4. Publish it as a web app
1. Click **Deploy → New deployment**.
2. Click the ⚙️ next to "Select type" → **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

## 5. Connect the website
1. Open **`config.js`** and paste the URL:
   ```js
   orderEndpoint: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```
2. Save, then in GitHub Desktop: **Commit to main → Push origin**. Vercel updates the site in under a minute.

## 6. Log in
Open **/admin.html** on your site, type your admin password, and you're in.
Place a test order on the store — it appears in the admin panel and you get an email.

---

## Daily use
| What | How |
|---|---|
| New orders | Shown first, with an orange counter. You also get an email for each order. |
| Confirm an order | Open it → **Call** or **WhatsApp** the customer (opens WhatsApp with a ready-made confirmation message) → tap **Confirmed**. |
| Pack & ship | Tap **Print packing slip**, pack, then **Packed** → **Shipped**. |
| Got the cash | Tap **Delivered**. "Collected" total updates. |
| Notes | Private notes per order (e.g. "deliver after 6pm"). |
| Excel | ⬇️ button downloads the current list as a CSV file (opens in Excel / Google Sheets). |
| Customers | Their **My orders** page shows the live status you set. |

## Good to know
- **Change password:** edit `ADMIN_PASSWORD` in the script, run **setup** again. (No need to redeploy.)
- **Changed the script code?** Deploy → **Manage deployments** → ✏️ → Version: **New version** → Deploy. The URL stays the same.
- **Email alerts:** a free Gmail account can send about 100 alert emails a day. Above that, orders are still saved — only the emails pause until the next day.
- The sheet is yours: you can also view, sort and filter orders directly in Google Sheets.
- Try the panel without setup: open **/admin.html#demo** (sample orders, nothing is saved).
