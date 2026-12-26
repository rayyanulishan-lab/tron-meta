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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization')!;
    const { data: { user } } = await supabaseClient.auth.getUser(authHeader.replace('Bearer ', ''));
    
    if (!user) {
      throw new Error('Unauthorized');
    }

    const { amount, platform, walletAddress } = await req.json();
    // Get user profile
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('balance, kyc_status')
      .eq('user_id', user.id)
      .single();

    if (!profile) {
      throw new Error('Profile not found');
    }

    const { data: restrict } = await supabaseClient
      .rpc('account_restrictions', { _user_id: user.id })
      .maybeSingle();
    if (restrict?.banned) {
      throw new Error('Your account is suspended. Please contact support.');
    }
    if (restrict?.withdrawals_locked) {
      throw new Error('Withdrawals are locked on your account. Please contact support.');
    }

    if (profile.kyc_status !== 'verified') {
      throw new Error('Identity verification (KYC) is required before withdrawing');
    }


    if (amount < 10) {
      throw new Error('Minimum withdrawal amount is $10');
    }

    if (amount > profile.balance) {
      throw new Error('Insufficient balance');
    }

    // Deduct amount from balance immediately
    const { error: balanceError } = await supabaseClient
      .from('profiles')
      .update({ balance: profile.balance - amount })
      .eq('user_id', user.id);

    if (balanceError) throw balanceError;

    // Insert withdrawal request
    const { error } = await supabaseClient
      .from('withdrawals')
      .insert({
        user_id: user.id,
        amount,
        platform: platform ?? null, // 'onchain' or 'binance'
        wallet_address: walletAddress ?? null,
        status: 'pending',
        balance_deducted: true
      });

    if (error) {
      // Rollback balance if withdrawal insert fails
      await supabaseClient
        .from('profiles')
        .update({ balance: profile.balance })
        .eq('user_id', user.id);
      throw error;
    }

    // Log the withdrawal request activity
    await supabaseClient.rpc('log_user_activity', {
      p_user_id: user.id,
      p_activity_type: 'withdraw',
      p_description: `Requested ${platform === 'binance' ? 'Binance' : 'On-Chain'} withdrawal`,
      p_amount: amount
    });

    // Send Telegram notification
    try {
      await supabaseClient.functions.invoke('telegram-notify', {
        body: {
          type: 'insert',
          table: 'withdrawals',
          record: {
            user_id: user.id,
            amount,
            status: 'pending',
            wallet_address: walletAddress,
            platform
          }
        }
      });
    } catch (notifyError) {
      console.error('Telegram notification failed:', notifyError);
    }

    return new Response(JSON.stringify({
      success: true,
      message: 'Withdrawal request submitted successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Withdrawal request error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});