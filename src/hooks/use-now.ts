import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const MINUTE = 60_000;

/**
 * The current time in ms, updated at the start of every minute (and when the app comes
 * back to the foreground), so time-based statuses change on time without a refresh.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    let interval: ReturnType<typeof setInterval> | undefined;

    // Line up with the minute boundary, since dose times are whole minutes.
    const timeout = setTimeout(() => {
      tick();
      interval = setInterval(tick, MINUTE);
    }, MINUTE - (Date.now() % MINUTE));

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  return now;
}
