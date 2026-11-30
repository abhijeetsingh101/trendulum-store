/* Trendulum store — plain JavaScript, no libraries, no build step.
   Settings live in config.js, products in products.js.
   Payment: cash on delivery only. Orders are confirmed on WhatsApp. */
(function () {
  'use strict';

  var S = window.STORE, P = window.PRODUCTS, C = window.CATEGORIES, B = window.BANNERS;
  var main = document.getElementById('main');

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function money(n) { return S.currency + Math.round(n).toLocaleString('en-IN'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isUrl(id) { return /[\/.]/.test(id); }
  function img(id, w) { return isUrl(id) ? id : 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=' + w + '&q=75'; }
  function srcset(id, sizes) {
    if (isUrl(id)) return '';
    return ' srcset="' + [400, 700, 1000, 1400].map(function (w) { return img(id, w) + ' ' + w + 'w'; }).join(', ') + '" sizes="' + (sizes || '(max-width: 720px) 50vw, 25vw') + '"';
  }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function off(p) { return p.mrp && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0; }
  function oneSize(p) { return p.sizes.length === 1; }
  var WA = !!S.whatsapp;  // WhatsApp features switch on only when a number is set in config.js
  var PAY = S.payments || { cod: true };
  var ONLINE = !!(S.orderEndpoint && PAY.online);   // final check with the backend happens at checkout
  var COD = PAY.cod !== false || !ONLINE;
  var payMethod = ONLINE ? 'online' : 'cod';
  var serverInfo = null;
  function randCode() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 4; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s; }
  function backend(action, data) {
    return fetch(S.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action }, data || {})), redirect: 'follow' })
      .then(function (r) { return r.json(); });
  }
  function waLink(text) { return 'https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(text); }
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem('trendulum_' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('trendulum_' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };

  /* ---------- saved state ---------- */
  var cart = store.get('cart', []).filter(function (l) { return byId(l.id); });
  var wish = store.get('wish', []).filter(byId);
  var coupon = store.get('coupon', '');
  var orders = store.get('orders', []);
  var customer = store.get('customer', {});
  function saveCart() { store.set('cart', cart); updateCounts(); }
  function saveWish() { store.set('wish', wish); updateCounts(); }
  function saveOrders() { store.set('orders', orders); }

  /* ---------- icons ---------- */
  var I = {
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l1 14H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
    ret: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="1"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="1"/><path d="M2 10h20M6 15h4"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .9c-.3 1.3-1.3 2-2.5 1.8A7 7 0 0 1 8 9.5c-.2-1.2.5-2.2 1.8-2.5l.9 2-1.2 1"/></svg>'
  };
  var flame = '<img src="assets/flame.png" alt="" width="10" height="13">';

  /* ---------- totals ---------- */
  function totals() {
    var sub = 0, count = 0, mrp = 0;
    cart.forEach(function (l) { var p = byId(l.id); if (!p) return; sub += p.price * l.qty; mrp += (p.mrp || p.price) * l.qty; count += l.qty; });
    var c = coupon && S.coupons[coupon], disc = 0, couponOk = false;
    if (c && sub >= (c.minOrder || 0)) { disc = Math.round(sub * c.percent / 100); couponOk = true; }
    var after = sub - disc;
    var ship = count === 0 ? 0 : (after >= S.freeShippingAbove ? 0 : S.shippingFee);
    var fee = count && payMethod === 'cod' ? (S.codFee || 0) : 0;
    return { sub: sub, mrp: mrp, count: count, disc: disc, couponOk: couponOk, ship: ship, fee: fee, total: after + ship + fee, savings: (mrp - sub) + disc };
  }
  function updateCounts(bump) {
    var t = totals();
    $$('[data-count="bag"]').forEach(function (el) { el.textContent = t.count; el.dataset.zero = String(t.count === 0); if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } });
    $$('[data-count="wish"]').forEach(function (el) { el.textContent = wish.length; el.dataset.zero = String(wish.length === 0); });
  }

  /* ---------- toast & modal ---------- */
  var toastTimer;
  function toast(msg, link) {
    var t = $('#toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (link ? '<a href="' + link[0] + '">' + esc(link[1]) + '</a>' : '');
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }
  var lastFocus;
  function openModal(html) { lastFocus = document.activeElement; $('#modalBody').innerHTML = html; $('#modal').hidden = false; $('.modal-x').focus(); }
  function closeModal() { $('#modal').hidden = true; if (lastFocus) lastFocus.focus(); }

  /* ---------- cart & wishlist ---------- */
  function addToCart(id, size, qty) {
    var line = cart.filter(function (l) { return l.id === id && l.size === size; })[0];
    if (line) line.qty = Math.min(10, line.qty + qty); else cart.push({ id: id, size: size, qty: qty });
    saveCart(); updateCounts(true);
  }
  function toggleWish(id) {
    var i = wish.indexOf(id);
    if (i >= 0) { wish.splice(i, 1); toast('Removed from wishlist'); }
    else { wish.push(id); toast('Saved to wishlist', ['#/wishlist', 'View']); }
    saveWish();
    $$('[data-act="wish"][data-id="' + id + '"]').forEach(function (b) { b.setAttribute('aria-pressed', String(wish.indexOf(id) >= 0)); });
  }

  /* ---------- shared pieces ---------- */
  function card(p) {
    var inWish = wish.indexOf(p.id) >= 0, o = off(p);
    return '<article class="card">' +
      '<a class="card-img" href="#/product/' + p.id + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + img(p.img, 600) + '"' + srcset(p.img) + ' alt="" width="600" height="750">' + (o >= 20 ? '<span class="badge sale">−' + o + '%</span>' : '') + '</a>' +
      (p.badge === 'trending' ? '<span class="badge">' + flame + 'Hot</span>' : p.badge === 'new' ? '<span class="badge new">New</span>' : '') +
      '<button class="wish-btn" data-act="wish" data-id="' + p.id + '" aria-pressed="' + inWish + '" aria-label="Save ' + esc(p.name) + ' to wishlist">' + I.heart + '</button>' +
      '<div class="card-body"><a class="card-title" href="#/product/' + p.id + '">' + esc(p.name) + '</a>' +
      '<button class="quick" data-act="quick" data-id="' + p.id + '" aria-label="' + (oneSize(p) ? 'Add ' + esc(p.name) + ' to bag' : 'Choose a size for ' + esc(p.name)) + '">+</button>' +
      '<div class="card-meta"><span class="price">' + money(p.price) + '</span>' + (o ? '<span class="mrp">' + money(p.mrp) + '</span><span class="off">' + o + '% off</span>' : '') + '</div>' +
      '</div></article>';
  }
  function grid(list) { return '<div class="grid">' + list.map(card).join('') + '</div>'; }
  function bar(title, linkHref, linkText, withFlame, sub) {
    return '<div class="bar"><div><h2 class="h2">' + (withFlame ? '<img src="assets/flame.png" alt="">' : '') + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
      (linkHref ? '<a class="more" href="' + linkHref + '">' + linkText + '<span>' + I.arrow + '</span></a>' : '') + '</div>';
  }
  function head(title, items, extra) {
    return '<div class="page-head"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a>' + items.map(function (it) { return '<span aria-hidden="true">/</span>' + (it[1] ? '<a href="' + it[1] + '">' + esc(it[0]) + '</a>' : '<span aria-current="page">' + esc(it[0]) + '</span>'); }).join('') + '</nav><h1 class="h1">' + esc(title) + '</h1>' + (extra || '') + '</div>';
  }
  function emptyState(msg, cta) {
    return '<div class="empty-state"><img src="assets/flame.png" alt=""><p>' + msg + '</p>' + (cta || '<a class="btn btn-dark" href="#/shop">Start shopping</a>') + '</div>';
  }
  function promise() {
    return '<section class="promise" aria-label="Our promise">' +
      (ONLINE ? '<div>' + I.cash + '<h3>Pay your way</h3><p>UPI, cards or netbanking via Razorpay — or cash when your order reaches your door.</p></div>' : '<div>' + I.cash + '<h3>Cash on delivery</h3><p>Pay in cash when your order reaches your door. No online payment needed.</p></div>') +
      (WA ? '<div>' + I.wa + '<h3>Confirmed on WhatsApp</h3><p>Every order is confirmed personally by our team on WhatsApp.</p></div>'
          : '<div>' + I.phone + '<h3>Confirmed by our team</h3><p>We check every order with you before it ships.</p></div>') +
      '<div>' + I.ret + '<h3>' + S.returnDays + '-day easy returns</h3><p>Not right? Return or exchange within ' + S.returnDays + ' days of delivery.</p></div>' +
      '<div>' + I.truck + '<h3>Free delivery</h3><p>On orders above ' + money(S.freeShippingAbove) + '. Delivered in ' + esc(S.deliveryDays) + '.</p></div>' +
      '</section>';
  }
  function sortList(list, how) {
    var l = list.slice();
    if (how === 'low') l.sort(function (a, b) { return a.price - b.price; });
    else if (how === 'high') l.sort(function (a, b) { return b.price - a.price; });
    else if (how === 'new') l.sort(function (a, b) { return b.added - a.added; });
    else if (how === 'off') l.sort(function (a, b) { return off(b) - off(a); });
    else l.sort(function (a, b) { return (b.badge === 'trending') - (a.badge === 'trending') || b.added - a.added; });
    return l;
  }
  function deliveryRange() {
    var d1 = new Date(), d2 = new Date();
    d1.setDate(d1.getDate() + 3); d2.setDate(d2.getDate() + 7);
    var f = function (d) { return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };
    return f(d1) + ' – ' + f(d2);
  }

  /* ================= PAGES ================= */

  function pageHome() {
    var trending = P.filter(function (p) { return p.badge === 'trending'; }).slice(0, 8);
    var fresh = sortList(P, 'new').slice(0, 4);
    var chip1 = byId('w5'), chip2 = byId('s4');
    var fanItems = [byId('b6'), byId('w1'), byId('s8')];
    function chip(cls, x) { return '<a class="chip-float ' + cls + '" href="#/product/' + x.id + '"><img src="' + img(x.img, 120) + '" alt=""><div><b>' + esc(x.name) + '</b><span>' + money(x.price) + '</span></div></a>'; }
    var html =
      '<section class="hero"><div class="hero-copy">' +
      '<span class="tag"><img src="assets/flame.png" alt="">Hot right now · new season drop</span>' +
      '<h1 class="display">find what\'s<br><span class="hl">trending</span><span style="color:var(--flame)">.</span></h1>' +
      '<p>Bags, watches and shoes that swing with the season. Order in a minute — pay cash when it reaches your door.</p>' +
      '<div class="btn-row"><a class="btn btn-dark btn-lg" href="#/shop">Start shopping</a><a class="btn btn-outline btn-lg" href="#/shop?sort=new">New arrivals</a></div>' +
      '<ul class="hero-points"><li>' + I.cash + 'Cash on delivery</li><li>' + (WA ? I.wa + 'Confirm on WhatsApp' : I.lock + 'No online payment') + '</li><li>' + I.ret + S.returnDays + '-day returns</li></ul></div>' +
      '<div class="hero-art"><div class="swing-arc" aria-hidden="true"></div>' +
      '<div class="arch"><img src="' + img(B.promo, 900) + '"' + srcset(B.promo, '(max-width: 900px) 90vw, 40vw') + ' alt="A happy shopper carrying shopping bags" fetchpriority="high"></div>' +
      '<div class="big-pendulum" aria-hidden="true"><div class="string"></div><div class="bob"><img src="assets/flame.png" alt=""></div></div>' +
      chip('c1', chip1) + chip('c2', chip2) + '</div></section>' +

      '<section class="section">' + bar('Shop by category', null, null, false, 'Three things we love. Picked fresh every season.') + '<div class="cat-row">' +
      Object.keys(C).map(function (k) {
        var n = P.filter(function (p) { return p.cat === k; }).length;
        return '<a class="cat-cell" href="#/shop/' + k + '"><div class="ph"><img loading="lazy" src="' + img(C[k].img, 700) + '"' + srcset(C[k].img, '(max-width: 720px) 120px, 30vw') + ' alt=""></div>' +
          '<div class="cat-label"><div><h3 class="h2">' + C[k].label + '</h3><p>' + C[k].blurb + ' · ' + n + ' styles</p></div><span class="arrow">' + I.arrow + '</span></div></a>';
      }).join('') + '</div></section>' +

      '<section class="section">' + bar('Trending now', '#/shop', 'View all', true, 'What everyone\'s reaching for this week.') + grid(trending) + '</section>' +

      '<section class="section"><div class="split-ed"><div class="ed-text"><span class="tag" style="box-shadow:none"><img src="assets/flame.png" alt="">Welcome offer</span>' +
      '<h2 class="h1">10% off your first order</h2>' +
      '<p>Use code <span class="code">WELCOME10</span> in your bag. Free delivery on orders above ' + money(S.freeShippingAbove) + ', and cash on delivery on every order.</p>' +
      '<a class="btn btn-dark btn-lg" href="#/shop">Shop the offer</a></div>' +
      '<div class="fan">' + fanItems.map(function (x) { return '<a href="#/product/' + x.id + '" aria-label="' + esc(x.name) + '"><img loading="lazy" src="' + img(x.img, 500) + '" alt=""></a>'; }).join('') + '</div></div></section>' +

      '<section class="section">' + bar('New arrivals', '#/shop?sort=new', 'View all', false, 'Just landed — be the first to wear them.') + grid(fresh) + '</section>' +

      '<section class="section" id="how" style="scroll-margin-top:90px">' + bar('Order in 3 easy steps', null, null, false, ONLINE ? 'No account. Pay online or cash on delivery. No fuss.' : 'No account. No online payment. No fuss.') + '<div class="steps">' +
      '<div class="step"><span class="num">1</span><div><h3>Pick your style</h3><p>Browse bags, watches or shoes and pick your favourite.</p></div></div>' +
      '<div class="step"><span class="num">2</span><div><h3>Place your order</h3><p>Add your address. That\'s it — no card or payment needed.</p></div></div>' +
      (WA ? '<div class="step"><span class="num">3</span><div><h3>Confirm on WhatsApp</h3><p>Tap Send in WhatsApp. Pay cash when your parcel arrives.</p></div></div>'
          : '<div class="step"><span class="num">3</span><div><h3>Pay on delivery</h3><p>We confirm your order and you pay cash when the parcel arrives.</p></div></div>') +
      '</div></section>';
    return { title: S.name + ' – ' + S.tagline, html: html };
  }

  /* ---------- Shop ---------- */
  var shopState = { cats: [], types: [], price: 'any', sort: 'popular', q: '' };
  var PRICE = { any: [0, Infinity, 'Any price'], u1: [0, 999, 'Under ₹1,000'], u3: [1000, 2999, '₹1,000 – ₹2,999'], u5: [3000, 4999, '₹3,000 – ₹4,999'], o5: [5000, Infinity, '₹5,000 and above'] };
  function shopResults() {
    var s = shopState, q = s.q.trim().toLowerCase();
    return sortList(P.filter(function (p) {
      var pr = PRICE[s.price];
      return (!s.cats.length || s.cats.indexOf(p.cat) >= 0) && (!s.types.length || s.types.indexOf(p.type) >= 0) &&
        p.price >= pr[0] && p.price <= pr[1] &&
        (!q || (p.name + ' ' + p.type + ' ' + p.cat + ' ' + p.colour + ' ' + p.desc).toLowerCase().indexOf(q) >= 0);
    }), s.sort);
  }
  function pageShop(cat, query) {
    shopState.cats = cat && C[cat] ? [cat] : [];
    shopState.types = []; shopState.price = 'any';
    shopState.q = query.q || '';
    shopState.sort = query.sort || 'popular';
    var title = cat && C[cat] ? C[cat].label : (shopState.q ? 'Search' : (shopState.sort === 'new' ? 'New arrivals' : 'Shop all'));
    var html = head(title, [[title]]) +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Category"><button class="chip" data-chip="">All</button>' +
      Object.keys(C).map(function (k) { return '<button class="chip" data-chip="' + k + '">' + C[k].label + '</button>'; }).join('') + '</div>' +
      '<div class="tool-right"><button class="filter-toggle" id="filterToggle" aria-expanded="false" aria-controls="filters">' + I.filter + 'Filters</button>' +
      '<form class="shop-search" id="shopSearch" role="search"><label for="shopQ" class="sr-only">Search products</label><input id="shopQ" type="search" placeholder="Search products" value="' + esc(shopState.q) + '">' + I.search + '</form>' +
      '<label class="sr-only" for="sortSel">Sort by</label><select class="select" id="sortSel">' +
      [['popular', 'Popular'], ['new', 'Newest'], ['low', 'Price: low–high'], ['high', 'Price: high–low'], ['off', 'Biggest discount']].map(function (o) { return '<option value="' + o[0] + '"' + (shopState.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></div></div>' +
      '<div class="shop-layout"><aside class="filters" id="filters" aria-label="Filters"></aside><div><p class="result-count" id="resultCount" aria-live="polite"></p><div id="results"></div></div></div>';
    return { title: title + ' – ' + S.name, html: html, after: function () { bindShop(query.s === '1'); } };
  }
  function renderFilters() {
    var s = shopState;
    var types = [];
    P.forEach(function (p) { if ((!s.cats.length || s.cats.indexOf(p.cat) >= 0) && types.indexOf(p.type) < 0) types.push(p.type); });
    s.types = s.types.filter(function (t) { return types.indexOf(t) >= 0; });
    $('#filters').innerHTML =
      '<div class="filter-group"><h3>Category</h3>' + Object.keys(C).map(function (k) { return '<label class="check"><input type="checkbox" data-f="cat" value="' + k + '"' + (s.cats.indexOf(k) >= 0 ? ' checked' : '') + '>' + C[k].label + '</label>'; }).join('') + '</div>' +
      '<div class="filter-group"><h3>Type</h3>' + types.map(function (t) { return '<label class="check"><input type="checkbox" data-f="type" value="' + esc(t) + '"' + (s.types.indexOf(t) >= 0 ? ' checked' : '') + '>' + esc(t) + '</label>'; }).join('') + '</div>' +
      '<div class="filter-group"><h3>Price</h3>' + Object.keys(PRICE).map(function (k) { return '<label class="check"><input type="radio" name="price" data-f="price" value="' + k + '"' + (s.price === k ? ' checked' : '') + '>' + PRICE[k][2] + '</label>'; }).join('') + '</div>' +
      '<button class="btn btn-outline" data-act="clear-filters">Clear filters</button>';
    $$('.chip').forEach(function (c) { var k = c.dataset.chip; c.setAttribute('aria-pressed', String(k ? (s.cats.length === 1 && s.cats[0] === k) : !s.cats.length)); });
  }
  function renderResults() {
    var list = shopResults();
    $('#resultCount').textContent = list.length + (list.length === 1 ? ' product' : ' products') + (shopState.q ? ' for “' + shopState.q + '”' : '');
    $('#results').innerHTML = list.length ? grid(list) : emptyState('No products match. Try another word or clear the filters.', '<button class="btn btn-dark" data-act="clear-filters">Clear filters</button>');
  }
  function bindShop(focusSearch) {
    renderFilters(); renderResults();
    $('#filters').addEventListener('change', function (e) {
      var t = e.target, f = t.dataset.f;
      if (f === 'cat' || f === 'type') {
        var arr = f === 'cat' ? shopState.cats : shopState.types, i = arr.indexOf(t.value);
        if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i >= 0) arr.splice(i, 1);
      } else if (f === 'price') shopState.price = t.value;
      if (f === 'cat') renderFilters();
      renderResults();
    });
    $('#sortSel').addEventListener('change', function (e) { shopState.sort = e.target.value; renderResults(); });
    $('#filterToggle').addEventListener('click', function () { var open = $('#filters').classList.toggle('open'); this.setAttribute('aria-expanded', String(open)); });
    $$('.chip').forEach(function (c) { c.addEventListener('click', function () { shopState.cats = c.dataset.chip ? [c.dataset.chip] : []; renderFilters(); renderResults(); }); });
    var q = $('#shopQ'), timer;
    q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { shopState.q = q.value; renderResults(); }, 150); });
    $('#shopSearch').addEventListener('submit', function (e) { e.preventDefault(); shopState.q = q.value; renderResults(); q.blur(); });
    if (focusSearch) q.focus();
  }

  /* ---------- Product ---------- */
  var pdp = { id: null, size: null, qty: 1 };
  function pageProduct(id) {
    var p = byId(id);
    if (!p) return pageNotFound();
    pdp = { id: id, size: oneSize(p) ? p.sizes[0] : null, qty: 1 };
    var o = off(p), inWish = wish.indexOf(p.id) >= 0;
    var related = P.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).sort(function (a, b) { return (b.badge === 'trending') - (a.badge === 'trending'); }).slice(0, 4);
    var html = '<div class="page-head" style="padding-bottom:14px"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><span aria-hidden="true">/</span><a href="#/shop/' + p.cat + '">' + C[p.cat].label + '</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(p.name) + '</span></nav></div>' +
      '<div class="pdp"><div class="pdp-media"><div class="pdp-img" id="pdpImg"><img src="' + img(p.img, 1100) + '"' + srcset(p.img, '(max-width: 900px) 100vw, 55vw') + ' alt="' + esc(p.name + ', ' + p.colour) + '">' +
      (p.badge === 'trending' ? '<span class="badge">' + flame + 'Trending</span>' : p.badge === 'new' ? '<span class="badge new">New</span>' : '') + '</div></div>' +
      '<div class="pdp-info"><p class="micro" style="color:var(--rust);margin:0">' + esc(C[p.cat].label + ' / ' + p.type) + '</p><h1 class="pdp-title">' + esc(p.name) + '</h1>' +
      '<div class="pdp-price"><span class="price">' + money(p.price) + '</span>' + (o ? '<span class="mrp">MRP ' + money(p.mrp) + '</span><span class="off">' + o + '% off</span>' : '') + '</div>' +
      '<p class="tax-note">Inclusive of all taxes · Cash on delivery available</p>' +
      '<p style="margin:0" class="muted">' + esc(p.desc) + '</p>' +
      '<p style="margin:0;font-size:14px"><b>Colour:</b> ' + esc(p.colour) + '</p>' +
      '<div><p class="label"><span>' + (oneSize(p) ? 'Size' : 'Select size') + '</span>' + (p.cat === 'shoes' ? '<button class="link-btn" data-act="sizeguide" data-cat="' + p.cat + '">Size guide</button>' : '') + '</p>' +
      '<div class="sizes" role="group" aria-label="Sizes">' + p.sizes.map(function (z) { return '<button class="size-btn" data-act="size" data-size="' + esc(z) + '" aria-pressed="' + (pdp.size === z) + '">' + esc(z) + '</button>'; }).join('') + '</div>' +
      '<p class="warn" id="sizeWarn" role="alert" hidden>Please select a size first.</p></div>' +
      '<div><p class="label">Quantity</p><div class="qty"><button data-act="pqty" data-d="-1" aria-label="One less">−</button><output id="pqty" aria-live="polite">1</output><button data-act="pqty" data-d="1" aria-label="One more">+</button></div></div>' +
      '<div class="pdp-actions"><button class="btn btn-dark btn-lg" data-act="add">' + I.bag + 'Add to bag</button>' +
      '<button class="wish-big" data-act="wish" data-id="' + p.id + '" aria-pressed="' + inWish + '" aria-label="Save to wishlist">' + I.heart + '</button>' +
      '<button class="btn btn-primary btn-lg" style="grid-column:1/-1" data-act="buy">Buy now · Cash on delivery</button>' +
      (WA ? '<button class="btn btn-wa btn-lg" style="grid-column:1/-1" data-act="ask">' + I.wa + 'Ask about this on WhatsApp</button>' : '') + '</div>' +
      '<form class="pin-check" id="pinForm"><label for="pin" class="sr-only">Delivery pincode</label><input id="pin" inputmode="numeric" maxlength="6" placeholder="Enter pincode to check delivery" value="' + esc(customer.pincode || '') + '"><button class="btn" type="submit">Check</button></form>' +
      '<p class="pin-result" id="pinResult" aria-live="polite"></p>' +
      '<ul class="perks"><li>' + I.check + 'Cash on delivery — pay when it arrives</li><li>' + I.check + (p.price >= S.freeShippingAbove ? 'Free delivery on this item' : 'Free delivery on orders above ' + money(S.freeShippingAbove)) + '</li><li>' + I.check + 'Easy ' + S.returnDays + '-day returns & exchanges</li></ul>' +
      '<div><details class="acc" open><summary>Product details</summary><ul>' + p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></details>' +
      '<details class="acc"><summary>Delivery & returns</summary><p>Delivered in ' + esc(S.deliveryDays) + '. Free delivery on orders above ' + money(S.freeShippingAbove) + ', otherwise ' + money(S.shippingFee) + '. Pay in cash on delivery. Return or exchange within ' + S.returnDays + ' days if unused with tags on.</p></details></div>' +
      '</div></div>' +
      (related.length ? '<section class="section">' + bar('You may also like', '#/shop/' + p.cat, 'View all') + grid(related) + '</section>' : '');
    return { title: p.name + ' – ' + S.name, html: html, after: bindProduct };
  }
  function bindProduct() {
    var box = $('#pdpImg');
    function setOrigin(e) { var r = box.getBoundingClientRect(); box.querySelector(':scope > img').style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; }
    box.addEventListener('click', function (e) { if (box.classList.toggle('zoomed')) setOrigin(e); });
    box.addEventListener('mousemove', function (e) { if (box.classList.contains('zoomed')) setOrigin(e); });
    $('#pinForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#pin').value.trim(), out = $('#pinResult');
      if (/^[1-9][0-9]{5}$/.test(v)) {
        customer.pincode = v; store.set('customer', customer);
        var local = function () { out.innerHTML = '<span style="color:var(--green);font-weight:600">✓ Delivery to ' + v + ' by ' + deliveryRange() + '.</span> Cash on delivery available.'; };
        if (!S.orderEndpoint) return local();
        out.innerHTML = '<span class="muted">Checking couriers for ' + v + '…</span>';
        backend('serviceability', { pincode: v, cod: true }).then(function (j) {
          if (!j || !j.ok) return local();
          if (!j.available) { out.innerHTML = '<span style="color:var(--red);font-weight:600">Sorry, couriers don\'t deliver to ' + v + ' yet.</span> Message us and we\'ll try to help.'; return; }
          var d = new Date(); d.setDate(d.getDate() + (j.days || 5) + 1);
          out.innerHTML = '<span style="color:var(--green);font-weight:600">✓ Delivers to ' + v + ' by about ' + d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + '.</span> ' +
            (j.cod ? 'Cash on delivery available.' : 'Pay online for this pincode (cash on delivery not available).');
        }).catch(local);
      } else out.innerHTML = '<span style="color:var(--red);font-weight:600">Please enter a valid 6-digit pincode.</span>';
    });
  }

  /* ---------- Wishlist ---------- */
  function pageWishlist() {
    var list = wish.map(byId).filter(Boolean);
    return { title: 'Wishlist – ' + S.name, html: head('Wishlist', [['Wishlist']], '<p class="muted" style="margin:0">Items you saved. They stay here even if you close the page.</p>') + (list.length ? grid(list) : emptyState('Your wishlist is empty. Tap the ♥ on any product to save it.')) };
  }

  /* ---------- Bag ---------- */
  function pageCart() {
    return { title: 'Your bag – ' + S.name, html: head('Your bag', [['Bag']]) + '<div id="cartWrap">' + cartInner(totals()) + '</div>', after: bindCoupon };
  }
  function summaryRows(t) {
    return '<div class="row"><span>Items (' + t.count + ')</span><span>' + money(t.sub) + '</span></div>' +
      (t.disc ? '<div class="row"><span>Coupon ' + esc(coupon) + '</span><span class="good">−' + money(t.disc) + '</span></div>' : '') +
      '<div class="row"><span>Delivery</span><span class="' + (t.ship ? '' : 'good') + '">' + (t.ship ? money(t.ship) : 'Free') + '</span></div>' +
      (t.fee ? '<div class="row"><span>Cash on delivery fee</span><span>' + money(t.fee) + '</span></div>' : '') +
      '<div class="row total"><span>Total' + (payMethod === 'cod' && location.hash.indexOf('checkout') >= 0 ? ' (pay on delivery)' : '') + '</span><span>' + money(t.total) + '</span></div>';
  }
  function cartInner(t) {
    if (!cart.length) return emptyState('Your bag is empty. Let\'s find something trending!');
    var need = S.freeShippingAbove - (t.sub - t.disc), c = coupon && S.coupons[coupon];
    return '<div class="cart-layout"><div class="cart-lines">' + cart.map(function (l, i) {
      var p = byId(l.id);
      return '<div class="line"><a href="#/product/' + p.id + '"><img src="' + img(p.img, 260) + '" alt=""></a>' +
        '<div><a class="line-name" href="#/product/' + p.id + '">' + esc(p.name) + '</a><p class="line-meta">' + esc(l.size === 'One size' ? 'One size' : 'Size ' + l.size) + ' · ' + esc(p.colour) + ' · ' + money(p.price) + ' each</p>' +
        '<div class="line-actions"><button class="link-btn" data-act="save" data-i="' + i + '">Move to wishlist</button><button class="link-btn remove" data-act="remove" data-i="' + i + '">Remove</button></div></div>' +
        '<div class="line-right"><div class="qty"><button data-act="dec" data-i="' + i + '" aria-label="One less ' + esc(p.name) + '">−</button><span aria-live="polite">' + l.qty + '</span><button data-act="inc" data-i="' + i + '" aria-label="One more ' + esc(p.name) + '">+</button></div>' +
        '<span class="line-total">' + money(p.price * l.qty) + '</span></div></div>';
    }).join('') + '</div>' +
      '<aside class="summary" aria-label="Order summary"><h2>Order summary</h2>' +
      (need > 0 ? '<div class="ship-meter">Add <b>' + money(need) + '</b> more for <b>free delivery</b><div class="meter"><span style="width:' + Math.min(100, (t.sub - t.disc) / S.freeShippingAbove * 100) + '%"></span></div></div>' : '<div class="ship-meter">✓ You\'ve unlocked <b>free delivery</b></div>') +
      summaryRows(t) +
      (t.savings > 0 ? '<p class="coupon-msg ok">You save ' + money(t.savings) + ' on this order</p>' : '') +
      '<form class="coupon" id="couponForm"><label for="couponIn" class="sr-only">Coupon code</label><input id="couponIn" placeholder="COUPON CODE" value="' + esc(coupon) + '" autocomplete="off"><button type="submit">' + (coupon ? 'Change' : 'Apply') + '</button></form>' +
      '<p class="coupon-msg ' + (coupon ? (t.couponOk ? 'ok' : 'bad') : '') + '" id="couponMsg">' + (coupon ? (t.couponOk ? '✓ ' + esc(c.label) : 'Add ' + money(c.minOrder - t.sub) + ' more to use ' + esc(coupon)) + ' <button class="link-btn" data-act="uncoupon">Remove</button>' : 'Try <b>WELCOME10</b> for 10% off') + '</p>' +
      '<a class="btn btn-dark btn-lg btn-block" href="#/checkout">Checkout · ' + money(t.total) + '</a>' +
      '<a class="btn btn-outline btn-block" href="#/shop">Keep shopping</a>' +
      '<p class="secure-note">' + (ONLINE ? I.lock + 'Pay online securely or cash on delivery' : I.cash + 'Cash on delivery · No online payment needed') + '</p></aside></div>';
  }
  function refreshCart() { var w = $('#cartWrap'); if (w) { w.innerHTML = cartInner(totals()); bindCoupon(); } }
  function bindCoupon() {
    var f = $('#couponForm');
    if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = $('#couponIn').value.trim().toUpperCase();
      if (!code) return;
      if (!S.coupons[code]) { var m = $('#couponMsg'); m.className = 'coupon-msg bad'; m.textContent = 'Sorry, “' + code + '” is not a valid code.'; return; }
      coupon = code; store.set('coupon', coupon); refreshCart(); toast('Coupon applied');
    });
  }

  /* ---------- Checkout (cash on delivery) ---------- */
  var STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
  function field(id, label, opts) {
    opts = opts || {};
    var v = esc(customer[id] || '');
    var input = opts.select ? '<select id="f_' + id + '" name="' + id + '"' + (opts.req ? ' required' : '') + ' autocomplete="' + (opts.ac || 'off') + '"><option value="">Select…</option>' + opts.select.map(function (s) { return '<option' + (customer[id] === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>'
      : opts.area ? '<textarea id="f_' + id + '" name="' + id + '"' + (opts.req ? ' required' : '') + ' autocomplete="' + (opts.ac || 'off') + '">' + v + '</textarea>'
      : '<input id="f_' + id + '" name="' + id + '" value="' + v + '"' + (opts.req ? ' required' : '') + ' type="' + (opts.type || 'text') + '"' + (opts.mode ? ' inputmode="' + opts.mode + '"' : '') + (opts.max ? ' maxlength="' + opts.max + '"' : '') + ' autocomplete="' + (opts.ac || 'off') + '">';
    return '<div class="field' + (opts.full ? ' full' : '') + '"><label for="f_' + id + '">' + label + (opts.req ? '' : ' <span class="hint">(optional)</span>') + '</label>' + input +
      (opts.hint ? '<span class="hint">' + opts.hint + '</span>' : '') + '<span class="err">' + (opts.err || 'Please fill this in.') + '</span></div>';
  }
  function pageCheckout() {
    if (!cart.length) { location.hash = '#/cart'; return null; }
    var t = totals();
    var html = head('Checkout', [['Bag', '#/cart'], ['Checkout']], '<p class="muted" style="margin:0">' + (ONLINE ? 'No account needed. Pay online or cash on delivery. ' : 'No account and no online payment. ') + 'It takes about a minute.</p>') +
      '<form class="checkout-layout" id="checkoutForm" novalidate><div class="checkout-forms">' +
      '<section class="panel"><h2><span class="n">1</span>Your details</h2><div class="form-grid">' +
      field('name', 'Full name', { req: true, ac: 'name', full: true }) +
      field('phone', WA ? 'Mobile number (WhatsApp)' : 'Mobile number', { req: true, type: 'tel', mode: 'numeric', max: 10, ac: 'tel-national', hint: 'We\'ll confirm your order on this number', err: 'Enter a valid 10-digit mobile number.' }) +
      field('email', 'Email', { type: 'email', ac: 'email', err: 'Enter a valid email address.' }) +
      '</div></section>' +
      '<section class="panel"><h2><span class="n">2</span>Delivery address</h2><div class="form-grid">' +
      field('address', 'House no., building, street, area', { req: true, area: true, ac: 'street-address', full: true }) +
      field('landmark', 'Landmark', { full: true }) +
      field('pincode', 'Pincode', { req: true, mode: 'numeric', max: 6, ac: 'postal-code', err: 'Enter a valid 6-digit pincode.' }) +
      field('city', 'City / Town', { req: true, ac: 'address-level2' }) +
      field('state', 'State', { req: true, select: STATES, full: true, ac: 'address-level1', err: 'Please choose your state.' }) +
      '</div></section>' +
      '<section class="panel"><h2><span class="n">3</span>Payment' + (ONLINE ? '' : ' & confirmation') + '</h2>' +
      (ONLINE ? '<div class="pay-options" id="payOptions" role="radiogroup" aria-label="Payment method">' +
        '<label class="pay-opt" id="payOnlineOpt"><input type="radio" name="pay" value="online"' + (payMethod === 'online' ? ' checked' : '') + '>' + I.card + '<div><strong>Pay online</strong><span>UPI, cards, netbanking or wallets — secured by Razorpay.</span><em class="pay-logos">UPI · Visa · Mastercard · RuPay</em></div></label>' +
        (COD ? '<label class="pay-opt"><input type="radio" name="pay" value="cod"' + (payMethod === 'cod' ? ' checked' : '') + '>' + I.cash + '<div><strong>Cash on delivery</strong><span>Pay in cash when your order arrives' + (S.codFee ? ' (+' + money(S.codFee) + ' COD fee)' : '') + '.</span></div></label>' : '') +
        '</div><p class="hint" id="payUnavailable" hidden>Online payment is not available right now — please choose cash on delivery.</p>'
      : '<div class="cod-card">' + I.cash + '<div><strong>Cash on delivery</strong><span>Pay ' + money(t.total) + ' in cash when your order arrives' + (S.codFee ? ' (includes ' + money(S.codFee) + ' COD fee)' : '') + '. No card or online payment needed.</span></div></div>') +
      (WA ? '<div class="wa-note" id="waNote"' + (payMethod === 'online' ? ' hidden' : '') + '>' + I.wa + '<div><b>Confirm on WhatsApp.</b> After you place the order, WhatsApp opens with your order details. Just tap <b>Send</b> — our team confirms it and dispatches your parcel.</div></div>' : '') +
      '</section></div>' +
      '<aside class="summary" aria-label="Order summary"><h2>Your order</h2><div class="mini-lines">' + cart.map(function (l) {
        var p = byId(l.id);
        return '<div class="mini"><img src="' + img(p.img, 120) + '" alt=""><div><b>' + esc(p.name) + '</b>' + esc(l.size) + ' × ' + l.qty + '</div><span>' + money(p.price * l.qty) + '</span></div>';
      }).join('') + '</div><div id="sumRows">' + summaryRows(t) + '</div>' +
      '<button class="btn btn-lg btn-block" type="submit" id="placeBtn"></button>' +
      '<p class="secure-note">' + I.lock + 'Your details are only used to deliver your order</p>' +
      '<p class="muted" style="font-size:12px;margin:0;text-align:center">By placing the order you agree to our <a href="#/page/terms">terms</a>.</p></aside></form>';
    return { title: 'Checkout – ' + S.name, html: html, after: bindCheckout };
  }
  function bindCheckout() {
    var form = $('#checkoutForm');
    var rules = {
      name: function (v) { return v.trim().length >= 2; },
      phone: function (v) { return /^[6-9][0-9]{9}$/.test(v.replace(/\D/g, '').slice(-10)); },
      email: function (v) { return !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); },
      address: function (v) { return v.trim().length >= 8; },
      pincode: function (v) { return /^[1-9][0-9]{5}$/.test(v.trim()); },
      city: function (v) { return v.trim().length >= 2; },
      state: function (v) { return !!v; }
    };
    function check(name) {
      var el = form.elements[name], ok = rules[name](el.value);
      el.closest('.field').classList.toggle('invalid', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      return ok;
    }
    Object.keys(rules).forEach(function (n) { form.elements[n].addEventListener('blur', function () { if (this.value) check(n); }); });
    var btn = $('#placeBtn');
    function paint() {
      var t = totals();
      $('#sumRows').innerHTML = summaryRows(t);
      if (payMethod === 'online') { btn.className = 'btn btn-dark btn-lg btn-block'; btn.innerHTML = I.lock + 'Pay ' + money(t.total) + ' securely'; }
      else if (WA) { btn.className = 'btn btn-wa btn-lg btn-block'; btn.innerHTML = I.wa + 'Place order & confirm on WhatsApp'; }
      else { btn.className = 'btn btn-dark btn-lg btn-block'; btn.innerHTML = 'Place order · Cash on delivery'; }
      var wn = $('#waNote'); if (wn) wn.hidden = payMethod === 'online';
    }
    function setMethod(m) { payMethod = m; $$('input[name="pay"]').forEach(function (r) { r.checked = r.value === m; }); paint(); }
    $$('input[name="pay"]').forEach(function (r) { r.addEventListener('change', function () { if (r.checked) setMethod(r.value); }); });
    paint();
    if (ONLINE) {
      // Ask the order backend whether Razorpay keys are set up; hide online payment if not.
      var info = serverInfo ? Promise.resolve(serverInfo) : backend('info').then(function (j) { serverInfo = j; return j; });
      info.then(function (j) { if (!j || !j.razorpay) throw 0; }).catch(function () {
        var o = $('#payOnlineOpt'); if (!o) return;
        o.classList.add('disabled'); o.querySelector('input').disabled = true; $('#payUnavailable').hidden = false;
        if (COD) setMethod('cod'); else btn.disabled = true;
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = Object.keys(rules).filter(function (n) { return !check(n); });
      if (bad.length) { form.elements[bad[0]].focus(); toast('Please check the highlighted fields'); return; }
      var data = {};
      ['name', 'phone', 'email', 'address', 'landmark', 'pincode', 'city', 'state'].forEach(function (n) { data[n] = form.elements[n].value.trim(); });
      data.phone = data.phone.replace(/\D/g, '').slice(-10);
      customer = data; store.set('customer', customer);
      if (busy) return;
      var t = totals(), now = new Date();
      var sig = JSON.stringify([cart, coupon, data]);
      var order = {
        id: pendingPay && pendingPay.sig === sig ? pendingPay.id : 'TR' + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' + randCode(),
        date: now.toISOString(),
        items: cart.map(function (l) { var p = byId(l.id); return { id: p.id, name: p.name, size: l.size, qty: l.qty, price: p.price, img: p.img }; }),
        sub: t.sub, disc: t.disc, coupon: t.disc ? coupon : '', ship: t.ship, fee: t.fee, total: t.total,
        pay: payMethod, customer: data, status: 'Placed', waSent: false
      };
      if (payMethod === 'online') return payOnline(order, sig);
      orders.unshift(order); saveOrders();
      cart = []; coupon = ''; saveCart(); store.set('coupon', '');
      syncOrder(order);
      // Open WhatsApp with the full order so the customer can tap Send.
      if (WA) {
        var w = window.open(waLink(orderText(order)), '_blank');
        if (w) { try { w.opener = null; } catch (er) { /* ignore */ } markSent(order.id); }
      }
      location.hash = '#/order/' + order.id;
    });
  }
  var busy = false, pendingPay = null;
  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise(function (ok, fail) {
      var s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = ok; s.onerror = function () { fail(new Error('Could not load the payment page. Check your internet and try again.')); };
      document.head.appendChild(s);
    });
  }
  function payOnline(order, sig) {
    var btn = $('#placeBtn'), label = btn.innerHTML;
    function reset(msg) { busy = false; btn.disabled = false; btn.innerHTML = label; if (msg) toast(msg); }
    busy = true; btn.disabled = true; btn.textContent = 'Opening secure payment…';
    pendingPay = { id: order.id, sig: sig };
    var payload = { id: order.id, coupon: order.coupon, customer: order.customer, items: order.items.map(function (i) { return { id: i.id, size: i.size, qty: i.qty }; }) };
    Promise.all([backend('pay_start', { order: payload }), loadRazorpay()]).then(function (res) {
      var j = res[0];
      if (!j || !j.ok) throw new Error((j && j.error) || 'Could not start the payment. Please try again.');
      order.total = j.total; order.fee = 0;
      var rzp = new window.Razorpay({
        key: j.keyId, order_id: j.rzpOrderId, amount: j.amount, currency: 'INR',
        name: S.name, description: 'Order ' + order.id, image: new URL('assets/flame.png', location.href).href,
        prefill: { name: order.customer.name, contact: '+91' + order.customer.phone, email: order.customer.email || '' },
        notes: { order_id: order.id }, theme: { color: '#FF7F00' },
        modal: { ondismiss: function () { reset('Payment not completed. Your bag is saved — try again or choose cash on delivery.'); } },
        handler: function (r) {
          btn.textContent = 'Confirming payment…';
          var done = function (verified) {
            order.status = verified ? 'Paid' : 'Payment received'; order.paid = true; order.synced = true; order.paymentId = r.razorpay_payment_id;
            orders.unshift(order); saveOrders();
            cart = []; coupon = ''; saveCart(); store.set('coupon', ''); pendingPay = null; busy = false;
            location.hash = '#/order/' + order.id;
          };
          backend('pay_verify', { id: order.id, razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature })
            .then(function (v) { done(!!(v && v.ok)); }).catch(function () { done(false); });
        }
      });
      rzp.on('payment.failed', function (r) { toast('Payment failed: ' + ((r.error && r.error.description) || 'please try another method')); });
      rzp.open();
      btn.textContent = 'Complete payment in the window…';
    }).catch(function (err) { reset(err && err.message ? err.message : 'Could not start the payment. Please try again.'); });
  }
  function orderText(o) {
    var c = o.customer;
    return '🛍️ *New Trendulum order*\nOrder ID: *' + o.id + '*\n\n' +
      o.items.map(function (i) { return '• ' + i.name + ' (' + i.size + ') × ' + i.qty + ' = ' + money(i.price * i.qty); }).join('\n') +
      '\n\nItems: ' + money(o.sub) + (o.disc ? '\nCoupon ' + o.coupon + ': −' + money(o.disc) : '') + '\nDelivery: ' + (o.ship ? money(o.ship) : 'Free') + (o.fee ? '\nCOD fee: ' + money(o.fee) : '') +
      '\n*Total to pay on delivery: ' + money(o.total) + '*\nPayment: Cash on delivery' +
      '\n\n*Deliver to*\n' + c.name + '\n' + c.phone + (c.email ? '\n' + c.email : '') + '\n' + c.address + (c.landmark ? ', ' + c.landmark : '') + '\n' + c.city + ', ' + c.state + ' – ' + c.pincode +
      '\n\nPlease confirm my order. Thank you!';
  }
  function markSent(id) { orders.forEach(function (o) { if (o.id === id) { o.waSent = true; o.status = 'Sent on WhatsApp'; } }); saveOrders(); }
  function syncOrder(o) {
    // Sends the order to your Google Sheet (admin panel). Unsent orders are retried on the next visit.
    if (!S.orderEndpoint || o.synced || o.pay === 'online') return Promise.resolve();
    var payload = { id: o.id, items: o.items.map(function (i) { return { id: i.id, name: i.name, size: i.size, qty: i.qty, price: i.price }; }),
      sub: o.sub, disc: o.disc, coupon: o.coupon, ship: o.ship, fee: o.fee, total: o.total, customer: o.customer };
    return backend('create', { order: payload }).then(function (j) {
      if (j && j.ok) { o.synced = true; saveOrders(); }
    }).catch(function () { /* offline: retried later */ });
  }


  /* ---------- Order confirmation ---------- */
  function findOrder(id) { return orders.filter(function (o) { return o.id === id; })[0]; }
  function pageOrder(id) {
    var o = findOrder(id);
    if (!o) return pageNotFound();
    var html = '<div class="done-box"><span class="tick">' + I.check + '</span><p class="micro" style="margin:0">Order placed</p><h1 class="h1 no-dot" style="font-size:clamp(26px,3.4vw,42px)">Thank you, ' + esc(o.customer.name.split(' ')[0]) + '!</h1>' +
      '<span class="order-id">ORDER ID: ' + esc(o.id) + '</span>' +
      '<div class="step-list">' +
      (o.pay === 'online' ? '<div class="ok"><b class="k">✓</b><span><b>Payment of ' + money(o.total) + ' received.</b> ' + (o.status === 'Paid' ? 'Your order is confirmed.' : 'We\'re confirming it with the bank — no need to pay again.') + '</span></div>' +
        '<div><b class="k">2</b><span>We pack your order and hand it to the courier. Tracking appears in <a href="#/orders">My orders</a>.</span></div>' +
        '<div><b class="k">3</b><span>Delivery by <b>' + deliveryRange() + '</b>. Nothing to pay at the door.</span></div></div>' : '') +
      (o.pay === 'online' ? '' : '<div class="ok"><b class="k">✓</b><span>Your order is saved.</span></div>' +
      (WA ? '<div class="' + (o.waSent ? 'ok' : '') + '"><b class="k">' + (o.waSent ? '✓' : '2') + '</b><span><b>Send it to us on WhatsApp</b> so we can confirm it. ' + (o.waSent ? 'If you haven\'t tapped Send yet, use the button below.' : 'Tap the green button below, then tap Send.') + '</span></div>'
          : '<div><b class="k">2</b><span>Our team will contact you on <b>' + esc(o.customer.phone) + '</b> to confirm your order.</span></div>') +
      '<div><b class="k">3</b><span>Once confirmed, we deliver by <b>' + deliveryRange() + '</b>. Pay <b>' + money(o.total) + '</b> in cash at delivery.</span></div></div>') +
      (WA && o.pay !== 'online' ? '<a class="btn btn-wa btn-lg btn-block" target="_blank" rel="noopener" data-act="wa-order" data-id="' + esc(o.id) + '" href="' + waLink(orderText(o)) + '">' + I.wa + (o.waSent ? 'Open WhatsApp again' : 'Confirm order on WhatsApp') + '</a>' : '') +
      '<table class="done-table"><tbody>' + o.items.map(function (i) { return '<tr><td>' + esc(i.name) + ' <span class="muted">(' + esc(i.size) + ' × ' + i.qty + ')</span></td><td>' + money(i.price * i.qty) + '</td></tr>'; }).join('') +
      (o.disc ? '<tr><td>Coupon ' + esc(o.coupon) + '</td><td>−' + money(o.disc) + '</td></tr>' : '') +
      '<tr><td>Delivery</td><td>' + (o.ship ? money(o.ship) : 'Free') + '</td></tr>' + (o.fee ? '<tr><td>COD fee</td><td>' + money(o.fee) + '</td></tr>' : '') +
      '<tr><td><b>Total — ' + (o.pay === 'online' ? 'paid online' : 'cash on delivery') + '</b></td><td><b>' + money(o.total) + '</b></td></tr></tbody></table>' +
      '<p class="muted" style="margin:0;font-size:14px;text-align:left;width:100%"><b>Delivering to:</b> ' + esc(o.customer.address + (o.customer.landmark ? ', ' + o.customer.landmark : '') + ', ' + o.customer.city + ', ' + o.customer.state + ' – ' + o.customer.pincode) + '</p>' +
      '<div class="btn-row center"><a class="btn btn-dark" href="#/orders">My orders</a><a class="btn btn-outline" href="#/shop">Continue shopping</a></div></div>';
    return { title: 'Order placed – ' + S.name, html: html };
  }

  /* ---------- My orders ---------- */
  function pageOrders() {
    var html = head('My orders', [['My orders']], '<p class="muted" style="margin:0">Orders placed on this device.' + (WA ? ' For updates, message us on WhatsApp.' : '') + '</p>') + '<div class="orders">' +
      (orders.length ? orders.map(function (o) {
        var d = new Date(o.date);
        var steps = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
        var live = o.liveStatus === 'New' ? 'Placed' : o.liveStatus;
        if (live === 'Awaiting payment') live = '';
        var at = live ? steps.indexOf(live) : (o.pay === 'online' || o.waSent || !WA ? 1 : 0);
        var label = live ? (live === 'Cancelled' ? 'Cancelled' : live) : esc(o.status);
        return '<article class="order-card"><div class="order-top"><div><b>Order ' + esc(o.id) + '</b><div class="muted" style="font-size:13px">Placed ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + money(o.total) + ' · ' + (o.pay === 'online' ? 'Paid online' : 'Cash on delivery') + '</div></div><span class="status">' + label + '</span></div>' +
          '<div class="thumbs">' + o.items.map(function (i) { return '<img src="' + img(i.img, 120) + '" alt="' + esc(i.name) + '">'; }).join('') + '</div>' +
          (live === 'Cancelled' ? '<p class="warn" style="margin:0">This order was cancelled. Contact us if you have questions.</p>'
            : '<div class="track" aria-label="Order progress">' + (live ? steps : ['Placed', o.pay === 'online' ? 'Paid' : WA ? 'Sent on WhatsApp' : 'Confirmed', 'Shipped', 'Delivered']).map(function (s, k) { return '<div class="' + (k <= at ? 'on' : '') + '">' + s + '</div>'; }).join('') + '</div>') +
          (o.awb && live !== 'Cancelled' ? '<p class="ship-line">' + I.truck + '<span>' + esc(o.courier || 'Courier') + ' · AWB <b>' + esc(o.awb) + '</b>' + (o.tracking ? ' · ' + esc(o.tracking) : '') + '</span></p>' : '') +
          '<div class="btn-row">' + (o.trackUrl && live !== 'Cancelled' ? '<a class="btn btn-dark" target="_blank" rel="noopener" href="' + esc(o.trackUrl) + '">' + I.truck + 'Track parcel</a>' : '') + '<a class="btn btn-outline" href="#/order/' + esc(o.id) + '">View details</a>' + (WA ? '<a class="btn btn-wa" target="_blank" rel="noopener" href="' + waLink('Hi Trendulum! I need an update on my order ' + o.id) + '">' + I.wa + 'Ask about this order</a>' : '<a class="btn btn-outline" href="#/page/contact">Get help</a>') + '</div></article>';
      }).join('') : emptyState('You haven\'t placed any orders on this device yet.')) + '</div>';
    return { title: 'My orders – ' + S.name, html: html, after: refreshLiveStatus };
  }

  var liveChecked = false;
  function refreshLiveStatus() {
    // Ask the order sheet for the latest status of each order on this device.
    if (!S.orderEndpoint || liveChecked || !orders.length) return;
    liveChecked = true;
    Promise.all(orders.slice(0, 10).map(function (o) {
      return backend('track', { id: o.id, phone: o.customer.phone }).then(function (j) { if (j && j.ok && j.status) { o.liveStatus = j.status; o.awb = j.awb || ''; o.courier = j.courier || ''; o.tracking = j.tracking || ''; o.trackUrl = /^https:\/\//.test(j.trackUrl || '') ? j.trackUrl : ''; } }).catch(function () { /* offline */ });
    })).then(function () { saveOrders(); if ((parseHash() || {}).parts && parseHash().parts[0] === 'orders') route(); setTimeout(function () { liveChecked = false; }, 30000); });
  }

  /* ---------- Info pages ---------- */
  var PAGES = {
    about: ['About Trendulum', function () {
      return '<p>Trendulum is an online store for people who love to look good without the hassle. We pick what\'s trending in <b>bags, watches and shoes</b> and make it simple to buy — clear prices, cash on delivery, and a real person confirming every order.</p>' +
        '<h2>Our name</h2><p>Trends swing like a pendulum — what\'s hot today comes back around tomorrow. Trendulum keeps you on the right side of the swing.</p>' +
        '<h2>Our promise</h2><ul><li>Hand-picked styles, checked before they ship</li><li>Cash on delivery on every order</li><li>Free delivery on orders above ' + money(S.freeShippingAbove) + '</li><li>' + S.returnDays + '-day easy returns and exchanges</li></ul>';
    }],
    contact: ['Contact us', function () {
      return '<p>Questions about sizes, an order or a return? We\'re happy to help.</p><div class="contact-grid">' +
        (WA ? '<div class="contact-card">' + I.wa + '<h3>WhatsApp</h3><p><a target="_blank" rel="noopener" href="' + waLink('Hi Trendulum!') + '">Chat with us on WhatsApp</a><br>' + esc(S.supportHours) + '</p></div>'
            : '<div class="contact-card">' + I.phone + '<h3>Support hours</h3><p>' + esc(S.supportHours) + '</p></div>') +
        '<div class="contact-card">' + I.mail + '<h3>Email</h3><p>' + esc(S.email) + '</p></div>' +
        '<div class="contact-card">' + I.pin + '<h3>Address</h3><p>' + esc(S.address) + '</p></div></div>' +
        '<h2>Send us a message</h2><form id="contactForm" class="contact-form" novalidate><div class="form-grid">' +
        '<div class="field"><label for="c_name">Your name</label><input id="c_name" required autocomplete="name"></div>' +
        '<div class="field"><label for="c_phone">Mobile number <span class="hint">(optional)</span></label><input id="c_phone" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national"></div>' +
        '<div class="field full"><label for="c_msg">How can we help?</label><textarea id="c_msg" required></textarea></div></div>' +
        (WA ? '<button class="btn btn-wa btn-lg" type="submit">' + I.wa + 'Send on WhatsApp</button>' : '<button class="btn btn-dark btn-lg" type="submit">' + I.mail + 'Send by email</button>') + '</form>';
    }],
    faq: ['FAQs', function () {
      var q = [
        ['Do I need an account to order?', 'No. Add items to your bag, enter your address and place the order. That\'s it.'],
        ['How do I pay?', ONLINE ? 'Two ways: pay online at checkout with UPI, cards, netbanking or wallets (secured by Razorpay — we never see your card details), or choose cash on delivery and pay when your order arrives.' : 'Cash on delivery only. You pay in cash when your order reaches you. No card or online payment is needed.'],
        WA ? ['Why do I confirm on WhatsApp?', 'After you place an order, WhatsApp opens with your order details. Tap Send and our team confirms it personally before dispatch. This keeps every cash-on-delivery order genuine.']
           : ['How is my order confirmed?', 'After you place an order, our team contacts you on your mobile number to confirm it before dispatch.'],
        ['How long does delivery take?', 'Orders are delivered in ' + S.deliveryDays + '. Delivery is free on orders above ' + money(S.freeShippingAbove) + ', otherwise ' + money(S.shippingFee) + '.'],
        ['How do I find my size?', 'Open any shoe and tap “Size guide”. If you\'re between sizes, we suggest one size up. Bags and watches are one size.'],
        ['Can I return or exchange?', 'Yes, within ' + S.returnDays + ' days of delivery if the item is unused with tags on. ' + (WA ? 'Message us on WhatsApp' : 'Contact us') + ' with your order ID.'],
        ['How do I use a coupon?', 'Type the code in the “Coupon code” box in your bag and tap Apply. Try WELCOME10 for 10% off.'],
        ['Where can I see my orders?', 'Tap “Track my orders” at the bottom of any page. Orders placed on this device are listed there.']
      ];
      return q.map(function (x, i) { return '<details class="acc"' + (i === 0 ? ' open' : '') + '><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('');
    }],
    shipping: ['Delivery & returns', function () {
      return '<h2>Delivery</h2><ul><li>We deliver across India in <b>' + esc(S.deliveryDays) + '</b>.</li><li>Delivery is <b>free</b> on orders above ' + money(S.freeShippingAbove) + '. Below that, it costs ' + money(S.shippingFee) + '.</li><li>All orders are <b>cash on delivery</b>' + (S.codFee ? ' (' + money(S.codFee) + ' COD fee)' : '') + '. Please keep the exact amount ready.</li><li>Every order is confirmed with you before it ships.</li></ul>' +
        '<h2>Returns & exchanges</h2><ul><li>Return or exchange within <b>' + S.returnDays + ' days</b> of delivery.</li><li>Items must be unused, unwashed and with original tags and box.</li><li>Refunds for cash orders are sent to your UPI or bank account within 5–7 business days after we receive the item.</li><li>To start a return, ' + (WA ? 'message us on WhatsApp' : 'contact us') + ' with your order ID.</li></ul>';
    }],
    privacy: ['Privacy policy', function () {
      return '<p>We respect your privacy. This page explains what we collect and why.</p><h2>What we collect</h2><p>When you place an order we collect your name, mobile number, optional email and delivery address. We use these only to confirm and deliver your order.</p>' +
        (WA ? '<h2>WhatsApp</h2><p>When you confirm on WhatsApp, your order details are sent from your own WhatsApp to ours. We use that chat only for your order.</p>' : '') +
        '<h2>What we store on your device</h2><p>Your bag, wishlist and past orders are saved in your browser so they\'re still there when you come back. Clear your browser data to remove them.</p>' +
        '<h2>Sharing</h2><p>We never sell your information. We share your address only with our delivery partner.</p>';
    }],
    terms: ['Terms of use', function () {
      return '<p>By using this website and placing an order, you agree to these terms.</p><h2>Orders</h2><p>An order is confirmed only after our team confirms it with you. We may cancel an order if an item is out of stock or a price was shown incorrectly.</p>' +
        '<h2>Payment</h2><p>All orders are cash on delivery. Prices are in Indian Rupees and include taxes.</p><h2>Delivery and returns</h2><p>See <a href="#/page/shipping">Delivery & returns</a>.</p><h2>Product images</h2><p>Colours may look slightly different depending on your screen.</p>';
    }]
  };
  function pageInfo(slug) {
    var pg = PAGES[slug];
    if (!pg) return pageNotFound();
    return { title: pg[0] + ' – ' + S.name, html: head(pg[0], [[pg[0]]]) + '<div class="prose">' + pg[1]() + '</div>', after: slug === 'contact' ? bindContact : null };
  }
  function bindContact() {
    $('#contactForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = $('#c_name').value.trim(), ph = $('#c_phone').value.trim(), m = $('#c_msg').value.trim();
      if (!n || !m) { toast('Please add your name and message'); return; }
      var text = 'Hi Trendulum, this is ' + n + (ph ? ' (' + ph + ')' : '') + '.\n\n' + m;
      if (WA) window.open(waLink(text), '_blank', 'noopener');
      else location.href = 'mailto:' + S.email + '?subject=' + encodeURIComponent('Question from ' + n) + '&body=' + encodeURIComponent(text);
    });
  }
  function pageNotFound() {
    return { title: 'Page not found – ' + S.name, html: emptyState('Sorry, we couldn\'t find that page.', '<a class="btn btn-dark" href="#/">Go to home page</a>') };
  }

  function sizeGuide(cat) {
    function table(head, rows) { return '<table class="size-table"><thead><tr><th>' + head.join('</th><th>') + '</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') + '</tbody></table>'; }
    if (cat === 'shoes') return '<h2 id="modalTitle" class="h2" style="font-size:18px">Shoe size guide</h2><p class="muted">Measure your foot from heel to longest toe.</p>' +
      table(['UK', 'EU', 'Foot length'], [['5', '38', '23.5 cm'], ['6', '39', '24.4 cm'], ['7', '41', '25.4 cm'], ['8', '42', '26.2 cm'], ['9', '43', '27.1 cm'], ['10', '44', '27.9 cm'], ['11', '45', '28.8 cm']]);
    return '<h2 id="modalTitle" class="h2" style="font-size:18px">Clothing size guide</h2><p class="muted">Measure around the fullest part of your chest.</p>' +
      table(['Size', 'Chest (in)', 'Chest (cm)'], [['XS', '34–36', '86–91'], ['S', '36–38', '91–97'], ['M', '38–40', '97–102'], ['L', '40–42', '102–107'], ['XL', '42–44', '107–112'], ['XXL', '44–46', '112–117']]) +
      '<p class="muted" style="font-size:13px">Between sizes? Go one size up for a relaxed fit.</p>';
  }

  /* ================= ROUTER ================= */
  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/';
    if (h.charAt(0) !== '/') return null;
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, query = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) query[decodeURIComponent(a[0])] = decodeURIComponent((a[1] || '').replace(/\+/g, ' ')); });
    return { parts: path.split('/').filter(Boolean), query: query };
  }
  function route() {
    var r = parseHash();
    if (!r) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); return; }
    var p = r.parts, view, tab = '', nav = '';
    if (!p.length) { view = pageHome(); tab = 'home'; }
    else if (p[0] === 'shop') { view = pageShop(p[1], r.query); tab = 'shop'; nav = p[1] || 'shop'; }
    else if (p[0] === 'product') { view = pageProduct(p[1]); tab = 'shop'; nav = (byId(p[1]) || {}).cat || ''; }
    else if (p[0] === 'wishlist') { view = pageWishlist(); tab = 'wishlist'; }
    else if (p[0] === 'cart') { view = pageCart(); tab = 'cart'; }
    else if (p[0] === 'checkout') { view = pageCheckout(); tab = 'cart'; }
    else if (p[0] === 'order') view = pageOrder(p[1]);
    else if (p[0] === 'orders') view = pageOrders();
    else if (p[0] === 'page') view = pageInfo(p[1]);
    else view = pageNotFound();
    if (!view) return;
    document.title = view.title;
    main.innerHTML = view.html;
    if (view.after) view.after();
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === nav); });
    $$('.bottom-nav a').forEach(function (a) { var on = a.dataset.tab === tab; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#hdrQ').value = r.query.q || '';
    window.scrollTo(0, 0);
    if (!(r.query.s === '1')) main.focus({ preventScroll: true });
  }

  /* ================= GLOBAL EVENTS ================= */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act], [data-close]');
    if (!t) return;
    if (t.hasAttribute('data-close')) { closeModal(); return; }
    var act = t.dataset.act, id = t.dataset.id, i = +t.dataset.i;
    if (act === 'wish') { e.preventDefault(); toggleWish(id); }
    else if (act === 'quick') {
      var p = byId(id);
      if (oneSize(p)) { addToCart(p.id, p.sizes[0], 1); toast(p.name + ' added to bag', ['#/cart', 'View bag']); }
      else location.hash = '#/product/' + id;
    }
    else if (act === 'size') { pdp.size = t.dataset.size; $$('.size-btn').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.size === pdp.size)); }); $('#sizeWarn').hidden = true; }
    else if (act === 'pqty') { pdp.qty = Math.max(1, Math.min(10, pdp.qty + (+t.dataset.d))); $('#pqty').textContent = pdp.qty; }
    else if (act === 'add' || act === 'buy') {
      if (!pdp.size) { $('#sizeWarn').hidden = false; $('.size-btn').focus(); return; }
      var prod = byId(pdp.id);
      addToCart(pdp.id, pdp.size, pdp.qty);
      if (act === 'buy') location.hash = '#/checkout';
      else toast(prod.name + ' added to bag', ['#/cart', 'View bag']);
    }
    else if (act === 'ask') {
      var ap = byId(pdp.id);
      window.open(waLink('Hi Trendulum! I\'m interested in *' + ap.name + '* (' + money(ap.price) + ')' + (pdp.size && !oneSize(ap) ? ', size ' + pdp.size : '') + '.\n' + location.href), '_blank', 'noopener');
    }
    else if (act === 'wa-order') { markSent(id); setTimeout(route, 400); }
    else if (act === 'inc' || act === 'dec') {
      cart[i].qty += act === 'inc' ? 1 : -1;
      if (cart[i].qty > 10) cart[i].qty = 10;
      if (cart[i].qty <= 0) cart.splice(i, 1);
      saveCart(); refreshCart();
    }
    else if (act === 'remove') { var gone = byId(cart[i].id); cart.splice(i, 1); saveCart(); refreshCart(); toast(gone.name + ' removed'); }
    else if (act === 'save') { var l = cart[i]; if (wish.indexOf(l.id) < 0) wish.push(l.id); cart.splice(i, 1); saveWish(); saveCart(); refreshCart(); toast('Moved to wishlist', ['#/wishlist', 'View']); }
    else if (act === 'uncoupon') { coupon = ''; store.set('coupon', ''); refreshCart(); }
    else if (act === 'clear-filters') { shopState.cats = []; shopState.types = []; shopState.price = 'any'; shopState.q = ''; var sq = $('#shopQ'); if (sq) sq.value = ''; renderFilters(); renderResults(); }
    else if (act === 'sizeguide') openModal(sizeGuide(t.dataset.cat));
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
  $('#newsForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('#newsEmail').value.trim();
    var list = store.get('newsletter', []); if (list.indexOf(em) < 0) list.push(em); store.set('newsletter', list);
    if (S.orderEndpoint) backend('subscribe', { email: em }).catch(function () { /* ignore */ });
    e.target.innerHTML = '<p class="micro" style="margin:0;color:var(--green)">✓ Thanks! You\'re on the list.</p>';
  });
  $('#hdrSearch').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('#hdrQ').value.trim();
    location.hash = q ? '#/shop?q=' + encodeURIComponent(q) : '#/shop';
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('storage', function (e) {
    if (e.key === 'trendulum_cart') { cart = store.get('cart', []).filter(function (l) { return byId(l.id); }); updateCounts(); }
    if (e.key === 'trendulum_wish') { wish = store.get('wish', []).filter(byId); updateCounts(); }
  });

  /* ---------- start ---------- */
  function fillMarquee(el, items) { var row = items.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join(''); el.innerHTML = row + row + row + row; }
  if (S.announcements && S.announcements.length) { fillMarquee($('#marqueeTrack'), S.announcements); $('#announce').hidden = false; }
  $('#footerPromise').innerHTML = promise();
  $$('[data-catcount]').forEach(function (el) { var k = el.dataset.catcount; el.textContent = P.filter(function (p) { return p.cat === k; }).length; });
  $$('[data-wa-chat]').forEach(function (a) { if (WA) a.href = waLink('Hi Trendulum! I have a question.'); else a.hidden = true; });
  $('#year').textContent = new Date().getFullYear();
  $$('[data-store="address"]').forEach(function (el) { el.textContent = S.address; });
  updateCounts();
  route();
  orders.filter(function (o) { return !o.synced; }).slice(0, 5).forEach(syncOrder);
})();
