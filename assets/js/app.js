(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const state = { products: [], cart: [], category: "all", query: "" };
  const money = value => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value || 0));
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
  const supabase = window.supabase?.createClient(window.BIOVIBE_CONFIG.supabaseUrl, window.BIOVIBE_CONFIG.supabasePublishableKey);
  const showToast = message => { const toast = $("#toast"); toast.textContent = message; toast.classList.add("show"); window.setTimeout(() => toast.classList.remove("show"), 2400); };
  const variantsOf = product => (product.product_variants || []).filter(variant => variant.active !== false);
  const filteredProducts = () => state.products.filter(product => {
    const matchesCategory = state.category === "all" || product.category === state.category;
    const matchesQuery = !state.query || (product.name + " " + (product.description || "")).toLowerCase().includes(state.query);
    return product.active !== false && matchesCategory && matchesQuery;
  });
  function renderFilters() {
    const categories = [...new Set(state.products.filter(p => p.active !== false).map(p => p.category).filter(Boolean))].sort();
    $("#category-filters").innerHTML = ['<button class="filter-chip active" data-category="all">Todos</button>', ...categories.map(category => '<button class="filter-chip" data-category="' + escapeHtml(category) + '">' + escapeHtml(category) + '</button>')].join("");
    $("#category-filters").querySelectorAll("button").forEach(button => button.classList.toggle("active", button.dataset.category === state.category));
  }
  function renderProducts() {
    const products = filteredProducts();
    $("#catalog-count").textContent = products.length + (products.length === 1 ? " produto" : " produtos");
    $("#catalog-empty").hidden = products.length > 0;
    $("#product-grid").innerHTML = products.map(product => {
      const variants = variantsOf(product);
      const options = variants.map((variant, index) => '<option value="' + escapeHtml(variant.id) + '" data-price="' + Number(variant.price || 0) + '">' + escapeHtml(variant.name || [variant.quantity_value, variant.quantity_unit].filter(Boolean).join(" ")) + ' • ' + money(variant.price) + '</option>').join("");
      const first = variants[0];
      return '<article class="product-card"><div class="product-visual"><div class="product-vial"><img src="assets/images/vial-base-biolife.png" alt=""><div class="product-vial-label"><img src="assets/images/biovibe-logo.png" alt=""><strong>' + escapeHtml(product.name) + '</strong><small>FOR RESEARCH USE</small></div></div></div><div class="product-info"><span class="product-category">' + escapeHtml(product.category || "Biovibe") + '</span><h3>' + escapeHtml(product.name) + '</h3><p class="product-description">' + escapeHtml(product.short_description || product.description || "Consulte os detalhes e apresentações disponíveis.") + '</p>' + (variants.length ? '<select class="product-variant" aria-label="Apresentação de ' + escapeHtml(product.name) + '" data-variant-select>' + options + '</select><div class="product-bottom"><strong class="product-price" data-price-label>' + money(first?.price) + '</strong><button class="product-add" data-add-product="' + escapeHtml(product.id) + '" data-variant="' + escapeHtml(first?.id || "") + '" ' + (!first ? "disabled" : "") + '>Adicionar +</button></div>' : '<p class="product-description">Apresentações indisponíveis no momento.</p>') + '</div></article>';
    }).join("");
  }
  function renderCart() {
    const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    $("#cart-count").textContent = count;
    $("#cart-total").textContent = money(total);
    $("#checkout-button").disabled = count === 0;
    $("#cart-items").innerHTML = state.cart.length ? state.cart.map(item => '<div class="cart-row"><div><strong>' + escapeHtml(item.name) + '</strong><small>' + escapeHtml(item.variantName) + ' • ' + money(item.price) + '</small></div><div class="cart-row-actions"><button data-cart-change="-1" data-key="' + escapeHtml(item.key) + '" aria-label="Diminuir quantidade">−</button><span>' + item.quantity + '</span><button data-cart-change="1" data-key="' + escapeHtml(item.key) + '" aria-label="Aumentar quantidade">+</button></div></div>').join("") : '<div class="cart-empty">Seu carrinho está vazio.</div>';
  }
  function addToCart(productId, variantId) {
    const product = state.products.find(item => item.id === productId);
    const variant = variantsOf(product || {}).find(item => item.id === variantId);
    if (!product || !variant) return;
    const key = productId + ":" + variantId;
    const existing = state.cart.find(item => item.key === key);
    if (existing) existing.quantity += 1;
    else state.cart.push({ key, productId, variantId, name: product.name, variantName: variant.name || [variant.quantity_value, variant.quantity_unit].filter(Boolean).join(" "), price: Number(variant.price || 0), quantity: 1 });
    renderCart(); showToast("Produto adicionado ao carrinho.");
  }
  function openCart(open) {
    $("#cart-drawer").classList.toggle("open", open);
    $("#cart-drawer").setAttribute("aria-hidden", String(!open));
    $("#cart-backdrop").hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
  }
  async function loadCatalog() {
    if (!supabase) { $("#product-grid").innerHTML = '<div class="catalog-loading">Não foi possível iniciar a conexão com o catálogo.</div>'; return; }
    const { data, error } = await supabase.from("products").select("id,name,category,description,short_description,active,product_variants(id,name,quantity_value,quantity_unit,price,active)").eq("active", true).order("name");
    if (error) { console.error("Erro ao carregar catálogo:", error); $("#product-grid").innerHTML = '<div class="catalog-loading">O catálogo está sendo configurado. Tente novamente em instantes.</div>'; return; }
    state.products = data || []; renderFilters(); renderProducts();
  }
  document.addEventListener("click", event => {
    const filter = event.target.closest("[data-category]");
    if (filter) { state.category = filter.dataset.category; renderFilters(); renderProducts(); }
    const add = event.target.closest("[data-add-product]");
    if (add) addToCart(add.dataset.addProduct, add.dataset.variant);
    const change = event.target.closest("[data-cart-change]");
    if (change) { const item = state.cart.find(row => row.key === change.dataset.key); if (item) { item.quantity += Number(change.dataset.cartChange); if (item.quantity <= 0) state.cart = state.cart.filter(row => row !== item); renderCart(); } }
  });
  $("#product-search").addEventListener("input", event => { state.query = event.target.value.trim().toLowerCase(); renderProducts(); });
  $("#product-grid").addEventListener("change", event => {
    if (!event.target.matches("[data-variant-select]")) return;
    const card = event.target.closest(".product-card");
    const option = event.target.selectedOptions[0];
    card.querySelector("[data-price-label]").textContent = money(option.dataset.price);
    card.querySelector("[data-add-product]").dataset.variant = option.value;
  });
  $("#open-cart").addEventListener("click", () => openCart(true));
  $("#close-cart").addEventListener("click", () => openCart(false));
  $("#cart-backdrop").addEventListener("click", () => openCart(false));
  $("#checkout-button").addEventListener("click", () => {
    if (!state.cart.length) return;
    sessionStorage.setItem("biovibe_checkout_cart", JSON.stringify(state.cart));
    window.location.href = "checkout.html";
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") openCart(false); });
  renderCart(); loadCatalog();
})();