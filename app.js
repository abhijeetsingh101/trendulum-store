/* Trendulum store — plain JavaScript, no libraries, no build step.
   Settings live in config.js, products in products.js. */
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
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem('trendulum_' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('trendulum_' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
  };

  /* ---------- saved state ---------- */
  var cart = store.get('cart', []).filter(function (l) { return byId(l.id); });
  var wish = store.get('wish', []).filter(byId);
  var coupon = store.get('coupon', '');
  var orders = store.get('orders', []);
  var customer = store.get('customer', {});
  function saveCart() { store.set('cart', cart); updateCounts(); }
  function saveWish() { store.set('wish', wish); updateCounts(); }

  /* ---------- icons ---------- */
  var I = {
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l1 14H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
    ret: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
    cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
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
    return { sub: sub, mrp: mrp, count: count, disc: disc, couponOk: couponOk, ship: ship, total: after + ship, savings: (mrp - sub) + disc };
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
  function openModal(html) {
    lastFocus = document.activeElement;
    $('#modalBody').innerHTML = html;
    $('#modal').hidden = false;
    $('.modal-x').focus();
  }
  function closeModal() { $('#modal').hidden = true; if (lastFocus) lastFocus.focus(); }

  /* ---------- cart & wishlist actions ---------- */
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
      '<a class="card-img" href="#/product/' + p.id + '" tabindex="-1" aria-hidden="true"><img loading="lazy" src="' + img(p.img, 600) + '"' + srcset(p.img) + ' alt="" width="600" height="600"></a>' +
      (p.badge === 'trending' ? '<span class="badge">' + flame + 'Hot</span>' : p.badge === 'new' ? '<span class="badge new">New</span>' : '') +
      '<button class="wish-btn" data-act="wish" data-id="' + p.id + '" aria-pressed="' + inWish + '" aria-label="Save ' + esc(p.name) + ' to wishlist">' + I.heart + '</button>' +
      '<div class="card-body"><span class="card-cat">' + esc(p.type) + '</span>' +
      '<a class="card-title" href="#/product/' + p.id + '">' + esc(p.name) + '</a>' +
      '<div class="price-row"><span class="price">' + money(p.price) + '</span>' + (o ? '<span class="mrp">' + money(p.mrp) + '</span><span class="off">' + o + '% off</span>' : '') + '</div>' +
      '<button class="btn btn-outline quick" data-act="quick" data-id="' + p.id + '">' + (oneSize(p) ? 'Add to bag' : 'Choose size') + '</button>' +
      '</div></article>';
  }
  function grid(list) { return '<div class="grid">' + list.map(card).join('') + '</div>'; }
  function crumbs(items) {
    return '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a>' + items.map(function (it) { return '<span aria-hidden="true">›</span>' + (it[1] ? '<a href="' + it[1] + '">' + esc(it[0]) + '</a>' : '<span aria-current="page">' + esc(it[0]) + '</span>'); }).join('') + '</nav>';
  }
  function emptyState(msg, cta) {
    return '<div class="empty-state"><img src="assets/flame.png" alt=""><p>' + msg + '</p>' + (cta || '<a class="btn btn-primary" href="#/shop">Start shopping</a>') + '</div>';
  }
  function trustCards() {
    return '<section class="section trust"><div class="wrap"><div class="section-head"><h2 class="h2">Shop with confidence</h2><p>Here is our promise on every order.</p></div><div class="trust-grid">' +
      '<div class="trust-card">' + I.shield + '<h3>Safe checkout</h3><p>Your details stay private and are never sold.</p></div>' +
      '<div class="trust-card">' + I.ret + '<h3>' + S.returnDays + '-day easy returns</h3><p>Not right? Send it back for a refund or exchange.</p></div>' +
      '<div class="trust-card">' + I.cash + '<h3>Cash on delivery</h3><p>Pay only when your order reaches your door.</p></div>' +
      '<div class="trust-card">' + I.chat + '<h3>Real people to help</h3><p>Call or WhatsApp ' + esc(S.phoneDisplay) + ', ' + esc(S.supportHours) + '.</p></div>' +
      '</div></div></section>';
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

  /* ================= PAGES ================= */

  /* ---------- Home ---------- */
  function pageHome() {
    var trending = P.filter(function (p) { return p.badge === 'trending'; }).slice(0, 8);
    var fresh = sortList(P, 'new').slice(0, 4);
    var html =
      '<section class="hero"><img class="hero-img" src="' + img(B.hero, 1600) + '"' + srcset(B.hero, '100vw') + ' alt="" fetchpriority="high">' +
      '<div class="hero-inner"><div class="pendulum" aria-hidden="true"><div class="swing"><div class="string"></div><img src="assets/flame.png" alt=""></div></div>' +
      '<p class="eyebrow">Clothes · Watches · Shoes</p><h1 class="h1">Find what\'s trending.<br>Wear it today.</h1>' +
      '<p class="lead">Hand-picked styles that swing with the season. Simple to shop, safe to pay, easy to return.</p>' +
      '<div class="btn-row center"><a class="btn btn-primary btn-lg" href="#/shop">Start shopping</a><a class="btn btn-outline btn-lg" href="#how">How it works</a></div></div></section>' +

      '<div class="trust-strip"><div class="wrap">' +
      '<div class="trust-item">' + I.truck + 'Free delivery above ' + money(S.freeShippingAbove) + '</div>' +
      '<div class="trust-item">' + I.cash + 'Cash on delivery</div>' +
      '<div class="trust-item">' + I.ret + S.returnDays + '-day easy returns</div>' +
      '<div class="trust-item">' + I.shield + 'Safe & private checkout</div></div></div>' +

      '<section class="section"><div class="wrap"><div class="section-head"><p class="eyebrow">Shop by category</p><h2 class="h2">What are you looking for?</h2></div><div class="g3">' +
      Object.keys(C).map(function (k) {
        return '<a class="cat-tile" href="#/shop/' + k + '"><img loading="lazy" src="' + img(C[k].img, 800) + '"' + srcset(C[k].img, '(max-width: 720px) 100vw, 33vw') + ' alt="">' +
          '<div class="cat-text"><h3>' + C[k].label + '</h3><p>' + C[k].blurb + '</p><span class="pill-cta">Shop ' + C[k].label + ' →</span></div></a>';
      }).join('') + '</div></div></section>' +

      '<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><p class="eyebrow">' + flame + ' Hot right now</p><h2 class="h2">Trending this week</h2><p>Tap any item to see sizes and details.</p></div>' +
      grid(trending) + '<div class="btn-row center" style="margin-top:28px"><a class="btn btn-dark" href="#/shop">See all products</a></div></div></section>' +

      '<section class="section" style="padding-top:0"><div class="wrap"><div class="promo"><div class="promo-text"><p class="eyebrow" style="color:var(--amber)">Welcome offer</p>' +
      '<h2 class="h2">10% off your first order</h2><p>Use code <span class="code">WELCOME10</span> in your bag. Free delivery on orders above ' + money(S.freeShippingAbove) + '.</p>' +
      '<div><a class="btn btn-primary" href="#/shop">Shop the offer</a></div></div><img loading="lazy" src="' + img(B.promo, 1000) + '"' + srcset(B.promo, '(max-width: 900px) 100vw, 50vw') + ' alt="A shopper carrying bags"></div></div></section>' +

      '<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><p class="eyebrow">Just landed</p><h2 class="h2">New arrivals</h2></div>' + grid(fresh) + '</div></section>' +

      '<section class="section" id="how" style="padding-top:0;scroll-margin-top:90px"><div class="wrap"><div class="section-head"><h2 class="h2">Ordering is as easy as 1, 2, 3</h2><p>No account needed. No complicated steps.</p></div><div class="steps">' +
      '<div class="step"><span class="num">1</span><h3>Pick something you love</h3><p>Browse clothes, watches or shoes and tap an item.</p></div>' +
      '<div class="step"><span class="num">2</span><h3>Choose size, add to bag</h3><p>One tap for your size. Change quantities any time.</p></div>' +
      '<div class="step"><span class="num">3</span><h3>Pay your way</h3><p>Cash on delivery' + (S.upiId ? ' or UPI' : '') + '. We deliver in ' + esc(S.deliveryDays) + '.</p></div>' +
      '</div></div></section>' +

      trustCards() +

      '<section class="section"><div class="wrap"><div class="newsletter"><h2 class="h2">Be first to know what\'s trending</h2><p>New arrivals and offers, once a week. No spam.</p>' +
      '<form class="inline-form" id="newsForm"><label for="newsEmail" class="sr-only">Email address</label><input id="newsEmail" type="email" required placeholder="Your email address" autocomplete="email"><button class="btn btn-primary" type="submit">Subscribe</button></form></div></div></section>';
    return { title: S.name + ' – ' + S.tagline, html: html };
  }

  /* ---------- Shop ---------- */
  var shopState = { cats: [], types: [], price: 'any', sort: 'popular', q: '' };
  var PRICE = { any: [0, Infinity, 'Any price'], u1: [0, 999, 'Under ₹1,000'], u3: [1000, 2999, '₹1,000 – ₹2,999'], u5: [3000, 4999, '₹3,000 – ₹4,999'], o5: [5000, Infinity, '₹5,000 and above'] };

  function shopResults() {
    var s = shopState, q = s.q.trim().toLowerCase();
    var list = P.filter(function (p) {
      var pr = PRICE[s.price];
      return (!s.cats.length || s.cats.indexOf(p.cat) >= 0) &&
        (!s.types.length || s.types.indexOf(p.type) >= 0) &&
        p.price >= pr[0] && p.price <= pr[1] &&
        (!q || (p.name + ' ' + p.type + ' ' + p.cat + ' ' + p.colour + ' ' + p.desc).toLowerCase().indexOf(q) >= 0);
    });
    return sortList(list, s.sort);
  }
  function pageShop(cat, query) {
    shopState.cats = cat && C[cat] ? [cat] : [];
    shopState.types = [];
    shopState.price = 'any';
    shopState.q = query.q || '';
    if (query.sort) shopState.sort = query.sort;
    var title = cat && C[cat] ? C[cat].label : (shopState.q ? 'Search results' : 'Shop all');
    var html = '<div class="wrap page-head">' + crumbs([[title]]) + '<h1 class="h1">' + esc(title) + '</h1>' +
      (shopState.q ? '<p class="muted">Showing results for “' + esc(shopState.q) + '”</p>' : '') + '</div>' +
      '<div class="wrap shop-layout"><aside class="filters" id="filters" aria-label="Filters"></aside><div>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Category">' +
      '<button class="chip" data-chip="">All</button>' + Object.keys(C).map(function (k) { return '<button class="chip" data-chip="' + k + '">' + C[k].label + '</button>'; }).join('') +
      '</div><div class="btn-row"><button class="btn btn-outline filter-toggle" id="filterToggle" aria-expanded="false" aria-controls="filters">' + I.filter + 'Filters</button>' +
      '<label class="sr-only" for="sortSel">Sort by</label><select class="select" id="sortSel">' +
      [['popular', 'Sort: Popular'], ['new', 'Newest first'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['off', 'Biggest discount']].map(function (o) { return '<option value="' + o[0] + '"' + (shopState.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></div></div><p class="result-count muted" id="resultCount" aria-live="polite"></p><div id="results"></div></div></div>';
    return { title: title + ' – ' + S.name, html: html, after: bindShop };
  }
  function renderFilters() {
    var s = shopState;
    var pool = P.filter(function (p) { return !s.cats.length || s.cats.indexOf(p.cat) >= 0; });
    var types = []; pool.forEach(function (p) { if (types.indexOf(p.type) < 0) types.push(p.type); });
    s.types = s.types.filter(function (t) { return types.indexOf(t) >= 0; });
    $('#filters').innerHTML =
      '<div class="filter-group"><h3>Category</h3>' + Object.keys(C).map(function (k) { return '<label class="check"><input type="checkbox" data-f="cat" value="' + k + '"' + (s.cats.indexOf(k) >= 0 ? ' checked' : '') + '>' + C[k].label + '</label>'; }).join('') + '</div>' +
      '<div class="filter-group"><h3>Type</h3>' + types.map(function (t) { return '<label class="check"><input type="checkbox" data-f="type" value="' + esc(t) + '"' + (s.types.indexOf(t) >= 0 ? ' checked' : '') + '>' + esc(t) + '</label>'; }).join('') + '</div>' +
      '<div class="filter-group"><h3>Price</h3>' + Object.keys(PRICE).map(function (k) { return '<label class="check"><input type="radio" name="price" data-f="price" value="' + k + '"' + (s.price === k ? ' checked' : '') + '>' + PRICE[k][2] + '</label>'; }).join('') + '</div>' +
      '<button class="btn btn-outline" data-act="clear-filters">Clear all filters</button>';
    $$('.chip').forEach(function (c) { var k = c.dataset.chip; c.setAttribute('aria-pressed', String(k ? (s.cats.length === 1 && s.cats[0] === k) : !s.cats.length)); });
  }
  function renderResults() {
    var list = shopResults();
    $('#resultCount').textContent = list.length + (list.length === 1 ? ' product' : ' products');
    $('#results').innerHTML = list.length ? grid(list) : emptyState('No products match these filters.', '<button class="btn btn-primary" data-act="clear-filters">Clear filters</button>');
  }
  function bindShop() {
    renderFilters(); renderResults();
    $('#filters').addEventListener('change', function (e) {
      var t = e.target, f = t.dataset.f;
      if (f === 'cat' || f === 'type') {
        var arr = f === 'cat' ? shopState.cats : shopState.types;
        var i = arr.indexOf(t.value);
        if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i >= 0) arr.splice(i, 1);
      } else if (f === 'price') shopState.price = t.value;
      if (f === 'cat') renderFilters();
      renderResults();
    });
    $('#sortSel').addEventListener('change', function (e) { shopState.sort = e.target.value; renderResults(); });
    $('#filterToggle').addEventListener('click', function () {
      var f = $('#filters'), open = f.classList.toggle('open');
      this.setAttribute('aria-expanded', String(open));
    });
    $$('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        shopState.cats = c.dataset.chip ? [c.dataset.chip] : [];
        renderFilters(); renderResults();
      });
    });
  }

  /* ---------- Product ---------- */
  var pdp = { id: null, size: null, qty: 1 };
  function deliveryRange() {
    var d1 = new Date(), d2 = new Date();
    d1.setDate(d1.getDate() + 3); d2.setDate(d2.getDate() + 7);
    var f = function (d) { return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };
    return f(d1) + ' – ' + f(d2);
  }
  function pageProduct(id) {
    var p = byId(id);
    if (!p) return pageNotFound();
    pdp = { id: id, size: oneSize(p) ? p.sizes[0] : null, qty: 1 };
    var o = off(p), inWish = wish.indexOf(p.id) >= 0;
    var related = P.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).sort(function (a, b) { return (b.badge === 'trending') - (a.badge === 'trending'); }).slice(0, 4);
    var html = '<div class="wrap page-head">' + crumbs([[C[p.cat].label, '#/shop/' + p.cat], [p.name]]) + '</div>' +
      '<div class="wrap"><div class="pdp">' +
      '<div><div class="pdp-img" id="pdpImg"><img src="' + img(p.img, 1000) + '"' + srcset(p.img, '(max-width: 900px) 100vw, 55vw') + ' alt="' + esc(p.name + ', ' + p.colour) + '">' +
      (p.badge === 'trending' ? '<span class="badge">' + flame + 'Trending</span>' : p.badge === 'new' ? '<span class="badge new">New</span>' : '') + '</div>' +
      '<p class="muted" style="font-size:13px;text-align:center;margin:8px 0 0">Tap the photo to zoom</p></div>' +
      '<div class="pdp-info"><p class="eyebrow">' + esc(C[p.cat].label + ' · ' + p.type) + '</p><h1>' + esc(p.name) + '</h1>' +
      '<div class="pdp-price"><span class="price">' + money(p.price) + '</span>' + (o ? '<span class="mrp">MRP ' + money(p.mrp) + '</span><span class="off">' + o + '% off</span>' : '') + '</div>' +
      '<p class="tax-note">Inclusive of all taxes</p>' +
      '<p style="margin:0" class="muted">' + esc(p.desc) + '</p>' +
      '<p style="margin:0"><b>Colour:</b> ' + esc(p.colour) + '</p>' +
      '<div><p class="label"><span>' + (oneSize(p) ? 'Size' : 'Choose your size') + '</span>' + (p.cat !== 'watches' ? '<button class="link-btn" data-act="sizeguide" data-cat="' + p.cat + '">Size guide</button>' : '') + '</p>' +
      '<div class="sizes" role="group" aria-label="Sizes">' + p.sizes.map(function (z) { return '<button class="size-btn" data-act="size" data-size="' + esc(z) + '" aria-pressed="' + (pdp.size === z) + '">' + esc(z) + '</button>'; }).join('') + '</div>' +
      '<p class="warn" id="sizeWarn" role="alert" hidden>Please choose a size first.</p></div>' +
      '<div><p class="label">Quantity</p><div class="qty"><button data-act="pqty" data-d="-1" aria-label="One less">−</button><output id="pqty" aria-live="polite">1</output><button data-act="pqty" data-d="1" aria-label="One more">+</button></div></div>' +
      '<div class="pdp-actions"><button class="btn btn-dark btn-lg" data-act="add">' + I.bag + 'Add to bag</button><button class="btn btn-primary btn-lg" data-act="buy">Buy now</button>' +
      '<button class="wish-big" data-act="wish" data-id="' + p.id + '" aria-pressed="' + inWish + '" aria-label="Save to wishlist">' + I.heart + '</button></div>' +
      '<form class="pin-check" id="pinForm"><label for="pin" class="sr-only">Delivery pincode</label><input id="pin" inputmode="numeric" maxlength="6" placeholder="Enter pincode to check delivery" value="' + esc(customer.pincode || '') + '"><button class="btn btn-outline" type="submit">Check</button></form>' +
      '<p class="pin-result" id="pinResult" aria-live="polite"></p>' +
      '<ul class="perks"><li>' + I.check + (p.price >= S.freeShippingAbove ? 'Free delivery on this item' : 'Free delivery on orders above ' + money(S.freeShippingAbove)) + '</li>' +
      '<li>' + I.check + 'Easy ' + S.returnDays + '-day returns & exchanges</li><li>' + I.check + 'Cash on delivery available</li></ul>' +
      '<details class="acc" open><summary>Product details</summary><ul>' + p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></details>' +
      '<details class="acc"><summary>Delivery & returns</summary><p>Delivered in ' + esc(S.deliveryDays) + '. Free delivery on orders above ' + money(S.freeShippingAbove) + ', otherwise ' + money(S.shippingFee) + '. Return or exchange within ' + S.returnDays + ' days of delivery if unused with tags on.</p></details>' +
      '</div></div></div>' +
      (related.length ? '<section class="section" style="padding-top:10px"><div class="wrap"><div class="section-head"><h2 class="h2">You may also like</h2></div>' + grid(related) + '</div></section>' : '');
    return { title: p.name + ' – ' + S.name, html: html, after: bindProduct };
  }
  function bindProduct() {
    var box = $('#pdpImg');
    box.addEventListener('click', function (e) {
      var on = box.classList.toggle('zoomed');
      if (on) setOrigin(e);
    });
    box.addEventListener('mousemove', function (e) { if (box.classList.contains('zoomed')) setOrigin(e); });
    function setOrigin(e) { var r = box.getBoundingClientRect(); box.querySelector('img').style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; }
    $('#pinForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#pin').value.trim(), out = $('#pinResult');
      if (/^[1-9][0-9]{5}$/.test(v)) {
        customer.pincode = v; store.set('customer', customer);
        out.innerHTML = '<span style="color:var(--green);font-weight:600">✓ Delivery to ' + v + ' by ' + deliveryRange() + '.</span> Cash on delivery available.';
      } else out.innerHTML = '<span style="color:var(--red);font-weight:600">Please enter a valid 6-digit pincode.</span>';
    });
  }

  /* ---------- Wishlist ---------- */
  function pageWishlist() {
    var list = wish.map(byId).filter(Boolean);
    var html = '<div class="wrap page-head">' + crumbs([['Wishlist']]) + '<h1 class="h1">Your wishlist</h1><p class="muted">Items you saved for later. They stay here even if you close the page.</p></div>' +
      '<div class="wrap" style="padding-bottom:60px">' + (list.length ? grid(list) : emptyState('Your wishlist is empty. Tap the ♥ on any product to save it here.')) + '</div>';
    return { title: 'Wishlist – ' + S.name, html: html };
  }

  /* ---------- Bag ---------- */
  function pageCart() {
    var t = totals();
    var html = '<div class="wrap page-head">' + crumbs([['Bag']]) + '<h1 class="h1">Your bag</h1></div><div class="wrap" id="cartWrap">' + cartInner(t) + '</div>';
    return { title: 'Your bag – ' + S.name, html: html, after: bindCart };
  }
  function cartInner(t) {
    if (!cart.length) return '<div style="padding-bottom:60px">' + emptyState('Your bag is empty. Let\'s find something trending!') + '</div>';
    var need = S.freeShippingAbove - (t.sub - t.disc);
    var c = coupon && S.coupons[coupon];
    return '<div class="cart-layout"><div class="cart-lines">' + cart.map(function (l, i) {
      var p = byId(l.id);
      return '<div class="line"><a href="#/product/' + p.id + '"><img src="' + img(p.img, 240) + '" alt=""></a>' +
        '<div><a class="line-name" href="#/product/' + p.id + '">' + esc(p.name) + '</a><p class="line-meta">' + esc(l.size === 'One size' ? 'One size' : 'Size ' + l.size) + ' · ' + esc(p.colour) + ' · ' + money(p.price) + ' each</p>' +
        '<div class="line-actions"><button class="link-btn" data-act="save" data-i="' + i + '">Move to wishlist</button><button class="link-btn remove" data-act="remove" data-i="' + i + '">Remove</button></div></div>' +
        '<div class="line-right"><div class="qty"><button data-act="dec" data-i="' + i + '" aria-label="One less ' + esc(p.name) + '">−</button><span aria-live="polite">' + l.qty + '</span><button data-act="inc" data-i="' + i + '" aria-label="One more ' + esc(p.name) + '">+</button></div>' +
        '<span class="line-total">' + money(p.price * l.qty) + '</span></div></div>';
    }).join('') + '</div>' +
      '<aside class="summary" aria-label="Order summary"><h2>Order summary</h2>' +
      (need > 0 ? '<div class="ship-meter">Add <b>' + money(need) + '</b> more for <b>free delivery</b><div class="meter"><span style="width:' + Math.min(100, (t.sub - t.disc) / S.freeShippingAbove * 100) + '%"></span></div></div>'
        : '<div class="ship-meter">🎉 You\'ve unlocked <b>free delivery</b>!</div>') +
      '<div class="row"><span>Items (' + t.count + ')</span><span>' + money(t.sub) + '</span></div>' +
      (t.disc ? '<div class="row"><span>Coupon ' + esc(coupon) + '</span><span class="good">−' + money(t.disc) + '</span></div>' : '') +
      '<div class="row"><span>Delivery</span><span class="' + (t.ship ? '' : 'good') + '">' + (t.ship ? money(t.ship) : 'Free') + '</span></div>' +
      '<div class="row total"><span>Total</span><span>' + money(t.total) + '</span></div>' +
      (t.savings > 0 ? '<p class="coupon-msg ok" style="margin:0">You save ' + money(t.savings) + ' on this order</p>' : '') +
      '<form class="coupon" id="couponForm"><label for="couponIn" class="sr-only">Coupon code</label><input id="couponIn" placeholder="Coupon code" value="' + esc(coupon) + '" autocomplete="off"><button type="submit">' + (coupon ? 'Change' : 'Apply') + '</button></form>' +
      '<p class="coupon-msg ' + (coupon ? (t.couponOk ? 'ok' : 'bad') : '') + '" id="couponMsg">' + (coupon ? (t.couponOk ? '✓ ' + esc(c.label) : 'Add ' + money(c.minOrder - t.sub) + ' more to use ' + esc(coupon)) + ' <button class="link-btn" data-act="uncoupon" style="font-size:13px">Remove</button>' : 'Try <b>WELCOME10</b> for 10% off') + '</p>' +
      '<a class="btn btn-primary btn-lg btn-block" href="#/checkout">Checkout · ' + money(t.total) + '</a>' +
      '<a class="btn btn-outline btn-block" href="#/shop">Keep shopping</a>' +
      '<p class="secure-note">' + I.lock + 'Safe & private checkout</p></aside></div>';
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
  function bindCart() { bindCoupon(); }

  /* ---------- Checkout ---------- */
  var STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
  function field(id, label, opts) {
    opts = opts || {};
    var v = esc(customer[id] || '');
    var input = opts.select ? '<select id="f_' + id + '" name="' + id + '"' + (opts.req ? ' required' : '') + '><option value="">Select…</option>' + opts.select.map(function (s) { return '<option' + (customer[id] === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>'
      : opts.area ? '<textarea id="f_' + id + '" name="' + id + '"' + (opts.req ? ' required' : '') + ' autocomplete="' + (opts.ac || 'off') + '">' + v + '</textarea>'
      : '<input id="f_' + id + '" name="' + id + '" value="' + v + '"' + (opts.req ? ' required' : '') + ' type="' + (opts.type || 'text') + '"' + (opts.mode ? ' inputmode="' + opts.mode + '"' : '') + (opts.max ? ' maxlength="' + opts.max + '"' : '') + ' autocomplete="' + (opts.ac || 'off') + '">';
    return '<div class="field' + (opts.full ? ' full' : '') + '"><label for="f_' + id + '">' + label + (opts.req ? '' : ' <span class="hint">(optional)</span>') + '</label>' + input +
      (opts.hint ? '<span class="hint">' + opts.hint + '</span>' : '') + '<span class="err">' + (opts.err || 'Please fill this in.') + '</span></div>';
  }
  function pageCheckout() {
    if (!cart.length) { location.hash = '#/cart'; return null; }
    var t = totals();
    var html = '<div class="wrap page-head">' + crumbs([['Bag', '#/cart'], ['Checkout']]) + '<h1 class="h1">Checkout</h1><p class="muted">No account needed. It takes about a minute.</p></div>' +
      '<form class="wrap checkout-layout" id="checkoutForm" novalidate><div style="display:flex;flex-direction:column;gap:20px">' +
      '<section class="panel"><h2><span class="n">1</span>Your details</h2><div class="form-grid">' +
      field('name', 'Full name', { req: true, ac: 'name', full: true }) +
      field('phone', 'Mobile number', { req: true, type: 'tel', mode: 'numeric', max: 10, ac: 'tel-national', hint: 'We\'ll send order updates here', err: 'Enter a valid 10-digit mobile number.' }) +
      field('email', 'Email', { type: 'email', ac: 'email', err: 'Enter a valid email address.' }) +
      '</div></section>' +
      '<section class="panel"><h2><span class="n">2</span>Delivery address</h2><div class="form-grid">' +
      field('address', 'House no., building, street, area', { req: true, area: true, ac: 'street-address', full: true }) +
      field('landmark', 'Landmark', { full: true }) +
      field('pincode', 'Pincode', { req: true, mode: 'numeric', max: 6, ac: 'postal-code', err: 'Enter a valid 6-digit pincode.' }) +
      field('city', 'City / Town', { req: true, ac: 'address-level2' }) +
      field('state', 'State', { req: true, select: STATES, full: true, err: 'Please choose your state.' }) +
      '</div></section>' +
      '<section class="panel"><h2><span class="n">3</span>Payment</h2><div class="pay-options">' +
      '<label class="pay-opt"><input type="radio" name="pay" value="cod" checked><div><strong>Cash on delivery</strong><span>Pay in cash or UPI when your order arrives' + (S.codFee ? ' (+' + money(S.codFee) + ')' : '') + '.</span></div></label>' +
      (S.upiId ? '<label class="pay-opt"><input type="radio" name="pay" value="upi"><div><strong>Pay now by UPI</strong><span>GPay, PhonePe, Paytm or any UPI app. You\'ll see the payment link after placing the order.</span></div></label>' : '') +
      '</div></section></div>' +
      '<aside class="summary" aria-label="Order summary"><h2>Your order</h2><div class="mini-lines">' + cart.map(function (l) {
        var p = byId(l.id);
        return '<div class="mini"><img src="' + img(p.img, 120) + '" alt=""><div><b>' + esc(p.name) + '</b>' + esc(l.size) + ' × ' + l.qty + '</div><span>' + money(p.price * l.qty) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="row"><span>Items</span><span>' + money(t.sub) + '</span></div>' +
      (t.disc ? '<div class="row"><span>Coupon ' + esc(coupon) + '</span><span class="good">−' + money(t.disc) + '</span></div>' : '') +
      '<div class="row"><span>Delivery</span><span class="' + (t.ship ? '' : 'good') + '">' + (t.ship ? money(t.ship) : 'Free') + '</span></div>' +
      '<div class="row" id="codRow" hidden><span>Cash on delivery fee</span><span>' + money(S.codFee) + '</span></div>' +
      '<div class="row total"><span>Total</span><span id="grand">' + money(t.total + (S.codFee || 0)) + '</span></div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="submit" id="placeBtn">Place order</button>' +
      '<p class="secure-note">' + I.lock + 'Your details are only used to deliver your order</p>' +
      '<p class="muted" style="font-size:13px;margin:0;text-align:center">By placing the order you agree to our <a href="#/page/terms">terms</a>.</p></aside></form>';
    return { title: 'Checkout – ' + S.name, html: html, after: bindCheckout };
  }
  function bindCheckout() {
    var form = $('#checkoutForm');
    function payFee() { var pay = (form.querySelector('input[name=pay]:checked') || {}).value; return pay === 'cod' ? (S.codFee || 0) : 0; }
    function updateGrand() { $('#codRow').hidden = !payFee(); $('#grand').textContent = money(totals().total + payFee()); }
    updateGrand();
    form.addEventListener('change', function (e) { if (e.target.name === 'pay') updateGrand(); });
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
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = Object.keys(rules).filter(function (n) { return !check(n); });
      if (bad.length) { form.elements[bad[0]].focus(); toast('Please check the highlighted fields'); return; }
      var data = {};
      ['name', 'phone', 'email', 'address', 'landmark', 'pincode', 'city', 'state'].forEach(function (n) { data[n] = form.elements[n].value.trim(); });
      data.phone = data.phone.replace(/\D/g, '').slice(-10);
      customer = data; store.set('customer', customer);
      var t = totals(), pay = form.querySelector('input[name=pay]:checked').value, fee = pay === 'cod' ? (S.codFee || 0) : 0;
      var now = new Date();
      var order = {
        id: 'TR' + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
        date: now.toISOString(),
        items: cart.map(function (l) { var p = byId(l.id); return { id: p.id, name: p.name, size: l.size, qty: l.qty, price: p.price, img: p.img }; }),
        sub: t.sub, disc: t.disc, coupon: t.disc ? coupon : '', ship: t.ship, fee: fee, total: t.total + fee,
        pay: pay, customer: data, status: 'Placed'
      };
      orders.unshift(order); store.set('orders', orders);
      cart = []; coupon = ''; saveCart(); store.set('coupon', '');
      sendOrder(order);
      location.hash = '#/order/' + order.id;
    });
  }
  function orderText(o) {
    var c = o.customer;
    return 'New order ' + o.id + '\n\n' + o.items.map(function (i) { return '• ' + i.name + ' (' + i.size + ') × ' + i.qty + ' = ' + money(i.price * i.qty); }).join('\n') +
      '\n\nItems: ' + money(o.sub) + (o.disc ? '\nCoupon ' + o.coupon + ': −' + money(o.disc) : '') + '\nDelivery: ' + (o.ship ? money(o.ship) : 'Free') + (o.fee ? '\nCOD fee: ' + money(o.fee) : '') +
      '\nTOTAL: ' + money(o.total) + '\nPayment: ' + (o.pay === 'upi' ? 'UPI' : 'Cash on delivery') +
      '\n\nName: ' + c.name + '\nPhone: ' + c.phone + (c.email ? '\nEmail: ' + c.email : '') + '\nAddress: ' + c.address + (c.landmark ? ', ' + c.landmark : '') + ', ' + c.city + ', ' + c.state + ' – ' + c.pincode;
  }
  function sendOrder(o) {
    // Optional: email every order to you via Formspree (set STORE.orderEndpoint in config.js).
    if (!S.orderEndpoint) return;
    try {
      fetch(S.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ _subject: 'New Trendulum order ' + o.id, order_id: o.id, total: money(o.total), payment: o.pay, message: orderText(o) }) });
    } catch (e) { /* ignore network errors; order is still saved */ }
  }
  function waLink(text) { return 'https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(text); }

  /* ---------- Order confirmation ---------- */
  function findOrder(id) { return orders.filter(function (o) { return o.id === id; })[0]; }
  function pageOrder(id) {
    var o = findOrder(id);
    if (!o) return pageNotFound();
    var upi = o.pay === 'upi' && S.upiId ? 'upi://pay?pa=' + encodeURIComponent(S.upiId) + '&pn=' + encodeURIComponent(S.name) + '&am=' + o.total + '&cu=INR&tn=' + encodeURIComponent('Order ' + o.id) : '';
    var html = '<div class="wrap"><div class="done-box"><span class="tick">' + I.check + '</span><h1 class="h2">Thank you, ' + esc(o.customer.name.split(' ')[0]) + '! Your order is placed.</h1>' +
      '<span class="order-id">Order ID: ' + esc(o.id) + '</span>' +
      '<p class="muted" style="margin:0">We\'ll send updates to <b>' + esc(o.customer.phone) + '</b>. Expected delivery: <b>' + deliveryRange() + '</b>.</p>' +
      (upi ? '<div class="upi-box"><b>Complete your UPI payment of ' + money(o.total) + '</b><p style="margin:6px 0 10px">Tap below on your phone to open your UPI app, or pay to UPI ID <b>' + esc(S.upiId) + '</b> and mention your order ID.</p><a class="btn btn-primary btn-block" href="' + upi + '">Pay ' + money(o.total) + ' with UPI</a></div>' : '') +
      (S.whatsapp ? '<a class="btn btn-wa btn-lg btn-block" target="_blank" rel="noopener" href="' + waLink(orderText(o)) + '">' + I.wa + 'Confirm order on WhatsApp</a><p class="muted" style="font-size:13px;margin:0">Sends your order details to our team for a quick confirmation.</p>' : '') +
      '<table class="done-table"><tbody>' + o.items.map(function (i) { return '<tr><td>' + esc(i.name) + ' <span class="muted">(' + esc(i.size) + ' × ' + i.qty + ')</span></td><td>' + money(i.price * i.qty) + '</td></tr>'; }).join('') +
      (o.disc ? '<tr><td>Coupon ' + esc(o.coupon) + '</td><td>−' + money(o.disc) + '</td></tr>' : '') +
      '<tr><td>Delivery</td><td>' + (o.ship ? money(o.ship) : 'Free') + '</td></tr>' + (o.fee ? '<tr><td>COD fee</td><td>' + money(o.fee) + '</td></tr>' : '') +
      '<tr><td><b>Total (' + (o.pay === 'upi' ? 'UPI' : 'Cash on delivery') + ')</b></td><td><b>' + money(o.total) + '</b></td></tr></tbody></table>' +
      '<p class="muted" style="margin:0;font-size:14px;text-align:left;width:100%"><b>Delivering to:</b> ' + esc(o.customer.address + (o.customer.landmark ? ', ' + o.customer.landmark : '') + ', ' + o.customer.city + ', ' + o.customer.state + ' – ' + o.customer.pincode) + '</p>' +
      '<div class="btn-row center"><a class="btn btn-dark" href="#/orders">View my orders</a><a class="btn btn-outline" href="#/shop">Continue shopping</a></div></div></div>';
    return { title: 'Order placed – ' + S.name, html: html };
  }

  /* ---------- My orders ---------- */
  function pageOrders() {
    var html = '<div class="wrap page-head">' + crumbs([['My orders']]) + '<h1 class="h1">My orders</h1><p class="muted">Orders placed on this device.</p></div><div class="wrap" style="padding-bottom:60px;display:flex;flex-direction:column;gap:14px;max-width:900px">' +
      (orders.length ? orders.map(function (o) {
        var d = new Date(o.date);
        return '<article class="order-card"><div class="order-top"><div><b>Order ' + esc(o.id) + '</b><div class="muted" style="font-size:14px">Placed ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + money(o.total) + ' · ' + (o.pay === 'upi' ? 'UPI' : 'Cash on delivery') + '</div></div><span class="status">' + esc(o.status) + '</span></div>' +
          '<div class="thumbs">' + o.items.map(function (i) { return '<img src="' + img(i.img, 120) + '" alt="' + esc(i.name) + '">'; }).join('') + '</div>' +
          '<div class="track" aria-label="Order progress"><div class="on">Placed</div><div>Packed</div><div>Shipped</div><div>Delivered</div></div>' +
          '<div class="btn-row"><a class="btn btn-outline" href="#/order/' + esc(o.id) + '">View details</a>' + (S.whatsapp ? '<a class="btn btn-wa" target="_blank" rel="noopener" href="' + waLink('Hi! I need help with my order ' + o.id) + '">' + I.wa + 'Ask about this order</a>' : '<a class="btn btn-outline" href="#/page/contact">Get help</a>') + '</div></article>';
      }).join('') : emptyState('You haven\'t placed any orders on this device yet.')) + '</div>';
    return { title: 'My orders – ' + S.name, html: html };
  }

  /* ---------- Info pages ---------- */
  var PAGES = {
    about: ['About Trendulum', function () {
      return '<p>Trendulum is an online store for people who love to look good without the hassle. We pick what\'s trending in <b>clothes, watches and shoes</b> and make it simple to buy — with clear prices, cash on delivery and easy returns.</p>' +
        '<h2>Our name</h2><p>Trends swing like a pendulum — what\'s hot today comes back around tomorrow. Trendulum keeps you on the right side of the swing.</p>' +
        '<h2>Our promise</h2><ul><li>Hand-picked styles, checked before they ship</li><li>Free delivery on orders above ' + money(S.freeShippingAbove) + '</li><li>' + S.returnDays + '-day easy returns and exchanges</li><li>Friendly help from real people</li></ul>';
    }],
    contact: ['Contact us', function () {
      return '<p>Questions about sizes, an order or a return? We\'re happy to help.</p><div class="contact-grid">' +
        '<div class="contact-card">' + I.phone + '<h3>Call or WhatsApp</h3><p>' + esc(S.phoneDisplay) + '<br>' + esc(S.supportHours) + '</p></div>' +
        '<div class="contact-card">' + I.mail + '<h3>Email</h3><p>' + esc(S.email) + '</p></div>' +
        '<div class="contact-card">' + I.pin + '<h3>Address</h3><p>' + esc(S.address) + '</p></div></div>' +
        '<h2>Send us a message</h2><form id="contactForm" class="panel" novalidate><div class="form-grid">' +
        '<div class="field"><label for="c_name">Your name</label><input id="c_name" required autocomplete="name"></div>' +
        '<div class="field"><label for="c_phone">Mobile number</label><input id="c_phone" type="tel" inputmode="numeric" maxlength="10" required autocomplete="tel-national"></div>' +
        '<div class="field full"><label for="c_msg">How can we help?</label><textarea id="c_msg" required></textarea></div></div>' +
        '<button class="btn btn-primary btn-lg" type="submit">' + (S.whatsapp ? 'Send on WhatsApp' : 'Send by email') + '</button></form>';
    }],
    faq: ['Frequently asked questions', function () {
      var q = [
        ['Do I need an account to order?', 'No. Just add items to your bag, enter your address and place the order.'],
        ['How do I pay?', 'Choose cash on delivery and pay when your order arrives' + (S.upiId ? ', or pay right away with any UPI app' : '') + '.'],
        ['How long does delivery take?', 'Orders are delivered in ' + S.deliveryDays + '. Delivery is free on orders above ' + money(S.freeShippingAbove) + ', otherwise ' + money(S.shippingFee) + '.'],
        ['How do I find my size?', 'Open any clothing or shoe item and tap “Size guide”. If you\'re between sizes, we suggest going one size up.'],
        ['Can I return or exchange?', 'Yes, within ' + S.returnDays + ' days of delivery, as long as the item is unused with tags on. Contact us and we\'ll arrange a pickup.'],
        ['How do I use a coupon?', 'Type the code in the “Coupon code” box in your bag and tap Apply. Try WELCOME10 for 10% off.'],
        ['Where can I see my orders?', 'Tap “Track my orders” at the bottom of any page. Orders placed on this device are listed there.']
      ];
      return q.map(function (x, i) { return '<details class="acc"' + (i === 0 ? ' open' : '') + '><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('');
    }],
    shipping: ['Delivery & returns', function () {
      return '<h2>Delivery</h2><ul><li>We deliver across India in <b>' + esc(S.deliveryDays) + '</b>.</li><li>Delivery is <b>free</b> on orders above ' + money(S.freeShippingAbove) + '. Below that, it costs ' + money(S.shippingFee) + '.</li><li>Cash on delivery is available' + (S.codFee ? ' for ' + money(S.codFee) + ' extra' : ' at no extra cost') + '.</li></ul>' +
        '<h2>Returns & exchanges</h2><ul><li>Return or exchange within <b>' + S.returnDays + ' days</b> of delivery.</li><li>Items must be unused, unwashed and with original tags and box.</li><li>Refunds go back to your UPI or bank account within 5–7 business days after we receive the item.</li><li>To start a return, contact us with your order ID.</li></ul>';
    }],
    privacy: ['Privacy policy', function () {
      return '<p>We respect your privacy. This page explains what we collect and why.</p><h2>What we collect</h2><p>When you place an order we collect your name, mobile number, optional email and delivery address. We use these only to deliver your order and keep you updated.</p>' +
        '<h2>What we store on your device</h2><p>Your bag, wishlist and past orders are saved in your browser so they\'re still there when you come back. You can clear them at any time by clearing your browser data.</p>' +
        '<h2>Sharing</h2><p>We never sell your information. We share your address only with our delivery partner.</p><h2>Contact</h2><p>Questions? Email ' + esc(S.email) + '.</p>';
    }],
    terms: ['Terms of use', function () {
      return '<p>By using this website and placing an order, you agree to these terms.</p><h2>Orders and prices</h2><p>All prices are in Indian Rupees and include taxes. We may cancel an order if an item is out of stock or a price was shown incorrectly; you will be refunded in full.</p>' +
        '<h2>Delivery and returns</h2><p>See our <a href="#/page/shipping">Delivery & returns</a> page.</p><h2>Product images</h2><p>Colours may look slightly different depending on your screen.</p><h2>Contact</h2><p>' + esc(S.name) + ', ' + esc(S.address) + '.</p>';
    }]
  };
  function pageInfo(slug) {
    var pg = PAGES[slug];
    if (!pg) return pageNotFound();
    return { title: pg[0] + ' – ' + S.name, html: '<div class="wrap page-head">' + crumbs([[pg[0]]]) + '<h1 class="h1">' + pg[0] + '</h1></div><div class="wrap"><div class="prose">' + pg[1]() + '</div></div>', after: slug === 'contact' ? bindContact : null };
  }
  function bindContact() {
    $('#contactForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = $('#c_name').value.trim(), ph = $('#c_phone').value.trim(), m = $('#c_msg').value.trim();
      if (!n || !m) { toast('Please add your name and message'); return; }
      var text = 'Hi Trendulum, this is ' + n + (ph ? ' (' + ph + ')' : '') + '.\n\n' + m;
      if (S.whatsapp) window.open(waLink(text), '_blank', 'noopener');
      else location.href = 'mailto:' + S.email + '?subject=' + encodeURIComponent('Question from ' + n) + '&body=' + encodeURIComponent(text);
    });
  }
  function pageNotFound() {
    return { title: 'Page not found – ' + S.name, html: '<div class="wrap" style="padding:60px 20px">' + emptyState('Sorry, we couldn\'t find that page.', '<a class="btn btn-primary" href="#/">Go to home page</a>') + '</div>' };
  }

  /* ---------- size guide ---------- */
  function sizeGuide(cat) {
    if (cat === 'shoes') return '<h2 id="modalTitle" class="h2" style="font-size:22px">Shoe size guide</h2><p class="muted">Measure your foot from heel to longest toe.</p><table class="size-table"><thead><tr><th>UK</th><th>EU</th><th>Foot length</th></tr></thead><tbody>' +
      [['5', '38', '23.5 cm'], ['6', '39', '24.4 cm'], ['7', '41', '25.4 cm'], ['8', '42', '26.2 cm'], ['9', '43', '27.1 cm'], ['10', '44', '27.9 cm'], ['11', '45', '28.8 cm']].map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') + '</tbody></table>';
    return '<h2 id="modalTitle" class="h2" style="font-size:22px">Clothing size guide</h2><p class="muted">Measure around the fullest part of your chest.</p><table class="size-table"><thead><tr><th>Size</th><th>Chest (in)</th><th>Chest (cm)</th></tr></thead><tbody>' +
      [['XS', '34–36', '86–91'], ['S', '36–38', '91–97'], ['M', '38–40', '97–102'], ['L', '40–42', '102–107'], ['XL', '42–44', '107–112'], ['XXL', '44–46', '112–117']].map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') + '</tbody></table><p class="muted" style="font-size:14px">Between sizes? Go one size up for a relaxed fit.</p>';
  }

  /* ================= ROUTER ================= */
  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/';
    if (h.charAt(0) !== '/') return null; // in-page anchors like #how
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, query = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) query[decodeURIComponent(a[0])] = decodeURIComponent((a[1] || '').replace(/\+/g, ' ')); });
    return { parts: path.split('/').filter(Boolean), query: query };
  }
  function route() {
    var r = parseHash();
    if (!r) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); return; }
    var p = r.parts, view, tab = '', nav = '';
    if (!p.length) { view = pageHome(); tab = 'home'; }
    else if (p[0] === 'shop') { view = pageShop(p[1], r.query); tab = 'shop'; nav = p[1] || (r.query.q ? '' : 'shop'); }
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
    $$('.main-nav a').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === nav); });
    $$('.bottom-nav a').forEach(function (a) { var on = a.dataset.tab === tab; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#hdrQ').value = r.query.q || '';
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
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
    else if (act === 'size') {
      pdp.size = t.dataset.size;
      $$('.size-btn').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.size === pdp.size)); });
      $('#sizeWarn').hidden = true;
    }
    else if (act === 'pqty') { pdp.qty = Math.max(1, Math.min(10, pdp.qty + (+t.dataset.d))); $('#pqty').textContent = pdp.qty; }
    else if (act === 'add' || act === 'buy') {
      if (!pdp.size) { $('#sizeWarn').hidden = false; $('.size-btn').focus(); return; }
      var prod = byId(pdp.id);
      addToCart(pdp.id, pdp.size, pdp.qty);
      if (act === 'buy') location.hash = '#/checkout';
      else toast(prod.name + ' added to bag', ['#/cart', 'View bag']);
    }
    else if (act === 'inc' || act === 'dec') {
      cart[i].qty += act === 'inc' ? 1 : -1;
      if (cart[i].qty > 10) cart[i].qty = 10;
      if (cart[i].qty <= 0) cart.splice(i, 1);
      saveCart(); refreshCart();
    }
    else if (act === 'remove') { var gone = byId(cart[i].id); cart.splice(i, 1); saveCart(); refreshCart(); toast(gone.name + ' removed'); }
    else if (act === 'save') { var l = cart[i]; if (wish.indexOf(l.id) < 0) wish.push(l.id); cart.splice(i, 1); saveWish(); saveCart(); refreshCart(); toast('Moved to wishlist', ['#/wishlist', 'View']); }
    else if (act === 'uncoupon') { coupon = ''; store.set('coupon', ''); refreshCart(); }
    else if (act === 'clear-filters') { shopState.cats = []; shopState.types = []; shopState.price = 'any'; shopState.q = ''; if (location.hash !== '#/shop') location.hash = '#/shop'; else { renderFilters(); renderResults(); } }
    else if (act === 'sizeguide') openModal(sizeGuide(t.dataset.cat));
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'newsForm') {
      e.preventDefault();
      var em = $('#newsEmail').value.trim();
      var list = store.get('newsletter', []); if (list.indexOf(em) < 0) list.push(em); store.set('newsletter', list);
      if (S.orderEndpoint) { try { fetch(S.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ _subject: 'New newsletter signup', email: em }) }); } catch (er) { /* ignore */ } }
      e.target.innerHTML = '<p style="margin:0;font-weight:600;color:#fff">✓ Thanks! You\'re on the list.</p>';
    }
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
  if (S.announcement) { var an = $('#announce'); an.textContent = S.announcement; an.hidden = false; }
  $('#year').textContent = new Date().getFullYear();
  $$('[data-store="address"]').forEach(function (el) { el.textContent = S.address; });
  updateCounts();
  route();
})();
