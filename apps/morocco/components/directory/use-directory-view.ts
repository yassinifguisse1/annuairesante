"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  DEFAULT_DIRECTORY_VIEW_MODE,
  DIRECTORY_VIEW_STORAGE_KEY,
  parseDirectoryViewMode,
  type DirectoryViewMode,
} from "@/domain/directory-view";

const CHANGE_EVENT = "annuaire-directory-view-change";

let memoryView: DirectoryViewMode = DEFAULT_DIRECTORY_VIEW_MODE;

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CHANGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

function getSnapshot() {
  try {
    const stored = window.localStorage.getItem(DIRECTORY_VIEW_STORAGE_KEY);
    memoryView = parseDirectoryViewMode(stored);
    return memoryView;
  } catch {
    return memoryView;
  }
}

function getServerSnapshot() {
  return DEFAULT_DIRECTORY_VIEW_MODE;
}

export function useDirectoryView(): [
  DirectoryViewMode,
  (mode: DirectoryViewMode) => void,
] {
  const view = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setView = useCallback((mode: DirectoryViewMode) => {
    memoryView = mode;

    try {
      window.localStorage.setItem(DIRECTORY_VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore quota / private-mode failures; memory still updates this tab.
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [view, setView];
}
