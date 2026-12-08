/**
 * store.js
 * Estado centralizado de la tienda pública y persistencia segura del carrito en localStorage.
 */
import { FRONTEND_CONFIG } from './config.js';

export const appState = {
  products: [],
  config: {
    nombre_comercial: FRONTEND_CONFIG.FALLBACK_STORE_NAME,
    nombre_asesor: FRONTEND_CONFIG.FALLBACK_ADVISOR_NAME,
    whatsapp_numero: FRONTEND_CONFIG.FALLBACK_WHATSAPP_NUMBER,
    correo_contacto: '',
    moneda: FRONTEND_CONFIG.FALLBACK_CURRENCY_CODE,
    simbolo_moneda: FRONTEND_CONFIG.FALLBACK_CURRENCY_SYMBOL,
    ubicacion_base: '',
    horario_atencion: '',
    mensaje_aviso_independiente: FRONTEND_CONFIG.FALLBACK_DISCLAIMER
  },
  cart: loadCartFromStorage(),
  filters: {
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
  },
  loading: true,
  error: null,
  checkoutOpenedAt: 0
};

/**
 * Fusiona la configuración remota de Google Sheets conservando valores por defecto
 * cuando una clave viene vacía desde la hoja.
 */
export function mergeStoreConfig(currentConfig, remoteConfig = {}) {
  const merged = { ...currentConfig };
  for (const [key, val] of Object.entries(remoteConfig || {})) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      merged[key] = String(val).trim();
    }
  }
  return merged;
}

export function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(FRONTEND_CONFIG.CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCartToStorage(cart) {
  try {
    localStorage.setItem(FRONTEND_CONFIG.CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}
