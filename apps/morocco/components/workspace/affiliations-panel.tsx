"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { providerErrorMessageKey } from "@/lib/provider-errors";

type Props =
  | { side: "professional"; professionalId: Id<"professionals"> }
  | { side: "company"; companyId: Id<"companies"> };
type SuccessKey = "requestSaved" | "accepted" | "declined" | "cancelled" | "ended" | "branchRequested";
type ConfirmKey = "confirmDecline" | "confirmCancel" | "confirmEnd" | "confirmEndBranch";

export function AffiliationsPanel(props: Props) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const professionalWorkspace = useQuery(
    api.affiliations.queries.getProfessionalAffiliationWorkspace,
    props.side === "professional" ? { professionalId: props.professionalId } : "skip",
  );
  const companyWorkspace = useQuery(
    api.affiliations.queries.getCompanyAffiliationWorkspace,
    props.side === "company" ? { companyId: props.companyId } : "skip",
  );
  const workspace = props.side === "professional" ? professionalWorkspace : companyWorkspace;
  const [slug, setSlug] = useState("");
  const normalizedSlug = slug.trim().toLowerCase();
  const companyCandidate = useQuery(
    api.affiliations.queries.findPublishedCompanyCandidateBySlug,
    props.side === "professional" && normalizedSlug.length > 1
      ? { professionalId: props.professionalId, slug: normalizedSlug }
      : "skip",
  );
  const professionalCandidate = useQuery(
    api.affiliations.queries.findPublishedProfessionalCandidateBySlug,
    props.side === "company" && normalizedSlug.length > 1
      ? { companyId: props.companyId, slug: normalizedSlug }
      : "skip",
  );
  const externalCandidate = props.side === "professional" ? companyCandidate : professionalCandidate;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const requestProfessional = useMutation(api.affiliations.mutations.requestAffiliationFromProfessional);
  const requestCompany = useMutation(api.affiliations.mutations.requestAffiliationFromCompany);
  const rerequestProfessional = useMutation(api.affiliations.mutations.rerequestAffiliationFromProfessional);
  const rerequestCompany = useMutation(api.affiliations.mutations.rerequestAffiliationFromCompany);
  const acceptProfessional = useMutation(api.affiliations.mutations.acceptAffiliationAsProfessional);
  const acceptCompany = useMutation(api.affiliations.mutations.acceptAffiliationAsCompany);
  const declineProfessional = useMutation(api.affiliations.mutations.declineAffiliationAsProfessional);
  const declineCompany = useMutation(api.affiliations.mutations.declineAffiliationAsCompany);
  const cancelProfessional = useMutation(api.affiliations.mutations.cancelAffiliationAsProfessional);
  const cancelCompany = useMutation(api.affiliations.mutations.cancelAffiliationAsCompany);
  const endProfessional = useMutation(api.affiliations.mutations.endAffiliationAsProfessional);
  const endCompany = useMutation(api.affiliations.mutations.endAffiliationAsCompany);
  const requestBranchProfessional = useMutation(api.affiliations.mutations.requestBranchFromProfessional);
  const requestBranchCompany = useMutation(api.affiliations.mutations.requestBranchFromCompany);
  const rerequestBranchProfessional = useMutation(api.affiliations.mutations.rerequestBranchFromProfessional);
  const rerequestBranchCompany = useMutation(api.affiliations.mutations.rerequestBranchFromCompany);
  const acceptBranchProfessional = useMutation(api.affiliations.mutations.acceptBranchAsProfessional);
  const acceptBranchCompany = useMutation(api.affiliations.mutations.acceptBranchAsCompany);
  const declineBranchProfessional = useMutation(api.affiliations.mutations.declineBranchAsProfessional);
  const declineBranchCompany = useMutation(api.affiliations.mutations.declineBranchAsCompany);
  const cancelBranchProfessional = useMutation(api.affiliations.mutations.cancelBranchAsProfessional);
  const cancelBranchCompany = useMutation(api.affiliations.mutations.cancelBranchAsCompany);
  const endBranchProfessional = useMutation(api.affiliations.mutations.endBranchAsProfessional);
  const endBranchCompany = useMutation(api.affiliations.mutations.endBranchAsCompany);

  const groups = useMemo(() => {
    const rows = workspace?.rows ?? [];
    const incomingStatus = props.side === "professional" ? "pending_professional" : "pending_company";
    const outgoingStatus = props.side === "professional" ? "pending_company" : "pending_professional";
    return {
      active: rows.filter((row) => row.status === "active"),
      incoming: rows.filter((row) => row.status === incomingStatus),
      outgoing: rows.filter((row) => row.status === outgoingStatus),
      history: rows.filter((row) => ["declined", "cancelled", "ended"].includes(row.status)),
    };
  }, [props.side, workspace?.rows]);

  async function run(action: () => Promise<unknown>, success: SuccessKey, confirmKey?: ConfirmKey) {
    if (confirmKey && !window.confirm(t(confirmKey))) return;
    setBusy(true); setNotice(null);
    try { await action(); setNotice(t(success)); }
    catch (error) { setNotice(providerT(providerErrorMessageKey(error))); }
    finally { setBusy(false); }
  }

  function request(candidateId: Id<"professionals"> | Id<"companies">, rerequest = false) {
    if (props.side === "professional") {
      const args = { professionalId: props.professionalId, companyId: candidateId as Id<"companies"> };
      return run(() => rerequest ? rerequestProfessional(args) : requestProfessional(args), "requestSaved");
    }
    const args = { professionalId: candidateId as Id<"professionals">, companyId: props.companyId };
    return run(() => rerequest ? rerequestCompany(args) : requestCompany(args), "requestSaved");
  }

  if (workspace === undefined) return <p role="status">{t("loading")}</p>;

  const renderRow = (row: (typeof workspace.rows)[number], kind: keyof typeof groups) => {
    const name = props.side === "professional" ? row.companyName : row.professionalName;
    return (
      <li className="rounded-2xl border border-[#142d3214] bg-white p-4" key={row.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-semibold text-[#173d40]">{name}</p><p className="mt-1 text-xs text-[#647b7f]">{t(`status.${row.status}`)}</p></div>
          <div className="flex flex-wrap gap-2">
            {kind === "incoming" ? <><button className={primaryButtonClassName} disabled={busy} onClick={() => void run(() => props.side === "professional" ? acceptProfessional({ affiliationId: row.id }) : acceptCompany({ affiliationId: row.id }), "accepted")} type="button">{t("accept")}</button><button className={secondaryButtonClassName} disabled={busy} onClick={() => void run(() => props.side === "professional" ? declineProfessional({ affiliationId: row.id }) : declineCompany({ affiliationId: row.id }), "declined", "confirmDecline")} type="button">{t("decline")}</button></> : null}
            {kind === "outgoing" ? <button className={secondaryButtonClassName} disabled={busy} onClick={() => void run(() => props.side === "professional" ? cancelProfessional({ affiliationId: row.id }) : cancelCompany({ affiliationId: row.id }), "cancelled", "confirmCancel")} type="button">{t("cancel")}</button> : null}
            {kind === "active" ? <button className={secondaryButtonClassName} disabled={busy} onClick={() => void run(() => props.side === "professional" ? endProfessional({ affiliationId: row.id }) : endCompany({ affiliationId: row.id }), "ended", "confirmEnd")} type="button">{t("end")}</button> : null}
            {kind === "history" ? <button className={secondaryButtonClassName} disabled={busy} onClick={() => void request(props.side === "professional" ? row.companyId : row.professionalId, true)} type="button">{t("requestAgain")}</button> : null}
          </div>
        </div>
        {kind === "active" ? <div className="mt-4 border-t border-[#142d3214] pt-4"><p className="text-sm font-semibold text-[#173d40]">{t("branches")}</p><ul className="mt-2 grid gap-2">{row.branches.map((link) => {
          const incoming = link.status === (props.side === "professional" ? "pending_professional" : "pending_company");
          const outgoing = link.status === (props.side === "professional" ? "pending_company" : "pending_professional");
          return <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f4f8f6] px-3 py-2 text-sm" key={link.id}><span>{link.branchLabel ?? t("unnamedBranch")} · {t(`status.${link.status}`)}</span><span className="flex gap-2">{incoming ? <><button disabled={busy} onClick={() => void run(() => props.side === "professional" ? acceptBranchProfessional({ branchLinkId: link.id }) : acceptBranchCompany({ branchLinkId: link.id }), "accepted")} type="button">{t("accept")}</button><button disabled={busy} onClick={() => void run(() => props.side === "professional" ? declineBranchProfessional({ branchLinkId: link.id }) : declineBranchCompany({ branchLinkId: link.id }), "declined", "confirmDecline")} type="button">{t("decline")}</button></> : null}{outgoing ? <button disabled={busy} onClick={() => void run(() => props.side === "professional" ? cancelBranchProfessional({ branchLinkId: link.id }) : cancelBranchCompany({ branchLinkId: link.id }), "cancelled", "confirmCancel")} type="button">{t("cancel")}</button> : null}{link.status === "active" ? <button disabled={busy} onClick={() => void run(() => props.side === "professional" ? endBranchProfessional({ branchLinkId: link.id }) : endBranchCompany({ branchLinkId: link.id }), "ended", "confirmEndBranch")} type="button">{t("end")}</button> : null}</span></li>;
        })}</ul><div className="mt-3 flex flex-wrap gap-2">{row.availableBranches.filter((branch) => !row.branches.some((link) => link.branchId === branch.id && !["declined", "cancelled", "ended"].includes(link.status))).map((branch) => { const previous = row.branches.find((link) => link.branchId === branch.id); const args = { affiliationId: row.id, branchId: branch.id }; return <button className={secondaryButtonClassName} disabled={busy} key={branch.id} onClick={() => void run(() => props.side === "professional" ? previous ? rerequestBranchProfessional(args) : requestBranchProfessional(args) : previous ? rerequestBranchCompany(args) : requestBranchCompany(args), "branchRequested")} type="button">{t("addBranch", { name: branch.branchLabel ?? t("unnamedBranch") })}</button>; })}</div></div> : null}
      </li>
    );
  };

  return (
    <DashboardSection title={t(props.side === "professional" ? "professionalTitle" : "companyTitle")}>
      <p className="text-sm leading-6 text-[#567176]">{t("trustNote")}</p>
      {notice ? <p className="rounded-xl bg-[#eaf8f4] px-4 py-3 text-sm font-semibold text-[#0f6b54]" role="status">{notice}</p> : null}
      <div className="rounded-2xl border border-[#142d3214] p-4"><h3 className="font-semibold text-[#173d40]">{t("addTitle")}</h3><p className="mt-1 text-sm text-[#647b7f]">{t(props.side === "professional" ? "professionalAddHelp" : "companyAddHelp")}</p>
        {workspace.managedCandidates.length ? <div className="mt-3 flex flex-wrap gap-2">{workspace.managedCandidates.map((candidate) => <button className={secondaryButtonClassName} disabled={busy} key={candidate.id} onClick={() => void request(candidate.id)} type="button">{candidate.displayName}</button>)}</div> : null}
        <label className="mt-4 block text-sm font-semibold text-[#173d40]" htmlFor="affiliation-slug">{t("slugLabel")}</label><div className="mt-2 flex flex-col gap-2 sm:flex-row"><input autoCapitalize="none" className={fieldClassName} id="affiliation-slug" onChange={(event) => setSlug(event.target.value)} placeholder={t("slugPlaceholder")} value={slug} />{externalCandidate ? <button className={primaryButtonClassName} disabled={busy} onClick={() => void request(externalCandidate.id)} type="button">{t("request", { name: externalCandidate.displayName })}</button> : null}</div>{normalizedSlug && externalCandidate === null ? <p className="mt-2 text-sm text-[#8a4d26]">{t("notFound")}</p> : null}
      </div>
      {(["active", "incoming", "outgoing", "history"] as const).map((kind) => <section aria-labelledby={`affiliation-${kind}`} className="grid gap-3" key={kind}><h3 className="text-lg font-semibold text-[#173d40]" id={`affiliation-${kind}`}>{t(`groups.${kind}`)}</h3>{groups[kind].length ? <ul className="grid gap-3">{groups[kind].map((row) => renderRow(row, kind))}</ul> : <p className="text-sm text-[#718589]">{t("empty")}</p>}</section>)}
    </DashboardSection>
  );
}
