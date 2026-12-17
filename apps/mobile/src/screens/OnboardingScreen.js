import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StudioAction, StudioCard, StudioFrame } from '../components/StudioPrimitives';

const STEPS = [
  {
    eyebrow: '01 · THINK IN MALAYALAM',
    title: 'Construct in English.',
    prompt: 'അവൻ വരും → He will come.',
    body: 'See the exact Malayalam expression you naturally think with, then build the English pattern directly without memorizing abstract grammar charts.',
  },
  {
    eyebrow: '02 · LEARN ONE BOX AT A TIME',
    title: '100 Fluency Boxes.',
    prompt: 'WILL · SHOULD · NEED · CAN',
    body: 'Open each tactile Fluency Box, listen to model American English audio, and practise through See & Speak, Listen & Repeat, Word Tiles, and Rapid Fire.',
  },
  {
    eyebrow: '03 · SIX LEVELS OF MASTERY',
    title: 'Build speaking confidence.',
    prompt: 'SEE → THINK → SPEAK → NEXT',
    body: 'Advance from Level 1 anchor sentences through mixed-subject, mixed-verb, and hidden-box challenges as you pass formal assessments.',
  },
];

export function OnboardingScreen({ theme, onComplete }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <StudioFrame title="Fluency Box Studio" theme={theme}>
      <View style={styles.hero}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(12) }]}>
          {current.eyebrow}
        </Text>
        <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(38) }]}>
          {current.title}
        </Text>
      </View>

      <StudioCard theme={theme} style={{ backgroundColor: '#193D32', borderColor: '#193D32', padding: 22 }}>
        <Text style={[styles.prompt, { fontSize: theme.scale(22), lineHeight: theme.scale(36) }]}>
          {current.prompt}
        </Text>
      </StudioCard>

      <Text style={[styles.body, { color: theme.colors.muted, fontSize: theme.scale(16), lineHeight: theme.scale(24) }]}>
        {current.body}
      </Text>

      <View style={styles.dots}>
        {STEPS.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.dot,
              {
                backgroundColor: idx === step ? theme.colors.primary : theme.colors.border,
                width: idx === step ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      <StudioAction
        label={isLast ? 'Enter Fluency Studio' : 'Continue'}
        icon="arrow-right"
        theme={theme}
        onPress={() => {
          if (isLast) onComplete();
          else setStep((s) => s + 1);
        }}
      />

      {!isLast ? (
        <StudioAction label="Skip introduction" variant="light" theme={theme} onPress={onComplete} />
      ) : null}
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 12, gap: 6 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.4 },
  prompt: { fontFamily: 'NotoSansMalayalam', color: '#F5F2E9', fontWeight: '600' },
  body: { fontFamily: 'PlusJakartaSans' },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center', marginVertical: 4 },
  dot: { height: 8, borderRadius: 4 },
});
