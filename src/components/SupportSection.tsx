import React from 'react';
import { X, Mail, MessageSquare } from 'lucide-react';
import { useContactInfo } from '@/hooks/useContactInfo';

interface SupportSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

const SupportSection: React.FC<SupportSectionProps> = ({ isOpen, onClose }) => {
  const { contactInfo } = useContactInfo();

  const handleEmailClick = () => {
    window.location.href = `mailto:${contactInfo?.email || 'tronmetaonline@gmail.com'}`;
  };

  const handleWhatsAppClick = () => {
    const number = (contactInfo?.whatsapp_number || '+1 (971)427-9817').replace(/[^\d]/g, '');
    window.open(`https://wa.me/${number}`, '_blank');
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={onClose}
        />
      )}
      
      {/* Support Section */}
      <div className={`fixed bottom-0 left-0 right-0 z-50 transform transition-transform duration-500 ease-in-out ${
        isOpen ? 'translate-y-0' : 'translate-y-full'
      }`}>
        <div className="bg-card/95 backdrop-blur-lg border-t border-border shadow-2xl">
          <div className="container mx-auto px-4 py-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gradient mb-2">24/7 Support</h2>
                <p className="text-muted-foreground">
                  Get instant help through our support channels
                </p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-muted rounded-full transition-colors duration-200"
                aria-label="Close"
              >
                <X size={20} className="text-muted-foreground hover:text-foreground" />
              </button>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
              {/* Email Support */}
              <button
                onClick={handleEmailClick}
                className="group flex items-center gap-3 bg-muted/50 hover:bg-muted/70 border border-border/50 hover:border-border rounded-xl px-6 py-4 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg w-full sm:w-auto min-w-[200px]"
              >
                <div className="p-3 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors duration-300">
                  <Mail className="h-6 w-6 text-primary" />
                </div>
                <div className="text-left">
                  <div className="font-semibold text-foreground">Email Support</div>
                  <div className="text-sm text-muted-foreground truncate">
                    {contactInfo?.email || 'tronmetaonline@gmail.com'}
                  </div>
                </div>
              </button>

              {/* WhatsApp Support */}
              <button
                onClick={handleWhatsAppClick}
                className="group flex items-center gap-3 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 hover:border-green-500/30 rounded-xl px-6 py-4 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg w-full sm:w-auto min-w-[200px]"
              >
                <div className="p-3 bg-green-500/20 rounded-full group-hover:bg-green-500/30 transition-colors duration-300">
                  <MessageSquare className="h-6 w-6 text-green-400" />
                </div>
                <div className="text-left">
                  <div className="font-semibold text-foreground">WhatsApp</div>
                  <div className="text-sm text-muted-foreground">
                    {contactInfo?.whatsapp_number || '+1 (971)427-9817'}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default SupportSection;