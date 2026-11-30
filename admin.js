/* Trendulum admin panel — talks to the Google Sheet backend (apps-script/Code.gs). */
(function () {
  'use strict';
  var S = window.STORE || {};
  var CUR = S.currency || '₹';
  var STATUSES = ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  var TABS = ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Awaiting payment', 'All'];
  var TAB_LABEL = { 'Awaiting payment': 'Unpaid' };
  var NEXT = {
    'Awaiting payment': 'The customer opened online payment but it has not been confirmed. Tap “Check payment” — if it was paid, the order moves to New.',
    New: 'Call or WhatsApp the customer to confirm the order, then tap Confirmed.',
    Confirmed: 'Pack the items, print the packing slip, then tap Packed.',
    Packed: 'Hand the parcel to your courier, then tap Shipped.',
    Shipped: 'When the courier delivers and you get the cash, tap Delivered.',
    Delivered: 'Done! Order delivered.',
    Cancelled: 'This order was cancelled.'
  };

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { return CUR + Math.round(Number(n) || 0).toLocaleString('en-IN'); };
  var fmtDate = function (d) { var x = new Date(d); return isNaN(x) ? '' : x.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };

  function paid(o) { return o.payStatus === 'Paid'; }
  function nextStep(o) {
    if (paid(o) && o.status === 'New') return 'Paid online ✓ — no need to confirm. Pack the items, then tap “Create Shiprocket shipment” (or Packed).';
    if (state.shiprocket && !o.awb && (o.status === 'Confirmed' || o.status === 'Packed')) return 'Pack the items, then tap “Create Shiprocket shipment” — the courier and pickup are booked for you.';
    if (o.awb && o.status === 'Packed') return 'Keep the parcel ready with the label stuck on it. The courier picks it up; tap “Update tracking” to refresh.';
    if (o.awb && o.status === 'Shipped') return 'On the way with ' + (o.courier || 'the courier') + '. Tracking updates the status automatically.';
    if (paid(o) && o.status === 'Delivered') return 'Done! Delivered and paid online.';
    return NEXT[o.status] || '';
  }
  function payBadge(o) {
    return paid(o) ? '<span class="pay-b paid">Paid online</span>' : o.status === 'Awaiting payment' ? '<span class="pay-b unpaid">Unpaid</span>' : '<span class="pay-b cod">COD</span>';
  }
  var state = { orders: [], razorpay: false, shiprocket: false, tab: 'New', q: '', key: '', demo: false, openId: null, loading: false, lastSync: null };

  /* ---------------- API ---------------- */
  function api(action, data) {
    if (state.demo) return demoApi(action, data || {});
    var body = Object.assign({ action: action, key: state.key }, data || {});
    return fetch(S.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Something went wrong'); return j; });
  }

  /* ---------------- demo data (nothing is saved) ---------------- */
  var demoOrders = null;
  function makeDemo() {
    var now = Date.now(), h = 3600e3;
    var people = [
      ['Asha Verma', '9876543210', '12 MG Road, Indiranagar', 'Near Metro Station', 'Bengaluru', 'Karnataka', '560038'],
      ['Rohan Mehta', '9123456780', 'B-204, Sunshine Apartments, Andheri West', '', 'Mumbai', 'Maharashtra', '400053'],
      ['Priya Sharma', '9988776655', 'House 45, Sector 21', 'Opp. City Park', 'Gurugram', 'Haryana', '122016'],
      ['Imran Khan', '9012345678', '7/3 Park Street', '', 'Kolkata', 'West Bengal', '700016'],
      ['Sneha Iyer', '9345678901', '22 Anna Nagar 2nd Avenue', '', 'Chennai', 'Tamil Nadu', '600040'],
      ['Karan Singh', '9871203456', 'Flat 9, Model Town', 'Behind Gurudwara', 'Ludhiana', 'Punjab', '141002']
    ];
    var carts = [
      [['Safari Camo Print Backpack', 'One size', 1, 1899], ['Classic Silver Dial', 'One size', 1, 3999]],
      [['Minimal White', 'One size', 1, 2299]],
      [['Horsebit Tan Loafers', 'UK 8', 1, 3499], ['Skybags Pink Floral Backpack', 'One size', 1, 1699]],
      [['Ocean Blue Mesh', 'One size', 1, 3799]],
      [['Suede Chelsea Boots', 'UK 6', 1, 4299]],
      [['Skybags Olive Green Backpack', 'One size', 2, 1999]]
    ];
    var sts = ['New', 'New', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
    return people.map(function (p, i) {
      var items = carts[i].map(function (c) { return { name: c[0], size: c[1], qty: c[2], price: c[3] }; });
      var sub = items.reduce(function (a, x) { return a + x.price * x.qty; }, 0);
      var ship = sub >= 999 ? 0 : 79;
      var d = new Date(now - (i * 7 + 1) * h);
      return { id: 'TR' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + ['K7Q2', 'M3XA', 'P9LD', 'Z4TB', 'H8WC', 'R2NE'][i],
        date: d.toISOString(), status: sts[i], customer: { name: p[0], phone: p[1], email: '', address: p[2], landmark: p[3], city: p[4], state: p[5], pincode: p[6] },
        items: items, sub: sub, disc: 0, coupon: '', ship: ship, fee: 0, total: sub + ship, pay: i === 1 || i === 4 ? 'Online (Razorpay)' : 'Cash on delivery',
        payStatus: i === 4 ? 'Paid' : i === 1 ? 'Paid' : 'COD', rzpPayment: i === 1 || i === 4 ? 'pay_Demo' + i + 'XyZ' : '',
        awb: i >= 4 ? '1909822' + i + '41' : '', courier: i >= 4 ? 'Delhivery Surface' : '', label: '', tracking: i === 4 ? 'IN TRANSIT' : i === 5 ? 'DELIVERED' : '',
        note: i === 2 ? 'Customer asked for evening delivery' : '', updated: d.toISOString() };
    }).concat([{ id: 'TR' + new Date(now).toISOString().slice(2, 10).replace(/-/g, '') + '-U5PA', date: new Date(now - 0.5 * h).toISOString(), status: 'Awaiting payment',
      customer: { name: 'Neha Gupta', phone: '9812345670', email: 'neha@example.com', address: '18 Civil Lines', landmark: '', city: 'Jaipur', state: 'Rajasthan', pincode: '302006' },
      items: [{ name: 'Skybags Neon Stripe Backpack', size: 'One size', qty: 1, price: 900 }], sub: 900, disc: 0, coupon: '', ship: 79, fee: 0, total: 979,
      pay: 'Online (Razorpay)', payStatus: 'Unpaid', note: '', updated: new Date(now - 0.5 * h).toISOString() }]);
  }
  function demoApi(action, data) {
    if (!demoOrders) demoOrders = makeDemo();
    return new Promise(function (res) {
      setTimeout(function () {
        var o = demoOrders.filter(function (x) { return x.id === data.id; })[0];
        if (action === 'list') res({ ok: true, razorpay: true, shiprocket: true, orders: JSON.parse(JSON.stringify(demoOrders)) });
        else if (action === 'pay_check') { o.payStatus = 'Paid'; o.status = 'New'; o.rzpPayment = 'pay_DemoChecked'; res({ ok: true, paid: true }); }
        else if (action === 'ship') { o.awb = '19098' + Math.floor(100000 + Math.random() * 899999); o.courier = 'Delhivery Surface'; o.tracking = 'Pickup scheduled'; if (o.status === 'New' || o.status === 'Confirmed') o.status = 'Packed'; res({ ok: true, awb: o.awb, courier: o.courier, label: '' }); }
        else if (action === 'track_ship') { o.tracking = 'IN TRANSIT'; if (o.status === 'Packed') o.status = 'Shipped'; res({ ok: true, tracking: o.tracking, status: o.status }); }
        else if (action === 'update') {
          demoOrders.forEach(function (o) { if (o.id === data.id) { if (data.status) o.status = data.status; if (typeof data.note === 'string') o.note = data.note; o.updated = new Date().toISOString(); } });
          res({ ok: true });
        } else res({ ok: true });
      }, 250);
    });
  }

  /* ---------------- login ---------------- */
  function showLogin(msg) {
    $('#app').hidden = true; $('#login').hidden = false;
    $('#setupNote').hidden = !!S.orderEndpoint;
    $('#loginForm').hidden = !S.orderEndpoint;
    if (msg) { $('#loginErr').textContent = msg; $('#loginErr').hidden = false; }
    if (S.orderEndpoint) $('#key').focus();
  }
  function startApp() {
    $('#login').hidden = true; $('#app').hidden = false;
    $('#demoTag').hidden = !state.demo;
    load();
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var key = $('#key').value;
    $('#loginBtn').disabled = true; $('#loginBtn').textContent = 'Checking…'; $('#loginErr').hidden = true;
    state.key = key; state.demo = false;
    api('login').then(function () {
      try { ($('#remember').checked ? localStorage : sessionStorage).setItem('trendulum_admin_key', key); } catch (er) { /* ignore */ }
      startApp();
    }).catch(function (err) {
      $('#loginErr').textContent = err.message === 'Failed to fetch' ? 'Could not reach the order database. Check your internet and the orderEndpoint link.' : err.message;
      $('#loginErr').hidden = false;
    }).finally(function () { $('#loginBtn').disabled = false; $('#loginBtn').textContent = 'Log in'; });
  });
  $('#demoBtn').addEventListener('click', function () { state.demo = true; state.key = ''; startApp(); });
  $('#logoutBtn').addEventListener('click', function () {
    try { localStorage.removeItem('trendulum_admin_key'); sessionStorage.removeItem('trendulum_admin_key'); } catch (e) { /* ignore */ }
    state.key = ''; state.orders = []; state.demo = false; demoOrders = null; $('#key').value = '';
    showLogin();
  });

  /* ---------------- load & render ---------------- */
  function load(quiet) {
    if (state.loading) return;
    state.loading = true;
    $('#refreshBtn').classList.add('spin');
    if (!quiet) $('#sync').textContent = 'Loading…';
    api('list').then(function (j) {
      state.orders = j.orders || [];
      state.razorpay = !!j.razorpay; state.shiprocket = !!j.shiprocket;
      state.lastSync = new Date();
      $('#sync').textContent = 'Updated ' + state.lastSync.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      render();
      if (state.openId) openOrder(state.openId);
    }).catch(function (err) {
      if (/password/i.test(err.message)) { showLogin('Your admin password changed. Please log in again.'); return; }
      $('#sync').textContent = 'Could not refresh';
      toast(err.message === 'Failed to fetch' ? 'No connection. Showing last loaded orders.' : err.message);
    }).finally(function () { state.loading = false; $('#refreshBtn').classList.remove('spin'); });
  }

  function counts() {
    var c = { All: state.orders.length };
    TABS.forEach(function (s) { c[s] = 0; });
    state.orders.forEach(function (o) { c[o.status] = (c[o.status] || 0) + 1; });
    return c;
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return state.orders.filter(function (o) {
      if (state.tab !== 'All' && o.status !== state.tab) return false;
      if (!q) return true;
      var c = o.customer || {};
      return [o.id, c.name, c.phone, c.city, c.pincode, c.state].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function render() {
    var c = counts(), today = new Date().toDateString();
    var todays = state.orders.filter(function (o) { return new Date(o.date).toDateString() === today; }).length;
    var sum = function (f) { return state.orders.filter(f).reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0); };
    var toCollect = sum(function (o) { return !paid(o) && ['New', 'Confirmed', 'Packed', 'Shipped'].indexOf(o.status) >= 0; });
    var collected = sum(function (o) { return o.status !== 'Cancelled' && (paid(o) || o.status === 'Delivered'); });
    $('#stats').innerHTML =
      '<div class="stat ' + (c.New ? 'hot' : '') + '"><b>' + c.New + '</b><span>New — need confirming</span></div>' +
      '<div class="stat"><b>' + todays + '</b><span>Orders today</span></div>' +
      '<div class="stat"><b>' + money(toCollect) + '</b><span>Cash to collect (open COD orders)</span></div>' +
      '<div class="stat"><b>' + money(collected) + '</b><span>Received (paid online + delivered COD)</span></div>';
    $('#tabs').innerHTML = TABS.filter(function (s) { return s !== 'Awaiting payment' || c[s] || state.tab === s; }).map(function (s) {
      return '<button class="tab" role="tab" data-tab="' + s + '" aria-selected="' + (state.tab === s) + '">' + (TAB_LABEL[s] || s) + '<i>' + (c[s] || 0) + '</i></button>';
    }).join('');
    var list = filtered();
    if (!list.length) {
      $('#list').innerHTML = '<div class="empty"><img src="assets/flame.png" alt=""><p>' + (state.orders.length ? 'No orders here.' : 'No orders yet. They will appear here as soon as customers order.') + '</p></div>';
      return;
    }
    $('#list').innerHTML = '<table class="olist"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Status</th><th style="text-align:right">Total</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        var c = o.customer || {}, n = (o.items || []).reduce(function (a, i) { return a + (Number(i.qty) || 0); }, 0);
        return '<tr class="row" data-open="' + esc(o.id) + '" tabindex="0" aria-label="Open order ' + esc(o.id) + '">' +
          '<td class="c-id id">' + esc(o.id) + '</td><td class="c-date">' + esc(fmtDate(o.date)) + '</td>' +
          '<td class="c-cust cust"><b>' + esc(c.name) + '</b><span>' + esc(c.city) + (c.pincode ? ' · ' + esc(c.pincode) : '') + ' · ' + esc(c.phone) + '</span></td>' +
          '<td class="c-items">' + n + (n === 1 ? ' item' : ' items') + '</td>' +
          '<td class="c-status"><span class="pill st-' + esc(o.status.split(' ')[0]) + '">' + esc(TAB_LABEL[o.status] || o.status) + '</span></td>' +
          '<td class="c-total num">' + money(o.total) + payBadge(o) + '</td><td class="c-open"><button class="open-btn" data-open="' + esc(o.id) + '">Open</button></td></tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---------------- order drawer ---------------- */
  function findOrder(id) { return state.orders.filter(function (o) { return o.id === id; })[0]; }
  function custMsg(o) {
    var c = o.customer;
    return 'Hi ' + c.name.split(' ')[0] + ', this is Trendulum 👋\nWe received your order *' + o.id + '*:\n' +
      (o.items || []).map(function (i) { return '• ' + i.name + ' (' + i.size + ') × ' + i.qty; }).join('\n') +
      (paid(o) ? '\nPaid online: *' + money(o.total) + '* ✓ (nothing to pay on delivery)' : '\nTotal to pay on delivery: *' + money(o.total) + '*') + '\nDelivery to: ' + c.address + ', ' + c.city + ' – ' + c.pincode +
      (o.awb ? '\n\nShipped with ' + (o.courier || 'our courier') + '. Track: https://shiprocket.co/tracking/' + o.awb : '\n\nPlease reply YES to confirm your order.') + ' Thank you!';
  }
  function openOrder(id) {
    var o = findOrder(id);
    if (!o) return;
    state.openId = id;
    var c = o.customer || {};
    var tel = String(c.phone || '').replace(/\D/g, '').slice(-10);
    var addr = c.name + '\n' + c.address + (c.landmark ? '\n' + c.landmark : '') + '\n' + c.city + ', ' + c.state + ' – ' + c.pincode + '\nPhone: ' + c.phone;
    $('#dDate').textContent = 'Placed ' + fmtDate(o.date) + (o.updated && o.updated !== o.date ? ' · updated ' + fmtDate(o.updated) : '');
    $('#dTitle').textContent = 'Order ' + o.id;
    $('#dBody').innerHTML =
      '<div class="next-step"><span class="pill st-' + esc(o.status.split(' ')[0]) + '">' + esc(TAB_LABEL[o.status] || o.status) + '</span><span>' + esc(nextStep(o)) + '</span></div>' +
      '<div class="actions">' +
      '<a class="btn btn-dark" href="tel:+91' + tel + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>Call</a>' +
      '<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/91' + tel + '?text=' + encodeURIComponent(custMsg(o)) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20z"/></svg>WhatsApp</a></div>' +
      payBox(o) + shipBox(o) +
      '<div class="box"><div class="box-h">Change status</div><div class="status-grid">' + STATUSES.map(function (s) {
        return '<button data-status="' + s + '" aria-pressed="' + (o.status === s) + '">' + s + '</button>';
      }).join('') + '</div></div>' +
      '<div class="box"><div class="box-h">Items</div><div class="box-b">' + (o.items || []).map(function (i) {
        return '<div class="item"><div>' + esc(i.name) + '<br><span>Size ' + esc(i.size) + ' · ' + money(i.price) + ' × ' + esc(i.qty) + '</span></div><b>' + money(i.price * i.qty) + '</b></div>';
      }).join('') +
      '<div class="kv"><span>Items</span><span>' + money(o.sub) + '</span></div>' +
      (Number(o.disc) ? '<div class="kv"><span>Coupon ' + esc(o.coupon) + '</span><span>−' + money(o.disc) + '</span></div>' : '') +
      '<div class="kv"><span>Delivery</span><span>' + (Number(o.ship) ? money(o.ship) : 'Free') + '</span></div>' +
      (Number(o.fee) ? '<div class="kv"><span>COD fee</span><span>' + money(o.fee) + '</span></div>' : '') +
      '<div class="kv total"><span>' + (paid(o) ? 'Paid online' : o.status === 'Awaiting payment' ? 'To pay online' : 'Collect in cash') + '</span><span>' + money(o.total) + '</span></div></div></div>' +
      '<div class="box"><div class="box-h">Deliver to <button class="copy" data-copy="' + esc(addr) + '">Copy address</button></div><div class="box-b addr">' + esc(addr) + (c.email ? '\nEmail: ' + esc(c.email) : '') + '</div></div>' +
      '<div class="box"><div class="box-h">Private note</div><div class="box-b"><label class="sr-only" for="note">Private note</label><textarea id="note" placeholder="e.g. Customer wants evening delivery">' + esc(o.note) + '</textarea>' +
      '<button class="btn" id="saveNote" style="margin-top:8px">Save note</button></div></div>' +
      '<button class="btn btn-primary btn-block" id="printSlip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8"/><path d="M7 14h10v7H7z"/></svg>Print packing slip</button>';
    $('#drawer').hidden = false;
  }
  function payBox(o) {
    var b = '<div class="box"><div class="box-h">Payment ' + payBadge(o) + '</div><div class="box-b">';
    if (paid(o)) b += '<p class="small">Paid online with Razorpay' + (o.rzpPayment ? ' · payment ID <code>' + esc(o.rzpPayment) + '</code>' : '') + '. Do not collect cash.</p>';
    else if (o.status === 'Awaiting payment') b += '<p class="small">Payment not confirmed yet. If the customer says they paid, check with Razorpay.</p><button class="btn" data-act="pay_check">Check payment</button>';
    else b += '<p class="small">Cash on delivery — the courier collects ' + money(o.total) + '.</p>';
    return b + '</div></div>';
  }
  function shipBox(o) {
    if (!state.shiprocket && !o.awb) return '';
    var b = '<div class="box"><div class="box-h">Shipping (Shiprocket)</div><div class="box-b">';
    if (o.awb) {
      b += '<div class="kv"><span>Courier</span><span>' + esc(o.courier || '—') + '</span></div><div class="kv"><span>AWB</span><span><code>' + esc(o.awb) + '</code></span></div>' +
        '<div class="kv"><span>Tracking</span><span>' + esc(o.tracking || '—') + '</span></div><div class="ship-actions">' +
        (/^https:\/\//.test(o.label || '') ? '<a class="btn btn-dark" target="_blank" rel="noopener" href="' + esc(o.label) + '">Download label</a>' : '') +
        '<a class="btn" target="_blank" rel="noopener" href="https://shiprocket.co/tracking/' + encodeURIComponent(o.awb) + '">Open tracking</a>' +
        '<button class="btn" data-act="track_ship">Update tracking</button></div>';
    } else if (o.status === 'Awaiting payment' || o.status === 'Cancelled') {
      b += '<p class="small">' + (o.status === 'Cancelled' ? 'Cancelled orders are not shipped.' : 'Ship after the payment is confirmed.') + '</p>';
    } else {
      b += '<p class="small">Books a ' + (paid(o) ? 'prepaid' : 'cash-on-delivery') + ' shipment, assigns a courier, schedules pickup and makes the shipping label.</p>' +
        '<button class="btn btn-primary btn-block" data-act="ship">Create Shiprocket shipment</button>';
    }
    return b + '</div></div>';
  }
  function runAction(act, btn) {
    var o = findOrder(state.openId);
    if (!o) return;
    if (act === 'ship' && !confirm('Create a Shiprocket shipment for ' + o.id + '?\nThis books a courier pickup' + (paid(o) ? '' : ' and asks the courier to collect ' + money(o.total) + ' in cash') + '.')) return;
    var old = btn.textContent; btn.disabled = true; btn.textContent = act === 'ship' ? 'Booking courier…' : 'Checking…';
    api(act, { id: o.id }).then(function (j) {
      if (act === 'pay_check') toast(j.paid ? 'Payment found ✓ — order moved to New' : 'No successful payment yet');
      if (act === 'ship') { toast('Shipment created · AWB ' + j.awb); if (/^https:\/\//.test(j.label || '')) window.open(j.label, '_blank', 'noopener'); }
      if (act === 'track_ship') toast('Tracking: ' + (j.tracking || 'no update yet'));
      load(true);
    }).catch(function (err) { toast(err.message); btn.disabled = false; btn.textContent = old; });
  }
  function closeDrawer() { $('#drawer').hidden = true; state.openId = null; }

  function setStatus(id, status) {
    var o = findOrder(id);
    if (!o || o.status === status) return;
    if (status === 'Cancelled' && !confirm('Cancel order ' + id + '?')) return;
    var prev = o.status;
    o.status = status; o.updated = new Date().toISOString();
    render(); openOrder(id);
    api('update', { id: id, status: status }).then(function () { toast('Order ' + id + ' → ' + status); })
      .catch(function (err) { o.status = prev; render(); openOrder(id); toast('Not saved: ' + err.message); });
  }
  function printSlip(o) {
    var c = o.customer;
    $('#slip').innerHTML = '<h1>Trendulum — Packing slip</h1><p><b>Order ' + esc(o.id) + '</b> · ' + esc(fmtDate(o.date)) + '</p>' +
      '<div class="to"><b>DELIVER TO</b>\n' + esc(c.name) + '\n' + esc(c.address) + (c.landmark ? '\n' + esc(c.landmark) : '') + '\n' + esc(c.city) + ', ' + esc(c.state) + ' – ' + esc(c.pincode) + '\nPhone: ' + esc(c.phone) + '</div>' +
      '<table><tr><th>Item</th><th>Size</th><th>Qty</th></tr>' + o.items.map(function (i) { return '<tr><td>' + esc(i.name) + '</td><td>' + esc(i.size) + '</td><td>' + esc(i.qty) + '</td></tr>'; }).join('') + '</table>' +
      (o.awb ? '<p><b>' + esc(o.courier || 'Courier') + ' · AWB ' + esc(o.awb) + '</b></p>' : '') +
      '<p class="big">' + (paid(o) ? 'PREPAID — DO NOT COLLECT CASH' : 'CASH ON DELIVERY: COLLECT ' + money(o.total)) + '</p><p>Thank you for shopping with Trendulum!</p>';
    window.print();
  }
  function exportCsv() {
    var rows = [['Order ID', 'Date', 'Status', 'Name', 'Phone', 'Email', 'Address', 'Landmark', 'City', 'State', 'Pincode', 'Items', 'Subtotal', 'Discount', 'Delivery', 'COD fee', 'Total', 'Payment', 'Razorpay payment', 'Courier', 'AWB', 'Note']];
    filtered().forEach(function (o) {
      var c = o.customer || {};
      rows.push([o.id, fmtDate(o.date), o.status, c.name, c.phone, c.email, c.address, c.landmark, c.city, c.state, c.pincode,
        (o.items || []).map(function (i) { return i.name + ' (' + i.size + ') x' + i.qty; }).join('; '), o.sub, o.disc, o.ship, o.fee, o.total, paid(o) ? 'Paid online' : o.status === 'Awaiting payment' ? 'Unpaid' : 'COD', o.rzpPayment, o.courier, o.awb, o.note]);
    });
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'trendulum-orders-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Downloaded ' + (rows.length - 1) + ' orders');
  }

  /* ---------------- events ---------------- */
  var toastT;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2800); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab],[data-open],[data-close],[data-status],[data-copy],[data-act],#saveNote,#printSlip');
    if (!t) return;
    if (t.dataset.act) { runAction(t.dataset.act, t); return; }
    if (t.dataset.tab) { state.tab = t.dataset.tab; render(); }
    else if (t.dataset.open) openOrder(t.dataset.open);
    else if (t.hasAttribute('data-close')) closeDrawer();
    else if (t.dataset.status) setStatus(state.openId, t.dataset.status);
    else if (t.dataset.copy) { (navigator.clipboard ? navigator.clipboard.writeText(t.dataset.copy) : Promise.reject()).then(function () { toast('Address copied'); }, function () { toast('Copy not allowed — select the text instead'); }); }
    else if (t.id === 'saveNote') {
      var o = findOrder(state.openId), v = $('#note').value;
      api('update', { id: o.id, note: v }).then(function () { o.note = v; toast('Note saved'); }).catch(function (err) { toast('Not saved: ' + err.message); });
    } else if (t.id === 'printSlip') printSlip(findOrder(state.openId));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer();
    if (e.key === 'Enter' && e.target.matches && e.target.matches('tr.row')) openOrder(e.target.dataset.open);
  });
  $('#q').addEventListener('input', function () { state.q = this.value; render(); });
  $('#refreshBtn').addEventListener('click', function () { load(); });
  $('#exportBtn').addEventListener('click', exportCsv);
  setInterval(function () { if (!$('#app').hidden && document.visibilityState === 'visible' && $('#drawer').hidden) load(true); }, 60000);

  /* ---------------- start ---------------- */
  var saved = '';
  try { saved = sessionStorage.getItem('trendulum_admin_key') || localStorage.getItem('trendulum_admin_key') || ''; } catch (e) { /* ignore */ }
  if (location.hash === '#demo') { state.demo = true; startApp(); }
  else if (S.orderEndpoint && saved) { state.key = saved; startApp(); }
  else showLogin();
})();
