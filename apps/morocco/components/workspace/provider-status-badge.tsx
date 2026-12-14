import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";

const STATUS_CLASS: Record<ProviderProfileStatus, string> = {
  draft: "bg-[#fff6e8] text-[#8a5a12] border-[#e7c48a]",
  pending_review: "bg-[#eef6ff] text-[#1d4f91] border-[#b7d0f0]",
  published: "bg-[#eaf8f4] text-[#0f6b54] border-[#9ed9c7]",
  suspended: "bg-[#fff1f0] text-[#9b2c2c] border-[#f0b7b7]",
  archived: "bg-[#f4f6f6] text-[#567176] border-[#d5dddf]",
};

export function ProviderStatusBadge({
  status,
}: {
  status: ProviderProfileStatus;
}) {
  const t = useTranslations("provider");
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center rounded-full border px-3 text-[0.72rem] font-[740] tracking-[0.06em] uppercase",
        STATUS_CLASS[status],
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}
