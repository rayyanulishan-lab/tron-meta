import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Code, Database, Key, Globe } from "lucide-react";

const ApiDocs = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "API Documentation | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">API Documentation</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Developers can integrate with TRON Meta's API for programmatic access to account, investment, and referral data.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Our RESTful API provides secure endpoints for accessing your account information, managing investments, tracking referrals, and monitoring portfolio performance. Perfect for building custom applications and integrations.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Code className="h-8 w-8 text-primary mb-2" />
                <CardTitle>RESTful Endpoints</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">Clean and intuitive REST API design</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Account Management</li>
                  <li>• Investment Operations</li>
                  <li>• Referral Tracking</li>
                  <li>• Portfolio Analytics</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Database className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Real-time Data</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">Access live market and account data</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Live Portfolio Balance</li>
                  <li>• Real-time Trade Data</li>
                  <li>• Market Information</li>
                  <li>• Transaction History</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Key className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Secure Authentication</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">Enterprise-grade API security</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• API Key Authentication</li>
                  <li>• Rate Limiting</li>
                  <li>• IP Whitelisting</li>
                  <li>• Encrypted Connections</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Globe className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Developer Resources</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">Comprehensive documentation and tools</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Interactive API Explorer</li>
                  <li>• Code Examples</li>
                  <li>• SDKs and Libraries</li>
                  <li>• Testing Sandbox</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card className="card-neon mb-8">
            <CardHeader>
              <CardTitle>Coming Soon</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Our API is currently in development and will be available to verified users soon. 
                Register your interest to be notified when API access becomes available.
              </p>
            </CardContent>
          </Card>

          <div className="text-center">
            <Button onClick={() => navigate('/contact-us')} className="btn-neon text-lg px-8 py-3">
              Request API Access
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ApiDocs;