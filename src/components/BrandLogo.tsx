import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
  title?: string;
}

// Use the official TRON logo with transparent background
const BrandLogo: React.FC<BrandLogoProps> = ({ size = 20, className = "", title = "TRON logo" }) => {
  return (
    <img
      src="/lovable-uploads/tron-logo-red.png"
      alt={title}
      width={size}
      height={size}
      className={`${className} transition-all duration-300`}
      style={{
        objectFit: 'contain',
        display: 'block',
        backgroundColor: 'transparent',
        background: 'transparent'
      }}
    />
  );
};

export default BrandLogo;
