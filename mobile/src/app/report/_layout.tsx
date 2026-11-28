import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';

/** The report flow: form → analysing → result. Presented full screen from anywhere. */
export default function ReportLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.ground } }}>
      <Stack.Screen name="camera" options={{ contentStyle: { backgroundColor: '#000' } }} />
      <Stack.Screen name="index" />
      <Stack.Screen name="analyzing" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="result" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
