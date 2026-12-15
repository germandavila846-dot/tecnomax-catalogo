/**
 * validation.js
 * Validación de datos en frontend, escape XSS y formateo consistente de valores.
 */

export const PENDING_TEXT = 'Pendiente de confirmación';

const HAS_ALPHANUMERIC_RE = /[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ]/;
const LETTERS_RE = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/g;
const SAFE_NAME_RE = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.'-]+$/;
const SAFE_PHONE_CHARS_RE = /^[0-9+\s()-]+$/;
const MAX_FILTER_PRICE = 1000000;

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
 * Valida una consulta de búsqueda (buscador principal o filtro lateral).
 * @param {*} rawQuery
 * @param {{required?: boolean, minLength?: number, maxLength?: number}} [options]
 * @returns {{valid: boolean, value: string, error: string}}
 */
export function validateSearchQuery(rawQuery, options = {}) {
  const { required = true, minLength = 2, maxLength = 80 } = options;
  const value = String(rawQuery ?? '').trim();

  if (value === '') {
    if (required) {
      return {
        valid: false,
        value: '',
        error: 'Escribe una marca, procesador, RAM o modelo para buscar.'
      };
    }
    return { valid: true, value: '', error: '' };
  }

  if (value.length < minLength) {
    return {
      valid: false,
      value,
      error: `Escribe al menos ${minLength} caracteres para realizar la búsqueda.`
    };
  }

  if (value.length > maxLength) {
    return {
      valid: false,
      value,
      error: `La búsqueda no debe superar los ${maxLength} caracteres.`
    };
  }

  if (!HAS_ALPHANUMERIC_RE.test(value)) {
    return {
      valid: false,
      value,
      error: 'Ingresa letras o números válidos para buscar un equipo.'
    };
  }

  return { valid: true, value, error: '' };
}

/**
 * Valida el rango de precio mínimo y máximo en los filtros del catálogo.
 * @param {*} rawMin
 * @param {*} rawMax
 * @returns {{valid: boolean, min: string, max: string, minInvalid: boolean, maxInvalid: boolean, error: string}}
 */
export function validatePriceRange(rawMin, rawMax) {
  const minStr = String(rawMin ?? '').trim();
  const maxStr = String(rawMax ?? '').trim();

  let minNum = null;
  let maxNum = null;

  if (minStr !== '') {
    minNum = Number(minStr);
    if (!Number.isFinite(minNum)) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: true,
        maxInvalid: false,
        error: 'Ingresa un precio mínimo numérico válido.'
      };
    }
    if (minNum < 0) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: true,
        maxInvalid: false,
        error: 'El precio mínimo no puede ser negativo.'
      };
    }
    if (minNum > MAX_FILTER_PRICE) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: true,
        maxInvalid: false,
        error: 'El precio mínimo supera el límite permitido.'
      };
    }
  }

  if (maxStr !== '') {
    maxNum = Number(maxStr);
    if (!Number.isFinite(maxNum)) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: false,
        maxInvalid: true,
        error: 'Ingresa un precio máximo numérico válido.'
      };
    }
    if (maxNum < 0) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: false,
        maxInvalid: true,
        error: 'El precio máximo no puede ser negativo.'
      };
    }
    if (maxNum > MAX_FILTER_PRICE) {
      return {
        valid: false,
        min: minStr,
        max: maxStr,
        minInvalid: false,
        maxInvalid: true,
        error: 'El precio máximo supera el límite permitido.'
      };
    }
  }

  if (minNum !== null && maxNum !== null && minNum > maxNum) {
    return {
      valid: false,
      min: minStr,
      max: maxStr,
      minInvalid: true,
      maxInvalid: true,
      error: 'El precio mínimo no puede ser mayor que el precio máximo.'
    };
  }

  return {
    valid: true,
    min: minStr,
    max: maxStr,
    minInvalid: false,
    maxInvalid: false,
    error: ''
  };
}

/**
 * Valida el nombre opcional del cliente en el envío rápido del carrito por WhatsApp.
 * @param {*} rawName
 * @returns {{valid: boolean, value: string, error: string}}
 */
export function validateOptionalClientName(rawName) {
  const value = String(rawName ?? '').trim();
  if (value === '') {
    return { valid: true, value: '', error: '' };
  }
  if (value.length < 2 || value.length > 120) {
    return {
      valid: false,
      value,
      error: 'Ingresa un nombre válido (entre 2 y 120 caracteres).'
    };
  }
  const letterCount = (value.match(LETTERS_RE) || []).length;
  if (!SAFE_NAME_RE.test(value) || letterCount < 2) {
    return {
      valid: false,
      value,
      error: 'Usa solo letras para tu nombre (sin números ni símbolos).'
    };
  }
  return { valid: true, value, error: '' };
}

/**
 * Valida un campo individual del formulario de solicitud formal.
 * @param {'nombre'|'telefono'|'ciudad'|'comentarios'} field
 * @param {*} rawValue
 * @returns {string} Mensaje de error o cadena vacía si es válido.
 */
export function validateCheckoutField(field, rawValue) {
  const value = String(rawValue ?? '').trim();

  if (field === 'nombre') {
    if (value.length < 3 || value.length > 120) {
      return 'Ingresa tu nombre completo (entre 3 y 120 caracteres).';
    }
    const letterCount = (value.match(LETTERS_RE) || []).length;
    if (!SAFE_NAME_RE.test(value) || letterCount < 2) {
      return 'Ingresa un nombre válido usando solo letras.';
    }
    return '';
  }

  if (field === 'telefono') {
    if (!value) {
      return 'Ingresa tu número de teléfono o WhatsApp.';
    }
    if (!SAFE_PHONE_CHARS_RE.test(value)) {
      return 'Usa solo números, espacios, guiones o el signo +.';
    }
    const digits = value.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      return 'Ingresa un número de teléfono válido (entre 8 y 15 dígitos).';
    }
    return '';
  }

  if (field === 'ciudad') {
    if (value.length < 2 || value.length > 100) {
      return 'Ingresa tu ciudad o municipio.';
    }
    const letterCount = (value.match(LETTERS_RE) || []).length;
    if (letterCount < 2) {
      return 'Ingresa un nombre de ciudad o municipio válido.';
    }
    return '';
  }

  if (field === 'comentarios') {
    if (value.length > 500) {
      return 'Los comentarios no deben superar los 500 caracteres.';
    }
    return '';
  }

  return '';
}

/**
 * Valida el formulario de solicitud de compra antes de enviarlo al backend.
 * @param {{nombre: string, telefono: string, ciudad: string, comentarios?: string, website?: string}} form
 * @param {Array} cartItems
 * @returns {{valid: boolean, errors: string[], fieldErrors: {nombre: string, telefono: string, ciudad: string, comentarios: string}}}
 */
export function validateCheckoutForm(form, cartItems) {
  const errors = [];
  const fieldErrors = {
    nombre: validateCheckoutField('nombre', form?.nombre),
    telefono: validateCheckoutField('telefono', form?.telefono),
    ciudad: validateCheckoutField('ciudad', form?.ciudad),
    comentarios: validateCheckoutField('comentarios', form?.comentarios)
  };

  if (form?.website && String(form.website).trim() !== '') {
    errors.push('Validación de seguridad fallida.');
  }
  if (fieldErrors.nombre) errors.push(fieldErrors.nombre);
  if (fieldErrors.telefono) errors.push(fieldErrors.telefono);
  if (fieldErrors.ciudad) errors.push(fieldErrors.ciudad);
  if (fieldErrors.comentarios) errors.push(fieldErrors.comentarios);

  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    errors.push('Tu carrito está vacío. Agrega al menos un equipo.');
  }

  return { valid: errors.length === 0, errors, fieldErrors };
}

/**
 * Valida un campo individual del formulario de asesoría por presupuesto.
 * @param {'uso'|'presupuesto'|'nombre'|'notas'} field
 * @param {*} rawValue
 * @returns {string}
 */
export function validateAdvisorField(field, rawValue) {
  const value = String(rawValue ?? '').trim();

  if (field === 'uso') {
    if (!value) {
      return 'Selecciona para qué vas a usar el equipo.';
    }
    return '';
  }

  if (field === 'presupuesto') {
    if (!value) {
      return '';
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 100 || num > 10000) {
      return 'Ingresa un presupuesto válido entre $100 y $10,000 USD.';
    }
    return '';
  }

  if (field === 'nombre') {
    const check = validateOptionalClientName(value);
    return check.valid ? '' : check.error;
  }

  if (field === 'notas') {
    if (value.length > 300) {
      return 'Los detalles adicionales no deben superar los 300 caracteres.';
    }
    return '';
  }

  return '';
}

/**
 * Valida el formulario completo de asesoría por presupuesto ("¿No sabés qué elegir?").
 * @param {{uso: string, presupuesto: string|number, metodoPago?: string, nombre: string, notas?: string}} form
 * @returns {{valid: boolean, errors: string[], fieldErrors: {uso: string, presupuesto: string, nombre: string, notas: string}, parsedBudget: number|null}}
 */
export function validateAdvisorForm(form) {
  const fieldErrors = {
    uso: validateAdvisorField('uso', form?.uso),
    presupuesto: validateAdvisorField('presupuesto', form?.presupuesto),
    nombre: validateAdvisorField('nombre', form?.nombre),
    notas: validateAdvisorField('notas', form?.notas)
  };
  const errors = Object.values(fieldErrors).filter(Boolean);
  const rawBudgetStr = String(form?.presupuesto ?? '').trim();
  const parsedBudget = (!fieldErrors.presupuesto && rawBudgetStr !== '') ? Number(rawBudgetStr) : null;
  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    parsedBudget
  };
}
