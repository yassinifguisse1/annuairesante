import { BadgeCheck } from "lucide-react";

export type VerifiedBadgeProps = {
  label: string;
};

export function VerifiedBadge({ label }: VerifiedBadgeProps) {
  return (
    <span className="inline-flex min-h-7 items-center gap-1 rounded-full border border-white/80 bg-white/92 px-2.5 text-[0.68rem] font-[740] tracking-[0.01em] text-[#142d32] shadow-[0_8px_18px_rgba(35,65,67,0.1)] backdrop-blur-md">
      <BadgeCheck
        className="text-[#087f78]"
        aria-hidden="true"
        size={14}
        strokeWidth={2.2}
      />
      {label}
    </span>
  );
}
