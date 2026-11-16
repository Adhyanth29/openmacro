import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, Redirect, Tabs } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { Pressable } from 'react-native';

import { getProfile } from '@/db/repo';
import { useFocusLoad } from '@/hooks/use-focus-load';
import { useColors } from '@/ui/theme';

type Icon = keyof typeof Ionicons.glyphMap;
const TABS: { name: string; title: string; icon: Icon }[] = [
  { name: 'index', title: 'Dashboard', icon: 'speedometer-outline' },
  { name: 'log', title: 'Food log', icon: 'restaurant-outline' },
  { name: 'weight', title: 'Weight', icon: 'scale-outline' },
  { name: 'strategy', title: 'Strategy', icon: 'compass-outline' },
];

export default function TabLayout() {
  const db = useSQLiteContext();
  const c = useColors();
  const { data: profile } = useFocusLoad(useCallback(() => getProfile(db), [db]));
  if (profile === undefined) return null;
  if (profile === null) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        headerRight: () => (
          <Link href="/settings" asChild>
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} style={{ paddingHorizontal: 16 }}>
              <Ionicons name="settings-outline" size={22} color={c.text} />
            </Pressable>
          </Link>
        ),
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} size={size} color={color as string} /> }}
        />
      ))}
    </Tabs>
  );
}
