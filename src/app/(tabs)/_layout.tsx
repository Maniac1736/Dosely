import AppTabs from '@/components/app-tabs';
import { DoseProvider } from '@/data/dose-store';

/** The four main tabs. Only shown to logged-in users who are in a family. */
export default function TabsLayout() {
  return (
    <DoseProvider>
      <AppTabs />
    </DoseProvider>
  );
}
