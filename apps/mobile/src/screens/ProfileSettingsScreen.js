import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clearAudioCache, getAudioCacheStats } from '../audio';
import { StudioAction, StudioCard, StudioFrame } from '../components/StudioPrimitives';

function OptionRow({ label, options, value, onSelect, theme }) {
  return (
    <View style={styles.optionGroup}>
      <Text style={[styles.optionLabel, { color: theme.colors.muted, fontSize: theme.scale(12) }]}>{label}</Text>
      <View style={styles.optionWrap}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={String(opt.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(opt.value)}
              style={[
                styles.pill,
                {
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? theme.colors.primaryInk : theme.colors.ink,
                  fontWeight: '700',
                  fontSize: theme.scale(13),
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ProfileSettingsScreen({
  user,
  preferences,
  saving,
  theme,
  onUpdatePreferences,
  onReplayOnboarding,
  onSignOut,
}) {
  const [cacheStats, setCacheStats] = useState({ fileCount: 0, totalBytes: 0 });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setCacheStats(getAudioCacheStats());
  }, []);

  function handleClearCache() {
    clearAudioCache();
    setCacheStats(getAudioCacheStats());
    setNotice('Offline audio cache cleared.');
  }

  const kb = (cacheStats.totalBytes / 1024).toFixed(1);

  return (
    <StudioFrame title="Profile & Settings" theme={theme}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(32) }]}>
        Profile & Studio.
      </Text>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>ACCOUNT</Text>
        <Text style={{ color: theme.colors.ink, fontWeight: '700', fontSize: theme.scale(18) }}>{user?.name}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: theme.scale(14) }}>{user?.email}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: theme.scale(12) }}>
          Role: {user?.role} · Enrollment: Active
        </Text>
      </StudioCard>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          LEARNING & ACCESSIBILITY PREFERENCES {saving ? '· SAVING…' : ''}
        </Text>

        <OptionRow
          label="Appearance Theme"
          value={preferences.theme}
          theme={theme}
          options={[
            { label: 'Light Studio', value: 'light' },
            { label: 'Dark Studio', value: 'dark' },
          ]}
          onSelect={(val) => onUpdatePreferences({ theme: val })}
        />

        <OptionRow
          label="Default Playback Speed"
          value={preferences.playbackSpeed}
          theme={theme}
          options={[
            { label: '0.75x', value: 0.75 },
            { label: '1.0x', value: 1 },
            { label: '1.25x', value: 1.25 },
          ]}
          onSelect={(val) => onUpdatePreferences({ playbackSpeed: val })}
        />

        <OptionRow
          label="Speech Recognition Locale"
          value={preferences.recognitionLocale}
          theme={theme}
          options={[
            { label: 'English (India)', value: 'en-IN' },
            { label: 'English (US)', value: 'en-US' },
            { label: 'English (UK)', value: 'en-GB' },
          ]}
          onSelect={(val) => onUpdatePreferences({ recognitionLocale: val })}
        />

        <OptionRow
          label="Preferred Audio Voice"
          value={preferences.preferredVoice}
          theme={theme}
          options={[
            { label: 'Kore', value: 'Kore' },
            { label: 'Puck', value: 'Puck' },
            { label: 'Aoede', value: 'Aoede' },
          ]}
          onSelect={(val) => onUpdatePreferences({ preferredVoice: val })}
        />

        <OptionRow
          label="Auto-Play Audio on Correct Practice"
          value={preferences.autoPlayAudio}
          theme={theme}
          options={[
            { label: 'Off', value: false },
            { label: 'On', value: true },
          ]}
          onSelect={(val) => onUpdatePreferences({ autoPlayAudio: val })}
        />

        <OptionRow
          label="Large Text Scaling"
          value={preferences.largeText}
          theme={theme}
          options={[
            { label: 'Standard', value: false },
            { label: 'Large Text', value: true },
          ]}
          onSelect={(val) => onUpdatePreferences({ largeText: val })}
        />

        <OptionRow
          label="Reduced Motion & Haptics"
          value={preferences.reducedMotion}
          theme={theme}
          options={[
            { label: 'Standard', value: false },
            { label: 'Reduced', value: true },
          ]}
          onSelect={(val) => onUpdatePreferences({ reducedMotion: val })}
        />
      </StudioCard>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          CACHED EDUCATIONAL AUDIO
        </Text>
        <Text style={{ color: theme.colors.ink, fontSize: theme.scale(14) }}>
          {cacheStats.fileCount} cached recording(s) · {kb} KB (max 12 MB LRU cache)
        </Text>
        {!!notice && <Text style={{ color: theme.colors.success, fontSize: theme.scale(13) }}>{notice}</Text>}
        <StudioAction label="Clear Audio Cache" variant="light" theme={theme} onPress={handleClearCache} />
      </StudioCard>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          VOICE & PRIVACY NOTICE
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: theme.scale(13), lineHeight: 20 }}>
          Fluency Activator does not retain raw student voice recordings by default. Speech recognition runs through your
          Android device&apos;s recognition service, and only evaluated text transcripts and learning progress are saved.
        </Text>
      </StudioCard>

      <StudioAction label="Replay Studio Introduction" variant="light" theme={theme} onPress={onReplayOnboarding} />
      <StudioAction label="Sign out" theme={theme} onPress={onSignOut} />
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.1 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  optionGroup: { gap: 6, marginTop: 6 },
  optionLabel: { fontWeight: '600' },
  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
