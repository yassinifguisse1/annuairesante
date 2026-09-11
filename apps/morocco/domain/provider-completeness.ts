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

export function completenessPercent(items: readonly CompletenessItem[]): number {
  if (items.length === 0) return 0;
  const done = items.filter((item) => item.done).length;
  return Math.round((done / items.length) * 100);
}

export function professionalCompleteness(input: {
  hasProfile: boolean;
  hasProfession: boolean;
  hasSpecialty: boolean;
  hasService: boolean;
  hasContact: boolean;
  hasPlace: boolean;
}): CompletenessItem[] {
  return [
    { id: "profile", done: input.hasProfile },
    { id: "profession", done: input.hasProfession },
    { id: "specialty", done: input.hasSpecialty },
    { id: "services", done: input.hasService },
    { id: "contact", done: input.hasContact },
    { id: "place", done: input.hasPlace },
  ];
}

export function companyCompleteness(input: {
  hasProfile: boolean;
  hasCategory: boolean;
  hasOffer: boolean;
  hasContact: boolean;
  hasPlace: boolean;
}): CompletenessItem[] {
  return [
    { id: "profile", done: input.hasProfile },
    { id: "category", done: input.hasCategory },
    { id: "offer", done: input.hasOffer },
    { id: "contact", done: input.hasContact },
    { id: "place", done: input.hasPlace },
  ];
}
