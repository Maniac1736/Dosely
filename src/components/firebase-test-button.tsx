// TEMPORARY: checks the Firebase connection. Remove once real Firestore data is wired up.
import { FirebaseError } from 'firebase/app';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { db } from '@/lib/firebase';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type Result = { ok: true; message: string } | { ok: false; message: string };

/** addDoc waits for the server, which never answers when offline, so give up eventually. */
const TIMEOUT_MS = 15000;

export function FirebaseTestButton() {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const runTest = async () => {
    setBusy(true);
    setResult(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const write = addDoc(collection(db, 'test'), {
        message: 'Hello from Dosely',
        platform: Platform.OS,
        createdAt: serverTimestamp(),
      });
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`No reply from Firestore after ${TIMEOUT_MS / 1000} s.`)),
          TIMEOUT_MS
        );
      });
      const ref = await Promise.race([write, timeout]);
      setResult({ ok: true, message: `Saved test/${ref.id}` });
    } catch (error) {
      const message =
        error instanceof FirebaseError
          ? `${error.code}: ${error.message}`
          : error instanceof Error
            ? error.message
            : String(error);
      setResult({ ok: false, message });
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  };

  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        Developer check (temporary)
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={runTest}
        style={({ pressed }) => [
          styles.button,
          { borderColor: theme.tint },
          (pressed || busy) && styles.pressed,
        ]}>
        {busy ? <ActivityIndicator color={theme.tint} /> : null}
        <ThemedText type="button" themeColor="tint">
          {busy ? 'Testing…' : 'Test Firebase'}
        </ThemedText>
      </Pressable>
      {result ? (
        <ThemedText
          selectable
          accessibilityLiveRegion="polite"
          themeColor={result.ok ? 'success' : 'warning'}>
          {result.ok ? '✓ ' : '✗ '}
          {result.message}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    gap: Spacing.two,
  },
  button: {
    minHeight: MinTapTarget,
    borderRadius: Radius.medium,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});
