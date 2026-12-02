// TypeScript mirror of docs/API.md. Keep these in sync with the contract:
// every page relies on them, so a contract change shows up as a type error.

export type Named = { slug: string; name: string };

export type ProductCard = {
  id: number;
  slug: string;
  name: string;
  /** Eneba-style listing title ("Elden Ring (PC) Steam Key GLOBAL"). Optional until every backend sends it; read it via displayTitle(). */
  title?: string;
  type: Named;
  platform: Named;
  region: Named;
  coverUrl: string | null;
  fromPriceCents: number | null; // null = sold out
  msrpCents: number | null;
  discountPercent: number | null;
  offersCount: number;
};

export type Seller = { id: number; name: string; rating: number; ratingsCount: number; country: string };
export type Offer = { id: number; seller: Seller; priceCents: number; stock: number };
export type User = { id: number; email: string; displayName: string };

export type Facet = { slug: string; name: string; count: number };
export type FacetKey = 'platform' | 'region' | 'type' | 'genre';

export type ProductListResponse = {
  items: ProductCard[];
  total: number;
  page: number;
  perPage: number;
  facets: Record<FacetKey, Facet[]>;
  priceRange: { minCents: number; maxCents: number };
  didYouMean?: string;
};

export type ProductDetail = ProductCard & {
  description: string;
  genres: Named[];
  developer: string | null;
  publisher: string | null;
  releaseDate: string | null;
  rating: number | null;
  ratingsCount: number;
  screenshots: string[];
};

export type ProductResponse = { product: ProductDetail; offers: Offer[]; similar: ProductCard[] };
export type SearchResponse = { query: string; items: ProductCard[]; didYouMean?: string };

export type HomeBlockType = 'banner' | 'product_rail' | 'deals' | 'category_tiles';
// `type` is a plain string here on purpose: the backend may add new block
// types before the frontend knows them, and those must be skipped, not crash.
export type HomeBlock = { id: string; type: HomeBlockType | (string & {}); title: string; source: string };
export type HomeLayout = { blocks: HomeBlock[] };

/** `wide` = the big landscape hero, `tall` = portrait side tiles. Older data has no variant. */
export type Banner = { id: number; variant?: 'wide' | 'tall'; title: string; subtitle: string; imageUrl: string; ctaLabel: string; ctaHref: string };
export type DealCard = ProductCard & { dealEndsAt: string };
export type CategoryTile = { slug: string; name: string; icon: string; href: string; count: number };
export type ItemsResponse<T> = { items: T[] };

export type AuthResponse = { token: string; user: User };

export type OrderStatus = 'pending' | 'paid' | 'cancelled';
export type OrderItem = {
  id: number;
  product: ProductCard;
  seller: Seller;
  unitPriceCents: number;
  quantity: number;
  keys: string[];
};
export type Order = {
  id: number;
  status: OrderStatus;
  totalCents: number;
  createdAt: string;
  paidAt: string | null;
  paymentLast4: string | null;
  /** End of the 15-min key reservation for pending orders (optional: older backends omit it). */
  reservedUntil?: string | null;
  items: OrderItem[];
};
export type OrderSummary = { id: number; status: OrderStatus; totalCents: number; createdAt: string; itemsCount: number };

export type PaymentInput = { cardNumber: string; expiry: string; cvc: string; cardholder: string };

/** Title to show for a product: the listing title when the API sends one, else the plain name. */
export const displayTitle = (p: { name: string; title?: string }): string => p.title || p.name;
