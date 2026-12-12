"use client";

import { useId } from "react";
import { fromCoins, toCoins } from "@/lib/money";

/** Edit a price as gold / silver / copper, with a numeric keypad on phones. */
export function CoinInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (copper: number) => void;
  label: string;
}) {
  const id = useId();
  const { g, s, c } = toCoins(value);
  const set = (part: "g" | "s" | "c", raw: string) => {
    const n = Number(raw.replace(/\D/g, "")) || 0;
    const next = { g, s, c, [part]: n };
    onChange(fromCoins(next.g, Math.min(next.s, 99), Math.min(next.c, 99)));
  };
  const parts = [
    ["g", g, "gold"],
    ["s", s, "silver"],
    ["c", c, "copper"],
  ] as const;
  return (
    <div className="coin-input" role="group" aria-label={label}>
      {parts.map(([part, v, name]) => (
        <label key={part} className="coin-field" htmlFor={`${id}-${part}`}>
          <input
            id={`${id}-${part}`}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-label={`${label}, ${name}`}
            value={v === 0 ? "" : String(v)}
            placeholder="0"
            onChange={(e) => set(part, e.target.value)}
            onFocus={(e) => e.target.select()}
          />
          <span className={`coin-mark coin-${part}`} aria-hidden="true" />
        </label>
      ))}
    </div>
  );
}
