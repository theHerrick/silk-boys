import { toCoins } from "@/lib/money";

/** Money shown the way the game shows it: gold, silver and copper with coin marks. */
export function Coins({
  copper,
  size = "md",
  signed = false,
}: {
  copper: number;
  size?: "sm" | "md" | "xl";
  signed?: boolean;
}) {
  const { sign, g, s, c } = toCoins(copper);
  const parts: [number, "g" | "s" | "c"][] = [];
  if (g) parts.push([g, "g"]);
  if (s || (g && c)) parts.push([s, "s"]);
  if (c || parts.length === 0) parts.push([c, "c"]);
  const label = `${sign < 0 ? "minus " : ""}${g} gold ${s} silver ${c} copper`;
  return (
    <span className={`coins coins-${size}`} aria-label={label}>
      {signed || sign < 0 ? <span className="coins-sign">{sign < 0 ? "−" : "+"}</span> : null}
      {parts.map(([n, d]) => (
        <span key={d} className="coin" aria-hidden="true">
          {d === "g" ? n.toLocaleString("en-GB") : n}
          <span className={`coin-mark coin-${d}`} />
        </span>
      ))}
    </span>
  );
}
