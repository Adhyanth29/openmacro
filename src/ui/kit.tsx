import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, type, useColors } from './theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const style = { padding: space.lg, gap: space.md, paddingBottom: space.xxl + insets.bottom };
  return scroll ? (
    // Android no longer resizes the window for the keyboard, so this scrolls the focused field above it.
    <KeyboardAwareScrollView bottomOffset={space.xl} style={{ backgroundColor: c.bg }} contentContainerStyle={style} keyboardShouldPersistTaps="handled">
      {children}
    </KeyboardAwareScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: c.bg }, style]}>{children}</View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

type Variant = keyof typeof type;
export function T({ v = 'body', muted, color, style, children, ...rest }: { v?: Variant; muted?: boolean; color?: string; style?: TextStyle; children: ReactNode; numberOfLines?: number; accessibilityRole?: 'header' }) {
  const c = useColors();
  return (
    <Text style={[type[v], { color: color ?? (muted ? c.muted : c.text) }, style]} {...rest}>
      {children}
    </Text>
  );
}

/** A button. If `onPress` returns a promise, the button stays disabled until it settles, so a double tap can't log twice. */
export function Button({ label, icon, onPress, kind = 'primary', disabled: disabledProp, accessibilityHint }: { label: string; icon?: ComponentProps<typeof Ionicons>['name']; onPress: () => unknown; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; accessibilityHint?: string }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const disabled = disabledProp || busy;
  const press = () => {
    const result = onPress();
    if (result instanceof Promise) {
      setBusy(true);
      result.finally(() => setBusy(false));
    }
  };
  const bg = kind === 'primary' ? c.accent : 'transparent';
  const fg = kind === 'primary' ? c.onAccent : kind === 'danger' ? c.danger : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, borderColor: kind === 'primary' ? bg : c.field, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
      {icon && <Ionicons name={icon} size={22} color={fg} />}
      <Text style={[type.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs, flex: 1 }}>
      <T v="caption" muted>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={[type.body, styles.input, { color: c.text, borderColor: c.field, backgroundColor: c.surface }]}
        {...input}
      />
    </View>
  );
}

/** A row of mutually exclusive options. */
export function Segmented<V extends string | number>({ options, value, onChange, label }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { borderColor: c.field, backgroundColor: c.surface }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && { backgroundColor: c.accent }]}>
            <Text style={[type.caption, { fontWeight: '600', color: selected ? c.onAccent : c.text, textAlign: 'center' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Shown where coaching needs a weigh-in and there is none (e.g. the only one was deleted). */
export function NoWeighIns() {
  return (
    <Screen>
      <T>Add a weigh-in to see your trend, expenditure and targets.</T>
      <Button label="Weigh in" onPress={() => router.push('/weight')} />
    </Screen>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  button: { flexDirection: 'row', gap: space.sm, minHeight: 44, borderRadius: radius.sm, borderWidth: 1, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.md },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.sm, padding: 2, gap: 2 },
  segment: { flex: 1, minHeight: 44, borderRadius: radius.sm - 2, justifyContent: 'center', paddingHorizontal: space.xs },
});
