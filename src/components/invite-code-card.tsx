import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { FontSizes, Fonts, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useFontScale, useShadows, useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/** The message sent with the Share button, e.g. to WhatsApp. */
export function inviteMessage(code: string): string {
  return `Join our family on Dosely with code ${code}`;
}

type InviteCodeCardProps = {
  code: string;
  /** False inside the Invite popup, which has its own border. */
  bordered?: boolean;
};

/** The family's invite code, large and easy to read out, with Copy and Share buttons. */
export function InviteCodeCard({ code, bordered = true }: InviteCodeCardProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const scale = useFontScale();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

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

  // Opens the system share sheet (WhatsApp, SMS, email...).
  const share = async () => {
    setShareNote(null);
    try {
      await Share.share({ message: inviteMessage(code) });
    } catch {
      // Some browsers cannot share. Copy the message instead so it can be pasted.
      try {
        await Clipboard.setStringAsync(inviteMessage(code));
        setShareNote('Sharing is not available here, so the invite message was copied. Paste it into WhatsApp or a text message.');
      } catch {
        setShareNote('Could not share. Please read the code out or write it down.');
      }
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.tint, boxShadow: shadows.card },
        !bordered && styles.unbordered,
      ]}>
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
          style={[
            styles.code,
            {
              color: theme.text,
              backgroundColor: theme.tintSoft,
              fontSize: FontSizes.display.fontSize * scale,
              lineHeight: FontSizes.display.lineHeight * scale,
            },
          ]}>
          {code}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Invite code copied' : 'Copy invite code'}
          onPress={copy}
          style={({ pressed }) => [
            styles.copyButton,
            { backgroundColor: copied ? theme.success : theme.primary },
            pressed && styles.pressed,
          ]}>
          <Icon name={copied ? 'check' : 'copy'} size={26} color={theme.onPrimary} />
          <ThemedText type="button" themeColor="onPrimary">
            {copied ? 'Copied' : 'Copy'}
          </ThemedText>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share invite code"
        accessibilityHint="Opens the share sheet, for example to send it on WhatsApp"
        onPress={share}
        style={({ pressed }) => [
          styles.shareButton,
          { borderColor: theme.tint },
          pressed && styles.pressed,
        ]}>
        <Icon name="share" size={26} color={theme.tint} />
        <ThemedText type="button" themeColor="tint">
          Share invite
        </ThemedText>
      </Pressable>

      {shareNote ? (
        <ThemedText type="small" themeColor="textSecondary">
          {shareNote}
        </ThemedText>
      ) : null}

      {copyFailed ? (
        <ThemedText type="small" themeColor="dangerText">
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
  unbordered: {
    borderWidth: 0,
    padding: 0,
    boxShadow: undefined,
  },
  shareButton: {
    minHeight: MinTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
    borderWidth: 2,
    marginTop: Spacing.one,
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
