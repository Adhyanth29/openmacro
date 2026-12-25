import { ML, type Food } from '@/core/food';
import rows from './produce.json';

/** Generic fruit and vegetables shipped with the app, so they work offline (scripts/build-produce.mjs). */
type Row = [id: number, name: string, kcal: number, protein: number, fat: number, carbs: number, fiber: number | null, servings: [string, number][]];

/** Everyday names that USDA files under another word. */
const ALIASES: [RegExp, string][] = [
  [/\baubergines?\b/, 'eggplant'],
  [/\bcourgettes?\b/, 'zucchini'],
  [/\bbeetroots?\b/, 'beets'],
  [/\bbell peppers?\b|\bpaprikas?\b/, 'sweet peppers red'],
  [/\brocket\b/, 'arugula'],
  [/\bspring onions?\b/, 'scallions'],
  [/\bsweetcorn\b/, 'sweet corn'],
];

/** The variety people mean when they type just the food's name. */
const COMMON = /^(Tomatoes, red, ripe, raw|Squash, summer, zucchini, includes skin, raw|Grapes, red or green|Mushrooms, white, raw|Potatoes, flesh and skin, raw|Oranges, raw, all commercial|Cucumber, with peel|Lettuce, iceberg|Peppers, sweet, red, raw|Corn, sweet, yellow, raw|Cabbage, raw|Avocados, raw, all commercial)/;

const stem = (w: string) => w.replace(/(ies|y)$/, '').replace(/e?s$/, '').replace(/e$/, '');
const stems = (s: string) => (s.toLowerCase().match(/\p{L}+/gu) ?? []).map(stem);
const index = (rows as Row[]).map((row) => ({ row, words: stems(row[1]) }));

export function searchProduce(query: string, limit = 6): Food[] {
  const terms = stems(ALIASES.reduce((q, [from, to]) => q.replace(from, to), query.toLowerCase()));
  if (terms.length === 0) return [];
  return index
    .filter(({ words }) => terms.every((t) => words.some((w) => w.startsWith(t))))
    .map(({ row, words }) => {
      // Whole words beat prefixes (pea, not peach); then the food itself, raw, in its everyday variety, with the plainest name.
      const exact = terms.filter((t) => words.includes(t)).length;
      const head = stems(row[1].split(',')[0]); // "Oranges", not "Orange juice"
      const score = exact * 1000 + (head.every((w) => terms.includes(w)) ? 100 : 0) + (words.includes('raw') ? 200 : 0) + (COMMON.test(row[1]) ? 50 : 0) - words.length;
      return { row, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row }) => toFood(row));
}

function toFood([id, name, kcal, proteinG, fatG, carbG, fiberG, servings]: Row): Food {
  const juice = /juice/i.test(name.split(',')[0]);
  return {
    source: 'usda',
    sourceId: String(id),
    name,
    per100g: { kcal, proteinG, fatG, carbG, ...(fiberG !== null && { fiberG }) },
    servings: [...(juice ? [ML] : []), ...servings.map(([n, grams]) => ({ name: `${n} (${grams} g)`, grams }))],
  };
}
