# Order admin panel, online payments & shipping – setup

Your orders are stored in a **Google Sheet in your own Google account**. You manage them at
**`https://<your-site>/admin.html`** (Trendulum: https://trendulum-store-voqn.vercel.app/admin.html).

The same private Google script also talks to **Razorpay** (online payments) and **Shiprocket** (couriers).
Your Razorpay secret key and Shiprocket password are stored **only inside that script** — never in the
website files, which anyone can read.

Part A (order sheet) is needed first. Parts B and C are optional and can be added later.

---

## Part A — Order sheet & admin panel (about 5 minutes)

### 1. Create the order sheet
1. Open **https://sheets.new** (signed in to the Google account that should receive orders).
2. Name it **Trendulum Orders**.

### 2. Add the order script
1. In the sheet, click **Extensions → Apps Script**.
2. Delete everything in the editor and paste the whole contents of **`apps-script/Code.gs`** from this folder.
3. In the `SETTINGS` block at the top, type your own admin password between the quotes:
   `ADMIN_PASSWORD: 'your-secret-password',` (8+ characters). This is what you type to log in to the admin panel.
4. Click **Save** (💾).

### 3. Run setup once
1. In the toolbar, choose the function **setup** and click **Run ▶**.
2. Google asks for permission → **Review permissions** → pick your account → **Advanced → Go to project (unsafe)** → **Allow**.
   (It says "unsafe" only because it's your own private script, not a published app. It asks to connect to
   external services because it reads your prices from your website and talks to Razorpay/Shiprocket.)
3. Your sheet now has an **Orders** tab and a **Subscribers** tab.
4. Security tip: after setup has run, you can blank out the password and keys in `SETTINGS` and save — they stay stored privately in the script.

### 4. Publish it as a web app
1. Click **Deploy → New deployment**.
2. Click the ⚙️ next to "Select type" → **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

### 5. Connect the website
1. Open **`config.js`** and paste the URL:
   ```js
   orderEndpoint: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```
2. Save, then in GitHub Desktop: **Commit to main → Push origin**. Vercel updates the site in under a minute.

### 6. Log in
Open **/admin.html** on your site, type your admin password, and you're in.
Place a test order on the store — it appears in the admin panel and you get an email.

---

## Part B — Razorpay online payments (UPI, cards, netbanking, wallets)

1. Sign up at **https://dashboard.razorpay.com** and complete KYC (business details + bank account). Until KYC is approved you can still use **Test mode**.
2. In the Razorpay dashboard: **Account & Settings → API Keys → Generate key** (do this in **Test mode** first).
   Copy the **Key ID** (`rzp_test_…`) and the **Key Secret** (shown only once).
3. Add the keys to your Apps Script **privately** (they never go in the code or on the website):
   **Project Settings (⚙️ on the left) → Script properties → Add script property**, twice:

   | Property | Value |
   |---|---|
   | `RAZORPAY_KEY_ID` | your Key ID (`rzp_test_…`) |
   | `RAZORPAY_KEY_SECRET` | your Key Secret |

   Click **Save script properties**.
4. Back in the editor, choose the function **testRazorpay** and click **Run ▶**. The log should say
   **"Razorpay keys work ✓ (TEST mode)"**. (It creates a ₹1 test order that is never charged.)
   Then publish: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (the URL stays the same).
5. Test: on your store, add an item, go to checkout, choose **Pay online** and pay with Razorpay's test UPI/card
   (see https://razorpay.com/docs/payments/payments/test-card-details/). The order appears in the admin panel marked **Paid online**.
6. Make sure **Account & Settings → Payment capture** is set to **Automatic** (the default), so payments settle to your bank by themselves.
7. **Go live:** once KYC is approved, switch the dashboard to **Live mode**, generate live keys (`rzp_live_…`), replace the two Script properties with them,
   run **testRazorpay** again, and deploy a new version. Also add your website under **Account & Settings → Website and app details** if Razorpay asks.

How it works for customers: at checkout they pick **Pay online** or **Cash on delivery**. Online payment opens Razorpay's
secure window; the amount is calculated on your server from your website's prices (customers can't change it). Paid orders
skip the WhatsApp confirmation and arrive in the admin panel already confirmed.

If someone pays but closes the page too early, the order shows under the **Unpaid** tab — open it and tap **Check payment**.

---

## Part C — Shiprocket shipping

1. Sign up at **https://app.shiprocket.in**, complete KYC and add money to your Shiprocket wallet (shipping is deducted from it).
2. **Settings → Pickup Addresses → Add** your pickup address. Note its **nickname** (e.g. `Home`) and its **pincode**.
3. **Settings → API → Configure → Add New API User.** Use a *different* email from your main login
   (e.g. `yourname+api@gmail.com`) and set a password. Shiprocket emails you to confirm it.
4. In your Apps Script, fill in:
   ```js
   SHIPROCKET_EMAIL: 'yourname+api@gmail.com',
   SHIPROCKET_PASSWORD: 'the API user password',
   SHIPROCKET_PICKUP: 'Home',          // nickname exactly as in Shiprocket
   PICKUP_PINCODE: '452001',           // pincode of that pickup address
   ```
   Check the `PARCEL` sizes below `SETTINGS` (weight in kg and box size in cm per category) and adjust them to your real packaging — couriers charge by weight.
5. Run **setup**, then deploy a new version (**Manage deployments → ✏️ → New version → Deploy**).
6. Optional: in Shiprocket **Settings → Courier Priority**, choose how couriers are picked (cheapest, fastest, best rated).

What you get:
- **Create Shiprocket shipment** button on each order in the admin panel: books the courier (COD or prepaid automatically),
  schedules pickup and opens the **shipping label** to print. The order moves to **Packed**.
- **Update tracking** moves orders to **Shipped** / **Delivered** using the courier's live status.
- Customers see the courier, AWB number and a **Track parcel** button in **My orders**.
- The pincode checker on product pages shows real courier availability, delivery time and COD availability.

---

## Daily use
| What | How |
|---|---|
| New orders | Shown first, with an orange counter. You get an email for each order (paid orders say **PAID ONLINE**). |
| Cash-on-delivery order | Open it → **Call** or **WhatsApp** the customer to confirm → tap **Confirmed**. |
| Paid online order | Already confirmed — just pack it. |
| Ship | Pack → **Create Shiprocket shipment** → print the label and stick it on the parcel. Without Shiprocket: **Print packing slip** → **Packed** → **Shipped**. |
| Tracking | Tap **Update tracking**, or **Delivered** when you know it arrived. |
| Unpaid tab | Customers who opened online payment but didn't finish. **Check payment** confirms if they actually paid; otherwise you can **Cancelled** them. |
| Notes | Private notes per order (e.g. "deliver after 6pm"). |
| Excel | ⬇️ button downloads the current list as a CSV file (opens in Excel / Google Sheets). |
| Customers | Their **My orders** page shows the live status, payment and tracking link. |

## Good to know
- **Change password or keys:** edit `SETTINGS` in the script, run **setup** again. (No need to redeploy for settings only.)
- **Changed the script code?** Deploy → **Manage deployments** → ✏️ → Version: **New version** → Deploy. The URL stays the same.
- **Prices:** the script reads prices, coupons and delivery charges from your live website (`SITE_URL`) every few minutes, so after changing `products.js` or `config.js` give it about 5 minutes.
- **Email alerts:** a free Gmail account can send about 100 alert emails a day. Above that, orders are still saved — only the emails pause until the next day.
- **Refunds and cancellations of paid orders** are done in the Razorpay dashboard (Transactions → Payments → Refund). Cancel the shipment in Shiprocket if it was already booked.
- **Fees:** Razorpay charges about 2% per online payment (UPI on some plans is lower); Shiprocket charges per shipment plus a COD fee on cash orders. Check your current rates in each dashboard.
- The sheet is yours: you can also view, sort and filter orders directly in Google Sheets.
- Try the panel without setup: open **/admin.html#demo** (sample orders, nothing is saved).
