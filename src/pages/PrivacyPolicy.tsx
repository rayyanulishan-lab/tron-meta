import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Privacy Policy | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Privacy Policy</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                We respect your privacy. This policy explains how we collect, use, and protect your personal data.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Your privacy is important to us. This policy outlines our commitment to protecting your personal information 
                and explains how we handle data collection, usage, and security on our platform.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-8">
            <Card className="card-neon">
              <CardHeader>
                <CardTitle>1. Information We Collect</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  We collect information you provide directly to us, such as when you create an account, make investments, or contact us for support. 
                  This includes your name, email address, phone number, and wallet addresses. We also collect technical information about 
                  how you use our platform for security and improvement purposes.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>2. How We Use Your Information</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  We use your information to provide our services, process transactions, communicate with you about your account, 
                  and improve our platform. We may also use your information for security purposes, compliance with legal obligations, 
                  and to prevent fraudulent activities.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>3. Information Sharing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  We do not sell, trade, or rent your personal information to third parties. We may share your information only when 
                  required by law, to protect our rights, or with service providers who assist us in operating our platform under 
                  strict confidentiality agreements.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>4. Data Security</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  We implement appropriate technical and organizational measures to protect your personal information against 
                  unauthorized access, alteration, disclosure, or destruction. This includes encryption, secure servers, 
                  and regular security audits.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>5. Your Rights</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  You have the right to access, update, or delete your personal information. You can also opt out of certain 
                  communications and request a copy of the data we hold about you. To exercise these rights, please contact 
                  our support team.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-12">
            <p className="text-muted-foreground mb-6">
              Last updated: January 2024
            </p>
            <div className="space-x-4">
              <Button onClick={() => navigate('/terms-of-service')} variant="outline">
                Terms of Service
              </Button>
              <Button onClick={() => navigate('/contact-us')} className="btn-neon">
                Privacy Questions?
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PrivacyPolicy;