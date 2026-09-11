import type { ReactNode } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { cn } from "@/lib/utils";

export type AuthPageShellCopy = {
  backHome: string;
  trust: string;
  eyebrow: string;
  title: string;
  description: string;
};

export type AuthPageShellProps = {
  copy: AuthPageShellCopy;
  children: ReactNode;
  variant?: "signIn" | "account";
};

export function AuthPageShell({
  copy,
  children,
  variant = "signIn",
}: AuthPageShellProps) {
  const isAccount = variant === "account";

  return (
    <main
      className="relative isolate overflow-hidden px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.25rem,3vw,2.25rem)] pb-[clamp(3rem,6vw,5rem)]"
      id="contenu-principal"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(circle_at_12%_0%,rgba(8,127,120,0.12),transparent_34%),radial-gradient(circle_at_88%_8%,rgba(241,184,148,0.22),transparent_32%),linear-gradient(180deg,#fff8f1_0%,#fcfcfa_62%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[10%] top-24 -z-10 h-px bg-[linear-gradient(90deg,transparent,rgba(20,45,50,0.12),transparent)]"
      />

      <div
        className={cn(
          "mx-auto grid w-full max-w-[1800px] gap-8",
          isAccount
            ? "justify-items-center"
            : "min-[960px]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] min-[960px]:items-center min-[960px]:gap-16",
        )}
      >
        {isAccount ? (
          <div className="min-w-0 w-full max-w-[36rem]">
            <Link
              className="inline-flex min-h-11 items-center gap-2 text-sm font-[650] text-[#567176] no-underline transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={pathnames.home}
            >
              <ArrowLeft
                aria-hidden="true"
                className="rtl:rotate-180"
                size={16}
                strokeWidth={2}
              />
              {copy.backHome}
            </Link>
            <p className="mt-8 text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
              {copy.eyebrow}
            </p>
            <h1 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,2.6rem)] leading-[1.02] font-medium tracking-[-0.05em] text-[#171d1f] [text-wrap:balance]">
              {copy.title}
            </h1>
            <p className="mt-3 text-[1rem] leading-7 text-[#29464b] [text-wrap:pretty]">
              {copy.description}
            </p>
          </div>
        ) : (
          <aside className="hidden min-w-0 min-[960px]:block">
            <Link
              className="inline-flex min-h-11 items-center gap-2 text-sm font-[650] text-[#567176] no-underline transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={pathnames.home}
            >
              <ArrowLeft
                aria-hidden="true"
                className="rtl:rotate-180"
                size={16}
                strokeWidth={2}
              />
              {copy.backHome}
            </Link>

            <p className="mt-10 text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
              {copy.eyebrow}
            </p>
            <h1 className="mt-3 max-w-[18ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.4rem,4.4vw,3.6rem)] leading-[0.98] font-medium tracking-[-0.055em] text-[#171d1f] [text-wrap:balance]">
              {copy.title}
            </h1>
            <p className="mt-5 max-w-[42rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
              {copy.description}
            </p>

            <p className="mt-8 inline-flex max-w-[42rem] items-start gap-2.5 rounded-2xl border border-[#087f7822] bg-white/70 px-4 py-3 text-sm leading-6 font-[590] text-[#29464b] shadow-[0_10px_30px_rgba(35,65,67,0.05)] backdrop-blur-sm">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#087f78]"
                size={18}
                strokeWidth={1.9}
              />
              <span>{copy.trust}</span>
            </p>
          </aside>
        )}

        <section className={cn("min-w-0", isAccount && "w-full max-w-[36rem]")}>
          {isAccount ? null : (
            <div className="mb-5 flex items-center justify-between gap-3 min-[960px]:hidden">
              <Link
                className="inline-flex min-h-11 items-center gap-2 text-sm font-[650] text-[#567176] no-underline transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                href={pathnames.home}
              >
                <ArrowLeft
                  aria-hidden="true"
                  className="rtl:rotate-180"
                  size={16}
                  strokeWidth={2}
                />
                {copy.backHome}
              </Link>
            </div>
          )}

          <div className="overflow-hidden rounded-[1.6rem] border border-[#142d3212] bg-white/95 shadow-[0_24px_70px_rgba(35,65,67,0.1)] backdrop-blur-md">
            {isAccount ? null : (
              <div className="border-b border-[#142d320d] bg-[linear-gradient(135deg,#fffdf9_0%,#f4fbf9_100%)] px-5 py-5 min-[640px]:px-8 min-[640px]:py-6 min-[960px]:hidden">
                <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
                  {copy.eyebrow}
                </p>
                <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,6vw,2.2rem)] leading-[1.05] font-medium tracking-[-0.045em] text-[#171d1f] [text-wrap:balance]">
                  {copy.title}
                </h1>
                <p className="mt-2 text-[0.95rem] leading-6 text-[#29464b] [text-wrap:pretty]">
                  {copy.description}
                </p>
              </div>
            )}

            <div className="px-5 py-6 min-[640px]:px-8 min-[640px]:py-8">
              {children}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
