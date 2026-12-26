# Premium Spot Trading Upgrade

## লক্ষ্য
বর্তমান Trade অভিজ্ঞতাকে একটি আধুনিক, পেশাদার **Spot** টার্মিনালে রূপান্তর করা—মোবাইলে দ্রুত ও পরিষ্কার, আর PC-তে পূর্ণ প্রস্থের exchange-style layout। Graphite black, restrained TRON red, emerald gain এবং crisp neutral surfaces ব্যবহার করা হবে; অতিরিক্ত glow বা generic neon look নয়।

## যা পরিবর্তন হবে

### 1. Spot fee ০.০১%
- Buy এবং Sell—দুটোর backend atomic calculation `0.1%` থেকে `0.01%` করা হবে।
- নতুন trade record-এর fee rate default-ও `0.01%` হবে।
- frontend estimate একই rate অনুসরণ করবে, যাতে preview এবং final settlement মিলে যায়।
- user-facing header, order form ও সাধারণ history থেকে fee rate/fee line সরানো হবে; final **You receive / Estimated receive**-তে net amount দেখানো থাকবে।
- Admin Spot Trades রিপোর্টে internal fee amount থাকবে, যাতে আয় ও audit হিসাব হারিয়ে না যায়।

### 2. Trade থেকে Spot
- পেজ title, bottom navigation, Wallet shortcut, coin detail action এবং সংশ্লিষ্ট user-facing labels-এ **Trade** বদলে **Spot** হবে।
- canonical `/spot` route যোগ হবে; বিদ্যমান `/trade` ও `/spot-trade` links compatibility alias হিসেবে কাজ করবে, তাই পুরোনো bookmark ভাঙবে না।
- AI Trade-এর নাম ও আলাদা flow অপরিবর্তিত থাকবে।

### 3. Premium responsive Spot terminal
- Mobile: compact market header, chart show/hide control, Buy/Sell ticket, holdings এবং recent orders—স্পষ্ট single-column hierarchy।
- Desktop: available width ব্যবহার করে chart/market area এবং sticky order ticket পাশাপাশি; holdings ও recent orders নিচে data-dense panels। বর্তমান narrow mobile column এবং অতিরিক্ত ফাঁকা জায়গা থাকবে না।
- coin selector-এ search, coin logo, pair, live price ও 24h change আরও পরিষ্কারভাবে থাকবে।
- Buy/Sell segmented control, amount field, percentage shortcuts এবং primary action-কে tactile, high-contrast, consistent premium controls করা হবে।
- loading, disabled, insufficient balance, empty holdings এবং unavailable-price states polished ও stable রাখা হবে।

### 4. Live chart ও market tools
- বর্তমান market data pipeline ব্যবহার করে নির্বাচিত coin-এর interactive candlestick chart Spot পেজে আনা হবে।
- timeframe controls, volume, moving averages এবং live-price indicator থাকবে।
- Mobile-এ chart collapsible/full-width হবে; PC-তে terminal-এর প্রধান অংশ হিসেবে সবসময় দৃশ্যমান থাকবে।
- order form-এ market price, entered spend/quantity এবং estimated receive-এর পরিষ্কার conversion summary থাকবে—fee আলাদা করে প্রচার করা হবে না।

### 5. Holdings ও orders উন্নয়ন
- “Your coins” অংশে quantity, live value, average buy price এবং P&L দেখানো হবে; coin চাপলে সরাসরি Sell mode খুলবে।
- Recent Spot orders compact থাকবে এবং dedicated History page-এ যাওয়ার “View all” action থাকবে।
- Dedicated History page-এ Spot Buy/Sell records যোগ হবে, existing deposits/withdrawals/AI activity-এর সাথে date filter অনুযায়ী সাজানো থাকবে।

### 6. Wallet cleanup ও visual alignment
- Wallet থেকে embedded **History** section এবং তার transaction-fetching UI সরানো হবে, কারণ bottom navigation-এ dedicated History আছে।
- Total Assets, available/in-use/coins summary, Deposit/Withdraw controls এবং Crypto Assets list নতুন Spot visual system-এর সাথে মিলিয়ে polished করা হবে।
- Wallet-এর Spot shortcut এবং প্রতিটি coin row সরাসরি সঠিক coin/Buy-Sell context খুলবে।

## Technical details
- নতুন database migration দিয়ে `execute_spot_buy`, `execute_spot_sell` এবং `spot_trades.fee_rate` default নিরাপদভাবে `0.0001` করা হবে; existing historical rows বদলানো হবে না।
- Chart-এর জন্য project-এর existing lightweight candlestick component/data hooks reuse করা হবে; unsupported order book বা leverage/futures data বানানো হবে না।
- নতুন visual roles semantic tokens/component variants দিয়ে করা হবে; page code-এ নতুন hardcoded color system ছড়ানো হবে না।
- Existing KYC gate, atomic balance updates, portfolio calculations, admin reporting এবং realtime refresh অক্ষত থাকবে।

## যাচাই
- Buy ও Sell উভয়ের ০.০১% backend settlement, balance, received coin/USDT এবং admin fee record যাচাই।
- মোবাইল 393×849 এবং desktop 1280×1800-এ Spot chart, order flow, coin picker, holdings, navigation ও Wallet layout পরীক্ষা।
- Wallet-এ embedded History না থাকা এবং dedicated History-তে Spot orders দেখা নিশ্চিত করা।
- পুরোনো `/trade` link এবং নতুন `/spot`—দুটো থেকেই একই working screen খোলে কিনা যাচাই।
