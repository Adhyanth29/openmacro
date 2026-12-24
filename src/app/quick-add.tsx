import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { localToday } from '@/core/dates';
import { energyAddsUp, type LabelValues } from '@/core/label';
import { MEALS, quickAdd, updateEntry, type Meal } from '@/db/repo';
import { mealForNow } from '@/ui/format';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';
import { LabelScanner } from '@/ui/label-scanner';

const num = (s: string) => Number(s.replace(',', '.')) || 0;
const text = (n: number | undefined) => (n === undefined ? '' : String(Math.round(n * 10) / 10));

export default function QuickAdd() {
  const db = useSQLiteContext();
  // `entry` + its numbers: editing a logged quick add.
  const params = useLocalSearchParams<{ date?: string; meal?: Meal; entry?: string; kcal?: string; protein?: string; fat?: string; carbs?: string }>();
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForNow());
  const [v, setV] = useState({ kcal: params.kcal ?? '', protein: params.protein ?? '', fat: params.fat ?? '', carbs: params.carbs ?? '' });
  const set = (k: keyof typeof v) => (s: string) => setV({ ...v, [k]: s });
  const [scanning, setScanning] = useState(false);
  const [label, setLabel] = useState<{ values: LabelValues; base?: number; grams: string } | null>(null);

  const fromMacros = 4 * num(v.protein) + 9 * num(v.fat) + 4 * num(v.carbs);
  const kcal = v.kcal ? num(v.kcal) : fromMacros;

  /** Label values are per 100 g or per serving (base grams); scale them to the amount eaten. */
  function fill(values: LabelValues, grams: string) {
    const base = values.per === 'serving' ? values.servingG : 100;
    const scale = (n: number | undefined) => text(n === undefined ? undefined : base ? (n * num(grams)) / base : n);
    setLabel({ values, base, grams });
    setV({ kcal: scale(values.kcal), protein: scale(values.proteinG), fat: scale(values.fatG), carbs: scale(values.carbG) });
  }

  async function save() {
    const nutrients = { kcal, proteinG: num(v.protein), fatG: num(v.fat), carbG: num(v.carbs) };
    if (params.entry) {
      await updateEntry(db, Number(params.entry), { meal, grams: 0, nutrients });
      router.back();
    } else {
      await quickAdd(db, { date: params.date ?? localToday(), meal, nutrients });
      router.dismissAll();
    }
  }

  return (
    <Screen>
      <LabelScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onRead={(values) => {
          setScanning(false);
          fill(values, text(values.servingG ?? 100));
        }}
      />
      <Button label="Scan nutrition label" kind="secondary" onPress={() => setScanning(true)} />
      <Card>
        {label?.base ? (
          <Field label={`Amount eaten (${label.values.per === '100ml' ? 'ml' : 'g'})`} value={label.grams} onChangeText={(g) => fill(label.values, g)} keyboardType="decimal-pad" />
        ) : null}
        <Row>
          <Field label="Protein g" value={v.protein} onChangeText={set('protein')} keyboardType="decimal-pad" autoFocus={!params.entry} />
          <Field label="Fat g" value={v.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
          <Field label="Carbs g" value={v.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        </Row>
        <Field label="kcal (leave empty to calculate)" value={v.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" placeholder={String(Math.round(fromMacros))} />
        {label && (
          <T v="caption" muted>
            Read from the label: check the numbers before adding.
            {energyAddsUp(label.values) === false && ' kcal doesn’t match protein, fat and carbs, so one of them was probably misread.'}
          </T>
        )}
        <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />
      </Card>
      <T v="caption" muted>{Math.round(kcal)} kcal will be logged.</T>
      <Button label={params.entry ? 'Save changes' : 'Add'} onPress={save} disabled={kcal <= 0} />
    </Screen>
  );
}
