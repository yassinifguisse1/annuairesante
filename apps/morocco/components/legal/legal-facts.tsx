import { useTranslations } from "next-intl";

import {
  getLegalDisplayMode,
  legalConfig,
  legalMailtoHref,
  resolveLegalFact,
  type LegalDisplayMode,
  type LegalFactKey,
} from "@/config/legal";

/**
 * Shared (server or client) rendering of the Morocco legal facts from
 * `config/legal.ts`. Placeholders render a visible marker outside production
 * and are left out in production; no value is ever invented.
 */

const linkClassName =
  "font-[650] text-[#087f78] underline underline-offset-2 [overflow-wrap:anywhere] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]";

export function LegalPlaceholderMarker() {
  const t = useTranslations("legal");
  return (
    <mark
      className="inline-flex items-center rounded-md border border-dashed border-[#c0841a] bg-[#fff6e0] px-2 py-0.5 text-[0.8rem] font-[650] text-[#7a4b00]"
      data-legal-placeholder=""
      title={t("placeholderHint")}
    >
      {t("placeholder")}
    </mark>
  );
}

function FactValue({ factKey }: { factKey: LegalFactKey }) {
  const t = useTranslations("legal.facts");
  const fact = legalConfig[factKey];
  if (fact.status !== "provided") return null;
  if (typeof fact.value !== "string") {
    return t(fact.value.kind === "declaration" ? "cndpDeclaration" : "cndpAuthorization", {
      reference: fact.value.reference,
    });
  }
  if (factKey === "contactEmail" || factKey === "dataRightsEmail") {
    const href = legalMailtoHref(legalConfig[factKey]);
    if (href) {
      return (
        <a className={linkClassName} href={href}>
          {fact.value}
        </a>
      );
    }
  }
  return <span className="[overflow-wrap:anywhere] whitespace-pre-line">{fact.value}</span>;
}

export function LegalFactList({
  keys,
  mode = getLegalDisplayMode(),
}: {
  keys: readonly LegalFactKey[];
  mode?: LegalDisplayMode;
}) {
  const t = useTranslations("legal.facts");
  const rows = keys
    .map((key) => ({ key, resolved: resolveLegalFact<unknown>(legalConfig[key], mode) }))
    .filter((row) => row.resolved.kind !== "omitted");

  if (rows.length === 0) {
    return <p className="text-sm leading-7 text-[#456267]">{t("pending")}</p>;
  }

  return (
    <dl
      aria-label={t("listLabel")}
      className="m-0 grid gap-3 rounded-2xl border border-[#dce8e6] bg-white p-4 min-[640px]:grid-cols-[minmax(10rem,14rem)_1fr] min-[640px]:gap-x-6"
    >
      {rows.map(({ key, resolved }) => (
        <div className="contents" key={key}>
          <dt className="text-[0.8rem] font-[650] text-[#567176]">{t(key)}</dt>
          <dd className="m-0 text-sm leading-6 text-[#142d32]">
            {resolved.kind === "marker" ? <LegalPlaceholderMarker /> : <FactValue factKey={key} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The data-rights contact address. With a provided address it renders a
 * mailto link; with a placeholder it renders the marker outside production
 * and nothing in production (so callers can fall back to other copy).
 */
export function DataRightsEmail({ mode = getLegalDisplayMode() }: { mode?: LegalDisplayMode }) {
  const resolved = resolveLegalFact(legalConfig.dataRightsEmail, mode);
  if (resolved.kind === "omitted") return null;
  if (resolved.kind === "marker") return <LegalPlaceholderMarker />;
  const href = legalMailtoHref(legalConfig.dataRightsEmail);
  if (href === null) return <span className="[overflow-wrap:anywhere]">{resolved.value}</span>;
  return (
    <a className={linkClassName} data-testid="data-rights-email" href={href}>
      {resolved.value}
    </a>
  );
}

/** The general contact address, with the same placeholder rules as above. */
export function ContactEmail({ mode = getLegalDisplayMode() }: { mode?: LegalDisplayMode }) {
  const resolved = resolveLegalFact(legalConfig.contactEmail, mode);
  if (resolved.kind === "omitted") return null;
  if (resolved.kind === "marker") return <LegalPlaceholderMarker />;
  return <FactValue factKey="contactEmail" />;
}

/** True when there is something to show for the data-rights address. */
export function hasDataRightsEmailToShow(mode: LegalDisplayMode = getLegalDisplayMode()) {
  return resolveLegalFact(legalConfig.dataRightsEmail, mode).kind !== "omitted";
}

export function DataRightsContact({ mode = getLegalDisplayMode() }: { mode?: LegalDisplayMode }) {
  const t = useTranslations("legal.dataRights");
  if (!hasDataRightsEmailToShow(mode)) {
    return <p className="text-sm leading-7 text-[#29464b]">{t("fallback")}</p>;
  }
  return (
    <div className="grid gap-1 rounded-2xl border border-[#dce8e6] bg-white p-4" data-testid="data-rights-contact">
      <p className="m-0 text-[0.8rem] font-[650] text-[#567176]">{t("label")}</p>
      <p className="m-0 text-sm leading-6">
        <DataRightsEmail mode={mode} />
      </p>
    </div>
  );
}
