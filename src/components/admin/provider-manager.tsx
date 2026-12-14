"use client";

import { Pencil, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, type Category } from "@/domain/kickoff-lobby";
import { imageSrc } from "@/domain/media-ref";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/cn";
import { saveProviderAction, syncCatalogAction } from "@/server/actions/admin";
import type { ProviderRow } from "@/server/services/kickoff-providers";

/** A steady tint per provider name, for cards without a picture. */
const hueOf = (name: string) => [...name].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 360, 0);

/** The provider's card art as the member site shows it (16:10): staff's picture, or its name on a tint. */
function ProviderArt({ name, src, className }: { name: string; src: string | null; className?: string }) {
  const hue = hueOf(name);
  return (
    <span
      className={cn("relative grid aspect-[16/10] shrink-0 place-items-center overflow-hidden rounded-control px-2 text-center", className)}
      style={{ background: `linear-gradient(150deg, oklch(0.46 0.13 ${hue}), oklch(0.24 0.08 ${(hue + 40) % 360}))` }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="text-xs leading-tight font-bold text-white/90">{name}</span>
      )}
    </span>
  );
}

/** One provider: its card, what Kickoff says about it, staff's choices, and the editor. */
export function ProviderItem({ p }: { p: ProviderRow }) {
  const { t } = useI18n();
  const lb = t.admin.content.lobby;
  return (
    <li className={cn("flex items-center gap-3 rounded-card border border-line bg-surface p-2.5", (p.hidden || p.gone) && "opacity-60")}>
      <ProviderArt name={p.name} src={imageSrc(p.image, 320)} className="w-24" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{p.name}</p>
        <p className="mt-0.5 text-xs text-ink-3">
          {p.hasGames ? fmt(lb.games, { n: p.gameCount }) : lb.ownLobby} · {fmt(lb.kickoffType, { type: p.kickoffType || "-" })}
          {p.sort !== null && <> · {fmt(lb.sortShort, { n: p.sort })}</>}
        </p>
        <p className="mt-1 flex flex-wrap gap-1">
          {p.maintenance && <Badge tone="warning">{lb.maintenance}</Badge>}
          {p.hidden && <Badge tone="outline">{lb.hidden}</Badge>}
          {p.gone && <Badge tone="danger">{lb.gone}</Badge>}
          {p.chosen && <Badge tone="outline">{lb.chosen}</Badge>}
          {p.hasGames && p.gameCount === 0 && !p.maintenance && <Badge tone="outline">{lb.noGames}</Badge>}
        </p>
      </div>
      <ProviderEditor p={p} />
    </li>
  );
}

function ProviderEditor({ p }: { p: ProviderRow }) {
  const { t } = useI18n();
  const lb = t.admin.content.lobby;
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [category, setCategory] = useState<Category | "">(p.chosen ?? "");
  const [sort, setSort] = useState(p.sort === null ? "" : String(p.sort));
  const [hidden, setHidden] = useState(p.hidden);
  const [file, setFile] = useState<File | null>(null);
  const [removePicture, setRemovePicture] = useState(false);
  const [preview, setPreview] = useState<string | null>(imageSrc(p.image, 480));
  const [error, setError] = useState<string | null>(null);
  const kickoffTab = p.byKickoff;
  const box = "h-11 w-full rounded-control border border-line bg-surface px-3 text-base";

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} aria-label={fmt(lb.editOf, { name: p.name })}>
        <Pencil className="size-4" aria-hidden="true" />
        <span className="max-sm:sr-only">{lb.edit}</span>
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={p.name}
        footer={
          <div className="flex items-center gap-3">
            {error && <p className="min-w-0 flex-1 text-sm text-danger">{error}</p>}
            <Button
              size="lg"
              className="ml-auto"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const fd = new FormData();
                  fd.set("category", category);
                  fd.set("sort", sort);
                  if (hidden) fd.set("hidden", "on");
                  if (file) fd.set("image", file);
                  else if (removePicture) fd.set("removeImage", "on");
                  const r = await saveProviderAction(p.lobbyId, fd);
                  if (!r.ok) return setError(r.error);
                  setError(null);
                  toast.success(r.message ?? t.admin.content.done);
                  setOpen(false);
                })
              }
            >
              {lb.save}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="flex gap-4">
            <ProviderArt name={p.name} src={removePicture && !file ? null : preview} className="w-40" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
              <p className="font-medium">{lb.picture}</p>
              <p className="text-xs text-ink-3">{lb.pictureHint}</p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label={lb.picture}
                className="block w-full text-sm file:mr-3 file:rounded-[8px] file:border-0 file:bg-panel file:px-3 file:py-2 file:font-semibold"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFile(f);
                  setPreview(f ? URL.createObjectURL(f) : imageSrc(p.image, 480));
                }}
              />
              {p.image && !file && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={removePicture} onChange={(e) => setRemovePicture(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />
                  {lb.removePicture}
                </label>
              )}
            </div>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{lb.category}</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as Category | "")} className={box}>
              <option value="">{kickoffTab ? fmt(lb.categoryKickoff, { name: lb.categories[kickoffTab] }) : lb.categoryNone}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {lb.categories[c]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{lb.sort}</span>
            <input value={sort} inputMode="numeric" onChange={(e) => setSort(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder={p.position === null ? "-" : String(p.position)} className={box} />
            <span className="text-xs text-ink-3">{lb.sortHint}</span>
          </label>

          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
            <span>
              <span className="font-medium">{lb.hide}</span>
              <span className="block text-xs text-ink-3">{lb.hideHint}</span>
            </span>
          </label>
        </div>
      </Sheet>
    </>
  );
}

/** Copy Kickoff's providers and games now, instead of waiting for the scheduler. */
export function SyncCatalogButton({ disabled }: { disabled?: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={disabled}
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await syncCatalogAction();
          if (r.ok) toast.success(r.message ?? t.admin.content.done);
          else toast.error(r.error);
        })
      }
    >
      <RefreshCw className="size-4" aria-hidden="true" />
      {t.admin.content.lobby.sync}
    </Button>
  );
}
