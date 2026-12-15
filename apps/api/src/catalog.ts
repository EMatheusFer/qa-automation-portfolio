export interface LocalizedText {
  en: string;
  "pt-BR": string;
}

export interface Product {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  category: "audio" | "wearables" | "home" | "gaming";
  priceCents: number;
  currency: "USD";
  stock: number;
  rating: number;
}

export type SeedScenario = "default" | "out-of-stock" | "empty";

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
];

export class CatalogStore {
  private products = new Map<string, Product>();

  constructor() {
    this.reset("default");
  }

  list(): Product[] {
    return [...this.products.values()].map((product) => structuredClone(product));
  }

  findByIdOrSlug(idOrSlug: string): Product | undefined {
    const product =
      this.products.get(idOrSlug) ??
      [...this.products.values()].find((candidate) => candidate.slug === idOrSlug);
    return product ? structuredClone(product) : undefined;
  }

  seed(scenario: SeedScenario): Product[] {
    if (scenario === "empty") {
      this.products.clear();
      return [];
    }

    for (const product of defaultProducts) {
      this.products.set(product.id, {
        ...structuredClone(product),
        stock: scenario === "out-of-stock" ? 0 : product.stock,
      });
    }
    return this.list();
  }

  purge(): void {
    this.products.clear();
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
