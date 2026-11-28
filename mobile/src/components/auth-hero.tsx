import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * Illustrations for the sign-in screens, each cropped to its drawn top (1024 × 640):
 * `problems`: a neighbourhood with reported problems pinned on it (phone number step);
 * `crews`: municipal crews leaving the town hall to fix them (code step);
 * `park`: the neighbourhood square with its people (name step).
 */
const IMAGES = {
  problems: require('../../assets/images/auth-hero.webp'),
  crews: require('../../assets/images/auth-hero-crews.webp'),
  park: require('../../assets/images/auth-hero-park.webp'),
} as const;

const ASPECT = 640 / 1024;

export function authHeroHeight(width: number) {
  return Math.round(width * ASPECT);
}

/** Full-width illustration at the top of a sign-in screen, fading into the page. */
export function AuthHero({ width, image }: { width: number; image: keyof typeof IMAGES }) {
  return (
    <View style={{ width, height: authHeroHeight(width) }} pointerEvents="none">
      <Image source={IMAGES[image]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessible={false} />
      {/* The pictures' paper tone is a shade off the page: blend the last third into it. */}
      <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} locations={[0.62, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}
