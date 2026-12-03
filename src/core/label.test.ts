import { parseLabel, rowsFromLines } from './label';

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
    expect(parseLabel(['Best before 12.2027', 'Store in a cool dry place'])).toEqual({ per: 'serving' });
  });
});

describe('rowsFromLines', () => {
  it('rebuilds table rows when the words and numbers were read as separate columns', () => {
    const line = (text: string, left: number, top: number) => ({ text, left, top, bottom: top + 20 });
    const lines = [line('Fat', 0, 100), line('Protein', 0, 130), line('10 g', 200, 103), line('8,2 g', 200, 128), line('Per 100 g', 200, 70)];
    expect(rowsFromLines(lines)).toEqual(['Per 100 g', 'Fat 10 g', 'Protein 8,2 g']);
  });
});
