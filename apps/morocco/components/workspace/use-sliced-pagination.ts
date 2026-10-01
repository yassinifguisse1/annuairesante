"use client";

import { useState } from "react";

type PaginationStatus = "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";

export function useSlicedPagination(
  resetKey: string,
  rowsLength: number,
  pageSize: number,
  paginationStatus: PaginationStatus,
  loadMore: () => void,
) {
  const [state, setState] = useState({
    resetKey,
    pageIndex: 0,
    pendingPage: null as number | null,
  });

  let next = state.resetKey === resetKey ? state : { resetKey, pageIndex: 0, pendingPage: null };
  if (
    next.pendingPage !== null &&
    (rowsLength > next.pendingPage * pageSize || paginationStatus === "Exhausted")
  ) {
    const maxPage = Math.max(0, Math.ceil(rowsLength / pageSize) - 1);
    next = {
      resetKey,
      pageIndex: Math.min(next.pendingPage, maxPage),
      pendingPage: null,
    };
  }
  if (
    next.resetKey !== state.resetKey ||
    next.pageIndex !== state.pageIndex ||
    next.pendingPage !== state.pendingPage
  ) {
    setState(next);
  }

  const start = next.pageIndex * pageSize;
  const hasPrevious = next.pageIndex > 0;
  const hasNext =
    rowsLength > start + pageSize ||
    paginationStatus === "CanLoadMore" ||
    paginationStatus === "LoadingMore";
  const isLoadingMore = paginationStatus === "LoadingMore" || next.pendingPage !== null;

  function goPrevious() {
    setState((current) => ({
      resetKey,
      pageIndex: Math.max(0, current.resetKey === resetKey ? current.pageIndex - 1 : 0),
      pendingPage: null,
    }));
  }

  function goNext() {
    const pageIndex = next.pageIndex;
    const upcoming = pageIndex + 1;
    if (rowsLength > upcoming * pageSize) {
      setState({ resetKey, pageIndex: upcoming, pendingPage: null });
      return;
    }
    if (paginationStatus === "CanLoadMore") {
      setState({ resetKey, pageIndex, pendingPage: upcoming });
      loadMore();
    }
  }

  return {
    start,
    pageIndex: next.pageIndex,
    hasPrevious,
    hasNext,
    isLoadingMore,
    goPrevious,
    goNext,
  };
}
