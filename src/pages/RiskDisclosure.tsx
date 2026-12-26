import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { AlertTriangle } from "lucide-react";

const RiskDisclosure = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Risk Disclosure | TRON Meta";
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
          <div className="flex items-center mb-8">
            <AlertTriangle className="h-12 w-12 text-red-500 mr-4" />
            <h1 className="text-5xl font-bold text-gradient">Risk Disclosure</h1>
          </div>
          
          <Card className="card-neon mb-12 border-red-500/20">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                All investments carry risk. TRON Meta is not liable for market losses. Users are encouraged to invest responsibly.
              </p>
              <p className="text-lg text-red-400 leading-relaxed font-semibold">
                IMPORTANT: Please read this disclosure carefully before making any investment decisions. 
                Cryptocurrency and digital asset trading involves substantial risk of loss.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-8">
            <Card className="card-neon border-red-500/10">
              <CardHeader>
                <CardTitle className="text-red-400">High-Risk Investment</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Cryptocurrency trading and automated investment systems carry substantial risk. The value of digital assets 
                  can fluctuate dramatically, and you may lose some or all of your invested capital. Past performance does not 
                  guarantee future results, and no investment strategy is guaranteed to be profitable.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon border-red-500/10">
              <CardHeader>
                <CardTitle className="text-red-400">Market Volatility</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Cryptocurrency markets are highly volatile and can experience rapid price changes due to various factors 
                  including regulatory changes, market sentiment, technological developments, and global economic conditions. 
                  These fluctuations can significantly impact the value of your investments.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon border-red-500/10">
              <CardHeader>
                <CardTitle className="text-red-400">No Guaranteed Returns</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  While our platform aims to provide consistent returns, no investment returns are guaranteed. Market conditions, 
                  technical issues, or other unforeseen circumstances may affect performance. You should never invest more than 
                  you can afford to lose.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon border-red-500/10">
              <CardHeader>
                <CardTitle className="text-red-400">Regulatory Risk</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Cryptocurrency regulations are evolving and may change in ways that could affect the operation of our platform 
                  or the value of digital assets. Regulatory actions by governments worldwide could impact your ability to 
                  trade or withdraw funds.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon border-red-500/10">
              <CardHeader>
                <CardTitle className="text-red-400">Technical Risk</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Our platform relies on complex technology systems that may experience downtime, bugs, or security vulnerabilities. 
                  While we implement robust security measures, no system is completely immune to technical failures or cyber attacks.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon border-green-500/20">
              <CardHeader>
                <CardTitle className="text-green-400">Responsible Investment Guidelines</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li>• Only invest money you can afford to lose completely</li>
                  <li>• Diversify your investment portfolio across different asset classes</li>
                  <li>• Do your own research before making investment decisions</li>
                  <li>• Consider consulting with a qualified financial advisor</li>
                  <li>• Start with small amounts to understand the platform</li>
                  <li>• Monitor your investments regularly</li>
                  <li>• Be prepared for significant price volatility</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-12">
            <p className="text-muted-foreground mb-6">
              By using our platform, you acknowledge that you have read and understood these risks.
            </p>
            <div className="space-x-4">
              <Button onClick={() => navigate('/terms-of-service')} variant="outline">
                Terms of Service
              </Button>
              <Button onClick={() => navigate('/contact-us')} className="btn-neon">
                Have Questions?
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RiskDisclosure;