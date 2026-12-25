/** Paramètres d'URL du catalogue : l'adresse de la page est la seule source de vérité des filtres. */
export const FILTER_KEYS = ['q', 'categorie', 'marque', 'genre', 'prixMin', 'prixMax', 'note', 'stock', 'promo', 'tri', 'page'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Partial<Record<FilterKey, string>>;
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const SORTS = [
  ['newest', 'Plus récents'],
  ['popular', 'Popularité'],
  ['price_asc', 'Prix croissant'],
  ['price_desc', 'Prix décroissant'],
  ['rating', 'Mieux notés'],
] as const;

export function readFilters(raw: Record<string, string | string[] | undefined>): Filters {
  const filters: Filters = {};
  for (const key of FILTER_KEYS) {
    const value = raw[key];
    const single = (Array.isArray(value) ? value[0] : value)?.trim();
    if (single) filters[key] = single;
  }
  return filters;
}

export function toQuery(filters: Filters): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value && !(key === 'page' && value === '1')) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

const number = (v?: string) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? v : undefined);

/** Une valeur trafiquée dans l'adresse est ignorée au lieu de provoquer une erreur. */
export function toApiQuery(f: Filters): string {
  const page = Math.trunc(Number(f.page));
  const note = Number(f.note);
  const entries: Record<string, string | undefined> = {
    q: f.q?.slice(0, 100),
    category: f.categorie?.slice(0, 500),
    brand: f.marque?.slice(0, 500),
    gender: { femme: 'WOMEN', homme: 'MEN', unisexe: 'UNISEX' }[f.genre ?? ''],
    minPrice: number(f.prixMin),
    maxPrice: number(f.prixMax),
    minRating: note >= 1 && note <= 5 ? String(note) : undefined,
    inStock: f.stock === 'true' ? 'true' : undefined,
    onSale: f.promo === 'true' ? 'true' : undefined,
    sort: SORTS.some(([v]) => v === f.tri) ? f.tri : undefined,
    page: page >= 1 && page <= 10_000 ? String(page) : undefined,
  };
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(entries)) if (v) params.set(k, v);
  return params.toString();
}
