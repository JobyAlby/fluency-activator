import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, AppState, BackHandler, Pressable, ScrollView, StatusBar,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import {
  ExpoSpeechRecognitionModule as speech,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { request } from './src/api';
import { authClient } from './src/auth';
import { preloadLessonAudio, useLessonAudio } from './src/audio';
import { hapticMicStart, hapticNotice, hapticOpenBox, hapticSuccess } from './src/haptics';
import { CollectionRoadmapScreen } from './src/screens/CollectionRoadmapScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { ProfileSettingsScreen } from './src/screens/ProfileSettingsScreen';
import { ProgressAnalyticsScreen } from './src/screens/ProgressAnalyticsScreen';
import { RevisionStudioScreen } from './src/screens/RevisionStudioScreen';
import { StudioHomeScreen } from './src/screens/StudioHomeScreen';
import { DEFAULT_PREFERENCES, mergePreferences } from './src/studio-helpers';
import { getTheme } from './src/theme';

const ink = '#163a30';
const paper = '#f6f2e8';
const lime = '#c6df99';
const lightText = '#dce7d1';
const noSpeechMessage = 'No speech was detected. Try speaking again or type your answer.';
const lessonFonts = {
  NotoSansMalayalam: require('./assets/fonts/NotoSansMalayalam.ttf'),
  PlusJakartaSans: require('./assets/fonts/PlusJakartaSans.ttf'),
};

function Action({ label, icon, onPress, disabled, variant = 'primary' }) {
  const light = variant === 'light';
  const plain = variant === 'plain';
  const foreground = plain ? lightText : light ? ink : paper;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.action, plain ? styles.plainAction : { backgroundColor: light ? lime : ink },
        (pressed || disabled) && styles.muted,
      ]}>
      {icon && <Feather name={icon} size={18} color={foreground} />}
      <Text style={[styles.actionLabel, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

function Frame({ children, dark = false, title, onBack }) {
  const color = dark ? lightText : ink;
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: dark ? ink : paper }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <View style={[styles.header, { borderColor: dark ? '#577265' : '#c8cbbd' }]}>
          {onBack && (
            <Pressable accessibilityRole="button" accessibilityLabel="Go back"
              style={styles.back} onPress={onBack}>
              <Feather name="arrow-left" size={22} color={color} />
            </Pressable>
          )}
          <Text style={[styles.eyebrow, { color }]}>{title}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

function AudioButton({ url, audio }) {
  if (!url) return null;
  const active = audio.playing || audio.pending;
  return (
    <Action label={active ? 'Stop audio' : 'Listen'} icon={active ? 'square' : 'volume-2'}
      onPress={active ? audio.stop : () => audio.play(url)} variant="light" />
  );
}

const BOX_COLORS = {
  will: { bg: '#2447b8', border: '#172b72', edge: '#1c3790' },
  should: { bg: '#1e5b53', border: '#133d38', edge: '#174842' },
  need: { bg: '#5a3d7a', border: '#3c2754', edge: '#483063' },
  can: { bg: '#8a4b1e', border: '#5c3112', edge: '#6d3a16' },
};

const LEVEL_INFO = [
  { level: 1, title: 'Level 1 · Easy', subtitle: 'HE + COME anchor patterns' },
  { level: 2, title: 'Level 2 · Easy Plus', subtitle: '9 subjects + COME' },
  { level: 3, title: 'Level 3 · Intermediate', subtitle: 'Subjects + 14 verbs' },
];

function Lesson({ box, level, playbackSpeed = 1.0, onBack, onPractice }) {
  const [lessonData, setLessonData] = useState(null);
  const [selected, setSelected] = useState(0);
  const [showCompare, setShowCompare] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const audio = useLessonAudio();
  const patterns = lessonData?.patterns;
  const pattern = patterns?.[selected];

  useEffect(() => {
    let current = true;
    setLessonData(null);
    setSelected(0);
    request(`/api/v1/boxes/${box.code}/levels/${level}/lesson`).then((data) => {
      if (!current) return;
      if (!data?.patterns?.length) throw new Error('This lesson is waiting for its approved patterns.');
      setLessonData(data);
      preloadLessonAudio(data.patterns.map((p) => p.audioUrl).filter(Boolean));
    }).catch((failure) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [box.code, level, attempt]);

  return (
    <Frame title={`${box.code.toUpperCase()} · Fluency Box Studio`} onBack={onBack}>
      <Text accessibilityRole="header" style={styles.heading}>Learn the Box.</Text>
      <Text style={styles.description}>
        {box.code.toUpperCase()} · {lessonData?.levelLabel || `Level ${level}`}
        {lessonData?.subjectContext ? ` · Subject: ${lessonData.subjectContext}` : ''}
      </Text>
      {error ? (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.description}>{error}</Text>
          <Action label="Try again" onPress={() => { setError(''); setAttempt(attempt + 1); }} />
        </>
      ) : !pattern ? <ActivityIndicator accessibilityLabel="Loading patterns" color={ink} /> : (
        <>
          <View style={styles.patternTabs}>
            {patterns.map((item, index) => (
              <Pressable key={item.id} accessibilityRole="tab"
                accessibilityState={{ selected: !showCompare && selected === index }}
                onPress={() => { audio.stop(); setShowCompare(false); setSelected(index); }}
                style={[styles.tab, !showCompare && selected === index && styles.selectedTab]}>
                <Text style={!showCompare && selected === index ? styles.selectedTabText : styles.tabText}>{item.label}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="tab"
              accessibilityState={{ selected: showCompare }}
              onPress={() => { audio.stop(); setShowCompare(!showCompare); }}
              style={[styles.tab, showCompare && styles.selectedTab]}>
              <Text style={showCompare ? styles.selectedTabText : styles.tabText}>Compare All</Text>
            </Pressable>
          </View>
          {showCompare ? (
            <View style={{ gap: 12 }}>
              {patterns.map((item) => (
                <View key={item.id} style={styles.compareRow}>
                  <Text style={styles.compareLabel}>{item.label}</Text>
                  <Text style={styles.comparePrompt}>{item.prompt}</Text>
                  <Text style={styles.compareAnswer}>{item.answer}</Text>
                  {item.audioUrl ? (
                    <Action label="Listen" icon="volume-2" variant="light"
                      onPress={() => audio.play(item.audioUrl, { rate: playbackSpeed })} />
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.example}>
              {!!lessonData?.subjectContext && (
                <Text style={styles.boxLabel}>SUBJECT CONTEXT: {lessonData.subjectContext}</Text>
              )}
              <Text style={styles.examplePrompt}>{pattern.prompt}</Text>
              <Text accessibilityRole="header" style={styles.exampleAnswer}>{pattern.answer}</Text>
              {pattern.audioUrl ? (
                <Action
                  label={audio.playing || audio.pending ? 'Stop audio' : 'Listen'}
                  icon={audio.playing || audio.pending ? 'square' : 'volume-2'}
                  onPress={audio.playing || audio.pending ? audio.stop : () => audio.play(pattern.audioUrl, { rate: playbackSpeed })}
                  variant="light"
                />
              ) : null}
              {!!audio.audioError && <Text accessibilityLiveRegion="polite" style={styles.exampleNotice}>{audio.audioError}</Text>}
            </View>
          )}
          <Action label="Start See and Speak" icon="arrow-right" onPress={onPractice} />
        </>
      )}
    </Frame>
  );
}

function Practice({ box, level, onBack }) {
  const [practiceData, setPracticeData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState('typed');
  const [feedback, setFeedback] = useState(null);
  const [problem, setProblem] = useState('');
  const [loadError, setLoadError] = useState('');
  const [recording, setRecording] = useState(false);
  const [partialAnswer, setPartialAnswer] = useState('');
  const [grading, setGrading] = useState(false);
  const capture = useRef('idle');
  const submitting = useRef(false);
  const active = useRef(false);
  const speechTimeout = useRef(null);
  const discardSpeech = useRef(false);
  const questions = practiceData?.questions;
  const question = questions?.[index];
  const audio = useLessonAudio();

  useEffect(() => {
    active.current = true;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' || capture.current !== 'listening') return;
      discardSpeech.current = true;
      speech.abort();
    });
    return () => {
      active.current = false;
      listener.remove();
      clearTimeout(speechTimeout.current);
      if (capture.current === 'listening') speech.abort();
      capture.current = 'idle';
    };
  }, []);

  useEffect(() => {
    let current = true;
    setPracticeData(null);
    request(`/api/v1/boxes/${box.code}/levels/${level}/practice`).then((data) => {
      if (!current) return;
      if (!data?.questions?.length) throw new Error('Practice is waiting for the approved questions.');
      setPracticeData(data);
    }).catch((failure) => { if (current) setLoadError(failure.message); });
    return () => { current = false; };
  }, [box.code, level, attempt]);

  useSpeechRecognitionEvent('result', ({ isFinal, results }) => {
    if (capture.current !== 'listening' || discardSpeech.current) return;
    const transcript = results?.[0]?.transcript?.trim();
    if (isFinal) {
      setPartialAnswer('');
      if (transcript) {
        setAnswer(transcript.slice(0, 200));
        setInputMode('spoken');
      } else {
        setProblem(noSpeechMessage);
      }
    } else if (transcript) {
      setPartialAnswer(transcript.slice(0, 200));
    }
  });

  useSpeechRecognitionEvent('speechstart', () => clearTimeout(speechTimeout.current));

  useSpeechRecognitionEvent('error', ({ error }) => {
    if (capture.current !== 'listening' || error === 'aborted') return;
    if (error === 'no-speech' || error === 'speech-timeout') {
      setProblem(noSpeechMessage);
      return;
    }
    if (error === 'network') {
      setProblem('The recognition service could not connect. Try again or type your answer.');
      return;
    }
    setProblem('Speech recognition could not finish. Try again or type your answer.');
  });

  useSpeechRecognitionEvent('end', () => {
    if (capture.current !== 'listening') return;
    clearTimeout(speechTimeout.current);
    capture.current = 'idle';
    setRecording(false);
    setPartialAnswer('');
  });

  async function toggleMic() {
    if (capture.current === 'permission') return;
    if (capture.current === 'listening') {
      speech.stop();
      return;
    }
    audio.stop();
    setProblem('');
    setPartialAnswer('');
    capture.current = 'permission';
    try {
      if (!speech.isRecognitionAvailable()) throw new Error('Speech recognition is unavailable on this device.');
      const permission = await speech.requestPermissionsAsync();
      if (!active.current) return;
      if (!permission.granted) throw new Error('Microphone access is off. You can type your answer instead.');
      if (AppState.currentState === 'background') throw new Error('Return to the app to try speaking again.');
      discardSpeech.current = false;
      capture.current = 'listening';
      setRecording(true);
      hapticMicStart(preferences.reducedMotion);
      speech.start({
        lang: preferences.recognitionLocale || 'en-IN',
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
      speechTimeout.current = setTimeout(() => {
        if (capture.current !== 'listening') return;
        discardSpeech.current = true;
        setProblem(noSpeechMessage);
        speech.abort();
      }, 10000);
    } catch (failure) {
      capture.current = 'idle';
      if (!active.current) return;
      setRecording(false);
      setProblem(failure.message);
    }
  }

  async function submit() {
    const response = answer.trim();
    if (!question || !response || capture.current !== 'idle' || submitting.current || feedback) return;
    submitting.current = true;
    setGrading(true);
    setProblem('');
    try {
      const result = await request(`/api/v1/boxes/${box.code}/levels/${level}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: question.id, answer: response, inputMode }),
      });
      if (!active.current) return;
      setFeedback(result);
      if (result.correct) setScore(score + 1);
    } catch (failure) {
      if (active.current) setProblem(failure.message);
    } finally {
      submitting.current = false;
      if (active.current) setGrading(false);
    }
  }

  function clearAnswer() {
    audio.stop();
    setAnswer('');
    setInputMode('typed');
    setFeedback(null);
    setProblem('');
  }

  function advance() {
    clearAnswer();
    setIndex(index + 1);
  }

  function restart() {
    setLoadError('');
    setPracticeData(null);
    setIndex(0);
    setScore(0);
    setAttempt(attempt + 1);
  }

  return (
    <Frame dark title={`See and Speak · ${box.code.toUpperCase()}`} onBack={onBack}>
      {loadError ? (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{loadError}</Text>
          <Action label="Try again" variant="light" onPress={restart} />
        </>
      ) : !questions ? <ActivityIndicator accessibilityLabel="Loading practice" color={lime} /> : !question ? (
        <View style={styles.finish}>
          <Text accessibilityRole="header" style={styles.darkHeading}>Round complete.</Text>
          <Text style={styles.darkDescription}>{score} of {questions.length} answers correct</Text>
          <Action label="Practice again" icon="rotate-ccw" variant="light" onPress={restart} />
          <Action label="Back to the box" variant="plain" onPress={onBack} />
        </View>
      ) : (
        <>
          <View style={styles.progressLabel}>
            <Text style={styles.stageMeta}>
              {(practiceData?.levelLabel || `LEVEL ${level}`).toUpperCase()}
              {practiceData?.subjectContext ? ` · SUBJECT: ${practiceData.subjectContext}` : ''}
            </Text>
            <Text style={styles.stageMeta}>{index + 1} / {questions.length}</Text>
          </View>
          <View accessible accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: questions.length, now: index + (feedback ? 1 : 0) }}
            style={styles.track}>
            <View style={[styles.progress, { width: (index + (feedback ? 1 : 0)) / questions.length * 100 + '%' }]} />
          </View>
          <View style={styles.promptArea}>
            <Text style={styles.stageMeta}>SAY IT IN ENGLISH</Text>
            <Text accessibilityRole="header" style={styles.prompt}>{question.prompt}</Text>
          </View>
          {feedback ? (
            <View style={styles.feedback}>
              <Text accessibilityLiveRegion="polite" style={styles.feedbackLabel}>
                {feedback.message || (feedback.correct ? 'Correct' : 'Review this pattern')}
              </Text>
              <Text style={styles.expected}>{feedback.expected}</Text>
              {!feedback.correct && <Text style={styles.darkDescription}>Your answer: {answer}</Text>}
              <AudioButton url={feedback.audioUrl} audio={audio} />
              {!!audio.audioError && <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{audio.audioError}</Text>}
              {!feedback.correct && <Action label="Try this prompt again" variant="plain" onPress={clearAnswer} />}
              <Action label={index + 1 === questions.length ? 'See results' : 'Next question'}
                icon="arrow-right" variant="light" onPress={advance} />
            </View>
          ) : (
            <>
              <View style={styles.micArea}>
                <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop listening' : 'Tap to speak'}
                  accessibilityState={{ disabled: grading }}
                  disabled={grading} onPress={toggleMic}
                  style={({ pressed }) => [styles.mic, (pressed || recording || grading) && styles.muted]}>
                  <Feather name={recording ? 'square' : 'mic'} size={34} color={ink} />
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>
                  {recording ? 'Listening… Tap to stop' : 'Tap to speak'}
                </Text>
                {recording ? (
                  <Action label="Cancel listening" variant="plain"
                    onPress={() => {
                      discardSpeech.current = true;
                      speech.abort();
                    }} />
                ) : (
                  <Text style={styles.speechNotice}>Your Android speech service processes microphone audio.</Text>
                )}
              </View>
              <TextInput value={recording && partialAnswer ? partialAnswer : answer}
                onChangeText={(text) => { setAnswer(text); setInputMode('typed'); }}
                editable={!grading && !recording} maxLength={200}
                accessibilityLabel="Type your English answer" placeholder="Or type your English answer"
                placeholderTextColor="#b8cbbc" style={styles.input} onSubmitEditing={submit} />
              {!!problem && <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{problem}</Text>}
              <Action label={grading ? 'Checking…' : 'Check answer'} variant="light"
                disabled={!answer.trim() || recording || grading} onPress={submit} />
            </>
          )}
        </>
      )}
    </Frame>
  );
}

function AuthScreen({ onSignedIn }) {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === 'forgot') {
        const res = await authClient.requestPasswordReset({ email: cleanEmail, redirectTo: '/' });
        if (res?.error) throw new Error(res.error.message || 'Could not request password reset.');
        setNotice('If an account exists for that email, a reset link has been sent.');
        return;
      }
      if (mode === 'signup') {
        const res = await authClient.signUp.email({ name: name.trim(), email: cleanEmail, password });
        if (res?.error) throw new Error(res.error.message || 'Could not create account.');
      } else {
        const res = await authClient.signIn.email({ email: cleanEmail, password });
        if (res?.error) throw new Error(res.error.message || 'Invalid email or password.');
      }
      await onSignedIn();
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame title="Fluency Activator">
      <View style={styles.titleArea}>
        <Text accessibilityRole="header" style={styles.heading}>
          {mode === 'signup' ? 'Create account.' : mode === 'forgot' ? 'Reset password.' : 'Sign in.'}
        </Text>
        <Text style={styles.description}>
          {mode === 'signup'
            ? 'Register as a student. An administrator grants course enrollment.'
            : mode === 'forgot'
              ? 'Enter your email to request a password reset.'
              : 'Sign in with your Fluency Activator student account.'}
        </Text>
      </View>

      {mode === 'signup' && (
        <TextInput value={name} onChangeText={setName} placeholder="Full name"
          placeholderTextColor="#6d7f73" style={styles.lightInput} autoCapitalize="words" />
      )}
      <TextInput value={email} onChangeText={setEmail} placeholder="Email address"
        placeholderTextColor="#6d7f73" style={styles.lightInput} autoCapitalize="none" keyboardType="email-address" />
      {mode !== 'forgot' && (
        <TextInput value={password} onChangeText={setPassword} placeholder="Password"
          placeholderTextColor="#6d7f73" style={styles.lightInput} secureTextEntry />
      )}

      {!!error && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{error}</Text>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.description}>{notice}</Text>}

      <Action
        label={busy ? 'Please wait…' : mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Send Reset Link' : 'Sign In'}
        disabled={busy || !email.trim() || (mode !== 'forgot' && !password) || (mode === 'signup' && !name.trim())}
        onPress={submit}
      />

      {mode === 'signin' ? (
        <>
          <Action label="Create a student account" variant="light" onPress={() => { setError(''); setMode('signup'); }} />
          <Action label="Forgot password?" variant="light" onPress={() => { setError(''); setMode('forgot'); }} />
        </>
      ) : (
        <Action label="Back to sign in" variant="light" onPress={() => { setError(''); setNotice(''); setMode('signin'); }} />
      )}
    </Frame>
  );
}

function PendingEnrollmentScreen({ user, onRefresh, onSignOut }) {
  return (
    <Frame title="Fluency Activator">
      <View style={styles.titleArea}>
        <Text accessibilityRole="header" style={styles.heading}>Enrollment pending.</Text>
        <Text style={styles.description}>
          Signed in as {user.email}. Your account is registered, but course access has not been granted by an administrator yet.
        </Text>
      </View>
      <Action label="Check enrollment status" icon="refresh-cw" onPress={onRefresh} />
      <Action label="Sign out" variant="light" onPress={onSignOut} />
    </Frame>
  );
}

const MODE_TITLES = {
  SEE_AND_SPEAK: 'See and Speak',
  LISTEN_AND_REPEAT: 'Listen and Repeat',
  RAPID_FIRE: 'Rapid Fire',
  RANDOM_PRACTICE: 'Random Practice',
  WORD_TILES: 'Word Tiles (Guided)',
  FORMAL_ASSESSMENT: 'Formal Assessment',
  MIXED_BOX_CHALLENGE: 'Mixed Box Challenge',
};

const COMBINED_LEVEL_INFO = [
  { level: 4, title: 'Level 4 · Difficult', subtitle: 'Mixed Boxes · HE + COME' },
  { level: 5, title: 'Level 5 · Advanced', subtitle: 'Mixed Boxes · 9 Subjects + COME' },
  { level: 6, title: 'Level 6 · Mastery', subtitle: 'Mixed Boxes · 9 Subjects + 14 Verbs' },
];

function SessionRunner({ box, level, mode, preferences = DEFAULT_PREFERENCES, onBack, onSessionFinished }) {
  const [sessionState, setSessionState] = useState(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState('');
  const [selectedTileIndices, setSelectedTileIndices] = useState([]);
  const [inputMode, setInputMode] = useState('typed');
  const [playbackRate, setPlaybackRate] = useState(preferences.playbackSpeed || 1.0);
  const [timeLeft, setTimeLeft] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [summary, setSummary] = useState(null);
  const [problem, setProblem] = useState('');
  const [loadError, setLoadError] = useState('');
  const [recording, setRecording] = useState(false);
  const [partialAnswer, setPartialAnswer] = useState('');
  const [grading, setGrading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const capture = useRef('idle');
  const submitting = useRef(false);
  const active = useRef(false);
  const speechTimeout = useRef(null);
  const discardSpeech = useRef(false);
  const questionShownAt = useRef(Date.now());
  const audio = useLessonAudio();

  const questions = sessionState?.questions;
  const question = questions?.[index];
  const questionAudioUrl = summary ? undefined : question?.questionAudioUrl;
  const { play: playAudio, playSequence, stop: stopAudio } = audio;

  useEffect(() => {
    if (!questionAudioUrl || !question?.questionToken) return;
    playAudio(questionAudioUrl);
  }, [question?.questionToken, questionAudioUrl, playAudio]);

  useEffect(() => {
    active.current = true;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' || capture.current !== 'listening') return;
      discardSpeech.current = true;
      speech.abort();
    });
    return () => {
      active.current = false;
      listener.remove();
      clearTimeout(speechTimeout.current);
      if (capture.current === 'listening') speech.abort();
      capture.current = 'idle';
    };
  }, []);

  useEffect(() => {
    let current = true;
    setLoadError('');
    setSessionState(null);
    setSummary(null);
    setIndex(0);
    setScore(0);
    setFeedback(null);
    setAnswer('');
    setSelectedTileIndices([]);

    request('/api/v1/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, boxCode: box?.code || null, level }),
    })
      .then((data) => {
        if (!current) return;
        setSessionState(data);
        if (data.session?.timeLimitSeconds) {
          setTimeLeft(data.session.timeLimitSeconds);
        }
        questionShownAt.current = Date.now();
      })
      .catch((err) => {
        if (current) setLoadError(err.message);
      });

    return () => {
      current = false;
    };
  }, [box?.code, level, mode, attempt]);

  useEffect(() => {
    if (mode !== 'RAPID_FIRE' || timeLeft === null || summary || !sessionState) return;
    if (timeLeft <= 0) {
      request(`/api/v1/sessions/${sessionState.session.id}/complete`, { method: 'POST' })
        .then((res) => {
          setSummary(res.session || { answeredQuestions: index, totalQuestions: questions?.length || 0, correctCount: score });
          onSessionFinished?.();
        })
        .catch(() => {
          setSummary({ answeredQuestions: index, totalQuestions: questions?.length || 0, correctCount: score });
        });
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearTimeout(timer);
  }, [mode, timeLeft, summary, sessionState, index, questions, score]);

  useSpeechRecognitionEvent('result', ({ isFinal, results }) => {
    if (capture.current !== 'listening' || discardSpeech.current) return;
    const transcript = results?.[0]?.transcript?.trim();
    if (isFinal) {
      setPartialAnswer('');
      if (transcript) {
        setAnswer(transcript.slice(0, 200));
        setInputMode('spoken');
      } else {
        setProblem(noSpeechMessage);
      }
    } else if (transcript) {
      setPartialAnswer(transcript.slice(0, 200));
    }
  });

  useSpeechRecognitionEvent('speechstart', () => clearTimeout(speechTimeout.current));
  useSpeechRecognitionEvent('error', ({ error }) => {
    if (capture.current !== 'listening' || error === 'aborted') return;
    setProblem(
      error === 'no-speech' || error === 'speech-timeout'
        ? noSpeechMessage
        : 'Speech recognition could not finish. Try again or type your answer.',
    );
  });
  useSpeechRecognitionEvent('end', () => {
    if (capture.current !== 'listening') return;
    clearTimeout(speechTimeout.current);
    capture.current = 'idle';
    setRecording(false);
    setPartialAnswer('');
  });

  async function toggleMic() {
    if (capture.current === 'permission') return;
    if (capture.current === 'listening') {
      speech.stop();
      return;
    }
    audio.stop();
    setProblem('');
    setPartialAnswer('');
    capture.current = 'permission';
    try {
      if (!speech.isRecognitionAvailable()) throw new Error('Speech recognition is unavailable on this device.');
      const permission = await speech.requestPermissionsAsync();
      if (!active.current) return;
      if (!permission.granted) throw new Error('Microphone access is off. You can type your answer instead.');
      discardSpeech.current = false;
      capture.current = 'listening';
      setRecording(true);
      hapticMicStart(preferences.reducedMotion);
      speech.start({
        lang: preferences.recognitionLocale || 'en-IN',
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
      speechTimeout.current = setTimeout(() => {
        if (capture.current !== 'listening') return;
        discardSpeech.current = true;
        setProblem(noSpeechMessage);
        speech.abort();
      }, 10000);
    } catch (failure) {
      capture.current = 'idle';
      if (!active.current) return;
      setRecording(false);
      setProblem(failure.message);
    }
  }

  function toggleTile(tileIdx) {
    if (feedback || grading) return;
    const next = selectedTileIndices.includes(tileIdx)
      ? selectedTileIndices.filter((i) => i !== tileIdx)
      : [...selectedTileIndices, tileIdx];
    setSelectedTileIndices(next);
    const assembled = next.map((i) => question.tiles[i]).join(' ');
    setAnswer(assembled);
  }

  async function submit() {
    const response = answer.trim();
    if (!question || !response || capture.current !== 'idle' || submitting.current || feedback) return;
    stopAudio();
    submitting.current = true;
    setGrading(true);
    setProblem('');
    try {
      const modality = mode === 'WORD_TILES' ? 'WORD_TILES' : inputMode === 'spoken' ? 'SPOKEN' : 'TYPED';
      const elapsed = Math.max(0, Date.now() - questionShownAt.current);
      const result = await request(`/api/v1/sessions/${sessionState.session.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionToken: question.questionToken,
          answer: response,
          modality,
          responseTimeMs: elapsed,
        }),
      });
      if (!active.current) return;
      setFeedback(result);
      if (result.correct) {
        setScore((s) => s + 1);
        hapticSuccess(preferences.reducedMotion);
      } else {
        hapticNotice(preferences.reducedMotion);
      }
      if (preferences.autoPlayAudio) {
        playSequence([questionAudioUrl, result.audioUrl], { rate: playbackRate });
      }
      if (result.sessionCompleted && result.summary) {
        onSessionFinished?.();
      }
    } catch (err) {
      if (active.current) setProblem(err.message);
    } finally {
      submitting.current = false;
      if (active.current) setGrading(false);
    }
  }

  function advance() {
    audio.stop();
    if (feedback?.sessionCompleted) {
      setSummary(feedback.summary);
      return;
    }
    setAnswer('');
    setSelectedTileIndices([]);
    setInputMode('typed');
    setFeedback(null);
    setProblem('');
    questionShownAt.current = Date.now();
    setIndex((i) => i + 1);
  }

  const isFormal = mode === 'FORMAL_ASSESSMENT';
  const title = `${MODE_TITLES[mode] || mode} · ${box ? box.code.toUpperCase() : 'COMBINED'}`;

  return (
    <Frame dark title={title} onBack={onBack}>
      {loadError ? (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{loadError}</Text>
          <Action label="Try again" variant="light" onPress={() => setAttempt((a) => a + 1)} />
        </>
      ) : !sessionState ? (
        <ActivityIndicator accessibilityLabel="Starting session" color={lime} />
      ) : summary || !question ? (
        <View style={styles.finish}>
          <Text accessibilityRole="header" style={styles.darkHeading}>
            {isFormal ? (summary?.passed ? 'Assessment passed.' : 'Assessment complete.') : 'Session complete.'}
          </Text>
          <Text style={styles.darkDescription}>
            {summary?.correctCount ?? score} of {summary?.answeredQuestions ?? questions.length} answers correct
            {typeof summary?.accuracy === 'number' ? ` (${Math.round(summary.accuracy * 100)}%)` : ''}
          </Text>
          {isFormal && summary?.modality ? (
            <Text style={styles.darkDescription}>Modality: {summary.modality}</Text>
          ) : null}
          {isFormal && summary?.levelProgress ? (
            <Text style={styles.darkDescription}>
              {summary.levelProgress.spokenMastered
                ? 'Spoken mastery achieved for this level.'
                : summary.levelProgress.spokenMasteryPending
                  ? 'Level unlocked via typed mastery. Spoken mastery is still pending.'
                  : summary.levelProgress.typedMastered
                    ? 'Typed mastery achieved.'
                    : 'Pass 2 formal assessments to unlock the next level.'}
            </Text>
          ) : null}
          <Action label="Start another round" icon="rotate-ccw" variant="light" onPress={() => setAttempt((a) => a + 1)} />
          <Action label="Back to levels" variant="plain" onPress={onBack} />
        </View>
      ) : (
        <>
          <View style={styles.progressLabel}>
            <Text style={styles.stageMeta}>
              {isFormal ? `FORMAL ASSESSMENT · L${level}` : `LEVEL ${level}`}
              {sessionState.session.subjectContext ? ` · SUBJECT: ${sessionState.session.subjectContext}` : ''}
              {mode === 'RAPID_FIRE' && timeLeft !== null ? ` · ${timeLeft}s` : ''}
            </Text>
            <Text style={styles.stageMeta}>{index + 1} / {questions.length}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.progress, { width: ((index + (feedback ? 1 : 0)) / questions.length) * 100 + '%' }]} />
          </View>

          {mode === 'WORD_TILES' ? (
            <Text style={styles.speechNotice}>Guided practice only — does not count toward formal mastery.</Text>
          ) : null}

          <View style={styles.promptArea}>
            <Text style={styles.stageMeta}>{mode === 'LISTEN_AND_REPEAT' ? 'LISTEN AND REPEAT' : 'SAY IT IN ENGLISH'}</Text>
            <Text accessibilityRole="header" style={styles.prompt}>{question.prompt}</Text>
            {questionAudioUrl && !feedback ? (
              <Action label="Replay Malayalam question" icon="volume-2" variant="plain"
                disabled={recording || grading} onPress={() => {
                  if (capture.current === 'idle') playAudio(questionAudioUrl);
                }} />
            ) : null}
            {questionAudioUrl && !feedback && audio.audioError ? (
              <Text accessibilityLiveRegion="polite" style={styles.speechNotice}>{audio.audioError}</Text>
            ) : null}
            {mode === 'LISTEN_AND_REPEAT' && question.targetText ? (
              <Text style={styles.darkDescription}>{question.targetText}</Text>
            ) : null}
          </View>

          {mode === 'LISTEN_AND_REPEAT' ? (
            <View style={{ gap: 10 }}>
              <View style={styles.patternTabs}>
                {[0.75, 1.0, 1.25].map((rate) => (
                  <Pressable key={rate} onPress={() => setPlaybackRate(rate)}
                    style={[styles.tab, { borderColor: lime }, playbackRate === rate && { backgroundColor: lime }]}>
                    <Text style={{ color: playbackRate === rate ? ink : lightText, fontWeight: '700' }}>{rate}x</Text>
                  </Pressable>
                ))}
              </View>
              {question.audioUrl ? (
                <Action
                  label={audio.playing || audio.pending ? 'Stop audio' : `Listen (${playbackRate}x)`}
                  icon={audio.playing || audio.pending ? 'square' : 'volume-2'}
                  variant="light"
                  onPress={audio.playing || audio.pending ? audio.stop : () => audio.play(question.audioUrl, { rate: playbackRate })}
                />
              ) : (
                <Text style={styles.speechNotice}>Audio recording unavailable — repeat the phrase above.</Text>
              )}
            </View>
          ) : null}

          {feedback ? (
            <View style={styles.feedback}>
              <Text accessibilityLiveRegion="polite" style={styles.feedbackLabel}>
                {feedback.message || (feedback.correct ? 'Correct' : 'Review this pattern')}
              </Text>
              <Text style={styles.expected}>{feedback.expected}</Text>
              {feedback.explanation?.note ? (
                <Text style={styles.darkDescription}>{feedback.explanation.note}</Text>
              ) : null}
              {!feedback.correct ? <Text style={styles.darkDescription}>Your answer: {answer}</Text> : null}
              {questionAudioUrl || feedback.audioUrl ? (
                <Action
                  label={questionAudioUrl && feedback.audioUrl ? 'Replay both' : questionAudioUrl ? 'Replay Malayalam question' : 'Replay English answer'}
                  icon="volume-2"
                  variant="plain"
                  onPress={() => playSequence([questionAudioUrl, feedback.audioUrl], { rate: playbackRate })}
                />
              ) : null}
              {audio.audioError ? (
                <Text accessibilityLiveRegion="polite" style={styles.speechNotice}>{audio.audioError}</Text>
              ) : null}
              <Action label={feedback.sessionCompleted ? 'See results' : 'Next question'}
                icon="arrow-right" variant="light" onPress={advance} />
            </View>
          ) : mode === 'WORD_TILES' ? (
            <>
              <View style={styles.feedback}>
                <Text style={styles.stageMeta}>ASSEMBLED SENTENCE</Text>
                <Text style={styles.expected}>{answer || 'Tap tiles below…'}</Text>
              </View>
              <View style={styles.patternTabs}>
                {(question.tiles || []).map((tile, tileIdx) => {
                  const picked = selectedTileIndices.includes(tileIdx);
                  return (
                    <Pressable key={`${tile}-${tileIdx}`} onPress={() => toggleTile(tileIdx)}
                      style={[styles.tab, { borderColor: lime }, picked && { backgroundColor: lime }]}>
                      <Text style={{ color: picked ? ink : paper, fontWeight: '700', fontSize: 16 }}>{tile}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {!!problem && <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{problem}</Text>}
              <Action label={grading ? 'Checking…' : 'Check tiles'} variant="light"
                disabled={!answer.trim() || grading} onPress={submit} />
            </>
          ) : (
            <>
              <View style={styles.micArea}>
                <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Stop listening' : 'Tap to speak'}
                  disabled={grading} onPress={toggleMic}
                  style={({ pressed }) => [styles.mic, (pressed || recording || grading) && styles.muted]}>
                  <Feather name={recording ? 'square' : 'mic'} size={34} color={ink} />
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>
                  {recording ? 'Listening… Tap to stop' : 'Tap to speak'}
                </Text>
                {recording ? (
                  <Action label="Cancel listening" variant="plain"
                    onPress={() => { discardSpeech.current = true; speech.abort(); }} />
                ) : (
                  <Text style={styles.speechNotice}>Your Android speech service processes microphone audio.</Text>
                )}
              </View>
              <TextInput value={recording && partialAnswer ? partialAnswer : answer}
                onChangeText={(text) => { setAnswer(text); setInputMode('typed'); }}
                editable={!grading && !recording} maxLength={200}
                accessibilityLabel="Type your English answer" placeholder="Or type your English answer"
                placeholderTextColor="#b8cbbc" style={styles.input} onSubmitEditing={submit} />
              {!!problem && <Text accessibilityLiveRegion="polite" style={styles.darkDescription}>{problem}</Text>}
              <Action label={grading ? 'Checking…' : 'Check answer'} variant="light"
                disabled={!answer.trim() || recording || grading} onPress={submit} />
            </>
          )}
        </>
      )}
    </Frame>
  );
}

function BoxLevels({ box, progressScopes, onBack, onLearn, onStartMode }) {
  const [selectedLevel, setSelectedLevel] = useState(1);

  const scopeFor = (lvl) => progressScopes?.find((s) => s.boxCode === box.code && s.level === lvl);
  const currentScope = scopeFor(selectedLevel);
  const unlocked = selectedLevel === 1 || Boolean(currentScope?.unlocked);

  return (
    <Frame title={`${box.code.toUpperCase()} · Select Level`} onBack={onBack}>
      <View style={styles.titleArea}>
        <Text accessibilityRole="header" style={styles.heading}>{box.code.toUpperCase()} Box.</Text>
        <Text style={styles.description}>{box.description || 'Choose your difficulty level.'}</Text>
      </View>

      {LEVEL_INFO.map((item) => {
        const active = selectedLevel === item.level;
        const sc = scopeFor(item.level);
        const isUnlocked = item.level === 1 || Boolean(sc?.unlocked);
        const statusTag = !isUnlocked
          ? 'LOCKED'
          : sc?.spokenMastered
            ? 'SPOKEN MASTERED'
            : sc?.levelCompleted
              ? 'COMPLETED · SPOKEN PENDING'
              : 'UNLOCKED';
        return (
          <Pressable key={item.level} accessibilityRole="button"
            onPress={() => setSelectedLevel(item.level)}
            style={[styles.levelCard, active && styles.selectedLevelCard, !isUnlocked && { opacity: 0.7 }]}>
            <Text style={[styles.levelCardTitle, active && { color: paper }]}>
              {item.title} · {statusTag}
            </Text>
            <Text style={[styles.levelCardSub, active && { color: lightText }]}>{item.subtitle}</Text>
          </Pressable>
        );
      })}

      {!unlocked ? (
        <Text style={styles.errorText}>
          Pass 2 formal assessments at Level {selectedLevel - 1} to unlock Level {selectedLevel}.
        </Text>
      ) : (
        <>
          <Action label={`Learn ${box.code.toUpperCase()} (Level ${selectedLevel})`} icon="book-open" onPress={() => onLearn(selectedLevel)} />
          <Action label="See and Speak" icon="mic" variant="light" onPress={() => onStartMode(selectedLevel, 'SEE_AND_SPEAK')} />
          <Action label="Listen and Repeat" icon="volume-2" variant="light" onPress={() => onStartMode(selectedLevel, 'LISTEN_AND_REPEAT')} />
          <Action label="Word Tiles (Guided)" icon="grid" variant="light" onPress={() => onStartMode(selectedLevel, 'WORD_TILES')} />
          <Action label="Rapid Fire" icon="zap" variant="light" onPress={() => onStartMode(selectedLevel, 'RAPID_FIRE')} />
          <Action label="Random Practice" icon="shuffle" variant="light" onPress={() => onStartMode(selectedLevel, 'RANDOM_PRACTICE')} />
          <Action label="Formal Assessment" icon="award" onPress={() => onStartMode(selectedLevel, 'FORMAL_ASSESSMENT')} />
        </>
      )}
    </Frame>
  );
}

function CombinedLevels({ combinedScopes, unlocks, isAdmin, onBack, onStartMode }) {
  const [selectedLevel, setSelectedLevel] = useState(4);

  const scopeFor = (lvl) => combinedScopes?.find((s) => s.level === lvl);
  const currentUnlocked = isAdmin || Boolean(unlocks?.[`combined:l${selectedLevel}`]);

  return (
    <Frame title="Combined Boxes · Levels 4–6" onBack={onBack}>
      <View style={styles.titleArea}>
        <Text accessibilityRole="header" style={styles.heading}>Mixed Boxes.</Text>
        <Text style={styles.description}>
          Identify the right Fluency Box without structural hints before answering.
        </Text>
      </View>

      {COMBINED_LEVEL_INFO.map((item) => {
        const active = selectedLevel === item.level;
        const sc = scopeFor(item.level);
        const isUnlocked = isAdmin || Boolean(unlocks?.[`combined:l${item.level}`]);
        const statusTag = !isUnlocked
          ? 'LOCKED'
          : sc?.spokenMastered
            ? 'SPOKEN MASTERED'
            : sc?.levelCompleted
              ? 'COMPLETED · SPOKEN PENDING'
              : 'UNLOCKED';
        return (
          <Pressable key={item.level} accessibilityRole="button"
            onPress={() => setSelectedLevel(item.level)}
            style={[styles.levelCard, active && styles.selectedLevelCard, !isUnlocked && { opacity: 0.7 }]}>
            <Text style={[styles.levelCardTitle, active && { color: paper }]}>
              {item.title} · {statusTag}
            </Text>
            <Text style={[styles.levelCardSub, active && { color: lightText }]}>{item.subtitle}</Text>
          </Pressable>
        );
      })}

      {!currentUnlocked ? (
        <Text style={styles.errorText}>
          {selectedLevel === 4
            ? 'Complete Levels 1–3 of WILL, SHOULD, NEED, and CAN to unlock Level 4.'
            : `Pass 2 formal assessments at Level ${selectedLevel - 1} to unlock Level ${selectedLevel}.`}
        </Text>
      ) : (
        <>
          <Action label={`Mixed Box Challenge (Level ${selectedLevel})`} icon="layers" variant="light" onPress={() => onStartMode(selectedLevel, 'MIXED_BOX_CHALLENGE')} />
          <Action label={`Formal Assessment (Level ${selectedLevel})`} icon="award" onPress={() => onStartMode(selectedLevel, 'FORMAL_ASSESSMENT')} />
        </>
      )}
    </Frame>
  );
}

const STUDIO_TABS = [
  { key: 'home', label: 'Studio', icon: 'home' },
  { key: 'boxes', label: 'Boxes', icon: 'layers' },
  { key: 'revision', label: 'Revision', icon: 'refresh-cw' },
  { key: 'progress', label: 'Progress', icon: 'bar-chart-2' },
  { key: 'profile', label: 'Profile', icon: 'user' },
];

function Studio({ user, initialPreferences, onSignOut }) {
  const [tab, setTab] = useState('home');
  const [subScreen, setSubScreen] = useState(null);
  const [preferences, setPreferences] = useState(() => mergePreferences(initialPreferences));
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [boxes, setBoxes] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [selectedBox, setSelectedBox] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [selectedMode, setSelectedMode] = useState('SEE_AND_SPEAK');
  const [attempt, setAttempt] = useState(0);

  const effectivePrefs = {
    ...preferences,
    reducedMotion: preferences.reducedMotion || systemReducedMotion,
  };
  const theme = getTheme(effectivePrefs.theme, { largeText: effectivePrefs.largeText });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setSystemReducedMotion(Boolean(enabled)))
      .catch(() => {});
  }, []);

  async function loadStudioData() {
    setLoadError('');
    try {
      const [boxData, progData] = await Promise.all([
        request('/api/v1/boxes'),
        request('/api/v1/progress').catch(() => null),
      ]);
      setBoxes(boxData.boxes || []);
      if (progData) setProgress(progData);
    } catch (err) {
      setLoadError(err.message);
    }
  }

  useEffect(() => {
    loadStudioData();
  }, [attempt]);

  async function updatePreferences(patch) {
    const next = mergePreferences({ ...preferences, ...patch });
    setPreferences(next);
    setSavingPrefs(true);
    try {
      const res = await request('/api/v1/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res?.preferences) {
        setPreferences(mergePreferences(res.preferences));
      }
    } catch {
      // Keep local preference state if offline.
    } finally {
      setSavingPrefs(false);
    }
  }

  useEffect(() => {
    if (!subScreen && tab === 'home') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (subScreen === 'session' || subScreen === 'lesson') {
        setSubScreen(selectedBox ? 'levels' : 'combined');
        return true;
      }
      if (subScreen === 'levels' || subScreen === 'combined') {
        setSubScreen(null);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => listener.remove();
  }, [subScreen, tab, selectedBox]);

  function openBox(box) {
    hapticOpenBox(effectivePrefs.reducedMotion);
    setSelectedBox(box);
    setSubScreen('levels');
  }

  function openCombined() {
    hapticOpenBox(effectivePrefs.reducedMotion);
    setSelectedBox(null);
    setSubScreen('combined');
  }

  if (!effectivePrefs.onboardingCompleted) {
    return (
      <OnboardingScreen
        theme={theme}
        onComplete={() => updatePreferences({ onboardingCompleted: true })}
      />
    );
  }

  if (subScreen === 'combined') {
    return (
      <CombinedLevels
        combinedScopes={progress?.combinedScopes}
        unlocks={progress?.unlocks}
        isAdmin={user?.role === 'ADMIN'}
        onBack={() => setSubScreen(null)}
        onStartMode={(lvl, mode) => {
          setSelectedBox(null);
          setSelectedLevel(lvl);
          setSelectedMode(mode);
          setSubScreen('session');
        }}
      />
    );
  }
  if (subScreen === 'levels' && selectedBox) {
    return (
      <BoxLevels
        box={selectedBox}
        progressScopes={progress?.scopes}
        onBack={() => setSubScreen(null)}
        onLearn={(lvl) => { setSelectedLevel(lvl); setSubScreen('lesson'); }}
        onStartMode={(lvl, mode) => { setSelectedLevel(lvl); setSelectedMode(mode); setSubScreen('session'); }}
      />
    );
  }
  if (subScreen === 'lesson' && selectedBox) {
    return (
      <Lesson
        box={selectedBox}
        level={selectedLevel}
        playbackSpeed={effectivePrefs.playbackSpeed}
        onBack={() => setSubScreen('levels')}
        onPractice={() => { setSelectedMode('SEE_AND_SPEAK'); setSubScreen('session'); }}
      />
    );
  }
  if (subScreen === 'session') {
    return (
      <SessionRunner
        box={selectedBox}
        level={selectedLevel}
        mode={selectedMode}
        preferences={effectivePrefs}
        onBack={() => setSubScreen(selectedBox ? 'levels' : 'combined')}
        onSessionFinished={loadStudioData}
      />
    );
  }

  const bottomNav = (
    <View style={[styles.tabBar, { backgroundColor: theme.colors.tabBarBg, borderColor: theme.colors.border }]}>
      {STUDIO_TABS.map(({ key, label, icon }) => {
        const active = tab === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={() => setTab(key)}
            style={styles.tabBarItem}
          >
            <Feather
              name={icon}
              size={20}
              color={active ? theme.colors.primary : theme.colors.muted}
            />
            <Text
              style={[
                styles.tabBarLabel,
                { color: active ? theme.colors.primary : theme.colors.muted },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'home' ? (
          <StudioHomeScreen
            user={user}
            boxes={boxes}
            progress={progress}
            loadError={loadError}
            theme={theme}
            onRetry={() => setAttempt((a) => a + 1)}
            onOpenBox={openBox}
            onOpenCombined={openCombined}
            onOpenRevision={() => setTab('revision')}
            onContinueAction={(action) => {
              if (action.kind === 'combined') {
                setSelectedBox(null);
                setSelectedLevel(action.level);
                setSelectedMode('MIXED_BOX_CHALLENGE');
                setSubScreen('session');
              } else {
                const boxObj = (boxes || []).find((b) => b.code === action.boxCode) || boxes?.[0];
                if (boxObj) {
                  setSelectedBox(boxObj);
                  setSelectedLevel(action.level);
                  setSubScreen(action.level === 1 ? 'lesson' : 'levels');
                }
              }
            }}
          />
        ) : tab === 'boxes' ? (
          <CollectionRoadmapScreen
            boxes={boxes}
            progress={progress}
            isAdmin={user?.role === 'ADMIN'}
            theme={theme}
            onOpenBox={openBox}
            onOpenCombined={openCombined}
          />
        ) : tab === 'revision' ? (
          <RevisionStudioScreen
            boxes={boxes}
            progress={progress}
            isAdmin={user?.role === 'ADMIN'}
            theme={theme}
            onStartBoxPractice={(boxObj, lvl, mode) => {
              setSelectedBox(boxObj);
              setSelectedLevel(lvl);
              setSelectedMode(mode);
              setSubScreen('session');
            }}
            onStartCombinedPractice={(lvl, mode) => {
              setSelectedBox(null);
              setSelectedLevel(lvl);
              setSelectedMode(mode);
              setSubScreen('session');
            }}
          />
        ) : tab === 'progress' ? (
          <ProgressAnalyticsScreen progress={progress} theme={theme} />
        ) : (
          <ProfileSettingsScreen
            user={user}
            preferences={effectivePrefs}
            saving={savingPrefs}
            theme={theme}
            onUpdatePreferences={updatePreferences}
            onReplayOnboarding={() => updatePreferences({ onboardingCompleted: false })}
            onSignOut={onSignOut}
          />
        )}
      </View>
      {bottomNav}
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(lessonFonts);
  const [authState, setAuthState] = useState({
    loading: true,
    user: null,
    enrolled: false,
    preferences: DEFAULT_PREFERENCES,
  });

  async function refreshSession() {
    setAuthState((prev) => ({ ...prev, loading: true }));
    try {
      const profile = await request('/api/v1/profile');
      setAuthState({
        loading: false,
        user: profile.user,
        enrolled: Boolean(profile.hasActiveEnrollment),
        preferences: mergePreferences(profile.preferences),
      });
    } catch {
      setAuthState({
        loading: false,
        user: null,
        enrolled: false,
        preferences: DEFAULT_PREFERENCES,
      });
    }
  }

  useEffect(() => {
    refreshSession();
  }, []);

  async function handleSignOut() {
    await authClient.signOut().catch(() => {});
    setAuthState({
      loading: false,
      user: null,
      enrolled: false,
      preferences: DEFAULT_PREFERENCES,
    });
  }

  if ((!fontsLoaded && !fontError) || authState.loading) {
    return <View style={styles.fontLoading}><ActivityIndicator accessibilityLabel="Loading studio" color={ink} /></View>;
  }

  return (
    <SafeAreaProvider>
      {!authState.user ? (
        <AuthScreen onSignedIn={refreshSession} />
      ) : !authState.enrolled ? (
        <PendingEnrollmentScreen user={authState.user} onRefresh={refreshSession} onSignOut={handleSignOut} />
      ) : (
        <Studio user={authState.user} initialPreferences={authState.preferences} onSignOut={handleSignOut} />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fontLoading: { flex: 1, justifyContent: 'center', backgroundColor: paper },
  safe: { flex: 1 },
  page: { padding: 24, gap: 20, flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, gap: 12 },
  back: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { flexShrink: 1, fontSize: 12, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase' },
  titleArea: { paddingTop: 12, gap: 8 },
  heading: { fontFamily: 'PlusJakartaSans', color: ink, fontSize: 50, letterSpacing: -2.3 },
  description: { fontFamily: 'PlusJakartaSans', color: '#496352', fontSize: 17, lineHeight: 26 },
  darkDescription: { fontFamily: 'PlusJakartaSans', color: lightText, fontSize: 16, lineHeight: 25 },
  darkHeading: { fontFamily: 'PlusJakartaSans', color: paper, fontSize: 46, letterSpacing: -1.5 },
  box: {
    minHeight: 240, padding: 24, paddingLeft: 35, borderRadius: 20, overflow: 'hidden',
    backgroundColor: '#2447b8', borderBottomColor: '#172b72', borderBottomWidth: 9, elevation: 7,
  },
  pressedBox: { opacity: 0.86, transform: [{ translateY: 2 }] },
  boxEdge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 13, backgroundColor: '#1c3790' },
  boxTop: { justifyContent: 'space-between', flexDirection: 'row', alignItems: 'center' },
  boxLabel: { color: '#e1e7ff', letterSpacing: 1.7, fontSize: 12, fontWeight: '700' },
  boxTitle: { color: '#fff', fontFamily: 'PlusJakartaSans', fontSize: 61, marginTop: 16 },
  boxSubtitle: { color: '#fff', fontSize: 18 },
  boxRule: { borderBottomWidth: 1, borderBottomColor: '#80a0ff', marginVertical: 20 },
  action: {
    borderRadius: 12, minHeight: 50, paddingVertical: 13, paddingHorizontal: 14, gap: 9,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  actionLabel: { fontSize: 16, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  plainAction: { borderWidth: 1, borderColor: '#6b8b79' },
  muted: { opacity: 0.68 },
  patternTabs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  tab: { minHeight: 48, justifyContent: 'center', borderRadius: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: '#859b89' },
  selectedTab: { backgroundColor: ink, borderColor: ink },
  tabText: { color: ink, fontWeight: '600' },
  selectedTabText: { color: paper, fontWeight: '700' },
  example: { backgroundColor: '#2447b8', borderRadius: 20, padding: 22, gap: 15 },
  examplePrompt: { color: '#e1e7ff', fontSize: 24, lineHeight: 40, fontFamily: 'NotoSansMalayalam' },
  exampleAnswer: { color: '#fff', fontSize: 37, fontFamily: 'PlusJakartaSans' },
  exampleNotice: { color: '#e1e7ff', fontSize: 15 },
  progressLabel: { justifyContent: 'space-between', flexDirection: 'row', gap: 10 },
  stageMeta: { color: lightText, letterSpacing: 1.6, fontSize: 12, fontWeight: '700' },
  track: { borderRadius: 8, backgroundColor: '#4f7161', height: 6, overflow: 'hidden' },
  progress: { borderRadius: 8, backgroundColor: lime, height: '100%' },
  promptArea: { alignItems: 'center', gap: 16, paddingTop: 25, paddingBottom: 10 },
  prompt: { color: paper, fontSize: 35, lineHeight: 58, fontFamily: 'NotoSansMalayalam', textAlign: 'center' },
  micArea: { alignItems: 'center', gap: 9 },
  speechNotice: { color: lightText, fontSize: 12, textAlign: 'center' },
  mic: {
    backgroundColor: lime, width: 88, height: 88, borderRadius: 44, borderColor: '#adc481',
    borderWidth: 4, alignItems: 'center', justifyContent: 'center', elevation: 3,
  },
  input: {
    borderWidth: 1, borderColor: '#74917c', borderRadius: 12, paddingHorizontal: 14,
    color: paper, backgroundColor: '#224638', minHeight: 54, fontSize: 16,
  },
  lightInput: {
    borderWidth: 1, borderColor: '#9fb0a4', borderRadius: 12, paddingHorizontal: 14,
    color: ink, backgroundColor: '#ffffff', minHeight: 52, fontSize: 16,
  },
  errorText: { color: '#991b1b', fontSize: 14, fontWeight: '600' },
  levelCard: {
    borderWidth: 1, borderColor: '#9fb0a4', borderRadius: 14, padding: 16,
    backgroundColor: '#ffffff', gap: 4,
  },
  selectedLevelCard: { backgroundColor: ink, borderColor: ink },
  levelCardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '700', color: ink },
  levelCardSub: { fontSize: 14, color: '#496352' },
  feedback: { padding: 17, borderRadius: 14, backgroundColor: '#224638', gap: 12 },
  feedbackLabel: { color: lime, fontSize: 16, fontWeight: '700' },
  expected: { color: paper, fontSize: 30, fontFamily: 'PlusJakartaSans' },
  finish: { gap: 20, marginTop: 24 },
  compareRow: {
    borderWidth: 1,
    borderColor: '#c8cbbd',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  compareLabel: { fontSize: 12, fontWeight: '700', color: '#496352', textTransform: 'uppercase' },
  comparePrompt: { fontSize: 22, lineHeight: 36, fontFamily: 'NotoSansMalayalam', color: ink },
  compareAnswer: { fontSize: 18, fontWeight: '700', fontFamily: 'PlusJakartaSans', color: '#2447b8' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    justifyContent: 'space-around',
  },
  tabBarItem: {
    minHeight: 48,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabBarLabel: { fontSize: 11, fontWeight: '700' },
});
