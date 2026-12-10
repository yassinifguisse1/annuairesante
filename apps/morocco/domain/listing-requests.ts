/** Status and type filters of the admin Listing Request queue, read from URL parameters. */
export const listingRequestStatuses = ["new", "in_progress", "resolved", "rejected"] as const;
export const listingRequestTypes = ["correction", "removal", "objection"] as const;

export type ListingRequestStatus = (typeof listingRequestStatuses)[number];
export type ListingRequestType = (typeof listingRequestTypes)[number];
export type ListingRequestStatusFilter = ListingRequestStatus | "all";
export type ListingRequestTypeFilter = ListingRequestType | "all";

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveListingRequestStatusFilter(value: string | string[] | undefined): ListingRequestStatusFilter {
  const status = single(value);
  return (listingRequestStatuses as readonly string[]).includes(status ?? "") ? status as ListingRequestStatus : "all";
}

export function resolveListingRequestTypeFilter(value: string | string[] | undefined): ListingRequestTypeFilter {
  const type = single(value);
  return (listingRequestTypes as readonly string[]).includes(type ?? "") ? type as ListingRequestType : "all";
}

/** Status changes an administrator may make from each status, mirroring the server rule. */
export function nextListingRequestStatuses(status: ListingRequestStatus): ListingRequestStatus[] {
  switch (status) {
    case "new": return ["in_progress", "resolved", "rejected"];
    case "in_progress": return ["new", "resolved", "rejected"];
    case "resolved":
    case "rejected": return ["in_progress"];
  }
}
