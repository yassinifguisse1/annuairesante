export type ProviderProfileStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "suspended"
  | "archived";

export type CompletenessItem = {
  id: string;
  done: boolean;
};

export type BaseProfessionalCompletenessId =
  | "profile"
  | "profession"
  | "specialty"
  | "services"
  | "contact"
  | "place";

export type ProfessionalCompletenessId =
  | BaseProfessionalCompletenessId
  | "practical";

export function hasLocalizedIntro(fields: {
  headlineFr?: string;
  headlineAr?: string;
  headlineEn?: string;
  bioFr?: string;
  bioAr?: string;
  bioEn?: string;
  descriptionFr?: string;
  descriptionAr?: string;
  descriptionEn?: string;
}): boolean {
  return [
    fields.headlineFr,
    fields.headlineAr,
    fields.headlineEn,
    fields.bioFr,
    fields.bioAr,
    fields.bioEn,
    fields.descriptionFr,
    fields.descriptionAr,
    fields.descriptionEn,
  ].some((value) => typeof value === "string" && value.trim().length > 0);
}

export function completenessPercent(items: readonly CompletenessItem[]): number {
  if (items.length === 0) return 0;
  const done = items.filter((item) => item.done).length;
  return Math.round((done / items.length) * 100);
}

type ProfessionalCompletenessBaseInput = {
  hasProfile: boolean;
  hasProfession: boolean;
  hasSpecialty: boolean;
  hasService: boolean;
  hasContact: boolean;
  hasPlace: boolean;
  includeSpecialty?: boolean;
};

export function professionalCompleteness(
  input: ProfessionalCompletenessBaseInput & { hasPracticalInfo?: undefined },
): ReadonlyArray<{ id: BaseProfessionalCompletenessId; done: boolean }>;
export function professionalCompleteness(
  input: ProfessionalCompletenessBaseInput & {
    hasPracticalInfo?: boolean | undefined;
  },
): ReadonlyArray<{ id: ProfessionalCompletenessId; done: boolean }>;
export function professionalCompleteness(
  input: ProfessionalCompletenessBaseInput & {
    hasPracticalInfo?: boolean | undefined;
  },
): ReadonlyArray<{ id: ProfessionalCompletenessId; done: boolean }> {
  const items: Array<{ id: ProfessionalCompletenessId; done: boolean }> = [
    { id: "profile", done: input.hasProfile },
    { id: "profession", done: input.hasProfession },
  ];
  if (input.includeSpecialty !== false) {
    items.push({ id: "specialty", done: input.hasSpecialty });
  }
  items.push(
    { id: "services", done: input.hasService },
    { id: "contact", done: input.hasContact },
    { id: "place", done: input.hasPlace },
  );
  if (input.hasPracticalInfo !== undefined) {
    items.push({ id: "practical", done: input.hasPracticalInfo });
  }
  return items;
}

export function companyCompleteness(input: {
  hasProfile: boolean;
  hasCategory: boolean;
  hasOffer: boolean;
  hasContact: boolean;
  hasPlace: boolean;
}) {
  return [
    { id: "profile", done: input.hasProfile },
    { id: "category", done: input.hasCategory },
    { id: "offer", done: input.hasOffer },
    { id: "contact", done: input.hasContact },
    { id: "place", done: input.hasPlace },
  ] as const;
}
