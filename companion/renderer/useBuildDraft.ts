import { useCallback, useEffect, useRef, useState } from "react";
import type { ImportedDotBuild } from "../shared/types";

const MAX_HISTORY = 50;

type DraftState = {
  past: ImportedDotBuild[];
  present: ImportedDotBuild | null;
  future: ImportedDotBuild[];
  dirty: boolean;
};

export function useBuildDraft(externalBuild: ImportedDotBuild | null) {
  const externalKey = externalBuild
    ? `${externalBuild.id ?? ""}|${externalBuild.importedAt}|${externalBuild.updatedAt ?? ""}`
    : "none";
  const lastExternalKey = useRef(externalKey);

  const [state, setState] = useState<DraftState>(() => ({
    past: [],
    present: externalBuild,
    future: [],
    dirty: false
  }));

  useEffect(() => {
    if (externalKey !== lastExternalKey.current) {
      lastExternalKey.current = externalKey;
      setState({
        past: [],
        present: externalBuild,
        future: [],
        dirty: false
      });
    }
  }, [externalKey, externalBuild]);

  const update = useCallback((updater: (current: ImportedDotBuild) => ImportedDotBuild) => {
    setState((prev) => {
      if (!prev.present) return prev;
      const next = updater(prev.present);
      if (next === prev.present) return prev;
      const past = prev.past.length >= MAX_HISTORY
        ? [...prev.past.slice(prev.past.length - MAX_HISTORY + 1), prev.present]
        : [...prev.past, prev.present];
      return {
        past,
        present: { ...next, updatedAt: new Date().toISOString() },
        future: [],
        dirty: true
      };
    });
  }, []);

  const replace = useCallback((nextBuild: ImportedDotBuild, dirty = true) => {
    setState((prev) => ({
      past: prev.present ? [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present] : [],
      present: nextBuild,
      future: [],
      dirty
    }));
  }, []);

  const undo = useCallback(() => {
    setState((prev) => {
      if (!prev.past.length || !prev.present) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future.slice(0, MAX_HISTORY - 1)],
        dirty: true
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (!prev.future.length || !prev.present) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present],
        present: next,
        future: prev.future.slice(1),
        dirty: true
      };
    });
  }, []);

  const markSaved = useCallback((saved: ImportedDotBuild) => {
    const key = `${saved.id ?? ""}|${saved.importedAt}|${saved.updatedAt ?? ""}`;
    lastExternalKey.current = key;
    setState((prev) => ({
      ...prev,
      present: saved,
      dirty: false
    }));
  }, []);

  return {
    draft: state.present,
    dirty: state.dirty,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    update,
    replace,
    undo,
    redo,
    markSaved
  };
}
