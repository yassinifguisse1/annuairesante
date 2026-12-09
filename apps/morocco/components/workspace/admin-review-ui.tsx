import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";

export const adminReviewPanelClass = "min-w-0 rounded-2xl border border-[#dce6e3] bg-white";

export type PublicationView = "pending" | "published";

export function PublicationViewLinks({ label, pathname, pendingLabel, publishedLabel, view }: Readonly<{
  label: string;
  pathname: "/espace/admin/professionnels" | "/espace/admin/entreprises";
  pendingLabel: string;
  publishedLabel: string;
  view: PublicationView;
}>) {
  return (
    <nav aria-label={label} className="grid w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1">
      {(["pending", "published"] as const).map((item) => (
        <Link
          aria-current={view === item ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f] ${view === item ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70"}`}
          href={item === "pending" ? pathname : { pathname, query: { view: "published" } }}
          key={item}
          scroll={false}
        >
          {item === "pending" ? pendingLabel : publishedLabel}
        </Link>
      ))}
    </nav>
  );
}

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
