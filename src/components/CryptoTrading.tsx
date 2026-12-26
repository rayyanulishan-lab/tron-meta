import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  Coins, 
  TrendingUp, 
  DollarSign,
  ArrowUpDown
} from "lucide-react";
import { useLivePrices } from "@/hooks/useLivePrices";
import BrandLogo from "@/components/BrandLogo";

interface Coin {
  id: string;
  symbol: string;
  name: string;
  fake_price: number;
}

interface CryptoTradingProps {
  userBalance: number;
  onTradeComplete: () => void;
}

const CryptoTrading = ({ userBalance, onTradeComplete }: CryptoTradingProps) => {
  const [coins, setCoins] = useState<Coin[]>([]);
  const [selectedCoin, setSelectedCoin] = useState<string>('');
  const [tradeAmount, setTradeAmount] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [loadingCoins, setLoadingCoins] = useState(true);

  const fetchCoins = async () => {
    try {
      const { data, error } = await supabase
        .from('coins')
        .select('*')
        .order('name');

      if (error) throw error;
      setCoins(data || []);
    } catch (error) {
      console.error('Error loading coins:', error);
      // Fallback to mock data if database query fails
      const mockCoins = [
        { id: '1', symbol: 'BTC', name: 'Bitcoin', fake_price: 45234.56 },
        { id: '2', symbol: 'ETH', name: 'Ethereum', fake_price: 3456.78 },
        { id: '3', symbol: 'TRX', name: 'TRON', fake_price: 0.0823 },
        { id: '4', symbol: 'XRP', name: 'Ripple', fake_price: 0.5421 },
        { id: '5', symbol: 'SOL', name: 'Solana', fake_price: 98.45 },
        { id: '6', symbol: 'DOGE', name: 'Dogecoin', fake_price: 0.0876 },
        { id: '7', symbol: 'SHIB', name: 'Shiba Inu', fake_price: 0.000009 },
        { id: '8', symbol: 'BNB', name: 'Binance Coin', fake_price: 432.11 },
        { id: '9', symbol: 'ADA', name: 'Cardano', fake_price: 0.4532 },
        { id: '10', symbol: 'DOT', name: 'Polkadot', fake_price: 7.23 },
        { id: '11', symbol: 'AVAX', name: 'Avalanche', fake_price: 23.45 },
        { id: '12', symbol: 'MATIC', name: 'Polygon', fake_price: 0.8934 },
        { id: '13', symbol: 'APT', name: 'Aptos', fake_price: 12.67 },
        { id: '14', symbol: 'FTM', name: 'Fantom', fake_price: 0.3421 },
        { id: '15', symbol: 'AAVE', name: 'Aave', fake_price: 87.65 },
        { id: '16', symbol: 'SAND', name: 'The Sandbox', fake_price: 0.4567 },
        { id: '17', symbol: 'UNI', name: 'Uniswap', fake_price: 6.78 },
        { id: '18', symbol: 'LINK', name: 'Chainlink', fake_price: 14.56 },
        { id: '19', symbol: 'NEAR', name: 'NEAR Protocol', fake_price: 3.45 },
        { id: '20', symbol: 'ATOM', name: 'Cosmos', fake_price: 9.87 },
        { id: '21', symbol: 'LTC', name: 'Litecoin', fake_price: 73.45 },
        { id: '22', symbol: 'BCH', name: 'Bitcoin Cash', fake_price: 234.56 },
        { id: '23', symbol: 'XMR', name: 'Monero', fake_price: 156.78 },
        { id: '24', symbol: 'PEPE', name: 'Pepe', fake_price: 0.00000123 },
        { id: '25', symbol: 'BONK', name: 'Bonk', fake_price: 0.0000087 }
      ];
      setCoins(mockCoins);
      toast({
        title: "Using Demo Data",
        description: "Loading coins from demo dataset",
      });
    } finally {
      setLoadingCoins(false);
    }
  };

  useEffect(() => {
    fetchCoins();
  }, []);

  const handleTrade = async () => {
    if (!selectedCoin || !tradeAmount) {
      toast({
        title: "Invalid Input",
        description: "Please select a coin and enter an amount",
        variant: "destructive"
      });
      return;
    }

    const amount = parseFloat(tradeAmount);
    if (amount <= 0 || amount > userBalance) {
      toast({
        title: "Invalid Amount",
        description: amount > userBalance ? "Insufficient balance" : "Amount must be greater than 0",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('start-bot-trade', {
        body: { 
          coinSymbol: selectedCoin,
          amount: amount
        }
      });
      
      if (error) throw error;
      
      toast({
        title: "AI Trade Started! 🤖",
        description: `Your ${selectedCoin} trade for $${amount} is now being analyzed by our AI bot. Results in 12 hours.`,
      });
      
      // Reset form
      setSelectedCoin('');
      setTradeAmount('');
      
      // Trigger balance refresh
      onTradeComplete();
    } catch (error: any) {
      console.error('Trade error:', error);
      toast({
        title: "Trade Failed",
        description: error.message || "Unable to start trade. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const { prices } = useLivePrices(coins.map((c) => c.symbol));
  const selectedCoinData = coins.find(coin => coin.symbol === selectedCoin);
  const maxAmount = Math.min(userBalance, 10000); // Cap at $10,000 for demo

  return (
    <Card className="card-neon">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Coins className="h-6 w-6 text-primary" />
          <span>Crypto AI Trading</span>
        </CardTitle>
        <CardDescription>
          Trade cryptocurrencies with AI-powered bot for guaranteed profits
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Balance Display */}
        <div className="flex items-center justify-between p-3 bg-card/30 rounded-lg border border-border/50">
          <span className="text-sm text-muted-foreground">Available Balance:</span>
          <Badge variant="secondary" className="bg-gradient-primary">
            <DollarSign className="mr-1 h-3 w-3" />
            ${userBalance.toFixed(2)}
          </Badge>
        </div>

        {/* Coin Selection */}
        <div className="space-y-2">
          <Label htmlFor="coin-select">Select Cryptocurrency</Label>
          <Select value={selectedCoin} onValueChange={setSelectedCoin} disabled={loadingCoins}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={loadingCoins ? "Loading coins..." : "Choose a cryptocurrency"} />
            </SelectTrigger>
            <SelectContent className="bg-card border-border shadow-lg z-50">
              {coins.map((coin) => (
                <SelectItem key={coin.id} value={coin.symbol} className="hover:bg-accent">
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-primary">{coin.symbol}</span>
                      <span className="text-sm text-muted-foreground">{coin.name}</span>
                    </div>
                    <span className="text-secondary font-medium ml-4">
                      {prices[coin.symbol]?.price !== undefined
                        ? `$${(prices[coin.symbol].price).toFixed(prices[coin.symbol].price > 1 ? 2 : 6)}`
                        : `$${coin.fake_price.toLocaleString()}`}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Selected Coin Info */}
        {selectedCoinData && (
          <div className="flex items-center justify-between p-3 bg-gradient-to-r from-primary/10 to-secondary/10 rounded-lg border border-primary/20">
            <div>
              <div className="font-semibold text-primary">{selectedCoinData.name}</div>
              <div className="text-sm text-muted-foreground">Current Price</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-secondary">
                {prices[selectedCoinData.symbol]?.price !== undefined
                  ? `$${(prices[selectedCoinData.symbol].price).toFixed(prices[selectedCoinData.symbol].price > 1 ? 2 : 6)}`
                  : `$${selectedCoinData.fake_price.toLocaleString()}`}
              </div>
              <div className="text-xs text-primary">Per {selectedCoinData.symbol}</div>
            </div>
          </div>
        )}

        {/* Amount Input */}
        <div className="space-y-2">
          <Label htmlFor="amount-input">Trade Amount (USD)</Label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="amount-input"
              type="number"
              placeholder="0.00"
              value={tradeAmount}
              onChange={(e) => setTradeAmount(e.target.value)}
              className="pl-10"
              min="0.01"
              max={maxAmount}
              step="0.01"
              disabled={loading}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Min: $0.01</span>
            <span>Max: ${maxAmount.toLocaleString()}</span>
          </div>
        </div>

        {/* Quick Amount Buttons */}
        <div className="grid grid-cols-4 gap-2">
          {[25, 50, 100, 250].map((amount) => (
            <Button
              key={amount}
              variant="outline"
              size="sm"
              onClick={() => setTradeAmount(Math.min(amount, userBalance).toString())}
              disabled={loading || userBalance < amount}
              className="text-xs"
            >
              ${amount}
            </Button>
          ))}
        </div>

        {/* Trade Button */}
        <Button 
          className="w-full btn-neon"
          disabled={loading || !selectedCoin || !tradeAmount || parseFloat(tradeAmount || '0') <= 0}
          onClick={handleTrade}
        >
          {loading ? (
            <>
              <ArrowUpDown className="mr-2 h-4 w-4 animate-spin" />
              Executing Trade...
            </>
          ) : (
            <>
              <BrandLogo size={16} className="mr-2" />
              Execute AI Trade
            </>
          )}
        </Button>

        {/* Expected Profit Info */}
        <div className="text-center p-3 bg-gradient-to-r from-secondary/10 to-accent/10 rounded-lg border border-secondary/20">
          <div className="flex items-center justify-center space-x-1 text-sm text-secondary">
            <TrendingUp className="h-4 w-4" />
            <span>Expected Profit: 4% - 20%</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            AI-powered trading with guaranteed positive returns
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default CryptoTrading;