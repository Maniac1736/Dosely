import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose } from '@/data/types';

import { Button } from './button';
import { SkipSheet } from './skip-sheet';
import { useToast } from './toast';

/**
 * "Add a reason" on a dose skipped without one (e.g. from a reminder's Skip), for its owner.
 * Opens the skip-reason sheet and saves the reason to the dose's log, which stays skipped.
 */
export function AddSkipReason({ dose }: { dose: Dose }) {
  const { t } = useTranslation();
  const { setDoseStatus } = useFamilyData();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const save = async (skip: SkipDetails | null) => {
    setOpen(false);
    if (!skip) return;
    try {
      await setDoseStatus(dose, 'skipped', skip);
    } catch (e) {
      toast(dataErrorMessage(e));
    }
  };

  return (
    <>
      <Button
        label={t('skip.addReason')}
        icon="add"
        variant="secondary"
        size="small"
        accessibilityLabel={t('skip.addReasonLabel', { medicine: dose.medicine.name })}
        onPress={() => setOpen(true)}
      />
      <SkipSheet
        dose={open ? dose : null}
        addingReason
        onClose={() => setOpen(false)}
        onSkip={(_, skip) => save(skip)}
      />
    </>
  );
}
