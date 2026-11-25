"use client";

import type { UsePaginatedQueryResult } from "convex/react";
import { useMemo, useState } from "react";

type TableQuery<Row> = Pick<UsePaginatedQueryResult<Row>, "results" | "status" | "loadMore">;

export function useWorkspaceTablePages<Row>(
  query: TableQuery<Row>,
  pageSize: number,
  scope?: string,
) {
  const [selection, setSelection] = useState({ scope, index: 0 });
  const reachedEnd = query.status === "Exhausted";
  const lastIndex = Math.max(0, Math.ceil(query.results.length / pageSize) - 1);
  const reset = selection.scope !== scope || query.status === "LoadingFirstPage";
  const requestedIndex = reset ? 0 : selection.index;
  const currentIndex = Math.min(requestedIndex, lastIndex);
  const loading = query.status === "LoadingMore";
  const start = currentIndex * pageSize;
  const rows = useMemo(
    () => query.results.slice(start, start + pageSize),
    [query.results, start, pageSize],
  );

  if (selection.scope !== scope || (reset && selection.index !== 0) || (reachedEnd && requestedIndex > lastIndex)) {
    setSelection({ scope, index: currentIndex });
  }

  return {
    rows,
    pagination: {
      page: currentIndex + 1,
      totalPages: reachedEnd ? lastIndex + 1 : undefined,
      loading,
      previous: currentIndex > 0
        ? () => setSelection({ scope, index: currentIndex - 1 })
        : undefined,
      next: !loading && (currentIndex < lastIndex || query.status === "CanLoadMore")
        ? () => {
            setSelection({ scope, index: currentIndex + 1 });
            if (query.status === "CanLoadMore" && query.results.length < start + 2 * pageSize) {
              query.loadMore(pageSize);
            }
          }
        : undefined,
    },
  };
}
