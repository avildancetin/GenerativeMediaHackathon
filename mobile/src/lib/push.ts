/**
 * Push notifications: the backend sends one when a municipality changes the status of an issue I
 * reported or confirmed (data `{ type: 'issue.status', issueId, status }`, see the contract). The
 * token is registered for the signed-in citizen only, right after sign-in, and removed on sign-out.
 *
 * Needs an EAS project id (`npx eas init` writes it to app.json `extra.eas.projectId`). Without
 * one, or in Expo Go on Android (no remote push there since SDK 53), registration is skipped quietly.
 * The permission is asked right after sign-in, never on first launch.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import type * as NotificationsModule from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { api } from '@/api';

import { authStore, canAct } from './auth';
import { emitLive } from './live';

const TOKEN_KEY = 'civiclens.pushToken';

/**
 * expo-notifications, loaded on first use and never at module load: this file is imported by the root
 * layout, and a native module that fails to initialise there (Expo Go on Android has no remote push)
 * must not stop the app from starting. Null where push is unavailable.
 */
let loaded: typeof NotificationsModule | null | undefined;
function notifications(): typeof NotificationsModule | null {
  if (loaded !== undefined) return loaded;
  loaded = null;
  if (Platform.OS === 'web' || (Platform.OS === 'android' && Constants.appOwnership === 'expo')) return loaded;
  try {
    const mod = require('expo-notifications') as typeof NotificationsModule;
    mod.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    loaded = mod;
  } catch (e) {
    console.info('[push] unavailable:', (e as Error).message);
  }
  return loaded;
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
  // Only signed-in citizens with a name report, so only they get notifications (anonymous = 401).
  if (!supported() || !canAct()) return;
  const Notifications = notifications();
  if (!Notifications) return;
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
    await api.registerPush(token);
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

function openFrom(response: NotificationsModule.NotificationResponse | null | undefined) {
  const data = response?.notification.request.content.data as { type?: string; issueId?: string } | undefined;
  if (data?.type === 'issue.status' && data.issueId) router.push({ pathname: '/issue/[id]', params: { id: data.issueId } });
}

/** Root layout: re-register silently at start and on sign-in; a tap on a notification opens the issue. */
export function usePushNotifications(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const Notifications = notifications();
    if (!Notifications) return;
    void registerForPush({ ask: false });
    // Register right after sign-in, once the name is set (the name step comes after the code).
    let wasActive = canAct();
    const offAuth = authStore.subscribe(() => {
      const active = canAct();
      if (active && !wasActive) void registerForPush({ ask: true });
      wasActive = active;
    });
    const sub = Notifications.addNotificationResponseReceivedListener(openFrom);
    // A status notification while the app is open: the lists behind it must show the new status too.
    const received = Notifications.addNotificationReceivedListener(() => emitLive({ type: 'resync' }));
    // Cold start from a notification tap.
    void Notifications.getLastNotificationResponseAsync().then(openFrom).catch(() => {});
    return () => {
      offAuth();
      sub.remove();
      received.remove();
    };
  }, [ready]);
}
