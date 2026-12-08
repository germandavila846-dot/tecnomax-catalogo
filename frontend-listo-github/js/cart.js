/**
 * cart.js
 * Lógica pura del carrito de compras: agregar, eliminar, modificar cantidades,
 * vaciar y calcular subtotal/total estimado sin procesar pagos.
 */

export const MAX_QTY = 99;

export function addItemToCart(cart, product, quantity = 1) {
  if (!product || !product.codigo) {
    return [...cart];
  }
  const qty = Math.max(1, Math.min(MAX_QTY, parseInt(quantity, 10) || 1));
  const index = cart.findIndex((item) => item.codigo === product.codigo);

  if (index >= 0) {
    return cart.map((item, idx) =>
      idx === index
        ? { ...item, cantidad: Math.min(MAX_QTY, item.cantidad + qty) }
        : item
    );
  }

  return [
    ...cart,
    {
      codigo: product.codigo,
      nombre: product.nombre || product.modelo || product.codigo,
      modelo: product.modelo || null,
      marca: product.marca || null,
      precio: typeof product.precio === 'number' ? product.precio : null,
      imagen: product.imagen || null,
      cantidad: qty
    }
  ];
}

export function updateCartItemQuantity(cart, codigo, newQuantity) {
  const qty = parseInt(newQuantity, 10);
  if (Number.isNaN(qty) || qty <= 0) {
    return removeItemFromCart(cart, codigo);
  }
  const clamped = Math.min(MAX_QTY, qty);
  return cart.map((item) =>
    item.codigo === codigo ? { ...item, cantidad: clamped } : item
  );
}

export function removeItemFromCart(cart, codigo) {
  return cart.filter((item) => item.codigo !== codigo);
}

export function clearCart() {
  return [];
}

/**
 * Calcula totales estimados del carrito.
 * Maneja de forma transparente equipos cuyo precio está pendiente de confirmación.
 */
export function calculateCartTotals(cart) {
  let totalItems = 0;
  let subtotal = 0;
  let hasPendingPrices = false;

  for (const item of cart) {
    const qty = Math.max(0, parseInt(item.cantidad, 10) || 0);
    totalItems += qty;
    if (typeof item.precio === 'number' && !Number.isNaN(item.precio)) {
      subtotal = Math.round((subtotal + item.precio * qty) * 100) / 100;
    } else {
      hasPendingPrices = true;
    }
  }

  return {
    totalItems,
    subtotal,
    totalEstimado: subtotal,
    hasPendingPrices
  };
}

/**
 * Sincroniza los precios y nombres del carrito con el catálogo más reciente de Sheets.
 */
export function syncCartWithCatalog(cart, products) {
  const map = new Map(products.map((p) => [p.codigo, p]));
  return cart
    .filter((item) => map.has(item.codigo))
    .map((item) => {
      const latest = map.get(item.codigo);
      return {
        ...item,
        nombre: latest.nombre || latest.modelo || latest.codigo,
        modelo: latest.modelo || null,
        marca: latest.marca || null,
        precio: typeof latest.precio === 'number' ? latest.precio : null,
        imagen: latest.imagen || null
      };
    });
}
