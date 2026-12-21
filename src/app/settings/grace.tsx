import { useState } from "react";

import { ChoiceButtons } from "@/components/choice-buttons";
import { FormError } from "@/components/form-error";
import { Screen } from "@/components/screen";
import { SettingsSection } from "@/components/settings-parts";
import { ThemedText } from "@/components/themed-text";
import { useCurrentUser } from "@/data/current-user";
import {
  GRACE_OPTIONS,
  isGraceMinutes,
  type GraceMinutes,
} from "@/data/dose-status";
import { dataErrorMessage } from "@/data/firebase-errors";
import { saveGraceMinutes } from "@/data/profile-actions";

const GRACE_CHOICES = GRACE_OPTIONS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}));

/** How long after its time a dose waits before it counts as missed. Saved to my account. */
export default function GraceScreen() {
  const me = useCurrentUser();

  // Shown straight away while the save is on its way; undone if it fails.
  const [pending, setPending] = useState<GraceMinutes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const grace = pending ?? me.graceMinutes;

  const change = async (value: string) => {
    const minutes = Number(value);
    if (!isGraceMinutes(minutes) || minutes === grace) return;
    setError(null);
    setPending(minutes);
    try {
      await saveGraceMinutes(me.uid, minutes);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setPending(null);
    }
  };

  return (
    <Screen
      title="Missed-dose grace period"
      back={{ label: "Settings", fallbackHref: "/settings" }}
    >
      <SettingsSection icon="timer" title="Grace period">
        <ChoiceButtons
          label="Wait before marking a dose missed"
          options={GRACE_CHOICES}
          value={String(grace)}
          onChange={change}
        />
        <ThemedText type="small" themeColor="textSecondary">
          A dose not taken this long after its time turns red for you and your
          family.
        </ThemedText>
        <FormError message={error} />
      </SettingsSection>
    </Screen>
  );
}
