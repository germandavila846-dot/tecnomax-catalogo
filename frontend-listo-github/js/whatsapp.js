/**
 * whatsapp.js
 * Construcción de mensajes comerciales estructurados según acción y enlaces seguros a WhatsApp (wa.me).
 */
import { calculateCartTotals } from './cart.js';
import { displayOrPending, formatPrice } from './validation.js';

/**
 * Limpia el número de WhatsApp dejando solo dígitos internacionales.
 * @param {string} rawPhone
 * @returns {string}
 */
export function normalizeWhatsAppNumber(rawPhone) {
  return String(rawPhone || '').replace(/\D/g, '');
}

/**
 * Formatea el número de WhatsApp para mostrarlo legible (ej. +505 7669-2702).
 * @param {string} rawPhone
 * @returns {string}
 */
export function formatWhatsAppDisplay(rawPhone) {
  const digits = normalizeWhatsAppNumber(rawPhone);
  if (digits.length === 11 && digits.startsWith('505')) {
    return `+${digits.slice(0, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  return digits ? `+${digits}` : '';
}

/**
 * Genera un código único de solicitud para envíos directos desde el carrito.
 * @param {Date} [now]
 * @returns {string}
 */
export function generateCartRequestCode(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SOL-${y}${m}${d}-${rand}`;
}

/**
 * 1. Mensaje para solicitud formal registrada (incluye subtotal por producto y total estimado).
 * @param {Object} order Objeto de pedido confirmado por el backend
 * @param {{simbolo_moneda?: string, moneda?: string, nombre_asesor?: string}} config
 * @returns {string}
 */
export function buildOrderWhatsAppMessage(order, config = {}) {
  const symbol = config.simbolo_moneda || '$';
  const currency = config.moneda || 'USD';
  const advisor = config.nombre_asesor || 'Germán Sequeira';

  const productBlocks = (order.items || []).map((item, idx) => {
    const unitNum = typeof item.precioUnitario === 'number' ? item.precioUnitario : item.precio;
    const priceText = formatPrice(unitNum, symbol, currency);
    const subtotalNum =
      typeof item.subtotal === 'number'
        ? item.subtotal
        : typeof unitNum === 'number'
          ? Math.round(unitNum * item.cantidad * 100) / 100
          : null;
    const subtotalText = formatPrice(subtotalNum, symbol, currency);

    return [
      `${idx + 1}. ${item.nombre || displayOrPending(item.codigo)}`,
      `Modelo: ${displayOrPending(item.modelo)}`,
      `Cantidad: ${item.cantidad}`,
      `Precio unitario: ${priceText}`,
      `Subtotal: ${subtotalText}`
    ].join('\n');
  });

  const totalText =
    order.tienePrecioPendiente && (!order.totalEstimado || order.totalEstimado === 0)
      ? 'Pendiente de confirmación'
      : `${formatPrice(order.totalEstimado, symbol, currency)}${order.tienePrecioPendiente ? ' (algunos equipos pendientes de precio)' : ''}`;

  const lines = [
    `Hola ${advisor}, estoy interesado en realizar una consulta sobre los siguientes equipos:`,
    '',
    `Número de solicitud: ${order.id}`
  ];

  if (order.nombre && String(order.nombre).trim() !== '') {
    lines.push(`Cliente: ${String(order.nombre).trim()}`);
  }
  if (order.telefono && String(order.telefono).trim() !== '') {
    lines.push(`Teléfono: ${String(order.telefono).trim()}`);
  }
  if (order.ciudad && String(order.ciudad).trim() !== '') {
    lines.push(`Ubicación: ${String(order.ciudad).trim()}`);
  }

  lines.push(
    '',
    'PRODUCTOS:',
    '',
    productBlocks.join('\n\n'),
    '',
    `Total estimado: ${totalText}`
  );

  if (order.comentarios && String(order.comentarios).trim() !== '') {
    lines.push('', `Comentarios: ${String(order.comentarios).trim()}`);
  }

  lines.push('', 'Me gustaría recibir información sobre disponibilidad y condiciones de compra.');
  return lines.join('\n');
}

/**
 * 2. Mensaje para envío directo del carrito completo a WhatsApp (1, 2 o más equipos).
 * @param {Array} cartItems
 * @param {{clientName?: string, requestCode?: string}} options
 * @param {Object} config
 * @returns {string}
 */
export function buildDirectCartWhatsAppMessage(cartItems, options = {}, config = {}) {
  const totals = calculateCartTotals(cartItems);
  const requestCode = options.requestCode || generateCartRequestCode();
  const normalizedItems = (cartItems || []).map((item) => ({
    codigo: item.codigo,
    nombre: item.nombre,
    modelo: item.modelo,
    cantidad: item.cantidad,
    precioUnitario: typeof item.precio === 'number' ? item.precio : null,
    subtotal: typeof item.precio === 'number' ? Math.round(item.precio * item.cantidad * 100) / 100 : null
  }));

  return buildOrderWhatsAppMessage(
    {
      id: requestCode,
      nombre: options.clientName || '',
      items: normalizedItems,
      totalEstimado: totals.totalEstimado,
      tienePrecioPendiente: totals.hasPendingPrices
    },
    config
  );
}

/**
 * 3. Mensaje para consultar información técnica/comercial de un producto específico.
 */
export function buildProductInquiryMessage(product, config = {}) {
  const symbol = config.simbolo_moneda || '$';
  const currency = config.moneda || 'USD';
  const advisor = config.nombre_asesor || 'Germán Sequeira';
  return [
    `Hola ${advisor}, me gustaría consultar información detallada sobre el siguiente equipo:`,
    '',
    `Equipo: ${displayOrPending(product.nombre)}`,
    `Código: ${displayOrPending(product.codigo)}`,
    `Modelo: ${displayOrPending(product.modelo)}`,
    `Precio referencial: ${formatPrice(product.precio, symbol, currency)}`,
    '',
    '¿Podrías brindarme más detalles y condiciones de compra?'
  ].join('\n');
}

/**
 * 4. Mensaje para consultar disponibilidad actual de un equipo específico.
 */
export function buildAvailabilityInquiryMessage(product, config = {}) {
  const advisor = config.nombre_asesor || 'Germán Sequeira';
  return [
    `Hola ${advisor}, quisiera confirmar la disponibilidad actual del siguiente equipo:`,
    '',
    `Equipo: ${displayOrPending(product.nombre)}`,
    `Código: ${displayOrPending(product.codigo)}`,
    `Modelo: ${displayOrPending(product.modelo)}`,
    '',
    '¿Se encuentra disponible en este momento?'
  ].join('\n');
}

/**
 * 5. Mensaje para solicitar asesoría personalizada sin elegir un equipo todavía.
 */
export function buildAdvisoryMessage(config = {}) {
  const advisor = config.nombre_asesor || 'Germán Sequeira';
  return `Hola ${advisor}, me gustaría solicitar asesoría personalizada para elegir una computadora según mis necesidades y presupuesto.`;
}

/**
 * 6. Mensaje para consultas generales (header, pie de página y botón flotante).
 */
export function buildGeneralInquiryMessage(config = {}) {
  const advisor = config.nombre_asesor || 'Germán Sequeira';
  return `Hola ${advisor}, tengo una consulta general sobre las computadoras disponibles en tu catálogo de asesoría TECNOMAX.`;
}

/**
 * Construye la URL de WhatsApp (https://wa.me/...) o devuelve null si el número no está configurado.
 * @param {string} rawPhone
 * @param {string} message
 * @returns {string|null}
 */
/**
 * 7. Mensaje estructurado para el formulario "Asesor de presupuesto / ¿No sabés qué elegir?".
 * @param {{nombre: string, uso: string, presupuesto: number, metodoPago?: string, notas?: string}} advisorData
 * @param {Array} [suggestedProducts=[]]
 * @param {Object} [config={}]
 * @returns {string}
 */
export function buildBudgetAdvisorWhatsAppMessage(advisorData, suggestedProducts = [], config = {}) {
  const symbol = config.simbolo_moneda || '$';
  const currency = config.moneda || 'USD';
  const advisor = config.nombre_asesor || 'Germán Sequeira';

  const lines = [
    `Hola ${advisor}, necesito asesoría para elegir una computadora según mi presupuesto:`,
    '',
    `Cliente: ${displayOrPending(advisorData?.nombre)}`,
    `Uso principal: ${displayOrPending(advisorData?.uso)}`,
    `Presupuesto aproximado: ${advisorData?.presupuesto ? formatPrice(advisorData.presupuesto, symbol, currency) : 'Flexible / según recomendación'}`
  ];

  if (advisorData?.metodoPago && String(advisorData.metodoPago).trim() !== '') {
    lines.push(`Forma de pago de interés: ${String(advisorData.metodoPago).trim()}`);
  }
  if (advisorData?.notas && String(advisorData.notas).trim() !== '') {
    lines.push(`Detalles adicionales: ${String(advisorData.notas).trim()}`);
  }

  if (Array.isArray(suggestedProducts) && suggestedProducts.length > 0) {
    lines.push('', 'Equipos sugeridos del catálogo:');
    suggestedProducts.slice(0, 3).forEach((p, idx) => {
      lines.push(`${idx + 1}. ${displayOrPending(p.nombre)} (${formatPrice(p.precio, symbol, currency)})`);
    });
  }

  lines.push('', '¿Qué opciones disponibles me recomendás y qué condiciones aplican?');
  return lines.join('\n');
}

export function buildWhatsAppUrl(rawPhone, message) {
  const phone = normalizeWhatsAppNumber(rawPhone);
  if (!phone || phone.length < 8) {
    return null;
  }
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
