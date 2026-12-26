import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Shield, Check, FileText, Users } from "lucide-react";

const Compliance = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Compliance | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Compliance</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                TRON Meta follows strict compliance standards to ensure user safety and transparency in all operations.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                We are committed to maintaining the highest standards of regulatory compliance and operational transparency. 
                Our compliance framework ensures that we operate within applicable laws and provide a secure, trustworthy platform for all users.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Shield className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Security Standards</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />SSL/TLS Encryption</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Multi-factor Authentication</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Regular Security Audits</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Cold Storage Protection</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <FileText className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Data Protection</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />GDPR Compliance</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Data Minimization</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Encrypted Data Storage</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Regular Data Backups</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Users className="h-8 w-8 text-accent mb-2" />
                <CardTitle>User Protection</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />KYC Verification</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Anti-Money Laundering</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Fraud Detection Systems</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Customer Support</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Shield className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Financial Compliance</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Financial Reporting</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Transaction Monitoring</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Regulatory Updates</li>
                  <li className="flex items-center"><Check className="h-4 w-4 text-green-400 mr-2" />Audit Trail Maintenance</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <CardTitle>Regulatory Framework</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  We operate under a comprehensive regulatory framework that includes compliance with applicable financial services 
                  regulations, data protection laws, and cryptocurrency regulations in our operating jurisdictions. We continuously 
                  monitor regulatory developments and update our practices accordingly.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>Transparency Commitment</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Transparency is fundamental to our operations. We provide clear information about our services, fees, risks, 
                  and operations. Regular reports and updates are made available to users, and we maintain open communication 
                  channels for any compliance-related inquiries.
                </p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <CardTitle>Continuous Improvement</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  Our compliance program is subject to continuous review and improvement. We regularly assess our policies and 
                  procedures, conduct risk assessments, and implement enhancements to ensure we maintain the highest standards 
                  of compliance and user protection.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <p className="text-muted-foreground mb-6">
              Questions about our compliance standards?
            </p>
            <Button onClick={() => navigate('/contact-us')} className="btn-neon text-lg px-8 py-3">
              Contact Compliance Team
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Compliance;