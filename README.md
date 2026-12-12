# Silk Boys

Crafting profit calculator for the WoW Forever auction house. Pick an item you buy (e.g. Silk Cloth), a recipe that
uses it (e.g. Bolt of Silk Cloth), and how many to buy. Silk Boys loads live auction prices and shows the profit
after the auction house cut and deposits. Every price can be edited to try out other scenarios.

It can be added to an iPhone or Android home screen, where it opens full screen like an app.

## Add to your home screen

**iPhone or iPad (Safari)**

1. Open the Silk Boys site in Safari.
2. Tap the Share button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**.

On iOS 16.4 and later, Chrome and Edge can do the same from their own Share button.

**Android (Chrome)**

1. Open the Silk Boys site in Chrome.
2. Tap the ⋮ menu in the top right.
3. Tap **Add to Home screen** (on some phones it's **Install app**).
4. Tap **Install**.

In Samsung Internet, open the menu (☰) and tap **Add page to**, then **Home screen**.

The Silk Boys icon then appears on your home screen. Your market, presets and settings are remembered on that device.

## Data

Prices, recipes and item names come from the free [Umbral Market](https://umbralmarket.com/forever) WoW Forever API,
which reads Blizzard's auction data about once an hour. Its terms require:

- a visible "Data by Umbral Market" link wherever prices are shown (in the result panel)
- item names linked to `https://umbralmarket.com/forever/item/{id}` (`components/ItemLink.tsx`)
- gentle use: all upstream calls go through `'use cache: remote'` readers in `lib/umbral.ts`, so visitors share
  requests, and prices are kept until just after Blizzard's next hourly scan

Auction fees in `lib/calc.ts` are community-measured (Blizzard hasn't published them): deposit 5/20/60% of the
vendor price for 2/8/24 h listings (5× at the neutral Blackwater house, minimum 1c per listing), cut 5% (15% at
Blackwater). Update the constants there if they turn out different.

## Develop

```sh
npm install
npm run dev     # http://localhost:3000
npm run build
```
