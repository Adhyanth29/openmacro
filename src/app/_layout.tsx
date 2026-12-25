import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { migrate } from '@/db/schema';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useColors } from '@/ui/theme';

// A screen that fails to render shows the error with a retry button instead of closing the app.
export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent } };
  return (
    <KeyboardProvider>
      <ThemeProvider value={theme}>
        <Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator /></View>}>
          <SQLiteProvider databaseName="openmacro.db" onInit={migrate} useSuspense>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="onboarding" options={{ title: 'Welcome', headerBackVisible: false, gestureEnabled: false }} />
              <Stack.Screen name="add-food" options={{ title: 'Add food', presentation: 'modal' }} />
              <Stack.Screen name="scan" options={{ title: 'Scan barcode', presentation: 'modal' }} />
              <Stack.Screen name="food/[id]" options={{ title: 'Food' }} />
              <Stack.Screen name="custom-food" options={{ title: 'New food' }} />
              <Stack.Screen name="quick-add" options={{ title: 'Quick add', presentation: 'modal' }} />
              <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            </Stack>
          </SQLiteProvider>
        </Suspense>
      </ThemeProvider>
    </KeyboardProvider>
  );
}
