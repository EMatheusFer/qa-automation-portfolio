export interface LocalizedText {
  en: string;
  "pt-BR": string;
}

/**
 * Highest price bound the catalog query accepts, in cents (US$ 100,000).
 * The storefront mirrors it as `MAX_PRICE_CENTS` in
 * apps/storefront/src/catalog/catalogQuery.ts so its form rejects an
 * out-of-range bound with a field error instead of provoking a 400;
 * boundary tests on both sides pin the value.
 */
export const MAX_PRICE_CENTS = 10_000_000;

export const PRODUCT_CATEGORIES = ["audio", "wearables", "home", "gaming"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface Product {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  category: ProductCategory;
  priceCents: number;
  currency: "USD";
  stock: number;
  rating: number;
}

export type SeedScenario = "default" | "out-of-stock" | "empty";

/**
 * Category display names in both locales. Search matches against them, so
 * "audio" and "áudio" both find the audio category and "casa" finds home.
 * The storefront keeps the same labels for display; keep them in sync.
 */
export const CATEGORY_LABELS: Record<ProductCategory, LocalizedText> = {
  audio: { en: "Audio", "pt-BR": "Áudio" },
  wearables: { en: "Wearables", "pt-BR": "Vestíveis" },
  home: { en: "Home", "pt-BR": "Casa" },
  gaming: { en: "Gaming", "pt-BR": "Games" },
};

/**
 * Deterministic seed catalog: 24 products, six per category, so pagination,
 * filtering and sorting have real data to work with at the storefront page
 * size. The first eight keep the original showcase order (the "featured"
 * order). Prices deliberately include ties and stock includes low and
 * out-of-stock items, so ordering tie-breaks and stock badges are testable.
 * The storefront demo fallback mirrors this list exactly (same PR rule).
 */
const defaultProducts: Product[] = [
  {
    id: "prod_headphones",
    slug: "aurora-wireless-headphones",
    name: { en: "Aurora Wireless Headphones", "pt-BR": "Fone sem fio Aurora" },
    description: {
      en: "Noise cancelling over-ear headphones with 40 hours of battery.",
      "pt-BR": "Fone over-ear com cancelamento de ruído e 40 horas de bateria.",
    },
    category: "audio",
    priceCents: 12999,
    currency: "USD",
    stock: 24,
    rating: 4.8,
  },
  {
    id: "prod_smartwatch",
    slug: "pulse-smartwatch",
    name: { en: "Pulse Smartwatch", "pt-BR": "Smartwatch Pulse" },
    description: {
      en: "Health tracking, sleep insights and a bright always-on display.",
      "pt-BR": "Monitoramento de saúde, sono e tela sempre ativa.",
    },
    category: "wearables",
    priceCents: 19999,
    currency: "USD",
    stock: 18,
    rating: 4.7,
  },
  {
    id: "prod_keyboard",
    slug: "tactile-mechanical-keyboard",
    name: { en: "Tactile Mechanical Keyboard", "pt-BR": "Teclado mecânico Tactile" },
    description: {
      en: "Hot-swappable switches, aluminium frame and quiet keycaps.",
      "pt-BR": "Switches hot-swappable, estrutura de alumínio e teclas silenciosas.",
    },
    category: "gaming",
    priceCents: 14999,
    currency: "USD",
    stock: 31,
    rating: 4.9,
  },
  {
    id: "prod_lamp",
    slug: "halo-desk-lamp",
    name: { en: "Halo Desk Lamp", "pt-BR": "Luminária de mesa Halo" },
    description: {
      en: "Adjustable warm-to-cool light with a minimalist aluminium arm.",
      "pt-BR": "Luz ajustável de quente a fria com braço minimalista de alumínio.",
    },
    category: "home",
    priceCents: 5999,
    currency: "USD",
    stock: 42,
    rating: 4.6,
  },
  {
    id: "prod_speaker",
    slug: "orbit-smart-speaker",
    name: { en: "Orbit Smart Speaker", "pt-BR": "Caixa de som inteligente Orbit" },
    description: {
      en: "Room-filling sound with voice control and multi-room pairing.",
      "pt-BR": "Som potente com controle por voz e pareamento multiambiente.",
    },
    category: "audio",
    priceCents: 8999,
    currency: "USD",
    stock: 27,
    rating: 4.5,
  },
  {
    id: "prod_mouse",
    slug: "vector-gaming-mouse",
    name: { en: "Vector Gaming Mouse", "pt-BR": "Mouse gamer Vector" },
    description: {
      en: "58 gram wireless mouse with a 26K DPI optical sensor.",
      "pt-BR": "Mouse sem fio de 58 gramas com sensor óptico de 26K DPI.",
    },
    category: "gaming",
    priceCents: 7999,
    currency: "USD",
    stock: 36,
    rating: 4.8,
  },
  {
    id: "prod_chair",
    slug: "ergonomic-studio-chair",
    name: { en: "Ergonomic Studio Chair", "pt-BR": "Cadeira ergonômica Studio" },
    description: {
      en: "Breathable mesh, adjustable lumbar support and 4D armrests.",
      "pt-BR": "Tela respirável, apoio lombar ajustável e braços 4D.",
    },
    category: "home",
    priceCents: 34999,
    currency: "USD",
    stock: 9,
    rating: 4.7,
  },
  {
    id: "prod_band",
    slug: "stride-fitness-band",
    name: { en: "Stride Fitness Band", "pt-BR": "Pulseira fitness Stride" },
    description: {
      en: "Lightweight activity, heart-rate and recovery tracking.",
      "pt-BR": "Monitoramento leve de atividade, frequência cardíaca e recuperação.",
    },
    category: "wearables",
    priceCents: 4999,
    currency: "USD",
    stock: 55,
    rating: 4.4,
  },
  {
    id: "prod_earbuds",
    slug: "voyage-noise-cancelling-earbuds",
    name: {
      en: "Voyage Noise-Cancelling Earbuds",
      "pt-BR": "Fones intra-auriculares Voyage com cancelamento de ruído",
    },
    description: {
      en: "Compact earbuds with adaptive noise cancelling and wireless charging.",
      "pt-BR": "Fones compactos com cancelamento adaptativo de ruído e recarga sem fio.",
    },
    category: "audio",
    priceCents: 9999,
    currency: "USD",
    stock: 48,
    rating: 4.6,
  },
  {
    id: "prod_turntable",
    slug: "meridian-turntable",
    name: { en: "Meridian Turntable", "pt-BR": "Toca-discos Meridian" },
    description: {
      en: "Belt-drive turntable with a carbon tonearm and built-in phono stage.",
      "pt-BR": "Toca-discos de correia com braço de carbono e pré-amplificador phono integrado.",
    },
    category: "audio",
    priceCents: 24999,
    currency: "USD",
    stock: 7,
    rating: 4.9,
  },
  {
    id: "prod_bookshelf_speakers",
    slug: "sonata-bookshelf-speakers",
    name: { en: "Sonata Bookshelf Speakers", "pt-BR": "Caixas de som de estante Sonata" },
    description: {
      en: "Passive two-way speakers with walnut cabinets for small rooms.",
      "pt-BR": "Caixas passivas de duas vias com gabinete de nogueira para ambientes pequenos.",
    },
    category: "audio",
    priceCents: 17999,
    currency: "USD",
    stock: 14,
    rating: 4.7,
  },
  {
    id: "prod_trail_speaker",
    slug: "trail-waterproof-speaker",
    name: { en: "Trail Waterproof Speaker", "pt-BR": "Caixa de som à prova d'água Trail" },
    description: {
      en: "IP67 portable speaker with 20 hours of playtime for trips.",
      "pt-BR": "Caixa portátil IP67 com 20 horas de reprodução para viagens.",
    },
    category: "audio",
    priceCents: 6999,
    currency: "USD",
    stock: 3,
    rating: 4.3,
  },
  {
    id: "prod_running_watch",
    slug: "apex-gps-running-watch",
    name: { en: "Apex GPS Running Watch", "pt-BR": "Relógio de corrida com GPS Apex" },
    description: {
      en: "Dual-band GPS, training load metrics and offline maps.",
      "pt-BR": "GPS de dupla frequência, métricas de carga de treino e mapas offline.",
    },
    category: "wearables",
    priceCents: 27999,
    currency: "USD",
    stock: 16,
    rating: 4.8,
  },
  {
    id: "prod_smart_ring",
    slug: "lumen-smart-ring",
    name: { en: "Lumen Smart Ring", "pt-BR": "Anel inteligente Lumen" },
    description: {
      en: "Sleep, readiness and temperature tracking in a titanium ring.",
      "pt-BR": "Monitoramento de sono, prontidão e temperatura em um anel de titânio.",
    },
    category: "wearables",
    priceCents: 29999,
    currency: "USD",
    stock: 0,
    rating: 4.5,
  },
  {
    id: "prod_smart_glasses",
    slug: "vertex-smart-glasses",
    name: { en: "Vertex Smart Glasses", "pt-BR": "Óculos inteligentes Vertex" },
    description: {
      en: "Hands-free capture and open-ear audio in everyday frames.",
      "pt-BR": "Captura sem as mãos e áudio aberto em uma armação para o dia a dia.",
    },
    category: "wearables",
    priceCents: 32999,
    currency: "USD",
    stock: 11,
    rating: 4.2,
  },
  {
    id: "prod_heart_rate_strap",
    slug: "core-heart-rate-strap",
    name: { en: "Core Heart-Rate Strap", "pt-BR": "Cinta de frequência cardíaca Core" },
    description: {
      en: "Chest strap with ECG-accurate heart-rate for training apps.",
      "pt-BR": "Cinta peitoral com frequência cardíaca precisa para aplicativos de treino.",
    },
    category: "wearables",
    priceCents: 5999,
    currency: "USD",
    stock: 64,
    rating: 4.6,
  },
  {
    id: "prod_air_purifier",
    slug: "aria-air-purifier",
    name: { en: "Aria Air Purifier", "pt-BR": "Purificador de ar Aria" },
    description: {
      en: "HEPA filtration for rooms up to 40 square metres, whisper quiet.",
      "pt-BR": "Filtragem HEPA para ambientes de até 40 metros quadrados, bem silencioso.",
    },
    category: "home",
    priceCents: 15999,
    currency: "USD",
    stock: 21,
    rating: 4.7,
  },
  {
    id: "prod_kettle",
    slug: "ember-smart-kettle",
    name: { en: "Ember Smart Kettle", "pt-BR": "Chaleira elétrica inteligente Ember" },
    description: {
      en: "Precise temperature control from 40 to 100 degrees for tea and coffee.",
      "pt-BR": "Controle preciso de temperatura de 40 a 100 graus para chá e café.",
    },
    category: "home",
    priceCents: 7999,
    currency: "USD",
    stock: 38,
    rating: 4.5,
  },
  {
    id: "prod_blanket",
    slug: "drift-weighted-blanket",
    name: { en: "Drift Weighted Blanket", "pt-BR": "Cobertor ponderado Drift" },
    description: {
      en: "Seven-kilogram weighted blanket with a breathable cotton cover.",
      "pt-BR": "Cobertor ponderado de sete quilos com capa de algodão respirável.",
    },
    category: "home",
    priceCents: 8999,
    currency: "USD",
    stock: 19,
    rating: 4.4,
  },
  {
    id: "prod_dinner_set",
    slug: "terra-stoneware-dinner-set",
    name: { en: "Terra Stoneware Dinner Set", "pt-BR": "Conjunto de jantar de cerâmica Terra" },
    description: {
      en: "Sixteen-piece stoneware set with a matte glaze, dishwasher safe.",
      "pt-BR": "Conjunto de cerâmica de dezesseis peças com esmalte fosco, pode ir à lava-louças.",
    },
    category: "home",
    priceCents: 11999,
    currency: "USD",
    stock: 26,
    rating: 4.8,
  },
  {
    id: "prod_controller",
    slug: "nova-wireless-controller",
    name: { en: "Nova Wireless Controller", "pt-BR": "Controle sem fio Nova" },
    description: {
      en: "Hall-effect sticks, remappable back buttons and 40 hours of battery.",
      "pt-BR": "Analógicos de efeito Hall, botões traseiros remapeáveis e 40 horas de bateria.",
    },
    category: "gaming",
    priceCents: 6999,
    currency: "USD",
    stock: 44,
    rating: 4.7,
  },
  {
    id: "prod_gaming_headset",
    slug: "spectre-gaming-headset",
    name: { en: "Spectre Gaming Headset", "pt-BR": "Headset gamer Spectre" },
    description: {
      en: "Low-latency wireless headset with a detachable broadcast microphone.",
      "pt-BR":
        "Headset sem fio de baixa latência com microfone removível de qualidade profissional.",
    },
    category: "gaming",
    priceCents: 13999,
    currency: "USD",
    stock: 23,
    rating: 4.6,
  },
  {
    id: "prod_monitor_light",
    slug: "atlas-monitor-light-bar",
    name: { en: "Atlas Monitor Light Bar", "pt-BR": "Barra de luz para monitor Atlas" },
    description: {
      en: "Asymmetric light bar that lights the desk, not the screen.",
      "pt-BR": "Barra de luz assimétrica que ilumina a mesa, não a tela.",
    },
    category: "gaming",
    priceCents: 10999,
    currency: "USD",
    stock: 5,
    rating: 4.5,
  },
  {
    id: "prod_vr_headset",
    slug: "quest-vr-headset",
    name: { en: "Quest VR Headset", "pt-BR": "Óculos de realidade virtual Quest" },
    description: {
      en: "Standalone virtual reality headset with colour passthrough.",
      "pt-BR": "Óculos de realidade virtual autônomo com visão colorida do ambiente.",
    },
    category: "gaming",
    priceCents: 39999,
    currency: "USD",
    stock: 8,
    rating: 4.6,
  },
];

/** Seed products in featured order, for tests and documentation checks. */
export function seedProducts(): Product[] {
  return structuredClone(defaultProducts);
}

export const PRODUCT_SORTS = [
  "relevance",
  "featured",
  "name-asc",
  "name-desc",
  "price-asc",
  "price-desc",
  "rating-desc",
] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export interface ProductQuery {
  search?: string;
  category?: ProductCategory;
  minPriceCents?: number;
  maxPriceCents?: number;
  sort: ProductSort;
  /** Locale used for name sorting; search always covers both languages. */
  locale: "en" | "pt-BR";
  page: number;
  pageSize: number;
}

export interface ProductPage {
  data: Product[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

/** Accent- and case-insensitive comparison, so "luminaria" finds "Luminária". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function searchTokens(search: string | undefined): string[] {
  if (!search) return [];
  return normalizeSearchText(search).split(/\s+/).filter(Boolean);
}

interface SearchFields {
  name: string;
  slugAndCategory: string;
  description: string;
}

function searchFields(product: Product): SearchFields {
  return {
    name: normalizeSearchText(`${product.name.en} ${product.name["pt-BR"]}`),
    slugAndCategory: normalizeSearchText(
      [
        product.slug,
        product.category,
        CATEGORY_LABELS[product.category].en,
        CATEGORY_LABELS[product.category]["pt-BR"],
      ].join(" "),
    ),
    description: normalizeSearchText(`${product.description.en} ${product.description["pt-BR"]}`),
  };
}

/**
 * Relevance score for a tokenized search, or `undefined` when the product
 * does not match. Every token must match somewhere (AND semantics, the
 * usual store search behavior); name matches outrank slug/category
 * matches, which outrank description-only matches.
 */
export function searchScore(product: Product, search: string | undefined): number | undefined {
  const tokens = searchTokens(search);
  if (tokens.length === 0) return 0;
  const fields = searchFields(product);
  let score = 0;
  for (const token of tokens) {
    if (fields.name.includes(token)) score += 3;
    else if (fields.slugAndCategory.includes(token)) score += 2;
    else if (fields.description.includes(token)) score += 1;
    else return undefined;
  }
  return score;
}

function bySlug(a: Product, b: Product): number {
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

/**
 * Pure catalog query: filter, sort and paginate a product list.
 *
 * Ordering is fully deterministic — every sort ends in a slug tie-break
 * (featured/relevance without search keep seed order), so parallel test
 * workers and repeated calls always see the same page contents. A page
 * past the end returns empty data with honest metadata instead of an
 * error; the caller decides whether to clamp.
 */
export function queryProducts(products: Product[], query: ProductQuery): ProductPage {
  const scored: { product: Product; score: number; index: number }[] = [];
  products.forEach((product, index) => {
    if (query.category && product.category !== query.category) return;
    if (query.minPriceCents !== undefined && product.priceCents < query.minPriceCents) return;
    if (query.maxPriceCents !== undefined && product.priceCents > query.maxPriceCents) return;
    const score = searchScore(product, query.search);
    if (score === undefined) return;
    scored.push({ product, score, index });
  });

  const hasSearch = searchTokens(query.search).length > 0;
  scored.sort((a, b) => {
    switch (query.sort) {
      case "price-asc":
        return a.product.priceCents - b.product.priceCents || bySlug(a.product, b.product);
      case "price-desc":
        return b.product.priceCents - a.product.priceCents || bySlug(a.product, b.product);
      case "rating-desc":
        return b.product.rating - a.product.rating || bySlug(a.product, b.product);
      case "name-asc":
      case "name-desc": {
        const nameA = normalizeSearchText(a.product.name[query.locale]);
        const nameB = normalizeSearchText(b.product.name[query.locale]);
        const order = nameA < nameB ? -1 : nameA > nameB ? 1 : 0;
        return (query.sort === "name-asc" ? order : -order) || bySlug(a.product, b.product);
      }
      case "relevance":
        // Without a search term relevance is the featured (seed) order.
        if (!hasSearch) return a.index - b.index;
        return (
          b.score - a.score || b.product.rating - a.product.rating || bySlug(a.product, b.product)
        );
      case "featured":
        return a.index - b.index;
    }
  });

  const total = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const start = (query.page - 1) * query.pageSize;
  return {
    data: scored.slice(start, start + query.pageSize).map((entry) => entry.product),
    meta: { page: query.page, pageSize: query.pageSize, total, totalPages },
  };
}

export class CatalogStore {
  private products = new Map<string, Product>();
  /**
   * Old slug → product id, recorded when an admin rename changes a
   * slug. Old links keep working: the product route answers a 308 to
   * the canonical slug, and the old slug stays reserved (creating or
   * renaming another product onto it is a slug clash) while the alias
   * exists. Aliases die with their product (delete/purge/reset).
   */
  private slugAliases = new Map<string, string>();

  constructor() {
    this.reset("default");
  }

  list(): Product[] {
    return [...this.products.values()].map((product) => structuredClone(product));
  }

  findByIdOrSlug(idOrSlug: string): Product | undefined {
    const aliasTarget = this.slugAliases.get(idOrSlug);
    const product =
      this.products.get(idOrSlug) ??
      [...this.products.values()].find((candidate) => candidate.slug === idOrSlug) ??
      (aliasTarget ? this.products.get(aliasTarget) : undefined);
    return product ? structuredClone(product) : undefined;
  }

  /**
   * Canonical slug when `idOrSlug` is a renamed product's old slug,
   * undefined otherwise (canonical slug, id, or unknown value).
   */
  resolveSlugAlias(idOrSlug: string): string | undefined {
    const aliasTarget = this.slugAliases.get(idOrSlug);
    if (!aliasTarget) return undefined;
    const product = this.products.get(aliasTarget);
    return product && product.slug !== idOrSlug ? product.slug : undefined;
  }

  seed(scenario: SeedScenario): Product[] {
    if (scenario === "empty") {
      this.products.clear();
      this.slugAliases.clear();
      return [];
    }

    for (const product of defaultProducts) {
      // A seeded canonical slug wins over any alias pointing elsewhere,
      // and a slug renamed away before seeding stays a redirect alias
      // instead of silently dying.
      this.slugAliases.delete(product.slug);
      const existing = this.products.get(product.id);
      if (existing && existing.slug !== product.slug) {
        this.slugAliases.set(existing.slug, product.id);
      }
      this.products.set(product.id, {
        ...structuredClone(product),
        stock: scenario === "out-of-stock" ? 0 : product.stock,
      });
    }
    return this.list();
  }

  purge(): void {
    this.products.clear();
    this.slugAliases.clear();
  }

  /**
   * Decrements stock for a confirmed order, all-or-nothing: every line
   * is checked before any stock moves, so a short line cannot leave a
   * half-decremented catalog. Returns false (changing nothing) when a
   * product is missing or short.
   */
  decrementStock(lines: { productId: string; quantity: number }[]): boolean {
    for (const line of lines) {
      const product = this.products.get(line.productId);
      if (!product || product.stock < line.quantity) return false;
    }
    for (const line of lines) {
      const product = this.products.get(line.productId);
      if (product) product.stock -= line.quantity;
    }
    return true;
  }

  /** Admin create: inserts a product whose id/slug were checked unique. */
  insertProduct(product: Product): Product {
    this.slugAliases.delete(product.slug);
    this.products.set(product.id, structuredClone(product));
    return structuredClone(product);
  }

  /** Admin update: replaces the stored product with the merged result. */
  replaceProduct(product: Product): Product | undefined {
    const previous = this.products.get(product.id);
    if (!previous) return undefined;
    if (previous.slug !== product.slug) {
      // Keep the old slug working as a redirect alias; the new slug is
      // canonical now, so it stops being anyone's alias.
      this.slugAliases.set(previous.slug, product.id);
      this.slugAliases.delete(product.slug);
    }
    this.products.set(product.id, structuredClone(product));
    return structuredClone(product);
  }

  /** Removes exactly one product by id; returns whether it existed. */
  purgeById(id: string): boolean {
    for (const [alias, target] of this.slugAliases) {
      if (target === id) this.slugAliases.delete(alias);
    }
    return this.products.delete(id);
  }

  reset(scenario: SeedScenario = "default"): Product[] {
    this.purge();
    return this.seed(scenario);
  }
}

export const DEFAULT_TEST_RUN_ID = "default";

/**
 * Isolated catalog state per test-run namespace.
 *
 * Parallel Cypress/Playwright workers send their own `x-test-run-id` header,
 * so seed/reset/purge from one worker never leaks into another worker's
 * catalog reads. The map is capped and evicts the least recently used
 * namespace, so a stray header value cannot grow memory without bound.
 */
export class CatalogNamespaces {
  private readonly stores = new Map<string, CatalogStore>();

  constructor(private readonly maxNamespaces = 128) {}

  get(testRunId: string): CatalogStore {
    const existing = this.stores.get(testRunId);
    if (existing) {
      // Refresh recency so active workers are evicted last.
      this.stores.delete(testRunId);
      this.stores.set(testRunId, existing);
      return existing;
    }

    const store = new CatalogStore();
    this.stores.set(testRunId, store);
    while (this.stores.size > this.maxNamespaces) {
      const oldest = this.stores.keys().next().value;
      if (oldest === undefined) break;
      this.stores.delete(oldest);
    }
    return store;
  }

  get size(): number {
    return this.stores.size;
  }
}
