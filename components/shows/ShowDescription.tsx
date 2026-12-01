"use client";

import { useState } from "react";

/** The show's description: two lines on phones with "More about the show", in full from desktop up. */
export function ShowDescription({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5 max-w-[720px]">
      <p className={`m-0 text-ink-soft ${open ? "" : "max-lg:line-clamp-2"}`}>{text}</p>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="mt-2 min-h-11 font-mono text-xs uppercase tracking-[0.08em] underline underline-offset-4 lg:hidden">
          More about the show
        </button>
      )}
    </div>
  );
}
