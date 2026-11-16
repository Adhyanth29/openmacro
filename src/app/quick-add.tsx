import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { localToday } from '@/core/dates';
import { MEALS, quickAdd, type Meal } from '@/db/repo';
import { mealForNow } from '@/ui/format';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';

const num = (s: string) => Number(s.replace(',', '.')) || 0;

export default function QuickAdd() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ date?: string; meal?: Meal }>();
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForNow());
  const [v, setV] = useState({ kcal: '', protein: '', fat: '', carbs: '' });
  const set = (k: keyof typeof v) => (s: string) => setV({ ...v, [k]: s });

  const fromMacros = 4 * num(v.protein) + 9 * num(v.fat) + 4 * num(v.carbs);
  const kcal = v.kcal ? num(v.kcal) : fromMacros;

  async function save() {
    await quickAdd(db, { date: params.date ?? localToday(), meal, nutrients: { kcal, proteinG: num(v.protein), fatG: num(v.fat), carbG: num(v.carbs) } });
    router.dismissAll();
  }

  return (
    <Screen>
      <Card>
        <Row>
          <Field label="Protein g" value={v.protein} onChangeText={set('protein')} keyboardType="decimal-pad" autoFocus />
          <Field label="Fat g" value={v.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
          <Field label="Carbs g" value={v.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        </Row>
        <Field label="kcal (leave empty to calculate)" value={v.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" placeholder={String(Math.round(fromMacros))} />
        <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />
      </Card>
      <T v="caption" muted>{Math.round(kcal)} kcal will be logged.</T>
      <Button label="Add" onPress={save} disabled={kcal <= 0} />
    </Screen>
  );
}
