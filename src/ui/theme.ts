import { useColorScheme } from '@/hooks/use-color-scheme';

/** Design tokens. Each macro keeps one hue everywhere; labels always accompany colour. */
const light = {
  bg: '#F4F4F5',
  surface: '#FFFFFF',
  text: '#111113',
  muted: '#60646C',
  border: '#E4E4E7',
  field: '#8B8D98', // input/control outline: 3:1 against surface (WCAG 1.4.11)
  accent: '#0B6BCB',
  onAccent: '#FFFFFF',
  danger: '#C62A2F',
  kcal: '#111113',
  protein: '#C42F35',
  fat: '#8F5B00',
  carbs: '#08776B',
  track: '#E9E9EC',
};

const dark: typeof light = {
  bg: '#0B0B0C',
  surface: '#18181B',
  text: '#EDEDEF',
  muted: '#A1A1AA',
  border: '#2A2A2E',
  field: '#6F7178',
  accent: '#4C9AFF',
  onAccent: '#0B0B0C',
  danger: '#FF6369',
  kcal: '#EDEDEF',
  protein: '#FF6369',
  fat: '#FFC53D',
  carbs: '#3DD9C1',
  track: '#27272A',
};

export type Colors = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, pill: 999 } as const;
export const type = {
  caption: { fontSize: 12, lineHeight: 16 },
  body: { fontSize: 16, lineHeight: 22 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' as const },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  number: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, fontVariant: ['tabular-nums' as const] },
  hero: { fontSize: 40, lineHeight: 46, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] },
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
