import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import type { Profile } from '@/core/coaching';
import { localToday } from '@/core/dates';
import type { Sex } from '@/core/expenditure';
import { lbToKg } from '@/core/units';
import { saveProfile, saveWeight } from '@/db/repo';
import { GoalPicker } from '@/ui/goal-picker';
import { Button, Card, Field, Row, Screen, Segmented, T } from '@/ui/kit';

// Each bucket is scored at a typical value inside it.
const STEPS = [
  { value: 4000, label: '< 5k' },
  { value: 6500, label: '5–8k' },
  { value: 10000, label: '8–12k' },
  { value: 13000, label: '12k +' },
];
const STEP_HINT: Record<number, string> = {
  4000: 'Mostly sitting: desk job, drive most places.',
  6500: 'Some walking: errands, short walks, on your feet now and then.',
  10000: 'On your feet a lot: walk or cycle to work, active job, daily walks.',
  13000: 'Very active: physical job (construction, nursing, warehouse) or long daily walks.',
};

export default function Onboarding() {
  const db = useSQLiteContext();
  const [sex, setSex] = useState<Sex>('female');
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [birthYear, setBirthYear] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [dailySteps, setDailySteps] = useState(6500);
  const [liftHours, setLiftHours] = useState('');
  const [cardioHours, setCardioHours] = useState('');
  const [goalRate, setGoalRate] = useState(-0.005);

  const num = (s: string) => Number(s.replace(',', '.'));
  const year = Number(birthYear);
  const cm = unit === 'kg' ? num(height) : num(height) * 2.54;
  const kg = unit === 'kg' ? num(weight) : lbToKg(num(weight));
  const bodyFatPct = bodyFat.trim() ? num(bodyFat) : undefined;
  const hours = (s: string) => (s.trim() ? num(s) : 0);
  const liftHoursPerWeek = hours(liftHours);
  const cardioHoursPerWeek = hours(cardioHours);
  const thisYear = new Date().getFullYear();
  const valid =
    year > thisYear - 100 && year <= thisYear - 13 && cm >= 100 && cm <= 250 && kg >= 30 && kg <= 350 &&
    (bodyFatPct === undefined || (bodyFatPct >= 3 && bodyFatPct <= 60)) &&
    liftHoursPerWeek >= 0 && liftHoursPerWeek <= 30 && cardioHoursPerWeek >= 0 && cardioHoursPerWeek <= 30;

  async function finish() {
    const profile: Profile = {
      sex, birthYear: year, cm, dailySteps, liftHoursPerWeek, cardioHoursPerWeek, goalRate, unit,
      ...(bodyFatPct !== undefined && { bodyFatPct }),
    };
    await saveProfile(db, profile);
    await saveWeight(db, localToday(), kg);
    router.replace('/');
  }

  return (
    <Screen>
      <T v="title" accessibilityRole="header">Set up OpenMacro</T>
      <T muted>Your first targets come from these numbers. After a few weeks of logging, they adapt to what your body actually does.</T>
      <Card>
        <Segmented label="Units" options={[{ value: 'kg', label: 'kg / cm' }, { value: 'lb', label: 'lb / in' }]} value={unit} onChange={setUnit} />
        <Segmented label="Sex" options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} value={sex} onChange={setSex} />
        <Row>
          <Field label="Birth year" keyboardType="number-pad" value={birthYear} onChangeText={setBirthYear} placeholder="1995" maxLength={4} />
          <Field label={`Height (${unit === 'kg' ? 'cm' : 'in'})`} keyboardType="decimal-pad" value={height} onChangeText={setHeight} placeholder={unit === 'kg' ? '170' : '67'} />
          <Field label={`Weight (${unit})`} keyboardType="decimal-pad" value={weight} onChangeText={setWeight} placeholder={unit === 'kg' ? '70' : '154'} />
        </Row>
        <Field label="Body fat % (optional)" keyboardType="decimal-pad" value={bodyFat} onChangeText={setBodyFat} placeholder="e.g. 22" />
        <T v="caption" muted>A rough estimate (smart scale, DEXA, or a photo guide) makes your first weeks’ targets more accurate. Leave empty if unsure.</T>
      </Card>
      <Card>
        <T v="label">Daily steps, not counting workouts</T>
        <Segmented label="Daily steps" options={STEPS} value={dailySteps} onChange={setDailySteps} />
        <T v="caption" muted>{STEP_HINT[dailySteps]} Your phone’s health app shows your average; if it counts your runs, leave those steps out (about 8k per hour of running).</T>
      </Card>
      <Card>
        <T v="label">Training per week</T>
        <Row>
          <Field label="Weight training (hours)" keyboardType="decimal-pad" value={liftHours} onChangeText={setLiftHours} placeholder="0" />
          <Field label="Cardio (hours)" keyboardType="decimal-pad" value={cardioHours} onChangeText={setCardioHours} placeholder="0" />
        </Row>
        <T v="caption" muted>
          Count time actually training, e.g. 4 gym sessions of 1 hour = 4. Cardio is running, cycling, swimming, rowing or sports. Be honest rather than hopeful: overestimating is the most common reason starting targets are too high.
        </T>
      </Card>
      <Card>
        <T v="label">Goal</T>
        <GoalPicker value={goalRate} onChange={setGoalRate} kg={valid ? kg : undefined} unit={unit} />
      </Card>
      <Button label="Start" onPress={finish} disabled={!valid} accessibilityHint={valid ? undefined : 'Fill in birth year, height and weight first'} />
    </Screen>
  );
}
