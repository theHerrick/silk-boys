"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { calculate, type Duration } from "@/lib/calc";
import { fetcher } from "@/lib/fetcher";
import { formatMoney } from "@/lib/money";
import { usePrefs, type Metric, type Prefs } from "@/lib/prefs";
import type { HouseSet, ItemQuote, Recipe } from "@/lib/umbral";
import { Coins } from "./Coins";
import { ItemSearch } from "./ItemSearch";
import { METRIC_LABEL, PriceField } from "./PriceField";

const REGION_LABEL = { eu: "Europe", us: "Americas" } as const;
const FACTION_LABEL = { horde: "Horde", alliance: "Alliance", neutral: "Blackwater" } as const;
const RULESET_LABEL: Record<string, string> = { pvp: "PvP", normal: "PvE", rp: "Roleplay", rppvp: "Roleplay PvP" };
const DURATIONS: Duration[] = [2, 8, 24];

/** Common tailoring conversions. `spell` is the recipe's crafting spell id. */
const PRESETS = [
  { label: "Silk", cloth: { id: 4306, name: "Silk Cloth" }, spell: 3839, ratio: 4 },
  { label: "Mageweave", cloth: { id: 4338, name: "Mageweave Cloth" }, spell: 3865, ratio: 5 },
  { label: "Runecloth", cloth: { id: 14047, name: "Runecloth" }, spell: 18401, ratio: 5 },
] as const;

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function ago(ts: number, now: number) {
  const mins = Math.max(0, Math.round((now - ts * 1000) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  return `${h} h ${mins % 60} min ago`;
}

function sortRecipes(recipes: Recipe[]) {
  return [...recipes].sort((a, b) => a.reagents.length - b.reagents.length || a.name.localeCompare(b.name));
}

function NumberInput({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  label,
  id,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  id: string;
}) {
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min, Math.floor(n)));
  return (
    <div className="stepper">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(clamp(value - step))}>
        −
      </button>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        value={String(value)}
        onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, "")) || 0))}
        onFocus={(e) => e.target.select()}
      />
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(clamp(value + step))}>
        +
      </button>
    </div>
  );
}

function MarketPicker({ prefs, update, sets }: { prefs: Prefs; update: (p: Partial<Prefs>) => void; sets: HouseSet[] | undefined }) {
  return (
    <div className="market" role="group" aria-label="Auction house">
      <label>
        <span className="visually-hidden">Region</span>
        <select value={prefs.region} onChange={(e) => update({ region: e.target.value as Prefs["region"] })}>
          {(Object.keys(REGION_LABEL) as Prefs["region"][]).map((r) => (
            <option key={r} value={r}>
              {REGION_LABEL[r]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="visually-hidden">Realm type</span>
        <select value={prefs.ruleset} onChange={(e) => update({ ruleset: e.target.value })}>
          {(sets ?? [{ ruleset: prefs.ruleset, label: RULESET_LABEL[prefs.ruleset] ?? "…" } as HouseSet]).map((s) => (
            <option key={s.ruleset} value={s.ruleset}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="visually-hidden">Faction</span>
        <select value={prefs.faction} onChange={(e) => update({ faction: e.target.value as Prefs["faction"] })}>
          {(Object.keys(FACTION_LABEL) as Prefs["faction"][]).map((f) => (
            <option key={f} value={f}>
              {FACTION_LABEL[f]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function Calculator() {
  const [prefs, update] = usePrefs();
  const [overrides, setOverrides] = useState<Record<number, number>>({});
  const now = useNow();

  // --- market ---
  const houses = useSWR<{ sets: HouseSet[] }>(`/api/houses?region=${prefs.region}`, fetcher);
  const set = houses.data?.sets.find((s) => s.ruleset === prefs.ruleset) ?? houses.data?.sets[0];
  const house = set?.houses[prefs.faction];
  const neutral = prefs.faction === "neutral";

  // --- recipes using the main item ---
  const recipesRes = useSWR<{ recipes: Recipe[] }>(`/api/recipes?reagent=${prefs.mainItem.id}`, fetcher);
  const recipes = useMemo(() => sortRecipes(recipesRes.data?.recipes ?? []), [recipesRes.data]);
  const recipe = recipes.find((r) => r.spell === prefs.recipeSpell) ?? recipes[0];
  const mainPerCraft = recipe?.reagents.find(([id]) => id === prefs.mainItem.id)?.[1] ?? 1;
  const otherReagents = recipe?.reagents.filter(([id]) => id !== prefs.mainItem.id) ?? [];

  // --- prices ---
  const ids = recipe ? [prefs.mainItem.id, recipe.product, ...otherReagents.map(([id]) => id)] : [prefs.mainItem.id];
  const quotesRes = useSWR<{ quotes: ItemQuote[] }>(
    house ? `/api/quotes?region=${prefs.region}&house=${house}&ids=${ids.join(",")}` : null,
    fetcher,
    { refreshInterval: 15 * 60_000, keepPreviousData: true },
  );
  const quoteFor = (id: number) => quotesRes.data?.quotes.find((q) => q.id === id);
  const priceFor = (id: number, metric: Metric = prefs.metric) =>
    overrides[id] ?? quoteFor(id)?.current?.[metric] ?? null;
  const setOverride = (id: number, copper: number) => setOverrides((o) => ({ ...o, [id]: copper }));
  const clearOverride = (id: number) =>
    setOverrides((o) => {
      const next = { ...o };
      delete next[id];
      return next;
    });

  const mainQuote = quoteFor(prefs.mainItem.id);
  const productQuote = recipe ? quoteFor(recipe.product) : undefined;
  const mainPrice = priceFor(prefs.mainItem.id);
  const productPrice = recipe ? priceFor(recipe.product) : null;
  const vendorPrice = productQuote?.vendorPrice ?? 0;

  const result =
    recipe && mainPrice != null && productPrice != null
      ? calculate({
          quantity: prefs.quantity,
          mainPerCraft,
          mainPrice,
          otherReagents: otherReagents.map(([id, n]) => ({ perCraft: n, price: priceFor(id) })),
          productPerCraft: recipe.qty,
          productPrice,
          productVendorPrice: vendorPrice,
          neutralHouse: neutral,
          duration: prefs.duration,
          relists: prefs.relists,
        })
      : null;

  const scanTimes = (quotesRes.data?.quotes ?? []).flatMap((q) => (q.current ? [q.current.ts] : []));
  const scanTs = scanTimes.length ? Math.min(...scanTimes) : null;
  const error = houses.error ?? recipesRes.error ?? quotesRes.error;
  const productName = productQuote?.name ?? recipe?.name ?? "product";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <h1>Silk Boys: Profit Margin Calculator</h1>
        </div>
        <MarketPicker prefs={prefs} update={update} sets={houses.data?.sets} />
      </header>

      {error ? (
        <p className="banner banner-error" role="alert">
          {error.message}
        </p>
      ) : null}

      <main className="layout">
        <div className="steps">
          <section className="presets" aria-labelledby="presets-h">
            <h2 id="presets-h">Presets</h2>
            <div className="preset-list">
              {PRESETS.map((p) => {
                const active = prefs.mainItem.id === p.cloth.id && recipe?.spell === p.spell;
                return (
                  <button
                    key={p.spell}
                    type="button"
                    className="preset"
                    aria-pressed={active}
                    aria-label={`${p.label} to ${p.label} Bolt, ${p.ratio} cloth makes 1 bolt`}
                    onClick={() => update({ mainItem: p.cloth, recipeSpell: p.spell })}
                  >
                    <span className="preset-from">{p.label}</span>
                    <span className="preset-to">{p.ratio} → 1 bolt</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="step" aria-labelledby="buy-h">
            <h2 id="buy-h">Buy</h2>
            <ItemSearch
              key={prefs.mainItem.id}
              current={prefs.mainItem}
              onPick={(item) => update({ mainItem: { id: item.id, name: item.name }, recipeSpell: null })}
            />
            <div className="field">
              <label htmlFor="qty">How many to buy</label>
              <NumberInput
                id="qty"
                label="quantity"
                value={prefs.quantity}
                step={mainPerCraft * 5}
                max={1_000_000}
                onChange={(quantity) => update({ quantity })}
              />
            </div>
            <PriceField
              itemId={prefs.mainItem.id}
              fallbackName={prefs.mainItem.name}
              quote={mainQuote}
              metric={prefs.metric}
              value={mainPrice}
              overridden={overrides[prefs.mainItem.id] != null}
              onChange={(c) => setOverride(prefs.mainItem.id, c)}
              onReset={() => clearOverride(prefs.mainItem.id)}
              perLabel="per unit"
            />
          </section>

          <section className="step" aria-labelledby="craft-h">
            <h2 id="craft-h">Craft</h2>
            {recipesRes.isLoading ? (
              <p className="muted">Finding recipes…</p>
            ) : recipes.length === 0 ? (
              <p className="empty">
                No recipe uses {prefs.mainItem.name}. Search for a crafting material such as a cloth, ore or herb.
              </p>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="recipe">Recipe</label>
                  <select
                    id="recipe"
                    value={recipe?.spell}
                    onChange={(e) => update({ recipeSpell: Number(e.target.value) })}
                  >
                    {recipes.map((r) => (
                      <option key={r.spell} value={r.spell}>
                        {r.name} ({r.profession.replace("-", " ")})
                      </option>
                    ))}
                  </select>
                </div>
                {recipe ? (
                  <p className="ratio">
                    {mainPerCraft} × {prefs.mainItem.name}
                    {otherReagents.map(([id, n]) => ` + ${n} × ${quoteFor(id)?.name ?? "reagent"}`).join("")} makes{" "}
                    {recipe.qty} × {productName}
                  </p>
                ) : null}
                {otherReagents.map(([id, n]) => (
                  <PriceField
                    key={id}
                    itemId={id}
                    fallbackName="Other reagent"
                    quote={quoteFor(id)}
                    metric={prefs.metric}
                    value={priceFor(id)}
                    overridden={overrides[id] != null}
                    onChange={(c) => setOverride(id, c)}
                    onReset={() => clearOverride(id)}
                    perLabel={`${n} per craft`}
                  />
                ))}
              </>
            )}
          </section>

          {recipe ? (
            <section className="step" aria-labelledby="sell-h">
              <h2 id="sell-h">Sell</h2>
              <PriceField
                itemId={recipe.product}
                fallbackName={recipe.name}
                quote={productQuote}
                metric={prefs.metric}
                value={productPrice}
                overridden={overrides[recipe.product] != null}
                onChange={(c) => setOverride(recipe.product, c)}
                onReset={() => clearOverride(recipe.product)}
                perLabel="per unit"
              />
              <div className="grid-2">
                <div className="field">
                  <span className="label" id="dur-l">
                    Auction length
                  </span>
                  <div className="segmented" role="radiogroup" aria-labelledby="dur-l">
                    {DURATIONS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        role="radio"
                        aria-checked={prefs.duration === d}
                        onClick={() => update({ duration: d })}
                      >
                        {d} h
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="relists">Times it expires before selling</label>
                  <NumberInput
                    id="relists"
                    label="expiries"
                    value={prefs.relists}
                    max={50}
                    onChange={(relists) => update({ relists })}
                  />
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <aside id="ledger" className="ledger" aria-labelledby="ledger-h">
          <div className="ledger-top">
            <h2 id="ledger-h">Profit</h2>
            <label className="metric">
              <span className="visually-hidden">Price to use</span>
              <select value={prefs.metric} onChange={(e) => update({ metric: e.target.value as Metric })}>
                {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
                  <option key={m} value={m}>
                    {METRIC_LABEL[m]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {result ? (
            <>
              <p className={`profit ${result.profit >= 0 ? "gain" : "loss"}`}>
                <Coins copper={result.profit} size="xl" signed />
              </p>
              <p className="profit-sub">
                {result.margin != null ? `${Math.round(result.margin * 100)}% return` : null}
                {result.crafts > 0 ? ` on ${result.crafts.toLocaleString("en-GB")} crafts` : null}
              </p>

              <table className="lines">
                <tbody>
                  <tr>
                    <th scope="row">
                      Buy {prefs.quantity.toLocaleString("en-GB")} {prefs.mainItem.name}
                    </th>
                    <td>
                      <Coins copper={-result.mainCost} size="sm" />
                    </td>
                  </tr>
                  {otherReagents.length ? (
                    <tr>
                      <th scope="row">Other reagents{result.otherUnknown ? " (some unpriced)" : ""}</th>
                      <td>
                        <Coins copper={-result.otherCost} size="sm" />
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <th scope="row">
                      Sell {result.products.toLocaleString("en-GB")} at {formatMoney(result.unitSalePrice)}
                    </th>
                    <td>
                      <Coins copper={result.revenue} size="sm" />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Auction house cut ({neutral ? "15" : "5"}%)</th>
                    <td>
                      <Coins copper={-result.cut} size="sm" />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      Deposits lost
                      {prefs.relists ? ` (${prefs.relists} expir${prefs.relists === 1 ? "y" : "ies"})` : ""}
                    </th>
                    <td>
                      <Coins copper={-result.depositLost} size="sm" />
                    </td>
                  </tr>
                </tbody>
              </table>

              <dl className="facts">
                <div>
                  <dt>Deposit</dt>
                  <dd>
                    <Coins copper={result.deposit} size="sm" />
                    <span className="muted small"> refunded on sale</span>
                  </dd>
                </div>
                <div>
                  <dt>Gold needed up front</dt>
                  <dd>
                    <Coins copper={result.upfront} size="sm" />
                  </dd>
                </div>
                {result.breakEvenMainPrice != null ? (
                  <div>
                    <dt>Break-even {prefs.mainItem.name} price</dt>
                    <dd>
                      <Coins copper={result.breakEvenMainPrice} size="sm" />
                    </dd>
                  </div>
                ) : null}
              </dl>

              {result.leftover > 0 ? (
                <p className="note">
                  {result.leftover} {prefs.mainItem.name} left over: each craft needs {mainPerCraft}.{" "}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => update({ quantity: result.mainUsed })}
                  >
                    Buy {result.mainUsed} instead
                  </button>
                </p>
              ) : null}
              {!productQuote?.vendorPrice && productQuote ? (
                <p className="note">
                  {productName} has no vendor price, so the listing pays the 1c minimum deposit.
                </p>
              ) : null}
            </>
          ) : (
            <p className="empty">
              {quotesRes.isLoading || recipesRes.isLoading || houses.isLoading
                ? "Loading auction prices…"
                : recipe
                  ? "Enter a price for each item to see the profit."
                  : "Pick an item that a recipe uses."}
            </p>
          )}

          <footer className="ledger-foot">
            <p>
              {scanTs && now ? (
                <>
                  Auction scan{" "}
                  <time dateTime={new Date(scanTs * 1000).toISOString()}>
                    {new Date(scanTs * 1000).toLocaleString(undefined, {
                      weekday: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                  , {ago(scanTs, now)}. {REGION_LABEL[prefs.region]} {set?.label} {FACTION_LABEL[prefs.faction]}.
                </>
              ) : (
                "Waiting for auction data."
              )}
            </p>
            <p>
              <a href="https://umbralmarket.com/forever" target="_blank" rel="noopener noreferrer">
                Data by Umbral Market
              </a>
              . Deposit and cut rates are community-measured; Blizzard hasn’t published them.
            </p>
          </footer>
        </aside>
      </main>

      {result ? (
        <a className={`profit-bar ${result.profit >= 0 ? "gain" : "loss"}`} href="#ledger">
          <span>Profit</span>
          <Coins copper={result.profit} size="md" signed />
        </a>
      ) : null}
    </div>
  );
}
