"use client";

import type { UsePaginatedQueryResult } from "convex/react";
import { useState } from "react";

export const ADMIN_TABLE_PAGE_SIZE = 10;

export function useAdminTablePages<Row>(query: UsePaginatedQueryResult<Row>) {
  const [requestedIndex, setRequestedIndex] = useState(0);
  const reachedEnd = query.status === "Exhausted";
  const lastIndex = Math.max(0, Math.ceil(query.results.length / ADMIN_TABLE_PAGE_SIZE) - 1);
  const currentIndex = Math.min(requestedIndex, lastIndex);
  const loading = query.status === "LoadingMore";
  const start = currentIndex * ADMIN_TABLE_PAGE_SIZE;

  if (reachedEnd && requestedIndex > lastIndex) {
    setRequestedIndex(lastIndex);
  }

  return {
    rows: query.results.slice(start, start + ADMIN_TABLE_PAGE_SIZE),
    pagination: {
      page: currentIndex + 1,
      totalPages: reachedEnd ? lastIndex + 1 : undefined,
      loading,
      previous: currentIndex > 0 ? () => setRequestedIndex(currentIndex - 1) : undefined,
      next: currentIndex < lastIndex || query.status === "CanLoadMore"
        ? () => {
            setRequestedIndex(currentIndex + 1);
            if (currentIndex === lastIndex) query.loadMore(ADMIN_TABLE_PAGE_SIZE);
          }
        : undefined,
    },
  };
}
