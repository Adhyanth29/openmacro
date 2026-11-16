import { checkIn } from './coach';

const male80 = { sex: 'male' as const, kg: 80, cm: 180 };

describe('checkIn', () => {
  it('sets the first target from expenditure and goal rate, uncapped', () => {
    // 2500 - 0.005 * 80 kg * 7700 / 7 = 2060 kcal
    // protein 2.0 g/kg in a deficit = 160 g; fat max(30% kcal = 68.67 g, 0.6 g/kg = 48 g); carbs (2060 - 640 - 618) / 4
    const t = checkIn({ ...male80, expenditure: 2500, goalRate: -0.005 });
    expect(t.kcal).toBeCloseTo(2060, 6);
    expect(t.proteinG).toBeCloseTo(160, 6);
    expect(t.fatG).toBeCloseTo(68.667, 2);
    expect(t.carbG).toBeCloseTo(200.5, 2);
    expect(t.floorApplied).toBe(false);
  });

  it('moves at most 150 kcal from the previous target', () => {
    expect(checkIn({ ...male80, expenditure: 2500, goalRate: -0.005, previousKcal: 2300 }).kcal).toBe(2150);
    expect(checkIn({ ...male80, expenditure: 2500, goalRate: -0.005, previousKcal: 1800 }).kcal).toBe(1950);
  });

  it('never goes below the floor for the sex, and says so', () => {
    // 1500 - 0.01 * 50 * 1100 = 950 -> floored to 1200
    const t = checkIn({ sex: 'female', kg: 50, cm: 160, expenditure: 1500, goalRate: -0.01 });
    expect(t.kcal).toBe(1200);
    expect(t.floorApplied).toBe(true);
  });

  it('limits the goal rate to 1% of body weight per week', () => {
    expect(checkIn({ ...male80, expenditure: 2500, goalRate: -0.02 }).kcal).toBeCloseTo(2500 - 880, 6);
  });

  it('bases protein on the weight at BMI 25 when BMI is over 30', () => {
    // 25 * 1.75^2 = 76.5625 kg; x 2.0 g/kg
    expect(checkIn({ sex: 'male', kg: 120, cm: 175, expenditure: 3200, goalRate: -0.005 }).proteinG).toBeCloseTo(153.125, 6);
  });

  it('uses 1.8 g/kg protein when not in a deficit', () => {
    expect(checkIn({ ...male80, expenditure: 2500, goalRate: 0.0025 }).proteinG).toBeCloseTo(144, 6);
  });
});

describe('checkIn macro totals', () => {
  it('never adds up to more calories than the target, even at high body weight', () => {
    const t = checkIn({ sex: 'male', kg: 170, cm: 180, expenditure: 3000, goalRate: -0.01 });
    expect(4 * t.proteinG + 9 * t.fatG + 4 * t.carbG).toBeLessThanOrEqual(t.kcal + 1e-9);
  });
});
