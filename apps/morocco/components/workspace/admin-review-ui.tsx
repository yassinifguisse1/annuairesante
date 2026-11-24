import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

export const adminReviewPanelClass = "min-w-0 rounded-2xl border border-[#dce6e3] bg-white";

export function AdminPageHeading({ title, description }: { title: string; description?: string }) {
  return (
    <header>
      <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4vw,2.9rem)] leading-tight font-semibold tracking-[-0.04em] text-[#172e32] text-balance">
        {title}
      </h1>
      {description && <p className="mt-1.5 max-w-3xl text-pretty text-sm leading-6 text-[#456267] sm:text-base">{description}</p>}
    </header>
  );
}

export function AdminQueueEmpty({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className={`${adminReviewPanelClass} grid justify-items-center gap-2 px-5 py-10 text-center sm:py-14`}>
      <span className="grid size-12 place-items-center rounded-xl bg-[#ecf6f3] text-[#09645f]">
        <CheckCircle2 aria-hidden="true" size={23} />
      </span>
      <p className="mt-1 text-base font-semibold text-[#172e32]">{title}</p>
      <p className="max-w-sm text-pretty text-sm leading-6 text-[#456267]">{description}</p>
      {children}
    </div>
  );
}
