import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { saveFood } from '@/db/repo';
import { Button, Card, Field, Row, Screen, T } from '@/ui/kit';

const num = (s: string) => Number(s.replace(',', '.'));

export default function CustomFood() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ barcode?: string; date?: string; meal?: string }>();
  const [f, setF] = useState({ name: '', brand: '', barcode: params.barcode ?? '', servingName: '1 serving', grams: '', kcal: '', protein: '', fat: '', carbs: '' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  const grams = num(f.grams);
  const values = [num(f.kcal), num(f.protein), num(f.fat), num(f.carbs)];
  const valid = f.name.trim() && grams > 0 && values.every((v) => Number.isFinite(v) && v >= 0);

  async function save() {
    const per = (v: number) => (v * 100) / grams;
    const id = await saveFood(db, {
      source: 'custom',
      sourceId: String(Date.now()),
      barcode: f.barcode.trim() || undefined,
      name: f.name.trim(),
      brand: f.brand.trim() || undefined,
      per100g: { kcal: per(values[0]), proteinG: per(values[1]), fatG: per(values[2]), carbG: per(values[3]) },
      servings: [{ name: `${f.servingName.trim() || 'serving'} (${grams} g)`, grams }],
    });
    router.replace({ pathname: '/food/[id]', params: { id, date: params.date, meal: params.meal } });
  }

  return (
    <Screen>
      <T muted>Copy the numbers from the nutrition label. Saved on this phone only.</T>
      <Card>
        <Field label="Name" value={f.name} onChangeText={set('name')} placeholder="Greek yoghurt 0%" />
        <Row>
          <Field label="Brand (optional)" value={f.brand} onChangeText={set('brand')} />
          <Field label="Barcode (optional)" value={f.barcode} onChangeText={set('barcode')} keyboardType="number-pad" />
        </Row>
      </Card>
      <Card>
        <T v="label">Per serving</T>
        <Row>
          <Field label="Serving name" value={f.servingName} onChangeText={set('servingName')} />
          <Field label="Serving size (g)" value={f.grams} onChangeText={set('grams')} keyboardType="decimal-pad" placeholder="150" />
        </Row>
        <Row>
          <Field label="kcal" value={f.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" />
          <Field label="Protein g" value={f.protein} onChangeText={set('protein')} keyboardType="decimal-pad" />
          <Field label="Fat g" value={f.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
          <Field label="Carbs g" value={f.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        </Row>
      </Card>
      <Button label="Save food" onPress={save} disabled={!valid} />
    </Screen>
  );
}
