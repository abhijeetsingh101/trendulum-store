/* =========================================================
   TRENDULUM STORE SETTINGS
   Change these values to match your business.
   You don't need to touch any other file for these.
   ========================================================= */
window.STORE = {
  name: 'Trendulum',
  tagline: 'Trending clothes, watches and shoes',

  // WhatsApp number that receives orders (country code + number, digits only).
  // Example for India: '919876543210'. Leave '' to hide WhatsApp buttons.
  whatsapp: '',

  // OPTIONAL: get every order by email. Create a free form at https://formspree.io,
  // then paste its link here, e.g. 'https://formspree.io/f/abcdwxyz'. Leave '' to skip.
  orderEndpoint: '',

  // Your UPI ID for "Pay by UPI" (example: 'trendulum@okaxis'). Leave '' to hide UPI.
  upiId: '',

  phoneDisplay: '[YOUR PHONE]',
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

  // Thin announcement bar at the very top. Leave '' to hide it.
  announcement: 'Free delivery on orders above ₹999 · Use code WELCOME10 for 10% off'
};
