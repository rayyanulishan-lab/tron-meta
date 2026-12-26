import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Scale, Shield, FileText, AlertTriangle } from "lucide-react";

const Legal = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Legal Information | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Legal Information</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Review our legal terms, compliance requirements, and disclosures before using the platform.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                TRON Meta operates in full compliance with applicable laws and regulations. We maintain transparency in all our operations and provide clear legal guidelines for all users of our platform.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Scale className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Terms of Service</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Platform usage rules and user responsibilities</p>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/terms-of-service')}
                >
                  View Terms
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Shield className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Privacy Policy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">How we collect, use, and protect your data</p>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/privacy-policy')}
                >
                  View Policy
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <AlertTriangle className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Risk Disclosure</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Important investment risks and disclaimers</p>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/risk-disclosure')}
                >
                  Read Disclosure
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <FileText className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Compliance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Our regulatory compliance standards</p>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/compliance')}
                >
                  View Details
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card className="card-neon mb-8">
            <CardHeader>
              <CardTitle>Important Notice</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                By using the TRON Meta platform, you acknowledge that you have read, understood, and agree to be bound by all our legal terms and conditions. 
                If you do not agree with any part of these terms, please do not use our services.
              </p>
            </CardContent>
          </Card>

          <div className="text-center">
            <Button onClick={() => navigate('/contact-us')} className="btn-neon text-lg px-8 py-3">
              Legal Questions?
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Legal;