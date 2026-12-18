import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { FontSizes, Radius, Spacing } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { ThemedText } from './themed-text';

/** The message sent with the Share button, e.g. to WhatsApp. */
export function inviteMessage(code: string): string {
  return `Join our family on Dosely with code ${code}`;
}

type InviteCodeCardProps = {
  code: string;
  /** False inside the Invite sheet, which is its own surface. */
  bordered?: boolean;
};

/** The family's invite code, large and easy to read out, with Copy and Share buttons. */
export function InviteCodeCard({ code, bordered = true }: InviteCodeCardProps) {
  const theme = useTheme();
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

  const body = (
    <>
      <ThemedText type="section" accessibilityRole="header">
        Invite your family
      </ThemedText>
      <ThemedText themeColor="textSecondary">
        They sign up in Dosely, choose “Join a family” and type this code:
      </ThemedText>

      <View style={[styles.codeBox, { backgroundColor: theme.tintSoft }]}>
        <ThemedText
          type="title"
          selectable
          accessibilityLabel={`Invite code: ${code.split('').join(' ')}`}
          style={[
            styles.code,
            {
              fontSize: FontSizes.display.fontSize * scale,
              lineHeight: FontSizes.display.lineHeight * scale,
            },
          ]}>
          {code}
        </ThemedText>
      </View>

      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button
            label={copied ? 'Copied' : 'Copy'}
            icon={copied ? 'check' : 'copy'}
            accessibilityLabel={copied ? 'Invite code copied' : 'Copy invite code'}
            onPress={copy}
          />
        </View>
        <View style={styles.flex}>
          <Button
            label="Share"
            icon="share"
            variant="secondary"
            accessibilityLabel="Share invite code"
            accessibilityHint="Opens the share sheet, for example to send it on WhatsApp"
            onPress={share}
          />
        </View>
      </View>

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
    </>
  );

  if (!bordered) return <View style={styles.plain}>{body}</View>;
  return <Card style={styles.card}>{body}</Card>;
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.twoHalf,
  },
  plain: {
    gap: Spacing.twoHalf,
  },
  codeBox: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
    marginTop: Spacing.one,
  },
  code: {
    letterSpacing: 8,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
