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
  REQUEST_TIMEOUT_MS: 20000,

  // Identidad comercial y canal directo de WhatsApp (editable también desde la hoja CONFIGURACION)
  FALLBACK_STORE_NAME: 'Germán Sequeira | Asesor de Ventas TECNOMAX',
  FALLBACK_ADVISOR_NAME: 'Germán Sequeira',
  FALLBACK_ADVISOR_ROLE: 'Asesor de Ventas TECNOMAX',
  FALLBACK_WHATSAPP_NUMBER: '50576692702',
  FALLBACK_WHATSAPP_DISPLAY: '+505 7669-2702',
  FALLBACK_CURRENCY_SYMBOL: '$',
  FALLBACK_CURRENCY_CODE: 'USD',
  FALLBACK_DISCLAIMER:
    'Germán Sequeira | Asesor de Ventas TECNOMAX — Portal comercial personal e independiente. No es el sitio web oficial de TECNOMAX; disponibilidad, precios y condiciones están sujetos a confirmación directa.',
  PLACEHOLDER_IMAGE: 'assets/img/product-placeholder.svg',
  CART_STORAGE_KEY: 'tecnomax_asesor_cart_v1',
  ADMIN_SESSION_KEY: 'tecnomax_asesor_admin_session_v1'
});
