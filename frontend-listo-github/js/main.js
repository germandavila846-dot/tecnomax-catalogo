/**
 * main.js
 * Orquestador de la tienda pública: carga del catálogo desde Google Sheets,
 * interacción de filtros, ficha técnica, carrito, envío directo a WhatsApp y registro de solicitud.
 */
import { FRONTEND_CONFIG } from './config.js';
import { fetchPublicCatalog, postApiAction } from './api.js';
import { appState, mergeStoreConfig, saveCartToStorage } from './store.js';
import { extractFilterOptions, filterAndSortProducts } from './catalog.js';
import {
  addItemToCart,
  clearCart,
  removeItemFromCart,
  syncCartWithCatalog,
  updateCartItemQuantity
} from './cart.js';
import { validateCheckoutForm } from './validation.js';
import { buildDirectCartWhatsAppMessage, buildWhatsAppUrl, generateCartRequestCode } from './whatsapp.js';
import {
  populateSelectOptions,
  renderCartDrawer,
  renderCatalogGrid,
  renderCategoryChips,
  renderCheckoutSummary,
  renderFeaturedProducts,
  renderOrderConfirmation,
  renderProductDetailModal,
  renderStoreConfig,
  showToast
} from './ui.js';

function refreshView() {
  const options = extractFilterOptions(appState.products);
  renderCategoryChips(options.categorias, appState.filters.categoria);
  populateSelectOptions('filterBrand', options.marcas, appState.filters.marca, 'Todas las marcas');
  populateSelectOptions('filterCpu', options.procesadores, appState.filters.procesador, 'Todos los procesadores');
  populateSelectOptions('filterRam', options.rams, appState.filters.ram, 'Toda la RAM');
  populateSelectOptions('filterStorage', options.almacenamientos, appState.filters.almacenamiento, 'Todo almacenamiento');
  populateSelectOptions('filterAvailability', options.disponibilidades, appState.filters.disponibilidad, 'Toda disponibilidad');

  const filtered = filterAndSortProducts(appState.products, appState.filters);
  renderFeaturedProducts(appState.products, appState.config);
  renderCatalogGrid(filtered, appState.config, appState.loading, appState.error, appState.visibleLimit);
  renderCartDrawer(appState.cart, appState.config);
}

const CATALOG_CACHE_KEY = 'tecnomax_catalog_cache_v1';
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;

function loadCachedCatalog() {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.products)) return null;
    if (Date.now() - (parsed.savedAt || 0) > CATALOG_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCachedCatalog(products, config) {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      products,
      config
    }));
  } catch {
    // Ignorar límites de almacenamiento
  }
}

async function initStore() {
  const cached = loadCachedCatalog();
  if (cached) {
    appState.products = cached.products;
    appState.config = mergeStoreConfig(appState.config, cached.config || {});
    appState.cart = syncCartWithCatalog(appState.cart, appState.products);
    appState.loading = false;
    appState.error = null;
  }
  renderStoreConfig(appState.config);
  refreshView();

  try {
    const data = await fetchPublicCatalog();
    const freshProducts = Array.isArray(data.products) ? data.products : [];
    appState.products = freshProducts;
    appState.config = mergeStoreConfig(appState.config, data.config || {});
    appState.cart = syncCartWithCatalog(appState.cart, appState.products);
    saveCartToStorage(appState.cart);
    saveCachedCatalog(freshProducts, data.config || {});
    appState.error = null;
  } catch (err) {
    if (!cached) {
      appState.error = err.message || 'Error al cargar el catálogo.';
    }
  } finally {
    appState.loading = false;
    renderStoreConfig(appState.config);
    refreshView();
  }
}

function bindEvents() {
  // Buscador hero y catálogo
  const heroSearchForm = document.getElementById('heroSearchForm');
  const heroSearchInput = document.getElementById('heroSearchInput');
  const filterSearch = document.getElementById('filterSearch');

  if (heroSearchForm && heroSearchInput) {
    heroSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      appState.filters.search = heroSearchInput.value.trim();
      if (filterSearch) filterSearch.value = appState.filters.search;
      refreshView();
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (filterSearch) {
    filterSearch.addEventListener('input', (e) => {
      appState.filters.search = e.target.value.trim();
      refreshView();
    });
  }


  // Paginación progresiva ("Ver más equipos")
  document.getElementById('catalogGrid')?.addEventListener('click', (e) => {
    if (e.target.closest('#loadMoreProductsBtn')) {
      appState.visibleLimit += 12;
      refreshView();
    }
  });

  // Categorías
  document.getElementById('categoryChips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    appState.filters.categoria = btn.dataset.category || '';
    refreshView();
  });

  // Filtros laterales y ordenamiento
  const filterBindings = [
    ['filterBrand', 'marca'],
    ['filterCpu', 'procesador'],
    ['filterRam', 'ram'],
    ['filterStorage', 'almacenamiento'],
    ['filterAvailability', 'disponibilidad'],
    ['filterMinPrice', 'minPrice'],
    ['filterMaxPrice', 'maxPrice'],
    ['sortSelect', 'sortBy']
  ];

  for (const [id, key] of filterBindings) {
    const el = document.getElementById(id);
    if (!el) continue;
    const evt = el.tagName === 'INPUT' ? 'input' : 'change';
    el.addEventListener(evt, (e) => {
      appState.filters[key] = e.target.value;
      refreshView();
    });
  }

  document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
    appState.filters = {
      search: '',
      categoria: '',
      marca: '',
      procesador: '',
      ram: '',
      almacenamiento: '',
      disponibilidad: '',
      minPrice: '',
      maxPrice: '',
      sortBy: 'featured'
    };
    if (heroSearchInput) heroSearchInput.value = '';
    if (filterSearch) filterSearch.value = '';
    ['filterMinPrice', 'filterMaxPrice'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const sortEl = document.getElementById('sortSelect');
    if (sortEl) sortEl.value = 'featured';
    refreshView();
  });

  // Delegación global de acciones en tarjetas y ficha técnica
  document.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const action = actionBtn.dataset.action;
      const code = actionBtn.dataset.code;
      const product = appState.products.find((p) => p.codigo === code);
      if (!product) return;

      if (action === 'view-product') {
        renderProductDetailModal(product, appState.config);
      } else if (action === 'add-cart') {
        appState.cart = addItemToCart(appState.cart, product, 1);
        saveCartToStorage(appState.cart);
        renderCartDrawer(appState.cart, appState.config);
        showToast(`"${product.nombre}" agregado al carrito.`);
      }
      return;
    }

    const cartActionBtn = e.target.closest('[data-cart-action]');
    if (cartActionBtn) {
      const act = cartActionBtn.dataset.cartAction;
      const code = cartActionBtn.dataset.code;
      const current = appState.cart.find((i) => i.codigo === code);
      if (!current) return;

      if (act === 'inc') {
        appState.cart = updateCartItemQuantity(appState.cart, code, current.cantidad + 1);
      } else if (act === 'dec') {
        appState.cart = updateCartItemQuantity(appState.cart, code, current.cantidad - 1);
      } else if (act === 'remove') {
        appState.cart = removeItemFromCart(appState.cart, code);
      }
      saveCartToStorage(appState.cart);
      renderCartDrawer(appState.cart, appState.config);
      return;
    }

    if (e.target.id === 'closeConfirmationDoneBtn') {
      document.getElementById('confirmationModal')?.classList.add('hidden');
    }
  });

  // Drawer de carrito
  const cartDrawer = document.getElementById('cartDrawer');
  document.getElementById('openCartBtn')?.addEventListener('click', () => {
    renderCartDrawer(appState.cart, appState.config);
    cartDrawer?.classList.remove('hidden');
  });

  ['closeCartBtn', 'continueShoppingBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      cartDrawer?.classList.add('hidden');
    });
  });

  document.getElementById('clearCartBtn')?.addEventListener('click', () => {
    appState.cart = clearCart();
    saveCartToStorage(appState.cart);
    renderCartDrawer(appState.cart, appState.config);
    showToast('Carrito vaciado.');
  });

  // Envío directo del carrito completo a WhatsApp
  document.getElementById('sendCartWhatsAppBtn')?.addEventListener('click', () => {
    if (appState.cart.length === 0) return;
    const quickName = document.getElementById('cartQuickClientName')?.value.trim() || '';
    const waNumber = appState.config.whatsapp_numero || FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER;
    const requestCode = generateCartRequestCode();
    const message = buildDirectCartWhatsAppMessage(
      appState.cart,
      { clientName: quickName, requestCode },
      appState.config
    );
    const waUrl = buildWhatsAppUrl(waNumber, message);
    if (!waUrl) {
      showToast('Número de WhatsApp no disponible.');
      return;
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast(`Solicitud ${requestCode} lista en WhatsApp.`);
  });

  // Abrir formulario de solicitud formal (registra en Google Sheets + WhatsApp)
  const checkoutModal = document.getElementById('checkoutModal');
  document.getElementById('openCheckoutBtn')?.addEventListener('click', () => {
    if (appState.cart.length === 0) return;
    const quickName = document.getElementById('cartQuickClientName')?.value.trim() || '';
    const clientNameInput = document.getElementById('clientName');
    if (quickName && clientNameInput && !clientNameInput.value) {
      clientNameInput.value = quickName;
    }
    cartDrawer?.classList.add('hidden');
    appState.checkoutOpenedAt = Date.now();
    renderCheckoutSummary(appState.cart, appState.config);
    const errBox = document.getElementById('checkoutError');
    if (errBox) errBox.classList.add('hidden');
    checkoutModal?.classList.remove('hidden');
  });

  // Cerrar modales
  document.getElementById('closeProductModal')?.addEventListener('click', () => {
    document.getElementById('productModal')?.classList.add('hidden');
  });
  document.getElementById('closeCheckoutModal')?.addEventListener('click', () => {
    checkoutModal?.classList.add('hidden');
  });
  document.getElementById('closeConfirmationModal')?.addEventListener('click', () => {
    document.getElementById('confirmationModal')?.classList.add('hidden');
  });

  // Envío del formulario de solicitud formal
  const checkoutForm = document.getElementById('checkoutForm');
  checkoutForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('checkoutError');
    const submitBtn = document.getElementById('submitOrderBtn');

    const formData = {
      nombre: document.getElementById('clientName')?.value || '',
      telefono: document.getElementById('clientPhone')?.value || '',
      ciudad: document.getElementById('clientCity')?.value || '',
      comentarios: document.getElementById('clientNotes')?.value || '',
      website: document.getElementById('hpWebsite')?.value || ''
    };

    const check = validateCheckoutForm(formData, appState.cart);
    if (!check.valid) {
      if (errBox) {
        errBox.textContent = check.errors[0];
        errBox.classList.remove('hidden');
      }
      return;
    }

    if (errBox) errBox.classList.add('hidden');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Registrando solicitud...';
    }

    try {
      const payload = {
        ...formData,
        formElapsedMs: Date.now() - appState.checkoutOpenedAt,
        items: appState.cart.map((item) => ({ codigo: item.codigo, cantidad: item.cantidad }))
      };
      const res = await postApiAction('createOrder', payload);
      if (!res.ok) {
        throw new Error(res.error || 'No se pudo registrar tu solicitud.');
      }

      appState.cart = clearCart();
      saveCartToStorage(appState.cart);
      renderCartDrawer(appState.cart, appState.config);
      checkoutForm.reset();
      checkoutModal?.classList.add('hidden');
      renderOrderConfirmation(res.data, appState.config);
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || 'Ocurrió un error al registrar tu solicitud.';
        errBox.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Confirmar y generar solicitud';
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  initStore();
});
