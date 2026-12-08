/**
 * catalog.js
 * Lógica pura de filtrado, búsqueda, extracción de facetas y ordenamiento del catálogo.
 */

export function extractFilterOptions(products) {
  const uniqueSorted = (extractor) =>
    [...new Set(products.map(extractor).filter((v) => v !== null && v !== undefined && String(v).trim() !== ''))]
      .sort((a, b) => String(a).localeCompare(String(b), 'es'));

  return {
    categorias: uniqueSorted((p) => p.categoria),
    marcas: uniqueSorted((p) => p.marca),
    procesadores: uniqueSorted((p) => p.procesador),
    rams: uniqueSorted((p) => p.ram),
    almacenamientos: uniqueSorted((p) => p.almacenamiento),
    disponibilidades: uniqueSorted((p) => p.disponibilidad)
  };
}

export function filterAndSortProducts(products, filters = {}) {
  const search = String(filters.search || '').trim().toLowerCase();
  const minPrice = filters.minPrice !== '' && filters.minPrice !== null && filters.minPrice !== undefined
    ? Number(filters.minPrice)
    : null;
  const maxPrice = filters.maxPrice !== '' && filters.maxPrice !== null && filters.maxPrice !== undefined
    ? Number(filters.maxPrice)
    : null;

  const filtered = products.filter((p) => {
    if (filters.categoria && p.categoria !== filters.categoria) return false;
    if (filters.marca && p.marca !== filters.marca) return false;
    if (filters.procesador && p.procesador !== filters.procesador) return false;
    if (filters.ram && p.ram !== filters.ram) return false;
    if (filters.almacenamiento && p.almacenamiento !== filters.almacenamiento) return false;
    if (filters.disponibilidad && p.disponibilidad !== filters.disponibilidad) return false;

    if (minPrice !== null && !Number.isNaN(minPrice)) {
      if (typeof p.precio !== 'number' || p.precio < minPrice) return false;
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice)) {
      if (typeof p.precio !== 'number' || p.precio > maxPrice) return false;
    }

    if (search) {
      const haystack = [
        p.codigo,
        p.nombre,
        p.marca,
        p.modelo,
        p.procesador,
        p.ram,
        p.almacenamiento,
        p.graficos,
        p.categoria,
        p.descripcion
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  const sortBy = filters.sortBy || 'featured';
  const sorted = [...filtered];

  sorted.sort((a, b) => {
    if (sortBy === 'price_asc') {
      const pa = typeof a.precio === 'number' ? a.precio : Number.POSITIVE_INFINITY;
      const pb = typeof b.precio === 'number' ? b.precio : Number.POSITIVE_INFINITY;
      return pa - pb;
    }
    if (sortBy === 'price_desc') {
      const pa = typeof a.precio === 'number' ? a.precio : Number.NEGATIVE_INFINITY;
      const pb = typeof b.precio === 'number' ? b.precio : Number.NEGATIVE_INFINITY;
      return pb - pa;
    }
    if (sortBy === 'name_asc') {
      return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
    }
    // Por defecto: destacados primero, luego nombre
    if (Boolean(b.destacado) !== Boolean(a.destacado)) {
      return b.destacado ? 1 : -1;
    }
    return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
  });

  return sorted;
}
