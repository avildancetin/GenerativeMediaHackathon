import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { AuthHero, authHeroHeight } from '@/components/auth-hero';
import { Glass } from '@/components/glass';
import { PillButton } from '@/components/pill-button';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { authErrorText, closeAuth, formatTyping, toE164 } from '@/lib/auth-flow';

/**
 * Giriş, step 1 of number → code → name: only the mobile number. Returning citizens are in after
 * the code; new ones are asked their name once. "Şimdi değil" leaves: browsing needs no account.
 */
export default function SignInScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const e164 = toE164(phone);
  const canSend = !!e164 && !busy;
  const heroH = authHeroHeight(width);
  const why = reason === 'report' || reason === 'join' ? tr.auth.reason[reason] : tr.auth.body;

  const send = async () => {
    if (!canSend || !e164) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.startPhoneLogin(e164);
      router.push({
        pathname: '/auth/verify',
        // Contract: while the backend has no SMS provider it returns the code as devCode and the app shows it.
        params: { phone: e164, resendIn: String(res.resendInSec), ...(res.devCode ? { devCode: res.devCode } : {}), ...(reason ? { reason } : {}) },
      });
    } catch (e) {
      setError(authErrorText(e, tr.auth.errorGeneric));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.hero}>
        <AuthHero width={width} image="problems" />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: heroH - Space[1], paddingBottom: insets.bottom + Space[3] }]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <AppText variant="display">{tr.auth.title}</AppText>
          <AppText variant="sub" muted>
            {why}
          </AppText>
        </View>

        <View style={styles.field}>
          <AppText variant="meta" muted>
            {tr.auth.phone}
          </AppText>
          <View style={styles.phoneRow}>
            <AppText variant="bodyMedium" style={styles.prefix}>
              +90
            </AppText>
            <View style={styles.prefixRule} />
            <TextInput
              value={phone}
              onChangeText={(t) => setPhone(formatTyping(t))}
              placeholder={tr.auth.phonePlaceholder}
              placeholderTextColor={Colors.faint}
              style={styles.phoneInput}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="done"
              onSubmitEditing={send}
              selectionColor={Colors.action}
              autoFocus={Platform.OS !== 'web'}
            />
          </View>
        </View>

        <View style={styles.actions}>
          <PillButton label={busy ? tr.auth.sending : tr.auth.send} variant="ink" disabled={!canSend} onPress={send} />
          {error ? (
            <AppText variant="sub" color={Colors.red} accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <AppText variant="meta" muted style={styles.privacy}>
            {tr.auth.privacy}
          </AppText>
        </View>
      </ScrollView>

      <Pressable onPress={() => closeAuth()} accessibilityRole="button" hitSlop={6} style={[styles.later, { top: insets.top + Space[1] }]}>
        <Glass interactive style={styles.capsule}>
          <AppText variant="label">{tr.auth.later}</AppText>
        </Glass>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  hero: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: Gutter, gap: Space[3] },
  intro: { gap: Space[1] },
  field: { gap: Space[0.5] },
  phoneRow: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: Radius.tile, backgroundColor: Colors.surface },
  prefix: { paddingLeft: Space[2], paddingRight: Space[1.5] },
  prefixRule: { width: StyleSheet.hairlineWidth, height: 24, backgroundColor: Colors.hairline },
  phoneInput: { flex: 1, height: 56, paddingHorizontal: Space[2], fontFamily: Fonts.regular, fontSize: 17, color: Colors.ink, fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  actions: { gap: Space[1.5] },
  privacy: { textAlign: 'center' },
  later: { position: 'absolute', right: Gutter },
  capsule: { height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden', justifyContent: 'center' },
});
