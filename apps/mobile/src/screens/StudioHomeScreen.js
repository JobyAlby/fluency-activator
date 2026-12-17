import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StudioAction, StudioCard, StudioFrame } from '../components/StudioPrimitives';
import {
  computeAchievements,
  computeNextRecommendedAction,
  computeOverallProgress,
  getBoxMasteryStatus,
} from '../studio-helpers';
import { BOX_IDENTITIES } from '../theme';

export function StudioHomeScreen({
  user,
  boxes,
  progress,
  loadError,
  theme,
  onRetry,
  onOpenBox,
  onOpenCombined,
  onContinueAction,
  onOpenRevision,
}) {
  const scopes = progress?.scopes || [];
  const combinedScopes = progress?.combinedScopes || [];
  const overall = computeOverallProgress(scopes, combinedScopes);
  const nextAction = computeNextRecommendedAction({
    boxes,
    scopes,
    combinedScopes,
    isAdmin: user?.role === 'ADMIN',
  });
  const achievements = computeAchievements({
    scopes,
    combinedScopes,
    recentAssessments: progress?.recentAssessments,
  });

  return (
    <StudioFrame title="Fluency Box Studio" theme={theme}>
      <View style={styles.greetingArea}>
        <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(38) }]}>
          Welcome, {user?.name?.split(' ')[0] || 'Learner'}.
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.muted, fontSize: theme.scale(15) }]}>
          Focus: {nextAction.title}
        </Text>
      </View>

      <StudioCard theme={theme}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardEyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
            OVERALL CURRICULUM PROGRESS
          </Text>
          <Text style={[styles.cardEyebrow, { color: theme.colors.ink, fontSize: theme.scale(12) }]}>
            {overall.completedLevels} / {overall.totalLevels} LEVELS ({overall.percent}%)
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceMuted }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.colors.primary, width: `${Math.max(4, overall.percent)}%` },
            ]}
          />
        </View>
        <Text style={[styles.smallNote, { color: theme.colors.muted, fontSize: theme.scale(13) }]}>
          {nextAction.subtitle}
        </Text>
        <StudioAction
          label={`Continue Learning · ${nextAction.title}`}
          icon="play"
          theme={theme}
          onPress={() => onContinueAction(nextAction)}
        />
      </StudioCard>

      {progress?.recommendations?.length ? (
        <StudioCard theme={theme}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardEyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
              RECOMMENDED REVISION
            </Text>
            <Pressable onPress={onOpenRevision} accessibilityRole="button">
              <Text style={[styles.linkText, { color: theme.colors.ink, fontSize: theme.scale(12) }]}>
                Open Revision Studio
              </Text>
            </Pressable>
          </View>
          {progress.recommendations.slice(0, 2).map((rec, idx) => (
            <Text key={idx} style={[styles.smallNote, { color: theme.colors.ink, fontSize: theme.scale(14) }]}>
              • {rec.message}
            </Text>
          ))}
        </StudioCard>
      ) : null}

      {achievements.length > 0 ? (
        <View style={styles.chipsWrap}>
          {achievements.map((ach) => (
            <View
              key={ach.id}
              style={[
                styles.chip,
                { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
              ]}
            >
              <Feather name="award" size={14} color={theme.colors.ink} />
              <Text style={[styles.chipText, { color: theme.colors.ink, fontSize: theme.scale(12) }]}>
                {ach.title}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {loadError ? (
        <StudioCard theme={theme}>
          <Text style={{ color: theme.colors.danger, fontSize: theme.scale(14) }}>{loadError}</Text>
          <StudioAction label="Retry" theme={theme} onPress={onRetry} />
        </StudioCard>
      ) : !boxes ? (
        <ActivityIndicator accessibilityLabel="Loading Fluency Boxes" color={theme.colors.ink} />
      ) : (
        <>
          {boxes.map((box, idx) => {
            const identity = BOX_IDENTITIES[box.code] || BOX_IDENTITIES.will;
            const mastery = getBoxMasteryStatus(box.code, scopes);
            return (
              <Pressable
                key={box.code}
                accessibilityRole="button"
                accessibilityLabel={`Open Box ${identity.number} ${box.code.toUpperCase()}, ${mastery.label}`}
                onPress={() => onOpenBox(box)}
                style={({ pressed }) => [
                  styles.box,
                  { backgroundColor: identity.bg, borderBottomColor: identity.border },
                  pressed && styles.pressedBox,
                ]}
              >
                <View style={[styles.boxEdge, { backgroundColor: identity.edge }]} />
                <View style={styles.rowBetween}>
                  <Text style={styles.boxLabel}>
                    BOX {identity.number || String(idx + 1).padStart(2, '0')} · {mastery.label.toUpperCase()}
                  </Text>
                  <Feather name="arrow-up-right" color="#EBEFFF" size={22} />
                </View>
                <Text style={[styles.boxTitle, { fontSize: theme.scale(48) }]}>{box.code.toUpperCase()}</Text>
                <Text style={[styles.boxAnchorMl, { fontSize: theme.scale(20), lineHeight: theme.scale(32) }]}>
                  {identity.anchorPrompt}
                </Text>
                <Text style={styles.boxAnchorEn}>{identity.anchorEnglish}</Text>
                <View style={styles.boxRule} />
                <Text style={styles.boxLabel}>
                  {box.patternCount} PATTERNS · {mastery.completedLevels}/3 LEVELS
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Combined Box Challenge, Levels 4 to 6"
            onPress={onOpenCombined}
            style={({ pressed }) => [
              styles.box,
              { backgroundColor: '#1F2937', borderBottomColor: '#111827' },
              pressed && styles.pressedBox,
            ]}
          >
            <View style={[styles.boxEdge, { backgroundColor: '#374151' }]} />
            <View style={styles.rowBetween}>
              <Text style={styles.boxLabel}>
                COMBINED CHALLENGE ·{' '}
                {user?.role === 'ADMIN' || progress?.unlocks?.['combined:l4'] ? 'UNLOCKED' : 'LOCKED'}
              </Text>
              <Feather name="layers" color="#EBEFFF" size={22} />
            </View>
            <Text style={[styles.boxTitle, { fontSize: theme.scale(44) }]}>MIXED</Text>
            <Text style={styles.boxAnchorEn}>All 4 boxes · Hidden box identity</Text>
            <View style={styles.boxRule} />
            <Text style={styles.boxLabel}>LEVELS 4–6 · DIFFICULT TO MASTERY</Text>
          </Pressable>
        </>
      )}
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  greetingArea: { paddingTop: 4, gap: 4 },
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.5 },
  subtitle: { fontFamily: 'PlusJakartaSans' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardEyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  progressTrack: { height: 8, borderRadius: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 6 },
  smallNote: { fontFamily: 'PlusJakartaSans', lineHeight: 20 },
  linkText: { fontWeight: '700', textDecorationLine: 'underline' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { fontWeight: '600' },
  box: {
    minHeight: 215,
    padding: 22,
    paddingLeft: 34,
    borderRadius: 20,
    overflow: 'hidden',
    borderBottomWidth: 8,
    elevation: 5,
  },
  pressedBox: { opacity: 0.88, transform: [{ translateY: 2 }] },
  boxEdge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 12 },
  boxLabel: { color: '#E1E7FF', letterSpacing: 1.5, fontSize: 11, fontWeight: '700' },
  boxTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans', fontWeight: '700', marginTop: 10 },
  boxAnchorMl: { color: '#F5F2E9', fontFamily: 'NotoSansMalayalam', marginTop: 4 },
  boxAnchorEn: { color: '#DCE7D1', fontSize: 15, marginTop: 2 },
  boxRule: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.3)', marginVertical: 14 },
});
