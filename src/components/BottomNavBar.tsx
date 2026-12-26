import { useNavigate, useLocation } from "react-router-dom";
import { Home, Clock, Zap, CandlestickChart, Wallet } from "lucide-react";

const navItems = [
  { label: "Home", icon: Home, path: "/dashboard" },
  { label: "History", icon: Clock, path: "/user-activity-history" },
  { label: "Binary", icon: Zap, path: "/binary", highlight: true },
  { label: "Trade", icon: CandlestickChart, path: "/trade" },
  { label: "Assets", icon: Wallet, path: "/wallet" },
];

const BottomNavBar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border safe-area-bottom">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        {navItems.map((item) => {
          const onTradePage = ["/trade", "/spot", "/spot-trade"].includes(location.pathname);
          const isActive = item.path === "/trade"
            ? onTradePage
            : location.pathname === item.path;
          const Icon = item.icon;

          if (item.highlight) {
            // On the binary page the raised button glides down into the bar
            // and collapses to a single glowing power icon.
            return (
              <button
                key={item.label}
                onClick={() => navigate(item.path)}
                aria-label={item.label}
                className={`relative flex flex-col items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
                  isActive ? "mt-0 translate-y-0" : "-mt-5"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center overflow-hidden rounded-full border border-[#292929] bg-[#050505] transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
                    isActive
                      ? "h-10 w-10 shadow-[0_0_14px_rgba(0,0,0,0.65)]"
                      : "h-14 w-14 shadow-[0_0_22px_rgba(0,0,0,0.65),inset_0_0_12px_rgba(255,255,255,0.05)]"
                  }`}
                >
                  <div className={`nav-candles transition-all duration-500 ${isActive ? "scale-[0.72]" : "scale-100"}`} aria-hidden="true">
                    <div className="nav-candle green h-[27px]" style={{ "--delay": "-0.2s" } as React.CSSProperties}>
                      <span className="wick" /><span className="body" />
                    </div>
                    <div className="nav-candle red h-[32px]" style={{ "--delay": "-0.5s" } as React.CSSProperties}>
                      <span className="wick" /><span className="body" />
                    </div>
                    <div className="nav-candle green h-[23px]" style={{ "--delay": "-0.8s" } as React.CSSProperties}>
                      <span className="wick" /><span className="body" />
                    </div>
                  </div>
                  <span
                    className="pointer-events-none absolute inset-0 rounded-full"
                    style={{ background: "radial-gradient(circle at 35% 25%, rgba(255,255,255,0.25), transparent 30%)" }}
                  />
                </div>
                <span
                  className={`font-medium text-primary/80 transition-all duration-300 ${
                    isActive ? "mt-0 h-0 overflow-hidden text-[0px] opacity-0" : "mt-1 text-[10px] opacity-100"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.label}
              onClick={() => navigate(item.path)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 px-3 transition-colors"
            >
              <Icon
                className={`h-5 w-5 transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              />
              <span
                className={`text-[10px] font-medium transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavBar;
