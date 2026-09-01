import { BadgeCheck } from "lucide-react";

export type ProfessionalVerifiedBadgeProps = {
  label: string;
  ariaLabel: string;
};

export function ProfessionalVerifiedBadge({
  label,
  ariaLabel,
}: ProfessionalVerifiedBadgeProps) {
  return (
    <span
      className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#087f7833] bg-[#eefaf7] px-3 text-[0.75rem] font-[740] text-[#09645f]"
      aria-label={ariaLabel}
    >
      <BadgeCheck
        className="text-[#087f78]"
        aria-hidden="true"
        size={16}
        strokeWidth={2.2}
      />
      {label}
    </span>
  );
}
