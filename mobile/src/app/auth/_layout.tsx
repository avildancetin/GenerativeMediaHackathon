import { Stack } from 'expo-router';

import { Colors } from '@/constants/theme';

/** Phone sign-in: number → SMS code. Presented full screen over the app. */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.ground } }} />;
}
