"use client";

import { Check, RefreshCw, Upload, UserPlus, X } from "lucide-react";
import { useTransition } from "react";
import { useConfirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { createGameAccountAction, pushGameCreditAction, recheckTransfersAction, settleTransferAction } from "@/server/actions/admin";
import type { AnyActionResult } from "@/lib/action";

function useAction() {
  const toast = useToast();
  const done = useI18n().t.admin.content.done;
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<AnyActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message || done);
      else toast.error(r.error);
    });
  return { pending, run };
}

/** The member page's Kickoff box: make the player, push credit waiting in the website wallet. */
export function GameAccountTools({ userId, hasAccount, siteBalance }: { userId: number; hasAccount: boolean; siteBalance: number }) {
  const g = useI18n().t.admin.content.games.account;
  const { pending, run } = useAction();

  if (!hasAccount) {
    return (
      <Button variant="secondary" size="sm" loading={pending} onClick={() => run(() => createGameAccountAction(userId))}>
        <UserPlus className="size-4" aria-hidden="true" />
        {g.create}
      </Button>
    );
  }
  if (siteBalance <= 0) return null;
  return (
    <Button variant="secondary" size="sm" loading={pending} onClick={() => run(() => pushGameCreditAction(userId))}>
      <Upload className="size-4" aria-hidden="true" />
      {g.push}
    </Button>
  );
}

/** The games page's "look in Kickoff's history now" button. */
export function RecheckTransfersButton({ disabled }: { disabled?: boolean }) {
  const { t } = useI18n();
  const { pending, run } = useAction();
  return (
    <Button variant="secondary" size="sm" disabled={disabled} loading={pending} onClick={() => run(() => recheckTransfersAction())}>
      <RefreshCw className="size-4" aria-hidden="true" />
      {t.admin.content.games.recheck}
    </Button>
  );
}

/**
 * Settle a transfer the history cannot tell about, after checking the player's credit in Kickoff:
 * "credited" (Kickoff did move it) or "not credited" (it did not). Each asks before it acts.
 */
export function SettleTransferButtons({ id }: { id: number }) {
  const ga = useI18n().t.admin.content.games;
  const ask = useConfirm();
  const { pending, run } = useAction();
  const settle = async (applied: boolean) => {
    const answer = await ask({
      title: applied ? ga.settleApplied : ga.settleNotApplied,
      note: applied ? ga.settleAppliedNote : ga.settleNotAppliedNote,
      confirmLabel: applied ? ga.settleApplied : ga.settleNotApplied,
      tone: "danger",
    });
    if (answer.ok) run(() => settleTransferAction(id, applied));
  };
  return (
    <span className="inline-flex gap-1">
      <Button variant="secondary" size="sm" disabled={pending} onClick={() => settle(true)}>
        <Check className="size-4" aria-hidden="true" />
        {ga.settleApplied}
      </Button>
      <Button variant="secondary" size="sm" disabled={pending} onClick={() => settle(false)}>
        <X className="size-4" aria-hidden="true" />
        {ga.settleNotApplied}
      </Button>
    </span>
  );
}
