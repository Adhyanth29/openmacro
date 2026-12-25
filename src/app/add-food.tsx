import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { localToday } from '@/core/dates';
import type { Food } from '@/core/food';
import { searchAll } from '@/data/catalog';
import { searchProduce } from '@/data/produce';
import { logFood, MEALS, recentFoods, saveFood, type Meal, type StoredFood } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { FoodRow } from '@/ui/food-row';
import { mealForNow } from '@/ui/format';
import { Button, Card, Divider, Field, Row, Screen, Segmented, T } from '@/ui/kit';

export default function AddFood() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ date?: string; meal?: Meal }>();
  const date = params.date ?? localToday();
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForNow());
  const [list, setList] = useState<'recent' | 'frequent'>('recent');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ q: string; local: StoredFood[]; remote: Food[] } | null>(null);
  const q = query.trim();
  const active = q.length >= 2;
  const results = active && found?.q === q ? found : null;
  const searching = active && !results;
  // Built-in fruit and veg shows at once, above whatever the databases add later.
  const matches = [...(active ? searchProduce(q) : []), ...(results?.local ?? []), ...(results?.remote ?? [])].filter(
    (f, i, all) => all.findIndex((o) => o.source === f.source && o.sourceId === f.sourceId) === i,
  );
  const { data: recents } = useFocusLoad(useCallback(() => recentFoods(db, list), [db, list]));

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchAll(db, q).then(
        (r) => alive && setFound({ q, ...r }),
        () => alive && setFound({ q, local: [], remote: [] }),
      );
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [db, q, active]);

  const open = async (food: Food | StoredFood) => {
    const id = 'id' in food ? food.id : await saveFood(db, food);
    router.push({ pathname: '/food/[id]', params: { id, date, meal } });
  };
  const ctx = { date, meal };
  const logging = useRef(false);
  const relog = (f: StoredFood & { lastGrams: number }) => {
    if (logging.current) return;
    logging.current = true;
    logFood(db, { date, meal, food: f, grams: f.lastGrams }).then(() => router.back(), () => (logging.current = false));
  };

  return (
    <Screen>
      <Row>
        <Field label="Search foods" placeholder="e.g. greek yogurt, AH pindakaas" value={query} onChangeText={setQuery} autoFocus returnKeyType="search" />
      </Row>
      <Button label="Scan barcode" icon="barcode-outline" onPress={() => router.push({ pathname: '/scan', params: ctx })} />
      <Row>
        <Button label="Quick add" kind="secondary" onPress={() => router.push({ pathname: '/quick-add', params: ctx })} />
        <Button label="New food" kind="secondary" onPress={() => router.push({ pathname: '/custom-food', params: ctx })} />
      </Row>
      <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />

      {results || searching ? (
        <Card>
          {results && matches.length === 0 && (
            <T muted>No matches. Try fewer words, scan the barcode, or create the food.</T>
          )}
          {matches.map((f, i) => (
            <View key={`${f.source}:${f.sourceId}`}>
              {i > 0 && <Divider />}
              <FoodRow food={f} onPress={() => open(f)} />
            </View>
          ))}
          {searching && <ActivityIndicator accessibilityLabel="Searching" />}
        </Card>
      ) : (
        <Card>
          <Segmented label="Show" options={[{ value: 'recent', label: 'Recent' }, { value: 'frequent', label: 'Frequent' }]} value={list} onChange={setList} />
          {recents?.length === 0 && <T muted>Foods you log show up here for one-tap re-logging.</T>}
          {recents?.map((f, i) => (
            <View key={f.id}>
              {i > 0 && <Divider />}
              <FoodRow
                food={f}
                detail={`${Math.round(f.lastGrams)} g · ${Math.round((f.per100g.kcal * f.lastGrams) / 100)} kcal`}
                onPress={() => open(f)}
                onQuickLog={() => relog(f)}
              />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
