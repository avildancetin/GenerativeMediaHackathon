import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FlowHeader } from '@/components/flow-steps';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { LocationPreview } from '@/components/map/location-preview';
import { PillButton } from '@/components/pill-button';
import { VoiceNote } from '@/components/voice-note';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { reportSession } from '@/lib/report-session';

const NOTE_MAX = 280;

/**
 * Adım 3, Not: an optional note, what is about to be sent (photo and place), and the send action.
 * The button rides on the keyboard so the note can be sent straight away.
 */
export default function DetailsStep() {
  const insets = useSafeAreaInsets();
  const photo = reportSession.photo();
  const point = reportSession.point();
  const [note, setNote] = useState('');

  const send = () => {
    if (!photo || !point) return;
    reportSession.setDraft({ photoUri: photo, location: point, note: note.trim() || undefined });
    router.push('/report/analyzing');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + Space[1], paddingBottom: Space[1] }}>
        <FlowHeader
          step={3}
          left={
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={6}>
              <Glass interactive style={styles.back}>
                <View style={styles.flip}>
                  <Icon name="chevron" size={14} />
                </View>
                <AppText variant="label">{tr.common.back}</AppText>
              </Glass>
            </Pressable>
          }
        />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.intro}>
          <AppText variant="title">{tr.details.title}</AppText>
          <AppText variant="sub" muted>
            {tr.details.body}
          </AppText>
        </View>

        {/* The note box: typed text, and "Sesle anlat" in its bottom-right corner. Spoken text is
            added to whatever is already typed and can still be edited. */}
        <View style={styles.noteBox}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={tr.report.notePlaceholder}
            placeholderTextColor={Colors.faint}
            multiline
            maxLength={NOTE_MAX}
            style={styles.note}
            selectionColor={Colors.action}
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
          />
          <VoiceNote onText={(text) => setNote((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text).slice(0, NOTE_MAX))} />
        </View>

        <View style={styles.summary}>
          <View style={styles.tiles}>
            <View style={styles.tile}>{photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
            <View style={styles.tile}>{point ? <LocationPreview point={point} /> : null}</View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Space[2]) }]}>
        <PillButton label={tr.details.send} variant="action" disabled={!photo || !point} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  back: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  flip: { transform: [{ rotate: '180deg' }] },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[4], gap: Space[3] },
  intro: { gap: Space[1] },
  noteBox: {
    borderRadius: Radius.tile,
    backgroundColor: Colors.surface,
    paddingHorizontal: Space[2],
    paddingTop: Space[2],
    paddingBottom: Space[1.5],
    gap: Space[1],
  },
  note: {
    minHeight: 96,
    padding: 0,
    fontFamily: Fonts.regular,
    fontSize: 17,
    lineHeight: 23,
    color: Colors.ink,
    textAlignVertical: 'top',
  },
  summary: { gap: Space[1] },
  tiles: { flexDirection: 'row', gap: Space[1] },
  tile: { flex: 1, aspectRatio: 1, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: Colors.sunken },
  footer: { paddingHorizontal: Gutter, paddingTop: Space[1.5], backgroundColor: Colors.ground },
});
