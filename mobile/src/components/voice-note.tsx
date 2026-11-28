import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { api } from '@/api';
import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';

/** A short note is enough; the backend accepts up to 2 minutes. */
const MAX_MS = 60_000;

/** Speech only: mono, modest bit rate (smaller upload, same accuracy). */
const PRESET = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000 };

type Phase = 'idle' | 'recording' | 'working';
type Problem = 'denied' | 'failed' | 'empty' | null;

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * "Sesle anlat": records a short voice note, the backend turns it into Turkish text (fal, ElevenLabs
 * Scribe) and the text is added to the note field, where the citizen can still edit it. The audio
 * itself is never stored.
 */
export function VoiceNote({ onText }: { onText(text: string): void }) {
  const recorder = useAudioRecorder(PRESET);
  const state = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>('idle');
  const [problem, setProblem] = useState<Problem>(null);
  const stopping = useRef(false);

  const start = async () => {
    setProblem(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) return setProblem('denied');
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      stopping.current = false;
      setPhase('recording');
    } catch {
      setProblem('failed');
      setPhase('idle');
    }
  };

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    setPhase('working');
    try {
      await recorder.stop();
      // Back to playback mode, or iOS keeps routing sound to the earpiece.
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      const uri = recorder.uri;
      if (!uri) throw new Error('no recording');
      const { text } = await api.transcribe(uri);
      if (text.trim()) onText(text.trim());
      else setProblem('empty');
    } catch {
      setProblem('failed');
    } finally {
      setPhase('idle');
    }
  };

  // Auto-stop at the limit.
  useEffect(() => {
    if (phase === 'recording' && state.durationMillis >= MAX_MS) void stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, state.durationMillis]);

  // Leaving the screen mid-recording: stop quietly, send nothing.
  useEffect(
    () => () => {
      if (recorder.isRecording) void recorder.stop().catch(() => undefined);
    },
    [recorder],
  );

  const recording = phase === 'recording';
  const working = phase === 'working';

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Pressable
          onPress={recording ? stop : start}
          disabled={working}
          accessibilityRole="button"
          accessibilityLabel={recording ? tr.voice.stop : tr.voice.start}
          style={({ pressed }) => [styles.button, recording && styles.buttonRecording, pressed && styles.pressed]}>
          {working ? (
            <ActivityIndicator size="small" color={Colors.ink} />
          ) : recording ? (
            <View style={styles.stopMark} />
          ) : (
            <Icon name="mic" size={18} />
          )}
          <AppText variant="label" color={recording ? Colors.onInk : Colors.ink}>
            {recording ? tr.voice.stop : working ? tr.voice.working : tr.voice.start}
          </AppText>
        </Pressable>
        {recording ? (
          <View style={styles.live} accessibilityLiveRegion="polite">
            <View style={styles.dot} />
            <AppText variant="sub" muted>
              {tr.voice.recording(clock(state.durationMillis))}
            </AppText>
          </View>
        ) : null}
      </View>

      {problem ? (
        <View style={styles.problem} accessibilityRole="alert">
          <AppText variant="sub" color={Colors.red}>
            {tr.voice[problem]}
          </AppText>
          {problem === 'denied' ? (
            <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={8}>
              <AppText variant="label">{tr.voice.openSettings}</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : !recording && !working ? (
        <AppText variant="sub" muted>
          {tr.voice.hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Space[1] },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[2] },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1],
    minHeight: 48,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.hairline,
  },
  buttonRecording: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  pressed: { opacity: 0.85 },
  stopMark: { width: 12, height: 12, borderRadius: 2, backgroundColor: Colors.onInk },
  live: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.red },
  problem: { gap: Space[0.5] },
});
