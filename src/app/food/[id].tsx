import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { localToday } from '@/core/dates';
import { ML, nutrientsFor, type Serving } from '@/core/food';
import { addServing, getFood, logFood, MEALS, updateEntry, type Meal } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { mealForNow } from '@/ui/format';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const GRAM: Serving = { name: 'g', grams: 1 };
const num = (s: string) => Number(s.replace(',', '.')) || 0;

/** Log a food, or edit a logged entry of it (`entry` + `grams` params). Amounts are free grams (ml for drinks) unless a serving is picked. */
export default function FoodDetail() {
  const db = useSQLiteContext();
  const c = useColors();
  const params = useLocalSearchParams<{ id: string; date?: string; meal?: Meal; entry?: string; grams?: string }>();
  const { data: food, reload } = useFocusLoad(useCallback(() => getFood(db, Number(params.id)), [db, params.id]));
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForNow());
  const [unitIdx, setUnitIdx] = useState(0);
  const [amount, setAmount] = useState(params.grams ? String(Math.round(num(params.grams))) : '100');
  const [addingServing, setAddingServing] = useState(false);

  if (food === undefined) return <Screen><T muted>Loading…</T></Screen>;
  if (food === null) return <Screen><T>This food no longer exists.</T></Screen>;

  const drink = food.servings.some((s) => s.name === ML.name);
  const units = [...(drink ? [ML] : []), GRAM, ...food.servings.filter((s) => s.name !== ML.name)];
  const unit = units[Math.min(unitIdx, units.length - 1)];
  const free = unit === GRAM || unit.name === ML.name;
  const grams = num(amount) * unit.grams;
  const n = nutrientsFor(food.per100g, grams);
  const pick = (i: number) => {
    setUnitIdx(i);
    setAmount(units[i].grams === 1 ? String(Math.round(grams) || 100) : '1');
  };

  async function save() {
    if (params.entry) await updateEntry(db, Number(params.entry), { meal, grams, nutrients: n });
    else await logFood(db, { date: params.date ?? localToday(), meal, food: food!, grams });
    if (params.entry) router.back();
    else router.dismissAll();
  }

  async function saveServing(serving: Serving) {
    await addServing(db, food!, serving);
    setAddingServing(false);
    reload();
    setUnitIdx(units.length); // the new serving is appended last; shows once the reload lands
    setAmount('1');
  }

  return (
    <Screen>
      <T v="title" accessibilityRole="header">{food.name}</T>
      {food.brand && <T muted>{food.brand}</T>}

      <Card>
        <Row style={{ justifyContent: 'space-between' }} >
          <T v="number">{Math.round(n.kcal)} kcal</T>
          <T v="caption" muted>{Math.round(grams)} {drink ? 'ml' : 'g'}</T>
        </Row>
        <Row style={{ gap: 16 }}>
          <T v="label" color={c.protein}>P {n.proteinG.toFixed(1)} g</T>
          <T v="label" color={c.fat}>F {n.fatG.toFixed(1)} g</T>
          <T v="label" color={c.carbs}>C {n.carbG.toFixed(1)} g</T>
        </Row>
      </Card>

      <Card>
        <Field
          label={unit === GRAM ? 'Grams' : free ? 'Millilitres' : 'Number of servings'}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          selectTextOnFocus
          autoFocus={!params.entry}
        />
        <Segmented label="Unit" options={units.map((s, i) => ({ value: i, label: s.name }))} value={Math.min(unitIdx, units.length - 1)} onChange={pick} />
        {addingServing ? (
          <ServingForm onSave={saveServing} onCancel={() => setAddingServing(false)} />
        ) : (
          <Button label="Add a serving (egg, slice, bar…)" kind="secondary" onPress={() => setAddingServing(true)} />
        )}
        <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />
      </Card>

      <Button label={params.entry ? 'Save changes' : 'Add to log'} onPress={save} disabled={grams <= 0} />
      {food.source === 'off' && <T v="caption" muted>Data: Open Food Facts (ODbL), crowd-sourced; check against the label.</T>}
      {food.source === 'usda' && <T v="caption" muted>Data: USDA FoodData Central.</T>}
    </Screen>
  );
}

function ServingForm({ onSave, onCancel }: { onSave: (s: Serving) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const g = num(grams);
  return (
    <>
      <Row>
        <Field label="Serving name" placeholder="egg, slice, bar" value={name} onChangeText={setName} autoFocus />
        <Field label="Grams each" placeholder="50" keyboardType="decimal-pad" value={grams} onChangeText={setGrams} />
      </Row>
      <Row>
        <Button label="Save serving" onPress={() => onSave({ name: `${name.trim()} (${g} g)`, grams: g })} disabled={!name.trim() || g <= 0} />
        <Button label="Cancel" kind="secondary" onPress={onCancel} />
      </Row>
    </>
  );
}
