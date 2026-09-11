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

export function deriveAccountNavigationVisibility(hasAdminAccess: boolean) {
  return {
    showWorkspace: true,
    showAdministration: hasAdminAccess,
    showSignOut: true,
  };
}
