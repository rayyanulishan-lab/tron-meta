import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Shield, TrendingUp, Zap } from "lucide-react";

const Platform = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Our Platform | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Our Platform</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                TRON Meta offers a secure and scalable platform for digital asset investment, giving users an easy-to-use dashboard with real-time insights.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Our platform combines cutting-edge technology with user-friendly design to deliver an exceptional trading experience. Whether you're a beginner or an experienced trader, our platform provides all the tools you need to succeed in the cryptocurrency market.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Shield className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Secure Infrastructure</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Enterprise-grade security protocols protect your investments and personal data.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <TrendingUp className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Real-time Analytics</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Monitor your portfolio performance with live market data and detailed analytics.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Zap className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Instant Execution</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Lightning-fast trade execution ensures you never miss profitable opportunities.</p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/auth')} className="btn-neon text-lg px-8 py-3">
              Experience Our Platform
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Platform;