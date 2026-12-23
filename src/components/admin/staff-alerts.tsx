"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useSetLiveCounts } from "@/components/admin/live-counts";
import { isUnder } from "@/components/admin/nav-items";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { stripLocale } from "@/i18n/config";
import { fmt } from "@/i18n/format";
import { staffAlertsAction } from "@/server/actions/admin";

/** A short two-note chime, made on the spot (no sound file). Browsers keep it silent until the page has been used. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const start = ctx.currentTime;
    [880, 1320].forEach((hz, i) => {
      const at = start + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.3);
    });
    window.setTimeout(() => void ctx.close(), 1000);
  } catch {
    // no audio here: the toast still shows
  }
}

/**
 * Finance staff hear and see new deposits and withdrawals without reloading: every 15 seconds while the
 * tab is in view, then the page's data refreshes. The counts go to the menus each time, so one a colleague
 * finished drops off the count at once; on its own list the list is drawn again too. Draws nothing itself.
 */
export function StaffAlerts() {
  const a = useI18n().t.admin.shell.alerts;
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const setLive = useSetLiveCounts();
  const last = useRef<{ deposits: number; withdrawals: number } | null>(null);
  // The page in view, for the check below (which keeps running across pages).
  const page = useRef("");
  useEffect(() => {
    page.current = stripLocale(pathname ?? "");
  }, [pathname]);

  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      const r = await staffAlertsAction().catch(() => null);
      if (stopped || !r?.ok) return;
      const before = last.current;
      last.current = { deposits: r.deposits, withdrawals: r.withdrawals };
      setLive({ deposits: r.deposits, withdrawals: r.withdrawals, at: r.at });
      // The first answer only sets the mark: what already waits is on the screen.
      if (!before) return;
      let news = false;
      if (r.deposits > before.deposits) {
        toast.info(fmt(a.newDeposits, { n: r.deposits - before.deposits }));
        news = true;
      }
      if (r.withdrawals > before.withdrawals) {
        toast.info(fmt(a.newWithdrawals, { n: r.withdrawals - before.withdrawals }));
        news = true;
      }
      if (news) {
        chime();
        router.refresh();
        return;
      }
      // Fewer waiting: a colleague finished some. The list being viewed is drawn again without them.
      const fewer =
        (r.deposits < before.deposits && isUnder(page.current, "/deposits")) || (r.withdrawals < before.withdrawals && isUnder(page.current, "/withdrawals"));
      if (fewer) router.refresh();
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 15_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [a, toast, router, setLive]);

  return null;
}
