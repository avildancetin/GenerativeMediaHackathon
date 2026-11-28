import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { captureIssuePhoto } from '@/lib/capture';
import { preparePhoto } from '@/lib/photo';
import { exitReportFlow, reportSession } from '@/lib/report-session';

/**
 * Kamera: our own capture screen, so there is no system "Retake / Use Photo" step. One shutter;
 * the photo goes straight to the form, where it can be retaken. Camera only, never the gallery.
 */
export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);

  const { retake } = useLocalSearchParams<{ retake?: string }>();

  // First shot opens the form; a retake returns to the form already open underneath.
  const toForm = (uri: string) => {
    reportSession.setPending(uri);
    if (retake === '1') router.back();
    else router.replace('/report');
  };

  const shoot = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      const pic = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: true });
      let uri = pic.uri;
      try {
        uri = await preparePhoto({ uri: pic.uri, width: pic.width, height: pic.height });
      } catch {
        /* keep the original */
      }
      toForm(uri);
    } finally {
      setBusy(false);
    }
  };

  // Browser preview has no device camera: fall back to the browser's own capture input.
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <AppText color={Colors.onInk}>{tr.camera.webFallback}</AppText>
        <PillButton
          label={tr.camera.openWeb}
          icon="camera"
          variant="action"
          onPress={async () => {
            const shot = await captureIssuePhoto();
            if (shot && !('denied' in shot)) toForm(shot.uri);
          }}
          style={styles.webButton}
        />
        <CloseButton top={insets.top} />
      </View>
    );
  }

  if (!permission) return <View style={styles.root} />;

  if (!permission.granted) {
    return (
      <View style={[styles.root, styles.center, { paddingHorizontal: Gutter }]}>
        <AppText variant="title" color={Colors.onInk} style={styles.centerText}>
          {tr.camera.permissionTitle}
        </AppText>
        <AppText variant="body" color="rgba(255,255,255,0.72)" style={styles.centerText}>
          {tr.camera.permissionBody}
        </AppText>
        <PillButton
          label={permission.canAskAgain ? tr.camera.allow : tr.camera.openSettings}
          variant="action"
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          style={styles.webButton}
        />
        <CloseButton top={insets.top} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} animateShutter />

      <View style={[styles.topBar, { top: insets.top + Space[1] }]}>
        <CloseButton inline />
        <Pressable onPress={() => setTorch((t) => !t)} accessibilityRole="switch" accessibilityState={{ checked: torch }} accessibilityLabel={tr.camera.torch}>
          <Glass interactive style={styles.round}>
            <Icon name={torch ? 'flashOn' : 'flashOff'} size={18} />
          </Glass>
        </Pressable>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Space[3] }]}>
        <Glass style={styles.hint}>
          <AppText variant="sub">{tr.camera.hint}</AppText>
        </Glass>
        <Pressable
          onPress={shoot}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={tr.camera.shoot}
          style={({ pressed }) => [styles.shutter, (pressed || busy) && styles.shutterPressed]}>
          <View style={styles.shutterCore} />
        </Pressable>
      </View>
    </View>
  );
}

function CloseButton({ top = 0, inline = false }: { top?: number; inline?: boolean }) {
  return (
    <Pressable
      onPress={exitReportFlow}
      accessibilityRole="button"
      accessibilityLabel={tr.report.close}
      style={inline ? undefined : [styles.closeAbs, { top: top + Space[1] }]}>
      <Glass interactive style={styles.round}>
        <Icon name="close" size={18} />
      </Glass>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: Space[2] },
  centerText: { textAlign: 'center' },
  webButton: { marginTop: Space[2] },
  topBar: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', justifyContent: 'space-between' },
  closeAbs: { position: 'absolute', left: Gutter },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: Space[3] },
  hint: { paddingHorizontal: Space[2], paddingVertical: Space[1], borderRadius: Radius.pill, overflow: 'hidden' },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterCore: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff' },
});
