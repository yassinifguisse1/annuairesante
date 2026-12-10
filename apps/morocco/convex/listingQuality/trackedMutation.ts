import type { GenericId } from "convex/values";

import { internal } from "../_generated/api";
import type { Id, TableNames } from "../_generated/dataModel";
import { mutation as rawMutation, type MutationCtx } from "../_generated/server";
import type { ListingRef } from "./validators";

/**
 * Tables whose writes can change a listing's data-quality issues, with the field naming the listing.
 * `null` means the document is the listing itself.
 */
const trackedTables = {
  professionals: { kind: "professional", field: null },
  professionalProfessions: { kind: "professional", field: "professionalId" },
  professionalLocations: { kind: "professional", field: "professionalId" },
  professionalServiceAreas: { kind: "professional", field: "professionalId" },
  professionalContactMethods: { kind: "professional", field: "professionalId" },
  companies: { kind: "company", field: null },
  companyCategoryLinks: { kind: "company", field: "companyId" },
  companyBranches: { kind: "company", field: "companyId" },
  companyServiceAreas: { kind: "company", field: "companyId" },
  companyContactMethods: { kind: "company", field: "companyId" },
} as const satisfies Partial<Record<TableNames, { kind: ListingRef["kind"]; field: string | null }>>;

type TrackedTable = keyof typeof trackedTables;
const trackedTableNames = Object.keys(trackedTables) as TrackedTable[];

function isTracked(table: string): table is TrackedTable {
  return table in trackedTables;
}

function listingRef(table: TrackedTable, id: string, document: Record<string, unknown> | null): ListingRef | null {
  const spec = trackedTables[table];
  const owner = spec.field === null ? id : document?.[spec.field];
  if (typeof owner !== "string") return null;
  return spec.kind === "professional"
    ? { kind: "professional", id: owner as Id<"professionals"> }
    : { kind: "company", id: owner as Id<"companies"> };
}

/**
 * Wraps `ctx.db` so writes to listing tables are noted, then schedules one quality refresh per
 * touched listing after the handler succeeds (scheduled work is dropped if the mutation fails).
 */
function trackListingWrites(ctx: MutationCtx) {
  const touched = new Map<string, ListingRef>();
  const db = ctx.db;

  function note(ref: ListingRef | null) {
    if (ref) touched.set(`${ref.kind}:${ref.id}`, ref);
  }

  function resolveTable(id: GenericId<string>): TrackedTable | null {
    return trackedTableNames.find((table) => db.normalizeId(table, id) !== null) ?? null;
  }

  async function noteExisting(args: unknown[], tableArgs: number) {
    const explicit = args.length >= tableArgs && typeof args[0] === "string" && typeof args[1] === "string";
    const table = explicit ? args[0] as string : resolveTable(args[0] as GenericId<string>);
    const id = (explicit ? args[1] : args[0]) as GenericId<string>;
    if (table === null || !isTracked(table)) return;
    const document = trackedTables[table].field === null ? null : await db.get(table, id as never);
    note(listingRef(table, id, document as Record<string, unknown> | null));
  }

  const wrapped = new Proxy(db, {
    get(target, property, receiver) {
      if (property === "insert") {
        return async (table: string, value: Record<string, unknown>) => {
          const id = await target.insert(table as TableNames, value as never);
          if (isTracked(table)) note(listingRef(table, id, value));
          return id;
        };
      }
      if (property === "patch" || property === "replace") {
        return async (...args: unknown[]) => {
          await noteExisting(args, 3);
          return (target[property] as (...rest: unknown[]) => Promise<void>)(...args);
        };
      }
      if (property === "delete") {
        return async (...args: unknown[]) => {
          await noteExisting(args, 2);
          return (target.delete as (...rest: unknown[]) => Promise<void>)(...args);
        };
      }
      const value = Reflect.get(target, property, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });

  return {
    ctx: { ...ctx, db: wrapped } as MutationCtx,
    async flush() {
      for (const ref of touched.values()) {
        await ctx.scheduler.runAfter(0, internal.listingQuality.refresh.refreshListingQuality, { ref, cascade: true });
      }
    },
  };
}

/** Drop-in `mutation` builder for modules that write listing data; keeps data-quality issues current. */
export const mutation = ((definition: Parameters<typeof rawMutation>[0]) => {
  const handler = typeof definition === "function" ? definition : definition.handler;
  const tracked = async (ctx: MutationCtx, args: unknown) => {
    const tracker = trackListingWrites(ctx);
    const result = await (handler as (ctx: MutationCtx, args: unknown) => unknown)(tracker.ctx, args);
    await tracker.flush();
    return result;
  };
  return rawMutation(typeof definition === "function" ? tracked as never : { ...definition, handler: tracked } as never);
}) as typeof rawMutation;
