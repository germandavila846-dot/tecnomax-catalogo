/**
 * validation.js
 * Validación de datos en frontend, escape XSS y formateo consistente de valores.
 */

export const PENDING_TEXT = 'Pendiente de confirmación';

/**
 * Escapa caracteres HTML para prevenir inyección XSS en plantillas.
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Devuelve el valor limpio o "Pendiente de confirmación" si está vacío.
 * @param {*} value
 * @returns {string}
 */
export function displayOrPending(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return PENDING_TEXT;
  }
  return String(value).trim();
}

/**
 * Formatea un precio numérico con símbolo y moneda, o muestra "Pendiente de confirmación".
 * @param {number|null|undefined} price
 * @param {string} [symbol='$']
 * @param {string} [currency='USD']
 * @returns {string}
 */
export function formatPrice(price, symbol = '$', currency = 'USD') {
  if (price === null || price === undefined || price === '' || Number.isNaN(Number(price))) {
    return PENDING_TEXT;
  }
  const num = Number(price);
  const formatted = num.toLocaleString('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `${symbol}${formatted} ${currency}`.trim();
}

/**
 * Valida una URL de imagen permitiendo únicamente http(s) o rutas locales de assets.
 * @param {*} url
 * @param {string} fallback
 * @returns {string}
 */
export function safeImageUrl(url, fallback = 'assets/img/product-placeholder.svg') {
  if (!url || typeof url !== 'string') {
    return fallback;
  }
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || /^assets\//i.test(trimmed) || /^\.\/assets\//i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/**
 * Valida el formulario de solicitud de compra antes de enviarlo al backend.
 * @param {{nombre: string, telefono: string, ciudad: string, comentarios?: string, website?: string}} form
 * @param {Array} cartItems
 * @returns {{valid: boolean, errors: string[]}}
 */
export function validateCheckoutForm(form, cartItems) {
  const errors = [];
  const nombre = String(form?.nombre || '').trim();
  const telefono = String(form?.telefono || '').trim();
  const ciudad = String(form?.ciudad || '').trim();
  const comentarios = String(form?.comentarios || '').trim();

  if (form?.website && String(form.website).trim() !== '') {
    errors.push('Validación de seguridad fallida.');
  }
  if (nombre.length < 3 || nombre.length > 120) {
    errors.push('Ingresa tu nombre completo (entre 3 y 120 caracteres).');
  }
  const digits = telefono.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    errors.push('Ingresa un número de teléfono válido (entre 8 y 15 dígitos).');
  }
  if (ciudad.length < 2 || ciudad.length > 100) {
    errors.push('Ingresa tu ciudad o municipio.');
  }
  if (comentarios.length > 500) {
    errors.push('Los comentarios no deben superar los 500 caracteres.');
  }
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    errors.push('Tu carrito está vacío. Agrega al menos un equipo.');
  }

  return { valid: errors.length === 0, errors };
}
