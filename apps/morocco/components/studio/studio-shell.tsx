"use client";

import { useQuery } from "convex/react";
import {
  BookOpenText,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderTree,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  LoaderCircle,
  LogOut,
  Menu,
  PenLine,
  UserRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { LanguageSelector } from "@/components/navigation/language-selector";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import type { StudioPermissionKey } from "@/convex/studio/catalog";
import {
  isStudioNavItemActive,
  STUDIO_NAV_GROUPS,
  type StudioNavItemKey,
} from "@/domain/studio-navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type StudioAccessData = {
  permissionKeys: readonly StudioPermissionKey[];
  canManage: boolean;
  canPublish: boolean;
};

const StudioAccessContext = createContext<StudioAccessData | null>(null);

export function useStudioAccess(): StudioAccessData {
  const context = useContext(StudioAccessContext);
  if (context === null) {
    throw new Error("useStudioAccess must be used within a StudioShell");
  }
  return context;
}

const navIcons: Record<StudioNavItemKey, ReactNode> = {
  overview: <LayoutDashboard />,
  content: <FileText />,
  review: <ClipboardCheck />,
  pillars: <LayoutTemplate />,
  media: <Images />,
  authors: <PenLine />,
  categories: <FolderTree />,
};

export function StudioShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <StudioShellInner>{children}</StudioShellInner>
    </RequireAuth>
  );
}

function StudioBrand() {
  const t = useTranslations("studio");
  return (
    <span className="inline-flex min-h-11 items-center gap-2.5 text-[#142d32]">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-[0.65rem] bg-[#0d6f66] text-white"
      >
        <BookOpenText size={17} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[0.9rem] font-[720] tracking-[-0.02em] text-[#142d32]">
          {t("shell.brand")}
        </span>
        <span className="block truncate text-[0.66rem] font-[640] text-[#526b6f]">
          {t("shell.brandSub")}
        </span>
      </span>
    </span>
  );
}

function StudioLoading() {
  const t = useTranslations("studio");
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="grid min-h-dvh place-items-center bg-[#f4f6f5] text-center"
      role="status"
    >
      <div className="grid justify-items-center gap-3">
        <LoaderCircle aria-hidden="true" className="animate-spin text-[#0d6f66] motion-reduce:animate-none" size={24} />
        <p className="text-sm font-[650] text-[#567176]">{t("shell.loading")}</p>
      </div>
    </div>
  );
}

function StudioDenied() {
  const t = useTranslations("studio");
  return (
    <div className="grid min-h-dvh place-items-center bg-[#f4f6f5] px-6 text-center">
      <div className="max-w-md">
        <h1 className="text-lg font-[720] text-[#171d1f]">{t("shell.deniedTitle")}</h1>
        <p className="mt-2 text-sm leading-6 text-[#57706f]">{t("shell.deniedBody")}</p>
        <Link
          className="mt-4 inline-flex min-h-10 items-center rounded-full bg-[#0d6f66] px-4 text-sm font-[700] text-white no-underline"
          href={pathnames.home}
        >
          {t("shell.viewPublic")}
        </Link>
      </div>
    </div>
  );
}

function StudioNav({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("studio");
  const pathname = usePathname();
  const { signOut } = useSignOutWithoutReturnTo();

  return (
    <nav aria-label={t("shell.primaryNav")} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto">
        {STUDIO_NAV_GROUPS.map((group) => (
          <div key={group.key}>
            {group.key === "overview" ? null : (
              <p className="mb-1 px-2.5 text-[0.6rem] font-[780] tracking-[0.11em] text-[#526b6f] uppercase">
                {t(`groups.${group.key}`)}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isStudioNavItemActive(pathname, item);
                return (
                  <li key={item.key}>
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex min-h-11 touch-manipulation items-center gap-2.5 rounded-lg px-2.5 text-[0.82rem] font-[640] no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d6f6675]",
                        active
                          ? "bg-[#0d6f66] text-white"
                          : "text-[#4c6468] hover:bg-[#e9efed] hover:text-[#0d6f66]",
                      )}
                      href={item.href}
                      onClick={onNavigate}
                    >
                      <span aria-hidden="true" className={cn("[&>svg]:size-[1.05rem]", active ? "text-white" : "text-[#6b8482]")}>
                        {navIcons[item.key]}
                      </span>
                      {t(`nav.${item.key}`)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-3 space-y-0.5 border-t border-[#142d3214] pt-3">
        <Link
          className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-[0.82rem] font-[620] text-[#4c6468] no-underline transition-colors hover:bg-[#e9efed] hover:text-[#0d6f66] focus-visible:outline-2 focus-visible:outline-[#0d6f6675]"
          href={pathnames.home}
          onClick={onNavigate}
        >
          <ExternalLink aria-hidden="true" className="size-[1.05rem] text-[#6b8482]" />
          {t("shell.viewPublic")}
        </Link>
        <Link
          className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-[0.82rem] font-[620] text-[#4c6468] no-underline transition-colors hover:bg-[#e9efed] hover:text-[#0d6f66] focus-visible:outline-2 focus-visible:outline-[#0d6f6675]"
          href={pathnames.workspaceAccount}
          onClick={onNavigate}
        >
          <UserRound aria-hidden="true" className="size-[1.05rem] text-[#6b8482]" />
          {t("shell.account")}
        </Link>
        <button
          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-start text-[0.82rem] font-[620] text-[#4c6468] transition-colors hover:bg-[#f4eaea] hover:text-[#8e3030] focus-visible:outline-2 focus-visible:outline-[#0d6f6675]"
          onClick={() => void signOut()}
          type="button"
        >
          <LogOut aria-hidden="true" className="size-[1.05rem]" />
          {t("shell.signOut")}
        </button>
      </div>
    </nav>
  );
}

function StudioShellInner({ children }: { children: ReactNode }) {
  const t = useTranslations("studio");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const shouldLoad = shouldSubscribeToPrivateQuery({
    isAuthenticated,
    isAuthLoading: isLoading,
    isSigningOut,
  });
  const access = useQuery(api.studio.queries.getMyStudioAccess, shouldLoad ? {} : "skip");
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!menuOpen || !access?.isMember || !access.permissionKeys.includes("editorial.read")) return;
    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef.current;
    const main = mainRef.current;
    document.body.style.overflow = "hidden";
    const drawer = drawerRef.current;
    const focusable = drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        return;
      }
      if (event.key !== "Tab" || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (window.matchMedia("(min-width: 1024px)").matches) {
        main?.focus();
      } else {
        trigger?.focus();
      }
    };
  }, [menuOpen, access?.isMember, access?.permissionKeys]);

  if (access === undefined) return <StudioLoading />;
  if (!access.isMember || !access.permissionKeys.includes("editorial.read")) return <StudioDenied />;

  const data: StudioAccessData = {
    permissionKeys: access.permissionKeys,
    canManage: access.permissionKeys.includes("editorial.manage"),
    canPublish: access.permissionKeys.includes("editorial.publish"),
  };
  const closeMenu = () => setMenuOpen(false);

  return (
    <StudioAccessContext.Provider value={data}>
      <Link
        className="fixed top-2 z-[150] -translate-y-[150%] rounded-lg bg-[#142d32] px-3 py-2 text-sm font-bold text-white transition-transform focus:translate-y-0 motion-reduce:transition-none start-2"
        href="#studio-main"
      >
        {t("shell.skipToContent")}
      </Link>
      <div
        className="min-h-dvh bg-[#f4f6f5] p-0 min-[1024px]:grid min-[1024px]:grid-cols-[16rem_minmax(0,1fr)] min-[1024px]:gap-3 min-[1024px]:p-3"
        inert={menuOpen ? true : undefined}
      >
        {/* Floating desktop sidebar */}
        <aside className="hidden min-[1024px]:block" id="studio-desktop-sidebar">
          <div className="sticky top-3 flex h-[calc(100dvh-1.5rem)] flex-col gap-3 rounded-[1.15rem] bg-white p-3 ring-1 ring-inset ring-[#142d3214]">
            <div className="px-1.5 pt-1">
              <StudioBrand />
            </div>
            <StudioNav />
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[#142d3214] bg-[#f4f6f5]/94 px-3 backdrop-blur-md min-[640px]:px-4 min-[1024px]:h-[3.5rem] min-[1024px]:rounded-t-[1.15rem] min-[1024px]:border-b-0 min-[1024px]:bg-transparent">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                aria-controls="studio-drawer"
                aria-expanded={menuOpen}
                aria-label={t("shell.openMenu")}
                className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-2 focus-visible:outline-[#0d6f6675] min-[1024px]:hidden"
                onClick={() => setMenuOpen(true)}
                ref={triggerRef}
                type="button"
              >
                <Menu aria-hidden="true" size={19} />
              </button>
              <span className="min-[1024px]:hidden">
                <StudioBrand />
              </span>
              <p className="hidden text-[0.7rem] font-[740] tracking-[0.1em] text-[#526b6f] uppercase min-[1024px]:block">
                {t("shell.workspaceLabel")}
              </p>
            </div>
            <Suspense>
              <LanguageSelector compact />
            </Suspense>
          </header>

          <main
            className="min-w-0 px-3 py-5 min-[640px]:px-4 min-[1024px]:rounded-b-[1.15rem] min-[1024px]:bg-white min-[1024px]:px-6 min-[1024px]:py-6 min-[1024px]:ring-1 min-[1024px]:ring-inset min-[1024px]:ring-[#142d3214]"
            id="studio-main"
            ref={mainRef}
            tabIndex={-1}
          >
            {children}
          </main>
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[120] min-[1024px]:hidden">
          <button
            aria-label={t("shell.closeMenu")}
            className="absolute inset-0 bg-[#142d32]/38 backdrop-blur-[1px]"
            onClick={closeMenu}
            tabIndex={-1}
            type="button"
          />
          <div
            aria-label={t("shell.primaryNav")}
            aria-modal="true"
            className="absolute inset-y-0 flex w-[min(18rem,calc(100vw-2.5rem))] min-w-0 flex-col gap-3 overflow-y-auto border-e border-[#142d3214] bg-white p-3 shadow-[0_18px_50px_rgba(20,45,50,0.18)] start-0"
            id="studio-drawer"
            ref={drawerRef}
            role="dialog"
          >
            <div className="flex items-center justify-between gap-3 px-1.5">
              <StudioBrand />
              <button
                aria-label={t("shell.closeMenu")}
                className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-2 focus-visible:outline-[#0d6f6675]"
                onClick={closeMenu}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <StudioNav onNavigate={closeMenu} />
          </div>
        </div>
      ) : null}
    </StudioAccessContext.Provider>
  );
}
