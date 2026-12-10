/**
 * Pure CSV rules for the admin bulk import of Professionals and Companies.
 * Used by the browser (parsing and preview) and by Convex (authoritative re-validation).
 */

import { parseOpeningHoursSpec, type OpeningHours } from "../lib/opening-hours.ts";
import { isCountryPhoneNumber, normalizePhoneNumber, normalizeWebsiteUrl, type PhoneRules } from "../lib/phone.ts";

export const listingImportKinds = ["professional", "company"] as const;
export type ListingImportKind = (typeof listingImportKinds)[number];

/** Most data rows one file may hold; the dry run validates them all in one read. */
export const LISTING_IMPORT_MAX_ROWS = 500;
/** Most rows one commit mutation writes. */
export const LISTING_IMPORT_CHUNK_SIZE = 100;
export const LISTING_IMPORT_MAX_FILE_BYTES = 1_000_000;

const NAME_MAX = 160;
const PERSON_NAME_MAX = 120;
const HEADLINE_MAX = 240;
const LONG_TEXT_MAX = 8_000;
const CONTACT_MAX = 320;
const OPENING_HOURS_MAX = 400;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ColumnSpec = { name: string; required: boolean; max: number };

const sharedContactColumns: ColumnSpec[] = [
  { name: "phone", required: false, max: CONTACT_MAX },
  { name: "whatsapp", required: false, max: CONTACT_MAX },
  { name: "email", required: false, max: CONTACT_MAX },
  { name: "website", required: false, max: CONTACT_MAX },
];

export const listingImportColumns: Record<ListingImportKind, readonly ColumnSpec[]> = {
  professional: [
    { name: "slug", required: true, max: 120 },
    { name: "display_name", required: true, max: NAME_MAX },
    { name: "first_name", required: false, max: PERSON_NAME_MAX },
    { name: "last_name", required: false, max: PERSON_NAME_MAX },
    { name: "profession", required: true, max: 120 },
    { name: "specialty", required: false, max: 120 },
    { name: "city", required: true, max: 120 },
    ...sharedContactColumns,
    { name: "headline_fr", required: false, max: HEADLINE_MAX },
    { name: "bio_fr", required: false, max: LONG_TEXT_MAX },
    { name: "opening_hours", required: false, max: OPENING_HOURS_MAX },
  ],
  company: [
    { name: "slug", required: true, max: 120 },
    { name: "display_name", required: true, max: NAME_MAX },
    { name: "category", required: true, max: 120 },
    { name: "city", required: true, max: 120 },
    ...sharedContactColumns,
    { name: "headline_fr", required: false, max: HEADLINE_MAX },
    { name: "description_fr", required: false, max: LONG_TEXT_MAX },
    { name: "opening_hours", required: false, max: OPENING_HOURS_MAX },
  ],
};

export type ListingImportIssueCode =
  | "missing_value"
  | "value_too_long"
  | "invalid_slug"
  | "invalid_phone"
  | "foreign_phone"
  | "invalid_email"
  | "invalid_website"
  | "invalid_opening_hours"
  | "duplicate_slug_in_file"
  | "duplicate_name_in_file"
  | "slug_taken"
  | "unknown_profession"
  | "unknown_specialty"
  | "specialty_mismatch"
  | "unknown_category"
  | "unknown_city"
  | "likely_duplicate";

export type ListingImportIssue = {
  code: ListingImportIssueCode;
  severity: "error" | "warning";
  column?: string;
};

export type ListingImportRow = { rowNumber: number; values: Record<string, string> };

export type ListingImportFileError =
  | { code: "empty_file" }
  | { code: "missing_columns"; columns: string[] }
  | { code: "too_many_rows"; limit: number };

export type NormalizedListingImportRow = {
  slug: string;
  displayName: string;
  nameKey: string;
  citySlug: string;
  taxonomySlug: string;
  specialtySlug?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  headlineFr?: string;
  longTextFr?: string;
  /** Listing default hours, e.g. `mon-fri 09:00-12:30,15:00-19:00; sat 09:00-13:00; sun closed`. */
  openingHours?: OpeningHours;
};

/** RFC 4180 parser: quoted fields, doubled quotes, CRLF/LF, a leading BOM, and `,` or `;` delimiters. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]!;
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      record.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records.filter((row) => row.some((cell) => cell.trim().length > 0));
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

/** Reads a CSV file into keyed rows; row numbers count the header as row 1, as spreadsheets do. */
export function readListingImportFile(
  kind: ListingImportKind,
  text: string,
): { rows: ListingImportRow[]; error: ListingImportFileError | null } {
  const records = parseCsv(text);
  if (records.length < 2) return { rows: [], error: { code: "empty_file" } };
  const headers = records[0]!.map(normalizeHeader);
  const known = new Set(listingImportColumns[kind].map((column) => column.name));
  const missing = listingImportColumns[kind]
    .filter((column) => column.required && !headers.includes(column.name))
    .map((column) => column.name);
  if (missing.length > 0) return { rows: [], error: { code: "missing_columns", columns: missing } };
  if (records.length - 1 > LISTING_IMPORT_MAX_ROWS) {
    return { rows: [], error: { code: "too_many_rows", limit: LISTING_IMPORT_MAX_ROWS } };
  }
  const rows = records.slice(1).map((record, index) => {
    const values: Record<string, string> = {};
    headers.forEach((header, column) => {
      if (known.has(header)) values[header] = (record[column] ?? "").trim();
    });
    return { rowNumber: index + 2, values };
  });
  return { rows, error: null };
}

export function listingImportTemplate(kind: ListingImportKind) {
  return `${listingImportColumns[kind].map((column) => column.name).join(",")}\n`;
}

/**
 * Normalizes a phone number to E.164 for the Country's prefix. National numbers starting with a
 * trunk `0` take the prefix; `00` becomes `+`. Numbers outside the Country are reported separately.
 */
export function normalizeListingImportPhone(
  value: string,
  phonePrefix: PhoneRules,
): { ok: true; value: string } | { ok: false; code: "invalid_phone" | "foreign_phone" } {
  const phone = normalizePhoneNumber(value, phonePrefix);
  if (phone === null) return { ok: false, code: "invalid_phone" };
  if (!isCountryPhoneNumber(phone, phonePrefix)) return { ok: false, code: "foreign_phone" };
  return { ok: true, value: phone };
}

/** Comparison key for "same name" checks: case, accents, punctuation and courtesy titles ignored. */
export function listingNameKey(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/^(?:(?:dr|docteur|doctor|pr|professeur|mme|mr|m)\s+)+/u, "")
    .trim()
    .replace(/\s+/g, " ");
}


/** Checks one row on its own: required values, lengths, slug, phone, email and website formats. */
export function validateListingImportRow(
  kind: ListingImportKind,
  row: ListingImportRow,
  phonePrefix: PhoneRules,
): { issues: ListingImportIssue[]; normalized: NormalizedListingImportRow | null } {
  const issues: ListingImportIssue[] = [];
  const value = (name: string) => (row.values[name] ?? "").trim().replace(/\s+/g, " ");
  for (const column of listingImportColumns[kind]) {
    const current = value(column.name);
    if (column.required && current.length === 0) issues.push({ code: "missing_value", severity: "error", column: column.name });
    if (current.length > column.max) issues.push({ code: "value_too_long", severity: "error", column: column.name });
  }
  const slug = value("slug");
  if (slug.length > 0 && !SLUG_PATTERN.test(slug)) issues.push({ code: "invalid_slug", severity: "error", column: "slug" });

  const contacts: Partial<Record<"phone" | "whatsapp" | "email" | "website", string>> = {};
  for (const column of ["phone", "whatsapp"] as const) {
    const current = value(column);
    if (current.length === 0) continue;
    const phone = normalizeListingImportPhone(current, phonePrefix);
    if (phone.ok) contacts[column] = phone.value;
    else issues.push({ code: phone.code, severity: "error", column });
  }
  const email = value("email");
  if (email.length > 0) {
    if (EMAIL_PATTERN.test(email)) contacts.email = email;
    else issues.push({ code: "invalid_email", severity: "error", column: "email" });
  }
  const website = value("website");
  if (website.length > 0) {
    const url = normalizeWebsiteUrl(website);
    if (url !== null) contacts.website = url;
    else issues.push({ code: "invalid_website", severity: "error", column: "website" });
  }
  const hoursValue = value("opening_hours");
  let openingHours: OpeningHours | undefined;
  if (hoursValue.length > 0) {
    const parsed = parseOpeningHoursSpec(hoursValue);
    if (parsed.ok) openingHours = parsed.hours;
    else issues.push({ code: "invalid_opening_hours", severity: "error", column: "opening_hours" });
  }

  if (issues.some((issue) => issue.severity === "error")) return { issues, normalized: null };
  const optional = (name: string) => value(name) || undefined;
  const displayName = value("display_name");
  return {
    issues,
    normalized: {
      slug,
      displayName,
      nameKey: listingNameKey(displayName),
      citySlug: value("city").toLowerCase(),
      taxonomySlug: value(kind === "professional" ? "profession" : "category").toLowerCase(),
      ...(kind === "professional" && optional("specialty") ? { specialtySlug: value("specialty").toLowerCase() } : {}),
      ...(kind === "professional" && optional("first_name") ? { firstName: value("first_name") } : {}),
      ...(kind === "professional" && optional("last_name") ? { lastName: value("last_name") } : {}),
      ...contacts,
      ...(optional("headline_fr") ? { headlineFr: value("headline_fr") } : {}),
      ...(optional(kind === "professional" ? "bio_fr" : "description_fr")
        ? { longTextFr: (row.values[kind === "professional" ? "bio_fr" : "description_fr"] ?? "").trim() }
        : {}),
      ...(openingHours === undefined ? {} : { openingHours }),
    },
  };
}

/** Flags rows that repeat a slug, or a name in the same city, earlier in the same file. */
export function findInFileDuplicates(rows: { rowNumber: number; normalized: NormalizedListingImportRow | null }[]) {
  const issues = new Map<number, ListingImportIssue[]>();
  const slugs = new Set<string>();
  const names = new Set<string>();
  for (const row of rows) {
    if (row.normalized === null) continue;
    const found: ListingImportIssue[] = [];
    if (slugs.has(row.normalized.slug)) found.push({ code: "duplicate_slug_in_file", severity: "error", column: "slug" });
    const nameKey = `${row.normalized.nameKey}|${row.normalized.citySlug}`;
    if (names.has(nameKey)) found.push({ code: "duplicate_name_in_file", severity: "warning", column: "display_name" });
    slugs.add(row.normalized.slug);
    names.add(nameKey);
    if (found.length > 0) issues.set(row.rowNumber, found);
  }
  return issues;
}

export function hasBlockingIssue(issues: readonly ListingImportIssue[]) {
  return issues.some((issue) => issue.severity === "error");
}
