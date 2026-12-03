import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { findBarcode } from '@/data/catalog';
import { Button, Screen, T } from '@/ui/kit';
import { space } from '@/ui/theme';

export default function Scan() {
  const db = useSQLiteContext();
  const { date, meal } = useLocalSearchParams<{ date: string; meal: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<{ looking?: string; missing?: string }>({});
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  async function onScan({ data }: BarcodeScanningResult) {
    if (busy.current) return; // the camera reports the same code many times per second
    busy.current = true;
    setStatus({ looking: data });
    const food = await findBarcode(db, data).catch(() => null);
    if (!mounted.current) return; // the user left while we were looking it up
    if (food) {
      router.replace({ pathname: '/food/[id]', params: { id: food.id, date, meal } });
    } else {
      setStatus({ missing: data });
    }
  }

  if (!permission) return <Screen><ActivityIndicator /></Screen>;
  if (!permission.granted) {
    return (
      <Screen>
        <T>OpenMacro needs the camera to read barcodes. Images never leave your phone; only the barcode number is looked up.</T>
        <Button label="Allow camera" onPress={requestPermission} />
      </Screen>
    );
  }
  if (status.missing) {
    return (
      <Screen>
        <T v="title">Not found</T>
        <T muted>Barcode {status.missing} isn’t in Open Food Facts or USDA, or you’re offline. Scan its nutrition label once and it’s saved on your phone.</T>
        <Button label="Scan nutrition label" onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: status.missing, date, meal, scan: '1' } })} />
        <Button label="Type it in" kind="secondary" onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: status.missing, date, meal } })} />
        <Button label="Scan again" kind="secondary" onPress={() => ((busy.current = false), setStatus({}))} />
      </Screen>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={status.looking ? undefined : onScan}
      />
      <View style={styles.hint} accessibilityLiveRegion="polite">
        {status.looking ? (
          <T color="white">Looking up {status.looking}…</T>
        ) : (
          <T color="white">Point the camera at the barcode</T>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', bottom: space.xxl * 2, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', padding: space.md, borderRadius: 8 },
});
