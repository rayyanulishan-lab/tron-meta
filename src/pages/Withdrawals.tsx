import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Wallet, Clock, Shield, CheckCircle } from "lucide-react";

const Withdrawals = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Withdrawals | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Withdrawals</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Withdraw funds anytime. Pending withdrawals can be cancelled before processing. All transactions are secure and transparent.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Our withdrawal system is designed for flexibility and security. You have complete control over your funds and can request withdrawals 24/7. All withdrawal requests are processed promptly and securely.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Wallet className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Instant Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Submit withdrawal requests instantly from your dashboard.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Clock className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Flexible Timing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Request withdrawals 24/7 at your convenience.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Shield className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Secure Process</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Multi-layer security ensures safe fund transfers.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CheckCircle className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Cancel Anytime</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Cancel pending withdrawals before processing begins.</p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/wallet')} className="btn-neon text-lg px-8 py-3">
              Manage Withdrawals
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Withdrawals;