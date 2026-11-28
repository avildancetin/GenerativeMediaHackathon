import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FlowSteps } from '@/components/flow-steps';
import { Icon } from '@/components/icon';
import { LocationPreview } from '@/components/map/location-preview';
import { PillButton } from '@/components/pill-button';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { reportSession } from '@/lib/report-session';

/**
 * Adım 3, Not: an optional note, what is about to be sent (photo and place), and the send action.
 * The button rides on the keyboard so the note can be sent straight away.
 */
export default function DetailsStep() {
  const insets = useSafeAreaInsets();
  const photo = reportSession.photo();
  const point = reportSession.point();
  const address = reportSession.address();
  const [note, setNote] = useState('');

  const send = () => {
    if (!photo || !point) return;
    reportSession.setDraft({ photoUri: photo, location: point, note: note.trim() || undefined });
    router.push('/report/analyzing');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.topBar, { paddingTop: insets.top + Space[1] }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={6} style={styles.back}>
          <View style={styles.flip}>
            <Icon name="chevron" size={14} />
          </View>
          <AppText variant="label">{tr.common.back}</AppText>
        </Pressable>
        <FlowSteps step={3} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.intro}>
          <AppText variant="title">{tr.details.title}</AppText>
          <AppText variant="sub" muted>
            {tr.details.body}
          </AppText>
        </View>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={tr.report.notePlaceholder}
          placeholderTextColor={Colors.faint}
          multiline
          maxLength={280}
          style={styles.note}
          selectionColor={Colors.action}
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
        />

        <View style={styles.summary}>
          <View style={styles.tiles}>
            <View style={styles.tile}>{photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
            <View style={styles.tile}>{point ? <LocationPreview point={point} /> : null}</View>
          </View>
          {address ? (
            <View style={styles.addressRow}>
              <Icon name="location" size={14} color={Colors.muted} />
              <AppText variant="sub" muted numberOfLines={1} style={styles.addressText}>
                {address}
              </AppText>
            </View>
          ) : null}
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
  topBar: { paddingHorizontal: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: Space[1] },
  back: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, backgroundColor: Colors.surface },
  flip: { transform: [{ rotate: '180deg' }] },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[4], gap: Space[3] },
  intro: { gap: Space[1] },
  note: {
    minHeight: 132,
    borderRadius: Radius.tile,
    backgroundColor: Colors.surface,
    padding: Space[2],
    paddingTop: Space[2],
    fontFamily: Fonts.regular,
    fontSize: 17,
    lineHeight: 23,
    color: Colors.ink,
    textAlignVertical: 'top',
  },
  summary: { gap: Space[1] },
  tiles: { flexDirection: 'row', gap: Space[1] },
  tile: { flex: 1, aspectRatio: 1, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: Colors.sunken },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: Space[0.5] },
  addressText: { flex: 1 },
  footer: { paddingHorizontal: Gutter, paddingTop: Space[1.5], backgroundColor: Colors.ground },
});
