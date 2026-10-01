import { Inbox, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

export const adminOperationsSurface =
  "rounded-[1rem] bg-white shadow-[0_1px_2px_rgba(20,45,50,0.035),0_10px_28px_rgba(20,45,50,0.04)] ring-1 ring-inset ring-[#142d3212]";

export function AdminOperationsHeader({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string;
  title: string;
  description: string;
  aside?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-[#142d3212] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[0.68rem] font-[760] tracking-[0.14em] text-[#087f78] uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 text-pretty font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,4vw,2.45rem)] leading-[1.05] font-[560] tracking-[-0.048em] text-[#171d1f]">
          {title}
        </h1>
        <p className="mt-2 max-w-[52rem] text-pretty text-[0.92rem] leading-6 text-[#526b6f]">
          {description}
        </p>
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

export function AdminFilterBar({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={`${adminOperationsSurface} grid gap-3 p-3 sm:p-4`}
    >
      {children}
    </section>
  );
}

const toneByStatus: Record<string, string> = {
  pending_review: "bg-[#fff8e8] text-[#805516] ring-[#b77b2230]",
  needs_more_information: "bg-[#f2f0fb] text-[#5c4c86] ring-[#715ca32b]",
  approved: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
  rejected: "bg-[#fff1f1] text-[#913838] ring-[#a9424229]",
  withdrawn: "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]",
  superseded: "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]",
  new: "bg-[#eefaf7] text-[#09645f] ring-[#087f7829]",
  contacted: "bg-[#eef5fb] text-[#315d7a] ring-[#315d7a26]",
  qualified: "bg-[#f2f0fb] text-[#5c4c86] ring-[#715ca32b]",
  in_progress: "bg-[#fff8e8] text-[#805516] ring-[#b77b2230]",
  won: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
  lost: "bg-[#fff1f1] text-[#913838] ring-[#a9424229]",
  draft: "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]",
  published: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
  suspended: "bg-[#fff8e8] text-[#805516] ring-[#b77b2230]",
  archived: "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]",
  active: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
  inactive: "bg-[#fff8e8] text-[#805516] ring-[#b77b2230]",
  unverified: "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]",
  identity_verified: "bg-[#eef5fb] text-[#315d7a] ring-[#315d7a26]",
  professional_verified: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
  company_verified: "bg-[#edf9f3] text-[#176849] ring-[#29805e2b]",
};

export function AdminStatusBadge({ status, children }: { status: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-[0.68rem] font-[760] ring-1 ring-inset ${toneByStatus[status] ?? "bg-[#f1f4f4] text-[#53666a] ring-[#53666a24]"}`}
    >
      {children}
    </span>
  );
}

export function AdminEmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className={`${adminOperationsSurface} grid min-h-44 place-items-center p-6 text-center`}>
      <div>
        <span aria-hidden="true" className="mx-auto grid size-10 place-items-center rounded-[0.75rem] bg-[#eef6f4] text-[#087f78]">
          <Inbox size={18} strokeWidth={1.8} />
        </span>
        <h3 className="mt-3 text-base font-[740] text-[#1b3034]">{title}</h3>
        <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[#60777b]">{description}</p>
        {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}

export function AdminQueueLoading({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className={`${adminOperationsSurface} overflow-hidden`}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((row) => (
        <div className="flex min-h-16 items-center gap-4 border-b border-[#142d320f] px-4 last:border-b-0" key={row}>
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-[#087f78] motion-reduce:animate-none" />
          <span className="h-2.5 w-1/4 rounded-full bg-[#e7eeec]" />
          <span className="h-2.5 w-1/5 rounded-full bg-[#eef2f1]" />
          <span className="ms-auto h-7 w-20 rounded-full bg-[#eef2f1]" />
        </div>
      ))}
    </div>
  );
}

export function AdminDataField({ label, children, ltr = false }: { label: string; children: ReactNode; ltr?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.64rem] font-[760] tracking-[0.075em] text-[#6b8185] uppercase">{label}</dt>
      <dd className="mt-1 break-words text-[0.8rem] leading-5 font-[630] text-[#29464b]" dir={ltr ? "ltr" : undefined}>{children}</dd>
    </div>
  );
}
