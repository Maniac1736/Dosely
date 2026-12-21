import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import {
  findFamilyByCode,
  leaveFamily,
  nextCreator,
  switchFamily,
  type MoveProgress,
} from '@/data/family-actions';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { INVITE_CODE_LENGTH, normalizeInviteCode } from '@/data/invite-code';
import { memberLabel } from '@/data/member-names';
import { useSession } from '@/data/session';
import type { Family } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

type Step =
  | { kind: 'idle' }
  | { kind: 'code' }
  | { kind: 'confirmSwitch'; to: Family }
  | { kind: 'confirmLeave' }
  | { kind: 'moving'; done: number; total: number };

/**
 * Family tab → ⋯ → Edit family: the current family, "Switch to another family" (join another
 * with a code, taking your data along) and "Leave family".
 */
export function FamilySettings() {
  const { t } = useTranslation();
  const theme = useTheme();
  const me = useCurrentUser();
  const { family, members } = useSession();
  const { nicknames } = useFamilyData();

  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [code, setCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [switchedTo, setSwitchedTo] = useState<string | null>(null);

  if (!family) return null;
  const familyName = family.name || t('familySettings.yourFamily');

  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const onProgress: MoveProgress = ({ done, total }) => setStep({ kind: 'moving', done, total });

  const lookUp = async () => {
    setError(null);
    setLookingUp(true);
    try {
      const to = await findFamilyByCode(code);
      if (to.id === family.id) {
        setError(t('familySettings.sameFamily', { family: familyName }));
      } else {
        setStep({ kind: 'confirmSwitch', to });
      }
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setLookingUp(false);
    }
  };

  const runSwitch = async (to: Family) => {
    const from = familyName;
    setSwitchedTo(null);
    go({ kind: 'moving', done: 0, total: 0 });
    try {
      await switchFamily(me.uid, family.id, to, onProgress);
      setCode('');
      setSwitchedTo(to.name || t('familySettings.theNewFamily'));
      setStep({ kind: 'idle' });
    } catch (e) {
      setStep({ kind: 'confirmSwitch', to });
      setError(t('familySettings.switchFailed', { error: dataErrorMessage(e), family: from }));
    }
  };

  const runLeave = async () => {
    go({ kind: 'moving', done: 0, total: 0 });
    try {
      // Afterwards the user has no family, so the app shows the Create / Join screen.
      await leaveFamily(me.uid, family.id, onProgress);
    } catch (e) {
      setStep({ kind: 'confirmLeave' });
      setError(t('familySettings.leaveFailed', { error: dataErrorMessage(e), family: familyName }));
    }
  };

  // What happens to the family itself when I go.
  const successorUid = nextCreator(family, me.uid);
  const successor = members.find((m) => m.uid === successorUid);
  const familyNote = !successorUid
    ? t('familySettings.onlyMember', { family: familyName })
    : family.createdBy === me.uid
      ? t('familySettings.successor', {
          family: familyName,
          name: successor ? memberLabel(t, successor, nicknames).title : t('familySettings.nextMember'),
        })
      : null;

  if (step.kind === 'moving') {
    return (
      <View style={styles.moving} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={theme.tint} />
        <ThemedText type="defaultBold">{t('familySettings.moving')}</ThemedText>
        <ThemedText themeColor="textSecondary">
          {step.total > 0
            ? t('familySettings.movingProgress', { done: step.done, total: step.total })
            : t('familySettings.keepOpen')}
        </ThemedText>
      </View>
    );
  }

  if (step.kind === 'code') {
    return (
      <>
        <TextField
          label={t('familySettings.codeLabel')}
          hint={t('familySettings.codeHint', { count: INVITE_CODE_LENGTH })}
          value={code}
          onChangeText={(text) => setCode(normalizeInviteCode(text).slice(0, INVITE_CODE_LENGTH))}
          placeholder="K7P2QX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={lookUp}
        />
        <FormError message={error} />
        <Button label={t('common.continue')} loading={lookingUp} onPress={lookUp} />
        <Button
          label={t('common.cancel')}
          variant="secondary"
          disabled={lookingUp}
          onPress={() => go({ kind: 'idle' })}
        />
      </>
    );
  }

  if (step.kind === 'confirmSwitch') {
    const toName = step.to.name || t('familySettings.theNewFamily');
    return (
      <ConfirmDialog
        question={t('familySettings.joinQuestion', { to: toName, family: familyName })}
        detail={familyNote ?? undefined}
        confirmLabel={t('familySettings.yesSwitch', { to: toName })}
        onConfirm={() => runSwitch(step.to)}
        onCancel={() => go({ kind: 'idle' })}>
        <FormError message={error} />
      </ConfirmDialog>
    );
  }

  if (step.kind === 'confirmLeave') {
    return (
      <ConfirmDialog
        question={t('familySettings.leaveQuestion', { family: familyName })}
        detail={familyNote ?? undefined}
        confirmLabel={t('familySettings.yesLeave')}
        tone="danger"
        onConfirm={runLeave}
        onCancel={() => go({ kind: 'idle' })}>
        <FormError message={error} />
      </ConfirmDialog>
    );
  }

  return (
    <>
      <CurrentFamily name={familyName} memberCount={family.memberUids.length} />
      {switchedTo ? (
        <ThemedText themeColor="successText">
          {t('familySettings.switched', { family: switchedTo })}
        </ThemedText>
      ) : null}
      <Button
        label={t('familySettings.switch')}
        variant="secondary"
        accessibilityHint={t('familySettings.switchHint')}
        onPress={() => {
          setSwitchedTo(null);
          go({ kind: 'code' });
        }}
      />
      <Button
        label={t('familySettings.leave')}
        variant="danger"
        onPress={() => {
          setSwitchedTo(null);
          go({ kind: 'confirmLeave' });
        }}
      />
    </>
  );
}

/** The family you are in and how many members it has. */
export function CurrentFamily({ name, memberCount }: { name: string; memberCount: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.current}>
      <ThemedText type="small" themeColor="textSecondary">
        {t('familySettings.youAreIn')}
      </ThemedText>
      <ThemedText type="cardName">{name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {memberCount === 1 ? t('familySettings.justYou') : t('familySettings.members', { count: memberCount })}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  moving: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  current: {
    gap: Spacing.half,
  },
});
