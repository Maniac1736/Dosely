import { useTranslation } from 'react-i18next';

import { formatTime } from '@/data/format';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose } from '@/data/types';

import { BottomSheet } from './bottom-sheet';
import { SkipReasonChoices } from './skip-reason-choices';
import { ThemedText } from './themed-text';

/**
 * The skip-reason choices for one dose in a sheet. With `addingReason`, for a dose already
 * skipped without one (e.g. from a reminder's Skip): it asks why it was skipped.
 */
export function SkipSheet({
  dose,
  onSkip,
  onClose,
  addingReason = false,
}: {
  dose: Dose | null;
  onSkip: (dose: Dose, skip: SkipDetails | null) => void;
  onClose: () => void;
  addingReason?: boolean;
}) {
  const { t } = useTranslation();
  if (!dose) return null;
  const title = [dose.medicine.name, dose.amount].filter(Boolean).join(' ');

  return (
    <BottomSheet
      visible
      onClose={onClose}
      closeLabel={addingReason ? t('common.cancel') : t('skip.keepPending', { medicine: dose.medicine.name })}>
      <ThemedText type="section" accessibilityRole="header">
        {t(addingReason ? 'skip.addReasonTitle' : 'skip.sheetTitle', {
          title,
          time: formatTime(t, dose.scheduledAt),
        })}
      </ThemedText>
      <SkipReasonChoices
        medicineName={dose.medicine.name}
        onCancel={onClose}
        onSkip={(skip) => onSkip(dose, skip)}
        addingReason={addingReason}
      />
    </BottomSheet>
  );
}
