import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StudioCard, StudioFrame } from '../components/StudioPrimitives';
import { getBoxMasteryStatus } from '../studio-helpers';
import { BOX_IDENTITIES } from '../theme';

const ROADMAP_LEVELS = [
  { level: 1, name: 'Level 1 · Easy', desc: 'Fixed HE + COME anchor patterns per box.' },
  { level: 2, name: 'Level 2 · Easy Plus', desc: '9 approved subjects + COME per box.' },
  { level: 3, name: 'Level 3 · Intermediate', desc: '9 approved subjects × 14 verbs per box.' },
  { level: 4, name: 'Level 4 · Difficult', desc: 'Mixed 4 boxes with HE + COME and hidden box identity.' },
  { level: 5, name: 'Level 5 · Advanced', desc: 'Mixed 4 boxes across all 9 subjects with COME.' },
  { level: 6, name: 'Level 6 · Mastery', desc: 'Mixed boxes, subjects, and verbs with zero hints.' },
];

export function CollectionRoadmapScreen({ boxes, progress, isAdmin, theme, onOpenBox, onOpenCombined }) {
  const scopes = progress?.scopes || [];
  const combinedScopes = progress?.combinedScopes || [];

  return (
    <StudioFrame title="Box Collection & Roadmap" theme={theme}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(32) }]}>
        Fluency Boxes.
      </Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted, fontSize: theme.scale(14) }]}>
        Only approved and published Fluency Boxes appear here.
      </Text>

      {(boxes || []).map((box) => {
        const identity = BOX_IDENTITIES[box.code] || BOX_IDENTITIES.will;
        const mastery = getBoxMasteryStatus(box.code, scopes);
        return (
          <Pressable
            key={box.code}
            accessibilityRole="button"
            onPress={() => onOpenBox(box)}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}
          >
            <StudioCard theme={theme}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.boxTag, { color: identity.bg, fontSize: theme.scale(11) }]}>
                    BOX {identity.number} · {box.patternCount} PATTERNS
                  </Text>
                  <Text style={[styles.cardTitle, { color: theme.colors.ink, fontSize: theme.scale(20) }]}>
                    {box.title}
                  </Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: identity.badgeBg }]}>
                  <Text style={[styles.statusText, { color: identity.badgeText }]}>{mastery.label}</Text>
                </View>
              </View>
              <Text style={[styles.mlPreview, { color: theme.colors.ink, fontSize: theme.scale(17) }]}>
                {identity.anchorPrompt} — {identity.anchorEnglish}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: theme.scale(12) }}>
                {mastery.completedLevels} of 3 individual levels mastered
              </Text>
            </StudioCard>
          </Pressable>
        );
      })}

      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(26), marginTop: 8 }]}>
        6-Level Roadmap.
      </Text>

      {ROADMAP_LEVELS.map((step) => {
        const isCombined = step.level >= 4;
        const unlocked = isCombined
          ? isAdmin || Boolean(progress?.unlocks?.[`combined:l${step.level}`])
          : step.level === 1 || (boxes || []).some((b) => Boolean(progress?.unlocks?.[`box:${b.code}:l${step.level}`]));
        const completed = isCombined
          ? Boolean(combinedScopes.find((s) => s.level === step.level)?.levelCompleted)
          : (boxes || []).every((b) => Boolean(scopes.find((s) => s.boxCode === b.code && s.level === step.level)?.levelCompleted));

        return (
          <Pressable
            key={step.level}
            accessibilityRole="button"
            disabled={isCombined && !unlocked}
            onPress={() => {
              if (isCombined && unlocked) onOpenCombined();
              else if (!isCombined && boxes?.[0]) onOpenBox(boxes[0]);
            }}
          >
            <StudioCard theme={theme} style={!unlocked ? { opacity: 0.65 } : null}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: theme.colors.ink, fontSize: theme.scale(16) }]}>
                  {step.name}
                </Text>
                <Feather
                  name={completed ? 'check-circle' : unlocked ? 'unlock' : 'lock'}
                  size={18}
                  color={completed ? theme.colors.success : theme.colors.muted}
                />
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: theme.scale(13) }}>{step.desc}</Text>
            </StudioCard>
          </Pressable>
        );
      })}
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.1 },
  subtitle: { fontFamily: 'PlusJakartaSans' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  boxTag: { fontWeight: '700', letterSpacing: 1.1 },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontWeight: '700' },
  mlPreview: { fontFamily: 'NotoSansMalayalam', lineHeight: 28 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
});
