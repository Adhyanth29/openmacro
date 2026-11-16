export type Nutrients = { kcal: number; proteinG: number; fatG: number; carbG: number; fiberG?: number };
export type Serving = { name: string; grams: number };
export type FoodSource = 'off' | 'usda' | 'custom';

/** A food: nutrients per 100 g plus named servings (see GLOSSARY.md). */
export type Food = {
  source: FoodSource;
  sourceId: string;
  barcode?: string;
  name: string;
  brand?: string;
  per100g: Nutrients;
  servings: Serving[];
};

/** Nutrients for an amount of a food; this is what a log entry freezes as its nutrient snapshot. */
export function nutrientsFor(per100g: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  return {
    kcal: per100g.kcal * f,
    proteinG: per100g.proteinG * f,
    fatG: per100g.fatG * f,
    carbG: per100g.carbG * f,
    ...(per100g.fiberG !== undefined && { fiberG: per100g.fiberG * f }),
  };
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce(
    (a, n) => ({ kcal: a.kcal + n.kcal, proteinG: a.proteinG + n.proteinG, fatG: a.fatG + n.fatG, carbG: a.carbG + n.carbG }),
    { kcal: 0, proteinG: 0, fatG: 0, carbG: 0 },
  );
}
