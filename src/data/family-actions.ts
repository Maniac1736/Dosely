import { arrayUnion, collection, deleteField, doc, getDoc, writeBatch } from 'firebase/firestore';

import { db } from '@/lib/firebase';

import { generateInviteCode, isValidInviteCode, normalizeInviteCode } from './invite-code';

/**
 * The user's own fields written when they create or join a family. "relation" is no longer
 * used; it is removed from older profiles because the rules no longer allow it.
 */
function userFields(userName: string, familyId: string) {
  const fields = { familyId, relation: deleteField() };
  return userName ? { ...fields, name: userName } : fields;
}

/** Picks a code nobody uses yet. A clash is very unlikely (32^6 ≈ 1 billion codes). */
async function unusedInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInviteCode();
    const existing = await getDoc(doc(db, 'inviteCodes', code));
    if (!existing.exists()) return code;
  }
  throw new Error('Could not make a new invite code. Please try again.');
}

/**
 * Creates families/{id} with the user as its only member, reserves inviteCodes/{code},
 * and sets the user's familyId, all in one batch so it either fully works or not at all.
 */
export async function createFamily(uid: string, userName: string, familyName: string) {
  const name = familyName.trim();
  if (!name) throw new Error('Please enter a name for your family.');

  const code = await unusedInviteCode();
  const familyRef = doc(collection(db, 'families'));

  const batch = writeBatch(db);
  batch.set(familyRef, { name, inviteCode: code, memberUids: [uid], createdBy: uid });
  batch.set(doc(db, 'inviteCodes', code), { familyId: familyRef.id });
  batch.set(doc(db, 'users', uid), userFields(userName, familyRef.id), { merge: true });
  await batch.commit();
}

/**
 * Looks up the code, adds the user's own uid to the family's memberUids and sets the
 * user's familyId, in one batch. The rules allow nothing else from non-creators.
 */
export async function joinFamily(uid: string, userName: string, typedCode: string) {
  const code = normalizeInviteCode(typedCode);
  if (!isValidInviteCode(code)) {
    throw new Error('Invite codes have 6 letters and numbers, like K7P2QX. Please check it.');
  }

  const invite = await getDoc(doc(db, 'inviteCodes', code));
  const familyId = invite.exists() ? invite.data().familyId : null;
  if (typeof familyId !== 'string' || !familyId) {
    throw new Error(`No family uses the code ${code}. Please check it and try again.`);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyId), { memberUids: arrayUnion(uid) });
  batch.set(doc(db, 'users', uid), userFields(userName, familyId), { merge: true });
  await batch.commit();
}
