import React from 'react';
import SocialMediaIcons from './SocialMediaIcons';
import { X } from 'lucide-react';

interface JoinUsSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

const JoinUsSection: React.FC<JoinUsSectionProps> = ({ isOpen, onClose }) => {
  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={onClose}
        />
      )}
      
      {/* Join Us Section */}
      <div className={`fixed bottom-0 left-0 right-0 z-50 transform transition-transform duration-500 ease-in-out ${
        isOpen ? 'translate-y-0' : 'translate-y-full'
      }`}>
        <div className="bg-card/95 backdrop-blur-lg border-t border-border shadow-2xl">
          <div className="container mx-auto px-4 py-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gradient mb-2">Join Our Community</h2>
                <p className="text-muted-foreground">
                  Connect with us on social media for updates, tips, and exclusive content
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
            
            <SocialMediaIcons 
              className="justify-center" 
              iconSize={28}
              showLabels={true}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default JoinUsSection;