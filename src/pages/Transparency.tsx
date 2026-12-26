import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import BrandLogo from "@/components/BrandLogo";
import { ShieldCheck, Lock, Scale, AlertTriangle, LifeBuoy, Info } from "lucide-react";

const sections = [
  { icon: Info, title: "Who we are", body: "TRON Meta is an independent online trading platform offering crypto spot trading, binary-style short-term trades, automated AI trading tools and investment plans. TRON Meta is not affiliated with, endorsed by, or associated with the TRON DAO, TRON Foundation, or Justin Sun." },
  { icon: Scale, title: "How prices and settlement work", body: "Crypto, forex, stock and commodity prices on market pages come from real market data with TradingView charts. Binary OTC markets are anchored to real market prices. Every user sees the same chart, and trades settle at exactly the price shown on the chart at expiry." },
  { icon: Lock, title: "Account & data security", body: "All traffic is encrypted with SSL/TLS. Passwords are never stored in plain text. Withdrawals require a separate withdrawal password, and identity verification (KYC) helps protect accounts from fraud." },
  { icon: ShieldCheck, title: "Deposits & withdrawals", body: "Deposits and withdrawals are made in USDT. Every request is reviewed and its status is shown in your wallet history. Withdrawal requests are confirmed with your withdrawal password." },
  { icon: AlertTriangle, title: "Risk warning", body: "Trading involves substantial risk of loss. Returns are never guaranteed and past performance is not indicative of future results. Only trade with money you can afford to lose." },
  { icon: LifeBuoy, title: "Support & disputes", body: "If something goes wrong, contact our support team through the Contact page. Every case is reviewed by a person and answered as quickly as possible." },
];

const Transparency = () => {
  const navigate = useNavigate();
  useEffect(() => {
    document.title = "Security & Transparency | TRON Meta";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <nav className="sticky top-0 z-50 border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <BrandLogo size={24} title="TRON Meta" />
          <Button onClick={() => navigate("/auth")} className="btn-neon">Get Started</Button>
        </div>
      </nav>
      <main className="container mx-auto px-4 py-12">
        <div className="mx-auto max-w-4xl">
          <h1 className="mb-4 text-4xl font-bold text-gradient md:text-5xl">Security & Transparency</h1>
          <p className="mb-10 text-lg text-muted-foreground">How TRON Meta works, how your account is protected, and the risks you should know about.</p>
          <div className="space-y-6">
            {sections.map(({ icon: Icon, title, body }) => (
              <Card key={title} className="card-neon">
                <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                  <Icon className="h-6 w-6 text-primary" />
                  <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent><p className="leading-relaxed text-muted-foreground">{body}</p></CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => navigate("/risk-disclosure")}>Risk Disclosure</Button>
            <Button variant="outline" onClick={() => navigate("/terms-of-service")}>Terms of Service</Button>
            <Button className="btn-neon" onClick={() => navigate("/contact-us")}>Contact Support</Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Transparency;
