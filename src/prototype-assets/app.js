const main = document.querySelector('#main');
const zone = document.querySelector('#zone');
const notice = document.querySelector('#notice');
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const stages = [['PLACED', 'Order placed'], ['PREPARING', 'Preparing your food'],
  ['OUT_FOR_DELIVERY', 'Out for delivery'], ['DELIVERED', 'Delivered']];
const artClasses = new Set(['biryani', 'pizza', 'burger', 'dumplings']);
let state;
let version = 0;
let poll;
let noticeTimer;
let mutating = false;
let attempt;
let checkoutDraft = { address: '', paymentOutcome: 'approved' };

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function money(paise) {
  return currency.format(paise / 100).replace(/\.00$/, '');
}

async function api(path, options = {}) {
  const { method = 'GET', body, key } = options;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (key) headers['Idempotency-Key'] = key;
  let response;
  try {
    response = await fetch('/api' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach Cravzo. Check your connection and try again.');
  }
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error.message), result.error, { state: result.state });
  return result;
}

function message(text) {
  clearTimeout(noticeTimer);
  notice.hidden = false;
  notice.textContent = text;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 6500);
}

function stateChanged(next) {
  state = next;
  zone.value = next.location.id;
  document.querySelector('#cart-count').textContent = next.cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

function viewRoute() {
  const [path, query] = location.hash.slice(1).split('?');
  const [page, id] = path.split('/');
  return { page: page || 'discover', id, term: new URLSearchParams(query).get('q') ?? '' };
}

function empty(title, copy, label = 'Explore kitchens', link = '#') {
  return `<section class="empty"><h1>${escape(title)}</h1><p>${escape(copy)}</p>
    <a class="button" href="${escape(link)}">${escape(label)}</a></section>`;
}

function searchForm(term = '') {
  return `<form role="search" id="search" class="search">
    <label class="visually-hidden" for="query">Search kitchens and dishes</label>
    <span class="lens" aria-hidden="true"></span>
    <input id="query" name="q" type="search" maxlength="80" value="${escape(term)}" placeholder="Dish or kitchen">
    <button class="button" type="submit">Search</button>
  </form>`;
}

function photo(art) {
  return `<div class="photo ${artClasses.has(art) ? art : 'biryani'}" aria-hidden="true"></div>`;
}

function restaurantCard(restaurant) {
  return `<a class="restaurant" href="#menu/${escape(restaurant.id)}">
    ${photo(restaurant.art)}
    <div class="restaurant-body">
      <div class="restaurant-title"><h3>${escape(restaurant.name)}</h3><span class="rating"><span aria-hidden="true">★</span> ${restaurant.rating}<span class="visually-hidden"> out of 5</span></span></div>
      <p>${escape(restaurant.cuisine)}</p><span class="eta">${restaurant.etaMinutes} min <span aria-hidden="true">·</span> View menu <span aria-hidden="true">↗</span></span>
    </div>
  </a>`;
}

function discover(restaurants) {
  return `<section class="hero">
    <div class="hero-content">
      <h1>Good Food.<br><em>Great Mood.</em></h1>
      <p>Order from fictional kitchens in three Hyderabad delivery zones.</p>
      ${searchForm()}
    </div>
    <div class="hero-visual">${photo('biryani')}</div>
  </section>
  <section class="section">
    <div class="section-heading"><div><h2>Kitchens near you</h2><p>Delivering to ${escape(state.location.name)}</p></div>
      <span class="section-count">${restaurants.length} ${restaurants.length === 1 ? 'kitchen' : 'kitchens'}</span></div>
    ${restaurants.length ? `<div class="restaurant-grid">${restaurants.map(restaurantCard).join('')}</div>` :
      '<p>No kitchens serve this zone yet. Pick another delivery zone above.</p>'}
  </section>`;
}

function searchView(term, result) {
  const { restaurants, dishes } = result;
  return `<div class="page-head"><a class="back" href="#">← Discover</a><h1>Search</h1>${searchForm(term)}</div>
    ${restaurants.length || dishes.length ? '' : `<p class="empty-inline">No matches for “${escape(term)}” in ${escape(state.location.name)}.</p>`}
    ${restaurants.length ? `<section class="section"><h2>Kitchens</h2><div class="restaurant-grid">${restaurants.map(restaurantCard).join('')}</div></section>` : ''}
    ${dishes.length ? `<section class="section"><h2>Dishes</h2><div class="dish-results">${dishes.map((dish) =>
      `<a class="dish-result" href="#menu/${escape(dish.restaurantId)}?item=${escape(dish.id)}"><div><strong>${escape(dish.name)}</strong>
        <small>${escape(dish.restaurantName)}</small></div><span>${money(dish.pricePaise)} ↗</span></a>`).join('')}</div></section>` : ''}`;
}

function itemButton(item) {
  const existing = state.cart.items.find((line) => line.id === item.id);
  if (!item.available) return '<span class="unavailable">Unavailable</span>';
  return `<button class="button outline small" type="button" data-item="${escape(item.id)}" data-quantity="${(existing?.quantity ?? 0) + 1}"
    aria-label="Add ${escape(item.name)}"${existing?.quantity === 9 ? ' disabled' : ''}>${existing ? `Add · ${existing.quantity} in cart` : '+ Add'}</button>`;
}

function menuView({ restaurant, items }) {
  const categories = Map.groupBy(items, (item) => item.category);
  return `<div class="page-head"><a class="back" href="#">← Discover</a></div>
    <section class="menu-hero">
      <div><h1>${escape(restaurant.name)}</h1><p>${escape(restaurant.description)}</p>
        <div class="menu-meta"><span>${escape(restaurant.cuisine)}</span><span>${restaurant.etaMinutes} min</span><span>★ ${restaurant.rating}</span></div>
      </div>${photo(restaurant.art)}
    </section>
    <div class="menu-layout"><div class="menu-groups">
    ${[...categories].map(([category, entries]) => `<section class="section"><h2>${escape(category)}</h2>
      <div class="panel menu-panel">${entries.map((item) => `<div class="menu-item" id="item-${escape(item.id)}" tabindex="-1">
        <div><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p><strong>${money(item.pricePaise)}</strong></div>
        ${itemButton(item)}</div>`).join('')}</div></section>`).join('')}
    </div><aside class="panel menu-aside"><h2>Your cart</h2><p>${state.cart.items.length ?
      escape(state.cart.restaurantName) + ' · ' + money(state.cart.totalPaise) : 'Add a dish to start your order.'}</p>
      <a class="button outline" href="#cart">View cart</a></aside></div>`;
}

function bill(amounts) {
  return `<dl class="bill"><div><dt>Subtotal</dt><dd>${money(amounts.subtotalPaise)}</dd></div>
    <div><dt>Delivery fee</dt><dd>${money(amounts.deliveryFeePaise)}</dd></div>
    <div class="total"><dt>Total</dt><dd>${money(amounts.totalPaise)}</dd></div></dl>`;
}

function cartView() {
  const { cart } = state;
  if (!cart.items.length) return empty('Your cart is empty', 'Pick a kitchen and add something good.');
  return `<div class="page-head"><a class="back" href="#menu/${escape(cart.restaurantId)}">← Back to menu</a>
    <h1>Your cart</h1><p>${escape(cart.restaurantName)} · ${escape(state.location.name)}</p></div>
    <div class="two-column"><section class="panel cart-lines" aria-label="Cart items">${cart.items.map((item) =>
      `<div class="cart-line"><div><strong>${escape(item.name)}</strong><small>${money(item.unitPricePaise)} each${item.available ? '' : ' · Unavailable'}</small></div>
        <div class="stepper"><button type="button" data-item="${escape(item.id)}" data-quantity="${item.quantity - 1}"
          aria-label="Decrease ${escape(item.name)}">−</button><span>${item.quantity}</span>
          <button type="button" data-item="${escape(item.id)}" data-quantity="${item.quantity + 1}" aria-label="Increase ${escape(item.name)}"${item.quantity === 9 || !item.available ? ' disabled' : ''}>+</button></div>
        ${item.available ? '' : `<button type="button" class="button outline small" data-item="${escape(item.id)}" data-quantity="0">Remove</button>`}
        <strong class="line-total">${money(item.lineTotalPaise)}</strong></div>`).join('')}
    </section><aside class="panel summary"><h2>Order summary</h2>${bill(cart)}<a class="button" href="#checkout">Go to checkout</a></aside></div>`;
}

function checkoutView() {
  if (!state.cart.items.length) return empty('Your cart is empty', 'Add something before checking out.');
  return `<div class="page-head"><a class="back" href="#cart">← Back to cart</a><h1>Checkout</h1>
    <p>${escape(state.cart.restaurantName)} · ${escape(state.location.name)}</p></div>
    <div class="two-column">
      <form id="checkout" class="panel checkout-form">
        <h2>Delivery details</h2>
        <label for="address">Fictional delivery address</label>
        <input id="address" name="address" minlength="5" maxlength="160" value="${escape(checkoutDraft.address)}"
          placeholder="e.g. Apartment 2, Mango Lane" required>
        <fieldset><legend>Payment simulation</legend>
          <label class="radio"><input type="radio" name="paymentOutcome" value="approved"${checkoutDraft.paymentOutcome === 'approved' ? ' checked' : ''}> Approve payment</label>
          <label class="radio"><input type="radio" name="paymentOutcome" value="declined"${checkoutDraft.paymentOutcome === 'declined' ? ' checked' : ''}> Simulate a decline</label>
        </fieldset>
        <button class="button" type="submit">Place simulated order</button>
      </form>
      <aside class="panel summary"><h2>Your total</h2>${bill(state.cart)}</aside>
    </div>`;
}

function statusLabel(status) {
  return stages.find(([code]) => code === status)?.[1] ?? status;
}

function ordersView(orders) {
  if (!orders.length) return empty('No orders yet', 'Your simulated orders will appear here.');
  return `<div class="page-head"><a class="back" href="#">← Discover</a><h1>Your orders</h1></div>
    <div class="dish-results">${orders.map((order) => `<a class="dish-result" href="#order/${escape(order.id)}">
      <div><strong>${escape(order.restaurantName)}</strong><small>${escape(statusLabel(order.status))} · ${escape(new Date(order.createdAt).toLocaleString())}</small></div>
      <span>${money(order.totalPaise)} ↗</span></a>`).join('')}</div>`;
}

function orderView(order) {
  const stage = stages.findIndex(([code]) => code === order.status);
  return `<div class="page-head"><a class="back" href="#orders">← Your orders</a><h1>${escape(statusLabel(order.status))}</h1>
    <p>${escape(order.restaurantName)} · Simulated delivery</p></div>
    <div class="two-column">
      <section class="panel summary"><h2>Delivery progress</h2><ol class="timeline">${stages.map(([, label], index) =>
        `<li${index === stage ? ' aria-current="step"' : ''}${index <= stage ? ' class="complete"' : ''}>${escape(label)}</li>`).join('')}</ol>
        <p class="address-line">${escape(order.address)} · ${escape(order.locationName)}</p>
        <div id="tracking-error" role="status"></div>
      </section>
      <aside class="panel summary"><h2>Receipt</h2><p class="receipt-id">Order ${escape(order.id.slice(0, 8))}</p>
        <ul class="receipt-lines">${order.items.map((item) =>
          `<li><span>${item.quantity} × ${escape(item.name)}</span><strong>${money(item.lineTotalPaise)}</strong></li>`).join('')}</ul>
        ${bill(order)}
      </aside>
    </div>`;
}

function scheduleOrder(order, viewVersion) {
  if (order.refreshAfterMs === null) return;
  poll = setTimeout(async () => {
    try {
      const result = await api('/orders/' + order.id);
      if (viewVersion !== version) return;
      if (order.status !== result.order.status) {
        main.innerHTML = orderView(result.order);
        message(statusLabel(result.order.status));
      }
      scheduleOrder(result.order, viewVersion);
    } catch (error) {
      if (viewVersion !== version) return;
      const target = main.querySelector('#tracking-error');
      target.innerHTML = `<p>${escape(error.message)}</p><button class="button outline small" type="button" data-retry>Retry tracking</button>`;
    }
  }, order.refreshAfterMs);
}

async function render({ focus = false, focusItem } = {}) {
  const viewVersion = ++version;
  clearTimeout(poll);
  const { page, id, term } = viewRoute();
  const sections = { discover: '#discover-link', search: '#discover-link', menu: '#discover-link',
    order: '#orders-link', orders: '#orders-link', cart: '#cart-link', checkout: '#cart-link' };
  document.querySelectorAll('nav a').forEach((link) => link.removeAttribute('aria-current'));
  if (Object.hasOwn(sections, page)) document.querySelector(sections[page]).setAttribute('aria-current', 'page');
  main.setAttribute('aria-busy', 'true');
  let html;
  let trackedOrder;
  try {
    if (page === 'discover') html = discover((await api('/restaurants')).restaurants);
    else if (page === 'search' && term.trim()) html = searchView(term, await api('/search?q=' + encodeURIComponent(term)));
    else if (page === 'menu' && id) html = menuView(await api('/restaurants/' + encodeURIComponent(id)));
    else if (page === 'cart') html = cartView();
    else if (page === 'checkout') html = checkoutView();
    else if (page === 'orders') html = ordersView((await api('/orders')).orders);
    else if (page === 'order' && id) {
      trackedOrder = (await api('/orders/' + encodeURIComponent(id))).order;
      html = orderView(trackedOrder);
    } else html = discover((await api('/restaurants')).restaurants);
  } catch (error) {
    html = error.code === 'NOT_FOUND' ? empty('Page unavailable', error.message) :
      `<section class="empty"><h1>Could not load this page</h1><p>${escape(error.message)}</p>
        <button class="button" type="button" data-retry>Try again</button></section>`;
  }
  if (viewVersion !== version) return;
  main.innerHTML = html;
  main.setAttribute('aria-busy', 'false');
  if (trackedOrder) scheduleOrder(trackedOrder, viewVersion);
  const linkedItem = new URLSearchParams(location.hash.split('?')[1]).get('item');
  const item = focusItem || linkedItem;
  const target = item && document.getElementById('item-' + item);
  if (target && focus) target.focus();
  else if (focus) main.focus();
}

async function updateRequest(path, body, confirmCode, confirmField, focusItem) {
  try {
    let next;
    try {
      next = await api(path, { method: 'PUT', body });
    } catch (error) {
      if (error.code !== confirmCode) throw error;
      if (!window.confirm(error.message)) return;
      next = await api(path, { method: 'PUT', body: { ...body, [confirmField]: true } });
    }
    stateChanged(next);
    await render({ focus: Boolean(focusItem), focusItem });
    message(path === '/location' ? 'Delivery zone updated.' : 'Cart updated.');
  } catch (error) {
    if (error.state) {
      stateChanged(error.state);
      await render();
    }
    message(error.message);
  }
}

zone.addEventListener('change', async () => {
  if (!state || mutating) return;
  mutating = true;
  zone.disabled = true;
  const locationId = zone.value;
  try {
    await updateRequest('/location', { locationId, revision: state.cart.revision },
      'CONFIRM_LOCATION_CHANGE', 'confirmClear');
  } finally {
    zone.value = state.location.id;
    zone.disabled = false;
    mutating = false;
  }
});

main.addEventListener('click', async (event) => {
  const retry = event.target.closest('[data-retry]');
  if (retry) {
    if (state) await render({ focus: true });
    else await start();
    return;
  }
  const button = event.target.closest('button[data-item]');
  if (!button || mutating) return;
  mutating = true;
  button.disabled = true;
  try {
    await updateRequest('/cart/items/' + encodeURIComponent(button.dataset.item),
      { quantity: Number(button.dataset.quantity), revision: state.cart.revision },
      'CONFIRM_CART_REPLACEMENT', 'replaceCart', button.dataset.item);
  } finally {
    button.disabled = false;
    mutating = false;
  }
});

main.addEventListener('input', (event) => {
  if (event.target.form?.id === 'checkout') checkoutDraft[event.target.name] = event.target.value;
});

main.addEventListener('submit', async (event) => {
  const form = event.target;
  event.preventDefault();
  if (form.id === 'search') {
    const query = new FormData(form).get('q').trim();
    const hash = query ? '#search?q=' + encodeURIComponent(query) : '';
    if (location.hash === hash) await render({ focus: true });
    else location.hash = hash;
    return;
  }
  if (form.id !== 'checkout' || mutating) return;
  mutating = true;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const data = new FormData(form);
    const body = { address: data.get('address').trim(), paymentOutcome: data.get('paymentOutcome'), revision: state.cart.revision };
    const identity = JSON.stringify(body);
    if (attempt?.identity !== identity) attempt = { identity, key: crypto.randomUUID() };
    const { order, state: next } = await api('/checkout', { method: 'POST', body, key: attempt.key });
    attempt = undefined;
    checkoutDraft = { address: '', paymentOutcome: 'approved' };
    stateChanged(next);
    location.hash = '#order/' + order.id;
    message('Your simulated order was placed.');
  } catch (error) {
    if (error.state) {
      const revised = error.state.cart.revision !== state.cart.revision;
      stateChanged(error.state);
      if (revised) await render();
    }
    message(error.message);
  } finally {
    button.disabled = false;
    mutating = false;
  }
});

window.addEventListener('hashchange', () => {
  if (state) render({ focus: true });
});

document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});

async function start() {
  try {
    stateChanged(await api('/session'));
    const { locations } = await api('/locations');
    zone.innerHTML = locations.map(({ id, name }) => `<option value="${escape(id)}">${escape(name)}</option>`).join('');
    stateChanged(state);
    zone.disabled = false;
    await render({ focus: Boolean(location.hash) });
  } catch (error) {
    state = undefined;
    main.setAttribute('aria-busy', 'false');
    main.innerHTML = `<section class="empty"><h1>Could not open Cravzo</h1><p>${escape(error.message)}</p>
      <button class="button" type="button" data-retry>Try again</button></section>`;
  }
}

start();
