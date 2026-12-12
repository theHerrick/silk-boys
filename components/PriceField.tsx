"use client";

import type { ItemQuote } from "@/lib/umbral";
import type { Metric } from "@/lib/prefs";
import { CoinInput } from "./CoinInput";
import { Coins } from "./Coins";
import { ItemLink } from "./ItemLink";

export const METRIC_LABEL: Record<Metric, string> = {
  minp: "Lowest buyout",
  mkt: "Market value",
  med: "Median",
};

/**
 * One item's price: the live auction value, its 7-day average, and an
 * editable price the calculation uses. Editing sets an override.
 */
export function PriceField({
  quote,
  fallbackName,
  itemId,
  metric,
  value,
  overridden,
  onChange,
  onReset,
  perLabel,
}: {
  quote: ItemQuote | undefined;
  fallbackName: string;
  itemId: number;
  metric: Metric;
  value: number | null;
  overridden: boolean;
  onChange: (copper: number) => void;
  onReset: () => void;
  perLabel?: string;
}) {
  const live = quote?.current?.[metric];
  const week = quote?.weekAvg?.[metric];
  const name = quote?.name ?? fallbackName;
  return (
    <div className="price-field">
      <div className="price-head">
        <ItemLink id={itemId} name={name} icon={quote?.icon} quality={quote?.quality} />
        {perLabel ? <span className="muted small">{perLabel}</span> : null}
      </div>
      <div className="price-edit">
        <CoinInput label={`${name} price per unit`} value={value ?? 0} onChange={onChange} />
        {overridden ? <span className="tag tag-edited">Your price</span> : null}
      </div>
      <dl className="price-facts">
        <div>
          <dt>{METRIC_LABEL[metric]}</dt>
          <dd>
            {quote === undefined ? (
              <span className="muted">Loading…</span>
            ) : live != null ? (
              <Coins copper={live} size="sm" />
            ) : (
              <span className="muted">Not listed</span>
            )}
          </dd>
        </div>
        <div>
          <dt>7-day average</dt>
          <dd>
            {quote === undefined ? (
              <span className="muted">Loading…</span>
            ) : week != null ? (
              <Coins copper={week} size="sm" />
            ) : (
              <span className="muted">No history</span>
            )}
          </dd>
        </div>
        {quote?.current ? (
          <div>
            <dt>Listed</dt>
            <dd>{quote.current.qty.toLocaleString("en-GB")}</dd>
          </div>
        ) : null}
      </dl>
      {live != null && week != null && live < week * 0.5 ? (
        <p className="hint">
          This is under half the 7-day average, so there are probably only a few auctions this cheap. Check the
          price before buying in bulk.
        </p>
      ) : null}
      {(overridden && live != null) || week != null ? (
        <div className="price-actions">
          {overridden && live != null ? (
            <button type="button" className="link-button" onClick={onReset}>
              Use live price
            </button>
          ) : null}
          {week != null && value !== week ? (
            <button type="button" className="link-button" onClick={() => onChange(week)}>
              Use 7-day average
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
