/**
 * Dosely has no deep links: a tap on a reminder goes through the notification response
 * listener (see data/notification-responses), never through a URL. So whatever link the
 * system hands over (a stray dosely:// link, or a launch Android started for a tapped
 * notification) opens the app on Today at start-up, and leaves the current screen alone
 * while the app runs, instead of showing "Unmatched route".
 */
export function redirectSystemPath({ initial }: { path: string; initial: boolean }): string | null {
  return initial ? '/' : null;
}
