import { macroShares } from './food';

describe('macroShares', () => {
  it('splits calories from protein (4/g), fat (9/g) and carbs (4/g)', () => {
    // 100 kcal protein, 90 kcal fat, 210 kcal carbs = 400 kcal
    expect(macroShares({ kcal: 400, proteinG: 25, fatG: 10, carbG: 52.5 })).toEqual({ protein: 0.25, fat: 0.225, carbs: 0.525 });
  });

  it('is all zero when nothing is eaten', () => {
    expect(macroShares({ kcal: 0, proteinG: 0, fatG: 0, carbG: 0 })).toEqual({ protein: 0, fat: 0, carbs: 0 });
  });
});
