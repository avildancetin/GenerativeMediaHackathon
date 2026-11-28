import { router } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { TurkeyHero } from '@/components/turkey-hero';
import { PillButton } from '@/components/pill-button';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { authErrorText, closeAuth, formatTyping, toE164 } from '@/lib/auth-flow';

/**
 * Giriş, step 1: name and mobile number on one screen, then an SMS code. No password, no email.
 * "Şimdi değil" always leaves: the app works without an account.
 */
export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);

  const e164 = toE164(phone);
  const nameOk = name.trim().length >= 3;
  const canSend = nameOk && !!e164 && !busy;
  const mapH = Math.round(height * 0.46);

  const send = async () => {
    if (!canSend || !e164) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.startPhoneLogin(e164);
      router.push({
        pathname: '/auth/verify',
        params: { phone: e164, name: name.trim(), resendIn: String(res.resendInSec), ...(res.devCode ? { devCode: res.devCode } : {}) },
      });
    } catch (e) {
      setError(authErrorText(e, tr.auth.errorGeneric));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.map}>
        <TurkeyHero width={width} height={mapH} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: mapH - Space[4], paddingBottom: insets.bottom + Space[3] }]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <AppText variant="display">{tr.auth.title}</AppText>
          <AppText variant="sub" muted>
            {tr.auth.body}
          </AppText>
        </View>

        <View style={styles.fields}>
          <Field label={tr.auth.name}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={tr.auth.namePlaceholder}
              placeholderTextColor={Colors.faint}
              style={styles.input}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              selectionColor={Colors.action}
            />
          </Field>
          <Field label={tr.auth.phone}>
            <View style={styles.phoneRow}>
              <AppText variant="bodyMedium" style={styles.prefix}>
                +90
              </AppText>
              <View style={styles.prefixRule} />
              <TextInput
                ref={phoneRef}
                value={phone}
                onChangeText={(t) => setPhone(formatTyping(t))}
                placeholder={tr.auth.phonePlaceholder}
                placeholderTextColor={Colors.faint}
                style={[styles.input, styles.phoneInput]}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
                onSubmitEditing={send}
                selectionColor={Colors.action}
              />
            </View>
          </Field>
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

      <Pressable onPress={closeAuth} accessibilityRole="button" hitSlop={6} style={[styles.later, { top: insets.top + Space[1] }]}>
        <AppText variant="label">{tr.auth.later}</AppText>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText variant="meta" muted>
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  map: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: Gutter, gap: Space[3] },
  intro: { gap: Space[1] },
  fields: { gap: Space[2] },
  field: { gap: Space[0.5] },
  input: { height: 56, borderRadius: Radius.tile, backgroundColor: Colors.surface, paddingHorizontal: Space[2], fontFamily: Fonts.regular, fontSize: 17, color: Colors.ink },
  phoneRow: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: Radius.tile, backgroundColor: Colors.surface },
  prefix: { paddingLeft: Space[2], paddingRight: Space[1.5] },
  prefixRule: { width: StyleSheet.hairlineWidth, height: 24, backgroundColor: Colors.hairline },
  phoneInput: { flex: 1, backgroundColor: 'transparent', fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  actions: { gap: Space[1.5] },
  privacy: { textAlign: 'center' },
  later: {
    position: 'absolute',
    right: Gutter,
    height: 44,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
  },
});
