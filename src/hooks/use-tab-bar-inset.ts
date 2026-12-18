import { createContext, use } from 'react';

/**
 * How much room the floating tab bar takes at the bottom of the screen (its height, its
 * gap and the phone's bottom inset). 0 outside the tabs, e.g. in Settings or a modal.
 */
export const TabBarInsetContext = createContext(0);

export function useTabBarInset(): number {
  return use(TabBarInsetContext);
}
