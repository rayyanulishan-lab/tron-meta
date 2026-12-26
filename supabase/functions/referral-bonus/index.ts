import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { depositId } = await req.json();
    if (!depositId) {
      throw new Error('depositId is required');
    }

    // Fetch deposit and ensure it's approved
    const { data: deposit, error: depositError } = await supabase
      .from('deposits')
      .select('id, user_id, amount, status')
      .eq('id', depositId)
      .maybeSingle();

    if (depositError || !deposit) {
      throw new Error('Deposit not found');
    }

    if (deposit.status !== 'approved') {
      return new Response(
        JSON.stringify({ success: false, message: 'Deposit not approved yet' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get referrer from the depositor's profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('referred_by')
      .eq('user_id', deposit.user_id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile?.referred_by) {
      return new Response(
        JSON.stringify({ success: true, message: 'No referrer found for this user' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get referral rate (default 5%)
    const { data: settings } = await supabase
      .from('admin_settings')
      .select('referral_rate')
      .single();

    const referralRate = Number(settings?.referral_rate ?? 0.05);
    const bonusAmount = Number(deposit.amount) * referralRate;

    // Award only on first deposit: ensure no prior referral record exists for this referee
    const { data: existing } = await supabase
      .from('referrals')
      .select('id')
      .eq('referee_id', deposit.user_id)
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ success: true, message: 'Referral bonus already awarded for this user' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Insert referral record using ON CONFLICT to handle duplicates gracefully
    const { data: insertedReferral, error: insertError } = await supabase
      .from('referrals')
      .upsert({
        referrer_id: profile.referred_by,
        referee_id: deposit.user_id,
        bonus_amount: bonusAmount,
        deposit_id: depositId,
      }, {
        onConflict: 'referee_id',
        ignoreDuplicates: true
      })
      .select()
      .maybeSingle();

    // If no referral was inserted (duplicate), skip bonus
    if (!insertedReferral) {
      return new Response(
        JSON.stringify({ success: true, message: 'Referral bonus already awarded for this user' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Atomically increment referrer's balance
    const { error: incError } = await supabase.rpc('increment_profile_balance', {
      p_user_id: profile.referred_by,
      p_delta: bonusAmount,
    });

    if (incError) throw incError;

    // Log user activity for the referrer
    await supabase.rpc('log_user_activity', {
      p_user_id: profile.referred_by,
      p_activity_type: 'referral_bonus',
      p_description: 'Referral bonus from first deposit of referred user',
      p_amount: bonusAmount,
    });

    console.log(`Referral bonus $${bonusAmount} granted to ${profile.referred_by} for user ${deposit.user_id}`);

    return new Response(
      JSON.stringify({ success: true, bonusAmount, message: 'Referral bonus processed' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Referral bonus error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
