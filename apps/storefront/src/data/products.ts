/**
 * Catalog data source for the showcase.
 *
 * Single source of truth is the API (`GET /api/products`). When the API is
 * not reachable (for example the static GitHub Pages demo), the storefront
 * falls back to `demoProducts`, a versioned fixture that mirrors the API
 * seed in `apps/api/src/catalog.ts` exactly. If the seed changes, this
 * fixture must change in the same PR.
 */

export type Locale = "en" | "pt-BR";
export type Category = "audio" | "wearables" | "home" | "gaming";

export interface LocalizedText {
  en: string;
  "pt-BR": string;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  category: Category;
  priceCents: number;
  currency: string;
  stock: number;
  rating: number;
}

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
];

export type CatalogSource = "api" | "demo";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:3333";

/**
 * Loads the catalog from the API, falling back to the demo fixture when the
 * API is unreachable or returns an unexpected payload.
 */
export async function loadProducts(): Promise<{
  products: CatalogProduct[];
  source: CatalogSource;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/products?perPage=50`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) throw new Error(`API responded ${response.status}`);
    const payload = (await response.json()) as { data?: CatalogProduct[] };
    if (!Array.isArray(payload.data)) throw new Error("Unexpected API payload");
    return { products: payload.data, source: "api" };
  } catch {
    return { products: demoProducts, source: "demo" };
  }
}

/** Accent- and case-insensitive comparison, so "luminaria" finds "Luminária". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

/** Matches a search term against both languages, so search works in EN and PT. */
export function productMatchesSearch(product: CatalogProduct, term: string): boolean {
  const normalizedTerm = normalizeSearchText(term.trim());
  if (!normalizedTerm) return true;
  const haystack = normalizeSearchText(
    [
      product.name.en,
      product.name["pt-BR"],
      product.description.en,
      product.description["pt-BR"],
      product.slug,
      categoryLabels[product.category].en,
      categoryLabels[product.category]["pt-BR"],
    ].join(" "),
  );
  return haystack.includes(normalizedTerm);
}
