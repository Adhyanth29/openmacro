import { energyAddsUp, parseLabel, readLabel, rowsFromLines } from './label';

// Label rows as text recognition returns them once put back into rows. Typed from common
// European/US label layouts; replace with real captures when they fail on a phone.
const LABELS: Record<string, { rows: string[]; expected: ReturnType<typeof parseLabel> }> = {
  english: {
    rows: ['Nutrition', 'Typical values Per 100g Per 30g serving', 'Energy 1046kJ 314kJ', '250kcal 75kcal', 'Fat 10g 3.0g',
      'of which saturates 2.5g 0.8g', 'Carbohydrate 30g 9.0g', 'of which sugars 12g 3.6g', 'Fibre 3.5g 1.1g', 'Protein 8.2g 2.5g', 'Salt 0.5g 0.15g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2, servingG: 30 },
  },
  dutch: {
    rows: ['Voedingswaarde per 100 g per portie (25 g)', 'Energie 1046 kJ / 250 kcal 262 kJ / 63 kcal', 'Vetten 10 g 2,5 g', 'waarvan verzadigd 2,5 g 0,6 g',
      'Koolhydraten 30 g 7,5 g', 'waarvan suikers 12 g 3 g', 'Voedingsvezel 3,5 g 0,9 g', 'Eiwitten 8,2 g 2,1 g', 'Zout 0,5 g 0,13 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2, servingG: 25 },
  },
  german: {
    rows: ['Nährwerte pro 100 g', 'Brennwert 1046 kJ (250 kcal)', 'Fett 10 g', 'davon gesättigte Fettsäuren 2,5 g', 'Kohlenhydrate 30 g',
      'davon Zucker 12 g', 'Ballaststoffe 3,5 g', 'Eiweiß 8,2 g', 'Salz 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  french: {
    rows: ['Valeurs nutritionnelles pour 100 g', 'Énergie kJ/kcal 1046/250', 'Matières grasses 10 g', 'dont acides gras saturés 2,5 g', 'Glucides 30 g',
      'dont sucres 12 g', 'Fibres alimentaires 3,5 g', 'Protéines 8,2 g', 'Sel 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  italian: {
    rows: ['Valori nutrizionali medi per 100 g', 'Energia 1046 kJ 250 kcal', 'Grassi 10 g', 'di cui acidi grassi saturi 2,5 g', 'Carboidrati 30 g',
      'di cui zuccheri 12 g', 'Fibre 3,5 g', 'Proteine 8,2 g', 'Sale 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  spanish: {
    rows: ['Información nutricional por 100 g', 'Valor energético 1046 kJ / 250 kcal', 'Grasas 10 g', 'de las cuales saturadas 2,5 g',
      'Hidratos de carbono 30 g', 'de los cuales azúcares 12 g', 'Fibra alimentaria 3,5 g', 'Proteínas 8,2 g', 'Sal 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  danish: {
    rows: ['Næringsindhold pr. 100 g', 'Energi 1046 kJ / 250 kcal', 'Fedt 10 g', 'heraf mættede fedtsyrer 2,5 g', 'Kulhydrat 30 g',
      'heraf sukkerarter 12 g', 'Kostfibre 3,5 g', 'Protein 8,2 g', 'Salt 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  portuguese: {
    rows: ['Declaração nutricional por 100 g', 'Energia 1046 kJ / 250 kcal', 'Lípidos 10 g', 'dos quais saturados 2,5 g', 'Hidratos de carbono 30 g',
      'dos quais açúcares 12 g', 'Fibra 3,5 g', 'Proteínas 8,2 g', 'Sal 0,5 g'],
    expected: { per: '100g', kcal: 250, fatG: 10, carbG: 30, fiberG: 3.5, proteinG: 8.2 },
  },
  us: {
    rows: ['Nutrition Facts', '8 servings per container', 'Serving size 2/3 cup (55g)', 'Amount per serving', 'Calories 230', '% Daily Value*',
      'Total Fat 8g 10%', 'Saturated Fat 1g 5%', 'Trans Fat 0g', 'Cholesterol 0mg 0%', 'Sodium 160mg 7%', 'Total Carbohydrate 37g 13%',
      'Dietary Fiber 4g 14%', 'Total Sugars 12g', 'Includes 10g Added Sugars 20%', 'Protein 3g'],
    expected: { per: 'serving', kcal: 230, fatG: 8, carbG: 37, fiberG: 4, proteinG: 3, servingG: 55 },
  },
};

describe('parseLabel', () => {
  it.each(Object.keys(LABELS))('reads a %s label', (language) => {
    expect(parseLabel(LABELS[language].rows)).toEqual(LABELS[language].expected);
  });

  it('reads multi-language rows', () => {
    expect(parseLabel(['per 100 g', 'Energie/Energy 1046 kJ/250 kcal', 'Vetten/Fat/Fett 10 g', 'waarvan verzadigde vetzuren/of which saturates 2 g',
      'Koolhydraten/Carbohydrate 30 g', 'Eiwitten/Protein 8 g'])).toEqual({ per: '100g', kcal: 250, fatG: 10, carbG: 30, proteinG: 8 });
  });

  it('converts kJ when the label has no kcal', () => {
    expect(parseLabel(['per 100 g', 'Energy 1046 kJ', 'Fat 10 g']).kcal).toBeCloseTo(250, 0);
  });

  it('reads "<0,5 g" as zero and ignores a nutrient word without a number', () => {
    expect(parseLabel(['Low fat yoghurt', 'per 100 g', 'Fat <0,5 g', 'Fibre <0.5g'])).toEqual({ per: '100g', fatG: 0, fiberG: 0 });
  });

  it('returns no values when there is no nutrition table', () => {
    expect(parseLabel(['Best before 12.2027', 'Store in a cool dry place'])).toEqual({ per: '100g' });
  });
});

describe('rowsFromLines', () => {
  it('rebuilds table rows when the words and numbers were read as separate columns', () => {
    const line = (text: string, left: number, top: number) => ({ text, left, top, bottom: top + 20 });
    const lines = [line('Fat', 0, 100), line('Protein', 0, 130), line('10 g', 200, 103), line('8,2 g', 200, 128), line('Per 100 g', 200, 70)];
    expect(rowsFromLines(lines)).toEqual(['Per 100 g', 'Fat 10 g', 'Protein 8,2 g']);
  });
});

// Real-world failure cases found in review: each one used to give a wrong number silently.
describe('parseLabel on awkward labels', () => {
  it.each([
    [['Energie kJ 1046 kcal 250']],
    [['Energie kJ (kcal) 1046 (250)']],
    [['Energie kJ 1046', 'kcal 250']],
    [['Energy (kJ) 1046']],
    [['Énergie 1 046 kJ']],
  ])('reads kcal when units come before numbers or kJ has a thousands space: %j', (rows) => {
    expect(parseLabel(['per 100 g', ...rows]).kcal).toBeCloseTo(250, 0);
  });

  it('uses the serving column when it comes before the 100 g column', () => {
    expect(parseLabel(['Typical values Per 30g serving Per 100g', 'Fat 3.0g 10g', 'Protein 2.5g 8.2g'])).toEqual({ per: 'serving', servingG: 30, fatG: 3, proteinG: 2.5 });
  });

  it('recognises "100 gram" and "1009" (g read as 9) as the per-100 g header', () => {
    expect(parseLabel(['per 100 gram', 'Fat 10 g']).per).toBe('100g');
    expect(parseLabel(['Per 1009 Per 30g serving', 'Fat 10 g'])).toEqual({ per: '100g', servingG: 30, fatG: 10 });
  });

  it('marks drinks labelled per 100 ml', () => {
    expect(parseLabel(['Nutrition per 100 ml', 'Energy 180 kJ / 43 kcal', 'Carbohydrate 10.6 g', 'Protein 0 g'])).toEqual({ per: '100ml', kcal: 43, carbG: 10.6, proteinG: 0 });
    expect(parseLabel(['Per 100ml Per 250ml serving', 'Fat 1.5g 3.8g']).per).toBe('100ml');
  });

  it('assumes per 100 g without a header unless the label is US-style', () => {
    expect(parseLabel(['Fat 10 g']).per).toBe('100g');
    expect(parseLabel(['Serving size 1 cup (240g)', 'Total Fat 8g']).per).toBe('serving');
  });

  it('fixes common OCR slips: O for 0, "2, 5", and g read as 9 on per-100 g labels', () => {
    expect(parseLabel(['per 100 g', 'Fat 1Og', 'Protein O.5g', 'Vetten 2, 5 g', 'Carbohydrate 309'])).toEqual({ per: '100g', fatG: 10, proteinG: 0.5, carbG: 30 });
  });

  it('ignores nutrient words above the table and "Calories from Fat"', () => {
    expect(parseLabel(['Low fat yoghurt 500 g', 'High Protein 25 g per pot', 'Per 100 g', 'Energy 250 kcal', 'Fat 0.2 g', 'Protein 10 g'])).toEqual({ per: '100g', kcal: 250, fatG: 0.2, proteinG: 10 });
    expect(parseLabel(['Serving size 1 cup (228g)', 'Calories 250 Calories from Fat 110', 'Total Fat 12g 18%'])).toEqual({ per: 'serving', servingG: 228, kcal: 250, fatG: 12 });
  });

  it('skips a bracket after the nutrient word', () => {
    expect(parseLabel(['per 100 g', 'Protein (N x 6.25) 80 g']).proteinG).toBe(80);
  });

  it('ignores the US daily-value footer and pack text when finding kcal and serving size', () => {
    expect(parseLabel(['Serving size 1 cup (240g)', 'Calories', 'Calories: 2,000 2,500']).kcal).toBeUndefined();
    expect(parseLabel(['Per 100 g', 'This 500g pack contains 4 portion sized servings', 'Fat 10 g']).servingG).toBeUndefined();
    expect(parseLabel(['Per 100 g', 'Fat 10 g', '*1 portie = 30 g']).servingG).toBe(30);
  });
});

describe('energyAddsUp', () => {
  it('checks kcal against 4/9/4 (plus 2 per g of fibre) and is unknown when a value is missing', () => {
    expect(energyAddsUp({ per: '100g', kcal: 250, proteinG: 8.2, fatG: 10, carbG: 30, fiberG: 3.5 })).toBe(true);
    expect(energyAddsUp({ per: '100g', kcal: 1046, proteinG: 8.2, fatG: 10, carbG: 30 })).toBe(false);
    expect(energyAddsUp({ per: '100g', kcal: 250, fatG: 10 })).toBeUndefined();
  });
});

describe('readLabel', () => {
  it('straightens a tilted photo so values stay on their own rows', () => {
    const line = (text: string, left: number, top: number) => ({ text, left, top, bottom: top + 20 });
    // value column sits 20 px higher than the words: about 4 degrees of tilt
    const lines = [line('Per 100 g', 0, 50), line('Energy', 0, 100), line('Fat', 0, 130), line('Carbohydrate', 0, 160), line('Protein', 0, 190),
      line('250 kcal', 300, 80), line('10 g', 300, 110), line('30 g', 300, 140), line('8,2 g', 300, 170)];
    expect(readLabel(lines).values).toEqual({ per: '100g', kcal: 250, fatG: 10, carbG: 30, proteinG: 8.2 });
  });
});
