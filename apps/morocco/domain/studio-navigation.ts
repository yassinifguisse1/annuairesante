import { pathnames } from "../routing/pathnames.ts";

export const STUDIO_NAV_GROUP_KEYS = [
  "overview",
  "content",
  "assets",
  "organization",
] as const;

export type StudioNavGroupKey = (typeof STUDIO_NAV_GROUP_KEYS)[number];

export type StudioNavItemKey =
  | "overview"
  | "content"
  | "review"
  | "pillars"
  | "media"
  | "authors"
  | "categories";

export type StudioNavItem = {
  key: StudioNavItemKey;
  href: string;
  exact?: boolean;
};

export type StudioNavGroup = {
  key: StudioNavGroupKey;
  items: StudioNavItem[];
};

/**
 * Studio sidebar model. Entry to every route already requires an active
 * internal membership plus `editorial.read` (enforced server-side on each
 * route), so the model itself is capability-flat; per-action capabilities
 * (`editorial.manage` / `editorial.publish`) gate controls inside the screens,
 * not navigation. This surface deliberately exposes NO Country Admin, Roles &
 * Permissions, Claims, Verification, or CRM entries.
 */
export const STUDIO_NAV_GROUPS: readonly StudioNavGroup[] = [
  {
    key: "overview",
    items: [{ key: "overview", href: pathnames.studio, exact: true }],
  },
  {
    key: "content",
    items: [
      { key: "content", href: pathnames.studioContent },
      { key: "review", href: pathnames.studioReview },
      { key: "pillars", href: pathnames.studioPillars },
    ],
  },
  {
    key: "assets",
    items: [{ key: "media", href: pathnames.studioMedia }],
  },
  {
    key: "organization",
    items: [
      { key: "authors", href: pathnames.studioAuthors },
      { key: "categories", href: pathnames.studioCategories },
    ],
  },
];

export function isStudioNavItemActive(
  currentPath: string,
  item: Pick<StudioNavItem, "href" | "exact">,
) {
  if (item.exact) return currentPath === item.href;
  return currentPath === item.href || currentPath.startsWith(`${item.href}/`);
}
