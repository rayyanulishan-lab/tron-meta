import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { LogIn, UserPlus, TrendingUp, Coins, Users, DollarSign, Shield, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";

const Index = () => {
  const [selectedCoin, setSelectedCoin] = useState<string>("");
  const [tradingResult, setTradingResult] = useState<{ profit: number; percentage: number } | null>(null);
  const navigate = useNavigate();

  // Mock coins data for landing page demo
  const coins = [
    { id: "1", name: "Bitcoin", symbol: "BTC", fake_price: 43250.50 },
    { id: "2", name: "Ethereum", symbol: "ETH", fake_price: 2650.75 },
    { id: "3", name: "Tron", symbol: "TRX", fake_price: 0.105 },
    { id: "4", name: "Ripple", symbol: "XRP", fake_price: 0.615 },
    { id: "5", name: "Dogecoin", symbol: "DOGE", fake_price: 0.085 },
    { id: "6", name: "Solana", symbol: "SOL", fake_price: 98.25 },
    { id: "7", name: "Cardano", symbol: "ADA", fake_price: 0.485 },
    { id: "8", name: "Avalanche", symbol: "AVAX", fake_price: 36.80 },
  ];

  const simulateTrade = () => {
    if (!selectedCoin) return;
    
    const coin = coins.find(c => c.id === selectedCoin);
    if (!coin) return;

    const percentage = Math.random() * 16 + 4; // 4-20%
    const baseAmount = 100;
    const profit = (baseAmount * percentage) / 100;

    setTradingResult({ profit, percentage });
  };

  const investmentPlans = [
    { amount: 100, daily: 1.5, roi: "1.5% Daily" },
    { amount: 300, daily: 4.5, roi: "1.5% Daily" },
    { amount: 500, daily: 7.5, roi: "1.5% Daily" },
    { amount: 1000, daily: 15, roi: "1.5% Daily" },
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <BrandLogo size={24} className="cursor-pointer" title="TRON Meta" />
          </div>
          <div className="flex space-x-4">
            <Button 
              variant="outline" 
              onClick={() => navigate('/auth')}
              className="border-neon hover:bg-primary/20"
            >
              <LogIn className="mr-2 h-4 w-4" />
              Login
            </Button>
            <Button 
              className="btn-neon"
              onClick={() => navigate('/auth')}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Register
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 text-center grid-lines">
        <div className="container mx-auto px-4">
          <div className="animate-float">
            <h1 className="text-6xl font-bold mb-6 text-gradient">
              Profit Smarter. Trade Simulated. Earn Daily.
            </h1>
          </div>
          <p className="text-2xl mb-8 text-muted-foreground max-w-3xl mx-auto">
            Fully Automated Investment & Fake AI Trading System
          </p>
          <div className="flex justify-center space-x-6 mb-12">
            <Badge variant="secondary" className="bg-gradient-primary text-lg px-6 py-2">
              <TrendingUp className="mr-2 h-5 w-5" />
              Up to 20% Profit
            </Badge>
            <Badge variant="secondary" className="bg-gradient-primary text-lg px-6 py-2">
              <Shield className="mr-2 h-5 w-5" />
              Automated System
            </Badge>
            <Badge variant="secondary" className="bg-gradient-primary text-lg px-6 py-2">
              <Star className="mr-2 h-5 w-5" />
              Daily Rewards
            </Badge>
          </div>
        </div>
      </section>

      {/* Investment Plans */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl font-bold text-center mb-12 text-gradient">Investment Plans</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {investmentPlans.map((plan, index) => (
              <Card key={index} className="card-neon hover:scale-105 transition-transform duration-300">
                <CardHeader className="text-center">
                  <CardTitle className="text-3xl text-primary">${plan.amount}</CardTitle>
                  <CardDescription className="text-accent">{plan.roi}</CardDescription>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                  <div className="flex items-center justify-center space-x-2">
                    <DollarSign className="h-5 w-5 text-secondary" />
                    <span className="text-2xl font-bold text-foreground">${plan.daily}/day</span>
                  </div>
                  <Button className="w-full btn-neon" onClick={() => navigate('/auth')}>
                    Choose Plan
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* AI Trading Simulation */}
      <section className="py-16 bg-gradient-secondary">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl font-bold text-center mb-12 text-gradient">AI Trading Simulation</h2>
          <div className="max-w-2xl mx-auto">
            <Card className="card-neon">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Coins className="h-6 w-6 text-primary" />
                  <span>Select a Cryptocurrency</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <Select value={selectedCoin} onValueChange={setSelectedCoin}>
                  <SelectTrigger className="input-neon">
                    <SelectValue placeholder="Choose a coin to trade" />
                  </SelectTrigger>
                  <SelectContent>
                    {coins.map((coin) => (
                      <SelectItem key={coin.id} value={coin.id}>
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold">{coin.symbol}</span>
                          <span className="text-muted-foreground">{coin.name}</span>
                          <span className="text-primary">${coin.fake_price}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <Button 
                  onClick={simulateTrade} 
                  disabled={!selectedCoin}
                  className="w-full btn-neon"
                  size="lg"
                >
                  <TrendingUp className="mr-2 h-5 w-5" />
                  Trade Now
                </Button>

                {tradingResult && (
                  <div className="text-center p-6 border border-neon rounded-lg bg-card/50">
                    <h3 className="text-xl font-bold text-secondary mb-2">Trade Successful!</h3>
                    <p className="text-3xl font-bold text-primary">
                      +${tradingResult.profit.toFixed(2)} ({tradingResult.percentage.toFixed(2)}%)
                    </p>
                    <p className="text-muted-foreground mt-2">Simulated profit on $100 trade</p>
                  </div>
                )}

                <p className="text-center text-accent font-semibold">
                  Up to 20% Profit in Simulated Trades
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="card-neon text-center">
              <CardHeader>
                <Users className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-secondary">Referral Bonus</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Get 5% bonus when your friend deposits</p>
              </CardContent>
            </Card>

            <Card className="card-neon text-center">
              <CardHeader>
                <DollarSign className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-secondary">Easy Withdrawals</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Withdraw your earnings any time (min. $30)</p>
              </CardContent>
            </Card>

            <Card className="card-neon text-center">
              <CardHeader>
                <Shield className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-secondary">Secure Platform</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Advanced security with blockchain technology</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-8">
        <div className="container mx-auto px-4">
          <div className="flex justify-center space-x-8 text-muted-foreground">
            <a href="#" className="hover:text-primary transition-colors">Terms</a>
            <a href="#" className="hover:text-primary transition-colors">Privacy</a>
            <a href="#" className="hover:text-primary transition-colors">Contact</a>
          </div>
          <div className="text-center mt-4 text-muted-foreground">
            <p>&copy; 2024 TRON Meta. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
