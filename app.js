// Trendulum store — plain JavaScript, no libraries.
// Edit the PRODUCTS list below to change what the shop sells.

const PRODUCTS = [
  { id: 'c1', cat: 'clothes', name: 'Classic Linen Shirt',   price: 1299, tint: '#FFE9CC', hot: true,  desc: 'Breathable linen in a relaxed fit. Dresses up or down.' },
  { id: 'w1', cat: 'watches', name: 'Steel Chrono Watch',    price: 3999, tint: '#ECECEC', hot: true,  desc: 'Stainless steel case with a stopwatch dial. Water resistant.' },
  { id: 's1', cat: 'shoes',   name: 'Street Runner Sneakers',price: 2999, tint: '#FFE1C2', hot: true,  desc: 'Cushioned, light and made for all-day walking.' },
  { id: 'c2', cat: 'clothes', name: 'Everyday Cotton Tee',   price: 599,  tint: '#F3EDE4', hot: false, desc: 'Soft pure cotton that keeps its shape wash after wash.' },
  { id: 'w2', cat: 'watches', name: 'Minimal Leather Watch', price: 2799, tint: '#FFEFD6', hot: false, desc: 'A clean dial on a genuine leather strap.' },
  { id: 's2', cat: 'shoes',   name: 'Leather Loafers',       price: 3499, tint: '#EFE6DA', hot: false, desc: 'Smart slip-ons with a cushioned insole.' },
  { id: 'c3', cat: 'clothes', name: 'Relaxed Denim Jacket',  price: 2499, tint: '#E6ECF2', hot: true,  desc: 'A washed-blue layer that goes with everything.' },
  { id: 'w3', cat: 'watches', name: 'Sport Digital Watch',   price: 1999, tint: '#FFE4C4', hot: true,  desc: 'Alarm, timer and backlight in a tough, light case.' },
  { id: 's3', cat: 'shoes',   name: 'Canvas Low-tops',       price: 1799, tint: '#F6EBDD', hot: false, desc: 'Easy canvas classics for every day.' },
  { id: 'c4', cat: 'clothes', name: 'Festive Cotton Kurta',  price: 1499, tint: '#FFE7D1', hot: false, desc: 'Comfortable cotton with a subtle woven pattern.' },
  { id: 'w4', cat: 'watches', name: 'Rose Gold Mesh Watch',  price: 4599, tint: '#F7E6DF', hot: false, desc: 'A slim case on an adjustable mesh band.' },
  { id: 's4', cat: 'shoes',   name: 'Trail Sport Shoes',     price: 3299, tint: '#E9EDE3', hot: false, desc: 'Grippy soles for parks, trails and weekends.' }
];

const LABEL = { clothes: 'Clothes', watches: 'Watches', shoes: 'Shoes' };
const SIZES = { clothes: ['S', 'M', 'L', 'XL', 'XXL'], shoes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'], watches: ['One size'] };
const TILES = {
  clothes: { sub: 'Shirts, tees, jackets & kurtas', bg: '#FFE9CC' },
  watches: { sub: 'Classic, sporty & smart styles', bg: '#F1ECE6' },
  shoes:   { sub: 'Sneakers, loafers & sport shoes', bg: '#FFDDBA' }
};
const PAYMENTS = [['cod', 'Cash', 'cash on delivery'], ['upi', 'UPI', 'UPI'], ['card', 'Card', 'card']];

const ICONS = {
  clothes: '<svg viewBox="0 0 24 24" fill="none" stroke="#272727" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/></svg>',
  watches: '<svg viewBox="0 0 24 24" fill="none" stroke="#272727" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 9.5V12l1.8 1.2M9 6.6 10 2h4l1 4.6M9 17.4l1 4.6h4l1-4.6"/></svg>',
  shoes:   '<svg viewBox="0 0 24 24" fill="none" stroke="#272727" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 17v-6l4-3 4 4h3l7 3c1 .4 2 1.3 2 2.5V18H3a1 1 0 0 1-1-1zM2 15h20M12 12l-1.5 1.5M14 12.6l-1.3 1.4"/></svg>'
};

// ---------- state ----------
const state = {
  view: 'home', cat: 'all', q: '', pid: null, size: null, pay: 'cod',
  cart: loadCart()
};

function loadCart() {
  try { return JSON.parse(localStorage.getItem('trendulum-bag')) || []; } catch (e) { return []; }
}
function saveCart() {
  try { localStorage.setItem('trendulum-bag', JSON.stringify(state.cart)); } catch (e) { /* ignore */ }
}

const $ = (id) => document.getElementById(id);
const money = (n) => '₹' + n.toLocaleString('en-IN');
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- navigation ----------
function show(view) {
  state.view = view;
  ['home', 'product', 'cart', 'done'].forEach((v) => { $('view-' + v).hidden = v !== view; });
  window.scrollTo({ top: 0 });
  if (view === 'cart') renderCart();
}

function goShop(cat) {
  if (cat) state.cat = cat;
  state.q = '';
  $('search').value = '';
  if (state.view !== 'home') show('home');
  renderShop();
  setTimeout(() => $('shop').scrollIntoView({ behavior: 'smooth' }), 50);
}

// ---------- home ----------
function renderTiles() {
  $('catTiles').innerHTML = Object.keys(TILES).map((c) => `
    <button class="card tile" data-cat="${c}" style="background:${TILES[c].bg}">
      <span class="tile-icon">${ICONS[c].replace('<svg', '<svg width="52" height="52"').replace('stroke-width="1.2"', 'stroke-width="1.6"')}</span>
      <span class="tile-title">${LABEL[c]}</span>
      <span class="tile-sub">${TILES[c].sub}</span>
      <span class="tile-cta">Shop ${LABEL[c]} →</span>
    </button>`).join('');
}

function renderShop() {
  $('pills').innerHTML = [['all', 'All'], ['clothes', 'Clothes'], ['watches', 'Watches'], ['shoes', 'Shoes']]
    .map(([k, l]) => `<button class="pill" data-filter="${k}" aria-pressed="${state.cat === k}">${l}</button>`).join('');

  const q = state.q.trim().toLowerCase();
  const list = PRODUCTS.filter((p) =>
    (state.cat === 'all' || p.cat === state.cat) &&
    (!q || (p.name + ' ' + p.cat).toLowerCase().includes(q)));

  $('grid').innerHTML = list.map((p) => `
    <button class="card product" data-open="${p.id}" aria-label="${esc(p.name)}, ${money(p.price)}">
      <span class="product-img" style="background:${p.tint}">
        ${ICONS[p.cat]}
        ${p.hot ? '<span class="hot"><img src="assets/flame.png" alt="">Hot</span>' : ''}
      </span>
      <span class="product-text">
        <span class="cat-label">${LABEL[p.cat]}</span>
        <span class="product-name">${esc(p.name)}</span>
        <span class="product-price">${money(p.price)}</span>
      </span>
    </button>`).join('');
  $('noResults').hidden = list.length > 0;
}

// ---------- product ----------
function openProduct(id) {
  const p = byId(id);
  state.pid = id;
  state.size = p.cat === 'watches' ? 'One size' : null;
  $('pdImage').style.background = p.tint;
  $('pdImage').innerHTML = ICONS[p.cat];
  $('pdCat').textContent = LABEL[p.cat];
  $('pdName').textContent = p.name;
  $('pdPrice').textContent = money(p.price);
  $('pdDesc').textContent = p.desc;
  $('pdSizeTitle').textContent = p.cat === 'watches' ? 'Size' : 'Choose your size';
  $('pdWarn').hidden = true;
  $('added').hidden = true;
  $('addBtn').hidden = false;
  renderSizes();
  show('product');
}

function renderSizes() {
  const p = byId(state.pid);
  $('pdSizes').innerHTML = SIZES[p.cat]
    .map((z) => `<button class="size" data-size="${z}" aria-pressed="${state.size === z}">${z}</button>`).join('');
}

function addToBag() {
  if (!state.size) { $('pdWarn').hidden = false; return; }
  const line = state.cart.find((c) => c.id === state.pid && c.size === state.size);
  if (line) line.qty += 1; else state.cart.push({ id: state.pid, size: state.size, qty: 1 });
  saveCart();
  updateBagCount(true);
  $('addBtn').hidden = true;
  $('added').hidden = false;
}

// ---------- bag ----------
function totals() {
  return state.cart.reduce((t, c) => {
    const p = byId(c.id);
    if (p) { t.count += c.qty; t.sum += p.price * c.qty; }
    return t;
  }, { count: 0, sum: 0 });
}

function updateBagCount(bump) {
  const el = $('bagCount');
  el.textContent = totals().count;
  if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}

function renderCart() {
  state.cart = state.cart.filter((c) => byId(c.id));
  const has = state.cart.length > 0;
  $('cartEmpty').hidden = has;
  $('cartFull').hidden = !has;
  updateBagCount();
  if (!has) return;

  $('lines').innerHTML = state.cart.map((c, i) => {
    const p = byId(c.id);
    return `
    <div class="line">
      <span class="line-img" style="background:${p.tint}">${ICONS[p.cat]}</span>
      <div class="line-info">
        <p class="line-name">${esc(p.name)}</p>
        <p class="line-meta">${c.size === 'One size' ? 'One size' : 'Size ' + c.size} · ${money(p.price)} each</p>
        <button class="remove" data-remove="${i}">Remove</button>
      </div>
      <div class="qty">
        <button data-dec="${i}" aria-label="One less ${esc(p.name)}">−</button>
        <span aria-live="polite">${c.qty}</span>
        <button data-inc="${i}" aria-label="One more ${esc(p.name)}">+</button>
      </div>
      <p class="line-total">${money(p.price * c.qty)}</p>
    </div>`;
  }).join('');

  const t = totals();
  $('sumCount').textContent = t.count;
  $('sumSub').textContent = money(t.sum);
  $('sumTotal').textContent = money(t.sum);
  $('placeBtn').textContent = 'Place order · ' + money(t.sum);
  $('pays').innerHTML = PAYMENTS
    .map(([k, l]) => `<button type="button" class="pay" data-pay="${k}" aria-pressed="${state.pay === k}">${l}</button>`).join('');
}

function changeQty(i, d) {
  state.cart[i].qty += d;
  if (state.cart[i].qty <= 0) state.cart.splice(i, 1);
  saveCart();
  renderCart();
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  const d = t.dataset;

  if (d.action === 'home') { state.cat = 'all'; state.q = ''; $('search').value = ''; renderShop(); show('home'); }
  else if (d.action === 'shop') goShop();
  else if (d.action === 'cart') show('cart');
  else if (d.action === 'how') { e.preventDefault(); if (state.view !== 'home') show('home'); setTimeout(() => $('how').scrollIntoView({ behavior: 'smooth' }), 50); }
  else if (d.action === 'clear') { state.cat = 'all'; state.q = ''; $('search').value = ''; renderShop(); }
  else if (d.cat) goShop(d.cat);
  else if (d.filter) { state.cat = d.filter; renderShop(); }
  else if (d.open) openProduct(d.open);
  else if (d.size) { state.size = d.size; $('pdWarn').hidden = true; $('added').hidden = true; $('addBtn').hidden = false; renderSizes(); }
  else if (d.inc) changeQty(+d.inc, 1);
  else if (d.dec) changeQty(+d.dec, -1);
  else if (d.remove) { state.cart.splice(+d.remove, 1); saveCart(); renderCart(); }
  else if (d.pay) { state.pay = d.pay; renderCart(); }
});

$('addBtn').addEventListener('click', addToBag);
$('search').addEventListener('input', (e) => { state.q = e.target.value; renderShop(); });

$('orderForm').addEventListener('submit', (e) => {
  e.preventDefault();
  // Demo only: connect a real payment / order service here before going live.
  const pay = PAYMENTS.find((p) => p[0] === state.pay);
  $('payChosen').textContent = pay ? pay[2] : 'cash on delivery';
  state.cart = [];
  saveCart();
  e.target.reset();
  updateBagCount();
  show('done');
});

// ---------- start ----------
renderTiles();
renderShop();
updateBagCount();
