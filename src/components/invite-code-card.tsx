import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FontSizes, Radius, Spacing } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';
import type { TFunction } from '@/i18n';

import { Button } from './button';
import { Card } from './card';
import { ThemedText } from './themed-text';

/** The message sent with the Share button, e.g. to WhatsApp. */
export function inviteMessage(t: TFunction, code: string): string {
  return t('invite.message', { code });
}

type InviteCodeCardProps = {
  code: string;
  /** False inside the Invite sheet, which is its own surface. */
  bordered?: boolean;
};

/** The family's invite code, large and easy to read out, with Copy and Share buttons. */
export function InviteCodeCard({ code, bordered = true }: InviteCodeCardProps) {
  const { t } = useTranslation();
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
      await Share.share({ message: inviteMessage(t, code) });
    } catch {
      // Some browsers cannot share. Copy the message instead so it can be pasted.
      try {
        await Clipboard.setStringAsync(inviteMessage(t, code));
        setShareNote(t('invite.shareCopied'));
      } catch {
        setShareNote(t('invite.shareFailed'));
      }
    }
  };

  const body = (
    <>
      <ThemedText type="section" accessibilityRole="header">
        {t('invite.title')}
      </ThemedText>
      <ThemedText themeColor="textSecondary">
        {t('invite.howTo')}
      </ThemedText>

      <View style={[styles.codeBox, { backgroundColor: theme.tintSoft }]}>
        <ThemedText
          type="title"
          selectable
          accessibilityLabel={t('invite.codeLabel', { code: code.split('').join(' ') })}
          style={[
            styles.code,
            {
              fontSize: FontSizes.code.fontSize * scale,
              lineHeight: FontSizes.code.lineHeight * scale,
            },
          ]}>
          {code}
        </ThemedText>
      </View>

      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button
            label={copied ? t('invite.copied') : t('invite.copy')}
            icon={copied ? 'check' : 'copy'}
            size="medium"
            accessibilityLabel={copied ? t('invite.codeCopied') : t('invite.copyCode')}
            onPress={copy}
          />
        </View>
        <View style={styles.flex}>
          <Button
            label={t('invite.share')}
            icon="share"
            variant="secondary"
            size="medium"
            accessibilityLabel={t('invite.shareCode')}
            accessibilityHint={t('invite.shareHint')}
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
          {t('invite.copyFailed')}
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
    borderRadius: Radius.input,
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
