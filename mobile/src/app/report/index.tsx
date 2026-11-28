import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { LocationPreview } from '@/components/map/location-preview';
import { PillButton } from '@/components/pill-button';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { usePlaceName } from '@/hooks/use-place-name';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { exitReportFlow, reportSession } from '@/lib/report-session';

/** Yeni bildirim: the photo just taken (our camera screen), location, optional note, send. */
export default function ReportFormScreen() {
  const insets = useSafeAreaInsets();
  const { location, denied, refresh } = useUserLocation();
  const place = usePlaceName(location);
  // The camera screen hands its photo over through reportSession (first shot and every retake).
  const [initial] = useState(() => reportSession.takePending());
  const [photo, setPhoto] = useState<string | null>(initial?.photoUri ?? null);
  const [note, setNote] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const p = reportSession.takePending();
      if (p?.photoUri) setPhoto(p.photoUri);
    }, []),
  );

  // While typing the note, the send button steps aside instead of riding up on the keyboard.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboardOpen(true));
    const showA = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardOpen(false));
    const hideA = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => [show, showA, hide, hideA].forEach((l) => l.remove());
  }, []);

  const retake = () => router.push({ pathname: '/report/camera', params: { retake: '1' } });

  const canSend = !!photo && !!location;

  const send = () => {
    if (!photo || !location) return;
    reportSession.setDraft({ photoUri: photo, location, note: note.trim() || undefined });
    router.push('/report/analyzing');
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + Space[1] }]}>
        <Pressable onPress={exitReportFlow} hitSlop={12} accessibilityRole="button" accessibilityLabel={tr.report.close} style={styles.close}>
          <Icon name="close" size={18} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        <AppText variant="display">{tr.report.title}</AppText>

        <View style={styles.step}>
          <StepLabel title={tr.report.photoStep} />
          {photo ? (
            <View>
              <Image source={photo} style={styles.photo} contentFit="cover" transition={150} />
              <PillButton label={tr.report.change} size="small" variant="quiet" onPress={retake} style={styles.change} />
            </View>
          ) : (
            <View style={styles.frame}>
              <AppText variant="sub" muted style={styles.frameHint}>
                {tr.report.photoHint}
              </AppText>
              <PillButton label={tr.report.takePhoto} icon="camera" variant="ink" onPress={retake} />
            </View>
          )}
        </View>

        <View style={styles.step}>
          <StepLabel title={tr.report.locationStep} />
          <View style={styles.location}>
            <View style={styles.mapBox}>{location ? <LocationPreview point={location} /> : null}</View>
            <View style={styles.locationText}>
              {location ? (
                <AppText variant="bodyMedium" numberOfLines={1}>
                  {[place?.primary, place?.secondary].filter(Boolean).join(', ') || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`}
                </AppText>
              ) : denied ? (
                <>
                  <AppText variant="sub" muted>
                    {tr.report.locationDenied}
                  </AppText>
                  <PillButton label={tr.report.allowLocation} size="small" variant="quiet" onPress={refresh} style={styles.allow} />
                </>
              ) : (
                <AppText variant="sub" muted>
                  {tr.report.locating}
                </AppText>
              )}
            </View>
          </View>
        </View>

        <View style={styles.step}>
          <StepLabel title={tr.report.noteStep} hint={tr.report.optional} />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={tr.report.notePlaceholder}
            placeholderTextColor={Colors.faint}
            multiline
            maxLength={280}
            style={styles.note}
            selectionColor={Colors.ink}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
          />
        </View>
      </ScrollView>

      {keyboardOpen ? null : (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Space[2] }]}>
          <PillButton label={tr.report.send} variant="action" disabled={!canSend} onPress={send} />
        </View>
      )}
    </View>
  );
}

function StepLabel({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.stepLabel}>
      <AppText variant="headline">{title}</AppText>
      {hint ? (
        <AppText variant="sub" muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  topBar: { paddingHorizontal: Gutter, flexDirection: 'row' },
  close: { width: 44, height: 44, borderRadius: Radius.pill, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[4] },
  step: { gap: Space[1.5] },
  stepLabel: { flexDirection: 'row', alignItems: 'baseline', gap: Space[1] },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, backgroundColor: Colors.sunken },
  change: { position: 'absolute', right: Space[1.5], bottom: Space[1.5] },
  frame: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space[2],
    padding: Space[3],
  },
  frameHint: { textAlign: 'center', maxWidth: 260 },
  location: { flexDirection: 'row', alignItems: 'center', gap: Space[2] },
  mapBox: { width: 88, height: 88, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: Colors.sunken },
  locationText: { flex: 1, gap: Space[1] },
  allow: { alignSelf: 'flex-start' },
  note: {
    minHeight: 96,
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
  footer: { paddingHorizontal: Gutter, paddingTop: Space[1.5], backgroundColor: Colors.ground },
});
