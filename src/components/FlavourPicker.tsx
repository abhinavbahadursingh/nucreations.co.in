"use client";
import { useState } from "react";
import { copy, flavours } from "@/config/site";
import { S } from "@/lib/store";

/** Only rendered when flavours exist in the config. */
export function FlavourPicker() {
  const [i, set] = useState(0);
  const go = (k: number) => { const n = (k + flavours.length) % flavours.length; set(n); S.flavour = n; return n; };
  return (
    <div className="mt-6" data-rise>
      <div role="radiogroup" aria-label={copy.product.choose} className="flex flex-wrap gap-x-6 gap-y-1"
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!d) return; e.preventDefault(); const n = go(i + d); (e.currentTarget.children[n] as HTMLElement).focus();
        }}>
        {flavours.map((f, k) => <button key={f.name} type="button" role="radio" aria-checked={k === i} tabIndex={k === i ? 0 : -1} className="flav" onClick={() => go(k)}>{f.name}</button>)}
      </div>
      <p className="lead mt-3" aria-live="polite">{flavours[i].note}</p>
    </div>
  );
}
