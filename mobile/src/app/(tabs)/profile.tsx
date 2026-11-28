import Constants from 'expo-constants';
import { useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useTabBarSpace } from '@/components/app-tabs';
import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { PlacePicker } from '@/components/place-picker';
import { Section } from '@/components/section';
import { Colors, Fonts, Gutter, Space } from '@/constants/theme';
import { useMyReports } from '@/hooks/use-my-reports';
import { useUserLocation } from '@/hooks/use-user-location';
import { usePlaceName } from '@/hooks/use-place-name';
import { tr } from '@/i18n/tr';
import { api } from '@/api';
import { PillButton } from '@/components/pill-button';
import { authStore, formatPhone, useSession } from '@/lib/auth';
import { useChosenPlace } from '@/lib/place';
import { registerForPush, unregisterPush } from '@/lib/push';
import { getReporterId } from '@/lib/reporter-id';

/**
 * Profil: who the app thinks you are (an anonymous device id, no account), what you have sent,
 * your neighbourhood, the two permissions reporting needs, and how a report is handled.
 */
export default function ProfileScreen() {
  const barSpace = useTabBarSpace();
  const { data } = useMyReports();
  const chosen = useChosenPlace();
  const { location } = useUserLocation();
  const gpsPlace = usePlaceName(location);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [camera, requestCamera] = useCameraPermissions();
  const [locationPerm, requestLocation] = Location.useForegroundPermissions();
  const [reporterId, setReporterId] = useState<string | null>(null);
  const session = useSession();
  const user = session?.user ?? null;

  const signOut = async () => {
    await api.logout().catch(() => {});
    await unregisterPush();
    await authStore.signOut();
    void registerForPush({ ask: false }); // back to the device id
  };

  useEffect(() => {
    void getReporterId().then(setReporterId);
  }, []);

  const items = data?.items ?? [];
  const stats = [
    { label: tr.profile.stats.reported, value: items.filter((x) => x.kind === 'reported').length },
    { label: tr.profile.stats.joined, value: items.filter((x) => x.kind === 'joined').length },
    { label: tr.profile.stats.resolved, value: items.filter((x) => x.issue?.status === 'resolved').length },
  ];

  const placeLabel = chosen ? `${chosen.neighbourhood}, ${chosen.district}` : gpsPlace ? [gpsPlace.primary, gpsPlace.secondary].filter(Boolean).join(', ') : tr.profile.placeAuto;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: barSpace + Space[2] }]}>
        <AppText variant="display">{tr.profile.title}</AppText>

        {user ? (
          <View style={styles.identity}>
            <View style={[styles.avatar, styles.avatarSigned]}>
              <AppText variant="headline" color={Colors.action}>
                {initials(user.displayName)}
              </AppText>
            </View>
            <View style={styles.identityText}>
              <AppText variant="headline">{user.displayName}</AppText>
              {user.phone ? (
                <AppText variant="meta" muted style={styles.mono}>
                  {tr.profile.accountLine(formatPhone(user.phone))}
                </AppText>
              ) : null}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Icon name="person" size={26} color={Colors.muted} />
              </View>
              <View style={styles.identityText}>
                <AppText variant="headline">{tr.profile.anonymous}</AppText>
                {reporterId ? (
                  <AppText variant="meta" muted style={styles.mono}>
                    {tr.profile.idLine(shortId(reporterId))}
                  </AppText>
                ) : null}
              </View>
            </View>
            <View style={styles.signIn}>
              <AppText variant="bodyMedium">{tr.profile.signInTitle}</AppText>
              <AppText variant="sub" muted>
                {tr.profile.signInBody}
              </AppText>
              <PillButton label={tr.profile.signIn} variant="ink" size="small" onPress={() => router.push('/auth')} style={styles.signInButton} />
            </View>
          </>
        )}

        <View style={styles.stats}>
          {stats.map((s, i) => (
            <View key={s.label} style={[styles.stat, i > 0 && styles.statDivider]}>
              <AppText variant="display" style={styles.statValue}>
                {data ? s.value : '–'}
              </AppText>
              <AppText variant="meta" muted>
                {s.label}
              </AppText>
            </View>
          ))}
        </View>

        <Section title={tr.profile.place}>
          <Row icon="location" label={placeLabel} trailing={<Icon name="chevron" size={13} color={Colors.faint} />} onPress={() => setPickerOpen(true)} />
        </Section>

        <Section title={tr.profile.permissions}>
          <View>
            <PermissionRow
              icon="camera"
              label={tr.profile.camera}
              granted={camera?.granted}
              canAsk={camera?.canAskAgain}
              onAsk={requestCamera}
              divider
            />
            <PermissionRow
              icon="locate"
              label={tr.profile.location}
              granted={locationPerm?.granted}
              canAsk={locationPerm?.canAskAgain}
              onAsk={requestLocation}
            />
          </View>
        </Section>

        <Section title={tr.profile.about}>
          <View style={styles.steps}>
            {tr.profile.aboutSteps.map((text, i) => (
              <View key={i} style={styles.step}>
                <AppText variant="label" color={Colors.action} style={styles.stepNo}>
                  {i + 1}
                </AppText>
                <AppText variant="sub" muted style={styles.stepText}>
                  {text}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        {user ? (
          <Pressable onPress={signOut} accessibilityRole="button" style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
            <AppText variant="label" color={Colors.red}>
              {tr.profile.signOut}
            </AppText>
          </Pressable>
        ) : null}

        {Constants.expoConfig?.version ? (
          <AppText variant="meta" muted style={styles.version}>
            {tr.profile.version(Constants.expoConfig.version)}
          </AppText>
        ) : null}
      </ScrollView>

      <PlacePicker visible={pickerOpen} onClose={() => setPickerOpen(false)} current={chosen} detected={[gpsPlace?.secondary, gpsPlace?.primary]} />
    </SafeAreaView>
  );
}

/** "Ayşe Yılmaz" → "AY" (first letters as typed, no case mapping: Turkish İ/ı stay correct). */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
}

/** "dev_k3j9x2ab" → "K3J9-X2AB": short enough to read out to the municipality's support line. */
function shortId(id: string) {
  const core = id.replace(/^dev_/, '').slice(-8);
  return `${core.slice(0, 4)}-${core.slice(4)}`.toUpperCase();
}

function Row({ icon, label, trailing, onPress, divider }: { icon: IconName; label: string; trailing?: ReactNode; onPress?: () => void; divider?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <Icon name={icon} size={18} color={Colors.muted} />
      <AppText variant="body" numberOfLines={1} style={styles.rowText}>
        {label}
      </AppText>
      {trailing}
    </Pressable>
  );
}

function PermissionRow({
  icon,
  label,
  granted,
  canAsk,
  onAsk,
  divider,
}: {
  icon: IconName;
  label: string;
  granted?: boolean;
  canAsk?: boolean;
  onAsk(): unknown;
  divider?: boolean;
}) {
  const ask = () => (canAsk === false ? Linking.openSettings() : onAsk());
  return (
    <Row
      icon={icon}
      label={label}
      divider={divider}
      onPress={granted ? undefined : ask}
      trailing={
        granted ? (
          <View style={styles.state}>
            <View style={[styles.stateDot, { backgroundColor: Colors.action }]} />
            <AppText variant="label" color={Colors.action}>
              {tr.profile.granted}
            </AppText>
          </View>
        ) : (
          <View style={styles.state}>
            <View style={[styles.stateDot, { backgroundColor: Colors.red }]} />
            <AppText variant="label">{granted === undefined ? '' : tr.profile.ask}</AppText>
            <Icon name="chevron" size={13} color={Colors.faint} />
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], gap: Space[3] },

  identity: { flexDirection: 'row', alignItems: 'center', gap: Space[2], marginTop: Space[1] },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.sunken, alignItems: 'center', justifyContent: 'center' },
  identityText: { flex: 1, gap: 2 },
  mono: { fontVariant: ['tabular-nums'], letterSpacing: 0.6 },
  avatarSigned: { backgroundColor: Colors.actionSoft },
  signIn: { gap: Space[1], marginTop: -Space[1] },
  signInButton: { alignSelf: 'flex-start', marginTop: Space[1] },
  signOut: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },

  stats: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: Colors.hairline, paddingVertical: Space[2] },
  stat: { flex: 1, gap: 2, paddingHorizontal: Space[1.5] },
  statDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: Colors.hairline },
  statValue: { fontFamily: Fonts.light, fontVariant: ['tabular-nums'] },

  row: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], minHeight: 52 },
  rowText: { flex: 1 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  pressed: { opacity: 0.6 },
  state: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  stateDot: { width: 8, height: 8, borderRadius: 4 },

  steps: { gap: Space[1.5], paddingTop: Space[0.5] },
  step: { flexDirection: 'row', gap: Space[1.5] },
  stepNo: { width: 16, fontVariant: ['tabular-nums'] },
  stepText: { flex: 1 },
  version: { textAlign: 'center' },
});
