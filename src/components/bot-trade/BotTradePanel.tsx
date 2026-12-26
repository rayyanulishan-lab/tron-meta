import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Bot, Search, ChevronDown, Plus } from "lucide-react";
import { useCoinGecko, type CoinData } from "@/hooks/useCoinGecko";
import { useLivePrices } from "@/hooks/useLivePrices";

type TradeType = 'long' | 'short' | 'both';

interface BotTradePanelProps {
  userBalance: number;
  onTradeComplete: () => void;
}

const FEE_RATES: Record<TradeType, number> = {
  long: 0.10,
  short: 0.10,
  both: 0.16,
};

const STABLECOINS = new Set([
  'usdt', 'usdc', 'usds', 'usde', 'dai', 'usd1', 'usdf', 'usdd', 'rlusd', 'usdtb', 'usd0', 'tusd',
  'busd', 'fdusd', 'pyusd', 'gusd', 'usdp', 'frax', 'lusd', 'crvusd', 'mkusd', 'eusd', 'susd',
  'usdy', 'usyc', 'usdg', 'buidl', 'ousg', 'ylds', 'gho', 'stable',
]);

const BotTradePanel: React.FC<BotTradePanelProps> = ({ userBalance, onTradeComplete }) => {
  const navigate = useNavigate();
  const [selectedCoinId, setSelectedCoinId] = useState<string>('');
  const [tradeAmount, setTradeAmount] = useState<string>('');
  const [tradeType, setTradeType] = useState<TradeType>('long');
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { coins: geckoCoins } = useCoinGecko();
  const symbols = useMemo(() => geckoCoins.map(c => c.symbol.toUpperCase()), [geckoCoins]);
  const { prices: livePrices } = useLivePrices(symbols);

  const selectedCoin = geckoCoins.find(c => c.id === selectedCoinId);
  const amount = parseFloat(tradeAmount) || 0;
  const feeRate = FEE_RATES[tradeType];

  const getCoinPrice = (coin: CoinData) => {
    const lp = livePrices[coin.symbol.toUpperCase()]?.price;
    return lp !== undefined ? lp : coin.current_price;
  };

  const getCoinChange = (coin: CoinData) => {
    const lc = livePrices[coin.symbol.toUpperCase()]?.change24h;
    return lc !== undefined ? lc : (coin.price_change_percentage_24h ?? 0);
  };

  const formatPrice = (p: number) => {
    if (p >= 1000) return p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p >= 1) return p.toFixed(2);
    if (p >= 0.01) return p.toFixed(4);
    return p.toFixed(6);
  };

  const filteredCoins = useMemo(() => {
    const nonStable = geckoCoins.filter(c => !STABLECOINS.has(c.symbol.toLowerCase()));
    if (!searchQuery.trim()) return nonStable;
    const q = searchQuery.toLowerCase();
    return nonStable.filter(c =>
      c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
  }, [geckoCoins, searchQuery]);


  const executeBot = async () => {
    if (!selectedCoin || !tradeAmount) {
      toast({ title: "Missing Info", description: "Select a coin and enter amount", variant: "destructive" });
      return;
    }
    if (amount <= 0 || amount > userBalance) {
      toast({ title: "Invalid Amount", description: "Enter a valid amount within your balance", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      // We need a coin_id from the coins table. Try to find a matching one, or use the gecko id.
      const { data: dbCoins } = await supabase.from('coins').select('id, symbol').eq('symbol', selectedCoin.symbol.toUpperCase()).limit(1);
      const coinId = dbCoins?.[0]?.id || selectedCoinId;

      const { data, error } = await supabase.functions.invoke('bot-trade', {
        body: {
          coin_id: coinId,
          amount,
          direction: tradeType,
          coin_symbol: selectedCoin.symbol.toUpperCase(),
          coin_name: selectedCoin.name,
        }
      });
      if (error) {
        let msg = error.message;
        try { const b = await (error as any).context?.json?.(); if (b?.error) msg = b.error; } catch { /* keep default */ }
        throw new Error(msg);
      }
      if (data?.success) {
        toast({ title: "Trade Placed!", description: `${tradeType.toUpperCase()} trade of $${amount.toFixed(2)} placed successfully.` });
        setTradeAmount('');
        onTradeComplete();
      } else {
        throw new Error(data.error || 'Trade failed');
      }
    } catch (error: any) {
      toast({ title: "Trade Failed", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const setPercentage = (pct: number) => {
    setTradeAmount((userBalance * pct).toFixed(2));
  };

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Coin Pair Selector - Custom Dropdown */}
      <div className="relative">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="w-full flex items-center justify-between bg-[#1a1a2e] border border-[#2a2a3e] rounded-lg h-12 px-4 text-foreground hover:border-[#3a3a4e] transition-colors"
        >
          {selectedCoin ? (
            <div className="flex items-center gap-3">
              <img src={selectedCoin.image} alt={selectedCoin.name} className="w-6 h-6 rounded-full" />
              <span className="font-semibold text-sm">{selectedCoin.symbol.toUpperCase()}/USDT</span>
              <span className="text-xs text-muted-foreground">${formatPrice(getCoinPrice(selectedCoin))}</span>
              <span className={`text-xs ${getCoinChange(selectedCoin) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {getCoinChange(selectedCoin) >= 0 ? '+' : ''}{getCoinChange(selectedCoin).toFixed(2)}%
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground text-sm">Select Pair</span>
          )}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
        </button>

        {dropdownOpen && (
          <div className="absolute z-50 w-full mt-1 bg-[#12121a] border border-[#2a2a3e] rounded-lg shadow-2xl max-h-[400px] overflow-hidden">
            {/* Search */}
            <div className="p-2 border-b border-[#2a2a3e]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search coins..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#1a1a2e] border border-[#2a2a3e] rounded-md h-9 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-[hsl(var(--primary))] transition-colors"
                  autoFocus
                />
              </div>
            </div>

            {/* Coin List */}
            <div className="overflow-y-auto max-h-[340px] scrollbar-hide">
              {filteredCoins.map((coin) => {
                const price = getCoinPrice(coin);
                const change = getCoinChange(coin);
                const isSelected = coin.id === selectedCoinId;
                return (
                  <button
                    key={coin.id}
                    onClick={() => {
                      setSelectedCoinId(coin.id);
                      setDropdownOpen(false);
                      setSearchQuery('');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-[#1a1a2e] transition-colors text-left ${isSelected ? 'bg-[#1a1a2e]' : ''}`}
                  >
                    <img src={coin.image} alt={coin.name} className="w-5 h-5 rounded-full shrink-0" />
                    <span className="font-semibold text-sm text-foreground flex-1">{coin.symbol.toUpperCase()}/USDT</span>
                    <span className="text-xs text-muted-foreground tabular-nums">${formatPrice(price)}</span>
                    <span className={`text-xs font-medium tabular-nums ${change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                    </span>
                  </button>
                );
              })}
              {filteredCoins.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">No coins found</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Close dropdown on outside click */}
      {dropdownOpen && (
        <div className="fixed inset-0 z-40" onClick={() => { setDropdownOpen(false); setSearchQuery(''); }} />
      )}

      {/* Selected Coin Price Display */}
      {selectedCoin && (
        <div className="flex items-center justify-between px-1">
          <div>
            <div className="text-lg font-bold text-foreground">{selectedCoin.symbol.toUpperCase()}/USDT</div>
            <div className={`text-xs ${getCoinChange(selectedCoin) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {getCoinChange(selectedCoin) >= 0 ? '+' : ''}
              {getCoinChange(selectedCoin).toFixed(2)}%
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold text-green-400">
              ${formatPrice(getCoinPrice(selectedCoin))}
            </div>
            <div className="text-xs text-muted-foreground">Live Price</div>
          </div>
        </div>
      )}

      {/* Trade Type Buttons */}
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground uppercase tracking-wider">Trade Direction</label>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setTradeType('long')}
            className={`relative py-3 rounded-lg text-sm font-bold transition-all duration-300 ${
              tradeType === 'long'
                ? 'bg-green-500 text-white'
                : 'bg-[#1a1a2e] text-green-400 border border-green-500/20 hover:bg-green-500/10'
            }`}
          >
            <span className="flex items-center justify-center gap-1.5">
              {tradeType === 'long' && <span className="animate-buyArrow">↑</span>}
              Buy
            </span>
          </button>
          <button
            onClick={() => setTradeType('short')}
            className={`relative py-3 rounded-lg text-sm font-bold transition-all duration-300 ${
              tradeType === 'short'
                ? 'bg-red-500 text-white'
                : 'bg-[#1a1a2e] text-red-400 border border-red-500/20 hover:bg-red-500/10'
            }`}
          >
            <span className="flex items-center justify-center gap-1.5">
              {tradeType === 'short' && <span className="animate-sellArrow">↓</span>}
              Sell
            </span>
          </button>
          <button
            onClick={() => setTradeType('both')}
            className={`relative py-3 rounded-xl text-sm font-bold transition-all duration-300 overflow-hidden ${
              tradeType === 'both'
                ? 'text-white shadow-[0_0_18px_rgba(34,197,94,0.25),0_0_18px_rgba(239,68,68,0.25)]'
                : 'bg-[#1a1a2e] text-yellow-400 border border-yellow-500/20 hover:bg-yellow-500/5'
            }`}
          >
            <div className={`absolute inset-0 bg-gradient-to-r from-[#0a8f3c] via-[#1a5c2a]/80 to-[#b71c1c] ${tradeType === 'both' ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`} />
            <span className="relative flex items-center justify-center gap-3">
              <span className={`text-[#00e640] text-lg font-black drop-shadow-[0_0_6px_rgba(0,230,64,0.5)] ${tradeType === 'both' ? 'animate-buyArrow' : ''}`}>▲</span>
              <span className="text-white font-bold text-base">Both</span>
              <span className={`text-[#ef4444] text-lg font-black drop-shadow-[0_0_6px_rgba(239,68,68,0.5)] ${tradeType === 'both' ? 'animate-sellArrow' : ''}`}>▼</span>
            </span>
          </button>
        </div>
      </div>

      {/* Available Balance */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs text-muted-foreground">Available</span>
        <span className="text-sm font-semibold text-foreground flex items-center gap-1">
          {userBalance.toFixed(4)} USDT
          <button onClick={() => navigate('/wallet')} className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/30 hover:bg-white/10 transition-colors">
            <Plus className="h-3 w-3 text-white" />
          </button>
        </span>
      </div>

      {/* Trade Amount Input */}
      <div className="space-y-2">
        <div className="relative">
          <Input
            type="number"
            placeholder="Trade Amount"
            value={tradeAmount}
            onChange={(e) => setTradeAmount(e.target.value)}
            className="bg-[#1a1a2e] border-[#2a2a3e] h-12 pr-16 text-foreground placeholder:text-muted-foreground/50"
            max={userBalance}
            step="0.01"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">USDT</span>
        </div>

        {/* Percentage Buttons */}
        <div className="grid grid-cols-4 gap-2">
          {[0.25, 0.5, 0.75, 1].map((pct) => (
            <button
              key={pct}
              onClick={() => setPercentage(pct)}
              className="py-2 rounded-md text-xs font-medium bg-[#1a1a2e] border border-[#2a2a3e] text-muted-foreground hover:text-foreground hover:border-[hsl(var(--primary))]/50 transition-colors"
            >
              {pct === 1 ? 'MAX' : `${pct * 100}%`}
            </button>
          ))}
        </div>
      </div>

      {/* Fee & Estimate Preview */}
      {amount > 0 && (
        <div className="bg-[#12121a] rounded-lg p-3 space-y-2 border border-[#1e1e2e]">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Trade Amount</span>
            <span className="text-foreground">${amount.toFixed(2)} USDT</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Direction</span>
            <span className={`font-semibold ${tradeType === 'long' ? 'text-green-400' : tradeType === 'short' ? 'text-red-400' : 'text-purple-400'}`}>
              {tradeType.toUpperCase()}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Fee on Profit</span>
            <span className="text-yellow-400">{(feeRate * 100).toFixed(0)}%</span>
          </div>
          <div className="border-t border-[#2a2a3e] my-1" />
        </div>
      )}

      {/* Execute Button */}
      <Button
        onClick={executeBot}
        disabled={loading || !selectedCoinId || !tradeAmount || amount > userBalance || amount <= 0}
        className={`w-full h-12 text-base font-bold rounded-lg transition-all ${
          tradeType === 'long'
            ? 'bg-green-500 hover:bg-green-600 text-white shadow-[0_0_20px_rgba(34,197,94,0.2)]'
            : tradeType === 'short'
            ? 'bg-red-500 hover:bg-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.2)]'
            : 'bg-purple-500 hover:bg-purple-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.2)]'
        }`}
      >
        {loading ? (
          <span className="flex items-center gap-2"><Bot className="h-4 w-4 animate-spin" /> Executing...</span>
        ) : (
          <span className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            {tradeType === 'long' ? 'Open Buy' : tradeType === 'short' ? 'Open Sell' : 'Open Both Sides'}
          </span>
        )}
      </Button>

      {/* Bot Info */}
      <div className="bg-[#12121a] rounded-lg p-3 border border-[#1e1e2e]">
        <div className="flex items-center gap-2 mb-2">
          <Bot className="h-4 w-4 text-[hsl(var(--primary))]" />
          <span className="text-xs font-semibold text-foreground">AI Bot Info</span>
        </div>
        <ul className="text-[11px] text-muted-foreground space-y-1">
          <li>• Trade results within 12 hours</li>
          <li>• AI-powered smart profit optimization</li>
          <li>• Up to 3 trades per coin simultaneously</li>
          <li>• Balance updated automatically on completion</li>
        </ul>
      </div>
    </div>
  );
};

export default BotTradePanel;
