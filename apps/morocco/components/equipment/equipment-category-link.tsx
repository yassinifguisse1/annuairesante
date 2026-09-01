import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";

export type EquipmentCategoryLinkProps = {
  name: string;
  href: string;
};

export function EquipmentCategoryLink({
  name,
  href,
}: EquipmentCategoryLinkProps) {
  return (
    <Link
      className="group/equipment flex min-h-11 min-w-0 touch-manipulation items-center gap-3 rounded-lg px-2.5 text-[#29464b] no-underline transition-[background-color,color] duration-200 hover:bg-[#087f780d] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
      href={href}
    >
      <span className="min-w-0 flex-1 text-[0.9rem] leading-snug font-[650] tracking-[-0.02em] [overflow-wrap:anywhere]">
        {name}
      </span>
      <ArrowRight
        aria-hidden="true"
        className="shrink-0 text-[#087f78] opacity-35 transition-[opacity,transform] duration-200 group-hover/equipment:translate-x-0.5 group-hover/equipment:opacity-100 group-focus-visible/equipment:translate-x-0.5 group-focus-visible/equipment:opacity-100 motion-reduce:transform-none motion-reduce:transition-none rtl:rotate-180 rtl:group-hover/equipment:-translate-x-0.5 rtl:group-focus-visible/equipment:-translate-x-0.5"
        size={15}
        strokeWidth={2}
      />
    </Link>
  );
}
