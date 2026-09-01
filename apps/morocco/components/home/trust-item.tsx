import type { LucideIcon } from "lucide-react";

export type TrustItemData = {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
};

export type TrustItemProps = {
  item: TrustItemData;
};

export function TrustItem({ item }: TrustItemProps) {
  const Icon = item.icon;

  return (
    <li className="min-w-0">
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-[0.8rem] border border-[#087f7824] bg-[#eefaf7] text-[#087f78]">
          <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.04rem] leading-snug font-[650] tracking-[-0.03em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
            {item.title}
          </h3>
          <p className="mt-1.5 text-[1rem] leading-[1.6] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty] min-[1024px]:text-[0.92rem]">
            {item.description}
          </p>
        </div>
      </div>
    </li>
  );
}
