import { createContext, use, useState, type PropsWithChildren } from 'react';

import { getMember } from './queries';
import type { Member } from './types';

/** Who is using the app until login exists. Login will call setCurrentUserId instead. */
export const DEFAULT_CURRENT_USER_ID = 'me';

type CurrentUserStore = {
  currentUser: Member;
  setCurrentUserId: (memberId: string) => void;
};

const CurrentUserContext = createContext<CurrentUserStore | null>(null);

/** The single place that knows who is signed in. */
export function CurrentUserProvider({ children }: PropsWithChildren) {
  const [currentUserId, setCurrentUserId] = useState(DEFAULT_CURRENT_USER_ID);
  const currentUser = getMember(currentUserId);
  if (!currentUser) {
    throw new Error(`Unknown current user: ${currentUserId}`);
  }

  return (
    <CurrentUserContext value={{ currentUser, setCurrentUserId }}>{children}</CurrentUserContext>
  );
}

export function useCurrentUser(): CurrentUserStore {
  const store = use(CurrentUserContext);
  if (!store) {
    throw new Error('useCurrentUser must be used inside <CurrentUserProvider>');
  }
  return store;
}
