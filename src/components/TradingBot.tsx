import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Bot, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { useLivePrices } from "@/hooks/useLivePrices";

interface Coin {
  id: string;
  name: string;
  symbol: string;
  fake_price: number;
  price_change_24h: number;
}

interface TradingBotProps {
  userBalance: number;
  onTradeComplete: () => void;
}

const TradingBot: React.FC<TradingBotProps> = ({ userBalance, onTradeComplete }) => {
  const [coins, setCoins] = useState<Coin[]>([]);
  const [selectedCoin, setSelectedCoin] = useState<string>('');
  const [tradeAmount, setTradeAmount] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [pendingCoinIds, setPendingCoinIds] = useState<Set<string>>(new Set());

  const { prices } = useLivePrices(coins.map((c) => c.symbol));

  useEffect(() => {
    fetchCoins();
    checkPendingTrades();

    // Real-time subscription for AI trades updates
    const subscription = supabase
      .channel('trading_bot_updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'bot_trades' },
        (payload) => {
          // Re-check pending trades when any AI trade is updated
          checkPendingTrades();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const checkPendingTrades = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: pendingTrades, error } = await supabase
        .from('bot_trades')
        .select('coin_id')
        .eq('user_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;
      const ids = new Set<string>((pendingTrades || []).map((t: any) => t.coin_id));
      setPendingCoinIds(ids);
    } catch (error) {
      console.error('Error checking pending trades:', error);
    }
  };

  const fetchCoins = async () => {
    try {
      const { data, error } = await supabase
        .from('coins')
        .select('*')
        .order('fake_price', { ascending: false });

      if (error) throw error;
      setCoins((data || []).map(c => ({ ...c, price_change_24h: c.price_change_24h ?? 0 })));
    } catch (error) {
      console.error('Error fetching coins:', error);
    }
  };

  const executeBot = async () => {
    if (!selectedCoin || !tradeAmount) {
      toast({
        title: "Missing Information",
        description: "Please select a coin and enter trade amount",
        variant: "destructive"
      });
      return;
    }

    const amount = parseFloat(tradeAmount);
    if (amount <= 0 || amount > userBalance) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount within your balance",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('bot-trade', {
        body: { 
          coin_id: selectedCoin,
          amount: amount
        }
      });
      
      if (error) throw error;
      
      if (data.success) {
        toast({
          title: "Trade Placed Successfully",
          description: "Your trade is pending. Results will be available within 12 hours.",
          variant: "default"
        });
        
        setTradeAmount('');
        setPendingCoinIds((prev) => {
          const next = new Set(prev);
          next.add(selectedCoin);
          return next;
        });
        onTradeComplete();
      } else {
        throw new Error(data.error || 'Trade failed');
      }
    } catch (error: any) {
      toast({
        title: "Trade Failed",
        description: error.message || "Unable to execute trade",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const selectedCoinData = coins.find(coin => coin.id === selectedCoin);
  const hasPendingSelectedCoin = selectedCoin ? pendingCoinIds.has(selectedCoin) : false;

  return (
    <Card className="ai-bot-card">
      <CardHeader>
        <CardTitle className="flex items-center text-base sm:text-lg ai-bot-header">
          <Bot className="mr-2 h-5 w-5" />
          AI Trading Bot
        </CardTitle>
        <CardDescription className="text-sm break-words text-blue-200">Execute automated trades across 30+ cryptocurrencies</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Coin Selection */}
        <div className="space-y-2">
          <label className="text-xs sm:text-sm font-medium">Select Cryptocurrency</label>
          <Select value={selectedCoin} onValueChange={setSelectedCoin}>
            <SelectTrigger className="ai-select-trigger">
              <SelectValue placeholder="Choose a coin to trade" />
            </SelectTrigger>
            <SelectContent>
              {coins.map((coin) => (
                <SelectItem key={coin.id} value={coin.id}>
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-1 sm:space-x-2 min-w-0 flex-shrink">
                      <span className="font-semibold text-sm">{coin.symbol}</span>
                      <span className="text-muted-foreground text-xs truncate">{coin.name}</span>
                    </div>
                    <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
                      <span className="font-bold text-xs sm:text-sm">
                        {prices[coin.symbol]?.price !== undefined
                          ? `$${(prices[coin.symbol].price).toFixed(prices[coin.symbol].price > 1 ? 2 : 6)}`
                          : `$${coin.fake_price.toFixed(coin.fake_price > 1 ? 2 : 6)}`}
                      </span>
                      <Badge 
                        className={`text-xs ${(prices[coin.symbol]?.change24h ?? coin.price_change_24h) > 0 ? 'badge-positive' : 'badge-negative'}`}
                      >
                        {(prices[coin.symbol]?.change24h ?? coin.price_change_24h) > 0 ? '+' : ''}{(prices[coin.symbol]?.change24h ?? coin.price_change_24h).toFixed(2)}%
                      </Badge>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Selected Coin Info */}
        {selectedCoinData && (
          <Card className="ai-coin-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-base sm:text-lg font-bold text-blue-300">{selectedCoinData.symbol}</span>
                    <Badge variant="outline" className="text-xs truncate max-w-[120px] border-blue-400/30 text-blue-200">{selectedCoinData.name}</Badge>
                  </div>
                  <div className="text-lg sm:text-2xl font-bold text-purple-300 mt-1 break-all">
                    {prices[selectedCoinData.symbol]?.price !== undefined
                      ? `$${(prices[selectedCoinData.symbol].price).toFixed(prices[selectedCoinData.symbol].price > 1 ? 2 : 6)}`
                      : `$${selectedCoinData.fake_price.toFixed(selectedCoinData.fake_price > 1 ? 2 : 6)}`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center space-x-1">
                    {(prices[selectedCoinData.symbol]?.change24h ?? selectedCoinData.price_change_24h) > 0 ? (
                      <TrendingUp className="h-4 w-4 price-positive" />
                    ) : (
                      <TrendingDown className="h-4 w-4 price-negative" />
                    )}
                    <span className={`font-semibold ${(prices[selectedCoinData.symbol]?.change24h ?? selectedCoinData.price_change_24h) > 0 ? 'price-positive' : 'price-negative'}`}>
                      {(prices[selectedCoinData.symbol]?.change24h ?? selectedCoinData.price_change_24h) > 0 ? '+' : ''}{(prices[selectedCoinData.symbol]?.change24h ?? selectedCoinData.price_change_24h).toFixed(2)}%
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">24h Change</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Trade Amount */}
        <div className="space-y-2">
          <label className="text-xs sm:text-sm font-medium">Trade Amount</label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="number"
              placeholder="Enter amount to trade"
              value={tradeAmount}
              onChange={(e) => setTradeAmount(e.target.value)}
              className="pl-10 ai-input"
              max={userBalance}
              step="0.01"
            />
          </div>
          <div className="flex flex-col sm:flex-row justify-between text-xs text-muted-foreground gap-2">
            <span className="truncate">Available: ${userBalance.toFixed(2)}</span>
            <div className="flex space-x-1 sm:space-x-2 flex-wrap">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setTradeAmount((userBalance * 0.25).toFixed(2))}
                className="text-xs p-1 h-auto"
              >
                25%
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setTradeAmount((userBalance * 0.5).toFixed(2))}
                className="text-xs p-1 h-auto"
              >
                50%
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setTradeAmount((userBalance * 0.75).toFixed(2))}
                className="text-xs p-1 h-auto"
              >
                75%
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setTradeAmount(userBalance.toFixed(2))}
                className="text-xs p-1 h-auto"
              >
                MAX
              </Button>
            </div>
          </div>
        </div>

        {/* Bot Trading Info */}
        <Card className="ai-coin-card">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Bot className="h-4 w-4 text-blue-400" />
              <span className="font-semibold text-blue-300">AI Bot Features</span>
            </div>
            <ul className="text-xs sm:text-sm text-muted-foreground space-y-1">
              <li className="break-words">• Advanced market analysis algorithms</li>
              <li className="break-words">• Real-time trend detection</li>
              <li className="break-words">• Risk management protocols</li>
              <li className="break-words">• Profit optimization strategies</li>
            </ul>
          </CardContent>
        </Card>

        {/* Execute Button */}
        <Button 
          onClick={executeBot}
          disabled={loading || !selectedCoin || !tradeAmount || parseFloat(tradeAmount) > userBalance || hasPendingSelectedCoin}
          className="w-full ai-execute-btn text-sm sm:text-lg py-4 sm:py-6"
        >
          {loading ? (
            <span className="break-words">Executing Trade...</span>
          ) : hasPendingSelectedCoin ? (
            <span className="break-words text-center">Trade Pending</span>
          ) : (
            <>
              <Bot className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
              <span className="break-words">Execute AI Trade</span>
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};

export default TradingBot;