import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  AdminOperationsHeader,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

export type SecurityCatalog = {
  roles: Array<{
    key: string;
    name: string;
    description: string;
    permissionKeys: string[];
    isSystem: boolean;
    isProtected: boolean;
  }>;
  permissions: Array<{
    key: string;
    description: string;
    roleKeys: string[];
    isOwnerOnly: boolean;
    isDelegable: boolean;
  }>;
};

type SecurityView = "roles" | "permissions";

function permissionDomain(permissionKey: string) {
  if (permissionKey.startsWith("platform.")) return "security";
  if (permissionKey.startsWith("claims.")) return "claims";
  if (permissionKey.startsWith("verification.")) return "verification";
  if (
    permissionKey.startsWith("crm.") ||
    permissionKey === "admin.leads.review"
  ) {
    return "crm";
  }
  if (
    permissionKey.startsWith("geography.") ||
    permissionKey.startsWith("taxonomy.")
  ) {
    return "configuration";
  }
  if (
    permissionKey.startsWith("professional.") ||
    permissionKey.startsWith("professionals.") ||
    permissionKey.startsWith("company.") ||
    permissionKey.startsWith("companies.") ||
    permissionKey.startsWith("affiliations.")
  ) {
    return "providers";
  }
  return "administration";
}

function permissionMessageKey(permissionKey: string) {
  return permissionKey.replaceAll(".", "_");
}

function groupPermissionKeys(permissionKeys: string[]) {
  const groups: Record<string, string[]> = {};
  for (const permissionKey of permissionKeys) {
    const domain = permissionDomain(permissionKey);
    (groups[domain] ??= []).push(permissionKey);
  }
  return Object.entries(groups);
}

export async function AdminSecurityRoles({
  catalog,
  locale,
  requestedView,
  requestedRole,
}: {
  catalog: SecurityCatalog;
  locale: AppLocale;
  requestedView?: string | undefined;
  requestedRole?: string | undefined;
}) {
  const t = await getTranslations({ locale, namespace: "adminSecurity.roles" });
  const common = await getTranslations({
    locale,
    namespace: "adminSecurity.common",
  });
  const view: SecurityView =
    requestedView === "permissions" ? "permissions" : "roles";
  const selectedRole =
    catalog.roles.find((role) => role.key === requestedRole) ?? catalog.roles[0];
  const protectedCount = catalog.permissions.filter(
    (permission) => permission.isOwnerOnly,
  ).length;

  const roleName = (role: SecurityCatalog["roles"][number]) => {
    const key = `systemRoles.${role.key}.name` as never;
    return t.has(key) ? t(key) : role.name;
  };
  const roleDescription = (role: SecurityCatalog["roles"][number]) => {
    const key = `systemRoles.${role.key}.description` as never;
    return t.has(key) ? t(key) : role.description;
  };
  const permissionDescription = (
    permission: SecurityCatalog["permissions"][number],
  ) => {
    const key = `permissionDescriptions.${permissionMessageKey(permission.key)}` as never;
    return t.has(key) ? t(key) : permission.description;
  };

  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <AdminOperationsHeader
        aside={
          <AdminStatusBadge status="active">{common("readOnly")}</AdminStatusBadge>
        }
        description={t("description")}
        eyebrow={common("security")}
        title={t("title")}
      />

      <section aria-label={t("summaryLabel")} className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t("roles"), value: catalog.roles.length, icon: ShieldCheck },
          {
            label: t("permissions"),
            value: catalog.permissions.length,
            icon: KeyRound,
          },
          {
            label: t("protectedPermissions"),
            value: protectedCount,
            icon: LockKeyhole,
          },
        ].map((item) => (
          <div className={cn(adminOperationsSurface, "flex items-center gap-3 p-4")} key={item.label}>
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf4f1] text-[#087f78]">
              <item.icon size={18} strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-[680] tabular-nums text-[#173d3d]">{item.value}</p>
              <p className="text-xs font-[650] text-[#60777b]">{item.label}</p>
            </div>
          </div>
        ))}
      </section>

      <nav aria-label={t("viewLabel")} className="flex w-fit gap-1 rounded-xl bg-[#eaf1ef] p-1">
        {(["roles", "permissions"] as const).map((item) => (
          <Link
            aria-current={view === item ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 touch-manipulation items-center rounded-lg px-4 text-sm font-[700] no-underline transition-colors focus-visible:outline-3 focus-visible:outline-[#087f7875]",
              view === item
                ? "bg-white text-[#09645f] shadow-sm"
                : "text-[#526b6f] hover:bg-white/60 hover:text-[#173d3d]",
            )}
            href={`${pathnames.workspaceAdminRoles}?view=${item}`}
            key={item}
          >
            {t(item)}
          </Link>
        ))}
      </nav>

      {view === "roles" ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(21rem,0.75fr)]">
          <section aria-labelledby="roles-list-title" className={cn(adminOperationsSurface, "overflow-hidden")}>
            <h2 className="sr-only" id="roles-list-title">{t("roles")}</h2>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-start text-sm">
                <thead className="bg-[#f7f9f8] text-[0.65rem] tracking-[0.08em] text-[#657b7f] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-[760]" scope="col">{t("role")}</th>
                    <th className="px-4 py-3 font-[760]" scope="col">{t("descriptionLabel")}</th>
                    <th className="px-4 py-3 font-[760]" scope="col">{t("permissions")}</th>
                    <th className="px-4 py-3 font-[760]" scope="col">{t("protection")}</th>
                    <th className="px-4 py-3 text-end font-[760]" scope="col"><span className="sr-only">{t("action")}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#142d3212]">
                  {catalog.roles.map((role) => (
                    <tr key={role.key}>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-[730] text-[#1b3034]">{roleName(role)}</p>
                        <code className="mt-1 block text-[0.68rem] text-[#60777b]" dir="ltr" translate="no">{role.key}</code>
                      </td>
                      <td className="max-w-md px-4 py-3.5 align-top leading-5 text-[#526b6f]">{roleDescription(role)}</td>
                      <td className="px-4 py-3.5 align-top font-[700] tabular-nums text-[#29464b]">{role.permissionKeys.length}</td>
                      <td className="px-4 py-3.5 align-top">
                        <AdminStatusBadge status={role.isProtected ? "suspended" : "inactive"}>
                          {role.isProtected ? t("protected") : t("systemRole")}
                        </AdminStatusBadge>
                      </td>
                      <td className="px-4 py-3.5 text-end align-top">
                        <Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-[720] text-[#087f78] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]" href={`${pathnames.workspaceAdminRoles}?view=roles&role=${encodeURIComponent(role.key)}`}>{t("open")}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[#142d3212] md:hidden">
              {catalog.roles.map((role) => (
                <li className="grid gap-3 p-4" key={role.key}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-[730] text-[#1b3034]">{roleName(role)}</h2>
                      <code className="mt-1 block break-all text-[0.7rem] text-[#60777b]" dir="ltr" translate="no">{role.key}</code>
                    </div>
                    <AdminStatusBadge status={role.isProtected ? "suspended" : "inactive"}>{role.isProtected ? t("protected") : t("systemRole")}</AdminStatusBadge>
                  </div>
                  <p className="text-sm leading-6 text-[#526b6f]">{roleDescription(role)}</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-[680] text-[#60777b]">{role.permissionKeys.length} {t("permissions")}</span>
                    <Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-[720] text-[#087f78]" href={`${pathnames.workspaceAdminRoles}?view=roles&role=${encodeURIComponent(role.key)}`}>{t("open")}</Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {selectedRole ? (
            <aside aria-labelledby="role-detail-title" className={cn(adminOperationsSurface, "grid gap-5 p-5")}>
              <div>
                <p className="text-[0.65rem] font-[760] tracking-[0.1em] text-[#087f78] uppercase">{t("roleDetail")}</p>
                <h2 className="mt-1 text-xl font-[650] tracking-[-0.025em] text-[#171d1f]" id="role-detail-title">{roleName(selectedRole)}</h2>
                <code className="mt-1 block break-all text-xs text-[#60777b]" dir="ltr" translate="no">{selectedRole.key}</code>
                <p className="mt-3 text-sm leading-6 text-[#526b6f]">{roleDescription(selectedRole)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <AdminStatusBadge status="inactive">{t("systemRole")}</AdminStatusBadge>
                {selectedRole.isProtected ? <AdminStatusBadge status="suspended">{t("protected")}</AdminStatusBadge> : null}
                <AdminStatusBadge status="active">{common("readOnly")}</AdminStatusBadge>
              </div>
              <div className="border-t border-[#142d3212] pt-4">
                <h3 className="text-sm font-[750] text-[#1b3034]">{t("assignedPermissions")}</h3>
                {selectedRole.permissionKeys.length > 0 ? (
                  <div className="mt-4 grid gap-4">
                    {groupPermissionKeys(selectedRole.permissionKeys).map(([domain, keys]) => (
                      <section key={domain}>
                        <h4 className="text-[0.64rem] font-[760] tracking-[0.09em] text-[#6b8185] uppercase">{t(`domains.${domain}` as never)}</h4>
                        <ul className="mt-2 grid gap-1.5">
                          {keys.map((key) => (
                            <li className="rounded-lg bg-[#f5f8f7] px-3 py-2" key={key}>
                              <code className="break-all text-[0.72rem] font-[650] text-[#29464b]" dir="ltr" translate="no">{key}</code>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-[#60777b]">{t("noPermissions")}</p>
                )}
              </div>
              <p className="rounded-xl bg-[#f2f6f5] p-3 text-xs leading-5 text-[#526b6f]">
                {selectedRole.isProtected ? t("cannotDelegate") : t("readOnlyExplanation")}
              </p>
            </aside>
          ) : null}
        </div>
      ) : (
        <section aria-labelledby="permissions-list-title" className={cn(adminOperationsSurface, "overflow-hidden")}>
          <h2 className="sr-only" id="permissions-list-title">{t("permissions")}</h2>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-start text-sm">
              <thead className="bg-[#f7f9f8] text-[0.65rem] tracking-[0.08em] text-[#657b7f] uppercase">
                <tr>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("permission")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("descriptionLabel")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("domain")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("assignedRoles")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("protection")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142d3212]">
                {catalog.permissions.map((permission) => (
                  <tr key={permission.key}>
                    <td className="px-4 py-3.5 align-top"><code className="break-all text-[0.72rem] font-[670] text-[#173d3d]" dir="ltr" translate="no">{permission.key}</code></td>
                    <td className="max-w-lg px-4 py-3.5 align-top leading-5 text-[#526b6f]">{permissionDescription(permission)}</td>
                    <td className="px-4 py-3.5 align-top text-[#29464b]">{t(`domains.${permissionDomain(permission.key)}` as never)}</td>
                    <td className="px-4 py-3.5 align-top text-[#29464b]">{permission.roleKeys.length > 0 ? permission.roleKeys.map((key) => <code className="me-1.5 inline-block text-[0.7rem]" dir="ltr" key={key} translate="no">{key}</code>) : t("noRoles")}</td>
                    <td className="px-4 py-3.5 align-top">
                      {permission.isOwnerOnly ? (
                        <div className="grid justify-items-start gap-1"><AdminStatusBadge status="suspended">{t("ownerOnly")}</AdminStatusBadge><span className="text-xs text-[#60777b]">{t("cannotDelegate")}</span></div>
                      ) : (
                        <AdminStatusBadge status={permission.isDelegable ? "active" : "inactive"}>{permission.isDelegable ? t("delegable") : t("nonDelegable")}</AdminStatusBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[#142d3212] md:hidden">
            {catalog.permissions.map((permission) => (
              <li className="grid gap-3 p-4" key={permission.key}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <code className="min-w-0 break-all text-[0.74rem] font-[670] text-[#173d3d]" dir="ltr" translate="no">{permission.key}</code>
                  <AdminStatusBadge status={permission.isOwnerOnly ? "suspended" : permission.isDelegable ? "active" : "inactive"}>{permission.isOwnerOnly ? t("ownerOnly") : permission.isDelegable ? t("delegable") : t("nonDelegable")}</AdminStatusBadge>
                </div>
                <p className="text-sm leading-6 text-[#526b6f]">{permissionDescription(permission)}</p>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div><dt className="font-[720] text-[#60777b]">{t("domain")}</dt><dd className="mt-0.5 text-[#29464b]">{t(`domains.${permissionDomain(permission.key)}` as never)}</dd></div>
                  <div><dt className="font-[720] text-[#60777b]">{t("assignedRoles")}</dt><dd className="mt-0.5 text-[#29464b]">{permission.roleKeys.length > 0 ? permission.roleKeys.join(", ") : t("noRoles")}</dd></div>
                </dl>
                {permission.isOwnerOnly ? <p className="text-xs font-[650] text-[#805516]">{t("cannotDelegate")}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
