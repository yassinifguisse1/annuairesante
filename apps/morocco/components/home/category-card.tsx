import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";

export type CategoryCardProps = {
  name: string;
  href: string;
  icon: LucideIcon;
  label?: string;
};

export function CategoryCard({
  name,
  href,
  icon: Icon,
  label,
}: CategoryCardProps) {
  return (
    <Link
      className="group/category flex h-full min-h-[5.65rem] min-w-0 items-center gap-3 rounded-[1.15rem] border border-[#142d3214] bg-white px-3.5 py-3.5 text-[#142d32] no-underline shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:bg-[#fcfffe] hover:shadow-[0_12px_28px_rgba(35,65,67,0.08)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] max-[640px]:min-h-[5.35rem] max-[640px]:gap-2.5 max-[640px]:px-3 max-[640px]:py-3 motion-reduce:transform-none motion-reduce:transition-none"
      href={href}
    >
      <span
        className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#087f7824] bg-[#eefaf7] text-[#087f78] transition-[transform,background-color] duration-200 group-hover/category:-translate-y-px group-hover/category:bg-[#ddf3f0] group-focus-visible/category:-translate-y-px max-[640px]:size-10 motion-reduce:transform-none motion-reduce:transition-none"
        aria-hidden="true"
      >
        <Icon size={20} strokeWidth={1.8} />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.95rem] leading-snug font-[650] tracking-[-0.03em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance] max-[640px]:text-[0.88rem]">
          {name}
        </span>
        {label ? (
          <span className="text-[0.7rem] leading-snug font-[590] text-[#567176] [overflow-wrap:anywhere] max-[640px]:text-[0.66rem]">
            {label}
          </span>
        ) : null}
      </span>
      <ArrowRight
        className="shrink-0 text-[#087f78] opacity-40 transition-[opacity,transform] duration-200 group-hover/category:translate-x-0.5 group-hover/category:opacity-100 group-focus-visible/category:translate-x-0.5 group-focus-visible/category:opacity-100 rtl:rotate-180 rtl:group-hover/category:-translate-x-0.5 rtl:group-focus-visible/category:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
        aria-hidden="true"
        size={16}
        strokeWidth={2}
      />
    </Link>
  );
}
