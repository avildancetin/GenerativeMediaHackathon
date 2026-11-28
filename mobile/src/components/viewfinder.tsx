import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';
import { useStartReport } from './report-button';

/**
 * Home's report action, drawn as what it opens: a camera viewfinder (dark frame, corner marks,
 * shutter). The whole frame is one button; tapping it opens the camera.
 */
export function Viewfinder() {
  const { busy, start } = useStartReport();
  return (
    <Pressable
      onPress={start}
      accessibilityRole="button"
      accessibilityLabel={tr.report.start}
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.frame, pressed && styles.pressed]}>
      <Corner style={{ top: Space[2], left: Space[2] }} />
      <Corner style={{ top: Space[2], right: Space[2], transform: [{ rotate: '90deg' }] }} />
      <Corner style={{ bottom: Space[2], right: Space[2], transform: [{ rotate: '180deg' }] }} />
      <Corner style={{ bottom: Space[2], left: Space[2], transform: [{ rotate: '270deg' }] }} />

      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="title" color={Colors.onInk}>
            {tr.home.viewfinderTitle}
          </AppText>
          <AppText variant="sub" color="rgba(255,255,255,0.72)">
            {tr.home.viewfinderBody}
          </AppText>
        </View>
        <View style={styles.shutterRing}>
          <View style={styles.shutterCore}>
            <Icon name="camera" size={22} color={Colors.ink} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** One L-shaped viewfinder corner mark (drawn for the top-left; others are rotated). */
function Corner({ style }: { style: object }) {
  return (
    <View style={[styles.corner, style]} pointerEvents="none">
      <View style={styles.cornerH} />
      <View style={styles.cornerV} />
    </View>
  );
}

const MARK = 18;

const styles = StyleSheet.create({
  frame: { height: 184, borderRadius: Radius.hero, backgroundColor: Colors.ink, justifyContent: 'flex-end', padding: Space[3] },
  pressed: { backgroundColor: Colors.inkPressed },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Space[2] },
  text: { flex: 1, gap: Space[0.5] },
  shutterRing: { width: 68, height: 68, borderRadius: 34, borderWidth: 3, borderColor: Colors.onInk, alignItems: 'center', justifyContent: 'center' },
  shutterCore: { width: 54, height: 54, borderRadius: 27, backgroundColor: Colors.onInk, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: MARK, height: MARK },
  cornerH: { position: 'absolute', top: 0, left: 0, width: MARK, height: 2.5, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.55)' },
  cornerV: { position: 'absolute', top: 0, left: 0, width: 2.5, height: MARK, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.55)' },
});
