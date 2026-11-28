import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { AuthHero, authHeroHeight } from '@/components/auth-hero';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { authStore, formatPhone } from '@/lib/auth';
import { authErrorText, closeAuth } from '@/lib/auth-flow';

const LENGTH = 6;

/**
 * Giriş, step 2: the 6-digit SMS code. One hidden input drives six boxes, so iOS / Android can
 * autofill the code from the SMS; it is checked as soon as the sixth digit is in. A new citizen goes
 * on to the name step, a returning one is in.
 */
export default function VerifyScreen() {
  const params = useLocalSearchParams<{ phone: string; resendIn?: string; reason?: string; devCode?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(Number(params.resendIn ?? 30) || 30);
  const [devCode, setDevCode] = useState(params.devCode);
  const heroH = authHeroHeight(width);

  // Resend countdown.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const auth = await api.verifyPhoneLogin({ phone: params.phone, code: value });
      await authStore.signIn(auth);
      if (auth.needsName || !auth.user.displayName.trim()) {
        router.replace({ pathname: '/auth/name', params: params.reason ? { reason: params.reason } : {} });
      } else {
        closeAuth(params.reason);
      }
    } catch (e) {
      // 401 here is the backend saying the code is wrong or expired: show its own words.
      setError(authErrorText(e, tr.auth.errorGeneric, [400, 401, 410, 429]));
      setCode('');
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const onChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, LENGTH);
    setCode(digits);
    if (error) setError(null);
    if (digits.length === LENGTH && !busy) void verify(digits);
  };

  const resend = async () => {
    try {
      const res = await api.startPhoneLogin(params.phone);
      if (res.devCode) setDevCode(res.devCode);
      setWait(res.resendInSec);
      setError(null);
    } catch (e) {
      setError(authErrorText(e, tr.auth.errorGeneric));
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.hero}>
        <AuthHero width={width} image="crews" />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: heroH - Space[1], paddingBottom: insets.bottom + Space[3] }]} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <AppText variant="display">{tr.auth.codeTitle}</AppText>
          <AppText variant="sub" muted>
            {tr.auth.codeBody(formatPhone(params.phone))}
          </AppText>
          {devCode ? (
            <AppText variant="sub" muted>
              {tr.auth.devCode(devCode)}
            </AppText>
          ) : null}
        </View>

        <Pressable onPress={() => input.current?.focus()} accessible={false}>
          <View style={styles.boxes}>
            {Array.from({ length: LENGTH }, (_, i) => {
              const current = i === code.length && !busy;
              return (
                <View key={i} style={[styles.box, current && styles.boxCurrent, error && styles.boxError]}>
                  <AppText variant="title" style={styles.digit}>
                    {i < code.length ? code[i] : ''}
                  </AppText>
                </View>
              );
            })}
          </View>
          <TextInput
            ref={input}
            value={code}
            onChangeText={onChange}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={LENGTH}
            autoFocus
            editable={!busy}
            caretHidden
            accessibilityLabel={tr.auth.codeA11y}
            style={styles.hidden}
          />
        </Pressable>

        <View style={styles.status}>
          {busy ? (
            <View style={styles.row}>
              <ActivityIndicator size="small" color={Colors.action} />
              <AppText variant="sub" muted>
                {tr.auth.verifying}
              </AppText>
            </View>
          ) : error ? (
            <AppText variant="sub" color={Colors.red} accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
        </View>

        <View style={styles.links}>
          {wait > 0 ? (
            <AppText variant="sub" muted>
              {tr.auth.resendIn(wait)}
            </AppText>
          ) : (
            <Pressable onPress={resend} accessibilityRole="button" hitSlop={10}>
              <AppText variant="label" color={Colors.action}>
                {tr.auth.resend}
              </AppText>
            </Pressable>
          )}
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
            <AppText variant="label">{tr.auth.changeNumber}</AppText>
          </Pressable>
        </View>
      </ScrollView>

      <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={6} style={[styles.back, { top: insets.top + Space[1] }]}>
        <Glass interactive style={styles.capsule}>
          <View style={styles.flip}>
            <Icon name="chevron" size={14} />
          </View>
          <AppText variant="label">{tr.common.back}</AppText>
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
  boxes: { flexDirection: 'row', gap: Space[1] },
  box: {
    flex: 1,
    height: 60,
    borderRadius: Radius.tile,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxCurrent: { borderColor: Colors.ink },
  boxError: { borderColor: Colors.red },
  digit: { fontFamily: Fonts.medium, fontVariant: ['tabular-nums'] },
  // Invisible but focusable, laid over the boxes so a tap anywhere on them brings the keyboard.
  hidden: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.011, color: 'transparent' },
  status: { minHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  links: { gap: Space[2], alignItems: 'flex-start' },
  back: { position: 'absolute', left: Gutter },
  capsule: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  flip: { transform: [{ rotate: '180deg' }] },
});
