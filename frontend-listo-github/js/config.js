/**
 * config.js
 * Configuración pública del frontend.
 *
 * IMPORTANTE DE SEGURIDAD:
 * - Nunca incluir contraseñas, tokens, claves privadas ni el ID de Google Sheets aquí.
 * - Solo pegar la URL pública "/exec" generada al desplegar el Web App de Google Apps Script.
 */
export const FRONTEND_CONFIG = Object.freeze({
  API_BASE_URL: 'https://script.google.com/macros/s/AKfycbwxqP5Yjj2lJ4j7mm6KvCsljgGUcF3ZTHiWffCUKAGvlqYYj1ZtCgv9eD0nxHz9bNyI/exec',

  // Tiempo máximo de espera por petición (milisegundos)
  REQUEST_TIMEOUT_MS: 15000,

  // Textos por defecto antes de cargar CONFIGURACION desde Google Sheets
  FALLBACK_STORE_NAME: 'TECNOMAX — Asesoría Comercial',
  FALLBACK_CURRENCY_SYMBOL: '$',
  FALLBACK_CURRENCY_CODE: 'USD',
  FALLBACK_DISCLAIMER:
    'Portal comercial personal de un asesor de ventas de TECNOMAX. No es el sitio web oficial de la empresa; disponibilidad, precios y condiciones están sujetos a confirmación directa.',
  PLACEHOLDER_IMAGE: 'assets/img/product-placeholder.svg',
  CART_STORAGE_KEY: 'tecnomax_asesor_cart_v1',
  ADMIN_SESSION_KEY: 'tecnomax_asesor_admin_session_v1'
});
