export type ListingVerificationStatus =
  | "unverified"
  | "identity_verified"
  | "professional_verified"
  | "company_verified";

export type VerificationRequestStatus =
  | "draft"
  | "pending_review"
  | "needs_more_information"
  | "approved"
  | "rejected"
  | "withdrawn";

export type VerificationRequestedLevel = "identity" | "professional" | "company";

export function canRevokeCurrentListingVerification(
  listingVerificationStatus: ListingVerificationStatus,
): boolean {
  return listingVerificationStatus !== "unverified";
}

export function isCurrentVerificationRequest(
  requestedLevel: VerificationRequestedLevel,
  listingVerificationStatus: ListingVerificationStatus,
): boolean {
  if (listingVerificationStatus === "identity_verified") {
    return requestedLevel === "identity";
  }
  if (listingVerificationStatus === "professional_verified") {
    return requestedLevel === "professional";
  }
  if (listingVerificationStatus === "company_verified") {
    return requestedLevel === "company";
  }
  return false;
}

export function listingIdForVerificationRequest(row: {
  type: "professional" | "company";
  professionalId?: string;
  companyId?: string;
  requestId: string;
}): string {
  if (row.type === "professional") {
    return row.professionalId ?? row.requestId;
  }
  return row.companyId ?? row.requestId;
}

export function groupVerificationRequestsByListing<
  T extends {
    type: "professional" | "company";
    professionalId?: string;
    companyId?: string;
    requestId: string;
  },
>(rows: T[]): Array<{ listingId: string; rows: T[] }> {
  const order: string[] = [];
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const listingId = listingIdForVerificationRequest(row);
    const existing = grouped.get(listingId);
    if (existing === undefined) {
      order.push(listingId);
      grouped.set(listingId, [row]);
    } else {
      existing.push(row);
    }
  }
  return order.map((listingId) => ({
    listingId,
    rows: grouped.get(listingId) ?? [],
  }));
}

export function countListingRevokeControls(
  groups: Array<{ listingVerificationStatus: ListingVerificationStatus }>,
): number {
  return groups.filter((group) =>
    canRevokeCurrentListingVerification(group.listingVerificationStatus),
  ).length;
}
