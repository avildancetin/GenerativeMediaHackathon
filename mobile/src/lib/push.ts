/**
 * Push notifications: the backend sends one when a municipality changes the status of an issue I
 * reported (data `{ type: 'issue.status', issueId, status }`, see the contract). The token is tied to
 * the device id while anonymous and to the account once signed in.
 *
 * Needs an EAS project id (`npx eas init` writes it to app.json `extra.eas.projectId`). Without
 * one, or in Expo Go on Android (no remote push there since SDK 53), registration is skipped quietly.
 * The permission is not asked on first launch: only after the first report or after signing in.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { api } from '@/api';

import { authStore, getActiveReporterId } from './auth';

const TOKEN_KEY = 'civiclens.pushToken';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

function supported(): boolean {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  if (Platform.OS === 'android' && Constants.appOwnership === 'expo') return false;
  return !!projectId();
}

/**
 * Registers this device for status notifications. `ask` = may show the system permission prompt
 * (after a report or sign-in); otherwise only registers when permission was already given.
 */
export async function registerForPush({ ask }: { ask: boolean }): Promise<void> {
  if (!supported()) return;
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      if (!ask) return;
      status = (await Notifications.requestPermissionsAsync()).status;
      if (status !== 'granted') return;
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Durum bildirimleri', importance: Notifications.AndroidImportance.HIGH });
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    await api.registerPush(token, await getActiveReporterId());
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch (e) {
    console.info('[push] not registered:', (e as Error).message);
  }
}

/** On sign-out: the account should stop getting this device's notifications. */
export async function unregisterPush(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) await api.unregisterPush(token);
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    /* not fatal */
  }
}

function openFrom(response: Notifications.NotificationResponse | null | undefined) {
  const data = response?.notification.request.content.data as { type?: string; issueId?: string } | undefined;
  if (data?.type === 'issue.status' && data.issueId) router.push({ pathname: '/issue/[id]', params: { id: data.issueId } });
}

/** Root layout: re-register silently at start and on sign-in; a tap on a notification opens the issue. */
export function usePushNotifications(ready: boolean) {
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    void registerForPush({ ask: false });
    let lastUser = authStore.get()?.user.id ?? null;
    const offAuth = authStore.subscribe(() => {
      const user = authStore.get()?.user.id ?? null;
      if (user && user !== lastUser) void registerForPush({ ask: true }); // moves the token to the account
      lastUser = user;
    });
    const sub = Notifications.addNotificationResponseReceivedListener(openFrom);
    // Cold start from a notification tap.
    void Notifications.getLastNotificationResponseAsync().then(openFrom);
    return () => {
      offAuth();
      sub.remove();
    };
  }, [ready]);
}
