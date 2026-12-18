import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';

import { hasHeldData, moveMyData, type MoveProgress } from './data-move';
import { toFamily } from './firestore-docs';
import { logStep } from './move-log';
import { generateInviteCode, isValidInviteCode, normalizeInviteCode } from './invite-code';
import type { Family } from './types';

export type { MoveProgress } from './data-move';

/**
 * The user's own fields written when they create or join a family. "relation" is no longer
 * used; it is removed from older profiles because the rules no longer allow it.
 */
function userFields(userName: string, familyId: string | null) {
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
 * Creates families/{id} with the user as its only member and reserves inviteCodes/{code}.
 * Usually the user's familyId is set in the same batch, so it either fully works or not at
 * all. If they left a family before, their held data moves in first and familyId is set last
 * (the rules only let moved data keep its old times before then).
 */
export async function createFamily(
  uid: string,
  userName: string,
  familyName: string,
  onProgress?: MoveProgress
) {
  const name = familyName.trim();
  if (!name) throw new Error('Please enter a name for your family.');

  const held = await hasHeldData(db, uid);
  const code = await unusedInviteCode();
  const familyRef = doc(collection(db, 'families'));

  const batch = writeBatch(db);
  batch.set(familyRef, { name, inviteCode: code, memberUids: [uid], createdBy: uid });
  batch.set(doc(db, 'inviteCodes', code), { familyId: familyRef.id });
  if (!held) batch.set(doc(db, 'users', uid), userFields(userName, familyRef.id), { merge: true });
  await batch.commit();
  if (!held) return;

  await moveMyData(db, uid, 'held', { familyId: familyRef.id }, onProgress);
  await updateDoc(doc(db, 'users', uid), userFields(userName, familyRef.id));
}

/**
 * Looks up an invite code and reads that family (allowed before joining, to show its name).
 * Throws a clear message if the code is wrong.
 */
export async function findFamilyByCode(typedCode: string): Promise<Family> {
  const code = normalizeInviteCode(typedCode);
  if (!isValidInviteCode(code)) {
    throw new Error('Invite codes have 6 letters and numbers, like K7P2QX. Please check it.');
  }
  const invite = await logStep('look up invite code', [`get inviteCodes/${code}`], () =>
    getDoc(doc(db, 'inviteCodes', code))
  );
  const familyId = invite.exists() ? invite.data().familyId : null;
  const family =
    typeof familyId === 'string' && familyId
      ? toFamily(
          await logStep('read the new family (before joining)', [`get families/${familyId}`], () =>
            getDoc(doc(db, 'families', familyId))
          )
        )
      : null;
  if (!family) {
    throw new Error(`No family uses the code ${code}. Please check it and try again.`);
  }
  return family;
}

/**
 * Adds the user's own uid to the family's memberUids and sets their familyId, in one batch.
 * The rules allow nothing else from non-creators. If they left a family before, their held
 * data moves in between the two steps.
 */
export async function joinFamily(
  uid: string,
  userName: string,
  typedCode: string,
  onProgress?: MoveProgress
) {
  const family = await findFamilyByCode(typedCode);
  const held = await hasHeldData(db, uid);
  const familyRef = doc(db, 'families', family.id);
  // Already a member if an earlier try stopped part-way.
  const alreadyMember = family.memberUids.includes(uid);

  if (!held) {
    const batch = writeBatch(db);
    if (!alreadyMember) batch.update(familyRef, { memberUids: arrayUnion(uid) });
    batch.set(doc(db, 'users', uid), userFields(userName, family.id), { merge: true });
    await batch.commit();
    return;
  }

  if (!alreadyMember) {
    await logStep('join: add my uid to memberUids', [`update ${familyRef.path}`], () =>
      updateDoc(familyRef, { memberUids: arrayUnion(uid) })
    );
  }
  await moveMyData(db, uid, 'held', { familyId: family.id }, onProgress);
  await logStep('set my familyId', [`update users/${uid}`], () =>
    updateDoc(doc(db, 'users', uid), userFields(userName, family.id))
  );
}

/** Who looks after the family once its creator leaves: whoever joined next. */
export function nextCreator(family: Family, leavingUid: string): string | null {
  return family.memberUids.find((m) => m !== leavingUid) ?? null;
}

/**
 * Adds "take me out of this family" to a batch. The last member deletes the family and its
 * invite code instead; a leaving creator hands the family to the next member.
 */
async function addLeaveWrites(
  batch: WriteBatch,
  uid: string,
  familyId: string
): Promise<string[]> {
  // Read again now: someone else may have joined or left while the data was moving.
  const family = toFamily(
    await logStep('re-read the old family', [`get families/${familyId}`], () =>
      getDocFromServer(doc(db, 'families', familyId))
    )
  );
  if (!family || !family.memberUids.includes(uid)) return [];
  const familyRef = doc(db, 'families', familyId);

  const next = nextCreator(family, uid);
  if (!next) {
    batch.delete(familyRef);
    // Delete the code only if it is really there and belongs to this family: deleting a
    // missing document is refused by the rules and would fail the whole batch.
    const inviteRef = family.inviteCode ? doc(db, 'inviteCodes', family.inviteCode) : null;
    const invite = inviteRef
      ? await logStep('check the invite code', [`get ${inviteRef.path}`], () =>
          getDocFromServer(inviteRef)
        )
      : null;
    const ownInvite = invite?.exists() === true && invite.data().familyId === familyId;
    if (inviteRef && ownInvite) batch.delete(inviteRef);
    return [
      `delete ${familyRef.path} (last member)`,
      ownInvite && inviteRef ? `delete ${inviteRef.path}` : '(no invite code doc to delete)',
    ];
  } else if (family.createdBy === uid) {
    batch.update(familyRef, { memberUids: arrayRemove(uid), createdBy: next });
    return [`update ${familyRef.path}: remove my uid, createdBy → ${next}`];
  } else {
    batch.update(familyRef, { memberUids: arrayRemove(uid) });
    return [`update ${familyRef.path}: remove my uid`];
  }
}

/**
 * Switch family, in an order the rules allow at every step:
 * a. join the new family; b–c. move the user's own data from the old family to the new one
 * (copy, then delete); d–f. in one last batch, point the profile at the new family and leave
 * the old one (deleting it and its code if nobody is left).
 * If it stops part-way, running it again with the same code finishes it.
 */
export async function switchFamily(
  uid: string,
  fromFamilyId: string,
  to: Family,
  onProgress?: MoveProgress
) {
  if (to.id === fromFamilyId) throw new Error('You are already in this family.');
  if (!to.memberUids.includes(uid)) {
    await logStep('a. join: add my uid to the new memberUids', [`update families/${to.id}`], () =>
      updateDoc(doc(db, 'families', to.id), { memberUids: arrayUnion(uid) })
    );
  }
  await moveMyData(db, uid, { familyId: fromFamilyId }, { familyId: to.id }, onProgress);

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), userFields('', to.id));
  const leaveWrites = await addLeaveWrites(batch, uid, fromFamilyId);
  await logStep(
    'd–f. set my familyId to the new family and leave the old one',
    [`update users/${uid}: familyId → ${to.id}`, ...leaveWrites],
    () => batch.commit()
  );
}

/**
 * Leave family: the user's own data moves out of the family into their private held area
 * (so the family can no longer see it), then they leave in one last batch. It moves into
 * the next family they create or join.
 */
export async function leaveFamily(uid: string, familyId: string, onProgress?: MoveProgress) {
  await moveMyData(db, uid, { familyId }, 'held', onProgress);

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), userFields('', null));
  const leaveWrites = await addLeaveWrites(batch, uid, familyId);
  await logStep(
    'clear my familyId and leave the family',
    [`update users/${uid}: familyId → null`, ...leaveWrites],
    () => batch.commit()
  );
}

/** For the Create / Join screen: does the user have data waiting from a family they left? */
export function checkHeldData(uid: string): Promise<boolean> {
  return hasHeldData(db, uid);
}
