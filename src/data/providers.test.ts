/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';

import { lookupBarcode, searchFoods } from './providers';

const fixture = (name: string) => JSON.parse(readFileSync(join(__dirname, '__fixtures__', `${name}.json`), 'utf8'));
const notFound = fixture('off-0000000000000');
const usdaEmpty = { totalHits: 0, foods: [] };

/** Fake fetch: the first route whose substring appears in the URL answers. */
function fakeFetch(routes: [string, unknown | Error][]) {
  const calls: string[] = [];
  const fetch = async (url: string) => {
    calls.push(url);
    const hit = routes.find(([part]) => url.includes(part));
    if (!hit) throw new Error('unexpected request ' + url);
    if (hit[1] instanceof Error) throw hit[1];
    return { ok: true, json: async () => hit[1] } as Response;
  };
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

describe('lookupBarcode', () => {
  it.each([
    ['Albert Heijn peanut butter', '8718907855914', { kcal: 622, proteinG: 28, fatG: 50, carbG: 11 }, 'Albert Heijn'],
    ['Jumbo quark', '8718452513666', { kcal: 59.3333333333333, proteinG: 9, fatG: 0.5, carbG: 4.4 }, 'JUMBO'],
    ['Tesco guacamole', '5052909349723', { kcal: 142, proteinG: 1.2, fatG: 13.2, carbG: 3.3 }, 'Tesco'],
  ])('finds %s in Open Food Facts', async (_, code, per100g, brand) => {
    const { fetch } = fakeFetch([[`/product/${code}`, fixture(`off-${code}`)]]);
    const food = await lookupBarcode(code, { fetch });
    expect(food).toMatchObject({ source: 'off', barcode: code, brand, per100g });
  });

  it('offers ml for drinks', async () => {
    const milk = { status: 1, product: { product_name: 'Halfvolle melk', quantity: '1 l', nutrition_data_per: '100ml', serving_size: '250 ml', serving_quantity: 250,
      nutriments: { 'energy-kcal_100g': 46, proteins_100g: 3.5, fat_100g: 1.5, carbohydrates_100g: 4.7 } } };
    const { fetch } = fakeFetch([['/product/123', milk]]);
    expect((await lookupBarcode('123', { fetch }))?.servings).toEqual([{ name: 'ml', grams: 1 }, { name: '250 ml', grams: 250 }]);
    const juice = { status: 1, product: { ...milk.product, nutrition_data_per: undefined, serving_size: undefined, quantity: '1,5 L' } };
    const { fetch: f2 } = fakeFetch([['/product/456', juice]]);
    expect((await lookupBarcode('456', { fetch: f2 }))?.servings).toEqual([{ name: 'ml', grams: 1 }, { name: '250 g', grams: 250 }]);
  });

  it('does not offer ml for solid foods', async () => {
    const { fetch } = fakeFetch([['/product/8718907855914', fixture('off-8718907855914')]]);
    expect((await lookupBarcode('8718907855914', { fetch }))?.servings.some((s) => s.name === 'ml')).toBe(false);
  });

  it('keeps the labelled serving', async () => {
    const { fetch } = fakeFetch([['/product/8718907855914', fixture('off-8718907855914')]]);
    const food = await lookupBarcode('8718907855914', { fetch });
    expect(food?.name).toBe('100% pindakaas naturel');
    expect(food?.servings).toEqual([{ name: '1 portion (15 g)', grams: 15 }]);
  });

  it('falls back to USDA by UPC when Open Food Facts has no such product', async () => {
    const { fetch, calls } = fakeFetch([
      ['openfoodfacts', notFound],
      ['api.nal.usda.gov', fixture('usda-search-078742096810')],
    ]);
    const food = await lookupBarcode('0078742096810', { fetch, usdaKey: 'K' });
    expect(food).toMatchObject({
      source: 'usda',
      sourceId: '2048200',
      barcode: '0078742096810',
      brand: 'GREAT VALUE',
      per100g: { kcal: 613, proteinG: 19.4, fatG: 54.8, carbG: 16.1, fiberG: 9.7 },
      servings: [{ name: '0.25 cup', grams: 31 }],
    });
    expect(calls[1]).toContain('query=078742096810&'); // iOS reports UPC-A as EAN-13 with a leading 0; USDA stores 12 digits
  });

  it('treats an Open Food Facts product without nutrition as a miss', async () => {
    const { fetch } = fakeFetch([
      ['openfoodfacts', fixture('off-87337839')],
      ['api.nal.usda.gov', usdaEmpty],
    ]);
    expect(await lookupBarcode('87337839', { fetch, usdaKey: 'K' })).toBeNull();
  });

  it('still asks USDA when Open Food Facts is unreachable', async () => {
    const { fetch } = fakeFetch([
      ['openfoodfacts', new Error('offline')],
      ['api.nal.usda.gov', fixture('usda-search-078742096810')],
    ]);
    expect((await lookupBarcode('078742096810', { fetch, usdaKey: 'K' }))?.source).toBe('usda');
  });

  it('ignores a USDA result whose UPC does not match the barcode', async () => {
    const { fetch } = fakeFetch([
      ['openfoodfacts', notFound],
      ['api.nal.usda.gov', fixture('usda-search-078742096810')],
    ]);
    expect(await lookupBarcode('012345678905', { fetch, usdaKey: 'K' })).toBeNull();
  });

  it('converts kJ to kcal when only kJ is labelled', async () => {
    const product = { status: 1, code: '1', product: { product_name: 'X', nutriments: { 'energy-kj_100g': 418.4, proteins_100g: 1, fat_100g: 1, carbohydrates_100g: 1 } } };
    const { fetch } = fakeFetch([['openfoodfacts', product]]);
    expect((await lookupBarcode('1', { fetch }))?.per100g.kcal).toBeCloseTo(100, 6);
  });
});

describe('searchFoods', () => {
  it('returns Open Food Facts matches that have nutrition', async () => {
    const { fetch } = fakeFetch([['openfoodfacts', fixture('off-search-pindakaas')]]);
    const foods = await searchFoods('pindakaas', { fetch });
    expect(foods.length).toBeGreaterThan(0);
    expect(foods.every((f) => f.source === 'off' && f.per100g.kcal > 0)).toBe(true);
    expect(foods.find((f) => f.barcode === '8711200428953')?.servings).toEqual([{ name: expect.any(String), grams: 15 }]);
  });

  it('adds USDA matches when a key is set, and survives one provider failing', async () => {
    const { fetch } = fakeFetch([
      ['openfoodfacts', new Error('offline')],
      ['api.nal.usda.gov', fixture('usda-search-078742096810')],
    ]);
    const foods = await searchFoods('almonds', { fetch, usdaKey: 'K' });
    expect(foods.map((f) => f.sourceId)).toEqual(['2048200']);
  });
});
