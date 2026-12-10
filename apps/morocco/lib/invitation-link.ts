/**
 * Invitation links carry their secret token in the URL fragment, so it never
 * reaches a server log, a Referer header or analytics. A Company Invitation
 * fragment is the bare token; a Professional Invitation fragment is prefixed
 * with its kind so the acceptance page knows which invitation to look up.
 */
export const PROFESSIONAL_INVITATION_FRAGMENT_PREFIX = "professional-";

export type InvitationLinkKind = "company" | "professional";

export function parseInvitationFragment(fragment: string): { kind: InvitationLinkKind; token: string } | null {
  const value = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  const professional = value.startsWith(PROFESSIONAL_INVITATION_FRAGMENT_PREFIX);
  const token = professional ? value.slice(PROFESSIONAL_INVITATION_FRAGMENT_PREFIX.length) : value;
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return { kind: professional ? "professional" : "company", token };
}
