import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { localToday } from '@/core/dates';
import { nutrientsFor, type Serving } from '@/core/food';
import { getFood, logFood, MEALS, type Meal } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { mealForNow } from '@/ui/format';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const GRAM: Serving = { name: 'g', grams: 1 };

export default function FoodDetail() {
  const db = useSQLiteContext();
  const c = useColors();
  const params = useLocalSearchParams<{ id: string; date?: string; meal?: Meal }>();
  const { data: food } = useFocusLoad(useCallback(() => getFood(db, Number(params.id)), [db, params.id]));
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForNow());
  const [servingIdx, setServingIdx] = useState(0);
  const [amount, setAmount] = useState('1');

  if (food === undefined) return <Screen><T muted>Loading…</T></Screen>;
  if (food === null) return <Screen><T>This food no longer exists.</T></Screen>;

  const servings = [...food.servings, { name: '100 g', grams: 100 }, GRAM];
  const serving = servings[Math.min(servingIdx, servings.length - 1)];
  const grams = (Number(amount.replace(',', '.')) || 0) * serving.grams;
  const n = nutrientsFor(food.per100g, grams);

  async function add() {
    await logFood(db, { date: params.date ?? localToday(), meal, food: food!, grams });
    router.dismissAll();
  }

  return (
    <Screen>
      <T v="title" accessibilityRole="header">{food.name}</T>
      {food.brand && <T muted>{food.brand}</T>}

      <Card>
        <Row style={{ justifyContent: 'space-between' }} >
          <T v="number">{Math.round(n.kcal)} kcal</T>
          <T v="caption" muted>{Math.round(grams)} g</T>
        </Row>
        <Row style={{ gap: 16 }}>
          <T v="label" color={c.protein}>P {n.proteinG.toFixed(1)} g</T>
          <T v="label" color={c.fat}>F {n.fatG.toFixed(1)} g</T>
          <T v="label" color={c.carbs}>C {n.carbG.toFixed(1)} g</T>
        </Row>
      </Card>

      <Card>
        <Field label={serving === GRAM ? 'Grams' : 'Number of servings'} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} selectTextOnFocus />
        <Segmented
          label="Serving"
          options={servings.map((s, i) => ({ value: i, label: s.name }))}
          value={servingIdx}
          onChange={(i) => {
            setServingIdx(i);
            setAmount(servings[i] === GRAM ? String(Math.round(grams) || 100) : '1');
          }}
        />
        <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />
      </Card>

      <Button label="Add to log" onPress={add} disabled={grams <= 0} />
      {food.source === 'off' && <T v="caption" muted>Data: Open Food Facts (ODbL), crowd-sourced; check against the label.</T>}
      {food.source === 'usda' && <T v="caption" muted>Data: USDA FoodData Central.</T>}
    </Screen>
  );
}
