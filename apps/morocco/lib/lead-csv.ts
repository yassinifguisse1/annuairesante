/**
 * RFC-4180 CSV builder for Provider CRM Lead exports.
 *
 * Includes UTF-8 BOM (`\uFEFF`) so French accents and Arabic text render
 * cleanly in Excel, and neutralizes spreadsheet formula injection by prefixing
 * cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
 */

export const CSV_UTF8_BOM = "\uFEFF";

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const NEEDS_QUOTING = /[,"\r\n]/;

export function neutralizeCsvFormula(value: string): string {
  return FORMULA_TRIGGER.test(value) ? `'${value}` : value;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  if (raw.length === 0) return "";
  const safe = neutralizeCsvFormula(raw);
  return NEEDS_QUOTING.test(safe)
    ? `"${safe.replaceAll('"', '""')}"`
    : safe;
}

export function buildCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `${CSV_UTF8_BOM}${lines.join("\r\n")}`;
}

export type LeadCsvRow = {
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  status: string;
  source: string;
  message: string;
  serviceName: string | null;
  equipmentName: string | null;
  cityName: string | null;
  createdAt: number;
  updatedAt: number;
};

export type LeadCsvHeaders = {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: string;
  source: string;
  message: string;
  serviceName: string;
  equipmentName: string;
  cityName: string;
  createdAt: string;
  updatedAt: string;
};

const DEFAULT_HEADERS: LeadCsvHeaders = {
  contactName: "Contact name",
  contactEmail: "Email",
  contactPhone: "Phone",
  status: "Status",
  source: "Source",
  message: "Message",
  serviceName: "Service",
  equipmentName: "Equipment",
  cityName: "City",
  createdAt: "Created at",
  updatedAt: "Updated at",
};

export type BuildLeadsCsvOptions = {
  headers?: LeadCsvHeaders;
  formatStatus?: (status: string) => string;
  formatSource?: (source: string) => string;
  formatDate?: (timestamp: number) => string;
};

export function buildLeadsCsv(
  rows: readonly LeadCsvRow[],
  options: BuildLeadsCsvOptions = {},
): string {
  const headers = options.headers ?? DEFAULT_HEADERS;
  const formatStatus = options.formatStatus ?? ((status: string) => status);
  const formatSource = options.formatSource ?? ((source: string) => source);
  const formatDate =
    options.formatDate ?? ((timestamp: number) => new Date(timestamp).toISOString());

  const headerColumns = [
    headers.contactName,
    headers.contactEmail,
    headers.contactPhone,
    headers.status,
    headers.source,
    headers.message,
    headers.serviceName,
    headers.equipmentName,
    headers.cityName,
    headers.createdAt,
    headers.updatedAt,
  ];

  const dataRows = rows.map((row) => [
    row.contactName,
    row.contactEmail ?? "",
    row.contactPhone ?? "",
    formatStatus(row.status),
    formatSource(row.source),
    row.message,
    row.serviceName ?? "",
    row.equipmentName ?? "",
    row.cityName ?? "",
    formatDate(row.createdAt),
    formatDate(row.updatedAt),
  ]);

  return buildCsv(headerColumns, dataRows);
}

export function buildLeadExportFilename(
  providerName: string,
  now: Date = new Date(),
): string {
  const normalized = providerName
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 48);
  const datePart = now.toISOString().slice(0, 10);
  return `leads-${normalized || "provider"}-${datePart}.csv`;
}
