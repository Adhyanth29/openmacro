import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { energyAddsUp, type LabelValues } from '@/core/label';
import { ML } from '@/core/food';
import { saveFood } from '@/db/repo';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';
import { LabelScanner } from '@/ui/label-scanner';

const num = (s: string) => Number(s.replace(',', '.'));
const text = (n: number | undefined) => (n === undefined ? '' : String(Math.round(n * 10) / 10));
const PER = [{ value: 'serving' as const, label: 'Serving' }, { value: '100g' as const, label: '100 g' }, { value: '100ml' as const, label: '100 ml' }];

export default function CustomFood() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ barcode?: string; date?: string; meal?: string; scan?: string }>();
  const [scanning, setScanning] = useState(params.scan === '1');
  const [missing, setMissing] = useState<string[] | null>(null);
  const [mismatch, setMismatch] = useState(false);
  const [f, setF] = useState({ name: '', brand: '', barcode: params.barcode ?? '', servingName: '1 serving', grams: '', per: 'serving' as LabelValues['per'], kcal: '', protein: '', fat: '', carbs: '', fiber: '' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  const grams = num(f.grams);
  const values = [num(f.kcal), num(f.protein), num(f.fat), num(f.carbs)];
  const valid = f.name.trim() && grams > 0 && values.every((v) => Number.isFinite(v) && v >= 0);

  function fromLabel(v: LabelValues) {
    setScanning(false);
    setMismatch(energyAddsUp(v) === false);
    setMissing(Object.entries({ kcal: v.kcal, protein: v.proteinG, fat: v.fatG, carbs: v.carbG }).filter(([, n]) => n === undefined).map(([k]) => k));
    // Reset serving fields on every scan so a previous label's size isn't reused.
    const serving = v.servingG ? { servingName: '1 serving', grams: text(v.servingG) } : v.per !== 'serving' ? { servingName: v.per === '100ml' ? '100 ml' : '100 g', grams: '100' } : { servingName: '1 serving', grams: '' };
    setF({ ...f, ...serving, per: v.per, kcal: text(v.kcal), protein: text(v.proteinG), fat: text(v.fatG), carbs: text(v.carbG), fiber: text(v.fiberG) });
  }

  async function save() {
    const per = (v: number) => (f.per === 'serving' ? (v * 100) / grams : v);
    const fiber = f.fiber ? { fiberG: per(num(f.fiber)) } : {}; // only set by a label scan; the form has no fibre field
    const id = await saveFood(db, {
      source: 'custom',
      sourceId: String(Date.now()),
      barcode: f.barcode.trim() || undefined,
      name: f.name.trim(),
      brand: f.brand.trim() || undefined,
      per100g: { kcal: per(values[0]), proteinG: per(values[1]), fatG: per(values[2]), carbG: per(values[3]), ...fiber },
      servings: [...(f.per === '100ml' ? [ML] : []), { name: `${f.servingName.trim() || 'serving'} (${grams} ${f.per === '100ml' ? 'ml' : 'g'})`, grams }],
    });
    router.replace({ pathname: '/food/[id]', params: { id, date: params.date, meal: params.meal } });
  }

  return (
    <Screen>
      <LabelScanner visible={scanning} onClose={() => setScanning(false)} onRead={fromLabel} />
      <T muted>Scan the nutrition label or type the numbers from it. Saved on this phone only.</T>
      <Button label="Scan nutrition label" kind="secondary" onPress={() => setScanning(true)} />
      <Card>
        <Field label="Name" value={f.name} onChangeText={set('name')} placeholder="Greek yoghurt 0%" />
        <Row>
          <Field label="Brand (optional)" value={f.brand} onChangeText={set('brand')} />
          <Field label="Barcode (optional)" value={f.barcode} onChangeText={set('barcode')} keyboardType="number-pad" />
        </Row>
      </Card>
      <Card>
        <Row>
          <Field label="Serving name" value={f.servingName} onChangeText={set('servingName')} />
          <Field label="Serving size (g)" value={f.grams} onChangeText={set('grams')} keyboardType="decimal-pad" placeholder="150" />
        </Row>
        <Segmented label="Values per" options={PER} value={f.per} onChange={(per) => setF({ ...f, per })} />
        <Row>
          <Field label="kcal" value={f.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" />
          <Field label="Protein g" value={f.protein} onChangeText={set('protein')} keyboardType="decimal-pad" />
          <Field label="Fat g" value={f.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
          <Field label="Carbs g" value={f.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        </Row>
        {missing && (
          <T v="caption" muted>
            Read from the label: check the numbers before saving.{missing.length > 0 && ` Couldn’t read ${missing.join(', ')}.`}
            {mismatch && ' kcal doesn’t match protein, fat and carbs, so one of them was probably misread.'}
          </T>
        )}
      </Card>
      <Button label="Save food" onPress={save} disabled={!valid} />
    </Screen>
  );
}
