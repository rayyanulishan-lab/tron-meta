import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";

const TermsOfService = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Terms of Service | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Terms of Service</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                By using TRON Meta, you agree to abide by our platform rules, usage conditions, and responsibilities as outlined here.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                These terms govern your use of our platform and services. Please read them carefully before proceeding with any transactions or investments.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-8">
            <Card className="card-neon">
              <CardHeader>
                <CardTitle>1. Acceptance of Terms</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  By accessing and using the TRON Meta platform, you accept and agree to be bound by the terms and provision of this agreement. 
                  These terms apply to all users of the platform, including browsers, customers, and contributors of content.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>2. Platform Usage</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Users must be at least 18 years old to use our services. You are responsible for maintaining the confidentiality of your account 
                  credentials and for all activities that occur under your account. You agree to use the platform only for lawful purposes.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>3. Investment Terms</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  All investments carry inherent risks. Past performance does not guarantee future results. Users acknowledge that 
                  cryptocurrency trading involves substantial risk and may result in partial or complete loss of investment.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>4. User Responsibilities</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Users are responsible for providing accurate information, complying with all applicable laws, and maintaining 
                  the security of their accounts. Any fraudulent activity or misuse of the platform may result in account suspension.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>5. Limitation of Liability</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  TRON Meta shall not be liable for any direct, indirect, incidental, special, or consequential damages resulting 
                  from the use or inability to use our services, even if we have been advised of the possibility of such damages.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-12">
            <p className="text-muted-foreground mb-6">
              Last updated: January 2024
            </p>
            <div className="space-x-4">
              <Button onClick={() => navigate('/privacy-policy')} variant="outline">
                Privacy Policy
              </Button>
              <Button onClick={() => navigate('/contact-us')} className="btn-neon">
                Questions?
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TermsOfService;