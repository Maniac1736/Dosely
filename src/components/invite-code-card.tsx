import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Fonts, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/** The family's invite code, large and easy to read out, with a Copy button. */
export function InviteCodeCard({ code }: { code: string }) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  // "Copied" goes back to "Copy" after a few seconds.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(code);
      setCopyFailed(false);
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.tint }]}>
      <ThemedText type="subtitle" accessibilityRole="header">
        Invite your family
      </ThemedText>
      <ThemedText themeColor="textSecondary">
        They sign up in Dosely, choose “Join a family” and type this code:
      </ThemedText>

      <View style={styles.codeRow}>
        <ThemedText
          selectable
          accessibilityLabel={`Invite code: ${code.split('').join(' ')}`}
          style={[styles.code, { color: theme.text, backgroundColor: theme.tintSoft }]}>
          {code}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Invite code copied' : 'Copy invite code'}
          onPress={copy}
          style={({ pressed }) => [
            styles.copyButton,
            { backgroundColor: copied ? theme.success : theme.tint },
            pressed && styles.pressed,
          ]}>
          <Icon name={copied ? 'check' : 'copy'} size={26} color={theme.onTint} />
          <ThemedText type="button" themeColor="onTint">
            {copied ? 'Copied' : 'Copy'}
          </ThemedText>
        </Pressable>
      </View>

      {copyFailed ? (
        <ThemedText type="small" themeColor="danger">
          Could not copy. Please read the code out or write it down.
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 2,
    gap: Spacing.two,
  },
  codeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  code: {
    fontFamily: Fonts?.mono,
    fontSize: 36,
    lineHeight: 44,
    fontWeight: 700,
    letterSpacing: 6,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  copyButton: {
    minHeight: MinTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
  },
  pressed: {
    opacity: 0.7,
  },
});
