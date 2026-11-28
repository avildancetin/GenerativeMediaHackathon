import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import { PublicSans_500Medium } from '@expo-google-fonts/public-sans/500Medium';
import { PublicSans_600SemiBold } from '@expo-google-fonts/public-sans/600SemiBold';
import { PublicSans_700Bold } from '@expo-google-fonts/public-sans/700Bold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, Fonts } from '@/constants/theme';
import { tr } from '@/i18n/tr';

SplashScreen.preventAutoHideAsync();

// Light theme only, regardless of the phone's setting (see also app.json "userInterfaceStyle").
const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.ink,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.ink,
    border: Colors.hairline,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    // If a font fails we still show the app (system font fallback) rather than hang on the splash.
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: Colors.ink,
          headerTitleStyle: { color: Colors.ink, fontFamily: Fonts.semibold },
          headerBackTitle: tr.common.back,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: Colors.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="issue/[id]" options={{ title: tr.screens.issue.title }} />
        <Stack.Screen name="result" options={{ title: tr.screens.result.title, presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
