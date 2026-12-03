import { recognizeText } from '@infinitered/react-native-mlkit-text-recognition';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

import { parseLabel, rowsFromLines, type LabelValues } from '@/core/label';
import { Button, Row, T } from '@/ui/kit';
import { space, useColors } from '@/ui/theme';

/** Full-screen camera that photographs a nutrition label and reads it on the phone (nothing is uploaded). */
export function LabelScanner({ visible, onClose, onRead }: { visible: boolean; onClose: () => void; onRead: (values: LabelValues) => void }) {
  const c = useColors();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<'idle' | 'reading' | 'failed'>('idle');

  async function read() {
    setState('reading');
    let uri: string | undefined;
    try {
      uri = (await camera.current?.takePictureAsync({ quality: 0.8 }))?.uri;
      if (!uri) throw new Error('no photo');
      const text = await recognizeText(uri);
      const rows = rowsFromLines(text.blocks.flatMap((b) => b.lines.map((l) => ({ text: l.text, left: l.frame.left, top: l.frame.top, bottom: l.frame.bottom }))));
      if (__DEV__) console.log(`[label scan]\n${rows.join('\n')}`); // paste this when a label reads wrong
      const values = parseLabel(rows);
      if ([values.kcal, values.proteinG, values.fatG, values.carbG].every((v) => v === undefined)) {
        setState('failed');
        return;
      }
      setState('idle');
      onRead(values);
    } catch {
      setState('failed');
    } finally {
      if (uri) {
        try {
          new File(uri).delete();
        } catch {} // a leftover photo in the cache folder is harmless; the OS clears it
      }
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {permission?.granted ? (
          <CameraView ref={camera} style={{ flex: 1 }} onCameraReady={() => setReady(true)} />
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md }}>
            <T>OpenMacro needs the camera to read the nutrition label. The photo is read on your phone and deleted right after.</T>
            <Button label="Allow camera" onPress={requestPermission} />
          </View>
        )}
        <View style={{ padding: space.lg, gap: space.md }} accessibilityLiveRegion="polite">
          {state === 'reading' ? (
            <Row style={{ alignItems: 'center' }}>
              <ActivityIndicator />
              <T>Reading label…</T>
            </Row>
          ) : (
            <T muted={state !== 'failed'} color={state === 'failed' ? c.danger : undefined}>
              {state === 'failed'
                ? 'Couldn’t find nutrition values. Move closer so the table fills the screen, hold it flat and avoid glare.'
                : 'Fill the screen with the nutrition table and hold steady.'}
            </T>
          )}
          <Button label="Read label" onPress={read} disabled={!permission?.granted || !ready || state === 'reading'} />
          <Button label="Cancel" kind="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
