import { useTranslations } from "next-intl";

import {
  completenessPercent,
  type CompletenessItem,
} from "@/domain/provider-completeness";

export function ProfileCompletion({
  items,
  namespace,
}: {
  items: CompletenessItem[];
  namespace: "professionalChecklist" | "companyChecklist";
}) {
  const t = useTranslations("provider");
  const percent = completenessPercent(items);

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-[740] text-[#29464b]">{t("completion")}</p>
        <p className="text-sm font-bold text-[#087f78]">{percent}%</p>
      </div>
      <div
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-[#e7eeec]"
        role="progressbar"
      >
        <div
          className="h-full rounded-full bg-[#087f78]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ul className="grid gap-1.5">
        {items.map((item) => (
          <li
            className="flex items-center gap-2 text-sm text-[#29464b]"
            key={item.id}
          >
            <span aria-hidden="true">{item.done ? "✓" : "○"}</span>
            <span>
              {namespace === "professionalChecklist"
                ? t(`professionalChecklist.${item.id as "profile" | "profession" | "specialty" | "services" | "contact" | "place"}`)
                : t(`companyChecklist.${item.id as "profile" | "category" | "offer" | "contact" | "place"}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
