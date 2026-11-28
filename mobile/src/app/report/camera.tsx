import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FlowHeader } from '@/components/flow-steps';
import { Glass } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { captureIssuePhoto } from '@/lib/capture';
import { preparePhoto } from '@/lib/photo';
import { exitReportFlow, reportSession } from '@/lib/report-session';

/**
 * Adım 1, Fotoğraf: our own camera. Shoot, then look at the still in place and either use it or
 * retake (the camera stays live underneath, so retaking is instant). Camera only, never the gallery.
 */
export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [focused, setFocused] = useState(true);

  // The camera pauses while the next steps are on top of it.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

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
      setTorch(false);
      setShot(uri);
    } catch {
      /* camera busy or unmounted: the citizen can simply press again */
    } finally {
      setBusy(false);
    }
  };

  const usePhoto = () => {
    if (!shot) return;
    reportSession.setPhoto(shot);
    router.push('/report/location');
  };

  if (Platform.OS !== 'web' && !permission) return <View style={styles.root} />;

  if (Platform.OS !== 'web' && permission && !permission.granted) {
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
          style={styles.permissionButton}
        />
        <TopBar top={insets.top} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {Platform.OS === 'web' ? (
        <View style={[StyleSheet.absoluteFill, styles.webStage]} />
      ) : (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch && !shot}
          zoom={zoomed ? ZOOM_IN : 0}
          active={focused && !shot}
          animateShutter
        />
      )}

      {shot ? <Image source={shot} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} /> : null}

      <TopBar top={insets.top} />

      {/* No tray: the controls float on the image, over a soft shade that keeps them readable. */}
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} style={styles.shade} pointerEvents="none" />

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Space[3] }]}>
        {shot ? (
          <View style={styles.confirm}>
            <AppText variant="headline" color={Colors.onInk} style={styles.centerText}>
              {tr.camera.confirmQuestion}
            </AppText>
            <View style={styles.confirmRow}>
              <PillButton label={tr.camera.retake} icon="retry" variant="quiet" onPress={() => setShot(null)} style={styles.half} />
              <PillButton label={tr.camera.usePhoto} icon="check" variant="action" onPress={usePhoto} style={styles.half} />
            </View>
          </View>
        ) : (
          <View style={styles.shootRow}>
            <View style={styles.slot}>
              {Platform.OS === 'web' ? null : (
                <RoundToggle icon="zoom" label={tr.camera.zoom} on={zoomed} onPress={() => setZoomed((z) => !z)} />
              )}
            </View>
            <Pressable
              onPress={
                Platform.OS === 'web'
                  ? async () => {
                      const res = await captureIssuePhoto();
                      if (res && !('denied' in res)) setShot(res.uri);
                    }
                  : shoot
              }
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={tr.camera.shoot}
              style={({ pressed }) => [styles.shutter, (pressed || busy) && styles.shutterPressed]}>
              <View style={styles.shutterCore} />
            </Pressable>
            <View style={styles.slot}>
              {Platform.OS === 'web' ? null : (
                <RoundToggle icon={torch ? 'flashOn' : 'flashOff'} label={tr.camera.torch} on={torch} onPress={() => setTorch((t) => !t)} />
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

/** "Vazgeç" as words (not a bare ×) and the step label, on surfaces that never change colour. */
function TopBar({ top }: { top: number }) {
  return (
    <FlowHeader
      step={1}
      solid
      top={top + Space[1]}
      left={
        <Pressable onPress={exitReportFlow} accessibilityRole="button" hitSlop={6}>
          <Glass solid style={styles.capsule}>
            <Icon name="close" size={15} />
            <AppText variant="label">{tr.camera.close}</AppText>
          </Glass>
        </Pressable>
      }
    />
  );
}

/**
 * Round on/off control beside the shutter, floating on the camera image like the phone's own camera:
 * a white disc (solid, so it never flips colour over the moving image), black when on. The name is
 * the accessibility label; the icon carries it on screen.
 */
function RoundToggle({ icon, label, on, onPress }: { icon: IconName; label: string; on: boolean; onPress(): void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.round, on && styles.roundOn, pressed && styles.roundPressed]}>
      <Icon name={icon} size={22} color={on ? Colors.onInk : Colors.ink} />
    </Pressable>
  );
}

/**
 * Zoom for a problem across the road, so nobody has to step into traffic. expo-camera's zoom is 0..1
 * over the lens's whole range; this is about 2× on current phones.
 */
const ZOOM_IN = 0.07;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  webStage: { backgroundColor: '#2A2B28' },
  center: { alignItems: 'center', justifyContent: 'center', gap: Space[2] },
  centerText: { textAlign: 'center' },
  permissionButton: { marginTop: Space[2] },

  capsule: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },

  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 280 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Gutter },
  shootRow: { flexDirection: 'row', alignItems: 'center' },
  slot: { flex: 1, alignItems: 'center' },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: Colors.onInk, alignItems: 'center', justifyContent: 'center' },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterCore: { width: 66, height: 66, borderRadius: 33, backgroundColor: Colors.action },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  roundOn: { backgroundColor: Colors.ink, borderWidth: 2, borderColor: Colors.onInk },
  roundPressed: { transform: [{ scale: 0.94 }] },

  confirm: { gap: Space[2] },
  confirmRow: { flexDirection: 'row', gap: Space[1] },
  half: { flex: 1, paddingHorizontal: Space[1] },
});
