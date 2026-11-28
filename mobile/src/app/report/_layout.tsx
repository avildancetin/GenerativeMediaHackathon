import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';

/** The report flow: camera (photo) → location (pin) → details (note) → analysing → result. */
export default function ReportLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.ground } }}>
      <Stack.Screen name="camera" options={{ contentStyle: { backgroundColor: '#000' } }} />
      <Stack.Screen name="location" options={{ contentStyle: { backgroundColor: Colors.surface } }} />
      <Stack.Screen name="details" />
      <Stack.Screen name="analyzing" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="result" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
