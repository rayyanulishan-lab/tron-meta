import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { BookOpen, ExternalLink, MessageSquare, Mail, Users, Award } from "lucide-react";
import { useContactInfo } from "@/hooks/useContactInfo";

const HelpCenter = () => {
  const navigate = useNavigate();
  const { contactInfo, loading } = useContactInfo();

  useEffect(() => {
    document.title = "Help Center | TRON Meta";
  }, []);

  const formatWhatsAppLink = (number: string) => {
    const cleanNumber = number.replace(/[^\d+]/g, '');
    return `https://wa.me/${cleanNumber}`;
  };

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
          <h1 className="text-5xl font-bold text-gradient mb-8 text-center">Help Center</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <div className="text-center space-y-6">
                <p className="text-xl text-muted-foreground leading-relaxed">
                  Welcome to our Help Center! Find answers to common questions, learn how to use our platform, and get the support you need.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex items-center space-x-2 text-primary">
                    <MessageSquare className="h-5 w-5" />
                    <span>📧 Email: {loading ? 'Loading...' : contactInfo?.email || 'tronmetaonline@gmail.com'}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2 text-secondary">
                    <MessageSquare className="h-5 w-5" />
                    <a 
                      href={formatWhatsAppLink(contactInfo?.whatsapp_number || '+1 (971)427-9817')} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="flex items-center space-x-2 hover:text-accent transition-colors"
                    >
                      <span>📱 WhatsApp: {loading ? 'Loading...' : contactInfo?.whatsapp_number || '+1 (971)427-9817'}</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Resource Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <BookOpen className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Getting Started Guide</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Learn the basics of our trading platform</p>
                <Button variant="outline" className="w-full">
                  Read Guide
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Award className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>Investment Tutorial</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Step-by-step investment process</p>
                <Button variant="outline" className="w-full">
                  Watch Tutorial
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Users className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Withdrawal Guide</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">How to safely withdraw your earnings</p>
                <Button variant="outline" className="w-full">
                  Learn More
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <Mail className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Referral Program</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Earn commissions by referring friends</p>
                <Button variant="outline" className="w-full">
                  View Details
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Action Buttons */}
          <div className="text-center space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button onClick={() => navigate('/faq')} className="btn-neon text-lg px-8 py-3">
                View FAQ
              </Button>
              <Button onClick={() => navigate('/contact')} variant="outline" className="text-lg px-8 py-3">
                Contact Support
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HelpCenter;