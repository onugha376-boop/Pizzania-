/* =========================================================
   script.js
   Slice & Spice — Dynamic Pizza Ordering Frontend
   - Fetches pizza data (DummyJSON fallback)
   - Size selector with dynamic pricing (Small/Medium/Large)
   - Featured + Explore rendering, search support if present
   - Cart, favorites, order history (localStorage)
   - Detail modal, checkout flow, toasts, testimonials
========================================================= */

/* -------------------- Configuration -------------------- */
const API_ENDPOINT = "https://dummyjson.com/recipes/search?q=pizza&limit=40";
const CURRENCY = "$";

/* Size multipliers (dynamic pricing) */
const SIZE_MULTIPLIERS = {
  Small: 1.0,   // base price
  Medium: 1.2,  // +20%
  Large: 1.4    // +40%
};

/* -------------------- App State -------------------- */
let pizzas = [];
let featured = [];
let allCatalog = [];
let currentDetail = null;

let cart = [];         // { id, name, price, size, qty, img }
let favorites = [];    // { id, name, size, qty, notes }
let orderHistory = []; // { items, total, customer, notes, payment, date }
let user = null;       // { username }

/* -------------------- Local Storage Keys -------------------- */
const LS_USER = "ss_user";
const LS_CART = "ss_cart";
const LS_FAVS = "ss_favorites";
const LS_HISTORY = "ss_history";

/* -------------------- DOM References (guarded) -------------------- */
const navUserLabel = document.getElementById("navUserLabel");
const logoutBtn = document.getElementById("logoutBtn");

const featuredMenuEl = document.getElementById("featuredMenu");
const allMenuEl = document.getElementById("allMenu");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");

const pizzaDetailModalEl = document.getElementById("pizzaDetailModal");
const pizzaDetailTitle = document.getElementById("pizzaDetailTitle");
const pizzaDetailImg = document.getElementById("pizzaDetailImg");
const pizzaDetailDesc = document.getElementById("pizzaDetailDesc");
const pizzaDetailRecipe = document.getElementById("pizzaDetailRecipe");
const pizzaSizeSelect = document.getElementById("pizzaSizeSelect");
const detailAddToCartBtn = document.getElementById("detailAddToCartBtn");
const detailFavBtn = document.getElementById("detailFavBtn");

const cartListEl = document.getElementById("cartList");
const cartTotalEl = document.getElementById("cartTotal");
const cartCountBadge = document.getElementById("cartCountBadge");
const checkoutBtn = document.getElementById("checkoutBtn");

const checkoutModalEl = document.getElementById("checkoutModal");
const checkoutSummaryEl = document.getElementById("checkoutSummary");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutCustomer = document.getElementById("checkoutCustomer");
const checkoutNotes = document.getElementById("checkoutNotes");
const checkoutPayment = document.getElementById("checkoutPayment");

const favoritesListEl = document.getElementById("favoritesList");
const historyListEl = document.getElementById("historyList");

const authForm = document.getElementById("authForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

const profileForm = document.getElementById("profileForm");
const profileUsername = document.getElementById("profileUsername");

const testimonialInner = document.getElementById("testimonialInner");
const hoverSound = document.getElementById("hoverSound");

/* -------------------- Bootstrap Modal Instances (guarded) -------------------- */
const pizzaDetailModal = pizzaDetailModalEl ? new bootstrap.Modal(pizzaDetailModalEl) : null;
const checkoutModal = checkoutModalEl ? new bootstrap.Modal(checkoutModalEl) : null;
const authModal = document.getElementById("authModal") ? new bootstrap.Modal(document.getElementById("authModal")) : null;
const profileModal = document.getElementById("profileModal") ? new bootstrap.Modal(document.getElementById("profileModal")) : null;

/* -------------------- Utilities -------------------- */
function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.0;
    speechSynthesis.speak(u);
  } catch (e) {
    // ignore if not supported
  }
}

function formatCurrency(n) {
  return `${CURRENCY}${n.toFixed(2)}`;
}

function saveState() {
  localStorage.setItem(LS_USER, JSON.stringify(user));
  localStorage.setItem(LS_CART, JSON.stringify(cart));
  localStorage.setItem(LS_FAVS, JSON.stringify(favorites));
  localStorage.setItem(LS_HISTORY, JSON.stringify(orderHistory));
}

function loadState() {
  user = JSON.parse(localStorage.getItem(LS_USER) || "null");
  cart = JSON.parse(localStorage.getItem(LS_CART) || "[]");
  favorites = JSON.parse(localStorage.getItem(LS_FAVS) || "[]");
  orderHistory = JSON.parse(localStorage.getItem(LS_HISTORY) || "[]");
}

/* -------------------- Hover Sound -------------------- */
document.addEventListener("mouseover", (e) => {
  if (!hoverSound) return;
  const el = e.target.closest("button, a, .card");
  if (!el) return;
  try { hoverSound.currentTime = 0; hoverSound.play(); } catch (err) {}
});

/* -------------------- API Fetch + Fallback -------------------- */
async function fetchPizzasFromAPI() {
  try {
    const res = await fetch(API_ENDPOINT, { cache: "no-store" });
    const json = await res.json();
    const recipes = json.recipes || [];
    return recipes.map((r, i) => ({
      id: r.id ?? `api-${i}`,
      name: r.name ?? `Pizza ${i+1}`,
      price: 7 + (i % 6) + Math.random() * 2,
      img: r.image || "https://images.unsplash.com/photo-1601924582971-b0c3f75d3f71?q=80&w=1200&auto=format&fit=crop",
      desc: (r.instructions || "Delicious pizza.").slice(0, 140) + "...",
      recipe: r.ingredients && r.ingredients.length ? r.ingredients : ["Tomato sauce","Mozzarella","Olive oil"],
      category: (r.tags && r.tags.includes("vegan")) ? "vegan" : (i % 3 === 0 ? "classic" : (i % 3 === 1 ? "premium" : "vegan"))
    }));
  } catch (err) {
    return [];
  }
}

function generateFallbackPizzas(count = 40) {
  const names = [
    "Margherita","Pepperoni","BBQ Chicken","Veggie Supreme","Hawaiian","Four Cheese",
    "Spicy Sausage","Mushroom Delight","Mediterranean","Pesto Chicken","Tandoori Paneer",
    "Smoky Bacon","Truffle Funghi","Spinach & Feta","Buffalo Chicken","Garlic Shrimp",
    "Sweet Chili Chicken","Mexicana","Capricciosa","Diavola","Prosciutto Arugula",
    "Carbonara","Cheeseburger Pizza","Philly Steak","Kimchi Fusion","Teriyaki Chicken",
    "Napoletana","Siciliana","Bianca","Primavera","Zesty Lemon Ricotta","Roasted Veg",
    "Sun-dried Tomato","Artichoke Hearts","Olive Garden","Corn & Jalapeño","Paneer Tikka",
    "Vegan Garden","Vegan BBQ Jackfruit","Vegan Mushroom Medley"
  ];
  return Array.from({ length: count }).map((_, i) => {
    const name = names[i % names.length] + (i >= names.length ? ` ${Math.floor(i/names.length)}` : "");
    const cat = i % 3 === 0 ? "classic" : i % 3 === 1 ? "premium" : "vegan";
    return {
      id: `local-${i}`,
      name,
      price: 7 + (i % 6) + Math.random() * 2,
      img: "https://images.unsplash.com/photo-1548365328-9f547fb0953d?q=80&w=1200&auto=format&fit=crop",
      desc: `Our ${name} features hand-stretched dough, balanced sauce, and a ${cat} twist.`,
      recipe: ["Tomato sauce","Mozzarella","Chef's special","Olive oil","Sea salt"],
      category: cat
    };
  });
}

/* -------------------- Rendering Functions -------------------- */
function renderFeatured() {
  if (!featuredMenuEl) return;
  featuredMenuEl.innerHTML = "";
  featured.forEach(p => {
    const col = document.createElement("div");
    col.className = "col-md-3";
    col.innerHTML = `
      <div class="card h-100">
        <img src="${p.img}" class="card-img-top" alt="${p.name}">
        <div class="card-body d-flex flex-column">
          <h5 class="card-title">${p.name}</h5>
          <p class="card-text text-muted">${p.desc}</p>
          <div class="mt-auto d-flex gap-2">
            <button class="btn btn-outline-dark btn-sm" data-id="${p.id}" data-action="details"><i class="fa-solid fa-eye me-1"></i>Details</button>
            <button class="btn btn-warning btn-sm" data-id="${p.id}" data-action="add"><i class="fa-solid fa-cart-plus me-1"></i>Add</button>
          </div>
        </div>
      </div>
    `;
    featuredMenuEl.appendChild(col);
  });
}

function renderAll(catalog) {
  if (!allMenuEl) return;
  allMenuEl.innerHTML = "";
  catalog.forEach(p => {
    const col = document.createElement("div");
    col.className = "col-md-3";
    col.innerHTML = `
      <div class="card h-100">
        <img src="${p.img}" class="card-img-top" alt="${p.name}">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-center">
            <h6 class="card-title mb-0">${p.name}</h6>
            <span class="badge bg-warning text-dark text-capitalize">${p.category}</span>
          </div>
          <p class="card-text text-muted mt-2">${p.desc}</p>
          <div class="mt-auto d-flex justify-content-between align-items-center">
            <strong>${formatCurrency(p.price)}</strong>
            <div class="d-flex gap-2">
              <button class="btn btn-outline-dark btn-sm" data-id="${p.id}" data-action="details"><i class="fa-solid fa-eye"></i></button>
              <button class="btn btn-warning btn-sm" data-id="${p.id}" data-action="add"><i class="fa-solid fa-cart-plus"></i></button>
            </div>
          </div>
        </div>
      </div>
    `;
    allMenuEl.appendChild(col);
  });
}

/* -------------------- Detail Modal -------------------- */
function openDetail(p) {
  currentDetail = p;
  if (pizzaDetailTitle) pizzaDetailTitle.textContent = p.name;
  if (pizzaDetailImg) pizzaDetailImg.src = p.img;
  if (pizzaDetailDesc) pizzaDetailDesc.textContent = p.desc;
  if (pizzaDetailRecipe) {
    pizzaDetailRecipe.innerHTML = "";
    (p.recipe || []).forEach(ing => {
      const li = document.createElement("li");
      li.className = "list-group-item";
      li.textContent = ing;
      pizzaDetailRecipe.appendChild(li);
    });
  }

  // Populate size selector with price labels
  if (pizzaSizeSelect) {
    pizzaSizeSelect.innerHTML = `
      <option value="Small">Small (${formatCurrency(p.price * SIZE_MULTIPLIERS.Small)})</option>
      <option value="Medium" selected>Medium (${formatCurrency(p.price * SIZE_MULTIPLIERS.Medium)})</option>
      <option value="Large">Large (${formatCurrency(p.price * SIZE_MULTIPLIERS.Large)})</option>
    `;
  }

  if (pizzaDetailModal) pizzaDetailModal.show();
}

/* -------------------- Catalog Interaction -------------------- */
function bindCatalogClicks(container) {
  if (!container) return;
  container.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    const pizza = pizzas.find(x => String(x.id) === String(id));
    if (!pizza) return;

    if (action === "details") openDetail(pizza);
    if (action === "add") {
      // default add from card -> Medium size
      addToCart(pizza, "Medium", 1);
    }
  });
}

/* -------------------- Search & Filters -------------------- */
if (searchInput) {
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = allCatalog.filter(p => p.name.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)));
    renderAll(filtered);
  });
}
if (clearSearchBtn) {
  clearSearchBtn.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    renderAll(allCatalog);
  });
}

/* -------------------- Cart Management -------------------- */
function addToCart(pizza, size = "Medium", qty = 1) {
  const multiplier = SIZE_MULTIPLIERS[size] || 1.0;
  const price = +(pizza.price * multiplier).toFixed(2);

  const existing = cart.find(c => c.id === pizza.id && c.size === size);
  if (existing) existing.qty += qty;
  else cart.push({ id: pizza.id, name: pizza.name, price, size, qty, img: pizza.img });

  updateCartUI();
  saveState();
  showToast(`${pizza.name} (${size}) added to cart`);
}

function updateCartUI() {
  if (!cartListEl || !cartTotalEl || !cartCountBadge) return;
  cartListEl.innerHTML = "";
  let total = 0;
  cart.forEach((item, idx) => {
    total += item.price * item.qty;
    const row = document.createElement("div");
    row.className = "list-group-item d-flex align-items-center justify-content-between";
    row.innerHTML = `
      <div class="d-flex align-items-center">
        <img src="${item.img}" alt="${item.name}" class="rounded me-2" style="width:48px;height:48px;object-fit:cover;">
        <div>
          <div class="fw-bold">${item.name} — ${item.size}</div>
          <small class="text-muted">${formatCurrency(item.price)} x ${item.qty}</small>
        </div>
      </div>
      <div class="d-flex gap-2 align-items-center">
        <button class="btn btn-outline-secondary btn-sm" data-idx="${idx}" data-action="dec">-</button>
        <button class="btn btn-outline-secondary btn-sm" data-idx="${idx}" data-action="inc">+</button>
        <button class="btn btn-outline-danger btn-sm" data-idx="${idx}" data-action="remove"><i class="fa-solid fa-trash"></i></button>
      </div>
    `;
    cartListEl.appendChild(row);
  });
  cartTotalEl.textContent = formatCurrency(total);
  cartCountBadge.textContent = cart.reduce((s, i) => s + i.qty, 0);
}

if (cartListEl) {
  cartListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-idx"));
    const action = btn.getAttribute("data-action");
    if (action === "inc") cart[idx].qty += 1;
    if (action === "dec") cart[idx].qty = Math.max(1, cart[idx].qty - 1);
    if (action === "remove") cart.splice(idx, 1);
    updateCartUI();
    saveState();
  });
}

/* -------------------- Checkout Flow -------------------- */
if (checkoutBtn) {
  checkoutBtn.addEventListener("click", () => {
    if (!user) { if (authModal) authModal.show(); return; }
    if (!cart.length) { showToast("Your cart is empty"); return; }
    if (checkoutCustomer) checkoutCustomer.value = user.username;
    renderCheckoutSummary();
    if (checkoutModal) checkoutModal.show();
  });
}

function renderCheckoutSummary() {
  if (!checkoutSummaryEl) return;
  let total = 0;
  checkoutSummaryEl.innerHTML = `
    <div class="table-responsive">
      <table class="table table-dark table-striped">
        <thead><tr><th>Pizza</th><th>Size</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
        <tbody id="checkoutBody"></tbody>
        <tfoot><tr><th colspan="4" class="text-end">Total</th><th id="checkoutTotal">${formatCurrency(0)}</th></tr></tfoot>
      </table>
    </div>
  `;
  const body = document.getElementById("checkoutBody");
  cart.forEach(item => {
    const sub = item.price * item.qty;
    total += sub;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${item.name}</td><td>${item.size}</td><td>${item.qty}</td><td>${formatCurrency(item.price)}</td><td>${formatCurrency(sub)}</td>`;
    body.appendChild(tr);
  });
  const checkoutTotal = document.getElementById("checkoutTotal");
  if (checkoutTotal) checkoutTotal.textContent = formatCurrency(total);
}

if (checkoutForm) {
  checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!user) { if (authModal) authModal.show(); return; }
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const order = {
      items: JSON.parse(JSON.stringify(cart)),
      total,
      customer: checkoutCustomer ? checkoutCustomer.value.trim() : "Guest",
      notes: checkoutNotes ? checkoutNotes.value.trim() : "",
      payment: checkoutPayment ? checkoutPayment.value : "Unknown",
      date: new Date().toISOString()
    };
    orderHistory.push(order);
    if (cart[0]) favorites.push({ id: `fav-${Date.now()}`, name: cart[0].name, size: cart[0].size, qty: cart[0].qty, notes: "Added from checkout" });
    cart = [];
    updateCartUI();
    saveState();
    renderFavorites();
    renderHistory();
    if (checkoutModal) checkoutModal.hide();
    speak(`order for ${order.items[0]?.name ?? "pizza"} placed, thank you`);
    showToast("Order placed successfully");
  });
}

/* -------------------- Favorites & History -------------------- */
function renderFavorites() {
  if (!favoritesListEl) return;
  favoritesListEl.innerHTML = "";
  if (!favorites.length) {
    favoritesListEl.innerHTML = `<div class="text-muted">No favorites yet.</div>`;
    return;
  }
  favorites.forEach((f, idx) => {
    const item = document.createElement("div");
    item.className = "list-group-item d-flex justify-content-between align-items-start";
    item.innerHTML = `
      <div class="ms-2 me-auto">
        <div class="fw-bold">${f.name} — ${f.size} x${f.qty}</div>
        <small class="text-muted">${f.notes || ""}</small>
      </div>
      <button class="btn btn-sm btn-outline-danger" data-idx="${idx}" data-action="removeFav"><i class="fa-solid fa-trash"></i></button>
    `;
    favoritesListEl.appendChild(item);
  });
}

if (favoritesListEl) {
  favoritesListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action='removeFav']");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-idx"));
    favorites.splice(idx, 1);
    saveState();
    renderFavorites();
  });
}

function renderHistory() {
  if (!historyListEl) return;
  historyListEl.innerHTML = "";
  if (!orderHistory.length) {
    historyListEl.innerHTML = `<div class="text-muted">No orders yet.</div>`;
    return;
  }
  orderHistory.slice().reverse().forEach(h => {
    const item = document.createElement("div");
    item.className = "list-group-item";
    const date = new Date(h.date).toLocaleString();
    item.innerHTML = `
      <div class="d-flex justify-content-between">
        <div><div class="fw-bold">${h.customer}</div><small class="text-muted">${date} • ${h.payment}</small></div>
        <strong>${formatCurrency(h.total)}</strong>
      </div>
      <div class="mt-2">${h.items.map(i => `<span class="badge bg-secondary me-1">${i.name} (${i.size} x${i.qty})</span>`).join("")}</div>
      ${h.notes ? `<div class="mt-2 text-muted">Notes: ${h.notes}</div>` : ""}
    `;
    historyListEl.appendChild(item);
  });
}

/* -------------------- Auth & Profile -------------------- */
if (authForm) {
  authForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = usernameInput ? usernameInput.value.trim() : "";
    const password = passwordInput ? passwordInput.value.trim() : "";
    if (!username || !password) return;
    user = { username };
    saveState();
    updateUserUI();
    if (authModal) authModal.hide();
    speak(`Welcome ${username}, happy ordering`);
  });
}
if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    user = null;
    saveState();
    updateUserUI();
  });
}
if (profileForm) {
  profileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const newName = profileUsername ? profileUsername.value.trim() : "";
    if (!newName) return;
    user = { username: newName };
    saveState();
    updateUserUI();
    if (profileModal) profileModal.hide();
    showToast("Profile updated");
  });
}

function updateUserUI() {
  if (navUserLabel) navUserLabel.textContent = user ? `Hi, ${user.username}` : "Account";
  if (user && checkoutCustomer) checkoutCustomer.value = user.username;
}

/* -------------------- Detail Modal Actions (size-aware) -------------------- */
if (detailAddToCartBtn) {
  detailAddToCartBtn.addEventListener("click", () => {
    if (!currentDetail) return;
    const size = pizzaSizeSelect ? pizzaSizeSelect.value : "Medium";
    addToCart(currentDetail, size, 1);
    if (pizzaDetailModal) pizzaDetailModal.hide();
  });
}
if (detailFavBtn) {
  detailFavBtn.addEventListener("click", () => {
    if (!currentDetail) return;
    if (!user) { if (authModal) authModal.show(); return; }
    const size = pizzaSizeSelect ? pizzaSizeSelect.value : "Medium";
    favorites.push({ id: `fav-${Date.now()}`, name: currentDetail.name, size, qty: 1, notes: "Added from details" });
    saveState();
    renderFavorites();
    showToast("Added to favorites");
  });
}

/* -------------------- Testimonials -------------------- */
function renderTestimonials() {
  if (!testimonialInner) return;
  const people = [
    { name: "Sarah J.", quote: "Best pizza in town! The crust is perfectly crispy." },
    { name: "Michael R.", quote: "I love the variety of flavors. Always something new to try." },
    { name: "Priya K.", quote: "Fast delivery and amazing taste. Highly recommend!" },
    { name: "Chinedu A.", quote: "From Aba to anywhere—these slices slap!" }
  ];
  testimonialInner.innerHTML = "";
  people.forEach((p, i) => {
    const active = i === 0 ? "active" : "";
    const img = `https://images.unsplash.com/photo-1502685104226-ee32379fefbe?q=80&w=600&auto=format&fit=crop`;
    const item = document.createElement("div");
    item.className = `carousel-item ${active}`;
    item.innerHTML = `
      <div class="d-flex flex-column align-items-center">
        <img src="${img}" alt="${p.name}" class="rounded-circle mb-3" style="width:80px;height:80px;object-fit:cover;">
        <blockquote class="blockquote">
          <p>"${p.quote}"</p>
          <footer class="blockquote-footer">${p.name}</footer>
        </blockquote>
      </div>
    `;
    testimonialInner.appendChild(item);
  });
}

/* -------------------- Toast Helper -------------------- */
function showToast(message) {
  const toastEl = document.createElement("div");
  toastEl.className = "position-fixed top-0 end-0 p-3";
  toastEl.style.zIndex = "1080";
  toastEl.innerHTML = `
    <div class="toast align-items-center text-bg-dark border-0 show" role="alert">
      <div class="d-flex">
        <div class="toast-body"><i class="fa-solid fa-check text-warning me-2"></i>${message}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    </div>
  `;
  document.body.appendChild(toastEl);
  setTimeout(() => toastEl.remove(), 3000);
}

/* -------------------- Initialization -------------------- */
async function init() {
  loadState();
  updateUserUI();
  renderFavorites();
  renderHistory();
  updateCartUI();
  renderTestimonials();

  // Fetch pizzas from DummyJSON; if API fails, use fallback
  const apiPizzas = await fetchPizzasFromAPI();
  const fallback = generateFallbackPizzas(40);
  pizzas = apiPizzas.length ? apiPizzas.concat(fallback) : fallback;

  // Build featured (first 4) and allCatalog
  featured = pizzas.slice(0, 4);
  allCatalog = pizzas.slice(0, Math.max(36, pizzas.length));

  renderFeatured();
  renderAll(allCatalog);

  // Bind click handlers
  bindCatalogClicks(featuredMenuEl);
  bindCatalogClicks(allMenuEl);

  // Initialize testimonial carousel if present
  const carouselEl = document.getElementById("testimonialCarousel");
  if (carouselEl) new bootstrap.Carousel(carouselEl, { interval: 3500, ride: "carousel", pause: false });
}

/* -------------------- Kickoff -------------------- */
document.addEventListener("DOMContentLoaded", init);