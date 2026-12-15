/**
 * ui.js
 * Renderizado seguro de componentes de la tienda pública.
 * Todo dato proveniente de Google Sheets o del usuario se escapa con escapeHtml().
 */
import { FRONTEND_CONFIG } from './config.js';
import { displayOrPending, escapeHtml, formatPrice, safeImageUrl } from './validation.js';
import { calculateCartTotals } from './cart.js';
import {
  buildAdvisoryMessage,
  buildAvailabilityInquiryMessage,
  buildGeneralInquiryMessage,
  buildOrderWhatsAppMessage,
  buildProductInquiryMessage,
  buildWhatsAppUrl,
  formatWhatsAppDisplay
} from './whatsapp.js';

const WA_ICON_SVG =
  '<svg class="wa-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zm-8.46 18.31h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.88-9.89 9.88zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"/></svg>';

export function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function getAvailabilityBadgeClass(disponibilidad) {
  const val = String(disponibilidad || '').toLowerCase();
  if (val.includes('disponible')) return 'badge-success';
  if (val.includes('agotado')) return 'badge-danger';
  if (val.includes('pedido')) return 'badge-warning';
  return 'badge-neutral';
}

export function renderStoreConfig(config) {
  const advisorName = config.nombre_asesor || FRONTEND_CONFIG.FALLBACK_ADVISOR_NAME;
  const commercialIdentity = `${advisorName} | ${FRONTEND_CONFIG.FALLBACK_ADVISOR_ROLE}`;
  const waNumber = config.whatsapp_numero || FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER;
  const waDisplay = formatWhatsAppDisplay(waNumber) || FRONTEND_CONFIG.FALLBACK_WHATSAPP_DISPLAY;

  const disclaimerEl = document.getElementById('topDisclaimerText');
  if (disclaimerEl) {
    disclaimerEl.textContent = config.mensaje_aviso_independiente || FRONTEND_CONFIG.FALLBACK_DISCLAIMER;
  }
  const footerDisclaimer = document.getElementById('footerDisclaimer');
  if (footerDisclaimer) {
    footerDisclaimer.textContent = config.mensaje_aviso_independiente || FRONTEND_CONFIG.FALLBACK_DISCLAIMER;
  }
  const storeTitle = document.getElementById('footerStoreName');
  if (storeTitle) {
    storeTitle.textContent = commercialIdentity;
  }
  const heroEyebrow = document.getElementById('heroAdvisorBadge');
  if (heroEyebrow) {
    heroEyebrow.textContent = commercialIdentity;
  }

  const contactList = document.getElementById('footerContactList');
  if (contactList) {
    const items = [
      `<li><strong>Asesor:</strong> ${escapeHtml(commercialIdentity)}</li>`
    ];
    if (waDisplay) items.push(`<li><strong>WhatsApp:</strong> ${escapeHtml(waDisplay)}</li>`);
    if (config.correo_contacto) items.push(`<li><strong>Correo:</strong> ${escapeHtml(config.correo_contacto)}</li>`);
    if (config.ubicacion_base) items.push(`<li><strong>Ubicación:</strong> ${escapeHtml(config.ubicacion_base)}</li>`);
    if (config.horario_atencion) items.push(`<li><strong>Horario:</strong> ${escapeHtml(config.horario_atencion)}</li>`);
    contactList.innerHTML = items.join('');
  }

  // Enlaces diferenciados por acción (consulta general vs. solicitud de asesoría)
  const generalUrl = buildWhatsAppUrl(waNumber, buildGeneralInquiryMessage(config));
  const advisoryUrl = buildWhatsAppUrl(waNumber, buildAdvisoryMessage(config));

  ['headerWhatsAppBtn', 'floatingWhatsAppBtn', 'footerWhatsAppBtn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    if (generalUrl) {
      btn.href = generalUrl;
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  });

  ['heroAdvisoryBtn', 'benefitsAdvisoryBtn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    if (advisoryUrl) {
      btn.href = advisoryUrl;
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  });
}

export function renderCategoryChips(categories, activeCategory) {
  const container = document.getElementById('categoryChips');
  if (!container) return;

  const chips = [
    `<button type="button" class="chip ${activeCategory === '' ? 'active' : ''}" data-category="">Todas</button>`
  ];
  for (const cat of categories) {
    const active = activeCategory === cat ? 'active' : '';
    chips.push(
      `<button type="button" class="chip ${active}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    );
  }
  container.innerHTML = chips.join('');
}

export function populateSelectOptions(selectId, values, currentValue, defaultLabel) {
  const select = document.getElementById(selectId);
  if (!select) return;
  const options = [`<option value="">${escapeHtml(defaultLabel)}</option>`];
  for (const val of values) {
    const selected = val === currentValue ? 'selected' : '';
    options.push(`<option value="${escapeHtml(val)}" ${selected}>${escapeHtml(val)}</option>`);
  }
  select.innerHTML = options.join('');
}

function createProductCardHtml(product, config, priority = false) {
  const imgUrl = safeImageUrl(product.imagen, FRONTEND_CONFIG.PLACEHOLDER_IMAGE);
  const priceText = formatPrice(product.precio, config.simbolo_moneda, config.moneda);
  const hasPrice = typeof product.precio === 'number';
  const availClass = getAvailabilityBadgeClass(product.disponibilidad);

  return `
    <article class="product-card">
      <div class="product-media">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(displayOrPending(product.nombre))}" width="640" height="536" decoding="async" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} />
        <div class="product-badges">
          <span class="badge ${availClass}">${escapeHtml(displayOrPending(product.disponibilidad))}</span>
          ${product.destacado ? '<span class="badge badge-info">Destacado</span>' : ''}
        </div>
      </div>
      <div class="product-body">
        <span class="product-brand">${escapeHtml(displayOrPending(product.marca))} · ${escapeHtml(displayOrPending(product.codigo))}</span>
        <h3 class="product-title">${escapeHtml(displayOrPending(product.nombre))}</h3>
        <ul class="product-specs-mini">
          <li><strong>CPU:</strong> ${escapeHtml(displayOrPending(product.procesador))}</li>
          <li><strong>RAM:</strong> ${escapeHtml(displayOrPending(product.ram))}</li>
          <li><strong>Almacenamiento:</strong> ${escapeHtml(displayOrPending(product.almacenamiento))}${product.tipoAlmacenamiento ? ' (' + escapeHtml(product.tipoAlmacenamiento) + ')' : ''}</li>
        </ul>
        <div class="product-footer">
          <div class="${hasPrice ? 'product-price' : 'product-price-pending'}">${escapeHtml(priceText)}</div>
          <div class="product-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="view-product" data-code="${escapeHtml(product.codigo)}">Ver ficha</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="add-cart" data-code="${escapeHtml(product.codigo)}">Agregar</button>
          </div>
        </div>
      </div>
    </article>
  `;
}

export function renderFeaturedProducts(products, config) {
  const section = document.getElementById('destacados');
  const grid = document.getElementById('featuredGrid');
  if (!section || !grid) return;

  const featured = products.filter((p) => p.destacado).slice(0, 4);
  if (featured.length === 0) {
    section.classList.add('hidden');
    return;
  }
  section.classList.remove('hidden');
  grid.innerHTML = featured.map((p, idx) => createProductCardHtml(p, config, idx < 2)).join('');
}

export function renderCatalogGrid(products, config, loading, error, visibleLimit = 12) {
  const grid = document.getElementById('catalogGrid');
  const countEl = document.getElementById('catalogCount');
  if (!grid || !countEl) return;

  if (loading) {
    countEl.textContent = 'Cargando catálogo...';
    grid.innerHTML = '<div class="empty-state"><h3>Consultando inventario...</h3><p>Conectando con el catálogo actualizado.</p></div>';
    return;
  }

  if (error) {
    countEl.textContent = 'Catálogo no disponible';
    grid.innerHTML = `<div class="empty-state"><h3>No se pudo cargar el catálogo</h3><p>${escapeHtml(error)}</p></div>`;
    return;
  }

  countEl.textContent = `${products.length} ${products.length === 1 ? 'equipo encontrado' : 'equipos encontrados'}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>No hay equipos que coincidan con tu búsqueda</h3>
        <p>Ajusta los filtros aplicados o verifica que el catálogo tenga equipos activos en Google Sheets.</p>
      </div>
    `;
    return;
  }

  const limit = typeof visibleLimit === 'number' && visibleLimit > 0 ? visibleLimit : products.length;
  const visibleProducts = products.slice(0, limit);
  const remaining = products.length - visibleProducts.length;
  const cardsHtml = visibleProducts.map((p, idx) => createProductCardHtml(p, config, idx < 2)).join('');
  const loadMoreHtml = remaining > 0
    ? `<div class="catalog-load-more"><button type="button" id="loadMoreProductsBtn" class="btn btn-secondary">Ver más equipos (${remaining} restantes)</button></div>`
    : '';
  grid.innerHTML = cardsHtml + loadMoreHtml;
}

export function renderProductDetailModal(product, config) {
  const modal = document.getElementById('productModal');
  const titleEl = document.getElementById('productModalTitle');
  const bodyEl = document.getElementById('productModalBody');
  if (!modal || !titleEl || !bodyEl) return;

  const imgUrl = safeImageUrl(product.imagen, FRONTEND_CONFIG.PLACEHOLDER_IMAGE);
  const priceText = formatPrice(product.precio, config.simbolo_moneda, config.moneda);
  const waNumber = config.whatsapp_numero || FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER;
  const waInfoUrl = buildWhatsAppUrl(waNumber, buildProductInquiryMessage(product, config));
  const waAvailUrl = buildWhatsAppUrl(waNumber, buildAvailabilityInquiryMessage(product, config));

  titleEl.textContent = displayOrPending(product.nombre);

  bodyEl.innerHTML = `
    <div class="detail-grid">
      <div>
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(displayOrPending(product.nombre))}" style="width:100%; border-radius:12px; border:1px solid var(--color-border);" />
        <div style="margin-top:14px; display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <span class="badge ${getAvailabilityBadgeClass(product.disponibilidad)}">${escapeHtml(displayOrPending(product.disponibilidad))}</span>
            <span class="badge badge-neutral">Código: ${escapeHtml(displayOrPending(product.codigo))}</span>
          </div>
          <div class="${typeof product.precio === 'number' ? 'product-price' : 'product-price-pending'}">${escapeHtml(priceText)}</div>
          <p style="margin:0; font-size:13px; color:var(--color-text-muted);">
            Precio y disponibilidad referenciales, sujetos a confirmación directa con ${escapeHtml(config.nombre_asesor || FRONTEND_CONFIG.FALLBACK_ADVISOR_NAME)}.
          </p>
          <div class="detail-conditions-box">
            <div><strong>Garantía:</strong> 3 meses en taller TECNOMAX, con factura.</div>
            <div><strong>Formas de pago:</strong> Efectivo, transferencia, tarjeta de crédito y cuotas de 3 a 24 meses según plazo.</div>
          </div>
          <button type="button" class="btn btn-primary btn-block" data-action="add-cart" data-code="${escapeHtml(product.codigo)}">
            Agregar al carrito
          </button>
          <div class="detail-wa-actions">
            ${waInfoUrl
              ? `<a href="${escapeHtml(waInfoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm btn-block">${WA_ICON_SVG} Consultar información</a>`
              : `<button type="button" class="btn btn-secondary btn-sm btn-block" disabled>WhatsApp no disponible</button>`
            }
            ${waAvailUrl
              ? `<a href="${escapeHtml(waAvailUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp-outline btn-sm btn-block">${WA_ICON_SVG} Disponibilidad</a>`
              : ''
            }
          </div>
        </div>
      </div>
      <div>
        <h3 style="margin:0 0 8px; font-size:16px;">Descripción comercial</h3>
        <p style="margin:0 0 16px; color:var(--color-text-secondary); font-size:14px;">
          ${escapeHtml(displayOrPending(product.descripcion))}
        </p>
        <h3 style="margin:0 0 6px; font-size:16px;">Especificaciones técnicas</h3>
        <table class="specs-table">
          <tbody>
            <tr><th>Marca</th><td>${escapeHtml(displayOrPending(product.marca))}</td></tr>
            <tr><th>Modelo</th><td>${escapeHtml(displayOrPending(product.modelo))}</td></tr>
            <tr><th>Categoría</th><td>${escapeHtml(displayOrPending(product.categoria))}</td></tr>
            <tr><th>Procesador</th><td>${escapeHtml(displayOrPending(product.procesador))}</td></tr>
            <tr><th>Memoria RAM</th><td>${escapeHtml(displayOrPending(product.ram))}</td></tr>
            <tr><th>Almacenamiento</th><td>${escapeHtml(displayOrPending(product.almacenamiento))}</td></tr>
            <tr><th>Tipo de almacenamiento</th><td>${escapeHtml(displayOrPending(product.tipoAlmacenamiento))}</td></tr>
            <tr><th>Tarjeta gráfica</th><td>${escapeHtml(displayOrPending(product.graficos))}</td></tr>
            <tr><th>Tamaño de pantalla</th><td>${escapeHtml(displayOrPending(product.pantalla))}</td></tr>
            <tr><th>Sistema operativo</th><td>${escapeHtml(displayOrPending(product.sistemaOperativo))}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
}

export function renderCartDrawer(cart, config) {
  const badgeEl = document.getElementById('cartBadge');
  const bodyEl = document.getElementById('cartBody');
  const subtotalEl = document.getElementById('cartSubtotal');
  const totalEl = document.getElementById('cartTotal');
  const pendingNoteEl = document.getElementById('cartPendingNote');
  const checkoutBtn = document.getElementById('openCheckoutBtn');
  const directWaBtn = document.getElementById('sendCartWhatsAppBtn');
  const clearBtn = document.getElementById('clearCartBtn');

  const totals = calculateCartTotals(cart);
  if (badgeEl) badgeEl.textContent = String(totals.totalItems);

  if (cart.length === 0) {
    if (bodyEl) {
      bodyEl.innerHTML = '<div class="empty-state"><h3>Tu carrito está vacío</h3><p>Agrega equipos del catálogo para preparar tu solicitud de compra.</p></div>';
    }
    if (subtotalEl) subtotalEl.textContent = formatPrice(0, config.simbolo_moneda, config.moneda);
    if (totalEl) totalEl.textContent = formatPrice(0, config.simbolo_moneda, config.moneda);
    if (pendingNoteEl) pendingNoteEl.classList.add('hidden');
    if (checkoutBtn) checkoutBtn.disabled = true;
    if (directWaBtn) directWaBtn.disabled = true;
    if (clearBtn) clearBtn.disabled = true;
    return;
  }

  if (bodyEl) {
    bodyEl.innerHTML = cart
      .map((item) => {
        const unitText = formatPrice(item.precio, config.simbolo_moneda, config.moneda);
        const lineSubtotal =
          typeof item.precio === 'number'
            ? formatPrice(item.precio * item.cantidad, config.simbolo_moneda, config.moneda)
            : 'Pendiente';

        return `
          <div class="cart-item">
            <div>
              <p class="cart-item-title">${escapeHtml(item.nombre)}</p>
              <div class="cart-item-meta">${escapeHtml(item.codigo)} · Unitario: ${escapeHtml(unitText)}</div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" data-cart-action="dec" data-code="${escapeHtml(item.codigo)}" aria-label="Reducir cantidad">−</button>
                <span>${item.cantidad}</span>
                <button type="button" class="qty-btn" data-cart-action="inc" data-code="${escapeHtml(item.codigo)}" aria-label="Aumentar cantidad">+</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-cart-action="remove" data-code="${escapeHtml(item.codigo)}">Eliminar</button>
              </div>
            </div>
            <div style="text-align:right; font-weight:700; font-size:13.5px; white-space:nowrap;">
              ${escapeHtml(lineSubtotal)}
            </div>
          </div>
        `;
      })
      .join('');
  }

  const totalText =
    totals.hasPendingPrices && totals.totalEstimado === 0
      ? 'Pendiente de confirmación'
      : formatPrice(totals.totalEstimado, config.simbolo_moneda, config.moneda);

  if (subtotalEl) subtotalEl.textContent = totalText;
  if (totalEl) totalEl.textContent = totalText;
  if (pendingNoteEl) {
    pendingNoteEl.classList.toggle('hidden', !totals.hasPendingPrices);
  }
  if (checkoutBtn) checkoutBtn.disabled = false;
  if (directWaBtn) directWaBtn.disabled = false;
  if (clearBtn) clearBtn.disabled = false;
}

export function renderCheckoutSummary(cart, config) {
  const container = document.getElementById('checkoutItemsSummary');
  if (!container) return;
  const totals = calculateCartTotals(cart);
  const rows = cart
    .map((item) => {
      const sub =
        typeof item.precio === 'number'
          ? formatPrice(item.precio * item.cantidad, config.simbolo_moneda, config.moneda)
          : 'Pendiente';
      return `<li><strong>${escapeHtml(item.nombre)}</strong> (${escapeHtml(item.codigo)}) — Cant: ${item.cantidad} · Subtotal: ${escapeHtml(sub)}</li>`;
    })
    .join('');

  const totalStr =
    totals.hasPendingPrices && totals.totalEstimado === 0
      ? 'Pendiente de confirmación'
      : formatPrice(totals.totalEstimado, config.simbolo_moneda, config.moneda);

  container.innerHTML = `
    <ul style="margin:0 0 10px; padding-left:18px; font-size:13.5px;">${rows}</ul>
    <div style="font-weight:700; color:var(--color-primary);">Total estimado: ${escapeHtml(totalStr)}</div>
  `;
}

export function renderOrderConfirmation(order, config) {
  const modal = document.getElementById('confirmationModal');
  const body = document.getElementById('confirmationBody');
  if (!modal || !body) return;

  const waNumber = config.whatsapp_numero || FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER;
  const waMessage = buildOrderWhatsAppMessage(order, config);
  const waUrl = buildWhatsAppUrl(waNumber, waMessage);

  const itemsHtml = (order.items || [])
    .map((it) => {
      const subVal =
        typeof it.subtotal === 'number'
          ? it.subtotal
          : typeof it.precioUnitario === 'number'
            ? it.precioUnitario * it.cantidad
            : null;
      return `
      <tr>
        <td>${escapeHtml(it.nombre)}<br><small style="color:var(--color-text-muted);">${escapeHtml(it.modelo)}</small></td>
        <td>${it.cantidad}</td>
        <td>${escapeHtml(formatPrice(it.precioUnitario, config.simbolo_moneda, config.moneda))}</td>
        <td>${escapeHtml(formatPrice(subVal, config.simbolo_moneda, config.moneda))}</td>
      </tr>
    `;
    })
    .join('');

  const totalText =
    order.tienePrecioPendiente && (!order.totalEstimado || order.totalEstimado === 0)
      ? 'Pendiente de confirmación'
      : formatPrice(order.totalEstimado, config.simbolo_moneda, config.moneda);

  body.innerHTML = `
    <div class="alert alert-success" style="margin-bottom:16px;">
      Tu solicitud fue registrada correctamente. Este envío representa una <strong>solicitud pendiente de confirmación</strong> con ${escapeHtml(config.nombre_asesor || FRONTEND_CONFIG.FALLBACK_ADVISOR_NAME)} (no procesa pagos automáticos).
    </div>
    <p style="margin:0 0 6px;"><strong>Número de solicitud:</strong> <code>${escapeHtml(order.id)}</code></p>
    <p style="margin:0 0 6px;"><strong>Cliente:</strong> ${escapeHtml(order.nombre)} · <strong>Teléfono:</strong> ${escapeHtml(order.telefono)}</p>
    <p style="margin:0 0 14px;"><strong>Ciudad/Municipio:</strong> ${escapeHtml(order.ciudad)}</p>

    <table class="specs-table" style="margin-bottom:14px;">
      <thead>
        <tr><th>Equipo</th><th>Cant.</th><th>Precio unit.</th><th>Subtotal</th></tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>

    <p style="font-size:17px; font-weight:800; color:var(--color-primary); margin:0 0 18px;">
      Total estimado: ${escapeHtml(totalText)}
    </p>

    <div style="display:flex; flex-direction:column; gap:10px;">
      ${waUrl
        ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-lg btn-block">${WA_ICON_SVG} Enviar solicitud por WhatsApp</a>`
        : `<div class="alert alert-info">Comparte tu número de solicitud (<code>${escapeHtml(order.id)}</code>) directamente con tu asesor.</div>`
      }
      <button type="button" class="btn btn-secondary btn-block" id="closeConfirmationDoneBtn">Volver al catálogo</button>
    </div>
  `;

  modal.classList.remove('hidden');
}
