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

    const { investmentId } = await req.json();

    if (!investmentId) {
      throw new Error('Investment ID is required');
    }

    // Get the investment
    const { data: investment, error: investmentError } = await supabaseClient
      .from('investment_plans')
      .select('*')
      .eq('id', investmentId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (investmentError || !investment) {
      throw new Error('Investment not found or not active');
    }

    // Check if 24 hours have passed since start or last claim
    const now = new Date();
    const startTime = new Date(investment.start_time);
    let claimableAfter = new Date(startTime.getTime() + 24 * 60 * 60 * 1000);

    if (investment.last_profit_date) {
      const lastProfitTime = new Date(investment.last_profit_date);
      claimableAfter = new Date(lastProfitTime.getTime() + 24 * 60 * 60 * 1000);
    }

    if (now < claimableAfter) {
      throw new Error('Profit not yet claimable. Please wait for the 24-hour period to complete.');
    }

    const profitAmount = investment.daily_profit;
    const today = now.toISOString().split('T')[0];

    // Add profit to user balance
    const { error: balanceError } = await supabaseClient
      .rpc('increment_profile_balance', {
        p_user_id: user.id,
        p_delta: profitAmount
      });

    if (balanceError) throw balanceError;

    // Update investment with last profit date and total earned
    const { error: updateError } = await supabaseClient
      .from('investment_plans')
      .update({
        last_profit_date: today,
        total_earned: investment.total_earned + profitAmount,
        status: 'cancelled'
      })
      .eq('id', investmentId);

    if (updateError) throw updateError;

    // Record the profit in daily_profits table
    const { error: profitLogError } = await supabaseClient
      .from('daily_profits')
      .insert({
        user_id: user.id,
        amount: profitAmount,
        date: today,
        source: 'investment_claim',
        investment_id: investmentId
      });

    if (profitLogError) {
      console.warn('daily_profits insert error, retrying without investment_id:', profitLogError);
      await supabaseClient
        .from('daily_profits')
        .insert({
          user_id: user.id,
          amount: profitAmount,
          date: today,
          source: 'investment_claim'
        });
    }

    // Log the profit claim activity
    await supabaseClient.rpc('log_user_activity', {
      p_user_id: user.id,
      p_activity_type: 'investment',
      p_description: `Claimed daily profit from investment`,
      p_amount: profitAmount
    });

    console.log(`Profit claimed: $${profitAmount} for investment ${investmentId} by user ${user.id}`);

    return new Response(JSON.stringify({
      success: true,
      profitAmount,
      message: 'Profit claimed successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Claim profit error:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});