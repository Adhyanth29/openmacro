import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { addDays, localToday } from '@/core/dates';
import { sumNutrients } from '@/core/food';
import { checkForUpdate, type Update } from '@/data/updates';
import { entriesFor, loadCoaching } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { CalorieRing, MacroBar } from '@/ui/charts';
import { fmtKcal, fmtWeight, mealForNow } from '@/ui/format';
import { Button, Card, NoWeighIns, Row, Screen, T } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function Dashboard() {
  const db = useSQLiteContext();
  const c = useColors();
  const { data, error } = useFocusLoad(useCallback(async () => {
    const today = localToday();
    const [coaching, entries] = await Promise.all([loadCoaching(db, today), entriesFor(db, today)]);
    return { today, coaching, eaten: sumNutrients(entries.map((e) => e.nutrients)) };
  }, [db]));
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    // Android installs come from GitHub releases, with no store to announce updates. Checked on launch, at most once a day.
    if (Platform.OS === 'android') checkForUpdate(db, Constants.expoConfig?.version ?? '0').then(setUpdate, () => {});
  }, [db]);

  if (error) return <Screen><T>Could not load your data: {error.message}</T></Screen>;
  if (!data) return <Screen><T muted>Loading…</T></Screen>;
  if (!data.coaching) return <NoWeighIns />;
  const { coaching: s, eaten, today } = data;
  const unit = s.profile.unit;
  const weekAgo = s.trend.filter((w) => w.date <= addDays(today, -7)).pop();
  const change = weekAgo ? s.trendKg - weekAgo.kg : undefined;
  const lastCheckIn = s.checkins[s.checkins.length - 1];
  const learning = s.completeDays < 14;
  const go = (path: '/add-food' | '/scan') => router.push({ pathname: path, params: { date: localToday(), meal: mealForNow() } });

  return (
    <Screen>
      {update && (
        <Card>
          <T v="label">OpenMacro {update.version} is available</T>
          <T v="caption" muted>Download the APK from the release page and open it to update. Your data is kept.</T>
          <Button label="Get the update" onPress={() => Linking.openURL(update.url)} />
        </Card>
      )}
      <Card style={{ alignItems: 'center' }}>
        <CalorieRing eaten={eaten} target={s.target.kcal} />
        <Row style={{ gap: 16, alignSelf: 'stretch' }}>
          <MacroBar label="Protein" value={eaten.proteinG} target={s.target.proteinG} color={c.protein} />
          <MacroBar label="Fat" value={eaten.fatG} target={s.target.fatG} color={c.fat} />
          <MacroBar label="Carbs" value={eaten.carbG} target={s.target.carbG} color={c.carbs} />
        </Row>
      </Card>

      <Row>
        <Button label="Log food" onPress={() => go('/add-food')} />
        <Button label="Scan" icon="barcode-outline" kind="secondary" onPress={() => go('/scan')} />
        <Button label="Weigh in" kind="secondary" onPress={() => router.push('/weight')} />
      </Row>

      <Card>
        <T v="label" muted>Expenditure</T>
        <T v="number">{fmtKcal(s.expenditure)}</T>
        <T v="caption" muted>
          {learning
            ? `Still learning: ${s.completeDays} complete days logged. Your profile estimate (${fmtKcal(s.prior)}) carries most of the weight for the first couple of weeks.`
            : `From ${s.completeDays} complete days and your weight trend over the last 6 weeks.`}
        </T>
      </Card>

      <Card>
        <T v="label" muted>Trend weight</T>
        <T v="number">{fmtWeight(s.trendKg, unit)}</T>
        <T v="caption" muted>
          {change === undefined ? 'Weigh in daily for the best trend.' : `${change <= 0 ? '' : '+'}${fmtWeight(change, unit, 2)} in the last 7 days`}
        </T>
      </Card>

      <Card>
        <T v="label" muted>This week’s target</T>
        <T v="number">{fmtKcal(s.target.kcal)}</T>
        <T v="caption" muted>
          {`P ${Math.round(s.target.proteinG)} g · F ${Math.round(s.target.fatG)} g · C ${Math.round(s.target.carbG)} g. Next check-in ${addDays(lastCheckIn.weekStart, 7)}.`}
        </T>
        {s.target.floorApplied && <T v="caption" color={c.danger}>Held at the minimum safe intake; consider a slower goal rate.</T>}
      </Card>
    </Screen>
  );
}
