import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import type { Food } from '@/core/food';
import { Row, T } from './kit';
import { space, useColors } from './theme';

const SOURCE: Record<Food['source'], string> = { off: 'Open Food Facts', usda: 'USDA', custom: 'My food' };

/** A food in a list: tap opens it; the optional + logs it straight away. */
export function FoodRow({ food, detail, onPress, onQuickLog }: { food: Food; detail?: string; onPress: () => void; onQuickLog?: () => void }) {
  const c = useColors();
  return (
    <Row style={{ paddingVertical: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${food.name}${food.brand ? `, ${food.brand}` : ''}`} onPress={onPress} style={{ flex: 1 }}>
        <T numberOfLines={1}>{food.name}</T>
        <T v="caption" muted numberOfLines={1}>
          {[food.brand, detail ?? `${Math.round(food.per100g.kcal)} kcal / 100 g`, SOURCE[food.source]].filter(Boolean).join(' · ')}
        </T>
      </Pressable>
      {onQuickLog && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Log ${food.name} again`} hitSlop={12} onPress={onQuickLog}>
          <Ionicons name="add-circle-outline" size={28} color={c.accent} />
        </Pressable>
      )}
    </Row>
  );
}
