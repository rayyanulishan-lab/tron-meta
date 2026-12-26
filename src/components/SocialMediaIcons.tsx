import React from 'react';
import { 
  Facebook, 
  Youtube, 
  Send, 
  MessageCircle, 
  Mail,
  Twitter,
  Instagram,
  Linkedin,
  Github
} from 'lucide-react';
import { useSocialMediaLinks } from '@/hooks/useSocialMediaLinks';

const iconMap: Record<string, React.ComponentType<any>> = {
  facebook: Facebook,
  youtube: Youtube,
  send: Send, // Telegram
  'message-circle': MessageCircle, // WhatsApp
  mail: Mail,
  twitter: Twitter,
  instagram: Instagram,
  linkedin: Linkedin,
  github: Github,
};

interface SocialMediaIconsProps {
  className?: string;
  iconSize?: number;
  showLabels?: boolean;
}

const SocialMediaIcons: React.FC<SocialMediaIconsProps> = ({ 
  className = "", 
  iconSize = 24,
  showLabels = false 
}) => {
  const { links, loading } = useSocialMediaLinks();

  if (loading) {
    return (
      <div className={`flex justify-center items-center space-x-4 ${className}`}>
        <div className="animate-pulse flex space-x-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-12 h-12 bg-muted rounded-full"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex justify-center items-center flex-wrap gap-4 ${className}`}>
      {links.map((link) => {
        const IconComponent = iconMap[link.icon_name];
        if (!IconComponent) return null;

        return (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative flex flex-col items-center"
          >
            <div className="social-icon-container w-12 h-12 md:w-14 md:h-14 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-primary/25 hover:border-primary/60">
              <IconComponent 
                size={iconSize} 
                className="text-primary group-hover:text-primary-foreground transition-colors duration-300" 
              />
            </div>
            {showLabels && (
              <span className="text-xs mt-2 text-muted-foreground group-hover:text-foreground transition-colors duration-300">
                {link.platform}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
};

export default SocialMediaIcons;