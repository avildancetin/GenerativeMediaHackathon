import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Colors, Float, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';

const HERO = require('../../assets/images/auth-hero.webp');
/** The cropped illustration is 1024 × 640. */
const ASPECT = 640 / 1024;

export function authHeroHeight(width: number) {
  return Math.round(width * ASPECT);
}

/**
 * Sign-in hero: an illustrated neighbourhood with reported problems pinned on it (street light,
 * pothole, broken pavement, rubbish), fading into the page. On the code screen an incoming SMS
 * card sits on top.
 */
export function AuthHero({ width, variant = 'signIn', smsCode }: { width: number; variant?: 'signIn' | 'code'; smsCode?: string }) {
  const height = authHeroHeight(width);
  return (
    <View style={{ width, height }} pointerEvents="none">
      <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessible={false} />
      {/* The picture's paper tone is a shade off the page: blend the last third into it. */}
      <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} locations={[0.62, 1]} style={StyleSheet.absoluteFill} />

      {variant === 'code' ? (
        <View style={[styles.sms, { top: height * 0.5 }]}>
          <View style={styles.smsIcon}>
            <Icon name="viewfinder" size={18} color={Colors.onAction} />
          </View>
          <View style={styles.smsText}>
            <AppText variant="meta" muted>
              {smsCode ? tr.auth.smsTest : tr.auth.smsFrom}
            </AppText>
            <AppText variant="label">{tr.auth.smsTitle}</AppText>
            <AppText variant="title" style={styles.smsCode}>
              {smsCode ? smsCode.split('').join(' ') : '• • • • • •'}
            </AppText>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sms: {
    position: 'absolute',
    left: Space[2.5],
    right: Space[2.5],
    flexDirection: 'row',
    gap: Space[1.5],
    padding: Space[2],
    borderRadius: Radius.panel - 4,
    backgroundColor: Colors.surface,
    ...Float,
  },
  smsIcon: { width: 40, height: 40, borderRadius: 11, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  smsText: { flex: 1, gap: 1 },
  smsCode: { marginTop: 2, fontVariant: ['tabular-nums'], letterSpacing: 2 },
});
