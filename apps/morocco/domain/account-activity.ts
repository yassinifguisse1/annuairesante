export type AccountActivity = {
  type: "professional" | "company";
};

export function deriveAccountActivityContext(
  activities: readonly AccountActivity[],
) {
  const professionalCount = activities.filter(
    (activity) => activity.type === "professional",
  ).length;
  const companyCount = activities.length - professionalCount;

  return {
    state:
      activities.length === 0
        ? ("none" as const)
        : activities.length === 1
          ? ("single" as const)
          : ("multiple" as const),
    professionalCount,
    companyCount,
    providerActivityCount: activities.length,
    hasProfessionalActivities: professionalCount > 0,
    hasCompanyActivities: companyCount > 0,
  };
}

export function deriveWorkspaceVisibility(options: {
  hasAdminAccess: boolean;
  providerActivityCount: number;
}) {
  return {
    showAdministration: options.hasAdminAccess,
    showProviderOnboarding: options.providerActivityCount === 0,
    showProviderActivities: options.providerActivityCount > 0,
  };
}

/**
 * Sections of the universal `/espace` account dashboard.
 *
 * Every authenticated account — including an Authenticated Visitor with zero
 * Professional memberships, zero Company memberships, and zero admin
 * permissions — is a complete, permanent account state. The personal account
 * section and the (optional) activities section always render; the
 * Administration entry point appears only for authorized accounts. Professional
 * and Company are memberships, never account types.
 */
export function deriveAccountDashboard(options: {
  hasAdminAccess: boolean;
  providerActivityCount: number;
}) {
  const hasActivities = options.providerActivityCount > 0;
  return {
    showAdministration: options.hasAdminAccess,
    hasActivities,
    // Adding a Provider activity is always optional; the framing shifts to
    // "add another" only once the account already manages one.
    addActivityVariant: hasActivities
      ? ("additional" as const)
      : ("first" as const),
  };
}

export function deriveAccountNavigationVisibility(hasAdminAccess: boolean) {
  return {
    showWorkspace: true,
    showAdministration: hasAdminAccess,
    showSignOut: true,
  };
}
