"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { LiveCounts } from "./nav-items";

/*
 * The deposits and withdrawals waiting, as finance staff's 15-second check last read them (staff-alerts.tsx),
 * for the side menu and the phone menu: a deposit a colleague finished drops off the count without the page
 * being drawn again. The menus keep the page's own counts when they are newer (nav-items.ts, liveBadges).
 */

const Ctx = createContext<{ live: LiveCounts | null; set: (counts: LiveCounts) => void } | null>(null);

export function LiveCountsProvider({ children }: { children: ReactNode }) {
  const [live, set] = useState<LiveCounts | null>(null);
  const value = useMemo(() => ({ live, set }), [live]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The last check's counts; null before the first, or outside the back office's frame. */
export const useLiveCounts = (): LiveCounts | null => useContext(Ctx)?.live ?? null;

const ignore = () => {};
/** Hands the check's counts to the menus. */
export const useSetLiveCounts = (): ((counts: LiveCounts) => void) => useContext(Ctx)?.set ?? ignore;
