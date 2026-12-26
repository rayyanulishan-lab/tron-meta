import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user from Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create anon client to verify user
    const anonSupabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: authError } = await anonSupabase.auth.getUser();
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { coinSymbol, amount } = await req.json();

    if (!coinSymbol || !amount || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid coin symbol or amount' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if there's already a pending trade for this coin for this user
    const { data: existingPending, error: pendingCheckError } = await anonSupabase
      .from('bot_trades_pending')
      .select('id')
      .eq('user_id', user.id)
      .eq('coin_symbol', coinSymbol)
      .eq('status', 'pending')
      .limit(1);

    if (pendingCheckError) {
      console.error('Pending check error:', pendingCheckError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify pending trades' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (existingPending && existingPending.length > 0) {
      return new Response(
        JSON.stringify({ error: 'You already have a pending trade for this coin' }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user profile and check balance using anon client
    const { data: profile, error: profileError } = await anonSupabase
      .from('profiles')
      .select('balance, kyc_status')
      .eq('user_id', user.id)
      .single();

    if (profileError || !profile) {
      console.error('Profile fetch error:', profileError);
      return new Response(
        JSON.stringify({ error: 'User profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (profile.kyc_status !== 'verified') {
      return new Response(
        JSON.stringify({ error: 'Identity verification (KYC) is required before trading' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (profile.balance < amount) {
      return new Response(
        JSON.stringify({ error: 'Insufficient balance' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Deduct amount from user balance using service role
    const { error: balanceError } = await supabase
      .from('profiles')
      .update({ balance: profile.balance - amount })
      .eq('user_id', user.id);

    if (balanceError) {
      console.error('Balance update error:', balanceError);
      return new Response(
        JSON.stringify({ error: 'Failed to update balance' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create pending bot trade using service role
    const { data: pendingTrade, error: tradeError } = await supabase
      .from('bot_trades_pending')
      .insert({
        user_id: user.id,
        coin_symbol: coinSymbol,
        trade_amount: amount,
        status: 'pending'
      })
      .select()
      .single();

    if (tradeError) {
      console.error('Pending trade creation error:', tradeError);
      // Rollback balance update using service role
      await supabase
        .from('profiles')
        .update({ balance: profile.balance })
        .eq('user_id', user.id);
      
      return new Response(
        JSON.stringify({ error: 'Failed to create pending trade' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log the bot trade activity using service role
    const { error: logError } = await supabase.rpc('log_user_activity', {
      p_user_id: user.id,
      p_activity_type: 'bot_trade',
      p_description: `Started bot trade for ${coinSymbol}`,
      p_amount: amount
    });

    if (logError) {
      console.error('Failed to log activity:', logError);
    }

    console.log(`Bot trade started: ${amount} ${coinSymbol} for user ${user.id}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        pendingTrade,
        newBalance: profile.balance - amount
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});