import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { addDays, localToday, type ISODate } from '@/core/dates';
import { dayLabel } from '@/ui/format';
import { Row, T } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Previous/next arrows around a day. Future days are allowed, for planning ahead. */
export function DayStepper({ date, onChange }: { date: ISODate; onChange: (d: ISODate) => void }) {
  const c = useColors();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous day" hitSlop={12} onPress={() => onChange(addDays(date, -1))}>
        <Ionicons name="chevron-back" size={24} color={c.text} />
      </Pressable>
      <T v="title" accessibilityRole="header">{dayLabel(date, localToday())}</T>
      <Pressable accessibilityRole="button" accessibilityLabel="Next day" hitSlop={12} onPress={() => onChange(addDays(date, 1))}>
        <Ionicons name="chevron-forward" size={24} color={c.text} />
      </Pressable>
    </Row>
  );
}
