import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

export function StudioFrame({ children, dark = false, title, onBack, theme, footer = null }) {
  const bg = dark ? theme.colors.stageBg : theme.colors.bg;
  const headerColor = dark ? theme.colors.stageMuted : theme.colors.ink;
  const borderColor = dark ? '#4F7161' : theme.colors.border;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
      <StatusBar barStyle={dark || theme.isDark ? 'light-content' : 'dark-content'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <View style={[styles.header, { borderColor }]}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.back}
              onPress={onBack}
            >
              <Feather name="arrow-left" size={22} color={headerColor} />
            </Pressable>
          ) : null}
          <Text style={[styles.eyebrow, { color: headerColor, fontSize: theme.scale(12) }]}>{title}</Text>
        </View>
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

export function StudioAction({ label, icon, onPress, disabled, variant = 'primary', theme }) {
  const isLight = variant === 'light';
  const isPlain = variant === 'plain';
  const bg = isPlain ? 'transparent' : isLight ? theme.colors.accent : theme.colors.primary;
  const fg = isPlain ? theme.colors.stageMuted : isLight ? '#163A30' : theme.colors.primaryInk;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        isPlain ? styles.plainAction : { backgroundColor: bg },
        (pressed || disabled) && styles.muted,
      ]}
    >
      {icon ? <Feather name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.actionLabel, { color: fg, fontSize: theme.scale(15) }]}>{label}</Text>
    </Pressable>
  );
}

export function StudioCard({ children, theme, style }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { padding: 22, gap: 18, flexGrow: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { minHeight: 50, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, gap: 12 },
  back: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { flexShrink: 1, fontWeight: '700', letterSpacing: 1.8, textTransform: 'uppercase' },
  action: {
    borderRadius: 12,
    minHeight: 50,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  plainAction: { borderWidth: 1, borderColor: '#6B8B79' },
  muted: { opacity: 0.62 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
});
