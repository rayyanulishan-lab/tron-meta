# Spot: Reliable Full Sell + Real Positions

## Problems

1. **"Insufficient coin balance" on 100% sell.** The 100% slider fills the amount box with a rounded/displayed quantity (8 decimals). The stored holding can carry more decimals, and the typed text is compared strictly against it, so an exact full sell is sometimes rejected.
2. **Positions tab shows history, not holdings.** It currently lists past buy records, so a coin stays listed at its original size even after it is sold.

## What changes for the user

- Tapping 100% (or dragging to the end) always sells the entire coin balance, with no error and no dust left behind.
- **Positions** shows what is actually held right now: each coin, the quantity still remaining, the average buy price, the money put in, current value, and profit/loss. Sell part of a coin and the position shrinks; sell all of it and the position disappears.
- **Orders** keeps the full buy/sell history for the selected coin (unchanged).
- **Assets** keeps showing USDT plus every coin held (unchanged).

## Technical details

**Full-sell reliability**
- In `src/pages/SpotTrade.tsx`, track a "sell max" intent: when allocation is at 100% (or the entered amount is within a tiny epsilon of `holdingQty`), submit the exact `holdingQty` value from the portfolio instead of the parsed text.
- Relax the client guard to `numericAmount > holdingQty * (1 + 1e-9)` so display rounding cannot block a valid sell.
- Database migration updating `execute_spot_sell`: if the requested quantity is within a relative epsilon (`1e-8`) of the stored quantity, clamp it to the stored quantity; after the update, zero out any residual below `1e-12` and set `total_spent_usdt` to 0 when quantity reaches 0. Keep the existing KYC gate, row lock, fee rate, and trade logging unchanged.

**Positions tab**
- Drive Positions from `useCryptoPortfolio()` (`user_crypto_assets`, already realtime + priced) rather than `spot_trades`.
- Show the selected coin's position first, then other held coins; each row: coin symbol, remaining quantity, avg buy price, cost, current value, P/L amount and percent using the existing `tradeBuy`/`tradeSell` tokens.
- Empty state: "No open position in {SYMBOL}".
- After each trade, `refreshAssets()` already runs, so positions update immediately.

No visual/theme changes beyond this tab; fee display stays hidden.
