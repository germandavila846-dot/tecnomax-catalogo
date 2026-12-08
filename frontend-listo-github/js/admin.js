/**
 * admin.js
 * Panel administrativo privado para el asesor de ventas.
 * Protegido mediante token de sesión emitido por AuthService.gs (guardado solo en sessionStorage).
 */
import { FRONTEND_CONFIG } from './config.js';
import { postApiAction } from './api.js';
import { escapeHtml, formatPrice } from './validation.js';

const ALLOWED_STATUSES = [
  'Nueva solicitud',
  'Contactado',
  'En negociación',
  'Venta concretada',
  'No concretada'
];

const adminState = {
  token: '',
  username: '',
  orders: [],
  stats: null,
  products: [],
  config: {},
  orderStatusFilter: ''
};

function showAdminToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function getSession() {
  try {
    const raw = sessionStorage.getItem(FRONTEND_CONFIG.ADMIN_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(token, username) {
  sessionStorage.setItem(FRONTEND_CONFIG.ADMIN_SESSION_KEY, JSON.stringify({ token, username }));
}

function clearSession() {
  sessionStorage.removeItem(FRONTEND_CONFIG.ADMIN_SESSION_KEY);
  adminState.token = '';
  adminState.username = '';
}

function showLoginView(message = '') {
  document.getElementById('loginView')?.classList.remove('hidden');
  document.getElementById('dashboardView')?.classList.add('hidden');
  const errEl = document.getElementById('loginError');
  if (errEl) {
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
  }
}

function showDashboardView() {
  document.getElementById('loginView')?.classList.add('hidden');
  document.getElementById('dashboardView')?.classList.remove('hidden');
  const userEl = document.getElementById('adminUsernameLabel');
  if (userEl) userEl.textContent = adminState.username;
}

async function callProtected(action, payload = {}) {
  const res = await postApiAction(action, payload, adminState.token);
  if (!res.ok && res.code === 'UNAUTHORIZED') {
    clearSession();
    showLoginView('Tu sesión expiró. Inicia sesión nuevamente.');
    throw new Error('Sesión expirada.');
  }
  if (!res.ok) {
    throw new Error(res.error || 'Error en operación administrativa.');
  }
  return res.data;
}

function renderStats() {
  const stats = adminState.stats;
  if (!stats) return;
  const sym = adminState.config.simbolo_moneda || '$';
  const cur = adminState.config.moneda || 'USD';

  document.getElementById('kpiTotalOrders').textContent = String(stats.totalSolicitudes || 0);
  document.getElementById('kpiPendingOrders').textContent = String(stats.pendientes || 0);
  document.getElementById('kpiWonOrders').textContent = String(stats.porEstado?.['Venta concretada'] || 0);
  document.getElementById('kpiEstimatedTotal').textContent = formatPrice(stats.totalEstimadoAcumulado || 0, sym, cur);

  const topBody = document.getElementById('topProductsBody');
  if (topBody) {
    if (!stats.topProductos || stats.topProductos.length === 0) {
      topBody.innerHTML = '<tr><td colspan="4">Aún no hay productos solicitados.</td></tr>';
    } else {
      topBody.innerHTML = stats.topProductos
        .map(
          (p) => `
          <tr>
            <td><code>${escapeHtml(p.codigo)}</code></td>
            <td>${escapeHtml(p.nombre)}</td>
            <td>${p.solicitudes}</td>
            <td><strong>${p.unidades}</strong></td>
          </tr>
        `
        )
        .join('');
    }
  }
}

function renderOrdersTable() {
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;
  const sym = adminState.config.simbolo_moneda || '$';
  const cur = adminState.config.moneda || 'USD';

  const list = adminState.orderStatusFilter
    ? adminState.orders.filter((o) => o.estado === adminState.orderStatusFilter)
    : adminState.orders;

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">No hay solicitudes registradas con este filtro.</td></tr>';
    return;
  }

  tbody.innerHTML = list
    .map((o) => {
      const options = ALLOWED_STATUSES.map(
        (st) => `<option value="${escapeHtml(st)}" ${o.estado === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
      ).join('');

      const itemsDetail = (o.detalles || [])
        .map((d) => `<li>${escapeHtml(d.nombre)} (${escapeHtml(d.codigo)}) × ${d.cantidad}</li>`)
        .join('');

      return `
        <tr>
          <td><code>${escapeHtml(o.id)}</code><br><small style="color:var(--color-text-muted);">${escapeHtml(o.fechaHora)}</small></td>
          <td><strong>${escapeHtml(o.nombre)}</strong><br>${escapeHtml(o.telefono)}<br><small>${escapeHtml(o.ciudad)}</small></td>
          <td><ul style="margin:0; padding-left:16px;">${itemsDetail || escapeHtml(o.productosResumen)}</ul></td>
          <td><strong>${escapeHtml(formatPrice(o.totalEstimado, sym, cur))}</strong></td>
          <td>
            <select class="form-control" data-order-status="${escapeHtml(o.id)}" aria-label="Estado de ${escapeHtml(o.id)}">
              ${options}
            </select>
          </td>
          <td>
            <input type="text" class="form-control" data-order-notes="${escapeHtml(o.id)}" value="${escapeHtml(o.observaciones)}" placeholder="Notas de seguimiento" />
          </td>
          <td>
            <button type="button" class="btn btn-primary btn-sm" data-save-order="${escapeHtml(o.id)}">Guardar</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderAdminProductsTable() {
  const tbody = document.getElementById('adminProductsBody');
  if (!tbody) return;
  const sym = adminState.config.simbolo_moneda || '$';
  const cur = adminState.config.moneda || 'USD';

  if (adminState.products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">Aún no hay productos cargados en la hoja PRODUCTOS.</td></tr>';
    return;
  }

  tbody.innerHTML = adminState.products
    .map(
      (p) => `
      <tr>
        <td><code>${escapeHtml(p.codigo)}</code></td>
        <td><strong>${escapeHtml(p.nombre || '')}</strong><br><small>${escapeHtml(p.marca || '')} ${escapeHtml(p.modelo || '')}</small></td>
        <td>${escapeHtml(formatPrice(p.precio, sym, cur))}</td>
        <td>${escapeHtml(p.procesador || 'Pendiente')} / ${escapeHtml(p.ram || 'Pendiente')}</td>
        <td><span class="badge badge-neutral">${escapeHtml(p.disponibilidad || 'Pendiente')}</span></td>
        <td><span class="badge ${p.estadoProducto === 'Activo' ? 'badge-success' : 'badge-danger'}">${escapeHtml(p.estadoProducto)}</span></td>
        <td><button type="button" class="btn btn-secondary btn-sm" data-edit-product="${escapeHtml(p.codigo)}">Editar</button></td>
      </tr>
    `
    )
    .join('');
}

function populateConfigForm() {
  const fields = [
    'nombre_comercial',
    'nombre_asesor',
    'whatsapp_numero',
    'correo_contacto',
    'moneda',
    'simbolo_moneda',
    'ubicacion_base',
    'horario_atencion',
    'mensaje_aviso_independiente'
  ];
  for (const key of fields) {
    const el = document.getElementById('cfg_' + key);
    if (el) el.value = adminState.config[key] || '';
  }
}

async function loadAllAdminData() {
  const [config, dashboard, products] = await Promise.all([
    callProtected('admin.config.get'),
    callProtected('admin.dashboard'),
    callProtected('admin.products.list')
  ]);
  adminState.config = config || {};
  adminState.orders = dashboard.orders || [];
  adminState.stats = dashboard.stats || null;
  adminState.products = products || [];

  renderStats();
  renderOrdersTable();
  renderAdminProductsTable();
  populateConfigForm();
}

function openProductFormModal(product = null) {
  const modal = document.getElementById('productFormModal');
  const title = document.getElementById('productFormTitle');
  const form = document.getElementById('adminProductForm');
  if (!modal || !form) return;

  form.reset();
  title.textContent = product ? `Editar equipo (${product.codigo})` : 'Agregar nuevo equipo';

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val !== null && val !== undefined ? String(val) : '';
  };

  setVal('prod_codigo', product?.codigo || '');
  setVal('prod_nombre', product?.nombre || '');
  setVal('prod_marca', product?.marca || '');
  setVal('prod_modelo', product?.modelo || '');
  setVal('prod_precio', product?.precio ?? '');
  setVal('prod_imagen', product?.imagen || '');
  setVal('prod_procesador', product?.procesador || '');
  setVal('prod_ram', product?.ram || '');
  setVal('prod_almacenamiento', product?.almacenamiento || '');
  setVal('prod_tipoAlmacenamiento', product?.tipoAlmacenamiento || '');
  setVal('prod_graficos', product?.graficos || '');
  setVal('prod_pantalla', product?.pantalla || '');
  setVal('prod_sistemaOperativo', product?.sistemaOperativo || '');
  setVal('prod_categoria', product?.categoria || 'Computadoras');
  setVal('prod_disponibilidad', product?.disponibilidad || 'Disponible');
  setVal('prod_estadoProducto', product?.estadoProducto || 'Activo');
  setVal('prod_descripcion', product?.descripcion || '');
  const feat = document.getElementById('prod_destacado');
  if (feat) feat.checked = Boolean(product?.destacado);

  modal.classList.remove('hidden');
}

function bindAdminEvents() {
  // Login
  document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    const btn = document.getElementById('loginSubmitBtn');
    const username = document.getElementById('loginUser').value.trim();
    const password = document.getElementById('loginPass').value;

    errEl?.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Verificando...';

    try {
      const res = await postApiAction('admin.login', { username, password });
      if (!res.ok) {
        throw new Error(res.error || 'Credenciales incorrectas.');
      }
      adminState.token = res.data.token;
      adminState.username = res.data.username;
      saveSession(adminState.token, adminState.username);
      document.getElementById('loginPass').value = '';
      showDashboardView();
      await loadAllAdminData();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Iniciar sesión';
    }
  });

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try {
      await postApiAction('admin.logout', {}, adminState.token);
    } catch {
      // Ignorar error de red al cerrar sesión
    }
    clearSession();
    showLoginView();
  });

  // Refrescar datos y caché
  document.getElementById('refreshAdminBtn')?.addEventListener('click', async () => {
    try {
      await loadAllAdminData();
      showAdminToast('Datos actualizados desde Google Sheets.');
    } catch (err) {
      showAdminToast(err.message);
    }
  });

  document.getElementById('clearCacheBtn')?.addEventListener('click', async () => {
    try {
      await callProtected('admin.cache.clear');
      showAdminToast('Caché pública sincronizada.');
    } catch (err) {
      showAdminToast(err.message);
    }
  });

  // Navegación por pestañas
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-section').forEach((sec) => {
        sec.classList.toggle('hidden', sec.id !== target);
      });
    });
  });

  // Filtro de estado de solicitudes
  document.getElementById('orderStatusFilter')?.addEventListener('change', (e) => {
    adminState.orderStatusFilter = e.target.value;
    renderOrdersTable();
  });

  // Guardar estado de solicitud y abrir edición de producto
  document.addEventListener('click', async (e) => {
    const saveOrderBtn = e.target.closest('[data-save-order]');
    if (saveOrderBtn) {
      const orderId = saveOrderBtn.dataset.saveOrder;
      const statusSel = document.querySelector(`[data-order-status="${CSS.escape(orderId)}"]`);
      const notesInp = document.querySelector(`[data-order-notes="${CSS.escape(orderId)}"]`);
      saveOrderBtn.disabled = true;
      try {
        await callProtected('admin.updateOrderStatus', {
          orderId,
          estado: statusSel?.value,
          observaciones: notesInp?.value || ''
        });
        showAdminToast(`Solicitud ${orderId} actualizada.`);
        await loadAllAdminData();
      } catch (err) {
        showAdminToast(err.message);
      } finally {
        saveOrderBtn.disabled = false;
      }
      return;
    }

    const editProdBtn = e.target.closest('[data-edit-product]');
    if (editProdBtn) {
      const code = editProdBtn.dataset.editProduct;
      const prod = adminState.products.find((p) => p.codigo === code);
      if (prod) openProductFormModal(prod);
    }
  });

  // Nuevo producto y modal
  document.getElementById('newProductBtn')?.addEventListener('click', () => openProductFormModal(null));
  document.getElementById('closeProductFormModal')?.addEventListener('click', () => {
    document.getElementById('productFormModal')?.classList.add('hidden');
  });

  document.getElementById('adminProductForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveProductBtn');
    btn.disabled = true;
    try {
      const payload = {
        codigo: document.getElementById('prod_codigo').value.trim(),
        nombre: document.getElementById('prod_nombre').value.trim(),
        marca: document.getElementById('prod_marca').value.trim(),
        modelo: document.getElementById('prod_modelo').value.trim(),
        precio: document.getElementById('prod_precio').value.trim(),
        imagen: document.getElementById('prod_imagen').value.trim(),
        procesador: document.getElementById('prod_procesador').value.trim(),
        ram: document.getElementById('prod_ram').value.trim(),
        almacenamiento: document.getElementById('prod_almacenamiento').value.trim(),
        tipoAlmacenamiento: document.getElementById('prod_tipoAlmacenamiento').value.trim(),
        graficos: document.getElementById('prod_graficos').value.trim(),
        pantalla: document.getElementById('prod_pantalla').value.trim(),
        sistemaOperativo: document.getElementById('prod_sistemaOperativo').value.trim(),
        categoria: document.getElementById('prod_categoria').value.trim(),
        disponibilidad: document.getElementById('prod_disponibilidad').value,
        estadoProducto: document.getElementById('prod_estadoProducto').value,
        destacado: document.getElementById('prod_destacado').checked,
        descripcion: document.getElementById('prod_descripcion').value.trim()
      };
      await callProtected('admin.products.save', payload);
      document.getElementById('productFormModal')?.classList.add('hidden');
      showAdminToast('Producto guardado en Google Sheets.');
      await loadAllAdminData();
    } catch (err) {
      showAdminToast(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Guardar configuración comercial
  document.getElementById('adminConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveConfigBtn');
    btn.disabled = true;
    try {
      const payload = {
        nombre_comercial: document.getElementById('cfg_nombre_comercial').value.trim(),
        nombre_asesor: document.getElementById('cfg_nombre_asesor').value.trim(),
        whatsapp_numero: document.getElementById('cfg_whatsapp_numero').value.trim(),
        correo_contacto: document.getElementById('cfg_correo_contacto').value.trim(),
        moneda: document.getElementById('cfg_moneda').value.trim(),
        simbolo_moneda: document.getElementById('cfg_simbolo_moneda').value.trim(),
        ubicacion_base: document.getElementById('cfg_ubicacion_base').value.trim(),
        horario_atencion: document.getElementById('cfg_horario_atencion').value.trim(),
        mensaje_aviso_independiente: document.getElementById('cfg_mensaje_aviso_independiente').value.trim()
      };
      await callProtected('admin.config.save', payload);
      showAdminToast('Configuración comercial guardada.');
      await loadAllAdminData();
    } catch (err) {
      showAdminToast(err.message);
    } finally {
      btn.disabled = false;
    }
  });
}

async function initAdmin() {
  bindAdminEvents();
  const saved = getSession();
  if (!saved || !saved.token) {
    showLoginView();
    return;
  }

  adminState.token = saved.token;
  adminState.username = saved.username;

  try {
    await callProtected('admin.verify');
    showDashboardView();
    await loadAllAdminData();
  } catch {
    showLoginView();
  }
}

document.addEventListener('DOMContentLoaded', initAdmin);
