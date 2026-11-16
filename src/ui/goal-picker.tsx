import { View } from 'react-native';

import { fmtWeight } from './format';
import { Segmented, T } from './kit';
import { space } from './theme';

const DIRECTIONS = [
  { value: -1, label: 'Lose' },
  { value: 0, label: 'Maintain' },
  { value: 1, label: 'Gain' },
];
const RATES = {
  [-1]: [0.0025, 0.005, 0.0075, 0.01],
  [1]: [0.0025, 0.005],
} as Record<number, number[]>;

/** Goal rate as a signed fraction of body weight per week. */
export function GoalPicker({ value, onChange, kg, unit }: { value: number; onChange: (rate: number) => void; kg?: number; unit: 'kg' | 'lb' }) {
  const dir = Math.sign(value);
  const perWeek = (r: number) => (kg ? ` (${fmtWeight(r * kg, unit, 2)}/wk)` : '');
  return (
    <View style={{ gap: space.sm }}>
      <Segmented label="Goal" options={DIRECTIONS} value={dir} onChange={(d) => onChange(d === 0 ? 0 : d * RATES[d][1])} />
      {dir !== 0 && (
        <Segmented
          label="Rate per week"
          options={RATES[dir].map((r) => ({ value: r * dir, label: `${(r * 100).toFixed(2).replace(/0$/, '')}%` }))}
          value={value}
          onChange={onChange}
        />
      )}
      <T v="caption" muted>
        {dir === 0 ? 'Keep your weight where it is.' : `${dir < 0 ? 'Lose' : 'Gain'} ${(Math.abs(value) * 100).toFixed(2)}% of body weight per week${perWeek(Math.abs(value))}.`}
      </T>
    </View>
  );
}
