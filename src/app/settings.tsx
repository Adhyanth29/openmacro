import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { localToday } from '@/core/dates';
import { getUsdaKey, setUsdaKey } from '@/data/catalog';
import { eraseAll, exportBackup, parseBackup, restoreBackup } from '@/db/backup';
import { getProfile, saveProfile } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { Button, Card, Field, Screen, Segmented, T } from '@/ui/kit';

export default function Settings() {
  const db = useSQLiteContext();
  const [key, setKey] = useState<string | null>(null);
  const { data, reload } = useFocusLoad(useCallback(async () => ({ profile: await getProfile(db), usdaKey: await getUsdaKey() }), [db]));
  const profile = data?.profile;

  async function exportData() {
    const file = new File(Paths.cache, `openmacro-${localToday()}.json`);
    file.create({ overwrite: true });
    await file.write(await exportBackup(db));
    try {
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your OpenMacro backup' });
    } finally {
      file.delete(); // don't leave a plaintext copy of the user's data in the cache
    }
  }

  async function importData() {
    const picked = await File.pickFileAsync({ mimeTypes: ['application/json'] });
    if (picked.canceled) return;
    try {
      const backup = parseBackup(picked.result.textSync());
      Alert.alert('Replace all data?', 'Everything on this phone will be replaced by the backup.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => restoreBackup(db, backup).then(reload, (e) => Alert.alert('Import failed', String(e))) },
      ]);
    } catch (e) {
      Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
    }
  }

  function startOver() {
    Alert.alert('Erase everything?', 'Your profile, food log, weigh-ins, saved foods and check-ins will be deleted from this phone. Export a backup first if you want to keep them.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: () => eraseAll(db).then(() => router.dismissAll(), (e) => Alert.alert('Could not erase', String(e))) },
    ]);
  }

  return (
    <Screen>
      {profile && (
        <Card>
          <T v="label">Units</T>
          <Segmented
            label="Units"
            options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
            value={profile.unit}
            onChange={(unit) => saveProfile(db, { ...profile, unit }).then(reload)}
          />
        </Card>
      )}

      <Card>
        <T v="label">USDA FoodData Central key</T>
        <T v="caption" muted>
          Optional. Without one, US barcodes use USDA’s shared demo key, which is rate-limited. Get a free key at api.data.gov/signup. Stored in the phone’s secure storage and never exported.
        </T>
        <Field label="API key" value={key ?? data?.usdaKey ?? ''} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} secureTextEntry />
        <Button label="Save key" kind="secondary" disabled={key === null} onPress={() => setUsdaKey(key ?? '').then(() => (setKey(null), reload()))} />
      </Card>

      <Card>
        <T v="label">Your data</T>
        <T v="caption" muted>Your log, weights and targets stay on this phone. Food searches and scanned barcodes are sent to Open Food Facts and USDA to look them up. Export a backup to keep a copy or move to a new phone.</T>
        <Button label="Export backup" kind="secondary" onPress={() => exportData().catch((e) => Alert.alert('Export failed', String(e)))} />
        <Button label="Import backup" kind="secondary" onPress={() => importData().catch((e) => Alert.alert('Import failed', String(e)))} />
      </Card>

      <Card>
        <T v="label">Start over</T>
        <T v="caption" muted>Erase all data on this phone and set up your profile again.</T>
        <Button label="Erase all data" kind="danger" onPress={startOver} />
      </Card>

      <Card>
        <T v="label">About</T>
        <T v="caption" muted>
          OpenMacro is open-source software (MIT). Food data from Open Food Facts (openfoodfacts.org, Open Database License) and USDA
          FoodData Central (public domain). Not medical advice.
        </T>
      </Card>
    </Screen>
  );
}
