import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Run `load` whenever the screen gains focus, the app returns to the foreground (a new day may have started), or `reload()` is called, so tabs show fresh data after edits elsewhere.
 * Pass a `useCallback`-wrapped loader: it reruns whenever its identity changes.
 */
export function useFocusLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const run = useCallback(() => {
    let alive = true;
    load().then(
      (d) => alive && (setData(d), setError(undefined)),
      (e) => alive && setError(e),
    );
    return () => {
      alive = false;
    };
  }, [load]);
  useFocusEffect(run);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [run]);
  return { data, error, reload: run };
}
