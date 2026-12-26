import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useKycStatus } from '@/hooks/useKycStatus';

interface KycGateProps {
  feature: string;
  children: ReactNode;
}

const KycGate = ({ feature, children }: KycGateProps) => {
  const navigate = useNavigate();
  const { status, rejectionReason, loading } = useKycStatus();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === 'verified') return <>{children}</>;

  const pending = status === 'pending';
  const needsInfo = status === 'info_requested';
  const rejected = status === 'rejected';
  const Icon = pending ? Clock : rejected || needsInfo ? ShieldAlert : ShieldCheck;

  return (
    <div className="bg-card border border-border rounded-2xl p-6 m-4 text-center space-y-3">
      <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center">
        <Icon className={`h-6 w-6 ${rejected ? 'text-destructive' : 'text-primary'}`} />
      </div>
      <h3 className="text-base font-semibold text-foreground">
        {pending ? 'Verification under review' : needsInfo ? 'More information needed' : rejected ? 'Verification rejected' : 'Identity verification required'}
      </h3>
      <p className="text-sm text-muted-foreground">
        {pending
          ? `Your documents are being reviewed. ${feature} will unlock as soon as the review is complete.`
          : needsInfo
            ? `Our review team needs a new application${rejectionReason ? `: ${rejectionReason}` : ''}. Submit again to use ${feature}.`
          : rejected
            ? `Your submission was rejected${rejectionReason ? `: ${rejectionReason}` : ''}. Please submit again to use ${feature}.`
            : `Complete identity verification (KYC) to use ${feature}. Deposits stay available without verification.`}
      </p>
      {!pending && (
        <Button onClick={() => navigate('/kyc')} className="w-full sm:w-auto">
          {rejected || needsInfo ? 'Start new application' : 'Verify now'}
        </Button>
      )}
    </div>
  );
};

export default KycGate;
