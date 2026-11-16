import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import type { Profile } from '@/core/coaching';
import { localToday } from '@/core/dates';
import { loadCoaching, saveProfile } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { fmtKcal } from '@/ui/format';
import { GoalPicker } from '@/ui/goal-picker';
import { Button, Card, Divider, Field, NoWeighIns, Row, Screen, T } from '@/ui/kit';

export default function Strategy() {
  const db = useSQLiteContext();
  const [bodyFat, setBodyFat] = useState<string | null>(null);
  const { data: s, reload } = useFocusLoad(useCallback(() => loadCoaching(db, localToday()), [db]));
  if (s === undefined) return <Screen><T muted>Loading…</T></Screen>;
  if (s === null) return <NoWeighIns />;

  const update = (p: Partial<Profile>) => saveProfile(db, { ...s.profile, ...p }).then(reload);
  const checkInNow = () => loadCoaching(db, localToday(), true).then(() => reload());
  const bodyFatText = bodyFat ?? (s.profile.bodyFatPct !== undefined ? String(s.profile.bodyFatPct) : '');
  const bodyFatPct = bodyFatText.trim() ? Number(bodyFatText.replace(',', '.')) : undefined;
  const bodyFatValid = bodyFatPct === undefined || (bodyFatPct >= 3 && bodyFatPct <= 60);
  const saveBodyFat = () => {
    const { bodyFatPct: _old, ...rest } = s.profile;
    return saveProfile(db, bodyFatPct === undefined ? rest : { ...rest, bodyFatPct }).then(() => (setBodyFat(null), reload()));
  };

  return (
    <Screen>
      <Card>
        <T v="label">Goal</T>
        <GoalPicker value={s.profile.goalRate} onChange={(goalRate) => update({ goalRate })} kg={s.trendKg} unit={s.profile.unit} />
        <T v="caption" muted>Changes apply at your next check-in. Check in now to apply them today.</T>
        <Button label="Check in now" kind="secondary" onPress={checkInNow} />
      </Card>

      <Card>
        <T v="label">Body fat estimate</T>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Body fat % (optional)" keyboardType="decimal-pad" value={bodyFatText} onChangeText={setBodyFat} placeholder="e.g. 22" />
          <Button label="Save" kind="secondary" disabled={bodyFat === null || !bodyFatValid} onPress={saveBodyFat} />
        </Row>
        <T v="caption" muted>
          {bodyFatValid ? 'Used for your starting estimate (from lean mass). After a few weeks of logging, your real data takes over.' : 'Enter a value between 3 and 60, or leave it empty.'}
        </T>
      </Card>

      <Card>
        <T v="label">How targets are set</T>
        <T v="caption" muted>
          Each week your target = expenditure + your goal rate (7,700 kcal per kg of weight change). Targets move at most 150 kcal a week so
          one odd week can’t throw you off. Protein is 2.0 g/kg while losing (1.8 g/kg otherwise), fat 30% of calories, carbs the rest.
        </T>
      </Card>

      <Card>
        <T v="label">Check-ins</T>
        {[...s.checkins].reverse().map((c, i) => (
          <View key={c.weekStart}>
            {i > 0 && <Divider />}
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
              <T>{c.weekStart}</T>
              <T v="caption" muted>TDEE {fmtKcal(c.expenditure)}</T>
              <T v="label">{fmtKcal(c.target.kcal)}</T>
            </Row>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
