/** Reads nutrition-label values out of text recognition output. Pure: no camera, no OCR library. */
export type LabelLine = { text: string; left: number; top: number; bottom: number };
export type LabelValues = {
  per: '100g' | 'serving';
  kcal?: number;
  proteinG?: number;
  fatG?: number;
  carbG?: number;
  fiberG?: number;
  servingG?: number;
};

/** Puts recognised lines back into table rows: a line joins the current row when its middle is inside the row's first line. */
// shortcut: assumes the photo is roughly level; a strongly tilted label mixes rows, fix by rotating boxes if users hit it.
export function rowsFromLines(lines: LabelLine[]): string[] {
  const mid = (l: LabelLine) => (l.top + l.bottom) / 2;
  const rows: LabelLine[][] = [];
  for (const line of [...lines].sort((a, b) => mid(a) - mid(b))) {
    const row = rows.at(-1);
    if (row && mid(line) <= row[0].bottom) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => row.sort((a, b) => a.left - b.left).map((l) => l.text).join(' '));
}

// Keywords after normalising (lower case, accents removed, ß→ss, æ→ae). Add a language by adding its words.
const NUTRIENTS = {
  fatG: /\b(fat|fats|vet|vetten|fett|fedt|grassi|grasas|gorduras?|lipides|lipidos|matieres grasses)\b/,
  carbG: /\b(carbohydrates?|carbs|koolhydraten|kohlenhydrate|carboidrati|glucides|hidratos de carbono|carbohidratos|kulhydrat(er)?|kolhydrater|karbohydrat(er)?)\b/,
  fiberG: /\b(fib(er|re|ra|ras|res)|vezels?|voedingsvezels?|ballaststoffe|kostfibre?r?)\b/,
  proteinG: /\b(proteins?|proteine|proteines|proteinas?|eiwit(ten)?|eiweiss)\b/,
};
const ENERGY = /\b(energy|energie|energia|energi|brennwert|valor energetico|calories)\b/;
// "of which saturates", "Saturated Fat", "di cui acidi grassi saturi": sub-rows that repeat a main nutrient word.
const SUB_ROW = /\b(of which|waarvan|davon|dont|di cui|de las cuales|de los cuales|dos quais|das quais|heraf|hvoraf|varav|hvorav|saturated|saturi|trans|includes)\b/;
const SERVING = /\b(serving|portion|portie|porzione|porcion|porcao)\b/;
const PER_100 = /\b(per|pro|pour|por|pr|je|for)?\.?\s*100\s*(g|ml)\b/g;

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/æ/g, 'ae');
const toNum = (s: string) => Number(s.replace(',', '.'));
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;

/** First amount that is not a percentage; "<0,5" (a trace) counts as 0. */
function firstAmount(s: string): number | undefined {
  for (const m of s.matchAll(new RegExp(String.raw`(<\s*)?${NUM}(\s*%)?`, 'g'))) {
    if (!m[3]) return m[1] ? 0 : toNum(m[2]);
  }
}

function kcalFrom(row: string, nextRow: string): number | undefined {
  const s = `${row} ${nextRow}`;
  const kcal = s.match(new RegExp(String.raw`${NUM}\s*kcal`));
  if (kcal) return toNum(kcal[1]);
  const pair = s.match(new RegExp(String.raw`kj\s*/\s*kcal\D*?${NUM}\s*/\s*${NUM}`)); // "kJ/kcal 1046/250"
  if (pair) return toNum(pair[2]);
  const kj = s.match(new RegExp(String.raw`${NUM}\s*kj`));
  if (kj) return toNum(kj[1]) / 4.184;
  return firstAmount(row); // US: "Calories 230"
}

/** Finds a row with the keyword and reads the first number after it (EU labels put the per-100 g column first). */
function valueAfter(rows: string[], keyword: RegExp, read: (rest: string, i: number) => number | undefined) {
  for (const [i, row] of rows.entries()) {
    const m = SUB_ROW.test(row) ? null : row.match(keyword);
    const v = m ? read(row.slice(m.index! + m[0].length), i) : undefined;
    if (v !== undefined) return v;
  }
}

export function parseLabel(rawRows: string[]): LabelValues {
  const rows = rawRows.map(norm);
  const result: LabelValues = { per: rows.some((r) => /\b100\s*(g|ml)\b/.test(r)) ? '100g' : 'serving' };
  // kcal is often on the row below "Energy 1046 kJ".
  const kcal = valueAfter(rows, ENERGY, (rest, i) => kcalFrom(rest, rows[i + 1] ?? ''));
  if (kcal !== undefined) result.kcal = kcal;
  for (const [key, keyword] of Object.entries(NUTRIENTS) as [keyof typeof NUTRIENTS, RegExp][]) {
    const v = valueAfter(rows, keyword, (rest) => firstAmount(rest));
    if (v !== undefined) result[key] = v;
  }
  for (const row of rows.filter((r) => SERVING.test(r))) {
    const m = row.replace(PER_100, ' ').match(new RegExp(String.raw`${NUM}\s*(g|ml)\b`));
    if (m) {
      result.servingG = toNum(m[1]);
      break;
    }
  }
  return result;
}
