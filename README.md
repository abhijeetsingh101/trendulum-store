# Trendulum Store

A complete, mobile-friendly online store for **bags, watches and shoes** with a sharp, line-based layout in the Trendulum logo colours (flame orange, amber and charcoal) and a swinging-pendulum theme. **Online payments with Razorpay** (UPI, cards, netbanking, wallets) plus **cash on delivery**, and **Shiprocket** shipping. Plain HTML, CSS and JavaScript — no build step, works on Vercel, Netlify, GitHub Pages or any web host.

## What shoppers can do
- Browse **27 products** with real photos: 7 bags (your own photos in `assets/products/`), 10 watches and 10 shoes
- **Search**, filter by category / type / price, and sort (popular, newest, price, discount)
- Open a product, **zoom the photo**, pick a size (with size guide), choose quantity, check **delivery by pincode**
- **Wishlist** (♥) and **bag** that are remembered on their device
- **Coupons** (`WELCOME10`, `TREND20`), free-delivery progress bar, savings shown
- **Checkout without an account**: name, mobile, address, state — with friendly error messages
- **Pay online (Razorpay) or cash on delivery** — amounts are recalculated on your private backend, secret keys never touch the website
- **Shiprocket shipping**: one-tap shipment + courier + label from the admin panel, live tracking for customers, real pincode serviceability
- **WhatsApp ordering**: placing an order opens WhatsApp with the full order for the customer to send you, plus chat buttons on every page
- Order confirmation page and a **My orders** page with live order status
- **Admin panel** at `/admin.html`: see every order, call/WhatsApp customers, change status, notes, packing slips, Excel export — orders are stored in your own Google Sheet (see **ADMIN-SETUP.md**)
- About, Contact, FAQs, Delivery & returns, Privacy and Terms pages
- Phone-friendly bottom menu (Home · Shop · Wishlist · Bag)

## Set it up for your business (5 minutes)
Open **`config.js`** and fill in:

| Setting | What to put |
|---|---|
| `whatsapp` | *(Optional)* A WhatsApp number to switch on WhatsApp order confirmation and chat buttons. Country code + number, digits only. Leave `''` to turn WhatsApp off. Currently on. |
| `payments` | `{ online: true, cod: true }` — which payment options to offer. Online appears only once Razorpay keys are added to the backend. |
| `orderEndpoint` | **Required to receive orders.** Your Google Apps Script web app link — see **ADMIN-SETUP.md**. Orders then go to your Google Sheet + admin panel, and you get an email for each. |
| `email`, `address` | Your contact details shown on the site. |
| `freeShippingAbove`, `shippingFee`, `codFee`, `returnDays` | Your delivery and returns rules. |
| `coupons` | Your discount codes. |

> ⚠️ **Important:** until `orderEndpoint` is set, orders are only saved in the shopper's browser and **you won't receive them**. Follow **ADMIN-SETUP.md** first.

## Products
Edit **`products.js`**. Each product has a name, price, MRP, sizes, colour, description and photo.
- **Prices are samples** — change them to your own.
- Photos are free-to-use images from [Unsplash](https://unsplash.com/license). To use your own photo, put it in `assets/products/` and set `img: 'assets/products/your-photo.jpg'`.

## Files
| File | What it is |
|---|---|
| `index.html` | Page frame (header, footer, menus) |
| `style.css` | Colours, fonts and layout |
| `app.js` | Store engine: pages, cart, wishlist, checkout, orders |
| `config.js` | **Your store settings** |
| `products.js` | **Your products** |
| `assets/` | Logo and flame icon |
| `admin.html`, `admin.js`, `admin.css` | Order admin panel |
| `apps-script/Code.gs` | Order database script for your Google Sheet |
| `ADMIN-SETUP.md` | Step-by-step setup: order sheet, Razorpay, Shiprocket |

## Before going live, check
- Your returns, delivery and COD promises in `config.js` match what you really offer
- Replace `[YOUR EMAIL]` and `[YOUR BUSINESS ADDRESS]` in `config.js`

## Run it on your computer
Double-click `index.html`, or run `npx serve` in this folder.
