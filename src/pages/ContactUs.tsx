import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { Mail, Clock, MessageSquare, ExternalLink } from "lucide-react";
import { useContactInfo } from "@/hooks/useContactInfo";

const ContactUs = () => {
  const navigate = useNavigate();
  const { contactInfo, loading } = useContactInfo();

  useEffect(() => {
    document.title = "Contact Us | TRON Meta";
  }, []);

  const formatWhatsAppLink = (number: string) => {
    // Remove all non-digit characters except +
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
          <h1 className="text-5xl font-bold text-gradient mb-8">Contact Us</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed mb-6">
                For inquiries, reach us at {loading ? 'loading...' : contactInfo?.email || 'tronmetaonline@gmail.com'}. We aim to respond to all queries within 24 hours.
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Whether you need assistance with your account, have questions about our services, or want to provide feedback, we're here to help. Our team is dedicated to providing prompt and helpful responses to all your inquiries.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Mail className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Email Support</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Send us detailed inquiries via email</p>
                <div className="text-secondary font-semibold">
                  {loading ? 'Loading...' : contactInfo?.email || 'tronmetaonline@gmail.com'}
                </div>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => window.location.href = `mailto:${contactInfo?.email || 'tronmetaonline@gmail.com'}`}
                >
                  Send Email
                </Button>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <MessageSquare className="h-8 w-8 text-secondary mb-2" />
                <CardTitle>WhatsApp Support</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">Get instant help via WhatsApp</p>
                <div className="text-accent font-semibold">
                  {loading ? 'Loading...' : contactInfo?.whatsapp_number || '+1 (971)427-9817'}
                </div>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => window.open(formatWhatsAppLink(contactInfo?.whatsapp_number || '+1 (971)427-9817'), '_blank')}
                >
                  <span>Chat on WhatsApp</span>
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <Card className="card-neon">
              <CardHeader>
                <Clock className="h-8 w-8 text-accent mb-2" />
                <CardTitle>Response Time</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li>• Email: Within 24 hours</li>
                  <li>• WhatsApp: Usually within 2-4 hours</li>
                  <li>• Urgent matters: Contact via WhatsApp</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader>
                <MessageSquare className="h-8 w-8 text-primary mb-2" />
                <CardTitle>What We Help With</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground space-y-2">
                  <li>• Account setup and verification</li>
                  <li>• Deposit and withdrawal issues</li>
                  <li>• Platform navigation and features</li>
                  <li>• Technical troubleshooting</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button onClick={() => navigate('/help-center')} className="btn-neon text-lg px-8 py-3">
              Visit Help Center
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ContactUs;