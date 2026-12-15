/**
 * main.js
 * Orquestador de la tienda pública: carga del catálogo desde Google Sheets,
 * interacción de filtros, ficha técnica, carrito, envío directo a WhatsApp y registro de solicitud.
 */
import { FRONTEND_CONFIG } from './config.js';
import { fetchPublicCatalog, postApiAction } from './api.js';
import { appState, mergeStoreConfig, saveCartToStorage } from './store.js';
import { ADVISOR_CAREER_PROFILES, extractFilterOptions, filterAndSortProducts, recommendProductsByProfile } from './catalog.js?v=20261215c';
import {
  addItemToCart,
  clearCart,
  removeItemFromCart,
  syncCartWithCatalog,
  updateCartItemQuantity
} from './cart.js';
import {
  escapeHtml,
  formatPrice,
  safeImageUrl,
  validateAdvisorField,
  validateAdvisorForm,
  validateCheckoutField,
  validateCheckoutForm,
  validateOptionalClientName,
  validatePriceRange,
  validateSearchQuery
} from './validation.js?v=20261215c';
import {
  buildBudgetAdvisorWhatsAppMessage,
  buildDirectCartWhatsAppMessage,
  buildProductInquiryMessage,
  buildWhatsAppUrl,
  generateCartRequestCode
} from './whatsapp.js?v=20261215c';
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
} from './ui.js?v=20261215c';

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

function setFieldError(inputEl, errorEl, message) {
  if (inputEl) {
    inputEl.classList.add('is-invalid');
    inputEl.setAttribute('aria-invalid', 'true');
  }
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
  }
}

function clearFieldError(inputEl, errorEl) {
  if (inputEl) {
    inputEl.classList.remove('is-invalid');
    inputEl.removeAttribute('aria-invalid');
  }
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }
}

function bindEvents() {
  // Buscador hero y catálogo
  const heroSearchForm = document.getElementById('heroSearchForm');
  const heroSearchInput = document.getElementById('heroSearchInput');
  const heroSearchError = document.getElementById('heroSearchError');
  const filterSearch = document.getElementById('filterSearch');
  const filterSearchError = document.getElementById('filterSearchError');
  const filterMinPrice = document.getElementById('filterMinPrice');
  const filterMaxPrice = document.getElementById('filterMaxPrice');
  const priceRangeError = document.getElementById('priceRangeError');
  const cartQuickClientName = document.getElementById('cartQuickClientName');
  const cartQuickNameError = document.getElementById('cartQuickNameError');

  if (heroSearchForm && heroSearchInput) {
    heroSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const check = validateSearchQuery(heroSearchInput.value, { required: true, minLength: 2, maxLength: 80 });
      if (!check.valid) {
        heroSearchForm.classList.add('is-invalid');
        setFieldError(heroSearchInput, heroSearchError, check.error);
        heroSearchInput.focus();
        return;
      }
      heroSearchForm.classList.remove('is-invalid');
      clearFieldError(heroSearchInput, heroSearchError);
      clearFieldError(filterSearch, filterSearchError);
      appState.filters.search = check.value;
      if (filterSearch) filterSearch.value = check.value;
      refreshView();
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    });

    heroSearchInput.addEventListener('input', () => {
      heroSearchForm.classList.remove('is-invalid');
      clearFieldError(heroSearchInput, heroSearchError);
    });
  }

  if (filterSearch) {
    filterSearch.addEventListener('input', (e) => {
      const check = validateSearchQuery(e.target.value, { required: false, minLength: 1, maxLength: 80 });
      if (!check.valid) {
        setFieldError(filterSearch, filterSearchError, check.error);
        return;
      }
      clearFieldError(filterSearch, filterSearchError);
      appState.filters.search = check.value;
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
    ['sortSelect', 'sortBy']
  ];

  for (const [id, key] of filterBindings) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener('change', (e) => {
      appState.filters[key] = e.target.value;
      refreshView();
    });
  }

  // Validación de rango de precio (mínimo y máximo)
  const handlePriceFilterChange = () => {
    const check = validatePriceRange(filterMinPrice?.value ?? '', filterMaxPrice?.value ?? '');
    if (!check.valid) {
      if (filterMinPrice) {
        filterMinPrice.classList.toggle('is-invalid', check.minInvalid);
        if (check.minInvalid) filterMinPrice.setAttribute('aria-invalid', 'true');
        else filterMinPrice.removeAttribute('aria-invalid');
      }
      if (filterMaxPrice) {
        filterMaxPrice.classList.toggle('is-invalid', check.maxInvalid);
        if (check.maxInvalid) filterMaxPrice.setAttribute('aria-invalid', 'true');
        else filterMaxPrice.removeAttribute('aria-invalid');
      }
      if (priceRangeError) {
        priceRangeError.textContent = check.error;
        priceRangeError.classList.remove('hidden');
      }
      return;
    }

    clearFieldError(filterMinPrice, priceRangeError);
    clearFieldError(filterMaxPrice, null);
    appState.filters.minPrice = check.min;
    appState.filters.maxPrice = check.max;
    refreshView();
  };

  filterMinPrice?.addEventListener('input', handlePriceFilterChange);
  filterMaxPrice?.addEventListener('input', handlePriceFilterChange);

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
    heroSearchForm?.classList.remove('is-invalid');
    clearFieldError(heroSearchInput, heroSearchError);
    clearFieldError(filterSearch, filterSearchError);
    clearFieldError(filterMinPrice, priceRangeError);
    clearFieldError(filterMaxPrice, null);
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

  if (cartQuickClientName) {
    cartQuickClientName.addEventListener('input', () => {
      clearFieldError(cartQuickClientName, cartQuickNameError);
    });
    cartQuickClientName.addEventListener('blur', () => {
      const check = validateOptionalClientName(cartQuickClientName.value);
      if (!check.valid) {
        setFieldError(cartQuickClientName, cartQuickNameError, check.error);
      } else {
        clearFieldError(cartQuickClientName, cartQuickNameError);
      }
    });
  }

  // Envío directo del carrito completo a WhatsApp
  document.getElementById('sendCartWhatsAppBtn')?.addEventListener('click', () => {
    if (appState.cart.length === 0) return;
    const quickNameCheck = validateOptionalClientName(cartQuickClientName?.value || '');
    if (!quickNameCheck.valid) {
      setFieldError(cartQuickClientName, cartQuickNameError, quickNameCheck.error);
      cartQuickClientName?.focus();
      return;
    }
    clearFieldError(cartQuickClientName, cartQuickNameError);
    const quickName = quickNameCheck.value;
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

  const checkoutFieldMap = [
    { key: 'nombre', inputId: 'clientName', errorId: 'clientNameError' },
    { key: 'telefono', inputId: 'clientPhone', errorId: 'clientPhoneError' },
    { key: 'ciudad', inputId: 'clientCity', errorId: 'clientCityError' },
    { key: 'comentarios', inputId: 'clientNotes', errorId: 'clientNotesError' }
  ];

  const clearAllCheckoutFieldErrors = () => {
    for (const item of checkoutFieldMap) {
      clearFieldError(document.getElementById(item.inputId), document.getElementById(item.errorId));
    }
  };

  for (const item of checkoutFieldMap) {
    const inputEl = document.getElementById(item.inputId);
    const errorEl = document.getElementById(item.errorId);
    if (!inputEl) continue;
    inputEl.addEventListener('input', () => {
      clearFieldError(inputEl, errorEl);
    });
    inputEl.addEventListener('blur', () => {
      const msg = validateCheckoutField(item.key, inputEl.value);
      if (msg) {
        setFieldError(inputEl, errorEl, msg);
      } else {
        clearFieldError(inputEl, errorEl);
      }
    });
  }

  // Abrir formulario de solicitud formal (registra en Google Sheets + WhatsApp)
  const checkoutModal = document.getElementById('checkoutModal');
  document.getElementById('openCheckoutBtn')?.addEventListener('click', () => {
    if (appState.cart.length === 0) return;
    const quickNameCheck = validateOptionalClientName(cartQuickClientName?.value || '');
    const clientNameInput = document.getElementById('clientName');
    if (quickNameCheck.valid && quickNameCheck.value && clientNameInput && !clientNameInput.value) {
      clientNameInput.value = quickNameCheck.value;
    }
    cartDrawer?.classList.add('hidden');
    appState.checkoutOpenedAt = Date.now();
    renderCheckoutSummary(appState.cart, appState.config);
    clearAllCheckoutFieldErrors();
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
    clearAllCheckoutFieldErrors();
    if (!check.valid) {
      let firstInvalidEl = null;
      for (const item of checkoutFieldMap) {
        const msg = check.fieldErrors?.[item.key] || '';
        if (msg) {
          const inputEl = document.getElementById(item.inputId);
          const errorEl = document.getElementById(item.errorId);
          setFieldError(inputEl, errorEl, msg);
          if (!firstInvalidEl) firstInvalidEl = inputEl;
        }
      }
      if (errBox) {
        errBox.textContent = check.errors[0];
        errBox.classList.remove('hidden');
      }
      firstInvalidEl?.focus();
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
      clearAllCheckoutFieldErrors();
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

  // Formulario "Asesor de presupuesto y perfiles por carrera"
  const advisorForm = document.getElementById('advisorBudgetForm');
  const advisorResults = document.getElementById('advisorResults');
  const advisorUseSelect = document.getElementById('advisorUse');
  const advisorBudgetInput = document.getElementById('advisorBudget');
  const careerProfileChips = document.getElementById('careerProfileChips');
  const careerProfileHint = document.getElementById('careerProfileHint');
  const advisorFieldMap = [
    { key: 'uso', inputId: 'advisorUse', errorId: 'advisorUseError' },
    { key: 'presupuesto', inputId: 'advisorBudget', errorId: 'advisorBudgetError' },
    { key: 'nombre', inputId: 'advisorName', errorId: 'advisorNameError' },
    { key: 'notas', inputId: 'advisorNotes', errorId: 'advisorNotesError' }
  ];

  const clearAllAdvisorErrors = () => {
    for (const item of advisorFieldMap) {
      clearFieldError(document.getElementById(item.inputId), document.getElementById(item.errorId));
    }
  };

  const syncCareerChipUI = (selectedValue) => {
    careerProfileChips?.querySelectorAll('.career-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.career === selectedValue);
    });
    const matchedProfile = ADVISOR_CAREER_PROFILES.find((p) => p.value === selectedValue);
    if (careerProfileHint) {
      if (matchedProfile) {
        careerProfileHint.textContent = matchedProfile.hint;
        careerProfileHint.classList.remove('hidden');
      } else {
        careerProfileHint.textContent = '';
        careerProfileHint.classList.add('hidden');
      }
    }
  };

  const runAdvisorRecommendation = ({ scrollToResults = true, showNotification = true } = {}) => {
    const formData = {
      uso: advisorUseSelect?.value || '',
      presupuesto: advisorBudgetInput?.value || '',
      metodoPago: document.getElementById('advisorPayment')?.value || '',
      nombre: document.getElementById('advisorName')?.value || '',
      notas: document.getElementById('advisorNotes')?.value || ''
    };

    const check = validateAdvisorForm(formData);
    clearAllAdvisorErrors();
    if (!check.valid) {
      let firstInvalidEl = null;
      for (const item of advisorFieldMap) {
        const msg = check.fieldErrors?.[item.key] || '';
        if (msg) {
          const inputEl = document.getElementById(item.inputId);
          const errorEl = document.getElementById(item.errorId);
          setFieldError(inputEl, errorEl, msg);
          if (!firstInvalidEl) firstInvalidEl = inputEl;
        }
      }
      firstInvalidEl?.focus();
      return;
    }

    const budget = check.parsedBudget;
    const { hasBudget, withinBudget, recommendations } = recommendProductsByProfile(appState.products, {
      uso: formData.uso,
      presupuesto: budget,
      notas: formData.notas.trim(),
      limit: 3
    });

    const suggestedProducts = recommendations.map((r) => r.product);
    const waNumber = appState.config.whatsapp_numero || FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER;
    const summaryMessage = buildBudgetAdvisorWhatsAppMessage(
      {
        nombre: formData.nombre.trim() || 'Cliente del catálogo',
        uso: formData.uso,
        presupuesto: budget,
        metodoPago: formData.metodoPago,
        notas: formData.notas.trim()
      },
      suggestedProducts,
      appState.config
    );
    const waSummaryUrl = buildWhatsAppUrl(waNumber, summaryMessage);

    if (advisorResults) {
      const symbol = appState.config.simbolo_moneda || '$';
      const currency = appState.config.moneda || 'USD';
      const shortCareer = formData.uso.split('/')[0].trim();
      let heading = `Mejores laptops recomendadas para ${shortCareer}:`;
      if (hasBudget) {
        heading = withinBudget
          ? `Recomendación para ${shortCareer} dentro de tu presupuesto (${formatPrice(budget, symbol, currency)}):`
          : `Opciones más cercanas para ${shortCareer} (${formatPrice(budget, symbol, currency)}) — disponibles en cuotas de 3 a 24 meses:`;
      }

      const itemsHtml = recommendations.length > 0
        ? `<div class="advisor-rec-list">${recommendations.map((rec, idx) => {
            const p = rec.product;
            const imgUrl = safeImageUrl(p.imagen, FRONTEND_CONFIG.PLACEHOLDER_IMAGE);
            const waProdUrl = buildWhatsAppUrl(waNumber, buildProductInquiryMessage(p, appState.config));
            return `
              <article class="advisor-rec-card${idx === 0 ? ' is-top' : ''}">
                <div class="advisor-rec-top">
                  <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.nombre)}" class="advisor-rec-thumb" loading="lazy" />
                  <div class="advisor-rec-info">
                    <span class="advisor-rec-badge${idx === 0 ? ' is-top' : ''}">${escapeHtml(rec.badge)}</span>
                    <strong>${escapeHtml(p.nombre)}</strong>
                    <span class="advisor-rec-price">${escapeHtml(formatPrice(p.precio, symbol, currency))}</span>
                    <span class="advisor-rec-meta">${escapeHtml(p.procesador || 'Procesador por confirmar')} · ${escapeHtml(p.ram || 'RAM')} · ${escapeHtml(p.almacenamiento || 'Almacenamiento')}</span>
                  </div>
                </div>
                <p class="advisor-rec-reason">${escapeHtml(rec.reason)}</p>
                <div class="advisor-rec-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="view-product" data-code="${escapeHtml(p.codigo)}">Ver ficha</button>
                  <button type="button" class="btn btn-primary btn-sm" data-action="add-cart" data-code="${escapeHtml(p.codigo)}">Agregar</button>
                  ${waProdUrl ? `<a href="${escapeHtml(waProdUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp-outline btn-sm">Consultar</a>` : ''}
                </div>
              </article>`;
          }).join('')}</div>`
        : '<p class="form-hint" style="margin:0 0 10px;">Por el momento no encontramos equipos con precio cargado; consultame por WhatsApp para cotizarte opciones disponibles.</p>';

      const waBtnHtml = waSummaryUrl
        ? `<a href="${escapeHtml(waSummaryUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-block">¿Querés asesoría adicional? Enviar resumen por WhatsApp</a>`
        : '';

      advisorResults.innerHTML = `<p class="advisor-results-title">${escapeHtml(heading)}</p>${itemsHtml}${waBtnHtml}`;
      advisorResults.classList.remove('hidden');
      if (scrollToResults) {
        advisorResults.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    if (showNotification) {
      showToast(recommendations.length > 0 ? '¡Listo! Aquí tenés tus laptops recomendadas.' : 'Consulta lista para tu asesor.');
    }
  };

  const resetAdvisorSection = () => {
    advisorForm?.reset();
    clearAllAdvisorErrors();
    syncCareerChipUI('');
    document.querySelectorAll('.budget-pill').forEach((b) => b.classList.remove('active'));
    if (advisorResults) {
      advisorResults.innerHTML = '';
      advisorResults.classList.add('hidden');
    }
    showToast('Asesor reiniciado.');
  };

  for (const item of advisorFieldMap) {
    const inputEl = document.getElementById(item.inputId);
    const errorEl = document.getElementById(item.errorId);
    if (!inputEl) continue;
    const clearEvt = inputEl.tagName === 'SELECT' ? 'change' : 'input';
    inputEl.addEventListener(clearEvt, () => {
      clearFieldError(inputEl, errorEl);
      if (item.key === 'uso') {
        syncCareerChipUI(inputEl.value);
      }
    });
    inputEl.addEventListener('blur', () => {
      const msg = validateAdvisorField(item.key, inputEl.value);
      if (msg) setFieldError(inputEl, errorEl, msg);
      else clearFieldError(inputEl, errorEl);
    });
  }

  careerProfileChips?.addEventListener('click', (e) => {
    const chip = e.target.closest('.career-chip[data-career]');
    if (!chip || !advisorUseSelect) return;
    const careerVal = chip.dataset.career || '';
    advisorUseSelect.value = careerVal;
    syncCareerChipUI(careerVal);
    clearFieldError(advisorUseSelect, document.getElementById('advisorUseError'));
    runAdvisorRecommendation({ scrollToResults: true, showNotification: false });
  });

  document.querySelectorAll('.budget-pill[data-budget]').forEach((pill) => {
    pill.addEventListener('click', () => {
      if (!advisorBudgetInput) return;
      advisorBudgetInput.value = pill.dataset.budget || '';
      document.querySelectorAll('.budget-pill').forEach((b) => b.classList.remove('active'));
      pill.classList.add('active');
      clearFieldError(advisorBudgetInput, document.getElementById('advisorBudgetError'));
      if (advisorUseSelect?.value) {
        runAdvisorRecommendation({ scrollToResults: false, showNotification: false });
      }
    });
  });

  document.getElementById('resetAdvisorBtn')?.addEventListener('click', resetAdvisorSection);
  document.getElementById('clearAdvisorFormBtn')?.addEventListener('click', resetAdvisorSection);

  advisorForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    runAdvisorRecommendation({ scrollToResults: true, showNotification: true });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  initStore();
});
