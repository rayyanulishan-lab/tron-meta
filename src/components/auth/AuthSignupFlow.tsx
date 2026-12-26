import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import BrandLogo from "@/components/BrandLogo";
import {
  ArrowLeft,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  CheckCircle2,
  XCircle,
  Loader2,
  MapPin,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Phone,
} from "lucide-react";

interface Props {
  refCode: string;
  onSwitchToLogin: () => void | Promise<void>;
  googlePendingSession?: any;
}

type SignupStep = 'country' | 'details' | 'security' | 'verification';
type SignupMethod = 'email' | 'google';

interface SignupDraft {
  agreedToTerms?: boolean;
  country?: string;
  countryConfirmed?: boolean;
  phoneNumber?: string;
  referralCode?: string;
  username?: string;
}

const SIGNUP_DRAFT_KEY = 'tronmeta-signup-draft';
// Use the current origin so confirmation links work in preview/localhost too.
const getAppUrl = () => window.location.origin;

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Argentina", "Australia",
  "Austria", "Bangladesh", "Belgium", "Brazil", "Cambodia",
  "Cameroon", "Canada", "China", "Colombia", "Denmark",
  "Egypt", "Ethiopia", "Finland", "France", "Germany",
  "Ghana", "Greece", "Hong Kong", "India", "Indonesia",
  "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya",
  "Kuwait", "Lebanon", "Malaysia", "Mexico", "Morocco",
  "Myanmar", "Nepal", "Netherlands", "New Zealand", "Nigeria",
  "Norway", "Oman", "Pakistan", "Peru", "Philippines",
  "Poland", "Portugal", "Qatar", "Romania", "Russia",
  "Saudi Arabia", "Singapore", "South Africa", "South Korea", "Spain",
  "Sri Lanka", "Sweden", "Switzerland", "Taiwan", "Tanzania",
  "Thailand", "Turkey", "Uganda", "Ukraine", "United Arab Emirates",
  "United Kingdom", "United States", "Uzbekistan", "Vietnam", "Yemen",
];

const COUNTRY_FLAGS: Record<string, string> = {
  "Afghanistan": "🇦🇫", "Albania": "🇦🇱", "Algeria": "🇩🇿", "Argentina": "🇦🇷", "Australia": "🇦🇺",
  "Austria": "🇦🇹", "Bangladesh": "🇧🇩", "Belgium": "🇧🇪", "Brazil": "🇧🇷", "Cambodia": "🇰🇭",
  "Cameroon": "🇨🇲", "Canada": "🇨🇦", "China": "🇨🇳", "Colombia": "🇨🇴", "Denmark": "🇩🇰",
  "Egypt": "🇪🇬", "Ethiopia": "🇪🇹", "Finland": "🇫🇮", "France": "🇫🇷", "Germany": "🇩🇪",
  "Ghana": "🇬🇭", "Greece": "🇬🇷", "Hong Kong": "🇭🇰", "India": "🇮🇳", "Indonesia": "🇮🇩",
  "Iran": "🇮🇷", "Iraq": "🇮🇶", "Ireland": "🇮🇪", "Israel": "🇮🇱", "Italy": "🇮🇹",
  "Jamaica": "🇯🇲", "Japan": "🇯🇵", "Jordan": "🇯🇴", "Kazakhstan": "🇰🇿", "Kenya": "🇰🇪",
  "Kuwait": "🇰🇼", "Lebanon": "🇱🇧", "Malaysia": "🇲🇾", "Mexico": "🇲🇽", "Morocco": "🇲🇦",
  "Myanmar": "🇲🇲", "Nepal": "🇳🇵", "Netherlands": "🇳🇱", "New Zealand": "🇳🇿", "Nigeria": "🇳🇬",
  "Norway": "🇳🇴", "Oman": "🇴🇲", "Pakistan": "🇵🇰", "Peru": "🇵🇪", "Philippines": "🇵🇭",
  "Poland": "🇵🇱", "Portugal": "🇵🇹", "Qatar": "🇶🇦", "Romania": "🇷🇴", "Russia": "🇷🇺",
  "Saudi Arabia": "🇸🇦", "Singapore": "🇸🇬", "South Africa": "🇿🇦", "South Korea": "🇰🇷", "Spain": "🇪🇸",
  "Sri Lanka": "🇱🇰", "Sweden": "🇸🇪", "Switzerland": "🇨🇭", "Taiwan": "🇹🇼", "Tanzania": "🇹🇿",
  "Thailand": "🇹🇭", "Turkey": "🇹🇷", "Uganda": "🇺🇬", "Ukraine": "🇺🇦", "United Arab Emirates": "🇦🇪",
  "United Kingdom": "🇬🇧", "United States": "🇺🇸", "Uzbekistan": "🇺🇿", "Vietnam": "🇻🇳", "Yemen": "🇾🇪",
};

const COUNTRY_CODES: Record<string, string> = {
  "Afghanistan": "+93", "Albania": "+355", "Algeria": "+213", "Argentina": "+54", "Australia": "+61",
  "Austria": "+43", "Bangladesh": "+880", "Belgium": "+32", "Brazil": "+55", "Cambodia": "+855",
  "Cameroon": "+237", "Canada": "+1", "China": "+86", "Colombia": "+57", "Denmark": "+45",
  "Egypt": "+20", "Ethiopia": "+251", "Finland": "+358", "France": "+33", "Germany": "+49",
  "Ghana": "+233", "Greece": "+30", "Hong Kong": "+852", "India": "+91", "Indonesia": "+62",
  "Iran": "+98", "Iraq": "+964", "Ireland": "+353", "Israel": "+972", "Italy": "+39",
  "Jamaica": "+1", "Japan": "+81", "Jordan": "+962", "Kazakhstan": "+7", "Kenya": "+254",
  "Kuwait": "+965", "Lebanon": "+961", "Malaysia": "+60", "Mexico": "+52", "Morocco": "+212",
  "Myanmar": "+95", "Nepal": "+977", "Netherlands": "+31", "New Zealand": "+64", "Nigeria": "+234",
  "Norway": "+47", "Oman": "+968", "Pakistan": "+92", "Peru": "+51", "Philippines": "+63",
  "Poland": "+48", "Portugal": "+351", "Qatar": "+974", "Romania": "+40", "Russia": "+7",
  "Saudi Arabia": "+966", "Singapore": "+65", "South Africa": "+27", "South Korea": "+82", "Spain": "+34",
  "Sri Lanka": "+94", "Sweden": "+46", "Switzerland": "+41", "Taiwan": "+886", "Tanzania": "+255",
  "Thailand": "+66", "Turkey": "+90", "Uganda": "+256", "Ukraine": "+380", "United Arab Emirates": "+971",
  "United Kingdom": "+44", "United States": "+1", "Uzbekistan": "+998", "Vietnam": "+84", "Yemen": "+967",
};

const readSignupDraft = (): SignupDraft => {
  if (typeof window === 'undefined') return {};
  try {
    const rawDraft = window.sessionStorage.getItem(SIGNUP_DRAFT_KEY);
    return rawDraft ? JSON.parse(rawDraft) : {};
  } catch {
    return {};
  }
};

const writeSignupDraft = (draft: SignupDraft) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    return;
  }
};

const clearSignupDraft = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
  } catch {
    return;
  }
};

const GoogleIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

const AuthSignupFlow = ({ refCode, onSwitchToLogin, googlePendingSession }: Props) => {
  const [step, setStep] = useState<SignupStep>('country');
  const [authMethod, setAuthMethod] = useState<SignupMethod>(googlePendingSession ? 'google' : 'email');
  const [country, setCountry] = useState('');
  const [countryConfirmed, setCountryConfirmed] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [countryDetecting, setCountryDetecting] = useState(true);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [referralCode, setReferralCode] = useState(refCode);
  const [showReferral, setShowReferral] = useState(!!refCode);
  const [loading, setLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [googleName, setGoogleName] = useState('');
  const navigate = useNavigate();

  const normalizedUsername = username.trim().toLowerCase();
  const phonePrefix = COUNTRY_CODES[country] || '+00';
  const emailSignup = authMethod === 'email';

  useEffect(() => {
    const draft = readSignupDraft();

    if (draft.country && COUNTRIES.includes(draft.country)) {
      setCountry(draft.country);
      setCountryConfirmed(Boolean(draft.countryConfirmed));
    }

    if (draft.username) setUsername(draft.username);
    if (draft.phoneNumber) setPhoneNumber(draft.phoneNumber);
    if (draft.agreedToTerms) setAgreedToTerms(true);

    if (!refCode && draft.referralCode) {
      setReferralCode(draft.referralCode);
      setShowReferral(Boolean(draft.referralCode));
    }
  }, [refCode]);

  useEffect(() => {
    writeSignupDraft({
      agreedToTerms,
      country,
      countryConfirmed,
      phoneNumber,
      referralCode: refCode || referralCode,
      username,
    });
  }, [agreedToTerms, country, countryConfirmed, phoneNumber, refCode, referralCode, username]);

  useEffect(() => {
    let active = true;

    const detectCountry = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        const data = await res.json();
        const detectedCountry = COUNTRIES.includes(data.country_name) ? data.country_name : 'Bangladesh';

        if (active) {
          setCountry((previousCountry) => previousCountry || detectedCountry);
        }
      } catch {
        if (active) {
          setCountry((previousCountry) => previousCountry || 'Bangladesh');
        }
      } finally {
        if (active) setCountryDetecting(false);
      }
    };

    detectCountry();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!googlePendingSession) return;

    const draft = readSignupDraft();
    const user = googlePendingSession.user;

    setAuthMethod('google');
    setGoogleName(user.user_metadata?.full_name || user.user_metadata?.name || '');
    setEmail(user.email || '');

    if (draft.country && COUNTRIES.includes(draft.country)) {
      setCountry(draft.country);
      setCountryConfirmed(Boolean(draft.countryConfirmed));
    }

    if (draft.username) setUsername(draft.username);
    if (draft.phoneNumber) setPhoneNumber(draft.phoneNumber);
    if (draft.agreedToTerms) setAgreedToTerms(true);
    if (!refCode && draft.referralCode) setReferralCode(draft.referralCode);

    setStep(draft.countryConfirmed ? 'details' : 'country');
  }, [googlePendingSession, refCode]);

  useEffect(() => {
    if (!normalizedUsername || normalizedUsername.length < 6 || normalizedUsername.length > 12) {
      setUsernameStatus('idle');
      return;
    }

    const usernamePattern = /^[a-z0-9_]{6,12}$/;
    if (!usernamePattern.test(normalizedUsername)) {
      setUsernameStatus('idle');
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameStatus('checking');

      try {
        const { data, error } = await supabase.rpc('is_username_available', {
          p_username: normalizedUsername,
        });

        if (error) throw error;
        setUsernameStatus(data ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [normalizedUsername]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const filteredCountries = useMemo(
    () => countrySearch
      ? COUNTRIES.filter((item) => item.toLowerCase().includes(countrySearch.toLowerCase()))
      : COUNTRIES,
    [countrySearch]
  );

  const checkUsernameAvailability = async () => {
    if (!/^[a-z0-9_]{6,12}$/.test(normalizedUsername)) return false;

    setUsernameStatus('checking');

    try {
      const { data, error } = await supabase.rpc('is_username_available', {
        p_username: normalizedUsername,
      });

      if (error) throw error;

      const available = !!data;
      setUsernameStatus(available ? 'available' : 'taken');
      return available;
    } catch {
      setUsernameStatus('idle');
      toast({
        title: 'Error',
        description: 'Unable to check username availability right now.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const openLegalPage = (path: string) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    navigate(path);
  };

  const handleExitToLogin = async () => {
    clearSignupDraft();
    await onSwitchToLogin();
  };

  const handleSelectCountry = (selectedCountry: string) => {
    setCountry(selectedCountry);
    setCountryConfirmed(true);
    setCountrySearch('');
  };

  const handleCountryContinue = () => {
    if (!country) {
      toast({ title: 'Error', description: 'Please select your country first.', variant: 'destructive' });
      return;
    }

    setCountryConfirmed(true);
    setStep('details');
  };

  const validateDetailsStep = async () => {
    if (!country) {
      toast({ title: 'Error', description: 'Please select your country first.', variant: 'destructive' });
      return false;
    }

    if (!/^[a-z0-9_]{6,12}$/.test(normalizedUsername)) {
      toast({
        title: 'Error',
        description: 'Username must be 6-12 characters using lowercase letters, numbers, or _.',
        variant: 'destructive',
      });
      return false;
    }

    if (!(await checkUsernameAvailability())) {
      toast({ title: 'Error', description: 'That username is already taken.', variant: 'destructive' });
      return false;
    }

    if (emailSignup) {
      const trimmedEmail = email.trim().toLowerCase();
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

      if (!validEmail) {
        toast({ title: 'Error', description: 'Please enter a valid email address.', variant: 'destructive' });
        return false;
      }
    }

    if (phoneNumber.trim().length < 6) {
      toast({ title: 'Error', description: 'Please enter a valid phone number.', variant: 'destructive' });
      return false;
    }

    if (!agreedToTerms) {
      toast({
        title: 'Error',
        description: 'You must agree to the Terms of Service and Privacy Policy.',
        variant: 'destructive',
      });
      return false;
    }

    return true;
  };

  const validateSecurityStep = () => {
    if (password.length < 6) {
      toast({ title: 'Error', description: 'Password must be at least 6 characters.', variant: 'destructive' });
      return false;
    }

    if (password !== confirmPassword) {
      toast({ title: 'Error', description: 'Passwords do not match.', variant: 'destructive' });
      return false;
    }

    return true;
  };

  const handleDetailsContinue = async () => {
    const canContinue = await validateDetailsStep();
    if (!canContinue) return;
    setStep('security');
  };

  const handleGoogleStart = async () => {
    if (!country) {
      toast({ title: 'Error', description: 'Please select your country first.', variant: 'destructive' });
      return;
    }

    writeSignupDraft({
      agreedToTerms,
      country,
      countryConfirmed,
      phoneNumber,
      referralCode: refCode || referralCode,
      username,
    });

    try {
      const result = await lovable.auth.signInWithOAuth('google', {
        redirect_uri: `${window.location.origin}/auth`,
      });

      if (result.error) throw result.error;
      if (result.redirected) return;
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: 'Error', description: error?.message || 'Google sign-in failed. Please try again.', variant: 'destructive' });
    }
  };

  const handleEmailSignup = async () => {
    if (!(await validateDetailsStep()) || !validateSecurityStep()) return;

    setLoading(true);

    try {
      const fullPhone = `${phonePrefix}${phoneNumber}`;
      const { error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: `${getAppUrl()}/auth`,
          data: {
            agreed_to_terms: true,
            country,
            onboarding_complete: true,
            phone: fullPhone,
            referred_by: referralCode.trim() || null,
            username: normalizedUsername,
          },
        },
      });

      if (error) throw error;

      supabase.functions.invoke('telegram-notify', { body: { type: 'insert', table: 'signups', record: {
        email: email.trim().toLowerCase(), username: normalizedUsername, phone: fullPhone, country,
        referred_by: referralCode.trim() || null, method: 'Email',
      } } }).catch(() => undefined);

      clearSignupDraft();
      setStep('verification');
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (!(await validateDetailsStep()) || !validateSecurityStep()) return;

    if (!googlePendingSession?.user) {
      toast({ title: 'Error', description: 'Google session expired. Please try again.', variant: 'destructive' });
      return;
    }

    setLoading(true);

    try {
      const fullPhone = `${phonePrefix}${phoneNumber}`;

      const { error: updateUserError } = await supabase.auth.updateUser({
        password,
        data: {
          agreed_to_terms: true,
          onboarding_complete: true,
          signup_country: country,
        },
      });

      if (updateUserError) throw updateUserError;

      const { error: profileError } = await supabase.rpc('update_own_profile', {
        p_full_name: googleName || googlePendingSession.user.user_metadata?.full_name || null,
        p_phone: fullPhone,
        p_username: normalizedUsername,
        p_country: country,
      });

      if (profileError) throw profileError;

      supabase.functions.invoke('telegram-notify', { body: { type: 'insert', table: 'signups', record: {
        user_id: googlePendingSession.user.id, email: googlePendingSession.user.email, username: normalizedUsername,
        phone: fullPhone, country, referred_by: referralCode.trim() || null, method: 'Google',
      } } }).catch(() => undefined);

      clearSignupDraft();
      toast({ title: 'Account created', description: 'Welcome to Tron Meta.' });
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSecuritySubmit = async () => {
    if (authMethod === 'google') {
      await handleGoogleSignup();
      return;
    }

    await handleEmailSignup();
  };

  const handleResendEmail = async () => {
    if (resendCooldown > 0) return;

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${getAppUrl()}/auth` },
      });

      if (error) throw error;

      setResendCooldown(60);
      toast({ title: 'Email sent', description: 'Verification email has been resent.' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const renderHeader = (onBack: () => void | Promise<void>, rightSide: ReactNode) => (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void onBack()}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <BrandLogo size={20} className="shrink-0" title="TRON Meta" />
      </div>
      {rightSide}
    </div>
  );

  const countryBadge = country ? (
    <button
      type="button"
      onClick={() => setStep('country')}
      className="flex items-center gap-1.5 text-xs text-white/35 transition-colors hover:text-white/55"
    >
      <span className="text-base">{COUNTRY_FLAGS[country] || '🌍'}</span>
      <span className="max-w-[120px] truncate">{country}</span>
    </button>
  ) : <span className="w-6" />;

  const usernameField = (
    <div>
      <div className="relative">
        <User className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
        <Input
          type="text"
          placeholder="Username (6-12 characters)"
          maxLength={12}
          value={username}
          onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
          className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 pr-10 h-12 rounded-xl focus:ring-primary/40"
        />
        <div className="absolute right-3.5 top-3.5">
          {usernameStatus === 'checking' && <Loader2 className="h-4 w-4 text-white/30 animate-spin" />}
          {usernameStatus === 'available' && <CheckCircle2 className="h-4 w-4 text-green-400" />}
          {usernameStatus === 'taken' && <XCircle className="h-4 w-4 text-red-400" />}
        </div>
      </div>
      {usernameStatus === 'taken' && <p className="text-xs text-red-400 ml-1 mt-1">Username is taken</p>}
      {usernameStatus === 'available' && <p className="text-xs text-green-400 ml-1 mt-1">Username is available</p>}
    </div>
  );

  const phoneField = (
    <div className="relative flex gap-2">
      <div className="flex items-center gap-1.5 px-3 h-12 rounded-xl bg-[#1e1e28] border border-white/5 text-white/60 text-sm min-w-[96px] shrink-0">
        <span className="text-base">{COUNTRY_FLAGS[country] || '🌍'}</span>
        <span className="text-xs">{phonePrefix}</span>
      </div>
      <div className="relative flex-1">
        <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
        <Input
          type="tel"
          placeholder="Phone number"
          value={phoneNumber}
          onChange={(event) => setPhoneNumber(event.target.value.replace(/[^0-9]/g, ''))}
          className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 h-12 rounded-xl focus:ring-primary/40"
        />
      </div>
    </div>
  );

  const referralField = refCode ? (
    <div>
      <Input
        type="text"
        value={referralCode}
        readOnly
        className="bg-[#1e1e28] border-white/5 text-white h-12 rounded-xl opacity-60 cursor-not-allowed"
      />
      <p className="text-xs text-green-400 mt-1 ml-1">✓ Referral applied</p>
    </div>
  ) : (
    <div>
      <button
        type="button"
        onClick={() => setShowReferral((value) => !value)}
        className="flex items-center gap-1 text-sm text-white/40 hover:text-white/60 transition-colors"
      >
        Referral Code (Optional)
        {showReferral ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {showReferral && (
        <Input
          type="text"
          placeholder="Enter referral code"
          value={referralCode}
          onChange={(event) => setReferralCode(event.target.value)}
          className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 h-12 rounded-xl focus:ring-primary/40 mt-2"
        />
      )}
    </div>
  );

  const termsCheckbox = (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={agreedToTerms}
        onChange={(event) => setAgreedToTerms(event.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#1e1e28] text-primary focus:ring-primary/40 accent-primary cursor-pointer"
      />
      <span className="text-xs text-white/50 leading-relaxed">
        I have read and agree to Tron Meta's{' '}
        <button type="button" onClick={openLegalPage('/terms-of-service')} className="text-primary hover:text-primary/80 underline transition-colors">
          Terms of Service
        </button>{' '}
        and{' '}
        <button type="button" onClick={openLegalPage('/privacy-policy')} className="text-primary hover:text-primary/80 underline transition-colors">
          Privacy Policy
        </button>
      </span>
    </label>
  );

  if (step === 'verification') {
    return (
      <div className="animate-in fade-in-0 slide-in-from-right-2 duration-300 py-2">
        {renderHeader(handleExitToLogin, <span className="w-6" />)}

        <div className="flex flex-col items-center text-center pt-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6">
            <Mail className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Check your email</h2>
          <p className="text-white/50 text-sm mb-1">We sent a verification link to</p>
          <p className="text-white font-medium text-sm mb-6">{email}</p>
          <p className="text-white/30 text-xs mb-6">Didn't receive it? Check your spam folder or resend the verification email below.</p>

          <Button
            onClick={handleResendEmail}
            disabled={resendCooldown > 0}
            variant="outline"
            className="w-full h-11 rounded-xl border-white/10 text-white hover:bg-white/5 mb-4"
          >
            <span className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Email'}
            </span>
          </Button>

          <button onClick={() => void handleExitToLogin()} className="text-primary text-sm hover:text-primary/80 transition-colors">
            ← Back to Login
          </button>
        </div>
      </div>
    );
  }

  if (step === 'country') {
    return (
      <div className="animate-in fade-in-0 slide-in-from-right-2 duration-300 py-2">
        {renderHeader(
          handleExitToLogin,
          <button onClick={() => void handleExitToLogin()} className="text-primary font-semibold text-sm hover:text-primary/80 transition-colors">
            Login
          </button>
        )}

        <h2 className="text-2xl font-bold text-white mb-2">Where do you live?</h2>
        <p className="text-white/35 text-sm mb-6">We’ll use this to lock your country code and finish your Tron Meta account correctly.</p>

        {countryDetecting ? (
          <div className="flex items-center gap-3 w-full h-14 px-4 rounded-xl bg-[#1e1e28] border border-white/10 mb-8">
            <Loader2 className="h-4 w-4 text-white/40 animate-spin" />
            <span className="text-white/40 text-sm">Detecting your location...</span>
          </div>
        ) : (
          <>
            <div className="relative mb-3">
              <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
              <Input
                type="text"
                placeholder="Search country..."
                value={countrySearch}
                onChange={(event) => setCountrySearch(event.target.value)}
                className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 h-12 rounded-xl focus:ring-primary/40"
              />
            </div>

            {country && !countrySearch ? (
              <button
                type="button"
                onClick={() => {
                  setCountry('');
                  setCountryConfirmed(false);
                }}
                className="w-full flex items-center gap-3 h-14 px-4 rounded-xl bg-[#1e1e28] border border-primary/30 mb-8 hover:border-primary/50 transition-colors"
              >
                <span className="text-xl">{COUNTRY_FLAGS[country] || '🌍'}</span>
                <div className="text-left">
                  <p className="text-white font-medium text-sm">{country}</p>
                  <p className="text-white/30 text-xs">{phonePrefix}</p>
                </div>
                <div className="ml-auto flex items-center gap-2 text-xs">
                  {!countryConfirmed && <span className="text-primary/80">Detected</span>}
                  <span className="text-white/30">Change</span>
                </div>
              </button>
            ) : (
              <div className="max-h-52 overflow-y-auto rounded-xl bg-[#1e1e28] border border-white/5 mb-8 custom-scrollbar">
                {filteredCountries.map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => handleSelectCountry(item)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left"
                  >
                    <span className="text-lg">{COUNTRY_FLAGS[item] || '🌍'}</span>
                    <span className="text-white/80 text-sm">{item}</span>
                  </button>
                ))}

                {filteredCountries.length === 0 && (
                  <p className="text-white/30 text-sm text-center py-4">No country found</p>
                )}
              </div>
            )}
          </>
        )}

        <Button
          onClick={handleCountryContinue}
          disabled={!country || countryDetecting}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground font-semibold text-base"
        >
          Continue
        </Button>
      </div>
    );
  }

  if (step === 'details') {
    return (
      <div className="animate-in fade-in-0 slide-in-from-right-2 duration-300 py-2">
        {renderHeader(() => setStep('country'), countryBadge)}

        <h2 className="text-xl font-bold text-white mb-1">Create your account</h2>
        <p className="text-white/30 text-xs mb-5">
          {emailSignup ? 'Personal details' : 'Finish your Google account details before you continue.'}
        </p>

        {!emailSignup && (
          <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#1e1e28] px-4 py-3 mb-4">
            <GoogleIcon />
            <div className="min-w-0">
              <p className="text-xs text-white/35">Connected Google account</p>
              <p className="text-sm text-white truncate">{googleName || email}</p>
            </div>
          </div>
        )}

        <div className="space-y-3.5">
          {usernameField}

          {emailSignup && (
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 h-12 rounded-xl focus:ring-primary/40"
              />
            </div>
          )}

          {phoneField}
          {referralField}
        </div>

        <div className="mt-4">{termsCheckbox}</div>

        <Button
          onClick={() => void handleDetailsContinue()}
          disabled={loading || usernameStatus === 'checking'}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground font-semibold text-base mt-4 transition-all"
        >
          Continue
        </Button>

        {emailSignup && (
          <>
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-xs text-white/30">Or Sign Up With</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleStart()}
              className="w-auto mx-auto flex items-center gap-2 px-8 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-all"
            >
              <GoogleIcon />
              Continue with Google
            </button>
          </>
        )}

        <div className="text-center mt-5">
          <button
            onClick={() => void handleExitToLogin()}
            className="text-white/50 text-sm hover:text-white/70 transition-colors"
          >
            Already have an account? <span className="text-primary">Login</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in-0 slide-in-from-right-2 duration-300 py-2">
      {renderHeader(() => setStep('details'), countryBadge)}

      <h2 className="text-xl font-bold text-white mb-1">Secure your account</h2>
      <p className="text-white/30 text-xs mb-5">
        {emailSignup
          ? 'Create your password to finish signup.'
          : 'Add a password before your Google account is activated in Tron Meta.'}
      </p>

      <div className="space-y-3.5">
        <div className="relative">
          <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
          <Input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 pr-10 h-12 rounded-xl focus:ring-primary/40"
          />
          <button
            type="button"
            className="absolute right-3 top-3.5 text-white/30 hover:text-white/60 transition-colors"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="relative">
          <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
          <Input
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 pr-10 h-12 rounded-xl focus:ring-primary/40"
          />
          <button
            type="button"
            className="absolute right-3 top-3.5 text-white/30 hover:text-white/60 transition-colors"
            onClick={() => setShowConfirmPassword((value) => !value)}
          >
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {confirmPassword && password !== confirmPassword && (
          <p className="text-xs text-red-400 ml-1 -mt-1">Passwords do not match</p>
        )}
      </div>

      <Button
        onClick={() => void handleSecuritySubmit()}
        disabled={loading || !password || !confirmPassword || password !== confirmPassword}
        className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground font-semibold text-base mt-6 transition-all disabled:opacity-50"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Creating...
          </span>
        ) : 'Create Account'}
      </Button>
    </div>
  );
};

export default AuthSignupFlow;
