import { Fragment } from "react";

/**
 * A reference that wraps only after its hyphens: a request number (a UUID) breaks between its groups,
 * never inside one, and only when its cell is too narrow for it. Copying it gives it whole.
 */
export function RefText({ text }: { text: string }) {
  const parts = text.split("-");
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && (
        <>
          -<wbr />
        </>
      )}
    </Fragment>
  ));
}
