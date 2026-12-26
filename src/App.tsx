import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { MarketDataProvider } from "@/hooks/useCoinGecko";

const Index = lazy(() => import("./pages/Index"));
const Landing = lazy(() => import("./pages/Landing"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const Wallet = lazy(() => import("./pages/Wallet"));
const TransactionHistory = lazy(() => import("./pages/TransactionHistory"));
const AdminActivityLogs = lazy(() => import("./pages/AdminActivityLogs"));
const UserActivityHistory = lazy(() => import("./pages/UserActivityHistory"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Platform = lazy(() => import("./pages/Platform"));
const TradingBot = lazy(() => import("./pages/TradingBot"));
const InvestmentPlansPage = lazy(() => import("./pages/InvestmentPlansPage"));
const ReferralSystem = lazy(() => import("./pages/ReferralSystem"));
const Withdrawals = lazy(() => import("./pages/Withdrawals"));
const Support = lazy(() => import("./pages/Support"));
const HelpCenter = lazy(() => import("./pages/HelpCenter"));
const ContactUs = lazy(() => import("./pages/ContactUs"));
const FAQ = lazy(() => import("./pages/FAQ"));
const ApiDocs = lazy(() => import("./pages/ApiDocs"));
const Legal = lazy(() => import("./pages/Legal"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const RiskDisclosure = lazy(() => import("./pages/RiskDisclosure"));
const Compliance = lazy(() => import("./pages/Compliance"));
const Transparency = lazy(() => import("./pages/Transparency"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const BotTradePage = lazy(() => import("./pages/BotTradePage"));
const ActiveInvestmentPage = lazy(() => import("./pages/ActiveInvestmentPage"));
const CoinDetail = lazy(() => import("./pages/CoinDetail"));
const ExternalMarketDetail = lazy(() => import("./pages/ExternalMarketDetail"));

const Events = lazy(() => import("./pages/Events"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const ControlPanel = lazy(() => import("./pages/ControlPanel"));
const KycVerification = lazy(() => import("./pages/KycVerification"));
const SpotTrade = lazy(() => import("./pages/SpotTrade"));
const BinaryTrade = lazy(() => import("./pages/BinaryTrade"));
const DynamicAdminRoute = lazy(() => import("./pages/DynamicAdminRoute"));


const queryClient = new QueryClient();

const PageLoader = () => (
  <div
    className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden"
    role="status"
    aria-label="Loading page"
  >
    <div className="h-full w-1/3 animate-[marquee_1.1s_linear_infinite] bg-primary/80" />
  </div>
);

// Warm up the most-used route chunks so in-app navigation feels instant
const prefetchRoutes = () => {
  void import("./pages/Dashboard");
  void import("./pages/SpotTrade");
  void import("./pages/BinaryTrade");
  void import("./pages/Wallet");
  void import("./pages/UserActivityHistory");
  void import("./pages/Profile");
  void import("./pages/CoinDetail");
  void import("./pages/Events");
};

const RoutePrefetcher = () => {
  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(prefetchRoutes);
    } else {
      const t = setTimeout(prefetchRoutes, 1200);
      return () => clearTimeout(t);
    }
  }, []);
  return null;
};

// Fades each page in on navigation (opacity only, so fixed overlays keep working)
const RouteFade = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  return (
    <div key={location.pathname} className="route-fade">
      {children}
    </div>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <MarketDataProvider>
        <BrowserRouter>
          <RoutePrefetcher />
          <Suspense fallback={<PageLoader />}>
            <RouteFade>
            <Routes>
            <Route path="/" element={<Auth />} />
            <Route path="/landing" element={<Landing />} />
            <Route path="/index" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/update-password" element={<ResetPassword />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/kyc" element={<KycVerification />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/activity-logs" element={<AdminActivityLogs />} />
            <Route path="/wallet" element={<Wallet />} />
            <Route path="/wallet/history" element={<TransactionHistory />} />

            <Route path="/user-activity-history" element={<UserActivityHistory />} />
            
            <Route path="/platform" element={<Platform />} />
            <Route path="/trading-bot" element={<TradingBot />} />
            <Route path="/bot-trade" element={<BotTradePage />} />
            <Route path="/spot" element={<SpotTrade />} />
            <Route path="/trade" element={<SpotTrade />} />
            <Route path="/spot-trade" element={<SpotTrade />} />
            <Route path="/binary" element={<BinaryTrade />} />
            <Route path="/active-investment" element={<ActiveInvestmentPage />} />
            <Route path="/investment-plans" element={<InvestmentPlansPage />} />
            <Route path="/referral-system" element={<ReferralSystem />} />
            <Route path="/register" element={<Auth />} />
            <Route path="/withdrawals" element={<Withdrawals />} />
            <Route path="/support" element={<Support />} />
            <Route path="/help-center" element={<HelpCenter />} />
            <Route path="/contact-us" element={<ContactUs />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/api-docs" element={<ApiDocs />} />
            <Route path="/legal" element={<Legal />} />
            <Route path="/terms-of-service" element={<TermsOfService />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/risk-disclosure" element={<RiskDisclosure />} />
            <Route path="/compliance" element={<Compliance />} />
            <Route path="/transparency" element={<Transparency />} />
            <Route path="/security" element={<Transparency />} />
            <Route path="/market/fx/:symbol" element={<ExternalMarketDetail />} />
            <Route path="/market/:coinId" element={<CoinDetail />} />

            <Route path="/events" element={<Events />} />
            <Route path="/events/:slug" element={<EventDetail />} />
            <Route path="/tm-control-9f3ax27q" element={<ControlPanel />} />
            <Route path="*" element={<DynamicAdminRoute />} />

            </Routes>
            </RouteFade>
          </Suspense>
        </BrowserRouter>
      </MarketDataProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
