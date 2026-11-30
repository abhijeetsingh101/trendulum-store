/**
 * TRENDULUM ORDER BACKEND — Google Apps Script
 * --------------------------------------------
 * Paste this whole file into Extensions → Apps Script of your Google Sheet.
 *  • Stores every order in the sheet and emails you on each new order
 *  • Powers the admin panel (admin.html) and customer order tracking
 *  • Razorpay online payments (keys stay here, never on the website)
 *  • Shiprocket shipments, courier AWB, labels and tracking
 *
 * Setup: fill in the SETTINGS below, click Run ▶ on "setup", then
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Full guide: ADMIN-SETUP.md in the website folder.
 *
 * Settings are saved privately in this script when you run setup. Blank values
 * do not erase saved ones, so you can paste a newer version of this file later
 * and just run setup again.
 */
var SETTINGS = {
  ADMIN_PASSWORD: '',          // your admin panel password (8+ characters)
  NOTIFY_EMAIL: '',            // where new-order emails go ('' = your Google account email)
  SITE_URL: 'https://trendulum-store-voqn.vercel.app',  // your live website (prices are read from here)

  // Razorpay → Dashboard → Account & Settings → API Keys (use Test keys first).
  // Recommended: leave these blank and add them under Project Settings (⚙️) → Script properties
  // as RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET instead, so the keys are never in the code.
  RAZORPAY_KEY_ID: '',         // starts with rzp_test_ or rzp_live_
  RAZORPAY_KEY_SECRET: '',

  // Shiprocket → Settings → API → Add New API User (use the API user's email/password)
  SHIPROCKET_EMAIL: '',
  SHIPROCKET_PASSWORD: '',
  SHIPROCKET_PICKUP: '',       // pickup location nickname exactly as in Shiprocket → Settings → Pickup Addresses
  PICKUP_PINCODE: ''           // pincode of that pickup address
};

// Parcel size per category: weight (kg) and box size (cm). Adjust to your real packing.
var PARCEL = {
  bags: { kg: 0.8, l: 45, b: 32, h: 12 },
  watches: { kg: 0.3, l: 15, b: 10, h: 8 },
  shoes: { kg: 1.2, l: 33, b: 22, h: 13 },
  other: { kg: 0.5, l: 25, b: 20, h: 10 }
};

var STATUSES = ['Awaiting payment', 'New', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
var COLS = ['Order ID', 'Date', 'Status', 'Name', 'Phone', 'Email', 'Address', 'Landmark', 'City', 'State', 'Pincode',
  'Items', 'Items JSON', 'Subtotal', 'Discount', 'Coupon', 'Delivery', 'COD fee', 'Total', 'Payment', 'Admin note', 'Updated',
  'Payment status', 'Razorpay order', 'Razorpay payment', 'Shiprocket order', 'Shipment ID', 'AWB', 'Courier', 'Label URL', 'Tracking status'];
var C = {}; COLS.forEach(function (n, i) { C[n] = i + 1; });   // column numbers (1-based)

/* =================== setup =================== */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sh.getLastRow() === 0) sh.appendRow(COLS);
  var head = sh.getRange(1, 1, 1, COLS.length).getValues()[0];
  for (var i = 0; i < COLS.length; i++) if (head[i] !== COLS[i]) sh.getRange(1, i + 1).setValue(COLS[i]);  // adds new columns to older sheets
  sh.getRange(1, 1, 1, COLS.length).setFontWeight('bold').setBackground('#FF7F00');
  sh.setFrozenRows(1);
  var subs = ss.getSheetByName('Subscribers') || ss.insertSheet('Subscribers');
  if (subs.getLastRow() === 0) { subs.appendRow(['Email', 'Date']); subs.setFrozenRows(1); }

  var props = PropertiesService.getScriptProperties();
  Object.keys(SETTINGS).forEach(function (k) {
    var v = String(SETTINGS[k] || '').trim();
    if (!v) return;
    if (k === 'ADMIN_PASSWORD') {
      if (v.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
      props.setProperty('ADMIN_HASH', hash_(v));
    } else props.setProperty(k, v);
  });
  if (!props.getProperty('ADMIN_HASH')) throw new Error('Please set ADMIN_PASSWORD in SETTINGS at the top, then run setup again.');
  props.deleteProperty('SR_TOKEN');
  Logger.log('Setup done. Razorpay: ' + (setting_('RAZORPAY_KEY_ID') ? 'on' : 'off') + ', Shiprocket: ' + (setting_('SHIPROCKET_EMAIL') ? 'on' : 'off') +
    '. Now Deploy → New deployment (or Manage deployments → New version).');
}

/* =================== web endpoints =================== */
function doGet() {
  return json_({ ok: true, service: 'Trendulum orders', razorpay: !!setting_('RAZORPAY_KEY_ID'), shiprocket: !!setting_('SHIPROCKET_EMAIL') });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  try {
    switch (req.action) {
      // public (customers)
      case 'info': return json_({ ok: true, razorpay: !!setting_('RAZORPAY_KEY_ID'), shiprocket: !!setting_('SHIPROCKET_EMAIL') });
      case 'create': return json_(createOrder_(req.order));
      case 'pay_start': return json_(payStart_(req.order));
      case 'pay_verify': return json_(payVerify_(req));
      case 'track': return json_(track_(req.id, req.phone));
      case 'serviceability': return json_(serviceability_(req.pincode, req.cod));
      case 'subscribe': return json_(subscribe_(req.email));
      // admin
      case 'login': requireAdmin_(req.key); return json_({ ok: true, razorpay: !!setting_('RAZORPAY_KEY_ID'), shiprocket: !!setting_('SHIPROCKET_EMAIL') });
      case 'list': requireAdmin_(req.key); return json_(list_());
      case 'update': requireAdmin_(req.key); return json_(update_(req.id, req.status, req.note));
      case 'pay_check': requireAdmin_(req.key); return json_(payCheck_(req.id));
      case 'ship': requireAdmin_(req.key); return json_(ship_(req.id));
      case 'track_ship': requireAdmin_(req.key); return json_(trackShip_(req.id));
      default: return json_({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/* =================== prices (read from the live site) =================== */
function catalog_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('catalog');
  if (hit) return JSON.parse(hit);
  var base = String(setting_('SITE_URL') || '').replace(/\/+$/, '');
  if (!base) throw new Error('SITE_URL is not set');
  var win = {};
  ['config.js', 'products.js'].forEach(function (f) {
    var r = UrlFetchApp.fetch(base + '/' + f + '?v=' + Date.now(), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Could not read ' + f + ' from the website');
    (new Function('window', r.getContentText()))(win);
  });
  var cat = { store: win.STORE, products: {} };
  (win.PRODUCTS || []).forEach(function (p) { cat.products[p.id] = { name: p.name, price: p.price, cat: p.cat, sizes: p.sizes }; });
  cache.put('catalog', JSON.stringify(cat), 300);
  return cat;
}

// Recomputes the order on the server so nobody can change prices in their browser.
function price_(o, method) {
  var cat = catalog_(), S = cat.store || {};
  if (!o || !o.items || !o.items.length || o.items.length > 30) throw new Error('Your bag is empty');
  var items = o.items.map(function (i) {
    var p = cat.products[String(i.id)];
    if (!p) throw new Error('A product in your bag is no longer available. Please refresh the page.');
    var qty = Math.max(1, Math.min(10, Math.floor(Number(i.qty) || 1)));
    var size = p.sizes && p.sizes.indexOf(i.size) >= 0 ? i.size : (p.sizes || ['One size'])[0];
    return { id: String(i.id), name: p.name, size: size, qty: qty, price: p.price, cat: p.cat };
  });
  var sub = items.reduce(function (a, i) { return a + i.price * i.qty; }, 0);
  var code = String(o.coupon || '').toUpperCase(), c = S.coupons && S.coupons[code], disc = 0;
  if (c && sub >= (c.minOrder || 0)) disc = Math.round(sub * c.percent / 100); else code = '';
  var after = sub - disc;
  var ship = after >= (S.freeShippingAbove || 0) ? 0 : (S.shippingFee || 0);
  var fee = method === 'cod' ? (S.codFee || 0) : 0;
  return { items: items, sub: sub, disc: disc, coupon: code, ship: ship, fee: fee, total: after + ship + fee };
}

/* =================== orders =================== */
function validCustomer_(o) {
  if (!o || !/^TR[0-9]{6}-[A-Z0-9]{4}$/.test(String(o.id || ''))) throw new Error('Bad order id');
  var c = o.customer || {};
  if (!/^[6-9][0-9]{9}$/.test(String(c.phone || ''))) throw new Error('Please enter a valid 10-digit mobile number');
  if (!/^[1-9][0-9]{5}$/.test(String(c.pincode || ''))) throw new Error('Please enter a valid pincode');
  if (!String(c.name || '').trim() || !String(c.address || '').trim()) throw new Error('Please fill in your name and address');
  return c;
}

function appendOrder_(o, t, status, paymentLabel, payStatus) {
  var c = o.customer, now = new Date();
  var itemsText = t.items.map(function (i) { return clip_(i.name, 80) + ' (' + clip_(i.size, 20) + ') x' + i.qty; }).join('\n');
  var row = [];
  row[C['Order ID'] - 1] = o.id; row[C['Date'] - 1] = now; row[C['Status'] - 1] = status;
  row[C['Name'] - 1] = clip_(c.name, 80); row[C['Phone'] - 1] = "'" + c.phone; row[C['Email'] - 1] = clip_(c.email, 120);
  row[C['Address'] - 1] = clip_(c.address, 300); row[C['Landmark'] - 1] = clip_(c.landmark, 120); row[C['City'] - 1] = clip_(c.city, 80);
  row[C['State'] - 1] = clip_(c.state, 60); row[C['Pincode'] - 1] = "'" + c.pincode; row[C['Items'] - 1] = itemsText;
  row[C['Items JSON'] - 1] = JSON.stringify(t.items); row[C['Subtotal'] - 1] = t.sub; row[C['Discount'] - 1] = t.disc;
  row[C['Coupon'] - 1] = t.coupon; row[C['Delivery'] - 1] = t.ship; row[C['COD fee'] - 1] = t.fee; row[C['Total'] - 1] = t.total;
  row[C['Payment'] - 1] = paymentLabel; row[C['Admin note'] - 1] = ''; row[C['Updated'] - 1] = now; row[C['Payment status'] - 1] = payStatus;
  for (var k = 0; k < COLS.length; k++) if (row[k] === undefined) row[k] = '';
  sheet_().appendRow(row);
  return itemsText;
}

function createOrder_(o) {
  validCustomer_(o);
  var t = price_(o, 'cod'), itemsText;
  withLock_(function () {
    if (findRow_(sheet_(), o.id)) { itemsText = null; return; }
    itemsText = appendOrder_(o, t, 'New', 'Cash on delivery', 'COD');
  });
  if (itemsText) notify_(o.id, o.customer, t, itemsText, 'Cash on delivery — collect ₹' + t.total);
  return { ok: true, id: o.id, total: t.total, duplicate: !itemsText };
}

/* =================== Razorpay =================== */
function rzp_(method, path, body) {
  var id = setting_('RAZORPAY_KEY_ID'), secret = setting_('RAZORPAY_KEY_SECRET');
  if (!id || !secret) throw new Error('Online payment is not set up yet');
  var opts = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Basic ' + Utilities.base64Encode(id + ':' + secret) } };
  if (body) { opts.contentType = 'application/json'; opts.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch('https://api.razorpay.com/v1' + path, opts), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) { /* ignore */ }
  var code = r.getResponseCode();
  if (code === 401) throw new Error('Online payment is unavailable: Razorpay rejected the API keys. Please pay with cash on delivery.');
  if (code >= 300) throw new Error('Razorpay: ' + ((j.error && j.error.description) || 'request failed (' + code + ')'));
  return j;
}

// Run this from the Apps Script editor to check your Razorpay keys (creates a ₹1 order that is never charged).
function testRazorpay() {
  var o = rzp_('post', '/orders', { amount: 100, currency: 'INR', receipt: 'keycheck-' + Date.now() });
  Logger.log('Razorpay keys work ✓ (' + (setting_('RAZORPAY_KEY_ID').indexOf('rzp_live_') === 0 ? 'LIVE' : 'TEST') + ' mode). Test order: ' + o.id);
}

function payStart_(o) {
  validCustomer_(o);
  var t = price_(o, 'online'), sh = sheet_(), r = findRow_(sh, o.id);
  if (!(t.total >= 1)) throw new Error('Order total must be at least ₹1 for online payment');  // Razorpay minimum: 100 paise
  if (r) {
    var row = rowObj_(sh, r);
    if (row['Payment status'] === 'Paid') throw new Error('This order is already paid');
    if (row['Payment status'] === 'COD') throw new Error('This order was already placed as cash on delivery');
    if (row['Razorpay order'] && Number(row['Total']) === t.total) return { ok: true, keyId: setting_('RAZORPAY_KEY_ID'), rzpOrderId: row['Razorpay order'], amount: t.total * 100, total: t.total };
  }
  var ro = rzp_('post', '/orders', { amount: t.total * 100, currency: 'INR', receipt: o.id, notes: { order_id: o.id, phone: o.customer.phone } });
  withLock_(function () {
    var rr = findRow_(sh, o.id);
    if (!rr) { appendOrder_(o, t, 'Awaiting payment', 'Online (Razorpay)', 'Unpaid'); rr = findRow_(sh, o.id); }
    sh.getRange(rr, C['Razorpay order']).setValue(ro.id);
    sh.getRange(rr, C['Total']).setValue(t.total);
  });
  return { ok: true, keyId: setting_('RAZORPAY_KEY_ID'), rzpOrderId: ro.id, amount: t.total * 100, total: t.total };
}

function payVerify_(req) {
  if (!req.razorpay_order_id || !req.razorpay_payment_id || !req.razorpay_signature) throw new Error('Missing payment details');
  var sh = sheet_(), r = findRow_(sh, String(req.id || ''));
  if (!r) throw new Error('Order not found');
  var row = rowObj_(sh, r);
  if (row['Payment status'] === 'Paid') return { ok: true, already: true };
  if (!row['Razorpay order'] || row['Razorpay order'] !== req.razorpay_order_id) throw new Error('Payment does not match this order');
  var expected = hex_(Utilities.computeHmacSha256Signature(req.razorpay_order_id + '|' + req.razorpay_payment_id, setting_('RAZORPAY_KEY_SECRET')));
  if (expected !== String(req.razorpay_signature || '')) throw new Error('Payment could not be verified');
  markPaid_(sh, r, req.razorpay_payment_id);
  return { ok: true };
}

function markPaid_(sh, r, paymentId) {
  withLock_(function () {
    sh.getRange(r, C['Payment status']).setValue('Paid');
    sh.getRange(r, C['Razorpay payment']).setValue(paymentId);
    if (rowObj_(sh, r)['Status'] === 'Awaiting payment') sh.getRange(r, C['Status']).setValue('New');
    sh.getRange(r, C['Updated']).setValue(new Date());
  });
  var o = rowObj_(sh, r);
  notify_(o['Order ID'], { name: o['Name'], phone: String(o['Phone']), email: o['Email'], address: o['Address'], landmark: o['Landmark'], city: o['City'], state: o['State'], pincode: String(o['Pincode']) },
    { total: o['Total'] }, o['Items'], 'PAID ONLINE ₹' + o['Total'] + ' (Razorpay ' + paymentId + ') — nothing to collect');
}

// Admin: ask Razorpay whether an "Awaiting payment" order was actually paid (e.g. customer closed the page).
function payCheck_(id) {
  var sh = sheet_(), r = findRow_(sh, String(id || ''));
  if (!r) throw new Error('Order not found');
  var row = rowObj_(sh, r);
  if (row['Payment status'] === 'Paid') return { ok: true, paid: true };
  if (!row['Razorpay order']) return { ok: true, paid: false };
  var pays = rzp_('get', '/orders/' + row['Razorpay order'] + '/payments').items || [];
  var good = pays.filter(function (p) { return p.status === 'captured' || p.status === 'authorized'; })[0];
  if (good) { markPaid_(sh, r, good.id); return { ok: true, paid: true, status: good.status }; }
  return { ok: true, paid: false, attempts: pays.length };
}

/* =================== Shiprocket =================== */
function sr_(method, path, body, retried) {
  var token = srToken_();
  var opts = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token } };
  if (body) { opts.contentType = 'application/json'; opts.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch('https://apiv2.shiprocket.in/v1/external' + path, opts), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) { /* ignore */ }
  if (r.getResponseCode() === 401 && !retried) { PropertiesService.getScriptProperties().deleteProperty('SR_TOKEN'); return sr_(method, path, body, true); }
  if (r.getResponseCode() >= 300) {
    var msg = j.message || '';
    if (j.errors) msg += ' ' + Object.keys(j.errors).map(function (k) { return k + ': ' + [].concat(j.errors[k]).join(', '); }).join('; ');
    throw new Error('Shiprocket: ' + (msg.trim() || 'request failed (' + r.getResponseCode() + ')'));
  }
  return j;
}
function srToken_() {
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty('SR_TOKEN');
  if (saved) { var s = JSON.parse(saved); if (s.exp > Date.now()) return s.t; }
  var email = setting_('SHIPROCKET_EMAIL'), pass = setting_('SHIPROCKET_PASSWORD');
  if (!email || !pass) throw new Error('Shiprocket is not set up yet');
  var r = UrlFetchApp.fetch('https://apiv2.shiprocket.in/v1/external/auth/login', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify({ email: email, password: pass }) });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { /* ignore */ }
  if (!j.token) throw new Error('Shiprocket login failed — check the API user email and password');
  props.setProperty('SR_TOKEN', JSON.stringify({ t: j.token, exp: Date.now() + 8 * 24 * 3600e3 }));  // token lasts 10 days
  return j.token;
}

function parcel_(items) {
  var kg = 0, l = 0, b = 0, h = 0;
  items.forEach(function (i) { var p = PARCEL[i.cat] || PARCEL.other; kg += p.kg * i.qty; l = Math.max(l, p.l); b = Math.max(b, p.b); h += p.h * i.qty; });
  return { weight: Math.max(0.1, Math.round(kg * 100) / 100), length: l || 25, breadth: b || 20, height: Math.min(h || 10, 100) };
}

function ship_(id) {
  if (!setting_('SHIPROCKET_PICKUP')) throw new Error('Set SHIPROCKET_PICKUP (your pickup location nickname) first');
  var sh = sheet_(), r = findRow_(sh, String(id || ''));
  if (!r) throw new Error('Order not found');
  var o = rowObj_(sh, r);
  if (o['AWB']) return { ok: true, awb: String(o['AWB']).replace(/^'/, ''), courier: o['Courier'], label: o['Label URL'], already: true };
  if (o['Status'] === 'Awaiting payment') throw new Error('This order is not paid yet');
  if (o['Status'] === 'Cancelled') throw new Error('This order is cancelled');
  var items = JSON.parse(o['Items JSON'] || '[]'), cod = o['Payment status'] !== 'Paid';
  var name = String(o['Name']).trim().split(/\s+/), dims = parcel_(items);
  var date = Utilities.formatDate(o['Date'] instanceof Date ? o['Date'] : new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
  var shipmentId = o['Shipment ID'];
  if (!shipmentId) {
    var res = sr_('post', '/orders/create/adhoc', {
      order_id: o['Order ID'], order_date: date, pickup_location: setting_('SHIPROCKET_PICKUP'),
      billing_customer_name: name[0], billing_last_name: name.slice(1).join(' ') || '.',
      billing_address: String(o['Address']).slice(0, 190), billing_address_2: String(o['Landmark'] || ''),
      billing_city: o['City'], billing_pincode: String(o['Pincode']).replace(/\D/g, ''), billing_state: o['State'], billing_country: 'India',
      billing_email: o['Email'] || setting_('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail(),
      billing_phone: String(o['Phone']).replace(/\D/g, '').slice(-10), shipping_is_billing: true,
      order_items: items.map(function (i) { var sized = i.size && i.size !== 'One size'; return { name: i.name + (sized ? ' (' + i.size + ')' : ''), sku: i.id + (sized ? '-' + String(i.size).replace(/\s+/g, '') : ''), units: i.qty, selling_price: i.price }; }),
      payment_method: cod ? 'COD' : 'Prepaid',
      shipping_charges: Number(o['Delivery']) || 0, transaction_charges: Number(o['COD fee']) || 0, total_discount: Number(o['Discount']) || 0,
      sub_total: Number(o['Subtotal']) || 0, length: dims.length, breadth: dims.breadth, height: dims.height, weight: dims.weight
    });
    shipmentId = res.shipment_id;
    if (!shipmentId) throw new Error('Shiprocket did not return a shipment — open Shiprocket to check the order');
    withLock_(function () { sh.getRange(r, C['Shiprocket order']).setValue(res.order_id); sh.getRange(r, C['Shipment ID']).setValue(shipmentId); });
  }
  // Courier (Shiprocket picks one using your courier priority), pickup and label.
  var awbRes = sr_('post', '/courier/assign/awb', { shipment_id: shipmentId });
  var d = (awbRes.response && awbRes.response.data) || {};
  if (!d.awb_code) throw new Error('Shiprocket created the order but could not assign a courier yet: ' + (awbRes.message || 'try again or assign it in Shiprocket'));
  var label = '';
  try { sr_('post', '/courier/generate/pickup', { shipment_id: [shipmentId] }); } catch (e) { /* pickup can also be scheduled in Shiprocket */ }
  try { label = sr_('post', '/courier/generate/label', { shipment_id: [shipmentId] }).label_url || ''; } catch (e) { /* label can be downloaded in Shiprocket */ }
  withLock_(function () {
    sh.getRange(r, C['AWB']).setValue("'" + d.awb_code); sh.getRange(r, C['Courier']).setValue(d.courier_name || '');
    sh.getRange(r, C['Label URL']).setValue(label); sh.getRange(r, C['Tracking status']).setValue('Pickup scheduled');
    if (['New', 'Confirmed'].indexOf(rowObj_(sh, r)['Status']) >= 0) sh.getRange(r, C['Status']).setValue('Packed');
    sh.getRange(r, C['Updated']).setValue(new Date());
  });
  return { ok: true, awb: String(d.awb_code), courier: d.courier_name || '', label: label, shipmentId: shipmentId };
}

function trackShip_(id) {
  var sh = sheet_(), r = findRow_(sh, String(id || ''));
  if (!r) throw new Error('Order not found');
  var o = rowObj_(sh, r), awb = String(o['AWB'] || '').replace(/^'/, '');
  if (!awb) throw new Error('No shipment yet');
  var j = sr_('get', '/courier/track/awb/' + encodeURIComponent(awb));
  var td = j.tracking_data || {}, st = String(((td.shipment_track || [])[0] || {}).current_status || td.shipment_status_text || '');
  var newStatus = /deliver/i.test(st) && !/undeliver|out for/i.test(st) ? 'Delivered' : (/transit|picked|shipped|out for delivery|dispatch/i.test(st) ? 'Shipped' : '');
  withLock_(function () {
    sh.getRange(r, C['Tracking status']).setValue(st);
    if (newStatus && o['Status'] !== 'Cancelled' && STATUSES.indexOf(newStatus) > STATUSES.indexOf(o['Status'])) sh.getRange(r, C['Status']).setValue(newStatus);
    sh.getRange(r, C['Updated']).setValue(new Date());
  });
  return { ok: true, tracking: st, status: rowObj_(sh, r)['Status'] };
}

function serviceability_(pincode, cod) {
  pincode = String(pincode || '');
  if (!/^[1-9][0-9]{5}$/.test(pincode)) throw new Error('Bad pincode');
  if (!setting_('SHIPROCKET_EMAIL') || !setting_('PICKUP_PINCODE')) return { ok: false, error: 'not set up' };
  var cache = CacheService.getScriptCache(), key = 'svc_' + pincode + (cod ? '_c' : '');
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var j = sr_('get', '/courier/serviceability/?pickup_postcode=' + setting_('PICKUP_PINCODE') + '&delivery_postcode=' + pincode + '&weight=1&cod=' + (cod ? 1 : 0));
  var list = (j.data && j.data.available_courier_companies) || [];
  var days = list.map(function (c) { return Number(c.estimated_delivery_days); }).filter(function (n) { return n > 0; });
  var out = { ok: true, available: list.length > 0, cod: list.some(function (c) { return Number(c.cod) === 1; }), days: days.length ? Math.min.apply(null, days) : null };
  cache.put(key, JSON.stringify(out), 21600);
  return out;
}

/* =================== admin & customer views =================== */
function track_(id, phone) {
  var sh = sheet_(), r = findRow_(sh, String(id || ''));
  if (!r) return { ok: false, error: 'Order not found' };
  var o = rowObj_(sh, r);
  if (String(o['Phone']).replace(/\D/g, '').slice(-10) !== String(phone || '').replace(/\D/g, '').slice(-10)) return { ok: false, error: 'Order not found' };
  var awb = String(o['AWB'] || '').replace(/^'/, '');
  return { ok: true, id: o['Order ID'], status: o['Status'], payment: o['Payment status'], awb: awb, courier: o['Courier'], tracking: o['Tracking status'],
    trackUrl: awb ? 'https://shiprocket.co/tracking/' + encodeURIComponent(awb) : '' };
}

function list_() {
  var flags = { razorpay: !!setting_('RAZORPAY_KEY_ID'), shiprocket: !!setting_('SHIPROCKET_EMAIL') };
  var sh = sheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return { ok: true, orders: [], razorpay: flags.razorpay, shiprocket: flags.shiprocket };
  var rows = sh.getRange(2, 1, n, COLS.length).getValues();
  var orders = rows.filter(function (r) { return r[0]; }).map(function (r) {
    var g = function (name) { return r[C[name] - 1]; }, items = [];
    try { items = JSON.parse(g('Items JSON') || '[]'); } catch (e) { /* ignore */ }
    var iso = function (v) { return v instanceof Date ? v.toISOString() : v; };
    return {
      id: g('Order ID'), date: iso(g('Date')), status: g('Status'),
      customer: { name: g('Name'), phone: String(g('Phone')).replace(/\D/g, '').slice(-10), email: g('Email'), address: g('Address'), landmark: g('Landmark'),
        city: g('City'), state: g('State'), pincode: String(g('Pincode')).replace(/\D/g, '') },
      items: items, sub: g('Subtotal'), disc: g('Discount'), coupon: g('Coupon'), ship: g('Delivery'), fee: g('COD fee'), total: g('Total'),
      pay: g('Payment'), payStatus: g('Payment status') || (g('Payment') === 'Cash on delivery' ? 'COD' : ''), rzpPayment: g('Razorpay payment'),
      note: g('Admin note'), updated: iso(g('Updated')), awb: String(g('AWB') || '').replace(/^'/, ''), courier: g('Courier'), label: g('Label URL'),
      tracking: g('Tracking status'), shipmentId: g('Shipment ID')
    };
  });
  orders.reverse();
  return { ok: true, orders: orders, razorpay: flags.razorpay, shiprocket: flags.shiprocket };
}

function update_(id, status, note) {
  if (status && STATUSES.indexOf(status) < 0) throw new Error('Bad status');
  withLock_(function () {
    var sh = sheet_(), r = findRow_(sh, String(id || ''));
    if (!r) throw new Error('Order not found');
    if (status) sh.getRange(r, C['Status']).setValue(status);
    if (typeof note === 'string') sh.getRange(r, C['Admin note']).setValue(clip_(note, 1000));
    sh.getRange(r, C['Updated']).setValue(new Date());
  });
  return { ok: true };
}

function subscribe_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Bad email');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Subscribers') || ss.insertSheet('Subscribers');
  var existing = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; }) : [];
  if (existing.indexOf(email) < 0) sh.appendRow([email, new Date()]);
  return { ok: true };
}

/* =================== helpers =================== */
function setting_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function sheet_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Orders');
  if (!sh) throw new Error('Run setup first');
  return sh;
}
function rowObj_(sh, r) {
  var v = sh.getRange(r, 1, 1, COLS.length).getValues()[0], o = {};
  COLS.forEach(function (n, i) { o[n] = v[i]; });
  return o;
}
function findRow_(sh, id) {
  if (!id || sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function requireAdmin_(key) {
  var h = setting_('ADMIN_HASH');
  if (!h) throw new Error('Run setup first');
  if (!key || hash_(String(key)) !== h) { Utilities.sleep(800); throw new Error('Wrong admin password'); }
}
function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'trendulum:' + s, Utilities.Charset.UTF_8));
}
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join(''); }
function notify_(id, c, t, itemsText, payLine) {
  try {
    var to = setting_('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
    if (!to) return;
    MailApp.sendEmail(to, '🛍️ New Trendulum order ' + id + ' — ₹' + num_(t.total),
      'New order ' + id + '\n\n' + itemsText + '\n\n' + payLine +
      '\n\nCustomer: ' + c.name + '\nPhone: ' + String(c.phone).replace(/\D/g, '') + (c.email ? '\nEmail: ' + c.email : '') +
      '\nAddress: ' + c.address + (c.landmark ? ', ' + c.landmark : '') + ', ' + c.city + ', ' + c.state + ' – ' + String(c.pincode).replace(/\D/g, '') +
      '\n\nOpen your admin panel to confirm and ship the order.');
  } catch (e) { /* email quota reached: the order is still saved in the sheet */ }
}
function clip_(v, n) { return String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, n); }
function num_(v) { var x = Number(v); return isFinite(x) ? Math.round(x) : 0; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
