import {
  completenessPercent,
  type CompletenessItem,
  type ProviderProfileStatus,
} from "./provider-completeness.ts";

export type CompanyMembershipRole = "owner" | "manager" | "sales" | "staff" | null;
export type CompanyVerificationStatus =
  | "unverified"
  | "identity_verified"
  | "company_verified";

export type CompanyOverviewSection =
  | "profile"
  | "categories"
  | "services"
  | "equipment"
  | "branches"
  | "coverage"
  | "contacts";

export type CompanyPresenceCounts = {
  categories: number;
  services: number;
  equipment: number;
  branches: number;
  serviceAreas: number;
  contacts: number;
};

const CHECKLIST_SECTION: Record<string, CompanyOverviewSection> = {
  profile: "profile",
  category: "categories",
  offer: "services",
  contact: "contacts",
  place: "branches",
};

export function buildCompanyOverviewModel(input: {
  checklist: readonly CompletenessItem[];
  counts: CompanyPresenceCounts;
  profileStatus: ProviderProfileStatus;
  verificationStatus: CompanyVerificationStatus;
  membershipRole: CompanyMembershipRole;
}) {
  const incompleteItems = input.checklist
    .filter((item) => !item.done)
    .map((item) => ({
      id: item.id,
      section: CHECKLIST_SECTION[item.id] ?? "profile",
    }));
  const completedItems = input.checklist.length - incompleteItems.length;
  const canManageCompany =
    input.membershipRole === "owner" || input.membershipRole === "manager";
  const canAccessCrm =
    canManageCompany || input.membershipRole === "sales";

  return {
    profileStatus: input.profileStatus,
    verificationStatus: input.verificationStatus,
    membershipRole: input.membershipRole,
    completionPercent: completenessPercent(input.checklist),
    completedItems,
    totalItems: input.checklist.length,
    incompleteItems,
    nextSection: incompleteItems[0]?.section ?? null,
    isComplete: incompleteItems.length === 0,
    canManageCompany,
    canAccessCrm,
    canSubmitForReview:
      canManageCompany && input.profileStatus === "draft",
    canWithdrawFromReview:
      canManageCompany && input.profileStatus === "pending_review",
    presence: [
      { id: "categories", section: "categories", count: input.counts.categories },
      { id: "services", section: "services", count: input.counts.services },
      { id: "equipment", section: "equipment", count: input.counts.equipment },
      { id: "branches", section: "branches", count: input.counts.branches },
      { id: "serviceAreas", section: "coverage", count: input.counts.serviceAreas },
      { id: "contacts", section: "contacts", count: input.counts.contacts },
    ] as const,
  };
}
