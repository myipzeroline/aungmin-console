"use client";

import { useId, useState } from "react";

/**
 * The two ends of a custom range in a GET form, to the minute (`<input type="datetime-local">`, read by the
 * server as Bangkok time; the end minute counts in full). Each end keeps the other in order, so the browser
 * asks for a fix before a backwards range is sent; before script loads the fields still send, and the server
 * refuses a backwards range. `inline`: one row with the labels for screen readers (the period filter);
 * `stacked`: each field under its label (a filter form). The parent gives a `key` that changes with the range,
 * so a new range starts the fields again.
 */
export function RangeFields({
  from,
  to,
  labels,
  className,
  variant = "inline",
}: {
  from: string;
  to: string;
  labels: { from: string; toLabel: string; to?: string };
  className: string;
  variant?: "inline" | "stacked";
}) {
  const id = useId();
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const inline = variant === "inline";
  const fromField = (
    <input
      id={`${id}-from`}
      type="datetime-local"
      name="from"
      defaultValue={from}
      max={end || undefined}
      onChange={(e) => setStart(e.target.value)}
      className={className}
      required={inline}
    />
  );
  const toField = (
    <input
      id={`${id}-to`}
      type="datetime-local"
      name="to"
      defaultValue={to}
      min={start || undefined}
      onChange={(e) => setEnd(e.target.value)}
      className={className}
      required={inline}
    />
  );
  if (!inline)
    return (
      <>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-ink-3">{labels.from}</span>
          {fromField}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-ink-3">{labels.toLabel}</span>
          {toField}
        </label>
      </>
    );
  return (
    <>
      <label className="sr-only" htmlFor={`${id}-from`}>
        {labels.from}
      </label>
      {fromField}
      <span className="text-sm text-ink-3" aria-hidden="true">
        {labels.to}
      </span>
      <label className="sr-only" htmlFor={`${id}-to`}>
        {labels.toLabel}
      </label>
      {toField}
    </>
  );
}
