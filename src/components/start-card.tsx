import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './button';
import { Card } from './card';
import { DoneMedallion, PrescriptionArt } from './illustrations';
import { ThemedText } from './themed-text';

type StartCardProps = {
  /** new: nothing added yet. finished: every course has ended. */
  kind: 'new' | 'finished';
  onAdd: () => void;
  /** Opens History; shown for finished courses only. */
  onSeeHistory: () => void;
};

const COPY = {
  new: {
    title: 'Add your first prescription',
    body: "Take a photo or type it in. We'll remind you when each dose is due.",
  },
  finished: {
    title: 'All your courses are done',
    body: 'Add a new prescription when your doctor gives you one.',
  },
} as const;

/**
 * Today with no medicine being taken: one big card in place of the tiles and list, with
 * an illustration, what to do, a big Add prescription button and, once courses have
 * ended, a link to History.
 */
export function StartCard({ kind, onAdd, onSeeHistory }: StartCardProps) {
  const copy = COPY[kind];

  return (
    <Card style={styles.card}>
      {kind === 'new' ? <PrescriptionArt size={180} /> : <DoneMedallion size={170} />}
      <ThemedText type="title" accessibilityRole="header" style={styles.center}>
        {copy.title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={[styles.center, styles.body]}>
        {copy.body}
      </ThemedText>
      <View style={styles.actions}>
        <Button label="Add prescription" icon="add" onPress={onAdd} />
        {kind === 'finished' ? (
          <Button label="See your history" variant="text" onPress={onSeeHistory} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.gutter,
  },
  center: {
    textAlign: 'center',
  },
  body: {
    maxWidth: 320,
  },
  actions: {
    alignSelf: 'stretch',
    gap: Spacing.one,
    marginTop: Spacing.three,
  },
});
