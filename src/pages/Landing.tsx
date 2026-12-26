import React, { useState, useEffect, useRef } from 'react';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

import {
  TrendingUp,
  Shield,
  Users,
  BarChart3,
  ArrowRight,
  DollarSign,
  Bot,
  Target,
  Coins,
  Zap,
  Star,
  Globe,
  Lock,
  Award,
  Quote,
  Menu,
  X,
  UserPlus,
  Sparkles,
  Rocket,
  Gift,
  LineChart,
  Wallet,
  CheckCircle2,
  Timer,
  BadgeCheck,
  HandCoins,
  PartyPopper } from
"lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { useLivePrices } from "@/hooks/useLivePrices";
import JoinUsSection from "@/components/JoinUsSection";
import SocialMediaIcons from "@/components/SocialMediaIcons";

const Landing = () => {
  const [user, setUser] = useState<any>(null);
  const [statsVisible, setStatsVisible] = useState(false);
  const [counters, setCounters] = useState({ users: 0, investments: 0, payouts: 0 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [joinUsOpen, setJoinUsOpen] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
      }
    };
    checkUser();

    // Scroll animation observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('animate-fade-in');
          }
        });
      },
      { threshold: 0.1 }
    );

    // Stats counter animation
    const statsObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !statsVisible) {
          setStatsVisible(true);
          animateCounters();
        }
      },
      { threshold: 0.5 }
    );

    if (statsRef.current) {
      statsObserver.observe(statsRef.current);
    }

    // Add animation observer to all sections
    const sections = document.querySelectorAll('.animate-on-scroll');
    sections.forEach((section) => observer.observe(section));

    return () => {
      observer.disconnect();
      statsObserver.disconnect();
    };
  }, [statsVisible]);

  const animateCounters = () => {
    const duration = 2000;
    const targetValues = { users: 50000, investments: 87750, payouts: 2850000 };
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);

      setCounters({
        users: Math.floor(targetValues.users * progress),
        investments: Math.floor(targetValues.investments * progress),
        payouts: Math.floor(targetValues.payouts * progress)
      });

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    animate();
  };

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/auth');
    }
  };

  const investmentPlans = [
  { amount: 50, daily: 0.75, tier: "Starter", popular: false },
  { amount: 100, daily: 1.5, tier: "Basic", popular: false },
  { amount: 300, daily: 4.5, tier: "Standard", popular: true },
  { amount: 500, daily: 7.5, tier: "Premium", popular: false },
  { amount: 1000, daily: 15, tier: "Elite", popular: false },
  { amount: 2500, daily: 37.5, tier: "VIP", popular: false },
  { amount: 5000, daily: 75, tier: "Platinum", popular: false },
  { amount: 10000, daily: 150, tier: "Diamond", popular: false }];


  const marketCoins = [
  { name: 'Bitcoin', symbol: 'BTC' },
  { name: 'Ethereum', symbol: 'ETH' },
  { name: 'Tron', symbol: 'TRX' },
  { name: 'Solana', symbol: 'SOL' },
  { name: 'Dogecoin', symbol: 'DOGE' },
  { name: 'Cardano', symbol: 'ADA' }];


  const { prices } = useLivePrices(marketCoins.map((c) => c.symbol));

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      
      {/* Navigation */}
      <nav className="border-b border-red bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <BrandLogo size={24} className="cursor-pointer" title="TRON Meta" />
          </div>
          
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            {user ?
            <Button onClick={() => navigate('/dashboard')} className="btn-red">
                Go to Dashboard
              </Button> :

            <>
                <Button variant="outline" onClick={() => navigate('/auth')} className="border-red text-foreground hover:bg-primary/10">
                  Sign In
                </Button>
                <Button onClick={() => navigate('/auth')} className="btn-red">
                  Get Started
                </Button>
              </>
            }
            <Button
              variant="ghost"
              onClick={() => setJoinUsOpen(true)}
              className="text-foreground hover:text-primary hover:bg-primary/10">
              
              <UserPlus className="mr-2 h-4 w-4" />
              Join Us
            </Button>
          </div>

          {/* Mobile Hamburger Menu */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-foreground hover:text-primary">
              
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen &&
        <div className="md:hidden bg-card/95 backdrop-blur-sm border-t border-border">
            <div className="container mx-auto px-4 py-4 space-y-4">
              {user ?
            <Button onClick={() => navigate('/dashboard')} className="btn-red w-full">
                  Go to Dashboard
                </Button> :

            <>
                  <Button variant="outline" onClick={() => navigate('/auth')} className="border-red text-foreground hover:bg-primary/10 w-full">
                    Sign In
                  </Button>
                  <Button onClick={() => navigate('/auth')} className="btn-red w-full">
                    Get Started
                  </Button>
                </>
            }
              <Button
              variant="ghost"
              onClick={() => {
                setJoinUsOpen(true);
                setMobileMenuOpen(false);
              }}
              className="text-foreground hover:text-primary hover:bg-primary/10 w-full">
              
                <UserPlus className="mr-2 h-4 w-4" />
                Join Us
              </Button>
            </div>
          </div>
        }
      </nav>

      {/* Live Price Ticker */}
      <div className="border-b border-border bg-card/40 backdrop-blur-sm overflow-hidden marquee-paused">
        <div className="flex w-max animate-marquee py-2.5">
          {[...marketCoins, ...marketCoins, ...marketCoins].map((coin, i) => {
            const p = prices[coin.symbol];
            const up = p ? p.change24h >= 0 : true;
            return (
              <div key={i} className="flex items-center gap-2 px-6 text-sm whitespace-nowrap">
                <span className="font-bold text-primary">{coin.symbol}</span>
                <span className="text-foreground font-medium">
                  {p ? `$${p.price >= 1 ? p.price.toFixed(2) : p.price.toFixed(4)}` : '—'}
                </span>
                <span className={`flex items-center gap-1 font-semibold ${p ? (up ? 'text-green-400' : 'text-red-400') : 'text-muted-foreground'}`}>
                  {p ? `${up ? '▲' : '▼'} ${Math.abs(p.change24h).toFixed(2)}%` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-br from-background via-background/95 to-background"></div>
          <div className="grid-lines opacity-20"></div>
          
          
          {/* Floating Particles */}
          <div className="absolute top-20 left-20 w-2 h-2 bg-primary rounded-full animate-float opacity-70"></div>
          <div className="absolute top-32 right-32 w-1 h-1 bg-primary/80 rounded-full animate-float opacity-60" style={{ animationDelay: '0.5s' }}></div>
          <div className="absolute bottom-40 left-40 w-3 h-3 bg-primary/60 rounded-full animate-float opacity-50" style={{ animationDelay: '1.5s' }}></div>
          <div className="absolute bottom-60 right-20 w-1.5 h-1.5 bg-primary/70 rounded-full animate-float opacity-40" style={{ animationDelay: '2.5s' }}></div>

          {/* Floating Coin Chips */}
          <div className="hidden md:flex absolute top-[18%] left-[8%] items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-card/70 backdrop-blur-md animate-float shadow-glow" style={{ animationDelay: '0.8s' }}>
            <span className="text-primary font-bold">₿</span>
            <span className="text-sm font-semibold text-foreground">BTC</span>
            <span className="text-xs text-green-400 font-semibold">▲ Live</span>
          </div>
          <div className="hidden md:flex absolute top-[30%] right-[7%] items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-card/70 backdrop-blur-md animate-float shadow-glow" style={{ animationDelay: '1.8s' }}>
            <span className="text-primary font-bold">Ξ</span>
            <span className="text-sm font-semibold text-foreground">ETH</span>
            <span className="text-xs text-green-400 font-semibold">▲ Live</span>
          </div>
          <div className="hidden md:flex absolute bottom-[24%] left-[12%] items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-card/70 backdrop-blur-md animate-float shadow-glow" style={{ animationDelay: '2.8s' }}>
            <Bot className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">AI Trading</span>
            <span className="text-xs text-primary font-semibold">24/7</span>
          </div>
          <div className="hidden md:flex absolute bottom-[32%] right-[12%] items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-card/70 backdrop-blur-md animate-float shadow-glow" style={{ animationDelay: '3.6s' }}>
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">1.5% Daily</span>
          </div>
        </div>

        <div className="container mx-auto px-4 text-center relative z-10">
          <div className="max-w-6xl mx-auto">
            {/* Clean TRON Logo */}
            <div className="mb-8 animate-fade-in">
              <BrandLogo size={64} className="mx-auto" />
            </div>

            <h1 className="text-4xl sm:text-6xl md:text-8xl font-bold mb-8 text-gradient animate-fade-in" style={{ animationDelay: '0.2s' }}>
              TRON Meta
              <br />
              <span className="text-3xl sm:text-5xl md:text-6xl bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                The Future of Trading
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl md:text-2xl text-muted-foreground mb-12 leading-relaxed max-w-4xl mx-auto animate-fade-in" style={{ animationDelay: '0.4s' }}>
              Experience next-generation cryptocurrency trading with AI-powered automation. 
              Join the revolution and earn consistent daily profits through our advanced trading algorithms.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-6 justify-center mb-16 animate-fade-in" style={{ animationDelay: '0.6s' }}>
              <Button
                size="lg"
                className="btn-red text-lg px-10 py-6 text-lg font-semibold"
                onClick={handleGetStarted}>
                
                <Zap className="mr-2 h-5 w-5" />
                Start Investing
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-10 py-6 border-red hover:bg-primary/10"
                onClick={() => document.getElementById('stats')?.scrollIntoView({ behavior: 'smooth' })}>
                
                Learn More
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
          <div className="w-6 h-10 border-2 border-primary rounded-full flex justify-center">
            <div className="w-1 h-3 bg-primary rounded-full mt-2 animate-pulse"></div>
          </div>
        </div>
      </section>

      {/* About TRON Meta */}
      <section id="about" className="py-20 px-4 animate-on-scroll">
        <div className="container mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge className="mb-4 bg-primary/10 text-primary border border-primary/30">
                <Sparkles className="mr-1 h-3 w-3" />
                About TRON Meta
              </Badge>
              <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6 leading-tight">
                One Platform.<br />Every Way to Grow Your Crypto.
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed mb-6">
                TRON Meta is a next-generation crypto platform that combines a live spot exchange, an AI-powered trading engine, and automated investment plans — all inside one secure account. Whether you want to trade the market yourself, let the bot trade for you, or earn fixed daily returns, everything runs 24/7 under one roof.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                {[
                  { icon: LineChart, text: 'Spot trading on live market prices' },
                  { icon: Bot, text: 'AI trading bot, working 24/7' },
                  { icon: Timer, text: 'Auto orders that fill at your price' },
                  { icon: Gift, text: 'Rewards hub with events & bonuses' },
                  { icon: HandCoins, text: '5% lifetime referral rewards' },
                  { icon: Shield, text: 'KYC-verified, bank-grade security' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card/50 hover:border-primary/40 hover:bg-primary/5 transition-all duration-300">
                    <item.icon className="h-5 w-5 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground font-medium">{item.text}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button className="btn-red" onClick={handleGetStarted}>
                  <Rocket className="mr-2 h-4 w-4" />
                  Create Free Account
                </Button>
                <Button variant="outline" className="border-red hover:bg-primary/10" onClick={() => navigate('/faq')}>
                  Read the FAQ
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="relative">
              <Card className="card-red relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5"></div>
                <CardContent className="p-8 relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
                      <BadgeCheck className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <div className="font-bold text-lg">Why traders choose us</div>
                      <div className="text-sm text-muted-foreground">Real numbers, real community</div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {[
                      { label: 'Uptime of trading systems', value: '99.9%' },
                      { label: 'Cryptocurrencies supported', value: '30+' },
                      { label: 'Average payout processing', value: '< 24h' },
                      { label: 'Support availability', value: '24/7' },
                    ].map((row, i) => (
                      <div key={i} className="flex items-center justify-between p-4 rounded-lg bg-background/50 border border-border">
                        <span className="text-muted-foreground text-sm">{row.label}</span>
                        <span className="text-primary font-bold text-lg">{row.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-green-400" />
                    Verified platform with transparent on-chain operations
                  </div>
                </CardContent>
              </Card>
              <div className="absolute -top-4 -right-4 px-4 py-2 rounded-full bg-gradient-primary text-white text-sm font-bold shadow-glow animate-float">
                <PartyPopper className="inline h-4 w-4 mr-1" />
                50,000+ traders
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-gradient-secondary animate-on-scroll">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6">Start Earning in 3 Steps</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">From sign-up to your first profit in just a few minutes</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {[
              { step: 1, icon: UserPlus, title: 'Create & Verify', desc: 'Sign up free in seconds, then complete a quick KYC verification to unlock the full platform.' },
              { step: 2, icon: Wallet, title: 'Fund Your Wallet', desc: 'Deposit USDT instantly to your secure wallet. Your balance updates in real time.' },
              { step: 3, icon: Rocket, title: 'Trade, Invest & Earn', desc: 'Buy coins on Spot, activate the AI bot, or pick an investment plan — and watch your balance grow daily.' },
            ].map((s, i) => (
              <div key={i} className="relative">
                <Card className="card-red text-center h-full hover:scale-105 transition-all duration-300 group">
                  <CardContent className="p-8">
                    <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-glow group-hover:rotate-6 transition-transform duration-300">
                      <s.icon className="h-8 w-8 text-white" />
                    </div>
                    <div className="absolute top-4 left-4 text-5xl font-black text-primary/15">{s.step}</div>
                    <h3 className="text-xl font-bold mb-3">{s.title}</h3>
                    <p className="text-muted-foreground">{s.desc}</p>
                  </CardContent>
                </Card>
                {i < 2 && (
                  <ArrowRight className="hidden md:block absolute top-1/2 -right-7 transform -translate-y-1/2 h-6 w-6 text-primary animate-pulse" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" className="py-20 px-4 animate-on-scroll" ref={statsRef}>
        <div className="container mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="card-red text-center">
              <CardContent className="p-8">
                <Users className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="text-2xl sm:text-4xl font-bold text-primary mb-2">
                  {counters.users.toLocaleString()}+
                </div>
                <div className="text-muted-foreground">Active Traders</div>
              </CardContent>
            </Card>
            <Card className="card-red text-center">
              <CardContent className="p-8">
                <TrendingUp className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="text-2xl sm:text-4xl font-bold text-primary mb-2">
                  {counters.investments.toLocaleString()}+
                </div>
                <div className="text-muted-foreground">Active Investments</div>
              </CardContent>
            </Card>
            <Card className="card-red text-center">
              <CardContent className="p-8 px-[32px]">
                <DollarSign className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="text-xl sm:text-4xl font-bold text-primary mb-2 whitespace-nowrap">
                  $2.5Million+
                </div>
                <div className="text-muted-foreground">Total Payouts</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Investment Plans */}
      <section className="py-20 px-4 bg-gradient-secondary animate-on-scroll">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6">Investment Plans</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">Choose your investment tier and start earning consistent daily profits with our automated trading system</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {investmentPlans.map((plan, index) =>
            <Card key={index} className={`card-red hover:scale-105 hover:-translate-y-1 hover:border-primary/60 hover:shadow-glow transition-all duration-300 relative group ${plan.popular ? 'ring-2 ring-primary shadow-red-intense' : ''}`}>
                {plan.popular &&
              <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-primary shadow-glow">
                    <Star className="mr-1 h-3 w-3" />
                    Most Popular
                  </Badge>
              }
                <CardHeader className="text-center pb-4">
                  <CardTitle className="text-3xl text-primary mb-2">${plan.amount}</CardTitle>
                  <CardDescription className="text-secondary font-semibold">{plan.tier} Plan</CardDescription>
                </CardHeader>
                <CardContent className="text-center space-y-6">
                  <div className="space-y-2">
                    <div className="text-3xl font-bold text-gradient">${plan.daily}</div>
                    <div className="text-sm text-muted-foreground">Daily Profit</div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-primary font-semibold">1.5% Daily ROI</div>
                    <div className="text-xs text-muted-foreground">Guaranteed Returns</div>
                  </div>
                  <Button
                  className="w-full btn-red hover:shadow-glow transition-all duration-300"
                  onClick={handleGetStarted}>
                  
                    <Target className="mr-2 h-4 w-4" />
                    Invest Now
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </section>

      {/* Live Trading Section */}
      <section className="py-20 px-4 animate-on-scroll">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6">AI Trading Bot</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">Our advanced AI algorithms trade 30+ cryptocurrencies 24/7, maximizing your profit potential</p>
          </div>
          
          <Card className="card-red mb-12">
            <CardHeader>
              <CardTitle className="flex items-center text-2xl">
                <Bot className="mr-3 h-6 w-6 text-primary" />
                Live Market Data
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4">
                {marketCoins.map((coin, index) =>
                <div key={index} className="p-3 md:p-4 border border-red rounded-lg bg-gradient-to-br from-primary/5 to-transparent hover:shadow-red transition-all duration-300">
                    <div className="flex items-center justify-between mb-2 md:mb-3">
                      <div className="font-bold text-primary text-sm md:text-base">{coin.symbol}</div>
                      <Coins className="h-3 w-3 md:h-4 md:w-4 text-primary flex-shrink-0" />
                    </div>
                    <div className="text-xs md:text-sm text-muted-foreground mb-1 md:mb-2 leading-tight" title={coin.name}>
                      {coin.name.length > 8 ? `${coin.name.slice(0, 6)}...` : coin.name}
                    </div>
                    <div className="font-bold text-foreground mb-1 text-xs md:text-sm break-all">
                      {prices[coin.symbol] ?
                    `$${prices[coin.symbol].price >= 1 ? prices[coin.symbol].price.toFixed(2) : prices[coin.symbol].price.toFixed(4)}` :
                    'Loading...'}
                    </div>
                    <div className={`text-xs md:text-sm font-semibold ${
                  prices[coin.symbol] ?
                  prices[coin.symbol].change24h >= 0 ? 'text-green-400' : 'text-red-400' :
                  'text-muted-foreground'}`
                  }>
                      {prices[coin.symbol] ?
                    `${prices[coin.symbol].change24h >= 0 ? '+' : ''}${prices[coin.symbol].change24h.toFixed(2)}%` :
                    '—'}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <Button
              size="lg"
              className="btn-red text-lg px-10 py-6"
              onClick={handleGetStarted}>
              
              <Bot className="mr-2 h-5 w-5" />
              Start Auto Trading
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4 bg-gradient-secondary animate-on-scroll">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6">Why Choose TRON Meta?</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">Experience the most advanced cryptocurrency trading platform with cutting-edge technology</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <Card className="card-red hover:scale-105 transition-all duration-300 group">
              <CardHeader>
                <Bot className="h-12 w-12 text-primary mb-4 group-hover:animate-pulse" />
                <CardTitle className="text-xl">AI Trading Bot</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Advanced machine learning algorithms execute trades 24/7, analyzing market patterns for maximum profit potential.</p>
              </CardContent>
            </Card>
            
            <Card className="card-red hover:scale-105 transition-all duration-300 group">
              <CardHeader>
                <Target className="h-12 w-12 text-primary mb-4 group-hover:animate-pulse" />
                <CardTitle className="text-xl">Guaranteed ROI</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Consistent 1.5% daily returns on your investment with automated compound growth and reinvestment options.</p>
              </CardContent>
            </Card>
            
            <Card className="card-red hover:scale-105 transition-all duration-300 group">
              <CardHeader>
                <Shield className="h-12 w-12 text-primary mb-4 group-hover:animate-pulse" />
                <CardTitle className="text-xl">Bank-Grade Security</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Enterprise-level security with multi-layer encryption, cold storage, and 24/7 monitoring systems.</p>
              </CardContent>
            </Card>
            
            <Card className="card-red hover:scale-105 transition-all duration-300 group">
              <CardHeader>
                <Users className="h-12 w-12 text-primary mb-4 group-hover:animate-pulse" />
                <CardTitle className="text-xl">Referral Rewards</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Earn 5% lifetime bonus from every deposit made by your referrals, plus additional tier bonuses.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 px-4 animate-on-scroll">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-6">Trusted by Thousands</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">See what our community says about their trading experience</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="card-red">
              <CardHeader>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center">
                    <Award className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Sarah Johnson</CardTitle>
                    <p className="text-sm text-muted-foreground">Professional Trader</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Quote className="h-8 w-8 text-primary mb-4" />
                <p className="text-muted-foreground italic">"TRON Meta's AI trading bot has consistently delivered profits. The 1.5% daily ROI is exactly as promised. Best platform I've used!"</p>
              </CardContent>
            </Card>

            <Card className="card-red">
              <CardHeader>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center">
                    <Star className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Mike Chen</CardTitle>
                    <p className="text-sm text-muted-foreground">Crypto Investor</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Quote className="h-8 w-8 text-primary mb-4" />
                <p className="text-muted-foreground italic">"The automated trading system works flawlessly. I've been earning daily profits for 6 months straight. Highly recommended!"</p>
              </CardContent>
            </Card>

            <Card className="card-red">
              <CardHeader>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center">
                    <Globe className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Alex Rodriguez</CardTitle>
                    <p className="text-sm text-muted-foreground">Business Owner</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Quote className="h-8 w-8 text-primary mb-4" />
                <p className="text-muted-foreground italic">"The referral system is amazing! I'm earning from both my investments and my network. Passive income at its finest."</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-14 sm:py-20 px-3 sm:px-4 animate-on-scroll overflow-hidden">
        <div className="mx-auto w-full max-w-5xl text-center">
          <Card className="card-red mx-auto w-full relative overflow-hidden !p-0">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5"></div>
            <CardContent className="p-5 sm:p-10 lg:p-16 relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gradient mb-4 sm:mb-6 leading-tight">Ready to Dominate the Market?</h2>
              <p className="text-sm sm:text-lg md:text-xl lg:text-2xl text-muted-foreground mb-7 sm:mb-12 max-w-3xl mx-auto leading-relaxed">
                Join the elite community of traders earning consistent profits with our revolutionary AI trading platform. Your financial freedom starts here.
              </p>
              <div className="mx-auto flex w-full max-w-2xl flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                <Button
                  size="lg"
                  className="btn-red h-14 w-full min-w-0 px-4 text-base sm:text-lg font-bold sm:flex-1"
                  onClick={handleGetStarted}>
                  
                  <Zap className="mr-2 h-5 w-5 shrink-0" />
                  <span className="whitespace-normal leading-tight">Start Trading Now</span>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 w-full min-w-0 px-4 text-base sm:text-lg border-red hover:bg-primary/10 sm:flex-1"
                  onClick={() => navigate('/dashboard')}>
                  
                  <BarChart3 className="mr-2 h-5 w-5 shrink-0" />
                  <span className="whitespace-normal leading-tight">View Dashboard</span>
                </Button>
              </div>
              
              <div className="mt-8 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 text-sm">
                <div className="flex min-w-0 items-center justify-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">Secure & Encrypted</span>
                </div>
                <div className="flex min-w-0 items-center justify-center gap-2">
                  <Award className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">Guaranteed Returns</span>
                </div>
                <div className="flex min-w-0 items-center justify-center gap-2">
                  <Globe className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">Global Community</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-red bg-gradient-secondary py-16 px-4">
        <div className="container mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
            <div>
              <div className="flex items-center space-x-3 mb-6">
                <BrandLogo size={24} className="" />
                <span className="text-2xl font-bold text-gradient">TRON Meta</span>
              </div>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                The most advanced cryptocurrency trading platform, powered by cutting-edge AI technology and blockchain innovation.
              </p>
              <SocialMediaIcons
                className="justify-start"
                iconSize={20} />
              
            </div>
            
            <div>
              <h3 className="font-bold text-primary mb-6 text-lg">Trading Platform</h3>
              <ul className="space-y-3 text-muted-foreground">
                <li><a href="/trading-bot" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> AI Trading Bot</a></li>
                <li><a href="/investment-plans" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Investment Plans</a></li>
                <li><a href="/referral-system" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Referral System</a></li>
                <li><a href="/withdrawals" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Withdrawals</a></li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-bold text-primary mb-6 text-lg">Support Center</h3>
              <ul className="space-y-3 text-muted-foreground">
                <li><a href="/help-center" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Help Center</a></li>
                <li><a href="/contact-us" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Contact Us</a></li>
                <li><a href="/faq" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> FAQ</a></li>
                <li><a href="/api-docs" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> API Documentation</a></li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-bold text-primary mb-6 text-lg">Legal & Compliance</h3>
              <ul className="space-y-3 text-muted-foreground">
                <li><a href="/terms-of-service" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Terms of Service</a></li>
                <li><a href="/privacy-policy" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Privacy Policy</a></li>
                <li><a href="/risk-disclosure" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Risk Disclosure</a></li>
                <li><a href="/compliance" className="hover:text-primary transition-colors flex items-center"><ArrowRight className="h-3 w-3 mr-2" /> Compliance</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-red pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center">
              <p className="text-muted-foreground mb-4 md:mb-0">
                &copy; 2024 TRON Meta. All rights reserved. | Powered by blockchain technology.
              </p>
              <div className="flex items-center space-x-6 text-sm text-muted-foreground">
                <div className="flex items-center space-x-2">
                  <Lock className="h-4 w-4 text-primary" />
                  <span>SSL Secured</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Shield className="h-4 w-4 text-primary" />
                  <span>Bank-Grade Security</span>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-8 border-t border-border/50 pt-6 space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p><strong className="text-foreground">Risk Warning:</strong> Trading digital assets, forex, stocks and commodities involves substantial risk of loss and is not suitable for every investor. Past performance is not indicative of future results. Only trade with funds you can afford to lose.</p>
            <p><strong className="text-foreground">Independence Notice:</strong> TRON Meta is an independent trading platform. It is not affiliated with, endorsed by, or associated with the TRON DAO, TRON Foundation, or Justin Sun. See our <a href="/transparency" className="text-primary underline">Transparency</a> and <a href="/risk-disclosure" className="text-primary underline">Risk Disclosure</a> pages.</p>
          </div>
        </div>
      </footer>

      {/* Join Us Section */}
      <JoinUsSection
        isOpen={joinUsOpen}
        onClose={() => setJoinUsOpen(false)} />
      
    </div>);

};

export default Landing;