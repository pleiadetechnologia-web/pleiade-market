(() => {
  const { url, publishableKey } = window.PLEIADE_SUPABASE || {};
  const content = document.querySelector("#dashboardContent");
  const notice = document.querySelector("#dashboardNotice");
  const nav = document.querySelector("#dashboardNav");
  const databaseName = "pleiade-offline-ledger";
  const contextKey = "pleiade-dashboard-context";
  const icons = {
    overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"></rect><rect x="13" y="3" width="8" height="5" rx="1"></rect><rect x="13" y="10" width="8" height="11" rx="1"></rect><rect x="3" y="13" width="8" height="8" rx="1"></rect></svg>',
    products: '<svg viewBox="0 0 24 24"><path d="m3 7 9-4 9 4-9 4-9-4Z"></path><path d="M3 7v10l9 4 9-4V7M12 11v10"></path></svg>',
    categories: '<svg viewBox="0 0 24 24"><path d="M4 5h16M4 12h16M4 19h16"></path><circle cx="7" cy="5" r="2"></circle><circle cx="16" cy="12" r="2"></circle><circle cx="10" cy="19" r="2"></circle></svg>',
    ledger: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h4"></path></svg>',
    orders: '<svg viewBox="0 0 24 24"><path d="M5 4h14v17H5zM8 8h8M8 12h8M8 16h5"></path><path d="M9 4V2h6v2"></path></svg>',
    shops: '<svg viewBox="0 0 24 24"><path d="M3 10h18l-2-6H5l-2 6ZM5 10v10h14V10M9 20v-6h6v6"></path></svg>',
    accounts: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M18 15a6 6 0 0 1 4 6"></path></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path></svg>',
    newsletter: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path></svg>',
    audit: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5M12 8h.01"></path></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>',
    delete: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"></path></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"></path></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z"></path></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="m21 15-5-5L5 21"></path></svg>',
    print: '<svg viewBox="0 0 24 24"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"></path></svg>'
  };
  const currency = {
    format: (amount, code = "CDF") => {
      const currencyCode = code === "USD" ? "USD" : "CDF";
      const maximumFractionDigits = currencyCode === "USD" ? 2 : 0;
      const value = Number(amount);
      const formattedAmount = new Intl.NumberFormat("fr-CD", { maximumFractionDigits }).format(Number.isFinite(value) ? value : 0);
      return `${formattedAmount} ${currencyCode}`;
    }
  };
  const fmtDate = (date) => date ? new Date(date).toLocaleDateString("fr-FR") : "—";
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  async function edgeFunctionErrorMessage(error) {
    const response = error?.context;
    if (response instanceof Response) {
      if (response.status === 404) {
        return "La fonction de création de boutique n’est pas déployée sur ce projet Supabase. Déployez admin-create-merchant puis réessayez.";
      }
      try {
        const body = await response.clone().json();
        if (typeof body?.error === "string") return body.error;
        if (typeof body?.message === "string") return body.message;
      } catch (parseError) {
        console.warn("Could not read the Edge Function error response:", parseError);
      }
      return `La fonction de création de boutique a répondu avec l’erreur HTTP ${response.status}.`;
    }
    if (error?.name === "FunctionsFetchError") {
      return "Impossible de joindre admin-create-merchant. Vérifiez que la fonction est déployée sur le projet Supabase configuré et que la connexion Internet fonctionne.";
    }
    return error?.message || "La création du compte boutique a échoué.";
  }
  const setNotice = (text, isError = false) => {
    notice.textContent = text || "";
    notice.style.color = isError ? "#ad3e38" : "#18734f";
  };
  const iconButton = (action, id, icon, label, extra = "") =>
    `<button class="icon-action" type="button" data-action="${escapeHtml(action)}" data-id="${escapeHtml(id || "")}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" ${extra}>${icons[icon]}</button>`;
  const moneyTotal = (rows, amountField = "total") => {
    const totals = rows.reduce((result, row) => {
      const code = row.currency === "USD" ? "USD" : "CDF";
      result[code] = (result[code] || 0) + Number(row[amountField] || 0);
      return result;
    }, {});
    return ["CDF", "USD"].map((code) => currency.format(totals[code] || 0, code)).join(" · ");
  };

  if (!window.supabase || !url || !publishableKey) {
    setNotice("Le service Supabase n’est pas configuré.", true);
    return;
  }
  const client = window.supabase.createClient(url, publishableKey);
  let user;
  let profile;
  let shop;
  let currentSection = "overview";
  let ledgerView = "overview";
  let ledgerFromDate = "";
  let ledgerToDate = "";
  let ledgerPeriod = "";
  let products = [];
  let categories = [];
  let orders = [];
  let ledger = [];
  let profiles = [];
  let shops = [];
  let subscribers = [];
  let auditEvents = [];
  let database;

  function openLocalDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore("entries", { keyPath: "client_entry_id" });
        store.createIndex("shop_id", "shop_id", { unique: false });
        store.createIndex("owner_id", "owner_id", { unique: false });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function adminProductsSection() {
    const rows = products.map((product) => `<tr><td><div class="product-cell">${product.photos?.[0] ? `<img class="product-thumb" src="${escapeHtml(safeMediaUrl(product.photos[0]))}" alt="">` : `<span class="product-thumb product-thumb-empty">${icons.image}</span>`}<span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.shops?.name || "Boutique")}</small></span></div></td>
      <td>${escapeHtml(product.categories?.name || "—")}</td><td>${currency.format(product.price, product.currency)}</td><td>${product.stock}</td><td>${statusPill(product.available ? "active" : "suspended")}</td>
      <td><div class="row-actions">${iconButton("product-details", product.id, "info", "Voir les informations")}${iconButton("edit-admin-product", product.id, "edit", "Modifier le produit")}${iconButton("toggle-product", product.id, "eye", product.available ? "Masquer le produit" : "Publier le produit", `data-available="${product.available}"`)}${iconButton("delete-admin-product", product.id, "delete", "Supprimer le produit", 'data-tone="danger"')}</div></td></tr>`).join("");
    return `${heading("Catalogue des boutiques", "Ajoutez, modifiez et modérez les produits de tous les partenaires.", '<button class="portal-button" data-action="new-admin-product">Ajouter un produit</button>')}
      <section class="panel"><div class="panel-heading"><div><h2>${products.length} produit(s)</h2><p>Les identifiants techniques restent masqués. Les photos et vidéos s’ouvrent avec le bouton d’information.</p></div></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Produit / boutique</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucun produit pour le moment. Utilisez « Ajouter un produit » pour saisir le premier catalogue partenaire.</div>'}</section>`;
  }

  function adminCategoriesSection() {
    const rows = categories.map((category) => `<tr><td>${escapeHtml(category.name)}</td><td>${category.shop_id ? "Boutique partenaire" : "Pléiade Market"}</td>
      <td>${statusPill(category.active ? "active" : "suspended")}</td><td><div class="row-actions">${iconButton("category-details", category.id, "info", "Voir les informations")}${iconButton("edit-category", category.id, "edit", "Modifier la catégorie")}${iconButton("delete-category", category.id, "delete", "Supprimer la catégorie", 'data-tone="danger"')}</div></td></tr>`).join("");
    return `${heading("Catégories", "Gérez les catégories communes et celles créées par les boutiques partenaires.")}
      <section class="panel"><div class="panel-heading"><h2>Nouvelle catégorie commune</h2></div>
      <form class="inline-form" id="globalCategoryForm"><label>Nom<input name="name" maxlength="80" required></label><label>Description<input name="description" maxlength="200"></label><button class="portal-button" type="submit">Ajouter</button></form></section>
      <section class="panel"><div class="panel-heading"><h2>${categories.length} catégorie(s)</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Nom</th><th>Origine</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune catégorie n’a encore été créée.</div>'}</section>`;
  }

  function shopSettingsForm(targetShop = shop) {
    showModal("Paramètres de la boutique", `<form class="form-grid" id="shopSettingsForm" data-id="${escapeHtml(targetShop.id)}">
      <label>Nom de boutique<input name="name" maxlength="120" value="${escapeHtml(targetShop.name)}" required></label>
      <label>Nom du propriétaire<input name="owner_name" maxlength="120" value="${escapeHtml(targetShop.owner_name)}" required></label>
      <label>Téléphone<input name="phone" type="tel" maxlength="30" value="${escapeHtml(targetShop.phone)}" required></label>
      <label>E-mail de contact<input name="email" type="email" maxlength="254" value="${escapeHtml(targetShop.email || "")}"></label>
      <label>Zone desservie<input name="address" maxlength="200" value="${escapeHtml(targetShop.address)}"></label>
      <label>Logo de la boutique<input name="logo_file" type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label>
      <label>Description de la boutique<textarea name="description" maxlength="1000">${escapeHtml(targetShop.description)}</textarea></label>
      <p class="media-note span-2">L’e-mail de contact ne modifie pas l’adresse de connexion du compte.</p>
      ${targetShop.logo_url ? `<div class="span-2 product-media-preview"><img src="${escapeHtml(safeMediaUrl(targetShop.logo_url))}" alt="Logo actuel de la boutique"></div>` : ""}
      <div class="form-actions"><button class="portal-button" type="submit">Enregistrer</button></div></form>`);
  }

  function profileSettingsForm() {
    showModal("Mon profil", `<form class="form-grid" id="profileSettingsForm">
      <label>Nom complet<input name="full_name" maxlength="120" value="${escapeHtml(profile.full_name || "")}" required></label>
      <label>Téléphone<input name="phone" type="tel" maxlength="30" value="${escapeHtml(profile.phone || "")}"></label>
      <label class="span-2">E-mail de connexion<input value="${escapeHtml(user.email || profile.email || "")}" disabled></label>
      <label class="span-2">Photo de profil<input name="avatar_file" type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label>
      ${profile.avatar_url ? `<div class="span-2 product-media-preview"><img src="${escapeHtml(safeMediaUrl(profile.avatar_url))}" alt="Photo de profil actuelle"></div><label class="span-2 checkbox-label"><input name="remove_avatar" type="checkbox"> Retirer ma photo actuelle</label>` : ""}
      <label>Nouveau mot de passe<input name="new_password" type="password" minlength="8" autocomplete="new-password"></label>
      <label>Confirmer le mot de passe<input name="confirm_password" type="password" minlength="8" autocomplete="new-password"></label>
      <div class="form-actions"><button class="portal-button" type="submit">Enregistrer mon profil</button></div></form>`);
  }

  function localRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function localEntries() {
    const tx = database.transaction("entries", "readonly");
    const all = await localRequest(tx.objectStore("entries").getAll());
    return all.filter((entry) => entry.shop_id === shop.id && entry.owner_id === user.id);
  }

  async function saveLocalEntry(entry) {
    const tx = database.transaction("entries", "readwrite");
    await localRequest(tx.objectStore("entries").put(entry));
  }

  async function removeLocalEntry(id) {
    const tx = database.transaction("entries", "readwrite");
    await localRequest(tx.objectStore("entries").delete(id));
  }

  async function syncLedger() {
    if (!navigator.onLine || !shop || !database) return;
    const pending = (await localEntries()).filter((entry) => entry.pending_action);
    for (const entry of pending) {
      if (entry.pending_action === "delete") {
        const { error } = await client.from("ledger_entries")
          .delete()
          .eq("shop_id", shop.id)
          .eq("client_entry_id", entry.client_entry_id);
        if (error) throw error;
        await removeLocalEntry(entry.client_entry_id);
        continue;
      }
      const { pending_action, sync_status, owner_id, amount, ...row } = entry;
      const { error } = await client.from("ledger_entries")
        .upsert(row, { onConflict: "shop_id,client_entry_id" });
      if (error) throw error;
      await saveLocalEntry({ ...entry, pending_action: "", sync_status: "synced" });
    }
  }

  async function loadLedger() {
    if (navigator.onLine) {
      const { data, error } = await client.from("ledger_entries")
        .select("*").eq("shop_id", shop.id).order("occurred_on", { ascending: false });
      if (error) throw error;
      for (const row of data) {
        const existing = (await localEntries()).find((entry) => entry.client_entry_id === row.client_entry_id);
        if (!existing || !existing.pending_action) {
          await saveLocalEntry({ ...row, owner_id: user.id, sync_status: "synced", pending_action: "" });
        }
      }
    }
    ledger = (await localEntries()).filter((entry) => entry.pending_action !== "delete");
  }

  function sectionLink(key, label) {
    return `<button type="button" class="nav-button${currentSection === key ? " selected" : ""}" data-section="${key}">${icons[key]}<span>${label}</span></button>`;
  }

  function setNavigation() {
    const items = profile.role === "admin"
      ? [["overview", "Vue générale"], ["shops", "Boutiques"], ["products", "Produits"], ["categories", "Catégories"], ["accounts", "Comptes"], ["orders", "Commandes"], ["newsletter", "Newsletter"], ["audit", "Journal d’activité"]]
      : navigator.onLine
        ? [["overview", "Vue générale"], ["products", "Produits & catégories"], ["orders", "Commandes"], ["ledger", "Achats & ventes"]]
        : [["ledger", "Achats & ventes"]];
    nav.innerHTML = items.map(([key, label]) => sectionLink(key, label)).join("");
  }

  function heading(title, description, button = "") {
    return `<div class="page-heading"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p></div>${button}</div>`;
  }

  function stat(label, value) {
    return `<article class="stat-card"><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></article>`;
  }

  function overviewMetric(label, value, icon, detail, tone) {
    return `<article class="overview-metric tone-${tone}">
      <span class="overview-metric-icon">${icons[icon]}</span>
      <div class="overview-metric-copy"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>
      <small>${escapeHtml(detail)}</small>
    </article>`;
  }

  function statusPill(status) {
    const warning = ["pending", "preparing"].includes(status);
    const danger = ["suspended", "cancelled"].includes(status);
    const labels = {
      active: "Active", pending: "En attente", suspended: "Suspendue",
      confirmed: "Confirmée", preparing: "En préparation", ready: "Prête",
      completed: "Terminée", cancelled: "Annulée"
    };
    return `<span class="status-pill${warning ? " warning" : ""}${danger ? " danger" : ""}">${escapeHtml(labels[status] || status)}</span>`;
  }

  function subscriptionText(targetShop) {
    const activeUntil = new Date(targetShop.subscription_until || targetShop.trial_ends_at);
    const active = activeUntil > new Date();
    return `${active ? "Valable jusqu’au" : "Expiré le"} ${fmtDate(activeUntil)}`;
  }

  async function fetchMerchantData() {
    const { data: privateData, error: shopError } = await client.from("shop_private")
      .select("*, shops(*)").eq("owner_id", user.id).maybeSingle();
    if (shopError) throw shopError;
    if (!privateData) throw new Error("Votre espace boutique n’est pas encore activé. Contactez Pléiade Tech.");
    shop = { ...privateData, ...privateData.shops, id: privateData.shop_id };
    localStorage.setItem(contextKey, JSON.stringify({ user_id: user.id, role: profile.role, shop }));

    const [productResult, categoryResult, orderResult] = await Promise.all([
      client.from("products").select("*, categories(name)").eq("shop_id", shop.id).order("created_at", { ascending: false }),
      client.from("categories").select("*").order("name"),
      client.from("orders").select("*, order_items(*)").eq("shop_id", shop.id).order("created_at", { ascending: false })
    ]);
    for (const result of [productResult, categoryResult, orderResult]) if (result.error) throw result.error;
    products = productResult.data || [];
    categories = (categoryResult.data || []).filter((category) => !category.shop_id || category.shop_id === shop.id);
    orders = orderResult.data || [];
    await syncLedger();
    await loadLedger();
  }

  async function fetchAdminData() {
    const results = await Promise.all([
      client.from("shop_private").select("*, shops(*)").order("created_at", { ascending: false }),
      client.from("profiles").select("id, email, full_name, phone, avatar_url, role, active, created_at").order("created_at", { ascending: false }),
      client.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }),
      client.from("newsletter_subscribers").select("*").order("created_at", { ascending: false }),
      client.from("audit_events").select("*").order("created_at", { ascending: false }).limit(200),
      client.from("categories").select("*").order("name"),
      client.from("products").select("*, shops(id,name), categories(id,name)").order("created_at", { ascending: false })
    ]);
    for (const result of results) if (result.error) throw result.error;
    [shops, profiles, orders, subscribers, auditEvents, categories, products] = results.map((result) => result.data || []);
    shops = shops.map((item) => ({ ...item, ...item.shops, id: item.shop_id }));
  }

  function merchantOverview() {
    const totalOrders = orders.length;
    const confirmedOrders = orders.filter((order) => order.status === "completed");
    const expiry = new Date(shop.subscription_until || shop.trial_ends_at);
    const daysLeft = Math.max(0, Math.ceil((expiry - Date.now()) / 86400000));
    const pendingOrders = orders.filter((order) => order.status === "pending").length;
    const dateLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
    return `<div class="overview-page merchant-overview">
      <header class="overview-heading"><div><span class="overview-eyebrow">ESPACE BOUTIQUE</span><h1>Bonjour, ${escapeHtml(shop.name)}</h1><p>Retrouvez ici les indicateurs importants de votre activité.</p></div>
        <div class="overview-date">${escapeHtml(dateLabel)}</div></header>
      <section class="overview-hero merchant-hero"><div class="overview-hero-content"><span class="overview-eyebrow">VOTRE BOUTIQUE</span>
        <h2>Une journée productive commence ici.</h2><p>Suivez les commandes, mettez votre catalogue à jour et gardez un œil sur votre abonnement.</p>
        <div class="overview-hero-actions"><button class="portal-button" data-action="new-product">${icons.plus} Ajouter un produit</button><button class="overview-quiet-button" data-section="orders">Voir les commandes</button></div></div>
        <div class="overview-hero-badge">${shop.logo_url ? `<img src="${escapeHtml(safeMediaUrl(shop.logo_url))}" alt="">` : `<span>${icons.shops}</span>`}<div><strong>${escapeHtml(shop.name)}</strong><small>${statusPill(shop.status)}</small></div></div>
      </section>
      <div class="overview-metrics">
        ${overviewMetric("Produits au catalogue", products.length, "products", "Articles enregistrés", "blue")}
        ${overviewMetric("Demandes reçues", totalOrders, "orders", `${pendingOrders} en attente`, "amber")}
        ${overviewMetric("Ventes terminées", moneyTotal(confirmedOrders), "check", "Commandes clôturées", "green")}
        ${overviewMetric("Abonnement", daysLeft ? `${daysLeft} jours` : "Expiré", "audit", fmtDate(expiry), daysLeft ? "violet" : "red")}
      </div>
      <div class="overview-grid merchant-overview-grid">
        <section class="overview-card"><div class="overview-card-heading"><div><span class="overview-eyebrow">ACCÈS RAPIDE</span><h2>Que souhaitez-vous faire ?</h2></div></div>
          <div class="overview-shortcuts"><button data-action="new-product">${icons.plus}<span><strong>Ajouter un produit</strong><small>Enrichir votre catalogue</small></span>${icons.eye}</button>
            <button data-section="orders">${icons.orders}<span><strong>Suivre les commandes</strong><small>${pendingOrders} demande(s) à traiter</small></span>${icons.eye}</button>
            <button data-section="ledger">${icons.ledger}<span><strong>Gérer les dépenses</strong><small>Consulter votre registre</small></span>${icons.eye}</button></div>
        </section>
        <section class="overview-card subscription-card"><div class="overview-card-heading"><div><span class="overview-eyebrow">ABONNEMENT</span><h2>État de votre accès</h2></div>${statusPill(daysLeft ? "active" : "suspended")}</div>
          <div class="subscription-days"><strong>${daysLeft}</strong><span>jour${daysLeft === 1 ? "" : "s"} restant${daysLeft === 1 ? "" : "s"}</span></div>
          <p>${escapeHtml(subscriptionText(shop))}. Le renouvellement mensuel est de 10 000 CDF auprès de Pléiade Tech au +243 995 391 926.</p>
          <button class="overview-quiet-button" data-action="edit-shop">Modifier les informations de la boutique</button>
        </section>
      </div>
      <section class="overview-card shop-overview-footer"><div class="overview-card-heading"><div><span class="overview-eyebrow">PROFIL PARTENAIRE</span><h2>Informations de la boutique</h2></div>
        <button class="icon-action" type="button" data-action="edit-shop" aria-label="Modifier les informations" title="Modifier les informations">${icons.edit}</button></div>
        <div class="shop-overview-details">${profile.avatar_url ? `<img class="profile-avatar-preview" src="${escapeHtml(safeMediaUrl(profile.avatar_url))}" alt="">` : ""}
          <div><strong>${escapeHtml(shop.owner_name)}</strong><span>${escapeHtml(shop.phone)}</span></div>
          <div><strong>Zone desservie</strong><span>${escapeHtml(shop.address || "Non renseignée")}</span></div>
          <div><strong>Connexion</strong><span class="connection-state"><i></i>${navigator.onLine ? "En ligne" : "Hors connexion"}</span></div>
        </div>
      </section>
    </div>`;
  }

  function productSection() {
    const rows = products.map((product) => `<tr><td><div class="product-cell">${product.photos?.[0] ? `<img class="product-thumb" src="${escapeHtml(safeMediaUrl(product.photos[0]))}" alt="">` : `<span class="product-thumb product-thumb-empty">${icons.image}</span>`}<span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.description || "Aucune description")}</small></span></div></td>
      <td>${escapeHtml(product.categories?.name || categories.find((category) => category.id === product.category_id)?.name || "—")}</td>
      <td>${currency.format(product.price, product.currency)}</td><td>${product.stock}</td><td>${statusPill(product.available ? "active" : "suspended")}</td>
      <td class="row-actions">${iconButton("product-details", product.id, "info", "Voir les informations")}${iconButton("edit-product", product.id, "edit", "Modifier le produit")}${iconButton("toggle-product", product.id, "eye", product.available ? "Masquer le produit" : "Publier le produit", `data-available="${product.available}"`)}${iconButton("delete-product", product.id, "delete", "Supprimer le produit", 'data-tone="danger"')}</td></tr>`).join("");
    const categoryRows = categories.map((category) => {
      const canManage = profile.role === "admin" || category.shop_id === shop.id;
      return `<tr><td>${escapeHtml(category.name)}</td><td>${statusPill(category.active ? "active" : "suspended")}</td>
      <td class="row-actions">${iconButton("category-details", category.id, "info", "Voir les informations")}${canManage ? `${iconButton("edit-category", category.id, "edit", "Modifier la catégorie")}${iconButton("delete-category", category.id, "delete", "Supprimer la catégorie", 'data-tone="danger"')}` : '<span class="sync-indicator">Catégorie commune</span>'}</td></tr>`;
    }).join("");
    return `${heading("Produits et catégories", "Gérez votre catalogue. Les doublons de nom sont bloqués dans votre boutique.",
      '<button class="portal-button" data-action="new-product">Ajouter un produit</button>')}
      <section class="panel"><div class="panel-heading"><h2>Votre catalogue (${products.length})</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Produit</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucun produit pour le moment. Ajoutez votre premier produit pour commencer.</div>'}</section>
      <section class="panel"><div class="panel-heading"><div><h2>Catégories de la boutique</h2><p>Les catégories créées ici sont propres à votre espace.</p></div></div>
      <form class="inline-form" id="categoryForm"><label>Nom de catégorie<input name="name" maxlength="80" required></label><label>Description<input name="description" maxlength="200"></label><button class="portal-button" type="submit">Ajouter</button></form>
      ${categoryRows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Catégorie</th><th>État</th><th>Action</th></tr></thead><tbody>${categoryRows}</tbody></table></div>` : ""}</section>`;
  }

  function orderSection() {
    const next = { pending: ["confirmed", "cancelled"], confirmed: ["preparing", "cancelled"], preparing: ["ready", "cancelled"], ready: ["completed", "cancelled"] };
    const rows = orders.map((order) => `<tr><td><strong>${escapeHtml(order.reference)}</strong><br>${fmtDate(order.created_at)}</td>
      <td>${escapeHtml(order.customer_name)}<br>${escapeHtml(order.customer_phone)}</td>
      <td>${order.delivery_method === "home" ? `Livraison · ${escapeHtml(order.delivery_address)}` : "Retrait en boutique"}</td>
      <td>${currency.format(order.total, order.currency)}</td><td>${statusPill(order.status)}</td><td><div class="row-actions">${iconButton("order-details", order.id, "info", "Voir la commande")}${iconButton("print-order", order.id, "print", "Imprimer la commande")}${(next[order.status] || []).map((status) =>
        `<button class="mini-button" data-action="order-status" data-id="${order.id}" data-status="${status}">${status === "cancelled" ? "Refuser" : status === "confirmed" ? "Confirmer" : status === "preparing" ? "Préparer" : status === "ready" ? "Marquer prête" : "Terminer"}</button>`).join("")}</div></td></tr>`).join("");
    return `${heading("Commandes", "Seules les commandes terminées comptent comme ventes confirmées.")}
      <section class="panel"><div class="panel-heading"><h2>${orders.length} demande(s)</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Référence</th><th>Client</th><th>Livraison</th><th>Total indicatif</th><th>Statut</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune commande reçue.</div>'}</section>`;
  }

  function filteredLedger(entries = ledger) {
    return entries
      .filter((entry) => (!ledgerFromDate || entry.occurred_on >= ledgerFromDate) && (!ledgerToDate || entry.occurred_on <= ledgerToDate))
      .sort((left, right) => String(right.occurred_on).localeCompare(String(left.occurred_on)));
  }

  function filteredSalesOrders() {
    return orders.filter((order) => {
      if (order.status !== "completed") return false;
      const date = String(order.updated_at || order.created_at || "").slice(0, 10);
      return (!ledgerFromDate || date >= ledgerFromDate) && (!ledgerToDate || date <= ledgerToDate);
    }).sort((left, right) => String(right.updated_at || right.created_at).localeCompare(String(left.updated_at || left.created_at)));
  }

  function ledgerTable(entries, emptyMessage) {
    if (!entries.length) return `<div class="empty-panel">${escapeHtml(emptyMessage)}</div>`;
    const kindLabels = { purchase: "Achat", expense: "Dépense", income: "Entrée", depreciation: "Amortissement", discount: "Réduction" };
    const rows = entries.map((entry) => {
      const productName = products.find((product) => product.id === entry.product_id)?.name;
      const amount = Number(entry.amount ?? Number(entry.quantity) * Number(entry.unit_price));
      const actions = entry.kind === "income"
        ? iconButton("ledger-details", entry.client_entry_id, "info", "Voir les informations")
        : `${iconButton("ledger-details", entry.client_entry_id, "info", "Voir les informations")}${iconButton("edit-ledger", entry.client_entry_id, "edit", "Modifier l’écriture")}${iconButton("delete-ledger", entry.client_entry_id, "delete", "Supprimer l’écriture", 'data-tone="danger"')}`;
      return `<tr data-date="${escapeHtml(entry.occurred_on)}"><td>${fmtDate(entry.occurred_on)}</td>
        <td><strong>${escapeHtml(entry.label)}</strong><br><span class="sync-indicator">${escapeHtml(productName || entry.notes || "—")}</span></td>
        <td>${kindLabels[entry.kind] || escapeHtml(entry.kind)}</td><td>${Number(entry.quantity)}</td>
        <td>${currency.format(entry.unit_price, entry.currency)}</td><td><strong>${currency.format(amount, entry.currency)}</strong></td>
        <td>${entry.sync_status === "synced" ? "Synchronisé" : "À synchroniser"}</td>
        <td class="row-actions">${actions}</td></tr>`;
    }).join("");
    return `<div class="data-table-wrap"><table class="data-table ledger-table" id="ledgerTable"><thead><tr><th>Date</th><th>Libellé / produit</th><th>Type</th><th>Quantité</th><th>Prix unitaire</th><th>Montant total</th><th>Synchronisation</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function ledgerSection() {
    const movements = filteredLedger();
    const purchases = movements.filter((entry) => entry.kind === "purchase");
    const expenses = movements.filter((entry) => entry.kind === "expense");
    const otherMovements = movements.filter((entry) => ["depreciation", "discount"].includes(entry.kind));
    const sales = filteredSalesOrders();
    const quantity = (rows, getValue = (row) => row.quantity) =>
      new Intl.NumberFormat("fr-CD", { maximumFractionDigits: 3 }).format(rows.reduce((total, row) => total + Number(getValue(row) || 0), 0));
    const tabs = [
      ["overview", "Vue d’ensemble"],
      ["purchases", "Achats"],
      ["sales", "Ventes"],
      ["expenses", "Dépenses"],
      ["other", "Autres mouvements"]
    ].map(([view, label]) => `<button type="button" class="ledger-tab${ledgerView === view ? " selected" : ""}" role="tab" aria-selected="${ledgerView === view}" data-action="ledger-view" data-view="${view}">${label}</button>`).join("");
    const offline = !navigator.onLine ? '<p class="offline-banner">Hors connexion : les écritures restent sur cet appareil et seront synchronisées automatiquement au retour du réseau.</p>' : "";
    const filters = `<div class="ledger-filters"><label>Période<select class="filter-input" id="ledgerPeriod"><option value="" ${ledgerPeriod === "" ? "selected" : ""}>Personnalisée</option><option value="week" ${ledgerPeriod === "week" ? "selected" : ""}>Cette semaine</option><option value="month" ${ledgerPeriod === "month" ? "selected" : ""}>Ce mois</option><option value="year" ${ledgerPeriod === "year" ? "selected" : ""}>Cette année</option></select></label><label>Depuis<input class="filter-input" id="ledgerFrom" type="date" value="${escapeHtml(ledgerFromDate)}"></label><label>Jusqu’au<input class="filter-input" id="ledgerTo" type="date" value="${escapeHtml(ledgerToDate)}"></label><button class="mini-button" data-action="filter-ledger">Filtrer</button><button class="mini-button" data-action="export-ledger">Télécharger CSV</button><button class="mini-button" data-action="print-ledger">Imprimer / PDF</button></div>`;
    let title = "Vue d’ensemble des mouvements";
    let description = "Suivez séparément vos achats, ventes et dépenses. Les montants en CDF et USD ne sont jamais additionnés entre eux.";
    let actions = `<button class="portal-button" data-action="new-ledger" data-kind="purchase">Nouvel achat</button><button class="portal-button secondary" data-action="new-ledger" data-kind="expense">Nouvelle dépense</button>`;
    let summary;
    let table;

    if (ledgerView === "purchases") {
      title = "Achats";
      description = "Consultez les quantités, prix unitaires et totaux de vos achats.";
      actions = '<button class="portal-button" data-action="new-ledger" data-kind="purchase">Enregistrer un achat</button>';
      summary = `<div class="dashboard-stats">${stat("Montant total acheté", moneyTotal(purchases, "amount"))}${stat("Quantité achetée", quantity(purchases))}${stat("Nombre d’achats", purchases.length)}</div>`;
      table = ledgerTable(purchases, "Aucun achat pour cette période.");
    } else if (ledgerView === "sales") {
      title = "Ventes confirmées";
      description = "Seules les commandes terminées sont comptabilisées comme ventes.";
      actions = '<button class="portal-button secondary" data-section="orders">Voir les commandes</button>';
      const soldQuantity = (order) => (order.order_items || []).reduce((total, item) => total + Number(item.quantity || 0), 0);
      summary = `<div class="dashboard-stats">${stat("Montant total vendu", moneyTotal(sales, "total"))}${stat("Quantité vendue", quantity(sales, soldQuantity))}${stat("Commandes terminées", sales.length)}</div>`;
      const rows = sales.map((order) => {
        const orderDate = String(order.updated_at || order.created_at || "").slice(0, 10);
        const itemCount = soldQuantity(order);
        return `<tr data-date="${escapeHtml(orderDate)}"><td>${fmtDate(orderDate)}</td><td><strong>${escapeHtml(order.reference)}</strong></td><td>${escapeHtml(order.customer_name)}</td><td>${itemCount}</td><td><strong>${currency.format(order.total, order.currency)}</strong></td><td class="row-actions">${iconButton("order-details", order.id, "info", "Voir la vente")}${iconButton("print-order", order.id, "print", "Imprimer le reçu")}</td></tr>`;
      }).join("");
      table = rows ? `<div class="data-table-wrap"><table class="data-table ledger-table" id="ledgerTable"><thead><tr><th>Date</th><th>Référence</th><th>Client</th><th>Quantité totale</th><th>Total (devise de la vente)</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune commande terminée pour cette période.</div>';
    } else if (ledgerView === "expenses") {
      title = "Dépenses";
      description = "Suivez vos frais de fonctionnement et leurs totaux par devise.";
      actions = '<button class="portal-button" data-action="new-ledger" data-kind="expense">Enregistrer une dépense</button>';
      summary = `<div class="dashboard-stats">${stat("Montant total dépensé", moneyTotal(expenses, "amount"))}${stat("Nombre de dépenses", expenses.length)}</div>`;
      table = ledgerTable(expenses, "Aucune dépense pour cette période.");
    } else if (ledgerView === "other") {
      title = "Amortissements et réductions";
      description = "Consultez les autres mouvements comptables de la boutique.";
      actions = '<button class="portal-button" data-action="new-ledger" data-kind="depreciation">Nouvel amortissement ou réduction</button>';
      summary = `<div class="dashboard-stats">${stat("Montant total", moneyTotal(otherMovements, "amount"))}${stat("Nombre de mouvements", otherMovements.length)}</div>`;
      table = ledgerTable(otherMovements, "Aucun autre mouvement pour cette période.");
    } else {
      const recent = movements.slice(0, 8);
      const soldQuantity = (order) => (order.order_items || []).reduce((total, item) => total + Number(item.quantity || 0), 0);
      summary = `<div class="dashboard-stats">${stat("Total des achats", moneyTotal(purchases, "amount"))}${stat("Total des ventes", moneyTotal(sales, "total"))}${stat("Total des dépenses", moneyTotal(expenses, "amount"))}${stat("Quantités vendues", quantity(sales, soldQuantity))}</div>`;
      table = `<section class="panel"><div class="panel-heading"><div><h2>Mouvements récents</h2><p>Les ventes correspondent aux commandes terminées.</p></div></div>${ledgerTable(recent, "Aucun mouvement enregistré pour cette période.")}</section>`;
    }

    return `${heading(title, description, actions)}${offline}<div class="ledger-tabs" role="tablist" aria-label="Rubriques des achats et ventes">${tabs}</div>${filters}${summary}<span class="sync-indicator ledger-sync" id="syncStatus">${navigator.onLine ? "Synchronisé en ligne" : "Hors connexion · synchronisation en attente"}</span>${ledgerView === "overview" ? table : `<section class="panel"><div class="panel-heading"><div><h2>${ledgerView === "sales" ? `${sales.length} vente(s)` : ledgerView === "purchases" ? `${purchases.length} achat(s)` : ledgerView === "expenses" ? `${expenses.length} dépense(s)` : `${otherMovements.length} mouvement(s)`}</h2></div></div>${table}</section>`}`;
  }

  function adminOverview() {
    const completedOrders = orders.filter((order) => order.status === "completed");
    const pendingOrders = orders.filter((order) => order.status === "pending").length;
    const pendingShops = shops.filter((item) => item.status === "pending").length;
    const activeSubscribers = subscribers.filter((item) => !item.unsubscribed_at).length;
    const recent = auditEvents.slice(0, 5).map((event) => `<li><span class="activity-mark">${icons[auditIcon(event.entity)]}</span><span><strong>${escapeHtml(auditSubject(event))}</strong><small>${escapeHtml(auditActionLabel(event.action))} · ${fmtDate(event.created_at)}</small></span></li>`).join("");
    const dateLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
    return `<div class="overview-page admin-overview">
      <header class="overview-heading"><div><span class="overview-eyebrow">CENTRE DE PILOTAGE</span><h1>Bonjour, ${escapeHtml(profile.full_name || "Administrateur")}</h1><p>Voici les indicateurs et les actions prioritaires de Pléiade Market.</p></div>
        <div class="overview-date">${escapeHtml(dateLabel)}</div></header>
      <section class="overview-hero admin-hero"><div class="overview-hero-content"><span class="overview-eyebrow">VOTRE MARKETPLACE</span>
        <h2>Tout votre marché,<br>en un seul regard.</h2><p>Gérez vos partenaires, accompagnez leurs ventes et gardez le contrôle depuis votre espace d’administration.</p>
        <div class="overview-hero-actions"><button class="portal-button" data-action="new-shop">${icons.plus} Créer un compte boutique</button><button class="overview-quiet-button" data-action="new-admin-product">Ajouter un produit</button></div></div>
        <div class="admin-hero-art" aria-hidden="true"><span class="hero-orbit orbit-one"></span><span class="hero-orbit orbit-two"></span><span class="hero-art-icon">${icons.overview}</span><span class="hero-art-card">${icons.shops}<strong>${shops.length}</strong><small>partenaires</small></span></div>
      </section>
      <div class="overview-metrics">
        ${overviewMetric("Boutiques partenaires", shops.length, "shops", "Comptes créés", "blue")}
        ${overviewMetric("Boutiques actives", shops.filter((item) => item.status === "active").length, "check", `${pendingShops} en attente de validation`, "green")}
        ${overviewMetric("Commandes en attente", pendingOrders, "orders", "À traiter par les boutiques", "amber")}
        ${overviewMetric("Ventes terminées", moneyTotal(completedOrders), "audit", `${completedOrders.length} commande(s) clôturée(s)`, "violet")}
      </div>
      <div class="overview-grid admin-overview-grid">
        <section class="overview-card"><div class="overview-card-heading"><div><span class="overview-eyebrow">PRIORITÉS</span><h2>À surveiller</h2><p>Les éléments qui demandent votre attention.</p></div><span class="overview-counter">${pendingShops + pendingOrders}</span></div>
          <div class="overview-priorities">
            <button class="priority-row" data-section="shops"><span class="priority-icon tone-amber">${icons.shops}</span><span><strong>${pendingShops} boutique(s) à valider</strong><small>Vérifiez les nouveaux partenaires</small></span><span class="priority-arrow">→</span></button>
            <button class="priority-row" data-section="orders"><span class="priority-icon tone-blue">${icons.orders}</span><span><strong>${pendingOrders} commande(s) en attente</strong><small>Consultez les demandes récentes</small></span><span class="priority-arrow">→</span></button>
            <button class="priority-row" data-section="newsletter"><span class="priority-icon tone-violet">${icons.newsletter}</span><span><strong>${activeSubscribers} inscrit(s) à la newsletter</strong><small>Adresses actives enregistrées</small></span><span class="priority-arrow">→</span></button>
          </div>
        </section>
        <section class="overview-card"><div class="overview-card-heading"><div><span class="overview-eyebrow">JOURNAL DE LA PLATEFORME</span><h2>Activité récente</h2><p>Les dernières actions réalisées.</p></div><button class="overview-link" data-section="audit">Tout voir <span>→</span></button></div>
          ${recent ? `<ul class="activity-list">${recent}</ul>` : '<div class="overview-empty"><span class="overview-empty-icon">'+icons.audit+'</span><strong>Tout est calme pour le moment</strong><small>Les actions importantes apparaîtront ici.</small></div>'}
        </section>
      </div>
    </div>`;
  }

  function shopSection() {
    const rows = shops.map((item) => {
      const owner = profiles.find((person) => person.id === item.owner_id);
      return `<tr><td><strong>${escapeHtml(item.name)}</strong><small class="table-subtitle">${escapeHtml(item.owner_name)} · ${escapeHtml(item.phone)}</small></td>
      <td>${escapeHtml(owner?.full_name || item.owner_name)}<small class="table-subtitle">${escapeHtml(owner?.email || item.email || "E-mail non renseigné")}</small></td><td>${statusPill(item.status)}</td>
      <td>${escapeHtml(subscriptionText(item))}</td><td><div class="shop-status-actions"><select class="mini-button" data-shop-status="${item.id}" aria-label="Statut ${escapeHtml(item.name)}"><option value="pending" ${item.status === "pending" ? "selected" : ""}>En attente</option><option value="active" ${item.status === "active" ? "selected" : ""}>Active</option><option value="suspended" ${item.status === "suspended" ? "selected" : ""}>Suspendue</option></select>
      ${iconButton("save-shop-status", item.id, "check", "Appliquer le statut")}${iconButton("shop-details", item.id, "info", "Voir la boutique")}${iconButton("edit-shop", item.id, "edit", "Modifier les informations")}${iconButton("extend-subscription", item.id, "plus", "Prolonger l’abonnement")}${iconButton("delete-shop", item.id, "delete", "Supprimer la boutique", 'data-tone="danger"')}</div></td></tr>`;
    }).join("");
    return `${heading("Boutiques partenaires", "Créez le compte et l’espace du boutiquier en une seule étape.", '<button class="portal-button" data-action="new-shop">Créer un compte boutique</button>')}
      <section class="panel"><div class="panel-heading"><div><h2>Comment fonctionne la création ?</h2><p>Vous fournissez les coordonnées, le système crée le compte et génère un mot de passe temporaire.</p></div></div>
      <p class="media-note">Après création, imprimez ou enregistrez la fiche de connexion en PDF et remettez-la au propriétaire. Le mot de passe n’est affiché qu’une seule fois.</p></section>
      <section class="panel"><div class="panel-heading"><h2>Partenaires (${shops.length})</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Boutique / propriétaire</th><th>Compte boutiquier</th><th>Statut</th><th>Essai / abonnement</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucun partenaire pour le moment. Créez le premier compte boutique depuis le bouton ci-dessus.</div>'}</section>`;
  }

  function accountsSection() {
    const rows = profiles.map((person) => `<tr><td><div class="account-cell">${person.avatar_url ? `<img src="${escapeHtml(safeMediaUrl(person.avatar_url))}" alt="" class="profile-avatar-preview">` : `<span class="account-avatar">${escapeHtml((person.full_name || person.email || "?").slice(0, 1).toUpperCase())}</span>`}<span><strong>${escapeHtml(person.full_name || "Sans nom")}</strong><small class="account-email">${escapeHtml(person.email || "E-mail non renseigné")}</small></span></div></td>
      <td>${escapeHtml(person.phone || "—")}</td><td><select class="mini-button" data-account-role="${person.id}" aria-label="Rôle de ${escapeHtml(person.full_name)}" ${person.id === user.id ? "disabled" : ""}>
      ${["customer", "merchant", "admin"].map((role) => `<option value="${role}" ${person.role === role ? "selected" : ""}>${role}</option>`).join("")}</select></td>
      <td>${statusPill(person.active ? "active" : "suspended")}</td><td><div class="row-actions">${iconButton("account-details", person.id, "info", "Voir les informations")}${iconButton("save-account-role", person.id, "check", "Enregistrer le rôle", person.id === user.id ? "disabled" : "")}${iconButton("toggle-account", person.id, "eye", person.active ? "Désactiver le compte" : "Activer le compte", `data-active="${person.active}" ${person.id === user.id ? "disabled" : ""}`)}</div></td></tr>`).join("");
    return `${heading("Comptes utilisateurs", "Consultez les profils, modifiez les rôles et activez ou désactivez les comptes.")}
      <section class="panel"><div class="panel-heading"><h2>${profiles.length} compte(s)</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Utilisateur</th><th>Téléphone</th><th>Rôle</th><th>État</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucun compte client ou boutiquier. Les nouveaux comptes apparaîtront ici.</div>'}</section>`;
  }

  function adminOrdersSection() {
    const rows = orders.map((order) => {
      const owningShop = shops.find((entry) => entry.id === order.shop_id);
      const actions = order.status === "pending" ? ["confirmed", "cancelled"]
        : order.status === "confirmed" ? ["preparing", "cancelled"]
          : order.status === "preparing" ? ["ready", "cancelled"]
            : order.status === "ready" ? ["completed", "cancelled"] : [];
      return `<tr><td><strong>${escapeHtml(order.reference)}</strong><br>${fmtDate(order.created_at)}</td><td>${escapeHtml(owningShop?.name || "Boutique supprimée")}</td>
        <td>${escapeHtml(order.customer_name)}<small class="table-subtitle">${escapeHtml(order.customer_phone)}</small></td><td>${currency.format(order.total, order.currency)}</td><td>${statusPill(order.status)}</td>
        <td><div class="row-actions">${iconButton("order-details", order.id, "info", "Voir la commande")}${iconButton("print-order", order.id, "print", "Imprimer la commande")}${actions.map((status) =>
          `<button class="mini-button" data-action="order-status" data-id="${order.id}" data-status="${status}">${status === "cancelled" ? "Refuser" : status === "confirmed" ? "Confirmer" : status === "preparing" ? "Préparer" : status === "ready" ? "Marquer prête" : "Terminer"}</button>`).join("")}</div></td></tr>`;
    }).join("");
    return `${heading("Suivi des commandes", "Vue globale de toutes les demandes et statuts de vente.")}
      <section class="panel"><div class="panel-heading"><h2>${orders.length} commande(s)</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Référence / date</th><th>Boutique</th><th>Client</th><th>Total</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune commande enregistrée. Les nouvelles demandes apparaîtront ici avec leur boutique, leur client, le mode de réception et leur statut.</div>'}</section>`;
  }

  function newsletterSection() {
    const rows = subscribers.map((subscriber) => `<tr><td>${escapeHtml(subscriber.email)}</td><td>${fmtDate(subscriber.consented_at)}</td><td>${subscriber.unsubscribed_at ? "Désabonné" : "Inscrit"}</td>
      <td><div class="row-actions">${iconButton("newsletter-details", subscriber.id, "info", "Voir les informations")}${iconButton("toggle-subscriber", subscriber.id, "check", subscriber.unsubscribed_at ? "Réinscrire" : "Désabonner", `data-unsubscribed="${Boolean(subscriber.unsubscribed_at)}"`)}${iconButton("delete-subscriber", subscriber.id, "delete", "Supprimer l’adresse", 'data-tone="danger"')}</div></td></tr>`).join("");
    return `${heading("Newsletter", "Liste des personnes ayant demandé à recevoir les actualités.")}
      <section class="panel"><div class="panel-heading"><h2>${subscribers.length} adresse(s)</h2></div>
      ${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>E-mail</th><th>Inscription</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune inscription.</div>'}</section>`;
  }

  function auditSection() {
    const rows = auditEvents.map((event) => `<tr><td>${new Date(event.created_at).toLocaleString("fr-FR")}</td><td>${escapeHtml(auditActionLabel(event.action))}</td>
      <td>${escapeHtml(auditSubject(event))}</td><td>${escapeHtml(auditActor(event))}</td><td>${iconButton("audit-details", event.id, "info", "Voir les détails")}</td></tr>`).join("");
    return `${heading("Journal d’activité", "Historique lisible des actions : les identifiants techniques sont masqués.")}
      <section class="panel">${rows ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Action</th><th>Élément concerné</th><th>Compte</th><th>Détails</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-panel">Aucune activité enregistrée.</div>'}</section>`;
  }

  function render() {
    setNavigation();
    if (profile.role === "admin") {
      const sections = { overview: adminOverview, shops: shopSection, products: adminProductsSection, categories: adminCategoriesSection, accounts: accountsSection, orders: adminOrdersSection, newsletter: newsletterSection, audit: auditSection };
      content.innerHTML = (sections[currentSection] || adminOverview)();
    } else {
      const sections = { overview: merchantOverview, products: productSection, orders: orderSection, ledger: ledgerSection };
      content.innerHTML = (sections[currentSection] || merchantOverview)();
    }
  }

  function showModal(title, body) {
    document.querySelector(".modal-backdrop")?.remove();
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `<section class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><button class="modal-close" type="button" aria-label="Fermer">×</button><h2>${escapeHtml(title)}</h2><p class="modal-error" role="alert" hidden></p>${body}</section>`;
    document.body.append(backdrop);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop || event.target.closest(".modal-close")) backdrop.remove();
    });
  }

  function productForm(product = {}) {
    const isAdmin = profile.role === "admin";
    const availableCategories = categories.filter((category) => isAdmin
      ? !category.shop_id || category.shop_id === (product.shop_id || shops[0]?.id)
      : !category.shop_id || category.shop_id === shop.id);
    const categoryOptions = availableCategories.map((category) => `<option value="${category.id}" ${product.category_id === category.id ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("");
    const shopOptions = shops.length
      ? shops.map((item) => `<option value="${item.id}" ${(product.shop_id || shop?.id) === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("")
      : '<option value="">Créez une boutique d’abord</option>';
    const existingPhotos = (product.photos || []).map((photo) => `<label class="existing-media"><img src="${escapeHtml(safeMediaUrl(photo))}" alt="Photo actuelle"><span><input type="checkbox" name="keep_photos" value="${escapeHtml(photo)}" checked> Conserver</span></label>`).join("");
    showModal(product.id ? "Modifier le produit" : "Nouveau produit", `<form class="form-grid" id="productForm" data-id="${product.id || ""}">
      ${isAdmin ? `<label class="span-2">Boutique partenaire<select name="shop_id" required>${shopOptions}</select></label>` : ""}
      <label>Nom<input name="name" maxlength="160" value="${escapeHtml(product.name)}" required></label>
      <label>Catégorie<select name="category_id"><option value="">Sans catégorie</option>${categoryOptions}</select></label>
      <label>Prix<input name="price" type="number" min="0" step="0.01" value="${product.price ?? ""}" required></label>
      <label>Devise<select name="currency"><option value="CDF" ${product.currency !== "USD" ? "selected" : ""}>Franc congolais (CDF)</option><option value="USD" ${product.currency === "USD" ? "selected" : ""}>Dollar américain (USD)</option></select></label>
      <label>Stock<input name="stock" type="number" min="0" step="1" value="${product.stock ?? 0}" required></label>
      <label class="span-2">Description<textarea name="description" maxlength="3000">${escapeHtml(product.description)}</textarea></label>
      <label class="span-2">Photos du produit<input name="photo_files" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple></label>
      ${existingPhotos ? `<div class="span-2 existing-media-grid">${existingPhotos}</div>` : ""}
      <label class="span-2">Vidéo (MP4/WebM, maximum 60 secondes)<input name="video_file" type="file" accept="video/mp4,video/webm"></label>
      <label class="span-2">Lien vidéo existant (facultatif)<input name="video_url" type="url" maxlength="2000" value="${escapeHtml(product.video_url || "")}"></label>
      ${product.video_url ? `<label class="span-2 checkbox-label"><input name="remove_video" type="checkbox"> Retirer la vidéo actuelle</label><div class="span-2 product-media-preview"><video src="${escapeHtml(safeMediaUrl(product.video_url))}" controls preload="metadata"></video></div>` : ""}
      <label><input name="available" type="checkbox" ${product.available === false ? "" : "checked"}> Publier le produit</label>
      <label><input name="is_new" type="checkbox" ${product.is_new ? "checked" : ""}> Marquer comme nouveauté</label>
      <p class="media-note span-2">Les fichiers sont stockés dans Supabase Storage. Les vidéos de plus de 60 secondes sont refusées par le formulaire.</p>
      <div class="form-actions"><button class="portal-button" type="submit">Enregistrer</button></div></form>`);
    const form = document.querySelector("#productForm");
    const shopSelect = form.elements.shop_id;
    if (shopSelect) {
      shopSelect.addEventListener("change", () => {
        const selectedShopId = shopSelect.value;
        const categorySelect = form.elements.category_id;
        const selectedCategoryId = categorySelect.value;
        categorySelect.innerHTML = `<option value="">Sans catégorie</option>${categories
          .filter((category) => !category.shop_id || category.shop_id === selectedShopId)
          .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join("")}`;
        if ([...categorySelect.options].some((option) => option.value === selectedCategoryId)) categorySelect.value = selectedCategoryId;
      });
    }
  }

  function categoryForm(category = {}) {
    showModal(category.id ? "Modifier la catégorie" : "Nouvelle catégorie", `<form class="form-grid" id="categoryEditForm" data-id="${category.id || ""}">
      <label>Nom<input name="name" maxlength="80" value="${escapeHtml(category.name || "")}" required></label>
      <label class="span-2">Description<textarea name="description" maxlength="200">${escapeHtml(category.description || "")}</textarea></label>
      <label class="checkbox-label"><input name="active" type="checkbox" ${category.active === false ? "" : "checked"}> Visible dans la boutique</label>
      <div class="form-actions"><button class="portal-button" type="submit">Enregistrer</button></div></form>`);
  }

  function shopCreationForm() {
    showModal("Créer un compte boutique", `<form class="form-grid" id="shopForm">
      <label>Nom complet du propriétaire<input name="owner_name" maxlength="120" autocomplete="name" required></label>
      <label>E-mail de connexion<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
      <label>Téléphone<input name="phone" type="tel" maxlength="30" autocomplete="tel" required></label>
      <label>Nom de la boutique<input name="shop_name" maxlength="120" required></label>
      <label>Adresse / zone desservie<input name="address" maxlength="200"></label>
      <label class="span-2">Description de la boutique<textarea name="description" maxlength="1000"></textarea></label>
      <p class="media-note span-2">Un compte boutiquier, une boutique en attente d’activation et un mot de passe temporaire seront créés. Le mot de passe sera affiché une seule fois après création.</p>
      <div class="form-actions"><button class="portal-button" type="submit">Créer le compte et la boutique</button></div></form>`);
  }

  function ledgerForm(entry = {}, initialKind = "purchase") {
    const kind = entry.kind || initialKind;
    const labels = { purchase: "Achat", expense: "Dépense", income: "Entrée", depreciation: "Amortissement", discount: "Réduction" };
    const isPurchase = kind === "purchase";
    const kindControl = initialKind === "depreciation" && !entry.client_entry_id
      ? `<label>Type<select name="kind"><option value="depreciation">Amortissement</option><option value="discount">Réduction</option></select></label>`
      : `<div class="ledger-form-kind span-2"><span>Type de mouvement</span><strong>${escapeHtml(labels[kind] || "Mouvement")}</strong><input type="hidden" name="kind" value="${escapeHtml(kind)}"></div>`;
    const productField = isPurchase
      ? `<label class="span-2">Produit associé au stock (facultatif)<select name="product_id"><option value="">Aucun produit associé</option>${products.map((product) => `<option value="${product.id}" ${entry.product_id === product.id ? "selected" : ""}>${escapeHtml(product.name)}</option>`).join("")}</select></label>`
      : "";
    const title = entry.client_entry_id ? "Modifier le mouvement" : kind === "purchase" ? "Enregistrer un achat" : kind === "expense" ? "Enregistrer une dépense" : "Enregistrer un mouvement";
    showModal(title, `<form class="form-grid ledger-entry-form" id="ledgerForm" data-id="${escapeHtml(entry.client_entry_id || "")}">
      ${kindControl}
      <label>Date<input name="occurred_on" type="date" value="${escapeHtml(entry.occurred_on || new Date().toISOString().slice(0, 10))}" required></label>
      ${productField}
      <label class="span-2">${isPurchase ? "Libellé de l’achat" : kind === "expense" ? "Motif de la dépense" : "Libellé"}<input name="label" maxlength="160" value="${escapeHtml(entry.label)}" required></label>
      <label>Quantité<input name="quantity" type="number" min="0.001" step="0.001" value="${entry.quantity ?? 1}" required></label>
      <label>${isPurchase ? "Prix d’achat unitaire" : "Montant unitaire"}<input name="unit_price" type="number" min="0" step="0.01" value="${entry.unit_price ?? ""}" required></label>
      <label>Devise<select name="currency"><option value="CDF" ${entry.currency !== "USD" ? "selected" : ""}>Franc congolais (CDF)</option><option value="USD" ${entry.currency === "USD" ? "selected" : ""}>Dollar américain (USD)</option></select></label>
      <output class="ledger-amount-preview span-2" id="ledgerAmountPreview" aria-live="polite"></output>
      <label class="span-2">Commentaire<textarea name="notes" maxlength="1000">${escapeHtml(entry.notes)}</textarea></label>
      ${isPurchase ? '<p class="media-note span-2">Associer un produit met son stock à jour automatiquement. Une quantité entière est requise pour un achat lié au stock.</p>' : ""}
      <div class="form-actions"><button class="portal-button" type="submit">Enregistrer</button></div></form>`);
    const form = document.querySelector("#ledgerForm");
    const updatePreview = () => {
      const values = new FormData(form);
      const total = Number(values.get("quantity") || 0) * Number(values.get("unit_price") || 0);
      document.querySelector("#ledgerAmountPreview").textContent = `Montant total : ${currency.format(total, values.get("currency"))}`;
    };
    form.addEventListener("input", updatePreview);
    form.addEventListener("change", updatePreview);
    updatePreview();
  }

  async function refresh() {
    if (profile.role === "admin") await fetchAdminData();
    else {
      if (!navigator.onLine && shop) {
        await loadLedger();
        render();
        return;
      }
      await fetchMerchantData();
    }
    render();
  }

  function downloadCsv() {
    let rows;
    if (ledgerView === "sales") {
      rows = [
        ["Date", "Référence", "Client", "Quantité totale", "Devise", "Montant"],
        ...filteredSalesOrders().map((order) => [
          String(order.updated_at || order.created_at || "").slice(0, 10),
          order.reference,
          order.customer_name,
          (order.order_items || []).reduce((total, item) => total + Number(item.quantity || 0), 0),
          order.currency || "CDF",
          order.total
        ])
      ];
    } else {
      const entries = filteredLedger().filter((entry) => {
        if (ledgerView === "purchases") return entry.kind === "purchase";
        if (ledgerView === "expenses") return entry.kind === "expense";
        if (ledgerView === "other") return ["depreciation", "discount"].includes(entry.kind);
        return true;
      });
      rows = [
        ["Date", "Type", "Libellé", "Quantité", "Devise", "Prix unitaire", "Total", "Notes"],
        ...entries.map((entry) => [entry.occurred_on, entry.kind, entry.label, entry.quantity, entry.currency || "CDF", entry.unit_price, entry.amount, entry.notes])
      ];
    }
    const csv = rows.map((row) => row.map((field) => `"${String(field ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${shop.name.replace(/[^a-z0-9-]/gi, "-")}-rapport.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function openPrintWindow(title, contentHtml) {
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) throw new Error("Autorisez les fenêtres contextuelles pour imprimer ce document.");
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
      <style>
        *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#14233b;margin:0;padding:32px;font-size:12px}
        header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #0878df;padding-bottom:17px;margin-bottom:22px}
        header img{max-width:100px;max-height:70px;object-fit:contain}h1{font-size:23px;margin:0 0 5px}h2{font-size:15px;margin:22px 0 8px}
        .muted{color:#627086;font-size:11px;line-height:1.55}.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:15px 0}
        .box{border:1px solid #dfe6ef;border-radius:8px;padding:12px}.box strong{display:block;margin-bottom:5px}
        table{width:100%;border-collapse:collapse;margin:15px 0}th,td{text-align:left;padding:9px;border-bottom:1px solid #e6ebf2}th{background:#f2f6fa;font-size:10px}
        .number{text-align:right}.totals{margin-left:auto;width:min(100%,300px)}.totals div{display:flex;justify-content:space-between;padding:6px 0}
        .total{border-top:2px solid #0878df;font-weight:bold;font-size:15px;padding-top:10px!important}
        footer{border-top:1px solid #dfe6ef;margin-top:30px;padding-top:12px;font-size:10px;color:#627086}
        @media print{body{padding:10mm}@page{margin:10mm}}
      </style></head><body>${contentHtml}<footer>Pléiade Market · Document généré le ${new Date().toLocaleString("fr-FR")}. Aucun paiement en ligne n’est effectué par ce document.</footer>
      <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),200));</script></body></html>`);
    printWindow.document.close();
  }

  function safeMediaUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  async function uploadMediaFile(file, folder) {
    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "avif",
      "video/mp4": "mp4",
      "video/webm": "webm"
    };
    const extension = extensions[file.type];
    if (!extension) throw new Error("Format de fichier non pris en charge.");
    if (file.size > 52428800) throw new Error("Le fichier dépasse la limite de 50 Mo.");
    const path = `${user.id}/${folder}/${crypto.randomUUID()}.${extension}`;
    const { error } = await client.storage.from("market-media").upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (error) throw error;
    return client.storage.from("market-media").getPublicUrl(path).data.publicUrl;
  }

  function validateVideoDuration(file) {
    return new Promise((resolve, reject) => {
      const source = URL.createObjectURL(file);
      const video = document.createElement("video");
      const finish = (error) => {
        URL.revokeObjectURL(source);
        video.removeAttribute("src");
        if (error) reject(error);
        else resolve();
      };
      video.preload = "metadata";
      video.onloadedmetadata = () => finish(video.duration > 60 ? new Error("La vidéo ne peut pas dépasser 60 secondes.") : null);
      video.onerror = () => finish(new Error("Impossible de lire les informations de cette vidéo."));
      video.src = source;
    });
  }

  function productDetails(product) {
    if (!product) throw new Error("Produit introuvable.");
    const photos = (product.photos || []).map((photo) => safeMediaUrl(photo)).filter(Boolean);
    const video = safeMediaUrl(product.video_url);
    showModal(product.name, `<div class="detail-grid">
      <div><span class="detail-label">Boutique</span><strong>${escapeHtml(product.shops?.name || shop?.name || "—")}</strong></div>
      <div><span class="detail-label">Catégorie</span><strong>${escapeHtml(product.categories?.name || "—")}</strong></div>
      <div><span class="detail-label">Prix</span><strong>${currency.format(product.price, product.currency)}</strong></div>
      <div><span class="detail-label">Stock / visibilité</span><strong>${product.stock} · ${product.available ? "Publié" : "Masqué"}</strong></div>
      <div class="span-2"><span class="detail-label">Description</span><p>${escapeHtml(product.description || "Aucune description.")}</p></div>
      <div class="span-2"><span class="detail-label">Photos et vidéo</span>
        ${photos.length ? `<div class="product-media-grid">${photos.map((photo) => `<img src="${escapeHtml(photo)}" alt="${escapeHtml(product.name)}">`).join("")}</div>` : '<p class="media-note">Aucune photo.</p>'}
        ${video ? `<video class="detail-video" src="${escapeHtml(video)}" controls preload="metadata"></video>` : ""}
      </div></div>`);
  }

  function orderDetails(order) {
    if (!order) throw new Error("Commande introuvable.");
    const owningShop = shops.find((item) => item.id === order.shop_id) || shop;
    const itemRows = (order.order_items || []).map((item) => {
      const product = products.find((entry) => entry.id === item.product_id);
      const photo = safeMediaUrl(product?.photos?.[0]);
      return `<tr><td>${photo ? `<img class="product-thumb" src="${escapeHtml(photo)}" alt="">` : ""} ${escapeHtml(item.product_name)}</td><td>${item.quantity}</td><td>${currency.format(item.unit_price, order.currency)}</td><td>${currency.format(item.subtotal, order.currency)}</td></tr>`;
    }).join("");
    showModal(`Commande ${order.reference}`, `<div class="detail-grid">
      <div><span class="detail-label">Boutique</span><strong>${escapeHtml(owningShop?.name || "—")}</strong></div>
      <div><span class="detail-label">Date et statut</span><strong>${fmtDate(order.created_at)} · ${statusPill(order.status)}</strong></div>
      <div><span class="detail-label">Client</span><strong>${escapeHtml(order.customer_name)} · ${escapeHtml(order.customer_phone)}</strong></div>
      <div><span class="detail-label">Réception</span><strong>${order.delivery_method === "home" ? `Livraison · ${escapeHtml(order.delivery_address)}` : "Retrait en boutique"}</strong></div>
      <div class="span-2"><span class="detail-label">Articles</span><div class="data-table-wrap"><table class="data-table"><thead><tr><th>Article</th><th>Qté</th><th>Prix</th><th>Sous-total</th></tr></thead><tbody>${itemRows || '<tr><td colspan="4">Aucun détail d’article.</td></tr>'}</tbody></table></div></div>
      <div class="span-2 detail-total"><span>Total</span><strong>${currency.format(order.total, order.currency)}</strong></div>
      ${order.comment ? `<div class="span-2"><span class="detail-label">Commentaire</span><p>${escapeHtml(order.comment)}</p></div>` : ""}
    </div>`);
  }

  function shopDetails(targetShop) {
    if (!targetShop) throw new Error("Boutique introuvable.");
    const owner = profiles.find((person) => person.id === targetShop.owner_id);
    showModal(targetShop.name, `<div class="detail-grid">
      <div><span class="detail-label">Propriétaire</span><strong>${escapeHtml(targetShop.owner_name)}</strong></div>
      <div><span class="detail-label">Compte de connexion</span><strong>${escapeHtml(owner?.email || targetShop.email || "—")}</strong></div>
      <div><span class="detail-label">Téléphone</span><strong>${escapeHtml(targetShop.phone || "—")}</strong></div>
      <div><span class="detail-label">État / essai</span><strong>${statusPill(targetShop.status)} · ${escapeHtml(subscriptionText(targetShop))}</strong></div>
      <div class="span-2"><span class="detail-label">Adresse</span><p>${escapeHtml(targetShop.address || "—")}</p></div>
      <div class="span-2"><span class="detail-label">Description</span><p>${escapeHtml(targetShop.description || "Aucune description.")}</p></div>
    </div>`);
  }

  function auditActionLabel(action) {
    return ({ insert: "Création", update: "Modification", delete: "Suppression" })[action] || action;
  }

  function auditSubject(event) {
    const id = event.entity_id;
    if (event.entity === "shops" || event.entity === "shop_private") return shops.find((item) => item.id === id)?.name || "Boutique";
    if (event.entity === "products") return products.find((item) => item.id === id)?.name || "Produit";
    if (event.entity === "profiles") return profiles.find((item) => item.id === id)?.full_name || "Compte utilisateur";
    if (event.entity === "orders") return orders.find((item) => item.id === id)?.reference || "Commande";
    if (event.entity === "newsletter_subscribers") return subscribers.find((item) => item.id === id)?.email || "Inscription newsletter";
    const labels = { categories: "Catégorie", order_items: "Article de commande", ledger_entries: "Écriture comptable" };
    return labels[event.entity] || "Activité de la plateforme";
  }

  function auditActor(event) {
    if (!event.actor_id) return "Système";
    const actor = profiles.find((person) => person.id === event.actor_id);
    return actor?.full_name || actor?.email || "Compte administrateur";
  }

  function auditIcon(entity) {
    if (entity.includes("product")) return "products";
    if (entity.includes("shop")) return "shops";
    if (entity.includes("order")) return "orders";
    if (entity.includes("profile")) return "accounts";
    if (entity.includes("newsletter")) return "newsletter";
    return "audit";
  }

  function auditDetails(event) {
    if (!event) throw new Error("Événement introuvable.");
    const changed = event.details?.changed_fields || [];
    showModal("Détail de l’activité", `<div class="detail-grid">
      <div><span class="detail-label">Action</span><strong>${escapeHtml(auditActionLabel(event.action))}</strong></div>
      <div><span class="detail-label">Date</span><strong>${new Date(event.created_at).toLocaleString("fr-FR")}</strong></div>
      <div><span class="detail-label">Élément concerné</span><strong>${escapeHtml(auditSubject(event))}</strong></div>
      <div><span class="detail-label">Compte</span><strong>${escapeHtml(auditActor(event))}</strong></div>
      <div class="span-2"><span class="detail-label">Champs modifiés</span><p>${escapeHtml(changed.length ? changed.join(", ") : "Détail non disponible.")}</p></div>
      ${event.details?.status ? `<div><span class="detail-label">Statut concerné</span><strong>${escapeHtml(String(event.details.status))}</strong></div>` : ""}
    </div>`);
  }

  function printMerchantCredentials(credentials) {
    const printWindow = window.open("", "_blank", "width=800,height=700");
    if (!printWindow) throw new Error("Autorisez les fenêtres contextuelles pour imprimer la fiche.");
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Accès boutique ${escapeHtml(credentials.shop_name)}</title>
      <style>body{font:15px Arial,sans-serif;color:#14233b;padding:35px}header{border-bottom:3px solid #0878df;padding-bottom:18px;margin-bottom:25px}h1{font-size:25px;margin:0 0 7px}.muted{color:#65748b;font-size:12px}dl{display:grid;grid-template-columns:180px 1fr;gap:14px;border:1px solid #dfe6ef;border-radius:12px;padding:22px}dt{color:#65748b}dd{margin:0;font-weight:bold;overflow-wrap:anywhere}.password{font:700 18px monospace;color:#075bb0}.warning{margin-top:22px;padding:15px;background:#fff6e8;border-radius:9px;line-height:1.55}@media print{body{padding:10mm}@page{margin:10mm}}</style></head>
      <body><header><h1>Pléiade Market</h1><div class="muted">Fiche de connexion boutique · créée le ${new Date(credentials.created_at).toLocaleDateString("fr-FR")}</div></header>
      <h2>${escapeHtml(credentials.shop_name)}</h2><dl><dt>Propriétaire</dt><dd>${escapeHtml(credentials.owner_name)}</dd><dt>Téléphone</dt><dd>${escapeHtml(credentials.phone)}</dd><dt>Adresse e-mail</dt><dd>${escapeHtml(credentials.email)}</dd><dt>Mot de passe temporaire</dt><dd class="password">${escapeHtml(credentials.temporary_password)}</dd></dl>
      <p class="warning">Gardez cette fiche confidentielle. Le propriétaire doit changer son mot de passe dès sa première connexion. Son espace boutique est accessible depuis le bouton Compte de Pléiade Market.</p>
      <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),200));</script></body></html>`);
    printWindow.document.close();
  }

  function showMerchantCredentials(credentials) {
    showModal("Compte boutique créé", `<div class="credential-card"><dl>
      <dt>Boutique</dt><dd>${escapeHtml(credentials.shop_name)}</dd>
      <dt>Propriétaire</dt><dd>${escapeHtml(credentials.owner_name)}</dd>
      <dt>E-mail de connexion</dt><dd>${escapeHtml(credentials.email)}</dd>
      <dt>Téléphone</dt><dd>${escapeHtml(credentials.phone)}</dd>
      <dt>Mot de passe temporaire</dt><dd class="temporary-password">${escapeHtml(credentials.temporary_password)}</dd>
    </dl></div><p class="credential-warning">Notez ou imprimez ces informations maintenant. Le mot de passe ne sera plus affiché après fermeture. Demandez au propriétaire de le changer immédiatement après connexion.</p>
    <div class="form-actions"><button class="portal-button" id="printMerchantCredentials" type="button">Imprimer / enregistrer en PDF</button></div>`);
    document.querySelector("#printMerchantCredentials").addEventListener("click", () => printMerchantCredentials(credentials));
  }

  function printLedgerReport() {
    const logo = safeMediaUrl(shop.logo_url);
    const range = `${ledgerFromDate ? fmtDate(ledgerFromDate) : "Début"} – ${ledgerToDate ? fmtDate(ledgerToDate) : "Aujourd’hui"}`;
    if (ledgerView === "sales") {
      const sales = filteredSalesOrders();
      const quantities = (order) => (order.order_items || []).reduce((total, item) => total + Number(item.quantity || 0), 0);
      const totals = sales.reduce((result, order) => {
        const code = order.currency === "USD" ? "USD" : "CDF";
        result[code] = (result[code] || 0) + Number(order.total || 0);
        return result;
      }, {});
      const tableRows = sales.map((order) => `<tr><td>${fmtDate(order.updated_at || order.created_at)}</td><td>${escapeHtml(order.reference)}</td>
        <td>${escapeHtml(order.customer_name)}</td><td class="number">${quantities(order)}</td>
        <td class="number">${currency.format(order.total, order.currency)}</td></tr>`).join("");
      const totalRows = Object.entries(totals).map(([code, amount]) => `<div><span>Total ${escapeHtml(code)}</span><strong>${currency.format(amount, code)}</strong></div>`).join("");
      openPrintWindow("Rapport des ventes - " + shop.name, `<header>${logo ? `<img src="${escapeHtml(logo)}" alt="Logo boutique">` : ""}
        <div><h1>${escapeHtml(shop.name)}</h1><div class="muted">${escapeHtml(shop.owner_name)} · ${escapeHtml(shop.phone)}<br>${escapeHtml(shop.address)}</div></div></header>
        <h2>Ventes confirmées</h2><p class="muted">Période : ${escapeHtml(range)} · ${sales.length} commande(s) terminée(s)</p>
        <table><thead><tr><th>Date</th><th>Référence</th><th>Client</th><th class="number">Quantité</th><th class="number">Montant</th></tr></thead><tbody>${tableRows || '<tr><td colspan="5">Aucune vente confirmée pour cette période.</td></tr>'}</tbody></table>
        <div class="totals">${totalRows}</div>`);
      return;
    }

    const rows = filteredLedger().filter((entry) => {
      if (ledgerView === "purchases") return entry.kind === "purchase";
      if (ledgerView === "expenses") return entry.kind === "expense";
      if (ledgerView === "other") return ["depreciation", "discount"].includes(entry.kind);
      return true;
    });
    const totals = rows.reduce((result, entry) => {
      const key = `${entry.kind}|${entry.currency === "USD" ? "USD" : "CDF"}`;
      result[key] = (result[key] || 0) + Number(entry.amount);
      return result;
    }, {});
    const tableRows = rows.map((entry) => `<tr><td>${fmtDate(entry.occurred_on)}</td><td>${escapeHtml(entry.kind)}</td>
      <td>${escapeHtml(entry.label)}</td><td class="number">${Number(entry.quantity)}</td><td class="number">${currency.format(entry.amount, entry.currency)}</td></tr>`).join("");
    const totalRows = Object.entries(totals).map(([key, amount]) => {
      const [kind, code] = key.split("|");
      return `<div><span>${escapeHtml(kind)}</span><strong>${currency.format(amount, code)}</strong></div>`;
    }).join("");
    openPrintWindow("Rapport boutique - " + shop.name, `<header>${logo ? `<img src="${escapeHtml(logo)}" alt="Logo boutique">` : ""}
      <div><h1>${escapeHtml(shop.name)}</h1><div class="muted">${escapeHtml(shop.owner_name)} · ${escapeHtml(shop.phone)}<br>${escapeHtml(shop.address)}</div></div></header>
      <h2>Rapport comptable</h2><p class="muted">Période : ${escapeHtml(range)} · ${rows.length} écriture(s)</p>
      <table><thead><tr><th>Date</th><th>Type</th><th>Libellé</th><th class="number">Quantité</th><th class="number">Montant</th></tr></thead><tbody>${tableRows || '<tr><td colspan="5">Aucune écriture pour cette période.</td></tr>'}</tbody></table>
      <div class="totals">${totalRows}</div>`);
  }

  function printOrder(order) {
    const orderShop = profile.role === "admin" ? shops.find((item) => item.id === order.shop_id) : shop;
    if (!orderShop) throw new Error("Les informations de la boutique sont indisponibles.");
    const statusLabels = { pending: "En attente", confirmed: "Confirmée", preparing: "En préparation", ready: "Prête", completed: "Terminée", cancelled: "Annulée" };
    const rows = (order.order_items || []).map((item) => `<tr><td>${escapeHtml(item.product_name)}</td><td class="number">${item.quantity}</td>
      <td class="number">${currency.format(item.unit_price, order.currency)}</td><td class="number">${currency.format(item.subtotal, order.currency)}</td></tr>`).join("");
    const logo = safeMediaUrl(orderShop.logo_url);
    const title = order.status === "completed" ? "Facture" : "Bon de commande";
    openPrintWindow(`${title} ${order.reference}`, `<header>${logo ? `<img src="${escapeHtml(logo)}" alt="Logo boutique">` : ""}
      <div><h1>${escapeHtml(orderShop.name)}</h1><div class="muted">${escapeHtml(orderShop.owner_name)} · ${escapeHtml(orderShop.phone)}<br>${escapeHtml(orderShop.address)}</div></div></header>
      <h2>${title} · ${escapeHtml(order.reference)}</h2><div class="meta">
      <div class="box"><strong>Client</strong>${escapeHtml(order.customer_name)}<br>${escapeHtml(order.customer_phone)}</div>
      <div class="box"><strong>Réception</strong>${order.delivery_method === "home" ? `Livraison à domicile<br>${escapeHtml(order.delivery_address)}` : "Retrait en boutique"}<br>Statut : ${escapeHtml(statusLabels[order.status] || order.status)}</div></div>
      <p class="muted">Date : ${fmtDate(order.created_at)}${order.comment ? `<br>Commentaire : ${escapeHtml(order.comment)}` : ""}</p>
      <table><thead><tr><th>Produit</th><th class="number">Qté</th><th class="number">Prix unitaire</th><th class="number">Sous-total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="totals"><div><span>Total indicatif</span><strong>${currency.format(order.total, order.currency)}</strong></div></div>
      <p class="muted">Modalité de paiement à confirmer avec la boutique. Pléiade Market n’a pas traité de paiement.</p>`);
  }

  nav.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-section]");
    if (!button) return;
    currentSection = button.dataset.section;
    try { await refresh(); } catch (error) { setNotice(error.message, true); }
  });

  content.addEventListener("click", async (event) => {
    const sectionButton = event.target.closest("[data-section]");
    if (sectionButton) {
      currentSection = sectionButton.dataset.section;
      try { await refresh(); } catch (error) { setNotice(error.message, true); }
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    try {
      setNotice("");
      if (action === "ledger-view") {
        const views = ["overview", "purchases", "sales", "expenses", "other"];
        if (!views.includes(button.dataset.view)) throw new Error("Rubrique comptable inconnue.");
        ledgerView = button.dataset.view;
        render();
        return;
      }
      if (action === "new-product" || action === "new-admin-product") {
        if (profile.role === "admin" && !shops.length) throw new Error("Créez d’abord une boutique partenaire avant d’ajouter un produit.");
        productForm();
      }
      if (action === "edit-product") productForm(products.find((item) => item.id === id));
      if (action === "edit-admin-product") productForm(products.find((item) => item.id === id));
      if (action === "product-details") productDetails(products.find((item) => item.id === id));
      if (action === "category-details") {
        const category = categories.find((item) => item.id === id);
        if (!category) throw new Error("Catégorie introuvable.");
        showModal(category.name, `<div class="detail-grid"><div><span class="detail-label">Origine</span><strong>${category.shop_id ? "Boutique partenaire" : "Catégorie commune"}</strong></div><div><span class="detail-label">Visibilité</span><strong>${category.active ? "Visible" : "Masquée"}</strong></div><div class="span-2"><span class="detail-label">Description</span><p>${escapeHtml(category.description || "Aucune description.")}</p></div></div>`);
      }
      if (action === "edit-category") categoryForm(categories.find((item) => item.id === id));
      if (action === "new-shop") shopCreationForm();
      if (action === "shop-details") shopDetails(shops.find((item) => item.id === id));
      if (action === "account-details") {
        const person = profiles.find((item) => item.id === id);
        if (!person) throw new Error("Compte introuvable.");
        showModal("Informations du compte", `<div class="detail-grid">
          <div><span class="detail-label">Nom</span><strong>${escapeHtml(person.full_name || "Sans nom")}</strong></div>
          <div><span class="detail-label">Rôle</span><strong>${escapeHtml(person.role)}</strong></div>
          <div><span class="detail-label">E-mail</span><strong>${escapeHtml(person.email || "Non renseigné")}</strong></div>
          <div><span class="detail-label">Téléphone</span><strong>${escapeHtml(person.phone || "Non renseigné")}</strong></div>
          <div><span class="detail-label">Compte créé</span><strong>${fmtDate(person.created_at)}</strong></div>
          <div><span class="detail-label">État</span><strong>${person.active ? "Actif" : "Désactivé"}</strong></div>
        </div>`);
      }
      if (action === "order-details") orderDetails(orders.find((item) => item.id === id));
      if (action === "audit-details") auditDetails(auditEvents.find((item) => String(item.id) === id));
      if (action === "newsletter-details") {
        const subscriber = subscribers.find((item) => item.id === id);
        if (!subscriber) throw new Error("Inscription introuvable.");
        showModal("Inscription à la newsletter", `<div class="detail-grid">
          <div class="span-2"><span class="detail-label">Adresse e-mail</span><strong>${escapeHtml(subscriber.email)}</strong></div>
          <div><span class="detail-label">Inscription</span><strong>${fmtDate(subscriber.consented_at)}</strong></div>
          <div><span class="detail-label">Statut</span><strong>${subscriber.unsubscribed_at ? "Désabonné" : "Inscrit"}</strong></div>
        </div>`);
      }
      if (action === "ledger-details") {
        const entry = ledger.find((item) => item.client_entry_id === id);
        if (!entry) throw new Error("Écriture introuvable.");
        showModal("Détail de l’écriture", `<div class="detail-grid">
          <div><span class="detail-label">Date</span><strong>${fmtDate(entry.occurred_on)}</strong></div>
          <div><span class="detail-label">Type</span><strong>${escapeHtml(entry.kind)}</strong></div>
          <div><span class="detail-label">Libellé</span><strong>${escapeHtml(entry.label)}</strong></div>
          <div><span class="detail-label">Quantité</span><strong>${Number(entry.quantity)}</strong></div>
          <div><span class="detail-label">Prix unitaire</span><strong>${currency.format(entry.unit_price, entry.currency)}</strong></div>
          <div><span class="detail-label">Total</span><strong>${currency.format(entry.amount, entry.currency)}</strong></div>
          <div class="span-2"><span class="detail-label">Notes</span><p>${escapeHtml(entry.notes || "Aucune note.")}</p></div>
        </div>`);
      }
      if (action === "profile-settings") profileSettingsForm();
      if (action === "edit-shop") {
        const targetShop = profile.role === "admin" ? shops.find((item) => item.id === id) : shop;
        if (!targetShop) throw new Error("Boutique introuvable.");
        shopSettingsForm(targetShop);
      }
      if (action === "new-ledger") ledgerForm({}, button.dataset.kind || "purchase");
      if (action === "edit-ledger") {
        const entry = ledger.find((item) => item.client_entry_id === id);
        if (!entry || entry.kind === "income") throw new Error("Cette écriture de vente est liée à une commande et ne peut pas être modifiée ici.");
        ledgerForm(entry);
      }
      if (action === "filter-ledger") {
        const period = document.querySelector("#ledgerPeriod")?.value;
        const today = new Date();
        let fromDate;
        if (period === "week") {
          fromDate = new Date(today);
          fromDate.setDate(today.getDate() - ((today.getDay() + 6) % 7));
        } else if (period === "month") {
          fromDate = new Date(today.getFullYear(), today.getMonth(), 1);
        } else if (period === "year") {
          fromDate = new Date(today.getFullYear(), 0, 1);
        }
        const toDate = period ? today : null;
        const asDateValue = (date) => date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` : "";
        ledgerPeriod = period || "";
        ledgerFromDate = fromDate ? asDateValue(fromDate) : document.querySelector("#ledgerFrom")?.value || "";
        ledgerToDate = toDate ? asDateValue(toDate) : document.querySelector("#ledgerTo")?.value || "";
        if (ledgerFromDate && ledgerToDate && ledgerFromDate > ledgerToDate) {
          throw new Error("La date de début doit précéder la date de fin.");
        }
        render();
      }
      if (action === "export-ledger") downloadCsv();
      if (action === "print-ledger") printLedgerReport();
      if (action === "print-order") {
        const order = orders.find((item) => item.id === id);
        if (!order) throw new Error("Commande introuvable.");
        printOrder(order);
      }
      if (action === "toggle-product") {
        const { error } = await client.from("products").update({ available: button.dataset.available !== "true" }).eq("id", id);
        if (error) throw error;
        await refresh();
      }
      if ((action === "delete-admin-product" || action === "delete-product") && window.confirm("Supprimer définitivement ce produit ?")) {
        let query = client.from("products").delete().eq("id", id);
        if (profile.role !== "admin") query = query.eq("shop_id", shop.id);
        const { error } = await query;
        if (error) throw error;
        await refresh();
      }
      if (action === "toggle-subscriber") {
        const unsubscribed = button.dataset.unsubscribed !== "true";
        const { error } = await client.from("newsletter_subscribers")
          .update({ unsubscribed_at: unsubscribed ? new Date().toISOString() : null })
          .eq("id", id);
        if (error) throw error;
        await refresh();
      }
      if (action === "delete-subscriber" && window.confirm("Supprimer cette adresse de la liste ?")) {
        const { error } = await client.from("newsletter_subscribers").delete().eq("id", id);
        if (error) throw error;
        await refresh();
      }
      if (action === "delete-category" && window.confirm("Supprimer cette catégorie ? Les produits associés conserveront leur fiche sans catégorie.")) {
        let query = client.from("categories").delete().eq("id", id);
        if (profile.role !== "admin") query = query.eq("shop_id", shop.id);
        const { error } = await query;
        if (error) throw error;
        await refresh();
      }
      if (action === "delete-ledger") {
        const entry = ledger.find((item) => item.client_entry_id === id);
        if (entry.sync_status === "synced" && !navigator.onLine) {
          await saveLocalEntry({ ...entry, pending_action: "delete", sync_status: "pending" });
        } else if (entry.sync_status === "synced") {
          const { error } = await client.from("ledger_entries").delete().eq("shop_id", shop.id).eq("client_entry_id", id);
          if (error) throw error;
          await removeLocalEntry(id);
        } else {
          await removeLocalEntry(id);
        }
        await refresh();
      }
      if (action === "order-status") {
        const { error } = await client.rpc("update_shop_order_status", { p_order_id: id, p_status: button.dataset.status });
        if (error) throw error;
        await refresh();
      }
      if (action === "save-shop-status") {
        const status = document.querySelector(`[data-shop-status="${id}"]`).value;
        const { error } = await client.rpc("admin_set_shop_status", { p_shop_id: id, p_status: status });
        if (error) throw error;
        await refresh();
      }
      if (action === "extend-subscription") {
        showModal("Prolonger l’abonnement", `<form class="form-grid" id="subscriptionForm" data-id="${id}">
          <label class="span-2">Nombre de jours<input name="days" type="number" min="1" max="366" value="30" required></label>
          <p class="media-note span-2">À utiliser après réception et vérification du paiement par téléphone.</p>
          <div class="form-actions"><button class="portal-button" type="submit">Confirmer</button></div></form>`);
      }
      if (action === "delete-shop" && window.confirm("Supprimer la boutique ? La suppression peut être refusée si elle possède des commandes historiques. La suspension est préférable.")) {
        const { error } = await client.from("shops").delete().eq("id", id);
        if (error) throw error;
        await refresh();
      }
      if (action === "save-account-role") {
        const role = document.querySelector(`[data-account-role="${id}"]`).value;
        const person = profiles.find((item) => item.id === id);
        const { error } = await client.rpc("admin_update_profile", {
          p_profile_id: id,
          p_role: role,
          p_active: person?.active ?? true
        });
        if (error) throw error;
        await refresh();
      }
      if (action === "toggle-account") {
        const active = button.dataset.active !== "true";
        const person = profiles.find((item) => item.id === id);
        const { error } = await client.rpc("admin_update_profile", {
          p_profile_id: id,
          p_role: person?.role || "customer",
          p_active: active
        });
        if (error) throw error;
        await refresh();
      }
    } catch (error) {
      setNotice(error.message || "Action impossible.", true);
    }
  });

  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    const data = new FormData(form);
    const submit = form.querySelector('[type="submit"]');
    let createdCredentials;
    submit.disabled = true;
    document.querySelector(".modal-error")?.setAttribute("hidden", "");
    try {
      if (form.id === "productForm") {
        const id = form.dataset.id;
        const productShopId = profile.role === "admin" ? String(data.get("shop_id") || "") : shop.id;
        if (!productShopId) throw new Error("Choisissez une boutique pour rattacher le produit.");
        const selectedCategory = categories.find((item) => item.id === data.get("category_id"));
        if (selectedCategory?.shop_id && selectedCategory.shop_id !== productShopId) {
          throw new Error("La catégorie choisie appartient à une autre boutique.");
        }
        const keptPhotos = id ? data.getAll("keep_photos").map(String) : [];
        const photos = [...keptPhotos];
        for (const file of data.getAll("photo_files")) {
          if (!(file instanceof File) || !file.size) continue;
          if (file.size > 10 * 1024 * 1024) throw new Error("Chaque photo doit faire 10 Mo maximum.");
          photos.push(await uploadMediaFile(file, `products/${productShopId}`));
        }
        if (photos.length > 8) throw new Error("Un produit peut contenir au maximum 8 photos.");
        const videoFile = data.get("video_file");
        let videoUrl = data.has("remove_video") ? null : String(data.get("video_url") || "").trim() || null;
        if (videoFile instanceof File && videoFile.size) {
          await validateVideoDuration(videoFile);
          videoUrl = await uploadMediaFile(videoFile, `products/${productShopId}`);
        }
        const record = {
          shop_id: productShopId,
          name: String(data.get("name")).trim(),
          category_id: data.get("category_id") || null,
          price: Number(data.get("price")),
          currency: data.get("currency") === "USD" ? "USD" : "CDF",
          stock: Number(data.get("stock")),
          description: String(data.get("description") || "").trim(),
          photos,
          video_url: videoUrl,
          available: data.has("available"),
          is_new: data.has("is_new")
        };
        const query = id
          ? client.from("products").update(record).eq("id", id)
          : client.from("products").insert(record);
        const { error } = await query;
        if (error) throw error;
      } else if (form.id === "categoryForm") {
        const { error } = await client.from("categories").insert({
          name: String(data.get("name")).trim(),
          description: String(data.get("description") || "").trim(),
          shop_id: shop.id,
          active: true
        });
        if (error) throw error;
      } else if (form.id === "globalCategoryForm") {
        const { error } = await client.from("categories").insert({
          name: String(data.get("name")).trim(),
          description: String(data.get("description") || "").trim(),
          active: true
        });
        if (error) throw error;
      } else if (form.id === "categoryEditForm") {
        const categoryId = form.dataset.id;
        const record = {
          name: String(data.get("name")).trim(),
          description: String(data.get("description") || "").trim(),
          active: data.has("active")
        };
        let query = categoryId
          ? client.from("categories").update(record).eq("id", categoryId)
          : client.from("categories").insert({ ...record, shop_id: profile.role === "admin" ? null : shop.id });
        const { error } = await query;
        if (error) throw error;
      } else if (form.id === "shopSettingsForm") {
        const targetShop = profile.role === "admin"
          ? shops.find((item) => item.id === form.dataset.id)
          : shop;
        if (!targetShop) throw new Error("Boutique introuvable.");
        const logoFile = data.get("logo_file");
        let logoUrl = targetShop.logo_url || null;
        if (logoFile instanceof File && logoFile.size) {
          if (logoFile.size > 10 * 1024 * 1024) throw new Error("Le logo doit faire 10 Mo maximum.");
          logoUrl = await uploadMediaFile(logoFile, `shops/${targetShop.id}`);
        }
        const { error: shopError } = await client.from("shops").update({
          name: String(data.get("name")).trim(),
          description: String(data.get("description") || "").trim(),
          logo_url: logoUrl
        }).eq("id", targetShop.id);
        if (shopError) throw shopError;
        const { error: privateError } = await client.from("shop_private").update({
          owner_name: String(data.get("owner_name")).trim(),
          phone: String(data.get("phone")).trim(),
          email: String(data.get("email") || "").trim() || null,
          address: String(data.get("address") || "").trim()
        }).eq("shop_id", targetShop.id);
        if (privateError) throw privateError;
        const ownerId = targetShop.owner_id;
        if (ownerId) {
          const { error: profileError } = await client.from("profiles").update({
            full_name: String(data.get("owner_name")).trim(),
            phone: String(data.get("phone")).trim()
          }).eq("id", ownerId);
          if (profileError) throw profileError;
        }
        if (ownerId === user.id) {
          profile = { ...profile, full_name: String(data.get("owner_name")).trim(), phone: String(data.get("phone")).trim() };
          document.querySelector("#userLabel").textContent = profile.full_name || "Compte Pléiade";
        }
      } else if (form.id === "profileSettingsForm") {
        const newPassword = String(data.get("new_password") || "");
        const confirmPassword = String(data.get("confirm_password") || "");
        if (newPassword && newPassword !== confirmPassword) throw new Error("Les nouveaux mots de passe ne correspondent pas.");
        if (newPassword && newPassword.length < 8) throw new Error("Le mot de passe doit contenir au moins 8 caractères.");
        const avatarFile = data.get("avatar_file");
        let avatarUrl = data.has("remove_avatar") ? null : profile.avatar_url || null;
        if (avatarFile instanceof File && avatarFile.size) {
          if (avatarFile.size > 10 * 1024 * 1024) throw new Error("La photo de profil doit faire 10 Mo maximum.");
          avatarUrl = await uploadMediaFile(avatarFile, "profile");
        }
        const { error: profileError } = await client.from("profiles").update({
          full_name: String(data.get("full_name")).trim(),
          phone: String(data.get("phone") || "").trim(),
          avatar_url: avatarUrl
        }).eq("id", user.id);
        if (profileError) throw profileError;
        if (newPassword) {
          const { error: passwordError } = await client.auth.updateUser({ password: newPassword });
          if (passwordError) throw passwordError;
        }
        profile = { ...profile, full_name: String(data.get("full_name")).trim(), phone: String(data.get("phone") || "").trim(), avatar_url: avatarUrl };
        document.querySelector("#userLabel").textContent = profile.full_name || profile.email || "Compte Pléiade";
        const avatar = document.querySelector("#userAvatar");
        avatar.src = avatarUrl || "";
        avatar.hidden = !avatarUrl;
      } else if (form.id === "ledgerForm") {
        const id = form.dataset.id || crypto.randomUUID();
        const entry = {
          client_entry_id: id,
          shop_id: shop.id,
          created_by: user.id,
          owner_id: user.id,
          kind: data.get("kind"),
          currency: data.get("currency") === "USD" ? "USD" : "CDF",
          product_id: data.get("kind") === "purchase" ? data.get("product_id") || null : null,
          label: String(data.get("label")).trim(),
          quantity: Number(data.get("quantity")),
          unit_price: Number(data.get("unit_price")),
          amount: Math.round(Number(data.get("quantity")) * Number(data.get("unit_price")) * 100) / 100,
          occurred_on: data.get("occurred_on"),
          notes: String(data.get("notes") || "").trim(),
          pending_action: "upsert",
          sync_status: "pending"
        };
        await saveLocalEntry(entry);
        if (navigator.onLine) await syncLedger();
      } else if (form.id === "shopForm") {
        const { data: created, error } = await client.functions.invoke("admin-create-merchant", {
          body: {
            email: String(data.get("email")).trim(),
            owner_name: String(data.get("owner_name")).trim(),
            phone: String(data.get("phone")).trim(),
            shop_name: String(data.get("shop_name")).trim(),
            address: String(data.get("address") || "").trim(),
            description: String(data.get("description") || "").trim()
          }
        });
        if (error) throw new Error(await edgeFunctionErrorMessage(error));
        createdCredentials = created?.credentials;
        if (!createdCredentials) throw new Error("La création a répondu sans retourner la fiche de connexion.");
      } else if (form.id === "subscriptionForm") {
        const { error } = await client.rpc("admin_extend_shop_subscription", {
          p_shop_id: form.dataset.id,
          p_days: Number(data.get("days"))
        });
        if (error) throw error;
      }
      document.querySelector(".modal-backdrop")?.remove();
      setNotice("Modifications enregistrées.");
      if (createdCredentials) showMerchantCredentials(createdCredentials);
      await refresh();
    } catch (error) {
      const message = error.message || "Enregistrement impossible.";
      setNotice(message, true);
      const modalError = document.querySelector(".modal-error");
      if (modalError) {
        modalError.textContent = message;
        modalError.hidden = false;
      }
    } finally {
      submit.disabled = false;
    }
  });

  document.querySelector("#profileSettings").addEventListener("click", profileSettingsForm);

  document.querySelector("#signOut").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) {
      setNotice(error.message, true);
      return;
    }
    localStorage.removeItem(contextKey);
    window.location.assign("auth.html");
  });

  window.addEventListener("online", async () => {
    if (profile?.role === "merchant" && shop) {
      try {
        await syncLedger();
        await loadLedger();
        setNotice("Connexion rétablie. Les écritures ont été synchronisées.");
        render();
      } catch (error) {
        setNotice(`Synchronisation impossible : ${error.message}`, true);
      }
    }
  });

  async function start() {
    try {
      database = await openLocalDatabase();
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (!data.session) {
        window.location.assign("auth.html");
        return;
      }
      user = data.session.user;
      document.querySelector("#userLabel").textContent = "Chargement du profil…";
      const { data: profileData, error: profileError } = await client.from("profiles")
        .select("id, email, full_name, phone, avatar_url, role, active").eq("id", user.id).single();
      if (profileError) {
        const cached = JSON.parse(localStorage.getItem(contextKey) || "null");
        if (!navigator.onLine && cached?.user_id === user.id) {
          profile = { id: user.id, role: cached.role, active: true };
          shop = cached.shop;
          if (profile.role !== "merchant" || !shop) throw profileError;
        } else {
          throw profileError;
        }
      } else {
        profile = profileData;
      }
      document.querySelector("#userLabel").textContent = profile.full_name || "Compte Pléiade";
      const avatar = document.querySelector("#userAvatar");
      avatar.src = profile.avatar_url || "";
      avatar.hidden = !profile.avatar_url;
      if (!profile.active) throw new Error("Ce compte a été désactivé. Contactez Pléiade Tech.");
      document.querySelector("#roleLabel").textContent = profile.role === "admin" ? "ADMINISTRATION" : "ESPACE BOUTIQUE";
      if (profile.role !== "admin" && profile.role !== "merchant") {
        window.location.assign("index.html");
        return;
      }
      if (profile.role === "admin" && !navigator.onLine) throw new Error("Le tableau de bord administrateur nécessite une connexion Internet.");
      if (profile.role === "merchant" && !navigator.onLine && shop) currentSection = "ledger";
      await refresh();
    } catch (error) {
      setNotice(error.message || "Impossible de charger le tableau de bord.", true);
      content.innerHTML = '<div class="empty-panel">Vérifiez votre connexion ou contactez l’administrateur.</div>';
    }
  }

  start();
})();
