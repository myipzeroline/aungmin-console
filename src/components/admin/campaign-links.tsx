"use client";

import { Archive, ArchiveRestore, Link2, Pencil, Plus, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { useConfirm } from "@/components/admin/confirm";
import { Table, Td, Th } from "@/components/admin/ui";
import { CopyButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { Badge, EmptyState, Money } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { byResult, CHANNELS, NAME_MAX, NOTE_MAX, shareOf, suggestCode, type Channel } from "@/domain/campaigns";
import { useI18n } from "@/i18n/client";
import { fmt, formatDate, formatNumber } from "@/i18n/format";
import { archiveCampaignAction, createCampaignAction, updateCampaignAction } from "@/server/actions/admin";
import type { CampaignView } from "@/server/data/campaigns";

type Draft = { name: string; channel: Channel; code: string; note: string; codeTouched: boolean };
type Editing = { mode: "new" } | { mode: "edit"; campaign: CampaignView };

const blank = (): Draft => ({ name: "", channel: "facebook", code: suggestCode("facebook"), note: "", codeTouched: false });

/** "34 · 21%": how many of the sign-ups reached a stage, and their share. */
function StageCell({ n, signups }: { n: number; signups: number }) {
  const s = shareOf(n, signups);
  return (
    <span className="tnum whitespace-nowrap">
      {formatNumber(n)}
      {s !== null && <span className="text-ink-3"> · {Math.round(s * 100)}%</span>}
    </span>
  );
}

/**
 * The campaign links: each with the link to put in its advert (copied in one press), what it brought in the
 * period, and, for staff who run promotions, the means to make, rename or put away a link.
 */
export function CampaignLinks({ campaigns, canManage, site }: { campaigns: CampaignView[]; canManage: boolean; site: string | null }) {
  const { t, lang } = useI18n();
  const c = t.admin.content.campaigns;
  const toast = useToast();
  const ask = useConfirm();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [draft, setDraft] = useState<Draft>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<number | null>(null);

  const live = byResult(campaigns.filter((x) => x.archivedAt === null));
  const archived = campaigns.filter((x) => x.archivedAt !== null);
  const shown = showArchived ? [...live, ...archived] : live;
  const linkOf = (code: string) => `${site ?? "/"}c/${code}`;

  const open = (next: Editing) => {
    setErrors({});
    setFormError(null);
    setDraft(next.mode === "new" ? blank() : { name: next.campaign.name, channel: next.campaign.channel, code: next.campaign.code, note: next.campaign.note ?? "", codeTouched: true });
    setEditing(next);
  };

  const save = () =>
    start(async () => {
      const input = { name: draft.name, channel: draft.channel, code: draft.code, note: draft.note };
      const r = editing?.mode === "edit" ? await updateCampaignAction(editing.campaign.id, input) : await createCampaignAction(input);
      if (r.ok) {
        toast.success(r.message ?? c.saved);
        setEditing(null);
      } else {
        setErrors(r.fieldErrors ?? {});
        setFormError(r.fieldErrors ? null : r.error);
      }
    });

  const archive = async (campaign: CampaignView, put: boolean) => {
    if (put) {
      const answer = await ask({ title: c.archiveTitle, details: [[c.name, campaign.name], [c.link, campaign.link]], note: c.archiveNote, confirmLabel: c.archive });
      if (!answer.ok) return;
    }
    setBusyId(campaign.id);
    start(async () => {
      const r = await archiveCampaignAction(campaign.id, put);
      setBusyId(null);
      if (r.ok) toast.success(r.message ?? c.saved);
      else toast.error(r.error);
    });
  };

  return (
    <section aria-labelledby="campaign-links" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="campaign-links" className="text-base font-semibold text-ink">
            {c.linksTitle}
          </h2>
          <p className="text-sm text-ink-2">{site ? c.linksHint : c.noSite}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {archived.length > 0 && (
            <Button variant="ghost" size="sm" aria-pressed={showArchived} onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? c.hideArchived : fmt(c.showArchived, { n: archived.length })}
            </Button>
          )}
          {canManage && (
            <Button size="sm" onClick={() => open({ mode: "new" })}>
              <Plus className="size-4" aria-hidden="true" />
              {c.create}
            </Button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-card border border-line bg-surface shadow-card">
          <EmptyState
            icon={<Link2 className="size-5" aria-hidden="true" />}
            title={c.emptyTitle}
            description={c.emptyText}
            action={
              canManage ? (
                <Button onClick={() => open({ mode: "new" })}>
                  <Plus className="size-4" aria-hidden="true" />
                  {c.create}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <Table minWidth={1080}>
          <thead>
            <tr>
              <Th>{c.campaign}</Th>
              <Th>{c.link}</Th>
              <Th align="right">{c.clicks}</Th>
              <Th align="right">{c.stages.signups}</Th>
              <Th align="right">{c.stages.bound}</Th>
              <Th align="right">{c.stages.firstDeposit}</Th>
              <Th align="right">{c.stages.repeat}</Th>
              <Th align="right">{c.deposited}</Th>
              {canManage && <Th align="right">{c.actions}</Th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((x) => {
              const f = x.funnel;
              return (
                <tr key={x.id} className={x.archivedAt !== null ? "text-ink-3" : undefined}>
                  <Td>
                    <span className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">{x.name}</span>
                        <Badge tone="brand">{c.channels[x.channel]}</Badge>
                        {x.archivedAt !== null && <Badge>{c.archived}</Badge>}
                      </span>
                      <span className="text-xs text-ink-3">
                        {fmt(c.madeOn, { date: formatDate(x.createdAt, lang) })}
                        {x.note ? ` · ${x.note}` : ""}
                      </span>
                    </span>
                  </Td>
                  <Td>
                    <span className="flex items-center gap-2">
                      <code className="max-w-56 truncate rounded-[6px] bg-panel px-2 py-1 text-xs text-ink-2" title={x.link}>
                        {x.link}
                      </code>
                      <CopyButton text={x.link} label={c.copy} />
                    </span>
                  </Td>
                  <Td align="right">
                    <span className="tnum">{formatNumber(x.clicks)}</span>
                  </Td>
                  <Td align="right">
                    <span className="tnum">{formatNumber(f.signups)}</span>
                  </Td>
                  <Td align="right">
                    <StageCell n={f.bound} signups={f.signups} />
                  </Td>
                  <Td align="right">
                    <StageCell n={f.firstDeposit} signups={f.signups} />
                  </Td>
                  <Td align="right">
                    <StageCell n={f.repeat} signups={f.signups} />
                  </Td>
                  <Td align="right">
                    <Money satang={f.deposited} decimals="auto" />
                  </Td>
                  {canManage && (
                    <Td align="right">
                      <span className="inline-flex gap-1">
                        <Button variant="ghost" size="iconSm" aria-label={fmt(c.editOne, { name: x.name })} onClick={() => open({ mode: "edit", campaign: x })}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          loading={pending && busyId === x.id}
                          disabled={pending}
                          aria-label={fmt(x.archivedAt === null ? c.archiveOne : c.restoreOne, { name: x.name })}
                          onClick={() => void archive(x, x.archivedAt === null)}
                        >
                          {!(pending && busyId === x.id) && (x.archivedAt === null ? <Archive className="size-4" aria-hidden="true" /> : <ArchiveRestore className="size-4" aria-hidden="true" />)}
                        </Button>
                      </span>
                    </Td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.mode === "edit" ? c.editTitle : c.createTitle}
        description={editing?.mode === "edit" ? c.editHint : c.createHint}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={pending}>
              {t.common.cancel}
            </Button>
            <Button onClick={save} loading={pending}>
              {editing?.mode === "edit" ? c.save : c.create}
            </Button>
          </div>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <FormError message={formError} />
          <Field label={c.name} htmlFor="campaign-name" hint={c.nameHint} error={errors.name}>
            <Input
              id="campaign-name"
              value={draft.name}
              maxLength={NAME_MAX}
              aria-invalid={!!errors.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder={c.namePlaceholder}
            />
          </Field>
          <Field label={c.channel} htmlFor="campaign-channel" error={errors.channel}>
            <Select
              id="campaign-channel"
              value={draft.channel}
              onChange={(e) => {
                const channel = e.target.value as Channel;
                // A code nobody typed follows the channel it was suggested for.
                setDraft((d) => ({ ...d, channel, code: d.codeTouched ? d.code : suggestCode(channel) }));
              }}
            >
              {CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {c.channels[ch]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={c.code} htmlFor="campaign-code" hint={editing?.mode === "edit" ? c.codeFixed : c.codeHint} error={errors.code}>
            <div className="flex gap-2">
              <Input
                id="campaign-code"
                value={draft.code}
                maxLength={24}
                readOnly={editing?.mode === "edit"}
                aria-invalid={!!errors.code}
                className="font-mono uppercase"
                onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""), codeTouched: true }))}
              />
              {editing?.mode !== "edit" && (
                <Button type="button" variant="secondary" size="icon" aria-label={c.newCode} onClick={() => setDraft((d) => ({ ...d, code: suggestCode(d.channel), codeTouched: false }))}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </Field>
          <p className="rounded-control bg-panel px-3 py-2 text-sm text-ink-2">
            {c.linkWillBe} <code className="break-all text-ink">{linkOf(draft.code || "…")}</code>
          </p>
          <Field label={c.note} htmlFor="campaign-note" optional error={errors.note}>
            <Textarea
              id="campaign-note"
              value={draft.note}
              maxLength={NOTE_MAX}
              aria-invalid={!!errors.note}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              placeholder={c.notePlaceholder}
            />
          </Field>
        </form>
      </Sheet>
    </section>
  );
}
