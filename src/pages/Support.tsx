import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { MessageCircle, Headphones, Mail, Clock } from "lucide-react";

const Support = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Support | TRON Meta";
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Support</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                Our support team is available to assist with any issues related to deposits, withdrawals, or account management.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                We're committed to providing excellent customer service. Whether you have questions about your account, need help with a transaction, or want to learn more about our platform features, our dedicated support team is here to help.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <MessageCircle className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Live Chat</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Get instant help through our live chat system.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Headphones className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Expert Team</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Experienced professionals ready to assist you.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Mail className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Email Support</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Detailed assistance via email for complex issues.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Clock className="h-8 w-8 text-primary mb-2" />
                <CardTitle>24/7 Availability</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Round-the-clock support for urgent matters.</p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/contact-us')} className="btn-neon text-lg px-8 py-3">
              Contact Support
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Support;