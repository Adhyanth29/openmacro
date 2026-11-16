import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { addDays, localToday } from '@/core/dates';
import { trendWeights } from '@/core/trend';
import { lbToKg } from '@/core/units';
import { deleteWeight, getProfile, listWeights, saveWeight } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { WeightChart } from '@/ui/charts';
import { fmtWeight } from '@/ui/format';
import { Button, Card, Divider, Field, Row, Screen, T } from '@/ui/kit';
import { space } from '@/ui/theme';

export default function Weight() {
  const db = useSQLiteContext();
  const today = localToday();
  const [input, setInput] = useState('');
  const { data, reload } = useFocusLoad(useCallback(async () => ({ weighIns: await listWeights(db), profile: await getProfile(db) }), [db]));
  const unit = data?.profile?.unit ?? 'kg';
  const weighIns = data?.weighIns ?? [];
  const trend = trendWeights(weighIns);
  const trendByDate = new Map(trend.map((t) => [t.date, t.kg]));
  const recent = weighIns.filter((w) => w.date > addDays(today, -90));
  const value = Number(input.replace(',', '.'));
  const kg = unit === 'lb' ? lbToKg(value) : value;

  function confirmDelete(date: string) {
    Alert.alert('Remove weigh-in?', date, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteWeight(db, date).then(reload) },
    ]);
  }

  async function save() {
    await saveWeight(db, today, kg);
    setInput('');
    reload();
  }

  return (
    <Screen>
      <Card>
        <T v="label">Today’s weigh-in</T>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label={`Weight (${unit})`} keyboardType="decimal-pad" value={input} onChangeText={setInput} placeholder={weighIns.length ? fmtWeight(weighIns[weighIns.length - 1].kg, unit).split(' ')[0] : ''} />
          <Button label="Save" onPress={save} disabled={!(kg >= 30 && kg <= 350)} />
        </Row>
        <T v="caption" muted>Weigh in at the same time each morning. Daily swings are water; the trend line is what counts.</T>
      </Card>

      <Card>
        <T v="label">Last 90 days</T>
        <WeightChart weighIns={recent} trend={trend.filter((t) => t.date > addDays(today, -90))} />
      </Card>

      <Card>
        <T v="label">Weigh-ins</T>
        {weighIns.length === 0 && <T muted>No weigh-ins yet.</T>}
        {[...weighIns].reverse().slice(0, 30).map((w, i) => (
          <View key={w.date}>
            {i > 0 && <Divider />}
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Long press to remove"
              accessibilityActions={[{ name: 'remove', label: 'Remove' }]}
              onAccessibilityAction={() => confirmDelete(w.date)}
              onLongPress={() => confirmDelete(w.date)}
              style={{ paddingVertical: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T>{w.date}</T>
                <T>{fmtWeight(w.kg, unit)}</T>
                <T v="caption" muted>trend {fmtWeight(trendByDate.get(w.date)!, unit)}</T>
              </Row>
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
