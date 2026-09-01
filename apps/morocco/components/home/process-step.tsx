import type { LucideIcon } from "lucide-react";

export type ProcessStepData = {
  id: string;
  icon: LucideIcon;
  number: string;
  title: string;
  description: string;
};

export type ProcessStepProps = {
  step: ProcessStepData;
};

export function ProcessStep({ step }: ProcessStepProps) {
  const Icon = step.icon;

  return (
    <li className="group/step relative min-w-0 pb-8 min-[768px]:pb-0 min-[768px]:max-[1179px]:pb-2 last:pb-0">
      <span
        className="absolute top-11 bottom-0 w-px bg-[#087f7826] inset-inline-start-[1.35rem] min-[768px]:hidden group-last/step:hidden"
        aria-hidden="true"
      />
      <div className="flex items-start gap-3.5 min-[768px]:flex-col min-[768px]:gap-0">
        <div className="flex min-w-0 shrink-0 items-center gap-3 min-[768px]:w-full">
          <span className="grid size-11 shrink-0 place-items-center rounded-[0.85rem] border border-[#087f7824] bg-[#eefaf7] text-[#087f78]">
            <Icon aria-hidden="true" size={20} strokeWidth={1.8} />
          </span>
          <span className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.78rem] font-[780] tracking-[0.06em] text-[#087f78] tabular-nums">
            {step.number}
          </span>
          <span
            className="ms-1 hidden h-px min-w-0 flex-1 bg-[#087f7826] min-[1180px]:block group-last/step:hidden"
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 flex-1 pt-0.5 min-[768px]:pt-4">
          <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.06rem] leading-snug font-[650] tracking-[-0.03em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
            {step.title}
          </h3>
          <p className="mt-1.5 max-w-[28ch] text-[0.88rem] leading-[1.55] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty] min-[1180px]:max-w-[26ch]">
            {step.description}
          </p>
        </div>
      </div>
    </li>
  );
}
