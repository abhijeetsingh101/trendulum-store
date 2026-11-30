# Trendulum Store

A complete, mobile-friendly online store for **clothes, watches and shoes**, styled from the Trendulum logo. Plain HTML, CSS and JavaScript — no build step, works on Vercel, Netlify, GitHub Pages or any web host.

## What shoppers can do
- Browse **30 products** with real photos across Clothes, Watches and Shoes
- **Search**, filter by category / type / price, and sort (popular, newest, price, discount)
- Open a product, **zoom the photo**, pick a size (with size guide), choose quantity, check **delivery by pincode**
- **Wishlist** (♥) and **bag** that are remembered on their device
- **Coupons** (`WELCOME10`, `TREND20`), free-delivery progress bar, savings shown
- **Checkout without an account**: name, mobile, address, state — with friendly error messages
- Pay by **cash on delivery** or **UPI** (when you add your UPI ID)
- Order confirmation, **Confirm on WhatsApp** button, and a **My orders** page
- About, Contact, FAQs, Delivery & returns, Privacy and Terms pages
- Phone-friendly bottom menu (Home · Shop · Wishlist · Bag)

## Set it up for your business (5 minutes)
Open **`config.js`** and fill in:

| Setting | What to put |
|---|---|
| `whatsapp` | Your WhatsApp number with country code, digits only, e.g. `919876543210`. Customers can then send their order to you in one tap. |
| `orderEndpoint` | *(Recommended)* A free [Formspree](https://formspree.io) form link. Every order is then **emailed to you automatically**. |
| `upiId` | Your UPI ID (e.g. `trendulum@okaxis`) to accept UPI payments. |
| `phoneDisplay`, `email`, `address` | Your contact details shown on the site. |
| `freeShippingAbove`, `shippingFee`, `codFee`, `returnDays` | Your delivery and returns rules. |
| `coupons` | Your discount codes. |

> ⚠️ Without `whatsapp` or `orderEndpoint`, orders are only saved in the shopper's browser and **you won't receive them**. Set at least one before going live.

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

## Before going live, check
- Your returns, delivery and COD promises in `config.js` match what you really offer
- Replace `[YOUR PHONE]`, `[YOUR EMAIL]` and `[YOUR BUSINESS ADDRESS]` in `config.js`
- Card payments need a payment gateway (e.g. Razorpay); this version supports COD and UPI

## Run it on your computer
Double-click `index.html`, or run `npx serve` in this folder.
