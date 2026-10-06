import type { ReactNode } from "react";

import { cardClassName } from "@/components/workspace/workspace-styles";

export function DashboardSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className={cardClassName}>
      <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] font-medium tracking-[-0.03em] text-[#171d1f]">
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 text-sm leading-6 text-[#567176]">{description}</p>
      ) : null}
      <div className="mt-5 grid gap-4">{children}</div>
    </section>
  );
}
