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
  let heroVialNameTimer = null;
  function renderProductTicker() {
    const track = $("#product-ticker-track");
    if (!track) return;
    const names = state.products.filter(p => p.active !== false).map(p => p.name).filter(Boolean);
    const items = names.length ? names : ["PEPTÍDEOS PARA PESQUISA", "CATÁLOGO BIOVIBE", "APRESENTAÇÕES DISPONÍVEIS"];
    const sequence = [...items, ...items];
    const markup = sequence.map(name => '<span>' + escapeHtml(name.toUpperCase()) + '</span><i aria-hidden="true">✦</i>').join("");
    track.innerHTML = markup;
    track.setAttribute("aria-label", "Produtos do catálogo: " + items.join(", "));
    const vialTrack = $("#hero-vial-products");
    if (!vialTrack) return;
    if (heroVialNameTimer) clearInterval(heroVialNameTimer);
    /* O nome do vial é estático na posição; somente o conteúdo textual é substituído. */
    vialTrack.style.animation = "none";
    vialTrack.style.transform = "none";
    let current = 0;
    vialTrack.innerHTML = '<span class="hero-vial-product-name">' + escapeHtml(items[0].toUpperCase()) + '</span>';
    vialTrack.setAttribute("aria-label", "Peptídeo em destaque: " + items[0]);
    if (items.length < 2) return;
    heroVialNameTimer = setInterval(() => {
      const label = vialTrack.querySelector(".hero-vial-product-name");
      if (!label) return;
      current = (current + 1) % items.length;
      label.textContent = items[current].toUpperCase();
      vialTrack.setAttribute("aria-label", "Peptídeo em destaque: " + items[current]);
    }, 2200);
  }
  function renderProducts() {
    const products = filteredProducts();
    $("#catalog-count").textContent = products.length + (products.length === 1 ? " produto" : " produtos");
    $("#catalog-empty").hidden = products.length > 0;
    $("#product-grid").innerHTML = products.map(product => {
      const variants = variantsOf(product);
      const startingPrice = variants.length ? Math.min(...variants.map(v => Number(v.price || 0))) : null;
      const soldOut = variants.length > 0 && variants.every(v => Number(v.stock_quantity || 0) <= 0);
      return '<article class="product-card"><button type="button" class="product-card-open" data-open-product="' + escapeHtml(product.id) + '" aria-label="Ver detalhes de ' + escapeHtml(product.name) + '"><div class="product-visual">' + (product.image_url ? '<img class="product-custom-image" src="' + escapeHtml(product.image_url) + '" alt="' + escapeHtml(product.name) + '">' : '<div class="product-vial"><img src="assets/images/vial-base-biolife.png" alt=""><div class="product-vial-label"><img src="assets/images/biovibe-logo.png" alt=""><strong>' + escapeHtml(product.name) + '</strong><small>FOR RESEARCH USE</small></div></div>') + (soldOut ? '<span class="product-stock-badge is-out">ESGOTADO</span>' : '') + '</div><div class="product-info"><span class="product-category">' + escapeHtml(product.category || "Biovibe") + '</span><h3>' + escapeHtml(product.name) + '</h3><p class="product-description">' + escapeHtml(product.short_description || product.description || "Consulte os detalhes e apresentações disponíveis.") + '</p><span class="product-card-cta">' + (variants.length ? "Ver apresentações e detalhes" : "Consultar produto") + ' <b>→</b></span><div class="product-card-price">' + (variants.length ? (soldOut ? "Todas as apresentações esgotadas" : "A partir de " + money(startingPrice)) : "Sem apresentações disponíveis") + '</div></div></button></article>';
    }).join("");
  }
  let detailProductId = null;
  let detailQuantity = 1;
  function selectedDetailVariant() {
    const product = state.products.find(p => p.id === detailProductId);
    return variantsOf(product || {}).find(v => v.id === $("#detail-variant-select").value) || null;
  }
  function updateProductDetail() {
    const variant = selectedDetailVariant();
    const inStock = !!variant && Number(variant.stock_quantity || 0) > 0;
    $("#detail-product-price").textContent = !variant ? "Indisponível" : (inStock ? money(variant.price) : "Esgotado");
    $("#detail-add-cart").hidden = !inStock;
    $("#detail-stock-alert").hidden = !variant || inStock;
    $("#detail-add-cart").disabled = !inStock;
    $("#detail-qty-minus").disabled = !inStock || detailQuantity <= 1;
    $("#detail-qty-plus").disabled = !inStock;
    $("#detail-qty").textContent = detailQuantity;
  }
  function openProductDetail(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;
    detailProductId = productId;
    detailQuantity = 1;
    const variants = variantsOf(product);
    $("#detail-product-category").textContent = product.category || "BIOVIBE RESEARCH";
    $("#detail-product-name").textContent = product.name;
    $("#detail-vial-name").textContent = product.name;
    const detailImage=$("#detail-product-image");
    const detailVial=$(".product-detail-vial");
    detailImage.hidden=!product.image_url;
    detailImage.src=product.image_url||"";
    detailImage.alt=product.name;
    detailVial.hidden=!!product.image_url;
    $("#detail-product-description").textContent = product.description || product.short_description || "Consulte as apresentações disponíveis para este produto.";
    $("#detail-variant-select").innerHTML = variants.map(v => '<option value="' + escapeHtml(v.id) + '">' + escapeHtml(v.name || [v.quantity_value, v.quantity_unit].filter(Boolean).join(" ")) + ' — ' + (Number(v.stock_quantity || 0) > 0 ? money(v.price) : "Esgotado") + '</option>').join("");
    $("#detail-variant-select").disabled = !variants.length;
    $("#detail-qty-minus").disabled = true;
    $("#detail-qty-plus").disabled = !variants.length;
    updateProductDetail();
    $("#product-detail-modal").showModal();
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
    const { data, error } = await supabase.from("products").select("id,name,category,description,short_description,image_url,active,product_variants(id,name,quantity_value,quantity_unit,price,stock_quantity,active)").eq("active", true).order("name");
    if (error) { console.error("Erro ao carregar catálogo:", error); $("#product-grid").innerHTML = '<div class="catalog-loading">O catálogo está sendo configurado. Tente novamente em instantes.</div>'; return; }
    state.products = data || []; renderProductTicker(); renderFilters(); renderProducts();
  }
  document.addEventListener("click", event => {
    const filter = event.target.closest("[data-category]");
    if (filter) { state.category = filter.dataset.category; renderFilters(); renderProducts(); }
    const openProduct = event.target.closest("[data-open-product]");
    if (openProduct) { openProductDetail(openProduct.dataset.openProduct); return; }
    if (event.target.closest("[data-close-product-detail]")) $("#product-detail-modal").close();
    if (event.target.closest("#detail-stock-alert")) {
      const product = state.products.find(p => p.id === detailProductId);
      const variant = selectedDetailVariant();
      if (product && variant) {
        const phone = String(window.BIOVIBE_CONFIG?.whatsapp || "558191403364").replace(/\D/g, "");
        const variantName = variant.name || [variant.quantity_value, variant.quantity_unit].filter(Boolean).join(" ");
        const message = "Olá! Gostaria de ser avisado quando o produto " + product.name + " — apresentação " + variantName + " estiver disponível novamente na Biovibe.";
        window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
      }
      return;
    }
    const add = event.target.closest("[data-add-product]");
    if (add) addToCart(add.dataset.addProduct, add.dataset.variant);
    if (event.target.closest("#detail-qty-minus")) { detailQuantity = Math.max(1, detailQuantity - 1); updateProductDetail(); }
    if (event.target.closest("#detail-qty-plus")) { detailQuantity += 1; updateProductDetail(); }
    if (event.target.closest("#detail-add-cart")) {
      const variant = selectedDetailVariant();
      if (variant && detailProductId) {
        for (let i = 0; i < detailQuantity; i++) addToCart(detailProductId, variant.id);
        $("#product-detail-modal").close();
        openCart(true);
      }
    }
    const change = event.target.closest("[data-cart-change]");
    if (change) { const item = state.cart.find(row => row.key === change.dataset.key); if (item) { item.quantity += Number(change.dataset.cartChange); if (item.quantity <= 0) state.cart = state.cart.filter(row => row !== item); renderCart(); } }
  });
  $("#product-search").addEventListener("input", event => { state.query = event.target.value.trim().toLowerCase(); renderProducts(); });
  $("#detail-variant-select").addEventListener("change", updateProductDetail);
  $("#product-detail-modal").addEventListener("click", event => { if (event.target === $("#product-detail-modal")) $("#product-detail-modal").close(); });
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