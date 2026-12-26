import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'info_requested';

export function useKycStatus() {
  const [status, setStatus] = useState<KycStatus | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setStatus(null);
      setLoading(false);
      return;
    }
    const { data: profile } = await (supabase as any)
      .from('profiles')
      .select('kyc_status')
      .eq('user_id', user.id)
      .maybeSingle();

    const next = (profile?.kyc_status ?? 'unverified') as KycStatus;
    setStatus(next);

    if (next === 'rejected' || next === 'info_requested') {
      const { data: sub } = await (supabase as any)
        .from('kyc_submissions')
        .select('rejection_reason,info_request_note')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setRejectionReason(next === 'info_requested' ? sub?.info_request_note ?? null : sub?.rejection_reason ?? null);
    } else {
      setRejectionReason(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return {
    status,
    rejectionReason,
    loading,
    verified: status === 'verified',
    refresh: load,
  };
}
