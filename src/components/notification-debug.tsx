import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  clearNotificationDebug,
  onNotificationDebugChange,
  readNotificationDebug,
  runtimeDescription,
  type NotificationDebugEntry,
} from '@/lib/notification-debug';
import { notificationsSupported } from '@/lib/notifications';

/**
 * Development builds only (Settings shows it under __DEV__): where the app runs, the
 * notification buttons the phone has registered, and every notification response with
 * what handling it did, newest first. English only, like the Testing page.
 */
export function NotificationDebugSection() {
  const theme = useTheme();
  const [entries, setEntries] = useState<NotificationDebugEntry[]>([]);
  const [categories, setCategories] = useState<string>(notificationsSupported ? '…' : 'none (web)');

  const refresh = useCallback(() => {
    readNotificationDebug()
      .then(setEntries)
      .catch(() => {});
    if (!notificationsSupported) return;
    Notifications.getNotificationCategoriesAsync()
      .then((list) =>
        setCategories(
          list.length === 0
            ? 'none registered'
            : list
                .map((c) => {
                  const actions = c.actions.map(
                    (a) => `${a.identifier}${a.options?.opensAppToForeground ? ' (opens app)' : ''}`
                  );
                  return `${c.identifier}: ${actions.join(', ')}`;
                })
                .join('\n')
        )
      )
      .catch((e: unknown) => setCategories(`could not read: ${String(e)}`));
  }, []);

  useEffect(() => {
    refresh();
    const unsubscribe = onNotificationDebugChange(refresh);
    // Taps handled by Android's background task are written while the app is away.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [refresh]);

  return (
    <SettingsSection
      icon="bell"
      title="Notification debug"
      action={
        entries.length > 0 ? (
          <Button label="Clear" variant="text" size="medium"
            fit onPress={clearNotificationDebug} />
        ) : null
      }>
      <ThemedText type="small" themeColor="textSecondary">
        {runtimeDescription()}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Categories:{'\n'}
        {categories}
      </ThemedText>
      {entries.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No notification responses yet. Tap a reminder or one of its buttons.
        </ThemedText>
      ) : (
        entries.map((entry, i) => (
          <View
            key={`${entry.at}-${i}`}
            style={[styles.entry, { borderTopColor: theme.border }]}
            accessible>
            <ThemedText type="smallBold">
              {new Date(entry.at).toLocaleString()} · {entry.appState}
            </ThemedText>
            <ThemedText type="small">Result: {entry.result}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              action: {entry.actionIdentifier}
              {'\n'}id: {entry.notificationId}
              {'\n'}category: {entry.categoryIdentifier ?? 'none'}
              {'\n'}data: {entry.data}
            </ThemedText>
          </View>
        ))
      )}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  entry: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
});
