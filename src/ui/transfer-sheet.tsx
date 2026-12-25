import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ISODate } from '@/core/dates';
import { MEALS, type Meal } from '@/db/repo';
import { DayStepper } from '@/ui/day-stepper';
import { Button, Segmented, T } from '@/ui/kit';
import { radius, space, useColors } from '@/ui/theme';

/** Bottom sheet that asks which day and meal the selected entries go to. `meal: null` keeps each entry's own meal. */
export function TransferSheet({ verb, count, initialDate, onClose, onConfirm }: { verb: 'Copy' | 'Move'; count: number; initialDate: ISODate; onClose: () => void; onConfirm: (date: ISODate, meal: Meal | null) => unknown }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState(initialDate);
  const [meal, setMeal] = useState<Meal | 'same'>('same');
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: space.lg + insets.bottom }]}>
        <T v="label" muted>{`${verb} ${count} ${count === 1 ? 'item' : 'items'} to`}</T>
        <DayStepper date={date} onChange={setDate} />
        <Segmented label="Meal" options={[{ value: 'same', label: 'Keep each item’s meal' }]} value={meal} onChange={setMeal} />
        <Segmented label="Meal" options={MEALS} value={meal as Meal} onChange={setMeal} />
        <Button label={`${verb} here`} onPress={() => onConfirm(date, meal === 'same' ? null : meal)} />
        <Button label="Cancel" kind="secondary" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { padding: space.lg, gap: space.md, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
});
