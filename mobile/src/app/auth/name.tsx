import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { AuthHero, authHeroHeight } from '@/components/auth-hero';
import { PillButton } from '@/components/pill-button';
import { Colors, Fonts, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { authStore } from '@/lib/auth';
import { authErrorText, closeAuth } from '@/lib/auth-flow';

/**
 * Giriş, step 3, first sign-in only: the citizen's name (PATCH /api/auth/me). Reporting stays
 * closed until it is set, so there is no "skip" here; closing the app and coming back lands here again.
 */
export default function NameScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [name, setName] = useState(authStore.get()?.user.displayName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ok = name.trim().length >= 2 && !busy;

  const save = async () => {
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const { user } = await api.updateName(name.trim());
      await authStore.updateUser(user);
      closeAuth(reason);
    } catch (e) {
      setError(authErrorText(e, tr.auth.errorGeneric));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.hero}>
        <AuthHero width={width} image="crews" />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: authHeroHeight(width) - Space[1], paddingBottom: insets.bottom + Space[3] }]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <AppText variant="display">{tr.auth.nameTitle}</AppText>
          <AppText variant="sub" muted>
            {tr.auth.nameBody}
          </AppText>
        </View>

        <View style={styles.field}>
          <AppText variant="meta" muted>
            {tr.auth.name}
          </AppText>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={tr.auth.namePlaceholder}
            placeholderTextColor={Colors.faint}
            style={styles.input}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="done"
            onSubmitEditing={save}
            selectionColor={Colors.action}
            autoFocus={Platform.OS !== 'web'}
          />
        </View>

        <View style={styles.actions}>
          <PillButton label={busy ? tr.auth.nameSaving : tr.auth.nameDone} variant="ink" disabled={!ok} onPress={save} />
          {error ? (
            <AppText variant="sub" color={Colors.red} accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  hero: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: Gutter, gap: Space[3] },
  intro: { gap: Space[1] },
  field: { gap: Space[0.5] },
  input: { height: 56, borderRadius: Radius.tile, backgroundColor: Colors.surface, paddingHorizontal: Space[2], fontFamily: Fonts.regular, fontSize: 17, color: Colors.ink },
  actions: { gap: Space[1.5] },
});
