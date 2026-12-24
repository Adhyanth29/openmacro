export type Nutrients = { kcal: number; proteinG: number; fatG: number; carbG: number; fiberG?: number };
export type Serving = { name: string; grams: number };
/** Drinks carry this serving so they can be logged in ml. shortcut: 1 ml = 1 g, off for oils and syrups; store density if that matters. */
export const ML: Serving = { name: 'ml', grams: 1 };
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

/** Share of calories from each macro (4/9/4 kcal per g), as fractions that add up to 1; all 0 when nothing is eaten. */
export function macroShares(n: Nutrients) {
  const [p, f, c] = [4 * n.proteinG, 9 * n.fatG, 4 * n.carbG];
  const total = p + f + c || 1;
  return { protein: p / total, fat: f / total, carbs: c / total };
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce(
    (a, n) => ({ kcal: a.kcal + n.kcal, proteinG: a.proteinG + n.proteinG, fatG: a.fatG + n.fatG, carbG: a.carbG + n.carbG }),
    { kcal: 0, proteinG: 0, fatG: 0, carbG: 0 },
  );
}
