import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { addDays, localToday } from '@/core/dates';
import { sumNutrients } from '@/core/food';
import { copyDay, deleteEntry, entriesFor, isDayComplete, loadCoaching, MEALS, setDayComplete, type LogEntry, type Meal } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { MacroBar } from '@/ui/charts';
import { Button, Card, Divider, Row, Screen, T } from '@/ui/kit';
import { space, useColors } from '@/ui/theme';

const round1 = (n: number) => String(Math.round(n * 10) / 10);
const quickAddParams = ({ nutrients: n }: LogEntry) => ({ kcal: round1(n.kcal), protein: round1(n.proteinG), fat: round1(n.fatG), carbs: round1(n.carbG) });

export default function FoodLog() {
  const db = useSQLiteContext();
  const c = useColors();
  const [date, setDate] = useState(localToday);
  const { data, reload } = useFocusLoad(useCallback(async () => {
    const today = localToday();
    const [entries, complete, coaching] = await Promise.all([entriesFor(db, date), isDayComplete(db, date), loadCoaching(db, today)]);
    return { today, entries, complete, target: coaching?.target };
  }, [db, date]));
  const today = data?.today ?? localToday();

  const entries = data?.entries ?? [];
  const total = sumNutrients(entries.map((e) => e.nutrients));
  const add = (meal: Meal) => router.push({ pathname: '/add-food', params: { date, meal } });

  const edit = (e: LogEntry) =>
    e.foodId
      ? router.push({ pathname: '/food/[id]', params: { id: e.foodId, entry: e.id, grams: e.grams, meal: e.meal, date } })
      : router.push({ pathname: '/quick-add', params: { entry: e.id, meal: e.meal, date, ...quickAddParams(e) } });

  function confirmDelete(e: LogEntry) {
    Alert.alert('Remove entry?', e.name, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteEntry(db, e.id).then(reload) },
    ]);
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" hitSlop={12} onPress={() => setDate(addDays(date, -1))}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </Pressable>
        <T v="title" accessibilityRole="header">{date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : date}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" accessibilityState={{ disabled: date >= today }} hitSlop={12} disabled={date >= today} onPress={() => setDate(addDays(date, 1))}>
          <Ionicons name="chevron-forward" size={24} color={date >= today ? c.border : c.text} />
        </Pressable>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="label">{Math.round(total.kcal)} kcal</T>
          {data?.target && <T v="caption" muted>of {Math.round(data.target.kcal)}</T>}
        </Row>
        {data?.target && (
          <Row style={{ gap: space.lg }}>
            <MacroBar label="Protein" value={total.proteinG} target={data.target.proteinG} color={c.protein} />
            <MacroBar label="Fat" value={total.fatG} target={data.target.fatG} color={c.fat} />
            <MacroBar label="Carbs" value={total.carbG} target={data.target.carbG} color={c.carbs} />
          </Row>
        )}
      </Card>

      {MEALS.map((m) => {
        const items = entries.filter((e) => e.meal === m.value);
        return (
          <Card key={m.value}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="label">{m.label}</T>
              <Pressable accessibilityRole="button" accessibilityLabel={`Add food to ${m.label}`} hitSlop={12} onPress={() => add(m.value)}>
                <Ionicons name="add-circle" size={28} color={c.accent} />
              </Pressable>
            </Row>
            {items.length === 0 && <T v="caption" muted>Nothing logged.</T>}
            {items.map((e, i) => (
              <View key={e.id}>
                {i > 0 && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint="Tap to edit, long press to remove"
                  accessibilityActions={[{ name: 'remove', label: 'Remove' }]}
                  onAccessibilityAction={() => confirmDelete(e)}
                  onPress={() => edit(e)}
                  onLongPress={() => confirmDelete(e)}
                  style={{ paddingVertical: space.sm }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <T numberOfLines={1}>{e.name}</T>
                      <T v="caption" muted>
                        {e.grams ? `${Math.round(e.grams)} g · ` : ''}P {Math.round(e.nutrients.proteinG)} · F {Math.round(e.nutrients.fatG)} · C {Math.round(e.nutrients.carbG)}
                      </T>
                    </View>
                    <T v="label">{Math.round(e.nutrients.kcal)}</T>
                  </Row>
                </Pressable>
              </View>
            ))}
          </Card>
        );
      })}

      <Row>
        <Button label="Quick add" kind="secondary" onPress={() => router.push({ pathname: '/quick-add', params: { date } })} />
        <Button label="Copy previous day" kind="secondary" onPress={() => copyDay(db, addDays(date, -1), date).then(reload)} />
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="label">Day fully logged</T>
            <T v="caption" muted>Turn off if you missed meals, so this day doesn’t skew your expenditure.</T>
          </View>
          <Switch
            accessibilityLabel="Day fully logged"
            value={data?.complete ?? true}
            onValueChange={(v) => void setDayComplete(db, date, v).then(() => reload())}
          />
        </Row>
      </Card>
    </Screen>
  );
}
