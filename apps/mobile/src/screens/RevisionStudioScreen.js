import { StyleSheet, Text, View } from 'react-native';
import { StudioAction, StudioCard, StudioFrame } from '../components/StudioPrimitives';

export function RevisionStudioScreen({
  boxes,
  progress,
  isAdmin,
  theme,
  onStartBoxPractice,
  onStartCombinedPractice,
}) {
  const confusionMatrix = progress?.confusionMatrix || [];
  const recommendations = progress?.recommendations || [];
  const targetedExercises = progress?.targetedExercises || [];
  const combinedUnlocked = isAdmin || Boolean(progress?.unlocks?.['combined:l4']);
  const primaryBox = boxes?.[0] || { code: 'will' };

  return (
    <StudioFrame title="Revision Studio" theme={theme}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.colors.ink, fontSize: theme.scale(32) }]}>
        Targeted Revision.
      </Text>
      <Text style={[styles.subtitle, { color: theme.colors.muted, fontSize: theme.scale(14) }]}>
        Short, focused sessions built from your recent practice history—without penalties.
      </Text>

      {confusionMatrix.length > 0 ? (
        <StudioCard theme={theme}>
          <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
            CONFUSION BETWEEN BOXES
          </Text>
          {confusionMatrix.slice(0, 4).map((row, idx) => (
            <View key={idx} style={styles.itemRow}>
              <Text style={[styles.itemTitle, { color: theme.colors.ink, fontSize: theme.scale(15) }]}>
                {row.expectedBox.toUpperCase()} vs {row.answeredBox.toUpperCase()} ({row.count}x)
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: theme.scale(13) }}>
                Compare how {row.expectedBox.toUpperCase()} differs from {row.answeredBox.toUpperCase()}.
              </Text>
            </View>
          ))}
          {combinedUnlocked ? (
            <StudioAction
              label="Practise Mixed Box Challenge"
              icon="layers"
              theme={theme}
              onPress={() => onStartCombinedPractice(4, 'MIXED_BOX_CHALLENGE')}
            />
          ) : null}
        </StudioCard>
      ) : null}

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          RECOMMENDED SHORT SESSIONS
        </Text>
        {recommendations.length > 0 ? (
          recommendations.map((rec, idx) => (
            <Text key={idx} style={{ color: theme.colors.ink, fontSize: theme.scale(14), lineHeight: 20 }}>
              • {rec.message}
            </Text>
          ))
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: theme.scale(14) }}>
            No weak patterns flagged yet. Run a Random Practice or Formal Assessment to generate personalized focus areas.
          </Text>
        )}
        <StudioAction
          label={`Short Random Practice (${primaryBox.code.toUpperCase()})`}
          icon="shuffle"
          theme={theme}
          onPress={() => onStartBoxPractice(primaryBox, 1, 'RANDOM_PRACTICE')}
        />
        <StudioAction
          label={`Listen & Repeat Warm-up (${primaryBox.code.toUpperCase()})`}
          icon="volume-2"
          variant="light"
          theme={theme}
          onPress={() => onStartBoxPractice(primaryBox, 1, 'LISTEN_AND_REPEAT')}
        />
      </StudioCard>

      <StudioCard theme={theme}>
        <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
          PREVIOUSLY MISSED SENTENCES
        </Text>
        {targetedExercises.length > 0 ? (
          targetedExercises.map((ex) => {
            const boxObj = (boxes || []).find((b) => b.code === ex.boxCode) || primaryBox;
            return (
              <View key={ex.exerciseId} style={[styles.missedCard, { borderColor: theme.colors.border }]}>
                <Text style={[styles.eyebrow, { color: theme.colors.muted, fontSize: theme.scale(11) }]}>
                  {String(ex.boxCode || 'BOX').toUpperCase()} · L{ex.level} · {Math.round(ex.accuracy * 100)}% ACCURACY
                </Text>
                <Text style={[styles.mlPrompt, { color: theme.colors.ink, fontSize: theme.scale(18) }]}>
                  {ex.prompt}
                </Text>
                <Text style={[styles.enAnswer, { color: theme.colors.primary, fontSize: theme.scale(15) }]}>
                  {ex.answer}
                </Text>
                <StudioAction
                  label={`Practise ${boxObj.code.toUpperCase()} L${ex.level}`}
                  variant="light"
                  theme={theme}
                  onPress={() => onStartBoxPractice(boxObj, ex.level, 'RANDOM_PRACTICE')}
                />
              </View>
            );
          })
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: theme.scale(14) }}>
            All attempted sentences are currently on track.
          </Text>
        )}
      </StudioCard>
    </StudioFrame>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: 'PlusJakartaSans', fontWeight: '700', letterSpacing: -1.1 },
  subtitle: { fontFamily: 'PlusJakartaSans' },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  itemRow: { gap: 2, paddingVertical: 4 },
  itemTitle: { fontFamily: 'PlusJakartaSans', fontWeight: '700' },
  missedCard: { borderTopWidth: 1, paddingTop: 12, marginTop: 6, gap: 6 },
  mlPrompt: { fontFamily: 'NotoSansMalayalam', lineHeight: 30 },
  enAnswer: { fontFamily: 'PlusJakartaSans', fontWeight: '600' },
});
