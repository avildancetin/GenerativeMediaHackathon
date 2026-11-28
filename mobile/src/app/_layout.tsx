import { Urbanist_300Light } from '@expo-google-fonts/urbanist/300Light';
import { Urbanist_400Regular } from '@expo-google-fonts/urbanist/400Regular';
import { Urbanist_500Medium } from '@expo-google-fonts/urbanist/500Medium';
import { Urbanist_600SemiBold } from '@expo-google-fonts/urbanist/600SemiBold';
import { Urbanist_700Bold } from '@expo-google-fonts/urbanist/700Bold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, Fonts } from '@/constants/theme';
import { tr } from '@/i18n/tr';

SplashScreen.preventAutoHideAsync();

// Light theme only, regardless of the phone's setting.
const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.ink,
    background: Colors.ground,
    card: Colors.ground,
    text: Colors.ink,
    border: Colors.hairline,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Urbanist_300Light,
    Urbanist_400Regular,
    Urbanist_500Medium,
    Urbanist_600SemiBold,
    Urbanist_700Bold,
  });
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: Colors.ink,
          headerTitleStyle: { fontFamily: Fonts.semibold, color: Colors.ink },
          headerBackTitle: tr.common.back,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: Colors.ground },
          contentStyle: { backgroundColor: Colors.ground },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="issue/[id]" options={{ title: '', headerTransparent: true }} />
        <Stack.Screen name="report" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen
          name="issue-sheet"
          options={{
            headerShown: false,
            presentation: 'formSheet',
            // Rises to the middle of the screen; the map behind stays bright and touchable.
            sheetAllowedDetents: [0.5],
            sheetLargestUndimmedDetentIndex: 'last',
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            sheetExpandsWhenScrolledToEdge: false,
            contentStyle: { backgroundColor: Colors.surface },
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
