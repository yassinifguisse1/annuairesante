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
    hasProfessionalActivities: professionalCount > 0,
    hasCompanyActivities: companyCount > 0,
  };
}
