(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const storageKeys = { cart: "pleiade-cart", favorites: "pleiade-favorites", requests: "pleiade-order-requests", partners: "pleiade-public-partners" };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const toast = (message) => {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => element.classList.remove("show"), 2800);
  };
  const client = window.supabase && window.PLEIADE_SUPABASE
    ? window.supabase.createClient(window.PLEIADE_SUPABASE.url, window.PLEIADE_SUPABASE.publishableKey)
    : null;
  const readStorage = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value ?? fallback;
    } catch {
      return fallback;
    }
  };

  let activeFilter = "Tous";
  const savedCart = readStorage(storageKeys.cart, []);
  const savedFavorites = readStorage(storageKeys.favorites, []);
  let cart = Array.isArray(savedCart) ? savedCart.filter((item) =>
    item && typeof item.id === "string" && typeof item.name === "string" && Number.isFinite(Number(item.price)) && Number.isInteger(item.qty) && item.qty > 0
  ) : [];
  let favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites.filter((id) => typeof id === "string") : []);
  let orderRequests = readStorage(storageKeys.requests, {});
  let slides = [];
  let slideIndex = 0;
  let slideTimer;
  let partnerIndex = 0;
  let partnerTimer;
  if (!orderRequests || typeof orderRequests !== "object" || Array.isArray(orderRequests)) orderRequests = {};

  function persistCart() {
    localStorage.setItem(storageKeys.cart, JSON.stringify(cart));
  }

  function persistFavorites() {
    localStorage.setItem(storageKeys.favorites, JSON.stringify([...favorites]));
  }

  function filterProducts() {
    const term = ($("#searchInput")?.value || "").trim().toLocaleLowerCase("fr");
    let shown = 0;
    $$(".product-card").forEach((card) => {
      const categoryMatches = activeFilter === "Tous" || card.dataset.category === activeFilter;
      const textMatches = !term || card.textContent.toLocaleLowerCase("fr").includes(term);
      card.hidden = !(categoryMatches && textMatches);
      if (!card.hidden) shown++;
    });
    $("#resultCount").textContent = `${shown} produit${shown > 1 ? "s" : ""} affiché${shown > 1 ? "s" : ""}`;
    $("#emptyState").hidden = shown !== 0;
  }

  function setFilter(category) {
    activeFilter = category;
    $$(".filter-pill").forEach((button) => button.classList.toggle("selected", button.dataset.filter === category));
    filterProducts();
  }

  $("#filterPills").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (button) setFilter(button.dataset.filter);
  });
  $("#categoryGrid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    setFilter(button.dataset.category);
    $("#produits").scrollIntoView({ behavior: "smooth" });
  });
  $("#searchToggle").addEventListener("click", () => {
    $("#searchPanel").classList.toggle("open");
    $("#searchInput").focus();
  });
  $("#searchClose").addEventListener("click", () => $("#searchPanel").classList.remove("open"));
  $("#searchInput").addEventListener("input", filterProducts);
  $("#allProducts").addEventListener("click", () => {
    setFilter("Tous");
    $("#searchInput").value = "";
    filterProducts();
  });

  function updateCart() {
    $("#cartCount").textContent = cart.reduce((total, item) => total + item.qty, 0);
    if (!cart.length) {
      $("#cartItems").innerHTML = '<p class="cart-empty">Votre panier est vide pour le moment.</p>';
    } else {
      $("#cartItems").innerHTML = cart.map((item, index) => `<div class="cart-line">
        <div class="cart-line-main">${item.image ? `<img src="${escapeHtml(item.image)}" alt="">` : ""}
          <div><strong>${escapeHtml(item.name)}</strong><small>${currency(item.price, item.currency)} · ${escapeHtml(item.shopName || "Boutique partenaire")}</small>
          <div class="quantity-control"><button type="button" data-quantity="-1" data-index="${index}" aria-label="Diminuer la quantité">−</button><span>${item.qty}</span><button type="button" data-quantity="1" data-index="${index}" aria-label="Augmenter la quantité">+</button></div></div>
        </div><div class="cart-line-total"><strong>${currency(item.price * item.qty, item.currency)}</strong><button data-remove="${index}" type="button">Retirer</button></div></div>`).join("");
    }
    const totals = cart.reduce((result, item) => {
      const code = item.currency === "USD" ? "USD" : "CDF";
      result[code] = (result[code] || 0) + item.qty * item.price;
      return result;
    }, {});
    $("#cartTotal").textContent = ["CDF", "USD"].map((code) => currency(totals[code] || 0, code)).join(" · ");
    persistCart();
  }

  function currency(amount, code = "CDF") {
    const currencyCode = code === "USD" ? "USD" : "CDF";
    const maximumFractionDigits = currencyCode === "USD" ? 2 : 0;
    const value = Number(amount);
    const formattedAmount = new Intl.NumberFormat("fr-CD", { maximumFractionDigits }).format(Number.isFinite(value) ? value : 0);
    return `${formattedAmount} ${currencyCode}`;
  }

  function initInstallPrompt() {
    const button = $("#installAppButton");
    const helpDialog = $("#installHelpDialog");
    const instructions = $("#installInstructions");
    let deferredPrompt = null;
    const isInstalled = () =>
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const showInstructions = () => {
      const userAgent = window.navigator.userAgent;
      if (/iPad|iPhone|iPod/.test(userAgent) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1)) {
        instructions.textContent = "Dans Safari, appuyez sur Partager, puis choisissez « Sur l’écran d’accueil » pour ajouter Pléiade Market.";
      } else if (/Android/i.test(userAgent)) {
        instructions.textContent = "Dans Chrome ou Edge, ouvrez le menu ⋮ puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».";
      } else {
        instructions.textContent = "Sur ordinateur, ouvrez ce site dans Chrome ou Microsoft Edge, puis utilisez l’icône Installer de la barre d’adresse ou le menu du navigateur.";
      }
      if (typeof helpDialog.showModal === "function") helpDialog.showModal();
      else toast(instructions.textContent);
    };

    if (isInstalled()) {
      button.hidden = true;
      return;
    }

    button.addEventListener("click", async () => {
      if (!deferredPrompt) {
        showInstructions();
        return;
      }
      const installEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await installEvent.prompt();
        const choice = await installEvent.userChoice;
        if (choice.outcome === "dismissed") showInstructions();
      } catch (error) {
        console.error("Could not open the native app installation prompt:", error);
        showInstructions();
      }
    });

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredPrompt = event;
    });
    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      button.hidden = true;
      toast("Pléiade Market est installée sur votre appareil.");
    });
  }

  function safeImageUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function partnerInitials(name) {
    return String(name || "Partenaire").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toLocaleUpperCase("fr");
  }

  function visiblePartnerCount() {
    const viewport = $("#partnerViewport");
    const firstCard = $("#partnerTrack .partner-card");
    if (!firstCard || !viewport.clientWidth) return 1;
    const gap = Number.parseFloat(getComputedStyle($("#partnerTrack")).columnGap) || 0;
    return Math.max(1, Math.floor((viewport.clientWidth + gap) / (firstCard.getBoundingClientRect().width + gap)));
  }

  function partnerPageCount() {
    return Math.max(1, $$("#partnerTrack .partner-card").length - visiblePartnerCount() + 1);
  }

  function renderPartnerDots() {
    const count = partnerPageCount();
    const dots = $("#partnerDots");
    dots.innerHTML = count > 1
      ? Array.from({ length: count }, (_, index) => `<button type="button" class="${index === partnerIndex ? "selected" : ""}" data-partner-slide="${index}" aria-label="Afficher la page ${index + 1} des boutiques" aria-current="${index === partnerIndex ? "true" : "false"}"></button>`).join("")
      : "";
    dots.hidden = count < 2;
    document.querySelector(".partner-carousel-controls").hidden = count < 2;
  }

  function renderPartners(partners, emptyMessage = "Aucune boutique partenaire active pour le moment.", statusMessage = "") {
    const track = $("#partnerTrack");
    const status = $("#partnerStatus");
    status.textContent = statusMessage;
    status.hidden = !statusMessage;
    if (!partners.length) {
      track.innerHTML = `<p class="partner-empty">${escapeHtml(emptyMessage)}</p>`;
      $("#partnerDots").replaceChildren();
      $("#partnerDots").hidden = true;
      document.querySelector(".partner-carousel-controls").hidden = true;
      clearInterval(partnerTimer);
      return;
    }

    track.innerHTML = partners.map((partner) => {
      const ownerName = partner.owner_name || "Équipe partenaire";
      const avatar = safeImageUrl(partner.avatar_url);
      return `<article class="testimonial partner-card">
        <div class="reviewer">
          <span class="partner-avatar" aria-label="Photo de profil de ${escapeHtml(ownerName)}">${avatar ? `<img src="${escapeHtml(avatar)}" alt="" loading="lazy">` : escapeHtml(partnerInitials(ownerName))}</span>
          <div><strong>${escapeHtml(partner.shop_name)}</strong><small>Boutique partenaire</small></div>
        </div>
        <p>Responsable : ${escapeHtml(ownerName)}</p>
      </article>`;
    }).join("");
    partnerIndex = 0;
    $("#partnerViewport").scrollLeft = 0;
    renderPartnerDots();
    restartPartnerTimer();
  }

  function renderCategories(categoryRows, activeProducts) {
    const names = new Map();
    categoryRows.forEach((category) => names.set(category.name, { name: category.name, count: 0 }));
    activeProducts.forEach((product) => {
      const name = product.categories?.name || "Autres";
      if (!names.has(name)) names.set(name, { name, count: 0 });
      names.get(name).count++;
    });
    const values = [...names.values()].sort((left, right) => left.name.localeCompare(right.name, "fr"));
    $("#categoryGrid").innerHTML = values.length
      ? values.map(({ name, count }) => `<button class="category-card" type="button" data-category="${escapeHtml(name)}"><span class="category-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10h18l-2-6H5l-2 6ZM5 10v10h14V10M9 20v-6h6v6"></path></svg></span><span><strong>${escapeHtml(name)}</strong><small>${count} produit${count === 1 ? "" : "s"}</small></span></button>`).join("")
      : '<p class="category-empty">Les boutiques ajouteront leurs catégories ici.</p>';
    $("#filterPills").innerHTML = `<button class="filter-pill selected" data-filter="Tous">Tous</button>${values.map(({ name }) => `<button class="filter-pill" data-filter="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join("")}`;
    activeFilter = "Tous";
  }

  function renderCatalog(activeProducts) {
    $("#productGrid").innerHTML = activeProducts.map((product) => {
      const category = product.categories?.name || "Autres";
      const image = safeImageUrl(product.photos?.[0] || "");
      const video = safeImageUrl(product.video_url || "");
      const liked = favorites.has(product.id);
      const price = Number(product.price);
      return `<article class="product-card" data-product-id="${escapeHtml(product.id)}" data-shop-id="${escapeHtml(product.shop_id)}" data-shop-name="${escapeHtml(product.shops?.name || "")}" data-category="${escapeHtml(category)}" data-name="${escapeHtml(product.name)}">
        <div class="product-image">${product.discount_percent ? `<span class="discount">-${escapeHtml(product.discount_percent)}%</span>` : product.is_new ? '<span class="new-tag">Nouveau</span>' : ""}
        <button class="heart${liked ? " liked" : ""}" type="button" aria-label="${liked ? "Retirer des favoris" : "Ajouter aux favoris"}">${liked ? "♥" : "♡"}</button>
        ${video ? `<video src="${escapeHtml(video)}" poster="${escapeHtml(image)}" controls preload="metadata" playsinline aria-label="Vidéo de ${escapeHtml(product.name)}"></video>` : image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy">` : '<span class="product-placeholder" aria-label="Aucune image disponible"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="m21 15-5-5L5 21"></path></svg></span>'}</div>
        <div class="product-info"><small class="shop-name">${escapeHtml(product.shops?.name || "Boutique partenaire")} · ${escapeHtml(category)}</small><h3>${escapeHtml(product.name)}</h3>
        <p class="catalog-description">${escapeHtml(product.description)}</p><div class="product-bottom"><strong>${currency(price, product.currency)}</strong>
        <button class="add-cart" type="button" data-product="${escapeHtml(product.name)}" data-price="${price}" data-currency="${product.currency === "USD" ? "USD" : "CDF"}" ${product.stock < 1 ? "disabled" : ""} aria-label="Ajouter ${escapeHtml(product.name)} au panier">${product.stock < 1 ? "—" : "＋"}</button></div></div>
      </article>`;
    }).join("");
    $("#resultCount").textContent = `${activeProducts.length} produits affichés`;
    filterProducts();
    updateCart();
  }

  function addToCart(item) {
    const existing = cart.find((entry) => entry.id === item.id);
    if (existing) existing.qty += 1;
    else cart.push({ ...item, qty: 1 });
    updateCart();
    toast(`${item.name} ajouté au panier`);
  }

  $("#productGrid").addEventListener("click", (event) => {
    const heart = event.target.closest(".heart");
    if (heart) {
      const card = heart.closest(".product-card");
      const id = card.dataset.productId || `demo:${card.dataset.name}`;
      if (favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      heart.classList.toggle("liked", favorites.has(id));
      heart.textContent = favorites.has(id) ? "♥" : "♡";
      persistFavorites();
      toast(favorites.has(id) ? "Ajouté à vos favoris" : "Retiré des favoris");
      return;
    }
    const button = event.target.closest(".add-cart");
    if (!button) return;
    const card = button.closest(".product-card");
    const productId = card.dataset.productId || "";
    addToCart({
      id: productId || `demo:${button.dataset.product}`,
      productId,
      shopId: card.dataset.shopId || null,
      shopName: card.dataset.shopName || "",
      currency: button.dataset.currency || "CDF",
      name: button.dataset.product || card.dataset.name,
      price: Number(button.dataset.price),
      image: $("img", card.querySelector(".product-image"))?.src || ""
    });
  });

  $("#cartItems").addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove]");
    if (removeButton) {
      cart.splice(Number(removeButton.dataset.remove), 1);
      updateCart();
      return;
    }
    const quantityButton = event.target.closest("[data-quantity]");
    if (!quantityButton) return;
    const index = Number(quantityButton.dataset.index);
    cart[index].qty += Number(quantityButton.dataset.quantity);
    if (cart[index].qty < 1) cart.splice(index, 1);
    updateCart();
  });

  function openCart() {
    $("#cartDrawer").classList.add("open");
    $("#drawerOverlay").classList.add("open");
    $("#cartDrawer").setAttribute("aria-hidden", "false");
  }
  function closeCart() {
    $("#cartDrawer").classList.remove("open");
    $("#drawerOverlay").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true");
  }
  $("#cartToggle").addEventListener("click", openCart);
  $("#cartClose").addEventListener("click", closeCart);
  $("#drawerOverlay").addEventListener("click", closeCart);

  $("#checkoutBtn").addEventListener("click", async () => {
    if (!cart.length) {
      toast("Votre panier est encore vide");
      return;
    }
    if (!client || !navigator.onLine) {
      toast("La connexion est nécessaire pour envoyer une commande.");
      return;
    }
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      toast("Connectez-vous pour envoyer votre demande de commande.");
      setTimeout(() => window.location.assign("auth.html"), 900);
      return;
    }
    if (cart.some((item) => !item.shopId || !item.productId)) {
      toast("Les produits de démonstration ne sont pas encore commandables.");
      return;
    }
    $("#checkoutDialog").showModal();
  });

  $("#checkoutClose").addEventListener("click", () => $("#checkoutDialog").close());
  $("#checkoutDialog").addEventListener("click", (event) => {
    if (event.target === $("#checkoutDialog")) $("#checkoutDialog").close();
  });
  $("#checkoutForm").elements.delivery_method.addEventListener("change", (event) => {
    const showAddress = event.target.value === "home";
    $("#deliveryAddressField").hidden = !showAddress;
    $("#checkoutForm").elements.delivery_address.required = showAddress;
  });

  $("#checkoutForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client || !navigator.onLine) {
      toast("Connexion Internet requise pour transmettre la commande.");
      return;
    }
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    const values = new FormData(form);
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError || !authData.user) {
      button.disabled = false;
      toast("Votre session a expiré. Connectez-vous de nouveau.");
      return;
    }
    const grouped = new Map();
    cart.forEach((item) => {
      const currencyCode = item.currency === "USD" ? "USD" : "CDF";
      const groupKey = `${item.shopId}|${currencyCode}`;
      if (!grouped.has(groupKey)) grouped.set(groupKey, { shopId: item.shopId, currencyCode, items: [] });
      grouped.get(groupKey).items.push({ product_id: item.productId, quantity: item.qty });
    });
    const references = [];
    const requestKeys = [];
    try {
      for (const { shopId, currencyCode, items } of grouped.values()) {
        const requestKey = JSON.stringify([
          authData.user.id,
          shopId,
          currencyCode,
          items.slice().sort((left, right) => left.product_id.localeCompare(right.product_id)),
          String(values.get("customer_name")).trim(),
          String(values.get("customer_phone")).trim(),
          values.get("delivery_method"),
          String(values.get("delivery_address") || "").trim(),
          String(values.get("comment") || "").trim()
        ]);
        orderRequests[requestKey] ||= crypto.randomUUID();
        requestKeys.push(requestKey);
        localStorage.setItem(storageKeys.requests, JSON.stringify(orderRequests));
        const { data, error } = await client.rpc("submit_shop_order", {
          p_shop_id: shopId,
          p_customer_name: String(values.get("customer_name")).trim(),
          p_customer_phone: String(values.get("customer_phone")).trim(),
          p_delivery_method: values.get("delivery_method"),
          p_delivery_address: String(values.get("delivery_address") || "").trim(),
          p_comment: String(values.get("comment") || "").trim(),
          p_client_request_id: orderRequests[requestKey],
          p_items: items
        });
        if (error) throw error;
        const result = Array.isArray(data) ? data[0] : data;
        if (result?.order_reference) references.push(result.order_reference);
      }
      requestKeys.forEach((requestKey) => delete orderRequests[requestKey]);
      localStorage.setItem(storageKeys.requests, JSON.stringify(orderRequests));
      cart = [];
      updateCart();
      $("#checkoutDialog").close();
      closeCart();
      form.reset();
      $("#deliveryAddressField").hidden = true;
      form.elements.delivery_address.required = false;
      toast(`Demande transmise · ${references.join(", ")}`);
    } catch (error) {
      toast(error.message || "La commande n’a pas pu être transmise. Réessayez.");
    } finally {
      button.disabled = false;
    }
  });

  $("#mobileMenu").addEventListener("click", () => {
    const open = $("#mainNav").classList.toggle("open");
    $("#mobileMenu").setAttribute("aria-expanded", String(open));
  });
  $$(".main-nav a").forEach((link) => link.addEventListener("click", () => {
    $("#mainNav").classList.remove("open");
    $("#mobileMenu").setAttribute("aria-expanded", "false");
  }));

  $("#newsletterForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client || !navigator.onLine) {
      toast("Connexion requise pour enregistrer l’inscription à la newsletter.");
      return;
    }
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email")).trim();
    const { error } = await client.from("newsletter_subscribers").insert({ email });
    if (error) {
      toast(error.code === "23505" ? "Cette adresse est déjà inscrite." : error.message);
      return;
    }
    toast("Merci ! Votre inscription est enregistrée.");
    form.reset();
  });

  $("#favoritesToggle").addEventListener("click", () => {
    const count = $$(".heart.liked").length || favorites.size;
    toast(`${count} produit${count > 1 ? "s" : ""} dans vos favoris`);
  });

  function initCarousel() {
    const carousel = $("#homeCarousel");
    slides = $$(".home-slide", carousel);
    const dots = $(".carousel-dots", carousel);
    dots.innerHTML = slides.map((_, index) => `<button type="button" aria-label="Afficher la diapositive ${index + 1}" data-slide="${index}"></button>`).join("");
    const dotButtons = $$("button", dots);
    function showSlide(index) {
      slideIndex = (index + slides.length) % slides.length;
      slides.forEach((slide, position) => {
        slide.classList.toggle("active", position === slideIndex);
        slide.setAttribute("aria-hidden", String(position !== slideIndex));
      });
      dotButtons.forEach((dot, position) => {
        dot.classList.toggle("selected", position === slideIndex);
        dot.setAttribute("aria-current", position === slideIndex ? "true" : "false");
      });
    }
    const restart = () => {
      clearInterval(slideTimer);
      slideTimer = setInterval(() => showSlide(slideIndex + 1), 6500);
    };
    carousel.querySelector(".previous").addEventListener("click", () => { showSlide(slideIndex - 1); restart(); });
    carousel.querySelector(".next").addEventListener("click", () => { showSlide(slideIndex + 1); restart(); });
    dots.addEventListener("click", (event) => {
      const dot = event.target.closest("[data-slide]");
      if (dot) { showSlide(Number(dot.dataset.slide)); restart(); }
    });
    showSlide(0);
    restart();
  }

  function partnerGoTo(index) {
    const viewport = $("#partnerViewport");
    const track = $("#partnerTrack");
    const cards = $$(".partner-card", track);
    if (!cards.length) return;
    const pageCount = partnerPageCount();
    partnerIndex = (index + pageCount) % pageCount;
    const card = cards[partnerIndex];
    const left = card.getBoundingClientRect().left - viewport.getBoundingClientRect().left + viewport.scrollLeft;
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    viewport.scrollTo({
      left: Math.min(left, maxScroll),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
    updatePartnerDots();
  }

  function updatePartnerDots() {
    $$("#partnerDots button").forEach((button, index) => {
      button.classList.toggle("selected", index === partnerIndex);
      button.setAttribute("aria-current", index === partnerIndex ? "true" : "false");
    });
  }

  function restartPartnerTimer() {
    clearInterval(partnerTimer);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || $$("#partnerTrack .partner-card").length < 2) return;
    partnerTimer = setInterval(() => partnerGoTo(partnerIndex + 1), 5500);
  }

  function initPartnerCarousel() {
    const carousel = $("#avis");
    const viewport = $("#partnerViewport");
    $("#partnerPrevious").addEventListener("click", () => {
      partnerGoTo(partnerIndex - 1);
      restartPartnerTimer();
    });
    $("#partnerNext").addEventListener("click", () => {
      partnerGoTo(partnerIndex + 1);
      restartPartnerTimer();
    });
    $("#partnerDots").addEventListener("click", (event) => {
      const button = event.target.closest("[data-partner-slide]");
      if (!button) return;
      partnerGoTo(Number(button.dataset.partnerSlide));
      restartPartnerTimer();
    });
    viewport.addEventListener("scroll", () => {
      const cards = $$(".partner-card", $("#partnerTrack"));
      if (!cards.length) return;
      const left = viewport.getBoundingClientRect().left;
      let closestIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;
      cards.forEach((card, index) => {
        const distance = Math.abs(card.getBoundingClientRect().left - left);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });
      partnerIndex = Math.min(closestIndex, partnerPageCount() - 1);
      updatePartnerDots();
    }, { passive: true });
    window.addEventListener("resize", () => {
      partnerIndex = Math.min(partnerIndex, partnerPageCount() - 1);
      renderPartnerDots();
      partnerGoTo(partnerIndex);
    });
    carousel.addEventListener("mouseenter", () => clearInterval(partnerTimer));
    carousel.addEventListener("mouseleave", restartPartnerTimer);
    carousel.addEventListener("focusin", () => clearInterval(partnerTimer));
    carousel.addEventListener("focusout", (event) => {
      if (!carousel.contains(event.relatedTarget)) restartPartnerTimer();
    });
  }

  function initHeroInteraction() {
    const visual = $(".hero-visual");
    const person = $(".hero-person-stage");
    if (!visual || !person || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    visual.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const bounds = visual.getBoundingClientRect();
      const horizontal = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
      const vertical = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        person.style.setProperty("--hero-rotate-y", `${horizontal * 7}deg`);
        person.style.setProperty("--hero-rotate-x", `${vertical * -5}deg`);
        person.style.setProperty("--hero-shift-x", `${horizontal * 8}px`);
        person.style.setProperty("--hero-shift-y", `${vertical * 5}px`);
      });
    });
    visual.addEventListener("pointerleave", () => {
      cancelAnimationFrame(frame);
      person.style.setProperty("--hero-rotate-x", "0deg");
      person.style.setProperty("--hero-rotate-y", "0deg");
      person.style.setProperty("--hero-shift-x", "0px");
      person.style.setProperty("--hero-shift-y", "0px");
    });
  }

  async function loadCatalog() {
    if (!client) {
      $("#emptyState").textContent = "Le catalogue est indisponible tant que Supabase n’est pas configuré.";
      $("#emptyState").hidden = false;
      return;
    }
    if (!navigator.onLine) {
      const cached = readStorage("pleiade-public-catalog", []);
      if (Array.isArray(cached)) {
        renderCategories([], cached);
        renderCatalog(cached);
        $("#emptyState").textContent = cached.length
          ? "Aucun produit ne correspond à votre recherche."
          : "Aucun produit publié pour le moment.";
      } else {
        $("#emptyState").textContent = "Aucun catalogue hors connexion n’a encore été enregistré sur cet appareil.";
        $("#emptyState").hidden = false;
      }
      return;
    }
    const [productResult, categoryResult] = await Promise.all([
      client.from("products")
        .select("id, shop_id, category_id, name, description, price, currency, photos, video_url, stock, available, is_new, discount_percent, shops(name,status), categories(name)")
        .eq("available", true)
        .order("published_at", { ascending: false }),
      client.from("categories").select("name").eq("active", true).order("name")
    ]);
    if (productResult.error || categoryResult.error) {
      const error = productResult.error || categoryResult.error;
      console.error("Could not load marketplace catalogue:", error.message);
      $("#emptyState").textContent = "Le catalogue est en cours de configuration. Revenez bientôt.";
      $("#emptyState").hidden = false;
      return;
    }
    const activeProducts = (productResult.data || []).filter((product) => product.shops?.status === "active");
    renderCategories(categoryResult.data || [], activeProducts);
    localStorage.setItem("pleiade-public-catalog", JSON.stringify(activeProducts));
    renderCatalog(activeProducts);
    $("#emptyState").textContent = activeProducts.length
      ? "Aucun produit ne correspond à votre recherche."
      : "Aucun produit publié pour le moment.";
  }

  async function loadPartners() {
    if (!client) {
      renderPartners([], "Les boutiques partenaires seront affichées lorsque Supabase sera configuré.");
      return;
    }
    if (!navigator.onLine) {
      const cached = readStorage(storageKeys.partners, null);
      renderPartners(
        Array.isArray(cached) ? cached : [],
        "Aucune boutique partenaire active n’est disponible hors connexion.",
        Array.isArray(cached) && cached.length ? "Affichage des boutiques enregistrées hors connexion." : ""
      );
      return;
    }
    try {
      const { data, error } = await client.rpc("list_public_partner_shops");
      if (error) throw error;
      const partners = Array.isArray(data) ? data : [];
      localStorage.setItem(storageKeys.partners, JSON.stringify(partners));
      renderPartners(partners);
    } catch (error) {
      console.error("Could not load active marketplace partners:", error);
      const cached = readStorage(storageKeys.partners, null);
      const hasCache = Array.isArray(cached);
      renderPartners(
        hasCache ? cached : [],
        hasCache ? "Aucune boutique partenaire active n’est enregistrée." : "Impossible de charger les boutiques partenaires. Vérifiez la connexion et la migration Supabase.",
        hasCache && cached.length ? "Impossible de joindre Supabase ; les dernières boutiques enregistrées sont affichées." : ""
      );
    }
  }

  async function updateAccountLink() {
    if (!client) return;
    const { data } = await client.auth.getSession();
    if (!data.session) return;
    const link = $(".header-actions .account");
    if (!link) return;
    const { data: account } = await client.from("profiles").select("role").eq("id", data.session.user.id).maybeSingle();
    if (account?.role && account.role !== "customer") link.href = "dashboard.html";
  }

  window.addEventListener("online", loadCatalog);
  window.addEventListener("online", loadPartners);
  $("#productGrid").replaceChildren();
  initCarousel();
  initPartnerCarousel();
  initHeroInteraction();
  initInstallPrompt();
  updateCart();
  filterProducts();
  updateAccountLink();
  loadCatalog();
  loadPartners();
})();
