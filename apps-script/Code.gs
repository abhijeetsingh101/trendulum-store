/**
 * TRENDULUM ORDER BACKEND — Google Apps Script
 * --------------------------------------------
 * Paste this whole file into Extensions → Apps Script of a Google Sheet.
 * It stores every order in the sheet, emails you on each new order,
 * and powers the admin panel (admin.html) and customer order tracking.
 *
 * Setup (once):
 *   1. Change ADMIN_PASSWORD below to your own secret password.
 *   2. Click Run ▶ on "setup" and allow the permissions.
 *   3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → Deploy.
 *   4. Copy the Web app URL into config.js → orderEndpoint.
 * Full guide: ADMIN-SETUP.md in the website folder.
 */

// ⬇️ CHANGE THIS before running setup. Use 8+ characters. Never share it.
var ADMIN_PASSWORD = 'change-me-please';

// Email that receives "new order" alerts. Leave '' to use your Google account email.
var NOTIFY_EMAIL = '';

var STATUSES = ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
var ORDER_COLS = ['Order ID', 'Date', 'Status', 'Name', 'Phone', 'Email', 'Address', 'Landmark', 'City', 'State', 'Pincode',
  'Items', 'Items JSON', 'Subtotal', 'Discount', 'Coupon', 'Delivery', 'COD fee', 'Total', 'Payment', 'Admin note', 'Updated'];

/* ---------- one-time setup ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sh.getLastRow() === 0) {
    sh.appendRow(ORDER_COLS);
    sh.getRange(1, 1, 1, ORDER_COLS.length).setFontWeight('bold').setBackground('#FF7F00');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('dd mmm yyyy, hh:mm');
  }
  var subs = ss.getSheetByName('Subscribers') || ss.insertSheet('Subscribers');
  if (subs.getLastRow() === 0) { subs.appendRow(['Email', 'Date']); subs.setFrozenRows(1); }
  if (ADMIN_PASSWORD === 'change-me-please' || ADMIN_PASSWORD.length < 8) {
    throw new Error('Please change ADMIN_PASSWORD at the top of the script to your own password (8+ characters), then run setup again.');
  }
  PropertiesService.getScriptProperties().setProperty('ADMIN_HASH', hash_(ADMIN_PASSWORD));
  Logger.log('Setup done. Now deploy as a Web app (Deploy → New deployment).');
}

/* ---------- web endpoints ---------- */
function doGet() {
  return json_({ ok: true, service: 'Trendulum orders', time: new Date().toISOString() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  try {
    switch (req.action) {
      case 'create': return json_(createOrder_(req.order));
      case 'track': return json_(track_(req.id, req.phone));
      case 'subscribe': return json_(subscribe_(req.email));
      case 'login': requireAdmin_(req.key); return json_({ ok: true });
      case 'list': requireAdmin_(req.key); return json_(list_());
      case 'update': requireAdmin_(req.key); return json_(update_(req.id, req.status, req.note));
      default: return json_({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/* ---------- actions ---------- */
function createOrder_(o) {
  if (!o || !o.id || !o.customer || !o.items || !o.items.length) throw new Error('Missing order details');
  var c = o.customer;
  if (!/^TR[0-9]{6}-[A-Z0-9]{4}$/.test(o.id)) throw new Error('Bad order id');
  if (!/^[6-9][0-9]{9}$/.test(String(c.phone || ''))) throw new Error('Bad phone');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_();
    if (findRow_(sh, o.id)) return { ok: true, id: o.id, duplicate: true };  // retries are safe
    var items = o.items.slice(0, 50).map(function (i) { return clip_(i.name, 80) + ' (' + clip_(i.size, 20) + ') x' + num_(i.qty); }).join('\n');
    var now = new Date();
    sh.appendRow([o.id, now, 'New', clip_(c.name, 80), "'" + c.phone, clip_(c.email, 120), clip_(c.address, 300), clip_(c.landmark, 120),
      clip_(c.city, 80), clip_(c.state, 60), "'" + clip_(c.pincode, 6), items, JSON.stringify(o.items.slice(0, 50)).slice(0, 45000),
      num_(o.sub), num_(o.disc), clip_(o.coupon, 20), num_(o.ship), num_(o.fee), num_(o.total), 'Cash on delivery', '', now]);
  } finally { lock.releaseLock(); }
  notify_(o, items);
  return { ok: true, id: o.id };
}

function track_(id, phone) {
  var sh = sheet_(), r = findRow_(sh, String(id || ''));
  if (!r) return { ok: false, error: 'Order not found' };
  var row = sh.getRange(r, 1, 1, ORDER_COLS.length).getValues()[0];
  if (String(row[4]).replace(/\D/g, '').slice(-10) !== String(phone || '').replace(/\D/g, '').slice(-10)) return { ok: false, error: 'Order not found' };
  return { ok: true, id: row[0], status: row[2], updated: row[21] };
}

function list_() {
  var sh = sheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return { ok: true, orders: [] };
  var rows = sh.getRange(2, 1, n, ORDER_COLS.length).getValues();
  var orders = rows.filter(function (r) { return r[0]; }).map(function (r) {
    var items = [];
    try { items = JSON.parse(r[12] || '[]'); } catch (e) { /* ignore */ }
    return {
      id: r[0], date: r[1] instanceof Date ? r[1].toISOString() : r[1], status: r[2],
      customer: { name: r[3], phone: String(r[4]).replace(/\D/g, '').slice(-10), email: r[5], address: r[6], landmark: r[7], city: r[8], state: r[9], pincode: String(r[10]).replace(/\D/g, '') },
      items: items, sub: r[13], disc: r[14], coupon: r[15], ship: r[16], fee: r[17], total: r[18], pay: r[19], note: r[20],
      updated: r[21] instanceof Date ? r[21].toISOString() : r[21]
    };
  });
  orders.reverse();
  return { ok: true, orders: orders };
}

function update_(id, status, note) {
  if (status && STATUSES.indexOf(status) < 0) throw new Error('Bad status');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_(), r = findRow_(sh, String(id || ''));
    if (!r) throw new Error('Order not found');
    if (status) sh.getRange(r, 3).setValue(status);
    if (typeof note === 'string') sh.getRange(r, 21).setValue(clip_(note, 1000));
    sh.getRange(r, 22).setValue(new Date());
  } finally { lock.releaseLock(); }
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

/* ---------- helpers ---------- */
function sheet_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Orders');
  if (!sh) throw new Error('Run setup first');
  return sh;
}
function findRow_(sh, id) {
  if (!id || sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function requireAdmin_(key) {
  var h = PropertiesService.getScriptProperties().getProperty('ADMIN_HASH');
  if (!h) throw new Error('Run setup first');
  if (!key || hash_(String(key)) !== h) { Utilities.sleep(800); throw new Error('Wrong admin password'); }
}
function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'trendulum:' + s, Utilities.Charset.UTF_8));
}
function notify_(o, items) {
  try {
    var to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    if (!to) return;
    var c = o.customer;
    MailApp.sendEmail(to, '🛍️ New Trendulum order ' + o.id + ' — ₹' + num_(o.total),
      'New order ' + o.id + '\n\n' + items + '\n\nTotal to collect (cash on delivery): ₹' + num_(o.total) +
      '\n\nCustomer: ' + c.name + '\nPhone: ' + c.phone + (c.email ? '\nEmail: ' + c.email : '') +
      '\nAddress: ' + c.address + (c.landmark ? ', ' + c.landmark : '') + ', ' + c.city + ', ' + c.state + ' – ' + c.pincode +
      '\n\nOpen your admin panel to confirm the order.');
  } catch (e) { /* email quota reached: the order is still saved in the sheet */ }
}
function clip_(v, n) { return String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, n); }
function num_(v) { var x = Number(v); return isFinite(x) ? Math.round(x) : 0; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
