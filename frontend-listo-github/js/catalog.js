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

export const ADVISOR_CAREER_PROFILES = [
  {
    id: 'todo-uso',
    label: 'Todo uso',
    value: 'Todo uso / Hogar / Navegación',
    hint: 'Equipos versátiles, rápidos y confiables para tareas diarias, multimedia y estudio.'
  },
  {
    id: 'estudio',
    label: 'Estudio / Universidad',
    value: 'Estudio / Universidad / Clases en línea',
    hint: 'Buena portabilidad, SSD rápido y relación precio-rendimiento para carreras generales.'
  },
  {
    id: 'oficina',
    label: 'Oficina / Contabilidad',
    value: 'Oficina / Contabilidad / Administración',
    hint: 'Líneas empresariales estables para Excel, sistemas contables, finanzas y multitarea.'
  },
  {
    id: 'ingenieria',
    label: 'Ing. en Sistemas / Programación',
    value: 'Ingeniería en Sistemas / Programación',
    hint: 'Prioriza 16 GB+ de RAM, procesador multinúcleo y SSD rápido para entornos de desarrollo.'
  },
  {
    id: 'arquitectura',
    label: 'Arquitectura / Ing. Civil',
    value: 'Arquitectura / Ingeniería Civil (CAD y 3D)',
    hint: 'Prioriza workstations, gráficos dedicados, 16 GB+ de RAM y procesadores de alto desempeño para AutoCAD y Revit.'
  },
  {
    id: 'diseno',
    label: 'Diseño Gráfico / Edición',
    value: 'Diseño Gráfico / Edición Multimedia',
    hint: 'Ideal para Photoshop, Illustrator y edición con buena RAM, gráficos dedicados y almacenamiento amplio.'
  },
  {
    id: 'salud',
    label: 'Medicina / Derecho / Ciencias',
    value: 'Medicina / Derecho / Investigación',
    hint: 'Equipos livianos, silenciosos y fluidos para múltiples documentos, investigación y telemedicina.'
  },
  {
    id: 'gaming',
    label: 'Gaming / Alto Rendimiento',
    value: 'Gaming / Alto Rendimiento',
    hint: 'Máxima potencia gráfica y térmica para juegos exigentes, streaming y cargas pesadas.'
  }
];

function parseRamGb(ramStr) {
  const m = String(ramStr || '').match(/(\d+)\s*gb/i);
  return m ? Number(m[1]) : 0;
}

function parseStorageGb(storageStr) {
  const s = String(storageStr || '');
  const tb = s.match(/(\d+(?:\.\d+)?)\s*tb/i);
  if (tb) return Math.round(Number(tb[1]) * 1024);
  const gb = s.match(/(\d+)\s*gb/i);
  return gb ? Number(gb[1]) : 0;
}

function getCpuTier(cpuStr) {
  const s = String(cpuStr || '').toLowerCase();
  if (/(i9|ryzen\s*9|ultra\s*9|m3\s*max|m2\s*max)/.test(s)) return 4;
  if (/(i7|ryzen\s*7|ultra\s*7|xeon|m3\s*pro|m2\s*pro|m3)/.test(s)) return 3;
  if (/(i5|ryzen\s*5|ultra\s*5|m2|m1)/.test(s)) return 2;
  if (/(i3|ryzen\s*3)/.test(s)) return 1;
  return 0;
}

function hasDedicatedGpu(product) {
  const txt = `${product.graficos || ''} ${product.nombre || ''} ${product.descripcion || ''}`.toLowerCase();
  return /(rtx|gtx|geforce|nvidia|quadro|radeon\s*(rx|pro)|mx\d{3}|\bt\d{3,4}\b|\ba\d{3,4}\b|workstation|zbook|precision|dedicad)/.test(txt);
}

function isLaptopProduct(product) {
  const cat = String(product.categoria || '').toLowerCase();
  const name = String(product.nombre || '').toLowerCase();
  if (cat.includes('monitor') || name.startsWith('monitor')) return false;
  return true;
}

/**
 * Recomienda automáticamente hasta N laptops del catálogo real según carrera/uso, presupuesto (opcional) y notas.
 * @param {Array} products
 * @param {{uso: string, presupuesto?: number|null, notas?: string, limit?: number}} profile
 * @returns {{hasBudget: boolean, withinBudget: boolean, recommendations: Array<{product: Object, score: number, badge: string, reason: string}>}}
 */
export function recommendProductsByProfile(products, profile = {}) {
  const uso = String(profile.uso || '').trim();
  const usoLower = uso.toLowerCase();
  const rawBudget = profile.presupuesto;
  const hasBudget = rawBudget !== null && rawBudget !== undefined && rawBudget !== '' && Number.isFinite(Number(rawBudget)) && Number(rawBudget) > 0;
  const budget = hasBudget ? Number(rawBudget) : null;
  const notas = String(profile.notas || '').trim().toLowerCase();
  const limit = Number(profile.limit) > 0 ? Number(profile.limit) : 3;

  if (!Array.isArray(products) || products.length === 0) {
    return { hasBudget, withinBudget: false, recommendations: [] };
  }

  const laptops = products.filter((p) => isLaptopProduct(p) && typeof p.precio === 'number' && p.precio > 0);
  const pool = laptops.length > 0 ? laptops : products.filter((p) => typeof p.precio === 'number' && p.precio > 0);
  if (pool.length === 0) {
    return { hasBudget, withinBudget: false, recommendations: [] };
  }

  let withinBudget = true;
  let candidates = pool;
  if (hasBudget) {
    const inBudgetPool = pool.filter((p) => p.precio <= budget);
    withinBudget = inBudgetPool.length > 0;
    candidates = withinBudget ? inBudgetPool : pool;
  }

  const noteTokens = notas
    .split(/[\s,;.+/-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = candidates.map((product) => {
    const ramGb = parseRamGb(product.ram);
    const storageGb = parseStorageGb(product.almacenamiento);
    const cpuTier = getCpuTier(product.procesador);
    const dedicatedGpu = hasDedicatedGpu(product);
    const dispLower = String(product.disponibilidad || '').toLowerCase();
    const isAvailable = dispLower.includes('disponible') && !dispLower.includes('agotado');
    const haystack = [
      product.nombre,
      product.marca,
      product.modelo,
      product.procesador,
      product.ram,
      product.almacenamiento,
      product.graficos,
      product.descripcion
    ].filter(Boolean).join(' ').toLowerCase();

    let score = 0;
    const reasons = [];

    // 1. Ajuste al presupuesto (si el cliente indicó uno)
    if (hasBudget) {
      if (withinBudget) {
        const ratio = product.precio / budget;
        score += 28 + Math.round(ratio * 18);
      } else {
        const overDiff = product.precio - budget;
        score += Math.max(0, 38 - Math.round(overDiff / 15));
      }
    }

    // 2. Disponibilidad y destacado
    if (isAvailable) score += 12;
    if (product.destacado) score += 4;

    // 3. Puntuación especializada por carrera / uso
    if (usoLower.includes('arquitectura') || usoLower.includes('civil') || usoLower.includes('cad')) {
      if (dedicatedGpu) { score += 38; reasons.push('gráficos dedicados / workstation para CAD y 3D'); }
      if (ramGb >= 16) { score += 26; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) score += 8;
      score += cpuTier * 10;
      if (storageGb >= 512) { score += 14; reasons.push(`${product.almacenamiento} rápido`); }
    } else if (usoLower.includes('gaming') || usoLower.includes('alto rendimiento')) {
      if (dedicatedGpu) { score += 38; reasons.push('gráficos dedicados'); }
      if (ramGb >= 16) { score += 22; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) score += 8;
      score += cpuTier * 9;
      if (storageGb >= 512) { score += 10; reasons.push(`${product.almacenamiento}`); }
    } else if (usoLower.includes('diseño') || usoLower.includes('edición') || usoLower.includes('multimedia')) {
      if (dedicatedGpu) { score += 32; reasons.push('gráficos dedicados para diseño'); }
      if (ramGb >= 16) { score += 26; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) score += 10;
      score += cpuTier * 8;
      if (storageGb >= 512) { score += 12; reasons.push(`${product.almacenamiento} SSD`); }
    } else if (usoLower.includes('programación') || usoLower.includes('sistemas') || usoLower.includes('ingeniería')) {
      if (ramGb >= 16) { score += 30; reasons.push(`${ramGb} GB de RAM para desarrollo`); }
      else if (ramGb >= 8) { score += 12; reasons.push(`${ramGb} GB de RAM`); }
      score += cpuTier * 10;
      if (cpuTier >= 2 && product.procesador) reasons.push(product.procesador);
      if (storageGb >= 512) { score += 12; reasons.push(`${product.almacenamiento}`); }
      if (dedicatedGpu) score += 6;
    } else if (usoLower.includes('oficina') || usoLower.includes('contabilidad') || usoLower.includes('administración')) {
      if (/(latitude|thinkpad|probook|elitebook|vostro)/.test(haystack)) {
        score += 18;
        reasons.push('línea empresarial confiable');
      }
      if (ramGb >= 16) { score += 18; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) { score += 15; reasons.push(`${ramGb} GB de RAM`); }
      score += cpuTier * 7;
      if (storageGb >= 256) score += 10;
    } else if (usoLower.includes('medicina') || usoLower.includes('derecho') || usoLower.includes('salud')) {
      if (/(latitude|thinkpad|elitebook|probook|zenbook|xps|ultra)/.test(haystack)) {
        score += 16;
        reasons.push('portátil ligera y confiable');
      }
      if (ramGb >= 16) { score += 20; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) { score += 14; reasons.push(`${ramGb} GB de RAM`); }
      score += cpuTier * 7;
      if (storageGb >= 256) score += 10;
    } else {
      // Todo uso / Estudio / Universidad
      if (ramGb >= 16) { score += 18; reasons.push(`${ramGb} GB de RAM`); }
      else if (ramGb >= 8) { score += 16; reasons.push(`${ramGb} GB de RAM`); }
      score += cpuTier * 6;
      if (storageGb >= 256) { score += 10; reasons.push(`${product.almacenamiento}`); }
      // En Todo uso sin presupuesto fijo, favorece buena relación calidad-precio
      if (!hasBudget && product.precio <= 650) {
        score += 10;
        reasons.push('excelente relación calidad-precio');
      }
    }

    // 4. Coincidencia con detalles adicionales del cliente
    if (noteTokens.length > 0) {
      let noteHits = 0;
      for (const tok of noteTokens) {
        if (haystack.includes(tok)) noteHits += 1;
      }
      if (noteHits > 0) {
        score += Math.min(20, noteHits * 8);
        reasons.push('coincide con tus preferencias');
      }
    }

    const uniqueReasons = [...new Set(reasons)].slice(0, 2);
    const shortUse = uso ? uso.split('/')[0].trim() : 'todo uso';
    let suffix = 'disponible en catálogo';
    if (hasBudget) {
      suffix = withinBudget ? 'encaja en tu presupuesto' : 'opción muy cercana a tu presupuesto';
    }
    const reasonText = uniqueReasons.length > 0
      ? `Ideal para ${shortUse}: ${uniqueReasons.join(', ')} y ${suffix}.`
      : `Buena opción para ${shortUse}, ${suffix}.`;

    return { product, score, reason: reasonText };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (hasBudget) {
      return withinBudget ? b.product.precio - a.product.precio : a.product.precio - b.product.precio;
    }
    return a.product.precio - b.product.precio;
  });

  const recommendations = scored.slice(0, limit).map((item, idx) => ({
    ...item,
    badge: idx === 0 ? 'Mejor recomendación' : 'Alternativa recomendada'
  }));

  return { hasBudget, withinBudget, recommendations };
}
