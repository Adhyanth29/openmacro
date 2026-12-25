// Rebuilds src/data/produce.json: USDA SR Legacy fruit and vegetables (public domain).
// Get the JSON from https://fdc.nal.usda.gov/download-datasets, then: node scripts/build-produce.mjs <file.json>
import { readFileSync, writeFileSync } from 'node:fs';

const CATEGORIES = ['Fruits and Fruit Juices', 'Vegetables and Vegetable Products'];
const foods = JSON.parse(readFileSync(process.argv[2], 'utf8')).SRLegacyFoods;
const round = (n) => Math.round(n * 100) / 100;

/** At most two household servings, whole items ("medium") before slices and cups. */
function servings(portions) {
  const rank = (n) => (/^medium/.test(n) ? 0 : /^(small|large|fruit|each)/.test(n) ? 1 : /^cup|tbsp|package|oz|lb|nlea|serving/i.test(n) ? 3 : 2);
  const named = portions
    .map((p) => [p.modifier?.replace(/\s*\(.*$/, '').replace(/,.*$/, '').trim(), Math.round(p.gramWeight / (p.amount || 1))])
    .filter(([n, g]) => n && g > 0 && n.length <= 14);
  return named.filter(([n], i) => named.findIndex(([m]) => m === n) === i).sort((a, b) => rank(a[0]) - rank(b[0])).slice(0, 2);
}

const rows = foods
  .filter((f) => CATEGORIES.includes(f.foodCategory.description))
  .map((f) => {
    const get = (nr) => f.foodNutrients.find((n) => n.nutrient.number === nr)?.amount;
    return [f.fdcId, f.description.replace(/ \(Includes foods for USDA.*\)/, ''), ...['208', '203', '204', '205', '291'].map((nr) => (get(nr) === undefined ? null : round(get(nr)))), servings(f.foodPortions ?? [])];
  })
  .filter((r) => r.slice(2, 6).every((v) => v !== null));
writeFileSync('src/data/produce.json', `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log(rows.length, 'foods');
