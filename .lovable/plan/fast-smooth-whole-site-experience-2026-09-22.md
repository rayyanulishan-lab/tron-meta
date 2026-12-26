# Fast, Smooth Whole-Site Experience

## Goal
Make the app feel immediate on mobile and desktop, keep scrolling and live-price updates smooth, and prevent the dashboard coin list from appearing stuck when the market provider is slow or temporarily unavailable.

## What will change

### 1. Make market data appear immediately
- Keep the last successful coin list available for much longer as an instant stale-while-refresh cache.
- Show bundled fallback market rows on a true first visit instead of waiting on a blank skeleton indefinitely.
- Refresh quietly in the background and keep visible data when CoinGecko is slow, rate-limited, or offline.
- Pause background polling while the app tab is hidden and avoid overlapping refreshes.

### 2. Reduce live-price rendering work
- Batch rapid Binance price messages into animation-frame updates instead of triggering a React update for every WebSocket event.
- Subscribe only to supported, visible market symbols and clean up reconnect timers reliably.
- Keep unchanged coin rows memoized so only prices that actually changed repaint.

### 3. Reduce initial download and page work
- Lazy-load route pages so Dashboard/Auth users do not download admin, KYC, legal, and trading screens before opening them.
- Add lightweight route loading feedback without shifting the layout.
- Split large third-party libraries into stable cached bundles where useful.

### 4. Improve smoothness across the interface
- Remove avoidable expensive paint effects from sticky/mobile surfaces while preserving the current visual design.
- Replace broad transitions with property-specific transitions on frequently updated UI.
- Add reduced-motion handling and stable sizing for live values, lists, and controls.
- Defer below-screen sections and images so first-screen content gets priority.

### 5. Verify real user experience
- Check authenticated Dashboard, Spot, Wallet, and History on 393×849 and 1280×1800.
- Measure dashboard coin visibility timing, confirm cached/offline fallback, verify live prices still update, and inspect browser errors.
- Confirm the final preview build is clean.

## Technical details
- Preserve CoinGecko for market snapshots and Binance WebSocket for live ticks.
- Use stale-while-revalidate caching, request timeouts, visibility-aware polling, `requestAnimationFrame` batching, React lazy routes, and CSS containment/content visibility.
- No trading, balance, KYC, fee, or admin business rules will change.
