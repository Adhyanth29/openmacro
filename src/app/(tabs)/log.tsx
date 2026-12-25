import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, Switch, View } from 'react-native';

import { addDays, localToday, type ISODate } from '@/core/dates';
import { sumNutrients } from '@/core/food';
import { copyDay, copyEntries, deleteEntries, entriesFor, isDayComplete, loadCoaching, MEALS, moveEntries, setDayComplete, type LogEntry, type Meal } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { MacroBar } from '@/ui/charts';
import { DayStepper } from '@/ui/day-stepper';
import { Button, Card, Divider, Row, Screen, T } from '@/ui/kit';
import { space, useColors } from '@/ui/theme';
import { TransferSheet } from '@/ui/transfer-sheet';

const round1 = (n: number) => String(Math.round(n * 10) / 10);
const quickAddParams = ({ nutrients: n }: LogEntry) => ({ kcal: round1(n.kcal), protein: round1(n.proteinG), fat: round1(n.fatG), carbs: round1(n.carbG) });

export default function FoodLog() {
  const db = useSQLiteContext();
  const c = useColors();
  const [date, setDate] = useState(localToday);
  const [selected, setSelected] = useState<number[] | null>(null); // entry ids; null = not selecting
  const [transfer, setTransfer] = useState<'Copy' | 'Move' | null>(null);
  const { data, reload } = useFocusLoad(useCallback(async () => {
    const today = localToday();
    const [entries, complete, coaching] = await Promise.all([entriesFor(db, date), isDayComplete(db, date), loadCoaching(db, today)]);
    return { today, entries, complete, target: coaching?.target };
  }, [db, date]));
  const selecting = selected !== null;
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (setSelected(null), true));
    return () => sub.remove();
  }, [selecting]);

  const entries = data?.entries ?? [];
  const total = sumNutrients(entries.map((e) => e.nutrients));
  const add = (meal: Meal) => router.push({ pathname: '/add-food', params: { date, meal } });

  const edit = (e: LogEntry) =>
    e.foodId
      ? router.push({ pathname: '/food/[id]', params: { id: e.foodId, entry: e.id, grams: e.grams, meal: e.meal, date } })
      : router.push({ pathname: '/quick-add', params: { entry: e.id, meal: e.meal, date, ...quickAddParams(e) } });

  const ids = selected ?? [];
  const goTo = (d: ISODate) => {
    setSelected(null);
    setDate(d);
  };
  /** Tick these entries, or untick them if they all are already. */
  const toggle = (items: LogEntry[]) => {
    const toggled = items.map((e) => e.id);
    const rest = ids.filter((id) => !toggled.includes(id));
    setSelected(toggled.every((id) => ids.includes(id)) ? rest : [...rest, ...toggled]);
  };

  function confirmDelete(remove: number[]) {
    Alert.alert(remove.length === 1 ? 'Remove this entry?' : `Remove ${remove.length} entries?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteEntries(db, remove).then(() => (setSelected(null), reload())) },
    ]);
  }

  async function applyTransfer(to: ISODate, meal: Meal | null) {
    await (transfer === 'Move' ? moveEntries : copyEntries)(db, ids, to, meal);
    setTransfer(null);
    goTo(to); // show the result; reload covers the case where the day didn't change
    if (to === date) reload();
  }

  return (
    <>
      <Screen>
        <DayStepper date={date} onChange={goTo} />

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
                {!selecting ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Add food to ${m.label}`} hitSlop={12} onPress={() => add(m.value)}>
                    <Ionicons name="add-circle" size={28} color={c.accent} />
                  </Pressable>
                ) : items.length > 0 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Select all of ${m.label}`} hitSlop={12} onPress={() => toggle(items)}>
                    <T v="label" color={c.accent}>All</T>
                  </Pressable>
                )}
              </Row>
              {items.length === 0 && <T v="caption" muted>Nothing logged.</T>}
              {items.map((e, i) => (
                <View key={e.id}>
                  {i > 0 && <Divider />}
                  <Pressable
                    accessibilityRole={selecting ? 'checkbox' : 'button'}
                    accessibilityState={selecting ? { checked: ids.includes(e.id) } : undefined}
                    accessibilityHint={selecting ? undefined : 'Tap to edit, long press to select'}
                    accessibilityActions={[{ name: 'remove', label: 'Remove' }]}
                    onAccessibilityAction={() => confirmDelete([e.id])}
                    onPress={() => (selecting ? toggle([e]) : edit(e))}
                    onLongPress={() => toggle([e])}
                    style={{ paddingVertical: space.sm }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      {selecting && <Ionicons name={ids.includes(e.id) ? 'checkbox' : 'square-outline'} size={24} color={ids.includes(e.id) ? c.accent : c.field} />}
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

        {entries.length > 0 && !selecting && (
          <Button label="Select items to copy or move" icon="checkbox-outline" kind="secondary" onPress={() => setSelected([])} />
        )}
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
      {selecting && (
        <View style={{ padding: space.md, gap: space.sm, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.border }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">{ids.length === 0 ? 'Tick the items you want' : `${ids.length} selected`}</T>
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setSelected(null)}>
              <T v="label" color={c.accent}>Cancel</T>
            </Pressable>
          </Row>
          <Row>
            <Button label="Copy to…" onPress={() => setTransfer('Copy')} disabled={ids.length === 0} />
            <Button label="Move to…" kind="secondary" onPress={() => setTransfer('Move')} disabled={ids.length === 0} />
            <Button label="Remove" kind="danger" onPress={() => confirmDelete(ids)} disabled={ids.length === 0} />
          </Row>
        </View>
      )}
      {transfer && (
        <TransferSheet verb={transfer} count={ids.length} initialDate={date < localToday() ? localToday() : date} onClose={() => setTransfer(null)} onConfirm={applyTransfer} />
      )}
    </>
  );
}
