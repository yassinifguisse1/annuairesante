import type { LucideIcon } from "lucide-react";

type TrustBadgeProps = {
  icon: LucideIcon;
  label: string;
};

export function TrustBadge({ icon: Icon, label }: TrustBadgeProps) {
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#142d3217] bg-white/65 px-3 text-xs font-semibold text-[#29464b]">
      <Icon
        className="text-[#087f78]"
        aria-hidden="true"
        size={16}
        strokeWidth={2}
      />
      {label}
    </span>
  );
}
