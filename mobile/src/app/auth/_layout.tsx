import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';

/** Citizen sign-in: number → code → name (first time only). Presented full screen over the app. */
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.ground } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="verify" />
      {/* The name is required to report: no swipe back out of this step. */}
      <Stack.Screen name="name" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
