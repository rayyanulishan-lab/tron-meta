import { memo } from "react";
import goldIcon from "@/assets/asset-gold.png";
import silverIcon from "@/assets/asset-silver.png";
import oilIcon from "@/assets/asset-oil.png";
import { flagUrl, forexLegs, stockLogoFallbackUrl, stockLogoUrl } from "@/lib/assetVisuals";
import { getExternalAsset } from "@/lib/assets";

const COMMODITY_ICON: Record<string, string> = {
  XAUUSD: goldIcon,
  XAGUSD: silverIcon,
  WTIUSD: oilIcon,
};

interface AssetLogoProps {
  symbol: string;
  /** crypto coin image, when the asset is a coin */
  image?: string;
  size?: number;
  className?: string;
}

/** Brand logo for any tradable asset: crypto coin, forex flag pair, stock or commodity. */
const AssetLogo = memo(({ symbol, image, size = 32, className = "" }: AssetLogoProps) => {
  const sym = String(symbol || "").toUpperCase();
  const box = { width: size, height: size };
  const asset = getExternalAsset(sym);

  if (!asset && image) {
    return (
      <img
        src={image}
        alt={sym}
        style={box}
        className={`shrink-0 rounded-full object-cover ${className}`}
        loading="lazy"
        decoding="async"
      />
    );
  }

  const commodity = COMMODITY_ICON[sym];
  if (commodity) {
    return (
      <div
        style={box}
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/40 ${className}`}
      >
        <img src={commodity} alt={sym} className="h-[82%] w-[82%] object-contain" loading="lazy" decoding="async" />
      </div>
    );
  }

  const legs = asset?.category === "forex" ? forexLegs(sym) : null;
  if (legs) {
    const [base, quote] = legs;
    const inner = Math.round(size * 0.66);
    return (
      <div style={box} className={`relative shrink-0 ${className}`}>
        <img
          src={flagUrl(base)}
          alt={base}
          style={{ width: inner, height: inner }}
          className="absolute left-0 top-0 rounded-full object-cover ring-1 ring-background"
          loading="lazy"
          decoding="async"
        />
        <img
          src={flagUrl(quote)}
          alt={quote}
          style={{ width: inner, height: inner }}
          className="absolute bottom-0 right-0 rounded-full object-cover ring-1 ring-background"
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }

  const stock = asset?.category === "stocks" ? stockLogoUrl(sym) : "";
  if (stock) {
    return (
      <div
        style={box}
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ${className}`}
      >
        <img
          src={stock}
          alt={sym}
          className="h-[78%] w-[78%] object-contain"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            const el = e.currentTarget as HTMLImageElement;
            const fb = stockLogoFallbackUrl(sym);
            if (fb && el.src !== fb) { el.src = fb; return; }
            el.style.display = "none";
            if (el.parentElement) {
              el.parentElement.className = el.parentElement.className.replace("bg-white", "bg-primary/15");
              el.parentElement.innerHTML = `<span class="text-[10px] font-bold text-primary">${sym.slice(0, 4)}</span>`;
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={box}
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary ${className}`}
    >
      {sym.slice(0, 3)}
    </div>
  );
});

AssetLogo.displayName = "AssetLogo";

export default AssetLogo;
