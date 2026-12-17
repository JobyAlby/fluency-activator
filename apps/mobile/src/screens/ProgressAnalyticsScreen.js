import { StyleSheet, Text, View } from 'react-native';
import { StudioCard, StudioFrame } from '../components/StudioPrimitives';
import { computeAchievements, computeOverallProgress } from '../studio-helpers';

export function ProgressAnalyticsScreen({ progress, theme }) {
  const scopes = progress?.scopes || [];
  const combinedScopes = progress?.combinedScopes || [];
  const recentAssessments = progress?.recentAssessments || [];
  const overall = computeOverallProgress(scopes, combinedScopes);
  const achievements = computeAchievements({ scopes, combinedScopes, recentAssessments });
  const passedCount = recentAssessments.filter((a) => a.passed).length;

  return (
    <StudioFrame title="Progress & Mastery" theme={theme}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(32) }]}>
        Your Progress.
      </Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted, fontSize: theme.scale(14) }]}>
        Typed and spoken mastery are tracked independently across all levels.
      </Text>

      <View style={styles.metricsRow}>
        <StudioCard theme={theme} style={styles.metricCard}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>LEVELS DONE</Text>
          <Text style={[styles.metricValue, { color: theme.colors.ink, fontSize: theme.scale(26) }]}>
            {overall.completedLevels} / {overall.totalLevels}
          </Text>
        </StudioCard>
        <StudioCard theme={theme} style={styles.metricCard}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>SPOKEN MASTERED</Text>
          <Text style={[styles.metricValue, { color: theme.colors.ink, fontSize: theme.scale(26) }]}>
            {overall.spokenMasteredCount}
          </Text>
        </StudioCard>
      </View>

      <View style={styles.metricsRow}>
        <StudioCard theme={theme} style={styles.metricCard}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>SPOKEN PENDING</Text>
          <Text style={[styles.metricValue, { color: theme.colors.ink, fontSize: theme.scale(26) }]}>
            {overall.spokenPendingCount}
          </Text>
        </StudioCard>
        <StudioCard theme={theme} style={styles.metricCard}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>ASSESSMENTS PASSED</Text>
          <Text style={[styles.metricValue, { color: theme.colors.ink, fontSize: theme.scale(26) }]}>
            {passedCount}
          </Text>
        </StudioCard>
      </View>

      {achievements.length > 0 ? (
        <StudioCard theme={theme}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>MILESTONES</Text>
          {achievements.map((a) => (
            <Text key={a.id} style={{ color: theme.colors.ink, fontSize: theme.scale(14), fontWeight: '600' }}>
              ✓ {a.title}
            </Text>
          ))}
        </StudioCard>
      ) : null}

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          RECENT FORMAL ASSESSMENTS
        </Text>
        {recentAssessments.length > 0 ? (
          recentAssessments.map((item) => (
            <View key={item.id} style={[styles.rowItem, { borderColor: theme.colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.ink, fontWeight: '700', fontSize: theme.scale(14) }}>
                  {String(item.boxCode || 'Combined').toUpperCase()} · Level {item.level} ({item.modality})
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: theme.scale(12) }}>
                  {item.correctCount}/{item.totalQuestions} correct · {Math.round((item.accuracy || 0) * 100)}%
                </Text>
              </View>
              <Text
                style={{
                  color: item.passed ? theme.colors.success : theme.colors.danger,
                  fontWeight: '700',
                  fontSize: theme.scale(12),
                }}
              >
                {item.passed ? 'PASSED' : 'NOT PASSED'}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: theme.scale(14) }}>
            No formal assessments completed yet.
          </Text>
        )}
      </StudioCard>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          LEVEL MASTERY MATRIX
        </Text>
        {[...scopes, ...combinedScopes].map((sc) => (
          <View key={sc.scopeKey} style={[styles.rowItem, { borderColor: theme.colors.border }]}>
            <Text style={{ color: theme.colors.ink, fontWeight: '600', fontSize: theme.scale(13) }}>
              {(sc.boxCode || 'COMBINED').toUpperCase()} L{sc.level}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: theme.scale(12) }}>
              Typed {sc.typedPassedCount} · Spoken {sc.spokenPassedCount} ·{' '}
              {sc.spokenMastered
                ? 'Spoken Mastered'
                : sc.levelCompleted
                  ? 'Completed (Spoken Pending)'
                  : sc.unlocked
                    ? 'Unlocked'
                    : 'Locked'}
            </Text>
          </View>
        ))}
      </StudioCard>
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.1 },
  subtitle: { fontFamily: 'PlusJakartaSans' },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  metricsRow: { flexDirection: 'row', gap: 12 },
  metricCard: { flex: 1 },
  metricValue: { fontFamily: 'PlusJakartaSans', fontWeight: '700' },
  rowItem: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
});
