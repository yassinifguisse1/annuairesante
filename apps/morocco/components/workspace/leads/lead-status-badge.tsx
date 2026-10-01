import { useTranslations } from "next-intl";

import { leadStatusLabelKey } from "@/domain/lead-display";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<string, string> = {
  new: "bg-[#eaf8f4] text-[#0f6b54] border-[#9ed9c7]",
  contacted: "bg-[#eef6ff] text-[#1d4f91] border-[#b7d0f0]",
  qualified: "bg-[#eef0ff] text-[#3b3f9b] border-[#c2c6f0]",
  in_progress: "bg-[#fff6e8] text-[#8a5a12] border-[#e7c48a]",
  won: "bg-[#e9f8ec] text-[#1f7a3d] border-[#a6ddb4]",
  lost: "bg-[#f4f6f6] text-[#567176] border-[#d5dddf]",
};

export function LeadStatusBadge({ status }: { status: string }) {
  const t = useTranslations("leadsInbox");
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center whitespace-nowrap rounded-md border px-2 text-[0.68rem] font-[740] tracking-[0.03em]",
        STATUS_CLASS[status] ?? STATUS_CLASS.new,
      )}
    >
      {t(leadStatusLabelKey(status) as never)}
    </span>
  );
}
