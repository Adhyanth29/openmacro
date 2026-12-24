import { ML, type Food, type Nutrients, type Serving } from '@/core/food';

/** Providers: Open Food Facts first, then USDA FoodData Central (see docs/adr/0001). */
export type ProviderDeps = { fetch?: typeof fetch; usdaKey?: string };

const OFF = 'https://world.openfoodfacts.org';
const OFF_FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity,quantity,nutrition_data_per';
// Open Food Facts asks apps to identify themselves; browsers drop this header, which is fine.
const OFF_HEADERS = { 'User-Agent': 'OpenMacro/0.1 (open-source nutrition tracker)' };
const USDA = 'https://api.nal.usda.gov/fdc/v1/foods/search';

export async function lookupBarcode(code: string, deps: ProviderDeps = {}): Promise<Food | null> {
  const off = await getJson(`${OFF}/api/v2/product/${encodeURIComponent(code)}?fields=${OFF_FIELDS}`, deps, OFF_HEADERS);
  const fromOff = off?.status === 1 ? offToFood({ code, ...off.product }) : null;
  if (fromOff) return { ...fromOff, barcode: code };
  if (!deps.usdaKey) return null;

  const upc = code.replace(/^0(?=\d{12}$)/, ''); // iOS reports UPC-A as EAN-13 with a leading 0; USDA stores 12 digits
  const usda = await getJson(usdaUrl(upc, 'Branded', 5), deps, { 'X-Api-Key': deps.usdaKey });
  const match = (usda?.foods ?? []).find((f: any) => f.gtinUpc && stripZeros(f.gtinUpc) === stripZeros(code));
  const food = match ? usdaToFood(match) : null;
  return food && { ...food, barcode: code };
}

export async function searchFoods(query: string, deps: ProviderDeps = {}): Promise<Food[]> {
  const offUrl = `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&json=1&page_size=20&fields=${OFF_FIELDS}`;
  const [off, usda] = await Promise.all([
    getJson(offUrl, deps, OFF_HEADERS),
    deps.usdaKey ? getJson(usdaUrl(query, 'Branded,Foundation,SR Legacy', 20), deps, { 'X-Api-Key': deps.usdaKey }) : null,
  ]);
  const foods = [...(off?.products ?? []).map(offToFood), ...(usda?.foods ?? []).map(usdaToFood)];
  return foods.filter((f): f is Food => f !== null);
}

const TIMEOUT_MS = 8000;

/** One request; any network or HTTP failure (or 8 s timeout) counts as "no answer" so the chain moves on. */
async function getJson(url: string, deps: ProviderDeps, headers?: Record<string, string>): Promise<any> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await (deps.fetch ?? fetch)(url, { headers, signal: abort.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function usdaUrl(query: string, dataType: string, pageSize: number) {
  return `${USDA}?query=${encodeURIComponent(query)}&dataType=${encodeURIComponent(dataType)}&pageSize=${pageSize}`;
}

const stripZeros = (code: string) => code.replace(/\D/g, '').replace(/^0+/, '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

function offToFood(p: any): Food | null {
  const n = p.nutriments ?? {};
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy-kj_100g']) ?? NaN) / 4.184;
  const per100g = complete(kcal, n.proteins_100g, n.fat_100g, n.carbohydrates_100g, n.fiber_100g);
  if (!per100g || !p.product_name) return null;
  const grams = num(Number(p.serving_quantity));
  const servings: Serving[] = grams && grams > 0 ? [{ name: p.serving_size || `${grams} g`, grams }] : [];
  const drink = p.nutrition_data_per === '100ml' || /\d\s*(ml|cl|l)\b/i.test(`${p.serving_size} ${p.quantity}`);
  return {
    source: 'off',
    sourceId: String(p.code),
    barcode: p.code ? String(p.code) : undefined,
    name: p.product_name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    per100g,
    servings: drink ? [ML, ...servings] : servings,
  };
}

function usdaToFood(f: any): Food | null {
  const byNumber = (nr: string, unit = 'G') =>
    (f.foodNutrients ?? []).find((x: any) => x.nutrientNumber === nr && x.unitName?.toUpperCase() === unit)?.value;
  // Foundation foods often carry only Atwater energy (957/958) instead of 208.
  const kcal = byNumber('208', 'KCAL') ?? byNumber('958', 'KCAL') ?? byNumber('957', 'KCAL');
  const per100g = complete(kcal, byNumber('203'), byNumber('204'), byNumber('205'), byNumber('291'));
  if (!per100g) return null;
  const unit = String(f.servingSizeUnit ?? '').toLowerCase();
  // shortcut: ml servings are treated as grams (density 1); fine for drinks, off for oils/syrups.
  const grams = ['g', 'grm', 'ml', 'mlt'].includes(unit) ? num(f.servingSize) : undefined;
  return {
    source: 'usda',
    sourceId: String(f.fdcId),
    barcode: f.gtinUpc || undefined,
    name: titleCase(f.description ?? ''),
    brand: f.brandName || f.brandOwner || undefined,
    per100g,
    servings: [...(unit.startsWith('ml') ? [ML] : []), ...(grams ? [{ name: f.householdServingFullText || `${grams} g`, grams }] : [])],
  };
}

function complete(kcal: unknown, protein: unknown, fat: unknown, carbs: unknown, fiber: unknown): Nutrients | null {
  const [k, p, f, c] = [num(kcal), num(protein), num(fat), num(carbs)];
  if (k === undefined || p === undefined || f === undefined || c === undefined) return null;
  const fiberG = num(fiber);
  return { kcal: k, proteinG: p, fatG: f, carbG: c, ...(fiberG !== undefined && { fiberG }) };
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/(^|[\s,(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}
