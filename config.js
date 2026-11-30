/* =========================================================
   TRENDULUM STORE SETTINGS
   Change these values to match your business.
   ========================================================= */
window.STORE = {
  name: 'Trendulum',
  tagline: 'Trending bags, watches and shoes',

  // WhatsApp number that receives and confirms orders (country code + number,
  // digits only, e.g. '919876543210'). Leave '' to turn all WhatsApp buttons off.
  whatsapp: '918269398788',

  // ORDER DATABASE (admin panel): paste your Google Apps Script Web app link here,
  // e.g. 'https://script.google.com/macros/s/AKfy.../exec'. See ADMIN-SETUP.md.
  // Until this is set, orders are only saved in the customer's browser.
  orderEndpoint: 'https://script.google.com/macros/s/AKfycbxNqFfWFbB8zjc1Fp5BceO44Y_lq736u1ZhoathiGCF0llmV9dSmgMAe5a4BLmigomp/exec',

  // How customers can pay. online = UPI / cards / netbanking through Razorpay.
  // Online payment appears only after you add your Razorpay keys to the order
  // backend (apps-script/Code.gs, see ADMIN-SETUP.md). Keys never go in this file.
  payments: { online: true, cod: true },

  email: '[YOUR EMAIL]',
  address: '[YOUR BUSINESS ADDRESS]',
  supportHours: 'Mon–Sat, 10am–7pm',

  currency: '₹',
  freeShippingAbove: 999,   // orders at or above this get free delivery
  shippingFee: 79,          // delivery charge below that amount
  codFee: 0,                // extra charge for cash on delivery (0 = none)
  returnDays: 7,
  deliveryDays: '3–7 business days',

  // Discount codes shoppers can type in the bag. percent = % off the items.
  coupons: {
    WELCOME10: { percent: 10, minOrder: 0, label: '10% off your first order' },
    TREND20: { percent: 20, minOrder: 4999, label: '20% off orders above ₹4,999' }
  },

  // Scrolling black bar at the very top. Leave [] to hide it.
  announcements: ['Cash on delivery across India', 'Free delivery above ₹999', 'Use code WELCOME10 for 10% off', 'Orders confirmed on WhatsApp'],

  // Scrolling black bar above the footer.
  promises: ['Cash on delivery available', 'Free delivery above ₹999', '7-day easy returns', 'Shipping across India']
};
