import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { dayNumber } from '@/core/dates';
import { macroShares, type Nutrients } from '@/core/food';
import type { WeighIn } from '@/core/trend';
import { Row, T } from './kit';
import { radius, space, useColors } from './theme';

/**
 * Calories eaten against target as a ring, split by protein, fat and carbs, with the remaining number
 * and each macro's share of the calories in the middle.
 */
export function CalorieRing({ eaten, target, size = 180 }: { eaten: Nutrients; target: number; size?: number }) {
  const c = useColors();
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const frac = target > 0 ? Math.min(eaten.kcal / target, 1) : 0;
  const left = Math.round(target - eaten.kcal);
  const s = macroShares(eaten);
  const parts = [
    { name: 'Protein', short: 'P', share: s.protein, color: c.protein },
    { name: 'Fat', short: 'F', share: s.fat, color: c.fat },
    { name: 'Carbs', short: 'C', share: s.carbs, color: c.carbs },
  ];
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((a, p) => a + p.share, 0)); // fraction of the eaten arc before each part
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  const hasMacros = s.protein + s.fat + s.carbs > 0;
  return (
    <View
      accessible
      accessibilityLabel={
        `${Math.round(eaten.kcal)} of ${Math.round(target)} calories eaten, ${Math.abs(left)} ${left >= 0 ? 'remaining' : 'over'}.` +
        (hasMacros ? ` Calories from ${parts.map((p) => `${p.name.toLowerCase()} ${pct(p.share)}`).join(', ')}.` : '')
      }
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.track} strokeWidth={stroke} fill="none" />
        {parts.map((p, i) => (
          <Circle
            key={p.name}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={p.color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${circ * frac * p.share} ${circ}`}
            transform={`rotate(${-90 + 360 * frac * starts[i]} ${size / 2} ${size / 2})`}
          />
        ))}
      </Svg>
      <T v="number">{Math.abs(left)}</T>
      <T v="caption" muted={left >= 0} color={left < 0 ? c.danger : undefined}>{left >= 0 ? 'kcal left' : 'kcal over'}</T>
      {hasMacros && (
        <Row style={{ gap: space.sm, marginTop: space.xs }}>
          {parts.map((p) => (
            <T key={p.name} v="caption" color={p.color} style={{ fontWeight: '700' }}>{p.short} {pct(p.share)}</T>
          ))}
        </Row>
      )}
    </View>
  );
}

/** One macro: label, amount vs target, and a thin progress bar in the macro's colour. */
export function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const c = useColors();
  const frac = target > 0 ? Math.min(value / target, 1) : 0;
  return (
    <View accessible accessibilityLabel={`${label} ${Math.round(value)} of ${Math.round(target)} grams`} style={{ gap: space.xs, flex: 1 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="caption" color={color} style={{ fontWeight: '700' }}>{label}</T>
        <T v="caption" muted>{Math.round(value)}/{Math.round(target)}g</T>
      </Row>
      <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: c.track }}>
        <View style={{ width: `${frac * 100}%`, height: 6, borderRadius: radius.pill, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** Scale weights as dots and the trend weight as a line. */
export function WeightChart({ weighIns, trend, height = 160 }: { weighIns: WeighIn[]; trend: WeighIn[]; height?: number }) {
  const c = useColors();
  const width = 320;
  if (weighIns.length < 2) {
    return <T muted>Add at least two weigh-ins to see your trend.</T>;
  }
  const all = [...weighIns, ...trend];
  const [x0, x1] = [Math.min(...all.map((w) => dayNumber(w.date))), Math.max(...all.map((w) => dayNumber(w.date)))];
  const [y0, y1] = [Math.min(...all.map((w) => w.kg)) - 0.5, Math.max(...all.map((w) => w.kg)) + 0.5];
  const x = (d: string) => ((dayNumber(d) - x0) / Math.max(x1 - x0, 1)) * (width - 8) + 4;
  const y = (kg: number) => height - 4 - ((kg - y0) / (y1 - y0)) * (height - 8);
  const first = trend[0];
  const last = trend[trend.length - 1];
  return (
    <View
      accessible
      accessibilityLabel={`Weight chart. Trend went from ${first.kg.toFixed(1)} to ${last.kg.toFixed(1)} kilograms.`}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {weighIns.map((w) => (
          <Circle key={w.date} cx={x(w.date)} cy={y(w.kg)} r={2.5} fill={c.muted} />
        ))}
        <Polyline points={trend.map((w) => `${x(w.date)},${y(w.kg)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
      </Svg>
    </View>
  );
}
