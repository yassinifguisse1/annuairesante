import { BedDouble, Footprints, Package, Wind } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { EquipmentCategoryLink } from "@/components/equipment/equipment-category-link";
import type { EquipmentGroup } from "@/domain/equipment-directory";
import { cn } from "@/lib/utils";

const GROUP_ICONS = {
  mobility: Footprints,
  rest: BedDouble,
  respiratory: Wind,
  facility: Package,
} as const satisfies Record<EquipmentGroup, LucideIcon>;

const GROUP_TONES = {
  mobility: "bg-[#fbfefd]",
  rest: "bg-[#fdfbf7]",
  respiratory: "bg-[#f6fbfa]",
  facility: "bg-[#fafbf9]",
} as const satisfies Record<EquipmentGroup, string>;

export type EquipmentCategoryItem = {
  slug: string;
  name: string;
  href: string;
};

export type EquipmentCategoryGroupProps = {
  group: EquipmentGroup;
  title: string;
  items: readonly EquipmentCategoryItem[];
};

export function EquipmentCategoryGroup({
  group,
  title,
  items,
}: EquipmentCategoryGroupProps) {
  const Icon = GROUP_ICONS[group];
  const headingId = `equipment-group-${group}`;

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "min-w-0 rounded-[1.15rem] border border-[#142d3214] p-5 shadow-[0_1px_0_rgba(20,45,50,0.03)] min-[1280px]:p-6",
        GROUP_TONES[group],
      )}
    >
      <header className="mb-4 grid gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 place-items-center rounded-[0.7rem] border border-[#087f7824] bg-[#eefaf7] text-[#087f78]"
        >
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <h3
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.05rem] leading-snug font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
          id={headingId}
        >
          {title}
        </h3>
      </header>
      <ul className="-mx-1.5 m-0 grid list-none gap-0.5 p-0">
        {items.map((item) => (
          <li key={item.slug}>
            <EquipmentCategoryLink href={item.href} name={item.name} />
          </li>
        ))}
      </ul>
    </article>
  );
}
