import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Bot, Target, BarChart3, Cpu } from "lucide-react";

const TradingBot = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Trading Bot | TRON Meta";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <BrandLogo size={24} className="cursor-pointer" title="TRON Meta" />
          </div>
          <Button onClick={() => navigate('/auth')} className="btn-neon">
            Get Started
          </Button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl font-bold text-gradient mb-8">Trading Bot</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Our AI-powered trading bot simulates trades on multiple cryptocurrencies. It is designed for transparency, efficiency, and consistency.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Using advanced machine learning algorithms and real-time market analysis, our trading bot executes optimal trading strategies 24/7. The bot continuously learns from market patterns to improve performance and maximize your returns.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Bot className="h-8 w-8 text-primary mb-2" />
                <CardTitle>AI-Powered</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Advanced artificial intelligence drives our trading decisions.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Target className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Precision Trading</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Precise entry and exit points maximize profit potential.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <BarChart3 className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Multi-Market</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Trades across 30+ cryptocurrency pairs simultaneously.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Cpu className="h-8 w-8 text-primary mb-2" />
                <CardTitle>24/7 Operation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Never misses an opportunity with continuous operation.</p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/auth')} className="btn-neon text-lg px-8 py-3">
              Start AI Trading
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TradingBot;