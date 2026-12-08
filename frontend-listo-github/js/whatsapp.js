/**
 * whatsapp.js
 * Construcción del mensaje comercial estructurado y enlaces seguros a WhatsApp (wa.me).
 * El número de WhatsApp siempre proviene de la hoja CONFIGURACION (nunca inventado).
 */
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
 * Genera el texto estructurado de solicitud de compra.
 * @param {Object} order Objeto de pedido confirmado por el backend
 * @param {{simbolo_moneda?: string, moneda?: string}} config
 * @returns {string}
 */
export function buildOrderWhatsAppMessage(order, config = {}) {
  const symbol = config.simbolo_moneda || '$';
  const currency = config.moneda || 'USD';

  const productBlocks = (order.items || []).map((item) => {
    const priceText = formatPrice(item.precioUnitario, symbol, currency);
    return [
      item.nombre || displayOrPending(item.codigo),
      `Modelo: ${displayOrPending(item.modelo)}`,
      `Cantidad: ${item.cantidad}`,
      `Precio unitario: ${priceText}`
    ].join('\n');
  });

  const totalText = order.tienePrecioPendiente && (!order.totalEstimado || order.totalEstimado === 0)
    ? 'Pendiente de confirmación'
    : `${formatPrice(order.totalEstimado, symbol, currency)}${order.tienePrecioPendiente ? ' (algunos equipos pendientes de precio)' : ''}`;

  const lines = [
    'Hola, estoy interesado en realizar una consulta sobre los siguientes equipos:',
    '',
    `Número de solicitud: ${order.id}`,
    '',
    `Cliente: ${order.nombre}`,
    `Teléfono: ${order.telefono}`,
    `Ubicación: ${order.ciudad}`,
    '',
    'PRODUCTOS:',
    '',
    productBlocks.join('\n\n'),
    '',
    `Total estimado: ${totalText}`
  ];

  if (order.comentarios && String(order.comentarios).trim() !== '') {
    lines.push('', `Comentarios: ${String(order.comentarios).trim()}`);
  }

  lines.push('', 'Me gustaría recibir información sobre disponibilidad y condiciones de compra.');
  return lines.join('\n');
}

/**
 * Genera un mensaje de consulta rápida para un solo producto desde su ficha técnica.
 */
export function buildProductInquiryMessage(product, config = {}) {
  const symbol = config.simbolo_moneda || '$';
  const currency = config.moneda || 'USD';
  return [
    'Hola, me gustaría recibir información y confirmar disponibilidad del siguiente equipo:',
    '',
    `Equipo: ${displayOrPending(product.nombre)}`,
    `Código: ${displayOrPending(product.codigo)}`,
    `Modelo: ${displayOrPending(product.modelo)}`,
    `Precio mostrado: ${formatPrice(product.precio, symbol, currency)}`,
    '',
    'Quedo atento a su asesoría.'
  ].join('\n');
}

/**
 * Construye la URL de WhatsApp (https://wa.me/...) o devuelve null si el número no está configurado.
 * @param {string} rawPhone
 * @param {string} message
 * @returns {string|null}
 */
export function buildWhatsAppUrl(rawPhone, message) {
  const phone = normalizeWhatsAppNumber(rawPhone);
  if (!phone || phone.length < 8) {
    return null;
  }
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
