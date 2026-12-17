import type { Locale } from "../i18n/messages";
import {
  CatalogApiError,
  type CatalogApi,
  type CatalogPage,
  type CatalogProduct,
  type LocalizedText,
} from "./catalogApi";
import { CATALOG_PAGE_SIZE, type CatalogParams, type Category } from "./catalogQuery";

/**
 * Demo catalog fallback.
 *
 * Single source of truth is the API (`GET /api/products`). When the API
 * cannot be reached at all — the static GitHub Pages demo, or the API
 * simply not running locally — the storefront serves `demoProducts`, a
 * versioned fixture that mirrors the API seed in
 * `apps/api/src/catalog.ts` exactly, and applies the same
 * search/filter/sort/pagination rules locally (`queryDemoCatalog`
 * mirrors the API's `queryProducts`; both are covered by tests with the
 * same cases). If the seed changes, this fixture changes in the same PR:
 * demoCatalog.test.ts imports the API seed and deep-compares it against
 * `demoProducts`, so any field divergence fails the suite.
 *
 * The fallback is only for network failure. When the server answers
 * with an error, `loadCatalogPage` rethrows it and the screen shows an
 * honest error with retry instead of masking a broken API with demo
 * data. Whenever demo data is shown, the screen says so and offers a
 * retry against the API.
 */

export const categoryLabels: Record<Category, LocalizedText> = {
  audio: { en: "Audio", "pt-BR": "Áudio" },
  wearables: { en: "Wearables", "pt-BR": "Vestíveis" },
  home: { en: "Home", "pt-BR": "Casa" },
  gaming: { en: "Gaming", "pt-BR": "Games" },
};

/** Mirror of the API default seed. Keep in sync with apps/api/src/catalog.ts. */
export const demoProducts: CatalogProduct[] = [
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

export type CatalogSource = "api" | "demo";

/** Accent- and case-insensitive comparison, so "luminaria" finds "Luminária". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function searchTokens(search: string): string[] {
  return normalizeSearchText(search).split(/\s+/).filter(Boolean);
}

/**
 * Same relevance rule as the API: every token must match (AND), name
 * matches outrank slug/category matches, which outrank description
 * matches. Returns `undefined` for no match.
 */
export function searchScore(product: CatalogProduct, search: string): number | undefined {
  const tokens = searchTokens(search);
  if (tokens.length === 0) return 0;
  const name = normalizeSearchText(`${product.name.en} ${product.name["pt-BR"]}`);
  const slugAndCategory = normalizeSearchText(
    [
      product.slug,
      product.category,
      categoryLabels[product.category].en,
      categoryLabels[product.category]["pt-BR"],
    ].join(" "),
  );
  const description = normalizeSearchText(
    `${product.description.en} ${product.description["pt-BR"]}`,
  );
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 3;
    else if (slugAndCategory.includes(token)) score += 2;
    else if (description.includes(token)) score += 1;
    else return undefined;
  }
  return score;
}

function bySlug(a: CatalogProduct, b: CatalogProduct): number {
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

/** Local mirror of the API query, used only for the demo fallback. */
export function queryDemoCatalog(
  params: CatalogParams,
  locale: Locale,
  products: CatalogProduct[] = demoProducts,
): CatalogPage {
  const scored: { product: CatalogProduct; score: number; index: number }[] = [];
  products.forEach((product, index) => {
    if (params.category && product.category !== params.category) return;
    if (params.minPriceCents !== undefined && product.priceCents < params.minPriceCents) return;
    if (params.maxPriceCents !== undefined && product.priceCents > params.maxPriceCents) return;
    const score = searchScore(product, params.search);
    if (score === undefined) return;
    scored.push({ product, score, index });
  });

  const hasSearch = searchTokens(params.search).length > 0;
  scored.sort((a, b) => {
    switch (params.sort) {
      case "price-asc":
        return a.product.priceCents - b.product.priceCents || bySlug(a.product, b.product);
      case "price-desc":
        return b.product.priceCents - a.product.priceCents || bySlug(a.product, b.product);
      case "rating-desc":
        return b.product.rating - a.product.rating || bySlug(a.product, b.product);
      case "name-asc":
      case "name-desc": {
        const nameA = normalizeSearchText(a.product.name[locale]);
        const nameB = normalizeSearchText(b.product.name[locale]);
        const order = nameA < nameB ? -1 : nameA > nameB ? 1 : 0;
        return (params.sort === "name-asc" ? order : -order) || bySlug(a.product, b.product);
      }
      case "relevance":
        if (!hasSearch) return a.index - b.index;
        return (
          b.score - a.score || b.product.rating - a.product.rating || bySlug(a.product, b.product)
        );
    }
  });

  const total = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE));
  const start = (params.page - 1) * CATALOG_PAGE_SIZE;
  return {
    products: scored.slice(start, start + CATALOG_PAGE_SIZE).map((entry) => entry.product),
    meta: { page: params.page, pageSize: CATALOG_PAGE_SIZE, total, totalPages },
  };
}

/**
 * Loads one catalog page from the API, falling back to the demo catalog
 * only when the server cannot be reached. HTTP errors and malformed
 * payloads propagate so the screen can show its error state.
 */
export async function loadCatalogPage(
  api: CatalogApi,
  params: CatalogParams,
  locale: Locale,
): Promise<{ page: CatalogPage; source: CatalogSource }> {
  try {
    return { page: await api.list(params, locale), source: "api" };
  } catch (error) {
    if (error instanceof CatalogApiError && error.isNetworkError) {
      return { page: queryDemoCatalog(params, locale), source: "demo" };
    }
    throw error;
  }
}

/**
 * Loads one product for the product page with the same honesty rules as
 * the catalog page: demo fallback only when the API cannot be reached
 * (labelled by the caller via `source`), while a real 404 stays a 404
 * and other HTTP errors propagate. In demo mode an unknown slug simply
 * has no product, which the page shows as not found with the demo note.
 */
export async function loadProduct(
  api: CatalogApi,
  idOrSlug: string,
): Promise<{ product: CatalogProduct | undefined; source: CatalogSource }> {
  try {
    return { product: await api.get(idOrSlug), source: "api" };
  } catch (error) {
    if (error instanceof CatalogApiError && error.isNetworkError) {
      const product = demoProducts.find(
        (candidate) => candidate.slug === idOrSlug || candidate.id === idOrSlug,
      );
      return { product, source: "demo" };
    }
    throw error;
  }
}
