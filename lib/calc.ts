/**
 * Crafting profit model. All money values are integer copper.
 *
 * Auction fees follow the community-measured WoW Forever rules
 * (Blizzard has not published them):
 *   deposit = max(1c, floor(vendor price × units in listing × rate))
 *   cut     = floor(sale price of listing × cut rate)
 * Trade goods are commodities, so the products are modelled as one listing.
 * Faction houses: 5/20/60 % deposit for 2/8/24 h, 5 % cut.
 * Blackwater (neutral): five times the deposit rates, 15 % cut.
 * The deposit is refunded when the listing sells and lost when it expires.
 */

export type Duration = 2 | 8 | 24;

export const DEPOSIT_RATES: Record<Duration, number> = { 2: 0.05, 8: 0.2, 24: 0.6 };
export const NEUTRAL_DEPOSIT_MULTIPLIER = 5;
export const CUT_RATE = { faction: 0.05, neutral: 0.15 } as const;

export interface CalcInput {
  /** units of the first (main) reagent the user buys */
  quantity: number;
  /** how many of the main reagent one craft consumes */
  mainPerCraft: number;
  /** price per unit of the main reagent */
  mainPrice: number;
  /** other reagents per craft, with their unit price (null = unknown) */
  otherReagents: { perCraft: number; price: number | null }[];
  /** products made per craft */
  productPerCraft: number;
  /** sell price per product unit */
  productPrice: number;
  /** vendor sell price per product unit (copper), drives the deposit */
  productVendorPrice: number;
  neutralHouse: boolean;
  duration: Duration;
  /** how many times each listing expires before it sells */
  relists: number;
}

export interface CalcResult {
  crafts: number;
  mainUsed: number;
  leftover: number;
  products: number;
  /** sell price per unit */
  unitSalePrice: number;
  mainCost: number;
  otherCost: number;
  otherUnknown: boolean;
  totalCost: number;
  revenue: number;
  cut: number;
  /** deposit for listing every product once (refunded on sale) */
  deposit: number;
  depositLost: number;
  profit: number;
  /** profit / total cost, or null when nothing is spent */
  margin: number | null;
  /** gold needed up front: purchases plus the first round of deposits */
  upfront: number;
  /** lowest main reagent price at which this still breaks even */
  breakEvenMainPrice: number | null;
}

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function depositFor(units: number, vendorPrice: number, duration: Duration, neutral: boolean) {
  const rate = DEPOSIT_RATES[duration] * (neutral ? NEUTRAL_DEPOSIT_MULTIPLIER : 1);
  return Math.max(1, Math.floor(nonNeg(vendorPrice) * units * rate));
}

export function cutFor(salePrice: number, neutral: boolean) {
  return Math.floor(salePrice * (neutral ? CUT_RATE.neutral : CUT_RATE.faction));
}

export function calculate(input: CalcInput): CalcResult {
  const quantity = Math.floor(nonNeg(input.quantity));
  const mainPerCraft = Math.max(1, Math.floor(input.mainPerCraft));
  const crafts = Math.floor(quantity / mainPerCraft);
  const mainUsed = crafts * mainPerCraft;
  const products = crafts * Math.max(1, Math.floor(input.productPerCraft));

  const mainCost = quantity * nonNeg(input.mainPrice);
  let otherCost = 0;
  let otherUnknown = false;
  for (const r of input.otherReagents) {
    if (r.price == null) otherUnknown = true;
    else otherCost += r.perCraft * crafts * nonNeg(r.price);
  }
  const totalCost = mainCost + otherCost;

  const unitSalePrice = Math.floor(nonNeg(input.productPrice));
  // Trade goods are commodities in WoW Forever: buyers take any number of
  // units from a listing, so all products go up as a single listing.
  const revenue = products * unitSalePrice;
  const cut = cutFor(revenue, input.neutralHouse);
  const deposit =
    products > 0 ? depositFor(products, input.productVendorPrice, input.duration, input.neutralHouse) : 0;
  const depositLost = deposit * Math.floor(nonNeg(input.relists));

  const profit = revenue - cut - depositLost - totalCost;

  // Break-even: everything except the main reagent cost stays fixed,
  // so the main price can rise until profit hits zero.
  const breakEvenMainPrice =
    quantity > 0 ? Math.max(0, Math.floor((revenue - cut - depositLost - otherCost) / quantity)) : null;

  return {
    crafts,
    mainUsed,
    leftover: quantity - mainUsed,
    products,
    unitSalePrice,
    mainCost,
    otherCost,
    otherUnknown,
    totalCost,
    revenue,
    cut,
    deposit,
    depositLost,
    profit,
    margin: totalCost > 0 ? profit / totalCost : null,
    upfront: totalCost + deposit,
    breakEvenMainPrice,
  };
}
