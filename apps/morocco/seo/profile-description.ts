type DescriptionDetailsCopy = {
  readonly withFeatures: string;
  readonly withoutFeatures: string;
};

type DescriptionFeature = {
  readonly available: boolean;
  readonly label: string;
};

type PublicProfessionalContactProjection = {
  readonly contactMethods: readonly unknown[];
};

type PublicCompanyContactProjection = {
  readonly contactMethods: readonly unknown[];
  readonly branches: readonly {
    readonly contactMethods: readonly unknown[];
  }[];
};

function interpolate(
  template: string,
  values: Readonly<Record<string, string>>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

export function buildDataAwareProfileDescription(options: {
  readonly locale: string;
  readonly template: string;
  readonly values: Readonly<Record<string, string>>;
  readonly details: DescriptionDetailsCopy;
  readonly features: readonly DescriptionFeature[];
}): string {
  const featureLabels = options.features.flatMap((feature) =>
    feature.available ? [feature.label] : [],
  );
  const details =
    featureLabels.length === 0
      ? options.details.withoutFeatures
      : interpolate(options.details.withFeatures, {
          features: new Intl.ListFormat(options.locale, {
            style: "long",
            type: "conjunction",
          }).format(featureLabels),
        });

  return interpolate(options.template, { ...options.values, details });
}

export function hasProfessionalPublicContact(
  professional: PublicProfessionalContactProjection,
): boolean {
  return professional.contactMethods.length > 0;
}

export function hasCompanyPublicContact(
  company: PublicCompanyContactProjection,
): boolean {
  return (
    company.contactMethods.length > 0 ||
    company.branches.some((branch) => branch.contactMethods.length > 0)
  );
}
