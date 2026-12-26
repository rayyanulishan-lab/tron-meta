import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";

const FAQ = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "FAQ | TRON Meta";
  }, []);

  const faqs = [
    {
      question: "How does the investment system work?",
      answer: "Our platform offers automated investment plans with a 1.5% daily return. You can choose from various investment tiers starting from $50. Your daily profits are automatically credited to your account balance."
    },
    {
      question: "How do I withdraw my earnings?",
      answer: "You can request withdrawals anytime from your dashboard. Simply go to the Wallet section, enter your withdrawal amount and destination wallet address. Pending withdrawals can be cancelled before processing."
    },
    {
      question: "How does the referral system work?",
      answer: "Share your unique referral link with friends and family. When they make a deposit, you automatically receive 5% of their deposit amount as a referral bonus in your account."
    },
    {
      question: "Is my investment secure?",
      answer: "Yes, we use enterprise-grade security protocols to protect your investments and personal data. All transactions are encrypted and processed through secure channels."
    },
    {
      question: "What is the minimum investment amount?",
      answer: "The minimum investment amount is $50 for the Starter plan. We offer various plans up to $10,000 for the Diamond tier to suit different investment capacities."
    },
    {
      question: "How often are profits credited?",
      answer: "Profits are credited daily at a rate of 1.5% of your invested amount. You can monitor your daily earnings in real-time through your dashboard."
    }
  ];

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
          <h1 className="text-5xl font-bold text-gradient mb-8">Frequently Asked Questions</h1>
          
          <Card className="card-neon mb-12">
            <CardContent className="p-8">
              <p className="text-xl text-muted-foreground leading-relaxed">
                Here you will find answers to the most common questions about investments, withdrawals, and referrals.
              </p>
            </CardContent>
          </Card>

          <Accordion type="single" collapsible className="space-y-4 mb-12">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`} className="border border-border rounded-lg">
                <AccordionTrigger className="px-6 py-4 text-left hover:no-underline hover:text-primary">
                  <span className="text-lg font-semibold">{faq.question}</span>
                </AccordionTrigger>
                <AccordionContent className="px-6 pb-4">
                  <p className="text-muted-foreground leading-relaxed">{faq.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="text-center">
            <p className="text-muted-foreground mb-6">
              Didn't find what you're looking for?
            </p>
            <div className="space-x-4">
              <Button onClick={() => navigate('/contact-us')} className="btn-neon">
                Contact Support
              </Button>
              <Button onClick={() => navigate('/help-center')} variant="outline">
                Help Center
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default FAQ;