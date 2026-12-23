import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { currentLanguage } from '@/i18n';
import { db } from '@/lib/firebase';
import { auth } from '@/lib/firebase-auth';

import { dataErrorMessage } from './firebase-errors';
import { toFamily, toUserProfile } from './firestore-docs';
import type { Family, UserProfile } from './types';

/**
 * - loading: checking the saved login, or loading the user's profile or family
 * - signedOut: show Log in / Sign up
 * - needsFamily: logged in but not in a family yet; show Create or Join
 * - ready: show the app
 * - error: the profile or family could not be loaded
 */
export type SessionStatus = 'loading' | 'signedOut' | 'needsFamily' | 'ready' | 'error';

type Session = {
  status: SessionStatus;
  user: User | null;
  profile: UserProfile | null;
  family: Family | null;
  /** Everyone in the family, in the order they joined. Updates live. */
  members: UserProfile[];
  /** Set when status is 'error'. */
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

/** A live Firestore value, tagged with the id it was loaded for so stale values are ignored. */
type Loaded<T> = { key: string; value: T; error: string | null };

const SessionContext = createContext<Session | null>(null);

/** Knows who is logged in and keeps their profile, family and family members up to date. */
export function SessionProvider({ children }: PropsWithChildren) {
  const [authState, setAuthState] = useState<{ ready: boolean; user: User | null }>({
    ready: false,
    user: null,
  });
  useEffect(() => onAuthStateChanged(auth, (user) => setAuthState({ ready: true, user })), []);

  const user = authState.user;
  const uid = user?.uid ?? null;

  const [profileSnap, setProfileSnap] = useState<
    (Loaded<UserProfile | null> & { familyId: string | null }) | null
  >(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, 'users', uid),
      { includeMetadataChanges: true },
      (snap) =>
        setProfileSnap((prev) => {
          const value = toUserProfile(snap);
          // A new family counts only once the server has saved it on the profile. The
          // rules check the saved profile, so listening any sooner (just after creating or
          // joining a family) is refused, and a refused listener never tries again.
          const familyId =
            snap.metadata.hasPendingWrites && prev?.key === uid
              ? prev.familyId
              : snap.metadata.hasPendingWrites
                ? null
                : (value?.familyId ?? null);
          return { key: uid, value, error: null, familyId };
        }),
      (err) => setProfileSnap({ key: uid, value: null, error: dataErrorMessage(err), familyId: null })
    );
  }, [uid]);
  const profileLoaded = uid !== null && profileSnap?.key === uid;
  const profile = profileLoaded ? profileSnap.value : null;
  const familyId = profileLoaded ? profileSnap.familyId : null;

  const [familySnap, setFamilySnap] = useState<Loaded<Family | null> | null>(null);
  const [membersSnap, setMembersSnap] = useState<Loaded<UserProfile[]> | null>(null);
  useEffect(() => {
    if (!familyId) return;
    const stopFamily = onSnapshot(
      doc(db, 'families', familyId),
      (snap) => setFamilySnap({ key: familyId, value: toFamily(snap), error: null }),
      (err) => setFamilySnap({ key: familyId, value: null, error: dataErrorMessage(err) })
    );
    const stopMembers = onSnapshot(
      query(collection(db, 'users'), where('familyId', '==', familyId)),
      (snap) =>
        setMembersSnap({
          key: familyId,
          value: snap.docs.map(toUserProfile).filter((m) => m !== null),
          error: null,
        }),
      (err) => setMembersSnap({ key: familyId, value: [], error: dataErrorMessage(err) })
    );
    return () => {
      stopFamily();
      stopMembers();
    };
  }, [familyId]);
  const familyLoaded = familyId !== null && familySnap?.key === familyId;
  const family = familyLoaded ? familySnap.value : null;
  const membersLoaded = familyId !== null && membersSnap?.key === familyId;

  let status: SessionStatus;
  let error: string | null = null;
  if (!authState.ready) status = 'loading';
  else if (!user) status = 'signedOut';
  else if (!profileLoaded) status = 'loading';
  else if (profileSnap.error) [status, error] = ['error', profileSnap.error];
  // Saved here but not yet on the server: wait a moment rather than show "Join a family".
  else if (!familyId) status = profile?.familyId ? 'loading' : 'needsFamily';
  else if (!familyLoaded) status = 'loading';
  else if (familySnap.error) [status, error] = ['error', familySnap.error];
  // A family that no longer exists: let the user create or join another one.
  else if (!family) status = 'needsFamily';
  else status = 'ready';

  const order = family?.memberUids ?? [];
  const rank = (m: UserProfile) => {
    const i = order.indexOf(m.uid);
    return i === -1 ? order.length : i;
  };
  const members =
    membersLoaded && !membersSnap.error
      ? [...membersSnap.value].sort((a, b) => rank(a) - rank(b))
      : profile
        ? [profile]
        : [];

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUp = async (name: string, email: string, password: string) => {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(credential.user, { displayName: name });
    const newProfile: Omit<UserProfile, 'uid' | 'graceMinutes'> = {
      name,
      familyId: null,
      allergies: [],
      flaggedMedicines: [],
      // The language chosen on this phone goes with the new account.
      language: currentLanguage(),
    };
    await setDoc(doc(db, 'users', credential.user.uid), newProfile);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <SessionContext
      value={{ status, user, profile, family, members, error, signIn, signUp, signOut }}>
      {children}
    </SessionContext>
  );
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return session;
}
