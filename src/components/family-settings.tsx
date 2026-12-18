import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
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

type Step =
  | { kind: 'idle' }
  | { kind: 'code' }
  | { kind: 'confirmSwitch'; to: Family }
  | { kind: 'confirmLeave' }
  | { kind: 'moving'; done: number; total: number };

/**
 * The Family section of Settings: the current family, "Switch to another family" (join
 * another with a code, taking your data along) and "Leave family".
 */
export function FamilySettings() {
  const me = useCurrentUser();
  const { family, members } = useSession();
  const { nicknames } = useFamilyData();

  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [code, setCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [switchedTo, setSwitchedTo] = useState<string | null>(null);

  if (!family) return null;
  const familyName = family.name || 'your family';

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
        setError(`That is the code for ${familyName}, the family you are already in.`);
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
      setSwitchedTo(to.name || 'the new family');
      setStep({ kind: 'idle' });
    } catch (e) {
      setStep({ kind: 'confirmSwitch', to });
      setError(
        `The switch did not finish. ${dataErrorMessage(e)} Nothing is lost: anything not moved ` +
          `yet is still in ${from}. Tap "Yes, switch" again to finish.`
      );
    }
  };

  const runLeave = async () => {
    go({ kind: 'moving', done: 0, total: 0 });
    try {
      // Afterwards the user has no family, so the app shows the Create / Join screen.
      await leaveFamily(me.uid, family.id, onProgress);
    } catch (e) {
      setStep({ kind: 'confirmLeave' });
      setError(
        `Leaving did not finish. ${dataErrorMessage(e)} Nothing is lost: anything not moved ` +
          `yet is still in ${familyName}. Tap "Yes, leave" again to finish.`
      );
    }
  };

  // What happens to the family itself when I go.
  const successorUid = nextCreator(family, me.uid);
  const successor = members.find((m) => m.uid === successorUid);
  const familyNote = !successorUid
    ? `You are the only member, so ${familyName} and its invite code will be deleted.`
    : family.createdBy === me.uid
      ? `You created ${familyName}, so ${successor ? memberLabel(successor, nicknames).title : 'the next member'} will look after it from now on.`
      : null;

  if (step.kind === 'moving') {
    return (
      <View style={styles.moving} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" />
        <ThemedText type="defaultBold">Moving your data…</ThemedText>
        <ThemedText themeColor="textSecondary">
          {step.total > 0 ? `${step.done} of ${step.total} done. ` : ''}Keep Dosely open until
          this finishes.
        </ThemedText>
      </View>
    );
  }

  if (step.kind === 'code') {
    return (
      <>
        <TextField
          label="Invite code of the new family"
          hint={`${INVITE_CODE_LENGTH} letters and numbers, from their Family tab`}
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
        <BigButton label="Continue" loading={lookingUp} onPress={lookUp} />
        <BigButton
          label="Cancel"
          variant="secondary"
          disabled={lookingUp}
          onPress={() => go({ kind: 'idle' })}
        />
      </>
    );
  }

  if (step.kind === 'confirmSwitch') {
    const toName = step.to.name || 'the new family';
    return (
      <>
        <ThemedText type="defaultBold">
          Join {toName}? Your medicines, prescriptions and history will move with you. You&apos;ll
          leave {familyName}.
        </ThemedText>
        {familyNote ? <ThemedText themeColor="textSecondary">{familyNote}</ThemedText> : null}
        <FormError message={error} />
        <BigButton label={`Yes, switch to ${toName}`} onPress={() => runSwitch(step.to)} />
        <BigButton label="Cancel" variant="secondary" onPress={() => go({ kind: 'idle' })} />
      </>
    );
  }

  if (step.kind === 'confirmLeave') {
    return (
      <>
        <ThemedText type="defaultBold">
          Leave {familyName}? Your medicines and history stay with you and will move to the next
          family you create or join.
        </ThemedText>
        {familyNote ? <ThemedText themeColor="textSecondary">{familyNote}</ThemedText> : null}
        <FormError message={error} />
        <BigButton label="Yes, leave family" variant="danger" onPress={runLeave} />
        <BigButton label="Cancel" variant="secondary" onPress={() => go({ kind: 'idle' })} />
      </>
    );
  }

  return (
    <>
      <CurrentFamily name={familyName} memberCount={family.memberUids.length} />
      {switchedTo ? (
        <ThemedText themeColor="successText">
          You are now in {switchedTo}. Your medicines and history moved with you.
        </ThemedText>
      ) : null}
      <BigButton
        label="Switch to another family"
        variant="secondary"
        accessibilityHint="Join another family with its invite code. Your data moves with you."
        onPress={() => {
          setSwitchedTo(null);
          go({ kind: 'code' });
        }}
      />
      <BigButton
        label="Leave family"
        variant="danger"
        onPress={() => {
          setSwitchedTo(null);
          go({ kind: 'confirmLeave' });
        }}
      />
    </>
  );
}

function CurrentFamily({ name, memberCount }: { name: string; memberCount: number }) {
  return (
    <View style={styles.current}>
      <ThemedText type="small" themeColor="textSecondary">
        You are in
      </ThemedText>
      <ThemedText type="defaultBold">{name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {memberCount === 1 ? 'Just you so far' : `${memberCount} members`}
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
