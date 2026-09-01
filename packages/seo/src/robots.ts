import type { IndexabilityStatus, RobotsDirective } from "./contracts";

export function robotsForIndexability(
  status: IndexabilityStatus,
): RobotsDirective {
  if (status === "indexable") {
    return { index: true, follow: true };
  }

  return { index: false, follow: true };
}

export function robotsForSearchOrFilters(): RobotsDirective {
  return { index: false, follow: true };
}

export function robotsToContent(robots: RobotsDirective): string {
  return `${robots.index ? "index" : "noindex"}, ${robots.follow ? "follow" : "nofollow"}`;
}
