/** Reads nutrition-label values out of text recognition output. Pure: no camera, no OCR library. */
export type LabelLine = { text: string; left: number; top: number; bottom: number };
export type LabelValues = {
  per: '100g' | '100ml' | 'serving'; // 100ml: a drink; ml counts as g
  kcal?: number;
  proteinG?: number;
  fatG?: number;
  carbG?: number;
  fiberG?: number;
  servingG?: number;
};

/**
 * Puts recognised lines back into table rows: a line joins the current row when its middle is inside the row's first line.
 * `shear` straightens a tilted photo (pixels of drop per pixel to the right).
 */
export function rowsFromLines(lines: LabelLine[], shear = 0): string[] {
  const y = (l: LabelLine) => (l.top + l.bottom) / 2 - shear * l.left;
  const rows: LabelLine[][] = [];
  for (const line of [...lines].sort((a, b) => y(a) - y(b))) {
    const row = rows.at(-1);
    if (row && y(line) <= y(row[0]) + (row[0].bottom - row[0].top) / 2) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => row.sort((a, b) => a.left - b.left).map((l) => l.text).join(' '));
}

const SHEARS = [0, -0.03, 0.03, -0.06, 0.06, -0.1, 0.1, -0.15, 0.15];

/** Tries a few tilt corrections and keeps the reading with the most values (and kcal that matches the macros). */
export function readLabel(lines: LabelLine[]): { values: LabelValues; rows: string[] } {
  let best = { values: parseLabel([]), rows: [] as string[] };
  let bestScore = -1;
  for (const shear of SHEARS) {
    const rows = rowsFromLines(lines, shear);
    const values = parseLabel(rows);
    const found = [values.kcal, values.proteinG, values.fatG, values.carbG, values.fiberG].filter((v) => v !== undefined).length;
    const score = found + (energyAddsUp(values) ? 2 : 0);
    if (score > bestScore) [best, bestScore] = [{ values, rows }, score];
  }
  return best;
}

/** kcal against 4 kcal/g protein and carbs, 9 fat, 2 fibre (EU). Undefined until all four main values are known. */
export function energyAddsUp(v: LabelValues): boolean | undefined {
  if (v.kcal === undefined || v.proteinG === undefined || v.fatG === undefined || v.carbG === undefined) return undefined;
  const fromMacros = 4 * v.proteinG + 9 * v.fatG + 4 * v.carbG + 2 * (v.fiberG ?? 0);
  return Math.abs(v.kcal - fromMacros) <= 0.2 * v.kcal + 10;
}

// Keywords after normalising (lower case, accents removed, ß→ss, æ→ae). Add a language by adding its words.
const NUTRIENTS = {
  fatG: /\b(fat|fats|vet|vetten|fett|fedt|grassi|grasas|gorduras?|lipides|lipidos|matieres grasses)\b/,
  carbG: /\b(carbohydrates?|carbs|koolhydraten|kohlenhydrate|carboidrati|glucides|hidratos de carbono|carbohidratos|kulhydrat(er)?|kolhydrater|karbohydrat(er)?)\b/,
  fiberG: /\b(fib(er|re|ra|ras|res)|vezels?|voedingsvezels?|ballaststoffe|kostfibre?r?)\b/,
  proteinG: /\b(proteins?|proteine|proteines|proteinas?|eiwit(ten)?|eiweiss)\b/,
};
const ENERGY = /\b(energy|energie|energia|energi|brennwert|valor energetico|calories(?!\s*:))\b/; // "Calories:" is the US daily-value footer
// "of which saturates", "Saturated Fat", "Calories from Fat": rows that repeat a main nutrient word.
const SUB_ROW = /\b(of which|waarvan|davon|dont|di cui|de las cuales|de los cuales|dos quais|das quais|heraf|hvoraf|varav|hvorav|saturated|saturi|trans|includes|from)\b/;
const HUNDRED = /\b100\s*(g|gr|gram|grams|gramm|ml|9)\b/; // "1009": OCR often reads g as 9
const PER_100 = /\b(per|pro|pour|por|pr|je|for)?\.?\s*100\s*(g|gr|gram|grams|gramm|ml|9)\b/g;
const SERVING = /\b(serving|portion|portie|porzione|porcion|porcao)\b/;
const SERVING_SIZE = /\b((serving size|portion size|portiegrootte|portionsgrosse)\b|1\s*(serving|portion|portie|porzione|porcion|porcao)\s*=)/;
const US_LABEL = /\b(calories|serving size|daily value)\b/;

const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/æ/g, 'ae')
    .replace(/(?<=\d)o|o(?=[.,]?\d)/g, '0') // OCR reads 0 as O
    .replace(/(\d), (\d)/g, '$1,$2'); // "2, 5 g"
const toNum = (s: string) => Number(s.replace(',', '.'));
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const KJ_NUM = String.raw`(\d{1,2}[ .,]\d{3}(?!\d)|\d+(?:[.,]\d+)?)`; // "1 046 kJ"
const kjToKcal = (s: string) => Number(s.replace(/[ .,](?=\d{3}$)/, '').replace(',', '.')) / 4.184;

/** First amount that is not a percentage; "<0,5" (a trace) counts as 0. */
function firstAmount(s: string): number | undefined {
  for (const m of s.matchAll(new RegExp(String.raw`(<\s*)?${NUM}(\s*%)?`, 'g'))) {
    if (!m[3]) return m[1] ? 0 : toNum(m[2]);
  }
}

function kcalFrom(row: string, nextRow: string, isCalories: boolean): number | undefined {
  const s = `${row} ${nextRow}`;
  const firstNum = s.search(/\d/);
  const unit = s.search(/kj|kcal/);
  if (firstNum >= 0 && unit >= 0 && unit < firstNum) {
    // Units before numbers: "kJ/kcal 1046/250", "kJ 1046 kcal 250", "(kJ) 1046"
    const units = s.slice(0, firstNum);
    if (units.includes('kj') && units.includes('kcal')) {
      const nums = [...s.slice(firstNum).matchAll(new RegExp(NUM, 'g'))].map((m) => toNum(m[1]));
      return units.indexOf('kj') < units.indexOf('kcal') ? nums[1] : nums[0];
    }
    const kcal = s.match(new RegExp(String.raw`kcal\D{0,3}${NUM}`));
    if (kcal) return toNum(kcal[1]);
    const kj = s.match(new RegExp(String.raw`kj\D{0,3}${KJ_NUM}`));
    if (kj) return kjToKcal(kj[1]);
  } else if (unit >= 0) {
    const kcal = s.match(new RegExp(String.raw`${NUM}\s*kcal`));
    if (kcal) return toNum(kcal[1]);
    const kj = s.match(new RegExp(String.raw`${KJ_NUM}\s*kj`));
    if (kj) return kjToKcal(kj[1]);
  }
  return isCalories ? firstAmount(row) : undefined; // US: "Calories 230"
}

/** First row (from `start`) with the keyword and a number after it. EU labels put the per-100 g column first. */
function find(rows: string[], start: number, keyword: RegExp, read: (rest: string, i: number, word: string) => number | undefined, skip?: RegExp) {
  for (let i = start; i < rows.length; i++) {
    if (skip?.test(rows[i])) continue;
    const m = rows[i].match(keyword);
    const v = m ? read(rows[i].slice(m.index! + m[0].length), i, m[0]) : undefined;
    if (v !== undefined) return v;
  }
}

export function parseLabel(rawRows: string[]): LabelValues {
  const rows = rawRows.map(norm);
  const header = rows.findIndex((r) => HUNDRED.test(r));
  const servingAt = header >= 0 ? rows[header].search(SERVING) : -1;
  const servingFirst = servingAt >= 0 && servingAt < rows[header].search(HUNDRED); // "Per 30g serving | Per 100g"
  const per = header >= 0 ? (servingFirst ? 'serving' : rows[header].match(HUNDRED)![1] === 'ml' ? '100ml' : '100g') : rows.some((r) => US_LABEL.test(r)) ? 'serving' : '100g';
  const result: LabelValues = { per };

  // The table starts at the energy or "per 100 g" row; words above it ("Low fat yoghurt") are product text.
  const tableStart = Math.max(0, rows.findIndex((r) => ENERGY.test(r) || HUNDRED.test(r)));
  const kcal = find(rows, tableStart, ENERGY, (rest, i, word) => kcalFrom(rest, rows[i + 1] ?? '', word === 'calories'));
  if (kcal !== undefined) result.kcal = kcal;
  for (const [key, keyword] of Object.entries(NUTRIENTS) as [keyof typeof NUTRIENTS, RegExp][]) {
    let v = find(rows, tableStart, keyword, (rest) => firstAmount(rest.replace(/^\s*\([^)]*\)/, '')), SUB_ROW); // "Protein (N x 6.25)"
    if (v !== undefined && per !== 'serving' && v > 100 && Number.isInteger(v) && v % 10 === 9) v = (v - 9) / 10; // "309": 30 g read as 309
    if (v !== undefined) result[key] = v;
  }
  for (const row of rows.filter((r, i) => i === header || SERVING_SIZE.test(r))) {
    const m = row.replace(PER_100, ' ').match(new RegExp(String.raw`${NUM}\s*(g|ml)\b`));
    if (m) {
      result.servingG = toNum(m[1]);
      break;
    }
  }
  return result;
}
