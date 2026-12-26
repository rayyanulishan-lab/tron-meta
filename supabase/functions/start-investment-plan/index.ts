import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // User-context client for auth
    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization')! } },
    });

    // Service-role client for balance updates (bypasses RLS)
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { amount, tier_name } = await req.json();

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ error: 'Invalid amount' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Get user balance using admin client
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('balance, kyc_status')
      .eq('user_id', user.id)
      .single();

    if (profileError || !profile) {
      return new Response(JSON.stringify({ error: 'User profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (profile.kyc_status !== 'verified') {
      return new Response(JSON.stringify({ error: 'Identity verification (KYC) is required before investing' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (profile.balance < amount) {
      return new Response(JSON.stringify({ error: 'Insufficient balance' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const dailyProfit = amount * 0.015;

    // Deduct balance using admin client (bypasses RLS)
    const { error: balanceError } = await supabaseAdmin
      .from('profiles')
      .update({ balance: profile.balance - amount })
      .eq('user_id', user.id);

    if (balanceError) {
      console.error('Balance update error:', balanceError);
      return new Response(JSON.stringify({ error: 'Failed to update balance' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Create investment plan using admin client
    const { data: investmentPlan, error: investmentError } = await supabaseAdmin
      .from('investment_plans')
      .insert({
        user_id: user.id,
        amount: amount,
        daily_profit: dailyProfit,
        status: 'active',
        tier_name: tier_name || `$${amount} Plan`
      })
      .select()
      .single();

    if (investmentError) {
      console.error('Investment creation error:', investmentError);
      // Rollback balance
      await supabaseAdmin
        .from('profiles')
        .update({ balance: profile.balance })
        .eq('user_id', user.id);

      return new Response(JSON.stringify({ error: 'Failed to create investment plan' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Log activity
    await supabaseAdmin.rpc('log_user_activity', {
      p_user_id: user.id,
      p_activity_type: 'investment',
      p_description: `Started ${tier_name || `$${amount} Plan`} investment`,
      p_amount: amount
    });

    console.log(`Investment plan created: ${amount} for user ${user.id}, new balance: ${profile.balance - amount}`);

    return new Response(
      JSON.stringify({ success: true, investmentPlan, newBalance: profile.balance - amount }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
