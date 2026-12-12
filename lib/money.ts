export interface Coins {
  sign: 1 | -1;
  g: number;
  s: number;
  c: number;
}

export function toCoins(copper: number): Coins {
  const sign = copper < 0 ? -1 : 1;
  const abs = Math.abs(Math.round(copper));
  return { sign, g: Math.floor(abs / 10000), s: Math.floor((abs % 10000) / 100), c: abs % 100 };
}

export function fromCoins(g: number, s: number, c: number): number {
  const n = (v: number) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return n(g) * 10000 + n(s) * 100 + n(c);
}

/** Plain-text money, e.g. "12g 4s 9c" or "-35s". */
export function formatMoney(copper: number): string {
  const { sign, g, s, c } = toCoins(copper);
  const parts: string[] = [];
  if (g) parts.push(`${g.toLocaleString("en-GB")}g`);
  if (s) parts.push(`${s}s`);
  if (c || parts.length === 0) parts.push(`${c}c`);
  return (sign < 0 ? "-" : "") + parts.join(" ");
}
