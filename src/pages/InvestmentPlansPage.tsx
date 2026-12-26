import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";

const InvestmentPlansPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Investment Plans | TRON Meta";
  }, []);

  const investmentPlans = [
    { amount: 50, daily: 0.75, tier: "Starter", popular: false },
    { amount: 100, daily: 1.5, tier: "Basic", popular: false },
    { amount: 300, daily: 4.5, tier: "Standard", popular: true },
    { amount: 500, daily: 7.5, tier: "Premium", popular: false },
    { amount: 1000, daily: 15, tier: "Elite", popular: false },
    { amount: 2500, daily: 37.5, tier: "VIP", popular: false },
    { amount: 5000, daily: 75, tier: "Platinum", popular: false },
    { amount: 10000, daily: 150, tier: "Diamond", popular: false }
  ];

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
        <div className="max-w-6xl mx-auto">
          <h1 className="text-5xl font-bold text-gradient mb-8 text-center">Investment Plans</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8 text-center">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Choose from flexible investment plans designed to suit every type of investor. Daily profits are auto-invested and visible in your account.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                All our investment plans offer a consistent 1.5% daily return on investment. Your profits compound daily, maximizing your earning potential over time.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {investmentPlans.map((plan, index) => (
              <Card key={index} className={`card-neon relative ${plan.popular ? 'ring-2 ring-primary' : ''}`}>
                {plan.popular && (
                  <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-primary">
                    Most Popular
                  </Badge>
                )}
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl text-primary">${plan.amount}</CardTitle>
                  <CardDescription className="text-accent">{plan.tier} Plan</CardDescription>
                </CardHeader>
                <CardContent className="text-center space-y-4">
                  <div className="text-3xl font-bold text-secondary">${plan.daily}</div>
                  <div className="text-sm text-muted-foreground">Daily Profit</div>
                  <div className="text-xs text-accent">1.5% Daily ROI</div>
                  <Button 
                    className="w-full btn-neon"
                    onClick={() => navigate('/auth')}
                  >
                    Choose Plan
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/auth')} className="btn-neon text-lg px-8 py-3">
              Start Investing Today
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default InvestmentPlansPage;