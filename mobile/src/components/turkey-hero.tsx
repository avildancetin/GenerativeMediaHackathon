import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { CategoryId } from '@/api/types';
import { Colors, Float, Radius, Space, StatusColors } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { CategoryIcon, Icon } from './icon';
import { TURKEY_CITIES, TURKEY_PATH, TURKEY_VIEWBOX } from './turkey-shape';

type City = keyof typeof TURKEY_CITIES;

/** Pins across the country: what the public map looks like, at a glance. */
const PINS: [City, 'high' | 'open' | 'done'][] = [
  ['istanbul', 'high'],
  ['ankara', 'done'],
  ['izmir', 'open'],
  ['bursa', 'open'],
  ['antalya', 'high'],
  ['konya', 'open'],
  ['trabzon', 'done'],
  ['samsun', 'open'],
  ['adana', 'high'],
  ['gaziantep', 'open'],
  ['diyarbakir', 'done'],
  ['erzurum', 'open'],
  ['eskisehir', 'done'],
  ['kayseri', 'open'],
];

const PIN_COLOR = { high: Colors.red, open: Colors.ink, done: Colors.action } as const;

/** The three example reports on the sign-in hero, each next to its city. */
const CARDS: { city: City; category: CategoryId; status: 'in_progress' | 'resolved' | 'open'; side: 'right' | 'below' }[] = [
  { city: 'istanbul', category: 'pothole', status: 'in_progress', side: 'right' },
  { city: 'ankara', category: 'streetlight', status: 'resolved', side: 'below' },
];

const CARD_W = 184;

/**
 * Sign-in hero: Turkey with issue pins in its cities and small report cards on top, so the app
 * explains itself before a word is read; it fades into the page. The `code` variant dims the map
 * and puts an incoming SMS in front instead.
 */
export function TurkeyHero({ width, height, variant = 'signIn', smsCode }: { width: number; height: number; variant?: 'signIn' | 'code'; smsCode?: string }) {
  // The country bleeds a little past both edges so it reads as a map, not a logo.
  const mapW = width * 1.08;
  const mapH = mapW * (TURKEY_VIEWBOX.height / TURKEY_VIEWBOX.width);
  const mapX = (width - mapW) / 2;
  const mapY = variant === 'signIn' ? height * 0.27 : height * 0.3;
  const at = (city: City) => ({ x: mapX + TURKEY_CITIES[city][0] * mapW, y: mapY + TURKEY_CITIES[city][1] * mapH });

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
      loop.start();
    });
    return () => loop?.stop();
  }, [pulse]);

  const ist = at('istanbul');

  return (
    <View style={{ width, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', left: mapX, top: mapY, opacity: variant === 'code' ? 0.55 : 1 }}>
        <Svg width={mapW} height={mapH} viewBox={`0 0 ${TURKEY_VIEWBOX.width} ${TURKEY_VIEWBOX.height}`}>
          <Path d={TURKEY_PATH} fill="#DEDBD3" stroke="#CBC7BE" strokeWidth={2.5} strokeLinejoin="round" />
        </Svg>
      </View>

      {variant === 'signIn' ? (
        <Animated.View
          style={[
            styles.ring,
            {
              left: ist.x - 26,
              top: ist.y - 26,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
            },
          ]}
        />
      ) : null}

      {PINS.map(([city, kind]) => {
        const p = at(city);
        return <View key={city} style={[styles.pin, { left: p.x - 6, top: p.y - 6, backgroundColor: PIN_COLOR[kind] }, variant === 'code' && styles.pinDim]} />;
      })}

      {variant === 'signIn'
        ? CARDS.map((c, i) => {
            const p = at(c.city);
            const want = c.side === 'right' ? p.x + 18 : p.x - CARD_W / 3;
            const left = Math.min(Math.max(want, Space[2]), width - CARD_W - Space[2]);
            const top = c.side === 'right' ? p.y - 26 : p.y + 16;
            const text = tr.auth.heroCards[i];
            return (
              <View key={c.city} style={[styles.card, { left, top }]}>
                <View style={styles.cardIcon}>
                  <CategoryIcon category={c.category} size={15} color={Colors.muted} />
                </View>
                <View style={styles.cardText}>
                  <AppText variant="label" numberOfLines={1} style={styles.cardTitle}>
                    {text.title}
                  </AppText>
                  <View style={styles.cardMeta}>
                    <View style={[styles.cardDot, { backgroundColor: StatusColors[c.status] }]} />
                    <AppText variant="meta" muted numberOfLines={1} style={styles.cardMetaText}>
                      {text.status} · {text.place}
                    </AppText>
                  </View>
                </View>
              </View>
            );
          })
        : null}

      {variant === 'code' ? (
        <View style={[styles.sms, { top: height * 0.24, left: Space[2.5], right: Space[2.5] }]}>
          <View style={styles.smsIcon}>
            <Icon name="viewfinder" size={18} color={Colors.onAction} />
          </View>
          <View style={styles.cardText}>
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

      <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} locations={[0.68, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: Colors.surface },
  pinDim: { opacity: 0.6 },
  ring: { position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: Colors.red },
  card: {
    position: 'absolute',
    width: CARD_W,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1],
    padding: Space[1],
    paddingRight: Space[1.5],
    borderRadius: Radius.tile,
    backgroundColor: Colors.surface,
    ...Float,
  },
  cardIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: Colors.sunken, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, gap: 1 },
  cardTitle: { fontSize: 14, lineHeight: 18 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardDot: { width: 6, height: 6, borderRadius: 3 },
  cardMetaText: { flex: 1, fontSize: 11, lineHeight: 14 },
  sms: {
    position: 'absolute',
    flexDirection: 'row',
    gap: Space[1.5],
    padding: Space[2],
    borderRadius: Radius.panel - 4,
    backgroundColor: Colors.surface,
    ...Float,
  },
  smsIcon: { width: 40, height: 40, borderRadius: 11, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  smsCode: { marginTop: 2, fontVariant: ['tabular-nums'], letterSpacing: 2 },
});
