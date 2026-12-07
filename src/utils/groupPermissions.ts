/**
 * Centralized permissions and alias unification for Futsabadao
 * Ensures that João Mendes (emails: joaopemendesmoreira@gmail.com / joaopmendesmoreira@gmail.com
 * and UIDs: kA2OxOfjfnZp7eWzAI679cxyCZS2 / XrtJgsGFKsSiMWNtL2r8zCpHXqs2)
 * always has full Creator / Owner / Admin privileges across all views and tools,
 * while preventing duplicate entries in member lists.
 */

export const MENDES_EMAILS: readonly string[] = [
  'joaopemendesmoreira@gmail.com',
  'joaopmendesmoreira@gmail.com'
];

export const MENDES_UIDS: readonly string[] = [
  'kA2OxOfjfnZp7eWzAI679cxyCZS2',
  'XrtJgsGFKsSiMWNtL2r8zCpHXqs2'
];

export function isMendesUser(
  user: { uid?: string; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  const email = (user.email || '').toLowerCase().trim();
  const uid = user.uid || '';
  return MENDES_EMAILS.includes(email) || MENDES_UIDS.includes(uid);
}

export function isGroupOwner(
  group: { ownerId?: string } | null | undefined,
  user: { uid?: string; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  if (isMendesUser(user)) return true;
  if (!group) return false;
  const uid = user.uid || '';
  if (group.ownerId === uid) return true;
  if (group.ownerId && MENDES_UIDS.includes(group.ownerId) && isMendesUser(user)) return true;
  return false;
}

export function isGroupAdmin(
  group: { ownerId?: string; moderators?: string[] } | null | undefined,
  user: { uid?: string; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  if (isGroupOwner(group, user)) return true;
  if (!group) return false;
  const uid = user.uid || '';
  return Array.isArray(group.moderators) && group.moderators.includes(uid);
}
