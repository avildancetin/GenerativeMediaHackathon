import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FlowSteps } from '@/components/flow-steps';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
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
  const { width } = useWindowDimensions();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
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

  const frameW = width - Gutter * 2 - Space[2] * 2;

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
          active={focused && !shot}
          animateShutter
        />
      )}

      {shot ? <Image source={shot} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} /> : null}

      {/* Aiming frame: four corner marks, only while aiming. */}
      {shot ? null : (
        <View style={styles.frameZone} pointerEvents="none">
          <View style={{ width: frameW, height: frameW * 1.2 }}>
            <Corner style={styles.tl} />
            <Corner style={[styles.tr, { transform: [{ rotate: '90deg' }] }]} />
            <Corner style={[styles.br, { transform: [{ rotate: '180deg' }] }]} />
            <Corner style={[styles.bl, { transform: [{ rotate: '270deg' }] }]} />
          </View>
        </View>
      )}

      <TopBar top={insets.top} />

      <View style={[styles.trayWrap, { paddingBottom: insets.bottom + Space[1] }]}>
        <Glass style={styles.tray}>
          {shot ? (
            <View style={styles.confirm}>
              <AppText variant="bodyMedium" style={styles.centerText}>
                {tr.camera.confirmQuestion}
              </AppText>
              <View style={styles.confirmRow}>
                <PillButton label={tr.camera.retake} icon="retry" variant="quiet" onPress={() => setShot(null)} style={styles.half} />
                <PillButton label={tr.camera.usePhoto} icon="check" variant="action" onPress={usePhoto} style={styles.half} />
              </View>
            </View>
          ) : (
            <View style={styles.shootRow}>
              <AppText variant="sub" style={styles.hint} numberOfLines={2}>
                {tr.camera.hint}
              </AppText>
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
              <View style={styles.side}>
                {Platform.OS === 'web' ? null : (
                  <Pressable
                    onPress={() => setTorch((t) => !t)}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: torch }}
                    accessibilityLabel={tr.camera.torch}
                    style={[styles.torch, torch && styles.torchOn]}>
                    <Icon name={torch ? 'flashOn' : 'flashOff'} size={16} color={torch ? Colors.onInk : Colors.ink} />
                    <AppText variant="label" color={torch ? Colors.onInk : Colors.ink}>
                      {tr.camera.torch}
                    </AppText>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </Glass>
      </View>
    </View>
  );
}

/** Close on the left as words (not a bare ×), the three-step lane on the right. */
function TopBar({ top }: { top: number }) {
  return (
    <View style={[styles.topBar, { top: top + Space[1] }]} pointerEvents="box-none">
      <Pressable onPress={exitReportFlow} accessibilityRole="button" hitSlop={6}>
        <Glass interactive style={styles.capsule}>
          <Icon name="close" size={15} />
          <AppText variant="label">{tr.camera.close}</AppText>
        </Glass>
      </Pressable>
      <Glass style={styles.capsule}>
        <FlowSteps step={1} onDark />
      </Glass>
    </View>
  );
}

function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

const CORNER = 34;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  webStage: { backgroundColor: '#2A2B28' },
  center: { alignItems: 'center', justifyContent: 'center', gap: Space[2] },
  centerText: { textAlign: 'center' },
  permissionButton: { marginTop: Space[2] },

  topBar: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capsule: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },

  frameZone: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 150, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#fff', borderTopLeftRadius: 12 },
  tl: { top: 0, left: 0 },
  tr: { top: 0, right: 0 },
  br: { bottom: 0, right: 0 },
  bl: { bottom: 0, left: 0 },

  trayWrap: { position: 'absolute', left: Space[1.5], right: Space[1.5], bottom: 0 },
  tray: { borderRadius: Radius.hero + 4, overflow: 'hidden', paddingHorizontal: Space[2], paddingVertical: Space[2] },
  shootRow: { flexDirection: 'row', alignItems: 'center' },
  hint: { flex: 1, paddingRight: Space[1] },
  side: { flex: 1, alignItems: 'flex-end' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterCore: { width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.action },
  torch: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: Space[1.5], borderRadius: Radius.pill, backgroundColor: 'rgba(20,20,20,0.06)' },
  torchOn: { backgroundColor: Colors.ink },

  confirm: { gap: Space[1.5] },
  confirmRow: { flexDirection: 'row', gap: Space[1] },
  half: { flex: 1, paddingHorizontal: Space[1] },
});
