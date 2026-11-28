import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';

/** The report flow: camera (photo) → location (pin) → details (note) → analysing → result. */
export default function ReportLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.ground } }}>
      <Stack.Screen name="camera" options={{ contentStyle: { backgroundColor: '#000' } }} />
      {/* No swipe-back here: on iOS 26 it can take the horizontal drags meant for the pin map ("Geri" stays). */}
      <Stack.Screen name="location" options={{ contentStyle: { backgroundColor: Colors.surface }, gestureEnabled: false }} />
      <Stack.Screen name="details" />
      <Stack.Screen name="analyzing" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="result" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
