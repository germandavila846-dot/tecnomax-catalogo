/**
 * api.js
 * Cliente HTTP para comunicarse con el Web App de Google Apps Script.
 * Usa Content-Type text/plain;charset=utf-8 en POST para evitar bloqueos de preflight CORS en GAS.
 */
import { FRONTEND_CONFIG } from './config.js';

function ensureApiConfigured() {
  if (!FRONTEND_CONFIG.API_BASE_URL || !/^https:\/\/script\.google\.com\//i.test(FRONTEND_CONFIG.API_BASE_URL)) {
    throw new Error(
      'La conexión con Google Apps Script aún no está configurada. Edita frontend/js/config.js con tu URL de despliegue.'
    );
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FRONTEND_CONFIG.REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Error de comunicación con el servidor (HTTP ${response.status}).`);
    }
    return await response.json();
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con el servidor.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicCatalog() {
  ensureApiConfigured();
  const url = `${FRONTEND_CONFIG.API_BASE_URL}?action=catalog`;
  const result = await fetchWithTimeout(url, { method: 'GET' });
  if (!result.ok) {
    throw new Error(result.error || 'No se pudo cargar el catálogo.');
  }
  return result.data;
}

export async function postApiAction(action, payload = {}, token = '') {
  ensureApiConfigured();
  const body = JSON.stringify({ action, payload, token });
  const result = await fetchWithTimeout(FRONTEND_CONFIG.API_BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body
  });
  return result;
}
