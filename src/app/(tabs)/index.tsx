import { DoseSections } from '@/components/dose-sections';
import { Screen } from '@/components/screen';
import { useCurrentUser } from '@/data/current-user';
import { useDoses } from '@/data/dose-store';
import { formatToday } from '@/data/format';
import { dosesForMember } from '@/data/queries';
import { useNow } from '@/hooks/use-now';

/** The current user's own doses for today, with Taken / Skip / Undo. */
export default function TodayScreen() {
  const now = useNow();
  const me = useCurrentUser();
  const { doses } = useDoses();

  const myDoses = me.sampleMemberId ? dosesForMember(doses, me.sampleMemberId) : [];
  const takenCount = myDoses.filter((d) => d.status === 'taken').length;

  return (
    <Screen title="Today" subtitle={`${formatToday()} · ${takenCount} of ${myDoses.length} taken`}>
      <DoseSections doses={myDoses} now={now} />
    </Screen>
  );
}
