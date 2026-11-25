import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowRight, Building2, Check, FileText, IdCard, LoaderCircle, LockKeyhole, Stethoscope, Upload, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ListingVerificationStatus, VerificationRequestedLevel } from "@/domain/verification";
import { cn } from "@/lib/utils";
import { verificationErrorMessageKey } from "@/lib/verification-errors";

export type VerificationTarget =
  | { kind: "professional"; professionalId: Id<"professionals"> }
  | { kind: "company"; companyId: Id<"companies"> };

export type VerificationData =
  | FunctionReturnType<typeof api.verification.queries.getMyProfessionalVerification>
  | FunctionReturnType<typeof api.verification.queries.getMyCompanyVerification>;

export type VerificationRequest = VerificationData["requests"][number] & {
  requestedInfoMessage?: string;
  applicantResponse?: string;
  decisionReason?: string;
};

type Evidence = NonNullable<VerificationRequest["evidence"]>[number];
type EvidenceKind = Evidence["kind"];

type SelectedFile = { id: number; file: File; kind: EvidenceKind };

const requiredDocument = {
  identity: "identity_document",
  professional: "professional_license",
  company: "company_registration",
} as const satisfies Record<VerificationRequestedLevel, EvidenceKind>;

const levelIcon = {
  identity: IdCard,
  professional: Stethoscope,
  company: Building2,
};

const fileTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const maxFileBytes = 5 * 1024 * 1024;
const maxFiles = 6;
const maxNoteLength = 2000;

export function OwnerVerificationForm({
  target,
  openRequest,
  listingStatus,
}: {
  target: VerificationTarget;
  openRequest: VerificationRequest | undefined;
  listingStatus: ListingVerificationStatus;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const id = useId();
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const chooseFileRef = useRef<HTMLButtonElement>(null);
  const documentsRef = useRef<HTMLFieldSetElement>(null);
  const nextFileId = useRef(0);
  const [selectedLevel, setSelectedLevel] = useState<VerificationRequestedLevel>();
  const [note, setNote] = useState<string>();
  const [additionalKind, setAdditionalKind] = useState<EvidenceKind>("supporting_document");
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [busy, setBusy] = useState<"submit" | "remove" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startProfessional = useMutation(api.verification.mutations.startProfessionalVerification);
  const startCompany = useMutation(api.verification.mutations.startCompanyVerification);
  const updateProfessional = useMutation(api.verification.mutations.updateProfessionalVerificationDraft);
  const updateCompany = useMutation(api.verification.mutations.updateCompanyVerificationDraft);
  const generateUploadUrl = useMutation(api.verification.mutations.generateVerificationUploadUrl);
  const attachProfessional = useMutation(api.verification.mutations.attachProfessionalVerificationEvidence);
  const attachCompany = useMutation(api.verification.mutations.attachCompanyVerificationEvidence);
  const removeProfessional = useMutation(api.verification.mutations.removeProfessionalVerificationEvidence);
  const removeCompany = useMutation(api.verification.mutations.removeCompanyVerificationEvidence);
  const submitProfessional = useMutation(api.verification.mutations.submitProfessionalVerification);
  const submitCompany = useMutation(api.verification.mutations.submitCompanyVerification);
  const respondProfessional = useMutation(api.verification.mutations.respondToProfessionalVerification);
  const respondCompany = useMutation(api.verification.mutations.respondToCompanyVerification);

  const responding = openRequest?.status === "needs_more_information";
  const availableLevels: VerificationRequestedLevel[] = listingStatus === "identity_verified"
    ? [target.kind]
    : [target.kind, "identity"];
  const canChooseLevel = availableLevels.length > 1;
  const preferredLevel = selectedLevel ?? openRequest?.requestedLevel ?? target.kind;
  const level = responding || availableLevels.includes(preferredLevel) ? preferredLevel : target.kind;
  const statement = note ?? (responding ? "" : openRequest?.applicantStatement ?? "");
  const document = requiredDocument[level];
  const savedFiles = openRequest?.evidence ?? [];
  const hasRequiredDocument = [...savedFiles, ...files].some((entry) => entry.kind === document);
  const atFileLimit = savedFiles.length + files.length >= maxFiles;
  // Allow legacy drafts at the file limit to replace an attachment before choosing the required document.
  const uploadKind = hasRequiredDocument ? additionalKind : document;
  const isCompany = target.kind === "company";
  const title = responding
    ? t("workspace.responseTitle")
    : t(isCompany ? "workspace.companyTitle" : "workspace.professionalTitle");

  function selectFile(file: File) {
    if (!fileTypes.includes(file.type) || file.size === 0 || file.size > maxFileBytes) {
      setFileError(t("errors.file"));
      return;
    }
    if (atFileLimit) return;
    const fileId = nextFileId.current++;
    setFiles((current) => [...current, { id: fileId, file, kind: uploadKind }]);
    setFileError(null);
  }

  async function saveDraft(): Promise<string | null> {
    const applicantStatement = statement.trim();
    if (!openRequest) {
      const result = target.kind === "professional"
        ? await startProfessional({
            professionalId: target.professionalId,
            requestedLevel: level as "identity" | "professional",
            applicantStatement,
          })
        : await startCompany({
            companyId: target.companyId,
            requestedLevel: level as "identity" | "company",
            applicantStatement,
          });
      if (!result.created) {
        setError(t("errors.limit"));
        return null;
      }
      return result.requestId;
    }
    if (openRequest.requestedLevel !== level || openRequest.applicantStatement !== applicantStatement) {
      if (target.kind === "professional") {
        await updateProfessional({
          requestId: openRequest.requestId as Id<"professionalVerificationRequests">,
          requestedLevel: level as "identity" | "professional",
          applicantStatement,
        });
      } else {
        await updateCompany({
          requestId: openRequest.requestId as Id<"companyVerificationRequests">,
          requestedLevel: level as "identity" | "company",
          applicantStatement,
        });
      }
    }
    return openRequest.requestId;
  }

  async function uploadFile(requestId: string, entry: SelectedFile) {
    const uploadUrl = await generateUploadUrl({
      target: target.kind === "professional"
        ? { kind: "professional", requestId: requestId as Id<"professionalVerificationRequests"> }
        : { kind: "company", requestId: requestId as Id<"companyVerificationRequests"> },
    });
    const uploaded = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": entry.file.type },
      body: entry.file,
    });
    if (!uploaded.ok) throw new Error("Verification upload failed");
    const { storageId } = await uploaded.json() as { storageId: Id<"_storage"> };
    const evidence = { storageId, fileName: entry.file.name, contentType: entry.file.type };

    if (target.kind === "professional") {
      await attachProfessional({
        ...evidence,
        kind: entry.kind as Exclude<EvidenceKind, "company_registration">,
        requestId: requestId as Id<"professionalVerificationRequests">,
      });
    } else {
      await attachCompany({
        ...evidence,
        kind: entry.kind as Exclude<EvidenceKind, "professional_license">,
        requestId: requestId as Id<"companyVerificationRequests">,
      });
    }
    setFiles((current) => current.filter((file) => file.id !== entry.id));
  }

  async function run(action: "submit" | "remove", perform: () => Promise<unknown>) {
    setBusy(action);
    setError(null);
    try {
      await perform();
    } catch (caught) {
      setError(t(verificationErrorMessageKey(caught)));
    } finally {
      setBusy(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!hasRequiredDocument) {
      setFileError(t(atFileLimit ? "workspace.replaceFile" : "workspace.missingFile", { document: t(`kinds.${document}`) }));
      (chooseFileRef.current ?? documentsRef.current)?.focus();
      return;
    }
    if (statement.trim().length < (responding ? 1 : 20)) {
      setNoteError(t(responding ? "workspace.responseRequired" : "workspace.noteRequired"));
      noteRef.current?.focus();
      return;
    }

    setFileError(null);
    void run("submit", async () => {
      const requestId = responding ? openRequest.requestId : await saveDraft();
      if (!requestId) return;
      for (const entry of files) {
        await uploadFile(requestId, entry);
      }
      if (target.kind === "professional") {
        const args = { requestId: requestId as Id<"professionalVerificationRequests"> };
        if (responding) await respondProfessional({ ...args, response: statement.trim() });
        else await submitProfessional(args);
      } else {
        const args = { requestId: requestId as Id<"companyVerificationRequests"> };
        if (responding) await respondCompany({ ...args, response: statement.trim() });
        else await submitCompany(args);
      }
    });
  }

  return (
    <div className="grid items-start gap-5 @min-[53rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,0.41fr)]">
      <Card>
        <form aria-busy={Boolean(busy)} aria-labelledby={`${id}-title`} noValidate onSubmit={handleSubmit}>
          <CardHeader className="border-b border-[#e3ebe7] px-4 pb-4 sm:px-6 sm:pt-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <CardTitle className="text-xl sm:text-2xl" id={`${id}-title`}>{title}</CardTitle>
              {openRequest?.status === "draft" ? <Badge className="border-[#d5e2d7] bg-[#f1f6ef] text-[#345953]">{t("status.draft")}</Badge> : null}
            </div>
            <CardDescription>{t(responding ? "workspace.responseIntro" : canChooseLevel ? "workspace.intro" : "workspace.introDirect")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 px-4 sm:px-6">
            {responding ? (
              <div className="grid gap-3">
                <div className="rounded-xl border border-[#ead6a9] bg-[#fffaec] p-4">
                  <p className="text-sm font-semibold text-[#684818]">{t("informationRequested")}</p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#634f34]" dir="auto">{openRequest.requestedInfoMessage ?? t("statusHelp.needs_more_information")}</p>
                </div>
                <dl className="rounded-xl border border-[#d9e4df] p-4">
                  <dt className="text-xs font-semibold text-[#50676b]">{t("yourStatement")}</dt>
                  <dd className="mt-1 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#29464b]" dir="auto">{openRequest.applicantStatement}</dd>
                </dl>
              </div>
            ) : canChooseLevel ? (
              <fieldset className="min-w-0" disabled={Boolean(busy)}>
                <legend><StepHeading number={1}>{t("workspace.chooseLevel")}</StepHeading></legend>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  {availableLevels.map((option) => {
                    const Icon = levelIcon[option];
                    return (
                      <label className="relative block min-w-0" key={option}>
                        <input
                          checked={level === option}
                          className="peer sr-only"
                          name={`${id}-level`}
                          onChange={() => {
                            setSelectedLevel(option);
                            setFileError(null);
                            setError(null);
                          }}
                          type="radio"
                          value={option}
                        />
                        <span className="flex h-full cursor-pointer items-start gap-3 rounded-xl border border-[#d9e4df] p-3 transition-colors hover:bg-[#f6faf8] peer-checked:border-[#378276] peer-checked:bg-[#edf7f2] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#087f78] peer-disabled:cursor-not-allowed peer-disabled:opacity-65">
                          <Icon aria-hidden="true" className="mt-0.5 size-[1.15rem] shrink-0 text-[#086d64]" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">{t(`levels.${option}`)}</span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-[#50676b]">{t(`workspace.levelHelp.${option}`)}</span>
                          </span>
                          <span aria-hidden="true" className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-[#7f9992]", level === option && "border-[#086d64] bg-[#086d64] text-white")}>
                            {level === option ? <Check className="size-3" strokeWidth={3} /> : null}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <fieldset className="grid min-w-0 gap-2.5" disabled={Boolean(busy)} ref={documentsRef} tabIndex={-1}>
              <legend>{responding ? <span className="text-sm font-semibold">{t("workspace.documents")}</span> : <StepHeading number={canChooseLevel ? 2 : 1}>{t("workspace.documents")}</StepHeading>}</legend>
              <div className="mt-2.5 grid gap-2.5">
                {!hasRequiredDocument ? (
                  <p className="text-sm leading-relaxed text-[#50676b] @min-[53rem]:hidden">{t(`workspace.documentHelp.${level}`)}</p>
                ) : null}
                {savedFiles.length || files.length ? (
                  <ul className="divide-y divide-[#e3ebe7] rounded-xl border border-[#d9e4df] px-3">
                    {savedFiles.map((file) => (
                      <EvidenceRow
                        href={`/api/verification-evidence/${target.kind}/${file.evidenceId}`}
                        key={file.evidenceId}
                        kind={file.kind}
                        name={file.fileName}
                        onRemove={() => {
                          setFileError(null);
                          void run("remove", () => target.kind === "professional"
                            ? removeProfessional({ evidenceId: file.evidenceId as Id<"professionalVerificationEvidence"> })
                            : removeCompany({ evidenceId: file.evidenceId as Id<"companyVerificationEvidence"> }));
                        }}
                      />
                    ))}
                    {files.map((entry) => (
                      <EvidenceRow
                        key={entry.id}
                        kind={entry.kind}
                        name={entry.file.name}
                        onRemove={() => {
                          setFiles((current) => current.filter((file) => file.id !== entry.id));
                          setFileError(null);
                        }}
                      />
                    ))}
                  </ul>
                ) : null}
                {atFileLimit ? (
                  <p className="text-xs text-[#50676b]">{t("errors.evidenceLimit")}</p>
                ) : (
                  <div className="grid min-w-0 gap-3 rounded-xl border border-dashed border-[#a5beb3] bg-[#f7faf7] p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e4f1e9] text-[#086d64]"><Upload aria-hidden="true" className="size-4" /></span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{t(hasRequiredDocument ? "workspace.additionalDocument" : `kinds.${document}`)}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#50676b]" id={`${id}-file-help`}>{t("workspace.fileRules")}</p>
                        </div>
                      </div>
                      <Button
                        aria-describedby={`${id}-file-help`}
                        onClick={() => fileRef.current?.click()}
                        ref={chooseFileRef}
                        variant="outline"
                      >
                        {t(hasRequiredDocument ? "workspace.addFile" : "workspace.chooseFile")}
                      </Button>
                    </div>
                    {hasRequiredDocument ? (
                      <div className="grid gap-1.5 sm:max-w-xs">
                        <label className="text-xs font-semibold text-[#345459]" htmlFor={`${id}-file-type`}>{t("documentType")}</label>
                        <SelectField
                          className={cn(fieldClassName, "min-h-11 bg-white")}
                          dir={locale === "ar" ? "rtl" : "ltr"}
                          disabled={Boolean(busy)}
                          id={`${id}-file-type`}
                          onValueChange={(value) => setAdditionalKind(value as EvidenceKind)}
                          options={(["supporting_document", "identity_document", requiredDocument[target.kind]] as const).map((kind) => ({
                            value: kind,
                            label: t(`kinds.${kind}`),
                          }))}
                          value={uploadKind}
                        />
                      </div>
                    ) : null}
                  </div>
                )}
                <input
                  accept={fileTypes.join(",")}
                  hidden
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) selectFile(file);
                  }}
                  ref={fileRef}
                  type="file"
                />
                {fileError ? <p className="text-sm text-[#9b2c2c]" role="alert">{fileError}</p> : null}
              </div>
            </fieldset>

            <div className="grid gap-2">
              <label htmlFor={`${id}-note`}>
                {responding ? <span className="text-sm font-semibold">{t("responseLabel")}</span> : <StepHeading number={canChooseLevel ? 3 : 2}>{t("workspace.addNote")}</StepHeading>}
              </label>
              <textarea
                aria-describedby={noteError ? `${id}-note-help ${id}-note-error` : `${id}-note-help`}
                aria-invalid={Boolean(noteError)}
                className={cn(fieldClassName, "min-h-20 resize-y py-3 disabled:opacity-65 aria-invalid:border-[#9b2c2c]")}
                dir="auto"
                disabled={Boolean(busy)}
                id={`${id}-note`}
                maxLength={maxNoteLength}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError(null);
                }}
                placeholder={t(responding ? "workspace.responsePlaceholder" : "workspace.notePlaceholder")}
                ref={noteRef}
                required
                value={statement}
              />
              <p className="text-xs text-[#50676b]" id={`${id}-note-help`}>{t(responding ? "workspace.responseHelp" : "workspace.noteHelp")}</p>
              {noteError ? <p className="text-sm text-[#9b2c2c]" id={`${id}-note-error`} role="alert">{noteError}</p> : null}
            </div>
            {error ? <p className="rounded-lg bg-[#fdf0ef] p-3 text-sm text-[#9b2c2c]" role="alert">{error}</p> : null}
          </CardContent>
          <CardFooter className="flex-wrap gap-2 rounded-b-2xl border-t border-[#e3ebe7] bg-[#f9fbfa] px-4 py-3.5 sm:px-6">
            <Button className="w-full sm:w-auto" disabled={Boolean(busy)} type="submit">
              {busy === "submit"
                ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
                : null}
              {t(busy === "submit" ? "workspace.sending" : responding ? "sendResponse" : "submit")}
              {busy !== "submit" ? <ArrowRight aria-hidden="true" className="rtl:rotate-180" /> : null}
            </Button>
            {openRequest ? (
              <WithdrawVerificationRequest
                disabled={Boolean(busy)}
                kind={target.kind}
                onWithdrawn={() => {
                  setSelectedLevel(undefined);
                  setNote(undefined);
                  setAdditionalKind("supporting_document");
                  setFiles([]);
                  setFileError(null);
                  setNoteError(null);
                  setError(null);
                }}
                requestId={openRequest.requestId}
              />
            ) : null}
          </CardFooter>
        </form>
      </Card>
      <Card className="border-[#d5e2d7] bg-[#f1f6ef] shadow-none">
        <CardHeader className="px-4 sm:px-5">
          <CardTitle>{t("workspace.beforeYouSend")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 px-4 sm:px-5">
          <div className="hidden gap-2.5 rounded-xl border border-[#d5e2d7] bg-white p-3.5 @min-[53rem]:grid">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={cn("border-[#d5e2d7] bg-[#f1f6ef] text-[#345953]", hasRequiredDocument && "bg-[#e1f2e7] text-[#09645f]")}>
                {hasRequiredDocument ? <Check aria-hidden="true" className="size-3" /> : null}
                {t(hasRequiredDocument ? "workspace.documentReady" : "workspace.requiredDocument")}
              </Badge>
            </div>
            <p className="text-sm font-semibold">{t(`kinds.${document}`)}</p>
            <p className="text-sm leading-relaxed text-[#50676b]">{t(`workspace.documentHelp.${level}`)}</p>
          </div>
          <div className="flex items-start gap-2.5">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#086d64]" />
            <div className="grid gap-1">
              <p className="text-sm font-semibold">{t("workspace.privacyTitle")}</p>
              <p className="text-sm leading-relaxed text-[#50676b]">{t("workspace.privacyBody")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StepHeading({ number, children }: { number: number; children: ReactNode }) {
  const t = useTranslations("verification.workspace");
  return (
    <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[#e4f1e9] text-xs font-bold text-[#086d64]">
        {number}
      </span>
      <span className="sr-only">{t("stepNumber", { number })} </span>
      {children}
    </span>
  );
}

function EvidenceRow({ kind, name, href, onRemove }: {
  kind: EvidenceKind;
  name: string;
  href?: string;
  onRemove?: () => void;
}) {
  const t = useTranslations("verification");

  return (
    <li className="flex min-w-0 items-center gap-2.5 py-2">
      <FileText aria-hidden="true" className="size-4 shrink-0 text-[#086d64]" />
      <div className="min-w-0 flex-1">
        {href ? (
          <a className="text-sm font-semibold wrap-anywhere text-[#09645f] underline underline-offset-2" href={href}><bdi>{name}</bdi></a>
        ) : (
          <p className="text-sm font-semibold wrap-anywhere"><bdi>{name}</bdi></p>
        )}
        <p className="text-xs text-[#50676b]">{t(`kinds.${kind}`)}</p>
      </div>
      {onRemove ? (
        <Button aria-label={t("workspace.removeNamedFile", { name })} className="size-11 p-0" onClick={onRemove} variant="ghost">
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </li>
  );
}

export function VerificationEvidenceList({ kind, evidence }: { kind: VerificationTarget["kind"]; evidence: Evidence[] }) {
  return (
    <ul className="divide-y divide-[#e3ebe7] rounded-xl border border-[#d9e4df] px-3">
      {evidence.map((file) => (
        <EvidenceRow href={`/api/verification-evidence/${kind}/${file.evidenceId}`} key={file.evidenceId} kind={file.kind} name={file.fileName} />
      ))}
    </ul>
  );
}

export function WithdrawVerificationRequest({ disabled = false, kind, onWithdrawn, requestId }: {
  disabled?: boolean;
  kind: VerificationTarget["kind"];
  onWithdrawn?: () => void;
  requestId: string;
}) {
  const t = useTranslations("verification");
  const withdrawProfessional = useMutation(api.verification.mutations.withdrawProfessionalVerification);
  const withdrawCompany = useMutation(api.verification.mutations.withdrawCompanyVerification);

  return (
    <ApprovalDialog
      cancelLabel={t("workspace.cancel")}
      confirmLabel={t("withdraw")}
      description={t("workspace.withdrawHelp")}
      destructive
      disabled={disabled}
      getErrorMessage={(caught) => t(verificationErrorMessageKey(caught))}
      onConfirm={async () => {
        if (kind === "professional") await withdrawProfessional({ requestId: requestId as Id<"professionalVerificationRequests"> });
        else await withdrawCompany({ requestId: requestId as Id<"companyVerificationRequests"> });
        onWithdrawn?.();
      }}
      pendingLabel={t("workspace.withdrawing")}
      title={t("workspace.withdrawTitle")}
      triggerLabel={t("withdraw")}
    />
  );
}
